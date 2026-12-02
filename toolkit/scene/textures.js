import * as THREE from 'three';

// Small deterministic RNG so the starfield and nebulae look the same on every visit.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A soft round dot for stars, dust and travelling light.
export function createSoftDotTexture(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvasTexture(canvas);
}

// A soft, irregular cloud built from overlapping blurred blobs.
export function createNebulaTexture({ seed, tones, size = 256 }) {
  const random = seededRandom(seed);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  ctx.filter = 'blur(10px)';
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < 34; i++) {
    const spread = (random() + random() + random()) / 3;
    const angle = random() * Math.PI * 2;
    const x = half + Math.cos(angle) * spread * size * 0.42;
    const y = half + Math.sin(angle) * spread * size * 0.3;
    const r = size * (0.08 + random() * 0.2);
    const [red, green, blue] = tones[Math.floor(random() * tones.length)];
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, 'rgba(' + red + ',' + green + ',' + blue + ',' + (0.05 + random() * 0.07) + ')');
    gradient.addColorStop(1, 'rgba(' + red + ',' + green + ',' + blue + ',0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  // Fade the edges so the sprite never shows a hard border.
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(half, half, size * 0.12, half, half, half);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  return canvasTexture(canvas);
}
