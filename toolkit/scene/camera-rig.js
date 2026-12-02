import * as THREE from 'three';

// Orbit camera with damped user input, eased cinematic transitions and a
// lens shift (view offset) so a focused layer can sit beside the info panel
// without moving the orbit centre.

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PHI_MIN = 0.6;
const PHI_MAX = 1.75;

function snapshot(view) {
  return { target: view.target.clone(), radius: view.radius, theta: view.theta, phi: view.phi, sx: view.sx, sy: view.sy };
}

export function createCameraRig(camera, { reducedMotion }) {
  const current = { target: new THREE.Vector3(), radius: 20, theta: -0.6, phi: 1.3, sx: 0, sy: 0 };
  const goal = { target: new THREE.Vector3(), radius: 20, theta: -0.6, phi: 1.3, sx: 0, sy: 0 };
  const limits = { base: 20, min: 12, max: 30 };
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  const size = { width: 1, height: 1 };
  const offset = new THREE.Vector3();
  const right = new THREE.Vector3();
  let tween = null;

  function assign(dst, src) {
    dst.target.copy(src.target);
    dst.radius = src.radius;
    dst.theta = src.theta;
    dst.phi = src.phi;
    dst.sx = src.sx;
    dst.sy = src.sy;
  }

  function setLimits(radius) {
    limits.base = radius;
    limits.min = radius * 0.6;
    limits.max = radius * 1.45;
  }

  // Fly to a new composed view.
  function setView(view, { duration = 1.6, immediate = false } = {}) {
    setLimits(view.radius);
    const to = snapshot(view);
    if (immediate || reducedMotion) {
      assign(current, to);
      assign(goal, to);
      tween = null;
      return;
    }
    to.theta = current.theta + wrapAngle(to.theta - current.theta);
    tween = { from: snapshot(current), to, t: 0, duration };
  }

  // Re-fit after a resize while keeping the visitor's rotation and zoom ratio.
  function refit(view) {
    const zoomRatio = goal.radius / limits.base;
    setLimits(view.radius);
    const apply = (dst) => {
      dst.target.copy(view.target);
      dst.radius = view.radius * (dst === goal ? zoomRatio : 1);
      dst.sx = view.sx;
      dst.sy = view.sy;
    };
    if (tween) apply(tween.to);
    apply(goal);
  }

  function orbit(dTheta, dPhi) {
    if (tween) return;
    goal.theta -= dTheta;
    goal.phi = THREE.MathUtils.clamp(goal.phi - dPhi, PHI_MIN, PHI_MAX);
  }

  function zoom(factor) {
    if (tween) return;
    goal.radius = THREE.MathUtils.clamp(goal.radius * factor, limits.min, limits.max);
  }

  function setParallax(x, y) {
    parallax.tx = x;
    parallax.ty = y;
  }

  function setSize(width, height) {
    size.width = width;
    size.height = height;
  }

  function update(dt) {
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.duration);
      const e = easeInOutCubic(tween.t);
      const { from, to } = tween;
      current.target.lerpVectors(from.target, to.target, e);
      current.radius = from.radius + (to.radius - from.radius) * e;
      current.theta = from.theta + (to.theta - from.theta) * e;
      current.phi = from.phi + (to.phi - from.phi) * e;
      current.sx = from.sx + (to.sx - from.sx) * e;
      current.sy = from.sy + (to.sy - from.sy) * e;
      if (tween.t >= 1) {
        assign(goal, to);
        tween = null;
      }
    } else {
      const k = 1 - Math.exp(-dt * 4.5);
      current.target.lerp(goal.target, k);
      current.radius += (goal.radius - current.radius) * k;
      current.theta += (goal.theta - current.theta) * k;
      current.phi += (goal.phi - current.phi) * k;
      current.sx += (goal.sx - current.sx) * k;
      current.sy += (goal.sy - current.sy) * k;
    }

    const kp = reducedMotion ? 0 : 1 - Math.exp(-dt * 1.8);
    parallax.x += (parallax.tx - parallax.x) * kp;
    parallax.y += (parallax.ty - parallax.y) * kp;

    const sinPhi = Math.sin(current.phi);
    offset.set(sinPhi * Math.sin(current.theta), Math.cos(current.phi), sinPhi * Math.cos(current.theta)).multiplyScalar(current.radius);
    camera.position.copy(current.target).add(offset);

    // Subtle parallax: the camera drifts a little with the pointer.
    right.set(Math.cos(current.theta), 0, -Math.sin(current.theta));
    camera.position.addScaledVector(right, parallax.x * current.radius * 0.014);
    camera.position.y += parallax.y * current.radius * 0.01;
    camera.lookAt(current.target);
    camera.setViewOffset(size.width, size.height, current.sx, current.sy, size.width, size.height);
  }

  return {
    setView,
    refit,
    orbit,
    zoom,
    setParallax,
    setSize,
    update,
    get isFlying() {
      return tween !== null;
    }
  };
}
