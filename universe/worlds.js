// The project constellation: seven chrome spheres, one per project, joined by
// faint lines in project order. Deliberately plain — the projects speak
// through their own screenshots and demos, not through invented visuals.
// Hovering a project lights its sphere; a case study flies close to it.

import { chrome, softDot } from './materials.js';

export const PROJECTS_ORIGIN = [150, -10, -150];

const LAYOUT = {
  mosquitovision: { at: [-26, 10, 6], r: 3.2 },
  moodscope: { at: [-8, 18, -14], r: 2.6 },
  pinkops: { at: [14, 7, 4], r: 2.3 },
  brainconnect: { at: [30, 16, -16], r: 2.8 },
  nood: { at: [-18, -10, -6], r: 2.7 },
  shifai: { at: [6, -14, 10], r: 2.5 },
  summarizer: { at: [26, -6, -4], r: 2.2 }
};
export const PROJECT_ORDER = Object.keys(LAYOUT);

export function worldPosition(slug) {
  const o = (LAYOUT[slug] || { at: [0, 0, 0] }).at;
  return [PROJECTS_ORIGIN[0] + o[0], PROJECTS_ORIGIN[1] + o[1], PROJECTS_ORIGIN[2] + o[2]];
}

export function createWorlds(THREE, { reducedMotion, lowDetail }) {
  const group = new THREE.Group();
  group.position.set(...PROJECTS_ORIGIN);
  const seg = lowDetail ? 32 : 64;
  const dot = softDot(THREE, 64);
  const geometry = new THREE.SphereGeometry(1, seg, seg / 2);
  const worlds = {};

  Object.entries(LAYOUT).forEach(([slug, { at, r }]) => {
    const holder = new THREE.Group();
    holder.position.set(...at);
    const sphere = new THREE.Mesh(geometry, chrome(THREE, { roughness: 0.08 }));
    sphere.scale.setScalar(r);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xc9d3ff, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(r * 5, r * 5, 1);
    holder.add(halo, sphere);
    group.add(holder);
    worlds[slug] = { sphere, halo, r, scale: 1, glow: 0.08 };
  });

  const links = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(PROJECT_ORDER.map((slug) => new THREE.Vector3(...LAYOUT[slug].at))),
    new THREE.LineBasicMaterial({ color: 0xb8c2d6, transparent: true, opacity: 0.16, depthWrite: false })
  );
  group.add(links);

  let hover = null;
  let focus = null;
  let time = 0;

  return {
    group,
    setHover(slug) {
      hover = slug;
    },
    setFocus(slug) {
      focus = slug;
    },
    update(dt) {
      time += reducedMotion ? 0 : dt;
      let busy = false;
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
      Object.entries(worlds).forEach(([slug, w]) => {
        const lit = slug === hover || slug === focus;
        const dimmed = (hover || focus) && !lit;
        const tScale = lit ? 1.2 : dimmed ? 0.9 : 1;
        const tGlow = lit ? 0.3 : dimmed ? 0.02 : 0.08;
        w.scale += (tScale - w.scale) * k;
        w.glow += (tGlow - w.glow) * k;
        w.sphere.scale.setScalar(w.r * w.scale);
        w.sphere.rotation.y = time * 0.1;
        w.halo.material.opacity = w.glow;
        if (Math.abs(tScale - w.scale) > 0.002) busy = true;
      });
      return busy;
    }
  };
}
