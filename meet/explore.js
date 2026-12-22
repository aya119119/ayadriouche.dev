// Moving through Aya's valley: the visitor guides Aya (WASD / arrows, Shift to
// run, a thumbstick on touch screens), drags to look around, and the camera
// follows behind her without passing through the ground or the trees. She
// cannot walk through trunks, boulders, buildings or into the lake, and
// steps up onto decks and porches. She can also walk a route by herself
// (along the trail) when a destination is chosen.
//
// createExplorer({ THREE, stage, world, places, camera, touch, eyeLevel })
//   → { pos, state, update(dt, { mode, view, reducedMotion }), goTo(points, done),
//       routeTo(target, anchor, done), stop(), groundAt(x, z), onClick, onStep,
//       hasInput(), lastInput, keys }

const R = 0.55; // Aya's radius
const WALK = 5;
const RUN = 9;

export function createExplorer({ THREE, stage, world, places, camera, touch, eyeLevel }) {
  const pos = new THREE.Vector3();
  const state = {
    yaw: Math.PI, // the way Aya faces (0 = +z)
    wantYaw: null, // set by her behaviour when she stands still
    speed: 0,
    walk: { amount: 0, phase: 0 },
    camYaw: Math.PI, // the way the camera looks
    camPitch: 0.3,
    camDist: 9,
    narrow: false,
    route: null,
    dragAt: -1e9
  };
  const keys = new Set();
  let lastInput = 0;

  // ── Colliders, in a coarse grid ─────────────────────────────────────────
  const CELL = 8;
  const grid = new Map();
  const cellKey = (cx, cz) => cx * 10007 + cz;
  [...world.colliders, ...places.colliders].forEach((c) => {
    const k = cellKey(Math.floor(c.x / CELL), Math.floor(c.z / CELL));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(c);
  });
  function nearby(x, z, out) {
    out.length = 0;
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = grid.get(cellKey(cx + i, cz + j));
      if (list) out.push(...list);
    }
    return out;
  }
  const near = [];

  function inRect(f, x, z, pad = 0) {
    const dx = x - f.x;
    const dz = z - f.z;
    const c = Math.cos(f.rot);
    const s = Math.sin(f.rot);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    return Math.abs(lx) < f.hw + pad && Math.abs(lz) < f.hd + pad;
  }
  // Ground: the terrain, or a deck / porch where there is one.
  function groundAt(x, z) {
    let y = world.height(x, z);
    for (const f of places.floors) if (inRect(f, x, z) && f.y > y - 0.3) y = Math.max(y, f.y);
    return y;
  }

  // Push (x, z) out of trunks, stones and boxes.
  function resolve(p) {
    nearby(p.x, p.z, near);
    for (const c of near) {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + R;
      if (d < min && d > 1e-4) {
        p.x = c.x + (dx / d) * min;
        p.z = c.z + (dz / d) * min;
      }
    }
    for (const b of places.boxes) {
      const dx = p.x - b.x;
      const dz = p.z - b.z;
      if (Math.abs(dx) > b.hw + b.hd + 2 || Math.abs(dz) > b.hw + b.hd + 2) continue;
      const c = Math.cos(b.rot);
      const s = Math.sin(b.rot);
      let lx = dx * c - dz * s;
      let lz = dx * s + dz * c;
      const qx = Math.max(-b.hw, Math.min(b.hw, lx));
      const qz = Math.max(-b.hd, Math.min(b.hd, lz));
      const ex = lx - qx;
      const ez = lz - qz;
      const d = Math.hypot(ex, ez);
      if (d >= R) continue;
      if (d > 1e-4) {
        lx = qx + (ex / d) * R;
        lz = qz + (ez / d) * R;
      } else {
        // Inside: out through the nearest side.
        const px = b.hw - Math.abs(lx);
        const pz = b.hd - Math.abs(lz);
        if (px < pz) lx = Math.sign(lx || 1) * (b.hw + R);
        else lz = Math.sign(lz || 1) * (b.hd + R);
      }
      p.x = b.x + lx * c + lz * s;
      p.z = b.z - lx * s + lz * c;
    }
    return p;
  }
  // Can she stand at (x, z), coming from (fx, fz)?
  function walkable(x, z, fx, fz) {
    if (Math.hypot(x - world.CENTER.x, z - world.CENTER.z) > 104) return false;
    const y = groundAt(x, z);
    // The lake (the valley floor elsewhere may dip lower, but it is dry).
    if (y < world.WATER_Y + 0.15 && Math.hypot(x - world.LAKE.x, z - world.LAKE.z) < world.LAKE.r + 10) return false;
    const rise = y - groundAt(fx, fz);
    const run = Math.hypot(x - fx, z - fz);
    return rise < Math.max(0.6, run * 1.1);
  }
  const cand = { x: 0, z: 0 };
  let side = 1; // which way she last stepped around something
  // Move by (dx, dz); blocked, slide along the obstacle — or, on a route,
  // step around it.
  function tryMove(dx, dz, steer) {
    const fx = pos.x;
    const fz = pos.z;
    const len = Math.hypot(dx, dz);
    const angles = steer ? [0, 0.5, -0.5, 1, -1, 1.5, -1.5] : [0, 0.45, -0.45];
    for (const a0 of angles) {
      const a = a0 * side;
      const c = Math.cos(a);
      const s = Math.sin(a);
      cand.x = fx + dx * c + dz * s;
      cand.z = fz - dx * s + dz * c;
      resolve(cand);
      const moved = Math.hypot(cand.x - fx, cand.z - fz);
      if (moved > len * (a0 ? 0.5 : 0.3) && walkable(cand.x, cand.z, fx, fz)) {
        pos.x = cand.x;
        pos.z = cand.z;
        if (a0) side = Math.sign(a);
        return moved;
      }
    }
    for (const [mx, mz] of [[dx, 0], [0, dz]]) {
      if (!mx && !mz) continue;
      cand.x = fx + mx;
      cand.z = fz + mz;
      resolve(cand);
      if (walkable(cand.x, cand.z, fx, fz)) {
        pos.x = cand.x;
        pos.z = cand.z;
        return Math.hypot(pos.x - fx, pos.z - fz);
      }
    }
    side = -side;
    return 0;
  }

  // ── Input ────────────────────────────────────────────────────────────────
  const KEYMAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
  function keydown(e) {
    const k = KEYMAP[e.code];
    if (!k) return false;
    keys.add(k);
    lastInput = performance.now();
    if (k !== 'run') state.route = null;
    return true;
  }
  function keyup(e) {
    const k = KEYMAP[e.code];
    if (k) keys.delete(k);
  }
  window.addEventListener('blur', () => keys.clear());

  // Drag to look; a short press without movement is a click.
  const api = { onClick: null, onStep: null };
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.mx-panel, .mx-top, .mx-settings, .mx-touch, .mx-help, button, a')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 6) {
      if (!drag.captured) {
        drag.captured = true;
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      }
      state.camYaw -= dx * 0.0055;
      state.camPitch = Math.max(0.04, Math.min(0.95, state.camPitch + dy * 0.004));
      state.dragAt = performance.now();
      lastInput = state.dragAt;
    }
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasClick = drag.moved <= 6;
    drag = null;
    if (wasClick && api.onClick) api.onClick(e);
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', () => { drag = null; });
  stage.addEventListener('wheel', (e) => {
    // Zoom only in full screen (in the page, the wheel scrolls the page).
    if (!document.fullscreenElement) return;
    state.camDist = Math.max(5, Math.min(16, state.camDist * (1 + Math.sign(e.deltaY) * 0.08)));
    e.preventDefault();
  }, { passive: false });

  // ── Routes ───────────────────────────────────────────────────────────────
  function goTo(points, done) {
    state.route = { points: points.map((p) => ({ x: p.x, z: p.z })), i: 0, done, best: Infinity, since: 0 };
  }
  // Walk to `target`, along the trail when that is the way.
  function routeTo(target, anchor, done) {
    const direct = Math.hypot(target.x - pos.x, target.z - pos.z);
    const here = world.trailInfo(pos.x, pos.z);
    if (direct < 18 || !anchor) return goTo([target], done);
    const there = world.trailInfo(anchor[0], anchor[1]);
    const pts = [];
    const step = 8;
    const dir = Math.sign(there.i - here.i) || 1;
    for (let i = here.i; dir > 0 ? i < there.i : i > there.i; i += dir * step) pts.push(world.samples[i]);
    pts.push({ x: anchor[0], z: anchor[1] }, target);
    goTo(pts, done);
  }
  function stop() {
    state.route = null;
  }

  // ── Per frame ────────────────────────────────────────────────────────────
  const T = new THREE.Vector3();
  const C = new THREE.Vector3();
  const look = new THREE.Vector3();
  const camGoal = new THREE.Vector3();
  const lookGoal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let camReady = false;
  let lastPhase = 0;

  function update(dt, { mode = 'free', view = null, reducedMotion = false, freeze = false } = {}) {
    // Where she wants to go: keys / thumbstick, relative to the camera.
    let ix = 0;
    let iy = 0;
    if (mode === 'free' && !freeze) {
      ix = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + (touch.active ? touch.x : 0);
      iy = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) + (touch.active ? touch.y : 0);
      if (touch.active && Math.hypot(touch.x, touch.y) > 0.15) {
        lastInput = performance.now();
        state.route = null;
      }
    }
    const il = Math.hypot(ix, iy);
    if (il > 1) { ix /= il; iy /= il; }
    let mx = 0;
    let mz = 0;
    let want = 0;
    const fx = Math.sin(state.camYaw);
    const fz = Math.cos(state.camYaw);
    if (il > 0.12) {
      mx = fx * iy - fz * ix;
      mz = fz * iy + fx * ix;
      const ml = Math.hypot(mx, mz);
      mx /= ml;
      mz /= ml;
      want = (keys.has('run') || (touch.active && il > 0.92) ? RUN : WALK) * Math.min(1, il);
    } else if (state.route && mode !== 'focus') {
      const r = state.route;
      const p = r.points[r.i];
      const dx = p.x - pos.x;
      const dz = p.z - pos.z;
      const d = Math.hypot(dx, dz);
      const last = r.i === r.points.length - 1;
      if (d < (last ? 0.35 : 1.2)) {
        r.i++;
        r.best = Infinity;
        r.since = 0;
        if (r.i >= r.points.length) {
          state.route = null;
          if (r.done) r.done(true);
        }
      } else {
        mx = dx / d;
        mz = dz / d;
        // Run on long routes; slow down for the last steps.
        let left = d;
        for (let k = r.i + 1; k < r.points.length && left < 30; k++) left += Math.hypot(r.points[k].x - r.points[k - 1].x, r.points[k].z - r.points[k - 1].z);
        want = (left > 30 ? RUN : WALK) * (last ? Math.min(1, d / 1.6 + 0.25) : 1);
        // Stuck behind something: skip to the next point.
        r.since += dt;
        if (d < r.best - 0.3) {
          r.best = d;
          r.since = 0;
        } else if (r.since > 1.6) {
          r.i = Math.min(r.points.length - 1, r.i + 1);
          r.since = 0;
          r.best = Infinity;
          if (last) {
            state.route = null;
            if (r.done) r.done(d < 2.5); // false: could not get there
          }
        }
      }
    }
    state.speed += (want - state.speed) * (1 - Math.exp(-dt * (want > state.speed ? 6 : 9)));
    if (state.speed < 0.02) state.speed = 0;
    let moved = 0;
    if (state.speed > 0.05 && (mx || mz)) {
      moved = tryMove(mx * state.speed * dt, mz * state.speed * dt, !!state.route && il <= 0.12);
      state.moveX = mx;
      state.moveZ = mz;
    } else if (state.speed > 0.05 && state.moveX != null) {
      moved = tryMove(state.moveX * state.speed * dt, state.moveZ * state.speed * dt);
    }
    const actual = dt > 0 ? moved / dt : 0;
    state.walk.amount += (Math.min(1, actual / WALK) - state.walk.amount) * (1 - Math.exp(-dt * 8));
    state.walk.phase += actual * dt * 1.35;
    // A footstep every half stride.
    if (Math.floor(state.walk.phase / Math.PI) !== Math.floor(lastPhase / Math.PI) && api.onStep) api.onStep();
    lastPhase = state.walk.phase;
    const gy = groundAt(pos.x, pos.z);
    pos.y += (gy - pos.y) * (1 - Math.exp(-dt * 18));
    if (Math.abs(gy - pos.y) > 1.5) pos.y = gy;

    // Turn: towards where she walks, else where her behaviour wants.
    let target = null;
    if (actual > 0.4 && (mx || mz)) target = Math.atan2(mx, mz);
    else if (state.wantYaw != null) target = state.wantYaw;
    if (target != null) {
      let dy = target - state.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      state.yaw += dy * (1 - Math.exp(-dt * (actual > 0.4 ? 9 : 5)));
    }

    // Camera.
    if (mode === 'free') {
      // Settle behind her as she walks forwards (unless the visitor just looked around).
      const sinceDrag = performance.now() - state.dragAt;
      const forwardish = state.route || iy > 0.3;
      if (actual > 0.5 && sinceDrag > 1400 && forwardish) {
        let dy = state.yaw - state.camYaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        state.camYaw += dy * (1 - Math.exp(-dt * 1.3));
      }
      const dist = state.camDist * (state.narrow ? 1.2 : 1);
      T.set(pos.x, pos.y + eyeLevel * 0.82, pos.z);
      const cp = Math.cos(state.camPitch);
      camGoal.set(T.x - Math.sin(state.camYaw) * cp * dist, T.y + Math.sin(state.camPitch) * dist, T.z - Math.cos(state.camYaw) * cp * dist);
      keepClear(T, camGoal);
      lookGoal.copy(T);
    } else if (view) {
      camGoal.copy(view.pos);
      lookGoal.copy(view.look);
    }
    if (mode !== 'intro') {
      const k = !camReady || reducedMotion ? 1 : 1 - Math.exp(-dt * (mode === 'free' ? (performance.now() < (state.softUntil || 0) ? 1.4 : 5) : 2.4));
      camera.position.lerp(camGoal, k);
      look.lerp(lookGoal, k);
      camReady = true;
      camera.lookAt(look);
    }
  }

  // Keep the camera out of the ground and the trees, with a clear line to her.
  function keepClear(from, to) {
    for (let k = 1; k <= 6; k++) {
      tmp.lerpVectors(from, to, k / 6);
      const g = groundAt(tmp.x, tmp.z) + 0.7;
      if (tmp.y < g) to.y += (g - tmp.y) * (6 / k) * 0.5;
    }
    to.y = Math.max(to.y, groundAt(to.x, to.z) + 1.2);
    nearby(to.x, to.z, near);
    for (let it = 0; it < 6; it++) {
      let hit = false;
      for (const c of near) {
        if (Math.hypot(to.x - c.x, to.z - c.z) < c.r + 0.9) {
          hit = true;
          break;
        }
      }
      for (const b of places.boxes) {
        if (inRect(b, to.x, to.z, 0.6)) {
          hit = true;
          break;
        }
      }
      if (!hit) break;
      to.lerp(from, 0.18);
    }
  }

  // Place the camera directly (after the intro, or when settings change).
  function snapCamera(view) {
    camReady = !!view;
    if (view) {
      camera.position.copy(view.pos);
      look.copy(view.look);
    }
  }
  function syncLook(target) {
    look.copy(target);
  }

  return Object.assign(api, {
    pos, state, keys, update, goTo, routeTo, stop, groundAt, keydown, keyup, snapCamera, syncLook, resolve,
    hasInput: () => keys.size > 0 || (touch.active && Math.hypot(touch.x, touch.y) > 0.15),
    lastInput: () => lastInput
  });
}
