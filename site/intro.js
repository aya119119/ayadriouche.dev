// The way in: "Hold to enter". A dark room, a small wireframe cube, and a
// ring that fills while you hold (pointer, touch, Space or Enter). Let go
// early and it rewinds. Entering tells the universe to draw the planet as a
// wireframe and then turn it into chrome (bus 'intro:enter').
//
// Shown only on the entrance, once per visit; direct links to a room and
// returning in the same session go straight in. Skip is always available.

import { bus } from '../universe/bus.js';

const root = document.documentElement;
const intro = document.querySelector('.intro');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOLD_MS = reducedMotion ? 500 : 1100;
// The hold step is off: visitors arrive straight away and the planet still
// draws itself as a wireframe and turns to chrome. Set to true to bring it back.
const HOLD_TO_ENTER = false;

function seen() {
  try { return sessionStorage.getItem('aya-entered') === '1'; } catch (error) { return false; }
}

function enter() {
  if (root.classList.contains('entered')) return;
  root.classList.add('entered');
  try { sessionStorage.setItem('aya-entered', '1'); } catch (error) { /* private mode */ }
  bus.emit('intro:enter');
  if (intro && !intro.hidden) {
    intro.classList.add('is-leaving');
    setTimeout(() => { intro.hidden = true; }, reducedMotion ? 0 : 900);
  }
}

if (!intro || !HOLD_TO_ENTER || location.hash || seen()) {
  enter();
} else {
  intro.hidden = false;
  root.classList.add('intro-open');
  const hold = intro.querySelector('.intro-hold');
  const label = intro.querySelector('.intro-label');
  let progress = 0;
  let holding = false;
  let last = 0;
  let raf = 0;

  function tick(now) {
    const dt = now - last;
    last = now;
    progress = Math.min(1, Math.max(0, progress + (holding ? dt / HOLD_MS : -dt / 400)));
    intro.style.setProperty('--p', progress.toFixed(3));
    if (progress >= 1) {
      raf = 0;
      root.classList.remove('intro-open');
      label.textContent = 'Welcome';
      enter();
      return;
    }
    if (holding || progress > 0) raf = requestAnimationFrame(tick);
    else raf = 0;
  }

  function start(event) {
    if (event) event.preventDefault();
    holding = true;
    intro.classList.add('is-holding');
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function stop() {
    holding = false;
    intro.classList.remove('is-holding');
    if (!raf && progress > 0) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  hold.addEventListener('pointerdown', start);
  window.addEventListener('pointerup', stop);
  hold.addEventListener('pointerleave', stop);
  hold.addEventListener('pointercancel', stop);
  hold.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    if (root.classList.contains('entered') || event.repeat) return;
    if (event.key === ' ' || event.key === 'Enter') start(event);
    if (event.key === 'Escape') enter();
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') stop();
  });
  intro.querySelector('.intro-skip').addEventListener('click', () => {
    root.classList.remove('intro-open');
    enter();
  });
  hold.focus({ preventScroll: true });
}
