// The little companion: a tiny wobbly drop of soft white (like a little
// ghost) with a gentle glow and a small face set a little to the left: two
// glossy black eyes with a white shine, soft eyelids, and a tiny "o" mouth.
//
// Drawn as SVG (no 3D, nothing to download). One small animation loop moves
// it: the outline ripples like jelly, it floats, blinks and glances around;
// its pupils follow the cursor when it comes near; it rises a little when you
// approach, hops when clicked, looks up at the conversation while thinking,
// and ducks slightly when the page is scrolled fast.
//
// Faces come from one expression controller (EXPRESSIONS below): idle,
// curious, happy, thinking, confused, sad, excited and sleepy. Each one sets
// eye size, eyelids, pupil size and direction, and the mouth; the face eases
// from one to the next. Blinking, cursor tracking, floating and the hop run on
// top of whichever expression is showing.

const NS = 'http://www.w3.org/2000/svg';
const CX = 24;
const CY = 27;
const R = 14.2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (cur, to, rate, dt) => cur + (to - cur) * (1 - Math.exp(-rate * dt));

// The jelly outline at time t (amp scales the ripple).
function outline(t, amp, steps = 96) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = R * (1
      + amp * (0.05 * Math.sin(5 * a + 0.4 + t * 0.7)
             + 0.035 * Math.sin(7 * a + 2 - t * 0.5)
             + 0.02 * Math.sin(3 * a + t * 0.35)));
    d += (i ? 'L' : 'M') + (CX + Math.cos(a) * r).toFixed(2) + ' ' + (CY + Math.sin(a) * r).toFixed(2);
  }
  return d + 'Z';
}

// ── The face ──────────────────────────────────────────────────────────────
// Eyes sit a little to the left (the inner one slightly taller), as before.
const EYES = {
  l: { x: 15.5, y: 25.9, rx: 2.75, ry: 3.3 },
  r: { x: 22.4, y: 25.7, rx: 2.85, ry: 3.55 }
};
const FACE = { x: 19, y: 26 };          // centre of the face, for scaling
const MOUTH = { x: 19.1, y: 31.7 };
const PUPIL_R = 1.42;
const LID = '#f3f1ed';                  // the body's colour around the eyes (white)
const INK = '#141416';
const GLINT_MOVE = 0.3;                 // the shine drifts only a little with the gaze

// Each expression: eye scale, top lids (0 open … 1 closed; lidR overrides the
// right one), lower lids (a rising curve: smiling eyes), lid tilt in degrees
// (outer corners down when positive), pupil size, where the eyes lean (added
// to the gaze), and the mouth (curve −1 frown … 1 smile, width, open 0 … 1,
// sideways shift).
export const EXPRESSIONS = {
  idle:     { scale: 1,    lid: 0.04, lidR: null, low: 0,    tilt: 0,  pupil: 1,    lookX: 0,     lookY: 0,    curve: 0,     width: 1.9, open: 0.7,  shift: 0 },
  curious:  { scale: 1.1,  lid: 0,    lidR: null, low: 0,    tilt: 0,  pupil: 1.08, lookX: 0,     lookY: 0,    curve: 0.05,  width: 1.9, open: 0.3,  shift: 0 },
  happy:    { scale: 1,    lid: 0.04, lidR: null, low: 0.62, tilt: 0,  pupil: 1,    lookX: 0,     lookY: 0,    curve: 1,     width: 3.6, open: 0.12, shift: 0 },
  thinking: { scale: 0.98, lid: 0.3,  lidR: null, low: 0.06, tilt: 0,  pupil: 1,    lookX: 0,     lookY: 0,    curve: -0.12, width: 2,   open: 0,    shift: 0.8 },
  confused: { scale: 1,    lid: 0.05, lidR: 0.38, low: 0,    tilt: -6, pupil: 1,    lookX: 0.25,  lookY: -0.2, curve: -0.35, width: 2.5, open: 0,    shift: 0.5 },
  sad:      { scale: 0.96, lid: 0.32, lidR: null, low: 0,    tilt: 14, pupil: 1.05, lookX: 0,     lookY: 0.55, curve: -0.75, width: 2.6, open: 0,    shift: 0 },
  excited:  { scale: 1.16, lid: 0,    lidR: null, low: 0.14, tilt: 0,  pupil: 0.92, lookX: 0,     lookY: 0,    curve: 1,     width: 3.4, open: 0.65, shift: 0 },
  sleepy:   { scale: 0.98, lid: 0.6,  lidR: null, low: 0.1,  tilt: 0,  pupil: 1,    lookX: 0,     lookY: 0.4,  curve: 0.12,  width: 1.7, open: 0,    shift: 0 }
};
const NUMERIC = ['scale', 'lidL', 'lidR', 'low', 'tilt', 'pupil', 'lookX', 'lookY', 'curve', 'width', 'open', 'shift'];
const targetOf = (name) => {
  const e = EXPRESSIONS[name] || EXPRESSIONS.idle;
  return { ...e, lidL: e.lid, lidR: e.lidR ?? e.lid };
};

// The small mouth: one curved line, or a little open shape.
function mouthPath(f, ox, oy) {
  const w = f.width;
  const x0 = MOUTH.x + f.shift + ox - w / 2;
  const x1 = x0 + w;
  const xm = (x0 + x1) / 2;
  const y = MOUTH.y + oy;
  const bend = f.curve * 2.1;
  if (f.open < 0.06) return { d: `M${x0.toFixed(2)} ${y.toFixed(2)}Q${xm.toFixed(2)} ${(y + bend).toFixed(2)} ${x1.toFixed(2)} ${y.toFixed(2)}`, filled: false };
  const top = y + bend * 0.55 - f.open * 0.9;
  const bottom = y + bend + f.open * 2.5;
  // Rounded (cubic) curves, so a small open mouth reads as a soft "o".
  const f2 = (v) => v.toFixed(2);
  const yt = y + (top - y) * 1.33;
  const yb = y + (bottom - y) * 1.33;
  return { d: `M${f2(x0)} ${f2(y)}C${f2(x0)} ${f2(yt)} ${f2(x1)} ${f2(yt)} ${f2(x1)} ${f2(y)}C${f2(x1)} ${f2(yb)} ${f2(x0)} ${f2(yb)} ${f2(x0)} ${f2(y)}Z`, filled: true };
}

function eyeMarkup(k) {
  const e = EYES[k];
  const H = e.ry * 2 + 3;
  // A glossy black eye (like the ghost's): dark gradient, a soft lighter rim,
  // and a white shine (the "pupil" group, which drifts a little with the gaze).
  return `
    <g class="aj-eye aj-eye-${k}" mask="url(#aj-mask-${k})">
      <g clip-path="url(#aj-clip-${k})">
        <ellipse class="aj-eye-white" cx="${e.x}" cy="${e.y}" rx="${e.rx}" ry="${e.ry}" fill="url(#aj-iris)"/>
        <g class="aj-pupil aj-pupil-${k}">
          <ellipse cx="${e.x - e.rx * 0.32}" cy="${e.y - e.ry * 0.36}" rx="${e.rx * 0.3}" ry="${e.ry * 0.26}" fill="#fff"/>
          <circle cx="${e.x + e.rx * 0.38}" cy="${e.y + e.ry * 0.42}" r="${e.rx * 0.11}" fill="#fff" opacity=".55"/>
        </g>
        <rect class="aj-lid aj-lid-${k}" x="${e.x - e.rx - 1.5}" y="${e.y - e.ry - H}" width="${e.rx * 2 + 3}" height="${H}" fill="${LID}"/>
        <ellipse class="aj-lowline aj-lowline-${k}" cx="${e.x}" cy="${e.y + e.ry * 2.25}" rx="${e.rx * 1.7}" ry="${e.ry * 1.25}" fill="none" stroke="#c9c4bd" stroke-width=".35"/>
      </g>
      <ellipse class="aj-eye-edge" cx="${e.x}" cy="${e.y}" rx="${e.rx}" ry="${e.ry}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width=".4"/>
    </g>`;
}

// A small still version, used as the identity mark in the panel header
// (15 × 17 px: too small for pupils, so it keeps the simple pill eyes).
const MARK_EYE_L = { x: 16.4, y: 26.2, w: 3.1, h: 4.7 };
const MARK_EYE_R = { x: 21.8, y: 26, w: 3.1, h: 5 };
const pill = (e) => `<rect x="${e.x - e.w / 2}" y="${e.y - e.h / 2}" width="${e.w}" height="${e.h}" rx="${e.w / 2}"/>`;

export function jellyMark(cls, id = 'jm') {
  return `<svg class="${cls}" viewBox="0 0 48 52" aria-hidden="true" focusable="false">
    <defs><radialGradient id="${id}-b" cx=".4" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f1eee9"/><stop offset="1" stop-color="#d6d1ca"/></radialGradient></defs>
    <path d="${outline(1.3, 1, 64)}" fill="url(#${id}-b)"/>
    <g fill="#141416">${pill(MARK_EYE_L)}${pill(MARK_EYE_R)}</g>
  </svg>`;
}

export function createJelly(host, { reducedMotion = false } = {}) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 48 52');
  svg.setAttribute('class', 'aya-jelly');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = `
    <defs>
      <radialGradient id="aj-body" cx=".4" cy=".32" r=".75">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f3f1ed"/><stop offset="1" stop-color="#d8d3cc"/>
      </radialGradient>
      <radialGradient id="aj-iris" cx=".38" cy=".3" r=".8">
        <stop offset="0" stop-color="#3a3a3e"/><stop offset=".55" stop-color="#151517"/><stop offset="1" stop-color="#050506"/>
      </radialGradient>
      <filter id="aj-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.8"/></filter>
      <filter id="aj-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation=".45"/></filter>
      <filter id="aj-eye" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation=".9"/></filter>
      <clipPath id="aj-clip-l"><ellipse cx="${EYES.l.x}" cy="${EYES.l.y}" rx="${EYES.l.rx}" ry="${EYES.l.ry}"/></clipPath>
      <clipPath id="aj-clip-r"><ellipse cx="${EYES.r.x}" cy="${EYES.r.y}" rx="${EYES.r.rx}" ry="${EYES.r.ry}"/></clipPath>
      ${['l', 'r'].map((k) => { const e = EYES[k]; return `<mask id="aj-mask-${k}" maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="52"><rect x="0" y="0" width="48" height="52" fill="#fff"/><ellipse class="aj-low aj-low-${k}" cx="${e.x}" cy="${e.y + e.ry * 2.25}" rx="${e.rx * 1.7}" ry="${e.ry * 1.25}" fill="#000"/></mask>`; }).join('')}
    </defs>
    <ellipse class="aj-shadow" cx="24" cy="49" rx="9" ry="1.4" fill="#000" opacity=".5"/>
    <g class="aj-move">
      <path class="aj-halo" fill="none" stroke="#ffffff" stroke-width="2.6" filter="url(#aj-glow)"/>
      <path class="aj-body" fill="url(#aj-body)"/>
      <path class="aj-rim" fill="none" stroke="#ffffff" stroke-width=".6"/>
      <path d="M15.4 20.6c1.4-3 4-5 7.2-5.6" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".7" filter="url(#aj-soft)"/>
      <ellipse cx="30" cy="37" rx="7" ry="3.2" fill="#b9b2a8" opacity=".22" transform="rotate(-30 30 37)" filter="url(#aj-glow)"/>
      
      <g class="aj-face">
        <g class="aj-eyes">${eyeMarkup('l')}${eyeMarkup('r')}</g>
        <path class="aj-mouth" stroke="#141416" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      </g>
    </g>`;
  host.append(svg);

  const $ = (sel) => svg.querySelector(sel);
  const move = $('.aj-move');
  const halo = $('.aj-halo');
  const body = $('.aj-body');
  const rim = $('.aj-rim');
  const eyes = $('.aj-eyes');
  const mouth = $('.aj-mouth');
  const shadow = $('.aj-shadow');
  const eyeParts = {
    l: { pupil: $('.aj-pupil-l'), lid: $('.aj-lid-l'), low: $('.aj-low-l'), lowLine: $('.aj-lowline-l') },
    r: { pupil: $('.aj-pupil-r'), lid: $('.aj-lid-r'), low: $('.aj-low-r'), lowLine: $('.aj-lowline-r') }
  };

  // ── Cursor, scroll ──
  let rect = host.getBoundingClientRect();
  const pointer = { x: 0, y: 0, dist: 1e9, seen: 0 };
  function onPointer(e) {
    if (e.pointerType === 'touch') return;
    rect = host.getBoundingClientRect();
    pointer.x = e.clientX - (rect.left + rect.width / 2);
    pointer.y = e.clientY - (rect.top + rect.height / 2);
    pointer.dist = Math.hypot(pointer.x, pointer.y);
    pointer.seen = performance.now();
  }
  // Fast scrolling (the page, or any scrolling section): duck a little.
  const lastPos = new WeakMap();
  function onScroll(e) {
    const el = e.target === document ? (document.scrollingElement || document.documentElement) : e.target;
    if (!el || typeof el.scrollTop !== 'number') return;
    const now = performance.now();
    const prev = lastPos.get(el);
    lastPos.set(el, { y: el.scrollTop, t: now });
    if (!prev) return;
    const v = Math.abs(el.scrollTop - prev.y) / Math.max(1, now - prev.t);
    if (v > 2.2 && now - prev.t < 200) S.duck = 1;
  }
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });

  // ── State ──
  const S = {
    t: 0, gx: 0, gy: 0, idleX: 0, idleY: 0, nextGlance: 2 + Math.random() * 3,
    rise: 0, duck: 0, hop: -1, notice: 0, near: false, hovered: false,
    blink: -1, nextBlink: 2.5 + Math.random() * 3, double: false,
    thinking: false, talking: false, open: false, ripple: 0, glow: 0.5,
    // Expressions: a short-lived one (temp) over the resting one (base).
    temp: null, tempUntil: 0, queued: null, lastEvent: 0, shown: null
  };
  const face = targetOf('idle'); // the face as drawn, easing towards the target

  // The resting expression, from what is happening right now.
  function baseExpression() {
    if (S.thinking) return 'thinking';
    if (S.open) return 'idle';
    if (S.near || S.hovered) return 'curious';
    const quiet = performance.now() - Math.max(pointer.seen, S.lastEvent) > 45000;
    return quiet ? 'sleepy' : 'idle';
  }
  // A short expression for a moment (seconds). queue: wait for the current one.
  function express(name, seconds = 1.6, { queue = false } = {}) {
    if (!EXPRESSIONS[name]) return;
    S.lastEvent = performance.now();
    if (queue && S.temp && S.t < S.tempUntil) { S.queued = { name, seconds }; return; }
    S.temp = name;
    S.tempUntil = S.t + seconds;
    S.queued = null;
  }
  function currentExpression() {
    if (S.temp && S.t >= S.tempUntil) {
      S.temp = null;
      if (S.queued) { const q = S.queued; S.queued = null; express(q.name, q.seconds); }
    }
    // Thinking always wins over a passing expression.
    return S.thinking ? 'thinking' : (S.temp || baseExpression());
  }

  function update(dt) {
    S.t += dt;
    const motion = reducedMotion ? 0 : 1;

    // Which face, and ease towards it (at once with reduced motion).
    const name = currentExpression();
    if (name !== S.shown) { S.shown = name; host.dataset.expression = name; }
    const target = targetOf(name);
    const rate = reducedMotion ? 1000 : 9;
    for (const k of NUMERIC) face[k] = damp(face[k], target[k], rate, dt);

    // Where to look: idle glances, the cursor when it's near, the chat while thinking.
    const recent = performance.now() - pointer.seen < 6000;
    const follow = recent ? 1 - clamp((pointer.dist - 320) / 320, 0, 1) : 0;
    const nearNow = recent && pointer.dist < 150;
    if (nearNow && !S.near && !S.open) S.notice = 0.6;
    S.near = nearNow;
    S.nextGlance -= dt;
    if (S.nextGlance <= 0 && motion) {
      const front = Math.random() < 0.4;
      S.idleX = front ? 0 : (Math.random() * 2 - 1);
      S.idleY = front ? 0 : Math.random() * 1.4 - 0.8;
      S.nextGlance = 3 + Math.random() * 5;
    }
    let tx = S.idleX;
    let ty = S.idleY;
    if (follow > 0) {
      tx += (clamp(pointer.x / 90, -1, 1) - tx) * follow;
      ty += (clamp(pointer.y / 90, -1, 1) - ty) * follow;
    }
    if (S.thinking) { tx = -0.8 + Math.sin(S.t * 1.4) * 0.2; ty = -0.9; }
    else if (S.open && follow < 0.5) { tx = -0.6; ty = -0.7; }
    tx = clamp(tx + face.lookX, -1, 1);
    ty = clamp(ty + face.lookY, -1, 1);
    S.gx = damp(S.gx, tx, 12, dt);
    S.gy = damp(S.gy, ty, 12, dt);

    // Rise when approached or open, duck on fast scroll, hop on click.
    S.rise = damp(S.rise, (S.near || S.hovered || S.open) ? 1 : 0, 4, dt);
    S.duck = Math.max(0, S.duck - dt * 1.6);
    const sleepy = name === 'sleepy' ? 0.55 : 1; // floats slower when sleepy
    let y = -S.rise * 3.2 + Math.sin(S.t * 1.2 * sleepy) * 1.1 * motion + Math.sin(Math.min(1, S.duck) * Math.PI) * 2.2 * motion;
    let sx = 1;
    let sy = 1 + Math.sin(S.t * 1.7 * sleepy) * 0.012 * motion;
    if (S.hop >= 0) {
      S.hop += dt;
      const k = S.hop / 0.46;
      if (k < 0.18) { const u = Math.sin((k / 0.18) * Math.PI); sy *= 1 - 0.1 * u; sx *= 1 + 0.07 * u; }
      else if (k < 0.85) { const u = Math.sin(((k - 0.18) / 0.67) * Math.PI); y -= u * 7; sy *= 1 + 0.06 * u; sx *= 1 - 0.04 * u; }
      else if (k < 1) { const u = Math.sin(((k - 0.85) / 0.15) * Math.PI); sy *= 1 - 0.06 * u; sx *= 1 + 0.04 * u; }
      else S.hop = -1;
    }
    if (S.talking) y -= Math.abs(Math.sin(S.t * 7)) * 0.8 * motion;
    move.setAttribute('transform', `translate(0 ${y.toFixed(2)}) translate(24 41) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-24 -41)`);
    shadow.setAttribute('opacity', (0.5 + y * 0.03).toFixed(2));
    shadow.setAttribute('rx', (9 + y * 0.25).toFixed(2));

    // The outline ripples like jelly; more while thinking, a wave after a click.
    S.ripple = Math.max(0, S.ripple - dt * 1.3);
    const amp = reducedMotion ? 1 : 1 + (S.thinking ? 0.45 : 0) + S.ripple * 1.2;
    const d = outline(reducedMotion ? 1.3 : S.t * (S.thinking ? 1.6 : 1), amp);
    halo.setAttribute('d', d);
    body.setAttribute('d', d);
    rim.setAttribute('d', d);
    S.glow = damp(S.glow, (S.near || S.hovered || S.open) ? 0.85 : 0.5 + (S.thinking ? 0.2 * Math.sin(S.t * 4) + 0.15 : 0), 5, dt);
    halo.setAttribute('opacity', S.glow.toFixed(2));
    rim.setAttribute('stroke-opacity', (0.55 + S.glow * 0.35).toFixed(2));

    // Blink (sometimes twice; slower when sleepy): the top lids close and reopen.
    S.notice = Math.max(0, S.notice - dt);
    S.nextBlink -= dt;
    if (S.nextBlink <= 0 && S.blink < 0) {
      S.blink = 0;
      S.double = Math.random() < 0.2;
      S.nextBlink = (2.8 + Math.random() * 3.5) * (name === 'sleepy' ? 1.6 : 1);
    }
    let closed = 0;
    if (S.blink >= 0) {
      S.blink += dt;
      closed = Math.sin(Math.min(1, S.blink / 0.14) * Math.PI);
      if (S.blink > 0.14) {
        if (S.double) { S.double = false; S.blink = -1; S.nextBlink = 0.12; }
        else S.blink = -1;
      }
    }

    // The face turns a little with the gaze; the eyes widen when noticing.
    const wide = face.scale * (1 + (S.notice > 0 ? 0.08 : 0));
    const fx = S.gx * 1.3;
    const fy = S.gy * 1.0;
    eyes.setAttribute('transform', `translate(${fx.toFixed(2)} ${fy.toFixed(2)}) translate(${FACE.x} ${FACE.y}) scale(${wide.toFixed(3)}) translate(${-FACE.x} ${-FACE.y})`);

    for (const k of ['l', 'r']) {
      const e = EYES[k];
      const part = eyeParts[k];
      // Pupils: follow the gaze inside the eye, never past its edge.
      const pr = PUPIL_R * face.pupil;
      const ax = Math.max(0, e.rx - pr - 0.3);
      const ay = Math.max(0, e.ry - pr - 0.3);
      let px = S.gx * ax * GLINT_MOVE;
      let py = S.gy * ay * GLINT_MOVE;
      const reach = Math.hypot(ax ? px / ax : 0, ay ? py / ay : 0);
      if (reach > 1) { px /= reach; py /= reach; }
      part.pupil.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)}) translate(${e.x} ${e.y}) scale(${face.pupil.toFixed(3)}) translate(${-e.x} ${-e.y})`);
      // Top lid: the expression's lid, or the blink when it closes further.
      const lid = Math.max(k === 'l' ? face.lidL : face.lidR, closed * 1.02);
      const tilt = (k === 'l' ? -1 : 1) * face.tilt;
      part.lid.setAttribute('transform', `translate(0 ${(lid * e.ry * 2.05).toFixed(2)}) rotate(${tilt.toFixed(1)} ${e.x} ${e.y - e.ry})`);
      // Lower lid: rises as a curve for smiling eyes.
      // Lower lid: a curve rising from below cuts the eye away (a mask, so the
      // body itself shows through) and leaves a smiling crescent with a fine line.
      const lowT = `translate(0 ${(-face.low * e.ry * 1.75).toFixed(2)})`;
      part.low.setAttribute('transform', lowT);
      part.lowLine.setAttribute('transform', lowT);
    }

    // Mouth: follows the face a little; opens and closes while talking.
    const talk = S.talking ? (reducedMotion ? 0.3 : 0.18 + Math.abs(Math.sin(S.t * 9)) * 0.4) : 0;
    const m = mouthPath({ ...face, open: Math.max(face.open, talk) }, S.gx * 0.9, S.gy * 0.6);
    mouth.setAttribute('d', m.d);
    mouth.setAttribute('fill', m.filled ? INK : 'none');
  }

  // ── Loop: ~30 fps, paused when hidden ──
  let active = true;
  let raf = 0;
  let last = performance.now();
  let lastDraw = 0;
  function step(now) {
    raf = requestAnimationFrame(step);
    if (now - lastDraw < 33) return;
    lastDraw = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
  }
  function setActive(on) {
    active = on;
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  update(0);
  setActive(true);

  return {
    // Clicked: a hop, a ripple and a delighted face.
    react() {
      if (!reducedMotion) { S.hop = 0; S.ripple = 1; }
      express('excited', 1.1);
      S.blink = -1;
    },
    // An answer arrived (or the conversation opened).
    happy() { express('happy', 1.6, { queue: true }); },
    // A question it couldn't answer.
    confused() { express('confused', 2.4); },
    // Something went wrong on its side (busy, too many questions).
    sad() { express('sad', 2); },
    express,
    setHover(on) { S.hovered = on; if (on) { S.notice = Math.max(S.notice, 0.4); S.lastEvent = performance.now(); } },
    setOpen(on) {
      S.open = on;
      if (on) express('happy', 1.4, { queue: true });
      else { S.blink = 0; S.double = false; express('sleepy', 2.2); }
    },
    setThinking(on) { S.thinking = on; S.lastEvent = performance.now(); },
    setTalking(on) { S.talking = on; },
    setActive,
    get active() { return active; },
    get expression() { return S.shown; },
    dispose() {
      setActive(false);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('scroll', onScroll, { capture: true });
      svg.remove();
    }
  };
}
