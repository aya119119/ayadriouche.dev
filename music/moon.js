// The music moon: one element that is both the small disc beside the
// wordmark and the large disc in My Universe. It travels between the two
// slots (and follows the room as it scrolls); the chrome orbit ring drawn by
// the universe's HUD pass follows this element.
//
// The moon is purely visual (pointer-events: none); the slots underneath it
// are the real buttons.

import { bus } from '../universe/bus.js';

const moon = document.querySelector('.music-moon');
const headerSlot = document.querySelector('[data-music-open]');
const bigSlot = document.querySelector('.mu-disc');
const header = document.querySelector('.site-header');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (moon && headerSlot) init();

function init() {
  const BASE = 240; // the moon's layout size in CSS px; it is scaled to each slot
  let where = null;
  let from = null;
  let t = 1;
  let shown = { x: 0, y: 0, s: 0.1 };
  let running = false;
  let followUntil = 0;
  let last = 0;

  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function rectOf(slot) {
    const r = slot.getBoundingClientRect();
    return { x: r.left, y: r.top, s: r.width / BASE, w: r.width, h: r.height };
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
    if (t < 1) {
      t = Math.min(1, t + dt / 1.15);
      const e = ease(t);
      // Arc slightly upwards while travelling, like an orbit rather than a slide.
      const arc = Math.sin(Math.PI * e) * -40;
      shown = {
        x: from.x + (goal.x - from.x) * e,
        y: from.y + (goal.y - from.y) * e + arc,
        s: from.s + (goal.s - from.s) * e
      };
    } else {
      shown = goal;
    }
    const transform = `translate3d(${shown.x.toFixed(1)}px, ${shown.y.toFixed(1)}px, 0) scale(${shown.s.toFixed(4)})`;
    const visible = String(goal.w > 4 && !document.documentElement.classList.contains('menu-open'));
    // Only touch the DOM (and wake the renderer for the ring) when something changed.
    if (transform !== moon.style.transform || visible !== moon.dataset.visible) {
      moon.style.transform = transform;
      moon.classList.toggle('is-large', shown.s > 0.45);
      moon.dataset.visible = visible;
      if (bus.universe) bus.universe.wake(0.25);
    }

    const keepGoing = t < 1 || now < followUntil || bus.state.room === 'universe';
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

  window.addEventListener('room:change', () => kick(1.8));
  window.addEventListener('resize', () => kick(0.5));
  document.addEventListener('scroll', () => kick(0.3), { capture: true, passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => kick(0.5));
  // The menu overlay hides the moon (and its ring).
  new MutationObserver(() => kick(0.3)).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  moon.hidden = false;
  kick(1);
}
