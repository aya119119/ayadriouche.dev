// One shared player for the whole site. Songs come from Spotify or SoundCloud,
// each played through its service's official embed (Spotify iFrame API,
// SoundCloud Widget API). Nothing ever plays on its own. Without a Spotify
// login, Spotify plays 30-second previews; SoundCloud songs play a 30-second
// clip from their middle. Every music control on the page reads this state.
//
// Why it used to feel slow: there are no audio files to optimise. The first
// play has to download the service's player (Spotify ≈ 650 KB, SoundCloud
// ≈ 1.3 MB of script, each through two or three new connections), start it,
// and only then ask for the song. So:
//   • the click is answered at once (state.pending → a loading ring + status);
//   • the player for the first song is warmed up early: when the browser is
//     idle on a good connection, and whenever a visitor shows intent (hovers
//     or focuses a music control, opens the panel, enters My Universe);
//   • only the service of the song being played is loaded; the other one is
//     warmed up while a song plays, just before it is needed;
//   • SoundCloud reads the song length ahead of time, so the jump to the
//     middle happens on the first frame of playback, and stays silent until
//     it has landed;
//   • failures and slow starts are reported honestly, with a retry.

import { tracks } from './tracks.js';

const SPOTIFY_API = 'https://open.spotify.com/embed/iframe-api/v1';
const SOUNDCLOUD_API = 'https://w.soundcloud.com/player/api.js';
const PRECONNECT = {
  spotify: ['https://open.spotify.com', 'https://embed-cdn.spotifycdn.com'],
  soundcloud: ['https://w.soundcloud.com', 'https://widget.sndcdn.com']
};
const CLIP_MS = 30000;        // SoundCloud clip length
const CREATE_TIMEOUT = 20000; // a player that hasn't started by then has failed
const SLOW_AFTER = 5000;      // "still loading" note after this long
const START_TIMEOUT = 9000;   // asked to play, ready, but silent: ask for a click

export const serviceOf = (track) => (track.soundcloud ? 'soundcloud' : 'spotify');
export const trackUrl = (track) => track.soundcloud || 'https://open.spotify.com/track/' + track.id;
const trackUri = (track) => 'spotify:track:' + track.id;

const listeners = new Set();
export const state = {
  index: 0,
  playing: false,   // what the embed reports, never a guess
  pending: false,   // a play was asked for and hasn't been heard yet
  slow: false,      // pending for a while (slow connection)
  error: null,      // null | 'failed' (player couldn't load) | 'blocked' (ready but didn't start)
  position: 0,      // ms
  duration: 0,      // ms
  ready: false,     // a player is on the page
  // Older names, still read by the styles:
  loading: false,
  unavailable: false
};

function emit() {
  state.loading = state.pending;
  state.unavailable = state.error === 'failed';
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  fn(state);
  return () => listeners.delete(fn);
}

export const current = () => tracks[state.index];

let embedSlot = null;
export function setEmbedSlot(element) {
  embedSlot = element;
}

// ── Small helpers ─────────────────────────────────────────────────────────
function withTimeout(promise, ms, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(what + ' timed out')), ms); })
  ]).finally(() => clearTimeout(timer));
}

const scripts = {}; // src → Promise, so a script is never requested twice
function loadScript(src) {
  if (!scripts[src]) {
    scripts[src] = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        delete scripts[src]; // a failed request may be tried again
        reject(new Error(src + ' failed to load'));
      };
      document.head.appendChild(script);
    });
  }
  return scripts[src];
}

const preconnected = new Set();
function preconnect(service) {
  for (const origin of PRECONNECT[service]) {
    if (preconnected.has(origin)) continue;
    preconnected.add(origin);
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = origin;
    link.crossOrigin = '';
    document.head.appendChild(link);
  }
}

function makeHost(service) {
  const host = document.createElement('div');
  host.className = 'mu-embed-host mu-embed-host--' + service;
  // Collapsed, not display:none: embeds may refuse to start while not rendered.
  // It opens when its service owns the current song.
  host.style.height = '0';
  host.style.overflow = 'hidden';
  (embedSlot || document.body).appendChild(host);
  return host;
}

const cancelled = () => new Error('cancelled');

// ── Drivers: the same small interface for each service ───────────────────
// create(track) → Promise<driver>; load(track, play), play(), pause(),
// toggle(), seek(seconds), show(visible), destroy().
// Drivers report back through report.playing(bool), report.started(),
// report.progress(position, duration) and report.ended().

let spotifyApi = null;
let spotifyApiPromise = null;
function loadSpotifyApi() {
  if (spotifyApi) return Promise.resolve(spotifyApi);
  if (!spotifyApiPromise) {
    spotifyApiPromise = new Promise((resolve, reject) => {
      window.onSpotifyIframeApiReady = (api) => { spotifyApi = api; resolve(api); };
      loadScript(SPOTIFY_API).catch((error) => { spotifyApiPromise = null; reject(error); });
    });
  }
  return spotifyApiPromise;
}

function spotifyDriver(report) {
  let ctrl = null;
  let host = null;
  let ready = false;
  let wantPlay = false;
  let retryTimer = 0;
  let generation = 0; // bumped by destroy(), so a late start can't come back
  // A freshly started Spotify player often ignores the first play request.
  // Ask, then ask again a few times until the song is actually heard, so a
  // single click is always enough.
  function kick(delay = 0) {
    clearTimeout(retryTimer);
    let tries = 0;
    const ask = () => {
      if (!ctrl || (tries > 0 && !state.pending)) return;
      ctrl.play();
      if (++tries < 5) retryTimer = setTimeout(ask, tries === 1 ? 500 : 1000);
    };
    if (delay) retryTimer = setTimeout(ask, delay);
    else ask();
  }
  const self = {
    async create(track) {
      const gen = ++generation;
      const api = await loadSpotifyApi();
      if (gen !== generation) throw cancelled();
      host = makeHost('spotify');
      const target = document.createElement('div');
      host.appendChild(target);
      await new Promise((resolve) => {
        api.createController(target, { uri: trackUri(track), width: '100%', height: 80 }, (c) => {
          ctrl = c;
          c.addListener('ready', () => {
            ready = true;
            resolve();
            if (wantPlay) { wantPlay = false; kick(); }
          });
          c.addListener('playback_update', (event) => {
            if (!report.owns(self)) return;
            const { isPaused, isBuffering, position, duration } = event.data;
            if (isPaused && state.playing && duration > 0 && position >= duration - 800) {
              report.ended();
              return;
            }
            report.playing(!isPaused);
            if (!isPaused && !isBuffering) { clearTimeout(retryTimer); report.started(); }
            report.progress(position || 0, duration || 0);
          });
        });
      });
      if (gen !== generation) throw cancelled();
      return self;
    },
    load(track, play) {
      clearTimeout(retryTimer);
      ctrl.loadUri(trackUri(track));
      if (play) kick(300); // give the new song a moment to load
    },
    play() { if (ready) kick(); else wantPlay = true; },
    pause() { wantPlay = false; clearTimeout(retryTimer); if (ctrl) ctrl.pause(); },
    toggle() { ctrl.togglePlay(); },
    seek(seconds) { ctrl.seek(seconds); },
    show(visible) { if (host) host.style.height = visible ? '' : '0'; },
    destroy() {
      generation++;
      clearTimeout(retryTimer);
      try { if (ctrl && ctrl.destroy) ctrl.destroy(); } catch { /* already gone */ }
      if (host) host.remove();
      ctrl = null; host = null; ready = false; wantPlay = false;
    }
  };
  return self;
}

// SoundCloud songs play a 30-second clip from the middle, like Spotify's previews.
function soundcloudDriver(report) {
  let widget = null;
  let host = null;
  let length = 0;      // ms, for the loaded song (0 = not known yet)
  let clip = null;     // { start, end } in ms
  let landed = false;  // the jump to the clip has happened
  let muted = false;
  let unmuteTimer = 0;
  let kickTimer = 0;
  let heard = false;   // the widget has reported PLAY since the last request
  let generation = 0;
  // Ask the widget to play, and ask again if it hasn't answered, so one click is enough.
  function kick() {
    clearTimeout(kickTimer);
    heard = false;
    let tries = 0;
    const ask = () => {
      if (!widget || heard || (tries > 0 && !state.pending)) return;
      widget.play();
      if (++tries < 5) kickTimer = setTimeout(ask, 900);
    };
    ask();
  }
  const OPTIONS = { hide_related: true, show_comments: false, show_user: true, show_reposts: false, visual: false, color: '#465cff' };
  const src = (track) => 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(track.soundcloud) +
    '&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&visual=false&color=%23465cff';

  function setClip() {
    if (length > CLIP_MS * 1.2) {
      const start = Math.round(length / 2 - CLIP_MS / 2);
      clip = { start, end: start + CLIP_MS };
    } else {
      clip = { start: 0, end: length || Infinity }; // short song: play it all
    }
  }
  function readLength(then) {
    widget.getDuration((d) => {
      length = d || 0;
      if (length) setClip();
      if (then) then();
    });
  }
  function unmute() {
    clearTimeout(unmuteTimer);
    if (!muted || !widget) return;
    muted = false;
    widget.setVolume(100);
  }
  function mute() {
    muted = true;
    widget.setVolume(0);
  }
  // First play of a song: jump to the middle while silent.
  function jump() {
    const go = () => {
      landed = true;
      if (clip.start > 0) widget.seekTo(clip.start);
      else unmute();
      state.duration = Number.isFinite(clip.end) ? clip.end - clip.start : length;
      // If no progress event confirms the jump, unmute anyway.
      unmuteTimer = setTimeout(() => { unmute(); report.started(); }, 2500);
    };
    if (clip) go();
    else readLength(() => { if (!clip) setClip(); go(); });
  }
  function fresh() {
    length = 0; clip = null; landed = false;
  }

  const self = {
    async create(track) {
      const gen = ++generation;
      if (!window.SC) await loadScript(SOUNDCLOUD_API);
      if (gen !== generation) throw cancelled();
      host = makeHost('soundcloud');
      const iframe = document.createElement('iframe');
      iframe.title = 'SoundCloud player';
      iframe.allow = 'autoplay';
      iframe.width = '100%';
      iframe.height = '120';
      iframe.style.border = '0';
      iframe.src = src(track);
      host.appendChild(iframe);
      widget = window.SC.Widget(iframe);
      const E = window.SC.Widget.Events;
      await new Promise((resolve) => widget.bind(E.READY, resolve));
      if (gen !== generation) throw cancelled();
      fresh();
      readLength(); // ahead of the first play, so the jump is immediate
      widget.bind(E.PLAY, () => {
        if (!report.owns(self)) return;
        heard = true;
        clearTimeout(kickTimer);
        report.playing(true);
        if (!landed) jump();
      });
      widget.bind(E.PAUSE, () => { if (report.owns(self)) report.playing(false); });
      widget.bind(E.FINISH, () => { if (report.owns(self)) report.ended(); });
      widget.bind(E.PLAY_PROGRESS, (e) => {
        if (!report.owns(self) || !landed || !clip) return;
        const pos = e.currentPosition || 0;
        if (pos < clip.start - 250) return; // the jump hasn't landed yet
        if (muted) unmute();
        report.started();
        if (pos >= clip.end) {
          // End of the clip: straight on to the next song.
          widget.pause();
          report.ended();
          return;
        }
        report.progress(Math.max(0, pos - clip.start), state.duration);
      });
      return self;
    },
    load(track, play) {
      fresh();
      if (play) mute();
      widget.load(track.soundcloud, {
        ...OPTIONS,
        auto_play: false,
        callback: () => readLength(() => { if (play && widget) kick(); })
      });
    },
    play() {
      if (!landed) mute();
      kick();
    },
    pause() { clearTimeout(kickTimer); widget.pause(); },
    toggle() { widget.toggle(); },
    seek(seconds) { widget.seekTo((clip ? clip.start : 0) + seconds * 1000); },
    show(visible) { if (host) host.style.height = visible ? '' : '0'; },
    destroy() {
      generation++;
      clearTimeout(unmuteTimer);
      clearTimeout(kickTimer);
      if (host) host.remove();
      widget = null; host = null; muted = false; fresh();
    }
  };
  return self;
}

// ── The shared state machine ──────────────────────────────────────────────
let active = null;      // the driver that owns the current song
let activeService = null;
let activation = 0;     // the newest play request wins
let slowTimer = 0;
let startTimer = 0;

const report = {
  owns: (driver) => driver === active,
  playing(on) {
    if (state.playing === on) return;
    state.playing = on;
    emit();
  },
  started() {
    if (!state.pending && !state.error) return;
    clearTimers();
    state.pending = false;
    state.slow = false;
    state.error = null;
    emit();
    warmNext();
  },
  progress(position, duration) {
    state.position = position;
    if (duration) state.duration = duration;
    emit();
  },
  ended: () => songEnded()
};

const drivers = { spotify: spotifyDriver(report), soundcloud: soundcloudDriver(report) };
const created = {}; // service → Promise<driver>, one per service

function clearTimers() {
  clearTimeout(slowTimer);
  clearTimeout(startTimer);
}

function driverFor(service, track) {
  if (!created[service]) {
    preconnect(service);
    created[service] = withTimeout(drivers[service].create(track), CREATE_TIMEOUT, service + ' player')
      .then((driver) => {
        if (!driver.loaded) driver.loaded = track;
        state.ready = true;
        emit();
        return driver;
      })
      .catch((error) => {
        console.warn('[music]', error);
        drivers[service].destroy();
        delete created[service]; // the next attempt starts over
        throw error;
      });
  }
  return created[service];
}

function setPending() {
  clearTimers();
  state.pending = true;
  state.slow = false;
  state.error = null;
  emit();
  slowTimer = setTimeout(() => {
    if (state.pending) { state.slow = true; emit(); }
  }, SLOW_AFTER);
}

// Asked to play and the player is ready: if nothing is heard in a while
// (the browser blocked it, or the song stalled), say so and wait for a click.
function expectStart() {
  clearTimeout(startTimer);
  startTimer = setTimeout(() => {
    if (!state.pending) return;
    clearTimers();
    state.pending = false;
    state.slow = false;
    state.error = 'blocked';
    emit();
  }, START_TIMEOUT);
}

// Make sure the current song's service is loaded and shown, the other paused.
async function activate(play) {
  const token = ++activation;
  const track = current();
  const service = serviceOf(track);
  if (play) setPending();
  let driver;
  try {
    driver = await driverFor(service, track);
  } catch {
    if (token === activation && play) {
      clearTimers();
      state.pending = false;
      state.slow = false;
      state.error = 'failed';
      emit();
    }
    return null;
  }
  if (token !== activation || track !== current()) return null;
  if (activeService && activeService !== service) {
    drivers[activeService].pause();
    drivers[activeService].show(false);
  }
  active = driver;
  activeService = service;
  driver.show(true);
  if (driver.loaded !== track) {
    driver.loaded = track;
    driver.load(track, play);
  } else if (play) {
    driver.play();
  }
  if (play) expectStart();
  emit();
  return driver;
}

export function ensureController() {
  return activate(false);
}

export function toggle() {
  if (state.pending) {
    // Already starting (the player keeps retrying by itself): a second click cancels.
    if (active) active.pause();
    clearTimers();
    state.pending = false;
    state.slow = false;
    emit();
    return;
  }
  if (state.playing && active) {
    active.pause();
    state.playing = false; // answered at once; the embed confirms
    emit();
    return;
  }
  if (active && active.loaded === current()) {
    setPending();
    active.play();
    expectStart();
  } else {
    activate(true);
  }
}

// After a failure or a blocked start.
export function retry() {
  state.error = null;
  activate(true);
}

export function select(index, { play } = {}) {
  const nextIndex = (index + tracks.length) % tracks.length;
  const shouldPlay = play ?? (state.playing || state.pending);
  const changed = nextIndex !== state.index;
  state.index = nextIndex;
  if (changed) {
    state.position = 0;
    state.duration = 0;
    state.playing = false;
    state.error = null;
    if (!shouldPlay) { state.pending = false; state.slow = false; clearTimers(); }
  }
  emit();
  if (shouldPlay) {
    activate(true);
  } else if (changed && active && created[serviceOf(current())]) {
    // Not playing: cue the song in an already-loaded player; download nothing new.
    active.pause();
    activate(false);
  }
}

export const next = () => select(state.index + 1);
export const prev = () => select(state.index - 1);

// When a song (or its clip) ends, the next one starts: the playlist plays on.
let endedAt = -1;
function songEnded() {
  if (endedAt === state.index) return; // one ending per song
  endedAt = state.index;
  state.playing = false;
  select(state.index + 1, { play: true });
  setTimeout(() => { endedAt = -1; }, 1500);
}

export function seek(fraction) {
  if (!active || !state.duration) return;
  const seconds = (Math.min(1, Math.max(0, fraction)) * state.duration) / 1000;
  active.seek(seconds);
  state.position = seconds * 1000;
  emit();
}

// ── Warming up ────────────────────────────────────────────────────────────
// Loads a song's player without playing it, so a later click starts fast.
// Each service is loaded at most once; repeated calls cost nothing.
export function warm(index = state.index) {
  const track = tracks[(index + tracks.length) % tracks.length];
  driverFor(serviceOf(track), track).catch(() => {}); // a real click will retry
}

// While a song plays, get the next song's service ready if it's a different one.
function warmNext() {
  const nextTrack = tracks[(state.index + 1) % tracks.length];
  if (created[serviceOf(nextTrack)]) return;
  const run = () => warm(state.index + 1);
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

// When the page has settled and the connection is good, get the first song's
// player ready in the background. Skipped on data saver and slow connections;
// there a visitor's hover, focus or first click starts it instead.
export function warmWhenIdle() {
  const c = navigator.connection;
  const goodNetwork = !c || (!c.saveData && (!c.effectiveType || c.effectiveType === '4g'));
  if (c && c.saveData) return;
  preconnect(serviceOf(current())); // cheap: only opens the connections
  if (!goodNetwork) return;
  const start = () => {
    const run = () => warm(state.index);
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 6000 });
    else setTimeout(run, 2000);
  };
  if (document.readyState === 'complete') setTimeout(start, 3000);
  else window.addEventListener('load', () => setTimeout(start, 3000), { once: true });
}

export { tracks };
