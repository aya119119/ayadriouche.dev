// Page behaviour that isn't rooms, 3D or music: the mobile menu, the loader,
// expandable experiences, the curved experience path, the constellation
// lines between achievements, and the contact form.

import { bus } from '../universe/bus.js';

const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Loader: shown only until the universe is ready (or known unavailable) ──
const loader = document.querySelector('.loader');
function dismissLoader() {
  if (!loader || loader.classList.contains('is-done')) return;
  loader.classList.add('is-done');
  setTimeout(() => loader.remove(), 700);
}
bus.on('universe:ready', () => setTimeout(dismissLoader, reducedMotion ? 0 : 250));
bus.on('universe:unavailable', dismissLoader);
setTimeout(dismissLoader, 3500); // never hold the content back for long
if (root.classList.contains('webgl-ready') || root.classList.contains('no-webgl')) dismissLoader();

// ── Menu (below the desktop breakpoint) ────────────────────────────────────
const toggle = document.querySelector('.menu-toggle');
const nav = document.getElementById('site-nav');
if (toggle && nav) {
  const label = toggle.querySelector('.menu-toggle-label');
  const set = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    root.classList.toggle('menu-open', open);
    if (label) label.textContent = open ? 'Close' : 'Menu';
  };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    set(open);
    if (open) nav.querySelector('a')?.focus({ preventScroll: true });
  });
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) set(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.classList.contains('menu-open')) {
      set(false);
      toggle.focus();
    }
  });
  window.matchMedia('(min-width: 1201px)').addEventListener('change', (event) => {
    if (event.matches) set(false);
  });
}

// ── Experiences: expandable entries and the curved path through them ───────
document.querySelectorAll('.xp-toggle').forEach((button) => {
  const panel = document.getElementById(button.getAttribute('aria-controls'));
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('span').textContent = open ? 'Less' : 'Details';
    panel.hidden = !open;
    button.closest('.xp-entry').classList.toggle('is-open', open);
    requestAnimationFrame(drawAll);
  });
});

function smoothPath(points) {
  if (!points.length) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const my = (a.y + b.y) / 2;
    d += ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
  }
  return d;
}

// Layout positions (offsets), so room transitions' transforms don't skew them.
function nodeCentres(container, selector) {
  return Array.from(container.querySelectorAll(selector))
    .filter((node) => node.offsetParent !== null)
    .map((node) => {
      let x = node.offsetWidth / 2;
      let y = node.offsetHeight / 2;
      for (let n = node; n && n !== container; n = n.offsetParent) {
        x += n.offsetLeft;
        y += n.offsetTop;
      }
      return { x: Math.round(x), y: Math.round(y) };
    });
}

function drawExperiences() {
  const xp = document.querySelector('.xp');
  if (!xp) return;
  const svg = xp.querySelector('.xp-path');
  const points = nodeCentres(xp, '.xp-node');
  if (points.length < 2) return;
  svg.setAttribute('width', xp.offsetWidth);
  svg.setAttribute('height', xp.offsetHeight);
  // Extend the orbit a little beyond the first and last stations.
  const first = { x: points[0].x - 30, y: Math.max(0, points[0].y - 80) };
  const last = points[points.length - 1];
  const tail = { x: last.x - 40, y: last.y + 90 };
  svg.querySelector('path').setAttribute('d', smoothPath([first, ...points, tail]));
}

function drawConstellation() {
  const box = document.querySelector('.constellation');
  if (!box) return;
  const svg = box.querySelector('.constellation-lines');
  const points = nodeCentres(box, '.star-node');
  svg.setAttribute('width', box.offsetWidth);
  svg.setAttribute('height', box.offsetHeight);
  svg.innerHTML = '';
  for (let i = 1; i < points.length; i++) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', points[i - 1].x);
    line.setAttribute('y1', points[i - 1].y);
    line.setAttribute('x2', points[i].x);
    line.setAttribute('y2', points[i].y);
    line.style.setProperty('--i', i);
    svg.appendChild(line);
  }
}

function drawAll() {
  drawExperiences();
  drawConstellation();
}

let drawPending = false;
function scheduleDraw() {
  if (drawPending) return;
  drawPending = true;
  requestAnimationFrame(() => {
    drawPending = false;
    drawAll();
  });
}
window.addEventListener('resize', scheduleDraw);
window.addEventListener('room:change', () => setTimeout(scheduleDraw, 50));
window.addEventListener('load', scheduleDraw);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleDraw);
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(scheduleDraw);
  document.querySelectorAll('.xp, .constellation').forEach((el) => observer.observe(el));
}
scheduleDraw();

// ── Contact form ───────────────────────────────────────────────────────────
// Sends through FormSubmit (the form's action) and shows the result in place.
// If the service can't be reached, offers the same message as an email.
const form = document.getElementById('contact-form');
const status = document.getElementById('form-status');
if (form && status) {
  const submit = form.querySelector('button[type="submit"]');
  const label = submit.firstElementChild;
  const inbox = 'aya.driouche@eidia.ueuromed.org';
  const fields = ['name', 'email', 'message'].map((name) => form.elements[name]);

  function say(text, state, mailto) {
    status.textContent = text;
    if (state) status.dataset.state = state;
    else status.removeAttribute('data-state');
    if (mailto) {
      const link = document.createElement('a');
      link.href = mailto;
      link.textContent = 'Send it from your email app instead';
      status.append(' ', link);
    }
  }

  function check() {
    let first = null;
    fields.forEach((field) => {
      const value = field.value.trim();
      const bad = !value || (field.type === 'email' && !field.checkValidity());
      field.closest('.form-field').classList.toggle('is-invalid', bad);
      field.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad && !first) first = field;
    });
    return first;
  }
  fields.forEach((field) => field.addEventListener('input', () => {
    if (field.closest('.form-field').classList.contains('is-invalid')) check();
  }));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    say('');
    const missing = check();
    if (missing) {
      say(missing.type === 'email' && missing.value ? 'That email address doesn’t look right.' : 'Please fill in your name, email and message.', 'error');
      missing.focus();
      return;
    }
    // A filled spam trap means a bot: pretend it worked.
    if (form.elements._honey && form.elements._honey.value) {
      form.reset();
      say('Thank you — your message is on its way.', 'success');
      return;
    }
    const data = new FormData(form);
    const mailto = `mailto:${inbox}?subject=${encodeURIComponent('Hello from ' + data.get('name'))}&body=${encodeURIComponent(data.get('message') + '\n\n— ' + data.get('name') + ' (' + data.get('email') + ')')}`;
    submit.disabled = true;
    form.classList.add('is-sending');
    label.textContent = 'Sending…';
    try {
      const response = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || String(result.success) !== 'true') throw new Error(result.message || 'HTTP ' + response.status);
      form.reset();
      fields.forEach((field) => field.closest('.form-field').classList.remove('is-invalid'));
      say('Thank you — your message is on its way. I’ll reply by email.', 'success');
    } catch (error) {
      console.error('Contact form submission failed:', error);
      // FormSubmit refuses messages until its one-time activation link
      // (emailed to the inbox) has been clicked: say so plainly.
      if (/activat/i.test(error.message)) say('This form is waiting to be activated, so your message couldn’t be delivered yet.', 'error', mailto);
      else say('Your message couldn’t be sent right now.', 'error', mailto);
    } finally {
      submit.disabled = false;
      form.classList.remove('is-sending');
      label.textContent = 'Send message';
    }
  });
}

// ── Media: show images and demo videos once their files exist ─────────────
// tools/build_case_studies.py writes media.json, the list of slot files that
// are present; each listed slot's placeholder is replaced by the real file.
fetch('media.json', { cache: 'no-cache' })
  .then((response) => (response.ok ? response.json() : []))
  .then((present) => {
    const have = new Set(present);
    document.querySelectorAll('[data-src]').forEach((figure) => {
      const src = figure.dataset.src;
      if (!have.has(src)) return;
      const img = document.createElement('img');
      img.src = src;
      img.alt = figure.dataset.alt || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      figure.replaceChildren(img);
      figure.classList.add('has-media');
    });
    document.querySelectorAll('[data-video]').forEach((figure) => {
      const src = figure.dataset.video;
      if (!have.has(src)) return;
      const video = document.createElement('video');
      video.src = src;
      video.controls = true;
      video.playsInline = true;
      video.muted = true;
      video.preload = 'metadata';
      video.setAttribute('aria-label', figure.dataset.alt || 'Demo video');
      figure.replaceChildren(video);
      figure.classList.add('has-media');
    });
  })
  .catch(() => {});

// Monochrome logos in the markup: <span class="icon" data-icon="github">.
document.querySelectorAll('[data-icon]').forEach((icon) => {
  icon.style.setProperty('--icon', `url("${new URL(`images/icons/${icon.dataset.icon}.svg`, document.baseURI).href}")`);
});

const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());

// ── Project worlds: hovering or focusing a project lights its world in 3D ──
let hovered = null;
function projectFrom(event) {
  const link = event.target.closest && event.target.closest('[data-project]');
  const slug = link ? link.dataset.project : null;
  if (slug !== hovered) {
    hovered = slug;
    bus.emit('project:hover', slug);
  }
}
document.addEventListener('pointerover', projectFrom);
document.addEventListener('focusin', projectFrom);
window.addEventListener('room:change', () => {
  hovered = null;
  bus.emit('project:hover', null);
});

// ── Copy-to-clipboard links (Discord has no profile URL by username) ────────
document.querySelectorAll('[data-copy]').forEach((button) => {
  const hint = button.querySelector('.contact-copy-hint');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      if (hint) hint.textContent = 'Copied';
    } catch (error) {
      if (hint) hint.textContent = 'Select to copy';
    }
    setTimeout(() => {
      if (hint) hint.textContent = button.dataset.copyIdle ?? 'Copy';
    }, 2000);
  });
});

// ── Résumé: downloads once resume/Aya-Driouche-Resume.pdf is in media.json ──
fetch('media.json', { cache: 'no-cache' })
  .then((response) => (response.ok ? response.json() : []))
  .catch(() => [])
  .then((present) => {
    const note = document.querySelector('.resume-note');
    document.querySelectorAll('[data-resume]').forEach((link) => {
      if (present.includes(link.dataset.resume)) return;
      link.classList.add('is-pending');
      link.setAttribute('aria-disabled', 'true');
      link.removeAttribute('download');
      link.addEventListener('click', (event) => {
        event.preventDefault();
        if (note) note.textContent = 'My résumé is on its way — email me in the meantime and I’ll send it.';
        if (!link.classList.contains('contact-resume')) link.dataset.tip = 'Coming soon';
        setTimeout(() => delete link.dataset.tip, 2200);
      });
    });
  });

document.querySelectorAll('.js-year').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

// ── Case studies: highlight the chapter you're reading in the side index ────
document.querySelectorAll('.cs-toc').forEach((toc) => {
  const room = toc.closest('.room');
  const links = Array.from(toc.querySelectorAll('a[href^="#"]:not(.cs-toc-back)'));
  const chapters = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  if (!room || !chapters.length) return;
  const mark = (id) => links.forEach((a) => {
    if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  mark(chapters[0].id);
  room.addEventListener('scroll', () => {
    const line = window.innerHeight * 0.35;
    let current = chapters[0];
    chapters.forEach((c) => {
      if (c.getBoundingClientRect().top < line) current = c;
    });
    mark(current.id);
  }, { passive: true });
});

// Case-study rooms: reveal "Back to top" after scrolling a fair way down.
document.querySelectorAll('.case-study').forEach((section) => {
  const room = section.closest('.room');
  if (!room) return;
  room.addEventListener('scroll', () => {
    room.classList.toggle('is-scrolled', room.scrollTop > window.innerHeight * 0.9);
  }, { passive: true });
});
