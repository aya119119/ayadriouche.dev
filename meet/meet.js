// "Meet me": a short winter hike with a 3D Aya. She walks a trail through a
// pine valley to a frozen lake; at each signpost she stops, turns to you and
// says one line — the short self-presentation that can later be
// screen-recorded as a reel.
//
//   - ›, ‹, the ←/→ keys or the dots: walk on to the next stop (or back)
//   - her eyes follow the cursor; her head follows more gently
//   - click her: she waves · click a tree: it shakes off its snow ·
//     click the snow: a puff, and she glances at it
//   - each line has an expression (happy, excited, thinking, proud…)
//
// Every line is a fact already stated on the site. The world is in hike.js.
//
// A real avatar can replace the built-in figure: save a rigged .glb with
// facial blendshapes (ARKit names such as mouthSmileLeft, eyeBlinkLeft,
// browInnerUp, jawOpen) as meet/avatar.glb and run tools/build_case_studies.py;
// it is then loaded instead, with the same eye tracking and expressions.

import { bus } from '../universe/bus.js';
import { buildCharacter } from './character.js?v=hike3';
import { buildHike } from './hike.js?v=alps5';

const LINES = [
  ['Hi, I’m Aya. Come for a walk with me.', 'happy'],
  ['I study Artificial Intelligence at UEMF EIDIA in Fez — I’m in the fourth year of the engineering cycle.', 'neutral'],
  ['I build AI systems that see, listen and read.', 'excited'],
  ['Seven projects so far — from spotting mosquitoes in photographs to coaching people on how they present.', 'happy'],
  ['I took part in the AMD Developer Hackathon Act II, where we built Picture Alive AI.', 'happy'],
  ['Right now I’m starting a research project — more on that soon.', 'thinking'],
  ['Have a project you want to shape? An internship, a collaboration or just an idea — let’s build it together. Say hi!', 'happy']
];
// Where each line is said along the trail (0 = trailhead, 1 = the lake shore),
// and what its signpost reads.
const STOPS = [0.02, 0.17, 0.33, 0.49, 0.65, 0.81, 0.985];
const SIGNS = ['Meet Aya', 'UEMF · EIDIA', 'See · listen · read', 'Projects', 'AMD Hackathon', 'Research', 'Say hi'];

// Expression presets: smile, mouth open, brows up, brow tilt (thinking),
// squint, blush, head tilt.
const EXPRESSIONS = {
  neutral: { smile: 0.25, open: 0, brow: 0, browTilt: 0, squint: 0, blush: 0, tilt: 0 },
  happy: { smile: 0.95, open: 0.05, brow: 0.2, browTilt: 0, squint: 0.3, blush: 0.5, tilt: 0.04 },
  excited: { smile: 1, open: 0.3, brow: 0.7, browTilt: 0, squint: 0.1, blush: 0.45, tilt: 0 },
  proud: { smile: 0.75, open: 0, brow: 0.35, browTilt: 0, squint: 0.2, blush: 0.3, tilt: -0.05 },
  thinking: { smile: 0.05, open: 0, brow: 0.25, browTilt: 1, squint: 0.15, blush: 0, tilt: 0.09 },
  walking: { smile: 0.45, open: 0, brow: 0.1, browTilt: 0, squint: 0.1, blush: 0.25, tilt: 0 }
};

const section = document.querySelector('.meet');
if (section) init(section);

function init(root) {
  const stage = root.querySelector('.meet-stage');
  let canvas = root.querySelector('.meet-canvas');
  const bubble = root.querySelector('.meet-bubble');
  const text = root.querySelector('.meet-text');
  const count = root.querySelector('.meet-count');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let line = 0;
  let typing = null;
  let talkUntil = 0;
  let mood = 'happy';
  let scene3d = null;

  function say(i) {
    line = Math.max(0, Math.min(LINES.length - 1, i));
    const [full, expression] = LINES[line];
    mood = expression;
    count.textContent = String(line + 1).padStart(2, '0') + ' / ' + String(LINES.length).padStart(2, '0');
    root.querySelectorAll('.meet-dot').forEach((dot, k) => dot.setAttribute('aria-current', String(k === line)));
    bubble.classList.remove('is-away');
    clearInterval(typing);
    if (reducedMotion) {
      text.textContent = full;
    } else {
      let k = 0;
      text.textContent = '';
      typing = setInterval(() => {
        k += 2;
        text.textContent = full.slice(0, k);
        if (k >= full.length) clearInterval(typing);
      }, 28);
    }
    talkUntil = performance.now() + Math.min(4200, full.length * 45);
    if (scene3d) {
      if (line === 0) scene3d.wave();
      scene3d.wake(5);
    }
  }

  // Walk to a stop (with 3D), or just change the line (without).
  function go(i) {
    const next = Math.max(0, Math.min(LINES.length - 1, i));
    if (scene3d && scene3d.walkTo) scene3d.walkTo(next);
    else say(next);
  }

  // Dots: one per stop, so the trail can be read and jumped along.
  const dots = el('div', 'meet-dots');
  LINES.forEach((_, k) => {
    const dot = el('button', 'meet-dot');
    dot.type = 'button';
    dot.setAttribute('aria-label', 'Stop ' + (k + 1) + ': ' + SIGNS[k]);
    dot.addEventListener('click', () => go(k));
    dots.append(dot);
  });
  count.after(dots);

  root.querySelector('.meet-next').addEventListener('click', () => go(target() + 1));
  root.querySelector('.meet-prev').addEventListener('click', () => go(target() - 1));
  root.querySelector('.meet-hi').addEventListener('click', () => {
    if (scene3d) scene3d.wave();
    say(line);
  });
  const target = () => (scene3d && scene3d.target != null ? scene3d.target() : line);

  window.addEventListener('keydown', (event) => {
    if (bus.state.room !== 'meet' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest && event.target.closest('input, textarea, select')) return;
    if (event.key === 'ArrowRight') {
      go(target() + 1);
      event.preventDefault();
    } else if (event.key === 'ArrowLeft') {
      go(target() - 1);
      event.preventDefault();
    }
  });

  let greeted = false;
  function onRoom() {
    if (bus.state.room !== 'meet') return;
    if (!scene3d) launch(false);
    if (!greeted) {
      greeted = true;
      setTimeout(() => say(line), 600);
    } else if (scene3d) scene3d.wake(3);
  }
  window.addEventListener('room:change', onRoom);
  // A direct link may open this room before this script has loaded.
  onRoom();
  say(0);

  // Start the 3D walk. If the full scene fails (often: not enough graphics
  // memory), retry once in a lighter mode on a fresh canvas; if that fails
  // too, offer a button instead of leaving an empty space.
  function freshCanvas() {
    const next = canvas.cloneNode(false);
    canvas.replaceWith(next);
    canvas = next;
  }
  function launch(light) {
    root.classList.remove('meet--no-3d');
    start(light).catch((error) => {
      console.warn('[meet] 3D walk failed' + (light ? ' in light mode' : '') + ':', error);
      scene3d = null;
      freshCanvas();
      if (!light) {
        try { sessionStorage.setItem('meet-light', '1'); } catch (e) {}
        launch(true);
      } else {
        root.classList.add('meet--no-3d');
        // Say what went wrong, so it can be reported and fixed.
        errorNote.textContent = '3D walk could not start: ' + (error && error.message ? error.message : String(error));
      }
    });
  }
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'button meet-retry';
  retry.textContent = 'Load the 3D walk';
  retry.addEventListener('click', () => launch(true));
  stage.append(retry);
  const errorNote = document.createElement('p');
  errorNote.className = 'meet-error';
  stage.append(errorNote);

  async function start(light = false) {
    // (If WebGL is truly unavailable, creating the renderer throws and the lines still play.)
    scene3d = { wave() {}, wake() {} }; // placeholder while loading
    const THREE = await import('three');
    let remembered = false;
    try { remembered = sessionStorage.getItem('meet-light') === '1'; } catch (e) {}
    const lowPower = light || remembered || /lowpower=1/.test(location.search) || (navigator.hardwareConcurrency || 8) <= 4;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: lowPower ? 'default' : 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    if (!renderer.getContext() || renderer.getContext().isContextLost()) throw new Error('WebGL context unavailable');
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // If the graphics context is lost later (memory pressure), rebuild light.
    let dead = false;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      dead = true;
      running = false;
      console.warn('[meet] graphics context lost; reloading the walk in light mode');
      try { sessionStorage.setItem('meet-light', '1'); } catch (e) {}
      scene3d = null;
      root.classList.remove('meet--ready');
      setTimeout(() => {
        freshCanvas();
        launch(true);
      }, 300);
    }, { once: true });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 4000);

    const world = await buildHike(THREE, { stops: STOPS, labels: SIGNS, lowPower });
    scene.add(world.sky, world.group);
    // Light: a warm late-summer sun, sky fill from the photographed sky (with
    // aerial haze), green bounce from the meadow.
    const hemi = new THREE.HemisphereLight(0xdfe9f7, 0x6b7f4a, 0.9);
    scene.add(hemi);
    world.setupSky(scene, renderer).then((lit) => {
      if (lit) hemi.intensity = 0.45;
    });
    const sun = new THREE.DirectionalLight(0xffeccc, 3.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 160 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);
    const SUN_DIR = world.sunDir.clone();

    // Her face catches a soft key from the camera side.
    const faceLight = new THREE.PointLight(0xfff1e6, 3, 9, 1.6);
    scene.add(faceLight);

    const rig = (await loadVRM(THREE, lowPower).catch((error) => {
      console.warn('[meet] avatar.vrm could not load, using the built-in figure:', error);
      return null;
    })) || (await loadAvatar(THREE).catch(() => null)) || proceduralRig(THREE);
    rig.root.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(rig.root);
    await world.ready; // textures and sky photo (capped; never blocks for long)

    // ── Walking state ─────────────────────────────────────────────────────
    const walk = { u: world.stopAt[0], target: 0, speed: 0, phase: 0, amount: 0, yaw: 0 };
    const SPEED = 6.5;
    function walkTo(i) {
      walk.target = Math.max(0, Math.min(LINES.length - 1, i));
      bubble.classList.add('is-away');
      clearInterval(typing);
      root.querySelectorAll('.meet-dot').forEach((dot, k) => dot.setAttribute('aria-current', String(k === walk.target)));
      count.textContent = String(walk.target + 1).padStart(2, '0') + ' / ' + String(LINES.length).padStart(2, '0');
      if (reducedMotion) walk.u = world.stopAt[walk.target];
      arrived = false;
      wake(2);
    }
    let arrived = true;

    // ── Pointer and clicks ────────────────────────────────────────────────
    const pointer = { x: 0, y: 0, inside: false };
    const ndc = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    stage.addEventListener('pointermove', (event) => {
      const r = stage.getBoundingClientRect();
      pointer.x = ((event.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((event.clientY - r.top) / r.height) * 2 - 1;
      pointer.inside = true;
      wake(2);
    });
    stage.addEventListener('pointerleave', () => {
      pointer.inside = false;
    });

    let glance = null; // a point she looks at for a moment
    let glanceUntil = 0;
    let delightUntil = 0;
    const pickables = [rig.root, world.trees, ...world.group.children.filter((o) => o.name === 'ground')];
    stage.addEventListener('click', (event) => {
      const r = stage.getBoundingClientRect();
      ndc.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(pickables, true)[0];
      if (!hit) return;
      let o = hit.object;
      let isHer = false;
      while (o) {
        if (o === rig.root) isHer = true;
        o = o.parent;
      }
      if (isHer) {
        wave();
        delightUntil = performance.now() + 2200;
      } else if (hit.object === world.trees) {
        world.shakeTree(hit.instanceId);
        glance = hit.point.clone();
        glanceUntil = performance.now() + 1600;
      } else {
        world.puff(hit.point);
        glance = hit.point.clone();
        glanceUntil = performance.now() + 1400;
      }
      wake(3);
    });

    let waveT = -1;
    function wave() {
      waveT = 0;
      wake(3);
    }

    const face = { smile: 0.3, open: 0, brow: 0, browTilt: 0, squint: 0, blush: 0, tilt: 0 };
    let time = 0;
    let nextBlink = 2;
    let blink = 0;
    let running = false;
    let awakeUntil = 0;
    let last = 0;

    function wake(seconds = 2) {
      awakeUntil = Math.max(awakeUntil, performance.now() + seconds * 1000);
      if (!running && bus.state.room === 'meet' && !document.hidden) {
        running = true;
        last = performance.now();
        requestAnimationFrame(frame);
      }
    }

    let narrow = false;
    function resize() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      narrow = w / h < 0.9;
      camera.fov = narrow ? 52 : 42;
      camera.updateProjectionMatrix();
      wake(1);
    }
    window.addEventListener('resize', resize);

    const P = new THREE.Vector3();
    const T = new THREE.Vector3();
    const right = new THREE.Vector3();
    const camGoal = new THREE.Vector3();
    const lookGoal = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    const lookWorld = new THREE.Vector3();
    const headWorld = new THREE.Vector3();
    const local = new THREE.Vector3();
    let camReady = false;

    function placeCamera(dt, stopped) {
      // Walking: from behind her right shoulder, looking down the trail
      // towards the lake and the peaks. Stopped: in front of her, three-quarter,
      // close enough to read her face, the valley behind her.
      const dir = Math.sign(walk.speed || 1);
      if (stopped) {
        const d = narrow ? 8.2 : 6.8;
        if (walk.target === LINES.length - 1) {
          // The last stop: look back at her with the frozen lake and the peaks behind.
          camGoal.copy(P).addScaledVector(T, -d * 0.85).addScaledVector(right, d * 0.5);
        } else {
          camGoal.copy(P).addScaledVector(T, d * 0.55).addScaledVector(right, d * 0.84);
        }
      } else {
        const d = narrow ? 10 : 8.5;
        camGoal.copy(P).addScaledVector(T, -d * 0.72 * dir).addScaledVector(right, d * 0.7);
      }
      camGoal.y = Math.max(P.y + rig.eyeLevel + (stopped ? (narrow ? 0.35 : -0.1) : 1.1), world.height(camGoal.x, camGoal.z) + 1.8);
      lookGoal.copy(P).addScaledVector(T, stopped ? 0 : 4 * dir);
      lookGoal.y = P.y + rig.eyeLevel - (stopped ? (narrow ? 0.95 : 0.12) : -1.6);
      if (stopped && !narrow) lookGoal.addScaledVector(right, 0.9).addScaledVector(T, walk.target === LINES.length - 1 ? 0.6 : -0.4);
      const k = !camReady || reducedMotion ? 1 : 1 - Math.exp(-dt * 1.8);
      camera.position.lerp(camGoal, k);
      camLook.lerp(lookGoal, k);
      camReady = true;
      camera.lookAt(camLook);
    }

    function frame(now) {
      if (dead) return;
      if (bus.state.room !== 'meet' || document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      // ── Walk along the trail towards the target stop ──
      const goal = world.stopAt[walk.target];
      const gap = goal - walk.u;
      const want = Math.sign(gap) * SPEED * Math.min(1, Math.abs(gap) / 2.5 + 0.25);
      walk.speed += (want - walk.speed) * (1 - Math.exp(-dt * 4));
      const step = walk.speed * dt;
      // Arrive when this step would reach (or pass) the stop.
      if (Math.abs(gap) <= Math.abs(step) + 0.08 || Math.sign(gap) !== Math.sign(gap - step)) {
        walk.u = goal;
        walk.speed = 0;
        if (!arrived) {
          arrived = true;
          say(walk.target);
        }
      } else {
        walk.u += step;
      }
      const moving = Math.abs(walk.speed) > 0.3;
      walk.amount += ((moving ? 1 : 0) - walk.amount) * (1 - Math.exp(-dt * 6));
      walk.phase += Math.abs(walk.speed) * dt * 1.35;

      const t = walk.u / world.length;
      world.curve.getPointAt(Math.min(1, Math.max(0, t)), P);
      world.curve.getTangentAt(Math.min(1, Math.max(0, t)), T);
      T.y = 0;
      T.normalize();
      right.set(-T.z, 0, T.x);
      P.y = world.height(P.x, P.z);
      const bob = Math.abs(Math.sin(walk.phase)) * 0.06 * walk.amount;
      rig.root.position.set(P.x, P.y + bob, P.z);

      placeCamera(dt, arrived);

      // Face the way she walks; turn to you when she stops to talk.
      const heading = Math.atan2(T.x * Math.sign(walk.speed || 1), T.z * Math.sign(walk.speed || 1));
      const toCam = Math.atan2(camera.position.x - P.x, camera.position.z - P.z);
      const wantYaw = arrived ? toCam - 0.2 : heading;
      let dy = wantYaw - walk.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      walk.yaw += dy * (1 - Math.exp(-dt * 5));
      rig.root.rotation.y = walk.yaw;

      // The sun's shadow box follows her.
      sun.position.copy(P).addScaledVector(SUN_DIR, 80);
      sun.target.position.copy(P);
      faceLight.position.copy(camera.position).add(new THREE.Vector3(0, 1.2, 0)).lerp(P, 0.35);

      // ── Face ──
      rig.headWorld(headWorld);
      const hp = headWorld.clone().project(camera);
      const overFace = pointer.inside && Math.hypot(pointer.x - hp.x, -pointer.y - hp.y) < 0.12;
      const delighted = now < delightUntil;
      const target = EXPRESSIONS[overFace || delighted ? 'happy' : !arrived ? 'walking' : mood] || EXPRESSIONS.neutral;
      const ke = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
      Object.keys(face).forEach((key) => {
        face[key] += (target[key] - face[key]) * ke;
      });
      const talking = !reducedMotion && arrived && now < talkUntil;
      const open = face.open + (talking ? Math.abs(Math.sin(time * 13)) * 0.45 : 0);

      nextBlink -= dt;
      if (nextBlink <= 0) {
        blink = 0.15;
        nextBlink = 2.2 + Math.random() * 3.5;
      }
      if (blink > 0) blink -= dt;
      const closed = blink > 0 ? Math.sin((1 - blink / 0.15) * Math.PI) : 0;

      // Where she looks: something you clicked, else the cursor, else you.
      const thinkingLook = arrived && mood === 'thinking' && !pointer.inside;
      if (glance && now < glanceUntil) {
        lookWorld.copy(glance);
      } else if (pointer.inside) {
        ndc.set(pointer.x, -pointer.y);
        ray.setFromCamera(ndc, camera);
        lookWorld.copy(ray.ray.origin).addScaledVector(ray.ray.direction, camera.position.distanceTo(headWorld));
      } else if (!arrived) {
        lookWorld.copy(headWorld).addScaledVector(T, 6 * Math.sign(walk.speed || 1));
      } else {
        lookWorld.copy(camera.position);
      }
      if (thinkingLook) lookWorld.copy(headWorld).addScaledVector(right, 1.5).add(new THREE.Vector3(0, 1.4, 0)).addScaledVector(T, 1);
      local.copy(lookWorld);
      rig.root.worldToLocal(local);
      local.y -= rig.eyeLevel;
      const yaw = Math.max(-0.75, Math.min(0.75, Math.atan2(local.x, Math.max(0.3, local.z))));
      const pitch = Math.max(-0.4, Math.min(0.4, -Math.atan2(local.y, Math.hypot(local.x, local.z))));

      rig.update({
        dt,
        time: reducedMotion ? 0 : time,
        look: lookWorld,
        headYaw: yaw * 0.55,
        headPitch: pitch * 0.45,
        face: { ...face, open, closed },
        waveT,
        walk: { amount: walk.amount, phase: walk.phase }
      });
      if (waveT >= 0) {
        waveT += dt;
        if (waveT > 2.6) waveT = -1;
      }

      const busyWorld = world.update(reducedMotion ? 0 : dt, camera, reducedMotion);

      // Keep the speech bubble beside her head.
      const anchor = rig.bubbleAnchor().project(camera);
      const r = stage.getBoundingClientRect();
      // Kept inside the frame.
      const bx = Math.min(Math.max(8, (anchor.x * 0.5 + 0.5) * r.width), r.width - bubble.offsetWidth - 8);
      const by = Math.min(Math.max(8, (-anchor.y * 0.5 + 0.5) * r.height), r.height - bubble.offsetHeight - 8);
      bubble.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px)`;

      renderer.render(scene, camera);
      // Snow keeps falling while the room is open; slow to ~20 fps when idle.
      const busy = now < awakeUntil || talking || waveT >= 0 || blink > 0 || !arrived || busyWorld;
      if (busy && !reducedMotion) requestAnimationFrame(frame);
      else setTimeout(() => requestAnimationFrame(frame), reducedMotion ? 250 : 50);
    }

    scene3d = { wave, wake, walkTo, target: () => walk.target };
    walk.target = line;
    walk.u = world.stopAt[line];
    root.classList.add('meet--ready');
    resize();
    wake(3);
  }
}

function el(tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

// ── The built-in figure ────────────────────────────────────────────────────
function proceduralRig(THREE) {
  const aya = buildCharacter(THREE, { env: null, floor: false, outfit: 'hike' });
  let lastMouth = '';
  const tmp = new THREE.Vector3();
  const eyeLevel = 2.91;
  return {
    root: aya.root,
    eyeLevel,
    headWorld(out) {
      return aya.face.getWorldPosition(out);
    },
    bubbleAnchor() {
      tmp.set(0.3, 0.12, 0);
      return aya.face.localToWorld(tmp);
    },
    update({ time, look, headYaw, headPitch, face, waveT, walk = { amount: 0, phase: 0 } }) {
      const breath = Math.sin(time * 1.6);
      aya.torso.scale.set(1 + breath * 0.004, 1 + breath * 0.008, 1);
      const still = 1 - walk.amount;
      const swing = Math.sin(walk.phase) * walk.amount;
      aya.body.rotation.y = Math.sin(time * 0.3) * 0.04 * still + swing * 0.05;
      aya.torso.rotation.y = -swing * 0.06;
      // Walking: legs swing from the hip, arms swing opposite.
      aya.legs[0].rotation.x = swing * 0.42;
      aya.legs[1].rotation.x = -swing * 0.42;
      aya.arms.right.shoulder.rotation.x = -swing * 0.38;
      aya.arms.left.shoulder.rotation.x = swing * 0.38;
      aya.arms.right.elbow.rotation.x = -walk.amount * 0.25;
      aya.arms.left.elbow.rotation.x = -walk.amount * 0.25;
      // The braid swings a little with each step.
      aya.braid.rotation.z = Math.sin(walk.phase * 2) * 0.03 * walk.amount;
      aya.braid.rotation.x = Math.sin(time * 1.3) * 0.01;
      aya.head.rotation.set(headPitch, headYaw, face.tilt);
      aya.locks.forEach((lock, i) => {
        lock.rotation.z = Math.sin(time * 1.2 + i) * 0.008 - headYaw * 0.04;
      });
      aya.eyes.forEach((eye) => eye.lookAt(look));
      // Eyelids: blinks close them; a smile squints them a little.
      aya.lids.forEach((lid) => {
        lid.rotation.x = 0.4 + face.squint * 0.35 + face.closed * 2.15;
      });
      aya.brows.forEach((brow, i) => {
        const side = i === 0 ? -1 : 1;
        const lift = face.brow * 0.014 + (side > 0 ? face.browTilt * 0.012 : 0);
        brow.position.y = 0.092 + lift;
        brow.rotation.z = Math.PI / 2 - side * (0.12 + face.brow * 0.08) + (side > 0 ? -face.browTilt * 0.15 : 0);
      });
      aya.cheeks.forEach((cheek) => {
        cheek.material.opacity = face.blush * 0.35;
      });
      const key = `${face.smile.toFixed(2)}|${face.open.toFixed(2)}`;
      if (key !== lastMouth) {
        lastMouth = key;
        aya.setMouth(face.smile, face.open, 1 + face.smile * 0.15);
      }
      // Waving with her left hand (screen right).
      const arm = aya.arms.left;
      if (waveT >= 0) {
        const up = Math.min(1, waveT / 0.35) * (waveT > 2.2 ? Math.max(0, 1 - (waveT - 2.2) / 0.4) : 1);
        arm.shoulder.rotation.z = arm.rest + up * 2.5;
        arm.elbow.rotation.z = up * (0.6 + Math.sin(waveT * 10) * 0.35);
      } else {
        arm.shoulder.rotation.z = arm.rest;
        arm.elbow.rotation.z = 0;
      }
    }
  };
}

// ── Aya's VRoid avatar (meet/avatar.vrm), driven by @pixiv/three-vrm ──────
// Walks (hips, legs, knees, arms), waves, follows the cursor with her eyes
// (VRM look-at), blinks, talks and changes expression; her hair swings with
// the model's own spring bones.
async function loadVRM(THREE, lowPower) {
  const ok = await fetch('meet/avatar.vrm', { method: 'HEAD', cache: 'no-cache' }).then((r) => r.ok).catch(() => false);
  if (!ok) return null;
  const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('@pixiv/three-vrm')
  ]);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.loadAsync('meet/avatar.vrm');
  const vrm = gltf.userData.vrm;
  if (!vrm) return null;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(gltf.scene);
  VRMUtils.rotateVRM0(vrm);
  // Keep graphics memory modest: textures at most 1024 px (512 on weak devices).
  shrinkTextures(vrm.scene, lowPower ? 512 : 1024);

  const h = vrm.humanoid;
  const bone = (name) => h.getNormalizedBoneNode(name);
  const B = {
    hips: bone('hips'), spine: bone('spine'), chest: bone('chest'), neck: bone('neck'), head: bone('head'),
    lUpLeg: bone('leftUpperLeg'), rUpLeg: bone('rightUpperLeg'), lLeg: bone('leftLowerLeg'), rLeg: bone('rightLowerLeg'),
    lArm: bone('leftUpperArm'), rArm: bone('rightUpperArm'), lFore: bone('leftLowerArm'), rFore: bone('rightLowerArm')
  };

  // Scale her to the world (the built-in figure is ~3.1 units tall).
  vrm.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(vrm.scene);
  const scale = 3.1 / Math.max(0.5, box.max.y - box.min.y);
  const root = new THREE.Group();
  vrm.scene.scale.setScalar(scale);
  vrm.scene.position.y = -box.min.y * scale;
  root.add(vrm.scene);
  root.updateMatrixWorld(true);
  const headPos = new THREE.Vector3();
  B.head.getWorldPosition(headPos);
  const eyeLevel = headPos.y + 0.06 * scale;
  const hipsY = B.hips.position.y;

  const lookTarget = new THREE.Object3D();
  if (vrm.lookAt) vrm.lookAt.target = lookTarget;
  const em = vrm.expressionManager;
  const set = (name, v) => { if (em && em.getExpression(name)) em.setValue(name, Math.max(0, Math.min(1, v))); };
  const tmp = new THREE.Vector3();

  return {
    root,
    eyeLevel,
    headWorld(out) {
      return B.head.getWorldPosition(out);
    },
    bubbleAnchor() {
      // Beside her head, on her left (the viewer's right), not over the face.
      return B.head.localToWorld(tmp.set(0.2, 0.12, 0));
    },
    update({ dt, time, look, headYaw, headPitch, face, waveT, walk = { amount: 0, phase: 0 } }) {
      const a = walk.amount;
      const still = 1 - a;
      const sw = Math.sin(walk.phase) * a;
      const breath = Math.sin(time * 1.6);
      // Relaxed standing pose (arms down from the T-pose) plus walking.
      B.lArm.rotation.set(sw * 0.45, 0, -1.25 + still * 0.02 * breath);
      B.rArm.rotation.set(-sw * 0.45, 0, 1.25 - still * 0.02 * breath);
      B.lFore.rotation.set(0, 0, -0.12 - a * 0.25);
      B.rFore.rotation.set(0, 0, 0.12 + a * 0.25);
      B.lUpLeg.rotation.x = -sw * 0.5;
      B.rUpLeg.rotation.x = sw * 0.5;
      B.lLeg.rotation.x = Math.max(0, Math.sin(walk.phase + Math.PI / 2)) * 0.7 * a;
      B.rLeg.rotation.x = Math.max(0, Math.sin(walk.phase - Math.PI / 2)) * 0.7 * a;
      B.hips.position.y = hipsY - Math.abs(Math.cos(walk.phase)) * 0.015 * a;
      B.hips.rotation.y = sw * 0.08;
      if (B.chest) B.chest.rotation.set(breath * 0.01 * still, -sw * 0.1, 0);
      if (B.spine) B.spine.rotation.set(0.03 * a, 0, Math.sin(time * 0.4) * 0.01 * still);
      // Head follows gently; the neck takes part of it.
      B.head.rotation.set(headPitch * 0.6, headYaw * 0.6, face.tilt);
      if (B.neck) B.neck.rotation.set(headPitch * 0.4, headYaw * 0.4, 0);
      // Waving with her left hand.
      if (waveT >= 0) {
        const up = Math.min(1, waveT / 0.35) * (waveT > 2.2 ? Math.max(0, 1 - (waveT - 2.2) / 0.4) : 1);
        B.lArm.rotation.set(0, 0, -1.25 + up * 2.45);
        B.lFore.rotation.set(0, up * -0.3, up * (0.5 + Math.sin(waveT * 10) * 0.35));
      }
      // Expressions, kept subtle and natural.
      set('happy', face.smile * 0.38);
      set('relaxed', face.smile * 0.35 + face.squint * 0.2);
      set('surprised', Math.max(0, face.brow - 0.3) * 0.5);
      set('sad', face.browTilt * 0.12);
      set('aa', face.open * 0.85);
      set('blink', face.closed);
      lookTarget.position.copy(look);
      vrm.update(dt);
    }
  };
}

function shrinkTextures(root, max) {
  const seen = new Set();
  const visit = (tex) => {
    if (!tex || !tex.isTexture || seen.has(tex) || !tex.image) return;
    seen.add(tex);
    const img = tex.image;
    const w = img.width || 0;
    const h = img.height || 0;
    if (Math.max(w, h) <= max) return;
    const k = max / Math.max(w, h);
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    tex.image = c;
    tex.needsUpdate = true;
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      Object.values(m).forEach(visit);
      if (m.uniforms) Object.values(m.uniforms).forEach((u) => visit(u && u.value));
    });
  });
}

// ── A real avatar, if one has been provided (meet/avatar.glb) ─────────────
async function loadAvatar(THREE) {
  const present = await fetch('media.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  if (!present.includes('meet/avatar.glb')) return null;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync('meet/avatar.glb');
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const height = box.max.y - box.min.y;
  model.scale.setScalar(3.4 / height);
  model.position.y = -box.min.y * (3.4 / height);
  const find = (re) => {
    let hit = null;
    model.traverse((o) => {
      if (!hit && o.isBone && re.test(o.name)) hit = o;
    });
    return hit;
  };
  const headBone = find(/head$/i) || find(/head/i);
  const eyeBones = [find(/(left|l)[_.]?eye|eye[_.]?(left|l)$/i), find(/(right|r)[_.]?eye|eye[_.]?(right|r)$/i)].filter(Boolean);
  const morphMeshes = [];
  model.traverse((o) => {
    if (o.isMesh && o.morphTargetDictionary) morphMeshes.push(o);
  });
  const setMorph = (names, value) => morphMeshes.forEach((m) => names.forEach((n) => {
    const i = m.morphTargetDictionary[n];
    if (i !== undefined) m.morphTargetInfluences[i] = value;
  }));
  const tmp = new THREE.Vector3();
  const head0 = headBone ? headBone.rotation.clone() : null;
  return {
    root: model,
    eyeLevel: 3.4 * 0.93,
    headWorld(out) {
      return headBone ? headBone.getWorldPosition(out) : out.set(0, 3.2, 0);
    },
    bubbleAnchor() {
      if (headBone) headBone.getWorldPosition(tmp);
      else tmp.set(0, 3.2, 0);
      return tmp.add(new THREE.Vector3(0.3, 0.1, 0));
    },
    update({ look, headYaw, headPitch, face }) {
      if (headBone) headBone.rotation.set(head0.x + headPitch, head0.y + headYaw, head0.z + face.tilt);
      eyeBones.forEach((b) => b.lookAt(look));
      setMorph(['mouthSmileLeft', 'mouthSmileRight', 'mouthSmile_L', 'mouthSmile_R', 'mouthSmile'], face.smile * 0.8);
      setMorph(['jawOpen'], face.open * 0.5);
      setMorph(['browInnerUp'], face.brow * 0.6);
      setMorph(['browOuterUpLeft', 'browOuterUpRight'], face.brow * 0.4);
      setMorph(['eyeSquintLeft', 'eyeSquintRight'], face.squint);
      setMorph(['eyeBlinkLeft', 'eyeBlinkRight', 'eyeBlink_L', 'eyeBlink_R'], face.closed);
      setMorph(['cheekSquintLeft', 'cheekSquintRight'], face.blush * 0.5);
    }
  };
}
