// The Celestial Gallery: every top-level section of <main> becomes a
// full-screen "room". One room is shown at a time; menu links open a room
// directly (no scrolling through the others), each room has its own URL
// (#about, #projects…), and scrolling past the end of a room moves to the
// next one. Long rooms scroll normally inside.
//
// Sections marked data-room-parent (the project case studies) are sub-rooms:
// they have their own URL (#projects/<name>), are left out of the main
// sequence and the room index, and scrolling past their ends moves between
// projects, back to the projects index, or on to the room after it.
//
// Without this script (or without module support) the page stays a normal
// long scrolling page.

const LABELS = {
  home: 'Entrance',
  about: 'About',
  experiences: 'Experiences',
  projects: 'Projects',
  toolkit: 'Toolkit',
  community: 'Achievements & community',
  universe: 'My universe',
  contact: 'Contact',
  meet: 'Meet me'
};

const SWITCH_LOCK_MS = 750; // matches the CSS room transition
const WHEEL_GESTURE_GAP_MS = 220; // a pause this long starts a new wheel gesture
const WHEEL_THRESHOLD = 28;
const SWIPE_THRESHOLD = 50;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const main = document.querySelector('main');
if (main) init(main);

function init(mainEl) {
  const root = document.documentElement;
  const baseTitle = document.title;
  const sections = Array.from(mainEl.children).filter((el) => el.tagName === 'SECTION' && el.id);
  if (!sections.length) return;

  // ── Build rooms ────────────────────────────────────────────────────────
  const rooms = sections.map((section) => {
    const el = document.createElement('div');
    el.className = 'room';
    const parent = section.dataset.roomParent || null;
    el.dataset.room = section.id;
    if (parent) el.dataset.parent = parent;
    el.tabIndex = -1;
    section.before(el);
    el.appendChild(section);
    return {
      id: section.id,
      label: section.dataset.roomLabel || LABELS[section.id] || section.id,
      parent,
      slug: parent ? section.id.replace(parent.replace(/s$/, '') + '-', '') : null,
      el,
      section,
      skip: false
    };
  });
  const last = rooms[rooms.length - 1];
  last.el.classList.add('room--last');
  const footer = document.querySelector('.site-footer');
  if (footer) last.el.appendChild(footer);

  const byId = new Map(rooms.map((room) => [room.id, room]));
  const navLinks = Array.from(document.querySelectorAll('.site-nav a[data-section]'));
  const indexList = document.querySelector('.room-index ol');
  let current = null;
  let lockedUntil = 0;

  // ── Tulips interlude: played only while its room is open; skipped if the video is missing ──
  const tulips = document.getElementById('tulips-video');
  if (tulips) {
    tulips.pause();
    tulips.removeAttribute('autoplay');
    const missing = () => {
      const room = byId.get('organic-interlude');
      if (room && !room.skip) {
        room.skip = true;
        buildIndex();
      }
    };
    if (tulips.networkState === HTMLMediaElement.NETWORK_NO_SOURCE || tulips.error) missing();
    tulips.addEventListener('error', missing);
    tulips.querySelectorAll('source').forEach((source) => source.addEventListener('error', missing));
  }

  function syncMedia() {
    if (!tulips) return;
    if (current && current.id === 'organic-interlude' && !reducedMotion) tulips.play().catch(() => {});
    else tulips.pause();
  }

  // ── Room index (right edge) ───────────────────────────────────────────
  function buildIndex() {
    if (!indexList) return;
    indexList.innerHTML = '';
    rooms.filter((room) => !room.skip && !room.parent).forEach((room) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.room = room.id;
      button.setAttribute('aria-label', room.label);
      const label = document.createElement('span');
      label.className = 'room-index-label';
      label.textContent = room.label;
      button.appendChild(label);
      item.appendChild(button);
      indexList.appendChild(item);
    });
    syncIndicators();
  }

  if (indexList) {
    indexList.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-room]');
      if (button) go(button.dataset.room, { push: true });
    });
  }

  function syncIndicators() {
    const key = current && (current.parent || current.id);
    navLinks.forEach((link) => {
      if (current && link.dataset.section === key) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (indexList) {
      indexList.querySelectorAll('button').forEach((button) => {
        if (current && button.dataset.room === key) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
    }
  }

  // ── Reveals: animate content as it scrolls into view within its room ──
  if ('IntersectionObserver' in window && !reducedMotion) {
    root.classList.add('js-ready');
    rooms.forEach((room) => {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { root: room.el, threshold: 0.12 });
      room.el.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
    });
  }

  // Whatever is already on screen when a room opens is revealed straight
  // away (the observer above handles everything that scrolls in later).
  function revealInView(room) {
    requestAnimationFrame(() => {
      const limit = window.innerHeight * 0.92;
      room.el.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < limit && r.bottom > 0) el.classList.add('is-visible');
      });
    });
  }

  // ── Navigation ────────────────────────────────────────────────────────
  function roomFor(element) {
    const el = element && element.closest('.room');
    return el ? byId.get(el.dataset.room) : null;
  }

  function sequence() {
    return rooms.filter((room) => !room.parent && (!room.skip || room === current));
  }

  function urlFor(room) {
    if (room.parent) return '#' + room.parent + '/' + room.slug;
    return room === rooms[0] ? location.pathname + location.search : '#' + room.id;
  }

  function scrollWithin(room, target) {
    if (!target || target === room.section) {
      room.el.scrollTop = 0;
      return;
    }
    const offset = target.getBoundingClientRect().top - room.el.getBoundingClientRect().top + room.el.scrollTop;
    const header = document.querySelector('.site-header');
    room.el.scrollTop = Math.max(0, offset - (header ? header.offsetHeight : 0) - 16);
  }

  function go(id, { push = false, instant = false, target = null, focus = true, fromEnd = false } = {}) {
    const next = typeof id === 'string' ? byId.get(id) : id;
    if (!next) return;

    if (next === current) {
      if (target && target !== next.section) target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      else next.el.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      if (push) history.pushState({ room: next.id }, '', urlFor(next));
      return;
    }

    const previous = current;
    const goingDown = !previous || rooms.indexOf(next) > rooms.indexOf(previous);

    // Place the incoming room on the side it arrives from, without animating.
    next.el.classList.add('no-transition');
    next.el.classList.remove('to-above', 'to-below', 'from-above');
    if (!goingDown) next.el.classList.add('from-above');
    next.el.inert = false;
    void next.el.offsetWidth;
    if (!instant) next.el.classList.remove('no-transition');
    next.el.classList.remove('from-above');
    next.el.classList.add('is-active');
    if (fromEnd) next.el.scrollTop = next.el.scrollHeight;
    else scrollWithin(next, target);
    if (instant) {
      void next.el.offsetWidth;
      next.el.classList.remove('no-transition');
    }

    if (previous) {
      previous.el.classList.remove('is-active');
      previous.el.classList.add(goingDown ? 'to-above' : 'to-below');
      previous.el.inert = true;
      const leaving = previous.el;
      setTimeout(() => {
        if (!leaving.classList.contains('is-active')) leaving.classList.remove('to-above', 'to-below');
      }, SWITCH_LOCK_MS);
    }

    current = next;
    lockedUntil = performance.now() + (instant || reducedMotion ? 250 : SWITCH_LOCK_MS);
    document.body.dataset.room = next.parent || next.id;
    if (next.parent) document.body.dataset.case = next.slug;
    else delete document.body.dataset.case;
    document.title = next === rooms[0] ? baseTitle
      : next.parent ? next.label + ' · ' + byId.get(next.parent).label + ' · AYA.'
      : next.label + ' · AYA.';
    if (push) history.pushState({ room: next.id }, '', urlFor(next));
    syncIndicators();
    syncMedia();
    if (focus) next.el.focus({ preventScroll: true });
    revealInView(next);
    window.dispatchEvent(new CustomEvent('room:change', { detail: { id: next.id } }));
  }

  function step(direction) {
    let next;
    if (current.parent) {
      // Inside a case study: move between projects, then out to the index or onwards.
      const siblings = rooms.filter((room) => room.parent === current.parent);
      const index = siblings.indexOf(current);
      next = siblings[index + direction];
      if (!next) {
        const order = sequence();
        const parentIndex = order.indexOf(byId.get(current.parent));
        next = direction < 0 ? order[parentIndex] : order[parentIndex + 1];
      }
    } else {
      const order = sequence();
      next = order[order.indexOf(current) + direction];
    }
    // Scrolling backwards arrives at the end of the previous room, as on a normal page.
    if (next) go(next, { push: true, fromEnd: direction < 0 });
  }

  function resolveHash(hash) {
    let id = decodeURIComponent((hash || '').replace(/^#/, ''));
    if (!id) return { room: rooms[0], target: null };
    // Sub-room URLs: #projects/<slug> → section #project-<slug>.
    const nested = id.match(/^([\w-]+)\/([\w-]+)$/);
    if (nested) id = nested[1].replace(/s$/, '') + '-' + nested[2];
    const element = document.getElementById(id);
    const room = element ? roomFor(element) : null;
    return room ? { room, target: element } : { room: rooms[0], target: null };
  }

  // Any in-page link (menu, wordmark, "scroll to explore", panel links…).
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    if (hash === '#main') {
      event.preventDefault();
      if (current) current.el.focus();
      return;
    }
    const { room, target } = resolveHash(hash);
    if (room === rooms[0] && hash !== '#' && hash !== '#home' && !document.getElementById(hash.slice(1))) return;
    event.preventDefault();
    go(room, { push: true, target });
  });

  window.addEventListener('popstate', () => {
    const { room, target } = resolveHash(location.hash);
    go(room, { target });
  });

  // ── Scrolling between rooms ───────────────────────────────────────────
  // A room changes only when a *new* gesture starts while the room is
  // already scrolled to its end, so momentum never skips a room and long
  // rooms always scroll normally first.

  const atTop = (el) => el.scrollTop <= 1;
  const atBottom = (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 2;

  function nestedScroller(target, dy) {
    for (let el = target; el && el !== current.el && el !== document.body; el = el.parentElement) {
      if (!(el instanceof HTMLElement)) continue;
      const style = getComputedStyle(el);
      if (!/(auto|scroll)/.test(style.overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
      if ((dy > 0 && !atBottom(el)) || (dy < 0 && !atTop(el))) return el;
    }
    return null;
  }

  let gesture = { last: 0, startTop: false, startBottom: false, total: 0, used: false };

  window.addEventListener('wheel', (event) => {
    if (!current || event.defaultPrevented || event.ctrlKey) return;
    let dy = event.deltaY;
    if (event.deltaMode === 1) dy *= 16;
    else if (event.deltaMode === 2) dy *= current.el.clientHeight;
    if (Math.abs(dy) < Math.abs(event.deltaX)) return;

    const now = performance.now();
    if (now - gesture.last > WHEEL_GESTURE_GAP_MS) {
      gesture = { last: now, startTop: atTop(current.el), startBottom: atBottom(current.el), total: 0, used: false };
    }
    gesture.last = now;

    if (now < lockedUntil || gesture.used) {
      event.preventDefault();
      return;
    }
    if (nestedScroller(event.target, dy)) return;

    // Wheel over the fixed header or room index: scroll the open room.
    if (!current.el.contains(event.target)) {
      if (event.target.closest && event.target.closest('.music-panel')) return;
      const before = current.el.scrollTop;
      current.el.scrollTop += dy;
      if (current.el.scrollTop !== before) {
        event.preventDefault();
        return;
      }
    }

    const forward = dy > 0;
    if (forward ? gesture.startBottom && atBottom(current.el) : gesture.startTop && atTop(current.el)) {
      event.preventDefault();
      gesture.total += Math.abs(dy);
      if (gesture.total >= WHEEL_THRESHOLD) {
        gesture.used = true;
        step(forward ? 1 : -1);
      }
    }
  }, { passive: false });

  let touch = null;
  window.addEventListener('touchstart', (event) => {
    if (!current || event.touches.length !== 1) {
      touch = null;
      return;
    }
    touch = {
      y: event.touches[0].clientY,
      x: event.touches[0].clientX,
      top: atTop(current.el),
      bottom: atBottom(current.el),
      target: event.target
    };
  }, { passive: true });

  window.addEventListener('touchend', (event) => {
    if (!touch || !current || performance.now() < lockedUntil) return;
    const end = event.changedTouches[0];
    const dy = touch.y - end.clientY;
    const dx = touch.x - end.clientX;
    const start = touch;
    touch = null;
    if (Math.abs(dy) < SWIPE_THRESHOLD || Math.abs(dy) < Math.abs(dx) * 1.4) return;
    if (start.target.closest && start.target.closest('.music-panel, .tk-detail, .tk-viewport, .lately-stage, .menu-open .site-nav')) return;
    if (dy > 0 && start.bottom && atBottom(current.el)) step(1);
    else if (dy < 0 && start.top && atTop(current.el)) step(-1);
  }, { passive: true });

  document.addEventListener('keydown', (event) => {
    if (!current || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target.closest && target.closest('input, textarea, select, [contenteditable], canvas, .music-panel, .lately-stage')) return;
    const down = event.key === 'PageDown' || event.key === 'ArrowDown' || (event.key === ' ' && !event.shiftKey);
    const up = event.key === 'PageUp' || event.key === 'ArrowUp' || (event.key === ' ' && event.shiftKey);
    if (!down && !up) return;
    if (event.key === ' ' && target.closest && target.closest('button, a')) return;
    if (performance.now() < lockedUntil) {
      event.preventDefault();
      return;
    }
    if (down && atBottom(current.el)) {
      event.preventDefault();
      step(1);
    } else if (up && atTop(current.el)) {
      event.preventDefault();
      step(-1);
    } else if (!current.el.contains(target)) {
      // Focus is outside the room (e.g. on the header): scroll the room ourselves.
      event.preventDefault();
      const amount = event.key.startsWith('Page') || event.key === ' ' ? current.el.clientHeight * 0.85 : 80;
      current.el.scrollBy({ top: down ? amount : -amount, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  });

  // ── Start ─────────────────────────────────────────────────────────────
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  rooms.forEach((room) => {
    room.el.inert = true;
  });
  root.classList.add('rooms-ready');
  window.scrollTo(0, 0);
  buildIndex();

  const initial = resolveHash(location.hash);
  const start = initial.room.skip ? rooms[0] : initial.room;
  go(start, { instant: true, target: initial.room.skip ? null : initial.target, focus: false });
  const keepHash = location.hash && initial.target && initial.target !== start.section;
  history.replaceState({ room: start.id }, '', keepHash ? location.hash : urlFor(start));
}
