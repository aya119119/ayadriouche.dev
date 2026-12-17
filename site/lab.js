// The projects stage: one project at a time. Arrows, the list, the ←/→ keys
// and swipes move between projects. Without JavaScript every card stays
// readable as a plain list.

import { bus } from '../universe/bus.js';

const lab = document.querySelector('[data-lab]');
if (lab) init(lab);

function init(root) {
  const cards = Array.from(root.querySelectorAll('.lab-card'));
  const buttons = Array.from(root.querySelectorAll('.lab-list button'));
  const stage = root.querySelector('.lab-stage');
  let index = 0;

  root.classList.add('lab-ready');

  function show(i, { focus = false } = {}) {
    index = (i + cards.length) % cards.length;
    cards.forEach((card, k) => {
      const on = k === index;
      card.hidden = !on;
      card.classList.toggle('is-current', on);
    });
    buttons.forEach((b, k) => {
      if (k === index) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    const slug = cards[index].dataset.slug;
    root.dataset.current = slug;
    if (focus) cards[index].querySelector('.lab-view').focus({ preventScroll: true });
  }

  root.querySelector('.lab-arrow--prev').addEventListener('click', () => show(index - 1));
  root.querySelector('.lab-arrow--next').addEventListener('click', () => show(index + 1));
  buttons.forEach((b, k) => b.addEventListener('click', () => show(k, { focus: true })));

  // ← / → while the Projects room is open (not while typing).
  document.addEventListener('keydown', (event) => {
    if (bus.state.room !== 'projects' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest && event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      show(index - 1);
    }
  });

  // Horizontal swipes on the stage.
  let touch = null;
  stage.addEventListener('touchstart', (event) => {
    if (event.touches.length === 1) touch = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { passive: true });
  stage.addEventListener('touchend', (event) => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.x;
    const dy = event.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });

  // Opening a case study keeps the stage on that project when you come back.
  window.addEventListener('room:change', () => {
    const slug = document.body.dataset.case;
    if (slug) {
      const k = cards.findIndex((c) => c.dataset.slug === slug);
      if (k >= 0) index = k;
    }
    if (bus.state.room === 'projects') show(index);
  });

  show(0);
}
