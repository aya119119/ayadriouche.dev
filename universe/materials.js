// Chrome: polished metal reflecting a black studio with a bright sky, a dark
// horizon band, soft grey ground and three softboxes. The reflections are
// what make metal read as chrome, so every chrome object shares this one
// environment.

export function studioEnvironment(THREE, renderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x05060e);

  // Sky fades from a cool silver zenith into ultraviolet, a near-black
  // aubergine horizon band, and an inky blue ground: chrome reads as chrome
  // (bright top, dark band, lit floor) but every reflection carries colour.
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(40, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP;
        void main(){
          float y = vP.y;
          vec3 zenith = vec3(0.93, 0.94, 1.0);
          vec3 violet = vec3(0.42, 0.44, 0.5);
          vec3 sky = mix(violet, zenith, smoothstep(0.08, 0.85, y));
          // A blue wash on one side of the sky, violet on the other.
          sky = mix(sky, vec3(0.55, 0.6, 0.72), smoothstep(0.2, 1.0, -vP.x) * (1.0 - smoothstep(0.5, 0.95, y)) * 0.3);
          vec3 band = vec3(0.04, 0.04, 0.045);
          vec3 ground = mix(vec3(0.02, 0.02, 0.025), vec3(0.16, 0.165, 0.18), smoothstep(-0.03, -0.7, y));
          vec3 c = y > 0.0 ? mix(band, sky, smoothstep(0.0, 0.12, y)) : ground;
          gl_FragColor = vec4(c, 1.0);
        }`
    })
  );
  env.add(dome);

  const box = (w, h, color, intensity, position, rotation) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    env.add(mesh);
  };
  box(14, 4, 0xffffff, 2.6, [0, 9, 0], [Math.PI / 2, 0, 0]); // overhead softbox
  box(2.2, 12, 0xdfe6ff, 2.0, [-9, 2, 2], [0, Math.PI / 2, 0]); // electric-blue strip, left
  box(1.4, 10, 0xffffff, 1.4, [9, 1, -3], [0, -Math.PI / 2, 0]); // ultraviolet strip, right
  box(5, 1.2, 0xe7e8f0, 1.0, [3, 1, -10], [0, 0, 0]); // back kicker
  box(0.5, 0.5, 0xd7f36a, 1.4, [-4, 0.6, -9], [0, 0.3, 0]); // a tiny lime glint

  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(env, 0.01).texture;
  pmrem.dispose();
  env.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  return texture;
}

export function chrome(THREE, { roughness = 0.08, clearcoat = 0.6, normalMap = null, normalScale = 0.3, envMapIntensity = 1, iridescence = 0, tint = 0xeef0f8 } = {}) {
  const material = new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 1,
    roughness,
    clearcoat,
    clearcoatRoughness: 0.06,
    envMapIntensity,
    // A thin-film sheen: subtle rainbow shifts at grazing angles.
    iridescence,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [180, 520]
  });
  if (normalMap) {
    material.normalMap = normalMap;
    material.normalScale.set(normalScale, normalScale);
  }
  return material;
}

// ── Procedural textures ────────────────────────────────────────────────

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function softDot(THREE, size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Soft grey haze for distant atmosphere (no colour, per the palette).
export function haze(THREE, seed, size = 256) {
  const random = seeded(seed);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = size * (0.3 + random() * 0.4);
    const y = size * (0.3 + random() * 0.4);
    // Keep every blob inside the canvas so the sprite has no hard edges.
    const r = Math.min(size * (0.12 + random() * 0.3), x, size - x, y, size - y);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.05 + random() * 0.08;
    g.addColorStop(0, `rgba(205,210,218,${a})`);
    g.addColorStop(1, 'rgba(205,210,218,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Height field → tangent-space normal map.
export function normalsFromHeight(THREE, height, w, h, strength, { wrapX = false } = {}) {
  const data = new Uint8Array(w * h * 4);
  const at = (x, y) => {
    if (wrapX) x = (x + w) % w;
    else x = Math.min(w - 1, Math.max(0, x));
    y = Math.min(h - 1, Math.max(0, y));
    return height[y * w + x];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255; // rows run bottom → top
      data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  texture.needsUpdate = true;
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

// Faint surface relief for the planet: broad swells and soft latitude bands.
export function planetNormalMap(THREE, w = 1024, h = 512) {
  const random = seeded(7);
  const grid = (n) => {
    const g = new Float32Array((n + 1) * (n + 1));
    for (let i = 0; i < g.length; i++) g[i] = random();
    return g;
  };
  const octaves = [[8, 0.55], [16, 0.28], [32, 0.12], [64, 0.05]].map(([n, a]) => ({ n, a, g: grid(n) }));
  const smooth = (t) => t * t * (3 - 2 * t);
  const height = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const lat = (y / h) * Math.PI;
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (const o of octaves) {
        const fx = (x / w) * o.n;
        const fy = (y / h) * o.n * 0.5;
        const x0 = Math.floor(fx) % o.n;
        const y0 = Math.floor(fy);
        const tx = smooth(fx - Math.floor(fx));
        const ty = smooth(fy - y0);
        const x1 = (x0 + 1) % o.n;
        const idx = (xx, yy) => o.g[yy * (o.n + 1) + xx];
        const a = idx(x0, y0) + (idx(x1, y0) - idx(x0, y0)) * tx;
        const b = idx(x0, y0 + 1) + (idx(x1, y0 + 1) - idx(x0, y0 + 1)) * tx;
        v += (a + (b - a) * ty) * o.a;
      }
      v += Math.sin(lat * 14 + v * 3) * 0.06;
      height[y * w + x] = v;
    }
  }
  const texture = normalsFromHeight(THREE, height, w, h, 22, { wrapX: true });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}
