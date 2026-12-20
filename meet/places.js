// The places in Aya's valley and the objects that come alive: the trail sign,
// the notebook on a stump, the computer under a pergola, the silver telescope
// on the observatory deck, the camera by the tulips, the cabin and its
// mailbox — plus three small discoveries (a silver star, a ring of flowers,
// a bench with the best view).
//
// buildPlaces(THREE, world, { seatHeight, lowPower, destinations }) returns
//   { group, items[], colliders[], boxes[], floors[], hits[], update(dt, night) }
//
// Each item: { id, kind: 'object' | 'seat' | 'find', label, pos (marker),
//   stand (where Aya stands), face (what she faces), radius, view(): {pos, look},
//   hit (raycast target), open(), close(), page(), night (telescope) }

import { LAYOUT } from './layout.js';

export function buildPlaces(THREE, world, { seatHeight = 0.95, lowPower = false, destinations = [] }) {
  const group = new THREE.Group();
  const items = [];
  const colliders = []; // circles { x, z, r }
  const boxes = []; // oriented boxes { x, z, hw, hd, rot }
  const floors = []; // walkable tops { x, z, hw, hd, rot, y }
  const anims = [];
  const glows = []; // materials that glow at night

  // ── Materials: natural wood and stone, with small chrome and red accents ──
  const M = {
    wood: new THREE.MeshStandardMaterial({ color: 0x7a5f4a, roughness: 0.82, map: grainTexture(THREE, '#7a5f4a') }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x4d3a2d, roughness: 0.88, map: grainTexture(THREE, '#4d3a2d') }),
    bark: new THREE.MeshStandardMaterial({ color: 0x4a3b30, roughness: 0.95 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.1 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xc9cdd4, metalness: 1, roughness: 0.36 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc8283a, roughness: 0.5 }),
    midnight: new THREE.MeshStandardMaterial({ color: 0x18264a, roughness: 0.6 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.9 }),
    black: new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.65 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe9ebee, roughness: 0.7 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x3a3e45, roughness: 0.8 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x8e8b85, roughness: 0.95 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xa9c1e0, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.45 }),
    window: new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.2, metalness: 0.2, emissive: 0xffc27a, emissiveIntensity: 0 })
  };
  glows.push(M.window);

  function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = !lowPower;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const box = (w, h, d, mat, parent, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z);
  const cyl = (rt, rb, h, mat, parent, x, y, z, seg = 12) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, parent, x, y, z);

  // A place: a group on the ground at (x, z), its front (+z) turned towards
  // (tx, tz). local(x, y, z) → world point.
  function place(p, tx, tz) {
    const g = new THREE.Group();
    const y = world.height(p.x, p.z);
    g.position.set(p.x, y, p.z);
    g.rotation.y = Math.atan2(tx - p.x, tz - p.z);
    g.updateMatrixWorld();
    group.add(g);
    const local = (x, yy, z) => g.localToWorld(new THREE.Vector3(x, yy, z));
    return { g, y, local, rot: g.rotation.y };
  }
  function addBox(P, x, z, hw, hd) {
    const c = P.local(x, 0, z);
    boxes.push({ x: c.x, z: c.z, hw, hd, rot: P.rot });
  }
  function addCircle(P, x, z, r) {
    const c = P.local(x, 0, z);
    colliders.push({ x: c.x, z: c.z, r });
  }
  // Animated value: t eases towards `to`.
  function anim(speed = 2.2) {
    const a = { t: 0, to: 0, speed };
    anims.push(a);
    return a;
  }

  // ═══ 1. The trail sign ═══════════════════════════════════════════════════
  {
    const L = LAYOUT.sign;
    const P = place(L, L.trail[0], L.trail[1]);
    cyl(0.1, 0.12, 3.7, M.darkWood, P.g, 0, 1.85, 0, 8);
    mesh(new THREE.SphereGeometry(0.15, 16, 12), M.chrome, P.g, 0, 3.78, 0);
    const boards = [];
    destinations.forEach((d, k) => {
      const target = LAYOUT[d.id];
      const arm = new THREE.Group();
      arm.position.y = 3.2 - k * 0.36;
      // Point each arm at its destination (in the sign's own frame).
      const w = new THREE.Vector3(target.x, 0, target.z);
      P.g.worldToLocal(w);
      arm.rotation.y = Math.atan2(w.x, w.z) - Math.PI / 2;
      const tex = labelTexture(THREE, d.label);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
      const board = box(1.55, 0.27, 0.06, M.darkWood, arm, 0.88, 0, 0);
      const front = mesh(new THREE.PlaneGeometry(1.5, 0.24), mat, arm, 0.88, 0, 0.032);
      const back = mesh(new THREE.PlaneGeometry(1.5, 0.24), mat, arm, 0.88, 0, -0.032);
      back.rotation.y = Math.PI;
      front.castShadow = back.castShadow = false;
      // A small chrome tip on each arm.
      const tip = mesh(new THREE.ConeGeometry(0.135, 0.22, 4), M.silver, arm, 1.76, 0, 0);
      tip.rotation.z = -Math.PI / 2;
      P.g.add(arm);
      boards.push({ arm, mat, base: arm.rotation.y, board });
    });
    addCircle(P, 0, 0, 0.45);
    const a = anim(1.6);
    items.push({
      id: 'sign', kind: 'object', label: 'Read the trail sign',
      pos: P.local(0, 4.3, 0), stand: P.local(0, 0, 2.0), face: P.local(0, 2.6, 0), radius: 5,
      view: () => ({ pos: P.local(1.8, 3.6, 6.2), look: P.local(0, 2.5, 0) }),
      hit: P.g,
      open() { a.to = 1; },
      close() { a.to = 0; },
      update(time) {
        boards.forEach((b, k) => {
          const on = Math.max(0, Math.min(1, a.t * 1.6 - k * 0.14));
          b.mat.emissiveIntensity = on * 0.55;
          b.arm.rotation.y = b.base + Math.sin(on * Math.PI) * 0.08;
        });
      }
    });
  }

  // ═══ 2. The notebook on a stump (forest clearing) ═══════════════════════
  {
    const L = LAYOUT.notebook;
    const P = place(L, L.trail[0], L.trail[1]);
    const stump = cyl(0.62, 0.78, 1.3, M.bark, P.g, 0, 0.65, 0, 16);
    const top = mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshStandardMaterial({ map: ringsTexture(THREE), roughness: 0.85 }), P.g, 0, 1.301, 0);
    top.rotation.x = -Math.PI / 2;
    top.castShadow = false;
    // A second, lower stump to sit by, and a small lantern of brushed silver.
    cyl(0.42, 0.5, 0.7, M.bark, P.g, -1.5, 0.35, -0.6, 14);
    cyl(0.07, 0.09, 0.24, M.silver, P.g, 0.36, 1.42, -0.3, 10);
    mesh(new THREE.SphereGeometry(0.075, 12, 8), M.glass, P.g, 0.36, 1.58, -0.3);
    const book = new THREE.Group();
    book.position.set(-0.05, 1.32, 0.05);
    book.rotation.y = 0.22;
    P.g.add(book);
    box(0.82, 0.03, 1.08, M.midnight, book, 0, 0.015, 0);
    box(0.78, 0.07, 1.04, M.paper, book, 0, 0.065, 0);
    // Front cover, hinged at the spine (left edge).
    const cover = new THREE.Group();
    cover.position.set(-0.41, 0.105, 0);
    book.add(cover);
    box(0.82, 0.03, 1.08, M.midnight, cover, 0.41, 0, 0);
    box(0.1, 0.032, 0.1, M.chrome, cover, 0.76, 0.002, 0.48); // a silver corner
    // The red ribbon bookmark.
    const ribbon = mesh(new THREE.PlaneGeometry(0.035, 0.42), new THREE.MeshStandardMaterial({ color: 0xc8283a, side: THREE.DoubleSide }), book, 0.1, 0.05, -0.62);
    ribbon.rotation.x = -1.2;
    // A page that turns with each spread.
    const leaf = new THREE.Group();
    leaf.position.set(-0.39, 0.1, 0);
    book.add(leaf);
    const leafMesh = mesh(new THREE.PlaneGeometry(0.76, 1.0), new THREE.MeshStandardMaterial({ color: 0xf6f2e9, side: THREE.DoubleSide, roughness: 0.9 }), leaf, 0.38, 0.002, 0);
    leafMesh.rotation.x = -Math.PI / 2;
    leaf.visible = false;
    addCircle(P, 0, 0, 0.9);
    addCircle(P, -1.5, -0.6, 0.6);
    const a = anim(1.8);
    let flip = -1;
    items.push({
      id: 'notebook', kind: 'object', label: 'Open the notebook',
      pos: P.local(0, 2.4, 0), stand: P.local(0.1, 0, 1.45), face: P.local(0, 1.3, 0), radius: 4.5,
      view: () => ({ pos: P.local(-1.8, 3.6, 2.1), look: P.local(0, 1.25, 0) }),
      hit: P.g,
      open() { a.to = 1; },
      close() { a.to = 0; },
      page() { flip = 0; },
      update(time, dt) {
        cover.rotation.z = ease(a.t) * Math.PI * 0.98;
        if (flip >= 0) {
          flip += dt * 1.6;
          leaf.visible = flip < 1;
          leaf.rotation.z = Math.PI * (1 - ease(Math.min(1, flip))) * 0.98;
          if (flip >= 1) flip = -1;
        }
      }
    });
  }

  // ═══ 3. The computer under a pergola ═════════════════════════════════════
  {
    const L = LAYOUT.computer;
    const P = place(L, L.trail[0], L.trail[1]);
    // Pergola: four posts, two beams, slats.
    [[-1.9, -1.3], [1.9, -1.3], [-1.9, 1.5], [1.9, 1.5]].forEach(([x, z]) => box(0.14, 3.9, 0.14, M.wood, P.g, x, 1.95, z));
    box(4.3, 0.16, 0.16, M.wood, P.g, 0, 3.95, -1.3);
    box(4.3, 0.16, 0.16, M.wood, P.g, 0, 3.95, 1.5);
    for (let k = 0; k < 7; k++) box(0.09, 0.1, 3.3, M.wood, P.g, -1.8 + k * 0.6, 4.07, 0.1);
    // Desk.
    box(2.3, 0.08, 1.0, M.wood, P.g, 0, 1.46, -0.6);
    [[-1.05, -1.0], [1.05, -1.0], [-1.05, -0.2], [1.05, -0.2]].forEach(([x, z]) => box(0.07, 1.42, 0.07, M.darkWood, P.g, x, 0.71, z));
    // Laptop: brushed silver; the lid opens and the screen wakes.
    const lap = new THREE.Group();
    lap.position.set(0, 1.5, -0.62);
    P.g.add(lap);
    box(0.72, 0.03, 0.5, M.silver, lap, 0, 0.015, 0);
    mesh(new THREE.PlaneGeometry(0.6, 0.22), M.black, lap, 0, 0.031, -0.06).rotation.x = -Math.PI / 2;
    const lid = new THREE.Group();
    lid.position.set(0, 0.03, -0.25);
    lap.add(lid);
    box(0.72, 0.022, 0.5, M.silver, lid, 0, 0.011, 0.25);
    const screenTex = screenTexture(THREE);
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, color: 0x000000, toneMapped: false });
    const screen = mesh(new THREE.PlaneGeometry(0.64, 0.42), screenMat, lid, 0, -0.001, 0.25);
    screen.rotation.x = Math.PI / 2;
    screen.castShadow = false;
    const glow = new THREE.PointLight(0x8fa6ff, 0, 3, 2);
    glow.position.set(0, 0.35, 0.3);
    lap.add(glow);
    // A white mug and a small plant.
    cyl(0.06, 0.055, 0.13, M.white, P.g, 0.7, 1.565, -0.45, 14);
    cyl(0.08, 0.06, 0.12, M.stone, P.g, -0.8, 1.56, -0.8, 10);
    mesh(new THREE.ConeGeometry(0.1, 0.26, 7), new THREE.MeshStandardMaterial({ color: 0x3f6b35, roughness: 0.8 }), P.g, -0.8, 1.75, -0.8);
    // A stool.
    cyl(0.28, 0.28, 0.07, M.wood, P.g, 0, 0.95, 0.35, 16);
    cyl(0.05, 0.07, 0.92, M.darkWood, P.g, 0, 0.46, 0.35, 8);
    addBox(P, 0, -0.6, 1.2, 0.55);
    [[-1.9, -1.3], [1.9, -1.3], [-1.9, 1.5], [1.9, 1.5]].forEach(([x, z]) => addCircle(P, x, z, 0.25));
    const a = anim(1.5);
    items.push({
      id: 'computer', kind: 'object', label: 'Wake the computer',
      pos: P.local(0, 2.5, -0.6), stand: P.local(0.35, 0, 0.75), face: P.local(0, 1.6, -0.6), radius: 4.5,
      view: () => ({ pos: P.local(-1.45, 2.85, 1.55), look: P.local(0, 1.62, -0.65) }),
      hit: P.g,
      open() { a.to = 1; },
      close() { a.to = 0; },
      update(time) {
        lid.rotation.x = -0.04 - ease(Math.min(1, a.t * 1.4)) * 1.86;
        const on = Math.max(0, (a.t - 0.45) / 0.55);
        screenMat.color.setScalar(on);
        glow.intensity = on * 1.6;
      }
    });
  }

  // ═══ 4. The observatory deck and the silver telescope ═══════════════════
  {
    const L = LAYOUT.telescope;
    const P = place(L, L.trail[0], L.trail[1]);
    const deckY = 0.42;
    box(6.2, 0.22, 6.2, M.wood, P.g, 0, deckY - 0.11, 0);
    // Steps on the side facing the trail.
    box(1.6, 0.2, 0.6, M.wood, P.g, 0, 0.1, 3.4);
    // Railing on the three other sides.
    const rail = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const r = box(len, 0.07, 0.07, M.wood, P.g, (x1 + x2) / 2, deckY + 1.15, (z1 + z2) / 2);
      r.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      for (let k = 0; k <= Math.round(len / 1.2); k++) {
        const t = k / Math.round(len / 1.2);
        box(0.08, 1.15, 0.08, M.wood, P.g, x1 + (x2 - x1) * t, deckY + 0.57, z1 + (z2 - z1) * t);
      }
    };
    rail(-3, 3, -3, -3);
    rail(-3, -3, 3, -3);
    rail(3, -3, 3, 3);
    rail(-3, 3, -1, 3);
    rail(1, 3, 3, 3);
    floors.push({ ...xz(P.local(0, 0, 0)), hw: 3.1, hd: 3.1, rot: P.rot, y: P.y + deckY });
    floors.push({ ...xz(P.local(0, 0, 3.4)), hw: 0.8, hd: 0.3, rot: P.rot, y: P.y + 0.2 });
    addBox(P, -3, 0, 0.1, 3);
    addBox(P, 0, -3, 3, 0.1);
    addBox(P, 3, 0, 0.1, 3);
    addBox(P, -2, 3, 1, 0.1);
    addBox(P, 2, 3, 1, 0.1);
    // A small observatory hut: white walls, a brushed-silver dome with a slit.
    cyl(1.3, 1.3, 2.3, M.white, P.g, -1.7, deckY + 1.15, -1.7, 24);
    const dome = mesh(new THREE.SphereGeometry(1.36, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.silver, P.g, -1.7, deckY + 2.3, -1.7);
    dome.rotation.y = 0.6;
    const slit = box(0.32, 0.9, 0.2, M.black, P.g, -1.7 + 0.75, deckY + 2.85, -1.7 + 0.75);
    slit.rotation.set(-0.5, Math.PI / 4, 0);
    box(0.7, 1.6, 0.06, M.darkWood, P.g, -1.7 + 0.62, deckY + 0.8, -1.7 + 1.18).rotation.y = Math.PI / 4.5;
    addCircle(P, -1.7, -1.7, 1.45);
    // The telescope: brushed-silver tripod, a polished chrome tube with
    // midnight bands and one red ring, a glass lens.
    const tx = 0.7;
    const tz = -0.3;
    const mountY = deckY + 2.05;
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2;
      const leg = cyl(0.03, 0.04, 2.2, M.silver, P.g, tx + Math.cos(ang) * 0.42, deckY + 1.02, tz + Math.sin(ang) * 0.42, 8);
      leg.rotation.set(-Math.sin(ang) * 0.38, 0, Math.cos(ang) * 0.38);
    }
    mesh(new THREE.SphereGeometry(0.11, 16, 12), M.chrome, P.g, tx, mountY, tz);
    const aim = new THREE.Group();
    aim.position.set(tx, mountY + 0.06, tz);
    P.g.add(aim);
    // Aimed across the lake.
    const lakeLocal = P.g.worldToLocal(new THREE.Vector3(world.LAKE.x, 0, world.LAKE.z));
    const restYaw = Math.atan2(lakeLocal.x - tx, lakeLocal.z - tz);
    aim.rotation.y = restYaw;
    const tilt = new THREE.Group();
    aim.add(tilt);
    const tube = new THREE.Group();
    tilt.add(tube);
    const along = (geo) => geo.rotateX(Math.PI / 2);
    mesh(along(new THREE.CylinderGeometry(0.14, 0.12, 1.9, 24)), M.chrome, tube, 0, 0, 0.25);
    mesh(along(new THREE.CylinderGeometry(0.165, 0.165, 0.34, 24)), M.chrome, tube, 0, 0, 1.12);
    [-0.3, 0.55].forEach((z) => mesh(along(new THREE.CylinderGeometry(0.152, 0.152, 0.06, 24)), M.midnight, tube, 0, 0, z));
    mesh(along(new THREE.CylinderGeometry(0.168, 0.168, 0.035, 24)), M.red, tube, 0, 0, 0.94);
    const lens = mesh(new THREE.CircleGeometry(0.145, 24), M.glass, tube, 0, 0, 1.295);
    lens.castShadow = false;
    const eyepiece = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.22, 12), M.black, tube, 0, 0.1, -0.62);
    eyepiece.rotation.x = -0.6;
    mesh(along(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 10)), M.silver, tube, 0.17, 0.12, 0.3);
    addCircle(P, tx, tz, 0.65);
    const a = anim(0.9);
    const dir = new THREE.Vector3();
    const mountW = P.local(tx, mountY + 0.06, tz);
    items.push({
      id: 'telescope', kind: 'object', label: 'Look through the telescope', night: true,
      pos: P.local(tx, mountY + 1, tz), stand: P.local(tx - 0.95, deckY, tz + 0.75), face: P.local(tx, mountY, tz), radius: 4.5,
      view() {
        tube.getWorldDirection(dir);
        return {
          pos: mountW.clone().addScaledVector(dir, -1.5).add(new THREE.Vector3(0, 0.25, 0)),
          look: mountW.clone().addScaledVector(dir, 60)
        };
      },
      hit: P.g,
      open() { a.to = 1; },
      close() { a.to = 0; },
      update(time) {
        const k = ease(a.t);
        tilt.rotation.x = -(0.22 + k * 0.78);
        aim.rotation.y = restYaw + k * 0.35;
      }
    });
  }

  // ═══ 5. The camera by the tulips ════════════════════════════════════════
  {
    const L = LAYOUT.camera;
    const P = place(L, L.trail[0], L.trail[1]);
    const headY = 2.55;
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.5;
      const leg = cyl(0.03, 0.035, 2.6, M.wood, P.g, Math.cos(ang) * 0.36, 1.25, Math.sin(ang) * 0.36, 7);
      leg.rotation.set(-Math.sin(ang) * 0.27, 0, Math.cos(ang) * 0.27);
    }
    cyl(0.07, 0.07, 0.12, M.silver, P.g, 0, headY - 0.1, 0, 10);
    const cam = new THREE.Group();
    cam.position.set(0, headY, 0);
    P.g.add(cam);
    const fieldLocal = P.g.worldToLocal(new THREE.Vector3(LAYOUT.tulips.x, 0, LAYOUT.tulips.z));
    const restYaw = Math.atan2(fieldLocal.x, fieldLocal.z);
    cam.rotation.y = restYaw;
    box(0.5, 0.3, 0.2, M.black, cam, 0, 0.12, 0);
    box(0.5, 0.06, 0.2, M.chrome, cam, 0, 0.3, 0);
    box(0.14, 0.09, 0.12, M.chrome, cam, -0.1, 0.37, 0);
    const lensBarrel = mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.2, 20).rotateX(Math.PI / 2), M.silver, cam, 0.04, 0.12, 0.19);
    mesh(new THREE.CircleGeometry(0.085, 20), M.glass, cam, 0.04, 0.12, 0.292).castShadow = false;
    mesh(new THREE.SphereGeometry(0.022, 10, 8), M.red, cam, 0.18, 0.34, 0.06);
    const flash = new THREE.PointLight(0xffffff, 0, 14, 2);
    flash.position.set(0.04, 0.2, 0.5);
    cam.add(flash);
    addCircle(P, 0, 0, 0.6);
    const a = anim(2.4);
    let shot = -1;
    // Turn to face the visitor (the camera view) when activated.
    const viewPos = P.local(-1.2, 3.05, 3.6);
    const viewLocal = P.g.worldToLocal(viewPos.clone());
    const faceYaw = Math.atan2(viewLocal.x, viewLocal.z);
    items.push({
      id: 'camera', kind: 'object', label: 'Pick up the camera',
      pos: P.local(0, 3.4, 0), stand: P.local(-1.05, 0, 0.9), face: P.local(0, headY, 0), radius: 4.5,
      view: () => ({ pos: viewPos, look: P.local(0.2, headY - 0.15, 0) }),
      hit: P.g,
      open() { a.to = 1; shot = 0; },
      close() { a.to = 0; },
      update(time, dt) {
        let d = faceYaw - restYaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        cam.rotation.y = restYaw + d * ease(a.t);
        lensBarrel.position.z = 0.19 + ease(a.t) * 0.05;
        if (shot >= 0) {
          shot += dt;
          flash.intensity = shot > 0.75 && shot < 0.95 ? 40 * (1 - (shot - 0.75) / 0.2) : 0;
          if (shot > 1) shot = -1;
        }
      },
      // Seconds after open() at which the flash fires (for the UI's flash).
      flashAt: 0.75
    });
  }

  // ═══ 6. The cabin by the lake, its porch bench, and the mailbox ═════════
  let porchSeat = null;
  {
    const L = LAYOUT.cabin;
    const P = place(L, world.LAKE.x, world.LAKE.z);
    const plank = new THREE.MeshStandardMaterial({ color: 0x8a6a50, roughness: 0.85, map: plankTexture(THREE) });
    const floorY = 0.5;
    box(6.4, floorY, 5.2, M.stone, P.g, 0, floorY / 2 - 0.05, -0.6);
    box(6, 3.4, 4.6, plank, P.g, 0, floorY + 1.7, -0.9);
    // Gable roof (two slopes) over the cabin and the porch.
    const roofL = box(3.7, 0.16, 7.6, M.slate, P.g, -1.6, floorY + 4.45, 0.2);
    roofL.rotation.z = 0.62;
    const roofR = box(3.7, 0.16, 7.6, M.slate, P.g, 1.6, floorY + 4.45, 0.2);
    roofR.rotation.z = -0.62;
    // Gable ends.
    const gable = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, 2.1)]);
    [1.4, -3.2].forEach((z) => mesh(new THREE.ShapeGeometry(gable), new THREE.MeshStandardMaterial({ color: 0x8a6a50, roughness: 0.85, side: THREE.DoubleSide }), P.g, 0, floorY + 3.4, z));
    box(0.6, 1.8, 0.6, M.stone, P.g, 1.8, floorY + 4.6, -2); // chimney
    // Porch: deck, posts, the door and two windows (they glow at night).
    box(6.2, 0.18, 2.4, M.wood, P.g, 0, floorY - 0.09, 2.6);
    [-2.9, 2.9].forEach((x) => box(0.16, 3.4, 0.16, M.wood, P.g, x, floorY + 1.7, 3.6));
    box(1.1, 2.3, 0.1, M.darkWood, P.g, 0, floorY + 1.15, 1.42);
    mesh(new THREE.SphereGeometry(0.06, 12, 8), M.chrome, P.g, 0.38, floorY + 1.15, 1.5);
    [-1.9, 1.9].forEach((x) => {
      box(1.2, 1.0, 0.08, M.window, P.g, x, floorY + 1.85, 1.38);
      box(1.36, 0.08, 0.14, M.darkWood, P.g, x, floorY + 1.31, 1.42);
    });
    const lamp = new THREE.PointLight(0xffc27a, 0, 9, 2);
    lamp.position.copy(P.local(0, floorY + 3, 2.4));
    group.add(lamp);
    glows.push({ isLight: true, light: lamp, max: 6 });
    // Porch bench (her height), facing the lake.
    const seatH = seatHeight;
    const bench = new THREE.Group();
    bench.position.set(-1.7, floorY, 2.75);
    P.g.add(bench);
    buildBench(bench, seatH);
    addBox(P, 0, -0.9, 3.05, 2.35);
    addCircle(P, -2.9, 3.6, 0.25);
    addCircle(P, 2.9, 3.6, 0.25);
    floors.push({ ...xz(P.local(0, 0, 2.6)), hw: 3.1, hd: 1.2, rot: P.rot, y: P.y + floorY });
    addBox(P, -1.7, 2.55, 0.85, 0.22);
    porchSeat = {
      id: 'porch', kind: 'seat', label: 'Sit on the porch',
      seat: P.local(-1.7, floorY, 2.85), facing: P.rot,
      pos: P.local(-1.7, floorY + 2.4, 2.8), stand: P.local(-1.7, floorY, 3.6), face: P.local(-1.7, 1.6, 8), radius: 2.8,
      view: () => ({ pos: P.local(1.2, floorY + 2.8, 8.5), look: P.local(-1.4, floorY + 1.6, 2.6) }),
      hit: bench
    };
  }
  {
    const L = LAYOUT.mailbox;
    const P = place(L, L.trail[0], L.trail[1]);
    box(0.12, 2.1, 0.12, M.darkWood, P.g, 0, 1.05, 0);
    const mb = new THREE.Group();
    mb.position.set(0, 2.1, 0);
    P.g.add(mb);
    box(0.46, 0.3, 0.82, M.silver, mb, 0, 0.15, 0);
    mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.82, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), M.silver, mb, 0, 0.3, 0);
    // Door at the front, hinged at the bottom.
    const door = new THREE.Group();
    door.position.set(0, 0, 0.415);
    mb.add(door);
    box(0.47, 0.3, 0.025, M.chrome, door, 0, 0.15, 0);
    const doorTop = mesh(new THREE.CircleGeometry(0.235, 20, 0, Math.PI), M.chrome, door, 0, 0.3, 0.013);
    doorTop.castShadow = false;
    // The red flag, on a hinge at the side.
    const flag = new THREE.Group();
    flag.position.set(0.25, 0.22, -0.15);
    mb.add(flag);
    box(0.025, 0.05, 0.42, M.red, flag, 0, 0, -0.18);
    box(0.025, 0.16, 0.12, M.red, flag, 0, 0.06, -0.36);
    // The letter.
    const letter = new THREE.Group();
    mb.add(letter);
    const env = mesh(new THREE.PlaneGeometry(0.34, 0.22), new THREE.MeshStandardMaterial({ map: envelopeTexture(THREE), side: THREE.DoubleSide, roughness: 0.9 }), letter, 0, 0, 0);
    env.castShadow = false;
    letter.visible = false;
    addCircle(P, 0, 0, 0.45);
    const a = anim(1.6);
    items.push({
      id: 'mailbox', kind: 'object', label: 'Open the mailbox',
      pos: P.local(0, 3.2, 0), stand: P.local(-0.55, 0, 1.4), face: P.local(0, 2.2, 0), radius: 4,
      view: () => ({ pos: P.local(0.9, 3.0, 2.6), look: P.local(0, 2.35, 0.3) }),
      hit: P.g,
      open() { a.to = 1; },
      close() { a.to = 0; },
      update() {
        const k = ease(a.t);
        door.rotation.x = Math.min(1, a.t * 2) * 1.45;
        flag.rotation.x = -k * Math.PI / 2;
        const rise = Math.max(0, (a.t - 0.35) / 0.65);
        letter.visible = rise > 0;
        letter.position.set(0, 0.16 + ease(rise) * 0.42, 0.2 + ease(rise) * 0.45);
        letter.rotation.set(-0.15 * (1 - rise), 0, 0);
      }
    });
  }
  items.push(porchSeat);

  // ═══ Small discoveries ══════════════════════════════════════════════════
  // A silver star among the shore stones.
  {
    const L = LAYOUT.star;
    const P = place(L, world.LAKE.x, world.LAKE.z);
    const shape = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.09 : 0.22;
      const ang = (k / 10) * Math.PI * 2 + Math.PI / 2;
      const fn = k ? 'lineTo' : 'moveTo';
      shape[fn](Math.cos(ang) * r, Math.sin(ang) * r);
    }
    const star = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), M.chrome, P.g, 0.2, 0.12, 0.3);
    star.rotation.set(-1.25, 0, 0.4);
    mesh(new THREE.IcosahedronGeometry(0.35, 1), M.stone, P.g, -0.3, 0.08, -0.1).scale.set(1, 0.5, 0.8);
    items.push({ id: 'star', kind: 'find', pos: P.local(0.2, 0.9, 0.3), stand: P.local(0.2, 0, 1.4), face: P.local(0.2, 0.1, 0.3), radius: 3.2, hit: star, spin: star });
  }
  // A ring of wildflowers around a flat stone, in the forest.
  {
    const L = LAYOUT.flowers;
    const P = place(L, L.trail[0], L.trail[1]);
    const N = 34;
    const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0).translate(0, 0.45, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), N);
    const st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.015, 0.45, 4).translate(0, 0.22, 0), new THREE.MeshStandardMaterial({ color: 0x4f7a34 }), N);
    const cols = [0xf3f1ea, 0xe0647f, 0x6f8fe0, 0xf3f1ea, 0xc8283a].map((c) => new THREE.Color(c));
    const d = new THREE.Object3D();
    for (let k = 0; k < N; k++) {
      const ang = (k / N) * Math.PI * 2;
      const r = 1.5 + Math.sin(k * 2.3) * 0.08;
      const w = P.local(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      d.position.set(w.x, world.height(w.x, w.z), w.z);
      d.rotation.set(0, ang, 0);
      d.scale.setScalar(0.9 + (k % 3) * 0.12);
      d.updateMatrix();
      fl.setMatrixAt(k, d.matrix);
      st.setMatrixAt(k, d.matrix);
      fl.setColorAt(k, cols[k % cols.length]);
    }
    group.add(fl, st);
    mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.2, 9), M.stone, P.g, 0, 0.06, 0);
    items.push({ id: 'flowers', kind: 'find', pos: P.local(0, 1.2, 0), stand: P.local(0, 0, 2.3), face: P.local(0, 0, 0), radius: 3.4, hit: fl });
  }
  // A bench with the best view across the lake to the peaks.
  {
    const L = LAYOUT.bench;
    const P = place(L, world.LAKE.x - 30, world.LAKE.z - 200);
    const bench = new THREE.Group();
    P.g.add(bench);
    buildBench(bench, seatHeight);
    addBox(P, 0, -0.1, 0.85, 0.22);
    items.push({
      id: 'bench', kind: 'seat', find: true, label: 'Sit on the bench',
      seat: P.local(0, 0, 0.1), facing: P.rot,
      pos: P.local(0, 2.4, 0), stand: P.local(0, 0, 0.9), face: P.local(0, 1.6, 6), radius: 3,
      view: () => ({ pos: P.local(-2.2, 3.4, -4.2), look: P.local(4, 6, 40) }),
      hit: bench
    });
  }

  // A bench: seat at `h`, facing +z, 1.6 wide.
  function buildBench(parent, h) {
    box(1.6, 0.07, 0.42, M.wood, parent, 0, h - 0.035, 0.0);
    box(1.6, 0.36, 0.05, M.wood, parent, 0, h + 0.38, -0.2).rotation.x = -0.12;
    [-0.7, 0.7].forEach((x) => {
      box(0.06, h - 0.07, 0.36, M.darkWood, parent, x, (h - 0.07) / 2, 0);
      box(0.05, 0.05, 0.05, M.silver, parent, x, h + 0.02, 0.2);
    });
  }

  const hits = items.filter(Boolean).map((it) => it.hit);
  let time = 0;
  function update(dt, night) {
    time += dt;
    anims.forEach((a) => {
      a.t += Math.sign(a.to - a.t) * Math.min(Math.abs(a.to - a.t), dt * a.speed * 0.6);
    });
    items.forEach((it) => it && it.update && it.update(time, dt));
    glows.forEach((g) => {
      if (g.isLight) g.light.intensity = night * g.max;
      else g.emissiveIntensity = night * 1.6;
    });
  }

  return { group, items: items.filter(Boolean), colliders, boxes, floors, hits, update, busy: () => anims.some((a) => a.t !== a.to) };
}

const ease = (t) => t * t * (3 - 2 * t);
const xz = (v) => ({ x: v.x, z: v.z });

// ── Small canvas textures (no downloads) ────────────────────────────────────
function canvasTex(THREE, w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function grainTexture(THREE, base) {
  const t = canvasTex(THREE, 128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) {
      g.strokeStyle = `rgba(60,40,25,${0.05 + Math.random() * 0.12})`;
      g.lineWidth = 0.6 + Math.random() * 1.6;
      g.beginPath();
      const y = Math.random() * h;
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (Math.random() - 0.5) * 8, w * 0.7, y + (Math.random() - 0.5) * 8, w, y);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function plankTexture(THREE) {
  const t = canvasTex(THREE, 256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      g.fillStyle = `rgba(70,48,30,${0.05 + Math.random() * 0.1})`;
      g.fillRect(0, y, w, 32);
      g.fillStyle = 'rgba(40,26,16,0.55)';
      g.fillRect(0, y + 30, w, 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 3);
  return t;
}

function ringsTexture(THREE) {
  return canvasTex(THREE, 128, 128, (g, w) => {
    g.fillStyle = '#a7845f';
    g.fillRect(0, 0, w, w);
    for (let r = 4; r < 64; r += 3 + Math.random() * 3) {
      g.strokeStyle = `rgba(90,60,35,${0.25 + Math.random() * 0.3})`;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(64 + Math.random(), 64 + Math.random(), r, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

function labelTexture(THREE, text) {
  return canvasTex(THREE, 512, 82, (g, w, h) => {
    g.fillStyle = '#3a2d25';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e3e6ea';
    g.font = '500 40px Geist, system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(text, 26, h / 2 + 2, w - 70);
    g.fillStyle = '#c8283a';
    g.beginPath();
    g.arc(w - 30, h / 2, 6, 0, Math.PI * 2);
    g.fill();
  });
}

function screenTexture(THREE) {
  return canvasTex(THREE, 512, 336, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b1330');
    grad.addColorStop(1, '#1a2a6a');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e3e6ea';
    g.font = '600 34px Geist, system-ui, sans-serif';
    g.fillText('Projects', 36, 66);
    g.fillStyle = '#465cff';
    g.fillRect(36, 84, 60, 4);
    for (let k = 0; k < 7; k++) {
      g.fillStyle = 'rgba(227,230,234,0.16)';
      g.fillRect(36, 112 + k * 30, 300 - (k % 3) * 50, 16);
    }
    g.fillStyle = '#c8283a';
    g.beginPath();
    g.arc(w - 40, 52, 7, 0, Math.PI * 2);
    g.fill();
  });
}

function envelopeTexture(THREE) {
  return canvasTex(THREE, 256, 164, (g, w, h) => {
    g.fillStyle = '#f2eee4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,70,60,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w / 2, h * 0.55);
    g.lineTo(w, 0);
    g.stroke();
    g.fillStyle = '#c8283a';
    g.beginPath();
    g.arc(w / 2, h * 0.55, 14, 0, Math.PI * 2);
    g.fill();
  });
}
