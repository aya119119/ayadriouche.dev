import { connections, layers, nodes } from './data.js';
import { buildGraph } from './graph.js';
import { createToolkitUI } from './ui.js';

// Controller for the toolkit section. Holds the one piece of state
// (focused layer, selected neuron, hover) and passes it to the DOM UI and,
// once loaded, to the 3D scene. Three.js is only fetched when the section
// approaches the viewport.

const root = document.getElementById('toolkit');
if (root) init(root);

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGL2RenderingContext && canvas.getContext('webgl2'));
  } catch (error) {
    return false;
  }
}

function init(section) {
  const graph = buildGraph({ layers, nodes, connections });
  const frame = section.querySelector('#nu-frame');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { layer: null, node: null, hoverLayer: null, hoverNode: null };
  let universe = null;

  function set(patch) {
    Object.assign(state, patch);
    ui.render(state);
    if (universe) universe.apply(state);
  }

  const actions = {
    enterLayer: (index) => set({ layer: index, node: null, hoverLayer: null }),
    selectNode: (id) => set({ layer: graph.layerOf.get(id), node: id, hoverLayer: null }),
    clearNode: () => set({ node: null }),
    overview: () => set({ layer: null, node: null, hoverNode: null }),
    hoverLayer: (index) => {
      if (state.hoverLayer !== index) set({ hoverLayer: index });
    },
    zoom: (factor) => {
      if (universe) universe.zoomBy(factor);
    }
  };

  const ui = createToolkitUI({ root: section, graph, actions });
  ui.render(state);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || state.layer === null) return;
    const room = section.closest('.room');
    if (room) {
      if (!room.classList.contains('is-active')) return;
    } else {
      const rect = section.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    }
    if (state.node) actions.clearNode();
    else actions.overview();
  });

  if (!supportsWebGL()) {
    frame.classList.add('is-fallback');
    return;
  }

  async function load() {
    try {
      const { createUniverse } = await import('./scene/universe.js');
      universe = createUniverse({
        frame,
        canvas: frame.querySelector('.nu-canvas'),
        labelsEl: frame.querySelector('.nu-labels'),
        graph,
        reducedMotion,
        callbacks: {
          onHover: ({ node, layer }) => set({ hoverNode: node, hoverLayer: layer }),
          onPick: ({ node, layer }) => {
            if (node) actions.selectNode(node);
            else if (layer !== null) actions.enterLayer(layer);
            else if (state.node) actions.clearNode();
          }
        }
      });
      universe.apply(state);
    } catch (error) {
      console.error('[toolkit] The 3D view could not be loaded:', error);
      frame.classList.add('is-fallback');
    }
  }

  const room = section.closest('.room');
  if (room) {
    // Gallery mode: load the 3D view when its room, or a room next to it, opens.
    let loaded = false;
    const near = () => {
      const active = document.querySelector('.room.is-active');
      // Neighbouring main rooms; project case studies (sub-rooms) are skipped over.
      const neighbour = (el, dir) => {
        let n = el[dir];
        while (n && n.dataset.parent) n = n[dir];
        return n;
      };
      return active && (active === room || active === neighbour(room, 'previousElementSibling') || active === neighbour(room, 'nextElementSibling'));
    };
    const check = () => {
      if (!loaded && near()) {
        loaded = true;
        window.removeEventListener('room:change', check);
        load();
      }
    };
    window.addEventListener('room:change', check);
    check();
  } else if ('IntersectionObserver' in window) {
    const loader = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        loader.disconnect();
        load();
      }
    }, { rootMargin: '700px 0px' });
    loader.observe(frame);
  } else {
    load();
  }
}
