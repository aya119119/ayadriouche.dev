// Where everything stands in Aya's valley (x, z on the ground; the trail runs
// from the trailhead at z ≈ 46 down to the lake shore at z ≈ -42, the lake
// lies beyond, centred at (-10, -80)). Shared by the world (clearings and
// paths) and by the places themselves.

export const LAYOUT = {
  start: { x: 0.6, z: 44.5 }, // where Aya waits at the trailhead
  sign: { x: 4.4, z: 41.5, r: 3, trail: [1.2, 41] },
  notebook: { x: -13, z: 18, r: 4.5, trail: [-3, 22] },
  camera: { x: 18.5, z: 7.5, r: 3.2, trail: [4, 10] },
  tulips: { x: 31, z: 4, w: 22, d: 15, rot: 0.15 },
  computer: { x: -17, z: -9, r: 5, bare: true, trail: [-6, -2] },
  telescope: { x: 27, z: -27, r: 6, lift: 3, blend: 16, bare: true, trail: [9, -24] },
  mailbox: { x: 13.5, z: -45.5, r: 2.2, trail: [6, -42] },
  cabin: { x: 22, z: -52, r: 8, bare: true, minY: 0.2, trail: [13.5, -45.5] },
  // Small discoveries off the trail.
  flowers: { x: -26, z: 34, r: 2.8, trail: [-3, 22] },
  bench: { x: -24, z: -41, r: 3, minY: -0.1, trail: [5, -34] },
  star: { x: -44, z: -52, r: 2.2, minY: -0.35, trail: [-24, -41] }
};

// Clearings and paths for the world.
export function clearings() {
  const places = [];
  const corridors = [];
  Object.entries(LAYOUT).forEach(([id, p]) => {
    if (!p.r) return;
    places.push({ id, x: p.x, z: p.z, r: p.r, lift: p.lift || 0, blend: p.blend, bare: !!p.bare, minY: p.minY });
    if (p.trail) corridors.push([p.trail[0], p.trail[1], p.x, p.z]);
  });
  return { places, corridors };
}
