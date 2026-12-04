// Music controls: the compact panel opened from the moon beside the
// wordmark, and the full player in My Universe. Both drive the one shared
// player (player.js); the moon itself is positioned by moon.js.

import { bus } from '../universe/bus.js';
import { state, subscribe, current, toggle, select, next, prev, seek, setEmbedSlot, trackUrl, tracks } from './player.js';
import './moon.js';

const pad = (n) => String(n).padStart(2, '0');
const time = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ':' + pad(s % 60);
};

const mini = document.querySelector('[data-music-mini]');
const player = document.querySelector('[data-music-player]');
const moon = document.querySelector('.music-moon');

if (player) setEmbedSlot(player.querySelector('[data-music-embed]'));
if (mini) initMini(mini);
if (player) initPlayer(player);

let lastPlaying = null;
subscribe((s) => {
  const track = current();
  document.querySelectorAll('[data-music-art]').forEach((img) => {
    if (img.getAttribute('src') !== track.cover) img.src = track.cover;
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
  });
  document.querySelectorAll('[data-music-toggle]').forEach((button) => {
    button.setAttribute('aria-pressed', String(s.playing));
    button.setAttribute('aria-label', (s.playing ? 'Pause ' : 'Play ') + track.title + ' by ' + track.artist);
  });
  document.documentElement.classList.toggle('music-playing', s.playing);
  document.documentElement.classList.toggle('music-loading', s.loading);
  document.documentElement.classList.toggle('music-unavailable', s.unavailable);
  if (moon) moon.classList.toggle('is-playing', s.playing);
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
  // The opener is the moon's slot: hide the "open" affordance while the moon is away.
  bus.on('moon:place', ({ where }) => {
    container.classList.toggle('moon-away', where !== 'header');
  });
}

// ── Full player (My Universe) ────────────────────────────────────────────
function initPlayer(root) {
  const disc = root.querySelector('.mu-disc');
  const range = root.querySelector('.mu-progress');
  const elapsed = root.querySelector('[data-music-elapsed]');
  const total = root.querySelector('[data-music-total]');
  const list = root.querySelector('.mu-playlist');
  const status = root.querySelector('.mu-status');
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
    button.querySelector('img').src = track.cover;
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
    status.textContent = s.unavailable ? 'The Spotify player couldn’t load here. Open the song on Spotify instead.'
      : s.loading ? 'Loading the Spotify player…'
      : '';
    root.classList.toggle('has-embed', s.ready);
  });
}
