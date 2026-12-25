// 3D-Kassette: Gehäuse mit Fenster, Spulen, Bandwickel, bemalte Vorderseite
// (Etikett, Handschrift, Sticker), Rückseite mit „B“-Etikett und optionalem Perlen-Anhänger.
// Runde 2: durchsichtige Gehäuse (Spulen + Band sichtbar), eigene Bilder (Etikett/innen),
// Etikett-Schriften, erfundene Marke, Perlenformen/-materialien, wählbarer Anhänger,
// Grunge-Look für das Lisa-Design (design.stil.raum = 'grunge').
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { stickerImage, stickerMaske, schimmert } from '../stickers.js';
import { design, farben, text } from '../design.js';
import { istMix, songZahl } from '../mixtape.js';
import { LABEL_FONTS, MAX_BEADS } from '../katalog.js';
import { hatVorlage, zeichnePapier, zeichneSchrift } from './etiketten.js';

export const CASSETTE_SIZE = { w: 1.0, h: 0.64, d: 0.12 };
const W = CASSETTE_SIZE.w, H = CASSETTE_SIZE.h, D = CASSETTE_SIZE.d;

// Layout der Vorderseite in Kassetten-Einheiten (Mittelpunkt 0,0; y nach oben)
const WIN = { x: 0, y: 0.03, w: 0.56, h: 0.2, r: 0.05 };          // Fenster (echtes Loch)
const HUB_X = 0.18;                                                  // Spulenmitten ±x
const LABEL = { x0: -0.425, x1: 0.425, y0: -0.13, y1: 0.296, r: 0.03 };
const STRIPES = { y0: WIN.y - WIN.h / 2 - 0.018, y1: WIN.y + WIN.h / 2 + 0.018 };
const TRAP = { yTop: -0.165, yBot: -0.318, topHalf: 0.28, botHalf: 0.36 };
const R_MIN = 0.076, R_MAX = 0.192;                                  // Bandwickel-Radius
const BEVEL = 0.012;
const SCREWS = [[-0.462, 0.272], [0.462, 0.272], [-0.462, -0.272], [0.462, -0.272], [0, -0.205]];
const ROLLER = { x: 0.4, y: -0.235, r: 0.018 };                     // Umlenkrollen unten (nur bei durchsichtig sichtbar)

const TEX_W = 1024, TEX_H = 656;
const BACK_W = 512, BACK_H = 328;
// Etikett-Streifen + Rückseiten-Text kommen aus dem aktiven Design (designs/<name>/design.json)
const NEON = farben('kassetten', { etikettStreifen: ['#ff4fa3', '#ff9a5c', '#fff36b', '#3ff0ff'] }).etikettStreifen;
const RUECKSEITE = text('kassettenRueckseite', 'Lisas Mixtape');
// Stil des Designs: 'grunge' = Lisas 90er-Look (Schreibmaschine, Stencil, keine Herzchen im Grundstil)
const STIL = design.stil || {};
const GRUNGE = STIL.raum === 'grunge';
const MARKE = typeof STIL.kassettenMarke === 'string' ? STIL.kassettenMarke.slice(0, 24) : '';
const SMALL = GRUNGE ? '"Special Elite", monospace' : '"Fredoka", sans-serif';
const BRAND_FONT = '"Stardos Stencil", "Special Elite", sans-serif';
const FRAME = GRUNGE ? '#1d1b1f' : '#2b2035';                        // dunkler Rahmen ums Fenster
// Etikettfarben dunkler als das → helle Schrift (Schwelle mit dem jeweils besseren Kontrast)
const INK_GRENZE = 0.2;
const SCREW = GRUNGE ? ['#f2f2f0', '#a9a9ad', '#5d5d63'] : ['#ffffff', '#b9b2c4', '#6d6478'];

// Etikett-Schriften: ID → CSS-Schrift + Gewicht + Größenfaktor (Rock Salt ist sehr breit/hoch)
const FONT_TUNING = { marker: [400, 1], typewriter: [400, 0.92], stencil: [700, 1], scrawl: [400, 0.7], round: [600, 0.95] };
function labelFontOf(d) {
  const id = d.labelFont || STIL.etikettSchrift || 'marker';
  const f = LABEL_FONTS.find((x) => x.id === id) || LABEL_FONTS[0];
  const [weight, k] = FONT_TUNING[f.id] || [400, 1];
  // Marker exakt wie in Runde 1 (mit Fredoka als Ersatz)
  const css = f.id === 'marker' ? '"Permanent Marker", "Fredoka", cursive' : f.css;
  return { css, weight, k };
}

// ---------- Hilfsfunktionen ----------
function roundRectPath(shapeOrCtx, x, y, w, h, r) {
  const s = shapeOrCtx;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function shadeColor(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + amt, 0, 1));
  return '#' + c.getHexString();
}

function luminance(hex) {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; // linear genügt als Daumenregel
}

// Kassetten-Koordinaten → Pixel der Vorderseiten-Textur
const px = (x) => (x / W + 0.5) * TEX_W;
const py = (y) => (0.5 - y / H) * TEX_H;
const ps = (len) => (len / W) * TEX_W;

// UV-Generator: Deckflächen bekommen u = x/W + 0.5, v = y/H + 0.5 (passt zur Textur)
const CAP_UV = {
  generateTopUV(geometry, v, a, b, c) {
    const f = (i) => new THREE.Vector2(v[i * 3] / W + 0.5, v[i * 3 + 1] / H + 0.5);
    return [f(a), f(b), f(c)];
  },
  generateSideWallUV() {
    return [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  },
};

/** Geometrie mit einer Vertex-Farbe (für zusammengeführte Kleinteile = ein Draw Call). */
function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function mergeSimple(geos) {
  let vCount = 0, iCount = 0;
  const withColor = geos.every((g) => g.attributes.color);
  for (const g of geos) { vCount += g.attributes.position.count; iCount += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3);
  const col = withColor ? new Float32Array(vCount * 3) : null;
  const idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    if (col) col.set(g.attributes.color.array, vo * 3);
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; }
    else { for (let i = 0; i < g.attributes.position.count; i++) idx[io++] = i + vo; }
    vo += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function starShape(R, r, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / n, rad = i % 2 ? r : R;
    if (i === 0) s.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else s.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  s.closePath();
  return s;
}

function heartShape(k = 1) {
  const hs = new THREE.Shape();
  hs.moveTo(0, -0.045 * k);
  hs.bezierCurveTo(-0.02 * k, -0.03 * k, -0.042 * k, -0.012 * k, -0.04 * k, 0.008 * k);
  hs.bezierCurveTo(-0.038 * k, 0.03 * k, -0.01 * k, 0.034 * k, 0, 0.014 * k);
  hs.bezierCurveTo(0.01 * k, 0.034 * k, 0.038 * k, 0.03 * k, 0.04 * k, 0.008 * k);
  hs.bezierCurveTo(0.042 * k, -0.012 * k, 0.02 * k, -0.03 * k, 0, -0.045 * k);
  return hs;
}

function extrudeCentered(shape, depth, bevel, curve = 8) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: curve });
  g.translate(0, 0, -depth / 2);
  return g;
}

// ---------- Gemeinsame Ressourcen (einmal für alle Kassetten) ----------
let SHARED = null;
function shared() {
  if (SHARED) return SHARED;

  // Gehäuse: abgerundetes Rechteck mit Fensterloch, Rundung über Bevel
  const outer = roundRectPath(new THREE.Shape(), -W / 2 + BEVEL, -H / 2 + BEVEL, W - 2 * BEVEL, H - 2 * BEVEL, 0.035);
  const hole = roundRectPath(new THREE.Path(), WIN.x - WIN.w / 2, WIN.y - WIN.h / 2, WIN.w, WIN.h, WIN.r);
  outer.holes.push(hole);
  const depth = D - 2 * BEVEL;
  const body = new THREE.ExtrudeGeometry(outer, {
    depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 2,
    curveSegments: 6, UVGenerator: CAP_UV,
  });
  body.translate(0, 0, -depth / 2);
  // Deckel-Gruppe teilen: erste Hälfte = hinten (z−), zweite = vorne (z+)
  const lid = body.groups[0], side = body.groups[1];
  const half = lid.count / 2;
  body.clearGroups();
  body.addGroup(lid.start, half, 2);          // Rückseite
  body.addGroup(lid.start + half, half, 0);   // Vorderseite
  body.addGroup(side.start, side.count, 1);   // Seiten/Kanten

  // Trapez-Ausbuchtung unten
  const trapShape = new THREE.Shape();
  trapShape.moveTo(-TRAP.botHalf, TRAP.yBot);
  trapShape.lineTo(TRAP.botHalf, TRAP.yBot);
  trapShape.lineTo(TRAP.topHalf, TRAP.yTop);
  trapShape.lineTo(-TRAP.topHalf, TRAP.yTop);
  trapShape.closePath();
  const trap = new THREE.ExtrudeGeometry(trapShape, {
    depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, UVGenerator: CAP_UV,
  });
  trap.translate(0, 0, D / 2 - 0.006);

  const glass = new THREE.BoxGeometry(WIN.w - 0.004, WIN.h - 0.004, D - 0.008);
  glass.translate(WIN.x, WIN.y, 0);

  const wickel = new THREE.CylinderGeometry(1, 1, 0.062, 40, 1);
  wickel.rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.066, 0.066, 0.078, 24, 1);
  hub.rotateX(Math.PI / 2);
  hub.clearGroups(); // ein Material, ein Draw Call

  // Folien für durchsichtige Gehäuse: Etikett/Sticker deckend vor dem Plastik (vorne + hinten)
  const overlayFront = new THREE.PlaneGeometry(W, H);
  const overlayBack = new THREE.PlaneGeometry(W, H);
  const uvB = overlayBack.attributes.uv;
  for (let i = 0; i < uvB.count; i++) uvB.setX(i, 1 - uvB.getX(i)); // gleiche Abbildung wie die Rückseite des Gehäuses
  overlayBack.rotateY(Math.PI);
  // Innenbild (hinter den Spulen)

  // Innenleben, das man nur bei durchsichtigem Gehäuse sieht (ein Draw Call)
  const parts = [];
  const zDepth = D - 0.016;
  for (const [x, y] of SCREWS) {
    const post = new THREE.CylinderGeometry(0.02, 0.02, zDepth, 12, 1); post.rotateX(Math.PI / 2); post.translate(x, y, 0);
    parts.push(tint(post, '#d9d6de'));
  }
  for (const sx of [-1, 1]) {
    const roll = new THREE.CylinderGeometry(ROLLER.r, ROLLER.r, 0.07, 14, 1); roll.rotateX(Math.PI / 2); roll.translate(sx * ROLLER.x, ROLLER.y, 0);
    parts.push(tint(roll, '#f4f1ea'));
    const pin = new THREE.CylinderGeometry(0.007, 0.007, zDepth, 8, 1); pin.rotateX(Math.PI / 2); pin.translate(sx * 0.25, -0.262, 0);
    parts.push(tint(pin, '#bdbcc4'));
    // innere Rahmenleiste links/rechts
    const rail = new THREE.BoxGeometry(0.012, 0.36, zDepth * 0.9); rail.translate(sx * 0.405, 0.02, 0);
    parts.push(tint(rail, '#cfcbd6'));
  }
  // Band unten (läuft über Rollen und Andruckfilz)
  const bottomTape = new THREE.BoxGeometry(2 * ROLLER.x, 0.004, 0.058); bottomTape.translate(0, ROLLER.y - ROLLER.r - 0.002, 0);
  parts.push(tint(bottomTape, '#3a2016'));
  const felt = new THREE.BoxGeometry(0.07, 0.014, 0.05); felt.translate(0, ROLLER.y - ROLLER.r - 0.011, 0);
  parts.push(tint(felt, '#e8dcc4'));
  const spring = new THREE.BoxGeometry(0.11, 0.006, 0.04); spring.translate(0, ROLLER.y - ROLLER.r - 0.022, 0);
  parts.push(tint(spring, '#b9bcc4'));
  const innerParts = mergeSimple(parts);
  parts.forEach((g) => g.dispose());
  const tapeSeg = new THREE.BoxGeometry(1, 0.004, 0.058); // Länge wird per scale.x gesetzt

  // Hub-Textur (weiße Nabe mit Zähnen)
  const hc = document.createElement('canvas');
  hc.width = hc.height = 128;
  const g = hc.getContext('2d');
  g.fillStyle = '#fbf7ff';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#d9cfe6'; g.lineWidth = 5;
  g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#3a2a45';
  g.beginPath(); g.arc(64, 64, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fbf7ff';
  for (let i = 0; i < 6; i++) {
    g.save(); g.translate(64, 64); g.rotate((i * Math.PI) / 3);
    g.fillRect(-5, -31, 10, 13);
    g.restore();
  }
  g.fillStyle = '#e9e0f2';
  for (let i = 0; i < 3; i++) {
    g.save(); g.translate(64, 64); g.rotate((i * Math.PI * 2) / 3 + 0.5);
    g.beginPath(); g.arc(0, -45, 5, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  const hubTex = new THREE.CanvasTexture(hc);
  hubTex.colorSpace = THREE.SRGBColorSpace;

  SHARED = {
    body, trap, glass, wickel, hub, overlayFront, overlayBack, innerParts, tapeSeg, strings: new Map(),
    glassMat: new THREE.MeshStandardMaterial({ color: 0xf4ecff, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, depthWrite: false }),
    wickelMat: new THREE.MeshStandardMaterial({ color: 0x3a2016, roughness: 0.32, metalness: 0.25 }),
    hubMat: new THREE.MeshStandardMaterial({ map: hubTex, roughness: 0.5 }),
    stringMat: new THREE.MeshStandardMaterial({ color: GRUNGE ? 0x2a2629 : 0xfff4fb, roughness: 0.6 }),
    innerPartsMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 }),
  };
  return SHARED;
}

// ---------- Perlen & Anhänger (Geometrien/Materialien werden geteilt) ----------
const BEAD_PITCH = 0.052, STRING_TOP = 0.045;
const BEAD_SIZE = 0.024;

// Schnur (mit Öse oben) je Länge einmal bauen
function stringGeometry(len) {
  const S = shared();
  const key = len.toFixed(3);
  if (S.strings.has(key)) return S.strings.get(key);
  const cyl = new THREE.CylinderGeometry(0.0045, 0.0045, len, 6, 1);
  cyl.translate(0, -len / 2, 0);
  const ring = new THREE.TorusGeometry(0.018, 0.005, 6, 16);
  ring.translate(0, 0.012, 0);
  // zwei Geometrien zusammenführen (ohne Addon)
  const merged = mergeSimple([cyl, ring]);
  cyl.dispose(); ring.dispose();
  S.strings.set(key, merged);
  return merged;
}

/**
 * Umgebungsbild für echtes Metall: ein kleines gemaltes „Zimmer“ mit Fenster, Lampen und Lichterkette, das sich
 * in den Perlen spiegelt. Three.js rechnet es selbst in eine Environment Map mit Rauheits-Stufen (PMREM) um.
 */
function metallUmgebung() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, '#fff3dc'); v.addColorStop(0.28, '#c9a884'); v.addColorStop(0.47, '#6e5a4c');
  v.addColorStop(0.52, '#1c1617'); v.addColorStop(0.75, '#4a3528'); v.addColorStop(1, '#8a6a4c');
  g.fillStyle = v; g.fillRect(0, 0, 512, 256);
  const licht = (x, y, w, h, f) => { g.shadowColor = f; g.shadowBlur = 14; g.fillStyle = f; g.fillRect(x, y, w, h); };
  licht(40, 46, 46, 58, '#ffffff'); licht(92, 46, 30, 58, '#eaf4ff');   // Fenster
  licht(176, 30, 74, 26, '#ffffff');                                   // Softbox oben
  licht(322, 60, 34, 46, '#fff0cf'); licht(430, 36, 52, 40, '#ffffff'); // Lampen
  licht(214, 150, 60, 8, '#ffcf8a');
  for (let i = 0; i < 18; i++) { g.beginPath(); g.fillStyle = '#ffe2a4'; g.arc(i * 29 + 8, 112 + Math.sin(i) * 9, 2.6, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

let BEADS = null;
function beadRes() {
  if (BEADS) return BEADS;
  // Holz-Maserung (Graustufen, wird mit der Perlenfarbe multipliziert)
  const wc = document.createElement('canvas'); wc.width = wc.height = 64;
  const wg = wc.getContext('2d');
  wg.fillStyle = '#e9e9e9'; wg.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 14; i++) {
    wg.strokeStyle = `rgba(90,60,40,${0.12 + (i % 3) * 0.08})`; wg.lineWidth = 1 + (i % 2);
    wg.beginPath(); wg.moveTo(0, i * 4.6 + 2);
    wg.bezierCurveTo(20, i * 4.6 + 5, 40, i * 4.6 - 1, 64, i * 4.6 + 2); wg.stroke();
  }
  const woodTex = new THREE.CanvasTexture(wc);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;

  const heart = extrudeCentered(heartShape(0.62), 0.018, 0.006, 6);
  heart.translate(0, 0.004, 0);
  const star = extrudeCentered(starShape(0.03, 0.014), 0.016, 0.005, 2);
  BEADS = {
    geo: {
      // 'round' + 'glossy' = exakt die Perle aus Runde 1 (facettiert)
      round: new THREE.IcosahedronGeometry(BEAD_SIZE, 1),
      roundMetal: new THREE.SphereGeometry(BEAD_SIZE, 22, 16), // glatt, sonst sieht man Facetten statt Spiegelung
      heart, star,
      cube: new RoundedBoxGeometry(0.04, 0.04, 0.04, 2, 0.008),
      letter: new RoundedBoxGeometry(0.046, 0.046, 0.03, 2, 0.007),
    },
    mat: {
      glossy: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.05, flatShading: true }),
      matte: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 }),
      pearl: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.18, emissive: 0x2a2622, emissiveIntensity: 0.6 }),
      clear: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }),
      // echtes Metall: spiegelt das gemalte Zimmer, dazu Glanzlichter der Lampen
      metal: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.13, metalness: 1, envMap: metallUmgebung(), envMapIntensity: 1.7 }),
      wood: new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodTex, roughness: 0.85, metalness: 0 }),
    },
    solid: new Map(),   // Material je (Material-ID, Farbe) für Buchstabenperlen-Seiten
    letters: new Map(), // Material je (Buchstabe, Farbe, Material)
  };
  return BEADS;
}

function solidBeadMat(m, color) {
  const R = beadRes();
  const key = m + color;
  let mat = R.solid.get(key);
  if (!mat) {
    mat = (R.mat[m] || R.mat.glossy).clone();
    mat.flatShading = false;
    mat.color.set(color);
    R.solid.set(key, mat);
  }
  return mat;
}

/** Textur mit einem gut lesbaren Buchstaben (Perlen + Buchstaben-Anhänger). */
function letterCanvas(letter, bg, size, round) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, size, size);
  if (round) { // feiner Rand auf dem Anhänger
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = size * 0.04;
    g.beginPath(); g.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2); g.stroke();
  }
  const dark = luminance(bg) > 0.35;
  g.fillStyle = dark ? '#1d1a20' : '#ffffff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = GRUNGE ? `700 ${Math.round(size * 0.74)}px "Stardos Stencil", sans-serif` : `700 ${Math.round(size * 0.7)}px "Fredoka", sans-serif`;
  g.fillText(letter, size / 2, size * 0.54);
  return c;
}

function letterMat(letter, color, m) {
  const R = beadRes();
  const key = letter + color + m + (assetsReady ? '1' : '0');
  let mat = R.letters.get(key);
  if (!mat) {
    const t = new THREE.CanvasTexture(letterCanvas(letter, m === 'clear' ? shadeColor(color, 0.1) : color, 64, false));
    t.colorSpace = THREE.SRGBColorSpace;
    const base = R.mat[m] || R.mat.glossy;
    mat = new THREE.MeshStandardMaterial({ map: t, roughness: base.roughness, metalness: Math.min(base.metalness, 0.3) });
    if (m === 'metal') { mat.envMap = base.envMap; mat.envMapIntensity = 1.5; mat.metalness = 0.85; mat.roughness = 0.2; }
    if (m === 'wood') mat.roughness = 0.85;
    R.letters.set(key, mat);
  }
  return mat;
}

// Anhänger: je Form eine geteilte Geometrie mit Vertex-Farben
const PENDANT_COLORS = GRUNGE
  ? { heart: '#8e2f2b', star: '#c9a24a', moon: '#cfd2d8', cherry: '#8e1f24', stem: '#4b6b3f', smiley: '#d4a531', face: '#1d1b1f', bolt: '#cfd2d8', note: '#cfd2d8', pick: '#b3392f', letter: '#cfd2d8' }
  : { heart: '#ff7fbf', star: '#ffd83b', moon: '#fff2a0', cherry: '#ff3b5c', stem: '#4fbf6a', smiley: '#ffe14d', face: '#40204f', bolt: '#fff36b', note: '#b07cff', pick: '#ff8fd0', letter: '#e9e4f2' };

let PENDANTS_RES = null;
function pendantRes() {
  if (PENDANTS_RES) return PENDANTS_RES;
  const P = PENDANT_COLORS;
  const geo = {};
  // Herz aus Runde 1 (eigenes Material wie bisher)
  const heart = new THREE.ExtrudeGeometry(heartShape(1), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 });
  heart.translate(0, 0, -0.004);
  geo.heart = heart;
  geo.star = tint(extrudeCentered(starShape(0.05, 0.022), 0.01, 0.004, 2), P.star);
  // Mond (Sichel)
  {
    const R = 0.046, cx = 0.024, r = 0.038;
    const x = (R * R - r * r + cx * cx) / (2 * cx), y = Math.sqrt(R * R - x * x);
    const s = new THREE.Shape();
    s.moveTo(x, y);
    s.absarc(0, 0, R, Math.atan2(y, x), Math.PI * 2 - Math.atan2(y, x), false);
    s.absarc(cx, 0, r, Math.atan2(-y, x - cx), Math.atan2(y, x - cx), true);
    const m = extrudeCentered(s, 0.01, 0.004, 16);
    m.rotateZ(-0.35);
    geo.moon = tint(m, P.moon);
  }
  // Kirschen
  {
    const parts = [];
    const b1 = new THREE.SphereGeometry(0.024, 14, 10); b1.translate(-0.022, -0.022, 0); parts.push(tint(b1, P.cherry));
    const b2 = new THREE.SphereGeometry(0.024, 14, 10); b2.translate(0.022, -0.028, 0); parts.push(tint(b2, P.cherry));
    const top = new THREE.Vector3(0.002, 0.042, 0);
    for (const b of [new THREE.Vector3(-0.022, 0, 0), new THREE.Vector3(0.022, -0.006, 0)]) {
      const len = top.distanceTo(b);
      const st = new THREE.CylinderGeometry(0.004, 0.004, len, 6); st.translate(0, len / 2, 0);
      st.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(b).normalize()));
      st.translate(b.x, b.y, b.z);
      parts.push(tint(st, P.stem));
    }
    const leaf = new THREE.SphereGeometry(1, 8, 6); leaf.scale(0.018, 0.008, 0.004); leaf.rotateZ(0.5); leaf.translate(0.018, 0.044, 0);
    parts.push(tint(leaf, P.stem));
    geo.cherry = mergeSimple(parts);
    parts.forEach((g) => g.dispose());
  }
  // Smiley (Scheibe mit Gesicht vorne und hinten)
  {
    const parts = [];
    const disc = new THREE.CylinderGeometry(0.044, 0.044, 0.012, 28); disc.rotateX(Math.PI / 2);
    parts.push(tint(disc, P.smiley));
    for (const z of [1, -1]) {
      for (const ex of [-0.014, 0.014]) {
        const e = new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 10); e.rotateX(Math.PI / 2); e.scale(1, 1.6, 1); e.translate(ex, 0.01, z * 0.007);
        parts.push(tint(e, P.face));
      }
      const mouth = new THREE.TorusGeometry(0.022, 0.0035, 6, 16, Math.PI * 0.8);
      mouth.rotateZ(Math.PI + Math.PI * 0.1); mouth.translate(0, 0.002, z * 0.007);
      parts.push(tint(mouth, P.face));
    }
    geo.smiley = mergeSimple(parts);
    parts.forEach((g) => g.dispose());
  }
  // Blitz
  {
    const s = new THREE.Shape();
    const pts = [[0.012, 0.05], [-0.03, 0.0], [-0.004, 0.0], [-0.016, -0.05], [0.032, 0.008], [0.006, 0.008], [0.024, 0.05]];
    s.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
    s.closePath();
    geo.bolt = tint(extrudeCentered(s, 0.01, 0.003, 2), P.bolt);
  }
  // Musiknote (Achtelnote)
  {
    const parts = [];
    const head = new THREE.Shape(); head.absellipse(0, 0, 0.019, 0.014, 0, Math.PI * 2, false, 0);
    const hg = extrudeCentered(head, 0.01, 0.003, 14); hg.rotateZ(0.35); hg.translate(-0.008, -0.03, 0);
    parts.push(tint(hg, P.note));
    const stem = new THREE.BoxGeometry(0.008, 0.07, 0.012); stem.translate(0.0095, 0.004, 0);
    parts.push(tint(stem, P.note));
    const flag = new THREE.Shape();
    flag.moveTo(0.0055, 0.04); flag.bezierCurveTo(0.02, 0.03, 0.04, 0.02, 0.03, -0.006);
    flag.bezierCurveTo(0.03, 0.012, 0.02, 0.02, 0.0055, 0.022); flag.closePath();
    parts.push(tint(extrudeCentered(flag, 0.008, 0.002, 6), P.note));
    geo.note = mergeSimple(parts);
    parts.forEach((g) => g.dispose());
  }
  // Plektrum
  {
    const s = new THREE.Shape();
    s.moveTo(0, -0.05);
    s.bezierCurveTo(-0.022, -0.026, -0.044, 0.0, -0.042, 0.022);
    s.bezierCurveTo(-0.04, 0.042, -0.02, 0.046, 0, 0.046);
    s.bezierCurveTo(0.02, 0.046, 0.04, 0.042, 0.042, 0.022);
    s.bezierCurveTo(0.044, 0.0, 0.022, -0.026, 0, -0.05);
    geo.pick = tint(extrudeCentered(s, 0.006, 0.003, 10), P.pick);
  }
  // Buchstaben-Anhänger: runde Marke, vorne/hinten Buchstabe
  const tag = new THREE.CylinderGeometry(0.042, 0.042, 0.01, 32, 1);
  tag.rotateX(Math.PI / 2); // Gruppen: 0 = Rand, 1 = vorne (+z), 2 = hinten (−z)
  {
    // Deckel-UVs neu setzen: die Zylinder-Standard-UVs liegen um 90° verdreht.
    // Vorne: u = x, v = y; hinten von hinten gesehen: u = −x → Buchstabe auf beiden Seiten lesbar.
    const pos = tag.attributes.position, nor = tag.attributes.normal, uv = tag.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const nz = nor.getZ(i);
      if (Math.abs(nz) < 0.5) continue;
      const u = 0.5 + (nz > 0 ? 1 : -1) * pos.getX(i) / 0.084;
      uv.setXY(i, u, 0.5 + pos.getY(i) / 0.084);
    }
    uv.needsUpdate = true;
  }
  geo.letter = tag;

  PENDANTS_RES = {
    geo,
    // Herz-Material wie in Runde 1 (Emilia); im Grunge-Look dunkles Rot
    heartMat: GRUNGE
      ? new THREE.MeshStandardMaterial({ color: P.heart, roughness: 0.35, metalness: 0.35, emissive: 0x2a0806, emissiveIntensity: 0.6 })
      : new THREE.MeshStandardMaterial({ color: 0xff7fbf, roughness: 0.25, metalness: 0.3, emissive: 0x5a1036, emissiveIntensity: 0.5 }),
    mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3, emissive: 0x181818, emissiveIntensity: 0.6 }),
    tagEdge: new THREE.MeshStandardMaterial({ color: P.letter, roughness: 0.28, metalness: 0.5, emissive: 0x1c1c1c, emissiveIntensity: 1 }),
    letterMats: new Map(),
  };
  return PENDANTS_RES;
}

function pendantLetterMats(letter) {
  const R = pendantRes();
  const key = letter + (assetsReady ? '1' : '0');
  let m = R.letterMats.get(key);
  if (!m) {
    const c = letterCanvas(letter, PENDANT_COLORS.letter, 128, true);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    // (UVs der Deckel sind in pendantRes() schon für beide Seiten richtig herum gesetzt)
    const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.35, emissive: 0x141414, emissiveIntensity: 1 });
    m = [R.tagEdge, face, face];
    R.letterMats.set(key, m);
  }
  return m;
}

// ---------- Assets ----------
let assetsPromise = null;
let assetsReady = false;
export function preloadCassetteAssets() {
  if (!assetsPromise) {
    const fontList = [
      '64px "Permanent Marker"', '400 32px "Fredoka"', '600 32px "Fredoka"', '700 32px "Fredoka"',
      '400 32px "Special Elite"', '400 32px "Stardos Stencil"', '700 32px "Stardos Stencil"', '400 32px "Rock Salt"',
    ];
    const fonts = fontList.map((f) => (document.fonts ? document.fonts.load(f).catch(() => null) : Promise.resolve()));
    // Sticker werden erst geladen, wenn eine Kassette sie braucht (getSticker) – es sind inzwischen ~150
    assetsPromise = Promise.all(fonts).then(() => { assetsReady = true; });
  }
  return assetsPromise;
}

// gecachte, bereits geladene Sticker-Bilder (für synchrones Zeichnen)
const loadedStickers = new Map();
const masken = new Map(); // Schimmer-Masken der Holo-/Glitzer-Sticker
async function getSticker(type) {
  if (loadedStickers.has(type)) return loadedStickers.get(type);
  try {
    const img = await stickerImage(type);
    if (schimmert(type)) masken.set(type, await stickerMaske(type));
    loadedStickers.set(type, img);
    return img;
  } catch { return null; }
}

// Eigene Bilder (data-URLs): einmal dekodieren, Cache pro URL (klein gehalten)
const imageCache = new Map();
function loadImage(url) {
  if (!url) return Promise.resolve(null);
  let p = imageCache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => (img.decode ? img.decode().catch(() => null) : Promise.resolve()).then(() => resolve(img));
      img.onerror = () => { imageCache.delete(url); resolve(null); };
      img.src = url;
    });
    imageCache.set(url, p);
    if (imageCache.size > 16) imageCache.delete(imageCache.keys().next().value);
  }
  return p;
}

// ---------- Zeichnen ----------
function fitFont(ctx, text, family, weight, maxW, start, min) {
  let size = start;
  for (; size > min; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxW) return size;
  }
  ctx.font = `${weight} ${min}px ${family}`;
  return min;
}

function splitTwoLines(text) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    const mid = Math.ceil(text.length / 2);
    return [text.slice(0, mid) + '-', text.slice(mid)];
  }
  let best = [text, ''], bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) { bestDiff = diff; best = [a, b]; }
  }
  return best;
}

function ellipsize(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

function drawHeart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0.35);
  ctx.bezierCurveTo(-0.6, -0.05, -0.5, -0.6, 0, -0.3);
  ctx.bezierCurveTo(0.5, -0.6, 0.6, -0.05, 0, 0.35);
  ctx.fill();
  ctx.restore();
}

function drawScrew(ctx, x, y, r, base) {
  if (base) {
    ctx.fillStyle = shadeColor(base, -0.18);
    ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, Math.PI * 2); ctx.fill();
  }
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, SCREW[0]); g.addColorStop(1, SCREW[1]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = SCREW[2]; ctx.lineWidth = r * 0.28; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.6, y - r * 0.2); ctx.lineTo(x + r * 0.6, y + r * 0.2);
  ctx.moveTo(x - r * 0.2, y + r * 0.6); ctx.lineTo(x + r * 0.2, y - r * 0.6);
  ctx.stroke();
}

function drawShellBase(ctx, w, h, shell) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, shadeColor(shell, 0.07));
  g.addColorStop(0.55, shell);
  g.addColorStop(1, shadeColor(shell, -0.06));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // eingeprägte Kante
  ctx.strokeStyle = shadeColor(shell, -0.1);
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = w * 0.004;
  ctx.beginPath();
  roundRectPath(ctx, w * 0.018, h * 0.028, w * 0.964, h * 0.944, w * 0.03);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * Umriss des Gehäuses (Pixel der Vorderseiten-Textur): bei durchsichtig wird am Ende alles
 * außerhalb weggeschnitten. Bewusst per 'destination-in' statt ctx.clip() – mit aktivem Clip
 * kamen in Chrome Pfad-Füllungen nicht in der WebGL-Textur an.
 */
function cutToOutline(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  roundRectPath(ctx, px(-W / 2 + BEVEL), py(H / 2 - BEVEL), ps(W - 2 * BEVEL), ps(H - 2 * BEVEL), ps(0.035));
  ctx.fill();
  ctx.restore();
}

// eine gemeinsame Hilfsfläche fürs Etikettbild (spart Speicher)
let LABEL_SCRATCH = null;
function labelScratch(w, h) {
  if (!LABEL_SCRATCH) LABEL_SCRATCH = document.createElement('canvas');
  if (LABEL_SCRATCH.width !== w || LABEL_SCRATCH.height !== h) { LABEL_SCRATCH.width = w; LABEL_SCRATCH.height = h; }
  return LABEL_SCRATCH;
}

/** Bild füllt das Rechteck („cover“), mittig zugeschnitten. */
function drawCover(ctx, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

// zufällige, aber feste Papierfasern fürs Grunge-Etikett
function paperGrain(ctx, x, y, w, h, seed) {
  let a = seed | 0;
  const r = () => { a = (a * 1664525 + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 65536; };
  ctx.save();
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(80,60,30,0.07)' : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + r() * w, y + r() * h, 1 + r() * 3, 1 + r() * 2);
  }
  // leicht vergilbte Ränder
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.3, x + w / 2, y + h / 2, w * 0.62);
  g.addColorStop(0, 'rgba(120,90,40,0)'); g.addColorStop(1, 'rgba(120,90,40,0.16)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function hashStr(s) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** Beschriftung: einzeilig so groß wie möglich, sonst zwei Zeilen. */
function drawTitle(ctx, text, lf, { x, y, h, maxW, ink, rot = -0.025, kontur = '' }) {
  const fam = lf.css, wt = lf.weight;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Schrift direkt auf einem Foto: Umrandung in der Gegenfarbe, damit sie auf jedem Bild lesbar bleibt
  const schreib = (t, ty) => {
    if (kontur) { ctx.strokeStyle = kontur; ctx.lineWidth = Math.max(8, size * 0.2); ctx.lineJoin = 'round'; ctx.strokeText(t, 0, ty); }
    ctx.fillText(t, 0, ty);
  };
  let size = fitFont(ctx, text, fam, wt, maxW, Math.round(h * 0.78 * lf.k), Math.round(Math.min(46, h * 0.5) * lf.k));
  ctx.font = `${wt} ${size}px ${fam}`;
  if (ctx.measureText(text).width > maxW) {
    const [a, b] = splitTwoLines(text);
    const min = Math.min(20, Math.round(h * 0.4 * lf.k));
    size = Math.min(fitFont(ctx, a, fam, wt, maxW, Math.round(h * 0.46 * lf.k), min), fitFont(ctx, b, fam, wt, maxW, Math.round(h * 0.46 * lf.k), min));
    ctx.font = `${wt} ${size}px ${fam}`;
    const z = fam.includes('Rock Salt') ? 1.25 : 1; // sehr hohe Buchstaben → mehr Zeilenabstand
    schreib(ellipsize(ctx, a, maxW), -size * 0.5 * z);
    schreib(ellipsize(ctx, b, maxW), size * 0.52 * z);
  } else {
    schreib(text, size * 0.04);
  }
  ctx.restore();
}

function titelText(data) {
  return ((data.labelText && data.labelText.trim()) || data.title || 'Mixtape').replace(/\s+/g, ' ');
}

/** Kleine Zeile unten auf dem Etikett: Songtitel, beim Mixtape die Anzahl der Songs. */
function unterText(data) {
  if (!istMix(data)) return data.title;
  const n = songZahl(data);
  return `Mixtape · ${n} ${n === 1 ? 'Song' : 'Songs'}`;
}

/** Maße, Farben und Schreib-Helfer für die Etikett-Vorlagen (Koordinaten relativ zur Etikett-Ecke). */
function vorlagenHilfen(ctx, data, lx, ly, lw, lh) {
  const farbe = data.labelColor || '#fff6e0';
  const dunkel = luminance(farbe) < INK_GRENZE;
  const K = {
    x: lx, y: ly, w: lw, h: lh, r: ps(LABEL.r), farbe, dunkel, klar: data.shellType === 'clear',
    rot: dunkel ? '#f0886a' : '#a63a26',
    tinte: dunkel ? '#f2ecdf' : '#1b191d',
    fx: px(WIN.x - WIN.w / 2 - 0.022) - lx, fy: py(WIN.y + WIN.h / 2 + 0.022) - ly, fw: ps(WIN.w + 0.044), fh: ps(WIN.h + 0.044),
    seed: hashStr(data.id || 'x'),
    silber(c) { // Silberstift; auf hellem Etikett dunkles Grau, damit man es noch lesen kann
      const g = c.createLinearGradient(0, 0, lw, lh);
      const f = dunkel ? ['#f4f5f8', '#a9adb6', '#ffffff', '#b9bdc6', '#eceef2'] : ['#4d5058', '#777b85', '#3f424a', '#6b6f79', '#4d5058'];
      f.forEach((x, i) => g.addColorStop(i / 4, x));
      return g;
    },
    titel({ x = lw / 2, y, h, max, farbe: f = K.tinte, rot = -0.016 }) {
      drawTitle(ctx, titelText(data), labelFontOf(data), { x, y, h, maxW: max, ink: f, rot });
    },
    unterzeile(y, { seite = true, laenge = true, font = SMALL, px: gr = 27, max = 0, mitte = lw / 2, farbe: f = K.tinte } = {}) {
      ctx.save();
      ctx.fillStyle = f; ctx.textBaseline = 'middle';
      ctx.font = `400 ${gr}px ${font}`;
      if (seite) { ctx.textAlign = 'left'; ctx.fillText('SIDE A', 28, y); }
      if (laenge) { ctx.textAlign = 'right'; ctx.fillText('90 MIN', lw - 28, y); }
      const unten = unterText(data);
      if (unten) { ctx.textAlign = 'center'; ctx.fillText(ellipsize(ctx, unten, max || lw * (seite || laenge ? 0.56 : 0.66)), mitte, y); }
      ctx.restore();
    },
  };
  return K;
}

/** Kleines Vorschaubild einer Etikett-Vorlage für die Auswahl im Etikett-Tab. */
export function etikettVorschau(data, breite = 220) {
  const voll = document.createElement('canvas');
  voll.width = TEX_W; voll.height = TEX_H;
  drawFront(voll.getContext('2d'), data, null);
  const c = document.createElement('canvas');
  // nur Etikett + schmaler Gehäuserand
  const x = px(LABEL.x0 - 0.02), y = py(LABEL.y1 + 0.02), w = ps(LABEL.x1 - LABEL.x0 + 0.04), h = ps(LABEL.y1 - LABEL.y0 + 0.04);
  c.width = breite; c.height = Math.round((breite * h) / w);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(voll, x, y, w, h, 0, 0, c.width, c.height);
  voll.width = voll.height = 0;
  return c;
}

/** Vorderseite ohne Sticker (Gehäuse, Etikett, Schrift). Danach folgt drawStickers(). */
function drawFront(ctx, data, labelImg) {
  const shell = data.shellColor || '#ff9ec7';
  const label = data.labelColor || '#fff6e0';
  const clear = data.shellType === 'clear';
  ctx.clearRect(0, 0, TEX_W, TEX_H);
  ctx.save();
  if (!clear) {
    // (bei durchsichtig sind nur Etikett, Schrauben und Sticker deckend, der Rest bleibt leer)
    drawShellBase(ctx, TEX_W, TEX_H, shell);

    // Trapez-Bereich
    ctx.fillStyle = shadeColor(shell, -0.04);
    ctx.beginPath();
    ctx.moveTo(px(-TRAP.botHalf), py(TRAP.yBot)); ctx.lineTo(px(TRAP.botHalf), py(TRAP.yBot));
    ctx.lineTo(px(TRAP.topHalf), py(TRAP.yTop)); ctx.lineTo(px(-TRAP.topHalf), py(TRAP.yTop));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shadeColor(shell, 0.08); ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#2a1d33';
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.arc(px(sx * 0.25), py(-0.27), ps(0.021), 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(px(sx * 0.12) - ps(0.02), py(-0.255), ps(0.04), ps(0.032));
    }
    ctx.fillRect(px(-0.045), py(-0.285), ps(0.09), ps(0.022));
    // Riffel links/rechts unten
    ctx.strokeStyle = shadeColor(shell, -0.12); ctx.lineWidth = 3;
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = px(sx * (0.4 + i * 0.016));
      ctx.beginPath(); ctx.moveTo(x, py(-0.21)); ctx.lineTo(x, py(-0.29)); ctx.stroke();
    }
  }

  // Schrauben
  for (const [x, y] of SCREWS) drawScrew(ctx, px(x), py(y), ps(0.016), clear ? null : shell);

  const lx = px(LABEL.x0), ly = py(LABEL.y1), lw = ps(LABEL.x1 - LABEL.x0), lh = ps(LABEL.y1 - LABEL.y0);
  const vorlage = hatVorlage(data.labelStyle) ? data.labelStyle : '';
  const fotoArt = labelImg ? data.labelPhoto || '' : ''; // '' = mit Schreibstreifen, 'schrift', 'foto'
  const K = vorlage ? vorlagenHilfen(ctx, data, lx, ly, lw, lh) : null;
  if (vorlage) zeichnePapier(ctx, vorlage, K, labelImg, drawCover, !fotoArt);
  else {
  // Etikett mit Schatten
  ctx.save();
  ctx.shadowColor = clear ? 'transparent' : 'rgba(40,10,50,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  ctx.fillStyle = label;
  ctx.beginPath();
  roundRectPath(ctx, lx, ly, lw, lh, ps(LABEL.r));
  ctx.fill();
  ctx.restore();
  if (GRUNGE && !labelImg) paperGrain(ctx, lx, ly, lw, lh, hashStr(data.id || 'x'));
  }

  const sTop = py(STRIPES.y1), sH = py(STRIPES.y0) - sTop;
  const areaTop = py(LABEL.y1 - 0.012), areaBot = py(STRIPES.y1 + 0.008);
  const areaH = areaBot - areaTop;
  const lineY = py((STRIPES.y0 + LABEL.y0) / 2);

  if (vorlage) { /* Papier samt Bild liegt schon */ } else if (labelImg) {
    // eigenes Bild füllt das ganze Etikett …
    // (über eine Hilfsfläche mit abgerundeter Maske statt ctx.clip – siehe cutToOutline)
    const tmp = labelScratch(Math.round(lw), Math.round(lh));
    const tc = tmp.getContext('2d');
    tc.clearRect(0, 0, tmp.width, tmp.height);
    drawCover(tc, labelImg, 0, 0, tmp.width, tmp.height);
    tc.globalCompositeOperation = 'destination-in';
    tc.beginPath(); roundRectPath(tc, 0, 0, tmp.width, tmp.height, ps(LABEL.r)); tc.fill();
    tc.globalCompositeOperation = 'source-over';
    ctx.drawImage(tmp, lx, ly);
    // … und oben/unten liegt ein Schreibstreifen in Etikettfarbe, damit der Text lesbar bleibt (abwählbar)
    if (!fotoArt) {
    ctx.save();
    ctx.shadowColor = 'rgba(20,10,20,0.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = label;
    ctx.translate(px(0), areaTop + areaH * 0.5);
    ctx.rotate(-0.012);
    ctx.fillRect(-lw * 0.46, -areaH * 0.42, lw * 0.92, areaH * 0.84);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = label;
    const bh = py(LABEL.y0) - py(STRIPES.y0);
    ctx.fillRect(lx + ps(0.015), lineY - bh * 0.36, lw - ps(0.03), bh * 0.72);
    ctx.restore();
    }
  } else {
    // Streifen hinter dem Fenster (Emilia: 80er-Neon, Lisa: gedeckte Farben aus dem Design)
    const n = NEON.length;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = NEON[i];
      ctx.fillRect(lx, sTop + (sH * i) / n, lw, sH / n + 1);
    }
    // dünne Trennlinien
    ctx.fillStyle = GRUNGE ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.55)';
    for (let i = 1; i < n; i++) ctx.fillRect(lx, sTop + (sH * i) / n - 1, lw, 2);
  }

  // Fensterrahmen (dunkles Rauchglas um das Loch)
  ctx.fillStyle = FRAME;
  ctx.beginPath();
  roundRectPath(ctx, px(WIN.x - WIN.w / 2 - 0.022), py(WIN.y + WIN.h / 2 + 0.022), ps(WIN.w + 0.044), ps(WIN.h + 0.044), ps(WIN.r + 0.02));
  ctx.fill();
  if (!clear) {
    ctx.fillStyle = shadeColor(shell, -0.08);
    ctx.beginPath();
    roundRectPath(ctx, px(WIN.x - WIN.w / 2), py(WIN.y + WIN.h / 2), ps(WIN.w), ps(WIN.h), ps(WIN.r));
    ctx.fill();
  } else {
    // Loch im Etikett, damit man hineinsieht
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    roundRectPath(ctx, px(WIN.x - WIN.w / 2), py(WIN.y + WIN.h / 2), ps(WIN.w), ps(WIN.h), ps(WIN.r));
    ctx.fill();
    ctx.restore();
  }
  // Skala-Striche unter dem Fenster
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i <= 10; i++) {
    const x = px(-0.12 + i * 0.024);
    ctx.fillRect(x - 1, py(WIN.y - WIN.h / 2 - 0.004), 2, i % 5 === 0 ? 10 : 6);
  }

  if (fotoArt) {
    if (fotoArt === 'schrift') {
      const hell = luminance(label) >= INK_GRENZE;
      drawTitle(ctx, titelText(data), labelFontOf(data), { x: px(0), y: areaTop + areaH / 2, h: areaH, maxW: ps(LABEL.x1 - LABEL.x0 - 0.2), ink: label, kontur: hell ? 'rgba(22,16,18,0.9)' : 'rgba(250,240,220,0.92)' });
    }
    ctx.restore(); return;
  }
  if (vorlage) { zeichneSchrift(ctx, vorlage, K, labelImg); ctx.restore(); return; }

  const inkDark = luminance(label) < INK_GRENZE;
  const sideCx = (LABEL.x0 + (WIN.x - WIN.w / 2 - 0.022)) / 2;
  if (GRUNGE) {
    // Lisa: eckiges „A“-Feld links, Bandlänge rechts – keine Herzchen im Grundstil
    const bw = ps(0.07);
    ctx.fillStyle = '#1d1b1f';
    ctx.fillRect(px(sideCx) - bw / 2, py(WIN.y) - bw / 2, bw, bw);
    ctx.fillStyle = '#efe6d2';
    ctx.font = `700 ${Math.round(ps(0.062))}px ${BRAND_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('A', px(sideCx), py(WIN.y) + 3);
    ctx.strokeStyle = '#1d1b1f'; ctx.lineWidth = 3;
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(px(-sideCx) - bw * 0.62, py(WIN.y) - bw * 0.36, bw * 1.24, bw * 0.72);
    ctx.strokeRect(px(-sideCx) - bw * 0.62, py(WIN.y) - bw * 0.36, bw * 1.24, bw * 0.72);
    ctx.fillStyle = '#1d1b1f';
    ctx.font = `700 ${Math.round(ps(0.034))}px ${BRAND_FONT}`;
    ctx.fillText(istMix(data) ? 'MIX' : 'C-90', px(-sideCx), py(WIN.y) + 2);
  } else {
    // „A“ links, Herz rechts in den Streifen
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#40204f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(px(sideCx), py(WIN.y), ps(0.042), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#40204f';
    ctx.font = `700 ${Math.round(ps(0.058))}px "Fredoka", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('A', px(sideCx), py(WIN.y) + 3);
    ctx.beginPath(); ctx.arc(px(-sideCx), py(WIN.y), ps(0.042), 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    drawHeart(ctx, px(-sideCx), py(WIN.y) + 2, ps(0.06), '#ff4fa3');
  }

  // Handschrift oben
  const ink = GRUNGE ? (inkDark ? '#efe6d2' : '#1d1b26') : (inkDark ? '#fff6e0' : '#2c1d5c');
  const text = titelText(data);
  // an den Ecken Platz lassen – dort kleben gern Sticker
  const maxW = ps(LABEL.x1 - LABEL.x0 - 0.2);
  const lf = labelFontOf(data);
  // feine Schreiblinie(n)
  ctx.strokeStyle = inkDark ? 'rgba(255,255,255,0.18)' : (GRUNGE ? 'rgba(60,70,110,0.22)' : 'rgba(80,60,140,0.16)');
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px(LABEL.x0 + 0.03), areaBot - areaH * 0.2); ctx.lineTo(px(LABEL.x1 - 0.03), areaBot - areaH * 0.2); ctx.stroke();
  if (GRUNGE && !labelImg) {
    ctx.beginPath(); ctx.moveTo(px(LABEL.x0 + 0.03), areaTop + areaH * 0.38); ctx.lineTo(px(LABEL.x1 - 0.03), areaTop + areaH * 0.38); ctx.stroke();
  }

  drawTitle(ctx, text, lf, { x: px(0), y: areaTop + areaH / 2, h: areaH, maxW, ink });

  // Unterzeile: Seite, Songtitel, Länge bzw. erfundene Marke
  ctx.fillStyle = GRUNGE ? (inkDark ? 'rgba(239,230,210,0.85)' : '#2e2b33') : (inkDark ? 'rgba(255,246,224,0.85)' : '#5a4378');
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(ps(0.032))}px ${SMALL}`;
  ctx.fillText('SIDE A', px(LABEL.x0 + 0.03), lineY);
  ctx.textAlign = 'right';
  if (MARKE) {
    ctx.font = `700 ${Math.round(ps(0.036))}px ${BRAND_FONT}`;
    ctx.fillText(MARKE, px(LABEL.x1 - 0.03), lineY + 1);
  } else {
    ctx.fillText('90 MIN', px(LABEL.x1 - 0.03), lineY);
  }
  const unten = unterText(data);
  if (unten) {
    ctx.textAlign = 'center';
    ctx.font = `${GRUNGE ? 400 : 600} ${Math.round(ps(0.034))}px ${SMALL}`;
    ctx.fillText(ellipsize(ctx, unten, ps(MARKE ? 0.42 : 0.5)), px(MARKE ? -0.02 : 0), lineY);
  }

  ctx.restore();
}

/** Sticker + Glanz über die fertige Vorderseite. */
function drawStickers(ctx, data, stickerImgs) {
  const clear = data.shellType === 'clear';
  ctx.save();
  // Sticker – Reihenfolge im Array = Stapelung (hinten → vorne)
  for (const s of data.stickers || []) {
    const img = stickerImgs.get(s.type);
    if (!img) continue;
    const size = (s.scale || 1) * 0.18 * TEX_W;
    ctx.save();
    ctx.translate((s.u ?? 0.5) * TEX_W, (1 - (s.v ?? 0.5)) * TEX_H);
    ctx.rotate(s.rot || 0);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // Glanz (nur auf deckendem Plastik – beim durchsichtigen glänzt das Gehäuse selbst)
  if (!clear) {
    const gl = ctx.createLinearGradient(0, 0, TEX_W, TEX_H);
    gl.addColorStop(0, 'rgba(255,255,255,0.10)');
    gl.addColorStop(0.35, 'rgba(255,255,255,0.0)');
    gl.addColorStop(0.65, 'rgba(255,255,255,0.0)');
    gl.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, TEX_W, TEX_H);
  } else {
    cutToOutline(ctx);
  }
  ctx.restore();
}

// ---------- Holo & Glitzer: Schimmer, der vom Blickwinkel abhängt ----------
const FX_W = 512, FX_H = 328;
let fxLeer = null;
function leereMaske() {
  if (!fxLeer) { fxLeer = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); fxLeer.needsUpdate = true; }
  return fxLeer;
}
const schatten = new Map(); // schwarze Umrisse normaler Sticker: verdecken den Schimmer darunter
function umriss(type, img) {
  let c = schatten.get(type);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 96;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 96, 96);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, 96, 96);
    schatten.set(type, c);
  }
  return c;
}
/** Maske zeichnen: gleiche Lage und Stapelung wie die Sticker auf dem Etikett. */
function drawSchimmer(ctx, data) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, FX_W, FX_H);
  for (const s of data.stickers || []) {
    const img = loadedStickers.get(s.type);
    if (!img) continue;
    const m = masken.get(s.type) || umriss(s.type, img);
    const size = (s.scale || 1) * 0.18 * FX_W;
    ctx.save();
    ctx.translate((s.u ?? 0.5) * FX_W, (1 - (s.v ?? 0.5)) * FX_H);
    ctx.rotate(s.rot || 0);
    ctx.drawImage(m, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}
/** Material um den Schimmer erweitern. tx/ty = wie schräg man auf die Kassette schaut → verschiebt Farben und Funkeln. */
function schimmerMaterial(mat, uniforms) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.fxMap = uniforms.fxMap;
    sh.uniforms.fxAn = uniforms.fxAn;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFxT;\nvarying vec3 vFxB;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvFxT = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));\nvFxB = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D fxMap;\nuniform float fxAn;\nvarying vec3 vFxT;\nvarying vec3 vFxB;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (fxAn > 0.5) {
  vec4 fx = texture2D(fxMap, vMapUv);
  vec3 fxV = normalize(vViewPosition);
  float tx = dot(fxV, vFxT), ty = dot(fxV, vFxB);
  // Holo-Folie: Regenbogen wandert mit dem Winkel, dazu ein heller Streifen; schwarze Linien bleiben schwarz
  float hell = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  float holo = fx.r * smoothstep(0.015, 0.09, hell);
  vec3 regen = 0.5 + 0.5 * cos(6.2832 * (vMapUv.x * 5.0 + vMapUv.y * 3.2 + tx * 1.9 + ty * 1.4 + vec3(0.0, 0.33, 0.67)));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.4 + regen * (0.12 + 0.6 * hell), holo * 0.75);
  float streif = pow(0.5 + 0.5 * cos(6.2832 * (vMapUv.x * 4.0 - vMapUv.y * 2.6 + tx * 2.6 - ty * 1.2)), 14.0);
  totalEmissiveRadiance += (regen * 0.5 + 0.5) * streif * 0.4 * holo;
  // Glitzer: jedes Körnchen blitzt bei einem anderen Winkel auf
  vec2 fxZ = vMapUv * vec2(250.0, 160.0), fxC = floor(fxZ);
  float h1 = fract(sin(dot(fxC, vec2(127.1, 311.7))) * 43758.5453), h2 = fract(sin(dot(fxC, vec2(269.5, 183.3))) * 43758.5453);
  float funk = pow(max(0.0, cos(6.2832 * (h1 + tx * (2.0 + 4.0 * h2) + ty * (5.0 - 4.0 * h2)))), 22.0);
  vec2 fxW = fwidth(fxZ);
  float nah = 1.0 - smoothstep(0.7, 1.8, max(fxW.x, fxW.y));
  vec3 korn = mix(vec3(1.0, 0.95, 0.82), 0.5 + 0.5 * cos(6.2832 * (h2 + vec3(0.0, 0.33, 0.67))), 0.35);
  totalEmissiveRadiance += korn * funk * fx.g * mix(0.12, 0.95, nah);
}`);
  };
  return mat;
}

function drawBack(ctx, data) {
  const shell = data.shellColor || '#ff9ec7';
  const label = data.labelColor || '#fff6e0';
  const clear = data.shellType === 'clear';
  const s = BACK_W / TEX_W;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, BACK_W, BACK_H);
  // gespiegelt zeichnen, damit es von hinten richtig herum lesbar ist
  ctx.setTransform(-s, 0, 0, s, BACK_W, 0);
  ctx.save();
  if (!clear) {
    drawShellBase(ctx, TEX_W, TEX_H, shell);
    ctx.fillStyle = shadeColor(shell, -0.05);
    ctx.beginPath();
    ctx.moveTo(px(-TRAP.botHalf), py(TRAP.yBot)); ctx.lineTo(px(TRAP.botHalf), py(TRAP.yBot));
    ctx.lineTo(px(TRAP.topHalf), py(TRAP.yTop)); ctx.lineTo(px(-TRAP.topHalf), py(TRAP.yTop));
    ctx.closePath(); ctx.fill();
  }
  for (const [x, y] of SCREWS) drawScrew(ctx, px(x), py(y), ps(0.016), clear ? null : shell);
  // Fensterrahmen
  ctx.fillStyle = FRAME;
  ctx.beginPath();
  roundRectPath(ctx, px(WIN.x - WIN.w / 2 - 0.02), py(WIN.y + WIN.h / 2 + 0.02), ps(WIN.w + 0.04), ps(WIN.h + 0.04), ps(WIN.r + 0.02));
  ctx.fill();
  if (clear) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    roundRectPath(ctx, px(WIN.x - WIN.w / 2), py(WIN.y + WIN.h / 2), ps(WIN.w), ps(WIN.h), ps(WIN.r));
    ctx.fill();
    ctx.restore();
  }
  // kleines B-Etikett
  ctx.save();
  ctx.shadowColor = clear ? 'transparent' : 'rgba(40,10,50,0.3)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
  ctx.fillStyle = label;
  ctx.beginPath();
  roundRectPath(ctx, px(-0.3), py(0.285), ps(0.6), ps(0.11), ps(0.02));
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = NEON[0]; ctx.fillRect(px(-0.3), py(0.195), ps(0.6), ps(0.012));
  ctx.fillStyle = NEON[3] || NEON[NEON.length - 1]; ctx.fillRect(px(-0.3), py(0.183), ps(0.6), ps(0.012));
  const inkDark = luminance(label) < INK_GRENZE;
  ctx.fillStyle = GRUNGE ? (inkDark ? '#efe6d2' : '#1d1b26') : (inkDark ? '#fff6e0' : '#40204f');
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = GRUNGE ? `700 ${Math.round(ps(0.07))}px ${BRAND_FONT}` : `700 ${Math.round(ps(0.07))}px "Fredoka", sans-serif`;
  ctx.fillText('B', px(-0.28), py(0.235));
  ctx.textAlign = 'center';
  ctx.font = GRUNGE ? `400 ${Math.round(ps(0.036))}px ${SMALL}` : `600 ${Math.round(ps(0.034))}px "Fredoka", sans-serif`;
  ctx.fillText(istMix(data) ? ellipsize(ctx, titelText(data), ps(0.44)) : RUECKSEITE, px(0.03), py(0.24));
  if (MARKE) {
    // Marke unten auf der Rückseite, wie bei echten Kassetten
    ctx.fillStyle = clear ? '#efe6d2' : (luminance(shell) < 0.35 ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.55)');
    ctx.font = `700 ${Math.round(ps(0.05))}px ${BRAND_FONT}`;
    ctx.fillText(MARKE, px(0), py(-0.235));
  }
  if (clear) cutToOutline(ctx);
  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Zwischenspeicher für die Sticker-Geste (nur eine Kassette gleichzeitig)
const LIVE_BASIS = { c: null, von: null };

// ---------- Kassette ----------
class Cassette {
  constructor(data) {
    const S = shared();
    this.data = { ...data };
    this.group = new THREE.Group();
    this.group.name = 'cassette';
    this.group.userData.cassetteId = data.id;
    this.group.userData.cassette = this;

    this.frontCanvas = document.createElement('canvas');
    this.frontCanvas.width = TEX_W; this.frontCanvas.height = TEX_H;
    this.backCanvas = document.createElement('canvas');
    this.backCanvas.width = BACK_W; this.backCanvas.height = BACK_H;
    this.frontTex = new THREE.CanvasTexture(this.frontCanvas);
    this.frontTex.colorSpace = THREE.SRGBColorSpace;
    this.frontTex.anisotropy = 4;
    this.backTex = new THREE.CanvasTexture(this.backCanvas);
    this.backTex.colorSpace = THREE.SRGBColorSpace;
    // Speicher sparen: Nach dem Hochladen auf die GPU wird die Zeichenfläche geschrumpft
    // (iOS-Safari hat ein knappes Gesamtlimit für Canvas-Speicher). Beim nächsten update()
    // wird sie wieder auf volle Größe gebracht.
    const release = (c) => () => { if (!this._drawing && !this._live) { c.width = 1; c.height = 1; } };
    this.frontTex.onUpdate = release(this.frontCanvas);
    this.backTex.onUpdate = release(this.backCanvas);

    const shell = data.shellColor || '#ff9ec7';
    this.frontMat = new THREE.MeshStandardMaterial({ map: this.frontTex, roughness: 0.42, metalness: 0 });
    this.sideMat = new THREE.MeshStandardMaterial({ color: shell, roughness: 0.38, metalness: 0 });
    this.backMat = new THREE.MeshStandardMaterial({ map: this.backTex, roughness: 0.45, metalness: 0 });
    // Durchsichtiges Gehäuse: getöntes Plastik (beide Seiten, schreibt keine Tiefe → kein Flackern)
    this.clearMat = new THREE.MeshStandardMaterial({
      color: shell, roughness: 0.14, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide,
    });
    // Folien vor dem durchsichtigen Gehäuse: deckend, harte Kante per alphaTest (+ Kantenglättung)
    this.overlayFrontMat = new THREE.MeshStandardMaterial({ map: this.frontTex, roughness: 0.42, metalness: 0, alphaTest: 0.5, alphaToCoverage: true });
    // Holo/Glitzer: Maske entsteht erst, wenn so ein Sticker klebt
    this.fx = { fxMap: { value: leereMaske() }, fxAn: { value: 0 } };
    schimmerMaterial(this.frontMat, this.fx);
    schimmerMaterial(this.overlayFrontMat, this.fx);
    this.overlayBackMat = new THREE.MeshStandardMaterial({ map: this.backTex, roughness: 0.45, metalness: 0, alphaTest: 0.5, alphaToCoverage: true });

    const id = data.id;
    const tag = (m) => { m.userData.cassetteId = id; return m; };

    this.body = tag(new THREE.Mesh(S.body, [this.frontMat, this.sideMat, this.backMat]));
    this.trap = tag(new THREE.Mesh(S.trap, [this.frontMat, this.sideMat]));
    this.glass = tag(new THREE.Mesh(S.glass, S.glassMat));
    this.glass.renderOrder = 2;
    this.wickelL = new THREE.Mesh(S.wickel, S.wickelMat);
    this.wickelR = new THREE.Mesh(S.wickel, S.wickelMat);
    this.hubL = new THREE.Mesh(S.hub, S.hubMat);
    this.hubR = new THREE.Mesh(S.hub, S.hubMat);
    this.wickelL.position.set(-HUB_X, WIN.y, 0);
    this.wickelR.position.set(HUB_X, WIN.y, 0);
    this.hubL.position.set(-HUB_X, WIN.y, 0);
    this.hubR.position.set(HUB_X, WIN.y, 0);
    this.group.add(this.body, this.trap, this.wickelL, this.wickelR, this.hubL, this.hubR, this.glass);

    // Innenleben für durchsichtige Gehäuse (sonst unsichtbar = kein Draw Call)
    this.inner = new THREE.Group();
    this.inner.add(new THREE.Mesh(S.innerParts, S.innerPartsMat));
    this.tapeL = new THREE.Mesh(S.tapeSeg, S.wickelMat);
    this.tapeR = new THREE.Mesh(S.tapeSeg, S.wickelMat);
    this.inner.add(this.tapeL, this.tapeR);
    this.overlayFront = new THREE.Mesh(S.overlayFront, this.overlayFrontMat);
    this.overlayFront.position.z = D / 2 + 0.0012;
    this.overlayBack = new THREE.Mesh(S.overlayBack, this.overlayBackMat);
    this.overlayBack.position.z = -D / 2 - 0.0012;
    this.inner.add(this.overlayFront, this.overlayBack);
    this.inner.visible = false;
    this.group.add(this.inner);

    // Anhänger
    this.charm = new THREE.Group();
    this.charm.position.set(-0.462, 0.272, D / 2 + 0.028);
    this.charmSwing = new THREE.Group();
    this.charm.add(this.charmSwing);
    this.string = new THREE.Mesh(stringGeometry(STRING_TOP + 0.02), S.stringMat);
    this.charmSwing.add(this.string);
    this._beadMeshes = [];
    this.pendant = null;
    this.charm.visible = false;
    this.group.add(this.charm);
    this._swingT = Math.random() * 10;
    this._swingV = 0;
    this._swingA = 0;

    this._spinL = Math.random() * 6;
    this._spinR = Math.random() * 6;
    this._token = 0;
    this._applyShell();
    this.setProgress(0);

    // sofort etwas Sinnvolles zeigen, dann (wenn Assets da) fertig zeichnen
    const fctx = this.frontCanvas.getContext('2d');
    if (this.data.shellType === 'clear') fctx.clearRect(0, 0, TEX_W, TEX_H);
    else drawShellBase(fctx, TEX_W, TEX_H, shell);
    this._applyCharm();
    /** Extra: Promise, die erfüllt ist, sobald die Textur fertig gezeichnet ist. */
    this.ready = this.update(this.data).catch((e) => console.error('Kassette zeichnen fehlgeschlagen', e));
  }

  async update(data) {
    this.data = { ...this.data, ...data };
    const d = this.data;
    if (d.id !== undefined) {
      this.group.userData.cassetteId = d.id;
      for (const m of this.getPickMeshes()) m.userData.cassetteId = d.id;
    }
    const token = ++this._token;
    this._applyShell();
    this._applyCharm();
    if (!assetsReady) await preloadCassetteAssets();
    const imgs = new Map();
    await Promise.all([...new Set((d.stickers || []).map((s) => s.type))].map(async (t) => imgs.set(t, await getSticker(t))));
    const labelImg = await loadImage(d.labelImage);
    if (token !== this._token || this._disposed) return; // neueres Update kam dazwischen
    this._applyCharm(); // jetzt mit geladenen Schriften (Buchstabenperlen)
    this._drawing = true;
    if (this.frontCanvas.width !== TEX_W) { this.frontCanvas.width = TEX_W; this.frontCanvas.height = TEX_H; }
    if (this.backCanvas.width !== BACK_W) { this.backCanvas.width = BACK_W; this.backCanvas.height = BACK_H; }
    const fc = this.frontCanvas.getContext('2d');
    drawFront(fc, d, labelImg);
    if (this._live) this._basisMerken();
    drawStickers(fc, d, imgs);
    this._schimmer();
    drawBack(this.backCanvas.getContext('2d'), d);
    this._drawing = false;
    this._fertig = true;
    this.frontTex.needsUpdate = true;
    this.backTex.needsUpdate = true;
  }

  /**
   * Sticker-Geste (Finger auf der Kassette): Solange live an ist, bleibt das Etikett ohne Sticker
   * zwischengespeichert, und moveStickers() zeichnet nur noch die Sticker neu (flüssig auf dem Handy).
   */
  setLive(on) {
    if (!!on === !!this._live) return;
    this._live = !!on;
    if (on) return this.update({});
    if (LIVE_BASIS.von === this) LIVE_BASIS.von = null;
    return this.update({});
  }

  _basisMerken() {
    if (!LIVE_BASIS.c) LIVE_BASIS.c = document.createElement('canvas');
    const b = LIVE_BASIS.c;
    b.width = TEX_W; b.height = TEX_H;
    b.getContext('2d').drawImage(this.frontCanvas, 0, 0);
    LIVE_BASIS.von = this;
  }

  /** Nur die Sticker neu zeichnen. false = Zwischenspeicher noch nicht bereit (dann normal update() nehmen). */
  moveStickers(stickers) {
    if (!this._live || LIVE_BASIS.von !== this || this.frontCanvas.width !== TEX_W) return false;
    if (stickers.some((s) => !loadedStickers.has(s.type))) return false;
    this.data = { ...this.data, stickers };
    const fc = this.frontCanvas.getContext('2d');
    fc.clearRect(0, 0, TEX_W, TEX_H);
    fc.drawImage(LIVE_BASIS.c, 0, 0);
    drawStickers(fc, this.data, loadedStickers);
    this._schimmer();
    this.frontTex.needsUpdate = true;
    return true;
  }

  /** Maske für Holo-/Glitzer-Sticker neu zeichnen (oder abschalten, wenn keiner klebt). */
  _schimmer() {
    const an = (this.data.stickers || []).some((s) => masken.get(s.type));
    this.fx.fxAn.value = an ? 1 : 0;
    if (!an) return;
    if (!this.fxTex) {
      this.fxCanvas = document.createElement('canvas');
      this.fxTex = new THREE.CanvasTexture(this.fxCanvas);
      this.fxTex.onUpdate = () => { if (!this._live) this.fxCanvas.width = this.fxCanvas.height = 1; };
      this.fx.fxMap.value = this.fxTex;
    }
    if (this.fxCanvas.width !== FX_W) { this.fxCanvas.width = FX_W; this.fxCanvas.height = FX_H; }
    drawSchimmer(this.fxCanvas.getContext('2d'), this.data);
    this.fxTex.needsUpdate = true;
  }

  /** Fertige Texturen auf die Grafikkarte laden, auch wenn die Kassette gerade nicht zu sehen ist. true = es gab etwas zu tun. */
  hochladen(renderer) {
    if (this._drawing || this._live || this._disposed || !this._fertig || this.frontCanvas.width !== TEX_W) return false;
    renderer.initTexture(this.frontTex);
    renderer.initTexture(this.backTex);
    if (this.fxTex && this.fxCanvas.width === FX_W) renderer.initTexture(this.fxTex);
    return true;
  }

  /** Gehäuse-Art umschalten: farbig (Textur auf dem Plastik) oder durchsichtig (getönt + Folien). */
  _applyShell() {
    const d = this.data;
    const shell = d.shellColor || '#ff9ec7';
    const clear = d.shellType === 'clear';
    this.sideMat.color.set(shell);
    if (clear) {
      this.clearMat.color.set(shell);
      // dunkle Tönung (rauchig) etwas dichter, helle (klar) etwas durchsichtiger
      this.clearMat.opacity = 0.3 + 0.28 * (1 - Math.min(1, luminance(shell) * 1.2));
    }
    if (clear === this._clear) return;
    this._clear = clear;
    this.body.material = clear ? [this.clearMat, this.clearMat, this.clearMat] : [this.frontMat, this.sideMat, this.backMat];
    this.trap.material = clear ? [this.clearMat, this.clearMat] : [this.frontMat, this.sideMat];
    this.body.renderOrder = clear ? 1 : 0;
    this.trap.renderOrder = clear ? 1 : 0;
    this.inner.visible = clear;
  }

  _applyCharm() {
    const c = this.data.charm;
    const beads = (c && Array.isArray(c.beads) ? c.beads : []).slice(0, MAX_BEADS)
      .map((b) => (typeof b === 'string' ? { c: b, s: 'round', m: 'glossy' } : b))
      .filter((b) => b && typeof b.c === 'string');
    // alte Daten ohne Anhänger-Feld → Herz (wie in Runde 1)
    const pendantId = c && typeof c.pendant === 'string' ? c.pendant : 'heart';
    const letter = c && typeof c.pendantLetter === 'string' ? c.pendantLetter : '';
    const on = !!(c && c.enabled);
    // gleicher Zustand wie zuletzt → nichts neu bauen
    const key = JSON.stringify([on, beads, pendantId, letter, assetsReady]);
    if (key === this._charmKey) return;
    this._charmKey = key;
    this.charm.visible = on;
    // alte Perlen/Anhänger entfernen (Geometrien/Materialien sind geteilt)
    for (const m of this._beadMeshes) { this.charmSwing.remove(m); if (m.isInstancedMesh) m.dispose(); }
    this._beadMeshes = [];
    if (this.pendant) { this.charmSwing.remove(this.pendant); this.pendant = null; }
    if (!on) return;

    const n = beads.length;
    const hasPendant = pendantId !== 'none';
    // Platz bis kurz über die Unterkante der Kassette: viele Perlen rücken enger zusammen
    const room = 0.56 - STRING_TOP - (hasPendant ? 0.1 : 0.02);
    const pitch = n ? Math.min(BEAD_PITCH, room / n) : BEAD_PITCH;
    const k = pitch / BEAD_PITCH;
    this.string.geometry = stringGeometry(STRING_TOP + n * pitch + (n ? 0.02 : 0.03));

    const R = beadRes();
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(k, k, k), pos = new THREE.Vector3();
    const col = new THREE.Color();
    // gleiche Form + Material → eine InstancedMesh (wenige Draw Calls)
    const groups = new Map();
    beads.forEach((b, i) => {
      const y = -STRING_TOP - pitch * (i + 0.5);
      if (b.s === 'letter' && b.l) {
        const mats = [];
        const side = solidBeadMat(b.m, b.c), face = letterMat(b.l, b.c, b.m);
        mats.push(side, side, side, side, face, face);
        const mesh = new THREE.Mesh(R.geo.letter, mats);
        mesh.position.set(0, y, 0);
        mesh.scale.setScalar(k);
        mesh.rotation.y = (i % 2 ? 1 : -1) * 0.12;
        this.charmSwing.add(mesh);
        this._beadMeshes.push(mesh);
        return;
      }
      const shape = R.geo[b.s] ? b.s : 'round';
      const gk = shape + '|' + (R.mat[b.m] ? b.m : 'glossy');
      if (!groups.has(gk)) groups.set(gk, []);
      groups.get(gk).push({ i, y, c: b.c, shape });
    });
    for (const [gk, list] of groups) {
      const [shape, matId] = gk.split('|');
      const im = new THREE.InstancedMesh(matId === 'metal' && shape === 'round' ? R.geo.roundMetal : R.geo[shape], R.mat[matId], list.length);
      list.forEach((e, j) => {
        // runde Perlen drehen sich wie bisher, flache Formen zeigen nach vorn
        q.setFromEuler(new THREE.Euler(0, shape === 'round' || shape === 'cube' ? e.i * 0.7 : (e.i % 2 ? 0.25 : -0.25), 0));
        m4.compose(pos.set(0, e.y, 0), q, sc);
        im.setMatrixAt(j, m4);
        im.setColorAt(j, col.set(e.c));
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      if (matId === 'clear') im.renderOrder = 3;
      this.charmSwing.add(im);
      this._beadMeshes.push(im);
    }

    if (hasPendant) {
      const P = pendantRes();
      let mesh;
      if (pendantId === 'heart') mesh = new THREE.Mesh(P.geo.heart, P.heartMat);
      else if (pendantId === 'letter') mesh = new THREE.Mesh(P.geo.letter, pendantLetterMats(letter || '♥'));
      else mesh = new THREE.Mesh(P.geo[pendantId] || P.geo.star, P.mat);
      mesh.position.set(0, -STRING_TOP - pitch * n - 0.05, 0);
      this.pendant = mesh;
      this.charmSwing.add(mesh);
    }
  }

  setProgress(p) {
    p = THREE.MathUtils.clamp(p || 0, 0, 1);
    this.progress = p;
    const a = R_MIN * R_MIN, b = R_MAX * R_MAX;
    const rl = Math.sqrt(a + (1 - p) * (b - a));
    const rr = Math.sqrt(a + p * (b - a));
    this.wickelL.scale.set(rl, rl, 1);
    this.wickelR.scale.set(rr, rr, 1);
    this._rl = rl; this._rr = rr;
    // Bandverlauf (nur bei durchsichtig sichtbar): Umlenkrolle → Tangente am Wickel
    this._tapeTo(this.tapeL, -1, rl);
    this._tapeTo(this.tapeR, 1, rr);
  }

  _tapeTo(mesh, sx, r) {
    const P = { x: sx * (ROLLER.x + ROLLER.r), y: ROLLER.y };
    const C = { x: sx * HUB_X, y: WIN.y };
    const dx = C.x - P.x, dy = C.y - P.y, d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx), bb = Math.asin(Math.min(1, r / d));
    const t = sx < 0 ? a + bb : a - bb; // außen am Wickel vorbei
    const L = Math.sqrt(Math.max(0, d * d - r * r));
    mesh.position.set(P.x + Math.cos(t) * L / 2, P.y + Math.sin(t) * L / 2, 0);
    mesh.rotation.z = t;
    mesh.scale.x = L;
  }

  spin(dt, speed = 1) {
    // Bandgeschwindigkeit konstant → Winkelgeschwindigkeit ~ 1/Radius
    const v = 0.22 * speed;
    this._spinL += (v / this._rl) * dt;
    this._spinR += (v / this._rr) * dt;
    this.hubL.rotation.z = this._spinL;
    this.hubR.rotation.z = this._spinR;
  }

  pickStickerUV(raycaster) {
    const hits = raycaster.intersectObjects([this.body, this.trap, this.glass], false);
    for (const h of hits) {
      const local = this.group.worldToLocal(h.point.clone());
      if (local.z < D / 2 - 0.02) continue; // nicht Vorderseite
      return {
        u: THREE.MathUtils.clamp(local.x / W + 0.5, 0, 1),
        v: THREE.MathUtils.clamp(local.y / H + 0.5, 0, 1),
      };
    }
    return null;
  }

  /**
   * Wie pickStickerUV, aber auf der gedachten Ebene der Vorderseite – auch neben der Kassette (u/v dann
   * außerhalb 0..1). null, wenn man die Kassette von hinten sieht. Für Sticker-Gesten mit dem Finger.
   */
  planeUV(raycaster) {
    this.group.updateWorldMatrix(true, false);
    const inv = this.group.matrixWorld.clone().invert();
    const r = raycaster.ray.clone().applyMatrix4(inv);
    if (r.direction.z > -0.12) return null;
    const t = (D / 2 - r.origin.z) / r.direction.z;
    if (!(t > 0)) return null;
    return { u: (r.origin.x + r.direction.x * t) / W + 0.5, v: (r.origin.y + r.direction.y * t) / H + 0.5 };
  }

  /**
   * Für die Oberfläche: Index des obersten Stickers an der Stelle (u, v) der Vorderseite
   * (u von links, v von unten, wie in den Daten) oder -1. Berücksichtigt Größe und Drehung.
   */
  stickerIndexAt(u, v) {
    const list = this.data.stickers || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (!s) continue;
      const half = (s.scale || 1) * 0.18 * TEX_W * 0.45; // Motiv + weißer Rand ≈ 90 % der Bildfläche
      const dx = ((u - (s.u ?? 0.5)) * TEX_W), dy = (((s.v ?? 0.5) - v) * TEX_H);
      const c = Math.cos(-(s.rot || 0)), sn = Math.sin(-(s.rot || 0));
      const x = dx * c - dy * sn, y = dx * sn + dy * c;
      if (Math.abs(x) <= half && Math.abs(y) <= half) return i;
    }
    return -1;
  }

  getPickMeshes() {
    return [this.body, this.trap, this.glass];
  }

  /** Extra: Anhänger anstupsen (z. B. beim Hochnehmen). */
  nudge(strength = 1) {
    this._swingV += 2.5 * strength * (Math.random() < 0.5 ? -1 : 1);
  }

  tick(dt) {
    if (!this.charm.visible) return;
    dt = Math.min(dt, 0.05);
    this._swingT += dt;
    // gedämpftes Pendel + sanftes Dauer-Schaukeln
    const k = 22, c = 1.6;
    this._swingV += (-k * this._swingA - c * this._swingV) * dt;
    this._swingA += this._swingV * dt;
    const sway = 0.07 * Math.sin(this._swingT * 1.9) + 0.03 * Math.sin(this._swingT * 3.1 + 1.3);
    // Schwerkraft: Anhänger zeigt in Welt-„unten“, egal wie die Kassette gedreht ist
    this.group.updateWorldMatrix(true, false);
    const q = new THREE.Quaternion();
    this.group.getWorldQuaternion(q);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(q.invert());
    // nicht in die Kassette hinein hängen: liegt sie flach, liegt der Anhänger auf der Vorderseite
    if (down.z < 0) {
      down.z = 0;
      if (down.lengthSq() < 0.09) down.set(0, -1, 0);
    }
    down.normalize();
    this.charm.quaternion.setFromUnitVectors(_DOWN, down);
    this.charmSwing.rotation.set(0.25 * sway, 0, sway + this._swingA);
  }

  dispose() {
    this._disposed = true;
    this.frontCanvas.width = this.frontCanvas.height = 0;
    this.backCanvas.width = this.backCanvas.height = 0;
    this.frontTex.dispose();
    this.backTex.dispose();
    this.fxTex?.dispose();
    if (this.fxCanvas) this.fxCanvas.width = this.fxCanvas.height = 0;
    this.frontMat.dispose();
    this.sideMat.dispose();
    this.backMat.dispose();
    this.clearMat.dispose();
    this.overlayFrontMat.dispose();
    this.overlayBackMat.dispose();
    for (const m of this._beadMeshes) if (m.isInstancedMesh) m.dispose();
    this.group.removeFromParent();
    // gemeinsame Geometrien/Materialien bleiben bestehen
  }
}
const _DOWN = new THREE.Vector3(0, -1, 0);

export function createCassette(data) {
  return new Cassette(data || {});
}

// ---------- Plus-Slot ----------
let ADD = null;
function drawAddSlot(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  const pad = 26;
  // Emilia: Neon-Pink/Cyan; Lisa: warmes Bernstein wie eine gedimmte Leuchtschrift
  const c1 = GRUNGE ? '#d99a3a' : '#ff4fa3', c1b = GRUNGE ? '#e8b25a' : '#ff6fb5', c1c = GRUNGE ? '#f6dcae' : '#ffd1ea';
  const c2 = GRUNGE ? '#e8c27a' : '#3ff0ff', c2b = GRUNGE ? '#fff1d6' : '#e8feff';
  ctx.save();
  ctx.fillStyle = GRUNGE ? 'rgba(217,154,58,0.08)' : 'rgba(255,79,163,0.10)';
  ctx.beginPath(); roundRectPath(ctx, pad, pad, w - 2 * pad, h - 2 * pad, 30); ctx.fill();
  ctx.shadowColor = c1; ctx.shadowBlur = 18;
  ctx.strokeStyle = c1b; ctx.lineWidth = 9; ctx.setLineDash([30, 18]); ctx.lineCap = 'round';
  ctx.beginPath(); roundRectPath(ctx, pad, pad, w - 2 * pad, h - 2 * pad, 30); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = c1c; ctx.lineWidth = 3; ctx.shadowBlur = 0;
  ctx.setLineDash([30, 18]);
  ctx.beginPath(); roundRectPath(ctx, pad, pad, w - 2 * pad, h - 2 * pad, 30); ctx.stroke();
  ctx.setLineDash([]);
  // Plus
  const cx = w / 2, cy = h * 0.44, L = h * 0.2, T = h * 0.075;
  ctx.shadowColor = c2; ctx.shadowBlur = 26;
  ctx.fillStyle = c2;
  ctx.beginPath(); roundRectPath(ctx, cx - L, cy - T / 2, 2 * L, T, T / 2); ctx.fill();
  ctx.beginPath(); roundRectPath(ctx, cx - T / 2, cy - L, T, 2 * L, T / 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = c2b;
  ctx.beginPath(); roundRectPath(ctx, cx - L + 6, cy - T / 2 + 6, 2 * L - 12, T - 12, T / 2 - 6); ctx.fill();
  ctx.beginPath(); roundRectPath(ctx, cx - T / 2 + 6, cy - L + 6, T - 12, 2 * L - 12, T / 2 - 6); ctx.fill();
  ctx.font = GRUNGE ? `400 ${Math.round(h * 0.1)}px "Special Elite", monospace` : `600 ${Math.round(h * 0.1)}px "Fredoka", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = c1; ctx.shadowBlur = 12;
  ctx.fillStyle = GRUNGE ? '#fbe6c2' : '#ffe3f1';
  ctx.fillText('neue Kassette', cx, h * 0.78);
  ctx.restore();
}

export function createAddSlot() {
  if (!ADD) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 352;
    drawAddSlot(c.getContext('2d'), c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    preloadCassetteAssets().then(() => { drawAddSlot(c.getContext('2d'), c.width, c.height); tex.needsUpdate = true; });
    ADD = {
      tex,
      geo: new THREE.PlaneGeometry(1.16, 0.8),
      pickGeo: new THREE.BoxGeometry(W, H, D),
    };
  }
  const group = new THREE.Group();
  group.name = 'addSlot';
  group.userData.isAddSlot = true;
  const mat = new THREE.MeshBasicMaterial({ map: ADD.tex, transparent: true, depthWrite: false, toneMapped: false });
  const plane = new THREE.Mesh(ADD.geo, mat);
  plane.position.z = D / 2;
  plane.userData.isAddSlot = true;
  const pick = new THREE.Mesh(ADD.pickGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, colorWrite: false, depthWrite: false }));
  pick.userData.isAddSlot = true;
  group.add(plane, pick);
  let t = Math.random() * 6;
  group.userData.tick = (dt) => {
    t += dt;
    const s = 0.5 + 0.5 * Math.sin(t * 2.4);
    mat.opacity = 0.72 + 0.28 * s;
    const k = 1 + 0.025 * s;
    plane.scale.set(k, k, 1);
  };
  group.userData.pickMesh = pick;
  return group;
}
