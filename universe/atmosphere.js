// Deep space, as close to the real thing as a web page allows:
//   - a near-black sky with a faint Milky Way band (baked once into a texture)
//   - a spiral galaxy made of tens of thousands of stars: a warm, dense core,
//     blue-white spiral arms, a thin disc — slowly turning in the distance
//   - a second, smaller galaxy far away for the other side of the sky
// No coloured fog, no decorative particles. One consistent universe; rooms
// only change how bright it is, so the site stays calm and memorable.

import { seeded } from './materials.js';

// How present the sky is in each room (1 = full, lower = quieter for reading).
export const ATMOSPHERES = {
  home: 1,
  about: 0.75,
  experiences: 0.8,
  projects: 0.85,
  toolkit: 0.6,
  community: 0.65,
  universe: 0.9,
  contact: 0.8
};

const SKY_VERT = `varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// Baked once: dusty clouds confined to a band across the sky (the Milky Way),
// with dark dust lanes running through it. r = light, g = dust.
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
  vec3 n = normalize(vec3(0.35, 0.82, -0.45));
  float h = dot(d, n);
  float band = exp(-h * h / 0.035);
  float glow = band * (0.45 + 0.55 * fbm(d * 3.0));
  float dust = band * smoothstep(0.5, 0.8, fbm(d * 6.5 + 3.0));
  gl_FragColor = vec4(glow, dust, 0.0, 1.0);
}`;

const SKY_FRAG = `precision highp float;
varying vec3 vDir;
uniform sampler2D uField;
uniform float uDim;
void main(){
  vec3 d = normalize(vDir);
  vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415926 + 0.5);
  vec2 f = texture2D(uField, uv).rg;
  vec3 base = vec3(0.006, 0.007, 0.01);
  vec3 milky = vec3(0.17, 0.18, 0.21) * f.r * (1.0 - 0.8 * f.g);
  gl_FragColor = vec4((base + milky) * uDim, 1.0);
}`;

function bakeField(THREE, renderer, low) {
  const w = low ? 512 : 1024;
  const target = new THREE.WebGLRenderTarget(w, w / 2, { depthBuffer: false });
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

// Round, soft stars with per-star size and colour.
const STAR_VERT = `attribute float aSize; attribute vec3 aColor; varying vec3 vColor; uniform float uScale;
void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`;
const STAR_FRAG = `varying vec3 vColor; uniform float uDim;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard; float a = exp(-d * 18.0); gl_FragColor = vec4(vColor * a * uDim, 1.0); }`;

function gaussian(random) {
  let u = 0;
  let v = 0;
  while (u === 0) u = random();
  while (v === 0) v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function makeGalaxy(THREE, { count, radius, arms, twist, seed, uniforms }) {
  const random = seeded(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const core = new THREE.Color(1.0, 0.92, 0.8);
  const arm = new THREE.Color(0.72, 0.82, 1.0);
  const young = new THREE.Color(0.58, 0.7, 1.0);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    let x;
    let y;
    let z;
    const bulge = random() < 0.18;
    if (bulge) {
      // The central bulge: a dense, slightly flattened ball of old warm stars.
      const r = Math.abs(gaussian(random)) * radius * 0.1;
      const a = random() * Math.PI * 2;
      const b = Math.acos(random() * 2 - 1);
      x = Math.sin(b) * Math.cos(a) * r;
      z = Math.sin(b) * Math.sin(a) * r;
      y = Math.cos(b) * r * 0.55;
      c.copy(core).multiplyScalar(0.75 + random() * 0.25);
      sizes[i] = 1.2 + random() * 1.6;
    } else {
      // The disc: logarithmic spiral arms, thinner and bluer further out.
      const r = Math.pow(random(), 1.6) * radius;
      const which = Math.floor(random() * arms);
      const spread = (0.45 * (1 - r / radius) + 0.14) * gaussian(random);
      const a = (which / arms) * Math.PI * 2 + (r / radius) * twist + spread;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      y = gaussian(random) * radius * 0.018 * (1 - (r / radius) * 0.6);
      const t = Math.min(1, r / (radius * 0.35));
      c.copy(core).lerp(arm, t);
      if (random() < 0.04) {
        c.copy(young); // bright young stars sprinkled along the arms
        sizes[i] = 2.2 + random() * 2;
      } else {
        sizes[i] = 0.7 + random() * 1.3;
      }
      c.multiplyScalar(0.35 + random() * 0.65);
    }
    positions.set([x, y, z], i * 3);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  return new THREE.Points(geometry, material);
}

export function createAtmosphere(THREE, { low, reducedMotion, renderer }) {
  const group = new THREE.Group();
  let presence = 1;
  let target = 1;

  const skyUniforms = { uField: { value: bakeField(THREE, renderer, low) }, uDim: { value: 1 } };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 48, 24),
    new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false })
  );
  sky.renderOrder = -10;
  group.add(sky);

  const starUniforms = { uScale: { value: 900 }, uDim: { value: 1 } };
  const galaxy = makeGalaxy(THREE, { count: low ? 22000 : 60000, radius: 210, arms: 2, twist: 7.5, seed: 11, uniforms: starUniforms });
  const galaxyTilt = new THREE.Group();
  // Seen from the entrance: in the open sky between the wordmark and the planet.
  galaxyTilt.position.set(-470, 45, -940);
  galaxyTilt.rotation.set(1.15, 0.35, -0.35);
  galaxyTilt.add(galaxy);
  group.add(galaxyTilt);

  const far = makeGalaxy(THREE, { count: low ? 6000 : 14000, radius: 160, arms: 3, twist: 6, seed: 23, uniforms: starUniforms });
  const farTilt = new THREE.Group();
  farTilt.position.set(-900, -120, 600);
  farTilt.rotation.set(0.5, 0.8, 0.3);
  farTilt.add(far);
  group.add(farTilt);

  let time = 0;
  return {
    group,
    setRoom(room) {
      target = ATMOSPHERES[room] ?? 0.8;
    },
    setFocus() {},
    // Returns true while the sky is still blending between rooms.
    update(dt, { dim = 1 } = {}) {
      time += reducedMotion ? 0 : dt;
      presence += (target - presence) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 1.5));
      const level = presence * dim;
      skyUniforms.uDim.value = level;
      starUniforms.uDim.value = level;
      starUniforms.uScale.value = renderer.domElement.height * 0.9;
      if (!reducedMotion) {
        galaxy.rotation.y = time * 0.004;
        far.rotation.y = -time * 0.003;
      }
      return Math.abs(target - presence) > 0.003;
    }
  };
}
