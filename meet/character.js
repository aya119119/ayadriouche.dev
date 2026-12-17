// A stylised-realistic 3D Aya, built in code from her photos: light-medium
// warm skin, long dark-brown hair with a middle part falling in front of both
// shoulders, dark brown eyes. Dressed professionally in the site's palette:
// a navy blazer over an ivory collared blouse, charcoal tailored trousers,
// dark loafers.
//
// The face has real eyes (sclera, iris, pupil, highlight) that can look at a
// point, eyelids, brows, cheeks and a mouth whose shape is rebuilt from a few
// numbers — so the scene can blend expressions (smile, excited, thinking…).

const SKIN = 0xd6a589;
const HAIR = 0x2a1c16;
const IRIS = 0x3b2417;
const NAVY = 0x1e2638;
const IVORY = 0xf1eee8;
const CHARCOAL = 0x2b2d33;
const LIPS = 0xb26e66;

export function buildCharacter(THREE, { env, floor = true, scarf = false, outfit = 'office' }) {
  const hike = outfit === 'hike';
  const mat = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
  const M = {
    skin: new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xffd9c8), sheenRoughness: 0.6 }),
    hair: mat(HAIR, 0.38, { metalness: 0.1 }),
    navy: mat(NAVY, 0.72),
    navyLight: mat(0x2a3448, 0.65),
    ivory: mat(IVORY, 0.8),
    charcoal: mat(CHARCOAL, 0.78),
    shoe: mat(0x141417, 0.32, { metalness: 0.2 }),
    sclera: mat(0xf7f4f0, 0.3),
    iris: mat(IRIS, 0.35),
    pupil: mat(0x050505, 0.2),
    lips: mat(LIPS, 0.45),
    mouthInside: mat(0x3a1714, 0.9),
    brow: mat(0x24170f, 0.8),
    chrome: new THREE.MeshStandardMaterial({ color: 0xf2f3f6, metalness: 1, roughness: 0.12, envMap: env }),
    silver: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.15, envMap: env }),
    blush: new THREE.MeshBasicMaterial({ color: 0xe08a7c, transparent: true, opacity: 0, depthWrite: false }),
    // Hiking: a fitted black long-sleeve, sage cargo trousers, trail boots, a slate daypack.
    top: mat(0x1c1e23, 0.82),
    cargo: mat(0x76857b, 0.88),
    cargoDark: mat(0x66746a, 0.9),
    boot: mat(0x5b564f, 0.75),
    sole: mat(0x232323, 0.9),
    pack: mat(0x56606b, 0.7),
    packDark: mat(0x3d454e, 0.75)
  };
  // Softer, shinier hair with a gentle sheen along the strands.
  M.hair = new THREE.MeshPhysicalMaterial({ color: HAIR, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color(0x5a3c2e), sheenRoughness: 0.45 });

  const add = (parent, geometry, material, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...p);
    m.scale.set(...s);
    m.rotation.set(...r);
    parent.add(m);
    return m;
  };
  // A smooth limb or torso from a side profile: [radius, height] pairs.
  const lathe = (profile, segments = 32, phiStart = 0, phiLength = Math.PI * 2) =>
    new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments, phiStart, phiLength);

  const root = new THREE.Group();

  // ── Floor disc ────────────────────────────────────────────────────────
  if (floor) {
    add(root, new THREE.CylinderGeometry(0.85, 0.9, 0.05, 64), M.chrome, [0, -0.025, 0]);
    add(root, new THREE.TorusGeometry(0.98, 0.008, 8, 128), M.chrome, [0, -0.02, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  }

  const body = new THREE.Group();
  root.add(body);

  // ── Legs: tailored trousers and loafers, hinged at the hip for walking ──
  const legs = [-1, 1].map((side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 1.6, 0);
    body.add(hip);
    const leg = new THREE.Group();
    leg.position.set(0, -1.6, 0);
    hip.add(leg);
    if (hike) {
      // Relaxed cargo trousers with a side pocket, and trail boots.
      add(leg, lathe([[0.085, 0.12], [0.105, 0.2], [0.115, 0.5], [0.12, 0.9], [0.135, 1.2], [0.155, 1.5], [0.165, 1.62], [0.001, 1.66]]), M.cargo);
      add(leg, new THREE.BoxGeometry(0.05, 0.2, 0.14), M.cargoDark, [side * 0.12, 0.95, 0.01], [1, 1, 1], [0, 0, side * -0.05]);
      add(leg, new THREE.CylinderGeometry(0.08, 0.085, 0.16, 18), M.boot, [0, 0.11, 0.01]);
      add(leg, new THREE.CapsuleGeometry(0.075, 0.17, 6, 16), M.boot, [0, 0.065, 0.06], [1.08, 0.85, 1], [Math.PI / 2, 0, 0]);
      add(leg, new THREE.BoxGeometry(0.16, 0.035, 0.33), M.sole, [0, 0.017, 0.06]);
    } else {
      add(leg, lathe([[0.072, 0.06], [0.09, 0.12], [0.095, 0.5], [0.105, 0.9], [0.125, 1.2], [0.15, 1.5], [0.16, 1.62], [0.001, 1.66]]), M.charcoal);
      // Loafer.
      add(leg, new THREE.CapsuleGeometry(0.065, 0.17, 6, 16), M.shoe, [0, 0.055, 0.06], [1.05, 0.75, 1], [Math.PI / 2, 0, 0]);
    }
    return hip;
  });
  // Hips and waistband.
  add(body, new THREE.SphereGeometry(0.25, 32, 20), hike ? M.cargo : M.charcoal, [0, 1.6, 0], [1.08, 0.62, 0.78]);

  // ── Torso: ivory blouse, navy blazer ──────────────────────────────────
  const torso = new THREE.Group();
  torso.position.set(0, 1.62, 0);
  body.add(torso);
  const blouseProfile = [[0.001, 0], [0.2, 0.02], [0.19, 0.2], [0.205, 0.45], [0.225, 0.62], [0.22, 0.78], [0.17, 0.9], [0.07, 0.96], [0.001, 0.97]];
  if (hike) {
    // A fitted top tucked into the waistband, and a daypack with shoulder straps.
    add(torso, lathe(blouseProfile), M.top, [0, 0, 0], [1, 1, 0.72]);
    add(torso, new THREE.CylinderGeometry(0.212, 0.215, 0.05, 32), M.packDark, [0, 0.03, 0], [1, 1, 0.74]);
    const pack = new THREE.Group();
    pack.position.set(0, 0.5, -0.235);
    torso.add(pack);
    add(pack, new THREE.CapsuleGeometry(0.17, 0.28, 8, 20), M.pack, [0, 0, 0], [1.05, 1, 0.55]);
    add(pack, new THREE.CapsuleGeometry(0.1, 0.12, 6, 16), M.packDark, [0, -0.08, -0.08], [1.15, 1, 0.45]);
    [-1, 1].forEach((side) => {
      add(torso, new THREE.TorusGeometry(0.17, 0.016, 6, 24, Math.PI * 1.15), M.packDark, [side * 0.12, 0.66, -0.02], [0.55, 1.25, 1.2], [0, Math.PI / 2, -0.55]);
    });
  } else {
  const blouseProfile = [[0.001, 0], [0.2, 0.02], [0.19, 0.2], [0.205, 0.45], [0.225, 0.62], [0.22, 0.78], [0.17, 0.9], [0.07, 0.96], [0.001, 0.97]];
    add(torso, lathe(blouseProfile), M.ivory, [0, 0, 0], [1, 1, 0.72]);
    // Blouse collar points.
    [-1, 1].forEach((side) => {
      add(torso, new THREE.ConeGeometry(0.05, 0.12, 3), M.ivory, [side * 0.06, 0.86, 0.11], [1, 1, 0.3], [0.3, 0, side * 2.6]);
    });
    // Blazer: an open shell (front gap) a little bigger than the blouse, to the hip.
    const blazerProfile = [[0.25, -0.2], [0.235, 0.1], [0.225, 0.45], [0.245, 0.62], [0.245, 0.78], [0.2, 0.9], [0.1, 0.96]];
    const gap = 0.42;
    add(torso, lathe(blazerProfile, 40, gap, Math.PI * 2 - gap * 2), M.navy, [0, 0, 0], [1.05, 1, 0.78]).material.side = THREE.DoubleSide;
    // Lapels.
    [-1, 1].forEach((side) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(side * 0.085, 0.34);
      shape.lineTo(side * 0.03, 0.36);
      shape.lineTo(side * 0.008, 0.02);
      add(torso, new THREE.ShapeGeometry(shape), M.navyLight, [side * 0.075, 0.5, 0.188], [1, 1, 1], [-0.12, 0, 0]).material.side = THREE.DoubleSide;
    });
    // A single button.
    add(torso, new THREE.SphereGeometry(0.014, 12, 8), M.silver, [0.07, 0.33, 0.18]);
  }

  // A soft knit scarf for the outdoors: a loop round the neck and one tail.
  if (scarf) {
    const knit = mat(0xd9dce2, 0.95);
    add(torso, new THREE.TorusGeometry(0.105, 0.045, 12, 32), knit, [0, 0.93, 0.01], [1, 1, 0.85], [Math.PI / 2 - 0.15, 0, 0]);
    add(torso, new THREE.CapsuleGeometry(0.04, 0.32, 6, 12), knit, [0.07, 0.72, 0.17], [1.2, 1, 0.45], [0.12, 0, 0.12]);
  }

  // ── Neck and head ─────────────────────────────────────────────────────
  add(torso, new THREE.CylinderGeometry(0.055, 0.065, 0.2, 20), M.skin, [0, 1.02, 0]);
  const head = new THREE.Group();
  head.position.set(0, 1.06, 0.0);
  torso.add(head);
  const face = new THREE.Group();
  face.position.set(0, 0.2, 0.01);
  head.add(face);
  // One smooth egg-shaped head: fuller at the temples, softly narrowing to the chin.
  add(face, lathe([[0.001, -0.205], [0.045, -0.2], [0.095, -0.175], [0.135, -0.12], [0.162, -0.045], [0.178, 0.04], [0.181, 0.1], [0.17, 0.16], [0.135, 0.21], [0.075, 0.238], [0.001, 0.245]], 48), M.skin, [0, 0, 0], [1, 1, 0.98]);
  // Ears.
  [-1, 1].forEach((side) => add(face, new THREE.SphereGeometry(0.035, 12, 10), M.skin, [side * 0.18, 0, 0], [0.5, 1.2, 0.9]));
  add(face, new THREE.SphereGeometry(0.008, 8, 6), M.silver, [-0.19, -0.035, 0.01]);

  // Eyes: each an eyeball group that turns to look; eyelids above.
  const eyes = [];
  const lids = [];
  [-0.068, 0.068].forEach((x) => {
    const socket = new THREE.Group();
    socket.position.set(x, 0.03, 0.156);
    face.add(socket);
    const ball = new THREE.Group();
    socket.add(ball);
    add(ball, new THREE.SphereGeometry(0.028, 24, 16), M.sclera);
    // Brown iris, pupil and a catch-light, sitting just proud of the eyeball.
    add(ball, new THREE.SphereGeometry(0.0195, 24, 16), M.iris, [0, 0, 0.0215], [1, 1, 0.4]);
    add(ball, new THREE.SphereGeometry(0.009, 16, 10), M.pupil, [0, 0, 0.0262], [1, 1, 0.35]);
    add(ball, new THREE.SphereGeometry(0.0045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), [0.007, 0.008, 0.0285]);
    eyes.push(ball);
    // Upper lid: a skin-coloured half shell that rotates down to close.
    const lid = new THREE.Group();
    socket.add(lid);
    add(lid, new THREE.SphereGeometry(0.031, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M.skin, [0, 0, 0], [1, 1, 1], [-1.15, 0, 0]);
    // Lash line.
    add(lid, new THREE.TorusGeometry(0.029, 0.0028, 6, 24, Math.PI), M.brow, [0, 0, 0.003], [1, 0.62, 1], [0, 0, 0]);
    lids.push(lid);
  });

  // Brows.
  const brows = [-1, 1].map((side) => add(face, new THREE.CapsuleGeometry(0.0085, 0.06, 4, 8), M.brow, [side * 0.07, 0.092, 0.168], [1, 1, 0.6], [0, 0, Math.PI / 2 - side * 0.12]));

  // Nose.
  add(face, new THREE.SphereGeometry(0.022, 16, 12), M.skin, [0, -0.03, 0.18], [0.8, 1.3, 1]);

  // Mouth: lips as a tube along a curve rebuilt from (smile, open, width).
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.1, 0.16);
  face.add(mouth);
  const inside = add(mouth, new THREE.SphereGeometry(0.03, 16, 10), M.mouthInside, [0, -0.002, -0.006], [1.1, 0.05, 0.4]);
  let upper = null;
  let lower = null;
  function setMouth(smile, open, width = 1) {
    const w = 0.042 * width;
    const corner = 0.012 * smile - 0.002;
    const gapH = 0.004 + 0.03 * open;
    const curve = (y, sag) => new THREE.QuadraticBezierCurve3(new THREE.Vector3(-w, corner, 0), new THREE.Vector3(0, y + sag, 0.012), new THREE.Vector3(w, corner, 0));
    if (upper) {
      mouth.remove(upper, lower);
      upper.geometry.dispose();
      lower.geometry.dispose();
    }
    upper = new THREE.Mesh(new THREE.TubeGeometry(curve(gapH / 2, 0.002), 16, 0.0065, 8), M.lips);
    lower = new THREE.Mesh(new THREE.TubeGeometry(curve(-gapH / 2, -0.004 - smile * 0.006), 16, 0.008, 8), M.lips);
    mouth.add(upper, lower);
    inside.scale.set(1.1 * width, 0.05 + open * 0.9, 0.4);
  }
  setMouth(0.3, 0);

  // Cheeks (a soft blush that appears when smiling).
  const cheeks = [-1, 1].map((side) => add(face, new THREE.SphereGeometry(0.032, 16, 10), M.blush, [side * 0.1, -0.045, 0.15], [1, 0.7, 0.3]));

  // ── Hair: middle part, pulled back softly into one long braid over her
  // left shoulder, with a couple of loose strands framing the face ─────────
  const hairGroup = new THREE.Group();
  face.add(hairGroup);
  [-1, 1].forEach((side) => {
    // Two halves meeting at a fine middle part; front edge just above the brows.
    add(hairGroup, new THREE.SphereGeometry(0.214, 44, 26, side > 0 ? Math.PI * 0.5 : Math.PI * 1.5, Math.PI, 0, Math.PI * 0.5), M.hair, [side * 0.0015, 0.06, -0.012], [0.99, 1.02, 1.04], [-0.5, 0, 0]);
    // Fullness over the ears, swept back towards the braid.
    add(hairGroup, new THREE.SphereGeometry(0.1, 24, 16), M.hair, [side * 0.13, 0.05, -0.07], [0.5, 0.9, 1.15], [0.35, 0, side * 0.12]);
  });
  // The back of the head, down to the nape.
  add(hairGroup, new THREE.SphereGeometry(0.205, 36, 20, Math.PI, Math.PI, Math.PI * 0.32, Math.PI * 0.5), M.hair, [0, 0.03, -0.01], [1.03, 1.05, 1.08]);
  const tube = (points, radius, tubular = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), tubular, radius, 8, false);
  const locks = [];
  // Gathered at the side of the neck with a tie.
  add(hairGroup, new THREE.SphereGeometry(0.07, 20, 14), M.hair, [0.13, -0.12, -0.1], [1, 1.1, 1]);

  // The braid: overlapping, alternately tilted plaits along a curve that runs
  // from behind the ear, over the left shoulder and down the chest.
  const braid = new THREE.Group();
  torso.add(braid);
  const braidPath = new THREE.CatmullRomCurve3([
    [0.14, 1.1, -0.1], [0.2, 0.97, -0.02], [0.215, 0.86, 0.09], [0.19, 0.7, 0.17], [0.165, 0.52, 0.2], [0.155, 0.38, 0.2]
  ].map((p) => new THREE.Vector3(...p)));
  const plait = new THREE.SphereGeometry(0.042, 16, 12);
  const PLAITS = 24;
  // A core under the plaits, so the braid reads as one solid rope.
  braid.add(new THREE.Mesh(new THREE.TubeGeometry(braidPath, 40, 0.03, 10, false), M.hair));
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const twist = new THREE.Quaternion();
  for (let k = 0; k < PLAITS; k++) {
    const t = k / (PLAITS - 1);
    const p = braidPath.getPointAt(t * 0.94);
    const tan = braidPath.getTangentAt(t * 0.94).negate();
    const taper = 1 - t * 0.42;
    const side = k % 2 ? 1 : -1;
    const m = new THREE.Mesh(plait, M.hair);
    q.setFromUnitVectors(up, tan);
    twist.setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * 0.55);
    m.quaternion.copy(q).multiply(twist);
    m.position.copy(p).add(new THREE.Vector3(side * 0.014, 0, 0));
    m.scale.set(0.92 * taper, 1.95 * taper, 0.8 * taper);
    braid.add(m);
  }
  const end = braidPath.getPointAt(0.95);
  add(braid, new THREE.TorusGeometry(0.022, 0.009, 8, 20), mat(0x1a1a1d, 0.6), [end.x, end.y, end.z], [1, 1, 1], [Math.PI / 2 - 0.2, 0, 0]);
  add(braid, new THREE.ConeGeometry(0.03, 0.09, 14), M.hair, [end.x - 0.004, end.y - 0.05, end.z], [1, 1, 0.7], [0, 0, 0.08]);
  const backHair = braid;

  // ── Arms: blazer sleeves, ivory cuffs, hands ──────────────────────────
  function arm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.86, 0);
    shoulder.rotation.z = side * 0.09;
    torso.add(shoulder);
    const sleeve = hike ? M.top : M.navy;
    add(shoulder, new THREE.SphereGeometry(0.075, 20, 14), sleeve, [0, 0, 0]);
    add(shoulder, lathe([[0.065, -0.42], [0.067, -0.3], [0.072, -0.12], [0.072, 0]]), sleeve);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.42, 0);
    shoulder.add(elbow);
    add(elbow, lathe([[0.05, -0.36], [0.056, -0.2], [0.064, 0]]), hike ? M.top : M.navy);
    add(elbow, new THREE.CylinderGeometry(0.051, 0.051, 0.03, 20), hike ? M.top : M.ivory, [0, -0.37, 0]);
    const hand = new THREE.Group();
    hand.position.set(0, -0.4, 0);
    elbow.add(hand);
    add(hand, new THREE.SphereGeometry(0.045, 20, 14), M.skin, [0, -0.04, 0], [0.75, 1.15, 0.45]);
    add(hand, new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), M.skin, [side * -0.03, -0.035, 0.012], [1, 1, 1], [0, 0, side * 0.5]);
    return { shoulder, elbow, hand, rest: side * 0.09 };
  }
  const arms = { right: arm(-1), left: arm(1) };

  return { root, body, torso, head, face, eyes, lids, brows, cheeks, setMouth, locks, backHair, braid, arms, legs };
}
