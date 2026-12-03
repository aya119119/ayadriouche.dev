import * as THREE from 'three';
import { createNebulaTexture, seededRandom } from './textures.js';

// The deep-space backdrop: a restrained starfield, two or three distant
// nebula clouds in muted navy, and a little dust near the network for depth.

const NEBULAE = [
  { seed: 11, position: [-34, 12, -58], scale: 74, opacity: 0.55, tones: [[74, 31, 31], [52, 20, 20], [110, 40, 38]] },
  { seed: 29, position: [38, -14, -64], scale: 86, opacity: 0.45, tones: [[74, 31, 31], [36, 14, 14]] },
  { seed: 47, position: [6, 22, -78], scale: 62, opacity: 0.3, tones: [[120, 98, 76], [74, 31, 31]] }
];

export function createAtmosphere({ quality, dotTexture }) {
  const group = new THREE.Group();
  const random = seededRandom(7);
  const fadeables = [];

  function starfield(count, minRadius, maxRadius, size, minBrightness, maxBrightness) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cool = new THREE.Color(0xd1c0a6);
    const white = new THREE.Color(0xf5f5f5);
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const u = random() * 2 - 1;
      const angle = random() * Math.PI * 2;
      const r = minRadius + random() * (maxRadius - minRadius);
      const s = Math.sqrt(1 - u * u);
      positions.set([Math.cos(angle) * s * r, u * r * 0.7, Math.sin(angle) * s * r], i * 3);
      const brightness = minBrightness + Math.pow(random(), 2.2) * (maxBrightness - minBrightness);
      color.copy(cool).lerp(white, random()).multiplyScalar(brightness);
      colors.set([color.r, color.g, color.b], i * 3);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size,
      map: dotTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending
    });
    const points = new THREE.Points(geometry, material);
    group.add(points);
    fadeables.push({ material, opacity: 1 });
    return points;
  }

  starfield(quality.stars, 55, 95, 0.26, 0.3, 0.9);
  starfield(Math.round(quality.stars * 0.035), 55, 90, 0.5, 0.75, 1);

  NEBULAE.forEach((nebula) => {
    const material = new THREE.SpriteMaterial({
      map: createNebulaTexture({ seed: nebula.seed, tones: nebula.tones }),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.fromArray(nebula.position);
    sprite.scale.set(nebula.scale, nebula.scale * 0.62, 1);
    group.add(sprite);
    fadeables.push({ material, opacity: nebula.opacity });
  });

  // Dust drifts slowly around the architecture; fog lets the farther grains recede.
  const dustPositions = new Float32Array(quality.dust * 3);
  for (let i = 0; i < quality.dust; i++) {
    dustPositions.set([(random() - 0.5) * 26, (random() - 0.5) * 12, (random() - 0.5) * 14], i * 3);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    size: 0.05,
    map: dotTexture,
    color: 0xd1c0a6,
    transparent: true,
    opacity: 0,
    depthWrite: false
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  group.add(dust);
  fadeables.push({ material: dustMaterial, opacity: 0.32 });

  function update(dt, elapsed, appear, animate) {
    fadeables.forEach((item) => {
      item.material.opacity = item.opacity * appear;
    });
    if (animate) {
      dust.rotation.y = elapsed * 0.006;
      dust.position.y = Math.sin(elapsed * 0.05) * 0.25;
    }
  }

  return { group, update };
}
