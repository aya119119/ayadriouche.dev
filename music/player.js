// One shared player for the whole site. Playback goes through Spotify's
// official embed (iFrame API), loaded only after the first click; nothing
// ever plays on its own. Without a Spotify login, Spotify plays 30-second
// previews. Every music control on the page reads and writes this state.

import { tracks } from './tracks.js';

const SPOTIFY_API = 'https://open.spotify.com/embed/iframe-api/v1';
export const trackUrl = (track) => 'https://open.spotify.com/track/' + track.id;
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

let controller = null;
let controllerPromise = null;
let resumeOnReady = false;
let embedSlot = null;

export function setEmbedSlot(element) {
  embedSlot = element;
}

function loadSpotifyApi() {
  if (!loadSpotifyApi.promise) {
    loadSpotifyApi.promise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Spotify iFrame API timed out')), 12000);
      window.onSpotifyIframeApiReady = (api) => {
        clearTimeout(timer);
        resolve(api);
      };
      const script = document.createElement('script');
      script.src = SPOTIFY_API;
      script.async = true;
      script.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Spotify iFrame API failed to load'));
      };
      document.head.appendChild(script);
    });
  }
  return loadSpotifyApi.promise;
}

export function ensureController() {
  if (!controllerPromise) {
    state.loading = true;
    emit();
    const target = document.createElement('div');
    (embedSlot || document.body).appendChild(target);
    controllerPromise = loadSpotifyApi()
      .then((api) => new Promise((resolve) => {
        api.createController(target, { uri: trackUri(current()), width: '100%', height: 80 }, (instance) => {
          instance.addListener('ready', () => {
            state.loading = false;
            state.ready = true;
            emit();
            if (resumeOnReady) {
              resumeOnReady = false;
              instance.play();
            }
          });
          instance.addListener('playback_update', (event) => {
            const { isPaused, position, duration } = event.data;
            state.playing = !isPaused;
            state.position = position || 0;
            state.duration = duration || 0;
            emit();
          });
          controller = instance;
          resolve(instance);
        });
      }))
      .catch((error) => {
        console.warn('[music]', error);
        state.loading = false;
        state.unavailable = true;
        emit();
        return null;
      });
  }
  return controllerPromise;
}

export function toggle() {
  if (controller) controller.togglePlay();
  else ensureController().then((instance) => {
    if (instance) {
      if (state.ready) instance.play();
      else resumeOnReady = true;
    }
  });
}

export function select(index, { play } = {}) {
  const next = (index + tracks.length) % tracks.length;
  const wasPlaying = state.playing;
  const changed = next !== state.index;
  state.index = next;
  if (changed) {
    state.position = 0;
    state.duration = 0;
    state.playing = false;
  }
  emit();
  const shouldPlay = play ?? wasPlaying;
  if (controller) {
    if (changed) {
      resumeOnReady = shouldPlay;
      controller.loadUri(trackUri(current()));
      if (shouldPlay) setTimeout(() => controller.play(), 400);
    } else if (shouldPlay && !state.playing) controller.play();
  } else if (shouldPlay) {
    toggle();
  }
}

export const next = () => select(state.index + 1);
export const prev = () => select(state.index - 1);

export function seek(fraction) {
  if (!controller || !state.duration) return;
  const seconds = (Math.min(1, Math.max(0, fraction)) * state.duration) / 1000;
  controller.seek(seconds);
  state.position = seconds * 1000;
  emit();
}

export { tracks };
