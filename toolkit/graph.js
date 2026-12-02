// Builds lookup structures over the toolkit data: layer membership,
// adjacency and edges ordered from earlier layers to later ones.

export function buildGraph({ layers, nodes, connections }) {
  const layerOf = new Map();
  layers.forEach((layer, index) => {
    layer.nodes.forEach((id) => {
      if (!nodes[id]) console.warn('[toolkit] Layer "' + layer.id + '" lists unknown node "' + id + '"');
      layerOf.set(id, index);
    });
  });

  const neighbors = new Map();
  layerOf.forEach((_, id) => neighbors.set(id, new Set()));

  const edges = [];
  connections.forEach(([a, b]) => {
    if (!layerOf.has(a) || !layerOf.has(b)) {
      console.warn('[toolkit] Skipping connection with unknown node: ' + a + ' → ' + b);
      return;
    }
    const [from, to] = layerOf.get(a) <= layerOf.get(b) ? [a, b] : [b, a];
    neighbors.get(from).add(to);
    neighbors.get(to).add(from);
    edges.push({ id: edges.length, from, to });
  });

  function node(id) {
    return nodes[id] ? Object.assign({ id, layerIndex: layerOf.get(id) }, nodes[id]) : null;
  }

  function projectsOf(id) {
    return Array.from(neighbors.get(id) || []).filter((other) => nodes[other].kind === 'project');
  }

  function relatedOf(id) {
    return Array.from(neighbors.get(id) || [])
      .filter((other) => nodes[other].kind !== 'project')
      .sort((a, b) => layerOf.get(a) - layerOf.get(b));
  }

  return { layers, nodes, layerOf, neighbors, edges, node, projectsOf, relatedOf };
}
