// A dot field behind the page. Calm when still; around the cursor the dots
// swell outwards like a lens and brighten, then settle back. On touch screens
// and with reduced motion the dots stay as a still, faint grid.

const fine = window.matchMedia('(pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 1. Dot field ───────────────────────────────────────────────────────────
const field = document.createElement('canvas');
field.className = 'dot-field';
field.setAttribute('aria-hidden', 'true');
document.body.prepend(field);
const ctx = field.getContext('2d');
const SPACING = 22;
const RADIUS = 140; // reach of the lens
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
        const push = f * f * 14 * mouse.strength;
        px += (dx / d) * push;
        py += (dy / d) * push;
        glow = f * mouse.strength;
      }
      ctx.fillStyle = `rgba(232, 231, 226, ${0.09 + glow * 0.32})`;
      ctx.beginPath();
      ctx.arc(px, py, 0.9 + glow * 0.5, 0, Math.PI * 2);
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

// The lens follows the mouse only (no swelling on touch or reduced motion).
if (fine && !reducedMotion) {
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
  }, { passive: true });
}
