import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { computeLayout } from '../layout.js';
import { createAtmosphere } from './atmosphere.js';
import { createCameraRig } from './camera-rig.js';
import { createLabels } from './labels.js';
import { createNetwork } from './network.js';
import { createPulses } from './pulses.js';
import { createSoftDotTexture } from './textures.js';

// Composes the neural universe and owns the renderer, picking, pointer
// input, the entrance sequence and the render loop. It holds no content
// state of its own: the controller passes state in through apply().

const FOV = 24;
const PANEL_WIDTH = 360; // matches the desktop panel width plus its margin in CSS
const FOOTER_HEIGHT = 74;
const WIDE_FRAME = 700; // matches the container query in CSS
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

export function createUniverse({ frame, canvas, labelsEl, graph, reducedMotion, callbacks }) {
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const compact = coarsePointer || frame.clientWidth < 640;
  const quality = compact
    ? { stars: 520, dust: 70, pulses: 3, pixelRatio: 1.5 }
    : { stars: 1100, dust: 150, pulses: 4, pixelRatio: 2 };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.024);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xd1c0a6, 0x1a0807, 0.35));
  const keyLight = new THREE.DirectionalLight(0xf5f5f5, 1.1);
  keyLight.position.set(-6, 9, 8);
  const rimLight = new THREE.DirectionalLight(0x8a2a24, 1.4);
  rimLight.position.set(7, -4, -9);
  scene.add(keyLight, rimLight);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  const dotTexture = createSoftDotTexture();
  const layout = computeLayout(graph);
  const atmosphere = createAtmosphere({ quality, dotTexture });
  const network = createNetwork({ graph, layout });
  const pulses = createPulses({ network, count: quality.pulses, dotTexture });
  network.group.add(pulses.group);
  // On portrait screens the architecture stands upright: input at the top, output at the bottom.
  const orientation = new THREE.Group();
  orientation.add(network.group);
  scene.add(atmosphere.group, orientation);

  const rig = createCameraRig(camera, { reducedMotion });
  const labels = createLabels({ container: labelsEl, graph, network, layout });
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  let state = { layer: null, node: null, hoverLayer: null, hoverNode: null };
  let width = 1;
  let height = 1;
  let elapsed = 0;
  let sway = reducedMotion ? 0 : 1;
  let portrait = false;

  // ── Composition ────────────────────────────────────────────────────────

  function isFocused() {
    return state.layer !== null && state.layer !== undefined;
  }

  // Points that must stay in frame: every ring's outline and its label anchor.
  function framingPoints(layerIndices) {
    const points = [];
    layerIndices.forEach((index) => {
      const { x, radius } = layout.layers[index];
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        points.push(new THREE.Vector3(x, Math.cos(angle) * radius, Math.sin(angle) * radius));
      }
      points.push(new THREE.Vector3(x, -(radius + 0.75), 0));
    });
    return points.map((point) => point.applyQuaternion(orientation.quaternion));
  }

  const fitCamera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  const projected = new THREE.Vector3();

  function measure(points, target, theta, phi, radius) {
    const sinPhi = Math.sin(phi);
    fitCamera.aspect = width / height;
    fitCamera.updateProjectionMatrix();
    fitCamera.position.set(sinPhi * Math.sin(theta), Math.cos(phi), sinPhi * Math.cos(theta)).multiplyScalar(radius).add(target);
    fitCamera.lookAt(target);
    fitCamera.updateMatrixWorld();
    const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
    points.forEach((point) => {
      projected.copy(point).project(fitCamera);
      bounds.minX = Math.min(bounds.minX, projected.x);
      bounds.maxX = Math.max(bounds.maxX, projected.x);
      bounds.minY = Math.min(bounds.minY, projected.y);
      bounds.maxY = Math.max(bounds.maxY, projected.y);
    });
    return bounds;
  }

  // Find the closest distance at which the points fit the free area, then
  // centre them in that area with a lens shift (so the orbit centre is unchanged).
  function fitView({ points, target, theta, phi, insets, fill }) {
    const freeW = Math.max(0.2, (width - insets.left - insets.right) / width);
    const freeH = Math.max(0.2, (height - insets.top - insets.bottom) / height);
    let near = 1;
    let far = 220;
    for (let i = 0; i < 28; i++) {
      const mid = (near + far) / 2;
      const b = measure(points, target, theta, phi, mid);
      const fits = (b.maxX - b.minX) / 2 <= freeW * fill && (b.maxY - b.minY) / 2 <= freeH * fill;
      if (fits) far = mid;
      else near = mid;
    }
    const b = measure(points, target, theta, phi, far);
    const contentX = (((b.minX + b.maxX) / 2) * 0.5 + 0.5) * width;
    const contentY = (-((b.minY + b.maxY) / 2) * 0.5 + 0.5) * height;
    const desiredX = insets.left + (width - insets.left - insets.right) / 2;
    const desiredY = insets.top + (height - insets.top - insets.bottom) / 2;
    return { target, radius: far, theta, phi, sx: contentX - desiredX, sy: contentY - desiredY };
  }

  function computeView() {
    const wide = width >= WIDE_FRAME;

    if (!isFocused()) {
      return fitView({
        points: framingPoints(graph.layers.map((_, index) => index)),
        target: new THREE.Vector3(0, 0, 0),
        theta: portrait ? -0.5 : -0.8,
        phi: portrait ? 1.1 : 1.41,
        insets: portrait
          ? { top: 28, right: 28, bottom: FOOTER_HEIGHT + 20, left: 118 }
          : { top: 24, right: 24, bottom: FOOTER_HEIGHT + 24, left: 24 },
        fill: 0.94
      });
    }

    // Focused: fit the ring into the part of the frame the panel leaves free.
    const geometry = layout.layers[state.layer];
    return fitView({
      points: framingPoints([state.layer]),
      target: new THREE.Vector3(geometry.x, 0, 0).applyQuaternion(orientation.quaternion),
      theta: portrait ? -0.35 : -1.12,
      phi: portrait ? 0.98 : 1.38,
      insets: wide
        ? { top: 64, right: PANEL_WIDTH, bottom: FOOTER_HEIGHT + 16, left: 32 }
        : { top: 60, right: 16, bottom: height * 0.48 + 8, left: 16 },
      fill: 0.78
    });
  }

  function resize() {
    width = Math.max(1, frame.clientWidth);
    height = Math.max(1, frame.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    rig.setSize(width, height);
    const nextPortrait = width / height < 0.8;
    if (nextPortrait !== portrait) {
      portrait = nextPortrait;
      orientation.rotation.z = portrait ? -Math.PI / 2 : 0;
      orientation.updateMatrixWorld(true);
      labels.setLayerAlign(portrait ? 'end' : 'center');
      rig.setView(computeView(), { immediate: true });
      return;
    }
    rig.refit(computeView());
  }

  // ── Picking and pointer input ─────────────────────────────────────────

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  }

  function pick() {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(network.pickables, false);
    for (const hit of hits) {
      const neuron = network.neurons.get(hit.object.userData.id);
      if (neuron.mesh.visible && neuron.opacity > 0.3) return { node: neuron.id, layer: neuron.layerIndex };
    }
    if (!isFocused()) {
      const disc = raycaster.intersectObjects(network.discs, false)[0];
      if (disc) return { node: null, layer: disc.object.userData.layerIndex };
    }
    return { node: null, layer: null };
  }

  let drag = null;
  let engaged = false;
  let hoverDirty = false;
  let lastHover = { node: null, layer: null };

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, touch: event.pointerType !== 'mouse' };
    engaged = true;
  }

  function onPointerMove(event) {
    setPointer(event);
    if (drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        canvas.setPointerCapture(event.pointerId);
        frame.classList.add('is-dragging');
      }
      if (drag.moved) {
        rig.orbit(dx * 0.0055, drag.touch ? 0 : dy * 0.004);
        drag.x = event.clientX;
        drag.y = event.clientY;
      }
    }
    if (event.pointerType === 'mouse') {
      hoverDirty = true;
      rig.setParallax(pointer.x, pointer.y);
    }
  }

  function endDrag(event, cancelled) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!cancelled && !drag.moved) {
      setPointer(event);
      callbacks.onPick(pick());
    }
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    frame.classList.remove('is-dragging');
    drag = null;
  }

  function onPointerLeave() {
    engaged = false;
    rig.setParallax(0, 0);
    hoverDirty = false;
    setHover({ node: null, layer: null });
  }

  function onWheel(event) {
    // Only zoom once the visitor has engaged with the scene, so page scrolling is never hijacked.
    if (!engaged) return;
    event.preventDefault();
    rig.zoom(Math.exp(THREE.MathUtils.clamp(event.deltaY, -120, 120) * 0.0015));
  }

  function setHover(hover) {
    const layer = isFocused() ? null : hover.layer;
    if (hover.node === lastHover.node && layer === lastHover.layer) return;
    lastHover = { node: hover.node, layer };
    frame.classList.toggle('is-pointer', hover.node !== null || layer !== null);
    callbacks.onHover(lastHover);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', (event) => endDrag(event, false));
  canvas.addEventListener('pointercancel', (event) => endDrag(event, true));
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  // ── Entrance ──────────────────────────────────────────────────────────

  const layerCount = graph.layers.length;
  const intro = {
    started: false,
    done: reducedMotion,
    time: 0,
    layers: new Array(layerCount).fill(reducedMotion ? 1 : 0),
    edges: reducedMotion ? 1 : 0,
    atmosphere: reducedMotion ? 1 : 0
  };

  function startIntro() {
    if (intro.started) return;
    intro.started = true;
    frame.classList.add('is-ready');
    if (reducedMotion || isFocused()) return;
    const view = computeView();
    rig.setView(Object.assign({}, view, { radius: view.radius * 1.28, theta: view.theta - 0.32, phi: view.phi - 0.08 }), { immediate: true });
    rig.setView(view, { duration: 3.2 });
  }

  function updateIntro(dt) {
    if (intro.done || !intro.started) return;
    intro.time += dt;
    const t = intro.time;
    for (let i = 0; i < layerCount; i++) intro.layers[i] = easeOutCubic(clamp01((t - 0.35 - i * 0.2) / 0.9));
    intro.edges = easeOutCubic(clamp01((t - 1.3) / 1.4));
    intro.atmosphere = clamp01(t / 1.8);
    if (t > 3.4) intro.done = true;
  }

  // ── Loop ──────────────────────────────────────────────────────────────

  let lastTime = null;

  function tick() {
    const time = performance.now();
    const dt = lastTime === null ? 0 : Math.min(0.05, Math.max(0, (time - lastTime) / 1000));
    lastTime = time;
    elapsed += dt;
    updateIntro(dt);

    // A very slow sway gives the architecture life; it settles while a layer is focused.
    if (!reducedMotion) {
      sway += ((isFocused() ? 0 : 1) - sway) * (1 - Math.exp(-dt * 1.5));
      network.group.rotation.y = Math.sin(elapsed * 0.08) * 0.05 * sway;
      network.group.rotation.x = Math.sin(elapsed * 0.06 + 1.2) * 0.015 * sway;
    }

    if (hoverDirty && !drag && !rig.isFlying) {
      hoverDirty = false;
      const hit = pick();
      setHover({ node: hit.node, layer: hit.layer });
    }

    rig.update(dt);
    network.update(dt, intro);
    pulses.update(dt, intro.done && !reducedMotion);
    atmosphere.update(dt, elapsed, intro.atmosphere, !reducedMotion);
    renderer.render(scene, camera);
    labels.update(camera, width, height, dt, intro.edges);
  }

  // In the gallery every section is its own room; hidden rooms still sit in
  // the viewport geometrically, so the room's active state decides too.
  const room = frame.closest('.room');
  const roomOpen = () => !room || room.classList.contains('is-active');
  let inView = false;
  let enough = false;
  function syncLoop() {
    const open = roomOpen();
    if (open && enough) startIntro();
    const run = inView && open && !document.hidden;
    if (!run) lastTime = null;
    renderer.setAnimationLoop(run ? tick : null);
  }

  const visibility = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      inView = entry.isIntersecting;
      enough = entry.intersectionRatio >= 0.3;
    });
    syncLoop();
  }, { threshold: [0, 0.3] });
  visibility.observe(frame);
  document.addEventListener('visibilitychange', syncLoop);
  window.addEventListener('room:change', () => {
    // Let the room's entrance begin before the network assembles itself.
    setTimeout(syncLoop, roomOpen() ? 450 : 0);
  });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(frame);
  resize();
  rig.setView(computeView(), { immediate: true });

  // ── Public API ────────────────────────────────────────────────────────

  function apply(next) {
    const layerChanged = next.layer !== state.layer;
    state = Object.assign({}, next);
    network.applyState(state);
    labels.applyState(state);
    if (layerChanged) {
      if (!isFocused()) lastHover = { node: null, layer: null };
      rig.setView(computeView(), { duration: isFocused() ? 1.7 : 1.9 });
    }
  }

  return {
    apply,
    zoomBy(factor) {
      rig.zoom(factor);
    }
  };
}
