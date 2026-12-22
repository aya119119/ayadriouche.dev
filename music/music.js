// Music controls: the small disc beside the wordmark opens a compact panel;
// My Universe has the full player. Both drive the one shared player (player.js).

import { bus } from '../universe/bus.js';
import './moon.js';
import { state, subscribe, current, toggle, select, next, prev, seek, setEmbedSlot, trackUrl, serviceOf, tracks, retry, warm, warmWhenIdle } from './player.js';

// A plain dark disc for songs that have no cover art.
const NO_COVER = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx=".38" cy=".32"><stop offset="0" stop-color="#3a3f4a"/><stop offset="1" stop-color="#0b0d11"/></radialGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="50" r="6" fill="#c9cdd4" opacity=".5"/></svg>');
const coverOf = (track) => track.cover || NO_COVER;
const SERVICE = { spotify: 'Spotify', soundcloud: 'SoundCloud' };

const pad = (n) => String(n).padStart(2, '0');
const time = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ':' + pad(s % 60);
};

const mini = document.querySelector('[data-music-mini]');
const player = document.querySelector('[data-music-player]');


if (player) setEmbedSlot(player.querySelector('[data-music-embed]'));
if (mini) initMini(mini);
if (player) initPlayer(player);

// ── Getting the player ready before it's needed ──────────────────────────
// Any sign of intent (hover, focus, touch on a music control, entering My
// Universe) starts loading the current song's player; it loads only once.
const intent = () => warm();
document.querySelectorAll('[data-music-open], [data-music-toggle], .mu-playlist').forEach((el) => {
  el.addEventListener('pointerenter', intent, { passive: true });
  el.addEventListener('focusin', intent);
  el.addEventListener('touchstart', intent, { passive: true });
});
bus.on('room', (room) => { if (room && room.id === 'universe') warm(); });
// In the background, once the intro is over and the page is idle.
if (document.documentElement.classList.contains('intro-open')) {
  const watch = new MutationObserver(() => {
    if (document.documentElement.classList.contains('intro-open')) return;
    watch.disconnect();
    warmWhenIdle();
  });
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
} else {
  warmWhenIdle();
}

// Retry buttons live inside the status lines.
document.addEventListener('click', (event) => {
  if (event.target.closest('[data-music-retry]')) retry();
});

// What the status line says: only what is really happening.
function statusHtml(s) {
  const track = current();
  const name = SERVICE[serviceOf(track)];
  if (s.error === 'failed') {
    return `Couldn’t load the ${name} player. <button class="music-retry" type="button" data-music-retry>Try again</button>`;
  }
  if (s.error === 'blocked') return 'Ready. Press play to start.';
  if (s.pending) return s.slow ? 'Still loading — the connection seems slow…' : 'Loading the song…';
  return '';
}

let lastPlaying = null;
subscribe((s) => {
  const track = current();
  document.querySelectorAll('[data-music-art]').forEach((img) => {
    if (img.getAttribute('src') !== coverOf(track)) img.src = coverOf(track);
  });
  document.querySelectorAll('[data-music-title]').forEach((node) => {
    node.textContent = track.title;
  });
  document.querySelectorAll('[data-music-artist]').forEach((node) => {
    node.textContent = track.artist;
  });
  document.querySelectorAll('[data-music-index]').forEach((node) => {
    node.textContent = pad(s.index + 1) + ' / ' + pad(tracks.length);
  });
  document.querySelectorAll('[data-music-link]').forEach((a) => {
    a.href = trackUrl(track);
    if (a.firstChild && a.firstChild.nodeType === 3) a.firstChild.textContent = 'Open in ' + SERVICE[serviceOf(track)] + ' ';
  });
  document.querySelectorAll('[data-music-toggle]').forEach((button) => {
    button.setAttribute('aria-pressed', String(s.playing));
    button.classList.toggle('is-pending', s.pending);
    if (s.pending) button.setAttribute('aria-busy', 'true');
    else button.removeAttribute('aria-busy');
    button.setAttribute('aria-label', (s.pending ? 'Loading ' : s.playing ? 'Pause ' : 'Play ') + track.title + ' by ' + track.artist);
  });
  const status = statusHtml(s);
  document.querySelectorAll('[data-music-status]').forEach((node) => {
    if (node.dataset.shown !== status) { node.dataset.shown = status; node.innerHTML = status; }
  });
  document.documentElement.classList.toggle('music-playing', s.playing);
  document.documentElement.classList.toggle('music-loading', s.pending);
  document.documentElement.classList.toggle('music-unavailable', s.unavailable);

  if (s.playing !== lastPlaying) {
    lastPlaying = s.playing;
    bus.emit('music:playing', s.playing);
  }
});

// ── Compact panel (header) ───────────────────────────────────────────────
function initMini(container) {
  const opener = container.querySelector('[data-music-open]');
  const panel = container.querySelector('.music-panel');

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
    warm(); // the panel is open: the visitor is likely to press play
    panel.hidden = false;
    opener.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => container.classList.add('is-open'));
    panel.querySelector('[data-music-toggle]').focus({ preventScroll: true });
    document.addEventListener('pointerdown', onOutsidePointer);
    document.addEventListener('keydown', onKeydown);
  }
  function close() {
    container.classList.remove('is-open');
    opener.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutsidePointer);
    document.removeEventListener('keydown', onKeydown);
    setTimeout(() => {
      if (!container.classList.contains('is-open')) panel.hidden = true;
    }, 260);
  }

  opener.addEventListener('click', () => {
    if (container.classList.contains('is-open')) close();
    else open();
  });
  panel.querySelector('.music-close').addEventListener('click', () => {
    close();
    opener.focus();
  });
  panel.querySelector('[data-music-toggle]').addEventListener('click', toggle);
  panel.querySelector('[data-music-prev]').addEventListener('click', prev);
  panel.querySelector('[data-music-next]').addEventListener('click', next);
  panel.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', close));
  window.addEventListener('room:change', () => {
    if (container.classList.contains('is-open')) close();
  });
}

// ── Full player (My Universe) ────────────────────────────────────────────
function initPlayer(root) {
  const disc = root.querySelector('.mu-disc');
  const range = root.querySelector('.mu-progress');
  const elapsed = root.querySelector('[data-music-elapsed]');
  const total = root.querySelector('[data-music-total]');
  const list = root.querySelector('.mu-playlist');
  let seeking = false;

  disc.addEventListener('click', toggle);
  root.querySelector('.mu-play').addEventListener('click', toggle);
  root.querySelector('[data-music-prev]').addEventListener('click', prev);
  root.querySelector('[data-music-next]').addEventListener('click', next);

  tracks.forEach((track, i) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mu-track';
    button.dataset.index = String(i);
    button.innerHTML = `<span class="mu-track-num">${pad(i + 1)}</span><img alt="" width="44" height="44" loading="lazy" decoding="async"><span class="mu-track-text"><span class="mu-track-title"></span><span class="mu-track-artist"></span></span><span class="mu-track-state" aria-hidden="true"></span>`;
    button.querySelector('img').src = coverOf(track);
    button.querySelector('.mu-track-title').textContent = track.title;
    button.querySelector('.mu-track-artist').textContent = track.artist;
    button.addEventListener('click', () => {
      if (i === state.index) toggle();
      else select(i, { play: true });
    });
    li.appendChild(button);
    list.appendChild(li);
  });

  range.addEventListener('input', () => {
    seeking = true;
    elapsed.textContent = time((range.value / 1000) * state.duration);
  });
  range.addEventListener('change', () => {
    seek(range.value / 1000);
    seeking = false;
  });

  subscribe((s) => {
    list.querySelectorAll('.mu-track').forEach((button) => {
      const isCurrent = Number(button.dataset.index) === s.index;
      if (isCurrent) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.classList.toggle('is-playing', isCurrent && s.playing);
      const t = tracks[Number(button.dataset.index)];
      button.setAttribute('aria-label', (isCurrent && s.playing ? 'Pause ' : 'Play ') + t.title + ' by ' + t.artist);
    });
    range.disabled = !s.duration;
    if (!seeking) {
      range.value = s.duration ? String(Math.round((s.position / s.duration) * 1000)) : '0';
      elapsed.textContent = time(s.position);
    }
    total.textContent = s.duration ? time(s.duration) : '–:––';
    range.style.setProperty('--value', range.value / 1000);
    root.classList.toggle('has-embed', s.ready);
  });
}
