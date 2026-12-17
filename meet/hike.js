// The world for "Meet me": a summer alpine hike, built in code. A dirt trail
// lined with stones winds through a flowered meadow and tall spruces towards a
// turquoise lake, under granite peaks with snowfields and a deep blue sky.
// Signposts mark the stops where Aya talks.
//
// buildHike(THREE, { stops, labels, lowPower }) returns
//   { group, sky, curve, length, stopAt[], height(x, z), trees, update(dt,
//     camera), puff(point), shakeTree(id) }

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

// ── Palette (summer alpine) ────────────────────────────────────────────────
const GRASS = [0x5f8a3a, 0x6f9a42, 0x4f7a32, 0x86a64e, 0x7a9440];
const DIRT = 0x9a8466;
const GRAVEL = 0xb3a893;
const ROCK = 0x8a8c8f;
const ROCK_DARK = 0x5e6266;
const SNOW = 0xf4f7fb;
const FOREST = 0x2c4a2c;
const WATER = 0x2aa3a6;
const WOOD = 0x6b5444;

// The trail, on the ground plane (x, z): trailhead → lake shore.
const TRAIL_POINTS = [
  [0, 46], [7, 34], [-3, 22], [4, 10], [-6, -2], [1, -14], [9, -24], [5, -34], [6, -42]
];
const LAKE = { x: 16, z: -70, r: 22 };
const CENTER = { x: 0, z: -20 };

export function buildHike(THREE, { stops, labels, lowPower = false }) {
  const group = new THREE.Group();
  const rand = mulberry(11);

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
  // Meadow valley floor near the trail, rolling slopes, then a ring of high
  // ridged peaks; a hollow for the lake.
  function heightAt(x, z, d) {
    const base = (fbm(x * 0.016, z * 0.016, 3) - 0.5) * 6;
    const detail = (fbm(x * 0.07 + 10, z * 0.07, 3) - 0.5) * 1.6 * smooth(2.5, 10, d);
    const slopes = Math.pow(smooth(18, 150, d), 1.5) * 14 * (0.55 + fbm(x * 0.01, z * 0.01, 2));
    const r = Math.hypot(x - CENTER.x, z - CENTER.z);
    const peaks = smooth(230, 620, r) * (ridged(x * 0.003 + 3, z * 0.003, 6) * 620 + 60);
    const ld = Math.hypot(x - LAKE.x, z - LAKE.z);
    const lake = smooth(LAKE.r + 9, LAKE.r - 3, ld);
    const h = base + detail + slopes + peaks;
    return h * (1 - lake) + -2.6 * lake;
  }
  const height = (x, z) => heightAt(x, z, trailInfo(x, z).d);
  const WATER_Y = -0.9;

  const curve = new THREE.CatmullRomCurve3(TRAIL_POINTS.map(([x, z]) => new THREE.Vector3(x, height(x, z), z)), false, 'catmullrom', 0.5);
  const length = curve.getLength();
  const stopAt = stops.map((t) => t * length);

  // Ground detail texture: fine grain that breaks up flat colour (multiplied
  // with the vertex colours).
  const grain = grainTexture(THREE);

  // ── Terrain colour ───────────────────────────────────────────────────────
  const tmp = new THREE.Color();
  const grassCols = GRASS.map((c) => new THREE.Color(c));
  const dirt = new THREE.Color(DIRT);
  const gravel = new THREE.Color(GRAVEL);
  const rock = new THREE.Color(ROCK);
  const rockDark = new THREE.Color(ROCK_DARK);
  const snow = new THREE.Color(SNOW);
  const forest = new THREE.Color(FOREST);
  function colourAt(x, y, z, up, d) {
    // Meadow: blend greens with soft patches.
    const n = fbm(x * 0.05, z * 0.05, 3);
    const m = fbm(x * 0.013 + 7, z * 0.013, 2);
    tmp.copy(grassCols[0]).lerp(grassCols[1], smooth(0.35, 0.65, n)).lerp(grassCols[3], smooth(0.55, 0.8, m) * 0.6).lerp(grassCols[2], smooth(0.6, 0.3, m) * 0.5);
    // Dark forest on the lower mountainsides.
    tmp.lerp(forest, smooth(25, 60, y) * smooth(220, 120, y) * smooth(0.55, 0.85, up) * 0.85);
    // Rock where it is steep or high.
    const steep = smooth(0.8, 0.6, up);
    const high = smooth(110, 190, y);
    tmp.lerp(rock.clone().lerp(rockDark, fbm(x * 0.03, z * 0.03, 3)), Math.max(steep, high));
    // Snowfields: high, on gentler faces and in gullies.
    // Snowfields: high up, in gullies and on the gentler ledges.
    const snowLine = 150 + (fbm(x * 0.012, z * 0.012, 3) - 0.5) * 110;
    const patch = smooth(0.42, 0.6, fbm(x * 0.02 + 9, z * 0.02, 4) + up * 0.25);
    tmp.lerp(snow, smooth(snowLine, snowLine + 30, y) * smooth(0.18, 0.45, up) * patch);
    // The trail: packed dirt with a gravel centre and soft verges.
    if (d < 2.8) {
      tmp.lerp(dirt, smooth(2.8, 1.6, d));
      tmp.lerp(gravel, smooth(1.1, 0.2, d) * 0.55 * (0.6 + hash(x * 3, z * 3) * 0.4));
    }
    return tmp;
  }

  function buildTerrain(size, seg, cx, cz, precise, hole) {
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    g.translate(cx, 0, cz);
    const pos = g.attributes.position;
    const dists = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const d = precise ? trailInfo(x, z).d : trailDist(x, z);
      dists[i] = d;
      let y = heightAt(x, z, d);
      if (hole && Math.abs(x - hole.x) < hole.half - 4 && Math.abs(z - hole.z) < hole.half - 4) y -= 8;
      pos.setY(i, y);
    }
    g.computeVertexNormals();
    const nrm = g.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      colourAt(pos.getX(i), pos.getY(i), pos.getZ(i), nrm.getY(i), dists[i]).toArray(cols, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    // UVs for the grain, tiled by world position.
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 9, pos.getZ(i) / 9);
    return g;
  }

  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: grain });
  const NEAR = 260;
  const near = new THREE.Mesh(buildTerrain(NEAR, lowPower ? 150 : 230, CENTER.x, CENTER.z, true), terrainMat);
  near.receiveShadow = true;
  near.name = 'ground';
  group.add(near);
  const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, map: grain });
  const far = new THREE.Mesh(buildTerrain(2200, lowPower ? 170 : 260, CENTER.x, CENTER.z, false, { x: CENTER.x, z: CENTER.z, half: NEAR / 2 }), farMat);
  group.add(far);

  // ── Alpine lake ──────────────────────────────────────────────────────────
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(LAKE.r + 9, 64),
    new THREE.MeshPhysicalMaterial({ color: WATER, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.92 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, WATER_Y, LAKE.z);
  water.name = 'ground';
  group.add(water);

  // ── Spruces (instanced): tall, narrow, drooping tiers ────────────────────
  const tiers = [];
  const TIERS = 7;
  const tierRand = mulberry(3);
  for (let t = 0; t < TIERS; t++) {
    const f = t / (TIERS - 1);
    const r = 1.55 * (1 - f * 0.82);
    const h = 2.3 - f * 0.9;
    const g = new THREE.ConeGeometry(r, h, 11, 2, true);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        // Ragged, drooping skirt.
        const k = 0.8 + tierRand() * 0.4;
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * k);
        p.setY(i, y - tierRand() * 0.25);
      }
    }
    g.translate(0, 1.6 + f * 7.2 + h / 2, 0);
    tiers.push(g.toNonIndexed());
  }
  const tip = new THREE.ConeGeometry(0.18, 1.2, 6).toNonIndexed();
  tip.translate(0, 10.2, 0);
  tiers.push(tip);
  const foliage = mergeNonIndexed(THREE, tiers);
  foliage.computeVertexNormals();
  {
    const p = foliage.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const dark = new THREE.Color(0x1d3a24);
    const mid = new THREE.Color(0x2f5534);
    for (let i = 0; i < p.count; i++) {
      // Darker inside and low, lighter at the tips of each tier.
      const y = p.getY(i);
      const r = Math.hypot(p.getX(i), p.getZ(i));
      tmp.copy(dark).lerp(mid, Math.min(1, r * 0.55 + y * 0.02));
      tmp.toArray(cols, i * 3);
    }
    foliage.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  const trunk = new THREE.CylinderGeometry(0.12, 0.26, 9.5, 7);
  trunk.translate(0, 4.75, 0);

  const treeData = [];
  const want = lowPower ? 320 : 620;
  let guard = 0;
  while (treeData.length < want && guard++ < 20000) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * 210;
    const x = CENTER.x + Math.cos(a) * rr;
    const z = CENTER.z + Math.sin(a) * rr;
    const { d, i } = trailInfo(x, z);
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 7) continue;
    // The camera walks on the trail's right-hand side: keep that side open.
    const pa = samples[Math.max(0, i - 1)];
    const pb = samples[Math.min(samples.length - 1, i + 1)];
    const side = (pb.x - pa.x) * (z - pa.z) - (pb.z - pa.z) * (x - pa.x); // >0: right of travel
    if (d < (side > 0 ? 13 : 6.5)) continue;
    // Clusters, like real stands of spruce, with open meadow between.
    if (fbm(x * 0.03 + 4, z * 0.03, 2) < 0.48 && rand() < 0.8) continue;
    const y = height(x, z);
    if (y > 60) continue;
    const s = 0.8 + rand() * 0.75;
    treeData.push({ x, z, y: y - 0.2, s, sy: s * (0.9 + rand() * 0.35), r: rand() * Math.PI * 2, shake: -1 });
  }
  const foliageMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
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
  treeData.forEach((_, i) => placeTree(i));
  group.add(foliageMesh, trunkMesh);

  // Far forests on the mountainsides: many small, cheap spruces.
  {
    const farTrees = [];
    let tries = 0;
    const count = lowPower ? 900 : 2200;
    while (farTrees.length < count && tries++ < 40000) {
      const a = rand() * Math.PI * 2;
      const rr = 190 + rand() * 330;
      const x = CENTER.x + Math.cos(a) * rr;
      const z = CENTER.z + Math.sin(a) * rr;
      const y = heightAt(x, z, 999);
      if (y < 20 || y > 170) continue;
      if (fbm(x * 0.012, z * 0.012, 2) < 0.45) continue;
      farTrees.push([x, y - 0.5, z, 1.4 + rand() * 1.2]);
    }
    const farGeo = new THREE.ConeGeometry(1.4, 10, 6);
    farGeo.translate(0, 5, 0);
    const farMesh = new THREE.InstancedMesh(farGeo, new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 1 }), farTrees.length);
    farTrees.forEach(([x, y, z, s], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, s * (1 + hash(x, z) * 0.4), s);
      dummy.updateMatrix();
      farMesh.setMatrixAt(i, dummy.matrix);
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
    const root = new THREE.Color(0x3d5f26);
    const tipC = new THREE.Color(0x9cbf5e);
    const br = mulberry(5);
    for (let k = 0; k < 9; k++) {
      const a = br() * Math.PI;
      const ox = (br() - 0.5) * 0.35;
      const oz = (br() - 0.5) * 0.35;
      const h = 0.45 + br() * 0.5;
      const w = 0.045;
      const lean = (br() - 0.5) * 0.3;
      const cx = Math.cos(a) * w;
      const cz = Math.sin(a) * w;
      verts.push(ox - cx, 0, oz - cz, ox + cx, 0, oz + cz, ox + lean, h, oz + lean * 0.5);
      root.toArray(cols, cols.length);
      root.toArray(cols, cols.length);
      tipC.toArray(cols, cols.length);
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    blade.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    blade.computeVertexNormals();
  }
  const GRASS_N = lowPower ? 6000 : 12000;
  const grassMesh = new THREE.InstancedMesh(blade, swaying(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })), GRASS_N);
  const FLOWER_N = lowPower ? 900 : 2200;
  const flowerGeo = new THREE.IcosahedronGeometry(0.06, 0);
  flowerGeo.translate(0, 0.42, 0);
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, swaying(new THREE.MeshStandardMaterial({ roughness: 0.6 })), FLOWER_N);
  {
    let gi = 0;
    let fi = 0;
    const white = new THREE.Color(0xf6f4ee);
    const yellow = new THREE.Color(0xf2cf3a);
    const blue = new THREE.Color(0x6f8fe0);
    let tries = 0;
    while ((gi < GRASS_N || fi < FLOWER_N) && tries++ < 200000) {
      // Mostly near the trail, where the camera can see it.
      const t = rand();
      const p = samples[Math.floor(t * (samples.length - 1))];
      const off = (rand() - 0.5) * 2 * (3 + rand() * 30);
      const ang = rand() * Math.PI * 2;
      const x = p.x + Math.cos(ang) * off;
      const z = p.z + Math.sin(ang) * off;
      const { d } = trailInfo(x, z);
      if (d < 2.2) continue;
      if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 5) continue;
      const y = height(x, z);
      if (gi < GRASS_N) {
        const s = (0.7 + rand() * 0.8) * smooth(2.2, 4, d);
        dummy.position.set(x, y - 0.02, z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.8 + rand() * 0.6), s);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(gi++, dummy.matrix);
      }
      if (fi < FLOWER_N && rand() < 0.22) {
        const s = 0.8 + rand() * 0.7;
        dummy.position.set(x + (rand() - 0.5) * 0.4, y, z + (rand() - 0.5) * 0.4);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s, s * (0.8 + rand() * 0.8), s);
        dummy.updateMatrix();
        flowerMesh.setMatrixAt(fi, dummy.matrix);
        const r = rand();
        flowerMesh.setColorAt(fi, r < 0.55 ? white : r < 0.88 ? yellow : blue);
        fi++;
      }
    }
    grassMesh.count = gi;
    flowerMesh.count = fi;
  }
  grassMesh.receiveShadow = true;
  group.add(grassMesh, flowerMesh);

  // ── Stones lining the trail, and boulders in the meadow ──────────────────
  const stoneGeo = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = stoneGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 0.78 + vnoise(v.x * 2 + 5, v.y * 2 + v.z * 2) * 0.4;
      p.setXYZ(i, v.x * k, v.y * k * 0.75, v.z * k);
    }
    stoneGeo.computeVertexNormals();
  }
  const stones = [];
  for (let u = 0.01; u < 0.99; u += 0.0085) {
    const pt = flat.getPointAt(u);
    const tn = flat.getTangentAt(u);
    [-1, 1].forEach((sd) => {
      if (rand() < 0.35) return;
      const off = 2.1 + rand() * 0.5;
      const x = pt.x + tn.z * sd * off;
      const z = pt.z - tn.x * sd * off;
      const s = 0.22 + rand() * 0.28;
      stones.push([x, z, s, s * (0.7 + rand() * 0.5)]);
    });
  }
  for (let k = 0; k < 40; k++) {
    const x = CENTER.x + (rand() - 0.5) * 160;
    const z = CENTER.z + (rand() - 0.5) * 160;
    if (trailInfo(x, z).d < 4 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3) continue;
    const s = 0.6 + rand() * 1.8;
    stones.push([x, z, s, s * 0.8]);
  }
  const stoneMesh = new THREE.InstancedMesh(stoneGeo, new THREE.MeshStandardMaterial({ color: 0xa3a39f, roughness: 0.9, map: grain }), stones.length);
  stones.forEach(([x, z, s, sy], i) => {
    dummy.position.set(x, height(x, z) + sy * 0.25, z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(s * (1 + rand() * 0.4), sy, s);
    dummy.updateMatrix();
    stoneMesh.setMatrixAt(i, dummy.matrix);
    tmp.setHSL(0.1, 0.04, 0.55 + rand() * 0.18);
    stoneMesh.setColorAt(i, tmp);
  });
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);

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

  // ── Sky: deep alpine blue, paler at the horizon, a bright sun ─────────────
  const sunDir = new THREE.Vector3(-0.55, 0.62, -0.56).normalize();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1800, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: new THREE.Color(0x1b46a0) }, mid: { value: new THREE.Color(0x3f78c9) }, horizon: { value: new THREE.Color(0xb9d2ec) }, sunDir: { value: sunDir } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir;
        varying vec3 vDir;
        void main(){
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.14, h));
          c = mix(c, top, smoothstep(0.14, 0.7, h));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          c += vec3(1.0, 0.96, 0.88) * (pow(s, 900.0) * 2.0 + pow(s, 18.0) * 0.18);
          gl_FragColor = vec4(c, 1.0);
        }`
    })
  );
  sky.renderOrder = -1;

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
    sky.position.copy(camera.position);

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
    return true; // grass sways: keep animating while the room is open
  }

  return { group, sky, sunDir, curve, length, stopAt, height, trees: foliageMesh, update, puff, shakeTree };
}

// ── Helpers ────────────────────────────────────────────────────────────────
function mergeNonIndexed(THREE, geometries) {
  const total = geometries.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  let o = 0;
  geometries.forEach((g) => {
    pos.set(g.attributes.position.array, o);
    o += g.attributes.position.array.length;
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return merged;
}

function grainTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  const r = mulberry(21);
  for (let i = 0; i < 256 * 256; i++) {
    const x = i % 256;
    const y = Math.floor(i / 256);
    const v = 200 + (vnoise(x * 0.06, y * 0.06) - 0.5) * 50 + (r() - 0.5) * 44;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = Math.max(0, Math.min(255, v + 30));
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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
  g.font = '600 46px Sora, Inter, system-ui, sans-serif';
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
