// Positions every neuron in 3D. Each layer is a ring standing in the y/z
// plane at its own x position; an optional core neuron sits at the centre.
// Ring order is chosen so that neurons face the neurons they connect to in
// earlier layers, which keeps connection lines from crossing needlessly.

const TAU = Math.PI * 2;

function angularDistance(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

export function computeLayout(graph, { spacing = 3.5 } = {}) {
  const count = graph.layers.length;
  const positions = new Map();
  const angles = new Map();
  const layers = [];
  let maxRadius = 0;

  graph.layers.forEach((layer, layerIndex) => {
    const x = (layerIndex - (count - 1) / 2) * spacing;
    const ring = layer.nodes.filter((id) => id !== layer.core);
    const radius = 0.95 + ring.length * 0.13;
    maxRadius = Math.max(maxRadius, radius);
    layers.push({ x, radius });

    if (layer.core) positions.set(layer.core, [x, 0, 0]);

    const start = layerIndex * 0.35;
    const slots = ring.map((_, k) => start + (k / ring.length) * TAU);
    const free = new Set(slots.map((_, k) => k));
    const assigned = new Map();

    // Neurons connected to already-placed rings ask for the circular mean of their neighbours' angles.
    const wishes = ring
      .map((id) => {
        let sx = 0;
        let sy = 0;
        let weight = 0;
        graph.neighbors.get(id).forEach((other) => {
          if (!angles.has(other)) return;
          sx += Math.cos(angles.get(other));
          sy += Math.sin(angles.get(other));
          weight += 1;
        });
        const strong = weight > 0 && Math.hypot(sx, sy) > 1e-3;
        return { id, weight, angle: strong ? Math.atan2(sy, sx) : null };
      })
      .filter((wish) => wish.angle !== null)
      .sort((a, b) => b.weight - a.weight);

    wishes.forEach((wish) => {
      let best = null;
      free.forEach((slot) => {
        if (best === null || angularDistance(slots[slot], wish.angle) < angularDistance(slots[best], wish.angle)) best = slot;
      });
      free.delete(best);
      assigned.set(wish.id, best);
    });

    const remaining = Array.from(free).sort((a, b) => a - b);
    ring.forEach((id) => {
      if (!assigned.has(id)) assigned.set(id, remaining.shift());
    });

    assigned.forEach((slot, id) => {
      const angle = slots[slot];
      angles.set(id, angle);
      positions.set(id, [x, Math.cos(angle) * radius, Math.sin(angle) * radius]);
    });
  });

  return {
    positions,
    layers,
    extent: { halfWidth: ((count - 1) / 2) * spacing, maxRadius }
  };
}
