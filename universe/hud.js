// Chrome elements that belong to the page layout rather than to space:
// the AYA wordmark in the entrance and the orbit ring around the music moon.
// They are drawn by the same renderer in a second, orthographic pass whose
// coordinates are CSS pixels, so each one sits exactly over its DOM slot.

import { normalsFromHeight } from './materials.js';

export function createHud(THREE, { env, reducedMotion }) {
  const scene = new THREE.Scene();
  scene.environment = env;
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  let width = 1;
  let height = 1;

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const header = document.querySelector('.site-header');

  // ── Wordmark ───────────────────────────────────────────────────────────
  const slot = document.querySelector('[data-chrome-wordmark]');
  const wordmark = { group: new THREE.Group(), mesh: null, shadow: null, key: '', opacity: 0, ready: false };
  scene.add(wordmark.group);

  function blur(src, w, h, r) {
    const tmp = new Float32Array(w * h);
    let a = src;
    let b = tmp;
    const passes = 3;
    for (let p = 0; p < passes; p++) {
      // horizontal
      for (let y = 0; y < h; y++) {
        let acc = 0;
        const row = y * w;
        for (let x = -r; x <= r; x++) acc += a[row + Math.min(w - 1, Math.max(0, x))];
        for (let x = 0; x < w; x++) {
          b[row + x] = acc / (2 * r + 1);
          acc += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
        }
      }
      // vertical
      for (let x = 0; x < w; x++) {
        let acc = 0;
        for (let y = -r; y <= r; y++) acc += b[Math.min(h - 1, Math.max(0, y)) * w + x];
        for (let y = 0; y < h; y++) {
          a[y * w + x] = acc / (2 * r + 1);
          acc += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
        }
      }
    }
    return a;
  }

  function buildWordmark() {
    if (!slot) return;
    const rect = slot.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const style = getComputedStyle(slot);
    const fontSize = parseFloat(style.fontSize);
    const key = Math.round(rect.width) + 'x' + Math.round(rect.height) + '@' + fontSize;
    if (key === wordmark.key) return;
    wordmark.key = key;

    const text = slot.textContent.trim();
    const pad = fontSize * 0.12;
    const cssW = rect.width + pad * 2;
    const cssH = rect.height + pad * 2;
    const k = Math.min(2, 2048 / cssW);
    const W = Math.round(cssW * k);
    const H = Math.round(cssH * k);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.font = `${style.fontWeight} ${fontSize * k}px ${style.fontFamily}`;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'alphabetic';
    const spacing = parseFloat(style.letterSpacing) || 0;
    const metrics = ctx.measureText(text);
    const ascent = metrics.fontBoundingBoxAscent || fontSize * k * 0.8;
    const descent = metrics.fontBoundingBoxDescent || fontSize * k * 0.2;
    const lineHeight = (parseFloat(style.lineHeight) || fontSize) * k;
    const baseline = pad * k + (lineHeight - (ascent + descent)) / 2 + ascent;
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = spacing * k + 'px';
      ctx.fillText(text, pad * k, baseline);
    } else {
      let x = pad * k;
      for (const ch of text) {
        ctx.fillText(ch, x, baseline);
        x += ctx.measureText(ch).width + spacing * k;
      }
    }

    const pixels = ctx.getImageData(0, 0, W, H).data;
    const mask = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) mask[i] = pixels[i * 4 + 3] / 255;

    // Bevel: a blurred copy of the letters, kept inside them.
    const bevel = blur(Float32Array.from(mask), W, H, Math.max(2, Math.round(fontSize * k * 0.045)));
    // Ink bounds, for the cylindrical sweep that gives chrome its horizon band.
    let top = H;
    let bottom = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x += 4) {
        if (mask[y * W + x] > 0.5) {
          if (y < top) top = y;
          if (y > bottom) bottom = y;
          break;
        }
      }
    }
    const mid = (top + bottom) / 2;
    const half = Math.max(1, (bottom - top) / 2);

    // Height field: bevel plus a horizontal cylinder, flipped to texture rows.
    const heightField = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const t = (y - mid) / half; // -1 top … +1 bottom
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const m = mask[i];
        // Slope ±0.7 at the top and bottom edges: sky above, horizon in the middle, ground below.
        // The sweep is scaled by the bevel so letter edges stay smooth.
        const cyl = 0.35 * half * (1 - Math.min(1, t * t));
        heightField[(H - 1 - y) * W + x] = Math.sqrt(bevel[i]) * (fontSize * k * 0.05 + cyl) * Math.min(1, m * 4);
      }
    }
    const normalMap = normalsFromHeight(THREE, heightField, W, H, 1);

    const maskTexture = new THREE.CanvasTexture(canvas);
    maskTexture.colorSpace = THREE.SRGBColorSpace;

    // Soft shadow under the letters, so chrome separates from black space.
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = W;
    shadowCanvas.height = H;
    const sctx = shadowCanvas.getContext('2d');
    sctx.filter = `blur(${Math.round(fontSize * k * 0.05)}px)`;
    sctx.drawImage(canvas, 0, fontSize * k * 0.04);
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);

    if (wordmark.mesh) {
      wordmark.mesh.material.map.dispose();
      wordmark.mesh.material.normalMap.dispose();
      wordmark.mesh.material.dispose();
      wordmark.shadow.material.map.dispose();
      wordmark.shadow.material.dispose();
      wordmark.group.clear();
    }
    const geometry = new THREE.PlaneGeometry(1, 1);
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 1,
      roughness: 0.1,
      map: maskTexture,
      normalMap,
      transparent: true,
      envMapIntensity: 1.15,
      depthWrite: false
    });
    material.normalScale.set(1, 1);
    wordmark.mesh = new THREE.Mesh(geometry, material);
    wordmark.shadow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x000000, map: shadowTexture, transparent: true, opacity: 0.9, depthWrite: false }));
    wordmark.shadow.position.z = -1;
    wordmark.group.add(wordmark.shadow, wordmark.mesh);
    wordmark.pad = pad;
    wordmark.ready = true;
    document.documentElement.classList.add('chrome-wordmark-ready');
  }

  function placeWordmark(dt, visible) {
    if (!wordmark.ready) return false;
    const rect = slot.getBoundingClientRect();
    const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
    const w = rect.width + wordmark.pad * 2;
    const h = rect.height + wordmark.pad * 2;
    wordmark.group.position.set(rect.left - wordmark.pad + w / 2, -(rect.top - wordmark.pad + h / 2), 0);
    wordmark.group.scale.set(w, h, 1);
    // Fade out while sliding under the header.
    const under = Math.min(1, Math.max(0, (rect.top + rect.height * 0.35 - headerBottom) / (rect.height * 0.45)));
    const target = visible ? under : 0;
    const before = wordmark.opacity;
    wordmark.opacity += (target - wordmark.opacity) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 8));
    if (Math.abs(target - wordmark.opacity) < 0.002) wordmark.opacity = target;
    wordmark.mesh.material.opacity = wordmark.opacity;
    wordmark.shadow.material.opacity = wordmark.opacity * 0.9;
    wordmark.group.visible = wordmark.opacity > 0.002;
    // Pointer: a gentle tilt so the reflections travel across the letters.
    wordmark.mesh.rotation.x = pointer.sy * 0.22;
    wordmark.mesh.rotation.y = pointer.sx * 0.3;
    return Math.abs(before - wordmark.opacity) > 0.001;
  }

  // ── Music moon ring ────────────────────────────────────────────────────
  const ring = { group: new THREE.Group(), torus: null, bead: null, radius: 0, spin: 0, playing: false, opacity: 0 };
  ring.tilt = new THREE.Group();
  ring.tilt.rotation.set(0.62, 0.28, 0);
  ring.group.add(ring.tilt);
  scene.add(ring.group);
  const ringMaterial = new THREE.MeshPhysicalMaterial({ color: 0xeef0f3, metalness: 1, roughness: 0.12, clearcoat: 0.5, transparent: true });
  ring.bead = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), ringMaterial);
  ring.tilt.add(ring.bead);

  function placeRing(dt) {
    const moon = document.querySelector('.music-moon');
    if (!moon) {
      ring.group.visible = false;
      return false;
    }
    const rect = moon.getBoundingClientRect();
    const radius = (rect.width / 2) * 1.42;
    if (!ring.torus || Math.abs(radius - ring.radius) / Math.max(1, ring.radius) > 0.2) {
      if (ring.torus) {
        ring.tilt.remove(ring.torus);
        ring.torus.geometry.dispose();
      }
      const tubePx = radius > 60 ? 1.6 : 0.9;
      ring.torus = new THREE.Mesh(new THREE.TorusGeometry(1, tubePx / radius, 12, 160), ringMaterial);
      ring.tilt.add(ring.torus);
      ring.radius = radius;
    }
    const scale = radius;
    ring.group.position.set(rect.left + rect.width / 2, -(rect.top + rect.height / 2), 50);
    ring.tilt.scale.setScalar(scale);
    const beadPx = Math.max(2.4, radius * 0.04);
    ring.bead.scale.setScalar(beadPx / scale);
    if (ring.playing && !reducedMotion) ring.spin += dt * 0.9;
    ring.bead.position.set(Math.cos(ring.spin), Math.sin(ring.spin), 0);
    const visible = moon.dataset.visible !== 'false' && rect.width > 4;
    ring.opacity += ((visible ? 1 : 0) - ring.opacity) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6));
    ringMaterial.opacity = ring.opacity;
    ring.group.visible = ring.opacity > 0.01;
    return ring.playing && !reducedMotion;
  }

  // ── API ────────────────────────────────────────────────────────────────
  return {
    scene,
    camera,
    setSize(w, h) {
      width = w;
      height = h;
      camera.left = 0;
      camera.right = w;
      camera.top = 0;
      camera.bottom = -h;
      camera.updateProjectionMatrix();
      wordmark.key = '';
      buildWordmark();
    },
    rebuild() {
      wordmark.key = '';
      buildWordmark();
    },
    setPointer(x, y) {
      pointer.x = x;
      pointer.y = y;
    },
    setPlaying(value) {
      ring.playing = value;
    },
    // Returns true while something is still moving.
    update(dt, { homeVisible }) {
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
      pointer.sx += (pointer.x - pointer.sx) * k;
      pointer.sy += (pointer.y - pointer.sy) * k;
      const a = placeWordmark(dt, homeVisible);
      const b = placeRing(dt);
      return a || b || Math.abs(pointer.x - pointer.sx) > 0.001 || Math.abs(pointer.y - pointer.sy) > 0.001;
    }
  };
}
