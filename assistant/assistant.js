// The little companion: a tiny wobbly drop of dark liquid chrome with a small
// face (eyes with pupils, a tiny mouth), in the bottom-right corner
// (assistant/jelly.js). It floats, glances around and follows the cursor;
// click it and it hops, and a small conversation opens. Its expressions
// follow the conversation: curious when approached, happy when it opens and
// after an answer, thinking while it works, confused when it doesn't know.
//
// Answers come first from assistant/answers.js: written from the site, free and
// instant. Only questions it doesn't cover go to the AI Worker in
// assistant/worker/ (free Cloudflare Workers AI), when one is connected;
// otherwise the visitor is pointed to Aya's email.
//
// Where the Worker lives: <meta name="assistant-endpoint" content="https://…/chat">
// To test a local Worker: add ?assistant=http://127.0.0.1:8787/chat to the URL.

import { bus } from '../universe/bus.js';
import { match, fallback, loadToolkit, EMAIL, PROJECTS } from './answers.js';
import { createJelly, jellyMark } from './jelly.js';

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
const phone = window.matchMedia('(max-width: 640px)');

// ── Markup ────────────────────────────────────────────────────────────────
const box = document.createElement('div');
box.className = 'aya-bot';
box.innerHTML = `
  <div class="aya-bot-scrim" aria-hidden="true"></div>
  <section class="aya-bot-panel" id="aya-bot-panel" role="dialog" aria-label="A little conversation" hidden>
    <header class="aya-bot-head">
      <p class="aya-bot-title">${jellyMark('aya-bot-mark')}<span>A little conversation</span></p>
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
    <span class="aya-bot-body" aria-hidden="true"></span>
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
const pet = createJelly(box.querySelector('.aya-bot-body'), { reducedMotion });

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
  pet.setActive(!hide && !document.hidden);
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
  pet.setOpen(true);
  loadToolkit();
  if (!greeted) {
    greeted = true;
    addBubble('bot', GREETING);
  }
  // On phones the keyboard would cover half the conversation, so it opens
  // only when the visitor taps the text box.
  if (!phone.matches) requestAnimationFrame(() => input.focus({ preventScroll: true }));
}

function close(now = false) {
  box.classList.remove('is-open');
  pod.setAttribute('aria-expanded', 'false');
  pet.setOpen(false);
  if (now || reducedMotion) { panel.hidden = true; return; }
  panel.classList.add('is-closing');
  closeTimer = setTimeout(() => { panel.hidden = true; panel.classList.remove('is-closing'); }, 220);
}

pod.addEventListener('click', () => {
  if (isOpen()) { close(); return; }
  // The creature reacts first, then the conversation rises beside it.
  pet.react();
  if (reducedMotion) open();
  else setTimeout(open, 160);
});
pod.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') pet.setHover(true); });
pod.addEventListener('pointerleave', () => pet.setHover(false));
box.querySelector('.aya-bot-close').addEventListener('click', () => { close(); pod.focus(); });
box.querySelector('.aya-bot-scrim').addEventListener('click', () => close());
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
    .replace(/(^|[\s(])#(projects\/[a-z0-9-]+|about|experiences|projects|toolkit|community|universe|contact|meet)\b/g, (m, pre, href) => {
      // A bare link from the AI ("#projects/moodscope") shows the project's name.
      const p = PROJECTS.find((x) => `projects/${x.slug}` === href);
      return `${pre}<a href="#${href}" data-bot-link>${p ? p.name : '#' + href}</a>`;
    })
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
  pet.setThinking(true);

  // 1. The built-in answers (free, instant, checked).
  const local = match(question);
  if (local) {
    await new Promise((r) => setTimeout(r, 450 + Math.min(local.length, 400)));
    pet.setThinking(false); pet.happy();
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
    pet.setThinking(false); pet.confused();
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
              pet.setThinking(false); pet.setTalking(true);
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
  pet.setThinking(false); pet.setTalking(false);
  bubble.classList.remove('is-thinking');

  if (error || stop === 'refusal' || !text.trim()) {
    history.pop();
    const why = {
      limited: 'That’s a lot of questions at once. Try again in a minute.',
      busy: 'I’m a little busy right now. Try again in a moment.'
    }[error] || format(fallback(question));
    if (error === 'limited' || error === 'busy') pet.sad();
    else pet.confused();
    fail(bubble, why);
  } else {
    if (stop === 'max_tokens') bubble.insertAdjacentHTML('beforeend', '…');
    history.push({ role: 'assistant', content: text });
    pet.happy();
  }
  done();
}

function done() {
  busy = false;
  send.disabled = false;
  if (history.length > 24) history.splice(0, history.length - 24);
}

updateVisibility();
