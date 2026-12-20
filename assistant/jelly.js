// The little companion: a tiny wobbly drop of dark liquid chrome with a cool
// rim glow and two soft pill eyes, set a little to the left.
//
// Drawn as SVG (no 3D, nothing to download). One small animation loop moves
// it: the outline ripples like jelly, it floats, blinks and glances around;
// its eyes follow the cursor when it comes near; it rises a little when you
// approach, hops when clicked, looks up at the conversation while thinking,
// and ducks slightly when the page is scrolled fast.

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

// Eyes: two pills set to the left (the inner one slightly taller), or two small arcs when happy.
const EYE_L = { x: 16.4, y: 26.2, w: 3.1, h: 4.7 };
const EYE_R = { x: 21.8, y: 26, w: 3.1, h: 5 };
const pill = (e) => `<rect x="${e.x - e.w / 2}" y="${e.y - e.h / 2}" width="${e.w}" height="${e.h}" rx="${e.w / 2}"/>`;
const arc = (e) => `<path d="M${e.x - e.w * 0.6} ${e.y + 0.7}q${e.w * 0.6} ${-e.h * 0.62} ${e.w * 1.2} 0" fill="none" stroke-width="1.25" stroke-linecap="round"/>`;
const eyesMarkup = (happy) => (happy ? arc(EYE_L) + arc(EYE_R) : pill(EYE_L) + pill(EYE_R));

// A small still version, used as the identity mark in the panel header.
export function jellyMark(cls, id = 'jm') {
  return `<svg class="${cls}" viewBox="0 0 48 52" aria-hidden="true" focusable="false">
    <defs><radialGradient id="${id}-b" cx=".4" cy=".32" r=".75"><stop offset="0" stop-color="#3b4049"/><stop offset=".5" stop-color="#16181d"/><stop offset="1" stop-color="#08090b"/></radialGradient></defs>
    <path d="${outline(1.3, 1, 64)}" fill="url(#${id}-b)" stroke="#dbe3f0" stroke-width="1.6" stroke-opacity=".75"/>
    <g fill="#eef2f7">${eyesMarkup(false)}</g>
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
        <stop offset="0" stop-color="#3b4049"/><stop offset=".5" stop-color="#16181d"/><stop offset="1" stop-color="#08090b"/>
      </radialGradient>
      <filter id="aj-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="1.8"/></filter>
      <filter id="aj-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation=".45"/></filter>
      <filter id="aj-eye" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation=".9"/></filter>
    </defs>
    <ellipse class="aj-shadow" cx="24" cy="49" rx="9" ry="1.4" fill="#000" opacity=".5"/>
    <g class="aj-move">
      <path class="aj-halo" fill="none" stroke="#c4d0e6" stroke-width="2.6" filter="url(#aj-glow)"/>
      <path class="aj-body" fill="url(#aj-body)"/>
      <path class="aj-rim" fill="none" stroke="#dbe3f0" stroke-width=".8"/>
      <path d="M15.4 20.6c1.4-3 4-5 7.2-5.6" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".7" filter="url(#aj-soft)"/>
      <ellipse cx="33" cy="34.5" rx="1.6" ry=".7" fill="#fff" opacity=".4" transform="rotate(-38 33 34.5)" filter="url(#aj-soft)"/>
      <ellipse cx="17.2" cy="36" rx=".9" ry=".5" fill="#fff" opacity=".3" filter="url(#aj-soft)"/>
      <g class="aj-eyes">
        <g class="aj-eye-glow" fill="#e7eefb" stroke="#e7eefb" opacity=".7" filter="url(#aj-eye)"></g>
        <g class="aj-eye-core" fill="#f2f5f9" stroke="#f2f5f9"></g>
      </g>
    </g>`;
  host.append(svg);

  const move = svg.querySelector('.aj-move');
  const halo = svg.querySelector('.aj-halo');
  const body = svg.querySelector('.aj-body');
  const rim = svg.querySelector('.aj-rim');
  const eyes = svg.querySelector('.aj-eyes');
  const eyeGlow = svg.querySelector('.aj-eye-glow');
  const eyeCore = svg.querySelector('.aj-eye-core');
  const shadow = svg.querySelector('.aj-shadow');

  let happyShown = null;
  function setEyes(happy) {
    if (happy === happyShown) return;
    happyShown = happy;
    eyeGlow.innerHTML = eyeCore.innerHTML = eyesMarkup(happy);
  }
  setEyes(false);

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
    rise: 0, duck: 0, hop: -1, happy: 0, notice: 0, near: false, hovered: false,
    blink: -1, nextBlink: 2.5 + Math.random() * 3, double: false,
    thinking: false, talking: false, open: false, ripple: 0, glow: 0.5
  };

  function update(dt) {
    S.t += dt;
    const motion = reducedMotion ? 0 : 1;

    // Where to look: idle glances, the cursor when it's near, the chat while thinking.
    const recent = performance.now() - pointer.seen < 6000;
    const follow = recent ? 1 - clamp((pointer.dist - 260) / 260, 0, 1) : 0;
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
      tx += (clamp(pointer.x / 120, -1, 1) - tx) * follow;
      ty += (clamp(pointer.y / 120, -1, 1) - ty) * follow;
    }
    if (S.thinking) { tx = -0.8 + Math.sin(S.t * 1.4) * 0.2; ty = -0.9; }
    else if (S.open && follow < 0.5) { tx = -0.6; ty = -0.7; }
    S.gx = damp(S.gx, tx, 12, dt);
    S.gy = damp(S.gy, ty, 12, dt);

    // Rise when approached or open, duck on fast scroll, hop on click.
    S.rise = damp(S.rise, (S.near || S.hovered || S.open) ? 1 : 0, 4, dt);
    S.duck = Math.max(0, S.duck - dt * 1.6);
    let y = -S.rise * 3.2 + Math.sin(S.t * 1.2) * 1.1 * motion + Math.sin(Math.min(1, S.duck) * Math.PI) * 2.2 * motion;
    let sx = 1;
    let sy = 1 + Math.sin(S.t * 1.7) * 0.012 * motion;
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

    // Eyes: blink (sometimes twice), widen when noticing, smile when happy.
    S.happy = Math.max(0, S.happy - dt);
    S.notice = Math.max(0, S.notice - dt);
    setEyes(S.happy > 0);
    S.nextBlink -= dt;
    if (S.nextBlink <= 0 && S.blink < 0) { S.blink = 0; S.double = Math.random() < 0.2; S.nextBlink = 2.8 + Math.random() * 3.5; }
    let open = 1;
    if (S.blink >= 0) {
      S.blink += dt;
      open = 1 - 0.88 * Math.sin(Math.min(1, S.blink / 0.14) * Math.PI);
      if (S.blink > 0.14) {
        if (S.double) { S.double = false; S.blink = -1; S.nextBlink = 0.12; }
        else S.blink = -1;
      }
    }
    const wide = 1 + (S.notice > 0 ? 0.12 : 0);
    const ex = S.gx * 2.2;
    const ey = S.gy * 1.8;
    const pcx = 19;
    const pcy = 26;
    eyes.setAttribute('transform', `translate(${ex.toFixed(2)} ${ey.toFixed(2)}) translate(${pcx} ${pcy}) scale(${wide.toFixed(3)} ${(wide * (S.happy > 0 ? 1 : open)).toFixed(3)}) translate(${-pcx} ${-pcy})`);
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
    react() {
      if (!reducedMotion) { S.hop = 0; S.ripple = 1; }
      S.happy = 1.3;
      S.blink = -1;
    },
    happy() { S.happy = 1.5; },
    setHover(on) { S.hovered = on; if (on) S.notice = Math.max(S.notice, 0.4); },
    setOpen(on) { S.open = on; if (!on) { S.blink = 0; S.double = false; } },
    setThinking(on) { S.thinking = on; },
    setTalking(on) { S.talking = on; },
    setActive,
    get active() { return active; },
    dispose() {
      setActive(false);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('scroll', onScroll, { capture: true });
      svg.remove();
    }
  };
}
