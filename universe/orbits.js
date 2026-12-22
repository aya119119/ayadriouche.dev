// The toolkit's celestial installation: a small chrome core with a fine ring,
// and five orbital zones around it, one per domain, one chrome body per
// technology. It lives in the shared universe; the toolkit room drives it
// through setState().
//
// Meaning, not decoration:
//   distance from the core  → foundations close in, tools further out
//   body size               → how many of Aya's projects used it (evidence)
//   each zone has its own   → languages a solid ring, AI & ML dashed, deep
//   line and finish           learning in arcs (vision / speech / frameworks),
//                             frameworks dotted, tools a double belt; the
//                             metal goes from mirror (centre) to satin (edge)
//
// The zones rise gently from the centre outwards, like terraces, so seen from
// the stage's raised viewpoint the rings nest instead of crossing.
//
// State (from toolkit.js):
//   category / tech      → that zone turns towards the viewer, spreads its
//                          bodies evenly and stops; the others recede
//   hoverCategory/Tech   → preview: the zone lights up / a faint ring
//   solo (mobile)        → only that zone is shown, framed on its own
//   hidden               → everything fades out (collapsed narrow view)

import { chrome } from './materials.js';

const ZONES = {
  // radius, lift (height of the terrace), incline / node (the plane's tilt
  // and the direction it tilts towards), spin speed (rad/s), line style,
  // metal roughness, phase (start angle), label (the direction, seen from
  // above, where its name is pinned: front-right and front-left alternate).
  languages: { radius: 4.3, lift: 2.6, incline: 0.12, node: 0.3, speed: 0.03, style: 'solid', rough: 0.05, phase: 0.4, label: -1.05 },
  ml: { radius: 7, lift: 2.2, incline: 0.2, node: 1.6, speed: 0.024, style: 'dash', rough: 0.09, phase: 1.1, label: Math.PI + 1.0 },
  dl: { radius: 9.9, lift: 1.7, incline: 0.14, node: 2.9, speed: 0.019, style: 'arcs', rough: 0.13, phase: 0.55, label: -0.8 },
  frameworks: { radius: 12.9, lift: 1.1, incline: 0.22, node: -2.0, speed: 0.015, style: 'dots', rough: 0.19, phase: 2.2, label: Math.PI + 0.66 },
  data: { radius: 15.9, lift: 0.4, incline: 0.1, node: -0.7, speed: 0.012, style: 'belt', rough: 0.27, phase: 0.9, label: -0.42 }
};
const LINE = 0xc9ccd2; // silver, no colour cast
const TINTS = [0xf5f5f6, 0xefeff1, 0xe8e9eb, 0xe1e2e5, 0xd8d9dc];

export function createOrbits(THREE, { origin, categories, reducedMotion, lowDetail }) {
  const group = new THREE.Group();
  group.position.set(...origin);

  // ── Core: a small mirror sphere with one fine chrome ring ──────────────
  const coreMaterial = chrome(THREE, { roughness: 0.04, clearcoat: 0.8, tint: 0xf4f4f5 });
  coreMaterial.transparent = true;
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.55, lowDetail ? 48 : 96, lowDetail ? 32 : 64), coreMaterial);
  core.position.y = 3;
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.018, 8, lowDetail ? 96 : 180), coreMaterial);
  coreRing.rotation.set(Math.PI / 2 - 0.32, 0.18, 0);
  core.add(coreRing);
  group.add(core);

  const bodyGeo = new THREE.SphereGeometry(1, lowDetail ? 20 : 32, lowDetail ? 14 : 22);
  const hitGeo = new THREE.SphereGeometry(1, 8, 6);
  const orbits = [];
  const bodies = [];
  const hits = [];

  function ring(radius, material, from = 0, to = Math.PI * 2, closed = true) {
    const curve = new THREE.EllipseCurve(0, 0, radius, radius, from, to);
    const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(Math.max(24, Math.round(240 * (to - from) / (Math.PI * 2)))));
    const line = closed ? new THREE.LineLoop(geometry, material) : new THREE.Line(geometry, material);
    if (material.isLineDashedMaterial) line.computeLineDistances();
    return line;
  }

  categories.forEach((cat, ci) => {
    const z = ZONES[cat.id] || { radius: 5 + ci * 3, lift: 0, incline: 0, node: 0, speed: 0.02, style: 'solid', rough: 0.12, phase: 0, label: 0 };
    // tilt: lays the zone's circle flat, inclines it, and lifts it to its terrace.
    const tilt = new THREE.Group();
    tilt.position.y = z.lift;
    tilt.rotation.set(-Math.PI / 2 + z.incline, z.node, 0, 'YXZ');
    const base = tilt.quaternion.clone();
    const spin = new THREE.Group();
    tilt.add(spin);
    group.add(tilt);

    // Lines: each zone has its own drawing, so they read apart without labels.
    const lines = [];
    const add = (line, weight) => {
      tilt.add(line);
      lines.push({ material: line.material, weight });
    };
    const basic = () => new THREE.LineBasicMaterial({ color: LINE, transparent: true, opacity: 0, depthWrite: false });
    const dashed = (dashSize, gapSize) => new THREE.LineDashedMaterial({ color: LINE, transparent: true, opacity: 0, depthWrite: false, dashSize, gapSize });
    if (z.style === 'solid') add(ring(z.radius, basic()), 1);
    else if (z.style === 'dash') add(ring(z.radius, dashed(0.42, 0.26)), 1);
    else if (z.style === 'dots') add(ring(z.radius, dashed(0.06, 0.3)), 1.6);
    else if (z.style === 'belt') {
      add(ring(z.radius * 0.975, basic()), 0.7);
      add(ring(z.radius * 1.025, basic()), 0.7);
    } else add(ring(z.radius, basic()), 0.4); // arcs: a faint full ring, the arcs are added below

    const material = chrome(THREE, { roughness: z.rough, clearcoat: 0.5, tint: TINTS[ci % TINTS.length] });
    material.transparent = true;

    // Where each body sits: evenly spaced, or in clusters (deep learning).
    const n = cat.techs.length;
    const clusters = cat.clusters || null;
    const angles = cat.techs.map((tech, i) => {
      if (!clusters) return z.phase + (i / n) * Math.PI * 2;
      const c = clusters.findIndex((list) => list.includes(tech.id));
      const list = clusters[c] || [tech.id];
      const k = list.indexOf(tech.id);
      const spacing = Math.min(0.34, 1.7 / list.length);
      return z.phase + (c / clusters.length) * Math.PI * 2 + (k - (list.length - 1) / 2) * spacing;
    });
    if (clusters && z.style === 'arcs') {
      clusters.forEach((list, c) => {
        const mid = z.phase + (c / clusters.length) * Math.PI * 2;
        const half = ((list.length - 1) / 2) * Math.min(0.34, 1.7 / list.length) + 0.2;
        add(ring(z.radius, basic(), mid - half, mid + half, false), 1.7);
      });
    }

    const zoneBodies = [];
    cat.techs.forEach((tech, i) => {
      const belt = z.style === 'belt';
      const jitter = belt ? Math.sin(i * 12.9898) : 0;
      const r = z.radius * (belt ? 1 + jitter * 0.02 : 1);
      const size = 0.22 + 0.09 * Math.min(tech.projects.length, 4);
      const mesh = new THREE.Mesh(bodyGeo, material);
      mesh.scale.setScalar(size);
      spin.add(mesh);
      const hit = new THREE.Mesh(hitGeo, material);
      hit.visible = false;
      hit.scale.setScalar(Math.max(size * 2.6, 0.85));
      hit.userData.tech = tech.id;
      spin.add(hit);
      hits.push(hit);
      const body = { id: tech.id, cat: cat.id, mesh, hit, size, r, z: belt ? jitter * 0.35 : 0, home: angles[i], even: z.phase + (i / n) * Math.PI * 2 };
      bodies.push(body);
      zoneBodies.push(body);
    });

    orbits.push({ id: cat.id, z, tilt, base, spin, lines, material, bodies: zoneBodies, opacity: 1, line: 0, spread: 0, speed: 1, boost: 1 });
  });

  // Selection rings: thin white circles that always face the camera.
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.86, 64), haloMaterial);
  const hoverMaterial = haloMaterial.clone();
  const hoverHalo = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.82, 64), hoverMaterial);
  group.add(halo, hoverHalo);

  const radius = Math.max(...Object.values(ZONES).map((z) => z.radius)) + 1.2;
  const state = { category: null, tech: null, hoverCategory: null, hoverTech: null, solo: null, hidden: false };
  const raycaster = new THREE.Raycaster();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const presentQ = new THREE.Quaternion();
  let busy = 0;

  const bodyById = (id) => bodies.find((b) => b.id === id);
  const zoneOf = (id) => orbits.find((o) => o.id === id);

  function placeBodies(o) {
    o.bodies.forEach((b) => {
      const a = b.home + (b.even - b.home) * o.spread;
      b.mesh.position.set(Math.cos(a) * b.r, Math.sin(a) * b.r, b.z * (1 - o.spread));
      b.hit.position.copy(b.mesh.position);
      // On mobile a zone shown alone is framed at its own size, so its bodies
      // grow with it: outer zones would otherwise be specks too small to tap.
      b.mesh.scale.setScalar(b.size * o.boost);
      b.hit.scale.setScalar(Math.max(b.size * 2.6, 0.85) * o.boost);
    });
  }
  orbits.forEach(placeBodies);

  return {
    group,
    radius,
    // How much of the system the camera should frame: all of it, or on
    // mobile only the zone being shown.
    get frameRadius() {
      const z = state.solo && zoneOf(state.solo);
      // (with a margin around the ring so the names beside it fit)
      return z ? z.z.radius * 1.28 + 1.4 : radius * 0.9;
    },
    setState(next) {
      Object.assign(state, next);
      busy = 1.8;
    },
    get busy() {
      return busy > 0;
    },
    update(dt, camera) {
      busy = Math.max(0, busy - dt);
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.2);
      const selected = state.category || (state.tech && bodyById(state.tech)?.cat);
      const presented = state.solo || selected;
      const focus = state.solo || selected || state.hoverCategory;
      const quiet = !!presented;

      // A presented zone turns to face the viewer at a generous angle.
      camera.getWorldPosition(tmp);
      group.getWorldPosition(tmp2);
      const toCamera = tmp.sub(tmp2).normalize();
      const upPerp = up.clone().sub(toCamera.clone().multiplyScalar(up.dot(toCamera))).normalize();
      // A zone shown alone (phones) faces the viewer more directly: a rounder
      // ring uses the height of the frame and leaves room for every name.
      const lean = state.solo ? 0.3 : 0.62;
      const normal = toCamera.clone().multiplyScalar(Math.cos(lean)).add(upPerp.multiplyScalar(Math.sin(lean))).normalize();
      presentQ.setFromUnitVectors(zAxis, normal);

      if (!reducedMotion) {
        core.rotation.y += dt * 0.06;
        coreRing.rotation.z += dt * 0.05;
      }
      coreMaterial.opacity += ((state.hidden ? 0 : 1) - coreMaterial.opacity) * k;
      // The core settles into the centre of a presented zone, and keeps a
      // steady size on screen when a zone is shown alone.
      const soloZone = state.solo && zoneOf(state.solo);
      core.position.y += ((presented ? 0.4 : 3) - core.position.y) * k;
      core.scale.setScalar(core.scale.x + ((soloZone ? Math.min(2, Math.max(0.7, soloZone.z.radius / 8)) : 1) - core.scale.x) * k);
      core.visible = coreMaterial.opacity > 0.01;

      orbits.forEach((o) => {
        const isPresented = presented === o.id;
        // The presented zone stops so its labels stay still; the rest slow down.
        const speedTarget = isPresented ? 0 : quiet ? 0.25 : 1;
        o.speed += (speedTarget - o.speed) * k;
        if (!reducedMotion) o.spin.rotation.z += dt * o.z.speed * o.speed;
        o.tilt.quaternion.slerp(isPresented ? presentQ : o.base, k);
        o.tilt.position.y += ((isPresented ? 0 : o.z.lift) - o.tilt.position.y) * k;

        const spreadTarget = isPresented ? 1 : 0;
        const boostTarget = state.solo === o.id ? Math.min(3.8, Math.max(1.1, (o.z.radius / 4.3) * 1.05)) : 1;
        if (Math.abs(spreadTarget - o.spread) > 0.001 || Math.abs(boostTarget - o.boost) > 0.001) {
          o.spread += (spreadTarget - o.spread) * k;
          o.boost += (boostTarget - o.boost) * k;
          placeBodies(o);
        }

        const active = !focus || focus === o.id;
        const gone = state.hidden || (state.solo && state.solo !== o.id);
        const lineTarget = gone ? 0 : !focus ? 0.3 : active ? 0.75 : 0.035;
        const bodyTarget = gone ? 0 : active ? 1 : 0.12;
        o.line += (lineTarget - o.line) * k;
        o.lines.forEach((l) => { l.material.opacity = Math.min(1, o.line * l.weight); });
        o.opacity += (bodyTarget - o.opacity) * k;
        o.material.opacity = o.opacity;
        o.material.depthWrite = o.opacity > 0.9;
        o.tilt.visible = o.opacity > 0.01 || o.line > 0.005;
      });

      const place = (ringMesh, material, id, target) => {
        const body = id && bodyById(id);
        if (body) {
          body.mesh.getWorldPosition(tmp);
          group.worldToLocal(tmp);
          ringMesh.position.copy(tmp);
          ringMesh.scale.setScalar(body.size * (zoneOf(body.cat)?.boost || 1));
          ringMesh.quaternion.copy(camera.quaternion);
        }
        const shown = body && !state.hidden && (!state.solo || body.cat === state.solo);
        material.opacity += ((shown ? target : 0) - material.opacity) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 10));
        ringMesh.visible = material.opacity > 0.01;
      };
      place(halo, haloMaterial, state.tech, 0.95);
      place(hoverHalo, hoverMaterial, state.hoverTech !== state.tech ? state.hoverTech : null, 0.45);
    },
    pick(ndcX, ndcY, camera) {
      if (state.hidden) return null;
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
      const only = state.solo || state.category;
      const candidates = only ? hits.filter((h) => bodyById(h.userData.tech).cat === only) : hits;
      const found = raycaster.intersectObjects(candidates, false);
      return found.length ? found[0].object.userData.tech : null;
    },
    // Screen positions (viewport px) of every body and of each zone's label anchor.
    project(camera, width, height) {
      const toScreen = (v) => {
        v.project(camera);
        return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, front: v.z < 1 };
      };
      const techs = bodies.map((b) => {
        b.mesh.getWorldPosition(tmp);
        const shown = !state.hidden && (!state.solo || b.cat === state.solo);
        return Object.assign({ id: b.id, cat: b.cat, size: b.size * (zoneOf(b.cat)?.boost || 1), shown }, toScreen(tmp));
      });
      const cats = orbits.map((o) => {
        // label is a direction around the vertical; on the ring that is label - node.
        const a = o.z.label - o.z.node;
        tmp.set(Math.cos(a) * o.z.radius, Math.sin(a) * o.z.radius, 0);
        o.tilt.localToWorld(tmp);
        const side = Math.cos(o.z.label) >= 0 ? 1 : -1;
        return Object.assign({ id: o.id, side, shown: !state.hidden && !state.solo }, toScreen(tmp));
      });
      const selected = state.category || (state.tech && bodyById(state.tech)?.cat);
      // The core on screen, so labels can keep clear of it and point outwards.
      core.getWorldPosition(tmp);
      const c = toScreen(tmp);
      core.getWorldPosition(tmp2);
      tmp2.addScaledVector(tmp.setFromMatrixColumn(camera.matrixWorld, 0), 1.55 * core.scale.x);
      const edge = toScreen(tmp2);
      const coreScreen = { x: c.x, y: c.y, r: Math.hypot(edge.x - c.x, edge.y - c.y) * 1.25 };
      return { techs, cats, core: coreScreen, focus: state.solo || selected || state.hoverCategory };
    }
  };
}
