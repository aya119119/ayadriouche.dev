// Aya's avatar: her VRoid model (meet/avatar.vrm, driven by @pixiv/three-vrm),
// or a rigged .glb, or the built-in figure. Moved unchanged from meet.js; the
// additions are an optional sitting pose (pose.sit, 0..1) for benches and the
// desk chair, a working pose at the desk (pose.desk: hands on the keyboard,
// typing, pointing at the screen), and a darker brown tint for her hair.
//
// Each rig: { root, eyeLevel, seatHeight, headWorld(out), bubbleAnchor(),
//             update({ dt, time, look, headYaw, headPitch, face, waveT, walk, sit, desk }) }

import { buildCharacter } from './character.js?v=hike3';

export { loadVRM, loadAvatar, proceduralRig };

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
async function loadVRM(THREE, lowPower, onProgress) {
  const ok = await fetch('meet/avatar.vrm', { method: 'HEAD', cache: 'no-cache' }).then((r) => r.ok).catch(() => false);
  if (!ok) return null;
  const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('@pixiv/three-vrm')
  ]);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  // Download progress for the loading gate (the file is ~15 MB).
  const gltf = await loader.loadAsync('meet/avatar.vrm', (e) => {
    if (onProgress) onProgress(e.total ? e.loaded / e.total : Math.min(0.95, e.loaded / 15e6));
  });
  const vrm = gltf.userData.vrm;
  if (!vrm) return null;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(gltf.scene);
  VRMUtils.rotateVRM0(vrm);
  // Keep graphics memory modest: textures at most 1024 px (512 on weak devices).
  shrinkTextures(vrm.scene, lowPower ? 512 : 1024);
  // Her hair, a deeper dark brown than the model's own colour.
  darkenHair(vrm.scene);

  const h = vrm.humanoid;
  const bone = (name) => h.getNormalizedBoneNode(name);
  const B = {
    hips: bone('hips'), spine: bone('spine'), chest: bone('chest'), neck: bone('neck'), head: bone('head'),
    lUpLeg: bone('leftUpperLeg'), rUpLeg: bone('rightUpperLeg'), lLeg: bone('leftLowerLeg'), rLeg: bone('rightLowerLeg'),
    lArm: bone('leftUpperArm'), rArm: bone('rightUpperArm'), lFore: bone('leftLowerArm'), rFore: bone('rightLowerArm'),
    lHand: bone('leftHand'), rHand: bone('rightHand')
  };
  // Fingers (proximal, intermediate, distal), for typing and pointing.
  const FINGERS = ['Index', 'Middle', 'Ring', 'Little'];
  const fingers = { left: [], right: [] };
  ['left', 'right'].forEach((side) => FINGERS.forEach((f, i) => {
    fingers[side].push(['Proximal', 'Intermediate', 'Distal'].map((part) => bone(`${side}${f}${part}`)).concat(i));
  }));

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
  // For sitting: thigh length, and the seat height that puts her on a bench.
  const kneeW = B.lLeg.getWorldPosition(new THREE.Vector3());
  const hipW = B.lUpLeg.getWorldPosition(new THREE.Vector3());
  const thighW = kneeW.distanceTo(hipW);
  const seatHeight = B.hips.getWorldPosition(new THREE.Vector3()).y - thighW - 0.09 * scale;
  // Arm lengths, for reaching the keyboard and the screen.
  const wp = (b) => b.getWorldPosition(new THREE.Vector3());
  const upperLen = wp(B.lFore).distanceTo(wp(B.lArm));
  const foreLen = B.lHand ? wp(B.lHand).distanceTo(wp(B.lFore)) : upperLen;
  const ik = { S: new THREE.Vector3(), E: new THREE.Vector3(), T: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(), u: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), qt: new THREE.Quaternion(), pole: new THREE.Vector3(), aim: new THREE.Vector3() };
  const REST = { left: new THREE.Vector3(1, 0, 0), right: new THREE.Vector3(-1, 0, 0) };
  // Two-bone reach: turn the upper arm and forearm so the wrist lands on `target`.
  function reach(upper, fore, side, target, poleLocal, k) {
    if (!upper || !fore || k <= 0) return;
    const { S, E, T, d, p, u, q, q2, qt, pole } = ik;
    upper.getWorldPosition(S);
    d.subVectors(target, S);
    const dist = Math.max(0.05, Math.min((upperLen + foreLen) * 0.995, d.length()));
    d.normalize();
    T.copy(S).addScaledVector(d, dist);
    const cosA = Math.max(-1, Math.min(1, (upperLen * upperLen + dist * dist - foreLen * foreLen) / (2 * upperLen * dist)));
    const sinA = Math.sqrt(1 - cosA * cosA);
    pole.copy(poleLocal).applyQuaternion(root.quaternion);
    p.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    E.copy(S).addScaledVector(d, upperLen * cosA).addScaledVector(p, upperLen * sinA);
    upper.parent.getWorldQuaternion(q);
    u.subVectors(E, S).normalize().applyQuaternion(q2.copy(q).invert());
    qt.setFromUnitVectors(REST[side], u);
    upper.quaternion.slerp(qt, k);
    q.multiply(upper.quaternion);
    u.subVectors(T, E).normalize().applyQuaternion(q2.copy(q).invert());
    qt.setFromUnitVectors(REST[side], u);
    fore.quaternion.slerp(qt, k);
  }
  // Elbows: down and only a little out from her sides, as when typing.
  const POLE = { left: new THREE.Vector3(0.35, -1, -0.35), right: new THREE.Vector3(-0.35, -1, -0.35) };
  // Hand length (wrist to the middle fingertip), so the fingers land on the keys.
  const midTip = fingers.left[1] && fingers.left[1][2];
  const handLen = B.lHand && midTip ? wp(B.lHand).distanceTo(wp(midTip)) * 1.15 : foreLen * 0.5;
  const hq = { f0: new THREE.Quaternion(), pw: new THREE.Quaternion(), m: new THREE.Matrix4(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), q: new THREE.Quaternion(), dir: new THREE.Vector3(), alt: new THREE.Vector3() };
  // Turn a hand so its fingers run along `dir` (world), palm facing down.
  // Without this the hand simply continues the forearm, and as both forearms
  // angle inward towards the keyboard, the fingers met and crossed.
  function aimHand(hand, side, dir, k) {
    if (!hand || k <= 0) return;
    const { f0, pw, m, x, y, z, q } = hq;
    B.hips.parent.getWorldQuaternion(f0); // the frame the rest pose is defined in
    x.copy(dir).applyQuaternion(pw.copy(f0).invert()).normalize();
    if (side === 'right') x.negate(); // at rest the right hand points along -x
    y.set(0, 1, 0).addScaledVector(x, -x.y).normalize();
    z.crossVectors(x, y);
    q.setFromRotationMatrix(m.makeBasis(x, y, z)).premultiply(f0);
    hand.parent.getWorldQuaternion(pw);
    q.premultiply(pw.invert());
    hand.quaternion.identity().slerp(q, k);
  }
  const wristL = new THREE.Vector3();
  const wristR = new THREE.Vector3();
  const towards = new THREE.Vector3();

  const lookTarget = new THREE.Object3D();
  if (vrm.lookAt) vrm.lookAt.target = lookTarget;
  const em = vrm.expressionManager;
  const set = (name, v) => { if (em && em.getExpression(name)) em.setValue(name, Math.max(0, Math.min(1, v))); };
  const tmp = new THREE.Vector3();

  return {
    root,
    eyeLevel,
    seatHeight,
    headWorld(out) {
      return B.head.getWorldPosition(out);
    },
    bubbleAnchor() {
      // Beside her head, on her left (the viewer's right), not over the face.
      return B.head.localToWorld(tmp.set(0.2, 0.12, 0));
    },
    update({ dt, time, look, headYaw, headPitch, face, waveT, walk = { amount: 0, phase: 0 }, sit = 0, desk = null }) {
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
      // Sitting (added): thighs forward, shins down, hips lowered onto the seat.
      if (sit > 0) {
        const k = sit * sit * (3 - 2 * sit);
        B.lUpLeg.rotation.x += (-1.48 - B.lUpLeg.rotation.x) * k;
        B.rUpLeg.rotation.x += (-1.48 - B.rUpLeg.rotation.x) * k;
        B.lLeg.rotation.x += (1.5 - B.lLeg.rotation.x) * k;
        B.rLeg.rotation.x += (1.5 - B.rLeg.rotation.x) * k;
        B.hips.position.y -= (thighW / scale) * k;
        if (B.spine) B.spine.rotation.x += 0.06 * k;
      }
      // At the desk (added): lean in a little, hands on the keyboard, fingers
      // typing; now and then the right hand rises to point at the screen.
      const dk = desk ? desk.amount * desk.amount * (3 - 2 * desk.amount) : 0;
      const point = desk ? desk.point || 0 : 0;
      if (dk > 0.001) {
        if (B.spine) B.spine.rotation.x += 0.1 * dk;
        root.updateMatrixWorld(true);
        // keyL / keyR are where her fingertips rest (one hand on each half of
        // the keyboard). Wrists hover a hand's length back, just above the
        // palm rest; each hand then points straight ahead at its keys.
        const hand = handLen;
        towards.set(0, 0, -1).applyQuaternion(root.quaternion);
        wristL.copy(desk.keyL).addScaledVector(towards, hand * 0.95).add(ik.aim.set(0, 0.05, 0));
        wristR.copy(desk.keyR).addScaledVector(towards, hand * 0.95).add(ik.aim.set(0, 0.05, 0));
        if (point > 0) {
          // Point: the wrist stops a hand and a bit short of the screen.
          B.rArm.getWorldPosition(ik.S);
          ik.aim.subVectors(desk.screen, ik.S).normalize();
          ik.T.copy(desk.screen).addScaledVector(ik.aim, -hand * 1.9);
          wristR.lerp(ik.T, point);
        }
        reach(B.lArm, B.lFore, 'left', wristL, POLE.left, dk);
        reach(B.rArm, B.rFore, 'right', wristR, POLE.right, dk);
        if (B.lHand) {
          hq.dir.subVectors(desk.keyL, wristL);
          aimHand(B.lHand, 'left', hq.dir, dk);
        }
        if (B.rHand) {
          hq.dir.subVectors(desk.keyR, wristR).normalize();
          if (point > 0) hq.dir.lerp(hq.alt.subVectors(desk.screen, wristR).normalize(), point);
          aimHand(B.rHand, 'right', hq.dir, dk);
        }
      } else {
        if (B.lHand) B.lHand.rotation.set(0, 0, 0);
        if (B.rHand) B.rHand.rotation.set(0, 0, 0);
      }
      // Fingers: straight (the model's rest) unless working at the desk.
      ['left', 'right'].forEach((side) => {
        const s = side === 'left' ? -1 : 1; // curl direction
        fingers[side].forEach(([p1, p2, p3, i]) => {
          let curl = 0;
          if (dk > 0.001) {
            const tap = Math.max(0, Math.sin(time * 11 + i * 1.9 + (s > 0 ? 0.8 : 0))) ** 3 * 0.35;
            curl = 0.38 + tap * (1 - point);
            // Pointing: index straight, the others folded.
            if (side === 'right' && point > 0) curl += (i === 0 ? -0.38 : 0.9) * point;
            curl *= dk;
          }
          if (p1) p1.rotation.set(0, 0, s * curl);
          if (p2) p2.rotation.set(0, 0, s * curl * 0.9);
          if (p3) p3.rotation.set(0, 0, s * curl * 0.7);
        });
      });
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

// Deepen the hair colour (the hair materials are named …_HAIR in VRoid).
function darkenHair(root) {
  const tint = [0.36, 0.3, 0.27];
  root.traverse((o) => {
    if (!o.isMesh) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      if (!m || !/hair/i.test(m.name || '') || m.userData.darkened) return;
      m.userData.darkened = true;
      if (m.color) m.color.setRGB(m.color.r * tint[0], m.color.g * tint[1], m.color.b * tint[2]);
      if (m.shadeColorFactor) m.shadeColorFactor.setRGB(m.shadeColorFactor.r * tint[0] * 0.9, m.shadeColorFactor.g * tint[1] * 0.9, m.shadeColorFactor.b * tint[2] * 0.9);
      if (m.uniforms && m.uniforms.litFactor && !m.color) m.uniforms.litFactor.value.multiply({ r: tint[0], g: tint[1], b: tint[2] });
    });
  });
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
