import * as THREE from 'three';

// The neural architecture itself: neurons, layer rings, connections and
// the invisible hit targets used for picking. Visual state (opacity, glow,
// scale) is set as targets by applyState() and eased in update().

const SILVER = new THREE.Color(0xc7d0dc);
const SANDSTONE = new THREE.Color(0xd1c0a6);
const WHITE = new THREE.Color(0xe4d6c1);

const SIZE = { core: 0.2, project: 0.15, neuron: 0.12 };

export function createNetwork({ graph, layout }) {
  const group = new THREE.Group();
  const sphereGeometry = new THREE.SphereGeometry(1, 48, 32);
  const hitGeometry = new THREE.SphereGeometry(1, 10, 8);
  const invisible = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
    side: THREE.DoubleSide
  });

  const neurons = new Map();
  const pickables = [];
  const discs = [];

  graph.layers.forEach((layer, layerIndex) => {
    layer.nodes.forEach((id) => {
      const isCore = id === layer.core;
      const isProject = graph.nodes[id].kind === 'project';
      const size = isCore ? SIZE.core : isProject ? SIZE.project : SIZE.neuron;

      const material = new THREE.MeshPhysicalMaterial({
        color: isProject ? WHITE : SILVER,
        metalness: isProject ? 0.35 : 0.85,
        roughness: isProject ? 0.16 : 0.3,
        clearcoat: 0.7,
        clearcoatRoughness: 0.22,
        emissive: WHITE,
        emissiveIntensity: 0,
        transparent: true,
        opacity: 0
      });

      const mesh = new THREE.Mesh(sphereGeometry, material);
      mesh.position.fromArray(layout.positions.get(id));
      mesh.scale.setScalar(0.0001);

      const hit = new THREE.Mesh(hitGeometry, invisible);
      hit.position.copy(mesh.position);
      hit.scale.setScalar(Math.max(size * 2.1, 0.3));
      hit.userData = { kind: 'node', id };

      group.add(mesh, hit);
      pickables.push(hit);
      neurons.set(id, {
        id,
        layerIndex,
        mesh,
        material,
        size,
        opacity: 0,
        glow: 0,
        scale: 1,
        target: { opacity: 1, glow: 0, scale: 1 }
      });
    });
  });

  const rings = layout.layers.map((geometry, layerIndex) => {
    const points = [];
    for (let i = 0; i <= 160; i++) {
      const angle = (i / 160) * Math.PI * 2;
      points.push(new THREE.Vector3(geometry.x, Math.cos(angle) * geometry.radius, Math.sin(angle) * geometry.radius));
    }
    const material = new THREE.LineBasicMaterial({ color: SANDSTONE, transparent: true, opacity: 0, depthWrite: false });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material);
    group.add(line);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(geometry.radius + 0.45, 48), invisible);
    disc.position.set(geometry.x, 0, 0);
    disc.rotation.y = Math.PI / 2;
    disc.userData = { kind: 'layer', layerIndex };
    group.add(disc);
    discs.push(disc);

    return { layerIndex, material, opacity: 0, target: 0.14 };
  });

  const edges = graph.edges.map((edge) => {
    const a = new THREE.Vector3().fromArray(layout.positions.get(edge.from));
    const b = new THREE.Vector3().fromArray(layout.positions.get(edge.to));
    const span = graph.layerOf.get(edge.to) - graph.layerOf.get(edge.from);
    let curve;

    if (span > 1) {
      // Connections that skip layers arc outward instead of cutting through the rings between.
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const radial = new THREE.Vector3(0, mid.y, mid.z);
      if (radial.lengthSq() < 0.01) radial.set(0, 1, 0);
      radial.normalize();
      curve = new THREE.QuadraticBezierCurve3(a, mid.addScaledVector(radial, 0.3 + span * 0.28), b);
    } else {
      curve = new THREE.LineCurve3(a, b);
    }

    const material = new THREE.LineBasicMaterial({ color: SANDSTONE.clone(), transparent: true, opacity: 0, depthWrite: false });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(span > 1 ? 48 : 1)), material);
    group.add(line);

    return Object.assign({}, edge, {
      curve,
      length: curve.getLength(),
      material,
      opacity: 0,
      white: 0,
      target: { opacity: 0.17, white: 0 }
    });
  });

  function applyState({ layer, node, hoverLayer, hoverNode }) {
    const focused = layer !== null && layer !== undefined;
    const selectedNeighbors = node ? graph.neighbors.get(node) : null;
    const hoverNeighbors = hoverNode ? graph.neighbors.get(hoverNode) : null;
    const layerNeighbors = new Set();
    if (focused) {
      graph.layers[layer].nodes.forEach((id) => graph.neighbors.get(id).forEach((other) => layerNeighbors.add(other)));
    }

    neurons.forEach((neuron) => {
      let opacity = 1;
      let glow = 0;
      let scale = 1;

      if (!focused) {
        if (hoverLayer !== null && hoverLayer !== undefined) {
          if (neuron.layerIndex === hoverLayer) glow = 0.32;
          else opacity = 0.5;
        }
        if (hoverNode === neuron.id) {
          glow = 0.75;
          scale = 1.25;
          opacity = 1;
        } else if (hoverNeighbors && hoverNeighbors.has(neuron.id)) {
          glow = Math.max(glow, 0.35);
          opacity = 1;
        }
      } else {
        if (neuron.layerIndex === layer) glow = 0.12;
        else opacity = layerNeighbors.has(neuron.id) ? 0.5 : 0.14;

        if (node) {
          if (neuron.id === node) {
            glow = 0.85;
            scale = 1.32;
            opacity = 1;
          } else if (selectedNeighbors.has(neuron.id)) {
            glow = 0.42;
            opacity = 1;
          } else if (neuron.layerIndex === layer) {
            glow = 0;
            opacity = 0.72;
          }
        }
        if (hoverNode === neuron.id && neuron.id !== node) {
          glow = Math.max(glow, 0.6);
          scale = Math.max(scale, 1.18);
          opacity = Math.max(opacity, 0.9);
        }
      }
      neuron.target = { opacity, glow, scale };
    });

    edges.forEach((edge) => {
      const touches = (id) => edge.from === id || edge.to === id;
      const inLayer = (index) => graph.layerOf.get(edge.from) === index || graph.layerOf.get(edge.to) === index;
      let opacity = 0.17;
      let white = 0;

      if (!focused) {
        if (hoverNode) {
          opacity = touches(hoverNode) ? 0.75 : 0.06;
          white = touches(hoverNode) ? 0.7 : 0;
        } else if (hoverLayer !== null && hoverLayer !== undefined) {
          opacity = inLayer(hoverLayer) ? 0.48 : 0.07;
        }
      } else if (node) {
        opacity = touches(node) ? 0.9 : inLayer(layer) ? 0.12 : 0.03;
        white = touches(node) ? 1 : 0;
      } else {
        opacity = inLayer(layer) ? 0.38 : 0.035;
        if (hoverNode && touches(hoverNode)) {
          opacity = 0.7;
          white = 0.6;
        }
      }
      edge.target = { opacity, white };
    });

    rings.forEach((ring) => {
      if (focused) ring.target = ring.layerIndex === layer ? 0.42 : 0.05;
      else if (hoverLayer !== null && hoverLayer !== undefined) ring.target = ring.layerIndex === hoverLayer ? 0.5 : 0.07;
      else ring.target = 0.14;
    });
  }

  function update(dt, intro) {
    const k = 1 - Math.exp(-dt * 7);

    neurons.forEach((neuron) => {
      neuron.opacity += (neuron.target.opacity - neuron.opacity) * k;
      neuron.glow += (neuron.target.glow - neuron.glow) * k;
      neuron.scale += (neuron.target.scale - neuron.scale) * k;
      const appear = intro.layers[neuron.layerIndex];
      const size = neuron.size * neuron.scale * appear;
      neuron.mesh.visible = size > 0.001;
      neuron.mesh.scale.setScalar(Math.max(size, 0.0001));
      neuron.material.opacity = neuron.opacity * Math.min(1, appear * 1.5);
      neuron.material.emissiveIntensity = neuron.glow * 0.5;
      neuron.material.depthWrite = neuron.opacity > 0.6;
    });

    edges.forEach((edge) => {
      edge.opacity += (edge.target.opacity - edge.opacity) * k;
      edge.white += (edge.target.white - edge.white) * k;
      edge.material.opacity = edge.opacity * intro.edges;
      edge.material.color.copy(SANDSTONE).lerp(WHITE, edge.white);
    });

    rings.forEach((ring) => {
      ring.opacity += (ring.target - ring.opacity) * k;
      ring.material.opacity = ring.opacity * intro.layers[ring.layerIndex];
    });
  }

  function getNodeWorldPosition(id, out) {
    return neurons.get(id).mesh.getWorldPosition(out);
  }

  return { group, neurons, edges, pickables, discs, applyState, update, getNodeWorldPosition };
}
