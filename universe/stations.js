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

import { worldPosition, PROJECTS_ORIGIN } from './worlds.js';

export const TOOLKIT_ORIGIN = [-190, 26, -120];

export function stationFor(room, parent, { portrait, slug }) {
  if (parent === 'projects') return caseStation(slug, portrait);
  const s = portrait ? PORTRAIT[room] || PORTRAIT.default : LANDSCAPE[room] || LANDSCAPE.default;
  return typeof s === 'function' ? s() : s;
}

const P = PROJECTS_ORIGIN;

const LANDSCAPE = {
  // Close to the planet, rings sweeping behind the wordmark.
  home: { pos: [22, 9, 70], target: [0, 1.5, 0], sx: 0.29, sy: -0.08, fov: 30, dolly: [0, 6, 30] },
  // Above the planet's pole, looking down across the rings.
  about: { pos: [-40, 70, 120], target: [0, 0, 0], sx: 0.3, sy: -0.19, fov: 30, dolly: [-20, 30, 60] },
  // Skimming the rings: a cinematic low pass beside the planet's limb.
  experiences: { pos: [26, 6, 52], target: [0, 0, 0], sx: 0.55, sy: 0.62, fov: 32, dolly: [20, -4, 40] },
  // Entering the constellation of project worlds.
  projects: { pos: [P[0] - 16, P[1] + 26, P[2] + 167], target: [P[0] + 2, P[1] + 2, P[2]], sx: 0.3, sy: -0.24, fov: 34, dolly: [0, 14, 80] },
  toolkit: { toolkit: true, fov: 32 },
  // The exhibition: far out, the planet small, the deep field around it.
  community: { pos: [-120, -30, 260], target: [0, 0, 0], sx: 0.38, sy: -0.31, fov: 30, dolly: [-40, 0, 80] },
  // A quarter planet rising from the corner, in violet light.
  universe: { pos: [-30, 10, 60], target: [0, 0, 0], sx: 0.5, sy: 0.46, fov: 32, dolly: [-10, 6, 30] },
  // The planet becomes a horizon below the contact details.
  contact: { pos: [0, 13.6, 30], target: [0, 9.6, -30], sx: 0, sy: 0.4, fov: 36, dolly: [0, 0, 0] },
  default: { pos: [0, 30, 150], target: [0, 0, 0], sx: 0, sy: 0, fov: 30 }
};

const PORTRAIT = {
  home: { pos: [16, 9, 112], target: [0, 1, 0], sx: 0.28, sy: -0.39, fov: 34, dolly: [0, 6, 30] },
  about: { pos: [-40, 70, 120], target: [0, 0, 0], sx: 0.36, sy: -0.36, fov: 34, dolly: [-20, 30, 60] },
  experiences: { pos: [26, 6, 60], target: [0, 0, 0], sx: 0.52, sy: -0.34, fov: 36, dolly: [20, -4, 40] },
  projects: { pos: [P[0] - 14, P[1] + 24, P[2] + 215], target: [P[0] + 2, P[1] + 2, P[2]], sx: 0.16, sy: -0.36, fov: 38, dolly: [0, 10, 60] },
  toolkit: { toolkit: true, fov: 36 },
  community: { pos: [-120, -30, 260], target: [0, 0, 0], sx: 0.34, sy: -0.37, fov: 34, dolly: [-40, 0, 80] },
  universe: { pos: [-30, 10, 70], target: [0, 0, 0], sx: 0.5, sy: 0.5, fov: 36, dolly: [-10, 6, 30] },
  contact: { pos: [0, 13.6, 32], target: [0, 9.2, -30], sx: 0, sy: 0.46, fov: 44, dolly: [0, 0, 0] },
  default: { pos: [0, 30, 150], target: [0, 0, 0], sx: 0, sy: 0, fov: 34 }
};

// A case study: close to its own world, which sits in the upper right of the
// opening screen; scrolling pulls back as the reading begins.
function caseStation(slug, portrait) {
  const w = worldPosition(slug);
  return {
    pos: [w[0] - 8, w[1] + 5, w[2] + (portrait ? 38 : 33)],
    target: w,
    sx: portrait ? 0.32 : 0.39,
    sy: portrait ? -0.36 : -0.24,
    fov: portrait ? 38 : 32,
    dolly: [-6, 8, 40]
  };
}

// The toolkit station is computed from the stage size so the whole system fits.
export function toolkitStation(stageRect, viewport, fovDeg, systemRadius) {
  const T = TOOLKIT_ORIGIN;
  const m = Math.max(120, Math.min(stageRect.width, stageRect.height));
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  const halfHeight = (systemRadius * viewport.height) / (0.94 * m);
  const distance = halfHeight / tan;
  const dir = [0, 0.4, 1];
  const len = Math.hypot(...dir);
  return {
    pos: [T[0] + (dir[0] / len) * distance, T[1] + (dir[1] / len) * distance, T[2] + (dir[2] / len) * distance],
    target: [...T],
    sx: (stageRect.left + stageRect.width / 2 - viewport.width / 2) / viewport.width,
    sy: (stageRect.top + stageRect.height / 2 - viewport.height / 2) / viewport.height,
    fov: fovDeg
  };
}
