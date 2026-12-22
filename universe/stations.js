// Where the camera stands in each room, and how it moves as the room scrolls.
//
//   pos / target : camera position and look-at point (world units)
//   sx / sy      : where the target appears on screen, as a fraction of the
//                  viewport from its centre (+x right, +y down)
//   dolly        : how far the camera travels (world units) between the top
//                  of the room and a reading position — scroll moves you
//                  through space instead of sliding a backdrop
//
// The planet (radius 10) sits at the origin; the project constellation and
// the toolkit laboratory sit elsewhere in the same space, so changing room is
// a real journey. Every opening composition keeps 3D out of the text column;
// once you scroll into a room's text the universe recedes (universe.js).


export const TOOLKIT_ORIGIN = [-190, 26, -120];

export function stationFor(room, parent, { portrait, slug }) {
  if (parent === 'projects') return caseStation(slug, portrait);
  const s = portrait ? PORTRAIT[room] || PORTRAIT.default : LANDSCAPE[room] || LANDSCAPE.default;
  return typeof s === 'function' ? s() : s;
}


const LANDSCAPE = {
  // Close to the planet, rings sweeping behind the wordmark.
  home: { pos: [27, 11, 92], target: [0, 1.5, 0], sx: 0.32, sy: -0.22, fov: 30, dolly: [0, 6, 30] },
  // Above the planet's pole, looking down across the rings.
  about: { pos: [-40, 70, 120], target: [0, 0, 0], sx: 0.3, sy: -0.19, fov: 30, dolly: [-20, 30, 60] },
  // Skimming the rings: a cinematic low pass beside the planet's limb.
  experiences: { pos: [26, 6, 52], target: [0, 0, 0], sx: 0.55, sy: 0.62, fov: 32, dolly: [20, -4, 40] },
  // Entering the constellation of project worlds.
  // Projects and case studies: no 3D object, the camera looks out into the quiet sky.
  projects: { pos: [0, 30, 150], target: [0, 120, 600], sx: 0, sy: 0, fov: 34 },
  toolkit: { toolkit: true, fov: 32 },
  // The exhibition: far out, the planet small, the deep field around it.
  community: { pos: [-120, -30, 260], target: [0, 0, 0], sx: 0.38, sy: -0.31, fov: 30, dolly: [-40, 0, 80] },
  // A quarter planet rising from the corner, in violet light.
  universe: { pos: [-30, 10, 60], target: [0, 0, 0], sx: 0.5, sy: 0.46, fov: 32, dolly: [-10, 6, 30] },
  // The planet becomes a horizon below the contact details.
  contact: { pos: [0, 13.6, 30], target: [0, 9.6, -30], sx: 0, sy: 0.62, fov: 36, dolly: [0, 0, 0] },
  // Meet me: a calm, distant view while the character takes the stage.
  meet: { pos: [0, 30, 150], target: [0, 120, 600], sx: 0, sy: 0, fov: 34 },
  default: { pos: [0, 30, 150], target: [0, 0, 0], sx: 0, sy: 0, fov: 30 }
};

const PORTRAIT = {
  home: { pos: [16, 9, 112], target: [0, 1, 0], sx: 0.28, sy: -0.39, fov: 34, dolly: [0, 6, 30] },
  about: { pos: [-40, 70, 120], target: [0, 0, 0], sx: 0.36, sy: -0.36, fov: 34, dolly: [-20, 30, 60] },
  experiences: { pos: [26, 6, 60], target: [0, 0, 0], sx: 0.78, sy: -0.62, fov: 36, dolly: [20, -4, 40] },
  projects: { pos: [0, 30, 150], target: [0, 120, 600], sx: 0, sy: 0, fov: 36 },
  toolkit: { toolkit: true, fov: 36 },
  community: { pos: [-120, -30, 260], target: [0, 0, 0], sx: 0.34, sy: -0.37, fov: 34, dolly: [-40, 0, 80] },
  universe: { pos: [-30, 10, 70], target: [0, 0, 0], sx: 0.5, sy: 0.5, fov: 36, dolly: [-10, 6, 30] },
  contact: { pos: [0, 13.6, 32], target: [0, 9.2, -30], sx: 0, sy: 0.7, fov: 44, dolly: [0, 0, 0] },
  meet: { pos: [0, 30, 150], target: [0, 120, 600], sx: 0, sy: 0, fov: 36 },
  default: { pos: [0, 30, 150], target: [0, 0, 0], sx: 0, sy: 0, fov: 34 }
};

// A case study: the same quiet view of the sky as the Projects room.
function caseStation(slug, portrait) {
  return { pos: [0, 30, 150], target: [0, 120, 600], sx: 0, sy: 0, fov: portrait ? 36 : 34 };
}

// The toolkit station is computed from the stage size so the whole system fits.
// It is seen from higher up than other framed objects (about 42 degrees), so
// the orbital zones open up as rounder rings instead of flat ellipses.
export const TOOLKIT_VIEW = [0, 0.9, 1];
export function toolkitStation(stageRect, viewport, fovDeg, systemRadius) {
  return frameStation(TOOLKIT_ORIGIN, stageRect, viewport, fovDeg, systemRadius, TOOLKIT_VIEW);
}

// Frame an object of a given radius inside a DOM rectangle.
export function frameStation(origin, stageRect, viewport, fovDeg, systemRadius, dir = [0, 0.4, 1]) {
  const T = origin;
  const m = Math.max(120, Math.min(stageRect.width, stageRect.height));
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  const halfHeight = (systemRadius * viewport.height) / (0.94 * m);
  const distance = halfHeight / tan;
  const len = Math.hypot(...dir);
  return {
    pos: [T[0] + (dir[0] / len) * distance, T[1] + (dir[1] / len) * distance, T[2] + (dir[2] / len) * distance],
    target: [...T],
    sx: (stageRect.left + stageRect.width / 2 - viewport.width / 2) / viewport.width,
    sy: (stageRect.top + stageRect.height / 2 - viewport.height / 2) / viewport.height,
    fov: fovDeg
  };
}
