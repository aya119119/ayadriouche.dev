// Project sigils: an animated illustration for each project, drawn from what
// the project is about. They give the directory and each case study a visual
// identity of its own. They are illustrations, never presented as project
// output — real screenshots and videos go in the named media slots.
//
// <canvas data-art="moodscope"></canvas> — animates while on screen, still
// under reduced motion.

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = {
  ink: '#080a16',
  blue: '#465cff',
  violet: '#a78bfa',
  silver: '#e7e8f0',
  dim: 'rgba(231,232,240,0.18)',
  faint: 'rgba(231,232,240,0.08)',
  lime: '#d7f36a'
};

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise for contour maps.
function makeNoise(seed) {
  const r = rng(seed);
  const g = new Float32Array(32 * 32).map(() => r());
  const at = (x, y) => g[((y & 31) << 5) | (x & 31)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = s(x - xi);
    const ty = s(y - yi);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * tx;
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * tx;
    return a + (b - a) * ty;
  };
}

const ART = {
  // Environmental map: contour lines, sightings, a detection frame scanning.
  mosquitovision(ctx, w, h, t, state) {
    if (!state.noise) {
      state.noise = makeNoise(5);
      const r = rng(9);
      state.dots = Array.from({ length: 26 }, () => [r(), r(), r()]);
    }
    const n = state.noise;
    if (!state.layer || state.lw !== w || state.lh !== h) {
      state.layer = document.createElement('canvas');
      state.layer.width = Math.round(w);
      state.layer.height = Math.round(h);
      state.lw = w;
      state.lh = h;
      drawContours(state.layer.getContext('2d'), w, h, n);
    }
    ctx.drawImage(state.layer, 0, 0, w, h);
    drawSightings(ctx, w, h, t, state);
  }
};

// A halftone elevation map: dot size follows the terrain, and the dots that
// fall on a contour level glow, so the contours read without hard lines.
function drawContours(ctx, w, h, n) {
  const step = Math.max(7, Math.round(w / 64));
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      const v = n((x / w) * 4.2, (y / h) * 3) * 0.72 + n((x / w) * 10, (y / h) * 7) * 0.28;
      const band = Math.abs(((v * 7) % 1) - 0.5);
      const onContour = band > 0.4;
      const r = (0.4 + v * 1.9) * (step / 10);
      ctx.fillStyle = onContour ? 'rgba(167,139,250,0.85)' : `rgba(70,92,255,${0.12 + v * 0.35})`;
      ctx.beginPath();
      ctx.arc(x, y, onContour ? r * 1.15 : r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSightings(ctx, w, h, t, state) {
    state.dots.forEach(([x, y, p]) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2 + p * 6);
      ctx.fillStyle = C.silver;
      ctx.globalAlpha = 0.5 + pulse * 0.5;
      ctx.beginPath();
      ctx.arc(x * w, y * h, 1.6 + pulse * 1.4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    // Detection frame moving between sightings.
    const k = Math.floor(t / 2.4) % state.dots.length;
    const [dx, dy] = state.dots[k];
    const s = Math.min(w, h) * 0.09;
    ctx.strokeStyle = C.lime;
    ctx.lineWidth = 1.5;
    const corner = (cx, cy, sx, sy) => { ctx.beginPath(); ctx.moveTo(cx, cy + sy * s * 0.35); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * s * 0.35, cy); ctx.stroke(); };
    corner(dx * w - s / 2, dy * h - s / 2, 1, 1);
    corner(dx * w + s / 2, dy * h - s / 2, -1, 1);
    corner(dx * w - s / 2, dy * h + s / 2, 1, -1);
    corner(dx * w + s / 2, dy * h + s / 2, -1, -1);
}

Object.assign(ART, {
  // Four mood clusters drifting around their centroids, over a waveform.
  moodscope(ctx, w, h, t, state) {
    if (!state.pts) {
      const r = rng(12);
      state.centres = [[0.27, 0.33], [0.7, 0.3], [0.32, 0.7], [0.73, 0.68]];
      state.pts = Array.from({ length: 160 }, (_, i) => {
        const c = i % 4;
        const a = r() * 6.28;
        const d = Math.pow(r(), 0.7) * 0.13;
        return [c, Math.cos(a) * d, Math.sin(a) * d * 1.3, r() * 6.28];
      });
    }
    const tints = [C.blue, C.violet, C.silver, '#7d8cff'];
    ctx.strokeStyle = C.faint;
    ctx.lineWidth = 1;
    state.centres.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx * w, cy * h, Math.min(w, h) * 0.17, 0, Math.PI * 2);
      ctx.stroke();
    });
    state.pts.forEach(([c, ox, oy, ph]) => {
      const [cx, cy] = state.centres[c];
      const wob = 0.012 * Math.sin(t * 0.8 + ph);
      ctx.fillStyle = tints[c];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc((cx + ox + wob) * w, (cy + oy + wob * 0.6) * h, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.silver;
    ctx.font = `600 ${Math.max(10, w * 0.022)}px "Space Grotesk", sans-serif`;
    ['HYPE', 'HAPPY', 'CHILL', 'SAD'].forEach((label, i) => {
      const [cx, cy] = state.centres[i];
      ctx.globalAlpha = 0.55;
      ctx.fillText(label, cx * w - Math.min(w, h) * 0.17, cy * h - Math.min(w, h) * 0.19);
    });
    ctx.globalAlpha = 1;
    // Waveform along the bottom edge.
    ctx.strokeStyle = 'rgba(167,139,250,0.7)';
    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const u = x / w;
      const y = h * 0.93 + Math.sin(u * 60 + t * 4) * Math.sin(u * 7 - t) * h * 0.035;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  },

  // Three sensors, their range circles, and the transmitter they locate.
  pinkops(ctx, w, h, t) {
    const sensors = [[0.22, 0.28], [0.78, 0.34], [0.45, 0.82]];
    const target = [0.52 + Math.sin(t * 0.4) * 0.04, 0.47 + Math.cos(t * 0.3) * 0.04];
    const m = Math.min(w, h);
    sensors.forEach(([sx, sy], i) => {
      const d = Math.hypot((target[0] - sx) * w, (target[1] - sy) * h);
      // Expanding signal rings from each sensor.
      for (let k = 0; k < 3; k++) {
        const p = (t * 0.35 + k / 3 + i * 0.2) % 1;
        ctx.strokeStyle = `rgba(70,92,255,${0.4 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(sx * w, sy * h, p * d * 1.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(167,139,250,0.55)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(sx * w, sy * h, d, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.silver;
      ctx.fillRect(sx * w - 4, sy * h - 4, 8, 8);
    });
    ctx.fillStyle = C.lime;
    ctx.beginPath();
    ctx.arc(target[0] * w, target[1] * h, m * 0.014 + 2 * Math.sin(t * 5) ** 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.lime;
    ctx.beginPath();
    ctx.arc(target[0] * w, target[1] * h, m * 0.045, 0, Math.PI * 2);
    ctx.stroke();
  },

  // A document's lines lifting out into a structured record.
  brainconnect(ctx, w, h, t) {
    const pw = w * 0.34;
    const ph = h * 0.72;
    const px = w * 0.1;
    const py = h * 0.14;
    for (let k = 2; k >= 0; k--) {
      ctx.strokeStyle = k ? C.dim : 'rgba(231,232,240,0.5)';
      ctx.strokeRect(px + k * 10, py - k * 10, pw, ph);
    }
    for (let i = 0; i < 12; i++) {
      const lw = pw * (0.45 + ((i * 37) % 50) / 100);
      ctx.fillStyle = i % 4 === 1 ? 'rgba(167,139,250,0.7)' : 'rgba(231,232,240,0.22)';
      ctx.fillRect(px + pw * 0.08, py + ph * 0.08 + i * ph * 0.07, lw * 0.8, 3);
    }
    // Highlighted lines travel to the record on the right.
    const rx = w * 0.62;
    ctx.font = `500 ${Math.max(11, w * 0.024)}px ui-monospace, Consolas, monospace`;
    ctx.fillStyle = C.silver;
    ctx.globalAlpha = 0.85;
    ctx.fillText('{', rx, py + 14);
    ctx.fillText('}', rx, py + ph);
    // Abstract keys: the real field names aren't shown, only the idea of structure.
    [0, 1, 2, 3].forEach((i) => {
      const y = py + ph * (0.18 + i * 0.18);
      const p = Math.min(1, Math.max(0, ((t * 0.5 + i * 0.25) % 2) - 0.3));
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = C.violet;
      ctx.fillText('"', rx + 16, y);
      ctx.fillRect(rx + 26, y - 6, w * 0.06 + (i % 2) * w * 0.03, 3);
      ctx.fillText('":', rx + 30 + w * 0.06 + (i % 2) * w * 0.03, y);
      ctx.fillStyle = 'rgba(231,232,240,0.5)';
      ctx.fillRect(rx + 16, y + 8, w * 0.2 * p, 3);
      // The moving fragment.
      const sy = py + ph * 0.08 + (1 + i * 4) * ph * 0.07;
      const fx = px + pw * 0.9 + (rx - px - pw * 0.9) * p;
      const fy = sy + (y - sy) * p;
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.fillStyle = C.violet;
      ctx.fillRect(fx, fy, 22, 3);
    });
    ctx.globalAlpha = 1;
  },

  // A voice waveform, and a speaker's posture as tracked points.
  nood(ctx, w, h, t) {
    const cy = h * 0.5;
    ctx.strokeStyle = 'rgba(70,92,255,0.85)';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let x = 0; x <= w * 0.62; x += 2) {
        const u = x / (w * 0.62);
        const env = Math.sin(u * Math.PI) * (0.6 + 0.4 * Math.sin(u * 5 - t * 1.5));
        const y = cy + Math.sin(u * 80 + t * 6 + k) * env * h * (k ? 0.12 : 0.22) * (0.6 + 0.4 * Math.sin(t * 2 + u * 9));
        if (x === 0) ctx.moveTo(x + w * 0.04, y); else ctx.lineTo(x + w * 0.04, y);
      }
      ctx.strokeStyle = k ? 'rgba(167,139,250,0.55)' : 'rgba(70,92,255,0.85)';
      ctx.stroke();
    }
    // Pose: head, shoulders, arms (one gesturing).
    const bx = w * 0.82;
    const s = Math.min(w, h) * 0.16;
    const gesture = Math.sin(t * 1.6) * 0.5;
    const P = {
      head: [bx, h * 0.24],
      neck: [bx, h * 0.24 + s * 0.6],
      ls: [bx - s * 0.55, h * 0.24 + s * 0.75],
      rs: [bx + s * 0.55, h * 0.24 + s * 0.75],
      le: [bx - s * 0.8, h * 0.24 + s * 1.5],
      lh: [bx - s * 0.6, h * 0.24 + s * 2.2],
      re: [bx + s * (0.95 + gesture * 0.2), h * 0.24 + s * (1.2 - gesture * 0.4)],
      rh: [bx + s * (0.9 + gesture * 0.5), h * 0.24 + s * (0.6 - gesture * 0.6)],
      hip: [bx, h * 0.24 + s * 2.4]
    };
    const bones = [['neck', 'ls'], ['neck', 'rs'], ['ls', 'le'], ['le', 'lh'], ['rs', 're'], ['re', 'rh'], ['neck', 'hip']];
    ctx.strokeStyle = 'rgba(231,232,240,0.55)';
    bones.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(...P[a]);
      ctx.lineTo(...P[b]);
      ctx.stroke();
    });
    Object.entries(P).forEach(([key, [x, y]]) => {
      ctx.fillStyle = key === 'rh' ? C.lime : C.silver;
      ctx.beginPath();
      ctx.arc(x, y, key === 'head' ? s * 0.28 : 3, 0, Math.PI * 2);
      if (key === 'head') { ctx.strokeStyle = 'rgba(231,232,240,0.6)'; ctx.stroke(); } else ctx.fill();
    });
  },

  // A health trend line, its band, and a risk dial.
  shifai(ctx, w, h, t) {
    const x0 = w * 0.06;
    const x1 = w * 0.62;
    const yMid = h * 0.55;
    ctx.fillStyle = 'rgba(167,139,250,0.08)';
    ctx.fillRect(x0, yMid - h * 0.12, x1 - x0, h * 0.24);
    ctx.strokeStyle = C.faint;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, h * (0.2 + i * 0.15));
      ctx.lineTo(x1, h * (0.2 + i * 0.15));
      ctx.stroke();
    }
    ctx.strokeStyle = C.violet;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const x = x0 + ((x1 - x0) * i) / 12;
      const y = yMid + Math.sin(i * 0.9 + 1) * h * 0.13 - (i / 12) * h * 0.08;
      pts.push([x, y]);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    const reveal = reducedMotion ? 12 : Math.floor((t * 2) % 13);
    pts.slice(0, reveal + 1).forEach(([x, y]) => {
      ctx.fillStyle = C.silver;
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    });
    // Dial.
    const cx = w * 0.82;
    const cy = h * 0.58;
    const r = Math.min(w, h) * 0.24;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(231,232,240,0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();
    const v = 0.35 + 0.25 * Math.sin(t * 0.5);
    const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    grad.addColorStop(0, C.blue);
    grad.addColorStop(1, C.violet);
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * v));
    ctx.stroke();
    ctx.lineWidth = 1;
  },

  // Many lines condensing into a few.
  summarizer(ctx, w, h, t) {
    const r = rng(4);
    const left = w * 0.08;
    const rows = 16;
    const picked = [2, 7, 12];
    for (let i = 0; i < rows; i++) {
      const y = h * 0.12 + i * (h * 0.76) / rows;
      const len = w * (0.22 + r() * 0.16);
      const isPick = picked.includes(i);
      ctx.fillStyle = isPick ? 'rgba(167,139,250,0.85)' : 'rgba(231,232,240,0.2)';
      ctx.fillRect(left, y, len, 3);
      if (isPick) {
        const k = picked.indexOf(i);
        const p = reducedMotion ? 1 : Math.min(1, ((t * 0.45 + k * 0.33) % 1.6));
        const tx = w * 0.62;
        const ty = h * (0.36 + k * 0.12);
        const x = left + len + (tx - left - len) * p;
        const yy = y + (ty - y) * p;
        ctx.fillStyle = C.silver;
        ctx.fillRect(x, yy, w * 0.26 * Math.max(0.2, p), 3);
      }
    }
    ctx.strokeStyle = C.dim;
    ctx.strokeRect(w * 0.58, h * 0.26, w * 0.34, h * 0.44);
    ctx.fillStyle = 'rgba(231,232,240,0.55)';
    ctx.font = `600 ${Math.max(10, w * 0.02)}px "Space Grotesk", sans-serif`;
    ctx.fillText('SUMMARY', w * 0.6, h * 0.24 - 6);
  }
});

function setup(canvas) {
  const draw = ART[canvas.dataset.art];
  if (!draw) return;
  const ctx = canvas.getContext('2d');
  const state = {};
  let visible = false;
  let raf = 0;
  let start = performance.now();
  let w = 0;
  let h = 0;

  function size() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const nw = Math.max(1, Math.round(r.width));
    const nh = Math.max(1, Math.round(r.height));
    // Only touch the backing store when the size really changed (no feedback loops).
    if (nw === w && nh === h) return false;
    w = nw;
    h = nh;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  function paint(now) {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    draw(ctx, w, h, reducedMotion ? 4 : (now - start) / 1000, state);
  }

  const room = canvas.closest('.room');
  const inOpenRoom = () => !room || room.classList.contains('is-active');
  let lastPaint = 0;
  function loop(now) {
    if (!visible || !inOpenRoom() || document.hidden) {
      raf = 0;
      return;
    }
    if (now - lastPaint > 33) {
      paint(now);
      lastPaint = now;
    }
    raf = requestAnimationFrame(loop);
  }
  window.addEventListener('room:change', () => {
    if (visible && inOpenRoom() && !raf) raf = requestAnimationFrame(loop);
  });
  document.addEventListener('visibilitychange', () => {
    if (visible && inOpenRoom() && !raf && !document.hidden) raf = requestAnimationFrame(loop);
  });

  new ResizeObserver(() => {
    if (size()) paint(performance.now());
  }).observe(canvas.parentElement);

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting && !reducedMotion;
    if (visible && !raf) raf = requestAnimationFrame(loop);
    if (entries[0].isIntersecting && reducedMotion) paint(performance.now());
  }).observe(canvas);
}

document.querySelectorAll('canvas[data-art]').forEach(setup);
