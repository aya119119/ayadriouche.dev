// The archive: a personal shelf in My Universe. Each shelf holds a different
// kind of object — record sleeves, book spines, podcast waves, screens,
// research sheets, idea notes. Pull one out to read about it; the music
// sleeves play their song on the travelling disc.

import { shelves } from './data.js';
import { tracks } from '../music/tracks.js';
import { select, state } from '../music/player.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

const isTodo = (text) => /^\[To add/.test(text || '');

function init(section) {
  // Only shelves with something real on them (the rest wait in data.js).
  const ready = shelves.filter((s) => s.fromTracks || s.items.some((item) => !/^\[To add/.test(item.title)));
  const tabs = section.querySelector('.archive-tabs');
  const shelf = section.querySelector('.archive-shelf');
  const note = section.querySelector('.archive-note');
  let current = ready[0].id;

  const itemsOf = (s) => (s.fromTracks
    ? tracks.map((t, i) => ({ title: t.title, by: t.artist, cover: t.cover, track: i, note: '' }))
    : s.items.filter((item) => !isTodo(item.title)));

  ready.forEach((s) => {
    const tab = el('button', 'archive-tab');
    tab.type = 'button';
    tab.id = 'archive-tab-' + s.id;
    tab.setAttribute('role', 'tab');
    tab.dataset.shelf = s.id;
    tab.append(el('span', 'archive-tab-name', s.name), el('span', 'archive-tab-count', String(itemsOf(s).length)));
    tab.addEventListener('click', () => show(s.id, true));
    tabs.append(tab);
  });

  // Arrow keys move between tabs (tablist pattern).
  tabs.addEventListener('keydown', (event) => {
    const list = Array.from(tabs.querySelectorAll('[role="tab"]'));
    const i = list.findIndex((t) => t.dataset.shelf === current);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const next = list[(i + step + list.length) % list.length];
    show(next.dataset.shelf, true);
    next.focus();
  });

  function describe(item, s) {
    note.innerHTML = '';
    note.append(el('span', 'archive-note-shelf', s.name));
    note.append(el('p', 'archive-note-title' + (isTodo(item.title) ? ' placeholder' : ''), item.title));
    if (item.by) note.append(el('p', 'archive-note-by', item.by));
    if (item.note) note.append(el('p', 'archive-note-text', item.note));
    if (item.track != null) note.append(el('p', 'archive-note-text', state.index === item.track && state.playing ? 'Playing on the disc.' : 'Sent to the disc.'));
    note.classList.add('is-shown');
  }

  function show(id, animate) {
    current = id;
    const s = ready.find((x) => x.id === id);
    tabs.querySelectorAll('[role="tab"]').forEach((t) => {
      const on = t.dataset.shelf === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    shelf.setAttribute('aria-labelledby', 'archive-tab-' + id);
    shelf.dataset.kind = s.kind;
    shelf.innerHTML = '';
    note.classList.remove('is-shown');
    note.innerHTML = '';
    const list = el('ul', 'archive-items');
    itemsOf(s).forEach((item, i) => {
      const li = el('li');
      li.style.setProperty('--i', i);
      const b = el('button', 'archive-item archive-item--' + s.kind + (isTodo(item.title) ? ' is-todo' : ''));
      b.type = 'button';
      const face = el('span', 'archive-face');
      if (item.cover) {
        const img = el('img');
        img.src = item.cover;
        img.alt = '';
        img.loading = 'lazy';
        face.append(img);
      }
      face.append(el('span', 'archive-face-title', isTodo(item.title) ? 'To add' : item.title));
      if (item.by) face.append(el('span', 'archive-face-by', item.by));
      b.append(face);
      b.setAttribute('aria-label', (isTodo(item.title) ? 'Empty: ' : '') + item.title + (item.by ? ', ' + item.by : ''));
      b.addEventListener('click', () => {
        list.querySelectorAll('.archive-item').forEach((x) => x.classList.toggle('is-out', x === b));
        if (item.track != null) select(item.track, { play: true });
        describe(item, s);
      });
      li.append(b);
      list.append(li);
    });
    shelf.append(list);
    if (animate) {
      shelf.classList.remove('is-entering');
      void shelf.offsetWidth;
      shelf.classList.add('is-entering');
    }
  }

  show(current, false);
}

const root = document.querySelector('.archive');
if (root) init(root);
