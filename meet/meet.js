// "Meet me": a 3D Aya who introduces the portfolio in a few lines — the short
// self-presentation that can later be screen-recorded as a reel.
//
//   - her eyes follow the cursor; her head follows more gently
//   - she blinks, breathes, and waves hello
//   - each line has an expression (happy, excited, thinking, proud…) that
//     blends in on her brows, eyelids, cheeks and mouth; she talks while the
//     line types out, and smiles when you hover over her face
//
// Every line is a fact already stated on the site.
//
// A real avatar can replace the built-in figure: save a rigged .glb with
// facial blendshapes (ARKit names such as mouthSmileLeft, eyeBlinkLeft,
// browInnerUp, jawOpen) as meet/avatar.glb and run tools/build_case_studies.py;
// it is then loaded instead, with the same eye tracking and expressions.

import { bus } from '../universe/bus.js';
import { buildCharacter } from './character.js';
import { studioEnvironment } from '../universe/materials.js';

const LINES = [
  ['Hi, I’m Aya.', 'happy'],
  ['I study Artificial Intelligence at UEMF EIDIA in Fez — I’m in the fourth year of the engineering cycle.', 'neutral'],
  ['I build AI systems that see, listen and read.', 'excited'],
  ['Seven projects so far — from spotting mosquitoes in photographs to coaching people on how they present.', 'happy'],
  ['BrainConnect took 3rd place at the AMD Developer Hackathon Act II.', 'proud'],
  ['Lately I’m exploring privacy-preserving AI: record linkage and secure federated learning.', 'thinking'],
  ['I’m looking for an internship in applied AI. My résumé and contacts are just above — say hi!', 'happy']
];

// Expression presets: smile, mouth open, brows up, brow tilt (thinking),
// squint, blush, head tilt.
const EXPRESSIONS = {
  neutral: { smile: 0.25, open: 0, brow: 0, browTilt: 0, squint: 0, blush: 0, tilt: 0 },
  happy: { smile: 0.95, open: 0.05, brow: 0.2, browTilt: 0, squint: 0.3, blush: 0.5, tilt: 0.04 },
  excited: { smile: 1, open: 0.3, brow: 0.7, browTilt: 0, squint: 0.1, blush: 0.45, tilt: 0 },
  proud: { smile: 0.75, open: 0, brow: 0.35, browTilt: 0, squint: 0.2, blush: 0.3, tilt: -0.05 },
  thinking: { smile: 0.05, open: 0, brow: 0.25, browTilt: 1, squint: 0.15, blush: 0, tilt: 0.09 }
};

const section = document.querySelector('.meet');
if (section) init(section);

function init(root) {
  const stage = root.querySelector('.meet-stage');
  const canvas = root.querySelector('.meet-canvas');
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
    line = (i + LINES.length) % LINES.length;
    const [full, expression] = LINES[line];
    mood = expression;
    count.textContent = String(line + 1).padStart(2, '0') + ' / ' + String(LINES.length).padStart(2, '0');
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

  root.querySelector('.meet-next').addEventListener('click', () => say(line + 1));
  root.querySelector('.meet-prev').addEventListener('click', () => say(line - 1));
  root.querySelector('.meet-hi').addEventListener('click', () => {
    if (scene3d) scene3d.wave();
    say(0);
  });

  let greeted = false;
  function onRoom() {
    if (bus.state.room !== 'meet') return;
    if (!scene3d) start().catch((error) => {
      console.warn('[meet]', error);
      root.classList.add('meet--no-3d');
    });
    if (!greeted) {
      greeted = true;
      setTimeout(() => say(0), 600);
    } else if (scene3d) scene3d.wake(3);
  }
  window.addEventListener('room:change', onRoom);
  // A direct link may open this room before this script has loaded.
  onRoom();
  say(0);

  async function start() {
    // (If WebGL is truly unavailable, creating the renderer throws and the lines still play.)
    scene3d = { wave() {}, wake() {} }; // placeholder while loading
    const THREE = await import('three');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    const env = studioEnvironment(THREE, renderer);
    scene.environment = env;
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

    // Portrait lighting: a warm soft key, a cool rim, a gentle fill.
    scene.add(new THREE.HemisphereLight(0xf4f1ec, 0x20232a, 0.8));
    const key = new THREE.DirectionalLight(0xfff3e8, 2.4);
    key.position.set(-2.5, 4, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xc8d6ff, 1.8);
    rim.position.set(3, 3, -3);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(3, 1.5, 3);
    scene.add(fill);

    const rig = await loadAvatar(THREE, env).catch(() => null) || proceduralRig(THREE, env);
    scene.add(rig.root);

    const pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false };
    stage.addEventListener('pointermove', (event) => {
      const r = stage.getBoundingClientRect();
      pointer.x = ((event.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((event.clientY - r.top) / r.height) * 2 - 1;
      pointer.inside = true;
      wake(2);
    });
    stage.addEventListener('pointerleave', () => {
      pointer.x = 0;
      pointer.y = 0;
      pointer.inside = false;
    });
    stage.addEventListener('click', () => wave());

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

    function resize() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Frame her from mid-thigh up; step back on narrow screens.
      const distance = w / h < 0.8 ? 5.2 : 3.5;
      camera.position.set(0, rig.eyeLevel - 0.25, distance);
      camera.lookAt(0, rig.eyeLevel - 0.5, 0);
      camera.updateProjectionMatrix();
      wake(1);
    }
    window.addEventListener('resize', resize);

    const look = new THREE.Vector3();
    const headWorld = new THREE.Vector3();

    function frame(now) {
      if (bus.state.room !== 'meet' || document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const k = 1 - Math.exp(-dt * 6);
      pointer.sx += (pointer.x - pointer.sx) * k;
      pointer.sy += (pointer.y - pointer.sy) * k;

      // Is the pointer over her face? Then she smiles at you.
      rig.headWorld(headWorld);
      const hp = headWorld.clone().project(camera);
      const overFace = pointer.inside && Math.hypot(pointer.x - hp.x, -pointer.y - hp.y) < 0.18;

      // Blend towards the current expression.
      const target = EXPRESSIONS[overFace ? 'happy' : mood] || EXPRESSIONS.neutral;
      const ke = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
      Object.keys(face).forEach((key) => {
        face[key] += (target[key] - face[key]) * ke;
      });
      const talking = !reducedMotion && now < talkUntil;
      const open = face.open + (talking ? Math.abs(Math.sin(time * 13)) * 0.45 : 0);

      // Blinks.
      nextBlink -= dt;
      if (nextBlink <= 0) {
        blink = 0.15;
        nextBlink = 2.2 + Math.random() * 3.5;
      }
      if (blink > 0) blink -= dt;
      const closed = blink > 0 ? Math.sin((1 - blink / 0.15) * Math.PI) : 0;

      // Eyes look at the cursor (or up and aside while thinking).
      const thinkingLook = mood === 'thinking' && !pointer.inside;
      look.set(thinkingLook ? 0.9 : pointer.sx * 2.2, rig.eyeLevel + (thinkingLook ? 0.7 : -pointer.sy * 1.3), 2.5);

      rig.update({
        dt,
        time: reducedMotion ? 0 : time,
        look,
        headYaw: pointer.sx * 0.3 + (thinkingLook ? 0.12 : 0),
        headPitch: pointer.sy * 0.14 - (thinkingLook ? 0.08 : 0),
        face: { ...face, open, closed },
        waveT
      });
      if (waveT >= 0) {
        waveT += dt;
        if (waveT > 2.6) waveT = -1;
      }

      // Keep the speech bubble beside her head.
      const anchor = rig.bubbleAnchor().project(camera);
      const r = stage.getBoundingClientRect();
      bubble.style.transform = `translate(${Math.round((anchor.x * 0.5 + 0.5) * r.width)}px, ${Math.round((-anchor.y * 0.5 + 0.5) * r.height)}px)`;

      renderer.render(scene, camera);
      const busy = now < awakeUntil || talking || waveT >= 0 || blink > 0;
      if (busy) requestAnimationFrame(frame);
      else setTimeout(() => requestAnimationFrame(frame), 50);
    }

    scene3d = { wave, wake };
    root.classList.add('meet--ready');
    resize();
    wake(3);
  }
}

// ── The built-in figure ────────────────────────────────────────────────────
function proceduralRig(THREE, env) {
  const aya = buildCharacter(THREE, { env });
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
    update({ time, look, headYaw, headPitch, face, waveT }) {
      const breath = Math.sin(time * 1.6);
      aya.torso.scale.set(1 + breath * 0.004, 1 + breath * 0.008, 1);
      aya.body.rotation.y = Math.sin(time * 0.3) * 0.04;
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
