// Gemütliches WG-Zimmer am Abend: Rückwand mit Tapete, Holzboden, Kassettenregal links,
// Schreibtisch mit Lampe und Pflanze in der Mitte, Pinnwand mit Polaroids rechts (Studio),
// Lichterkette, Neon-Schild „Lisas Mixtape“. Kamera schaut immer frontal aus +z.
// Runde 2: Mit design.stil.raum = 'grunge' (Lisa-Design) wird daraus ein 90er-Zimmer am Abend:
// ockerfarbene Retro-Tapete, warmes Holz, goldenes Licht, Bandposter (siehe grunge.js).
// Runde 3: eigene Fotos/Poster aus bilder/ (npm run bilder) hängen auf Pinnwand und Wand.
// Aufbau, Koordinaten und Kamera bleiben in beiden Designs exakt gleich.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { design, farben, text } from '../design.js';
import { createAbend } from './abend.js';
import * as GR from './grunge.js';

// ---------- Weltkoordinaten der Stationen ----------
const WALL_Z = -1.5;
const SHELF_X = -5.5;
const SHELF_TOP = 12.6;
const DESK = { x: 3.1, top: 7.4, w: 7.8, z0: WALL_Z, z1: 2.9 };
const RECORDER_POS = new THREE.Vector3(2.5, DESK.top, -0.6);
const STACK_POS = new THREE.Vector3(5.15, DESK.top, -0.25);
const STUDIO_POS = new THREE.Vector3(10.6, 9.4, 0.4);
const PINBOARD = { x: 10.6, y: 9.4, w: 5.4, h: 3.5 };

const SHELF_P = 0.95, SHELF_T = 0.07, SHELF_COL = 1.2, SHELF_DEPTH = 0.58, SHELF_TILT = -0.1;

// Stil des Designs: 'grunge' = Lisas 90er-Zimmer, sonst Emilias Original-Look
const GRUNGE = design.stil?.raum === 'grunge';

// Farben & Texte kommen aus dem aktiven Design (designs/<name>/design.json), sonst diese Standards.
const PAL = farben('raum', GRUNGE ? {
  bg: '#4a321f', pink: '#c24e2c', cyan: '#4f8a80', yellow: '#dba531',
  rose: '#b5694a', mint: '#8a9460', lav: '#8a7a6a', peach: '#d08a52', cream: '#e6d3a8',
  wood: '#b98452', woodDark: '#865a38', ink: '#2a211c',
} : {
  bg: '#2a1838', pink: '#ff4fa3', cyan: '#3ff0ff', yellow: '#fff36b',
  rose: '#f6bdd3', mint: '#a6efd6', lav: '#cbb8ff', peach: '#ffc6a5', cream: '#fff1de',
  wood: '#d9a777', woodDark: '#a8714a', ink: '#3a2550',
});
// Nur Grunge: Wandfarbe, Licht, Neon, Möbel-Details (alles per design.json überschreibbar)
const WAND = farben('wand', { grund: '#e2ca98', hell: 'rgba(255,240,200,0.16)', dunkel: 'rgba(140,90,30,0.12)', muster: '#c99c58', seiten: '#d8c4a4', schein: 0.3 });
// Mischung „negativ multiplizieren“: viele Scheine übereinander werden heller, laufen aber nicht zu grellem Gelb über
const WEICH = {
  transparent: true, depthWrite: false, // Helligkeit steckt in der Farbe (Textur läuft nach Schwarz aus), nicht in der Deckkraft
  blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
};
/** Farbe des Lichterketten- und Kerzenscheins, schon mit seiner Stärke verrechnet. */
const scheinFarbe = () => new THREE.Color(LICHT.schein ?? '#ffb02a').multiplyScalar(LICHT.scheinStaerke ?? 0.9);
const ABEND = farben('abend', { sonne: '#ffb273', sonneStaerke: 1.7, dunst: '#ff9a45', dunstStaerke: 0.13, ecken: 0.55, staub: 130 });
const LICHT = farben('licht', GRUNGE ? {
  himmel: '#fff0dc', boden: '#7a5636', staerke: 1.95, sonne: '#ffe6c6', sonneStaerke: 0.8,
  lampe: '#ffbf78', ecke: '#ffc080', eckeStaerke: 9, studio: '#fff0dc',
  lichterkette: ['#ffd27a', '#ffc46a', '#ffe0a0', '#ffcc80', '#ffb860'],
} : {
  himmel: '#ffdcc8', boden: '#3a2448', staerke: 1.0, sonne: '#ffd9b8', sonneStaerke: 0.75,
  lampe: '#ffc27a', ecke: '#ff5fb0', eckeStaerke: 18, studio: '#ffeef6',
  lichterkette: ['#ffd27a', '#ff6fb5', '#ffd27a', '#5ff3ff', '#ffd27a', '#fff36b', '#ffd27a', '#9dffc8'],
});
const NEON_FARBEN = farben('neon', { a: '#ff4a32', aKern: '#ffe0d0', b: '#ffae3a', bKern: '#fff0c8', brett: '#2a1c15' });
const MOEBEL = farben('moebel', {
  metall: '#7a5a3c', schubladen: ['#c2602e', '#d6a03a', '#7d8248', '#dcc79a'], griffe: '#c9a050',
  topf: '#b8623a', topfRand: '#cc7a4e', blaetter: ['#6f8f4a', '#5a7d42', '#8aa55a'], lampe: '#8a4a26', schirm: '#d9772e',
  kommode: '#a06a3c', kommodeFronten: ['#b87f4a', '#c48b54', '#b87f4a'], kerze: '#f0e4c8', teller: '#7a5a3c', becher: '#7d8248',
  regalRueckwand: '#987350', regalKanten: ['#865a38', '#865a38'], tischKante: '#8f5c34', kratzer: ['#9a673a', '#a87242'],
  bodenTon: '#f4e2c8', kabel: '#5a4630', lava: '#ff8a34',
  teppich: ['#b8522a', '#e2cda0', '#d29a34', '#7a4a2c', '#7d8248', '#e2cda0', '#c87038'],
});
const BANDS = Array.isArray(design.stil?.bandPoster) ? design.stil.bandPoster.slice(0, 8) : [];
const TAPETE = farben('tapete', {
  grund: '#a77896', streifenHell: '#ad7f9c', streifenDunkel: '#a17290',
  herzen: 'rgba(255,214,226,0.45)', sterne: 'rgba(255,236,190,0.5)',
});
const NEON_OBEN = text('neonOben', 'Lisas');
const NEON_UNTEN = text('neonUnten', 'Mixtape');
const EIGENE_TITEL = text('eigenePolaroids', []); // optionale Beschriftung der eigenen Polaroids
const POSTER = text('poster', ['PLAY', 'IT LOUD', 'rewind · repeat']);
const POLAROIDS = text('polaroids', ['Sommer', 'Konzert!', 'xoxo', 'Sternchen', 'Mixtapes', 'Weihnachten']);
const ZETTEL = text('zettel', [['Mixtape', 'für Lisa'], ['lauter', 'drehen!!']]);

// ---------- kleine Helfer ----------
function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tex(canvas, repeat) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function rr(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
}

function heart(ctx, x, y, s) {
  ctx.moveTo(x, y + 0.35 * s);
  ctx.bezierCurveTo(x - 0.6 * s, y - 0.05 * s, x - 0.5 * s, y - 0.6 * s, x, y - 0.3 * s);
  ctx.bezierCurveTo(x + 0.5 * s, y - 0.6 * s, x + 0.6 * s, y - 0.05 * s, x, y + 0.35 * s);
}

function star(ctx, x, y, R, r, n = 5) {
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
}

/** Geometrie mit Vertex-Farbe versehen (für zusammengeführte Deko-Meshes = wenige Draw Calls). */
function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

class PropBatch {
  constructor() { this.geos = []; }
  add(geo, color, x = 0, y = 0, z = 0, rot = null) {
    if (rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(rot));
    geo.translate(x, y, z);
    this.geos.push(colored(geo, color));
    return this;
  }
  box(w, h, d, color, x, y, z, rot) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rot); }
  build(material) {
    const g = mergeGeometries(this.geos);
    this.geos.forEach((x) => x.dispose());
    this.geos = [];
    return new THREE.Mesh(g, material);
  }
}

// ---------- Canvas-Texturen ----------
function drawWallpaper() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = TAPETE.grund; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? TAPETE.streifenHell : TAPETE.streifenDunkel;
    ctx.fillRect(i * 64, 0, 64, S);
  }
  ctx.fillStyle = 'rgba(255,230,240,0.12)';
  for (let i = 0; i < 8; i++) ctx.fillRect(i * 64 + 30, 0, 4, S);
  // Motive: Sterne und Herzen, versetzt
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 128 + (row % 2 ? 64 : 0) + 32, y = row * 128 + 40;
      ctx.beginPath();
      if ((row + col) % 2) { heart(ctx, x, y, 26); ctx.fillStyle = TAPETE.herzen; }
      else { star(ctx, x, y, 13, 5.5); ctx.fillStyle = TAPETE.sterne; }
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(x + 46, y + 52, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  return c;
}

function drawFloor() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const r = rand(7);
  const rows = 8, ph = S / rows;
  for (let i = 0; i < rows; i++) {
    const off = (i % 2) * 180 + r() * 60;
    for (let x = -off; x < S; x += 360) {
      const l = 0.42 + r() * 0.1;
      ctx.fillStyle = `hsl(${24 + r() * 6}, ${38 + r() * 10}%, ${l * 100}%)`;
      ctx.fillRect(x, i * ph, 360, ph);
      ctx.strokeStyle = 'rgba(60,30,20,0.18)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 5; k++) {
        const y = i * ph + 6 + r() * (ph - 12);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 120, y + r() * 6 - 3, x + 240, y + r() * 6 - 3, x + 360, y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(40,20,10,0.55)'; ctx.fillRect(x, i * ph, 3, ph);
    }
    ctx.fillStyle = 'rgba(40,20,10,0.5)'; ctx.fillRect(0, i * ph, S, 3);
  }
  return c;
}

function drawRug() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const cols = ['#ffb3d4', '#fff1de', '#cbb8ff', '#fff1de', '#a6efd6', '#fff1de', '#ffc6a5'];
  cols.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 4 - i * 34, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#ff8cc6';
  ctx.beginPath(); heart(ctx, S / 2, S / 2 + 8, 70); ctx.fill();
  return c;
}

function drawGlow() {
  const S = 64, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.15, 'rgba(255,255,255,0.5)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return c;
}

function drawBlob(alpha = 0.55, color = '20,5,30') {
  const S = 128, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0, `rgba(${color},${alpha})`); g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return c;
}

function drawNeonSign(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const glowText = (text, font, x, y, color, core) => {
    ctx.font = font;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    for (const b of [48, 26, 12]) { ctx.shadowBlur = b; ctx.fillStyle = color; ctx.fillText(text, x, y); }
    ctx.shadowBlur = 6; ctx.fillStyle = core; ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
  };
  // Wörter messen und gemeinsam zentrieren
  let k = 1;
  const fL = (k) => `400 ${Math.round(h * 0.5 * k)}px "Permanent Marker", cursive`;
  const fM = (k) => `600 ${Math.round(h * 0.44 * k)}px "Fredoka", sans-serif`;
  const widths = (k) => { ctx.font = fL(k); const a = ctx.measureText(NEON_OBEN).width; ctx.font = fM(k); const b = ctx.measureText(NEON_UNTEN).width; return [a, b]; };
  let [wl, wm] = widths(k);
  const gap = h * 0.12;
  const maxW = w * 0.8;
  if (wl + wm + gap > maxW) { k = maxW / (wl + wm + gap); [wl, wm] = widths(k); }
  const x0 = (w - (wl + wm + gap)) / 2 - w * 0.03;
  glowText(NEON_OBEN, fL(k), x0 + wl / 2, h * 0.47, PAL.pink, '#ffd6ec');
  glowText(NEON_UNTEN, fM(k), x0 + wl + gap + wm / 2, h * 0.5, PAL.cyan, '#e6feff');
  const heartX = Math.min(w * 0.95, x0 + wl + gap + wm + h * 0.16);
  // Herz + Unterstrich
  ctx.shadowColor = PAL.pink;
  for (const b of [30, 10]) {
    ctx.shadowBlur = b; ctx.fillStyle = PAL.pink;
    ctx.beginPath(); heart(ctx, heartX, h * 0.3, h * 0.26); ctx.fill();
  }
  ctx.shadowColor = PAL.yellow; ctx.lineCap = 'round';
  for (const b of [26, 8]) {
    ctx.shadowBlur = b; ctx.strokeStyle = b > 10 ? PAL.yellow : '#fffbd0'; ctx.lineWidth = 7;
    const zx0 = x0 + wl + gap, zw = wm / 12;
    ctx.beginPath(); ctx.moveTo(zx0, h * 0.84);
    for (let i = 0; i <= 12; i++) ctx.lineTo(zx0 + i * zw, h * (0.84 + (i % 2 ? -0.035 : 0.035)));
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

function drawPosterSynth(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, '#2b1350'); g.addColorStop(0.6, '#c2479a'); g.addColorStop(1, '#ffad7a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Sonne mit Streifen
  const cx = w / 2, cy = h * 0.5, R = w * 0.3;
  const sg = ctx.createLinearGradient(0, cy - R, 0, cy + R);
  sg.addColorStop(0, '#fff36b'); sg.addColorStop(1, '#ff4fa3');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c2479a';
  for (let i = 0; i < 5; i++) ctx.fillRect(cx - R, cy + i * R * 0.17, 2 * R, R * 0.04 + i * 3);
  // Gitter-Boden
  ctx.fillStyle = '#1d0e36'; ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.strokeStyle = PAL.cyan; ctx.lineWidth = 2; ctx.shadowColor = PAL.cyan; ctx.shadowBlur = 6;
  for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 8, h * 0.62); ctx.lineTo(cx + i * 70, h); ctx.stroke(); }
  for (let i = 0; i < 7; i++) { const y = h * 0.62 + Math.pow(i / 6, 1.8) * h * 0.38; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.shadowBlur = 0;
  // Sterne
  const r = rand(3);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 40; i++) { ctx.globalAlpha = 0.4 + r() * 0.6; ctx.fillRect(r() * w, r() * h * 0.35, 2, 2); }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(w * 0.15)}px "Fredoka", sans-serif`;
  ctx.lineWidth = 8; ctx.strokeStyle = '#2b1350'; ctx.lineJoin = 'round';
  ctx.strokeText('SUMMER', cx, h * 0.15); ctx.fillStyle = '#fff36b'; ctx.fillText('SUMMER', cx, h * 0.15);
  ctx.font = `400 ${Math.round(w * 0.13)}px "Permanent Marker", cursive`;
  ctx.fillStyle = PAL.cyan; ctx.fillText('nights', cx, h * 0.26);
  // weißer Rand
  ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 14; ctx.strokeRect(0, 0, w, h);
}

function drawPosterLoud(ctx, w, h) {
  ctx.fillStyle = '#a6efd6'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8fe3c8';
  for (let i = -h; i < w + h; i += 28) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 14, 0); ctx.lineTo(i + 14 - h, h); ctx.lineTo(i - h, h); ctx.fill(); }
  ctx.fillStyle = '#ff4fa3';
  ctx.beginPath(); heart(ctx, w / 2, h * 0.47, w * 0.85); ctx.fill();
  ctx.strokeStyle = '#3a2550'; ctx.lineWidth = 6; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6ea';
  ctx.font = `700 ${Math.round(w * 0.16)}px "Fredoka", sans-serif`;
  ctx.fillText(POSTER[0] ?? '', w / 2, h * 0.4);
  ctx.fillText(POSTER[1] ?? '', w / 2, h * 0.53);
  ctx.fillStyle = '#3a2550';
  ctx.font = `400 ${Math.round(w * 0.1)}px "Permanent Marker", cursive`;
  ctx.fillText(POSTER[2] ?? '', w / 2, h * 0.88);
  ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 12; ctx.strokeRect(0, 0, w, h);
}

function drawPolaroid(ctx, x, y, w, rot, pic, caption, pinColor) {
  const h = w * 1.18, pw = w * 0.86;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(40,15,10,0.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#fffaf2'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.beginPath(); ctx.rect(-pw / 2, -h / 2 + w * 0.07, pw, pw); ctx.clip();
  ctx.translate(-pw / 2, -h / 2 + w * 0.07);
  pic(ctx, pw, pw);
  ctx.restore();
  ctx.fillStyle = '#3a2a6a';
  ctx.font = `400 ${Math.round(w * 0.13)}px "Permanent Marker", cursive`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(caption, 0, h / 2 - w * 0.12);
  // Pin
  if (pinColor) {
    const g = ctx.createRadialGradient(-3, -h / 2 + 8 - 3, 1, 0, -h / 2 + 8, 11);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, pinColor); g.addColorStop(1, pinColor);
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -h / 2 + 8, 11, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

const PICS = {
  sunset(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ff8fc8'); g.addColorStop(0.55, '#ffcf8a'); g.addColorStop(0.56, '#6a4a9a'); g.addColorStop(1, '#3a2a6a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff36b'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.55, w * 0.22, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,180,0.7)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(w * (0.3 + i * 0.03), h * (0.62 + i * 0.07)); ctx.lineTo(w * (0.7 - i * 0.03), h * (0.62 + i * 0.07)); ctx.stroke(); }
    ctx.fillStyle = '#2b1a40';
    ctx.fillRect(w * 0.12, h * 0.2, 5, h * 0.36);
    ctx.beginPath(); ctx.ellipse(w * 0.12, h * 0.2, w * 0.14, h * 0.04, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.14, h * 0.2, w * 0.12, h * 0.035, 0.6, 0, Math.PI * 2); ctx.fill();
  },
  heart(ctx, w, h) {
    ctx.fillStyle = '#a6efd6'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff4fa3'; ctx.beginPath(); heart(ctx, w / 2, h * 0.52, w * 0.9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(w * 0.34, h * 0.38, w * 0.06, w * 0.1, -0.6, 0, Math.PI * 2); ctx.fill();
  },
  night(ctx, w, h) {
    ctx.fillStyle = '#1e1a4a'; ctx.fillRect(0, 0, w, h);
    const r = rand(11);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 30; i++) { ctx.globalAlpha = 0.5 + r() * 0.5; ctx.beginPath(); ctx.arc(r() * w, r() * h, r() * 2 + 0.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff2a0'; ctx.beginPath(); ctx.arc(w * 0.66, h * 0.36, w * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1a4a'; ctx.beginPath(); ctx.arc(w * 0.74, h * 0.3, w * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d2860'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.8); ctx.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.82); ctx.lineTo(w, h); ctx.fill();
  },
  tapes(ctx, w, h) {
    ctx.fillStyle = '#cbb8ff'; ctx.fillRect(0, 0, w, h);
    const cols = ['#ff8cc6', '#fff36b', '#3ff0ff'];
    cols.forEach((c, i) => {
      ctx.save(); ctx.translate(w * (0.3 + i * 0.2), h * (0.35 + i * 0.15)); ctx.rotate(-0.3 + i * 0.25);
      ctx.fillStyle = c; ctx.beginPath(); rr(ctx, -w * 0.22, -h * 0.14, w * 0.44, h * 0.28, 6); ctx.fill();
      ctx.fillStyle = '#fff6e0'; ctx.fillRect(-w * 0.17, -h * 0.1, w * 0.34, h * 0.12);
      ctx.fillStyle = '#3a2550'; ctx.beginPath(); ctx.arc(-w * 0.08, -h * 0.04, 4, 0, Math.PI * 2); ctx.arc(w * 0.08, -h * 0.04, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  },
  xmas(ctx, w, h) {
    ctx.fillStyle = '#25384a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#38c47c';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(w / 2, h * (0.12 + i * 0.18)); ctx.lineTo(w * (0.22 - i * 0.04), h * (0.42 + i * 0.18)); ctx.lineTo(w * (0.78 + i * 0.04), h * (0.42 + i * 0.18)); ctx.fill(); }
    ctx.fillStyle = '#8a5a3a'; ctx.fillRect(w * 0.45, h * 0.78, w * 0.1, h * 0.12);
    ctx.fillStyle = '#fff36b'; ctx.beginPath(); star(ctx, w / 2, h * 0.12, 9, 4); ctx.fill();
    const cols = ['#ff4fa3', '#3ff0ff', '#fff36b'];
    const r = rand(5);
    for (let i = 0; i < 12; i++) { ctx.fillStyle = cols[i % 3]; ctx.beginPath(); ctx.arc(w * (0.32 + r() * 0.36), h * (0.3 + r() * 0.45), 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 25; i++) { ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(r() * w, r() * h, 1.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  },
  concert(ctx, w, h) {
    ctx.fillStyle = '#2a1238'; ctx.fillRect(0, 0, w, h);
    const beams = [['rgba(255,79,163,0.55)', 0.2], ['rgba(63,240,255,0.5)', 0.5], ['rgba(255,243,107,0.45)', 0.8]];
    for (const [c, x] of beams) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(w * x, 0); ctx.lineTo(w * (x - 0.25), h * 0.8); ctx.lineTo(w * (x + 0.25), h * 0.8); ctx.fill(); }
    ctx.fillStyle = '#120818';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(w * (0.05 + i * 0.115), h * 0.86, w * 0.07, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    ctx.fillStyle = '#120818';
    ctx.beginPath(); ctx.moveTo(w * 0.32, h * 0.6); ctx.lineTo(w * 0.36, h * 0.35); ctx.lineTo(w * 0.4, h * 0.6); ctx.fill();
  },
};

function drawPinboard(ctx, w, h) {
  // Kork
  ctx.fillStyle = '#c98f5c'; ctx.fillRect(0, 0, w, h);
  const r = rand(21);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(120,70,30,0.35)' : 'rgba(240,200,150,0.35)';
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
  }
  const s = w / 1024;
  // Wimpelkette oben
  const flags = [PAL.pink, PAL.yellow, PAL.cyan, PAL.mint, PAL.lav, PAL.peach];
  ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(20 * s, 30 * s); ctx.quadraticCurveTo(w / 2, 90 * s, w - 20 * s, 30 * s); ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const t = (i + 0.5) / 14;
    const x = 20 * s + t * (w - 40 * s);
    const y = 30 * s + 4 * t * (1 - t) * 30 * s;
    ctx.fillStyle = flags[i % flags.length];
    ctx.beginPath(); ctx.moveTo(x - 24 * s, y); ctx.lineTo(x + 24 * s, y); ctx.lineTo(x, y + 44 * s); ctx.fill();
  }
  // Polaroids rund um die Mitte (die Kassette schwebt mittig davor)
  drawPolaroid(ctx, 120 * s, 230 * s, 170 * s, -0.12, PICS.sunset, POLAROIDS[0] ?? '', PAL.pink);
  drawPolaroid(ctx, 150 * s, 500 * s, 160 * s, 0.1, PICS.concert, POLAROIDS[1] ?? '', PAL.cyan);
  drawPolaroid(ctx, 330 * s, 160 * s, 150 * s, 0.08, PICS.heart, POLAROIDS[2] ?? '', PAL.yellow);
  drawPolaroid(ctx, 880 * s, 220 * s, 170 * s, 0.14, PICS.night, POLAROIDS[3] ?? '', PAL.yellow);
  drawPolaroid(ctx, 700 * s, 150 * s, 140 * s, -0.1, PICS.tapes, POLAROIDS[4] ?? '', PAL.pink);
  drawPolaroid(ctx, 890 * s, 500 * s, 165 * s, -0.09, PICS.xmas, POLAROIDS[5] ?? '', PAL.cyan);
  // Zettel
  const note = (x, y, rot, col, lines, size) => {
    ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(rot);
    ctx.shadowColor = 'rgba(40,15,10,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
    ctx.fillStyle = col; ctx.fillRect(-80 * s, -70 * s, 160 * s, 140 * s);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-30 * s, -80 * s, 60 * s, 20 * s); // Klebeband
    ctx.fillStyle = '#3a2a6a';
    ctx.font = `400 ${Math.round(size * s)}px "Permanent Marker", cursive`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.15 * s));
    ctx.restore();
  };
  note(345, 560, 0.07, '#fff59a', ZETTEL[0] || [], 34);
  note(690, 575, -0.06, '#ffc2e0', ZETTEL[1] || [], 34);
  // Ticket
  ctx.save(); ctx.translate(520 * s, 640 * s); ctx.rotate(0.03);
  ctx.fillStyle = '#9ff7ff'; ctx.fillRect(-90 * s, -26 * s, 180 * s, 52 * s);
  ctx.fillStyle = '#2a6f78'; ctx.font = `700 ${Math.round(22 * s)}px "Fredoka", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ADMIT ONE · REIHE 7', 0, 2 * s);
  ctx.restore();
  // Herz-Sticker verteilt
  for (const [x, y, c] of [[250, 360, PAL.pink], [790, 380, PAL.cyan], [520, 70, PAL.yellow], [60, 640, PAL.lav]]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); heart(ctx, x * s, y * s, 46 * s); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); heart(ctx, x * s, y * s, 36 * s); ctx.fill();
  }
  // Rahmen-Schatten innen
  const v = ctx.createLinearGradient(0, 0, 0, 30 * s);
  v.addColorStop(0, 'rgba(50,20,10,0.45)'); v.addColorStop(1, 'rgba(50,20,10,0)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, 30 * s);
}

// ---------- Raum ----------
class Room {
  constructor(scene) {
    this.scene = scene;
    const root = this.root = new THREE.Group();
    root.name = 'room';
    scene.add(root);
    scene.background = new THREE.Color(PAL.bg);
    scene.fog = new THREE.Fog(PAL.bg, 24, 60);

    this._time = 0;
    this._redrawers = [];

    // Gemeinsame Materialien
    this.propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.blobTex = tex(GRUNGE ? drawBlob(0.5, '50,24,8') : drawBlob());

    this._buildLights();
    this._buildShell();
    this._buildDesk();
    this._buildWallDeco();
    this._buildStudio();
    this._buildFairyLights();
    this._buildShelf();

    this.views = {
      shelf: { target: new THREE.Vector3() },
      desk: { target: new THREE.Vector3(RECORDER_POS.x, DESK.top + 1.25, RECORDER_POS.z + 0.45), targetWide: new THREE.Vector3((RECORDER_POS.x + STACK_POS.x) / 2 + 0.2, DESK.top + 1.25, RECORDER_POS.z + 0.45) },
      studio: { target: STUDIO_POS.clone() },
    };
    this.shelf.build(1, 3);

    // Schriften nachladen → Canvas-Texturen neu zeichnen
    if (document.fonts) {
      const schriften = ['400 64px "Permanent Marker"', '600 32px "Fredoka"', '700 32px "Fredoka"'];
      if (GRUNGE) schriften.push('700 32px "Stardos Stencil"', '400 32px "Special Elite"', '400 32px "Rock Salt"');
      Promise.all(schriften.map((f) => document.fonts.load(f).catch(() => null)))
        .then(() => this._redrawers.forEach((fn) => fn()));
    }
    if (GRUNGE) this._ladeEigeneBilder(); // läuft nebenher, hält den Start nicht auf
  }

  _canvasPlane(w, h, cw, ch, draw, opts = {}) {
    const c = makeCanvas(cw, ch);
    const t = tex(c);
    const redraw = () => { draw(c.getContext('2d'), cw, ch); t.needsUpdate = true; };
    redraw();
    this._redrawers.push(redraw);
    const mat = opts.basic
      ? new THREE.MeshBasicMaterial({ map: t, transparent: !!opts.transparent, depthWrite: !opts.transparent, toneMapped: false })
      : new THREE.MeshStandardMaterial({ map: t, roughness: opts.roughness ?? 0.8, transparent: !!opts.transparent, alphaTest: opts.alphaTest ?? 0 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.userData.redraw = redraw;
    return mesh;
  }

  /** Mesh aus _canvasPlane ganz entfernen (Grafikspeicher freigeben, nicht mehr neu zeichnen). */
  _entferne(mesh) {
    mesh.removeFromParent();
    this._redrawers = this._redrawers.filter((fn) => fn !== mesh.userData.redraw);
    mesh.material.map?.dispose(); mesh.material.dispose(); mesh.geometry.dispose();
  }

  _buildLights() {
    const r = this.root;
    this.hemi = new THREE.HemisphereLight(LICHT.himmel, LICHT.boden, LICHT.staerke);
    r.add(this.hemi);
    const dir = new THREE.DirectionalLight(LICHT.sonne, LICHT.sonneStaerke);
    dir.position.set(2, 16, 20);
    dir.target.position.set(2, 8, -1);
    // Stärke 0 = Lampe ganz weglassen (jede Lampe kostet Rechenzeit pro Bildpunkt)
    if (LICHT.sonneStaerke > 0) r.add(dir, dir.target);
    this.lampLight = new THREE.PointLight(LICHT.lampe, GRUNGE ? 5 : 9, 12, 1.6);
    r.add(this.lampLight);
    this.pinkLight = new THREE.PointLight(LICHT.ecke, LICHT.eckeStaerke, 16, 1.6);
    this.pinkLight.position.set(-4.5, 13.2, 2.2);
    // weiches, fast neutrales Licht fürs Studio (Farben beim Gestalten gut erkennbar)
    this.studioLight = new THREE.PointLight(LICHT.studio, GRUNGE ? 7 : 10, 11, 1.4);
    this.studioLight.position.set(STUDIO_POS.x + 0.8, STUDIO_POS.y + 2.2, STUDIO_POS.z + 3.0);
    r.add(this.pinkLight, this.studioLight);
    if (GRUNGE) this.abend = createAbend(r, ABEND);
  }

  _buildShell() {
    const r = this.root;
    // Rückwand
    const wallTex = GRUNGE ? tex(GR.drawWall(WAND), [10, 11.33]) : tex(drawWallpaper(), [10, 11.33]);
    const wallMat = new THREE.MeshLambertMaterial({ map: wallTex, vertexColors: GRUNGE });
    const wallGeo = GRUNGE ? this._wandSchein(new THREE.PlaneGeometry(30, 34, 60, 68)) : new THREE.PlaneGeometry(30, 34);
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(1.5, 17, WALL_Z);
    r.add(wall);
    // Seitenwände (nur angedeutet)
    const sideTex = wallTex.clone();
    sideTex.repeat.set(7, 7.5);
    const sideMat = new THREE.MeshLambertMaterial({ map: sideTex, color: GRUNGE ? WAND.seiten : '#d8c0d8' });
    const left = new THREE.Mesh(new THREE.PlaneGeometry(20, 22), sideMat);
    left.rotation.y = Math.PI / 2; left.position.set(-13.5, 11, WALL_Z + 10);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(20, 22), sideMat);
    right.rotation.y = -Math.PI / 2; right.position.set(16.5, 11, WALL_Z + 10);
    r.add(left, right);
    // Boden
    const floorTex = tex(GRUNGE ? GR.drawFloor() : drawFloor(), [5, 3.4]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshLambertMaterial({ map: floorTex, color: GRUNGE ? MOEBEL.bodenTon : '#e8d0c0' }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(1.5, 0, WALL_Z + 10);
    r.add(floor);
    // Teppich
    const rug = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshLambertMaterial({ map: tex(GRUNGE ? GR.drawRug(MOEBEL.teppich) : drawRug()) }));
    rug.rotation.x = -Math.PI / 2;
    rug.scale.set(1.25, 1, 1);
    rug.position.set(2.0, 0.015, 5.2);
    r.add(rug);
    // Fußleiste
    const b = new PropBatch();
    b.box(30, 0.7, 0.12, PAL.cream, 1.5, 0.35, WALL_Z + 0.06);
    r.add(b.build(this.propMat));
  }

  /**
   * Nur Grunge: Lichtschein der Lichterkette und der Lampe auf die Wand „malen“ (Farbe pro Eckpunkt).
   * Kostet keine zusätzliche Lichtquelle und keine Überblendung – gut für die Bildrate auf dem Handy.
   */
  _wandSchein(geo) {
    const p = geo.attributes.position, arr = new Float32Array(p.count * 3), r = rand(8);
    const hof = (x, y, cx, cy, rad) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (rad * rad));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + 1.5, y = p.getY(i) + 17;
      const kette = Math.exp(-(((y - 13.7) / 1.5) ** 2)); // waagerechtes Band hinter der Lichterkette
      const warm = WAND.schein * (kette + 0.35 * hof(x, y, 5.6, 9.4, 2.4));
      const unten = 0.72 + 0.28 * Math.min(1, Math.max(0, y / 8)); // zum Boden hin etwas dunkler
      const fleck = 1 + (r() - 0.5) * 0.05;
      const k = unten * fleck;
      arr[i * 3] = k + warm; arr[i * 3 + 1] = k + warm * 0.82; arr[i * 3 + 2] = k + warm * 0.45;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }

  _buildDesk() {
    const g = this.deskGroup = new THREE.Group();
    g.name = 'desk';
    this.root.add(g);
    const b = new PropBatch();
    const d = DESK, zc = (d.z0 + d.z1) / 2, depth = d.z1 - d.z0;
    const x0 = d.x - d.w / 2, x1 = d.x + d.w / 2;
    // Tischplatte (Holz) + Kante
    b.box(d.w, 0.26, depth, PAL.wood, d.x, d.top - 0.13, zc);
    b.box(d.w + 0.04, 0.08, 0.06, GRUNGE ? MOEBEL.tischKante : '#c48f60', d.x, d.top - 0.2, d.z1 + 0.01);
    if (GRUNGE) {
      // abgenutzte Kanten + Kratzer auf der Platte (dunkle Streifen)
      b.box(d.w - 0.4, 0.005, 0.04, MOEBEL.kratzer[0], d.x - 0.3, d.top + 0.002, 1.1);
      b.box(1.6, 0.005, 0.03, MOEBEL.kratzer[1], d.x + 1.8, d.top + 0.002, 2.2);
    }
    // Beine links (Grunge: Metall)
    const legCol = GRUNGE ? MOEBEL.metall : PAL.cream;
    for (const z of [d.z0 + 0.35, d.z1 - 0.35]) b.box(0.32, d.top - 0.26, 0.32, legCol, x0 + 0.4, (d.top - 0.26) / 2, z);
    b.box(0.22, 0.22, depth - 0.8, legCol, x0 + 0.4, 1.2, zc);
    // Schubladen-Block rechts
    const bw = 2.6, bx = x1 - bw / 2 - 0.15;
    b.box(bw, d.top - 0.26, depth - 0.3, GRUNGE ? MOEBEL.metall : PAL.cream, bx, (d.top - 0.26) / 2, zc - 0.1);
    const fronts = GRUNGE ? MOEBEL.schubladen : ['#ffc6a5', '#f6bdd3', '#cbb8ff', '#a6efd6'];
    const fh = (d.top - 0.26 - 0.5) / 4;
    fronts.forEach((c, i) => {
      const y = 0.3 + fh * (i + 0.5);
      b.box(bw - 0.3, fh - 0.14, 0.08, c, bx, y, d.z1 - 0.38);
      if (GRUNGE) b.box(0.7, 0.1, 0.08, MOEBEL.griffe, bx, y + fh * 0.18, d.z1 - 0.3); // Griffleiste aus Messing
      else b.add(new THREE.SphereGeometry(0.13, 12, 8), PAL.cream, bx, y, d.z1 - 0.3);
    });
    // Pflanze links
    const px = x0 + 0.9, pz = -0.75, py = d.top;
    b.add(new THREE.CylinderGeometry(0.48, 0.36, 0.85, 18), GRUNGE ? MOEBEL.topf : '#ff9e9e', px, py + 0.425, pz);
    b.add(new THREE.CylinderGeometry(0.53, 0.53, 0.16, 18), GRUNGE ? MOEBEL.topfRand : '#ffb3b3', px, py + 0.8, pz);
    b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), '#5a3a2a', px, py + 0.875, pz); // knapp über dem Topfrand, sonst flackern die Flächen
    const r = rand(4);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4;
      const tilt = 0.35 + r() * 0.5;
      const len = 0.75 + r() * 0.45;
      const leaf = new THREE.SphereGeometry(1, 8, 6);
      leaf.scale(0.28, len / 2, 0.05);
      leaf.translate(0, len / 2, 0);
      leaf.rotateX(tilt);
      leaf.rotateY(a);
      const leafCols = GRUNGE ? MOEBEL.blaetter : ['#5fd08f', '#3fae74', '#7fe0a4'];
      b.add(leaf, leafCols[i % 3], px, py + 0.85, pz);
    }
    // Becher mit Stiften
    const mx = x1 - 1.0, mz = 1.6;
    b.add(new THREE.CylinderGeometry(0.28, 0.25, 0.62, 16), GRUNGE ? MOEBEL.becher : PAL.lav, mx, d.top + 0.31, mz);
    (GRUNGE ? [['#d4a531', -0.08, 0.15], ['#b3392f', 0.08, -0.1], ['#e6dcc6', 0.0, 0.25]] : [['#fff36b', -0.08, 0.15], ['#ff4fa3', 0.08, -0.1], ['#3ff0ff', 0.0, 0.25]]).forEach(([c, ox, tz]) => {
      b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), c, mx + ox, d.top + 0.75, mz + 0.02, new THREE.Euler(tz * 0.5, 0, tz));
    });
    // Lampe rechts hinten
    const lx = x1 - 0.7, lz = -0.9;
    const lampCol = GRUNGE ? MOEBEL.lampe : PAL.mint;
    b.add(new THREE.CylinderGeometry(0.42, 0.48, 0.14, 24), lampCol, lx, d.top + 0.07, lz);
    const j1 = new THREE.Vector3(lx, d.top + 0.14, lz), j2 = new THREE.Vector3(lx + 0.25, d.top + 1.9, lz - 0.05), j3 = new THREE.Vector3(lx - 0.85, d.top + 2.65, lz + 0.15);
    for (const [a, c] of [[j1, j2], [j2, j3]]) {
      const len = a.distanceTo(c);
      const cyl = new THREE.CylinderGeometry(0.05, 0.05, len, 8);
      cyl.translate(0, len / 2, 0);
      cyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize()));
      b.add(cyl, lampCol, a.x, a.y, a.z);
    }
    b.add(new THREE.SphereGeometry(0.1, 10, 8), GRUNGE ? MOEBEL.griffe : '#ff8cc6', j2.x, j2.y, j2.z);
    // Schirm (Kegel, zeigt schräg nach unten-links)
    const shadeDir = new THREE.Vector3(-0.55, -1, 0.25).normalize();
    const shade = new THREE.ConeGeometry(0.55, 0.75, 24, 1, true);
    shade.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), shadeDir));
    const shadeMesh = new THREE.Mesh(colored(shade, GRUNGE ? MOEBEL.schirm : '#ff8cc6'), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 }));
    shadeMesh.position.copy(j3).addScaledVector(shadeDir, 0.2);
    g.add(shadeMesh);
    const bulbPos = j3.clone().addScaledVector(shadeDir, 0.42);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff4cf', toneMapped: false }));
    bulb.position.copy(bulbPos);
    g.add(bulb);
    this.lampLight.position.copy(bulbPos).addScaledVector(shadeDir, 0.5);
    // Lichtkegel-Schein auf dem Tisch (additiv)
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 3.2), new THREE.MeshBasicMaterial({
      map: tex(drawBlob(0.28, '255,190,110')), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(lx - 1.4, d.top + 0.012, 0.3);
    g.add(pool);
    // Glow-Sprite um die Birne
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(drawGlow()), color: '#ffcf8a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, toneMapped: false }));
    glow.position.copy(bulbPos);
    glow.scale.set(1.1, 1.1, 1);
    g.add(glow);
    // Schatten unter Pflanze/Becher
    for (const [x, z, s] of [[px, pz, 1.6], [mx, mz, 1.0], [lx, lz, 1.4]]) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.set(x, d.top + 0.008, z);
      g.add(sh);
    }
    if (GRUNGE) {
      // Kerze links neben der Pflanze (Wachs + Teller), Flamme leuchtet
      const kx = x0 + 0.42, kz = 0.75;
      b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 16), MOEBEL.teller, kx, d.top + 0.02, kz);
      b.add(new THREE.CylinderGeometry(0.16, 0.17, 0.62, 14), MOEBEL.kerze, kx, d.top + 0.35, kz);
      b.add(new THREE.SphereGeometry(0.05, 8, 6), MOEBEL.kerze, kx + 0.15, d.top + 0.5, kz + 0.04);
      b.add(new THREE.SphereGeometry(0.04, 8, 6), MOEBEL.kerze, kx - 0.12, d.top + 0.42, kz + 0.09);
      this._addFlame(g, new THREE.Vector3(kx, d.top + 0.74, kz), 0.9);
    }
    g.add(b.build(this.propMat));
    // dunkler Verlauf an der Wand unter der Tischplatte (Fake-Umgebungsverdeckung)
    const ac = makeCanvas(8, 128), actx = ac.getContext('2d');
    const ag = actx.createLinearGradient(0, 0, 0, 128);
    const ak = GRUNGE ? '58,30,12' : '25,8,35';
    ag.addColorStop(0, `rgba(${ak},0.7)`); ag.addColorStop(0.5, `rgba(${ak},0.35)`); ag.addColorStop(1, `rgba(${ak},0.15)`);
    actx.fillStyle = ag; actx.fillRect(0, 0, 8, 128);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.top - 0.26), new THREE.MeshBasicMaterial({ map: tex(ac), transparent: true, depthWrite: false }));
    under.position.set(d.x, (d.top - 0.26) / 2, WALL_Z + 0.015);
    g.add(under);

    // Anker
    this.recorderAnchor = new THREE.Object3D();
    this.recorderAnchor.position.copy(RECORDER_POS);
    this.stackAnchor = new THREE.Object3D();
    this.stackAnchor.position.copy(STACK_POS);
    this.studioAnchor = new THREE.Object3D();
    this.studioAnchor.position.copy(STUDIO_POS);
    g.add(this.recorderAnchor, this.stackAnchor);
    this.root.add(this.studioAnchor);
    this.desk = { group: g, recorderAnchor: this.recorderAnchor, stackAnchor: this.stackAnchor, studioAnchor: this.studioAnchor };
  }

  /** Weicher runder Schein, gemeinsam für Lichterketten und Kerzen (Lisas Zimmer). */
  _hofTextur() {
    if (this._hofTex) return this._hofTex;
    const hof = makeCanvas(128, 128), hx = hof.getContext('2d'), v = hx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 12; i++) { const q = i / 12, h = Math.round(235 * Math.pow(1 - q, 2.3)); v.addColorStop(q, `rgb(${h},${h},${h})`); }
    hx.fillStyle = v; hx.fillRect(0, 0, 128, 128);
    return (this._hofTex = tex(hof));
  }

  /** Kerzenflamme mit warmem Schein (flackert in tick). */
  _addFlame(parent, pos, size = 1) {
    if (!this._flameRes) {
      const fg = new THREE.SphereGeometry(0.05, 8, 6); fg.scale(GRUNGE ? 1.3 : 1, GRUNGE ? 2.7 : 2.2, 1);
      this._flameRes = { geo: fg, mat: new THREE.MeshBasicMaterial({ color: GRUNGE ? '#fff1b8' : '#ffd27a', toneMapped: false }), tex: GRUNGE ? this._hofTextur() : tex(drawGlow()) };
      this._flames = [];
    }
    const R = this._flameRes;
    const flame = new THREE.Mesh(R.geo, R.mat);
    flame.position.copy(pos);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: R.tex, color: GRUNGE ? scheinFarbe() : '#ffa850', ...(GRUNGE ? WEICH : { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), opacity: 0.6, toneMapped: false }));
    glow.position.copy(pos);
    glow.scale.setScalar(GRUNGE ? size * 2.3 : size); // Lisa: so hell wie die Lichterketten
    parent.add(flame, glow);
    const f = { flame, glow, phase: Math.random() * 10 };
    this._flames.push(f);
    return f;
  }

  _buildWallDeco() {
    const r = this.root;
    // Neon-Schild (Grunge: Leuchtröhren auf dunklem Holzbrett, Blitz statt Herz)
    const drawSign = GRUNGE ? (ctx, w, h) => GR.drawNeonSign(ctx, w, h, NEON_OBEN, NEON_UNTEN, NEON_FARBEN) : drawNeonSign;
    // Ein einzelnes kurzes Wort (Lisa: „RHCP“) bekommt ein kompaktes Schild, damit links und rechts Poster Platz haben
    const kurz = GRUNGE && !NEON_UNTEN;
    const sign = kurz
      ? this._canvasPlane(2.3, 1.15, 768, 384, drawSign, { basic: true, transparent: true })
      : this._canvasPlane(4.3, 1.34, 1024, 320, drawSign, { basic: true, transparent: true });
    sign.position.set(RECORDER_POS.x, kurz ? 11.13 : 11.75, WALL_Z + 0.1);
    sign.renderOrder = 1;
    this.sign = sign;
    r.add(sign);
    if (GRUNGE) { this._haengePoster([]); return; }
    // Poster
    const p1 = this._canvasPlane(2.0, 2.7, 384, 518, drawPosterSynth, { roughness: 0.7 });
    p1.position.set(6.85, 12.25, WALL_Z + 0.02);
    p1.rotation.z = -0.03;
    const p2 = this._canvasPlane(1.45, 1.95, 300, 404, drawPosterLoud, { roughness: 0.7 });
    p2.position.set(-0.85, 10.7, WALL_Z + 0.02);
    p2.rotation.z = 0.04;
    r.add(p1, p2);
    // Washi-Tape-Ecken
    const tb = new PropBatch();
    for (const [x, y, rot] of [[5.95, 13.55, 0.6], [7.75, 13.5, -0.6], [-1.5, 11.65, -0.5], [-0.2, 11.65, 0.5]]) {
      tb.box(0.55, 0.16, 0.01, '#ffe08a', x, y, WALL_Z + 0.035, new THREE.Euler(0, 0, rot));
    }
    r.add(tb.build(this.propMat));
  }

  /**
   * Lisa-Design: Poster aufhängen. Zuerst die eigenen Bilder (bilder/poster-*), auf die übrigen Plätze
   * die selbstgemachten Bandposter (Namen aus design.stil.bandPoster).
   * Die Plätze sind nach Sichtbarkeit sortiert: 1–2 neben dem Neon-Schild (Rekorder), 3–5 unter und
   * über dem Regal – die sieht man auch auf Handy und iPad im Hochformat. Der Rest zeigt sich im Querformat.
   * @param {HTMLImageElement[]} eigene geladene Bilder
   */
  _haengePoster(eigene) {
    // [x, y, breite, höhe, drehung, unterRegal] – eigene Bilder werden in breite × höhe eingepasst
    const PLAETZE = [
      [0.72, 11.05, 1.2, 1.95, -0.03],        // links neben dem Neon-Schild
      [4.3, 11.05, 1.2, 1.95, 0.035],         // rechts neben dem Neon-Schild
      [-6.75, 6.8, 1.1, 1.15, 0.03, true],   // unter dem Regal links
      [-4.25, 6.8, 1.1, 1.15, -0.035, true], // unter dem Regal rechts
      [-5.5, 13.4, 1.15, 1.25, 0.02],        // über dem Regal
      [6.85, 12.0, 2.0, 2.7, -0.03],          // groß weiter rechts über dem Schreibtisch
      [-1.0, 10.7, 1.45, 1.95, 0.04],         // zwischen Regal und Neon-Schild
      [-1.45, 13.05, 1.2, 1.55, -0.06],       // darüber, schräg
      [12.15, 12.7, 1.45, 1.9, -0.04],        // über der Pinnwand rechts
      [-2.0, 8.35, 1.25, 1.65, -0.05],        // zwischen Regal und Tisch
      [9.35, 12.75, 1.5, 1.95, 0.05],         // über der Pinnwand links
      [14.75, 9.6, 1.5, 1.95, 0.03],          // rechts neben der Pinnwand
    ];
    for (const m of this._poster || []) this._entferne(m);
    this._poster = [];
    PLAETZE.forEach(([x, y, bw, bh, rot, unterRegal], i) => {
      const img = eigene[i], band = BANDS[i - eigene.length];
      let p;
      if (img) {
        // Leinwand = Bild + ringsum schmaler Rand fürs Klebeband; Seitenverhältnis bleibt genau erhalten
        const iw = img.naturalWidth, ih = img.naturalHeight;
        const k = Math.min(bw / iw, bh / ih), luft = GR.POSTER_RAND * Math.min(iw, ih) * k;
        const w = iw * k + 2 * luft, h = ih * k + 2 * luft;
        const px = Math.min(380, 1024 / Math.max(w, h)); // Pixel pro Welteinheit (mehr sieht man nicht)
        p = this._canvasPlane(w, h, Math.round(w * px), Math.round(h * px), (ctx, W, H) => GR.drawEigenesPoster(ctx, W, H, img, i), { roughness: 0.85, alphaTest: 0.5 });
        p.name = 'poster:eigen-' + (i + 1);
      } else if (band) {
        const cw = 360, ch = Math.round(cw * bh / bw);
        p = this._canvasPlane(bw, bh, cw, ch, (ctx, W, H) => GR.drawBandPoster(ctx, W, H, band), { roughness: 0.85, alphaTest: 0.5 });
        p.name = 'poster:' + band;
      } else return;
      p.position.set(x, y, WALL_Z + 0.02 + i * 0.002);
      p.rotation.z = rot;
      p.userData.unterRegal = !!unterRegal;
      this.root.add(p);
      this._poster.push(p);
    });
    this._richteRegalPoster();
  }

  /** Die Poster unter dem Regal rutschen mit, wenn das Regal mehr Fächer bekommt. */
  _richteRegalPoster() {
    const unten = this.shelf?.layout?.bottom;
    if (unten === undefined) return;
    for (const p of this._poster || []) {
      if (p.userData.unterRegal) p.position.y = unten - 0.34 - p.geometry.parameters.height / 2;
    }
  }

  /**
   * Eigene Bilder nachladen (bilder/liste.json, erzeugt von tools/bilder.mjs) und aufhängen.
   * Fehlt etwas oder ist es kaputt, bleiben einfach die gezeichneten Motive hängen.
   */
  async _ladeEigeneBilder() {
    try {
      const antwort = await fetch('./bilder/liste.json', { cache: 'no-cache' });
      if (!antwort.ok) return;
      const liste = await antwort.json();
      const lade = async (eintraege, max) => {
        const gueltig = (Array.isArray(eintraege) ? eintraege : []).filter((e) => /^[\w-]+\.jpg$/.test(e?.datei || '')).slice(0, max);
        const bilder = await Promise.all(gueltig.map((e) => new Promise((fertig) => {
          const img = new Image();
          img.onload = () => fertig(img.naturalWidth ? img : null);
          img.onerror = () => fertig(null);
          img.src = `./bilder/${e.datei}?v=${encodeURIComponent(e.v || '')}`;
        })));
        return bilder.filter(Boolean);
      };
      const [polaroids, poster] = await Promise.all([lade(design.gast ? [] : liste?.polaroids, GR.EIGENE_PLAETZE.length), lade(liste?.poster, 8)]);
      if (poster.length) this._haengePoster(poster);
      if (polaroids.length) this._haengePolaroids(polaroids);
    } catch (e) {
      console.info('[raum] keine eigenen Bilder:', e?.message || e);
    }
  }

  /** Eigene Polaroids als kleine Extra-Flächen auf die Pinnwand (scharf, ohne die Pinnwand-Textur zu vergrößern). */
  _haengePolaroids(bilder) {
    this._eigenePolaroids = bilder.length;
    this.pinboard.userData.redraw(); // gezeichnete Motive abnehmen – es hängen nur noch die eigenen Fotos
    const P = PINBOARD, k = P.w / 1024, H = P.h / k;
    bilder.forEach((img, i) => {
      const [x, y, b, rot] = GR.EIGENE_PLAETZE[i];
      const f = GR.polaroidFormat(img);
      const h = b * 1.18 * k * GR.POLAROID_LUFT, w = h * f.breite / f.hoehe; // etwa gleich hoch wie die gezeichneten
      const ch = 520;
      const p = this._canvasPlane(w, h, Math.round(ch * w / h), ch, (ctx, W, Hc) => GR.drawEigenesPolaroid(ctx, W, Hc, img, EIGENE_TITEL[i] || '', i), { roughness: 0.75, transparent: true });
      p.material.depthWrite = false;
      p.position.set(P.x - P.w / 2 + x * k, P.y + P.h / 2 - Math.min(y, H) * k, WALL_Z + 0.112 + i * 0.002);
      p.rotation.z = -rot;
      p.renderOrder = 1;
      p.name = 'polaroid:eigen-' + (i + 1);
      this.root.add(p);
    });
  }

  _buildStudio() {
    const r = this.root;
    const P = PINBOARD;
    const drawBoard = GRUNGE ? (ctx, w, h) => GR.drawPinboard(ctx, w, h, POLAROIDS, ZETTEL, this._eigenePolaroids || 0) : drawPinboard;
    const board = this._canvasPlane(P.w, P.h, 1024, Math.round(1024 * P.h / P.w), drawBoard, { roughness: 0.9 });
    board.position.set(P.x, P.y, WALL_Z + 0.1);
    r.add(board);
    this.pinboard = board;
    const b = new PropBatch();
    const fw = 0.16;
    b.box(P.w + 2 * fw, fw, 0.16, PAL.woodDark, P.x, P.y + P.h / 2 + fw / 2, WALL_Z + 0.08);
    b.box(P.w + 2 * fw, fw, 0.16, PAL.woodDark, P.x, P.y - P.h / 2 - fw / 2, WALL_Z + 0.08);
    b.box(fw, P.h, 0.16, PAL.woodDark, P.x - P.w / 2 - fw / 2, P.y, WALL_Z + 0.08);
    b.box(fw, P.h, 0.16, PAL.woodDark, P.x + P.w / 2 + fw / 2, P.y, WALL_Z + 0.08);
    // Kommode darunter
    const kx = P.x, kw = 4.6, kh = 5.0, kd = 2.0;
    b.box(kw, kh, kd, GRUNGE ? MOEBEL.kommode : '#ffd8c4', kx, kh / 2, WALL_Z + kd / 2);
    b.box(kw + 0.2, 0.16, kd + 0.12, GRUNGE ? PAL.wood : '#f4c0a8', kx, kh + 0.08, WALL_Z + kd / 2 + 0.03);
    (GRUNGE ? MOEBEL.kommodeFronten : ['#f6bdd3', '#cbb8ff', '#a6efd6']).forEach((c, i) => {
      const y = 0.7 + i * 1.45;
      b.box(kw - 0.4, 1.2, 0.08, c, kx, y + 0.3, WALL_Z + kd + 0.04);
      b.add(new THREE.SphereGeometry(0.14, 12, 8), GRUNGE ? MOEBEL.griffe : PAL.cream, kx, y + 0.3, WALL_Z + kd + 0.14);
    });
    // Lavalampe
    const lx = kx + 1.4, lz = WALL_Z + 1.0, ly = kh + 0.16;
    b.add(new THREE.CylinderGeometry(0.18, 0.34, 0.5, 16), PAL.ink, lx, ly + 0.25, lz);
    b.add(new THREE.CylinderGeometry(0.1, 0.18, 0.25, 16), PAL.ink, lx, ly + 1.62, lz);
    // Vinyl-Stapel
    for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 32), GRUNGE ? (i === 1 ? '#2e2420' : '#1e1715') : i === 1 ? '#2a1838' : '#1d1028', kx - 1.0, ly + 0.03 + i * 0.05, lz + 0.1);
    b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.012, 20), PAL.pink, kx - 1.0, ly + 0.16, lz + 0.1);
    r.add(b.build(this.propMat));
    const lava = new THREE.Mesh(colored(new THREE.CapsuleGeometry(0.2, 0.75, 6, 14), GRUNGE ? MOEBEL.lava : '#ff7a9e'), this.glowMat);
    lava.position.set(lx, ly + 1.0, lz);
    r.add(lava);
    const lg = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(drawGlow()), color: GRUNGE ? '#e08a3a' : '#ff6fa0', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7, toneMapped: false }));
    lg.position.copy(lava.position); lg.scale.set(2.2, 2.6, 1);
    r.add(lg);
    this.lavaGlow = lg;
  }

  _buildFairyLights() {
    // Hauptkette entlang der Wand + kleine Kette über der Pinnwand
    const chains = [
      { hooks: [[-13.4, 14.4], [-9.4, 14.0], [-5.5, 14.3], [-1.6, 13.9], [2.2, 14.25], [6.0, 13.9], [9.6, 14.3], [13.2, 13.95], [16.4, 14.4]], sag: 0.75, z: WALL_Z + 0.2 },
      { hooks: [[P0(), PINBOARD.y + PINBOARD.h / 2 + 0.1], [PINBOARD.x + PINBOARD.w / 2 + 0.25, PINBOARD.y + PINBOARD.h / 2 + 0.1]], sag: 0.5, z: WALL_Z + 0.3 },
    ];
    function P0() { return PINBOARD.x - PINBOARD.w / 2 - 0.25; }
    const pts = [], wires = [];
    for (const ch of chains) {
      const line = [];
      for (let i = 0; i < ch.hooks.length - 1; i++) {
        const [ax, ay] = ch.hooks[i], [bx, by] = ch.hooks[i + 1];
        const len = Math.hypot(bx - ax, by - ay);
        const n = Math.max(2, Math.round(len / 0.5));
        for (let k = 0; k < n; k++) {
          const t = k / n;
          const x = ax + (bx - ax) * t;
          const y = ay + (by - ay) * t - ch.sag * 4 * t * (1 - t);
          line.push(new THREE.Vector3(x, y, ch.z));
          if (k > 0 || i === 0) pts.push(new THREE.Vector3(x, y - 0.1, ch.z + 0.04));
        }
      }
      const [lx, ly] = ch.hooks[ch.hooks.length - 1];
      line.push(new THREE.Vector3(lx, ly, ch.z));
      wires.push(line);
    }
    const wireMat = new THREE.LineBasicMaterial({ color: GRUNGE ? MOEBEL.kabel : '#2e3d2a' });
    for (const w of wires) this.root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(w), wireMat));

    const palette = LICHT.lichterkette; // Emilia: bunt, Lisa: warmweiß
    const n = pts.length;
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    const m4 = new THREE.Matrix4();
    const positions = new Float32Array(n * 3), colors = new Float32Array(n * 3);
    this._lightBase = [];
    this._lightPhase = [];
    this._lightSpeed = [];
    const r = rand(99);
    pts.forEach((p, i) => {
      m4.makeTranslation(p.x, p.y, p.z);
      bulbs.setMatrixAt(i, m4);
      const c = new THREE.Color(palette[i % palette.length]);
      bulbs.setColorAt(i, GRUNGE ? new THREE.Color('#fff0ae') : c.clone().lerp(new THREE.Color('#ffffff'), 0.35));
      positions.set([p.x, p.y, p.z + 0.02], i * 3);
      this._lightBase.push(c);
      this._lightPhase.push(r() * Math.PI * 2);
      this._lightSpeed.push(0.6 + r() * 1.8);
    });
    this.root.add(bulbs);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this._glowColors = geo.attributes.color;
    this.fairyGlow = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.62, map: tex(drawGlow()), vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false,
    }));
    this.fairyGlow.renderOrder = 5;
    this.root.add(this.fairyGlow);
    if (GRUNGE) {
      // Weicher gelber Schein um jedes Birnchen. Flächen statt Punkte: Punkte verschwinden, sobald ihre Mitte aus dem Bild rutscht.
      const g = LICHT.scheinGroesse ?? 1.7;
      this.fairyHof = new THREE.InstancedMesh(new THREE.PlaneGeometry(g, g), new THREE.MeshBasicMaterial({
        map: this._hofTextur(), ...WEICH, toneMapped: false,
      }), n);
      this._hofFarbe = scheinFarbe();
      pts.forEach((p, i) => { this.fairyHof.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z + 0.03)); this.fairyHof.setColorAt(i, this._hofFarbe); });
      this.fairyHof.renderOrder = 4;
      this.root.add(this.fairyHof);
    }
    this._updateFairy(0);
  }

  _updateFairy(t) {
    const col = this._glowColors;
    for (let i = 0; i < this._lightBase.length; i++) {
      const tw = 0.5 + 0.5 * Math.sin(t * this._lightSpeed[i] + this._lightPhase[i]);
      const k = GRUNGE ? 0.6 + 0.4 * tw * tw : 0.45 + 0.55 * tw * tw; // Grunge: ruhiger, gedimmt
      const c = this._lightBase[i];
      col.setXYZ(i, c.r * k, c.g * k, c.b * k);
      if (this.fairyHof) { const h = this._hofFarbe; this.fairyHof.instanceColor.setXYZ(i, h.r * k, h.g * k, h.b * k); }
    }
    col.needsUpdate = true;
    if (this.fairyHof) this.fairyHof.instanceColor.needsUpdate = true;
  }

  _buildShelf() {
    const group = new THREE.Group();
    group.name = 'shelf';
    this.root.add(group);
    let mesh = null;
    const room = this;
    const backMat = new THREE.MeshStandardMaterial({ color: GRUNGE ? MOEBEL.regalRueckwand : '#f3c2d8', roughness: 0.85 });
    let candles = null; // Grunge-Deko: Kerzenflammen oben auf dem Regal (einmal angelegt, beim Umbau verschoben)
    let back = null;
    let ledMesh = null;
    // Lichtschein des LED-Streifens auf der Rückwand (Textur, kein echtes Licht)
    const ledGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: tex(drawBlob(0.35, '255,200,140')), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    group.add(ledGlow);
    // Zweites, baugleiches Regalteil: nur beim Blättern zu sehen (das eine geht, das andere kommt)
    let zwilling = null;
    const stelle = (g, l, mitte) => {
      g.visible = !!l;
      if (!l) return;
      g.scale.setScalar(l.k);
      g.position.copy(mitte).multiplyScalar(1 - l.k);
      g.position.x += l.x;
    };
    this.shelf = {
      group,
      layout: null,
      /** Regalteile verschieben: a/b = { x: Versatz, k: Größe } oder null (unsichtbar), mitte = Drehpunkt fürs Skalieren. */
      teile(a, b, mitte) {
        stelle(group, a, mitte);
        if (zwilling) stelle(zwilling, b, mitte);
      },
      build(count, columns) {
        columns = Math.max(1, Math.floor(columns) || 1);
        count = Math.max(0, Math.floor(count) || 0);
        const rows = Math.max(2, Math.ceil(count / columns));
        const inner = columns * SHELF_COL;
        const side = 0.12;
        const width = inner + 2 * side;
        let top = SHELF_TOP;
        let bottom = top - rows * SHELF_P - SHELF_T;
        if (bottom < 0.8) { top += 0.8 - bottom; bottom = 0.8; } // nie in den Boden wachsen
        const cx = SHELF_X;
        const zBack = WALL_Z + 0.04;
        const zc = zBack + SHELF_DEPTH / 2;
        const b = new PropBatch();
        // Deckbrett + Seiten
        b.box(width + 0.16, SHELF_T + 0.03, SHELF_DEPTH + 0.06, PAL.wood, cx, top - (SHELF_T + 0.03) / 2 + 0.03, zc + 0.03);
        b.box(side, top - bottom, SHELF_DEPTH, PAL.wood, cx - width / 2 + side / 2, (top + bottom) / 2, zc);
        b.box(side, top - bottom, SHELF_DEPTH, PAL.wood, cx + width / 2 - side / 2, (top + bottom) / 2, zc);
        const lips = GRUNGE ? MOEBEL.regalKanten : ['#ff8cc6', '#7fe8ff', '#fff36b', '#a6efd6', '#cbb8ff', '#ffc6a5'];
        for (let rI = 0; rI < rows; rI++) {
          const bt = top - (rI + 1) * SHELF_P;
          b.box(inner, SHELF_T, SHELF_DEPTH - 0.02, PAL.wood, cx, bt - SHELF_T / 2, zc);
          b.box(inner, 0.05, 0.03, lips[rI % lips.length], cx, bt - SHELF_T / 2, zBack + SHELF_DEPTH + 0.005);
        }
        // Sockel
        b.box(width, 0.18, SHELF_DEPTH, PAL.woodDark, cx, bottom - 0.09 + 0.02, zc);
        // kleine Deko oben: Kaktus links, Stern-Figur rechts (Grunge: Kerzen links, CDs + Hängepflanze rechts)
        const tx = cx - width / 2 + 0.45, ty = top + 0.03;
        if (GRUNGE) {
          // Kerzen auf einem Blechteller
          b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), MOEBEL.teller, tx + 0.05, ty + 0.02, zc);
          b.add(new THREE.CylinderGeometry(0.12, 0.13, 0.5, 12), MOEBEL.kerze, tx - 0.08, ty + 0.29, zc);
          b.add(new THREE.CylinderGeometry(0.1, 0.11, 0.3, 12), '#ffdc9a', tx + 0.2, ty + 0.19, zc + 0.08);
          b.add(new THREE.SphereGeometry(0.035, 8, 6), MOEBEL.kerze, tx + 0.03, ty + 0.44, zc + 0.08);
          const fl = [new THREE.Vector3(tx - 0.08, ty + 0.62, zc), new THREE.Vector3(tx + 0.2, ty + 0.42, zc + 0.08)];
          if (!candles) candles = fl.map((p) => room._addFlame(group, p, 0.85));
          candles.forEach((f, i) => { f.flame.position.copy(fl[i]); f.glow.position.copy(fl[i]); });
          // CD-Stapel + Topf mit Hängepflanze rechts
          const sx = cx + width / 2 - 0.55;
          const cds = ['#1d1b1f', '#8e2f2b', '#cfc6b4', '#2f5656', '#1d1b1f', '#c9962b'];
          cds.forEach((c, i) => b.box(0.52, 0.055, 0.5, c, sx - 0.05 + (i % 2 ? 0.03 : -0.02), ty + 0.03 + i * 0.058, zc, new THREE.Euler(0, (i % 3 - 1) * 0.12, 0)));
          const ppx = sx + 0.02, ppy = ty + 0.38;
          b.add(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 14), MOEBEL.topf, ppx, ppy + 0.15, zc);
          const rl = rand(12);
          for (let k = 0; k < 3; k++) { // Ranken hängen über die Kante nach unten
            const ox = (k - 1) * 0.14;
            for (let j = 0; j < 6; j++) {
              const leaf = new THREE.SphereGeometry(0.07, 6, 4); leaf.scale(1, 0.75, 0.35);
              b.add(leaf, MOEBEL.blaetter[(j + k) % 3], ppx + ox + (rl() - 0.5) * 0.08, ppy + 0.25 - j * 0.13 - k * 0.05, zc + 0.24 + j * 0.012);
            }
          }
          for (let j = 0; j < 5; j++) {
            const leaf = new THREE.SphereGeometry(0.09, 6, 4); leaf.scale(1, 0.6, 0.5);
            b.add(leaf, MOEBEL.blaetter[j % 3], ppx + (rl() - 0.5) * 0.3, ppy + 0.36 + rl() * 0.1, zc + (rl() - 0.5) * 0.2);
          }
        } else {
        b.add(new THREE.CylinderGeometry(0.2, 0.16, 0.32, 14), '#ffb3b3', tx, ty + 0.16, zc);
        b.add(new THREE.CapsuleGeometry(0.11, 0.32, 4, 10), '#5fd08f', tx, ty + 0.55, zc);
        b.add(new THREE.CapsuleGeometry(0.06, 0.14, 4, 8), '#5fd08f', tx + 0.13, ty + 0.55, zc, new THREE.Euler(0, 0, -0.9));
        b.add(new THREE.SphereGeometry(0.05, 8, 6), '#ff6fb5', tx, ty + 0.8, zc);
        const sx = cx + width / 2 - 0.5;
        const st = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
          const a = Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? 0.11 : 0.26;
          if (i === 0) st.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else st.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        const sg = new THREE.ExtrudeGeometry(st, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
        b.add(sg, '#fff36b', sx, ty + 0.34, zc);
        b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 14), PAL.lav, sx, ty + 0.04, zc);
        }

        if (mesh) { group.remove(mesh); mesh.geometry.dispose(); }
        mesh = b.build(room.propMat);
        group.add(mesh);
        // warmer LED-Streifen unter dem Deckbrett
        const led = new PropBatch();
        led.box(inner - 0.1, 0.025, 0.03, '#ffd9a0', cx, top - SHELF_T - 0.03, zBack + SHELF_DEPTH - 0.06);
        if (ledMesh) { group.remove(ledMesh); ledMesh.geometry.dispose(); }
        ledMesh = led.build(room.glowMat);
        group.add(ledMesh);
        if (back) { group.remove(back); back.geometry.dispose(); }
        back = new THREE.Mesh(new THREE.BoxGeometry(inner, top - bottom, 0.04), backMat);
        back.position.set(cx, (top + bottom) / 2, zBack - 0.02 + 0.02);
        group.add(back);
        ledGlow.scale.set(inner * 1.1, 1.6, 1);
        ledGlow.position.set(cx, top - SHELF_T - 0.55, zBack + 0.005);

        // Slots
        const slots = [];
        const zCenter = zBack + 0.31;
        const lift = 0.5 * 0.64 * Math.cos(SHELF_TILT) + 0.5 * 0.12 * Math.abs(Math.sin(SHELF_TILT)) + 0.004;
        for (let i = 0; i < count; i++) {
          const rI = Math.floor(i / columns), c = i % columns;
          const x = cx + (c - (columns - 1) / 2) * SHELF_COL;
          const y = top - (rI + 1) * SHELF_P + lift;
          slots.push(new THREE.Vector3(x, y, zCenter));
        }
        const visRows = Math.min(rows, 4);
        const zFront = zCenter + 0.06;
        room.views.shelf.target.set(cx, top - (visRows * SHELF_P) / 2 - 0.1, zFront);
        const layout = {
          slots, width, height: top - bottom, top, bottom, centerX: cx, z: zFront,
          slotRotationX: SHELF_TILT, rows, columns, rowPitch: SHELF_P, colPitch: SHELF_COL,
        };
        this.layout = layout;
        if (zwilling) room.root.remove(zwilling);
        zwilling = group.clone(true); // teilt sich Geometrie und Material mit dem Original
        zwilling.visible = false;
        room.root.add(zwilling);
        room._richteRegalPoster();
        return layout;
      },
    };
  }

  tick(dt, time) {
    this._time = time ?? (this._time + dt);
    const t = this._time;
    this.abend?.tick(dt, document.body.dataset.view);
    this._updateFairy(t);
    // Neon: minimales Flackern, selten ein kurzer Aussetzer
    const m = this.sign.material;
    let k = 0.94 + 0.04 * Math.sin(t * 7.3) + 0.02 * Math.sin(t * 23.1);
    const blink = (t % 9.7);
    if (blink > 9.35 && blink < 9.42) k = 0.55;
    if (blink > 9.5 && blink < 9.54) k = 0.7;
    if (GRUNGE) m.color.setScalar(k); // Brett bleibt deckend, nur das Leuchten flackert
    else m.opacity = k;
    if (this._flames) {
      for (const f of this._flames) {
        const p = f.phase;
        const flacker = 0.1 * Math.sin(t * 9.1 + p) + 0.06 * Math.sin(t * 23.3 + p * 2);
        if (GRUNGE) f.glow.material.color.copy(this._hofFarbe).multiplyScalar(1.15 + flacker);
        else f.glow.material.opacity = 0.5 + flacker;
        f.flame.scale.y = 1 + 0.12 * Math.sin(t * 13.7 + p);
      }
    }
    if (this.lavaGlow) this.lavaGlow.material.opacity = 0.6 + 0.12 * Math.sin(t * 0.9);
  }
}

export function createRoom(scene) {
  return new Room(scene);
}

/** Extra: Konstanten der Stationen für die Kameraführung. */
export const ROOM_LAYOUT = {
  wallZ: WALL_Z,
  shelfX: SHELF_X,
  shelfTop: SHELF_TOP,
  deskTop: DESK.top,
  recorder: RECORDER_POS.clone(),
  stack: STACK_POS.clone(),
  studio: STUDIO_POS.clone(),
};
