// The interface over Aya's world: kept small. A place name, a quiet progress
// line, an interaction hint, a few round buttons (sound, where to, settings,
// full screen), a one-time controls card, touch controls on phones — and,
// for each object, its own panel: notebook pages, a computer screen, the
// telescope's eyepiece, a polaroid, a letter, the trail sign's arms.
//
// createUI(stage, on) → { hint, place, progress, toast, ask, open, close, isOpen,
//   help, intro, flash, settings, touch, staticStory(root) }

import { NOTEBOOK, PROJECTS, SKY, PHOTOS, CONTACT, DESTINATIONS, LETTER } from './content.js';

const OBJECTS = ['sign', 'notebook', 'computer', 'telescope', 'camera', 'mailbox'];
const NAMES = { sign: 'Trail sign', notebook: 'Notebook', computer: 'Computer', telescope: 'Telescope', camera: 'Camera', mailbox: 'Mailbox' };
const ICON = {
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="on" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/><path class="off" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>',
  where: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M12 5h7l2 2.5L19 10h-7M12 12H5l-2 2.5L5 17h7"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
  full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
};

export function createUI(stage, on) {
  const root = document.createElement('div');
  root.className = 'mx';
  root.innerHTML = `
    <div class="mx-top">
      <p class="mx-place" aria-live="polite"></p>
      <div class="mx-tools">
        <button type="button" class="mx-btn mx-sound" aria-pressed="false" aria-label="Sound" title="Sound">${ICON.sound}</button>
        <button type="button" class="mx-btn mx-where-btn" aria-label="Where to?" title="Where to?">${ICON.where}</button>
        <button type="button" class="mx-btn mx-settings-btn" aria-expanded="false" aria-label="Settings" title="Settings">${ICON.settings}</button>
        <button type="button" class="mx-btn mx-full" aria-label="Full screen" title="Full screen">${ICON.full}</button>
      </div>
    </div>
    <div class="mx-settings" hidden>
      <p class="mx-label">Sound</p>
      <label class="mx-range">Ambience <input type="range" min="0" max="1" step="0.05" value="0.7" data-k="ambience"></label>
      <label class="mx-range">Music <input type="range" min="0" max="1" step="0.05" value="0.5" data-k="music"></label>
      <p class="mx-label">Sky</p>
      <div class="mx-seg" data-k="sky"><button type="button" data-v="day" aria-pressed="true">Day</button><button type="button" data-v="night" aria-pressed="false">Night</button></div>
      <p class="mx-label">Graphics</p>
      <div class="mx-seg" data-k="quality"><button type="button" data-v="auto">Auto</button><button type="button" data-v="low">Light</button><button type="button" data-v="high">Full</button></div>
      <button type="button" class="mx-link mx-replay">Replay the intro</button>
    </div>
    <div class="mx-progress" aria-label="Objects found"><span class="mx-marks"></span><span class="mx-count"></span></div>
    <p class="mx-hint" hidden><kbd>E</kbd><span></span></p>
    <p class="mx-toast" aria-live="polite"></p>
    <div class="mx-ask" role="dialog" aria-live="polite" hidden><p class="mx-ask-text"></p><div class="mx-ask-actions"></div></div>
    <div class="mx-help" hidden>
      <p class="mx-help-title">Explore at your own pace</p>
      <ul class="mx-keys mx-keys--desk">
        <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows · walk</li>
        <li><kbd>Shift</kbd> · run</li>
        <li>Drag · look around</li>
        <li><kbd>E</kbd> or click · interact &nbsp; <kbd>Esc</kbd> · close</li>
      </ul>
      <ul class="mx-keys mx-keys--touch">
        <li>Left thumb · walk</li>
        <li>Drag · look around</li>
        <li>Tap an object, or the round button · interact</li>
      </ul>
      <button type="button" class="mx-link mx-help-ok">Got it</button>
    </div>
    <button type="button" class="mx-skip" hidden>Skip intro</button>
    <div class="mx-flash" aria-hidden="true"></div>
    <div class="mx-touch" aria-hidden="true"><div class="mx-stick"><span></span></div><button type="button" class="mx-act" tabindex="-1">E</button></div>
    <div class="mx-panel" role="dialog" aria-modal="false" hidden></div>`;
  stage.append(root);
  const $ = (s) => root.querySelector(s);
  const panel = $('.mx-panel');
  let openKind = null;
  let stopMedia = null; // stops the camera panel's clips when it closes

  // ── Tools ────────────────────────────────────────────────────────────────
  const soundBtn = $('.mx-sound');
  soundBtn.addEventListener('click', () => {
    const v = soundBtn.getAttribute('aria-pressed') !== 'true';
    soundBtn.setAttribute('aria-pressed', String(v));
    on.sound(v);
  });
  $('.mx-where-btn').addEventListener('click', () => open('sign', { menuOnly: true }));
  const settingsBtn = $('.mx-settings-btn');
  const settingsBox = $('.mx-settings');
  settingsBtn.addEventListener('click', () => {
    settingsBox.hidden = !settingsBox.hidden;
    settingsBtn.setAttribute('aria-expanded', String(!settingsBox.hidden));
  });
  root.querySelectorAll('.mx-range input').forEach((input) => input.addEventListener('input', () => on[input.dataset.k](Number(input.value))));
  root.querySelectorAll('.mx-seg').forEach((seg) => seg.addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    on[seg.dataset.k](b.dataset.v);
  }));
  $('.mx-replay').addEventListener('click', () => {
    settingsBox.hidden = true;
    on.replay();
  });
  $('.mx-full').addEventListener('click', () => on.fullscreen());
  $('.mx-skip').addEventListener('click', () => on.skip());
  $('.mx-help-ok').addEventListener('click', () => help(false));

  // ── Progress: the six objects ───────────────────────────────────────────
  const marks = $('.mx-marks');
  OBJECTS.forEach((id) => {
    const m = document.createElement('i');
    m.dataset.id = id;
    m.title = NAMES[id];
    marks.append(m);
  });
  function progress(found) {
    marks.querySelectorAll('i').forEach((m) => m.classList.toggle('is-found', found.has(m.dataset.id)));
    const n = OBJECTS.filter((id) => found.has(id)).length;
    $('.mx-count').textContent = n === OBJECTS.length ? 'All found' : `${n} of ${OBJECTS.length}`;
  }

  // ── Hint, place, toast ───────────────────────────────────────────────────
  const hintEl = $('.mx-hint');
  const act = $('.mx-act');
  function hint(text) {
    hintEl.hidden = !text;
    if (text) hintEl.querySelector('span').textContent = text;
    act.classList.toggle('is-on', !!text);
  }
  let placeTimer = 0;
  function place(name) {
    const el = $('.mx-place');
    if (el.textContent === name) return;
    el.classList.remove('is-on');
    clearTimeout(placeTimer);
    placeTimer = setTimeout(() => {
      el.textContent = name;
      if (name) el.classList.add('is-on');
    }, 250);
  }
  let toastTimer = 0;
  function toast(text) {
    const el = $('.mx-toast');
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200);
  }
  // A small question with one or two answers (e.g. switch the sky to night).
  const askEl = $('.mx-ask');
  let askTimer = 0;
  function ask(text, actions = [], ms = 25000) {
    clearTimeout(askTimer);
    if (!text) {
      askEl.hidden = true;
      return;
    }
    askEl.querySelector('.mx-ask-text').textContent = text;
    const row = askEl.querySelector('.mx-ask-actions');
    row.innerHTML = '';
    actions.forEach((a, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = k ? 'mx-ask-btn' : 'mx-ask-btn is-main';
      b.textContent = a.label;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        askEl.hidden = true;
        if (a.run) a.run();
      });
      row.append(b);
    });
    askEl.hidden = false;
    askTimer = setTimeout(() => { askEl.hidden = true; }, ms);
  }
  function help(show) {
    $('.mx-help').hidden = !show;
  }
  function intro(show) {
    $('.mx-skip').hidden = !show;
    root.classList.toggle('is-intro', show);
  }
  function flash() {
    const f = $('.mx-flash');
    f.classList.remove('is-on');
    void f.offsetWidth;
    f.classList.add('is-on');
  }
  function settings({ quality, night }) {
    root.querySelectorAll('.mx-seg[data-k="quality"] button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === quality)));
    root.querySelectorAll('.mx-seg[data-k="sky"] button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'night') === night)));
  }

  // ── Panels ───────────────────────────────────────────────────────────────
  const closeBtn = '<button type="button" class="mx-close" aria-label="Close (Esc)">×</button>';
  function open(kind, ctx = {}) {
    settingsBox.hidden = true;
    help(false);
    openKind = kind;
    panel.className = `mx-panel mx-panel--${kind}`;
    panel.hidden = false;
    root.classList.add('has-panel', `has-${kind}`);
    const build = { sign: signPanel, notebook: notebookPanel, computer: computerPanel, telescope: telescopePanel, camera: cameraPanel, mailbox: mailboxPanel }[kind];
    build(ctx);
    panel.querySelector('.mx-close').addEventListener('click', () => on.close());
    requestAnimationFrame(() => panel.classList.add('is-in'));
    const first = panel.querySelector('.mx-focus') || panel.querySelector('.mx-close');
    if (first) first.focus({ preventScroll: true });
  }
  function close() {
    if (!openKind) return;
    if (stopMedia) { stopMedia(); stopMedia = null; }
    root.classList.remove('has-panel', `has-${openKind}`);
    openKind = null;
    panel.classList.remove('is-in');
    panel.hidden = true;
    panel.innerHTML = '';
    clearInterval(drawTimer);
  }

  function signPanel({ menuOnly }) {
    panel.setAttribute('aria-label', 'Where to?');
    panel.innerHTML = `${closeBtn}
      <p class="mx-kicker">${menuOnly ? 'Where to?' : 'Trail sign'}</p>
      <ul class="mx-arms">${DESTINATIONS.map((d, k) => `<li style="--k:${k}"><button type="button" class="${k ? '' : 'mx-focus'}" data-id="${d.id}">${d.label}<span aria-hidden="true">→</span></button></li>`).join('')}</ul>
      <p class="mx-note">Aya will walk you there.</p>`;
    panel.querySelectorAll('.mx-arms button').forEach((b) => b.addEventListener('click', () => on.goto(b.dataset.id)));
  }

  function notebookPanel() {
    panel.setAttribute('aria-label', 'Aya’s notebook');
    let page = 0;
    panel.innerHTML = `${closeBtn}
      <div class="mx-book">
        <div class="mx-page" aria-live="polite"></div>
        <div class="mx-turn" aria-hidden="true"></div>
      </div>
      <div class="mx-pager">
        <button type="button" class="mx-prev" aria-label="Previous page">‹</button>
        <span class="mx-pages"></span>
        <button type="button" class="mx-next mx-focus" aria-label="Next page">›</button>
      </div>`;
    const pageEl = panel.querySelector('.mx-page');
    const turn = panel.querySelector('.mx-turn');
    function render() {
      const p = NOTEBOOK[page];
      pageEl.innerHTML = `<h3>${p.title}</h3>${(p.body || []).map((t) => `<p>${t}</p>`).join('')}${p.list ? `<dl>${p.list.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : ''}`;
      panel.querySelector('.mx-pages').textContent = `${page + 1} / ${NOTEBOOK.length}`;
      panel.querySelector('.mx-prev').disabled = page === 0;
      panel.querySelector('.mx-next').disabled = page === NOTEBOOK.length - 1;
    }
    function go(d) {
      const next = Math.max(0, Math.min(NOTEBOOK.length - 1, page + d));
      if (next === page) return;
      page = next;
      turn.classList.remove('is-turning', 'is-back');
      void turn.offsetWidth;
      turn.classList.add('is-turning');
      if (d < 0) turn.classList.add('is-back');
      setTimeout(render, 260);
      on.page();
    }
    panel.querySelector('.mx-prev').addEventListener('click', () => go(-1));
    panel.querySelector('.mx-next').addEventListener('click', () => go(1));
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { go(1); e.preventDefault(); e.stopPropagation(); }
      if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); e.stopPropagation(); }
    });
    render();
  }

  function computerPanel() {
    panel.setAttribute('aria-label', 'Aya’s projects');
    let i = 0;
    panel.innerHTML = `${closeBtn}
      <div class="mx-screen">
        <div class="mx-bar"><span></span><span></span><span></span><b>aya — projects</b></div>
        <div class="mx-proj" aria-live="polite"></div>
        <ol class="mx-projlist">${PROJECTS.map((p, k) => `<li style="--k:${k}"><button type="button" data-k="${k}">${p.name}</button></li>`).join('')}</ol>
      </div>`;
    const view = panel.querySelector('.mx-proj');
    function render() {
      const p = PROJECTS[i];
      view.classList.remove('is-in');
      void view.offsetWidth;
      view.innerHTML = `<p class="mx-kicker">${String(i + 1).padStart(2, '0')} / ${String(PROJECTS.length).padStart(2, '0')}</p>
        <h3>${p.name}</h3><p>${p.line}</p>
        <ul class="mx-tags">${p.tech.map((t) => `<li>${t}</li>`).join('')}</ul>
        <p class="mx-links"><a href="#projects/${p.slug}" class="mx-focus">Read the case study →</a>${p.repo ? `<a href="${p.repo}" target="_blank" rel="noopener">Code ↗</a>` : '<span>No public repository</span>'}</p>
        <div class="mx-pager"><button type="button" class="mx-prev" aria-label="Previous project">‹</button><button type="button" class="mx-next" aria-label="Next project">›</button></div>`;
      view.classList.add('is-in');
      view.querySelector('.mx-prev').addEventListener('click', () => { i = (i + PROJECTS.length - 1) % PROJECTS.length; render(); on.page(); });
      view.querySelector('.mx-next').addEventListener('click', () => { i = (i + 1) % PROJECTS.length; render(); on.page(); });
      view.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', () => on.leave()));
      panel.querySelectorAll('.mx-projlist button').forEach((b) => b.setAttribute('aria-current', String(Number(b.dataset.k) === i)));
    }
    panel.querySelectorAll('.mx-projlist button').forEach((b) => b.addEventListener('click', () => { i = Number(b.dataset.k); render(); on.page(); }));
    render();
  }

  let drawTimer = 0;
  function telescopePanel() {
    panel.setAttribute('aria-label', 'Through the telescope');
    const all = [SKY.center, ...SKY.stars];
    const lines = SKY.stars.map((s) => `<line x1="${SKY.center.x}" y1="${SKY.center.y}" x2="${s.x}" y2="${s.y}"/>`).join('');
    const ring = SKY.stars.map((s, k) => {
      const n = SKY.stars[(k + 1) % SKY.stars.length];
      return `<line class="mx-ring" x1="${s.x}" y1="${s.y}" x2="${n.x}" y2="${n.y}"/>`;
    }).join('');
    panel.innerHTML = `${closeBtn}
      <p class="mx-sky-title">Where my curiosity points</p>
      <div class="mx-eyepiece">
        <svg viewBox="0 0 100 64" class="mx-sky" aria-hidden="true">${lines}${ring}
          ${all.map((s, k) => `<circle cx="${s.x}" cy="${s.y}" r="${k ? 0.9 : 1.5}" style="--k:${k}"/>`).join('')}
        </svg>
        <ul class="mx-stars">${all.map((s, k) => `<li style="left:${s.x}%;top:${(s.y / 64) * 100}%;--k:${k}" class="${k ? '' : 'is-center'}"><b>${s.label}</b><span>${s.note}</span></li>`).join('')}</ul>
      </div>
      <p class="mx-closing">${SKY.closing}</p>`;
  }

  // Little pieces of me: pictures and short silent clips, all in the same
  // square frame. The clips have no audio track, so every browser plays them
  // at once; the poster shows instantly and the next clip loads in the
  // background so turning the page never waits.
  function cameraPanel() {
    panel.setAttribute('aria-label', 'Little pieces of me');
    const shots = PHOTOS;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0;
    panel.innerHTML = `${closeBtn}
      <div class="mx-iris" aria-hidden="true"></div>
      <figure class="mx-polaroid is-square"><div class="mx-photo"></div><figcaption></figcaption></figure>
      <div class="mx-pager"><button type="button" class="mx-prev" aria-label="Previous">‹</button><span class="mx-pages"></span><button type="button" class="mx-next mx-focus" aria-label="Next">›</button></div>`;
    const frame = panel.querySelector('.mx-photo');
    const fig = panel.querySelector('.mx-polaroid');
    const clips = new Map(); // video elements, kept so a clip seen once is ready
    let current = null;
    function clip(s) {
      if (clips.has(s.video)) return clips.get(s.video);
      const v = document.createElement('video');
      v.muted = true;
      v.defaultMuted = true;
      v.setAttribute('muted', '');
      v.setAttribute('playsinline', '');
      Object.assign(v, { poster: s.poster || '', loop: true, playsInline: true, preload: 'auto' });
      v.setAttribute('aria-label', s.caption);
      if (still) v.controls = true;
      v.src = s.video;
      clips.set(s.video, v);
      return v;
    }
    function stop() {
      if (current) current.pause();
      current = null;
    }
    stopMedia = () => { stop(); clips.forEach((v) => { v.removeAttribute('src'); v.load(); }); clips.clear(); };
    function media(s) {
      if (!s.video) {
        const img = document.createElement('img');
        img.src = s.src;
        img.alt = s.caption;
        return img;
      }
      const v = clip(s);
      current = v;
      if (!still) {
        v.currentTime = 0;
        const go = () => { if (v === current) v.play().catch(() => { v.controls = true; }); };
        go();
        if (v.readyState < 3) v.addEventListener('canplay', go, { once: true });
      }
      return v;
    }
    function warmNext() {
      const n = shots[(i + 1) % shots.length];
      if (n && n.video) clip(n);
      else if (n && n.src) new Image().src = n.src;
    }
    function render() {
      const s = shots[i];
      fig.classList.remove('is-dev');
      void fig.offsetWidth;
      fig.classList.add('is-dev');
      stop();
      frame.replaceChildren(media(s));
      panel.querySelector('figcaption').textContent = s.caption;
      panel.querySelector('.mx-pages').textContent = `${i + 1} / ${shots.length}`;
      // Start the next one only once this one has enough to play.
      if (current && current.readyState < 3) current.addEventListener('canplaythrough', warmNext, { once: true });
      else warmNext();
    }
    panel.querySelector('.mx-prev').addEventListener('click', () => { i = (i + shots.length - 1) % shots.length; render(); });
    panel.querySelector('.mx-next').addEventListener('click', () => { i = (i + 1) % shots.length; render(); });
    render();
  }

  // The letter: aged paper, an old-fashioned italic hand, her signature
  // (the two script fonts are in the site's font link; the browser fetches
  // them only when a letter is opened).
  function mailboxPanel() {
    panel.setAttribute('aria-label', 'A letter from Aya');
    panel.innerHTML = `${closeBtn}
      <div class="mx-letter">
        <p class="mx-dear">${LETTER.greeting}</p>
        ${LETTER.body.map((t) => `<p class="mx-hand">${t}</p>`).join('')}
        <ul class="mx-contact">${CONTACT.map((c, k) => `<li><span>${c.label}</span><a class="${k ? '' : 'mx-focus'}" href="${c.href}"${/^https?:/.test(c.href) ? ' target="_blank" rel="noopener"' : ''}${/\.pdf$/.test(c.href) ? ' download' : ''}>${c.value}</a></li>`).join('')}</ul>
        <p class="mx-closing-line">${LETTER.closing}</p>
        <p class="mx-sign" aria-label="${LETTER.signature}">${LETTER.signature}
          <svg class="mx-flourish" viewBox="0 0 200 30" aria-hidden="true"><path d="M4 20 C 40 8, 70 26, 110 16 S 170 6, 196 14"/><path d="M60 24 C 90 20, 120 22, 150 19"/></svg>
        </p>
        <span class="mx-seal" aria-hidden="true"></span>
      </div>
      <p class="mx-note">You can keep exploring — the valley stays open.</p>`;
    panel.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', () => on.leave()));
  }

  // ── Touch controls: a thumbstick and an interact button ─────────────────
  const stick = $('.mx-stick');
  const knob = stick.querySelector('span');
  const touch = { x: 0, y: 0, active: false };
  let stickId = null;
  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    touch.active = true;
    moveStick(e);
    e.stopPropagation();
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) moveStick(e); });
  const endStick = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    touch.active = false;
    touch.x = touch.y = 0;
    knob.style.transform = '';
  };
  stick.addEventListener('pointerup', endStick);
  stick.addEventListener('pointercancel', endStick);
  function moveStick(e) {
    const r = stick.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    touch.x = dx;
    touch.y = -dy;
    knob.style.transform = `translate(${dx * 28}px, ${dy * 28}px)`;
  }
  act.addEventListener('click', (e) => { e.stopPropagation(); on.interact(); });

  // Without 3D: everything as a simple, readable story.
  function staticStory(host) {
    const s = document.createElement('div');
    s.className = 'mx-static';
    s.innerHTML = `
      <section><h3>My story</h3>${NOTEBOOK.map((p) => `<h4>${p.title}</h4>${(p.body || []).map((t) => `<p>${t}</p>`).join('')}${p.list ? `<dl>${p.list.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : ''}`).join('')}</section>
      <section><h3>Projects</h3><ul>${PROJECTS.map((p) => `<li><a href="#projects/${p.slug}">${p.name}</a> — ${p.line}</li>`).join('')}</ul></section>
      <section><h3>Looking further</h3><p>${SKY.center.label}: ${SKY.center.note}</p><ul>${SKY.stars.map((s) => `<li>${s.label} — ${s.note}</li>`).join('')}</ul></section>
      <section><h3>Say hi</h3><ul>${CONTACT.map((c) => `<li>${c.label}: <a href="${c.href}">${c.value}</a></li>`).join('')}</ul></section>`;
    host.append(s);
  }

  return {
    root, hint, place, progress, toast, ask, open, close, help, intro, flash, settings, touch, staticStory,
    isOpen: () => openKind,
    panelEl: panel
  };
}
