// The atmosphere of the universe: a procedural nebula painted on a distant
// sphere, layered cloud banks at several depths, and orbital light trails.
// Each room has its own light (colours, density); changing room blends the
// whole atmosphere towards it, so every room feels like a different place.

import { seeded } from './materials.js';

// Colours are light, not paint: [deep, glow, highlight, density 0–1].
export const ATMOSPHERES = {
  home: { deep: 0x1a1230, glow: 0x465cff, hi: 0xa78bfa, density: 0.8 },
  about: { deep: 0x21152f, glow: 0x6b4fd6, hi: 0xe7c9ff, density: 0.55 },
  experiences: { deep: 0x0b1030, glow: 0x2f45d9, hi: 0x9fb0ff, density: 0.7 },
  projects: { deep: 0x1a1240, glow: 0x7a5cf0, hi: 0x465cff, density: 0.9 },
  toolkit: { deep: 0x06122a, glow: 0x2c6bff, hi: 0xbfe3ff, density: 0.45 },
  community: { deep: 0x1b1020, glow: 0x8a6fb8, hi: 0xf2e9ff, density: 0.35 },
  universe: { deep: 0x22113a, glow: 0xa78bfa, hi: 0xd7f36a, density: 0.85 },
  contact: { deep: 0x080a16, glow: 0x465cff, hi: 0xa78bfa, density: 0.6 }
};

const NEBULA_VERT = `varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// Baked once: fbm clouds and filaments over the whole sky, stored in an
// equirectangular texture (r = clouds, g = filaments).
const BAKE_FRAG = `precision highp float;
varying vec2 vUv;
float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  float lon = (vUv.x - 0.5) * 6.2831853;
  float lat = (vUv.y - 0.5) * 3.1415926;
  vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
  vec3 q = d * 2.2;
  float warp = fbm(q + fbm(q * 1.7) * 1.3);
  float clouds = smoothstep(0.42, 0.95, warp);
  float filaments = pow(smoothstep(0.55, 0.9, fbm(q * 3.1 + 4.0)), 2.0);
  gl_FragColor = vec4(clouds, filaments, 0.0, 1.0);
}`;

// Per frame: one texture lookup, tinted by the room's light.
const NEBULA_FRAG = `precision highp float;
varying vec3 vDir;
uniform sampler2D uField;
uniform vec3 uDeep; uniform vec3 uGlow; uniform vec3 uHi;
uniform float uDensity; uniform float uDim; uniform vec3 uFocus;
void main(){
  vec3 d = normalize(vDir);
  vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415926 + 0.5);
  vec2 f = texture2D(uField, uv).rg;
  float pool = pow(max(dot(d, normalize(uFocus)), 0.0), 3.0);
  vec3 col = uDeep * (0.25 + 0.55 * f.r);
  col += uGlow * f.r * (0.12 + 0.55 * pool) * uDensity;
  col += uHi * f.g * 0.35 * uDensity * (0.4 + pool);
  gl_FragColor = vec4(col * uDim, 1.0);
}`;

function bakeField(THREE, renderer, low) {
  const w = low ? 512 : 1024;
  const target = new THREE.WebGLRenderTarget(w, w / 2, { depthBuffer: false, wrapS: THREE.RepeatWrapping });
  target.texture.wrapS = THREE.RepeatWrapping;
  target.texture.colorSpace = THREE.NoColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: BAKE_FRAG })
  );
  scene.add(quad);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(previous);
  quad.geometry.dispose();
  quad.material.dispose();
  return target.texture;
}

export function createAtmosphere(THREE, { low, reducedMotion, renderer }) {
  const group = new THREE.Group();
  const random = seeded(31);
  const current = { deep: new THREE.Color(), glow: new THREE.Color(), hi: new THREE.Color(), density: 1 };
  const target = { deep: new THREE.Color(), glow: new THREE.Color(), hi: new THREE.Color(), density: 1 };
  const set = (dst, a) => {
    dst.deep.set(a.deep);
    dst.glow.set(a.glow);
    dst.hi.set(a.hi);
    dst.density = a.density;
  };
  set(current, ATMOSPHERES.home);
  set(target, ATMOSPHERES.home);

  // ── Nebula sky ─────────────────────────────────────────────────────────
  const uniforms = {
    uField: { value: bakeField(THREE, renderer, low) },
    uDeep: { value: current.deep.clone() },
    uGlow: { value: current.glow.clone() },
    uHi: { value: current.hi.clone() },
    uDensity: { value: 1 },
    uDim: { value: 1 },
    uFocus: { value: new THREE.Vector3(0.4, 0.2, 1) }
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 48, 24),
    new THREE.ShaderMaterial({ uniforms, vertexShader: NEBULA_VERT, fragmentShader: NEBULA_FRAG, side: THREE.BackSide, depthWrite: false })
  );
  sky.renderOrder = -10;
  group.add(sky);

  // ── Cloud banks at several depths (parallax through real space) ────────
  function cloudTexture(seed) {
    const r = seeded(seed);
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < 40; i++) {
      const x = size * (0.3 + r() * 0.4);
      const y = size * (0.3 + r() * 0.4);
      const rad = Math.min(size * (0.06 + r() * 0.22), x, size - x, y, size - y);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const a = 0.04 + r() * 0.1;
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  const textures = [cloudTexture(3), cloudTexture(8), cloudTexture(21)];
  const banks = [];
  const count = low ? 10 : 20;
  for (let i = 0; i < count; i++) {
    // Clouds gather along the camera's journeys: around the planet, the
    // project constellation, the toolkit lab and the deep field behind.
    const cluster = [[0, 0, -60], [150, -10, -150], [-190, 26, -120], [-40, 60, -320]][i % 4];
    const material = new THREE.SpriteMaterial({ map: textures[i % 3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const sprite = new THREE.Sprite(material);
    const spread = 170;
    sprite.position.set(cluster[0] + (random() - 0.5) * spread * 2, cluster[1] + (random() - 0.5) * spread * 0.8, cluster[2] + (random() - 0.5) * spread * 1.4);
    const s = 120 + random() * 260;
    sprite.scale.set(s, s * (0.5 + random() * 0.4), 1);
    sprite.material.rotation = random() * Math.PI;
    group.add(sprite);
    banks.push({ sprite, base: 0.1 + random() * 0.18, hue: random(), drift: (random() - 0.5) * 0.02 });
  }

  // ── Orbital light trails: comets on long inclined ellipses ─────────────
  const trails = [];
  const trailCount = low ? 2 : 5;
  for (let i = 0; i < trailCount; i++) {
    const tilt = new THREE.Group();
    tilt.rotation.set(1.1 + random() * 0.9, random() * Math.PI, (random() - 0.5) * 0.8);
    const rx = 60 + random() * 160;
    const ry = rx * (0.45 + random() * 0.4);
    const path = new THREE.EllipseCurve(0, 0, rx, ry, 0, Math.PI * 2);
    const guide = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(path.getPoints(256)),
      new THREE.LineBasicMaterial({ color: 0x9fa8ff, transparent: true, opacity: 0.05, depthWrite: false })
    );
    tilt.add(guide);
    const N = 48;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const colors = new Float32Array(N * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    tilt.add(line);
    const center = [[0, 0, 0], [150, -10, -150], [-190, 26, -120], [0, 0, 0], [60, 40, -260]][i % 5];
    tilt.position.set(...center);
    group.add(tilt);
    trails.push({ path, geo, colors, N, t: random(), speed: 0.012 + random() * 0.02, color: new THREE.Color(i % 2 ? 0xa78bfa : 0x7d8cff) });
  }

  let time = 0;
  const lerpColor = (c, to, k) => c.lerp(to, k);
  const p = new THREE.Vector2();

  return {
    group,
    setRoom(room) {
      set(target, ATMOSPHERES[room] || ATMOSPHERES.home);
    },
    // Where light should pool on the sky (a direction in world space).
    setFocus(dir) {
      uniforms.uFocus.value.lerp(dir, 1);
    },
    // Returns true while the atmosphere is still blending.
    update(dt, { dim = 1 } = {}) {
      time += reducedMotion ? 0 : dt;
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 1.4);
      lerpColor(current.deep, target.deep, k);
      lerpColor(current.glow, target.glow, k);
      lerpColor(current.hi, target.hi, k);
      current.density += (target.density - current.density) * k;
      uniforms.uDeep.value.copy(current.deep);
      uniforms.uGlow.value.copy(current.glow);
      uniforms.uHi.value.copy(current.hi);
      uniforms.uDensity.value = current.density;
      uniforms.uDim.value = dim;
      // The sky drifts very slowly, so the clouds are never quite still.
      sky.rotation.y = time * 0.002;

      banks.forEach((b) => {
        b.sprite.material.color.copy(current.glow).lerp(current.hi, b.hue * 0.6);
        b.sprite.material.opacity = b.base * current.density * dim;
        b.sprite.material.rotation += b.drift * dt;
      });

      trails.forEach((tr) => {
        tr.t = (tr.t + (reducedMotion ? 0 : dt * tr.speed)) % 1;
        const pos = tr.geo.attributes.position.array;
        for (let i = 0; i < tr.N; i++) {
          const u = (tr.t - i * 0.0016 + 1) % 1;
          tr.path.getPoint(u, p);
          pos[i * 3] = p.x;
          pos[i * 3 + 1] = p.y;
          pos[i * 3 + 2] = 0;
          const f = Math.pow(1 - i / tr.N, 2) * dim;
          tr.colors[i * 3] = tr.color.r * f;
          tr.colors[i * 3 + 1] = tr.color.g * f;
          tr.colors[i * 3 + 2] = tr.color.b * f;
        }
        tr.geo.attributes.position.needsUpdate = true;
        tr.geo.attributes.color.needsUpdate = true;
      });

      const diff = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
      return Math.abs(current.density - target.density) > 0.003 || diff(current.deep, target.deep) + diff(current.glow, target.glow) + diff(current.hi, target.hi) > 0.004;
    }
  };
}
