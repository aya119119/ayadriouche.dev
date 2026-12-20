// The little assistant: a tiny 3D Aya in the bottom-right corner. Click her
// and she waves, asks "What's your question?", and answers questions about the
// portfolio with Claude (through the Worker in assistant/worker/).
//
// The avatar is the same file as Meet me (meet/avatar.vrm), unchanged. The 3D
// bust loads when the page is idle on capable devices, or on first click
// otherwise; until then a still picture of her stands in (assistant/bust.png).
//
// Where the Worker lives: <meta name="assistant-endpoint" content="https://…/chat">
// On localhost the page talks to `npx wrangler dev` (http://127.0.0.1:8787/chat).

import { bus } from '../universe/bus.js';

const EMAIL = 'aya.driouche@eidia.ueuromed.org';
const GREETING = 'Hi! I’m Aya’s little assistant. What’s your question?';
const CHIPS = ['What has Aya built?', 'Any hackathon results?', 'What is she studying?'];
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

function endpoint() {
  const params = new URLSearchParams(location.search);
  if (params.get('assistant')) return params.get('assistant');
  if (LOCAL) return 'http://127.0.0.1:8787/chat';
  const meta = document.querySelector('meta[name="assistant-endpoint"]');
  return (meta && meta.content.trim()) || '';
}

const root = document.documentElement;
let bust = null;        // the 3D bust, once loaded
let loading = null;     // its loading promise
let pendingWave = false; // clicked before the bust was ready
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Markup ────────────────────────────────────────────────────────────────
const box = document.createElement('div');
box.className = 'aya-bot';
box.innerHTML = `
  <section class="aya-bot-panel" id="aya-bot-panel" role="dialog" aria-label="Ask about Aya" hidden>
    <header class="aya-bot-head">
      <p class="aya-bot-title"><span class="aya-bot-dot" aria-hidden="true"></span>Ask about Aya</p>
      <button class="aya-bot-close" type="button" aria-label="Close">×</button>
    </header>
    <div class="aya-bot-log" aria-live="polite"></div>
    <div class="aya-bot-chips"></div>
    <form class="aya-bot-form">
      <label class="visually-hidden" for="aya-bot-input">Your question</label>
      <textarea id="aya-bot-input" rows="1" maxlength="800" placeholder="Type your question…" autocomplete="off"></textarea>
      <button class="aya-bot-send" type="submit" aria-label="Send">↑</button>
    </form>
    <p class="aya-bot-note">AI answers from this site. For anything else, <a href="mailto:${EMAIL}">email Aya</a>.</p>
  </section>
  <button class="aya-bot-pod" type="button" aria-controls="aya-bot-panel" aria-expanded="false" aria-label="Ask Aya’s assistant a question">
    <img class="aya-bot-still" src="assistant/bust.png" alt="" width="200" height="200" decoding="async">
    <canvas class="aya-bot-canvas" aria-hidden="true"></canvas>
    <span class="aya-bot-ring" aria-hidden="true"></span>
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
const still = box.querySelector('.aya-bot-still');
still.addEventListener('error', () => box.classList.add('aya-bot--no-still'));

CHIPS.forEach((text) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'aya-bot-chip';
  b.textContent = text;
  b.addEventListener('click', () => ask(text));
  chips.append(b);
});

// Hidden during the intro and in Meet me (where the full-size Aya already is).
function updateVisibility() {
  const hide = root.classList.contains('intro-open') || bus.state.room === 'meet';
  box.classList.toggle('is-away', hide);
  if (hide && isOpen()) close();
  if (bust) bust.setActive(!hide && !document.hidden);
}
new MutationObserver(updateVisibility).observe(root, { attributes: true, attributeFilter: ['class'] });
bus.on('room', updateVisibility);
document.addEventListener('visibilitychange', updateVisibility);

// ── Conversation ──────────────────────────────────────────────────────────
const history = []; // { role, content } sent to the Worker (greeting excluded)
let busy = false;
let greeted = false;

function isOpen() { return !panel.hidden; }

function open() {
  panel.hidden = false;
  box.classList.add('is-open');
  pod.setAttribute('aria-expanded', 'true');
  if (!greeted) {
    greeted = true;
    addBubble('bot', GREETING);
  }
  requestAnimationFrame(() => input.focus({ preventScroll: true }));
}

function close() {
  panel.hidden = true;
  box.classList.remove('is-open');
  pod.setAttribute('aria-expanded', 'false');
}

pod.addEventListener('click', () => {
  loadBust();
  if (bust) bust.wave();
  else pendingWave = true;
  if (isOpen()) close();
  else open();
});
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

// Plain text in, safe HTML out: links to case studies and the email address.
function format(text) {
  const esc = text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return esc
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

async function ask(raw) {
  const question = String(raw || '').trim().slice(0, 800);
  if (!question || busy) return;
  busy = true;
  send.disabled = true;
  chips.hidden = true;
  input.value = '';
  autosize();
  addBubble('me', question);
  history.push({ role: 'user', content: question });
  const bubble = addBubble('bot');
  bubble.classList.add('is-thinking');
  bubble.innerHTML = '<span class="aya-bot-typing" aria-label="Thinking"><i></i><i></i><i></i></span>';

  const url = endpoint();
  const mail = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;
  if (!url) {
    bubble.classList.remove('is-thinking');
    fail(bubble, `I’m not connected yet. In the meantime, you can write to Aya at ${mail}.`);
    history.pop();
    return done();
  }

  let text = '';
  let stop = null;
  let error = null;
  if (bust) bust.setTalking(true);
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
            if (!text) bubble.classList.remove('is-thinking');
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
  if (bust) bust.setTalking(false);
  bubble.classList.remove('is-thinking');

  if (error || stop === 'refusal' || !text.trim()) {
    history.pop();
    const why = {
      limited: 'That’s a lot of questions at once. Try again in a minute.',
      busy: 'I’m a little busy right now. Try again in a moment.'
    }[error] || (stop === 'refusal'
      ? `I can’t help with that one, but Aya can: ${mail}.`
      : `I couldn’t answer just now. You can write to Aya at ${mail}.`);
    fail(bubble, why);
  } else {
    if (stop === 'max_tokens') bubble.insertAdjacentHTML('beforeend', '…');
    history.push({ role: 'assistant', content: text });
    if (bust) bust.smile();
  }
  done();
}

function done() {
  busy = false;
  send.disabled = false;
  if (history.length > 24) history.splice(0, history.length - 24);
}

// ── The 3D bust ───────────────────────────────────────────────────────────

function loadBust() {
  if (loading) return loading;
  loading = createBust(canvas)
    .then((b) => {
      bust = b;
      box.classList.add('has-3d');
      updateVisibility();
      if (pendingWave) { pendingWave = false; b.wave(); }
      if (busy) b.setTalking(true);
    })
    .catch((error) => {
      console.warn('Assistant 3D bust unavailable:', error);
    });
  return loading;
}

// Load early only where it is cheap: a desktop-sized screen, no data saver,
// a fast connection, and after the page has settled.
function canPreload() {
  const c = navigator.connection;
  if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))) return false;
  if ((navigator.hardwareConcurrency || 8) <= 4) return false;
  return window.innerWidth >= 900;
}
if (canPreload()) {
  const later = () => {
    if (root.classList.contains('intro-open')) return setTimeout(later, 1500);
    (window.requestIdleCallback || setTimeout)(() => loadBust(), { timeout: 4000 });
  };
  if (document.readyState === 'complete') setTimeout(later, 2500);
  else window.addEventListener('load', () => setTimeout(later, 2500), { once: true });
}
updateVisibility();

async function createBust(canvas) {
  const THREE = await import('three');
  const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('@pixiv/three-vrm')
  ]);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.loadAsync('meet/avatar.vrm');
  const vrm = gltf.userData.vrm;
  if (!vrm) throw new Error('no VRM data');
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(gltf.scene);
  VRMUtils.rotateVRM0(vrm);
  shrinkTextures(vrm.scene, 512);
  vrm.scene.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });

  const scene = new THREE.Scene();
  scene.add(vrm.scene);
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x1a1c24, 1.5));
  const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
  key.position.set(-1.2, 2.2, 2.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fa0ff, 1.4);
  rim.position.set(1.8, 1.6, -1.6);
  scene.add(rim);

  const h = vrm.humanoid;
  const bone = (name) => h.getNormalizedBoneNode(name);
  const B = {
    neck: bone('neck'), head: bone('head'), chest: bone('chest'), spine: bone('spine'),
    lArm: bone('leftUpperArm'), rArm: bone('rightUpperArm'), lFore: bone('leftLowerArm'), rFore: bone('rightLowerArm')
  };
  // Relaxed pose (arms down from the T-pose), as in Meet me.
  const pose = (breath) => {
    B.lArm.rotation.set(0, 0, -1.25 + 0.02 * breath);
    B.rArm.rotation.set(0, 0, 1.25 - 0.02 * breath);
    B.lFore.rotation.set(0, 0, -0.12);
    B.rFore.rotation.set(0, 0, 0.12);
  };
  pose(0);
  vrm.update(0);
  vrm.scene.updateMatrixWorld(true);
  const headPos = B.head.getWorldPosition(new THREE.Vector3());
  // Head size from the model's height, so the framing suits any proportions.
  const box3 = new THREE.Box3().setFromObject(vrm.scene);
  const tall = box3.max.y - box3.min.y;

  const camera = new THREE.PerspectiveCamera(22, 1, 0.05, 20);
  const frame = {
    bust: { y: headPos.y - tall * 0.035, d: tall * 0.62 },
    wave: { y: headPos.y - tall * 0.06, d: tall * 0.86 }
  };
  let camY = frame.bust.y;
  let camD = frame.bust.d;

  const lookTarget = new THREE.Object3D();
  scene.add(lookTarget);
  if (vrm.lookAt) vrm.lookAt.target = lookTarget;
  const em = vrm.expressionManager;
  const set = (name, v) => { if (em && em.getExpression(name)) em.setValue(name, Math.max(0, Math.min(1, v))); };

  const pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth * 0.5)));
    pointer.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (window.innerHeight * 0.5)));
  }, { passive: true });

  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const hgt = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let waveT = -1;
  let talking = false;
  let smileT = 0;
  let blink = 0;
  let nextBlink = 2 + Math.random() * 3;
  let active = true;
  let raf = 0;
  let last = performance.now();
  let time = 0;
  let headYaw = 0;
  let headPitch = 0;
  let mouth = 0;

  function frameStep(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    const breath = Math.sin(time * 1.6);

    pose(breath);
    if (B.chest) B.chest.rotation.set(breath * 0.012, 0, 0);
    if (B.spine) B.spine.rotation.set(0, 0, reducedMotion ? 0 : Math.sin(time * 0.5) * 0.012);

    // Head turns a little toward the pointer (and to the visitor while waving).
    const toYaw = waveT >= 0 ? 0 : pointer.x * 0.35;
    const toPitch = waveT >= 0 ? -0.05 : pointer.y * 0.18;
    headYaw += (toYaw - headYaw) * Math.min(1, dt * 4);
    headPitch += (toPitch - headPitch) * Math.min(1, dt * 4);
    const tilt = waveT >= 0 ? 0.08 * Math.min(1, waveT / 0.4) : Math.sin(time * 0.7) * 0.02;
    B.head.rotation.set(headPitch * 0.6, headYaw * 0.6, tilt);
    if (B.neck) B.neck.rotation.set(headPitch * 0.4, headYaw * 0.4, 0);

    // Waving with her left hand (same motion as in Meet me).
    if (waveT >= 0) {
      waveT += dt;
      const up = Math.min(1, waveT / 0.35) * (waveT > 2.2 ? Math.max(0, 1 - (waveT - 2.2) / 0.4) : 1);
      B.lArm.rotation.set(0, 0, -1.25 + up * 2.45);
      B.lFore.rotation.set(0, up * -0.3, up * (0.5 + Math.sin(waveT * 10) * 0.35));
      if (waveT > 2.6) waveT = -1;
    }

    // Camera: close on the face, a step back while she waves so the hand shows.
    const f = waveT >= 0 && waveT < 2.4 ? frame.wave : frame.bust;
    camY += (f.y - camY) * Math.min(1, dt * 3.5);
    camD += (f.d - camD) * Math.min(1, dt * 3.5);
    camera.position.set(0, camY + tall * 0.01, camD);
    camera.lookAt(0, camY, 0);
    lookTarget.position.set(pointer.x * 0.6, camY + 0.05 - pointer.y * 0.3, camD);

    // Blinks, a smile when greeting or after answering, the mouth while answering.
    nextBlink -= dt;
    if (nextBlink <= 0) { blink = 0.16; nextBlink = 2.5 + Math.random() * 3.5; }
    blink = Math.max(0, blink - dt);
    const closed = blink > 0 ? Math.sin((blink / 0.16) * Math.PI) : 0;
    smileT = Math.max(0, smileT - dt);
    const smile = waveT >= 0 ? 1 : Math.min(1, smileT / 0.6);
    const targetMouth = talking ? 0.15 + 0.35 * Math.abs(Math.sin(time * 13) * Math.sin(time * 5.3 + 1)) : 0;
    mouth += (targetMouth - mouth) * Math.min(1, dt * 16);
    set('happy', smile * 0.45);
    set('relaxed', 0.12 + smile * 0.2);
    set('aa', mouth);
    set('blink', closed);
    vrm.update(dt);
    renderer.render(scene, camera);
    if (active) raf = requestAnimationFrame(frameStep);
  }

  function setActive(on) {
    active = on;
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(frameStep); }
  }
  setActive(true);

  return {
    wave() { waveT = 0; smileT = 2.4; },
    smile() { smileT = 1.8; },
    setTalking(on) { talking = on; },
    setActive
  };
}

// Keep graphics memory small: the bust is tiny on screen.
function shrinkTextures(root3d, max) {
  const seen = new Set();
  const visit = (tex) => {
    if (!tex || !tex.isTexture || seen.has(tex) || !tex.image) return;
    seen.add(tex);
    const img = tex.image;
    const w = img.width || 0;
    const h = img.height || 0;
    if (Math.max(w, h) <= max) return;
    const k = max / Math.max(w, h);
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    tex.image = c;
    tex.needsUpdate = true;
  };
  root3d.traverse((o) => {
    if (!o.isMesh) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      Object.values(m).forEach(visit);
      if (m.uniforms) Object.values(m.uniforms).forEach((u) => visit(u && u.value));
    });
  });
}
