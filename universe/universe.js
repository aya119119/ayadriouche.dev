// The shared universe: one WebGL scene behind every room. A chrome planet at
// the origin, orbital rings, a moon, a deep star field and the toolkit's
// orbit system elsewhere in the same space. Each room has a camera station;
// changing room flies the camera between stations.
//
// Text always wins: the DOM sits above the canvas, stations keep the planet
// away from reading columns, and case studies look away into the stars.
//
// Without WebGL (or with ?webgl=0) the page shows the CSS sky instead and
// everything else keeps working.

import { bus } from './bus.js';
import { studioEnvironment, chrome, planetNormalMap, softDot, seeded } from './materials.js';
import { createAtmosphere } from './atmosphere.js';
import { stationFor, toolkitStation, frameStation, TOOLKIT_ORIGIN } from './stations.js?v=tk2';
import { createHud } from './hud.js';

const root = document.documentElement;
const params = new URLSearchParams(location.search);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function detectTier() {
  if (params.get('lowpower') === '1') return 'low';
  const memory = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (memory <= 2 || cores <= 2) return 'low';
  if (coarse || Math.min(screen.width, screen.height) < 700) return 'mobile';
  return 'high';
}

function webglAvailable() {
  if (params.get('webgl') === '0') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch (error) {
    return false;
  }
}

function unavailable(reason) {
  root.classList.remove('webgl-ready');
  root.classList.add('no-webgl');
  bus.state.webgl = false;
  bus.emit('universe:unavailable', { reason });
  if (reason) console.info('[universe] 3D view unavailable:', reason);
}

const canvas = document.getElementById('universe-canvas');
if (!canvas || !webglAvailable()) unavailable(canvas ? 'WebGL not supported' : null);
else start(canvas).catch((error) => {
  console.warn('[universe]', error);
  unavailable(String(error && error.message || error));
});

async function start(canvasEl) {
  const THREE = await import('three');
  const tier = detectTier();
  const low = tier === 'low';
  const pixelRatio = Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2 : tier === 'mobile' ? 1.5 : 1) * (low ? 0.75 : 1);

  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: !low, alpha: false, powerPreference: low ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x080a16, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.autoClear = false;

  const env = studioEnvironment(THREE, renderer);
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.background = null;

  // ── Planet ─────────────────────────────────────────────────────────────
  const planetGroup = new THREE.Group();
  scene.add(planetGroup);
  const planetMaterial = chrome(THREE, { roughness: 0.16, clearcoat: 0.35, normalMap: planetNormalMap(THREE, low ? 512 : 1024, low ? 256 : 512), normalScale: 0.22, envMapIntensity: 0.95, tint: 0xf2f3f6 });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(10, low ? 64 : 128, low ? 48 : 96), planetMaterial);
  planet.rotation.z = 0.32;
  planetGroup.add(planet);

  // Atmosphere: a faint silver rim seen against black space.
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(10.9, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uStrength: { value: 0.3 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uStrength; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.2); gl_FragColor = vec4(mix(vec3(0.45,0.5,0.62), vec3(0.8,0.83,0.9), f) * f * uStrength * 1.4, 1.0); }'
    })
  );
  planetGroup.add(atmosphere);

  // Rings: two thin chrome bands and a faint guide orbit, inclined together.
  const ringTilt = new THREE.Group();
  ringTilt.rotation.set(1.32, 0, -0.32);
  planetGroup.add(ringTilt);
  const ringMaterial = chrome(THREE, { roughness: 0.1, clearcoat: 0.3 });
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.06, 12, low ? 200 : 360), ringMaterial);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(18, 0.035, 10, low ? 200 : 360), ringMaterial);
  ringTilt.add(ringA, ringB);
  const guide = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, 26, 26, 0, Math.PI * 2).getPoints(360)),
    new THREE.LineBasicMaterial({ color: 0x9fb0cc, transparent: true, opacity: 0.2, depthWrite: false })
  );
  ringTilt.add(guide);

  // Moon on the guide orbit.
  const moonPivot = new THREE.Group();
  ringTilt.add(moonPivot);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.15, 48, 32), chrome(THREE, { roughness: 0.12 }));
  moon.position.set(26, 0, 0);
  moonPivot.add(moon);

  // ── Reveal: the planet is first drawn as a white wireframe, then becomes
  // chrome (after "Hold to enter", or straight away for direct visits).
  const wireMaterial = new THREE.LineBasicMaterial({ color: 0xe8ecf4, transparent: true, opacity: 0, depthWrite: false });
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(10.05, 3)), wireMaterial);
  planetGroup.add(wire);
  const wireRings = new THREE.Group();
  [15.5, 18].forEach((r) => {
    wireRings.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, r, r, 0, Math.PI * 2).getPoints(180)), wireMaterial));
  });
  ringTilt.add(wireRings);
  const chromeParts = [planetMaterial, ringMaterial, moon.material];
  chromeParts.forEach((m) => { m.transparent = true; });
  const reveal = { value: 0, wire: 0.55, started: false };
  function startReveal() {
    if (reveal.started) return;
    reveal.started = true;
    reveal.t = 0;
    wake(4);
  }
  bus.on('intro:enter', startReveal);
  moonPivot.rotation.z = 2.2;

  // ── Stars ──────────────────────────────────────────────────────────────
  const dot = softDot(THREE, 64);
  const random = seeded(19);
  function starLayer(count, rMin, rMax, size, opacity) {
    const positions = new Float32Array(count * 3);
    const shades = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = random() * 2 - 1;
      const t = random() * Math.PI * 2;
      const r = rMin + (rMax - rMin) * Math.pow(random(), 0.6);
      const s = Math.sqrt(1 - u * u);
      positions.set([Math.cos(t) * s * r, u * r, Math.sin(t) * s * r], i * 3);
      const g = 0.55 + random() * 0.45;
      const tint = random();
      if (tint < 0.12) shades.set([g * 0.55, g * 0.65, g], i * 3);
      else if (tint < 0.2) shades.set([g * 0.8, g * 0.68, g], i * 3);
      else shades.set([g * 0.94, g * 0.95, g], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));
    const material = new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, opacity, depthWrite: false, sizeAttenuation: true, blending: THREE.AdditiveBlending });
    return new THREE.Points(geometry, material);
  }
  const scale = low ? 0.45 : tier === 'mobile' ? 0.7 : 1;
  const stars = new THREE.Group();
  stars.add(
    starLayer(Math.round(2600 * scale), 400, 900, 2.2, 0.85),
    starLayer(Math.round(1400 * scale), 160, 400, 1.1, 0.75),
    starLayer(Math.round(500 * scale), 60, 160, 0.35, 0.6)
  );
  scene.add(stars);

  // Atmosphere: nebula sky, cloud banks at several depths, light trails.
  const atmo = createAtmosphere(THREE, { low, reducedMotion, renderer });
  scene.add(atmo.group);


  // ── Toolkit orbit system (lazy) ────────────────────────────────────────
  let orbits = null;
  async function ensureOrbits() {
    if (orbits) return orbits;
    const [{ createOrbits }, { categories }] = await Promise.all([import('./orbits.js?v=tk2'), import('../toolkit/data.js')]);
    if (!orbits) {
      orbits = createOrbits(THREE, { origin: TOOLKIT_ORIGIN, categories, reducedMotion, lowDetail: low || tier === 'mobile' });
      scene.add(orbits.group);
      bus.emit('orbits:ready', api);
    }
    return orbits;
  }

  // ── Camera ─────────────────────────────────────────────────────────────
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 3000);
  const cam = {
    dolly: new THREE.Vector3(),
    dollyTarget: new THREE.Vector3(),
    pos: new THREE.Vector3(0, 30, 150),
    target: new THREE.Vector3(),
    sx: 0,
    sy: 0,
    fov: 30,
    from: null,
    to: null,
    t: 1,
    duration: 1.8
  };
  const parallax = { x: 0, y: 0, sx: 0, sy: 0 };
  // The music disc's journey: the camera leans gently towards it.
  const nudge = { x: 0, y: 0, tx: 0, ty: 0 };
  bus.on('moon:travel', ({ x, y, active }) => {
    nudge.tx = active ? ((x / width) * 2 - 1) * 0.9 : 0;
    nudge.ty = active ? ((y / height) * 2 - 1) * 0.6 : 0;
    wake(0.6);
  });
  const reading = { target: 0, value: 0 };
  function readScroll(el) {
    if (!el) return;
    const room = el.dataset.room;
    // The entrance, the toolkit and contact are composed around the 3D; elsewhere it recedes.
    if (room === 'home' || room === 'toolkit' || room === 'contact') reading.target = 0;
    else reading.target = Math.min(1, Math.max(0, el.scrollTop / (height * 0.4)));
  }
  let width = 1;
  let height = 1;
  let portrait = false;

  function resolveStation(room, parent) {
    const s = stationFor(room, parent, { portrait, slug: document.body.dataset.case });
    if (s && s.toolkit) {
      const stage = document.querySelector('.tk-viewport');
      let rect = stage && stage.getBoundingClientRect();
      // On mobile only one zone is shown, so the camera frames just that zone.
      const r = orbits ? orbits.frameRadius : 18;
      // While the detail panel floats over the stage, frame the system in the space beside it.
      const panel = document.querySelector('.tk-stage > .tk-detail:not([hidden])');
      if (rect && panel) {
        const p = panel.getBoundingClientRect();
        const free = p.left - rect.left - 12;
        if (free > rect.width * 0.4) rect = { left: rect.left, top: rect.top, width: free, height: rect.height };
      }
      if (rect && rect.width > 40) return toolkitStation(rect, { width, height }, s.fov, r);
      return toolkitStation({ left: width * 0.45, top: height * 0.2, width: width * 0.5, height: height * 0.7 }, { width, height }, s.fov, r);
    }
    if (s && s.frame) {
      const el = document.querySelector(s.frame);
      const rect = el && el.getBoundingClientRect();
      if (rect && rect.width > 40) return frameStation(s.origin, rect, { width, height }, s.fov, s.radius);
      return frameStation(s.origin, { left: 0, top: height * 0.2, width, height: height * 0.6 }, { width, height }, s.fov, s.radius);
    }
    return s;
  }

  function snapshot() {
    return { pos: cam.pos.clone(), target: cam.target.clone(), sx: cam.sx, sy: cam.sy, fov: cam.fov };
  }

  function toVec(station) {
    return {
      pos: new THREE.Vector3(...station.pos),
      target: new THREE.Vector3(...station.target),
      sx: station.sx || 0,
      sy: station.sy || 0,
      fov: station.fov || 30,
      dolly: new THREE.Vector3(...(station.dolly || [0, 0, 0]))
    };
  }

  // The toolkit system is only drawn in its room and on journeys to or from it.
  let toolkitUntil = 0;
  let lastRoom = null;
  function travel(room, parent, { instant = false } = {}) {
    const station = resolveStation(room, parent);
    if (!station) return;
    const key = parent || room;
    if (key === 'toolkit' || lastRoom === 'toolkit') toolkitUntil = performance.now() + 3200;
    lastRoom = key;
    atmo.setRoom(key);
    const to = toVec(station);
    cam.dollyTarget.copy(to.dolly);
    if (instant || reducedMotion) {
      cam.pos.copy(to.pos);
      cam.target.copy(to.target);
      cam.sx = to.sx;
      cam.sy = to.sy;
      cam.fov = to.fov;
      cam.dolly.copy(to.dolly);
      cam.t = 1;
      cam.from = cam.to = null;
    } else {
      cam.from = snapshot();
      cam.to = to;
      cam.t = 0;
      const distance = cam.from.pos.distanceTo(to.pos);
      cam.duration = Math.min(1.9, 1.0 + distance / 500);
    }
    wake(cam.duration + 0.4);
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lift = new THREE.Vector3();
  function stepCamera(dt) {
    if (cam.t >= 1 || !cam.to) return false;
    cam.t = Math.min(1, cam.t + dt / cam.duration);
    const e = ease(cam.t);
    const { from, to } = cam;
    // Bezier through a raised midpoint, so long journeys arc past the planet.
    const mid = lift.copy(from.pos).lerp(to.pos, 0.5);
    const span = from.pos.distanceTo(to.pos);
    mid.y += Math.min(60, span * 0.18);
    mid.multiplyScalar(1 + Math.min(0.25, span / 1600));
    const a = 1 - e;
    cam.pos.set(
      a * a * from.pos.x + 2 * a * e * mid.x + e * e * to.pos.x,
      a * a * from.pos.y + 2 * a * e * mid.y + e * e * to.pos.y,
      a * a * from.pos.z + 2 * a * e * mid.z + e * e * to.pos.z
    );
    cam.target.lerpVectors(from.target, to.target, e);
    cam.sx = from.sx + (to.sx - from.sx) * e;
    cam.sy = from.sy + (to.sy - from.sy) * e;
    cam.fov = from.fov + (to.fov - from.fov) * e;
    if (cam.t >= 1) cam.from = cam.to = null;
    return true;
  }

  function applyCamera() {
    camera.fov = cam.fov;
    camera.aspect = width / height;
    camera.position.copy(cam.pos);
    // Scroll moves the camera through space (dolly), not a backdrop.
    camera.position.addScaledVector(cam.dolly, reading.value);
    camera.position.x += (parallax.sx + nudge.x) * 1.6;
    camera.position.y += (parallax.sy + nudge.y) * 1.0;
    camera.lookAt(cam.target);
    // Screen shift: draw the target at (sx, sy) of the viewport from centre;
    // while reading, the planet slides further out towards its edge.
    const drift = reading.value * 0.14;
    const sx = cam.sx + Math.sign(cam.sx || 1) * drift;
    const sy = cam.sy + Math.sign(cam.sy || -1) * drift * 0.6;
    camera.setViewOffset(width, height, -sx * width, -sy * height, width, height);
    camera.updateProjectionMatrix();
  }

  // ── HUD (wordmark) ─────────────────────────────────────────
  const hud = createHud(THREE, { env, reducedMotion });

  // ── Sizing ─────────────────────────────────────────────────────────────
  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    portrait = width / height < 0.9 || width < 760;
    renderer.setSize(width, height, false);
    hud.setSize(width, height);
    // Keep the current station framed after a resize.
    if (!cam.to) travel(bus.state.room, bus.state.parent, { instant: true });
    wake(0.5);
  }
  window.addEventListener('resize', resize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => hud.rebuild());

  // ── Pointer ────────────────────────────────────────────────────────────
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' && !finePointer) return;
    parallax.x = (event.clientX / width) * 2 - 1;
    parallax.y = (event.clientY / height) * 2 - 1;
    hud.setPointer(parallax.x, parallax.y);
    wake(1.2);
  }, { passive: true });

  // ── Render loop ────────────────────────────────────────────────────────
  // 60 fps while something moves, 30 fps when idle, paused when hidden.
  let awakeUntil = 0;
  let running = false;
  let last = performance.now();
  let accumulator = 0;
  let lost = false;
  const clock = { now: 0 };
  function wake(seconds = 1) {
    awakeUntil = Math.max(awakeUntil, performance.now() + seconds * 1000);
    if (!running && !document.hidden && !lost) {
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }

  function frame(now) {
    if (document.hidden || lost) {
      running = false;
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    const active = now < awakeUntil;
    const interval = active ? 0 : 1 / 30;
    accumulator += dt;
    last = now;
    if (accumulator >= interval) {
      const t0 = performance.now();
      render(accumulator);
      api.frameMs = performance.now() - t0;
      accumulator = 0;
    }
    requestAnimationFrame(frame);
  }

  function render(dt) {
    clock.now += dt;
    let busy = stepCamera(dt);
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 2.5);
    parallax.sx += (parallax.x - parallax.sx) * k;
    parallax.sy += (parallax.y - parallax.sy) * k;
    if (!reducedMotion) {
      planet.rotation.y += dt * 0.025;
      moonPivot.rotation.z += dt * 0.04;
      stars.rotation.y += dt * 0.002;
    }
    // Reading: fade the universe back so text always sits on near-black.
    const before = reading.value;
    reading.value += (reading.target - reading.value) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
    if (Math.abs(reading.target - reading.value) < 0.002) reading.value = reading.target;
    if (reading.value !== before) busy = true;
    // Wireframe → chrome.
    if (reveal.started && reveal.value < 1) {
      reveal.t += dt;
      reveal.value = reducedMotion ? 1 : Math.min(1, Math.max(0, (reveal.t - 0.5) / 1.6));
      busy = true;
    }
    const drawn = reveal.started ? Math.min(1, (reveal.t || 0) / 0.5) : 0.6;
    wireMaterial.opacity = (reveal.value < 1 ? 0.6 * drawn * (1 - reveal.value) : 0);
    wire.visible = wireRings.visible = wireMaterial.opacity > 0.01;
    chromeParts.forEach((m) => { m.opacity = reveal.value; m.depthWrite = reveal.value > 0.95; });
    const dim = 1 - reading.value * 0.72;
    cam.dolly.lerp(cam.dollyTarget, reducedMotion ? 1 : 1 - Math.exp(-dt * 3));
    nudge.x += (nudge.tx - nudge.x) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 2));
    nudge.y += (nudge.ty - nudge.y) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 2));
    busy = atmo.update(dt, { dim: 0.55 + 0.45 * dim }) || busy;
    planetMaterial.envMapIntensity = 0.95 * dim;
    ringMaterial.envMapIntensity = dim;
    moon.material.envMapIntensity = dim;
    atmosphere.material.uniforms.uStrength.value = 0.3 * dim * reveal.value;
    guide.material.opacity = 0.16 * dim;
    // Pointer-responsive reflections: turn the studio around the chrome.
    scene.environmentRotation.set(parallax.sy * 0.25, parallax.sx * 0.6 + clock.now * (reducedMotion ? 0 : 0.01), 0);

    const toolkitRoom = bus.state.room === 'toolkit';
    const framedRoom = toolkitRoom;
    if (framedRoom && !cam.to) {
      // Follow the stage as the room scrolls or resizes.
      const station = resolveStation(bus.state.room, null);
      if (station) {
        const target = toVec(station);
        cam.pos.lerp(target.pos, reducedMotion ? 1 : 1 - Math.exp(-dt * 6));
        cam.sx += (target.sx - cam.sx) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6));
        cam.sy += (target.sy - cam.sy) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6));
      }
    }
    applyCamera();

    if (orbits) {
      orbits.group.visible = toolkitRoom || performance.now() < toolkitUntil;
    }
    if (orbits && orbits.group.visible) {
      orbits.update(dt, camera);
      busy = busy || orbits.busy;
      if (toolkitRoom || cam.to) bus.emit('frame', { projected: orbits.project(camera, width, height) });
    }

    const homeVisible = bus.state.room === 'home' && !root.classList.contains('intro-open');
    busy = hud.update(dt, { homeVisible }) || busy;
    if (busy) wake(0.3);

    renderer.setViewport(0, 0, width, height);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(hud.scene, hud.camera);
  }

  // ── Context loss → CSS fallback ────────────────────────────────────────
  canvasEl.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    unavailable('WebGL context lost');
  });
  canvasEl.addEventListener('webglcontextrestored', () => location.reload());

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake(0.5);
  });

  // ── Rooms ──────────────────────────────────────────────────────────────
  bus.on('room', ({ id, parent }) => {
    readScroll(document.querySelector('.room.is-active'));
    if (id === 'toolkit') ensureOrbits().then(() => travel('toolkit', null));
    else travel(id, parent);
    // The room's own scroll moves the wordmark, so keep rendering while it settles.
    wake(2);
  });
  // Re-render on any room scroll (wordmark and moon follow DOM positions).
  document.addEventListener('scroll', (event) => {
    const el = event.target;
    if (el && el.classList && el.classList.contains('is-active')) readScroll(el);
    wake(0.4);
  }, { capture: true, passive: true });

  // ── Public API ─────────────────────────────────────────────────────────
  const api = {
    THREE,
    camera,
    get orbits() {
      return orbits;
    },
    ensureOrbits,
    wake,
    pick(clientX, clientY) {
      if (!orbits) return null;
      return orbits.pick((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1, camera);
    }
  };
  bus.universe = api;

  resize();
  if (bus.state.room === 'toolkit') await ensureOrbits();
  travel(bus.state.room || 'home', bus.state.parent, { instant: true });
  // Warm the toolkit system after first paint so the first visit is smooth.
  setTimeout(() => ensureOrbits(), low ? 6000 : 2500);

  if (root.classList.contains('entered')) startReveal();
  render(0.016);
  root.classList.add('webgl-ready');
  bus.state.webgl = true;
  bus.emit('universe:ready', api);
  wake(1);
}
