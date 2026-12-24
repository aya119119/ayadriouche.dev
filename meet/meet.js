// "Meet me": Aya's little world. A short intro flies over the alpine valley
// to Aya at the trailhead; she turns, waves and says hello. Then the visitor
// explores with her, at their own pace: six objects tell her story (the
// trail sign, the notebook, the computer, the telescope, the camera, the
// mailbox by the lake cabin), and a few small discoveries reward curiosity.
//
// Modules:
//   avatar.js   her VRoid avatar (unchanged) + the fallbacks
//   hike.js     the valley: terrain, lake, forest, meadow, tulips, sky
//   layout.js   where everything stands
//   places.js   the places and their objects, and how they move
//   explore.js  walking, collisions, the following camera
//   ui.js       hints, panels, settings, touch controls
//   audio.js    synthesised ambience and music
//   content.js  every word (all facts from the rest of the site)
//
// Her eyes follow the cursor; click her and she waves.

import { bus } from '../universe/bus.js';
import { loadVRM, loadAvatar, proceduralRig } from './avatar.js?v=world11';
import { buildHike } from './hike.js?v=world11';
import { LAYOUT, clearings } from './layout.js?v=world11';
import { buildPlaces } from './places.js?v=world11';
import { createExplorer } from './explore.js?v=world11';
import { createUI } from './ui.js?v=world11';
import { createAudio } from './audio.js?v=world11';
import { INTRO_LINE, FINAL_LINE, DISCOVERIES, DESTINATIONS } from './content.js?v=world11';

// Expression presets: smile, mouth open, brows up, brow tilt (thinking),
// squint, blush, head tilt.
const EXPRESSIONS = {
  neutral: { smile: 0.25, open: 0, brow: 0, browTilt: 0, squint: 0, blush: 0, tilt: 0 },
  happy: { smile: 0.95, open: 0.05, brow: 0.2, browTilt: 0, squint: 0.3, blush: 0.5, tilt: 0.04 },
  excited: { smile: 1, open: 0.3, brow: 0.7, browTilt: 0, squint: 0.1, blush: 0.45, tilt: 0 },
  proud: { smile: 0.75, open: 0, brow: 0.35, browTilt: 0, squint: 0.2, blush: 0.3, tilt: -0.05 },
  thinking: { smile: 0.05, open: 0, brow: 0.25, browTilt: 1, squint: 0.15, blush: 0, tilt: 0.09 },
  walking: { smile: 0.45, open: 0, brow: 0.1, browTilt: 0, squint: 0.1, blush: 0.25, tilt: 0 },
  calm: { smile: 0.4, open: 0, brow: 0.05, browTilt: 0, squint: 0.15, blush: 0.15, tilt: 0.02 }
};

const PLACE_NAMES = [
  ['sign', 'Trailhead', 9],
  ['notebook', 'Forest clearing', 9],
  ['camera', 'Tulip field', 8],
  ['tulips', 'Tulip field', 14],
  ['computer', 'The pergola', 9],
  ['telescope', 'Observatory', 11],
  ['cabin', 'Lake cabin', 12],
  ['mailbox', 'Lake cabin', 7],
  ['bench', 'Viewpoint', 7],
  ['flowers', 'Deep in the forest', 6]
];

// Objects she uses standing: once open, she turns round to face the visitor.
const FACE_VISITOR = new Set(['sign', 'notebook', 'camera', 'mailbox']);

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
};

const section = document.querySelector('.meet');
if (section) init(section);

function init(root) {
  const stage = root.querySelector('.meet-stage');
  let canvas = root.querySelector('.meet-canvas');
  const bubble = root.querySelector('.meet-bubble');
  const text = root.querySelector('.meet-text');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scene3d = null;
  let starting = false;

  // The old step-by-step controls are no longer needed.
  const oldControls = root.querySelector('.meet-controls');
  if (oldControls) oldControls.remove();

  // The gate: a doorway into the valley. The world starts downloading as soon
  // as the visitor arrives; "Enter" shows how far along it is (a small hiker
  // walks a ridge line) and opens the world the moment it is ready.
  const gate = createGate(stage, { auto: /[?&]meetdebug=1/.test(location.search) });

  // Without 3D: a retry button, the reason, and the whole story as text.
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'button meet-retry';
  retry.textContent = 'Try the 3D world again';
  retry.addEventListener('click', () => launch(true));
  const errorNote = document.createElement('p');
  errorNote.className = 'meet-error';
  stage.append(retry, errorNote);
  let storyShown = false;

  function onRoom() {
    if (bus.state.room !== 'meet') return;
    if (!scene3d && !starting) launch(false);
    else if (scene3d) scene3d.resume();
  }
  window.addEventListener('room:change', onRoom);
  onRoom();

  function freshCanvas() {
    const next = canvas.cloneNode(false);
    canvas.replaceWith(next);
    canvas = next;
  }
  function launch(light) {
    root.classList.remove('meet--no-3d');
    starting = true;
    gate.reset();
    start(light).then(() => {
      starting = false;
    }).catch((error) => {
      starting = false;
      console.warn('[meet] 3D world failed' + (light ? ' in light mode' : '') + ':', error);
      if (scene3d && scene3d.teardown) scene3d.teardown();
      scene3d = null;
      freshCanvas();
      if (!light) {
        store.sset('meet-light', '1');
        launch(true);
      } else {
        gate.hide();
        root.classList.add('meet--no-3d');
        errorNote.textContent = 'The 3D world could not start (' + (error && error.message ? error.message : String(error)) + '). Here is the story instead.';
        if (!storyShown) {
          storyShown = true;
          import('./ui.js?v=world11').then(({ createUI: mk }) => {
            const tmp = document.createElement('div');
            const ui = mk(tmp, new Proxy({}, { get: () => () => {} }));
            ui.staticStory(stage);
          });
        }
      }
    });
  }

  // ═════════════════════════════════════════════════════════════════════════
  async function start(light = false) {
    const THREE = await import('three');
    const quality = store.get('meet-quality', 'auto');
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const lowPower = light || quality === 'low' || (quality === 'auto' && (store.sget('meet-light') === '1' || /lowpower=1/.test(location.search) || (navigator.hardwareConcurrency || 8) <= 4 || coarse));
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: lowPower ? 'default' : 'high-performance' });
    let pixelRatio = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    if (!renderer.getContext() || renderer.getContext().isContextLost()) throw new Error('WebGL context unavailable');
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = lowPower ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    let dead = false;
    let running = false;
    const cleanups = [];
    const listen = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    };
    // Teardown placeholder so a failure while loading can still clean up.
    scene3d = { teardown() { dead = true; cleanups.forEach((f) => f()); renderer.dispose(); }, resume() {} };

    listen(canvas, 'webglcontextlost', (event) => {
      event.preventDefault();
      console.warn('[meet] graphics context lost; reloading in light mode');
      store.sset('meet-light', '1');
      teardown();
      setTimeout(() => {
        freshCanvas();
        launch(true);
      }, 300);
    }, { once: true });

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 4000);

    // ── Downloads, side by side ────────────────────────────────────────────
    // Aya (the big file) starts downloading now, while the valley is built,
    // instead of after it. The gate counts the valley's eight textures and
    // the bytes of her model.
    const rigPromise = loadVRM(THREE, lowPower, (p) => gate.set('avatar', p)).catch((error) => {
      console.warn('[meet] avatar.vrm could not load, using the built-in figure:', error);
      return null;
    });
    const manager = THREE.DefaultLoadingManager;
    const worldFiles = new Set();
    manager.onProgress = (url) => {
      if (/\.vrm/.test(url)) return;
      worldFiles.add(url);
      gate.set('world', Math.min(0.95, worldFiles.size / 8));
    };
    cleanups.push(() => { manager.onProgress = undefined; });

    // ── The world ──────────────────────────────────────────────────────────
    await new Promise((r) => setTimeout(r, 30));
    const { places: clear, corridors } = clearings();
    const world = await buildHike(THREE, { lowPower, places: clear, corridors, tulips: LAYOUT.tulips });
    scene.add(world.sky, world.group);
    const hemi = new THREE.HemisphereLight(0xdfe9f7, 0x6b7f4a, 0.9);
    scene.add(hemi);
    let hemiDay = 0.9;
    let envDay = 0.3;
    world.setupSky(scene, renderer).then((lit) => {
      if (lit) hemiDay = 0.45;
      envDay = scene.environmentIntensity;
    });
    const sun = new THREE.DirectionalLight(0xffeccc, 3.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 160 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);
    const SUN_DIR = world.sunDir.clone();
    const SUN_DAY = new THREE.Color(0xffeccc);
    const MOON = new THREE.Color(0xa9bcff);
    const faceLight = new THREE.PointLight(0xfff1e6, 3, 9, 1.6);
    scene.add(faceLight);
    const fogDay = world.fog.color.clone();
    const fogNight = new THREE.Color(0x05080f);

    // ── Aya ────────────────────────────────────────────────────────────────
    const rig = (await rigPromise) || (await loadAvatar(THREE).catch(() => null)) || proceduralRig(THREE);
    gate.set('avatar', 1);
    rig.root.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    scene.add(rig.root);
    if (dead) throw new Error('stopped');

    // ── Places and objects ─────────────────────────────────────────────────
    const places = buildPlaces(THREE, world, { seatHeight: rig.seatHeight || 0.95, lowPower, destinations: DESTINATIONS });
    scene.add(places.group);
    const byId = Object.fromEntries(places.items.map((it) => [it.id, it]));
    await world.ready;
    gate.set('world', 1);
    fogDay.copy(world.fog.color);

    // ── Interface, sound, movement ─────────────────────────────────────────
    const audio = createAudio();
    let nightSetting = store.get('meet-sky', 'day') === 'night';
    const ui = createUI(stage, {
      sound: (v) => (v ? audio.enable() : audio.disable()),
      ambience: (v) => audio.setAmbience(v),
      music: (v) => audio.setMusic(v),
      sky: (v) => setSky(v),
      quality: (v) => {
        store.set('meet-quality', v);
        if (v !== 'low') store.sset('meet-light', '');
        relaunch(v === 'low');
      },
      replay: () => playIntro(),
      fullscreen: () => toggleFullscreen(),
      skip: () => endIntro(true),
      close: () => closeItem(),
      goto: (id) => {
        closeItem();
        const it = byId[id];
        if (it) setTimeout(() => activate(it), 250);
      },
      page: () => active && active.page && active.page(),
      interact: () => interact(),
      leave: () => { closeItem(); exitFullscreen(); }
    });
    ui.settings({ quality, night: nightSetting });
    cleanups.push(() => ui.root.remove());
    function setSky(v) {
      nightSetting = v === 'night';
      store.set('meet-sky', v);
      ui.settings({ quality, night: nightSetting });
      wake(4);
    }

    const explorer = createExplorer({ THREE, stage, world, places, camera, touch: ui.touch, eyeLevel: rig.eyeLevel });
    explorer.onStep = () => audio.step(walkingOnWood() ? 1 : 0);
    function walkingOnWood() {
      return places.floors.some((f) => Math.abs(explorer.pos.y - f.y) < 0.1);
    }
    explorer.pos.set(LAYOUT.start.x, world.height(LAYOUT.start.x, LAYOUT.start.z), LAYOUT.start.z);
    explorer.state.yaw = Math.PI; // looking down the valley

    // The marker above the nearest object: a small glowing diamond with a
    // soft halo, so it reads clearly against sky and trees.
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xfff6e8, metalness: 0.3, roughness: 0.3, emissive: 0xfff1dc, emissiveIntensity: 0.6, toneMapped: false })
    );
    marker.scale.set(1, 1.5, 1);
    marker.visible = false;
    scene.add(marker);
    const haloTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,246,230,1)');
      grad.addColorStop(0.25, 'rgba(255,236,205,0.55)');
      grad.addColorStop(1, 'rgba(255,236,205,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    halo.visible = false;
    scene.add(halo);

    // ── State ──────────────────────────────────────────────────────────────
    let mode = 'intro'; // intro | greet | free | focus | sit
    let active = null; // the item being used
    let night = nightSetting ? 1 : 0;
    const found = new Set((store.sget('meet-found') || '').split(',').filter(Boolean));
    const greeted = new Set();
    ui.progress(found);

    // ── Speech ─────────────────────────────────────────────────────────────
    let typing = null;
    let talkUntil = 0;
    let bubbleUntil = 0;
    let mood = 'calm';
    let moodUntil = 0;
    function say(line, expression = 'happy', hold = 0) {
      clearInterval(typing);
      bubble.classList.remove('is-away');
      mood = expression;
      moodUntil = performance.now() + Math.max(2600, line.length * 60);
      if (reducedMotion) text.textContent = line;
      else {
        let k = 0;
        text.textContent = '';
        typing = setInterval(() => {
          k += 2;
          text.textContent = line.slice(0, k);
          if (k >= line.length) clearInterval(typing);
        }, 28);
      }
      talkUntil = performance.now() + Math.min(4200, line.length * 45);
      bubbleUntil = performance.now() + (hold || Math.max(3200, line.length * 65 + 1600));
      wake(4);
    }
    function hush() {
      clearInterval(typing);
      bubble.classList.add('is-away');
      bubbleUntil = 0;
    }
    hush();

    // ── Waving, glancing ───────────────────────────────────────────────────
    let waveT = -1;
    let lastWave = 0;
    function wave() {
      waveT = 0;
      lastWave = performance.now();
      wake(3);
    }
    let glance = null;
    let glanceUntil = 0;
    function glanceAt(point, ms = 1500) {
      glance = point.clone();
      glanceUntil = performance.now() + ms;
    }

    // ── Using things ───────────────────────────────────────────────────────
    function nearestItem(maxExtra = 0) {
      let best = null;
      let bd = Infinity;
      for (const it of places.items) {
        if (it.kind === 'find') continue;
        const d = Math.hypot(explorer.pos.x - it.face.x, explorer.pos.z - it.face.z);
        if (d < it.radius + maxExtra && d < bd) {
          bd = d;
          best = it;
        }
      }
      return best;
    }
    function interact() {
      if (mode === 'focus') return closeItem();
      if (mode === 'sit') return standUp();
      if (mode !== 'free') return;
      const it = nearestItem();
      if (it) activate(it);
    }
    // Walk to an item (along the trail if far), then use it.
    function activate(it) {
      if (mode === 'intro' || mode === 'greet') endIntro(true);
      if (mode === 'sit') standUp();
      if (mode === 'focus') closeItem();
      hush();
      const anchor = LAYOUT[it.id] && LAYOUT[it.id].trail;
      explorer.routeTo(it.stand, anchor, (ok) => {
        if (ok) use(it);
        else ui.toast('Aya couldn’t find a way there — try walking closer.');
      });
    }
    let openTimer = 0;
    function use(it) {
      explorer.state.wantYaw = it.seat && it.facing != null ? it.facing : Math.atan2(it.face.x - explorer.pos.x, it.face.z - explorer.pos.z);
      glanceAt(it.face, 1200);
      if (it.kind === 'seat') return sit(it);
      mode = 'focus';
      active = it;
      it.open();
      mood = it.id === 'telescope' ? 'thinking' : 'happy';
      moodUntil = performance.now() + 60000;
      const firstTime = !found.has(it.id);
      if (firstTime) {
        found.add(it.id);
        store.sset('meet-found', [...found].join(','));
        ui.progress(found);
        if (['sign', 'notebook', 'computer', 'telescope', 'camera', 'mailbox'].every((id) => found.has(id))) setTimeout(() => ui.toast('You found all six — the valley is yours to wander.'), 1500);
      }
      ui.hint(null);
      clearTimeout(openTimer);
      const delay = reducedMotion ? 0 : { telescope: 1600, camera: 1000, mailbox: 1100, notebook: 900, computer: 1100, sign: 500 }[it.id] || 600;
      if (it.id === 'camera') setTimeout(() => { ui.flash(); audio.chime(); }, reducedMotion ? 0 : it.flashAt * 1000 + 200);
      openTimer = setTimeout(async () => {
        if (active !== it) return;
        const ctx = {};
        if (it.id === 'camera') ctx.covers = await import('../music/tracks.js').then((m) => m.tracks.slice(0, 4)).catch(() => []);
        if (it.id === 'mailbox') ctx.line = FINAL_LINE;
        if (active !== it) return;
        ui.open(it.id, ctx);
        // The stars only show at night: offer to switch the sky.
        if (it.id === 'telescope' && !nightSetting) {
          ui.ask('The stars only come out at night. Switch the sky to Night to see them?', [
            { label: 'Switch to night', run: () => setSky('night') },
            { label: 'Not now' }
          ]);
        }
        // Standing objects: once it's open, she turns to face you.
        if (FACE_VISITOR.has(it.id)) {
          const v = it.view();
          explorer.state.wantYaw = Math.atan2(v.pos.x - explorer.pos.x, v.pos.z - explorer.pos.z);
        }
      }, delay);
      wake(4);
    }
    function closeItem() {
      if (!active) {
        ui.close();
        return;
      }
      const it = active;
      clearTimeout(openTimer);
      it.close();
      ui.close();
      ui.ask(null);
      active = null;
      mode = 'free';
      // Done stargazing: offer the daytime sky again.
      if (it.id === 'telescope' && nightSetting) {
        setTimeout(() => ui.ask('Back to daylight?', [
          { label: 'Switch to day', run: () => setSky('day') },
          { label: 'Stay in the night' }
        ]), 400);
      }
      // Up from the desk chair: a step back to where she stood.
      if (it.seat) explorer.goTo([it.stand], () => {});
      // Ease back to walking from where the camera already is (no swing).
      explorer.state.camYaw = Math.atan2(explorer.pos.x - camera.position.x, explorer.pos.z - camera.position.z);
      explorer.state.softUntil = performance.now() + 2200;
      mood = 'happy';
      moodUntil = performance.now() + 2500;
      if (it.id === 'mailbox') setTimeout(wave, 500);
      stage.focus({ preventScroll: true });
      wake(3);
    }

    // Sitting on a bench (the porch, or the viewpoint).
    let sitAmount = 0;
    let seat = null;
    function sit(it) {
      mode = 'sit';
      seat = it;
      active = null;
      explorer.state.wantYaw = it.facing;
      if (it.find && !found.has('bench')) discover(it.id);
      mood = 'calm';
      moodUntil = performance.now() + 60000;
      ui.hint('Walk to stand up');
    }
    function standUp() {
      if (mode !== 'sit') return;
      mode = 'free';
      seat = null;
      ui.hint(null);
      explorer.state.camYaw = Math.atan2(explorer.pos.x - camera.position.x, explorer.pos.z - camera.position.z);
      explorer.state.softUntil = performance.now() + 2200;
    }
    function discover(id) {
      if (found.has(id)) return;
      found.add(id);
      store.sset('meet-found', [...found].join(','));
      audio.chime();
      const it = byId[id];
      if (it) {
        glanceAt(it.face, 2200);
        world.puff(it.face.clone(), 0xdfe6ff, 0.6);
      }
      // No speech: her face and a soft chime say it; a quiet caption names it.
      mood = 'excited';
      moodUntil = performance.now() + 1800;
      setTimeout(() => { if (mood === 'excited') { mood = 'happy'; moodUntil = performance.now() + 2500; } }, 1800);
      ui.toast(DISCOVERIES[id]);
    }

    // ── Clicking in the world ──────────────────────────────────────────────
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pointer = { x: 0, y: 0, inside: false };
    listen(stage, 'pointermove', (event) => {
      const r = stage.getBoundingClientRect();
      pointer.x = ((event.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((event.clientY - r.top) / r.height) * 2 - 1;
      pointer.inside = event.pointerType === 'mouse';
      wake(2);
    });
    listen(stage, 'pointerleave', () => { pointer.inside = false; });
    let delightUntil = 0;
    explorer.onClick = (event) => {
      if (mode === 'intro') return;
      const r = stage.getBoundingClientRect();
      ndc.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const targets = [rig.root, ...places.hits, world.trees, ...world.group.children.filter((o) => o.name === 'ground')];
      const hit = ray.intersectObjects(targets, true)[0];
      if (!hit) return;
      const owner = (o) => {
        while (o) {
          if (o === rig.root) return 'aya';
          const it = places.items.find((x) => x.hit === o);
          if (it) return it;
          o = o.parent;
        }
        return null;
      };
      const who = owner(hit.object);
      if (who === 'aya') {
        wave();
        delightUntil = performance.now() + 2200;
      } else if (who) {
        if (mode === 'focus' && who === active) return;
        if (who.kind === 'find') explorer.routeTo(who.stand, null, () => {});
        else activate(who);
      } else if (hit.object === world.trees) {
        world.shakeTree(hit.instanceId);
        glanceAt(hit.point, 1600);
      } else {
        world.puff(hit.point);
        glanceAt(hit.point, 1400);
      }
      wake(3);
    };

    // ── Keys ───────────────────────────────────────────────────────────────
    listen(window, 'keydown', (event) => {
      if (bus.state.room !== 'meet' || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!root.classList.contains('meet--ready')) return; // still at the gate
      if (event.target.closest && event.target.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'Escape') {
        if (mode === 'focus' || ui.isOpen()) closeItem();
        else if (mode === 'intro' || mode === 'greet') endIntro(true);
        return;
      }
      if (mode === 'focus') return;
      if (event.code === 'KeyE' || (event.key === 'Enter' && event.target === stage)) {
        interact();
        event.preventDefault();
        return;
      }
      if (explorer.keydown(event)) {
        if (mode === 'intro') endIntro(true);
        if (mode === 'greet') { mode = 'free'; hush(); }
        if (mode === 'sit' && event.code !== 'ShiftLeft' && event.code !== 'ShiftRight') standUp();
        ui.help(false);
        if (event.key.startsWith('Arrow') || event.key === ' ') event.preventDefault();
        wake(2);
      }
    });
    listen(window, 'keyup', (event) => explorer.keyup(event));
    stage.tabIndex = 0;
    stage.setAttribute('aria-label', 'Aya’s world. Walk with W A S D or the arrow keys, E to interact.');

    // ── Full screen ────────────────────────────────────────────────────────
    function toggleFullscreen() {
      if (document.fullscreenElement) exitFullscreen();
      else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
    }
    function exitFullscreen() {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    }
    listen(document, 'fullscreenchange', () => setTimeout(resize, 60));

    // ── Intro: over the lake, the observatory, the tulips, down to Aya ─────
    const P = (x, y, z) => new THREE.Vector3(x, y, z);
    const sy = LAYOUT.start;
    const ay = world.height(sy.x, sy.z);
    const introPos = new THREE.CatmullRomCurve3([P(-22, 34, -112), P(-6, 18, -44), P(22, 10, -6), P(16, 8, 30), P(sy.x + 1.5, ay + 6.6, sy.z + 9.6)]);
    const introLook = new THREE.CatmullRomCurve3([P(0, 2, -30), P(20, 4, -20), P(31, 1, 6), P(sy.x, ay + 3, sy.z + 4), P(sy.x, ay + 2.5, sy.z)]);
    const INTRO_S = 9;
    let introT = 0;
    function playIntro() {
      closeItem();
      standUp();
      explorer.stop();
      explorer.pos.set(sy.x, ay, sy.z);
      explorer.state.yaw = Math.PI;
      explorer.state.wantYaw = Math.PI;
      explorer.state.camYaw = Math.PI;
      explorer.state.camPitch = 0.3;
      introT = 0;
      greetAt = 0;
      mode = reducedMotion ? 'greet' : 'intro';
      ui.intro(!reducedMotion);
      ui.help(false);
      hush();
      if (reducedMotion) endIntro(false);
      wake(4);
    }
    let greetAt = 0;
    function endIntro(skipped) {
      if (mode !== 'intro' && mode !== 'greet') return;
      ui.intro(false);
      store.sset('meet-intro-seen', '1');
      if (mode === 'intro') {
        // Settle behind her and say hello.
        explorer.snapCamera(null);
        mode = 'greet';
        greet();
      }
      if (skipped && mode === 'greet') {
        mode = 'free';
      }
      if (!store.get('meet-help-seen', '')) {
        ui.help(true);
        store.set('meet-help-seen', '1');
      }
    }
    function greet() {
      greetAt = performance.now();
      // Turn round to the visitor (the camera settles behind her).
      explorer.state.wantYaw = explorer.state.camYaw + Math.PI;
      setTimeout(() => { if (mode === 'greet' || mode === 'free') wave(); }, reducedMotion ? 0 : 500);
      setTimeout(() => say(INTRO_LINE, 'happy', 4800), reducedMotion ? 0 : 900);
      setTimeout(() => {
        if (mode === 'greet') {
          mode = 'free';
          explorer.state.wantYaw = null;
        }
      }, 4500);
    }

    // ── Aya's own life: where she looks, what she does when you wait ───────
    let idleNext = 0;
    let idleLook = null;
    let idleKind = '';
    let stillSince = 0;
    function idleBehaviour(now) {
      const still = explorer.state.speed < 0.1 && !explorer.state.route;
      if (mode !== 'free' || !still) {
        idleLook = null;
        idleNext = now + 3500;
        stillSince = now;
        if (mode === 'free') explorer.state.wantYaw = null;
        return;
      }
      // Standing still: after a moment she turns round to face you (not her back).
      if (now - stillSince > 700) {
        explorer.state.wantYaw = Math.atan2(camera.position.x - explorer.pos.x, camera.position.z - explorer.pos.z);
      }
      if (now < idleNext) return;
      idleNext = now + 3000 + Math.random() * 3500;
      const options = ['visitor', 'sky', 'flowers', 'object', 'lake', 'visitor'];
      idleKind = options[Math.floor(Math.random() * options.length)];
      const head = rig.headWorld(new THREE.Vector3());
      const fwd = new THREE.Vector3(Math.sin(explorer.state.yaw), 0, Math.cos(explorer.state.yaw));
      if (idleKind === 'visitor') {
        idleLook = null;
        if (now - lastWave > 45000 && now - explorer.lastInput() > 15000) setTimeout(wave, 700);
      } else if (idleKind === 'sky') idleLook = head.clone().addScaledVector(fwd, 6).add(new THREE.Vector3(0, 7, 0));
      else if (idleKind === 'flowers') idleLook = explorer.pos.clone().addScaledVector(fwd, 2.4).add(new THREE.Vector3(0.8, 0, 0));
      else if (idleKind === 'lake') {
        const d = Math.hypot(world.LAKE.x - explorer.pos.x, world.LAKE.z - explorer.pos.z);
        idleLook = d < 90 ? new THREE.Vector3(world.LAKE.x, world.WATER_Y, world.LAKE.z) : null;
      } else {
        const it = nearestItem(20);
        idleLook = it ? it.face.clone() : null;
      }
    }

    // ── Night ──────────────────────────────────────────────────────────────
    function applyNight(v) {
      world.setNight(v);
      sun.intensity = 3.4 + (0.3 - 3.4) * v;
      sun.color.copy(SUN_DAY).lerp(MOON, v);
      hemi.intensity = hemiDay + (0.1 - hemiDay) * v;
      scene.environmentIntensity = envDay + (0.07 - envDay) * v;
      world.fog.color.copy(fogDay).lerp(fogNight, v);
      faceLight.intensity = 3 - 1.6 * v;
    }

    // ── Resize, loop ───────────────────────────────────────────────────────
    function resize() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      explorer.state.narrow = w / h < 0.9;
      camera.fov = explorer.state.narrow ? 54 : 44;
      camera.updateProjectionMatrix();
      wake(1);
    }
    listen(window, 'resize', resize);

    let awakeUntil = 0;
    let last = 0;
    function wake(seconds = 2) {
      awakeUntil = Math.max(awakeUntil, performance.now() + seconds * 1000);
      if (!running && !dead && bus.state.room === 'meet' && !document.hidden) {
        running = true;
        last = performance.now();
        requestAnimationFrame(frame);
      }
    }
    listen(document, 'visibilitychange', () => { if (!document.hidden) wake(2); });

    // Performance: if frames are slow on "auto", lower the resolution, and
    // as a last resort switch to light graphics.
    let fpsAcc = 0;
    let fpsN = 0;
    let fpsCheck = performance.now() + 6000;
    let downgraded = 0;
    function watchFps(dt, now) {
      if (quality !== 'auto' || mode === 'intro') return;
      fpsAcc += dt;
      fpsN++;
      if (now < fpsCheck) return;
      const fps = fpsN / Math.max(0.001, fpsAcc);
      fpsAcc = 0;
      fpsN = 0;
      fpsCheck = now + 5000;
      if (fps < 24 && downgraded === 0 && pixelRatio > 0.75) {
        downgraded = 1;
        pixelRatio = Math.max(0.7, pixelRatio * 0.7);
        renderer.setPixelRatio(pixelRatio);
        resize();
      } else if (fps < 20 && downgraded === 1 && !lowPower && !store.sget('meet-auto-light')) {
        downgraded = 2;
        store.sset('meet-auto-light', '1');
        store.sset('meet-light', '1');
        ui.toast('Switching to light graphics for a smoother walk…');
        setTimeout(() => relaunch(true), 1200);
      }
    }

    const face = { smile: 0.3, open: 0, brow: 0, browTilt: 0, squint: 0, blush: 0, tilt: 0 };
    let time = 0;
    let nextBlink = 2;
    let blink = 0;
    const lookWorld = new THREE.Vector3();
    const headWorld = new THREE.Vector3();
    const local = new THREE.Vector3();
    const markerGoal = new THREE.Vector3();
    let currentNear = null;
    const fwdV = new THREE.Vector3();
    const panV = new THREE.Vector3();
    let deskAmount = 0;
    let lastDesk = null;
    let nextPoint = 0;

    function frame(now) {
      if (dead) return;
      if (bus.state.room !== 'meet' || document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      watchFps(dt, now);

      // ── Intro camera ──
      let freeze = mode === 'greet';
      if (mode === 'intro') {
        introT += dt / INTRO_S;
        const k = Math.min(1, introT);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        camera.position.copy(introPos.getPointAt(e));
        const L = introLook.getPointAt(e);
        camera.lookAt(L);
        explorer.syncLook(L);
        if (introT >= 1) endIntro(false);
      }

      // ── Night: the setting (the telescope asks the visitor to switch) ──
      const nightGoal = nightSetting ? 1 : 0;
      if (Math.abs(nightGoal - night) > 0.001) {
        night += Math.sign(nightGoal - night) * Math.min(Math.abs(nightGoal - night), dt * (reducedMotion ? 10 : 0.7));
        applyNight(night);
      }

      // ── Movement, camera ──
      let view = mode === 'focus' && active ? active.view() : mode === 'sit' && seat ? seat.view() : null;
      // With a panel open on the right, pan so the object sits on the left.
      if (view && mode === 'focus' && ui.isOpen() && ui.isOpen() !== 'telescope' && !explorer.state.narrow && stage.clientWidth > 640) {
        const fx = view.look.x - view.pos.x;
        const fz = view.look.z - view.pos.z;
        const fl = Math.hypot(fx, fz) || 1;
        const dist = view.pos.distanceTo(view.look);
        const s = dist * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * 0.42;
        panV.set(-fz / fl, 0, fx / fl).multiplyScalar(s);
        view = { pos: view.pos.clone().add(panV), look: view.look.clone().add(panV) };
      }
      const camMode = mode === 'intro' ? 'intro' : view ? 'focus' : 'free';
      if (mode === 'sit' && explorer.hasInput()) standUp();
      explorer.update(dt, { mode: camMode, view, reducedMotion, freeze });
      const pos = explorer.pos;

      // Sitting: settle onto the seat (a bench, or the desk chair).
      const seatNow = mode === 'sit' ? seat : mode === 'focus' && active && active.seat ? active : null;
      sitAmount += ((seatNow ? 1 : 0) - sitAmount) * (1 - Math.exp(-dt * 3.5));
      if (seatNow) {
        const k = 1 - Math.exp(-dt * 4);
        pos.x += (seatNow.seat.x - pos.x) * k;
        pos.z += (seatNow.seat.z - pos.z) * k;
        pos.y += (seatNow.seat.y - pos.y) * k;
      }
      // At the desk: hands to the keyboard once seated; she points at the
      // screen when the project changes, and now and then by herself.
      const atDesk = mode === 'focus' && active && active.desk ? active : null;
      deskAmount += ((atDesk && sitAmount > 0.6 ? 1 : 0) - deskAmount) * (1 - Math.exp(-dt * 3));
      if (atDesk && deskAmount > 0.9 && now > nextPoint) {
        nextPoint = now + 7000 + Math.random() * 4000;
        if (atDesk.page) atDesk.page();
      }
      if (atDesk) lastDesk = atDesk;
      const pointAmount = lastDesk && lastDesk.pointing ? lastDesk.pointing(dt) : 0;
      rig.root.position.set(pos.x, pos.y + Math.abs(Math.sin(explorer.state.walk.phase)) * 0.04 * explorer.state.walk.amount, pos.z);
      rig.root.rotation.y = explorer.state.yaw;

      sun.position.copy(pos).addScaledVector(SUN_DIR, 80);
      sun.target.position.copy(pos);
      faceLight.position.copy(camera.position).add(new THREE.Vector3(0, 1.2, 0)).lerp(pos, 0.35);

      // ── Nearby objects, discoveries, place name ──
      if (mode === 'free') {
        const it = nearestItem();
        if (it !== currentNear) {
          currentNear = it;
          ui.hint(it ? it.label : null);
          // First time near an object: she turns her head to it and smiles (no words).
          if (it && !greeted.has(it.id) && !found.has(it.id)) {
            greeted.add(it.id);
            glanceAt(it.face, 1800);
            mood = 'happy';
            moodUntil = performance.now() + 2200;
          }
        }
        for (const f of places.items) {
          if (f.kind === 'find' && !found.has(f.id) && Math.hypot(pos.x - f.face.x, pos.z - f.face.z) < f.radius) discover(f.id);
        }
      } else if (currentNear && mode !== 'sit') {
        currentNear = null;
        ui.hint(null);
      }
      let placeName = '';
      for (const [id, name, r] of PLACE_NAMES) {
        const p = LAYOUT[id];
        if (Math.hypot(pos.x - p.x, pos.z - p.z) < r) { placeName = name; break; }
      }
      if (!placeName) {
        const dl = Math.hypot(pos.x - world.LAKE.x, pos.z - world.LAKE.z);
        placeName = dl < world.LAKE.r + 14 ? 'Lake shore' : world.trailInfo(pos.x, pos.z).d < 3.5 ? 'The trail' : 'The valley';
      }
      ui.place(mode === 'intro' ? '' : placeName);
      audio.update({ nearWater: Math.max(0, 1 - (Math.hypot(pos.x - world.LAKE.x, pos.z - world.LAKE.z) - world.LAKE.r) / 25), night });

      // The marker floats over the nearest unused object.
      const mk = mode === 'free' ? nearestItem(8) : null;
      marker.visible = !!mk;
      if (mk) {
        markerGoal.copy(mk.pos);
        markerGoal.y += Math.sin(time * 2.2) * 0.12;
        marker.position.lerp(markerGoal, marker.userData.ready ? 1 - Math.exp(-dt * 8) : 1);
        marker.userData.ready = true;
        marker.rotation.y += dt * 1.2;
        const inRange = mk === currentNear;
        const pulse = 0.5 + 0.5 * Math.sin(time * 3);
        marker.material.emissiveIntensity = inRange ? 1.1 + pulse * 0.6 : 0.7;
        marker.scale.setScalar(inRange ? 0.75 : 0.6).multiply(new THREE.Vector3(1, 1.5, 1));
        halo.position.copy(marker.position);
        halo.scale.setScalar((inRange ? 1.5 : 1.1) * (0.9 + pulse * 0.2));
        halo.material.opacity = inRange ? 0.75 : 0.5;
      } else marker.userData.ready = false;
      halo.visible = marker.visible;

      // ── Her face and gaze ──
      idleBehaviour(now);
      rig.headWorld(headWorld);
      const hp = headWorld.clone().project(camera);
      const overFace = pointer.inside && Math.hypot(pointer.x - hp.x, -pointer.y - hp.y) < 0.1;
      const walking = explorer.state.walk.amount > 0.3;
      const preset = overFace || now < delightUntil ? 'happy' : now < moodUntil ? mood : walking ? 'walking' : 'calm';
      const target = EXPRESSIONS[preset] || EXPRESSIONS.neutral;
      const ke = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
      Object.keys(face).forEach((key) => {
        face[key] += (target[key] - face[key]) * ke;
      });
      const talking = !reducedMotion && now < talkUntil;
      const open = face.open + (talking ? Math.abs(Math.sin(time * 13)) * 0.45 : 0);
      if (bubbleUntil && now > bubbleUntil) hush();

      nextBlink -= dt;
      if (nextBlink <= 0) {
        blink = 0.15;
        nextBlink = 2.2 + Math.random() * 3.5;
      }
      if (blink > 0) blink -= dt;
      const closed = blink > 0 ? Math.sin((1 - blink / 0.15) * Math.PI) : 0;

      // Where she looks: something just found or clicked, the object in use,
      // the cursor, what caught her eye while waiting, the way ahead, you.
      fwdV.set(Math.sin(explorer.state.yaw), 0, Math.cos(explorer.state.yaw));
      if (glance && now < glanceUntil) lookWorld.copy(glance);
      else if (mode === 'focus' && active) lookWorld.copy(now % 6000 < 4200 ? active.face : camera.position);
      else if (pointer.inside && !walking && mode !== 'intro') {
        ndc.set(pointer.x, -pointer.y);
        ray.setFromCamera(ndc, camera);
        lookWorld.copy(ray.ray.origin).addScaledVector(ray.ray.direction, camera.position.distanceTo(headWorld));
      } else if (walking) lookWorld.copy(headWorld).addScaledVector(fwdV, 6);
      else if (idleLook) lookWorld.copy(idleLook);
      else if (mode === 'intro') lookWorld.copy(headWorld).addScaledVector(fwdV, 10).add(new THREE.Vector3(0, 1.5, 0));
      else lookWorld.copy(camera.position);
      local.copy(lookWorld);
      rig.root.worldToLocal(local);
      local.y -= rig.eyeLevel;
      const yaw = Math.max(-0.75, Math.min(0.75, Math.atan2(local.x, Math.max(0.3, local.z))));
      const pitch = Math.max(-0.4, Math.min(0.4, -Math.atan2(local.y, Math.hypot(local.x, local.z))));

      rig.update({
        dt,
        time: reducedMotion ? 0 : time,
        look: lookWorld,
        headYaw: yaw * 0.55,
        headPitch: pitch * 0.45,
        face: { ...face, open, closed },
        waveT,
        walk: { amount: explorer.state.walk.amount, phase: explorer.state.walk.phase },
        sit: sitAmount,
        desk: lastDesk && deskAmount > 0.001 ? { amount: deskAmount, point: pointAmount, keyL: lastDesk.desk.keyL, keyR: lastDesk.desk.keyR, screen: lastDesk.desk.screen } : null
      });
      if (waveT >= 0) {
        waveT += dt;
        if (waveT > 2.6) waveT = -1;
      }

      world.update(reducedMotion ? 0 : dt, camera, reducedMotion);
      places.update(dt, night);

      // Keep the speech bubble beside her head, inside the frame.
      if (!bubble.classList.contains('is-away')) {
        const anchor = rig.bubbleAnchor().project(camera);
        const r = stage.getBoundingClientRect();
        const bx = Math.min(Math.max(8, (anchor.x * 0.5 + 0.5) * r.width), r.width - bubble.offsetWidth - 8);
        const by = Math.min(Math.max(56, (-anchor.y * 0.5 + 0.5) * r.height), r.height - bubble.offsetHeight - 8);
        bubble.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px)`;
      }

      renderer.render(scene, camera);
      const busy = now < awakeUntil || mode !== 'free' || explorer.hasInput() || explorer.state.speed > 0 || explorer.state.route || waveT >= 0 || blink > 0 || talking || places.busy() || Math.abs(nightGoal - night) > 0.001 || now - explorer.lastInput() < 8000;
      if (busy && !reducedMotion) requestAnimationFrame(frame);
      else setTimeout(() => requestAnimationFrame(frame), reducedMotion ? 120 : 45);
    }

    function teardown() {
      dead = true;
      running = false;
      cleanups.forEach((f) => f());
      audio.disable();
      hush();
      try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {}
    }
    function relaunch(light) {
      exitFullscreen();
      teardown();
      scene3d = null;
      root.classList.remove('meet--ready');
      setTimeout(() => {
        freshCanvas();
        launch(light);
      }, 200);
    }

    scene3d = { teardown, resume: () => wake(3) };
    // For testing only (?meetdebug=1): a handle on the running world.
    if (/[?&]meetdebug=1/.test(location.search)) {
      window.__meet = { explorer, places, rig, renderer, camera, ui, mode: () => mode, active: () => active && active.id, found, marker, mood: () => mood, night: () => night, activate: (id) => activate(byId[id]) };
      const openId = (location.search.match(/[?&]meetopen=(\w+)/) || [])[1];
      if (openId && byId[openId]) setTimeout(() => { ui.help(false); activate(byId[openId]); }, 800);
    }
    applyNight(night);
    // Everything is here: wait at the gate until the visitor steps in.
    gate.done();
    await gate.entered();
    if (dead) return;
    root.classList.add('meet--ready');
    resize();
    gate.open();
    if (store.sget('meet-intro-seen') || reducedMotion || /[?&]meetdebug=1/.test(location.search)) {
      mode = 'greet';
      explorer.snapCamera(null);
      ui.intro(false);
      greet();
      if (!store.get('meet-help-seen', '')) {
        ui.help(true);
        store.set('meet-help-seen', '1');
      }
    } else playIntro();
    wake(4);
  }
}

// ── The gate ───────────────────────────────────────────────────────────────
// A quiet doorway over the stage while the world downloads. A ridge line
// draws itself as files arrive, with a small hiker walking along its tip.
// Progress is real: the valley's textures and the bytes of Aya's model.
function createGate(stage, { auto = false } = {}) {
  // (Inside the function: the gate is built while this module is still
  // starting, before constants further down the file exist.)
  const RIDGE = 'M4 96 L46 80 L74 86 L112 56 L136 66 L170 34 L198 50 L226 42 L262 72 L298 60 L338 20 L368 44 L398 36 L436 66 L468 56 L506 76 L544 64 L596 90';
  const GATE_STEPS = [
    [0, 'Growing the valley'],
    [0.3, 'Planting the tulips'],
    [0.55, 'Aya is on her way'],
    [0.85, 'Lighting the pergola'],
    [1, 'Ready when you are']
  ];
  const el = document.createElement('div');
  el.className = 'mx-gate';
  el.innerHTML = `
    <div class="mx-gate-inner">
      <p class="mx-gate-kicker">A small world · six things to find</p>
      <p class="mx-gate-title">Come walk the <em>valley</em> with me</p>
      <svg class="mx-gate-ridge" viewBox="0 0 600 110" aria-hidden="true">
        <path class="mx-gate-ghost" d="${RIDGE}"/>
        <path class="mx-gate-line" d="${RIDGE}"/>
        <g class="mx-gate-hiker"><circle class="mx-gate-glow" r="9"/><circle r="3.4"/></g>
      </svg>
      <button type="button" class="mx-gate-enter">Enter the valley</button>
      <p class="mx-gate-status" role="status"><span class="mx-gate-pct">0%</span><span class="mx-gate-msg"></span></p>
    </div>`;
  stage.append(el);
  const line = el.querySelector('.mx-gate-line');
  const hiker = el.querySelector('.mx-gate-hiker');
  const pct = el.querySelector('.mx-gate-pct');
  const msg = el.querySelector('.mx-gate-msg');
  const button = el.querySelector('.mx-gate-enter');
  const length = line.getTotalLength ? line.getTotalLength() : 700;
  line.style.strokeDasharray = `${length}`;

  const WEIGHT = { world: 0.35, avatar: 0.55, build: 0.1 };
  let parts = { world: 0, avatar: 0, build: 0 };
  let target = 0;
  let shown = 0;
  let raf = 0;
  let ready = false;
  let wasEntered = auto;
  let release = null;
  let entry = null;

  function draw() {
    raf = 0;
    const step = target - shown;
    shown = step < 0.0005 ? target : shown + Math.max(0.0015, step * 0.06);
    line.style.strokeDashoffset = `${length * (1 - shown)}`;
    const p = line.getPointAtLength ? line.getPointAtLength(length * shown) : { x: 600 * shown, y: 90 };
    const bob = shown < 1 ? Math.abs(Math.sin(performance.now() / 160)) * -2.2 : 0;
    hiker.setAttribute('transform', `translate(${p.x.toFixed(1)} ${(p.y - 5 + bob).toFixed(1)})`);
    pct.textContent = `${Math.floor(shown * 100)}%`;
    let words = GATE_STEPS[0][1];
    GATE_STEPS.forEach(([at, w]) => { if (shown >= at - 1e-6) words = w; });
    if (msg.textContent !== words) msg.textContent = words;
    if (shown >= 1 && ready) el.classList.add('is-ready');
    if (!el.hidden && (shown < target || shown < 1)) raf = requestAnimationFrame(draw);
  }
  function kick() { if (!raf && !el.hidden) raf = requestAnimationFrame(draw); }

  function set(name, v) {
    parts[name] = Math.max(parts[name], Math.min(1, v || 0));
    target = Object.keys(WEIGHT).reduce((sum, k) => sum + WEIGHT[k] * parts[k], 0);
    kick();
  }
  function enter() {
    if (wasEntered && entry) return;
    wasEntered = true;
    el.classList.add('is-entering');
    if (release) release();
  }
  button.addEventListener('click', enter);

  function reset() {
    parts = { world: 0, avatar: 0, build: 0 };
    target = 0;
    shown = 0;
    ready = false;
    el.hidden = false;
    el.classList.remove('is-open', 'is-ready');
    el.classList.toggle('is-entering', wasEntered);
    entry = new Promise((resolve) => { release = resolve; });
    if (wasEntered) release();
    kick();
  }
  reset();

  return {
    set,
    reset,
    done() { ready = true; set('build', 1); set('world', 1); set('avatar', 1); },
    // Resolves once the visitor has pressed Enter and the line has finished.
    entered() {
      return entry.then(() => new Promise((resolve) => {
        const check = () => (shown >= 1 || el.hidden ? resolve() : setTimeout(check, 60));
        check();
      }));
    },
    open() {
      el.classList.add('is-open');
      setTimeout(() => { el.hidden = true; }, 1100);
    },
    hide() { el.hidden = true; }
  };
}
