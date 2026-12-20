// Sound for Aya's world, all synthesised in the browser (Web Audio) — no
// recordings, so nothing to license and nothing to download. Silent until
// the visitor turns it on.
//
//   ambience: wind, birds, the lake (louder near the shore), footsteps
//   music:    a slow, soft space-like pad with the odd distant chime
//
// createAudio() → { enable(), disable(), enabled, setAmbience(v), setMusic(v),
//                   update({ nearWater, night }), step(), chime() }

export function createAudio() {
  let ctx = null;
  let nodes = null;
  let ambienceVol = 0.7;
  let musicVol = 0.5;
  const api = { enabled: false };

  function noiseBuffer(seconds = 4, pink = true) {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      } else d[i] = w;
    }
    return buf;
  }
  function loop(buffer) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start();
    return src;
  }

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const amb = ctx.createGain();
    amb.gain.value = ambienceVol;
    amb.connect(master);
    const mus = ctx.createGain();
    mus.gain.value = musicVol * 0.55;
    mus.connect(master);
    const pink = noiseBuffer(5, true);
    const white = noiseBuffer(2, false);

    // Wind: pink noise, low-passed, slowly breathing.
    const wind = loop(pink);
    const windF = ctx.createBiquadFilter();
    windF.type = 'lowpass';
    windF.frequency.value = 420;
    const windG = ctx.createGain();
    windG.gain.value = 0.32;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.14;
    lfo.connect(lfoG).connect(windG.gain);
    lfo.start();
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.045;
    const lfo2G = ctx.createGain();
    lfo2G.gain.value = 160;
    lfo2.connect(lfo2G).connect(windF.frequency);
    lfo2.start();
    wind.connect(windF).connect(windG).connect(amb);

    // The lake: soft lapping (band-passed noise with a slow swell).
    const water = loop(pink);
    const waterF = ctx.createBiquadFilter();
    waterF.type = 'bandpass';
    waterF.frequency.value = 900;
    waterF.Q.value = 0.6;
    const waterG = ctx.createGain();
    waterG.gain.value = 0;
    water.connect(waterF).connect(waterG).connect(amb);

    // A short echo for the music (and a hint of space).
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.62;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1800;
    delay.connect(damp).connect(fb).connect(delay);
    damp.connect(mus);

    // The pad: four soft voices on an open chord, filtered, slowly moving.
    const padF = ctx.createBiquadFilter();
    padF.type = 'lowpass';
    padF.frequency.value = 700;
    padF.Q.value = 0.4;
    const padG = ctx.createGain();
    padG.gain.value = 0.12;
    padF.connect(padG);
    padG.connect(mus);
    padG.connect(delay);
    const sweep = ctx.createOscillator();
    sweep.frequency.value = 0.03;
    const sweepG = ctx.createGain();
    sweepG.gain.value = 320;
    sweep.connect(sweepG).connect(padF.frequency);
    sweep.start();
    [110, 164.81, 246.94, 329.63, 493.88].forEach((f, i) => {
      [-4, 4].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = i < 2 ? 'sine' : 'triangle';
        o.frequency.value = f;
        o.detune.value = cents + (i % 2 ? 2 : -2);
        const g = ctx.createGain();
        g.gain.value = (i < 2 ? 0.16 : 0.07) / 2;
        // Each voice swells on its own slow cycle.
        const v = ctx.createOscillator();
        v.frequency.value = 0.02 + i * 0.013;
        const vg = ctx.createGain();
        vg.gain.value = g.gain.value * 0.8;
        v.connect(vg).connect(g.gain);
        v.start();
        o.connect(g).connect(padF);
        o.start();
      });
    });

    nodes = { master, amb, mus, waterG, white, delay };
    scheduleBirds();
    scheduleChimes();
  }

  // Birds: short synthesised chirps, now and then, from either side.
  function chirp() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 4);
    const base = 2600 + Math.random() * 1800;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const g = ctx.createGain();
    g.gain.value = 0.05 + Math.random() * 0.04;
    if (pan) {
      pan.pan.value = Math.random() * 1.6 - 0.8;
      g.connect(pan).connect(nodes.amb);
    } else g.connect(nodes.amb);
    for (let k = 0; k < notes; k++) {
      const s = t + k * (0.09 + Math.random() * 0.06);
      const o = ctx.createOscillator();
      o.type = 'sine';
      const e = ctx.createGain();
      e.gain.setValueAtTime(0, s);
      e.gain.linearRampToValueAtTime(1, s + 0.01);
      e.gain.exponentialRampToValueAtTime(0.001, s + 0.08);
      o.frequency.setValueAtTime(base * (1 + Math.random() * 0.2), s);
      o.frequency.exponentialRampToValueAtTime(base * (0.7 + Math.random() * 0.6), s + 0.07);
      o.connect(e).connect(g);
      o.start(s);
      o.stop(s + 0.1);
    }
  }
  let birdTimer = 0;
  let night = 0;
  function scheduleBirds() {
    clearTimeout(birdTimer);
    birdTimer = setTimeout(() => {
      if (api.enabled && night < 0.5) chirp();
      scheduleBirds();
    }, 2500 + Math.random() * 6500);
  }

  // A distant chime in the music, every so often.
  let chimeTimer = 0;
  function ping(freq, gain = 0.05, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const e = ctx.createGain();
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(gain, t + 0.02);
    e.gain.exponentialRampToValueAtTime(0.0005, t + 2.4);
    o.connect(e);
    e.connect(nodes.mus);
    e.connect(nodes.delay);
    o.start(t);
    o.stop(t + 2.5);
  }
  function scheduleChimes() {
    clearTimeout(chimeTimer);
    chimeTimer = setTimeout(() => {
      if (api.enabled) {
        const scale = [659.25, 739.99, 987.77, 1108.73, 1318.51];
        ping(scale[Math.floor(Math.random() * scale.length)], 0.035);
      }
      scheduleChimes();
    }, 7000 + Math.random() * 9000);
  }

  api.enable = () => {
    if (!ctx) build();
    if (ctx.state === 'suspended') ctx.resume();
    nodes.master.gain.cancelScheduledValues(ctx.currentTime);
    nodes.master.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
    api.enabled = true;
  };
  api.disable = () => {
    api.enabled = false;
    if (!ctx) return;
    nodes.master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  };
  api.setAmbience = (v) => {
    ambienceVol = v;
    if (nodes) nodes.amb.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
  };
  api.setMusic = (v) => {
    musicVol = v;
    if (nodes) nodes.mus.gain.setTargetAtTime(v * 0.55, ctx.currentTime, 0.1);
  };
  api.update = ({ nearWater = 0, night: n = 0 }) => {
    night = n;
    if (!nodes || !api.enabled) return;
    nodes.waterG.gain.setTargetAtTime(0.02 + nearWater * 0.3, ctx.currentTime, 0.5);
  };
  // A footstep: a soft crunch of gravel.
  api.step = (soft = 0) => {
    if (!nodes || !api.enabled) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = nodes.white;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = soft ? 700 : 1500 + Math.random() * 700;
    f.Q.value = 0.9;
    const e = ctx.createGain();
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(soft ? 0.05 : 0.09, t + 0.012);
    e.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(f).connect(e).connect(nodes.amb);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 0.15);
  };
  // A small rising chime for discoveries.
  api.chime = () => {
    if (!nodes || !api.enabled) return;
    [987.77, 1318.51, 1975.53].forEach((f, k) => ping(f, 0.06, k * 0.11));
  };
  return api;
}
