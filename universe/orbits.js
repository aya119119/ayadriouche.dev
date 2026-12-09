// The toolkit's celestial system: five inclined orbits around a chrome core,
// one per domain, with one chrome body per technology. It lives in the shared
// universe; the toolkit room's grid drives it through setState().
//
// Meaning, not decoration:
//   distance from the core  → foundations close in, tools further out
//   body size               → how many of Aya's projects used it (evidence)
//   orbit shape             → languages a tight ring, deep learning in
//                             clusters (vision / speech / frameworks),
//                             tools a loose outer belt

import { chrome } from './materials.js';

const SHAPES = {
  // label: where on the orbit its name is pinned (radians), spread so names don't stack.
  languages: { radius: 5.2, tilt: [0.1, 0.0], squash: 1, speed: 0.1, label: 1.75 },
  ml: { radius: 8, tilt: [0.36, 0.24], squash: 0.82, speed: 0.075, label: 0.75 },
  dl: { radius: 11, tilt: [-0.26, -0.16], squash: 1, speed: 0.055, label: -0.25 },
  frameworks: { radius: 14, tilt: [0.48, -0.1], squash: 1, speed: 0.042, label: -1.1 },
  data: { radius: 17, tilt: [0.06, 0.3], squash: 1, speed: 0.032, belt: true, label: 2.45 }
};

export function createOrbits(THREE, { origin, categories, reducedMotion, lowDetail }) {
  const group = new THREE.Group();
  group.position.set(...origin);

  const core = new THREE.Mesh(new THREE.SphereGeometry(2.3, lowDetail ? 48 : 96, lowDetail ? 32 : 64), chrome(THREE, { roughness: 0.06, iridescence: 1 }));
  // Each orbit has its own light, from electric blue (foundations) to ultraviolet (tools).
  const HUES = [0x7d8cff, 0x8f7bff, 0xa78bfa, 0x6f9bff, 0xc8b8ff];
  group.add(core);

  const bodyGeo = new THREE.SphereGeometry(1, lowDetail ? 20 : 32, lowDetail ? 14 : 22);
  const hitGeo = new THREE.SphereGeometry(1, 8, 6);
  const orbits = [];
  const bodies = [];
  const hits = [];

  categories.forEach((cat, ci) => {
    const shape = SHAPES[cat.id] || { radius: 6 + ci * 3, tilt: [0, 0], squash: 1, speed: 0.05 };
    const tilt = new THREE.Group();
    tilt.rotation.set(Math.PI / 2 + shape.tilt[0], 0, shape.tilt[1]);
    const base = tilt.quaternion.clone();
    const spin = new THREE.Group();
    tilt.add(spin);
    group.add(tilt);

    const lineMaterial = new THREE.LineBasicMaterial({ color: HUES[ci % HUES.length], transparent: true, opacity: 0.2, depthWrite: false });
    const curve = new THREE.EllipseCurve(0, 0, shape.radius, shape.radius * shape.squash, 0, Math.PI * 2);
    const points = curve.getPoints(240);
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), lineMaterial);
    tilt.add(line);
    if (shape.belt) {
      const inner = new THREE.LineLoop(line.geometry.clone().scale(0.93, 0.93, 1), lineMaterial);
      tilt.add(inner);
    }

    const material = chrome(THREE, { roughness: 0.12, clearcoat: 0.4, tint: new THREE.Color(HUES[ci % HUES.length]).lerp(new THREE.Color(0xffffff), 0.65).getHex() });
    material.transparent = true;

    const clusters = cat.clusters || null;
    const n = cat.techs.length;
    cat.techs.forEach((tech, i) => {
      let angle = (i / n) * Math.PI * 2 + ci * 0.7;
      if (clusters) {
        const c = clusters.findIndex((list) => list.includes(tech.id));
        const list = clusters[c] || [tech.id];
        const k = list.indexOf(tech.id);
        const spacing = Math.min(0.32, 1.6 / list.length);
        angle = (c / clusters.length) * Math.PI * 2 - Math.PI / 2 + (k - (list.length - 1) / 2) * spacing;
      }
      const jitter = shape.belt ? Math.sin(i * 12.9898) * 0.5 : 0;
      const r = shape.radius * (shape.belt ? 0.965 + jitter * 0.06 : 1);
      const size = 0.26 + 0.1 * Math.min(tech.projects.length, 4);
      const mesh = new THREE.Mesh(bodyGeo, material);
      mesh.scale.setScalar(size);
      mesh.position.set(Math.cos(angle) * r, Math.sin(angle) * r * shape.squash, shape.belt ? jitter * 0.6 : 0);
      spin.add(mesh);
      const hit = new THREE.Mesh(hitGeo, material);
      hit.visible = false;
      hit.scale.setScalar(Math.max(size * 2.2, 0.75));
      hit.position.copy(mesh.position);
      hit.userData.tech = tech.id;
      spin.add(hit);
      hits.push(hit);
      bodies.push({ id: tech.id, cat: cat.id, mesh, size, index: i });
    });

    orbits.push({ id: cat.id, tilt, base, spin, line, lineMaterial, material, shape, opacity: 1, lineOpacity: 0.2 });
  });

  // Selection rings: thin white circles that always face the camera.
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.86, 64), haloMaterial);
  const hoverMaterial = haloMaterial.clone();
  const hoverHalo = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.82, 64), hoverMaterial);
  group.add(halo, hoverHalo);

  const radius = Math.max(...Object.values(SHAPES).map((s) => s.radius)) + 1;
  const state = { category: null, tech: null, hoverCategory: null, hoverTech: null };
  const raycaster = new THREE.Raycaster();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const presentQ = new THREE.Quaternion();
  let busy = 0;

  function bodyById(id) {
    return bodies.find((b) => b.id === id);
  }

  return {
    group,
    radius,
    setState(next) {
      Object.assign(state, next);
      busy = 1.6;
    },
    get busy() {
      return busy > 0;
    },
    update(dt, camera) {
      busy = Math.max(0, busy - dt);
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.2);
      const focus = state.category || (state.tech && bodyById(state.tech)?.cat) || state.hoverCategory;
      const presented = state.category || (state.tech && bodyById(state.tech)?.cat);
      const quiet = state.category || state.tech;

      // Direction from the system to the camera, tilted so a presented orbit
      // is seen at a generous angle rather than edge-on.
      camera.getWorldPosition(tmp);
      group.getWorldPosition(tmp2);
      const toCamera = tmp.sub(tmp2).normalize();
      const upPerp = up.clone().sub(toCamera.clone().multiplyScalar(up.dot(toCamera))).normalize();
      const normal = toCamera.clone().multiplyScalar(Math.cos(0.72)).add(upPerp.multiplyScalar(Math.sin(0.72))).normalize();
      presentQ.setFromUnitVectors(zAxis, normal);

      core.rotation.y += reducedMotion ? 0 : dt * 0.08;

      orbits.forEach((o) => {
        if (!reducedMotion) o.spin.rotation.z += dt * o.shape.speed * (quiet ? 0.25 : 1);
        o.tilt.quaternion.slerp(presented === o.id ? presentQ : o.base, k);
        const active = !focus || focus === o.id;
        const lineTarget = !focus ? 0.32 : active ? 0.9 : 0.05;
        const bodyTarget = !focus ? 1 : active ? 1 : 0.14;
        o.lineOpacity += (lineTarget - o.lineOpacity) * k;
        o.lineMaterial.opacity = o.lineOpacity;
        o.opacity += (bodyTarget - o.opacity) * k;
        o.material.opacity = o.opacity;
        o.material.depthWrite = o.opacity > 0.9;
      });

      const place = (ring, material, id, target) => {
        const body = id && bodyById(id);
        if (body) {
          body.mesh.getWorldPosition(tmp);
          group.worldToLocal(tmp);
          ring.position.copy(tmp);
          ring.scale.setScalar(body.size);
          ring.quaternion.copy(camera.quaternion);
        }
        material.opacity += ((body ? target : 0) - material.opacity) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 10));
        ring.visible = material.opacity > 0.01;
      };
      place(halo, haloMaterial, state.tech, 0.95);
      place(hoverHalo, hoverMaterial, state.hoverTech !== state.tech ? state.hoverTech : null, 0.45);
    },
    pick(ndcX, ndcY, camera) {
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
      const focus = state.category;
      const candidates = focus ? hits.filter((h) => bodyById(h.userData.tech).cat === focus) : hits;
      const found = raycaster.intersectObjects(candidates, false);
      return found.length ? found[0].object.userData.tech : null;
    },
    // Screen positions (viewport px) of every body and of each orbit's label anchor.
    project(camera, width, height) {
      const toScreen = (v) => {
        v.project(camera);
        return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, front: v.z < 1 };
      };
      const techs = bodies.map((b) => {
        b.mesh.getWorldPosition(tmp);
        return Object.assign({ id: b.id, cat: b.cat, size: b.size }, toScreen(tmp));
      });
      const cats = orbits.map((o) => {
        const a = o.shape.label ?? -1.1;
        tmp.set(Math.cos(a) * o.shape.radius, Math.sin(a) * o.shape.radius * o.shape.squash, 0);
        o.tilt.localToWorld(tmp);
        return Object.assign({ id: o.id }, toScreen(tmp));
      });
      return { techs, cats, focus: state.category || (state.tech && bodyById(state.tech)?.cat) || state.hoverCategory };
    }
  };
}
