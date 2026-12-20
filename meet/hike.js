// The world for "Meet me": a late-summer alpine valley. A dirt-and-stone trail
// winds through a flowered meadow and spruce stands towards a clear turquoise
// lake; forested slopes rise on both sides to granite ridges, and a high peak
// closes the valley beyond the lake. Signposts mark the stops where Aya talks.
//
// Real photo textures (CC0, Poly Haven, in meet/assets/): granite, meadow and
// trail surfaces, and a photographed summer sky that also lights the scene.
//
// buildHike(THREE, { lowPower, places, corridors, tulips }) returns (async)
//   { group, sky, sunDir, fog, ready, setupSky(scene, renderer), curve, length,
//     height(x, z), trailInfo(x, z), samples, trees, colliders, update(dt, camera),
//     puff(point), shakeTree(id), setNight(v), WATER_Y, LAKE, CENTER }
//
// places: [{ x, z, r, lift, blend, bare }] — open clearings (no trees or
// stones; flattened ground; `lift` raises a knoll; `bare` also clears grass).
// corridors: [[x1, z1, x2, z2]] — paths kept free of trees and boulders.
// tulips: { x, z, w, d, rot } — a tulip field.
const asset = (name) => new URL(`./assets/${name}`, import.meta.url).href;

// ── Small deterministic noise ──────────────────────────────────────────────
function mulberry(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x * f, y * f);
    f *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

// Ridged noise: sharp crests, like granite arêtes.
function ridged(x, y, octaves = 6) {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  let prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(vnoise(x * f, y * f) * 2 - 1);
    n *= n;
    sum += n * amp * prev;
    prev = n;
    f *= 2.1;
    amp *= 0.5;
  }
  return sum;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ── Palette (late summer, natural) ─────────────────────────────────────────
const MEADOW = [0x56703a, 0x60763d, 0x475f31, 0x738045, 0x82804e];
const FOREST_FLOOR = 0x2f3d26;
const ALPINE = 0x6b6a48; // high pasture, dry by late summer
const SLOPE = 0x46522f; // scrub and dwarf pine on the mountainsides
const LAKE_BED = 0x8f8a78;
const WOOD = 0x6b5444;

// The trail, on the ground plane (x, z): trailhead → lake shore.
const TRAIL_POINTS = [
  [0, 46], [7, 34], [-3, 22], [4, 10], [-6, -2], [1, -14], [9, -24], [5, -34], [6, -42]
];
const LAKE = { x: -10, z: -80, r: 30 };
const CENTER = { x: 0, z: -20 };
const VALLEY_X = 12; // the valley runs along z
const HERO = { x: -390, z: -955 }; // the high peak, seen across the lake from the last stop
// The sun, matched to the photographed sky (from the right of the trail).
const SUN = [0.645, 0.745, -0.17];

export async function buildHike(THREE, { stops = [], labels = [], lowPower = false, places = [], corridors = [], tulips = null }) {
  const [{ RGBELoader }, reflectorModule] = await Promise.all([
    import('three/addons/loaders/RGBELoader.js'),
    lowPower ? null : import('three/addons/objects/Reflector.js')
  ]);
  const Reflector = reflectorModule && reflectorModule.Reflector;
  const group = new THREE.Group();
  const rand = mulberry(11);
  const tmp = new THREE.Color();

  // ── Textures ─────────────────────────────────────────────────────────────
  const loader = new THREE.TextureLoader();
  const pending = [];
  function tex(name, srgb) {
    let done;
    pending.push(new Promise((resolve) => (done = resolve)));
    const t = loader.load(asset(name), () => done(), undefined, () => done());
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const T = {
    rock: tex('rock_diff_1k.jpg', true),
    rockN: tex('rock_nor_1k.jpg', false),
    grass: tex('grass_diff_1k.jpg', true),
    grassN: tex('grass_nor_1k.jpg', false),
    trail: tex('trail_diff_1k.jpg', true),
    trailN: tex('trail_nor_1k.jpg', false)
  };

  // ── Trail ────────────────────────────────────────────────────────────────
  const flat = new THREE.CatmullRomCurve3(TRAIL_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
  const samples = flat.getSpacedPoints(360);
  function trailInfo(x, z) {
    let best = Infinity;
    let bi = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const dx = x - samples[i].x;
      const dz = z - samples[i].z;
      const d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        bi = i;
      }
    }
    return { d: Math.sqrt(best), i: bi };
  }
  // Coarse distance for far terrain (cheaper).
  function trailDist(x, z) {
    let best = Infinity;
    for (let i = 0; i < samples.length; i += 12) {
      const dx = x - samples[i].x;
      const dz = z - samples[i].z;
      best = Math.min(best, dx * dx + dz * dz);
    }
    return Math.sqrt(best);
  }

  // ── Height ───────────────────────────────────────────────────────────────
  // A meadow valley floor near the trail; forested walls rising either side to
  // granite ridges; the valley head climbing beyond the lake to a high peak.
  function mountains(x, z) {
    // Domain-warped ridged noise: natural, branching crests.
    const wx = x + (fbm(x * 0.0035, z * 0.0035, 3) - 0.5) * 320;
    const wz = z + (fbm(x * 0.0035 + 11, z * 0.0035 + 5, 3) - 0.5) * 320;
    const m = Math.pow(ridged(wx * 0.0034 + 3, wz * 0.0034, 7), 1.2);
    const lat = Math.abs(x - VALLEY_X);
    // Squared crest noise: distinct summits with saddles between them.
    const crest = 50 + 290 * m * m;
    const walls = Math.pow(smooth(90, 680, lat), 1.45) * crest;
    const head = smooth(-170, -980, z) * (30 + 200 * m * m);
    const back = smooth(170, 980, z) * (40 + 240 * m * m);
    const hx = (x - HERO.x) / 170;
    const hz = (z - HERO.z) / 210;
    const hero = Math.exp(-(hx * hx + hz * hz) * 0.5) * (150 + 120 * m);
    let h = walls + head + back + hero;
    // Craggy detail on the rocky heights: buttresses, then broken ledges.
    const rocky = smooth(45, 130, h);
    h += (ridged(x * 0.017 + 7, z * 0.017, 4) - 0.25) * 34 * rocky;
    h += (ridged(x * 0.055 + 2, z * 0.055 + 9, 3) - 0.25) * 9 * rocky;
    return h;
  }
  function rawHeight(x, z, d) {
    const base = (fbm(x * 0.016, z * 0.016, 3) - 0.5) * 6;
    const detail = (fbm(x * 0.07 + 10, z * 0.07, 3) - 0.5) * 1.6 * smooth(2.5, 10, d);
    const slopes = Math.pow(smooth(18, 150, d), 1.5) * 14 * (0.55 + fbm(x * 0.01, z * 0.01, 2));
    const r = Math.hypot(x - CENTER.x, z - CENTER.z);
    const mtn = r > 70 ? mountains(x, z) * smooth(70, 160, r) : 0;
    const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
    const lake = smooth(LAKE.r + 9, LAKE.r - 3, ld);
    const h = base + detail + slopes + mtn;
    return h * (1 - lake) + (-2.6 - smooth(LAKE.r, 0, ld) * 3) * lake;
  }
  // Clearings: the ground flattened (and raised, for a knoll) around each place.
  places.forEach((c) => {
    c.blend = c.blend || 5;
    c.y0 = rawHeight(c.x, c.z, trailInfo(c.x, c.z).d) + (c.lift || 0);
    if (c.minY != null) c.y0 = Math.max(c.y0, c.minY);
  });
  function heightAt(x, z, d) {
    let h = rawHeight(x, z, d);
    for (const c of places) {
      const dist = Math.hypot(x - c.x, z - c.z);
      if (dist < c.r + c.blend) {
        const w = smooth(c.r + c.blend, c.r * 0.7, dist);
        h = h * (1 - w) + c.y0 * w;
      }
    }
    return h;
  }
  // Is (x, z) inside a clearing (or `bareOnly`: a bare one) or on a path?
  function blocked(x, z, pad = 0, bareOnly = false) {
    for (const c of places) {
      if (bareOnly && !c.bare) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
    }
    if (bareOnly) return false;
    for (const [x1, z1, x2, z2] of corridors) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)) < 2.2 + pad) return true;
    }
    if (tulips && inField(x, z, pad)) return true;
    return false;
  }
  function inField(x, z, pad = 0) {
    const c = Math.cos(tulips.rot || 0);
    const s2 = Math.sin(tulips.rot || 0);
    const lx = (x - tulips.x) * c - (z - tulips.z) * s2;
    const lz = (x - tulips.x) * s2 + (z - tulips.z) * c;
    return Math.abs(lx) < tulips.w / 2 + pad && Math.abs(lz) < tulips.d / 2 + pad;
  }
  const height = (x, z) => heightAt(x, z, trailInfo(x, z).d);
  const WATER_Y = -0.9;

  const curve = new THREE.CatmullRomCurve3(TRAIL_POINTS.map(([x, z]) => new THREE.Vector3(x, height(x, z), z)), false, 'catmullrom', 0.5);
  const length = curve.getLength();
  const stopAt = stops.map((t) => t * length);

  // Where the camera stands at each stop and what it looks at (mirrors the
  // framing in meet.js), so trees can leave those views open.
  const views = stopAt.map((u, k) => {
    const P = curve.getPointAt(u / length);
    const Tn = curve.getTangentAt(u / length).setY(0).normalize();
    const R = new THREE.Vector3(-Tn.z, 0, Tn.x);
    const last = k === stopAt.length - 1;
    const C = P.clone().addScaledVector(Tn, last ? -5.3 : 3.4).addScaledVector(R, last ? 3.1 : 5.2);
    const V = P.clone().sub(C).setY(0).normalize();
    return { C, V, cos: last ? 0.8 : 0.92, far: last ? 230 : 170 };
  });
  function inView(x, z) {
    for (const { C, V, cos, far } of views) {
      const dx = x - C.x;
      const dz = z - C.z;
      const dl = Math.hypot(dx, dz);
      if (dl > 6 && dl < far && (dx * V.x + dz * V.z) / dl > cos) return true;
    }
    return false;
  }

  // ── Surface: macro colour + where rock, trail gravel and snow show ───────
  const meadow = MEADOW.map((c) => new THREE.Color(c));
  const floorC = new THREE.Color(FOREST_FLOOR);
  const alpine = new THREE.Color(ALPINE);
  const slope = new THREE.Color(SLOPE);
  const bed = new THREE.Color(LAKE_BED);
  const surf = { rock: 0, trail: 0, snow: 0 };
  function surfaceAt(x, y, z, up, d) {
    const n = fbm(x * 0.05, z * 0.05, 3);
    const m = fbm(x * 0.013 + 7, z * 0.013, 2);
    tmp.copy(meadow[0]).lerp(meadow[1], smooth(0.35, 0.65, n)).lerp(meadow[3], smooth(0.55, 0.8, m) * 0.55).lerp(meadow[2], smooth(0.6, 0.3, m) * 0.5);
    tmp.lerp(meadow[4], smooth(0.58, 0.8, fbm(x * 0.11 + 3, z * 0.11, 2)) * 0.45);
    tmp.lerp(meadow[2], smooth(0.5, 0.75, fbm(x * 0.035 + 21, z * 0.035, 3)) * 0.5);
    tmp.multiplyScalar(0.88 + vnoise(x * 0.4, z * 0.4) * 0.2);
    // Forest floor on the lower slopes, high pasture above the tree line.
    tmp.lerp(slope, smooth(18, 50, y) * 0.75);
    tmp.lerp(floorC, smooth(14, 32, y) * smooth(150, 110, y) * smooth(0.6, 0.8, up) * 0.85);
    tmp.lerp(alpine, smooth(125, 175, y) * 0.75);
    // Granite where it is steep or high; snow only in high, shaded hollows.
    surf.rock = Math.max(smooth(0.84, 0.64, up), smooth(165, 235, y));
    const snowLine = 255 + (fbm(x * 0.01, z * 0.01, 3) - 0.5) * 90;
    const patch = smooth(0.5, 0.64, fbm(x * 0.018 + 9, z * 0.018, 4) + up * 0.18);
    surf.snow = smooth(snowLine, snowLine + 30, y) * smooth(0.42, 0.66, up) * patch;
    // The trail: packed dirt and stones with soft verges; a gravel lake shore.
    surf.trail = smooth(2.7, 1.5, d);
    const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
    if (ld < LAKE.r + 8) {
      const shore = smooth(LAKE.r + 4.5, LAKE.r + 1.5, ld);
      tmp.lerp(bed, shore);
      surf.trail = Math.max(surf.trail, shore * (0.75 + fbm(x * 0.2, z * 0.2, 2) * 0.4));
      surf.rock *= 1 - shore;
    }
    return tmp;
  }

  function buildTerrain(size, seg, precise, hole) {
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    g.translate(CENTER.x, 0, CENTER.z);
    const pos = g.attributes.position;
    const dists = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = precise ? trailInfo(x, z).d : trailDist(x, z);
      dists[i] = d;
      let y = heightAt(x, z, d);
      if (hole && Math.abs(x - CENTER.x) < hole - 4 && Math.abs(z - CENTER.z) < hole - 4) y -= 8;
      pos.setY(i, y);
    }
    g.computeVertexNormals();
    const nrm = g.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    const mix = new Float32Array(pos.count * 4);
    // Baked occlusion: hollows and gullies darker than ridges and crests.
    const row = seg + 1;
    const k = precise ? 4 : 3;
    const aoScale = precise ? 0.06 : 0.011;
    for (let i = 0; i < pos.count; i++) {
      surfaceAt(pos.getX(i), pos.getY(i), pos.getZ(i), nrm.getY(i), dists[i]).toArray(cols, i * 3);
      const cx = i % row;
      const cz = (i / row) | 0;
      const at = (dx, dz) => pos.getY(Math.min(row - 1, Math.max(0, cz + dz)) * row + Math.min(row - 1, Math.max(0, cx + dx)));
      const avg = (at(k, 0) + at(-k, 0) + at(0, k) + at(0, -k)) / 4;
      mix[i * 4] = surf.rock;
      mix[i * 4 + 1] = surf.trail;
      mix[i * 4 + 2] = surf.snow;
      mix[i * 4 + 3] = Math.min(1.08, Math.max(0.5, 1 + (pos.getY(i) - avg) * aoScale));
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('aMix', new THREE.BufferAttribute(mix, 4));
    g.deleteAttribute('uv');
    return g;
  }

  const NEAR = 260;
  const near = new THREE.Mesh(buildTerrain(NEAR, lowPower ? 150 : 230, true), terrainMaterial(THREE, T, false, lowPower));
  near.receiveShadow = true;
  near.name = 'ground';
  group.add(near);
  const far = new THREE.Mesh(buildTerrain(2900, lowPower ? 230 : 400, false, NEAR / 2), terrainMaterial(THREE, T, true, lowPower));
  group.add(far);

  // ── Alpine lake: clear turquoise, mirror-like at a glance ────────────────
  const lakeGeo = new THREE.CircleGeometry(LAKE.r + 9, 72);
  const sunDir = new THREE.Vector3(...SUN).normalize();
  const waterNormals = waterNormalTexture(THREE);
  let water;
  let waterUniforms = null;
  if (Reflector) {
    water = new Reflector(lakeGeo, {
      textureWidth: 1024,
      textureHeight: 1024,
      clipBias: 0.003,
      multisample: 0,
      shader: lakeShader(THREE, sunDir)
    });
    waterUniforms = water.material.uniforms;
    waterUniforms.tNormal.value = waterNormals;
    waterUniforms.uCenter.value.set(LAKE.x, LAKE.z);
    waterUniforms.uRadius.value = LAKE.r + 9;
    water.material.transparent = true;
  } else {
    water = new THREE.Mesh(
      lakeGeo,
      new THREE.MeshPhysicalMaterial({ color: 0x1f8f94, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, normalMap: waterNormals, normalScale: new THREE.Vector2(0.15, 0.15), transparent: true, opacity: 0.88 })
    );
  }
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, WATER_Y, LAKE.z);
  water.name = 'ground';
  group.add(water);

  // ── Spruces (instanced): tall, narrow, drooping tiers ────────────────────
  // Each tier is a drooping skirt of branches; the needle texture's ragged
  // branch tips (alpha) break up every edge.
  const tiers = [];
  const TIERS = 10;
  const tierRand = mulberry(3);
  for (let t = 0; t < TIERS; t++) {
    const f = t / (TIERS - 1);
    const r = 1.6 * (1 - f * 0.84) * (0.9 + tierRand() * 0.2);
    const h = 2.0 - f * 0.8;
    const g = new THREE.ConeGeometry(r, h, 14, 3, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        const k = 0.85 + tierRand() * 0.3;
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * k);
        p.setY(i, y - tierRand() * 0.3 * (-y / h * 2));
      }
    }
    g.rotateY(tierRand() * Math.PI * 2);
    g.translate(0, 1.5 + f * 7.6 + h / 2, 0);
    tiers.push(g.toNonIndexed());
  }
  const tip = new THREE.ConeGeometry(0.22, 1.4, 6, 1, true).toNonIndexed();
  tip.translate(0, 10.3, 0);
  tiers.push(tip);
  const foliage = mergeNonIndexed(THREE, tiers, true);
  foliage.computeVertexNormals();
  {
    // Shade: darker towards the trunk and low down (needles in shadow).
    const p = foliage.attributes.position;
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const r = Math.hypot(p.getX(i), p.getZ(i));
      const v = 0.45 + Math.min(0.55, r * 0.32 + y * 0.025);
      cols[i * 3] = cols[i * 3 + 1] = cols[i * 3 + 2] = v;
    }
    foliage.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  const needles = needleTexture(THREE);
  const trunk = new THREE.CylinderGeometry(0.12, 0.26, 9.5, 7);
  trunk.translate(0, 4.75, 0);

  const treeData = [];
  const want = lowPower ? 360 : 720;
  let guard = 0;
  while (treeData.length < want && guard++ < 24000) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * 220;
    const x = CENTER.x + Math.cos(a) * rr;
    const z = CENTER.z + Math.sin(a) * rr;
    const { d, i } = trailInfo(x, z);
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 7) continue;
    if (blocked(x, z, 2)) continue;
    // The camera walks on the trail's right-hand side: keep that side open.
    const pa = samples[Math.max(0, i - 1)];
    const pb = samples[Math.min(samples.length - 1, i + 1)];
    const side = (pb.x - pa.x) * (z - pa.z) - (pb.z - pa.z) * (x - pa.x); // >0: right of travel
    if (d < (side > 0 ? 13 : 6.5)) continue;
    // Keep each stop's view open: a corridor towards the mountains.
    if (inView(x, z) && rand() < 0.88) continue;
    // Clusters, like real stands of spruce, with open meadow between.
    if (fbm(x * 0.03 + 4, z * 0.03, 2) < 0.48 && rand() < 0.8) continue;
    const y = height(x, z);
    if (y > 60) continue;
    const s = 0.75 + rand() * 0.85;
    treeData.push({ x, z, y: y - 0.2, s, sy: s * (0.9 + rand() * 0.35), r: rand() * Math.PI * 2, shake: -1 });
  }
  const foliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: needles, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide });
  const foliageMesh = new THREE.InstancedMesh(foliage, foliageMat, treeData.length);
  const trunkMesh = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x4a3a2e, roughness: 0.95 }), treeData.length);
  foliageMesh.castShadow = true;
  trunkMesh.castShadow = true;
  foliageMesh.receiveShadow = true;
  foliageMesh.name = 'trees';
  const dummy = new THREE.Object3D();
  function placeTree(i, sway = 0, swayDir = 0) {
    const t = treeData[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(Math.cos(swayDir) * sway, t.r, Math.sin(swayDir) * sway);
    dummy.scale.set(t.s, t.sy, t.s);
    dummy.updateMatrix();
    foliageMesh.setMatrixAt(i, dummy.matrix);
    trunkMesh.setMatrixAt(i, dummy.matrix);
  }
  treeData.forEach((_, i) => {
    placeTree(i);
    // No two spruces quite the same green.
    const v = rand();
    tmp.setRGB(0.82 + v * 0.3, 0.86 + rand() * 0.24, 0.8 + rand() * 0.2);
    foliageMesh.setColorAt(i, tmp);
  });
  group.add(foliageMesh, trunkMesh);

  // Forests on the valley walls: many small spruces, thinning upwards.
  {
    const farTrees = [];
    let tries = 0;
    const count = lowPower ? 2600 : 7000;
    while (farTrees.length < count && tries++ < 60000) {
      const x = CENTER.x + (rand() - 0.5) * 1700;
      const z = CENTER.z + (rand() - 0.5) * 1900;
      const r = Math.hypot(x - CENTER.x, z - CENTER.z);
      if (r < 150) continue;
      if (fbm(x * 0.009, z * 0.009, 3) < 0.42) continue;
      const y = heightAt(x, z, 999);
      if (y < 10 || y > 150 + (hash(x, z) - 0.5) * 30) continue;
      if (y > 110 && rand() < 0.6) continue; // the tree line thins out
      const up = 1 / Math.hypot(heightAt(x + 4, z, 999) - y, 4, heightAt(x, z + 4, 999) - y) * 4;
      if (up < 0.74) continue;
      farTrees.push([x, y - 0.6, z, 0.75 + rand() * 0.45]);
    }
    // A narrow spruce silhouette: three stacked skirts.
    const parts = [[1.7, 5, 3.6], [1.25, 4.6, 6.6], [0.8, 4.4, 9.6]].map(([r, h, y]) => {
      const c = new THREE.ConeGeometry(r, h, 7).toNonIndexed();
      c.translate(0, y, 0);
      return c;
    });
    const farGeo = mergeNonIndexed(THREE, parts);
    farGeo.computeVertexNormals();
    const farMesh = new THREE.InstancedMesh(farGeo, new THREE.MeshStandardMaterial({ color: 0x2a4630, roughness: 1 }), farTrees.length);
    farTrees.forEach(([x, y, z, s], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, hash(z, x) * 6.3, 0);
      dummy.scale.set(s, s * (0.9 + hash(x, z) * 0.5), s);
      dummy.updateMatrix();
      farMesh.setMatrixAt(i, dummy.matrix);
      const v = hash(x * 0.3, z * 0.3);
      tmp.setRGB(0.8 + v * 0.35, 0.85 + v * 0.25, 0.8 + hash(z, x * 2) * 0.2);
      farMesh.setColorAt(i, tmp);
    });
    group.add(farMesh);
  }

  // ── Meadow grass and wildflowers (instanced, swaying) ─────────────────────
  const wind = { value: 0 };
  function swaying(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uWind = wind;
      shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float bend = max(position.y, 0.0);
         vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float w = sin(uWind * 1.7 + wp.x * 0.35 + wp.z * 0.21) * 0.5 + sin(uWind * 3.1 + wp.x * 0.9) * 0.18;
         transformed.x += w * bend * bend * 0.22;
         transformed.z += w * bend * bend * 0.12;`
      );
    };
    return material;
  }
  // A grass clump: crossed, tapering blades with darker roots.
  const blade = new THREE.BufferGeometry();
  {
    const verts = [];
    const cols = [];
    const root = new THREE.Color(0x24341a);
    const tipC = new THREE.Color(0x7a8a49);
    const br = mulberry(5);
    for (let k = 0; k < 11; k++) {
      const a = br() * Math.PI;
      const ox = (br() - 0.5) * 0.4;
      const oz = (br() - 0.5) * 0.4;
      const h = 0.4 + br() * 0.6;
      const w = 0.032;
      const lean = (br() - 0.5) * 0.35;
      const cx = Math.cos(a) * w;
      const cz = Math.sin(a) * w;
      verts.push(ox - cx, 0, oz - cz, ox + cx, 0, oz + cz, ox + lean, h, oz + lean * 0.5);
      root.toArray(cols, cols.length);
      root.toArray(cols, cols.length);
      tipC.toArray(cols, cols.length);
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    blade.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    // Up-facing normals: the meadow is lit like the ground it grows from.
    const nrm = new Float32Array(verts.length);
    for (let i = 0; i < nrm.length; i += 3) {
      nrm[i] = (br() - 0.5) * 0.4;
      nrm[i + 1] = 1;
      nrm[i + 2] = (br() - 0.5) * 0.4;
    }
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  }
  const GRASS_N = lowPower ? 7000 : 16000;
  const grassMesh = new THREE.InstancedMesh(blade, swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })), GRASS_N);
  const FLOWER_N = lowPower ? 900 : 2400;
  const flowerGeo = new THREE.IcosahedronGeometry(0.055, 0);
  flowerGeo.translate(0, 0.42, 0);
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, swaying(new THREE.MeshStandardMaterial({ roughness: 0.6 })), FLOWER_N);
  {
    let gi = 0;
    let fi = 0;
    const white = new THREE.Color(0xf3f1ea);
    const yellow = new THREE.Color(0xe8c233);
    const blue = new THREE.Color(0x5f7fd6);
    const pink = new THREE.Color(0xd98a9a);
    const lush = new THREE.Color(0.84, 0.98, 0.8);
    const dry = new THREE.Color(1.12, 1.0, 0.64);
    let tries = 0;
    while ((gi < GRASS_N || fi < FLOWER_N) && tries++ < 240000) {
      // Mostly near the trail, where the camera can see it.
      const t = rand();
      const p = samples[Math.floor(t * (samples.length - 1))];
      const off = (rand() - 0.5) * 2 * (3 + rand() * 32);
      const ang = rand() * Math.PI * 2;
      const x = p.x + Math.cos(ang) * off;
      const z = p.z + Math.sin(ang) * off;
      const { d } = trailInfo(x, z);
      if (d < 2.1) continue;
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 6) continue;
      if (blocked(x, z, 0.5, true) || (tulips && inField(x, z, -0.5))) continue;
      const y = height(x, z);
      if (gi < GRASS_N) {
        const s = (0.7 + rand() * 0.8) * smooth(2.1, 4, d);
        dummy.position.set(x, y - 0.02, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.8 + rand() * 0.6), s);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(gi, dummy.matrix);
        // Fresh and drier patches, following the meadow below.
        tmp.copy(lush).lerp(dry, smooth(0.45, 0.75, fbm(x * 0.07 + 2, z * 0.07, 3)) * 0.8);
        grassMesh.setColorAt(gi, tmp);
        gi++;
      }
      if (fi < FLOWER_N && rand() < 0.2) {
        const s = 0.8 + rand() * 0.7;
        dummy.position.set(x + (rand() - 0.5) * 0.4, y, z + (rand() - 0.5) * 0.4);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s, s * (0.8 + rand() * 0.8), s);
        dummy.updateMatrix();
        flowerMesh.setMatrixAt(fi, dummy.matrix);
        const r = rand();
        flowerMesh.setColorAt(fi, r < 0.5 ? white : r < 0.8 ? yellow : r < 0.93 ? blue : pink);
        fi++;
      }
    }
    grassMesh.count = gi;
    flowerMesh.count = fi;
  }
  grassMesh.receiveShadow = true;
  group.add(grassMesh, flowerMesh);

  // ── Tulip field: rows in coloured bands, swaying with the meadow ─────────
  if (tulips) {
    const stemParts = [new THREE.CylinderGeometry(0.018, 0.024, 0.74, 5, 1, true).translate(0, 0.37, 0).toNonIndexed()];
    // Two broad leaves at the foot of each stem.
    [0, 2.6].forEach((a) => {
      const leaf = new THREE.BufferGeometry();
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const pts = [[-0.05, 0, 0], [0.05, 0, 0], [0.02, 0.42, 0.12], [-0.05, 0, 0], [0.02, 0.42, 0.12], [-0.03, 0.3, 0.09]];
      leaf.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, y, z]) => [x * c + z * sn, y, -x * sn + z * c]), 3));
      stemParts.push(leaf);
    });
    const stemGeo = mergeNonIndexed(THREE, stemParts);
    stemGeo.computeVertexNormals();
    const cup = new THREE.LatheGeometry([[0, 0], [0.045, 0.008], [0.078, 0.05], [0.086, 0.11], [0.074, 0.17], [0.058, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 9);
    cup.translate(0, 0.72, 0);
    const cols = [0xc8283a, 0xe0647f, 0xf1ece4, 0x9e1a2c, 0xe98aa0].map((c) => new THREE.Color(c));
    const spots = [];
    const step = lowPower ? 0.46 : 0.32;
    const cr = Math.cos(tulips.rot || 0);
    const sr = Math.sin(tulips.rot || 0);
    for (let lz = -tulips.d / 2 + 0.4, row = 0; lz < tulips.d / 2 - 0.3; lz += 0.56, row++) {
      const band = cols[Math.floor((row / 4 + Math.floor(row / 9)) % cols.length)];
      for (let lx = -tulips.w / 2 + 0.3; lx < tulips.w / 2 - 0.3; lx += step) {
        const jx = lx + (rand() - 0.5) * 0.12;
        const jz = lz + (rand() - 0.5) * 0.1;
        // Ragged ends to the rows.
        if (Math.abs(jx) > tulips.w / 2 - 1.2 && rand() < 0.45) continue;
        spots.push([tulips.x + jx * cr + jz * sr, tulips.z - jx * sr + jz * cr, rand() < 0.06 ? cols[Math.floor(rand() * cols.length)] : band]);
      }
    }
    const stemMesh = new THREE.InstancedMesh(stemGeo, swaying(new THREE.MeshStandardMaterial({ color: 0x4f7a34, roughness: 0.8, side: THREE.DoubleSide })), spots.length);
    const headMesh = new THREE.InstancedMesh(cup, swaying(new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide })), spots.length);
    spots.forEach(([x, z, c], i) => {
      const sc = 0.9 + rand() * 0.35;
      dummy.position.set(x, height(x, z) - 0.02, z);
      dummy.rotation.set((rand() - 0.5) * 0.12, rand() * 6.3, (rand() - 0.5) * 0.12);
      dummy.scale.set(sc, sc * (0.9 + rand() * 0.25), sc);
      dummy.updateMatrix();
      stemMesh.setMatrixAt(i, dummy.matrix);
      headMesh.setMatrixAt(i, dummy.matrix);
      tmp.copy(c).multiplyScalar(0.88 + rand() * 0.2);
      headMesh.setColorAt(i, tmp);
    });
    headMesh.castShadow = !lowPower;
    group.add(stemMesh, headMesh);
  }

  // ── Stones lining the trail, boulders in the meadow and on the shore ─────
  const stoneGeo = new THREE.IcosahedronGeometry(1, 3);
  {
    const p = stoneGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 0.78 + vnoise(v.x * 2 + 5, v.y * 2 + v.z * 2) * 0.32 + vnoise(v.x * 5, v.z * 5 + v.y) * 0.1;
      p.setXYZ(i, v.x * k, v.y * k * 0.72, v.z * k);
    }
    stoneGeo.computeVertexNormals();
  }
  const stones = [];
  for (let u = 0.01; u < 0.99; u += 0.0075) {
    const pt = flat.getPointAt(u);
    const tn = flat.getTangentAt(u);
    [-1, 1].forEach((sd) => {
      if (rand() < 0.35) return;
      const off = 2.0 + rand() * 0.6;
      const x = pt.x + tn.z * sd * off;
      const z = pt.z - tn.x * sd * off;
      if (blocked(x, z, 0.5)) return;
      const s = 0.18 + rand() * 0.3;
      stones.push([x, z, s, s * (0.7 + rand() * 0.5)]);
    });
  }
  for (let k = 0; k < 60; k++) {
    const x = CENTER.x + (rand() - 0.5) * 170;
    const z = CENTER.z + (rand() - 0.5) * 170;
    if (trailInfo(x, z).d < 4 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3) continue;
    if (blocked(x, z, 2.5)) continue;
    const s = 0.5 + rand() * 1.9;
    stones.push([x, z, s, s * 0.8]);
  }
  for (let k = 0; k < 26; k++) {
    const a = rand() * Math.PI * 2;
    const rr = LAKE.r + 2 + rand() * 5;
    const s = 0.3 + rand() * 1.1;
    const sx = LAKE.x + Math.cos(a) * rr;
    const sz = LAKE.z + Math.sin(a) * rr;
    if (blocked(sx, sz, 1)) continue;
    stones.push([sx, sz, s, s * 0.7]);
  }
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, map: T.rock, normalMap: T.rockN });
  stoneMat.onBeforeCompile = (shader) => {
    // Grey granite: take the texture's detail, not its warm colour.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       float sl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
       diffuseColor.rgb = mix(vec3(sl), diffuseColor.rgb, 0.18) * 2.6;`
    );
  };
  const stoneMesh = new THREE.InstancedMesh(stoneGeo, stoneMat, stones.length);
  stones.forEach(([x, z, s, sy], i) => {
    dummy.position.set(x, height(x, z) + sy * 0.22, z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(s * (1 + rand() * 0.4), sy, s);
    dummy.updateMatrix();
    stoneMesh.setMatrixAt(i, dummy.matrix);
    tmp.setHSL(0.09, 0.05, 0.75 + rand() * 0.17);
    stoneMesh.setColorAt(i, tmp);
  });
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);

  // What Aya cannot walk through: trunks near the valley floor and boulders.
  const colliders = [];
  treeData.forEach((t) => {
    if (Math.hypot(t.x - CENTER.x, t.z - CENTER.z) < 130) colliders.push({ x: t.x, z: t.z, r: 0.55 * t.s });
  });
  stones.forEach(([x, z, sc]) => {
    if (sc > 0.42) colliders.push({ x, z, r: sc * 1.05 });
  });

  // ── Signposts at each stop (on the far side of the trail) ────────────────
  const woodMat = new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.85 });
  stopAt.forEach((u, k) => {
    if (!labels[k]) return;
    const p = curve.getPointAt(u / length);
    const t = curve.getTangentAt(u / length);
    const left = new THREE.Vector3(t.z, 0, -t.x).normalize();
    const at = p.clone().addScaledVector(left, 2.9).addScaledVector(t, 1.4);
    at.y = height(at.x, at.z);
    const sign = new THREE.Group();
    sign.position.copy(at);
    sign.rotation.y = Math.atan2(-left.x, -left.z) + 0.35;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.6, 8), woodMat);
    post.position.y = 1.3;
    post.castShadow = true;
    sign.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.62, 0.08), woodMat);
    board.position.set(0, 2.2, 0.1);
    board.castShadow = true;
    sign.add(board);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.5), new THREE.MeshStandardMaterial({ map: labelTexture(THREE, labels[k]), roughness: 0.8 }));
    plate.position.set(0, 2.2, 0.145);
    sign.add(plate);
    group.add(sign);
  });

  // ── Sky: a photographed summer sky (procedural until it arrives) ─────────
  const HORIZON = new THREE.Color().setRGB(188 / 255, 193 / 255, 205 / 255, THREE.SRGBColorSpace);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      top: { value: new THREE.Color(0x2a5aa8) },
      mid: { value: new THREE.Color(0x5b8fd0) },
      horizon: { value: HORIZON.clone() },
      sunDir: { value: sunDir },
      tSky: { value: null },
      uHas: { value: 0 },
      uNight: { value: 0 },
      uTime: { value: 0 }
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir;
      uniform sampler2D tSky; uniform float uHas; uniform float uNight; uniform float uTime;
      varying vec3 vDir;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float n3(vec3 p) {
        vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      // A midnight-blue sky: stars, and a faint Milky Way across it.
      vec3 nightSky(vec3 d, float h) {
        vec3 n = mix(vec3(0.016, 0.028, 0.07), vec3(0.004, 0.008, 0.026), smoothstep(0.0, 0.7, h));
        n += vec3(0.04, 0.065, 0.13) * (1.0 - smoothstep(0.0, 0.3, h));
        vec3 axis = normalize(vec3(0.42, 0.5, -0.76));
        float band = 1.0 - abs(dot(d, axis));
        float mw = smoothstep(0.8, 1.0, band);
        float cl = n3(d * 7.0) * 0.6 + n3(d * 19.0) * 0.4;
        n += vec3(0.13, 0.15, 0.24) * mw * cl;
        n += vec3(0.16, 0.06, 0.07) * mw * mw * cl * cl * 0.35;
        vec3 g = d * 260.0;
        vec3 id = floor(g);
        vec3 f = fract(g) - 0.5;
        float r = h3(id);
        vec3 o = (vec3(h3(id + 1.3), h3(id + 2.1), h3(id + 3.7)) - 0.5) * 0.5;
        float star = step(0.991 - mw * 0.012, r) * smoothstep(0.2, 0.0, length(f - o));
        float tw = 0.75 + 0.25 * sin(uTime * (1.5 + r * 3.0) + r * 40.0);
        n += vec3(0.85, 0.9, 1.0) * star * (0.6 + 2.2 * fract(r * 37.0)) * tw * smoothstep(0.0, 0.06, d.y);
        return n;
      }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.14, h));
        c = mix(c, top, smoothstep(0.14, 0.7, h));
        float s = max(dot(d, sunDir), 0.0);
        c += vec3(1.0, 0.96, 0.88) * (pow(s, 900.0) * 2.0 + pow(s, 18.0) * 0.18);
        if (uHas > 0.5) {
          float u = atan(d.z, d.x) * 0.15915494 + 0.5;
          float v = asin(h) * 0.63661977;
          c = texture2D(tSky, vec2(u, max(v, 0.003))).rgb;
        }
        vec3 hz = horizon;
        if (uNight > 0.001) {
          c = mix(c, nightSky(d, h), uNight);
          hz = mix(horizon, vec3(0.03, 0.05, 0.1), uNight);
        }
        c = mix(c, hz, smoothstep(0.015, -0.03, d.y));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), skyMat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  pending.push(new Promise((resolve) => {
    loader.load(asset('sky_4k.jpg'), (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.wrapS = THREE.RepeatWrapping;
      skyMat.uniforms.tSky.value = t;
      skyMat.uniforms.uHas.value = 1;
      resolve();
    }, undefined, resolve);
  }));

  // Aerial haze: distant ridges fade into the pale horizon.
  const fog = new THREE.FogExp2(0xbcc4d2, 0.00085);

  // Lighting from the sky photo; until then, from the procedural sky.
  function setupSky(scene, renderer) {
    scene.fog = fog;
    // Match the haze, once tone-mapped, to the sky's horizon.
    fog.color.copy(untonemap(THREE, HORIZON, renderer.toneMappingExposure));
    const pmrem = new THREE.PMREMGenerator(renderer);
    const skyOnly = new THREE.Scene();
    skyOnly.add(new THREE.Mesh(sky.geometry, skyMat.clone()));
    scene.environment = pmrem.fromScene(skyOnly, 0.03, 0.1, 4000).texture;
    scene.environmentIntensity = 0.3;
    return new Promise((resolve) => {
      new RGBELoader().load(asset('sky_1k.hdr'), (hdr) => {
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        const env = pmrem.fromEquirectangular(hdr).texture;
        scene.environment = env;
        scene.environmentIntensity = 0.55;
        hdr.dispose();
        pmrem.dispose();
        resolve(true);
      }, undefined, () => {
        pmrem.dispose();
        resolve(false);
      });
    });
  }

  // Everything the first frame should not be without (capped, never blocks).
  const ready = Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 9000))]);

  // ── Puffs (clicks): petals and dust; shaken trees drop needles ───────────
  const PUFF = 46;
  const puffs = [];
  const dotTex = dotTexture(THREE);
  function puff(point, color = 0xf3efe2, spread = 1) {
    const pos = new Float32Array(PUFF * 3);
    const vel = [];
    for (let i = 0; i < PUFF; i++) {
      pos[i * 3] = point.x;
      pos[i * 3 + 1] = point.y + 0.15;
      pos[i * 3 + 2] = point.z;
      const a = Math.random() * Math.PI * 2;
      const s = (0.5 + Math.random() * 1.8) * spread;
      vel.push(Math.cos(a) * s, 1.4 + Math.random() * 2.6 * spread, Math.sin(a) * s);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.16, transparent: true, depthWrite: false, map: dotTex }));
    pts.frustumCulled = false;
    group.add(pts);
    puffs.push({ pts, vel, life: 0 });
  }

  function shakeTree(id) {
    const t = treeData[id];
    if (!t) return;
    t.shake = 0;
    t.dir = Math.random() * Math.PI * 2;
    puff(new THREE.Vector3(t.x, t.y + 6 * t.sy, t.z), 0x6f8f4a, 1.4);
  }

  let time = 0;
  function update(dt, camera, still) {
    time += still ? 0 : dt;
    wind.value = time;
    skyMat.uniforms.uTime.value = time;
    sky.position.copy(camera.position);
    if (waterUniforms) waterUniforms.uTime.value = time;

    let changed = false;
    treeData.forEach((t, i) => {
      if (t.shake < 0) return;
      t.shake += dt;
      const sway = Math.sin(t.shake * 12) * 0.07 * Math.exp(-t.shake * 2.6);
      placeTree(i, sway, t.dir);
      if (t.shake > 1.8) {
        t.shake = -1;
        placeTree(i);
      }
      changed = true;
    });
    if (changed) {
      foliageMesh.instanceMatrix.needsUpdate = true;
      trunkMesh.instanceMatrix.needsUpdate = true;
    }

    for (let k = puffs.length - 1; k >= 0; k--) {
      const f = puffs[k];
      f.life += dt;
      const p = f.pts.geometry.attributes.position;
      for (let i = 0; i < PUFF; i++) {
        f.vel[i * 3 + 1] -= 5 * dt;
        p.setXYZ(i, p.getX(i) + f.vel[i * 3] * dt, p.getY(i) + f.vel[i * 3 + 1] * dt, p.getZ(i) + f.vel[i * 3 + 2] * dt);
      }
      p.needsUpdate = true;
      f.pts.material.opacity = Math.max(0, 1 - f.life / 1.4);
      if (f.life > 1.4) {
        group.remove(f.pts);
        f.pts.geometry.dispose();
        f.pts.material.dispose();
        puffs.splice(k, 1);
      }
    }
    return true; // grass and water move: keep animating while the room is open
  }

  const setNight = (v) => {
    skyMat.uniforms.uNight.value = v;
  };
  return {
    group, sky, sunDir, fog, ready, setupSky, curve, length, stopAt, height, trailInfo, samples, flat,
    trees: foliageMesh, colliders, update, puff, shakeTree, setNight, WATER_Y, LAKE, CENTER
  };
}

// ── Terrain material: photo textures blended by slope, height and trail ────
// Meadow and trail are projected from above; granite is tri-planar so cliffs
// do not smear. Each sampled twice at different scales to hide tiling.
function terrainMaterial(THREE, T, far, lite) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const uniforms = {
    tRock: { value: T.rock }, tRockN: { value: T.rockN },
    tGrass: { value: T.grass }, tGrassN: { value: T.grassN },
    tTrail: { value: T.trail }, tTrailN: { value: T.trailN },
    uRockScale: { value: far ? 95 : 11 },
    uGrassScale: { value: far ? 26 : 5.5 },
    uTrailScale: { value: 4.2 },
    uGranite: { value: new THREE.Color(0x787571) }
  };
  mat.defines = { ...(far ? { TERRAIN_FAR: '' } : {}), ...(lite ? { TERRAIN_LITE: '' } : {}) };
  mat.customProgramCacheKey = () => `terrain-${far ? 'far' : 'near'}-${lite ? 'lite' : 'full'}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMix;
        varying vec4 vMix;
        varying vec3 vWPos;
        varying vec3 vWNrm;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMix = aMix;
        vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vWNrm = normalize(mat3(modelMatrix) * normal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tRock; uniform sampler2D tRockN;
        uniform sampler2D tGrass; uniform sampler2D tGrassN;
        uniform sampler2D tTrail; uniform sampler2D tTrailN;
        uniform float uRockScale; uniform float uGrassScale; uniform float uTrailScale;
        uniform vec3 uGranite;
        varying vec4 vMix;
        varying vec3 vWPos;
        varying vec3 vWNrm;
        float lumOf(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        vec3 triTex(sampler2D t, vec3 p, vec3 w) {
          return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z;
        }
        // Tri-planar normal (whiteout blend), in world space.
        vec3 triNormal(sampler2D t, vec3 p, vec3 w, vec3 n, float k) {
          vec3 tx = texture2D(t, p.zy).xyz * 2.0 - 1.0;
          vec3 ty = texture2D(t, p.xz).xyz * 2.0 - 1.0;
          vec3 tz = texture2D(t, p.xy).xyz * 2.0 - 1.0;
          tx.xy *= k; ty.xy *= k; tz.xy *= k;
          tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x);
          ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y);
          tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
          return normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z);
        }
        vec3 topNormal(sampler2D t, vec2 uv, vec3 n, float k) {
          vec3 tn = texture2D(t, uv).xyz * 2.0 - 1.0;
          return normalize(n + vec3(tn.x, 0.0, -tn.y) * k);
        }`)
      .replace('#include <color_fragment>', `
        vec3 wn = normalize(vWNrm);
        vec3 bw = pow(abs(wn), vec3(4.0));
        bw /= (bw.x + bw.y + bw.z);
        // Granite: the photo's detail, in grey granite tones.
        vec3 rp = vWPos / uRockScale;
        vec3 rockT = triTex(tRock, rp, bw);
        #ifndef TERRAIN_LITE
          rockT = mix(rockT, triTex(tRock, rp * 4.3, bw), 0.45);
        #endif
        float rockL = lumOf(rockT) / 0.16;
        vec3 rockC = uGranite * mix(vec3(rockL), rockT / 0.16, 0.12);
        #ifdef TERRAIN_FAR
          // Large streaks and bands across the faces.
          rockC *= mix(0.72, 1.22, clamp(lumOf(triTex(tRock, vWPos / (uRockScale * 7.0), bw)) / 0.16 - 0.4, 0.0, 1.0));
        #endif
        // Meadow: vertex colour carries the greens, the photo the texture.
        vec3 grassT = texture2D(tGrass, vWPos.xz / uGrassScale).rgb;
        #ifndef TERRAIN_LITE
          grassT = mix(grassT, texture2D(tGrass, vWPos.xz / (uGrassScale * 3.7)).rgb, 0.5);
        #endif
        float grassL = lumOf(grassT) / 0.126;
        vec3 groundC = vColor * mix(vec3(grassL), grassT / 0.126 * vec3(0.82, 1.0, 2.4), 0.22);
        // Broad mottling so meadows never read as one flat sheet.
        float mottle = lumOf(texture2D(tGrass, vWPos.xz / (uGrassScale * 16.0)).rgb) / 0.126;
        groundC *= mix(0.78, 1.12, clamp(mottle - 0.5, 0.0, 1.0));
        // Trail: the photo as it is (dirt, gravel, stones).
        vec3 trailT = texture2D(tTrail, vWPos.xz / uTrailScale).rgb;
        float trailL = lumOf(trailT) / 0.234;
        vec3 trailC = mix(vec3(lumOf(trailT)), trailT, 0.8) * 1.05;
        // Blend, with a little texture-driven break-up at the edges.
        float wRock = clamp((vMix.x - 0.5) * 2.2 + (rockL - 1.0) * 0.5 + 0.5, 0.0, 1.0);
        float wTrail = clamp((vMix.y - 0.5) * 2.6 + (trailL - 1.0) * 0.8 + 0.5, 0.0, 1.0);
        float wSnow = clamp((vMix.z - 0.5) * 3.0 + (rockL - 1.0) * 0.4 + 0.5, 0.0, 1.0);
        vec3 albedo = mix(groundC, rockC, wRock);
        albedo = mix(albedo, trailC, wTrail);
        albedo = mix(albedo, vec3(0.86, 0.89, 0.93) * mix(0.9, 1.03, clamp(rockL, 0.0, 1.0)), wSnow);
        diffuseColor.rgb = albedo * vMix.w;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(mix(0.96, 0.86, wRock), 0.92, wTrail), 0.55, wSnow);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifndef TERRAIN_LITE
          vec3 nG = topNormal(tGrassN, vWPos.xz / uGrassScale, wn, 0.55);
          vec3 nR = triNormal(tRockN, rp, bw, wn, 1.1);
          vec3 nT = topNormal(tTrailN, vWPos.xz / uTrailScale, wn, 1.0);
          vec3 nW = normalize(mix(mix(nG, nR, wRock), nT, wTrail));
          nW = normalize(mix(nW, wn, wSnow * 0.7));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        #endif`);
  };
  return mat;
}

// The lake: reflection (distorted by ripples) over clear turquoise water,
// mostly mirror at a glance, see-through near the shore.
function lakeShader(THREE, sunDir) {
  return {
    name: 'AlpineLake',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      tNormal: { value: null },
      uTime: { value: 0 },
      uSun: { value: sunDir },
      uDeep: { value: new THREE.Color(0x0a4a55) },
      uShallow: { value: new THREE.Color(0x3fb3ad) },
      uCenter: { value: new THREE.Vector2() },
      uRadius: { value: 30 }
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vW;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform sampler2D tNormal;
      uniform float uTime; uniform vec3 uSun; uniform vec3 uDeep; uniform vec3 uShallow;
      uniform vec2 uCenter; uniform float uRadius;
      varying vec4 vUv;
      varying vec3 vW;
      void main() {
        vec2 p = vW.xz;
        vec2 n1 = texture2D(tNormal, p * 0.05 + vec2(uTime * 0.011, uTime * 0.007)).xy * 2.0 - 1.0;
        vec2 n2 = texture2D(tNormal, p * 0.13 - vec2(uTime * 0.009, -uTime * 0.013)).xy * 2.0 - 1.0;
        vec2 nxy = (n1 + n2) * 0.5;
        vec3 N = normalize(vec3(nxy.x * 0.22, 1.0, nxy.y * 0.22));
        vec3 V = normalize(cameraPosition - vW);
        float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
        vec4 uv = vUv;
        uv.xy += nxy * 0.035 * uv.w;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        float r = length(p - uCenter) / uRadius;
        float shallow = smoothstep(0.5, 0.97, r);
        vec3 body = mix(uDeep, uShallow, shallow);
        float k = clamp(fres + 0.08, 0.0, 1.0);
        vec3 col = mix(body, refl, k);
        vec3 H = normalize(uSun + V);
        col += vec3(1.0, 0.95, 0.85) * pow(max(dot(N, H), 0.0), 600.0) * 4.0;
        float alpha = mix(0.92, 0.5, shallow);
        alpha = mix(alpha, 1.0, k) * smoothstep(1.0, 0.94, r);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  };
}

// The colour that, after the renderer's ACES tone mapping, shows as `display`.
function untonemap(THREE, display, exposure) {
  const rrt = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  const out = new THREE.Color();
  ['r', 'g', 'b'].forEach((ch) => {
    const want = display[ch];
    let lo = 0;
    let hi = 64;
    for (let i = 0; i < 40; i++) {
      const midV = (lo + hi) / 2;
      if (rrt((midV * exposure) / 0.6) < want) lo = midV;
      else hi = midV;
    }
    out[ch] = (lo + hi) / 2;
  });
  return out;
}

// ── Helpers ────────────────────────────────────────────────────────────────
function mergeNonIndexed(THREE, geometries, withUv = false) {
  const total = geometries.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const uv = withUv ? new Float32Array(total * 2) : null;
  let o = 0;
  let ou = 0;
  geometries.forEach((g) => {
    pos.set(g.attributes.position.array, o);
    o += g.attributes.position.array.length;
    if (uv) {
      uv.set(g.attributes.uv.array, ou);
      ou += g.attributes.uv.array.length;
    }
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

// Spruce needles: branches hanging from the top of each tier, drawn as many
// short needle strokes; their uneven tips make a ragged edge (alpha).
function needleTexture(THREE) {
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const r = mulberry(17);
  // A dense, dark core under the upper part of each tier.
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#16261a');
  grad.addColorStop(0.55, '#1b2f1f');
  grad.addColorStop(0.62, 'rgba(27,47,31,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  for (let b = 0; b < 90; b++) {
    const x0 = r() * W;
    const len = H * (0.62 + r() * 0.38);
    const drift = (r() - 0.5) * 18;
    for (let k = 0; k < 70; k++) {
      const t = k / 70;
      const y = t * len;
      const x = x0 + drift * t + (r() - 0.5) * 5;
      const light = 13 + r() * 20 + t * 10;
      g.strokeStyle = `hsl(${100 + r() * 30}, ${26 + r() * 22}%, ${light}%)`;
      g.lineWidth = 1.2 + r() * 1.6;
      const dx = (r() - 0.5) * 16;
      const dy = 5 + r() * 9;
      for (const ox of [0, -W, W]) {
        g.beginPath();
        g.moveTo(x + ox, y);
        g.lineTo(x + ox + dx, y + dy);
        g.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  return tex;
}

// Tileable ripple normals for the lake, made from noise (no download).
function waterNormalTexture(THREE) {
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const img = g.createImageData(N, N);
  const P = 8; // noise period in cells, so the texture tiles
  const tile = (x, y) => {
    // Periodic value noise.
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const h = (a, b) => hash(((a % P) + P) % P, ((b % P) + P) % P);
    const a = h(xi, yi);
    const b = h(xi + 1, yi);
    const cc = h(xi, yi + 1);
    const d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (cc - a) * v + (a - b - cc + d) * u * v;
  };
  const height = (x, y) => tile(x, y) * 0.6 + tile(x * 2 + 0.5, y * 2 + 0.5) * 0.3 * 1 + 0;
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = height((x / N) * P, (y / N) * P);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = H[y * N + ((x + 1) % N)] - H[y * N + ((x - 1 + N) % N)];
      const dy = H[((y + 1) % N) * N + x] - H[((y - 1 + N) % N) * N + x];
      const nx = -dx * 6;
      const ny = -dy * 6;
      const l = Math.hypot(nx, ny, 1);
      const i = (y * N + x) * 4;
      img.data[i] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function labelTexture(THREE, text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 120;
  const g = c.getContext('2d');
  g.fillStyle = '#3f3129';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#f1eadf';
  g.font = '600 46px Geist, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let dot = null;
function dotTexture(THREE) {
  if (dot) return dot;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  dot = new THREE.CanvasTexture(c);
  return dot;
}
