// The project constellation: seven small worlds, one per project, each shaped
// by what the project is about. The Projects room flies into the
// constellation; each case study flies close to its own world.
//
//   mosquitovision  a mapped globe, sightings scattered over it
//   moodscope       an iridescent body ringed by pulsing sound waves
//   pinkops         a dark beacon sending out signal shells
//   brainconnect    documents orbiting a chrome core
//   nood            a voice waveform ringing the world
//   shifai          a glass sphere with a slow heartbeat inside
//   summarizer      lines of text condensing around a core
//
// These are visual metaphors, not project outputs.

import { chrome, seeded, softDot } from './materials.js';

export const PROJECTS_ORIGIN = [150, -10, -150];

const LAYOUT = {
  mosquitovision: [-26, 10, 6],
  moodscope: [-8, 18, -14],
  pinkops: [14, 7, 4],
  brainconnect: [30, 16, -16],
  nood: [-18, -10, -6],
  shifai: [6, -14, 10],
  summarizer: [26, -6, -4]
};
export const PROJECT_ORDER = Object.keys(LAYOUT);

export function worldPosition(slug) {
  const o = LAYOUT[slug] || [0, 0, 0];
  return [PROJECTS_ORIGIN[0] + o[0], PROJECTS_ORIGIN[1] + o[1], PROJECTS_ORIGIN[2] + o[2]];
}

export function createWorlds(THREE, { reducedMotion, lowDetail }) {
  const group = new THREE.Group();
  group.position.set(...PROJECTS_ORIGIN);
  const random = seeded(77);
  const seg = lowDetail ? 32 : 64;
  const dot = softDot(THREE, 64);
  const worlds = {};

  const line = (points, color, opacity) =>
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  const circle = (r, n = 128) => new THREE.EllipseCurve(0, 0, r, r, 0, Math.PI * 2).getPoints(n).map((p) => new THREE.Vector3(p.x, p.y, 0));

  function make(slug, build) {
    const holder = new THREE.Group();
    holder.position.set(...LAYOUT[slug]);
    const inner = new THREE.Group();
    holder.add(inner);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0x8f9cff, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(16, 16, 1);
    holder.add(halo);
    group.add(holder);
    const w = { holder, inner, halo, glow: 0, scale: 1, tick: () => {} };
    build(w, inner);
    worlds[slug] = w;
  }

  // MosquitoVision: a globe with meridians, parallels and sightings.
  make('mosquitovision', (w, g) => {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(3.2, seg, seg / 2), chrome(THREE, { roughness: 0.22, tint: 0xc9d2ff })));
    for (let i = 0; i < 6; i++) {
      const m = line(circle(3.36), 0x7d8cff, 0.5);
      m.rotation.y = (i / 6) * Math.PI;
      g.add(m);
    }
    for (let i = 1; i < 5; i++) {
      const lat = -Math.PI / 2 + (i / 5) * Math.PI;
      const m = line(circle(3.36 * Math.cos(lat)), 0x7d8cff, 0.35);
      m.rotation.x = Math.PI / 2;
      m.position.y = 3.36 * Math.sin(lat);
      g.add(m);
    }
    const pts = [];
    for (let i = 0; i < 70; i++) {
      const u = random() * 2 - 1;
      const t = random() * 6.28;
      const s = Math.sqrt(1 - u * u);
      pts.push(new THREE.Vector3(Math.cos(t) * s, u, Math.sin(t) * s).multiplyScalar(3.42));
    }
    g.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(pts), new THREE.PointsMaterial({ color: 0xe7e8f0, size: 0.22, map: dot, transparent: true, depthWrite: false })));
    w.tick = (t) => {
      g.rotation.y = t * 0.12;
    };
  });

  // MoodScope: iridescent body, sound-wave rings breathing outwards.
  make('moodscope', (w, g) => {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(2.8, seg, seg / 2), chrome(THREE, { roughness: 0.1, iridescence: 1, tint: 0xd9ccff })));
    const rings = [];
    for (let i = 0; i < 4; i++) {
      const r = line(circle(1), 0xa78bfa, 0.6);
      r.rotation.x = 1.2;
      g.add(r);
      rings.push(r);
    }
    w.tick = (t) => {
      rings.forEach((r, i) => {
        const p = (t * 0.25 + i / rings.length) % 1;
        r.scale.setScalar(3.2 + p * 4.5);
        r.material.opacity = 0.65 * (1 - p);
      });
      g.rotation.y = t * 0.08;
    };
  });

  // PINKOPS: a dark beacon emitting signal shells, one lime signal light.
  make('pinkops', (w, g) => {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, seg, seg / 2), chrome(THREE, { roughness: 0.35, tint: 0x4a4f78 })));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd7f36a }));
    beacon.position.set(0, 2.55, 0);
    g.add(beacon);
    const shells = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x9fb0ff, wireframe: true, transparent: true, opacity: 0.2, depthWrite: false }));
      g.add(s);
      shells.push(s);
    }
    w.tick = (t) => {
      shells.forEach((s, i) => {
        const p = (t * 0.2 + i / shells.length) % 1;
        s.scale.setScalar(2.6 + p * 6);
        s.material.opacity = 0.18 * (1 - p);
      });
      beacon.material.color.setScalar(1).lerp(new THREE.Color(0xd7f36a), 0.5 + 0.5 * Math.sin(t * 4));
    };
  });

  // BrainConnect: documents orbiting a chrome core.
  make('brainconnect', (w, g) => {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(2.3, seg, seg / 2), chrome(THREE, { roughness: 0.08 })));
    const orbit = new THREE.Group();
    orbit.rotation.set(0.5, 0, 0.3);
    g.add(orbit);
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xe7e8f0, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const page = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.45), pageMat);
      const a = (i / 7) * Math.PI * 2;
      page.position.set(Math.cos(a) * 4.6, (random() - 0.5) * 0.8, Math.sin(a) * 4.6);
      page.lookAt(0, page.position.y, 0);
      orbit.add(page);
    }
    w.tick = (t) => {
      orbit.rotation.y = t * 0.18;
    };
  });

  // NOOD: a voice waveform ringing the world.
  make('nood', (w, g) => {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(2.6, seg, seg / 2), chrome(THREE, { roughness: 0.12, tint: 0xbfc8ff })));
    const N = 220;
    const wave = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new Array(N).fill(0).map(() => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0x7d8cff, transparent: true, opacity: 0.9 }));
    wave.rotation.x = 1.25;
    g.add(wave);
    const pos = wave.geometry.attributes.position;
    w.tick = (t) => {
      for (let i = 0; i < N; i++) {
        const a = (i / (N - 1)) * Math.PI * 2;
        const amp = 0.55 * Math.sin(a * 9 + t * 3) * (0.5 + 0.5 * Math.sin(a * 2 - t)) + 0.2 * Math.sin(a * 23 + t * 5);
        const r = 4.2 + amp;
        pos.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, 0);
      }
      pos.needsUpdate = true;
    };
  });

  // ShifAI: a glass sphere with a slow heartbeat inside.
  make('shifai', (w, g) => {
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, seg, seg / 2),
      new THREE.MeshPhysicalMaterial({ color: 0xe7e8ff, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.22, clearcoat: 1, iridescence: 0.6, depthWrite: false })
    );
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 20), new THREE.MeshBasicMaterial({ color: 0xa78bfa }));
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xa78bfa, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    coreGlow.scale.set(5, 5, 1);
    g.add(core, coreGlow, glass);
    w.tick = (t) => {
      // lub-dub
      const beat = Math.max(0, Math.sin(t * 3.4)) ** 8 + 0.6 * Math.max(0, Math.sin(t * 3.4 - 0.7)) ** 8;
      core.scale.setScalar(1 + beat * 0.35);
      coreGlow.material.opacity = 0.4 + beat * 0.5;
    };
  });

  // AI Document Summarizer: lines of text condensing towards a core.
  make('summarizer', (w, g) => {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1.6, seg, seg / 2), chrome(THREE, { roughness: 0.08 })));
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xc8cadb, transparent: true, opacity: 0.75 });
    const rows = [];
    for (let i = 0; i < 18; i++) {
      const len = 0.6 + random() * 1.8;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), lineMat);
      const ring = new THREE.Group();
      ring.rotation.set(0.4 + random() * 0.4, random() * 6.28, 0);
      bar.position.set(3.2 + random() * 2.4, (i % 6) * 0.32 - 0.8, 0);
      ring.add(bar);
      g.add(ring);
      rows.push({ ring, bar, r: bar.position.x, speed: 0.15 + random() * 0.2 });
    }
    w.tick = (t) => {
      rows.forEach((row, i) => {
        row.ring.rotation.y += 0.004 * row.speed * 60 * (1 / 60);
        const p = (t * 0.08 + i / rows.length) % 1;
        row.bar.position.x = row.r * (1 - p * 0.55);
        row.bar.scale.x = 1 - p * 0.7;
        row.bar.material.opacity = 0.75;
      });
    };
  });

  // Constellation lines, in project order.
  const linePts = PROJECT_ORDER.map((slug) => new THREE.Vector3(...LAYOUT[slug]));
  const links = line(linePts, 0xa78bfa, 0.22);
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
      Object.entries(worlds).forEach(([slug, w]) => {
        w.tick(reducedMotion ? 0 : time);
        const lit = slug === hover || slug === focus;
        const dimmed = (hover || focus) && !lit;
        const tScale = lit ? 1.25 : dimmed ? 0.85 : 1;
        const tGlow = lit ? 0.45 : dimmed ? 0.04 : 0.12;
        const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
        w.scale += (tScale - w.scale) * k;
        w.glow += (tGlow - w.glow) * k;
        w.inner.scale.setScalar(w.scale);
        w.halo.material.opacity = w.glow;
        if (Math.abs(tScale - w.scale) > 0.002) busy = true;
      });
      return busy;
    }
  };
}
