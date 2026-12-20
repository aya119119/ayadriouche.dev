// One shared player for the whole site. Songs come from Spotify or SoundCloud,
// each played through its service's official embed (Spotify iFrame API,
// SoundCloud Widget API), loaded only after the first click; nothing ever
// plays on its own. Without a Spotify login, Spotify plays 30-second
// previews; SoundCloud songs play a 30-second clip from their middle. Every music control on the page reads and writes this state.

import { tracks } from './tracks.js';

const SPOTIFY_API = 'https://open.spotify.com/embed/iframe-api/v1';
const SOUNDCLOUD_API = 'https://w.soundcloud.com/player/api.js';

export const serviceOf = (track) => (track.soundcloud ? 'soundcloud' : 'spotify');
export const trackUrl = (track) => track.soundcloud || 'https://open.spotify.com/track/' + track.id;
const trackUri = (track) => 'spotify:track:' + track.id;

const listeners = new Set();
export const state = {
  index: 0,
  playing: false,
  position: 0, // ms
  duration: 0, // ms
  loading: false,
  ready: false,
  unavailable: false
};

function emit() {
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

function loadScript(src, ready) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(src + ' timed out')), 12000);
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => { if (!ready) { clearTimeout(timer); resolve(); } };
    script.onerror = () => { clearTimeout(timer); reject(new Error(src + ' failed to load')); };
    if (ready) ready((value) => { clearTimeout(timer); resolve(value); });
    document.head.appendChild(script);
  });
}

function makeHost(service) {
  const host = document.createElement('div');
  host.className = 'mu-embed-host mu-embed-host--' + service;
  (embedSlot || document.body).appendChild(host);
  return host;
}

// ── Drivers: the same small interface for each service ───────────────────
// create(track) → Promise<driver>; driver.load(track, play), play(), pause(),
// toggle(), seek(seconds), show(visible).

function spotifyDriver() {
  let api = null;
  let instance = null;
  let host = null;
  let resumeOnReady = false;
  let isReady = false;
  const self = {
    async create(track) {
      api = await loadScript(SPOTIFY_API, (done) => { window.onSpotifyIframeApiReady = done; });
      host = makeHost('spotify');
      const target = document.createElement('div');
      host.appendChild(target);
      await new Promise((resolve) => {
        api.createController(target, { uri: trackUri(track), width: '100%', height: 80 }, (ctrl) => {
          ctrl.addListener('ready', () => {
            isReady = true;
            state.ready = true;
            state.loading = false;
            emit();
            if (resumeOnReady) { resumeOnReady = false; ctrl.play(); }
          });
          ctrl.addListener('playback_update', (event) => {
            if (active !== self) return;
            const { isPaused, position, duration } = event.data;
            if (isPaused && state.playing && duration > 0 && position >= duration - 800) {
              songEnded();
              return;
            }
            state.playing = !isPaused;
            state.position = position || 0;
            state.duration = duration || 0;
            emit();
          });
          instance = ctrl;
          resolve();
        });
      });
      return self;
    },
    load(track, play) {
      resumeOnReady = play;
      instance.loadUri(trackUri(track));
      if (play) setTimeout(() => instance.play(), 400);
    },
    play() { if (isReady) instance.play(); else resumeOnReady = true; },
    pause() { if (instance) instance.pause(); },
    toggle() { instance.togglePlay(); },
    seek(seconds) { instance.seek(seconds); },
    show(visible) { if (host) host.hidden = !visible; }
  };
  return self;
}

// SoundCloud songs play a 30-second clip from the middle, like Spotify's previews.
const CLIP_MS = 30000;

function soundcloudDriver() {
  let widget = null;
  let host = null;
  let clip = null; // { start, end } in ms, for the loaded song
  const src = (track) => 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(track.soundcloud) +
    '&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&visual=false&color=%23465cff';
  const self = {
    async create(track) {
      if (!window.SC) await loadScript(SOUNDCLOUD_API);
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
      widget.bind(E.PLAY, () => {
        if (active !== self) return;
        state.playing = true;
        state.loading = false;
        emit();
        if (clip) return;
        // First play of this song: jump to the middle, silently, before it is heard.
        widget.setVolume(0);
        widget.getDuration((d) => {
          const length = d || 0;
          const start = Math.max(0, Math.round(length / 2 - CLIP_MS / 2));
          clip = { start, end: Math.min(length, start + CLIP_MS) };
          state.duration = clip.end - clip.start;
          widget.seekTo(start);
          setTimeout(() => widget.setVolume(100), 350);
          emit();
        });
      });
      widget.bind(E.PAUSE, () => { if (active === self) { state.playing = false; emit(); } });
      widget.bind(E.FINISH, () => { if (active === self) songEnded(); });
      widget.bind(E.PLAY_PROGRESS, (e) => {
        if (active !== self || !clip) return;
        const pos = e.currentPosition || 0;
        if (pos >= clip.end) {
          // End of the clip: straight on to the next song.
          widget.pause();
          state.position = 0;
          songEnded();
          return;
        } else {
          state.position = Math.max(0, pos - clip.start);
        }
        emit();
      });
      state.ready = true;
      state.loading = false;
      emit();
      return self;
    },
    load(track, play) {
      clip = null;
      widget.load(track.soundcloud, { auto_play: play, hide_related: true, show_comments: false, show_reposts: false, visual: false, color: '#465cff' });
    },
    play() { widget.play(); },
    pause() { widget.pause(); },
    toggle() { widget.toggle(); },
    seek(seconds) { widget.seekTo((clip ? clip.start : 0) + seconds * 1000); },
    show(visible) { if (host) host.hidden = !visible; }
  };
  return self;
}

const drivers = { spotify: spotifyDriver(), soundcloud: soundcloudDriver() };
const created = {}; // service → Promise<driver | null>
let active = null;  // the driver that owns the current track
let activeService = null;

function driverFor(track) {
  const service = serviceOf(track);
  if (!created[service]) {
    state.loading = true;
    emit();
    created[service] = drivers[service].create(track).catch((error) => {
      console.warn('[music]', error);
      state.loading = false;
      state.unavailable = true;
      emit();
      return null;
    });
  }
  return created[service];
}

// Make sure the current track's service is loaded and shown, the other paused.
async function activate(play) {
  const track = current();
  const service = serviceOf(track);
  const fresh = !created[service];
  const driver = await driverFor(track);
  if (!driver || track !== current()) return null;
  if (activeService && activeService !== service) {
    drivers[activeService].pause();
    drivers[activeService].show(false);
  }
  const switched = activeService !== service;
  active = driver;
  activeService = service;
  driver.show(true);
  state.unavailable = false;
  if (fresh) {
    if (play) driver.play();
  } else if (switched || driver.loaded !== track) {
    driver.load(track, play);
  } else if (play) {
    driver.play();
  }
  driver.loaded = track;
  return driver;
}

export function ensureController() {
  return activate(false);
}

export function toggle() {
  if (active && active.loaded === current()) active.toggle();
  else activate(true);
}

export function select(index, { play } = {}) {
  const nextIndex = (index + tracks.length) % tracks.length;
  const wasPlaying = state.playing;
  const changed = nextIndex !== state.index;
  state.index = nextIndex;
  if (changed) {
    state.position = 0;
    state.duration = 0;
    state.playing = false;
  }
  emit();
  const shouldPlay = play ?? wasPlaying;
  if (active) {
    if (changed) {
      if (activeService === serviceOf(current())) {
        active.load(current(), shouldPlay);
        active.loaded = current();
      } else activate(shouldPlay);
    } else if (shouldPlay && !state.playing) active.play();
  } else if (shouldPlay) {
    activate(true);
  }
}

export const next = () => select(state.index + 1);

// When a song (or its clip) ends, the next one starts: the playlist plays on.
let endedAt = -1;
function songEnded() {
  if (endedAt === state.index) return; // one ending per song
  endedAt = state.index;
  state.playing = false;
  select(state.index + 1, { play: true });
  setTimeout(() => { endedAt = -1; }, 1500);
}
export const prev = () => select(state.index - 1);

export function seek(fraction) {
  if (!active || !state.duration) return;
  const seconds = (Math.min(1, Math.max(0, fraction)) * state.duration) / 1000;
  active.seek(seconds);
  state.position = seconds * 1000;
  emit();
}

export { tracks };
