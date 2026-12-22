// audio.js – Kassetten-Atmosphäre, komplett live mit der Web Audio API erzeugt (keine Sounddateien).
// Ohne unlock() sind alle Funktionen stille No-ops. Nichts hier wirft nach außen.
//
// Signalweg:
//   rosa Rauschen ─► Hochpass ─► Tiefpass ─► hissGain ─┐
//   Knister-Impulse ─────────────────────► crackleBus ─┴► tapeGain (läuft/150 ms Fade) ─► noiseGain (Regler/An-Aus) ─┐
//   Klack (Rausch-Burst + Puls) ────────────────────────────────────────────────────────────────────────────────┤
//   Surren (Motor + Rauschen) ──────────────────────────────────────────────────────────────────────────────────┴► master ─► Kompressor ─► Ausgang

const FADE = 0.15;              // 150 ms
const NOISE_AT_HALF = 0.0158;   // ≈ −36 dBFS RMS bei Regler 0.5 (nach Filterung, siehe _calibrate)

let ctx = null;
let nodes = null;               // alle festen Knoten nach dem Aufbau
let buffers = null;             // { pink, white }
let crackleTimer = null;
let whirr = null;               // laufendes Surren
let unlockedOnce = false;

const state = {
  running: false,
  level: 0.5,
  enabled: true,
};

function safe(fn) {
  return (...args) => {
    try {
      return fn(...args);
    } catch (e) {
      if (typeof console !== 'undefined') console.warn('[audio]', e);
      return undefined;
    }
  };
}

function makeBuffers(c) {
  const sr = c.sampleRate;
  // Rosa Rauschen (Paul Kellet, „refined“), 4 s, nahtlos geloopt, auf RMS 0.25 normiert
  const len = Math.floor(sr * 4);
  const pink = c.createBuffer(1, len, sr);
  const d = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    const v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
    d[i] = v;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / len) || 1;
  const k = 0.25 / rms;
  // kurzes Überblenden am Loop-Punkt gegen Klicken
  const xf = Math.floor(sr * 0.02);
  for (let i = 0; i < len; i++) d[i] *= k;
  for (let i = 0; i < xf; i++) {
    const a = i / xf;
    d[i] = d[i] * a + d[len - xf + i] * (1 - a);
  }
  // Weißes Rauschen 1 s (für Klack, Knistern, Surren)
  const wlen = sr;
  const white = c.createBuffer(1, wlen, sr);
  const wd = white.getChannelData(0);
  for (let i = 0; i < wlen; i++) wd[i] = Math.random() * 2 - 1;
  return { pink, white, pinkRms: 0.25 };
}

function build() {
  if (nodes) return;
  buffers = makeBuffers(ctx);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 10;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  comp.connect(ctx.destination);

  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(comp);

  // Messpunkt (nur für Tests/Vorschau)
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  comp.connect(analyser);

  const noiseGain = ctx.createGain(); // Regler + An/Aus
  noiseGain.gain.value = levelGain();
  noiseGain.connect(master);

  const tapeGain = ctx.createGain();  // läuft das Band?
  tapeGain.gain.value = state.running ? 1 : 0;
  tapeGain.connect(noiseGain);

  // Bandrauschen
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 350;
  hp.Q.value = 0.5;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 7500;
  lp.Q.value = 0.4;
  const hissGain = ctx.createGain();
  hissGain.gain.value = 1; // wird kalibriert
  hp.connect(lp).connect(hissGain).connect(tapeGain);

  const hiss = ctx.createBufferSource();
  hiss.buffer = buffers.pink;
  hiss.loop = true;
  hiss.connect(hp);
  hiss.start();

  // Knistern
  const crackleHp = ctx.createBiquadFilter();
  crackleHp.type = 'highpass';
  crackleHp.frequency.value = 1200;
  const crackleBus = ctx.createGain();
  crackleBus.gain.value = 1;
  crackleHp.connect(crackleBus).connect(tapeGain);

  nodes = { comp, master, analyser, noiseGain, tapeGain, hp, lp, hissGain, hiss, crackleHp, crackleBus };
  calibrate();
  if (state.running) scheduleCrackle();
}

// Rosa Rauschen hat viel Energie im Bass; nach Hoch-/Tiefpass bleibt ca. die Hälfte übrig.
// Grobe Schätzung des Filterverlusts über die Frequenzantwort → hissGain so, dass bei Regler 0.5
// am Ausgang ≈ −36 dBFS RMS anliegen.
function calibrate() {
  try {
    const N = 256;
    const f = new Float32Array(N);
    const fmin = 20, fmax = Math.min(20000, ctx.sampleRate / 2 - 1);
    for (let i = 0; i < N; i++) f[i] = fmin * Math.pow(fmax / fmin, i / (N - 1));
    const m1 = new Float32Array(N), p1 = new Float32Array(N);
    const m2 = new Float32Array(N), p2 = new Float32Array(N);
    nodes.hp.getFrequencyResponse(f, m1, p1);
    nodes.lp.getFrequencyResponse(f, m2, p2);
    // rosa: gleiche Energie pro Oktave → auf log-Achse gleichmäßig gewichten
    let pass = 0;
    for (let i = 0; i < N; i++) pass += (m1[i] * m2[i]) ** 2;
    const ratio = Math.sqrt(pass / N) || 0.5;
    const outRms = buffers.pinkRms * ratio;          // RMS nach Filter bei hissGain 1
    // noiseGain bei 0.5 = levelGain() → gewünscht: outRms * hissGain * levelGain(0.5) * master = NOISE_AT_HALF
    const lg = curve(0.5);
    // 0.7: empirische Korrektur (in Chromium gemessen: ohne sie ≈ −33 dBFS statt −36)
    nodes.hissGain.gain.value = 0.7 * NOISE_AT_HALF / (outRms * lg * nodes.master.gain.value);
  } catch {
    nodes.hissGain.gain.value = 0.12;
  }
}

function curve(v) {
  // wahrnehmungsfreundlich: 0 → stumm, 0.5 → 1, 1 → ≈ +9 dB
  const x = Math.max(0, Math.min(1, v));
  return x <= 0 ? 0 : Math.pow(x / 0.5, 1.5);
}

function levelGain() {
  return state.enabled ? curve(state.level) : 0;
}

function ramp(param, value, time = FADE) {
  const t = ctx.currentTime;
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
  param.linearRampToValueAtTime(value, t + time);
}

// ---------- Knistern: unregelmäßige kurze Impulse ----------
function scheduleCrackle() {
  if (crackleTimer || !ctx) return;
  const loop = () => {
    crackleTimer = null;
    if (!ctx || !nodes || !state.running) return;
    if (state.enabled && state.level > 0 && ctx.state === 'running') crackleOnce();
    // ~3.5/s im Mittel, exponentiell verteilt (unregelmäßig), gelegentlich kleine Bündel
    const mean = 285;
    let wait = -Math.log(1 - Math.random()) * mean;
    if (Math.random() < 0.12) wait = 15 + Math.random() * 40;
    wait = Math.max(12, Math.min(1400, wait));
    crackleTimer = setTimeout(loop, wait);
  };
  crackleTimer = setTimeout(loop, 60 + Math.random() * 200);
}

function stopCrackle() {
  if (crackleTimer) clearTimeout(crackleTimer);
  crackleTimer = null;
}

function crackleOnce() {
  const t = ctx.currentTime + 0.005;
  const src = ctx.createBufferSource();
  src.buffer = buffers.white;
  const g = ctx.createGain();
  const big = Math.random() < 0.15;
  const amp = (big ? 0.11 : 0.035) * (0.4 + Math.random() * 0.6);
  const dur = (big ? 0.006 : 0.0025) + Math.random() * 0.004;
  src.playbackRate.value = 0.6 + Math.random() * 0.8;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(amp, t + 0.0006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(g).connect(nodes.crackleHp);
  const off = Math.random() * (buffers.white.duration - 0.05);
  src.start(t, off, dur + 0.01);
  src.onended = () => { try { g.disconnect(); } catch { /* */ } };
}

// ---------- Klack ----------
const CLACK = {
  //        Rausch-Band  Q    Rausch-Pegel  Abkling  Puls-Hz  Puls-Pegel  Puls-Abkl.
  insert: { f: 1700, q: 1.2, n: 0.55, nd: 0.045, p: 95, pa: 0.75, pd: 0.12 },
  eject: { f: 2300, q: 1.4, n: 0.45, nd: 0.035, p: 130, pa: 0.45, pd: 0.08 },
  stop: { f: 2000, q: 1.6, n: 0.42, nd: 0.03, p: 115, pa: 0.45, pd: 0.07 },
  key: { f: 3200, q: 2.0, n: 0.16, nd: 0.018, p: 170, pa: 0.12, pd: 0.035 },
};

const CLACK_GAIN = 0.65; // Klacks dezent unter dem Song halten

function click(t, cfg, scale = 1) {
  scale *= CLACK_GAIN;
  // Rausch-Burst
  const src = ctx.createBufferSource();
  src.buffer = buffers.white;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = cfg.f * (0.92 + Math.random() * 0.16);
  bp.Q.value = cfg.q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(cfg.n * scale, t + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, t + cfg.nd);
  src.connect(bp).connect(g).connect(nodes.master);
  src.start(t, Math.random() * 0.5, cfg.nd + 0.02);
  src.onended = () => { try { g.disconnect(); } catch { /* */ } };

  // tiefer Puls (Gehäuse-Resonanz) mit Tonhöhen-Abfall
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(cfg.p * 1.8, t);
  o.frequency.exponentialRampToValueAtTime(cfg.p, t + 0.02);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(cfg.pa * scale, t + 0.002);
  og.gain.exponentialRampToValueAtTime(0.0001, t + cfg.pd);
  o.connect(og).connect(nodes.master);
  o.start(t);
  o.stop(t + cfg.pd + 0.02);
  o.onended = () => { try { og.disconnect(); } catch { /* */ } };
}

function spring(t) {
  // Feder-„Boing“: Dreieck mit schnellem Vibrato, Tonhöhe sackt ab, klingt ~0.4 s aus
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(240, t + 0.35);
  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(34, t);
  lfo.frequency.linearRampToValueAtTime(22, t + 0.35);
  const lfoGain = ctx.createGain();
  lfoGain.gain.setValueAtTime(45, t);
  lfoGain.gain.exponentialRampToValueAtTime(4, t + 0.4);
  lfo.connect(lfoGain).connect(o.frequency);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.09, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  o.connect(lp).connect(g).connect(nodes.master);
  o.start(t);
  lfo.start(t);
  o.stop(t + 0.45);
  lfo.stop(t + 0.45);
  o.onended = () => { try { g.disconnect(); lfoGain.disconnect(); } catch { /* */ } };
}

// ---------- Surren ----------
function startWhirrNodes(dir) {
  const t = ctx.currentTime;
  const base = dir < 0 ? 118 : 148; // rückwärts etwas tiefer
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(1, t + 0.08);
  out.connect(nodes.master);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(500, t);
  lp.frequency.linearRampToValueAtTime(900, t + 0.6);
  lp.Q.value = 2;
  const motorGain = ctx.createGain();
  motorGain.gain.value = 0.05;
  lp.connect(motorGain).connect(out);

  const o1 = ctx.createOscillator();
  o1.type = 'sawtooth';
  const o2 = ctx.createOscillator();
  o2.type = 'triangle';
  for (const [o, mul] of [[o1, 1], [o2, 2.01]]) {
    o.frequency.setValueAtTime(base * 0.4 * mul, t);
    o.frequency.exponentialRampToValueAtTime(base * mul, t + 0.6); // Anlaufen
  }
  // Wobbeln
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.5 + Math.random();
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 2.5;
  lfo.connect(lfoGain);
  lfoGain.connect(o1.frequency);
  lfoGain.connect(o2.frequency);
  const o2g = ctx.createGain();
  o2g.gain.value = 0.5;
  o1.connect(lp);
  o2.connect(o2g).connect(lp);

  // Band-Reibung: gefiltertes Rauschen
  const n = ctx.createBufferSource();
  n.buffer = buffers.white;
  n.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(dir < 0 ? 900 : 1100, t);
  bp.frequency.linearRampToValueAtTime(dir < 0 ? 1500 : 1900, t + 0.6);
  bp.Q.value = 0.8;
  const ng = ctx.createGain();
  ng.gain.value = 0.022;
  n.connect(bp).connect(ng).connect(out);

  o1.start(t); o2.start(t); lfo.start(t); n.start(t, Math.random() * 0.5);
  return { out, sources: [o1, o2, lfo, n], freqs: [o1.frequency, o2.frequency], base };
}

function stopWhirrNodes(w) {
  if (!w) return;
  const t = ctx.currentTime;
  try {
    w.out.gain.cancelScheduledValues(t);
    w.out.gain.setValueAtTime(w.out.gain.value, t);
    w.out.gain.linearRampToValueAtTime(0, t + 0.15);
    for (const f of w.freqs) {
      f.cancelScheduledValues(t);
      f.setValueAtTime(f.value, t);
      f.exponentialRampToValueAtTime(Math.max(20, f.value * 0.55), t + 0.15);
    }
    for (const s of w.sources) s.stop(t + 0.2);
    w.sources[0].onended = () => { try { w.out.disconnect(); } catch { /* */ } };
  } catch { /* */ }
}

// ---------- öffentliche API ----------
export const sfx = {
  /** Bei Nutzergeste aufrufen. Idempotent. Gibt ein Promise<boolean> zurück (läuft der Kontext?). */
  unlock: safe(() => {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return Promise.resolve(false);
      try {
        ctx = new AC({ latencyHint: 'interactive' });
      } catch {
        ctx = new AC();
      }
      build();
    }
    if (!unlockedOnce) {
      unlockedOnce = true;
      // iOS: einmal einen stillen Puffer abspielen, damit der Kontext wirklich frei ist
      try {
        const b = ctx.createBuffer(1, 1, ctx.sampleRate);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
      } catch { /* */ }
    }
    if (ctx.state !== 'running') {
      return ctx.resume().then(() => ctx.state === 'running', () => false);
    }
    return Promise.resolve(true);
  }),

  /** "insert" | "eject" | "stop" | "key" */
  clack: safe((kind = 'key') => {
    if (!ctx || !nodes) return;
    const cfg = CLACK[kind] || CLACK.key;
    const t = ctx.currentTime + 0.005;
    if (kind === 'insert') {
      // erst Kontakt, dann sattes Einrasten
      click(t, CLACK.key, 1.4);
      click(t + 0.055, cfg, 1);
    } else if (kind === 'eject') {
      click(t, cfg, 1);
      spring(t + 0.02);
      click(t + 0.16, CLACK.key, 0.8); // Klappe schlägt an
    } else {
      click(t, cfg, 1);
    }
  }),

  setTapeRunning: safe((on) => {
    on = !!on;
    state.running = on;
    if (!ctx || !nodes) return;
    ramp(nodes.tapeGain.gain, on ? 1 : 0, FADE);
    if (on) scheduleCrackle();
    else setTimeout(() => { if (!state.running) stopCrackle(); }, FADE * 1000 + 20);
  }),

  setNoiseLevel: safe((v) => {
    const n = Number(v);
    state.level = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : state.level;
    if (!ctx || !nodes) return;
    ramp(nodes.noiseGain.gain, levelGain(), 0.08);
  }),

  setNoiseEnabled: safe((on) => {
    state.enabled = !!on;
    if (!ctx || !nodes) return;
    ramp(nodes.noiseGain.gain, levelGain(), 0.08);
  }),

  /** dir: 1 = vor, -1 = zurück */
  startWhirr: safe((dir = 1) => {
    if (!ctx || !nodes) return;
    const d = dir < 0 ? -1 : 1;
    if (whirr && whirr.dir === d) return;
    if (whirr) stopWhirrNodes(whirr);
    whirr = startWhirrNodes(d);
    whirr.dir = d;
  }),

  stopWhirr: safe(() => {
    if (!ctx || !nodes || !whirr) return;
    stopWhirrNodes(whirr);
    whirr = null;
  }),

  get context() {
    return ctx;
  },

  /** Nur für Tests/Vorschau: aktueller Pegel am Ausgang in dBFS (RMS). */
  measureDb() {
    try {
      if (!nodes) return -Infinity;
      const a = new Float32Array(nodes.analyser.fftSize);
      nodes.analyser.getFloatTimeDomainData(a);
      let s = 0;
      for (let i = 0; i < a.length; i++) s += a[i] * a[i];
      const rms = Math.sqrt(s / a.length);
      return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
    } catch {
      return -Infinity;
    }
  },

  /** Nur für Tests: interner Zustand */
  get _state() {
    return { ...state, whirring: !!whirr, crackling: !!crackleTimer };
  },
};

export default sfx;
