import * as THREE from 'three';

// HTML labels projected from 3D. Only a handful are ever visible: layer
// names in the overview, and the names of the focused layer's neurons
// (plus anything connected to the selection) when a layer is entered.

export function createLabels({ container, graph, network, layout }) {
  const projected = new THREE.Vector3();
  const world = new THREE.Vector3();
  const nodeLabels = new Map();

  graph.layers.forEach((layer) => {
    layer.nodes.forEach((id) => {
      const el = document.createElement('span');
      el.className = 'nu-label';
      el.textContent = graph.nodes[id].name;
      container.appendChild(el);
      nodeLabels.set(id, { el, opacity: 0, target: 0, emphasis: false });
    });
  });

  const layerLabels = graph.layers.map((layer, index) => {
    const el = document.createElement('span');
    el.className = 'nu-layer-label';
    const number = document.createElement('span');
    number.textContent = layer.number;
    el.append(number, document.createTextNode(layer.name));
    container.appendChild(el);
    const geometry = layout.layers[index];
    return {
      el,
      index,
      anchor: new THREE.Vector3(geometry.x, -(geometry.radius + 0.62), 0),
      opacity: 0,
      target: 0
    };
  });

  function applyState({ layer, node, hoverLayer, hoverNode }) {
    const focused = layer !== null && layer !== undefined;
    const selectedNeighbors = node ? graph.neighbors.get(node) : null;

    layerLabels.forEach((label) => {
      if (focused) label.target = 0;
      else if (hoverLayer !== null && hoverLayer !== undefined) label.target = label.index === hoverLayer ? 1 : 0.3;
      else label.target = 0.7;
    });

    nodeLabels.forEach((label, id) => {
      const layerIndex = graph.layerOf.get(id);
      let target = 0;
      if (focused) {
        if (layerIndex === layer) target = node && id !== node && !selectedNeighbors.has(id) ? 0.45 : 0.9;
        if (node && selectedNeighbors.has(id)) target = 0.9;
        if (id === node) target = 1;
      }
      if (id === hoverNode) target = 1;
      label.target = target;
      label.el.classList.toggle('is-emphasis', id === node || id === hoverNode);
    });
  }

  // Layer names centre under their ring, or end beside it when the network stands upright.
  let layerAlign = 'center';

  function setLayerAlign(align) {
    layerAlign = align;
  }

  function place(el, opacity, x, y, align = 'center') {
    el.style.opacity = opacity.toFixed(3);
    const shift = align === 'end' ? 'translate(-100%,-50%)' : 'translateX(-50%)';
    el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) ' + shift;
  }

  function update(camera, width, height, dt, appear) {
    const k = 1 - Math.exp(-dt * 8);
    const pixelsPerUnit = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

    layerLabels.forEach((label) => {
      label.opacity += (label.target * appear - label.opacity) * k;
      if (label.opacity < 0.01) {
        label.el.style.visibility = 'hidden';
        return;
      }
      label.el.style.visibility = 'visible';
      network.group.localToWorld(projected.copy(label.anchor)).project(camera);
      place(label.el, label.opacity, (projected.x * 0.5 + 0.5) * width, (-projected.y * 0.5 + 0.5) * height, layerAlign);
    });

    nodeLabels.forEach((label, id) => {
      label.opacity += (label.target - label.opacity) * k;
      if (label.opacity < 0.01) {
        label.el.style.visibility = 'hidden';
        return;
      }
      network.getNodeWorldPosition(id, world);
      const distance = camera.position.distanceTo(world);
      projected.copy(world).project(camera);
      if (projected.z > 1) {
        label.el.style.visibility = 'hidden';
        return;
      }
      label.el.style.visibility = 'visible';
      const neuron = network.neurons.get(id);
      const radiusPx = (neuron.size * neuron.scale * pixelsPerUnit) / distance;
      place(label.el, label.opacity, (projected.x * 0.5 + 0.5) * width, (-projected.y * 0.5 + 0.5) * height + radiusPx + 6);
    });
  }

  return { applyState, update, setLayerAlign };
}
