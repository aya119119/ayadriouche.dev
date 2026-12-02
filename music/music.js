import { tracks } from './tracks.js';

// The album disc: a small circle of real cover art that opens a compact
// panel. Playback goes through Spotify's official embed (iFrame API), which
// is only loaded after the first click. Nothing ever plays on its own.

const SPOTIFY_API = 'https://open.spotify.com/embed/iframe-api/v1';
const pad = (n) => String(n).padStart(2, '0');
const trackUrl = (track) => 'https://open.spotify.com/track/' + track.id;
const trackUri = (track) => 'spotify:track:' + track.id;

const root = document.querySelector('[data-music]');
if (root && tracks.length) init(root);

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

function init(container) {
  const opener = container.querySelector('[data-music-open]');
  const panel = container.querySelector('#music-panel');
  const toggle = panel.querySelector('[data-music-toggle]');
  const arts = container.querySelectorAll('.music-disc-art');
  const title = panel.querySelector('.music-title');
  const artist = panel.querySelector('.music-artist');
  const index = panel.querySelector('[data-music-index]');
  const link = panel.querySelector('.music-link');
  const progress = panel.querySelector('.music-progress-value');
  const embedSlot = panel.querySelector('[data-music-embed]');
  const fallback = panel.querySelector('.music-fallback');
  const prev = panel.querySelector('[data-music-prev]');
  const next = panel.querySelector('[data-music-next]');

  let current = 0;
  let controller = null;
  let controllerPromise = null;
  let playing = false;
  let resumeOnReady = false;

  panel.querySelector('.music-nav').hidden = tracks.length < 2;

  function setPlaying(value) {
    playing = value;
    container.classList.toggle('is-playing', value);
    toggle.setAttribute('aria-pressed', String(value));
    toggle.setAttribute('aria-label', (value ? 'Pause ' : 'Play ') + tracks[current].title);
  }

  function setProgress(fraction) {
    progress.style.strokeDashoffset = String(1 - Math.min(1, Math.max(0, fraction)));
  }

  function render() {
    const track = tracks[current];
    arts.forEach((img) => {
      img.src = track.cover;
    });
    title.textContent = track.title;
    artist.textContent = track.artist;
    index.textContent = pad(current + 1) + ' / ' + pad(tracks.length);
    link.href = trackUrl(track);
    opener.setAttribute('aria-label', 'A song I love: ' + track.title + ' by ' + track.artist);
    setPlaying(false);
    setProgress(0);
  }

  // ── Spotify embed ─────────────────────────────────────────────────────

  function ensureController() {
    if (!controllerPromise) {
      container.classList.add('is-loading');
      controllerPromise = loadSpotifyApi()
        .then((api) => new Promise((resolve) => {
          api.createController(embedSlot, { uri: trackUri(tracks[current]), width: '100%', height: 80 }, (instance) => {
            instance.addListener('ready', () => {
              container.classList.remove('is-loading');
              if (resumeOnReady) {
                resumeOnReady = false;
                instance.play();
              }
            });
            instance.addListener('playback_update', (event) => {
              const { isPaused, position, duration } = event.data;
              setPlaying(!isPaused);
              if (duration) setProgress(position / duration);
            });
            controller = instance;
            resolve(instance);
          });
        }))
        .catch((error) => {
          console.warn('[music]', error);
          container.classList.remove('is-loading');
          container.classList.add('is-unavailable');
          fallback.hidden = false;
          return null;
        });
    }
    return controllerPromise;
  }

  // ── Panel ─────────────────────────────────────────────────────────────

  function onOutsidePointer(event) {
    if (!container.contains(event.target)) close();
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      close();
      opener.focus();
    }
  }

  function open() {
    panel.hidden = false;
    opener.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => container.classList.add('is-open'));
    ensureController();
    toggle.focus({ preventScroll: true });
    document.addEventListener('pointerdown', onOutsidePointer);
    document.addEventListener('keydown', onKeydown);
  }

  function close() {
    container.classList.remove('is-open');
    opener.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutsidePointer);
    document.removeEventListener('keydown', onKeydown);
    setTimeout(() => {
      if (!container.classList.contains('is-open')) {
        panel.hidden = true;
      }
    }, 320);
  }

  function select(step) {
    const wasPlaying = playing;
    current = (current + step + tracks.length) % tracks.length;
    render();
    if (controller) {
      resumeOnReady = wasPlaying;
      controller.loadUri(trackUri(tracks[current]));
    }
  }

  opener.addEventListener('click', () => {
    if (container.classList.contains('is-open')) close();
    else open();
  });
  panel.querySelector('.music-close').addEventListener('click', () => {
    close();
    opener.focus();
  });
  prev.addEventListener('click', () => select(-1));
  next.addEventListener('click', () => select(1));

  toggle.addEventListener('click', () => {
    if (controller) controller.togglePlay();
    else ensureController().then((instance) => {
      if (instance) resumeOnReady = true;
    });
  });

  render();
}
