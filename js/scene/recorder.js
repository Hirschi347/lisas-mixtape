// 80er-Kassettenrekorder „LISA-TONE 2000“ mit eingebautem Mini-Fernseher.
// Ursprung: unten-mitte des Geräts, Front zeigt nach +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { design, farben, text } from '../design.js';

const RW = 3.2, RH = 2.3, RD = 0.9;
const FZ = RD / 2;                         // Frontebene
const FACE = { w: 3.0, h: 2.1, y0: 0.1 };  // flacher Frontbereich (Textur)
const SCREEN = { w: 1.6, h: 0.9, y: 1.74 };
const BAY = { y: 0.785, iw: 1.08, ih: 0.72, ow: 1.2, oh: 0.84, depth: 0.17 };
const KEY = { w: 0.28, h: 0.2, d: 0.16, gap: 0.035, y: 0.225 };
const SPK = { x: 1.08, y: 0.785, r: 0.4 };
const KEY_NAMES = ['rew', 'play', 'ff', 'stop', 'pause'];

// Stil: 'grunge' = Lisas Look (Anthrazit/Silber, Schreibmaschinen-Schrift, keine Herzchen)
const GRUNGE = design.stil?.raum === 'grunge';
// Farben & Beschriftung kommen aus dem aktiven Design (designs/<name>/design.json), sonst diese Standards.
// Bedeutung im Grunge-Look: cream = Gehäuse oben, mint = Gehäuse unten, lav = Schacht/Griff,
// plum = Rahmen/Füße, pink/yellow/cyan = Akzente, ink = Schrift auf dem Gehäuse.
const C = farben('rekorder', GRUNGE ? {
  cream: '#2f3034', mint: '#9a9ca2', mintDark: '#7d7f86', lav: '#46484f', plum: '#1c1c1f',
  pink: '#b8452f', cyan: '#e0a040', yellow: '#d4a531', peach: '#b07850', ink: '#e6dcc6',
} : {
  cream: '#fff1de', mint: '#a6efd6', mintDark: '#6fd9b7', lav: '#c9b6ff', plum: '#4b3a63',
  pink: '#ff4fa3', cyan: '#3ff0ff', yellow: '#fff36b', peach: '#ffc2a1', ink: '#3a2550',
});
const MARKE = text('rekorderMarke', GRUNGE ? ['RIOT', 'TONE', '90'] : ['LISA', 'TONE', '2000']);
const UI_FONT = GRUNGE ? '"Special Elite", monospace' : '"Fredoka", sans-serif';
const BRAND_FONT = GRUNGE ? '"Stardos Stencil", sans-serif' : '"Fredoka", sans-serif';
// dunkle Teile (Mechanik, Tastenmulde, Symbole)
const DARK = GRUNGE ? '#141416' : '#2b2236';
const WELL = GRUNGE ? '#18181b' : '#4b3a63';
const SYMBOL = GRUNGE ? '#1d1b1f' : null; // null = C.ink
const BILDSCHIRM = text('rekorderBildschirm', 'LISA');

function rr(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
}
function rrShape(s, x, y, w, h, r) { rr(s, x, y, w, h, r); return s; }

function canvasTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function heartPath(ctx, x, y, s) {
  ctx.moveTo(x, y + 0.35 * s);
  ctx.bezierCurveTo(x - 0.6 * s, y - 0.05 * s, x - 0.5 * s, y - 0.6 * s, x, y - 0.3 * s);
  ctx.bezierCurveTo(x + 0.5 * s, y - 0.6 * s, x + 0.6 * s, y - 0.05 * s, x, y + 0.35 * s);
}

// ---------- Frontplatte ----------
const FW = 1024, FH = Math.round(1024 * FACE.h / FACE.w);
const fx = (x) => (x / FACE.w + 0.5) * FW;
const fy = (y) => (1 - (y - FACE.y0) / FACE.h) * FH;
const fs = (l) => (l / FACE.w) * FW;

function drawFace(ctx) {
  ctx.clearRect(0, 0, FW, FH);
  // oben creme, unten mint
  ctx.fillStyle = C.cream; ctx.fillRect(0, 0, FW, FH);
  const split = 1.235;
  const g = ctx.createLinearGradient(0, fy(split), 0, FH);
  g.addColorStop(0, C.mint); g.addColorStop(1, GRUNGE ? C.mintDark : '#93e6cc');
  ctx.fillStyle = g; ctx.fillRect(0, fy(split), FW, FH - fy(split));
  // Neon-Streifen als Trenner
  const stripes = [C.pink, C.yellow, C.cyan];
  stripes.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, fy(split) - (i + 1) * 9, FW, 9); });

  // Lautsprecher-Grundplatten (dunkler Ring)
  for (const sx of [-1, 1]) {
    ctx.fillStyle = 'rgba(60,40,80,0.18)';
    ctx.beginPath(); ctx.arc(fx(sx * SPK.x), fy(SPK.y) + 4, fs(SPK.r + 0.05), 0, Math.PI * 2); ctx.fill();
  }

  // Kassettenschacht-Hintergrund (Mechanik)
  const bx = fx(-BAY.iw / 2), by = fy(BAY.y + BAY.ih / 2), bw = fs(BAY.iw), bh = fs(BAY.ih);
  ctx.fillStyle = DARK; ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
  ctx.fillStyle = '#9b93a8';
  ctx.fillRect(fx(-0.09), fy(BAY.y - 0.22), fs(0.18), fs(0.06)); // Tonkopf
  ctx.fillStyle = '#e8e2ef';
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.arc(fx(sx * 0.18), fy(BAY.y + 0.03), fs(0.03), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(fx(sx * 0.27), fy(BAY.y - 0.25), fs(0.018), 0, Math.PI * 2); ctx.fill();
  }

  // Tastenmulde
  const kw = 5 * KEY.w + 4 * KEY.gap + 0.1;
  ctx.fillStyle = WELL;
  ctx.beginPath(); rr(ctx, fx(-kw / 2), fy(KEY.y + KEY.h / 2 + 0.035), fs(kw), fs(KEY.h + 0.07), 14); ctx.fill();

  // Linke obere Zone: VU-Rahmen
  ctx.fillStyle = DARK;
  ctx.beginPath(); rr(ctx, fx(-1.43), fy(2.08), fs(0.42), fs(0.8), 16); ctx.fill();
  ctx.font = `700 ${fs(0.065)}px ${UI_FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = C.cyan;
  ctx.fillText('L', fx(-1.31), fy(1.335)); ctx.fillText('R', fx(-1.13), fy(1.335));
  ctx.fillStyle = C.ink;
  ctx.font = `700 ${fs(0.06)}px ${UI_FONT}`;
  ctx.fillText('LEVEL', fx(-1.22), fy(2.15));
  // Power-LED
  ctx.fillStyle = C.pink;
  ctx.shadowColor = C.pink; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(fx(-0.98), fy(2.13), fs(0.022), 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  // Rechte obere Zone: Logo (erfundene Marke)
  if (GRUNGE) drawGrungeLogo(ctx);
  else {
  ctx.save();
  ctx.translate(fx(1.22), fy(1.9));
  ctx.textAlign = 'center';
  ctx.font = `700 ${fs(0.13)}px "Fredoka", sans-serif`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10; ctx.strokeStyle = C.ink; ctx.strokeText(MARKE[0] ?? '', 0, 0);
  ctx.fillStyle = C.pink; ctx.fillText(MARKE[0] ?? '', 0, 0);
  ctx.font = `700 ${fs(0.1)}px "Fredoka", sans-serif`;
  ctx.lineWidth = 8; ctx.strokeText(MARKE[1] ?? '', 0, fs(0.12));
  ctx.fillStyle = C.cyan; ctx.fillText(MARKE[1] ?? '', 0, fs(0.12));
  ctx.font = `italic 700 ${fs(0.085)}px "Fredoka", sans-serif`;
  const g2 = ctx.createLinearGradient(0, fs(0.18), 0, fs(0.28));
  g2.addColorStop(0, '#fff8a8'); g2.addColorStop(1, '#ff9a5c');
  ctx.lineWidth = 7; ctx.strokeText(MARKE[2] ?? '', 0, fs(0.24));
  ctx.fillStyle = g2; ctx.fillText(MARKE[2] ?? '', 0, fs(0.24));
  ctx.restore();
  }
  ctx.font = `600 ${fs(0.04)}px ${UI_FONT}`;
  ctx.fillStyle = C.ink; ctx.textAlign = 'center';
  ctx.fillText('VOLUME', fx(1.1), fy(1.29)); ctx.fillText('TONE', fx(1.34), fy(1.29));

  // Unten: kleine Beschriftungen
  ctx.font = `700 ${fs(0.05)}px ${UI_FONT}`;
  ctx.fillStyle = GRUNGE ? '#1d1b1f' : C.ink; ctx.globalAlpha = 0.75;
  ctx.fillText('HI-FI STEREO', fx(-1.1), fy(0.22));
  ctx.fillText('AUTO-REVERSE', fx(1.1), fy(0.22));
  ctx.globalAlpha = 1;
  if (GRUNGE) {
    // statt Herzchen: kleine Schraubenschlitze + Kratzer im Lack
    ctx.fillStyle = '#1d1b1f';
    for (const x of [-1.1, 1.1]) ctx.fillRect(fx(x) - fs(0.1), fy(0.13) - 2, fs(0.2), 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2;
    for (const [x0, y0, x1, y1] of [[-0.9, 1.9, -0.6, 1.95], [0.5, 2.0, 0.8, 1.96], [-1.3, 0.5, -1.05, 0.56], [0.95, 1.1, 1.3, 1.06]]) {
      ctx.beginPath(); ctx.moveTo(fx(x0), fy(y0)); ctx.lineTo(fx(x1), fy(y1)); ctx.stroke();
    }
  } else {
    ctx.beginPath(); heartPath(ctx, fx(-1.1), fy(0.13), fs(0.06)); ctx.fillStyle = C.pink; ctx.fill();
    ctx.beginPath(); heartPath(ctx, fx(1.1), fy(0.13), fs(0.06)); ctx.fill();
  }

  // Schrauben
  for (const [x, y] of [[-1.44, 0.16], [1.44, 0.16], [-1.44, 2.14], [1.44, 2.14]]) {
    ctx.fillStyle = '#d9cfe3'; ctx.beginPath(); ctx.arc(fx(x), fy(y), fs(0.022), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8c8299'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx(x) - 6, fy(y)); ctx.lineTo(fx(x) + 6, fy(y)); ctx.stroke();
  }
}

// Grunge-Logo: Marke in Stencil-Schrift auf einem Metallschild
function drawGrungeLogo(ctx) {
  ctx.save();
  ctx.translate(fx(1.22), fy(1.9));
  const w = fs(0.46), h = fs(0.36);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#c9ccd3'); g.addColorStop(1, '#8d9096');
  ctx.fillStyle = g;
  ctx.beginPath(); rr(ctx, -w / 2, -fs(0.13), w, h, 8); ctx.fill();
  ctx.strokeStyle = '#1d1b1f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#1d1b1f';
  ctx.font = `700 ${fs(0.12)}px ${BRAND_FONT}`;
  ctx.fillText(MARKE[0] ?? '', 0, fs(0.0));
  ctx.fillStyle = C.pink;
  ctx.font = `700 ${fs(0.085)}px ${BRAND_FONT}`;
  ctx.fillText(MARKE[1] ?? '', 0, fs(0.1));
  ctx.fillStyle = '#1d1b1f';
  ctx.font = `400 ${fs(0.07)}px ${UI_FONT}`;
  ctx.fillText(MARKE[2] ?? '', 0, fs(0.19));
  ctx.restore();
}

// ---------- Lautsprecher-Gitter ----------
function drawGrill(ctx, S) {
  const c = S / 2;
  const g = ctx.createRadialGradient(c * 0.8, c * 0.75, S * 0.05, c, c, c);
  if (GRUNGE) { g.addColorStop(0, '#55565c'); g.addColorStop(0.7, '#2c2d31'); g.addColorStop(1, '#1b1b1e'); }
  else { g.addColorStop(0, '#7a6596'); g.addColorStop(0.7, '#4b3a63'); g.addColorStop(1, '#32264a'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(15,8,25,0.75)';
  const step = S / 26;
  for (let row = 0; row < 30; row++) {
    for (let col = 0; col < 30; col++) {
      const x = col * step + (row % 2 ? step / 2 : 0);
      const y = row * step * 0.88;
      ctx.beginPath(); ctx.arc(x, y, step * 0.28, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Zentrums-Kappe
  const g3 = ctx.createRadialGradient(c - S * 0.04, c - S * 0.04, 2, c, c, S * 0.16);
  if (GRUNGE) { g3.addColorStop(0, '#e6e6ea'); g3.addColorStop(1, '#6d6f76'); }
  else { g3.addColorStop(0, '#ffd1ea'); g3.addColorStop(1, '#ff6fb5'); }
  ctx.fillStyle = g3; ctx.beginPath(); ctx.arc(c, c, S * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = S * 0.02;
  for (const r of [0.28, 0.4]) { ctx.beginPath(); ctx.arc(c, c, S * r, 0, Math.PI * 2); ctx.stroke(); }
}

// ---------- Bildschirm ----------
function drawScreen(ctx, w, h, on) {
  ctx.clearRect(0, 0, w, h);
  if (on) {
    ctx.fillStyle = '#060509'; ctx.fillRect(0, 0, w, h);
    return;
  }
  const g = ctx.createRadialGradient(w * 0.5, h * 0.45, h * 0.1, w * 0.5, h * 0.5, w * 0.62);
  g.addColorStop(0, '#2a2a48'); g.addColorStop(0.6, '#15132a'); g.addColorStop(1, '#05040a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  // Scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
  // Text
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (GRUNGE) {
    // bernsteinfarbene Röhrenschrift, blinkender Cursor statt Herzchen
    ctx.font = `400 ${Math.round(h * 0.2)}px ${UI_FONT}`;
    ctx.shadowColor = '#ffae40'; ctx.shadowBlur = 20;
    ctx.fillStyle = '#ffd59a';
    ctx.fillText('NO TAPE', w / 2, h * 0.4);
    ctx.font = `400 ${Math.round(h * 0.11)}px ${UI_FONT}`;
    ctx.fillStyle = '#e0a040';
    const label = BILDSCHIRM + ' _';
    ctx.fillText(label, w / 2, h * 0.66);
    ctx.shadowBlur = 0;
  } else {
  ctx.font = `700 ${Math.round(h * 0.2)}px "Fredoka", sans-serif`;
  ctx.shadowColor = C.cyan; ctx.shadowBlur = 24;
  ctx.fillStyle = '#c8fbff';
  ctx.fillText('NO TAPE', w / 2, h * 0.4);
  ctx.shadowColor = C.pink; ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffc6e6';
  ctx.font = `600 ${Math.round(h * 0.11)}px "Fredoka", sans-serif`;
  ctx.fillText(BILDSCHIRM, w / 2, h * 0.66);
  ctx.fillStyle = C.pink;
  const tw = ctx.measureText(BILDSCHIRM).width;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); heartPath(ctx, w / 2 + sx * (tw / 2 + h * 0.08), h * 0.665, h * 0.09); ctx.fill();
  }
  ctx.shadowBlur = 0;
  }
  // Glanz
  const gl = ctx.createLinearGradient(0, 0, w * 0.6, h);
  gl.addColorStop(0, 'rgba(255,255,255,0.13)'); gl.addColorStop(0.4, 'rgba(255,255,255,0.02)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.55, 0); ctx.lineTo(w * 0.2, h); ctx.lineTo(0, h); ctx.fill();
  // Vignette
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
}

// ---------- Tasten-Atlas ----------
const KEY_COLORS = farben('tasten', GRUNGE
  ? { rew: '#b9bcc2', play: '#c9a24a', ff: '#b9bcc2', stop: '#b8452f', pause: '#b9bcc2' }
  : { rew: '#9fe8ff', play: '#ff8cc6', ff: '#9fe8ff', stop: '#cdb8ff', pause: '#ffc49e' });
function drawKeyAtlas(ctx, cw, ch) {
  KEY_NAMES.forEach((name, i) => {
    const x0 = i * cw;
    const base = KEY_COLORS[name];
    ctx.fillStyle = base; ctx.fillRect(x0, 0, cw, ch);
    // Seitenfarbe (linke 6 px etwas dunkler)
    ctx.fillStyle = 'rgba(60,30,80,0.18)'; ctx.fillRect(x0, 0, 6, ch);
    // Frontfläche mit Verlauf
    const g = ctx.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(60,30,80,0.15)');
    ctx.fillStyle = g; ctx.beginPath(); rr(ctx, x0 + 10, 6, cw - 16, ch - 12, 14); ctx.fill();
    // Symbol
    ctx.fillStyle = SYMBOL || C.ink;
    const cx = x0 + cw / 2 + 3, cy = ch / 2, s = ch * 0.22;
    ctx.beginPath();
    const tri = (tx, dir) => { ctx.moveTo(tx, cy - s); ctx.lineTo(tx + dir * s * 1.3, cy); ctx.lineTo(tx, cy + s); ctx.closePath(); };
    if (name === 'play') tri(cx - s * 0.55, 1);
    if (name === 'ff') { tri(cx - s * 1.3, 1); tri(cx, 1); }
    if (name === 'rew') { tri(cx + s * 1.3, -1); tri(cx, -1); }
    if (name === 'pause') { rr(ctx, cx - s * 0.85, cy - s, s * 0.6, s * 2, 4); rr(ctx, cx + s * 0.25, cy - s, s * 0.6, s * 2, 4); }
    if (name === 'stop') {
      rr(ctx, cx - s * 1.45, cy - s * 0.8, s * 1.5, s * 1.6, 5);
      ctx.moveTo(cx + s * 0.35, cy + s * 0.05); ctx.lineTo(cx + s * 1.0, cy - s * 0.85); ctx.lineTo(cx + s * 1.65, cy + s * 0.05); ctx.closePath();
      rr(ctx, cx + s * 0.35, cy + s * 0.35, s * 1.3, s * 0.42, 3);
    }
    ctx.fill();
  });
}

class Recorder {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'recorder';
    // alles Sichtbare sitzt auf kleinen Füßen 0.05 über dem Ursprung
    const G = new THREE.Group();
    G.position.y = 0.05;
    this.group.add(G);
    this._lift = 0.05;
    this._disposables = [];
    const keep = (x) => { this._disposables.push(x); return x; };

    // Korpus
    const bodyMat = keep(new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.55 }));
    const body = new THREE.Mesh(keep(new RoundedBoxGeometry(RW, RH, RD, 3, 0.1)), bodyMat);
    body.position.y = RH / 2;
    G.add(body);

    // Frontplatte
    const fc = document.createElement('canvas'); fc.width = FW; fc.height = FH;
    this._faceCanvas = fc;
    const faceTex = keep(canvasTex(fc));
    this._faceTex = faceTex;
    const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(FACE.w, FACE.h)), keep(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.6 })));
    face.position.set(0, FACE.y0 + FACE.h / 2, FZ + 0.002);
    G.add(face);

    // Lautsprecher: Gitter + Ringe (je 1 Draw Call)
    const gc = document.createElement('canvas'); gc.width = gc.height = 256;
    drawGrill(gc.getContext('2d'), 256);
    const grillTex = keep(canvasTex(gc));
    const grillGeos = [-1, 1].map((sx) => {
      const g = new THREE.CircleGeometry(SPK.r - 0.02, 40);
      g.translate(sx * SPK.x, SPK.y, FZ + 0.012);
      return g;
    });
    const grills = new THREE.Mesh(keep(mergeGeometries(grillGeos)), keep(new THREE.MeshStandardMaterial({ map: grillTex, roughness: 0.7 })));
    G.add(grills);
    const ringGeos = [-1, 1].map((sx) => {
      const g = new THREE.TorusGeometry(SPK.r, 0.04, 10, 48);
      g.translate(sx * SPK.x, SPK.y, FZ + 0.015);
      return g;
    });
    // Knöpfe rechts oben mit in die Ring-Geometrie (gleiches Material)
    for (const x of [1.1, 1.34]) {
      const k = new THREE.CylinderGeometry(0.075, 0.085, 0.09, 20);
      k.rotateX(Math.PI / 2);
      k.translate(x, 1.42, FZ + 0.045);
      ringGeos.push(k);
    }
    const ringMat = keep(new THREE.MeshStandardMaterial({ color: GRUNGE ? '#a3a6ad' : '#ff8cc6', roughness: 0.3, metalness: GRUNGE ? 0.45 : 0.25 }));
    G.add(new THREE.Mesh(keep(mergeGeometries(ringGeos)), ringMat));

    // Kassettenschacht (Rahmen ragt nach vorn)
    const bayShape = rrShape(new THREE.Shape(), -BAY.ow / 2, -BAY.oh / 2, BAY.ow, BAY.oh, 0.06);
    bayShape.holes.push(rrShape(new THREE.Path(), -BAY.iw / 2, -BAY.ih / 2, BAY.iw, BAY.ih, 0.03));
    const bayGeo = keep(new THREE.ExtrudeGeometry(bayShape, { depth: BAY.depth - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 }));
    const bay = new THREE.Mesh(bayGeo, keep(new THREE.MeshStandardMaterial({ color: C.lav, roughness: 0.45 })));
    bay.position.set(0, BAY.y, FZ + 0.01);
    G.add(bay);

    // Einschub für die Kassette
    this.slot = new THREE.Object3D();
    this.slot.name = 'cassetteSlot';
    this.slot.position.set(0, BAY.y, FZ + 0.075);
    G.add(this.slot);

    // Klappe mit Fenster (Drehpunkt an der unteren Vorderkante)
    this.door = new THREE.Group();
    this.door.position.set(0, BAY.y - BAY.oh / 2 + 0.01, FZ + BAY.depth + 0.005);
    G.add(this.door);
    const dw = BAY.ow - 0.04, dh = BAY.oh - 0.03;
    const doorShape = rrShape(new THREE.Shape(), -dw / 2, 0, dw, dh, 0.05);
    doorShape.holes.push(rrShape(new THREE.Path(), -0.46, 0.1, 0.92, dh - 0.17, 0.04));
    const doorGeo = keep(new THREE.ExtrudeGeometry(doorShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 6 }));
    const doorFrame = new THREE.Mesh(doorGeo, keep(new THREE.MeshStandardMaterial({ color: GRUNGE ? '#3a3b40' : '#efe3ff', roughness: 0.4 })));
    this.door.add(doorFrame);
    // kleine Griffmulde + Neon-Linie auf der Klappe
    const lip = new THREE.Mesh(keep(new THREE.BoxGeometry(0.34, 0.035, 0.02)), keep(new THREE.MeshBasicMaterial({ color: C.pink, toneMapped: false })));
    lip.position.set(0, 0.05, 0.04);
    this.door.add(lip);
    const glass = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.93, dh - 0.16)),
      keep(new THREE.MeshStandardMaterial({ color: GRUNGE ? '#cfd6d8' : '#e7dcff', transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, depthWrite: false })));
    glass.position.set(0, 0.1 + (dh - 0.17) / 2, 0.015);
    glass.renderOrder = 3;
    this.door.add(glass);
    this._doorT = 0;

    // Bildschirm mit Röhren-Rahmen
    const bz = 0.12;
    const bezShape = rrShape(new THREE.Shape(), -SCREEN.w / 2 - 0.11, -SCREEN.h / 2 - 0.09, SCREEN.w + 0.22, SCREEN.h + 0.18, 0.12);
    bezShape.holes.push(rrShape(new THREE.Path(), -SCREEN.w / 2, -SCREEN.h / 2, SCREEN.w, SCREEN.h, 0.015));
    const bezel = new THREE.Mesh(
      keep(new THREE.ExtrudeGeometry(bezShape, { depth: bz, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 8 })),
      keep(new THREE.MeshStandardMaterial({ color: C.plum, roughness: 0.35, metalness: 0.1 })));
    bezel.position.set(0, SCREEN.y, FZ - 0.01);
    G.add(bezel);
    // Rückraum hinter dem Bildschirm (falls man schräg reinsieht)
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 288;
    this._screenCanvas = sc;
    this._screenTex = keep(canvasTex(sc));
    this._screenMat = keep(new THREE.MeshBasicMaterial({ map: this._screenTex, toneMapped: false }));
    this.screen = new THREE.Mesh(keep(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h)), this._screenMat);
    this.screen.name = 'screen';
    this.screen.position.set(0, SCREEN.y, FZ - 0.01 + bz + 0.012);
    G.add(this.screen);
    this._screenOn = false;

    // Tasten (ein Material, Atlas-Textur)
    const kc = document.createElement('canvas'); kc.width = 5 * 128; kc.height = 96;
    this._keyCanvas = kc;
    const keyTex = keep(canvasTex(kc));
    this._keyTex = keyTex;
    const keyMat = keep(new THREE.MeshStandardMaterial({ map: keyTex, roughness: 0.45 }));
    this.keys = {};
    const total = 5 * KEY.w + 4 * KEY.gap;
    KEY_NAMES.forEach((name, i) => {
      const geo = keep(new THREE.BoxGeometry(KEY.w, KEY.h, KEY.d));
      const uv = geo.attributes.uv;
      for (let v = 0; v < uv.count; v++) {
        const face = Math.floor(v / 4);
        if (face === 4) { // +z: Symbol
          uv.setXY(v, (i * 128 + 8 + uv.getX(v) * 116) / 640, 0.04 + uv.getY(v) * 0.92);
        } else {
          uv.setXY(v, (i * 128 + 3) / 640, 0.5);
        }
      }
      uv.needsUpdate = true;
      const m = new THREE.Mesh(geo, keyMat);
      m.name = 'key_' + name;
      m.userData.key = name;
      m.position.set(-total / 2 + KEY.w / 2 + i * (KEY.w + KEY.gap), KEY.y, FZ + KEY.d / 2 - 0.02);
      m.userData.rest = m.position.clone();
      m.userData.press = 0;
      m.userData.target = 0;
      m.userData.latched = false;
      m.userData.releaseAt = 0;
      this.keys[name] = m;
      G.add(m);
    });
    this._time = 0;

    // VU-Anzeige: 2 × 8 LEDs (Instanced)
    this._vuOn = [];
    this._vuOff = [];
    const vu = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.13, 0.055, 0.02)), keep(new THREE.MeshBasicMaterial({ toneMapped: false })), 16);
    const m4 = new THREE.Matrix4();
    for (let ch = 0; ch < 2; ch++) {
      for (let j = 0; j < 8; j++) {
        const idx = ch * 8 + j;
        m4.makeTranslation(-1.31 + ch * 0.18, 1.42 + j * 0.075, FZ + 0.012);
        vu.setMatrixAt(idx, m4);
        const on = new THREE.Color(j < 5 ? C.cyan : j < 7 ? C.yellow : C.pink);
        this._vuOn[idx] = on;
        this._vuOff[idx] = on.clone().multiplyScalar(0.16);
        vu.setColorAt(idx, this._vuOff[idx]);
      }
    }
    this._vu = vu;
    this._vuLevel = 0;
    this._vuTarget = 0;
    this._vuCh = [0, 0];
    G.add(vu);

    // Tragegriff (hinten oben, damit oben ein Stapel Platz hat)
    const hp = [
      new THREE.Vector3(-1.2, RH - 0.02, -0.22), new THREE.Vector3(-1.2, RH + 0.2, -0.22), new THREE.Vector3(-1.08, RH + 0.36, -0.22),
      new THREE.Vector3(0, RH + 0.4, -0.22),
      new THREE.Vector3(1.08, RH + 0.36, -0.22), new THREE.Vector3(1.2, RH + 0.2, -0.22), new THREE.Vector3(1.2, RH - 0.02, -0.22),
    ];
    const handleGeos = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp, false, 'centripetal'), 60, 0.06, 10, false)];
    for (const sx of [-1, 1]) {
      const b = new THREE.BoxGeometry(0.22, 0.1, 0.22); b.translate(sx * 1.2, RH, -0.22);
      handleGeos.push(b);
    }
    // Antenne (Teleskop) hinten rechts
    const dir = new THREE.Vector3(0.42, 1, -0.12).normalize();
    const base = new THREE.Vector3(1.38, RH, -0.32);
    // Lisas Zimmer: eingeschoben, sonst ragt sie quer übers Poster dahinter
    const segs = GRUNGE ? [[0.034, 0.28], [0.024, 0.11], [0.016, 0.09]] : [[0.032, 0.55], [0.024, 0.55], [0.016, 0.55]];
    let off = 0;
    const antGeos = [];
    for (const [r, len] of segs) {
      const c = new THREE.CylinderGeometry(r, r, len, 8);
      c.translate(0, len / 2 + off, 0);
      off += len - 0.04;
      antGeos.push(c);
    }
    const tip = new THREE.SphereGeometry(0.045, 10, 8); tip.translate(0, off + 0.04, 0); antGeos.push(tip);
    const antMerged = mergeGeometries(antGeos.map((g) => { const ng = g.index ? g.toNonIndexed() : g; return ng; }));
    antMerged.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    antMerged.translate(base.x, base.y, base.z);
    const pivot = new THREE.SphereGeometry(0.07, 12, 8); pivot.translate(base.x, base.y, base.z);
    const metal = keep(new THREE.MeshStandardMaterial({ color: GRUNGE ? '#c9ccd3' : '#e6e0f0', roughness: 0.25, metalness: 0.55 }));
    G.add(new THREE.Mesh(keep(mergeGeometries([antMerged, pivot.toNonIndexed()])), metal));
    const handleMat = keep(new THREE.MeshStandardMaterial({ color: C.lav, roughness: 0.4, metalness: 0.1 }));
    G.add(new THREE.Mesh(keep(mergeGeometries(handleGeos.map((g) => g.index ? g.toNonIndexed() : g))), handleMat));

    // Füße
    const feet = [-1, 1].map((sx) => { const b = new THREE.BoxGeometry(0.5, 0.06, 0.6); b.translate(sx * 1.1, 0.03, 0); return b; });
    this.group.add(new THREE.Mesh(keep(mergeGeometries(feet)), keep(new THREE.MeshStandardMaterial({ color: C.plum, roughness: 0.8 }))));

    // Weicher Fake-Schatten
    const shc = document.createElement('canvas'); shc.width = shc.height = 128;
    const sg = shc.getContext('2d');
    const rg = sg.createRadialGradient(64, 64, 10, 64, 64, 64);
    const sf = GRUNGE ? '50,24,8' : '20,5,30'; // Lisa: warmes Braun statt Lila
    rg.addColorStop(0, `rgba(${sf},0.55)`); rg.addColorStop(1, `rgba(${sf},0)`);
    sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(keep(new THREE.PlaneGeometry(RW * 1.35, RD * 2.2)),
      keep(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(shc)), transparent: true, depthWrite: false })));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.004;
    shadow.renderOrder = -1;
    this.group.add(shadow);

    /** Extra: Ablagepunkt oben auf dem Rekorder (für den Stapel im Hochformat), vor dem Griff. */
    this.topAnchor = new THREE.Object3D();
    this.topAnchor.position.set(0, RH, 0.15);
    G.add(this.topAnchor);

    this._redraw();
    if (document.fonts) {
      Promise.all(['700 32px "Fredoka"', '600 32px "Fredoka"', '400 32px "Special Elite"', '700 32px "Stardos Stencil"'].map((f) => document.fonts.load(f).catch(() => null)))
        .then(() => this._redraw());
    }
  }

  _redraw() {
    drawFace(this._faceCanvas.getContext('2d'));
    this._faceTex.needsUpdate = true;
    drawKeyAtlas(this._keyCanvas.getContext('2d'), 128, 96);
    this._keyTex.needsUpdate = true;
    drawScreen(this._screenCanvas.getContext('2d'), 512, 288, this._screenOn);
    this._screenTex.needsUpdate = true;
  }

  pressKey(name, latched = false) {
    const k = this.keys[name];
    if (!k) return;
    k.userData.target = 1;
    k.userData.latched = !!latched;
    k.userData.releaseAt = latched ? Infinity : this._time + 0.16;
  }

  releaseKeys() {
    for (const k of Object.values(this.keys)) {
      k.userData.latched = false;
      k.userData.target = 0;
    }
  }

  setDoor(t) {
    this._doorT = THREE.MathUtils.clamp(t, 0, 1);
    this.door.rotation.x = this._doorT * 1.25;
  }

  setScreenOn(on) {
    on = !!on;
    if (on === this._screenOn) return;
    this._screenOn = on;
    drawScreen(this._screenCanvas.getContext('2d'), 512, 288, on);
    this._screenTex.needsUpdate = true;
  }

  setVU(level) {
    this._vuTarget = THREE.MathUtils.clamp(level || 0, 0, 1);
  }

  tick(dt) {
    dt = Math.min(dt, 0.1);
    this._time += dt;
    // Tasten
    for (const k of Object.values(this.keys)) {
      const u = k.userData;
      if (!u.latched && u.target === 1 && this._time >= u.releaseAt) u.target = 0;
      const speed = u.target > u.press ? 30 : 14;
      u.press += (u.target - u.press) * Math.min(1, dt * speed);
      k.position.set(u.rest.x, u.rest.y - 0.018 * u.press, u.rest.z - 0.07 * u.press);
      k.rotation.x = 0.12 * u.press;
    }
    // VU: schneller Anstieg, langsamer Abfall, zwei Kanäle leicht verschieden
    const lit = [];
    for (let ch = 0; ch < 2; ch++) {
      const jitter = this._vuTarget > 0.01 ? (0.75 + 0.5 * Math.random()) : 0;
      const target = Math.min(1, this._vuTarget * jitter);
      const cur = this._vuCh[ch];
      this._vuCh[ch] = target > cur ? cur + (target - cur) * Math.min(1, dt * 25) : cur + (target - cur) * Math.min(1, dt * 5);
      lit[ch] = Math.round(this._vuCh[ch] * 8);
    }
    for (let ch = 0; ch < 2; ch++) for (let j = 0; j < 8; j++) {
      const idx = ch * 8 + j;
      this._vu.setColorAt(idx, j < lit[ch] ? this._vuOn[idx] : this._vuOff[idx]);
    }
    this._vu.instanceColor.needsUpdate = true;
    // Bildschirm schimmert im Aus-Zustand leicht
    if (!this._screenOn) {
      const s = 0.9 + 0.06 * Math.sin(this._time * 2.1) + 0.03 * Math.sin(this._time * 13.7);
      this._screenMat.color.setScalar(s);
    } else {
      this._screenMat.color.setScalar(1);
    }
  }

  dispose() {
    for (const d of this._disposables) d.dispose?.();
    this.group.removeFromParent();
  }
}

export function createRecorder() {
  return new Recorder();
}
