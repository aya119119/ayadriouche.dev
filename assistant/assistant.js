// The little companion: a small liquid-chrome creature in the bottom-right
// corner (assistant/companion.js). It floats, glances around, notices the
// cursor; click it and it hops, and a small conversation opens.
//
// Answers come first from assistant/answers.js: written from the site, free and
// instant. Only questions it doesn't cover go to the AI Worker in
// assistant/worker/ (free Cloudflare Workers AI), when one is connected;
// otherwise the visitor is pointed to Aya's email.
//
// The creature is drawn in code (no model file). Until it is ready, or if 3D
// isn't available, a drawn version of it stands in, so the chat always works.
//
// Where the Worker lives: <meta name="assistant-endpoint" content="https://…/chat">
// To test a local Worker: add ?assistant=http://127.0.0.1:8787/chat to the URL.

import { bus } from '../universe/bus.js';
import { match, fallback, loadToolkit, EMAIL } from './answers.js';

const GREETING = 'Oh, hello! Looking for something in Aya’s universe?';
const CHIPS = [
  ['Explore her projects', 'What projects has she built?'],
  ['What is she working on?', 'What is she working on right now?'],
  ['Her AI journey', 'What is her AI journey?'],
  ['Get in touch', 'How can I get in touch with her?']
];

function endpoint() {
  const params = new URLSearchParams(location.search);
  if (params.get('assistant')) return params.get('assistant');
  const meta = document.querySelector('meta[name="assistant-endpoint"]');
  return (meta && meta.content.trim()) || '';
}

const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let pet = null;          // the 3D companion, once loaded
let loading = null;      // its loading promise
let pendingReact = false;

// The creature, drawn: shown before the 3D is ready, and as the small identity
// mark in the panel header.
const MARK = (cls) => `
  <svg class="${cls}" viewBox="0 0 64 72" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${cls}-chrome" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f4f5f7"/><stop offset=".38" stop-color="#a9aeb7"/>
        <stop offset=".52" stop-color="#2a2d33"/><stop offset=".7" stop-color="#8d939d"/><stop offset="1" stop-color="#dfe2e7"/>
      </linearGradient>
    </defs>
    <path d="M41.5 9.5c1.6-6.2 9-8.6 12.6-4.4 2.2 2.6 1.4 6.2-1 7.6" fill="none" stroke="url(#${cls}-chrome)" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="51.4" cy="9.2" rx="3.4" ry="1.6" transform="rotate(-35 51.4 9.2)" fill="url(#${cls}-chrome)"/>
    <circle cx="52.6" cy="13.4" r="1.7" fill="#e4ebf4"/>
    <path d="M32 67C16 67 8.5 56 9.5 45 10.6 33 22 23 34 15c3-2 6-4.4 7.4-6.6 1 6 3 13.6 8 21.4 6 9.4 7.4 21.4 1.4 29.4C46.6 64.6 40 67 32 67Z" fill="url(#${cls}-chrome)"/>
    <ellipse cx="30.5" cy="46" rx="15" ry="11.2" fill="#07080a"/>
    <ellipse cx="24.6" cy="46" rx="3.3" ry="4.3" fill="#eef1f5"/>
    <path d="M33.4 44.6c1.6-.9 3.8-.9 5.2 0v4.2c0 1.6-1.2 2.8-2.6 2.8s-2.6-1.2-2.6-2.8Z" fill="#eef1f5"/>
  </svg>`;

// ── Markup ────────────────────────────────────────────────────────────────
const box = document.createElement('div');
box.className = 'aya-bot';
box.innerHTML = `
  <section class="aya-bot-panel" id="aya-bot-panel" role="dialog" aria-label="A little conversation" hidden>
    <header class="aya-bot-head">
      <p class="aya-bot-title">${MARK('aya-bot-mark')}<span>A little conversation</span></p>
      <button class="aya-bot-close" type="button" aria-label="Close the conversation">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
      </button>
    </header>
    <div class="aya-bot-log" aria-live="polite"></div>
    <div class="aya-bot-chips"></div>
    <form class="aya-bot-form">
      <label class="visually-hidden" for="aya-bot-input">Your question</label>
      <textarea id="aya-bot-input" rows="1" maxlength="800" placeholder="Ask me anything…" autocomplete="off"></textarea>
      <button class="aya-bot-send" type="submit" aria-label="Send">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3.5M4 7.2 8 3.2l4 4"/></svg>
      </button>
    </form>
    <p class="aya-bot-note">Curious about something else? <a href="mailto:${EMAIL}">Get in touch with Aya.</a></p>
  </section>
  <button class="aya-bot-pod" type="button" aria-controls="aya-bot-panel" aria-expanded="false" aria-label="A little companion. Ask a question about Aya">
    ${MARK('aya-bot-still')}
    <canvas class="aya-bot-canvas" aria-hidden="true"></canvas>
    <span class="aya-bot-tip" aria-hidden="true">Curious? Ask me something.</span>
  </button>`;
document.body.append(box);

const pod = box.querySelector('.aya-bot-pod');
const panel = box.querySelector('.aya-bot-panel');
const log = box.querySelector('.aya-bot-log');
const chips = box.querySelector('.aya-bot-chips');
const form = box.querySelector('.aya-bot-form');
const input = box.querySelector('textarea');
const send = box.querySelector('.aya-bot-send');
const canvas = box.querySelector('canvas');

CHIPS.forEach(([label, question]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'aya-bot-chip';
  b.textContent = label;
  b.addEventListener('click', () => ask(question, label));
  chips.append(b);
});

// Hidden during the intro and in Meet me (where the full-size Aya already is).
function updateVisibility() {
  const hide = root.classList.contains('intro-open') || bus.state.room === 'meet';
  box.classList.toggle('is-away', hide);
  if (hide && isOpen()) close(true);
  if (pet) pet.setActive(!hide && !document.hidden);
}
new MutationObserver(updateVisibility).observe(root, { attributes: true, attributeFilter: ['class'] });
bus.on('room', updateVisibility);
document.addEventListener('visibilitychange', updateVisibility);

// ── Opening and closing ───────────────────────────────────────────────────
const history = []; // { role, content } sent to the Worker (greeting excluded)
let busy = false;
let greeted = false;
let closeTimer = 0;

function isOpen() { return !panel.hidden && !panel.classList.contains('is-closing'); }

function open() {
  clearTimeout(closeTimer);
  panel.classList.remove('is-closing');
  panel.hidden = false;
  box.classList.add('is-open');
  pod.setAttribute('aria-expanded', 'true');
  if (pet) pet.setOpen(true);
  loadToolkit();
  if (!greeted) {
    greeted = true;
    addBubble('bot', GREETING);
  }
  requestAnimationFrame(() => input.focus({ preventScroll: true }));
}

function close(now = false) {
  box.classList.remove('is-open');
  pod.setAttribute('aria-expanded', 'false');
  if (pet) pet.setOpen(false);
  if (now || reducedMotion) { panel.hidden = true; return; }
  panel.classList.add('is-closing');
  closeTimer = setTimeout(() => { panel.hidden = true; panel.classList.remove('is-closing'); }, 220);
}

pod.addEventListener('click', () => {
  loadPet();
  if (isOpen()) { close(); return; }
  // The creature reacts first, then the conversation rises beside it.
  if (pet) pet.react();
  else pendingReact = true;
  pod.classList.remove('is-reacting');
  void pod.offsetWidth;
  pod.classList.add('is-reacting');
  if (reducedMotion) open();
  else setTimeout(open, 160);
});
pod.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch' && pet) pet.setHover(true); });
pod.addEventListener('pointerleave', () => { if (pet) pet.setHover(false); });
box.querySelector('.aya-bot-close').addEventListener('click', () => { close(); pod.focus(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isOpen()) { close(); pod.focus(); }
});

input.addEventListener('input', autosize);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  ask(input.value);
});

function autosize() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 120) + 'px';
}

function addBubble(who, text = '') {
  const p = document.createElement('div');
  p.className = `aya-bot-msg aya-bot-msg--${who}`;
  if (text) p.innerHTML = format(text);
  log.append(p);
  log.scrollTop = log.scrollHeight;
  return p;
}

// Plain text in, safe HTML out: [links](…), **bold**, case-study anchors, emails.
function format(text) {
  const esc = text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return esc
    .replace(/\[([^\]]+)\]\((#[a-z0-9/-]+|resume\/[\w.-]+\.pdf|https:\/\/github\.com\/[\w./-]+)\)/g, (m, label, href) =>
      href.startsWith('#') ? `<a href="${href}" data-bot-link>${label}</a>`
        : `<a href="${href}" target="_blank" rel="noopener">${label}</a>`)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])#(projects\/[a-z0-9-]+|about|experiences|projects|toolkit|community|universe|contact|meet)\b/g, '$1<a href="#$2" data-bot-link>#$2</a>')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (m) => `<a href="mailto:${m}">${m}</a>`)
    .replace(/\n/g, '<br>');
}

log.addEventListener('click', (e) => {
  const a = e.target.closest('[data-bot-link]');
  if (a && window.matchMedia('(max-width: 640px)').matches) close();
});

function fail(bubble, html) {
  bubble.classList.add('aya-bot-msg--note');
  bubble.innerHTML = html;
}

const THINKING = '<span class="aya-bot-typing" role="img" aria-label="Thinking"><i></i><i></i><i></i></span>';

// ── Conversation ──────────────────────────────────────────────────────────
async function ask(raw, shown) {
  const question = String(raw || '').trim().slice(0, 800);
  if (!question || busy) return;
  busy = true;
  send.disabled = true;
  chips.hidden = true;
  input.value = '';
  autosize();
  addBubble('me', shown || question);
  history.push({ role: 'user', content: question });
  const bubble = addBubble('bot');
  bubble.classList.add('is-thinking');
  bubble.innerHTML = THINKING;
  if (pet) pet.setThinking(true);

  // 1. The built-in answers (free, instant, checked).
  const local = match(question);
  if (local) {
    await new Promise((r) => setTimeout(r, 450 + Math.min(local.length, 400)));
    if (pet) { pet.setThinking(false); pet.happy(); }
    bubble.classList.remove('is-thinking');
    bubble.innerHTML = format(local);
    log.scrollTop = log.scrollHeight;
    history.push({ role: 'assistant', content: local });
    return done();
  }

  // 2. Not covered: ask the AI Worker if there is one, else point to email.
  const url = endpoint();
  if (!url) {
    await new Promise((r) => setTimeout(r, 600));
    if (pet) pet.setThinking(false);
    bubble.classList.remove('is-thinking');
    fail(bubble, format(fallback(question)));
    history.pop();
    return done();
  }

  let text = '';
  let stop = null;
  let error = null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history })
    });
    if (res.status === 429) error = 'limited';
    else if (!res.ok || !res.body) error = 'unavailable';
    else {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        buf += dec.decode(value, { stream: true });
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          let msg;
          try { msg = JSON.parse(line); } catch { continue; }
          if (msg.t) {
            if (!text) {
              bubble.classList.remove('is-thinking');
              if (pet) { pet.setThinking(false); pet.setTalking(true); }
            }
            text += msg.t;
            bubble.innerHTML = format(text);
            log.scrollTop = log.scrollHeight;
          } else if (msg.done) stop = msg.stop;
          else if (msg.error) error = msg.error;
        }
      }
    }
  } catch {
    error = 'unavailable';
  }
  if (pet) { pet.setThinking(false); pet.setTalking(false); }
  bubble.classList.remove('is-thinking');

  if (error || stop === 'refusal' || !text.trim()) {
    history.pop();
    const why = {
      limited: 'That’s a lot of questions at once. Try again in a minute.',
      busy: 'I’m a little busy right now. Try again in a moment.'
    }[error] || format(fallback(question));
    fail(bubble, why);
  } else {
    if (stop === 'max_tokens') bubble.insertAdjacentHTML('beforeend', '…');
    history.push({ role: 'assistant', content: text });
    if (pet) pet.happy();
  }
  done();
}

function done() {
  busy = false;
  send.disabled = false;
  if (history.length > 24) history.splice(0, history.length - 24);
}

// ── The 3D companion (lazy) ───────────────────────────────────────────────
function loadPet() {
  if (loading) return loading;
  loading = import('./companion.js')
    .then(({ createCompanion }) => createCompanion(canvas, { reducedMotion }))
    .then((p) => {
      pet = p;
      box.classList.add('has-3d');
      updateVisibility();
      if (isOpen()) p.setOpen(true);
      if (pendingReact) { pendingReact = false; p.react(); }
      if (busy) p.setThinking(true);
    })
    .catch((error) => {
      console.warn('Companion 3D unavailable; the drawn version stays.', error);
    });
  return loading;
}

// It's drawn in code (no download), so it can load on any device once the
// page has settled; data savers and very weak devices keep the drawn version
// until the first tap.
function canPreload() {
  const c = navigator.connection;
  if (c && c.saveData) return false;
  return (navigator.hardwareConcurrency || 4) > 2;
}
if (canPreload()) {
  const later = () => {
    if (root.classList.contains('intro-open')) return setTimeout(later, 1500);
    (window.requestIdleCallback || setTimeout)(() => loadPet(), { timeout: 4000 });
  };
  if (document.readyState === 'complete') setTimeout(later, 1800);
  else window.addEventListener('load', () => setTimeout(later, 1800), { once: true });
}
updateVisibility();
