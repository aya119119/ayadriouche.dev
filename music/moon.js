// The music disc — the portfolio's signature object.
//
// One element, never two: it rests beside the wordmark, and when you enter
// My Universe it lifts off, arcs across the screen and settles into its place
// in the player. Leave My Universe (or scroll its place out of view) and it
// flies home again. While it travels the 3D camera leans gently after it
// (bus 'moon:travel'), and its chrome rim takes the light of the room it is in.
//
// The disc is purely visual (pointer-events: none). The buttons it rests on —
// the header slot and the My Universe disc button — are the real controls.

import { bus } from '../universe/bus.js';

const moon = document.querySelector('.music-moon');
const headerSlot = document.querySelector('[data-music-open]');
const bigSlot = document.querySelector('.mu-disc');
const header = document.querySelector('.site-header');
const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (moon && headerSlot) init();

function init() {
  const BASE = 240; // the disc's layout size in CSS px; it is scaled onto each slot
  let where = null;
  let from = null;
  let t = 1;
  let shown = { x: 0, y: 0, s: 0.14, r: 0 };
  let running = false;
  let followUntil = 0;
  let last = 0;
  let spin = 0;
  let wasTravelling = false;

  // Ease out with a little settle at the end, like an object coming to rest.
  const settle = (x) => {
    const e = 1 - Math.pow(1 - x, 3);
    return e + Math.sin(x * Math.PI) * 0.04 * (1 - x);
  };

  function rectOf(slot) {
    const r = slot.getBoundingClientRect();
    return { x: r.left, y: r.top, s: r.width / BASE, w: r.width };
  }

  function choose() {
    if (bigSlot && bus.state.room === 'universe') {
      const r = bigSlot.getBoundingClientRect();
      const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
      const visible = r.width > 20 && r.top + r.height * 0.45 > headerBottom && r.top < window.innerHeight - r.height * 0.3;
      if (visible) return 'big';
    }
    return 'header';
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    const target = choose();
    if (target !== where) {
      from = { ...shown };
      t = where === null || reducedMotion ? 1 : 0;
      where = target;
      moon.dataset.where = where;
      bus.emit('moon:place', { where });
    }
    const slot = where === 'big' ? bigSlot : headerSlot;
    const goal = rectOf(slot);
    let travelling = false;
    if (t < 1) {
      t = Math.min(1, t + dt / 1.35);
      const e = settle(t);
      // An arc, not a slide: the disc lifts towards the centre of the screen
      // and turns over once on its way, like a record being carried.
      const midX = (from.x + goal.x) / 2;
      const lift = Math.sin(Math.PI * Math.min(1, e)) * Math.min(220, window.innerHeight * 0.22);
      shown = {
        x: from.x + (goal.x - from.x) * e + Math.sin(Math.PI * e) * (window.innerWidth / 2 - midX) * 0.25,
        y: from.y + (goal.y - from.y) * e - lift,
        s: from.s + (goal.s - from.s) * e,
        r: (where === 'big' ? 1 : -1) * 360 * e
      };
      travelling = true;
    } else {
      shown = { ...goal, r: 0 };
    }
    const playing = root.classList.contains('music-playing');
    if (playing && !reducedMotion) spin = (spin + dt * 28) % 360;
    const transform = `translate3d(${shown.x.toFixed(1)}px, ${shown.y.toFixed(1)}px, 0) scale(${shown.s.toFixed(4)})`;
    const visible = String(goal.w > 4 && !root.classList.contains('menu-open'));
    if (transform !== moon.style.transform || visible !== moon.dataset.visible || travelling || playing) {
      moon.style.transform = transform;
      moon.style.setProperty('--s', shown.s.toFixed(4));
      moon.style.setProperty('--turn', ((shown.r || 0) + spin).toFixed(1) + 'deg');
      moon.classList.toggle('is-large', shown.s > 0.45);
      moon.classList.toggle('is-travelling', travelling);
      moon.dataset.visible = visible;
    }
    // Let the camera lean after the disc while it flies (and let go when it lands).
    if (travelling || wasTravelling) bus.emit('moon:travel', { x: shown.x + (BASE * shown.s) / 2, y: shown.y + (BASE * shown.s) / 2, active: travelling });
    wasTravelling = travelling;

    const keepGoing = t < 1 || now < followUntil || bus.state.room === 'universe' || playing;
    if (keepGoing) requestAnimationFrame(frame);
    else running = false;
  }

  function kick(seconds = 1.6) {
    followUntil = Math.max(followUntil, performance.now() + seconds * 1000);
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  window.addEventListener('room:change', () => kick(2));
  window.addEventListener('resize', () => kick(0.5));
  document.addEventListener('scroll', () => kick(0.3), { capture: true, passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => kick(0.5));
  // Menu overlay and play state both live on <html>.
  new MutationObserver(() => kick(0.4)).observe(root, { attributes: true, attributeFilter: ['class'] });
  moon.hidden = false;
  kick(1);
}
