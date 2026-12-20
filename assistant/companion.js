// The little companion: a procedural liquid-chrome creature (three.js only,
// no model file to download).
//
// Character: a drop of mercury that grew a sprout. A leaning, slightly
// lopsided teardrop body in dark chrome; an obsidian face with two luminous
// eyes of different sizes; a thin chrome stem curling over its head like a
// question mark, ending in a tiny leaf and a seed of light.
//
// Behaviour: floats and breathes, blinks, glances around now and then; eyes
// lead and the body follows the cursor when it comes close; notices you,
// hops when clicked, looks up at the conversation while thinking.

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (cur, to, rate, dt) => cur + (to - cur) * (1 - Math.exp(-rate * dt));

// Unit-sphere point (theta from +y, phi around) → the creature's body surface.
const unit = (th, ph) => [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
function shape(x, y, z) {
  const t = (y + 1) / 2;                                   // 0 bottom … 1 top
  const narrow = 1 - 0.78 * Math.pow(smooth(0.32, 1, t), 1.25);
  const belly = 1 + 0.07 * Math.exp(-((t - 0.3) ** 2) / 0.05);
  const r = narrow * belly;
  let X = x * r * (x < 0 ? 1.05 : 0.97);                   // fuller on one side
  let Z = z * r * 0.93;
  const Y = y > 0 ? y * 1.42 : y * 0.9;
  const bend = Math.pow(t, 3);                             // the tip leans over
  X += 0.36 * bend;
  Z -= 0.1 * bend;
  return [X, Y, Z];
}
function surface(th, ph) {
  const p = shape(...unit(th, ph));
  const e = 1e-3;
  const a = shape(...unit(th + e, ph));
  const b = shape(...unit(th, ph + e));
  const t1 = [a[0] - p[0], a[1] - p[1], a[2] - p[2]];
  const t2 = [b[0] - p[0], b[1] - p[1], b[2] - p[2]];
  const n = [t1[1] * t2[2] - t1[2] * t2[1], t1[2] * t2[0] - t1[0] * t2[2], t1[0] * t2[1] - t1[1] * t2[0]];
  const l = Math.hypot(...n) || 1;
  return { p, n: [n[0] / l, n[1] / l, n[2] / l] };
}

// Eyes: a luminous oval with two lids drawn in the shader (blink, focus,
// smiling crescent) and a faint halo.
const EYE_VERT = `
varying vec2 vUv;
void main() { vUv = (uv - 0.5) * 2.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const EYE_FRAG = `
varying vec2 vUv;
uniform float uUpper; uniform float uLower; uniform float uSlant; uniform float uGlow; uniform vec3 uColor;
void main() {
  vec2 p = vUv;
  float e = length(p / vec2(0.8, 1.0));
  float aa = fwidth(e) * 1.2;
  float body = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, e);
  float top = 1.0 - 2.05 * uUpper + uSlant * p.x;
  float lidTop = 1.0 - smoothstep(top - 0.05, top + 0.05, p.y);
  float bot = -1.0 + uLower * (1.9 - 1.25 * p.x * p.x);
  float lidBot = smoothstep(bot - 0.05, bot + 0.05, p.y);
  float core = body * lidTop * lidBot;
  float shade = 0.86 + 0.14 * smoothstep(-1.0, 0.8, p.y);       // a touch brighter on top
  float halo = exp(-max(e - 1.0, 0.0) * 5.0) * (1.0 - body) * 0.22 * uGlow * (1.0 - uUpper);
  float a = max(core, halo);
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor * (core > 0.0 ? shade : 1.0), a);
  #include <colorspace_fragment>
}`;

export async function createCompanion(canvas, { reducedMotion = false } = {}) {
  const THREE = await import('three');

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();

  // A small studio for the chrome to reflect: a dark room, one large soft key
  // light, a thin cool rim strip and a faint floor. Controlled highlights.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x0b0c0f);
  const panelLight = (w, h, rgb, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  // The horizon band: the bright stripe that makes chrome read as chrome.
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(9, 9, 1.6, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.17, 1.2), side: THREE.BackSide })
  );
  band.position.y = 0.6;
  studio.add(band);
  panelLight(9, 9, [1.5, 1.5, 1.52], [0, 9, 1]);          // soft top light
  panelLight(6, 3.5, [3.2, 3.2, 3.2], [-4.5, 4.5, 5]);    // key, top left
  panelLight(0.8, 9, [1.6, 1.75, 2.0], [6, 1, -2.5]);     // rim strip, cool
  panelLight(3, 1.2, [1.4, 1.4, 1.42], [4, 2.2, 5.5]);    // small fill
  panelLight(14, 14, [0.22, 0.22, 0.24], [0, -7, 0]);    // dim floor
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(studio, 0.03);
  scene.environment = envTarget.texture;
  pmrem.dispose();
  studio.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });

  // Liquid surface: a slow wobble, and a ripple that runs up the body on click.
  const liquid = { uTime: { value: 0 }, uRipple: { value: 0 }, uWobble: { value: reducedMotion ? 0 : 1 } };
  const makeLiquid = (material) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, liquid);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uRipple; uniform float uWobble;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float wob = sin(position.y * 6.5 + uTime * 1.5) * 0.010 + sin(position.x * 5.0 - uTime * 1.1 + position.z * 4.0) * 0.008;
          float rip = sin(position.y * 11.0 - uTime * 13.0) * 0.032 * uRipple * smoothstep(1.6, -0.9, position.y);
          transformed += normal * (wob * uWobble + rip);`);
    };
    return material;
  };

  const root = new THREE.Group();      // floats and hops
  const body = new THREE.Group();      // leans, turns, squashes
  root.add(body);
  scene.add(root);

  // Body.
  const bodyGeo = new THREE.SphereGeometry(1, 96, 72);
  {
    const pos = bodyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const s = shape(pos.getX(i), pos.getY(i), pos.getZ(i));
      pos.setXYZ(i, s[0], s[1], s[2]);
    }
    bodyGeo.computeVertexNormals();
  }
  const chrome = makeLiquid(new THREE.MeshPhysicalMaterial({
    color: 0xc9ccd2, metalness: 1, roughness: 0.13, clearcoat: 0.6, clearcoatRoughness: 0.05, envMapIntensity: 1.15
  }));
  body.add(new THREE.Mesh(bodyGeo, chrome));

  // Obsidian face: a slice of the same surface, cut to an oval.
  const FACE_TH = 1.53;
  const FACE_PH = Math.PI / 2 - 0.04;
  const faceGeo = new THREE.SphereGeometry(1, 48, 36, FACE_PH - 0.7, 1.4, FACE_TH - 0.52, 1.04);
  {
    const pos = faceGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const th = Math.acos(clamp(y, -1, 1));
      const ph = Math.atan2(z, -x);
      const { p, n } = surface(th, ph);
      pos.setXYZ(i, p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012);
    }
    faceGeo.computeVertexNormals();
  }
  const ovalCanvas = document.createElement('canvas');
  ovalCanvas.width = ovalCanvas.height = 128;
  {
    const g = ovalCanvas.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(64, 64, 60, 57, 0, 0, Math.PI * 2);
    g.fill();
  }
  const ovalTex = new THREE.CanvasTexture(ovalCanvas);
  const obsidian = makeLiquid(new THREE.MeshPhysicalMaterial({
    color: 0x040506, metalness: 0.15, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.04,
    envMapIntensity: 0.22, alphaMap: ovalTex, alphaTest: 0.5
  }));
  body.add(new THREE.Mesh(faceGeo, obsidian));

  // Eyes: left a little larger than right, a hint of mischief.
  const eyes = [];
  const eyeGeo = new THREE.PlaneGeometry(0.36, 0.36);
  [[-0.27, 1.53, 1.0, 0.1, 0], [0.25, 1.555, 0.84, -0.22, 0.13]].forEach(([dph, th, size, slant, rest]) => {
    const { p, n } = surface(th, FACE_PH + dph);
    const anchor = new THREE.Object3D();
    anchor.position.set(p[0] + n[0] * 0.04, p[1] + n[1] * 0.04, p[2] + n[2] * 0.04);
    anchor.lookAt(p[0] + n[0] * 2, p[1] + n[1] * 2, p[2] + n[2] * 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: EYE_VERT, fragmentShader: EYE_FRAG, transparent: true, depthWrite: false,
      uniforms: { uUpper: { value: 0 }, uLower: { value: 0 }, uSlant: { value: slant }, uGlow: { value: 1 }, uColor: { value: new THREE.Color(0xeef1f5) } }
    });
    const eye = new THREE.Mesh(eyeGeo, material);
    eye.scale.setScalar(size);
    eye.renderOrder = 2;
    anchor.add(eye);
    body.add(anchor);
    eyes.push({ eye, material, size, slant, rest });
  });

  // The sprout: a tapering chrome stem curling over like a question mark.
  const tip = shape(...unit(0.0001, 0));
  const sprout = new THREE.Group();
  sprout.position.set(tip[0], tip[1] - 0.1, tip[2]);
  body.add(sprout);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04, 0.24, 0), new THREE.Vector3(0.17, 0.45, 0.03),
    new THREE.Vector3(0.36, 0.5, 0.1), new THREE.Vector3(0.47, 0.39, 0.18), new THREE.Vector3(0.45, 0.27, 0.22)
  ]);
  const TUBE = 64;
  const RAD = 10;
  const stemGeo = new THREE.TubeGeometry(curve, TUBE, 1, RAD, false);
  {
    const pos = stemGeo.attributes.position;
    const c = new THREE.Vector3();
    for (let i = 0; i <= TUBE; i++) {
      const t = i / TUBE;
      curve.getPointAt(t, c);
      const r = 0.075 * (1 - t) + 0.024 * t;
      for (let j = 0; j <= RAD; j++) {
        const k = i * (RAD + 1) + j;
        pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * r, c.y + (pos.getY(k) - c.y) * r, c.z + (pos.getZ(k) - c.z) * r);
      }
    }
    stemGeo.computeVertexNormals();
  }
  sprout.add(new THREE.Mesh(stemGeo, chrome));
  const end = curve.getPointAt(1);
  const tangent = curve.getTangentAt(1);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), chrome);
  leaf.scale.set(0.07, 0.028, 0.14);
  leaf.position.copy(curve.getPointAt(0.8)).add(new THREE.Vector3(0.07, 0.02, -0.02));
  leaf.rotation.set(0.5, -0.7, 0.9);
  sprout.add(leaf);
  const seedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe4ebf4) });
  const seed = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), seedMat);
  seed.position.copy(end).addScaledVector(tangent, 0.02);
  sprout.add(seed);
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  {
    const g = glowCanvas.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(235,241,250,0.9)');
    grd.addColorStop(0.35, 'rgba(210,222,240,0.25)');
    grd.addColorStop(1, 'rgba(200,215,235,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }));
  glow.scale.setScalar(0.34);
  glow.position.copy(seed.position);
  sprout.add(glow);

  // A soft shadow on the "floor": it grounds the creature on the page.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 64;
  {
    const g = shadowCanvas.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.75)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.5), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.6 }));
  shadow.rotation.x = -Math.PI / 2 + 0.25;
  shadow.position.set(0.05, -1.12, 0);
  scene.add(shadow);

  const camera = new THREE.PerspectiveCamera(25, 1, 0.1, 30);
  camera.position.set(0.1, 0.45, 7.6);
  camera.lookAt(0.12, 0.3, 0);

  // ── Size ──
  let rect = canvas.getBoundingClientRect();
  function resize() {
    rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  window.addEventListener('resize', resize);
  resize();

  // ── Cursor: noticed when close, followed when near, ignored when far ──
  const pointer = { x: 0, y: 0, dist: 1e9, seen: 0 };
  function onPointer(e) {
    if (e.pointerType === 'touch') return;
    const cx = rect.left + rect.width * 0.48;
    const cy = rect.top + rect.height * 0.55;
    pointer.x = e.clientX - cx;
    pointer.y = e.clientY - cy;
    pointer.dist = Math.hypot(pointer.x, pointer.y);
    pointer.seen = performance.now();
    wake();
  }
  window.addEventListener('pointermove', onPointer, { passive: true });

  // ── State ──
  const S = {
    time: 0,
    gx: 0, gy: 0,                 // where the eyes look (-1…1)
    idleX: 0, idleY: 0.1, nextGlance: 2 + Math.random() * 3,
    yaw: 0, pitch: 0, roll: 0, rollTo: 0,
    blink: -1, nextBlink: 2 + Math.random() * 3, double: false,
    hop: -1, happy: 0, notice: 0, near: false, hovered: false,
    thinking: false, talking: false, open: false,
    upper: 0, lower: 0, eyeScale: 1,
    sx: 0, sv: 0, sz: 0, szv: 0, lastYaw: 0, lastY: 0
  };

  let active = true;
  let raf = 0;
  let last = performance.now();
  let lastDraw = 0;
  let busyUntil = 0;              // full frame rate until then
  const wake = (ms = 1200) => { busyUntil = Math.max(busyUntil, performance.now() + ms); };

  function step(now) {
    raf = 0;
    if (!active) return;
    raf = requestAnimationFrame(step);
    // 30 fps when calm, full rate while something is happening.
    const lively = now < busyUntil || S.hop >= 0 || S.thinking || S.talking;
    if (!lively && now - lastDraw < 33) return;
    lastDraw = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, camera);
  }

  function update(dt) {
    S.time += dt;
    const t = S.time;
    liquid.uTime.value = t;
    liquid.uRipple.value = damp(liquid.uRipple.value, 0, 2.2, dt);

    // Where to look.
    const follow = 1 - smooth(380, 640, pointer.dist);
    const nearNow = pointer.dist < 190 && performance.now() - pointer.seen < 6000;
    if (nearNow && !S.near && !S.open) { S.notice = 0.7; S.sv += 2.2; wake(); }
    S.near = nearNow;
    S.nextGlance -= dt;
    if (S.nextGlance <= 0 && !reducedMotion) {
      const front = Math.random() < 0.35;
      S.idleX = front ? 0 : (Math.random() * 2 - 1) * 0.9;
      S.idleY = front ? 0.05 : -0.3 + Math.random() * 0.9;
      S.rollTo = (Math.random() * 2 - 1) * 0.07;
      S.nextGlance = 3 + Math.random() * 5;
      wake(800);
    }
    let tx = S.idleX;
    let ty = S.idleY;
    if (follow > 0) {
      const cx = clamp(pointer.x / 320, -1, 1);
      const cy = clamp(-pointer.y / 300, -1, 1);
      tx = tx + (cx - tx) * follow;
      ty = ty + (cy - ty) * follow;
    }
    if (S.thinking) { tx = -0.45 + Math.sin(t * 1.3) * 0.15; ty = 0.75; }
    else if (S.open && follow < 0.5) { tx = -0.35; ty = 0.6; }
    S.gx = damp(S.gx, tx, 14, dt);
    S.gy = damp(S.gy, ty, 14, dt);

    // The body follows the eyes, more slowly; it leans in when you're close.
    const lean = (S.near || S.hovered) ? 1 : 0;
    S.yaw = damp(S.yaw, S.gx * 0.42, 3.2, dt);
    S.pitch = damp(S.pitch, -S.gy * 0.16 + lean * 0.06, 3.2, dt);
    S.roll = damp(S.roll, S.rollTo - S.gx * 0.08 * lean + (S.thinking ? 0.09 : 0), 2.5, dt);
    body.rotation.set(S.pitch, S.yaw, S.roll);

    // Float, breathe, hop.
    const motion = reducedMotion ? 0 : 1;
    let y = Math.sin(t * 1.15) * 0.07 * motion;
    let sy = 1 + Math.sin(t * 1.7) * 0.014 * motion;
    if (S.talking) y += Math.abs(Math.sin(t * 7)) * 0.025 * motion;
    if (S.hop >= 0) {
      S.hop += dt;
      const k = S.hop / 0.5;
      if (k < 0.16) sy *= 1 - 0.1 * Math.sin((k / 0.16) * Math.PI);            // crouch
      else if (k < 0.84) { const u = (k - 0.16) / 0.68; y += Math.sin(u * Math.PI) * 0.32; sy *= 1 + 0.06 * Math.sin(u * Math.PI); }
      else if (k < 1) sy *= 1 - 0.06 * Math.sin(((k - 0.84) / 0.16) * Math.PI); // land
      else S.hop = -1;
    }
    root.position.y = y;
    body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    shadow.material.opacity = 0.55 - y * 0.9;
    shadow.scale.setScalar(1 + y * 0.6);

    // The sprout swings on a spring when the body moves.
    const dy = (y - S.lastY) / Math.max(dt, 1e-3);
    const dyaw = (S.yaw - S.lastYaw) / Math.max(dt, 1e-3);
    S.lastY = y;
    S.lastYaw = S.yaw;
    S.sv += (-90 * S.sx - 7 * S.sv - dy * 2.4) * dt;
    S.sx += S.sv * dt;
    S.szv += (-80 * S.sz - 6 * S.szv + dyaw * 1.4) * dt;
    S.sz += S.szv * dt;
    sprout.rotation.set(clamp(S.sx, -0.6, 0.6) + Math.sin(t * 1.3) * 0.035 * motion, 0, clamp(S.sz, -0.6, 0.6) + Math.sin(t * 0.9 + 1) * 0.03 * motion);
    const pulse = S.thinking ? 0.55 + 0.4 * Math.sin(t * 4.2) : 0.45 + 0.08 * Math.sin(t * 1.4);
    glow.material.opacity = pulse;
    seedMat.color.setScalar(0.85 + pulse * 0.25);

    // Eyes: blink (sometimes twice), widen when noticing, smile when happy.
    S.nextBlink -= dt;
    if (S.nextBlink <= 0 && S.blink < 0) {
      S.blink = 0;
      S.double = Math.random() < 0.2;
      S.nextBlink = 2.6 + Math.random() * 4;
    }
    let close = 0;
    if (S.blink >= 0) {
      S.blink += dt;
      const len = 0.15;
      close = Math.sin(Math.min(1, S.blink / len) * Math.PI);
      if (S.blink > len) {
        if (S.double) { S.double = false; S.blink = -0.01; S.nextBlink = 0.12; }
        else S.blink = -1;
      }
      wake(300);
    }
    S.notice = Math.max(0, S.notice - dt);
    S.happy = Math.max(0, S.happy - dt);
    const smile = Math.min(1, S.happy / 0.4);
    const focus = S.thinking ? 0.2 : 0;
    S.upper = damp(S.upper, Math.max(close, focus - smile * 0.2), 30, dt);
    if (close > 0.6) S.upper = close;
    S.lower = damp(S.lower, smile * 0.82 + (S.talking ? 0.12 : 0), 10, dt);
    const wide = (S.notice > 0 ? 0.14 : 0) + (S.hovered ? 0.06 : 0);
    S.eyeScale = damp(S.eyeScale, 1 + wide, 10, dt);
    for (const e of eyes) {
      // The smaller eye rests a little lidded: curious, slightly mischievous.
      e.material.uniforms.uUpper.value = Math.max(S.upper, e.rest * (1 - smile) * (S.notice > 0 ? 0.2 : 1));
      e.material.uniforms.uLower.value = S.lower;
      e.material.uniforms.uSlant.value = e.slant * (1 - smile);
      e.eye.position.set(S.gx * 0.07, S.gy * 0.05 + smile * 0.03, 0);
      e.eye.scale.setScalar(e.size * S.eyeScale);
    }
  }

  function setActive(on) {
    active = on;
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  setActive(true);

  return {
    // Clicked: a small hop, a ripple through the chrome, happy eyes.
    react() {
      if (!reducedMotion) { S.hop = 0; liquid.uRipple.value = 1; S.sv -= 3; }
      S.happy = 1.4;
      S.blink = -1;
      wake(1600);
    },
    happy() { S.happy = 1.6; wake(1800); },
    setHover(on) { S.hovered = on; if (on) S.notice = Math.max(S.notice, 0.5); wake(); },
    setOpen(on) { S.open = on; wake(); },
    setThinking(on) { S.thinking = on; wake(); },
    setTalking(on) { S.talking = on; wake(); },
    setActive,
    dispose() {
      setActive(false);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      [ovalTex, glowTex, shadowTex].forEach((tx) => tx.dispose());
      envTarget.dispose();
      renderer.dispose();
    }
  };
}
