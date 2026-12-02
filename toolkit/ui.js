// DOM side of the toolkit: the layer list in the left column (also the
// keyboard-accessible way through the network), the detail panel, the
// back button and the frame captions.

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function createToolkitUI({ root, graph, actions }) {
  const list = root.querySelector('#nu-layer-list');
  const panel = root.querySelector('#nu-panel');
  const back = root.querySelector('#nu-back');
  const figure = root.querySelector('#nu-figure');
  const hint = root.querySelector('#nu-hint');
  const zoomButtons = root.querySelectorAll('[data-zoom]');
  let panelKey = null;

  // ── Layer list ────────────────────────────────────────────────────────

  graph.layers.forEach((layer, index) => {
    const item = document.createElement('li');
    item.className = 'nu-layer';
    item.dataset.layer = String(index);
    const techsId = 'nu-layer-' + layer.id;
    item.innerHTML =
      '<button class="nu-layer-button" type="button" aria-expanded="false" aria-controls="' + techsId + '">' +
        '<span class="nu-square" aria-hidden="true"></span>' +
        '<span class="nu-layer-name"><span class="nu-layer-number">' + layer.number + '</span><span>' + escapeHtml(layer.name) + '</span></span>' +
        '<span class="nu-layer-count" aria-label="' + layer.nodes.length + ' items">' + String(layer.nodes.length).padStart(2, '0') + '</span>' +
      '</button>' +
      '<ul class="nu-tech-list" id="' + techsId + '" aria-label="' + escapeHtml(layer.name) + '">' +
        layer.nodes.map((id) =>
          '<li><button class="nu-tech" type="button" data-node="' + id + '" aria-pressed="false">' + escapeHtml(graph.nodes[id].name) + '</button></li>'
        ).join('') +
      '</ul>';
    list.appendChild(item);
  });

  let currentState = { layer: null, node: null };

  list.addEventListener('click', (event) => {
    const tech = event.target.closest('.nu-tech');
    if (tech) {
      if (currentState.node === tech.dataset.node) actions.clearNode();
      else actions.selectNode(tech.dataset.node);
      return;
    }
    const button = event.target.closest('.nu-layer-button');
    if (!button) return;
    const index = Number(button.closest('.nu-layer').dataset.layer);
    if (currentState.layer === index) actions.overview();
    else actions.enterLayer(index);
  });

  list.addEventListener('pointerover', (event) => {
    const item = event.target.closest('.nu-layer');
    if (item) actions.hoverLayer(Number(item.dataset.layer));
  });
  list.addEventListener('pointerleave', () => actions.hoverLayer(null));
  list.addEventListener('focusin', (event) => {
    const item = event.target.closest('.nu-layer');
    if (item) actions.hoverLayer(Number(item.dataset.layer));
  });
  list.addEventListener('focusout', (event) => {
    if (!list.contains(event.relatedTarget)) actions.hoverLayer(null);
  });

  // ── Panel ─────────────────────────────────────────────────────────────

  function chips(ids) {
    return '<ul class="nu-chips">' + ids.map((id) =>
      '<li><button class="nu-chip" type="button" data-node="' + id + '">' + escapeHtml(graph.nodes[id].name) + '</button></li>'
    ).join('') + '</ul>';
  }

  function block(label, body) {
    return '<div class="nu-panel-block"><span class="nu-panel-label">' + label + '</span>' + body + '</div>';
  }

  function layerPanel(index) {
    const layer = graph.layers[index];
    return (
      '<span class="nu-panel-eyebrow">Layer ' + layer.number + ' · ' + escapeHtml(layer.role) + '</span>' +
      '<h3 class="nu-panel-title">' + escapeHtml(layer.name) + '</h3>' +
      '<p class="nu-panel-text">' + escapeHtml(layer.summary) + '</p>' +
      block(layer.nodes[0] && graph.nodes[layer.nodes[0]].kind === 'project' ? 'Projects' : 'Neurons', chips(layer.nodes))
    );
  }

  function nodePanel(id) {
    const node = graph.node(id);
    const layer = graph.layers[node.layerIndex];
    const isProject = node.kind === 'project';
    const isCore = layer.core === id;
    const projects = graph.projectsOf(id);
    const related = graph.relatedOf(id);
    let html =
      '<button class="nu-panel-close" type="button" data-action="close" aria-label="Back to layer ' + escapeHtml(layer.name) + '">×</button>' +
      '<span class="nu-panel-eyebrow">Layer ' + layer.number + ' · ' + escapeHtml(layer.name) + '</span>' +
      '<h3 class="nu-panel-title">' + escapeHtml(node.name) + '</h3>';

    if (isProject) html += '<p class="nu-panel-sub">' + escapeHtml(node.meta) + '</p>';
    else if (isCore) html += '<p class="nu-panel-sub">The core of this layer</p>';

    html += '<p class="nu-panel-text">' + escapeHtml(node.description) + '</p>';

    if (isProject) {
      html += block('Built with', '<ul class="nu-tags">' + node.builtWith.map((tag) => '<li>' + escapeHtml(tag) + '</li>').join('') + '</ul>');
    } else if (projects.length) {
      html += block('Seen in', chips(projects));
    }
    if (related.length) html += block(isProject ? 'Connected neurons' : 'Connected to', chips(related));
    if (isProject && node.href) {
      const where = node.href === '#experiences' ? 'experiences' : 'projects';
      html += '<a class="nu-panel-link" href="' + node.href + '">Read more in ' + where + ' ↓</a>';
    }
    return html;
  }

  panel.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-node]');
    if (chip) {
      actions.selectNode(chip.dataset.node);
      return;
    }
    if (event.target.closest('[data-action="close"]')) actions.clearNode();
  });

  back.addEventListener('click', () => actions.overview());
  zoomButtons.forEach((button) => {
    button.addEventListener('click', () => actions.zoom(button.dataset.zoom === 'in' ? 0.85 : 1 / 0.85));
  });

  // ── Render ────────────────────────────────────────────────────────────

  function render(state) {
    currentState = state;
    const focused = state.layer !== null;

    list.querySelectorAll('.nu-layer').forEach((item) => {
      const index = Number(item.dataset.layer);
      const active = index === state.layer;
      item.classList.toggle('is-active', active);
      item.classList.toggle('is-hovered', !focused && index === state.hoverLayer);
      item.querySelector('.nu-layer-button').setAttribute('aria-expanded', String(active));
    });
    list.querySelectorAll('.nu-tech').forEach((button) => {
      const selected = button.dataset.node === state.node;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('is-hovered', button.dataset.node === state.hoverNode);
    });

    const key = focused ? state.layer + ':' + (state.node || '') : '';
    if (key !== panelKey) {
      panelKey = key;
      if (focused) {
        panel.innerHTML = '<div class="nu-panel-inner">' + (state.node ? nodePanel(state.node) : layerPanel(state.layer)) + '</div>';
        panel.scrollTop = 0;
      }
      panel.classList.toggle('is-open', focused);
      panel.setAttribute('aria-hidden', String(!focused));
      panel.inert = !focused;
      back.hidden = !focused;

      if (focused) {
        const layer = graph.layers[state.layer];
        figure.textContent = 'FIG. 04.B — LAYER ' + layer.number + ' — ' + layer.name.toUpperCase();
        hint.textContent = 'SELECT A NEURON · ESC TO RETURN';
      } else {
        figure.textContent = 'FIG. 04.A — NEURAL ARCHITECTURE — ' + graph.layers.length + ' LAYERS';
        hint.textContent = 'DRAG TO ROTATE · SELECT A LAYER TO ENTER';
      }
    }
  }

  return { render };
}
