// The Toolkit room. The editorial grid is the main, accessible interface and
// works on its own; when the 3D universe is available, the orbit system in
// the stage mirrors the grid's state (and can be clicked too).
//
//   select a category → its orbit turns towards the viewer, its techs are
//                        labelled, the others recede, the grid filters
//   select it again   → back to the full system
//   select a tech     → white ring around its body + detail panel
//   Escape            → closes the detail, then the category
//   hover a planet    → a faint ring and its name (mouse only)
//
// Phones (≤ 700px) show one zone at a time: swipe the stage, or use the arrows
// and dots under it, to move between categories; the tech's details open
// right under the visualisation. On very narrow screens (< 360px) the 3D view
// stays folded until "Explore in 3D" is pressed, so the list comes first.

import { bus } from '../universe/bus.js';
import { categories, techById, PROJECT_NAMES } from './data.js';

const section = document.getElementById('toolkit');
if (section) init(section);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function logo(name) {
  const span = el('span', 'icon');
  // Absolute URL: a relative url() in a custom property would resolve against the stylesheet.
  span.style.setProperty('--icon', `url("${new URL(`images/icons/${name}.svg`, document.baseURI).href}")`);
  span.setAttribute('aria-hidden', 'true');
  return span;
}

function projectName(slug) {
  const section = document.getElementById('project-' + slug);
  return (section && section.dataset.roomLabel) || PROJECT_NAMES[slug] || slug;
}

function init(root) {
  const catBar = root.querySelector('.tk-cats');
  const stage = root.querySelector('.tk-stage');
  const viewport = root.querySelector('.tk-viewport');
  const labels = root.querySelector('.tk-labels');
  const panel = root.querySelector('.tk-detail');
  const status = root.querySelector('.tk-status');
  const mobile = window.matchMedia('(max-width: 900px)');
  const soloMq = window.matchMedia('(max-width: 700px)');
  const compactMq = window.matchMedia('(max-width: 359px)');
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let soloIndex = 0; // the zone a phone shows while no category is open
  let expanded = false; // very narrow screens: the 3D view opened on demand

  const state = { category: null, tech: null, hoverCategory: null, hoverTech: null };
  const catButtons = new Map();
  const techButtons = new Map();
  const groups = new Map();

  // ── Grid ───────────────────────────────────────────────────────────────
  categories.forEach((cat) => {
    const button = el('button', 'tk-cat');
    button.type = 'button';
    button.dataset.category = cat.id;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'tk-group-panel-' + cat.id);
    button.append(el('span', 'tk-cat-num', cat.number), el('span', 'tk-cat-name', cat.name), el('span', 'tk-cat-count', String(cat.techs.length)));
    button.addEventListener('click', () => selectCategory(state.category === cat.id ? null : cat.id));
    button.addEventListener('pointerenter', () => hover({ hoverCategory: cat.id }));
    button.addEventListener('pointerleave', () => hover({ hoverCategory: null }));
    catBar.appendChild(button);
    catButtons.set(cat.id, button);

    // Each category opens its tools right underneath it (an accordion).
    const group = el('section', 'tk-group');
    group.id = 'tk-group-panel-' + cat.id;
    group.hidden = true;
    group.dataset.category = cat.id;
    group.setAttribute('aria-labelledby', 'tk-group-' + cat.id);
    const head = el('header', 'tk-group-head');
    const h = el('h3', 'tk-group-title', cat.name);
    h.id = 'tk-group-' + cat.id;
    head.append(el('span', 'tk-group-num', cat.number), h, el('p', 'tk-group-summary', cat.summary));
    const ul = el('ul', 'tk-techs');
    cat.techs.forEach((tech) => {
      const li = el('li');
      const b = el('button', 'tk-tech');
      b.type = 'button';
      b.dataset.tech = tech.id;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-controls', 'tk-detail');
      if (tech.logo) b.appendChild(logo(tech.logo));
      b.appendChild(el('span', 'tk-tech-name', tech.name));
      if (tech.projects.length) b.appendChild(el('span', 'tk-tech-count', tech.projects.length + (tech.projects.length === 1 ? ' project' : ' projects')));
      b.addEventListener('click', () => selectTech(state.tech === tech.id ? null : tech.id, { focusPanel: false }));
      b.addEventListener('pointerenter', () => hover({ hoverTech: tech.id }));
      b.addEventListener('pointerleave', () => hover({ hoverTech: null }));
      li.appendChild(b);
      ul.appendChild(li);
      techButtons.set(tech.id, b);
    });
    group.append(head, ul);
    catBar.appendChild(group);
    groups.set(cat.id, group);
  });

  // ── Logo wall: the tools behind the projects, most-used first ─────────────
  const wall = root.querySelector('.tk-wall-list');
  if (wall) {
    const used = categories.flatMap((cat) => cat.techs).filter((tech) => tech.logo && (tech.projects.length || ['git', 'vscode'].includes(tech.id)));
    used.sort((a, b) => b.projects.length - a.projects.length);
    used.forEach((tech) => {
      const li = el('li');
      const b = el('button', 'tk-logo');
      b.type = 'button';
      b.dataset.tech = tech.id;
      b.setAttribute('aria-controls', 'tk-detail');
      b.append(logo(tech.logo), el('span', 'tk-logo-name', tech.name));
      b.addEventListener('click', () => {
        selectTech(tech.id);
        // Bring the stage (and its detail panel) into view.
        const target = mobile.matches || bus.state.webgl === false ? panel : stage;
        target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      });
      li.append(b);
      wall.append(li);
    });
  }

  // ── Detail panel ───────────────────────────────────────────────────────
  function renderPanel() {
    const tech = state.tech && techById.get(state.tech);
    panel.hidden = !tech;
    root.classList.toggle('has-detail', !!tech);
    if (!tech) return;
    const cat = categories.find((c) => c.id === tech.category);
    panel.innerHTML = '';
    const close = el('button', 'tk-detail-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close details');
    close.addEventListener('click', () => {
      const id = state.tech;
      selectTech(null);
      techButtons.get(id)?.focus({ preventScroll: true });
    });
    const title = el('h3', 'tk-detail-title', tech.name);
    title.id = 'tk-detail-title';
    if (tech.logo) {
      const mark = logo(tech.logo);
      mark.classList.add('tk-detail-logo');
      panel.append(close, el('p', 'tk-detail-cat', cat.number + ' · ' + cat.name), mark, title);
    } else {
      panel.append(close, el('p', 'tk-detail-cat', cat.number + ' · ' + cat.name), title);
    }

    const dl = el('dl', 'tk-detail-list');
    const row = (label, node) => {
      const wrap = el('div');
      wrap.append(el('dt', null, label));
      const dd = el('dd');
      dd.append(node);
      wrap.append(dd);
      dl.append(wrap);
    };
    row('What it is', document.createTextNode(tech.what));
    // Unfinished fields ("[To add: …]") are never shown: the row is left out.
    if (tech.uses && !/^\[To add/.test(tech.uses)) row('How I used it', document.createTextNode(tech.uses));
    const links = (tech.projects || []).map((slug) => ({ label: projectName(slug), href: '#projects/' + slug }))
      .concat(tech.links || []);
    if (links.length) {
      const ul = el('ul', 'tk-detail-projects');
      links.forEach((link) => {
        const li = el('li');
        const a = el('a', null, link.label);
        a.href = link.href;
        a.append(el('span', null, ' →'));
        a.lastChild.setAttribute('aria-hidden', 'true');
        li.append(a);
        ul.append(li);
      });
      row(tech.projects.length ? 'Projects' : 'Where', ul);
    }
    panel.append(dl);
  }

  // Is the 3D view out of play (no WebGL, or folded on a very narrow screen)?
  const noStage = () => bus.state.webgl === false || (compactMq.matches && !expanded);
  // The zone a phone shows: the open category, else the last one shown.
  const soloId = () => (soloMq.matches ? (state.category || (state.tech && techById.get(state.tech).category) || categories[soloIndex].id) : null);

  function placePanel() {
    // With the 3D view: the panel lives in the stage (floating on desktop,
    // right under the visualisation on tablets and phones). Without it, it
    // follows the selected tech's group so it appears where the reader is.
    if (noStage()) {
      if (state.tech) {
        const group = groups.get(techById.get(state.tech).category);
        if (panel.previousElementSibling !== group) group.after(panel);
      }
    } else if (panel.parentElement !== stage) {
      stage.appendChild(panel);
    }
  }

  // ── Phones: one zone at a time, with arrows, dots and swipes ───────────
  const nav = el('div', 'tk-nav');
  nav.setAttribute('role', 'group');
  nav.setAttribute('aria-label', 'Browse the orbits');
  const prev = el('button', 'tk-nav-step tk-nav-prev', '‹');
  const next = el('button', 'tk-nav-step tk-nav-next', '›');
  prev.type = next.type = 'button';
  prev.setAttribute('aria-label', 'Previous category');
  next.setAttribute('aria-label', 'Next category');
  const now = el('p', 'tk-nav-now');
  now.setAttribute('aria-hidden', 'true');
  const dots = el('div', 'tk-dots');
  const dotButtons = categories.map((cat, i) => {
    const b = el('button', 'tk-dot');
    b.type = 'button';
    b.setAttribute('aria-label', 'Show ' + cat.name);
    b.addEventListener('click', () => showZone(i));
    dots.append(b);
    return b;
  });
  nav.append(prev, now, next, dots);
  viewport.after(nav);
  prev.addEventListener('click', () => stepZone(-1));
  next.addEventListener('click', () => stepZone(1));

  function zoneIndex() {
    const id = soloId();
    return Math.max(0, categories.findIndex((c) => c.id === id));
  }
  function showZone(i) {
    soloIndex = (i + categories.length) % categories.length;
    selectCategory(categories[soloIndex].id);
  }
  function stepZone(d) {
    showZone(zoneIndex() + d);
  }
  function renderNav() {
    const i = zoneIndex();
    const cat = categories[i];
    now.innerHTML = '';
    now.append(el('span', 'tk-nav-num', cat.number), el('span', 'tk-nav-name', cat.name), el('span', 'tk-nav-count', cat.techs.length + ' technologies'));
    dotButtons.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
  }

  // Very narrow screens: fold the 3D view behind a button.
  const expand = el('button', 'tk-expand', 'Explore in 3D');
  expand.type = 'button';
  expand.setAttribute('aria-expanded', 'false');
  expand.addEventListener('click', () => {
    expanded = !expanded;
    sync();
    if (expanded) stage.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' });
  });
  stage.prepend(expand);

  // ── State ──────────────────────────────────────────────────────────────
  function sync() {
    const focus = state.category || (state.tech && techById.get(state.tech).category);
    if (focus) soloIndex = Math.max(0, categories.findIndex((c) => c.id === focus));
    root.dataset.focus = focus || '';
    root.classList.toggle('tk-folded', compactMq.matches && !expanded);
    expand.textContent = expanded ? 'Hide the 3D view' : 'Explore in 3D';
    expand.setAttribute('aria-expanded', String(expanded));
    renderNav();
    catButtons.forEach((button, id) => button.setAttribute('aria-expanded', String(id === state.category)));
    techButtons.forEach((button, id) => button.setAttribute('aria-pressed', String(id === state.tech)));
    groups.forEach((group, id) => {
      group.hidden = id !== state.category;
    });
    const cat = state.category && categories.find((c) => c.id === state.category);
    status.textContent = state.tech ? techById.get(state.tech).name + ' selected.'
      : cat ? cat.name + ': ' + cat.techs.length + ' technologies shown.'
      : 'All five orbits shown.';
    renderPanel();
    placePanel();
    pushOrbits();
  }

  function pushOrbits() {
    const orbits = bus.universe && bus.universe.orbits;
    if (orbits) {
      orbits.setState({ ...state, solo: soloId(), hidden: compactMq.matches && !expanded });
      bus.universe.wake(1.8);
    }
  }

  function hover(next) {
    Object.assign(state, next);
    pushOrbits();
    root.dataset.hover = state.hoverCategory || (state.hoverTech && techById.get(state.hoverTech).category) || '';
  }

  function selectCategory(id) {
    state.category = id;
    if (state.tech && techById.get(state.tech).category !== id) state.tech = null;
    sync();
  }

  function selectTech(id, { focusPanel = false } = {}) {
    state.tech = id;
    if (id) state.category = techById.get(id).category;
    sync();
    if (id && (mobile.matches || noStage())) {
      panel.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'nearest' });
    }
    if (id && focusPanel) panel.focus({ preventScroll: true });
  }

  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (state.tech) {
      const id = state.tech;
      selectTech(null);
      techButtons.get(id)?.focus({ preventScroll: true });
      event.stopPropagation();
    } else if (state.category) {
      const id = state.category;
      selectCategory(null);
      catButtons.get(id)?.focus({ preventScroll: true });
      event.stopPropagation();
    }
  });

  // ── 3D stage: picking and labels ───────────────────────────────────────
  let down = null;
  viewport.addEventListener('pointerdown', (event) => {
    down = { x: event.clientX, y: event.clientY };
  });
  viewport.addEventListener('pointerup', (event) => {
    if (!down || !bus.universe) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    const moved = Math.hypot(dx, dy);
    down = null;
    // Phones: a horizontal swipe moves to the next or previous zone.
    if (soloMq.matches && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepZone(dx < 0 ? 1 : -1);
      return;
    }
    if (moved > 8) return;
    const id = bus.universe.pick(event.clientX, event.clientY);
    if (id) selectTech(id === state.tech ? null : id);
    else if (state.tech) selectTech(null);
    else if (state.category && !soloMq.matches) selectCategory(null);
  });
  viewport.addEventListener('pointercancel', () => { down = null; });
  viewport.addEventListener('pointermove', (event) => {
    if (!bus.universe || event.pointerType !== 'mouse') return;
    const id = bus.universe.pick(event.clientX, event.clientY);
    viewport.style.cursor = id ? 'pointer' : '';
    if (id !== state.hoverTech) hover({ hoverTech: id });
  });
  viewport.addEventListener('pointerleave', () => {
    if (state.hoverTech) hover({ hoverTech: null });
  });

  const labelNodes = new Map();
  function labelFor(key, text, kind) {
    let node = labelNodes.get(key);
    if (!node) {
      node = el('span', 'tk-label tk-label--' + kind, text);
      node.dataset.key = key;
      labels.appendChild(node);
      labelNodes.set(key, node);
    }
    return node;
  }

  labels.addEventListener('click', (event) => {
    const node = event.target.closest('.tk-label');
    if (!node) return;
    const [kind, id] = node.dataset.key.split(':');
    if (kind === 'cat') selectCategory(state.category === id ? null : id);
    else selectTech(state.tech === id ? null : id);
  });

  bus.on('frame', ({ projected }) => {
    if (bus.state.room !== 'toolkit') return;
    const rect = viewport.getBoundingClientRect();
    const focus = projected.focus;
    const placed = [];
    const used = new Set();
    const fits = (x, y, w, h) => !placed.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y);
    // Keep names off the core.
    const core = projected.core;
    if (core) placed.push({ x: core.x - rect.left - core.r, y: core.y - rect.top - core.r, w: core.r * 2, h: core.r * 2 });
    const cx = core ? core.x : rect.left + rect.width / 2;
    const inside = (x, y, w, h) => x > 4 && x + w < rect.width - 4 && y > 4 && y + h < rect.height - 4;
    // side: 1 = right of the body, -1 = left. Names point away from the core.
    const put = (key, text, kind, px, py, priority, offset, side, extra) => {
      const node = labelFor(key, text, kind);
      const w = text.length * (kind === 'cat' ? 7.4 : 7) + 14;
      const h = 20;
      const at = (s) => (s > 0 ? px - rect.left + offset : px - rect.left - offset - w);
      let x = at(side);
      let y = py - rect.top - h / 2;
      let ok = inside(x, y, w, h) && fits(x, y, w, h);
      if (!ok) {
        // Try the other side of the body.
        x = at(-side);
        ok = inside(x, y, w, h) && fits(x, y, w, h);
      }
      if (!ok) {
        // A small step up or down instead of overlapping or leaving the frame.
        for (const dy of kind === 'cat' ? [22, -22, 44, -44] : [15, -15, 30, -30]) {
          const y2 = py - rect.top - h / 2 + dy;
          for (const s of [side, -side]) {
            if (inside(at(s), y2, w, h) && fits(at(s), y2, w, h)) { x = at(s); y = y2; ok = true; break; }
          }
          if (ok) break;
        }
      }
      if (!ok && !priority) return;
      placed.push({ x, y, w, h });
      used.add(key);
      node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      node.classList.toggle('is-selected', key === 'tech:' + state.tech);
      node.classList.toggle('is-hover', extra === 'hover');
      node.classList.toggle('is-active', kind === 'cat' && key === 'cat:' + focus);
    };
    const outward = (t) => (t.x >= cx ? 1 : -1);
    const techAt = (id) => projected.techs.find((p) => p.id === id && p.front && p.shown !== false);
    // Selected tech first, so it always gets a label; then the hovered one.
    const picked = state.tech && techAt(state.tech);
    if (picked) put('tech:' + picked.id, techById.get(picked.id).name, 'tech', picked.x, picked.y, true, 12 + picked.size * 4, outward(picked));
    const hovered = state.hoverTech && state.hoverTech !== state.tech && techAt(state.hoverTech);
    if (hovered) put('tech:' + hovered.id, techById.get(hovered.id).name, 'tech', hovered.x, hovered.y, true, 12 + hovered.size * 4, outward(hovered), 'hover');
    if (focus) {
      projected.techs.filter((t) => t.cat === focus && t.front && t.shown !== false && t.id !== state.tech && t !== hovered)
        .sort((a, b) => techById.get(b.id).projects.length - techById.get(a.id).projects.length)
        .forEach((t) => put('tech:' + t.id, techById.get(t.id).name, 'tech', t.x, t.y, false, 10 + t.size * 4, outward(t)));
    } else {
      projected.cats.forEach((c) => {
        const cat = categories.find((k) => k.id === c.id);
        if (c.front && c.shown !== false) put('cat:' + c.id, cat.short, 'cat', c.x, c.y, true, 8, c.side || 1);
      });
    }
    labelNodes.forEach((node, key) => node.classList.toggle('is-shown', used.has(key)));
  });

  bus.on('orbits:ready', () => pushOrbits());
  bus.on('universe:unavailable', () => {
    root.classList.add('tk-no-3d');
    placePanel();
  });
  mobile.addEventListener('change', placePanel);
  soloMq.addEventListener('change', sync);
  compactMq.addEventListener('change', sync);

  sync();
}
