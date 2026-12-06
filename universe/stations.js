// Where the camera stands in each room. The planet (radius 10) sits at the
// origin; the toolkit's orbit system sits elsewhere in the same space.
//
//   pos / target : camera position and look-at point (world units)
//   sx / sy      : where the target appears on screen, as a fraction of the
//                  viewport from its centre (+x right, +y down)
//   anchor       : a DOM element whose centre the target should sit behind
//                  (the toolkit stage); overrides sx / sy
//
// Text stays readable because every station keeps the planet away from the
// room's reading column; long reading rooms (case studies) look away from it.

export const TOOLKIT_ORIGIN = [-190, 26, -120];

export function stationFor(room, parent, { portrait }) {
  const key = parent ? parent + '/*' : room;
  const s = portrait ? PORTRAIT[key] || PORTRAIT.default : LANDSCAPE[key] || LANDSCAPE.default;
  return typeof s === 'function' ? s() : s;
}

const T = TOOLKIT_ORIGIN;

// Every room opens with the planet in that room's free area (never behind
// the heading or first paragraph); once the reader scrolls into a room the
// universe dims and recedes (universe.js), so long text always sits on black.
const LANDSCAPE = {
  home: { pos: [22, 9, 70], target: [0, 1.5, 0], sx: 0.29, sy: -0.08, fov: 30 },
  // Seen from above, upper right, above the portrait.
  about: { pos: [-60, 40, 175], target: [0, 0, 0], sx: 0.3, sy: -0.19, fov: 30 },
  // A close limb on the right edge, beside the orbital path.
  experiences: { pos: [26, 6, 52], target: [0, 0, 0], sx: 0.52, sy: 0.04, fov: 32 },
  // Distant, rings almost edge-on, over the directory's top right.
  projects: { pos: [54, 8, 160], target: [0, 0, 0], sx: 0.37, sy: -0.31, fov: 30 },
  'projects/*': { pos: [0, 30, 150], target: [0, 120, 600], sx: 0, sy: 0, fov: 34 },
  toolkit: { toolkit: true, fov: 32 },
  // Far away, small, with the moon's orbit visible.
  community: { pos: [-120, -30, 260], target: [0, 0, 0], sx: 0.38, sy: -0.31, fov: 30 },
  // A quarter planet rising from the bottom-right corner.
  universe: { pos: [-30, 10, 60], target: [0, 0, 0], sx: 0.5, sy: 0.46, fov: 32 },
  // The planet becomes a horizon below the contact details.
  contact: { pos: [0, 13.6, 30], target: [0, 9.6, -30], sx: 0, sy: 0.4, fov: 36 },
  default: { pos: [0, 30, 150], target: [0, 0, 0], sx: 0, sy: 0, fov: 30 }
};

// Narrow screens: text spans the width, so the planet keeps to the top band
// (partly cropped) or to the bottom edge.
const PORTRAIT = {
  home: { pos: [16, 9, 112], target: [0, 1, 0], sx: 0.28, sy: -0.39, fov: 34 },
  about: { pos: [-60, 40, 175], target: [0, 0, 0], sx: 0.36, sy: -0.36, fov: 34 },
  experiences: { pos: [26, 6, 60], target: [0, 0, 0], sx: 0.52, sy: -0.34, fov: 36 },
  projects: { pos: [54, 8, 160], target: [0, 0, 0], sx: 0.34, sy: -0.37, fov: 34 },
  'projects/*': { pos: [0, 30, 150], target: [0, 120, 600], sx: 0, sy: 0, fov: 36 },
  toolkit: { toolkit: true, fov: 36 },
  community: { pos: [-120, -30, 260], target: [0, 0, 0], sx: 0.34, sy: -0.37, fov: 34 },
  universe: { pos: [-30, 10, 70], target: [0, 0, 0], sx: 0.5, sy: 0.5, fov: 36 },
  contact: { pos: [0, 13.6, 32], target: [0, 9.2, -30], sx: 0, sy: 0.46, fov: 44 },
  default: { pos: [0, 30, 150], target: [0, 0, 0], sx: 0, sy: 0, fov: 34 }
};

// The toolkit station is computed from the stage size so the whole system fits.
export function toolkitStation(stageRect, viewport, fovDeg, systemRadius) {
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
