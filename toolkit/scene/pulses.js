import * as THREE from 'three';

// Occasional points of light travelling along visible connections, always
// from an earlier layer toward a later one, like a signal moving forward.

export function createPulses({ network, count, dotTexture }) {
  const group = new THREE.Group();
  const pool = Array.from({ length: count }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: dotTexture,
      color: 0xf5f5f5,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    sprite.scale.setScalar(0.17);
    sprite.visible = false;
    group.add(sprite);
    return { sprite, edge: null, t: 0, duration: 1 };
  });
  let cooldown = 0.6;

  function spawn() {
    const free = pool.find((pulse) => !pulse.edge);
    if (!free) return;
    const candidates = network.edges.filter((edge) => edge.opacity > 0.12);
    if (!candidates.length) return;

    // Brighter (more relevant) connections are proportionally more likely to carry a signal.
    const total = candidates.reduce((sum, edge) => sum + edge.opacity, 0);
    let pick = Math.random() * total;
    const edge = candidates.find((candidate) => (pick -= candidate.opacity) <= 0) || candidates[0];
    free.edge = edge;
    free.t = 0;
    free.duration = 1.6 + edge.length * 0.3;
    free.sprite.visible = true;
  }

  function update(dt, active) {
    if (active) {
      cooldown -= dt;
      if (cooldown <= 0) {
        spawn();
        cooldown = 1 + Math.random() * 1.8;
      }
    }

    pool.forEach((pulse) => {
      if (!pulse.edge) return;
      pulse.t += dt / pulse.duration;
      if (pulse.t >= 1) {
        pulse.edge = null;
        pulse.sprite.visible = false;
        return;
      }
      pulse.edge.curve.getPointAt(pulse.t, pulse.sprite.position);
      const fade = Math.sin(Math.PI * pulse.t);
      pulse.sprite.material.opacity = fade * Math.min(0.85, pulse.edge.material.opacity * 2.4);
    });
  }

  return { group, update };
}
