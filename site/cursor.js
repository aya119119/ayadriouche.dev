// Two small companions for the pointer:
//
//   1. A dot field behind the page. Calm when still; around the cursor the
//      dots swell outwards like a lens and brighten, then settle back.
//   2. A little silver bee that flies after the cursor with a soft lag,
//      tilting as it turns, hovering in lazy loops when you stop, and saying
//      "hi" when you first arrive.
//
// Both are off on touch screens and when reduced motion is preferred (the
// dots then stay as a still, faint grid).

const fine = window.matchMedia('(pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 1. Dot field ───────────────────────────────────────────────────────────
const field = document.createElement('canvas');
field.className = 'dot-field';
field.setAttribute('aria-hidden', 'true');
document.body.prepend(field);
const ctx = field.getContext('2d');
const SPACING = 22;
const RADIUS = 170; // reach of the lens
let W = 0;
let H = 0;
let dpr = 1;
const mouse = { x: -9999, y: -9999, sx: -9999, sy: -9999, strength: 0, target: 0 };

function sizeField() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  field.width = Math.round(W * dpr);
  field.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawField();
}

function drawField() {
  ctx.clearRect(0, 0, W, H);
  const r2 = RADIUS * RADIUS;
  const ox = (W % SPACING) / 2;
  const oy = (H % SPACING) / 2;
  for (let y = oy; y < H; y += SPACING) {
    for (let x = ox; x < W; x += SPACING) {
      let px = x;
      let py = y;
      let glow = 0;
      const dx = x - mouse.sx;
      const dy = y - mouse.sy;
      const d2 = dx * dx + dy * dy;
      if (mouse.strength > 0.001 && d2 < r2) {
        // Push outwards with a smooth falloff: a lens swelling under the cursor.
        const d = Math.sqrt(d2) || 1;
        const f = 1 - d / RADIUS;
        const push = f * f * 32 * mouse.strength;
        px += (dx / d) * push;
        py += (dy / d) * push;
        glow = f * mouse.strength;
      }
      ctx.fillStyle = `rgba(225, 230, 240, ${0.13 + glow * 0.6})`;
      ctx.beginPath();
      ctx.arc(px, py, 0.9 + glow * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

let fieldRunning = false;
let fieldLast = 0;
function fieldFrame(now) {
  const dt = Math.min(0.05, (now - fieldLast) / 1000 || 0.016);
  fieldLast = now;
  const k = 1 - Math.exp(-dt * 9);
  mouse.sx += (mouse.x - mouse.sx) * k;
  mouse.sy += (mouse.y - mouse.sy) * k;
  mouse.strength += (mouse.target - mouse.strength) * (1 - Math.exp(-dt * 4));
  drawField();
  // The lens fades a moment after the pointer stops.
  if (performance.now() - lastMove > 900) mouse.target = 0;
  const settled = mouse.strength < 0.002 && mouse.target === 0;
  if (settled) {
    mouse.strength = 0;
    drawField();
    fieldRunning = false;
  } else {
    requestAnimationFrame(fieldFrame);
  }
}

let lastMove = 0;
window.addEventListener('resize', sizeField);
sizeField();

// ── 2. The bee ─────────────────────────────────────────────────────────────
const bee = document.createElement('div');
bee.className = 'bee';
bee.setAttribute('aria-hidden', 'true');
bee.innerHTML = `
  <span class="bee-hi">hi</span>
  <svg class="bee-body" viewBox="0 0 64 48">
    <g class="bee-wing bee-wing--back"><ellipse cx="30" cy="13" rx="9" ry="13" /></g>
    <g class="bee-wing bee-wing--front"><ellipse cx="38" cy="13" rx="9" ry="13" /></g>
    <path class="bee-sting" d="M8 27 L2 28.5 L8 30 Z" />
    <ellipse class="bee-abdomen" cx="28" cy="29" rx="19" ry="13" />
    <path class="bee-stripe" d="M20 17.5 Q17 29 20 40.5" />
    <path class="bee-stripe" d="M29 16 Q26 29 29 42" />
    <path class="bee-stripe" d="M37.5 17 Q35 29 37.5 41" />
    <circle class="bee-head" cx="49" cy="27" r="9" />
    <circle class="bee-eye" cx="52.5" cy="25" r="2.2" />
    <circle class="bee-shine" cx="53.3" cy="24.2" r="0.8" />
    <path class="bee-smile" d="M50.5 30.5 Q53 32.5 55 30" />
    <path class="bee-antenna" d="M47 19 Q46 11 41 9" />
    <path class="bee-antenna" d="M51 19 Q53 11 58 10" />
  </svg>`;

if (fine && !reducedMotion) {
  document.body.appendChild(bee);
  const state = { x: -100, y: -100, vx: 0, vy: 0, tx: -100, ty: -100, face: 1, seen: false };
  let beeLast = 0;
  let beeRunning = false;

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    if (mouse.sx < -1000) {
      mouse.sx = mouse.x;
      mouse.sy = mouse.y;
    }
    mouse.target = 1;
    lastMove = performance.now();
    if (!fieldRunning) {
      fieldRunning = true;
      fieldLast = performance.now();
      requestAnimationFrame(fieldFrame);
    }
    // Keep a little to the upper left of the pointer, so it never covers it.
    state.tx = event.clientX - 34;
    state.ty = event.clientY - 30;
    if (!state.seen) {
      state.seen = true;
      state.x = state.tx - 120;
      state.y = state.ty - 60;
      bee.classList.add('is-here', 'says-hi');
      setTimeout(() => bee.classList.remove('says-hi'), 2200);
    }
    if (!beeRunning) {
      beeRunning = true;
      beeLast = performance.now();
      requestAnimationFrame(beeFrame);
    }
  }, { passive: true });

  document.addEventListener('pointerleave', () => bee.classList.remove('is-here'));
  document.addEventListener('pointerenter', () => {
    if (state.seen) bee.classList.add('is-here');
  });

  function beeFrame(now) {
    const dt = Math.min(0.05, (now - beeLast) / 1000 || 0.016);
    beeLast = now;
    const idle = now - lastMove > 600;
    // Hovering: lazy figure-eight loops around the target while you rest.
    const t = now / 1000;
    const hx = idle ? Math.sin(t * 1.3) * 26 : 0;
    const hy = idle ? Math.sin(t * 2.6) * 10 : 0;
    // A soft spring towards the target.
    const ax = (state.tx + hx - state.x) * 22 - state.vx * 7;
    const ay = (state.ty + hy - state.y) * 22 - state.vy * 7;
    state.vx += ax * dt;
    state.vy += ay * dt;
    state.x += state.vx * dt;
    state.y += state.vy * dt;
    if (Math.abs(state.vx) > 25) state.face = state.vx > 0 ? 1 : -1;
    const tilt = Math.max(-28, Math.min(28, state.vy * 0.06 * state.face));
    const bob = Math.sin(t * 9) * 1.5;
    bee.style.transform = `translate3d(${state.x.toFixed(1)}px, ${(state.y + bob).toFixed(1)}px, 0) scaleX(${state.face}) rotate(${tilt.toFixed(1)}deg)`;
    bee.querySelector('.bee-hi').style.transform = `scaleX(${state.face})`;
    requestAnimationFrame(beeFrame);
  }
}
