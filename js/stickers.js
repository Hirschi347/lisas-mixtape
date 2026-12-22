// Sticker-Sammlung für Lisas Mixtape (Runde 3: über 140 Sticker in Kategorien).
// Die neuen Motive aus Runde 3 liegen in stickers-neu.js; hier wird alles zusammengesetzt.
// Alle Sticker sind selbst gezeichnete SVGs (viewBox 0 0 100 100). Wie echte Vinyl-Sticker:
// – dicker weißer Rand + kleiner Schatten entstehen per SVG-Filter aus der Silhouette,
// – ein schräger Glanzstreifen liegt über dem ganzen Sticker,
// – Glitzer-Sticker bekommen Funkel-Punkte, Holo-Sticker einen Regenbogen-Schimmer.
// Schriftzüge sind mit einer eigenen kleinen Strich-Schrift gezeichnet (SVG-Bilder können
// keine Webfonts laden – so sehen sie auf jedem Gerät gleich aus).
// Keine Marken- oder Bandlogos, alles eigene Motive.
// Aufnäher, Klebeband und Papier haben ein eigenes Material (siehe wrap): kein weißer Rand, kein Vinyl-Glanz.

import { neueSticker, NEUE_NAMEN, NEUE_KATEGORIEN, NEUE_FX, NEUES_MATERIAL } from './stickers-neu.js';

const INK = '#40204f';   // dunkle Kontur der niedlichen Sticker (Lila-Schwarz statt hartem Schwarz)
const DARK = '#1e1a20';  // Kontur der Grunge-Sticker
const lineAttr = (c = INK, w = 2.6) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const LINE = lineAttr();
const DLINE = lineAttr(DARK, 2.8);

function starPts(cx, cy, R, r, n = 5, rot = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + i * (180 / n)) * Math.PI) / 180;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(2)},${(cy + Math.sin(a) * rad).toFixed(2)}`);
  }
  return pts.join(' ');
}

const shine = (x, y, rx, ry, rot = -30, op = 0.75) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="#fff" opacity="${op}"/>`;

const face = (x, y, s = 1) => `
  <circle cx="${x - 7 * s}" cy="${y}" r="${2.6 * s}" fill="${INK}"/>
  <circle cx="${x + 7 * s}" cy="${y}" r="${2.6 * s}" fill="${INK}"/>
  <path d="M${x - 4.5 * s} ${y + 6 * s} Q${x} ${y + 10.5 * s} ${x + 4.5 * s} ${y + 6 * s}" fill="none" ${LINE}/>
  <circle cx="${x - 12 * s}" cy="${y + 5 * s}" r="${3.2 * s}" fill="#ff7fb0" opacity="0.55"/>
  <circle cx="${x + 12 * s}" cy="${y + 5 * s}" r="${3.2 * s}" fill="#ff7fb0" opacity="0.55"/>`;

// kleiner Funkelstern (4 Zacken)
const twinkle = (x, y, r, fill = '#fff', op = 1) =>
  `<path d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z" fill="${fill}" opacity="${op}"/>`;

// ---------- Strich-Schrift für Schriftzüge (Buchstaben 10 breit, 14 hoch) ----------
const GLYPHS = {
  A: 'M1 14 L5 0 L9 14 M2.6 9 L7.4 9',
  C: 'M9 2.5 Q7.5 0 5 0 Q1 0 1 7 Q1 14 5 14 Q7.5 14 9 11.5',
  D: 'M1 0 L1 14 L4 14 Q9.5 14 9.5 7 Q9.5 0 4 0 Z',
  E: 'M9 0 L1 0 L1 14 L9 14 M1 7 L7 7',
  I: 'M5 0 L5 14 M2 0 L8 0 M2 14 L8 14',
  K: 'M1 0 L1 14 M9 0 L1 8.5 M4 6 L9 14',
  L: 'M1 0 L1 14 L9 14',
  M: 'M1 14 L1 0 L5 8 L9 0 L9 14',
  N: 'M1 14 L1 0 L9 14 L9 0',
  O: 'M5 0 C10.5 0 10.5 14 5 14 C-0.5 14 -0.5 0 5 0 Z',
  P: 'M1 14 L1 0 L5 0 Q9 0 9 3.8 Q9 7.5 5 7.5 L1 7.5',
  R: 'M1 14 L1 0 L5 0 Q9 0 9 3.8 Q9 7.5 5 7.5 L1 7.5 M5 7.5 L9 14',
  S: 'M9 2 Q7.5 0 5 0 Q1 0 1 3.5 Q1 6.4 5 7 Q9 7.6 9 10.5 Q9 14 5 14 Q2.4 14 1 12',
  T: 'M0.5 0 L9.5 0 M5 0 L5 14',
  U: 'M1 0 L1 9 Q1 14 5 14 Q9 14 9 9 L9 0',
  W: 'M0 0 L2.5 14 L5 5 L7.5 14 L10 0',
  X: 'M1 0 L9 14 M9 0 L1 14',
  Y: 'M1 0 L5 7 L9 0 M5 7 L5 14',
  0: 'M5 0 C10 0 10 14 5 14 C0 14 0 0 5 0 Z',
  9: 'M9 5 C9 -1.6 1 -1.6 1 5 C1 10.5 9 10.5 9 4 L9 9 Q9 14 4.5 14 Q2.5 14 1.5 12.5',
  '!': 'M5 0 L5 9.5 M5 13.6 L5 14',
  // Runde 3
  B: 'M1 0 L1 14 L5 14 Q9 14 9 10.4 Q9 7 5 7 L1 7 M5 7 Q8.4 7 8.4 3.5 Q8.4 0 5 0 L1 0',
  F: 'M9 0 L1 0 L1 14 M1 7 L7 7',
  G: 'M9 2.5 Q7.5 0 5 0 Q1 0 1 7 Q1 14 5 14 Q9 14 9 8 L5.6 8',
  H: 'M1 0 L1 14 M9 0 L9 14 M1 7 L9 7',
  J: 'M8 0 L8 10 Q8 14 4.5 14 Q1 14 1 10.4',
  Q: 'M5 0 C10.5 0 10.5 14 5 14 C-0.5 14 -0.5 0 5 0 Z M6 10 L9.4 14.4',
  V: 'M1 0 L5 14 L9 0',
  Z: 'M1 0 L9 0 L1 14 L9 14',
  1: 'M1 3 L4 0 L4 14',
  2: 'M1 3.4 Q1.4 0 5 0 Q9 0 9 3.8 Q9 6.4 1 14 L9.2 14',
  3: 'M1.4 1.6 Q3 0 5 0 Q8.6 0 8.6 3.4 Q8.6 6.8 4.6 6.8 Q9 6.8 9 10.4 Q9 14 5 14 Q2 14 1 12',
  4: 'M7 14 L7 0 L1 9.6 L9.4 9.6',
  5: 'M8.6 0 L2 0 L1.4 6.2 Q3 5 5 5 Q9 5 9 9.4 Q9 14 5 14 Q2.4 14 1 12.2',
  6: 'M8 0.6 Q1 1.6 1 9 Q1 14 5 14 Q9 14 9 9.8 Q9 6 5 6 Q1.8 6 1 9',
  7: 'M1 0 L9 0 L4 14',
  8: 'M5 0 Q8.4 0 8.4 3.3 Q8.4 6.6 5 6.6 Q1.6 6.6 1.6 3.3 Q1.6 0 5 0 Z M5 6.6 Q9 6.6 9 10.3 Q9 14 5 14 Q1 14 1 10.3 Q1 6.6 5 6.6 Z',
  Ö: 'M5 0 C10.5 0 10.5 14 5 14 C-0.5 14 -0.5 0 5 0 Z M3 -4 L3 -3.9 M7 -4 L7 -3.9',
  Ü: 'M1 0 L1 9 Q1 14 5 14 Q9 14 9 9 L9 0 M3 -4 L3 -3.9 M7 -4 L7 -3.9',
  "'": 'M1.5 0 L1.1 3.4',
  '.': 'M1.4 13.8 L1.6 14',
  '-': 'M2 7.4 L8 7.4',
  '+': 'M5 4 L5 11 M1.5 7.5 L8.5 7.5',
};
// schmale Zeichen (Standard ist 10 breit)
const BREITE = { "'": 2.6, '.': 3, 1: 5 };

/**
 * Schriftzug aus der Strich-Schrift: dunkle dicke Kontur, darauf die Farbe.
 * x/y = Mitte, size = Buchstabenhöhe, gap = Abstand. ink: null = ohne Kontur, stich = gestickt (kurze Querfäden).
 */
function word(txt, x, y, size, color, { rot = 0, gap = 3.2, ink = DARK, w = 4.2, slant = 0, stich = false } = {}) {
  const s = size / 14;
  let ox = 0;
  let d = '';
  for (const ch of txt) {
    const g = GLYPHS[ch];
    // Pfad verschieben: jede Zahl-Paar-Koordinate + Offset (einfacher Parser)
    const dx = ox;
    if (g) d += g.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, a, b) => `${(+a + dx).toFixed(2)} ${b}`) + ' ';
    ox += (BREITE[ch] ?? 10) + gap;
  }
  const total = ox - gap;
  const tf = `translate(${x} ${y}) rotate(${rot}) skewX(${slant}) scale(${s}) translate(${-total / 2} -7)`;
  const naht = stich ? ` stroke-linecap="butt" stroke-dasharray="${(0.85 / s).toFixed(2)} ${(0.32 / s).toFixed(2)}"` : '';
  return `<g transform="${tf}" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    (ink ? `
    <path d="${d}" stroke="${ink}" stroke-width="${(w + 3.4 / s * 0.5).toFixed(2)}"/>` : '') +
    (stich ? `<path d="${d}" stroke="#000" stroke-width="${w}" stroke-linecap="butt" opacity="0.45"/>` : '') + `
    <path d="${d}" stroke="${color}" stroke-width="${w}"${naht}/></g>`;
}

// ---------- Die Motive ----------
const ART = {
  // ===== Original-Sticker aus Runde 1 (Typen bleiben gleich, etwas mehr Details) =====
  star: `<polygon points="${starPts(50, 54, 42, 19)}" fill="#ffd83b" ${LINE}/>
    <polygon points="${starPts(50, 54, 33, 15)}" fill="#ffe877"/>
    ${shine(36, 40, 3.5, 7, -35)}${face(50, 56, 0.9)}`,

  heart: `<path d="M50 86 C22 66 10 50 13 34 C16 18 38 12 50 30 C62 12 84 18 87 34 C90 50 78 66 50 86Z" fill="#ff4f8b" ${LINE}/>
    <path d="M50 76 C30 60 22 50 24 38" fill="none" stroke="#ff8ab3" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
    ${shine(30, 34, 5, 9, -35)}<circle cx="68" cy="30" r="3" fill="#fff" opacity="0.6"/>`,

  bolt: `<polygon points="60,6 18,56 45,56 34,94 82,40 55,40 68,6" fill="#fff36b" ${LINE}/>
    <polygon points="58,14 30,50 40,50 54,22" fill="#fff" opacity="0.55"/>
    <polygon points="44,84 74,44 62,44 50,66" fill="#ffc93b" opacity="0.8"/>`,

  flower: (() => {
    let p = '';
    for (let i = 0; i < 6; i++) {
      const a = (i * 60 - 90) * Math.PI / 180;
      p += `<circle cx="${(50 + Math.cos(a) * 23).toFixed(1)}" cy="${(50 + Math.sin(a) * 23).toFixed(1)}" r="16" fill="#ff8fd0" ${LINE}/>`;
    }
    return p + `<circle cx="50" cy="50" r="14" fill="#fff36b" ${LINE}/>
      <circle cx="45" cy="46" r="2" fill="${INK}"/><circle cx="55" cy="46" r="2" fill="${INK}"/>
      <path d="M45 54 Q50 58 55 54" fill="none" ${LINE}/>${shine(34, 26, 3, 6, -30, 0.7)}`;
  })(),

  smiley: `<circle cx="50" cy="50" r="39" fill="#ffe14d" ${LINE}/>
    <path d="M18 62 A34 34 0 0 0 82 62" fill="none" stroke="#f3c623" stroke-width="6" opacity="0.7"/>
    <ellipse cx="37" cy="41" rx="4.5" ry="7" fill="${INK}"/><ellipse cx="63" cy="41" rx="4.5" ry="7" fill="${INK}"/>
    <path d="M28 57 Q50 82 72 57" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="24" cy="58" r="6" fill="#ff7fb0" opacity="0.5"/><circle cx="76" cy="58" r="6" fill="#ff7fb0" opacity="0.5"/>
    ${shine(32, 24, 5, 9, -50, 0.6)}`,

  rainbow: (() => {
    const arc = (r, c, w) => `<path d="M${50 - r} 68 A${r} ${r} 0 0 1 ${50 + r} 68" fill="none" stroke="${c}" stroke-width="${w}"/>`;
    return arc(27, INK, 33) + arc(37.5, '#ff4f8b', 7.4) + arc(30.5, '#ffa04d', 7.4) + arc(23.5, '#fff36b', 7.4) + arc(16.5, '#6ff2b4', 7.4) +
      `<g fill="#fff" ${LINE}><path d="M4 72 C2 62 10 58 15 62 C18 54 30 56 29 64 C36 64 36 74 29 74 L8 74 C4 74 4 72 4 72Z"/>
       <path d="M71 74 C64 74 64 64 71 64 C70 56 82 54 85 62 C90 58 98 62 96 72 C96 72 96 74 92 74Z"/></g>`;
  })(),

  cloud: `<path d="M22 74 C6 74 6 50 24 52 C22 34 44 28 52 42 C60 28 82 32 80 50 C96 50 96 74 80 74 Z" fill="#eaf7ff" ${LINE}/>
    <path d="M22 70 C14 70 12 60 20 58" fill="none" stroke="#bfe3f7" stroke-width="4" stroke-linecap="round"/>
    ${face(51, 58, 0.85)}${shine(34, 50, 3, 6, -40, 0.9)}`,

  moon: `<path d="M58 10 A40 40 0 1 0 90 66 A31 31 0 0 1 58 10 Z" fill="#fff2a0" ${LINE}/>
    <polygon points="${starPts(76, 26, 10, 4.2)}" fill="#3ff0ff" ${LINE}/>
    <circle cx="30" cy="52" r="5" fill="#f2d66b"/><circle cx="42" cy="72" r="3.5" fill="#f2d66b"/><circle cx="24" cy="70" r="2.4" fill="#f2d66b"/>
    <path d="M30 34 Q36 30 40 36" fill="none" ${LINE}/>`,

  cherry: `<path d="M34 64 Q42 36 64 16" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M34 64 Q42 36 64 16" fill="none" stroke="#5cc46b" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M68 60 Q68 36 64 16" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M68 60 Q68 36 64 16" fill="none" stroke="#5cc46b" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M64 16 C72 6 88 8 90 16 C80 24 70 22 64 16Z" fill="#6fe08a" ${LINE}/>
    <circle cx="32" cy="70" r="17" fill="#ff3b5c" ${LINE}/><circle cx="69" cy="66" r="17" fill="#ff3b5c" ${LINE}/>
    <path d="M22 78 Q30 86 42 78" fill="none" stroke="#c81f3e" stroke-width="3" opacity="0.6"/>
    ${shine(26, 63, 3.5, 6, -30)}${shine(63, 59, 3.5, 6, -30)}`,

  mushroom: `<path d="M38 58 L34 84 Q50 92 66 84 L62 58 Z" fill="#fff1dc" ${LINE}/>
    <path d="M10 58 C8 24 92 24 90 58 C90 64 10 64 10 58Z" fill="#ff4f6e" ${LINE}/>
    <circle cx="30" cy="44" r="6" fill="#fff"/><circle cx="54" cy="35" r="7.5" fill="#fff"/><circle cx="74" cy="48" r="5" fill="#fff"/><circle cx="18" cy="54" r="3" fill="#fff"/>
    <circle cx="44" cy="71" r="2.2" fill="${INK}"/><circle cx="56" cy="71" r="2.2" fill="${INK}"/>
    <path d="M47 77 Q50 80 53 77" fill="none" ${LINE}/>`,

  crown: `<polygon points="14,74 9,30 32,50 50,18 68,50 91,30 86,74" fill="#ffd23f" ${LINE}/>
    <rect x="13" y="66" width="74" height="15" rx="4" fill="#ffb02e" ${LINE}/>
    <circle cx="9" cy="28" r="6" fill="#ff4fa3" ${LINE}/><circle cx="50" cy="16" r="6.5" fill="#3ff0ff" ${LINE}/><circle cx="91" cy="28" r="6" fill="#ff4fa3" ${LINE}/>
    <circle cx="32" cy="73.5" r="4" fill="#3ff0ff" ${LINE}/><circle cx="50" cy="73.5" r="4" fill="#ff4fa3" ${LINE}/><circle cx="68" cy="73.5" r="4" fill="#3ff0ff" ${LINE}/>
    ${shine(28, 50, 2.5, 7, 20, 0.6)}`,

  note: `<g fill="#b07cff" ${LINE}>
      <polygon points="38,26 86,14 86,30 38,42"/>
      <rect x="38" y="26" width="7" height="52"/><rect x="79" y="16" width="7" height="54"/>
      <ellipse cx="30" cy="77" rx="14" ry="10.5" transform="rotate(-20 30 77)"/>
      <ellipse cx="71" cy="69" rx="14" ry="10.5" transform="rotate(-20 71 69)"/></g>
    ${shine(25, 74, 3, 5, -60)}${shine(66, 66, 3, 5, -60)}`,

  snowflake: (() => {
    const arms = (c, w) => {
      let g = '';
      for (let i = 0; i < 6; i++) {
        g += `<g transform="rotate(${i * 60} 50 50)"><path d="M50 50 L50 12 M50 26 L40 18 M50 26 L60 18 M50 38 L42 32 M50 38 L58 32" /></g>`;
      }
      return `<g fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${g}</g>`;
    };
    return arms(INK, 11) + arms('#8fe3ff', 5.4) + `<circle cx="50" cy="50" r="8" fill="#fff" ${LINE}/>`;
  })(),

  tree: `<rect x="43" y="80" width="14" height="13" rx="2" fill="#a0643c" ${LINE}/>
    <polygon points="50,12 72,40 62,40 80,62 68,62 88,84 12,84 32,62 20,62 38,40 28,40" fill="#38c47c" ${LINE}/>
    <polygon points="${starPts(50, 14, 11, 4.8)}" fill="#fff36b" ${LINE}/>
    <circle cx="44" cy="44" r="4" fill="#ff4fa3" ${LINE}/><circle cx="58" cy="56" r="4" fill="#3ff0ff" ${LINE}/>
    <circle cx="38" cy="70" r="4" fill="#fff36b" ${LINE}/><circle cx="64" cy="74" r="4" fill="#ff4fa3" ${LINE}/>
    <path d="M36 52 Q50 60 64 46" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="3 3"/>`,

  kiss: `<path d="M8 50 C22 26 38 28 50 40 C62 28 78 26 92 50 C78 80 22 80 8 50 Z" fill="#ff2e7e" ${LINE}/>
    <path d="M14 50 C30 57 70 57 86 50" fill="none" ${LINE}/>
    ${shine(32, 63, 8, 3, 8, 0.55)}${shine(30, 40, 5, 2.4, -20, 0.6)}`,

  sparkle: `<path d="M48 6 C52 36 60 44 90 48 C60 52 52 60 48 92 C44 60 36 52 6 48 C36 44 44 36 48 6Z" fill="#9ff7ff" ${LINE}/>
    <path d="M80 8 C81 17 83 19 92 20 C83 21 81 23 80 32 C79 23 77 21 68 20 C77 19 79 17 80 8Z" fill="#ff8fd0" ${LINE}/>
    <path d="M22 70 C23 77 25 79 32 80 C25 81 23 83 22 90 C21 83 19 81 12 80 C19 79 21 77 22 70Z" fill="#fff36b" ${LINE}/>
    ${shine(42, 36, 2.5, 6, 0, 0.8)}`,

  candy: `<path d="M62 92 L62 34 A15 15 0 0 0 32 34 L32 40" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/>
    <path d="M62 92 L62 34 A15 15 0 0 0 32 34 L32 40" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/>
    <path d="M62 92 L62 34 A15 15 0 0 0 32 34 L32 40" fill="none" stroke="#ff3b5c" stroke-width="11" stroke-dasharray="6 7"/>`,

  gift: `<rect x="14" y="40" width="72" height="50" rx="5" fill="#3ff0ff" ${LINE}/>
    <rect x="10" y="30" width="80" height="16" rx="4" fill="#6ff7ff" ${LINE}/>
    <rect x="43" y="30" width="14" height="60" fill="#ff4fa3" ${LINE}/>
    <path d="M50 30 C36 10 18 18 30 28 C36 32 46 31 50 30 C54 31 64 32 70 28 C82 18 64 10 50 30Z" fill="#ff4fa3" ${LINE}/>
    ${shine(24, 56, 2.5, 7, 0, 0.6)}`,

  tape: `<rect x="8" y="22" width="84" height="56" rx="7" fill="#ff9ec7" ${LINE}/>
    <rect x="16" y="28" width="68" height="30" rx="4" fill="#fff6e0" ${LINE}/>
    <rect x="16" y="40" width="68" height="4" fill="#3ff0ff"/><rect x="16" y="46" width="68" height="4" fill="#fff36b"/>
    <rect x="30" y="38" width="40" height="15" rx="7" fill="#40204f"/>
    <circle cx="38" cy="45.5" r="5" fill="#fff"/><circle cx="62" cy="45.5" r="5" fill="#fff"/>
    <polygon points="28,78 34,64 66,64 72,78" fill="#ff7fb0" ${LINE}/>
    <path d="M22 34 L44 34" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,

  // ===== Retro / 90er =====
  player: `<rect x="20" y="10" width="60" height="82" rx="8" fill="#3f7f80" ${DLINE}/>
    <rect x="27" y="18" width="46" height="34" rx="4" fill="#cfe7e4" ${DLINE}/>
    <rect x="32" y="28" width="36" height="14" rx="7" fill="${DARK}"/>
    <circle cx="40" cy="35" r="4.2" fill="#e8dcc0"/><circle cx="60" cy="35" r="4.2" fill="#e8dcc0"/>
    <rect x="30" y="20" width="40" height="5" fill="#e4572e" opacity="0.85"/>
    <g fill="#e8dcc0" ${lineAttr(DARK, 2)}><rect x="27" y="60" width="13" height="8" rx="2"/><rect x="43.5" y="60" width="13" height="8" rx="2"/><rect x="60" y="60" width="13" height="8" rx="2"/></g>
    <path d="M30 78 L70 78 M30 84 L58 84" stroke="#2a5657" stroke-width="3" stroke-linecap="round"/>
    <path d="M80 30 Q94 30 94 18 Q94 6 82 6" fill="none" stroke="${DARK}" stroke-width="3.4" stroke-linecap="round"/>
    ${shine(25, 24, 2, 8, 0, 0.45)}`,

  floppy: `<path d="M12 12 L78 12 L90 24 L90 88 L12 88 Z" fill="#5b6fd6" ${LINE}/>
    <rect x="28" y="12" width="40" height="26" fill="#d9dde6" ${LINE}/><rect x="54" y="16" width="9" height="18" fill="#5b6fd6"/>
    <rect x="22" y="50" width="58" height="38" rx="2" fill="#fff6e0" ${LINE}/>
    <path d="M28 60 L72 60 M28 68 L66 68 M28 76 L58 76" stroke="#ff4f8b" stroke-width="2.4" stroke-linecap="round"/>
    ${shine(18, 30, 2, 8, 0, 0.5)}`,

  console: `<rect x="22" y="6" width="56" height="88" rx="8" fill="#c9c3b6" ${LINE}/>
    <path d="M78 74 Q78 94 58 94" fill="#b0a99a" stroke="none"/>
    <rect x="29" y="13" width="42" height="34" rx="3" fill="#5a5f6b" ${LINE}/>
    <rect x="34" y="17" width="32" height="26" fill="#9fc28c"/>
    <path d="M38 36 L44 28 L50 34 L56 24 L62 36" fill="none" stroke="#3d6b40" stroke-width="2.4"/>
    <path d="M30 62 h12 M36 56 v12" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>
    <circle cx="60" cy="64" r="4.6" fill="#b13d6b" ${lineAttr(INK, 2)}/><circle cx="70" cy="57" r="4.6" fill="#b13d6b" ${lineAttr(INK, 2)}/>
    <path d="M40 80 l6 -3 M52 80 l6 -3" stroke="#7b7568" stroke-width="3" stroke-linecap="round"/>
    <path d="M60 86 l14 -8 M62 90 l14 -8" stroke="#a49d8f" stroke-width="1.8"/>`,

  skate: `<path d="M24 14 L50 14 L52 46 Q80 46 84 60 L84 70 L20 70 Z" fill="#ff7fb0" ${LINE}/>
    <path d="M24 14 L50 14 L50 24 L24 24 Z" fill="#fff6e0" ${LINE}/>
    <path d="M36 30 L46 28 M36 37 L47 35 M37 44 L49 42" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <rect x="18" y="70" width="68" height="7" rx="3" fill="#c9b6ff" ${LINE}/>
    <circle cx="30" cy="85" r="9" fill="#fff36b" ${LINE}/><circle cx="72" cy="85" r="9" fill="#fff36b" ${LINE}/>
    <circle cx="30" cy="85" r="3" fill="${INK}"/><circle cx="72" cy="85" r="3" fill="${INK}"/>
    <path d="M86 62 Q94 60 94 68" fill="#ff4f8b" ${LINE}/>`,

  pager: `<rect x="10" y="24" width="80" height="54" rx="10" fill="#2f3036" ${DLINE}/>
    <rect x="18" y="32" width="52" height="24" rx="3" fill="#a8c49a" ${DLINE}/>
    <text x="44" y="49" font-family="monospace" font-weight="700" font-size="12" text-anchor="middle" fill="#2c4a2a">143</text>
    <circle cx="80" cy="44" r="5" fill="#d4a531" ${lineAttr(DARK, 2)}/>
    <g fill="#55565e"><rect x="22" y="62" width="12" height="7" rx="3"/><rect x="38" y="62" width="12" height="7" rx="3"/><rect x="54" y="62" width="12" height="7" rx="3"/></g>
    <rect x="30" y="16" width="40" height="10" rx="3" fill="#55565e" ${DLINE}/>
    ${shine(16, 34, 1.8, 6, 0, 0.4)}`,

  boombox: `<rect x="6" y="30" width="88" height="56" rx="6" fill="#b8bcc4" ${DLINE}/>
    <path d="M24 30 L24 18 Q24 12 30 12 L70 12 Q76 12 76 18 L76 30" fill="none" stroke="${DARK}" stroke-width="5"/>
    <circle cx="26" cy="62" r="15" fill="#2a2a2e" ${DLINE}/><circle cx="74" cy="62" r="15" fill="#2a2a2e" ${DLINE}/>
    <circle cx="26" cy="62" r="6" fill="#6b6d75"/><circle cx="74" cy="62" r="6" fill="#6b6d75"/>
    <rect x="42" y="50" width="16" height="22" rx="2" fill="#3a3c44" ${lineAttr(DARK, 2)}/>
    <circle cx="47" cy="61" r="2.6" fill="#b8bcc4"/><circle cx="53" cy="61" r="2.6" fill="#b8bcc4"/>
    <rect x="12" y="36" width="76" height="7" rx="2" fill="#e4572e"/>
    <g fill="${DARK}"><rect x="40" y="77" width="5" height="4"/><rect x="47.5" y="77" width="5" height="4"/><rect x="55" y="77" width="5" height="4"/></g>
    ${shine(14, 50, 2, 7, 0, 0.5)}`,

  camera: `<rect x="10" y="26" width="80" height="60" rx="8" fill="#f2ede4" ${LINE}/>
    <rect x="10" y="62" width="80" height="24" rx="6" fill="#e1d9cb" ${LINE}/>
    <g><rect x="14" y="36" width="6" height="22" fill="#e4572e"/><rect x="20" y="36" width="6" height="22" fill="#f0a33a"/><rect x="26" y="36" width="6" height="22" fill="#f2d43a"/><rect x="32" y="36" width="6" height="22" fill="#4caf6e"/><rect x="38" y="36" width="6" height="22" fill="#3d8bd6"/></g>
    <circle cx="62" cy="50" r="18" fill="#2a2a2e" ${LINE}/><circle cx="62" cy="50" r="10" fill="#3f4f6b"/>
    ${shine(57, 45, 3, 5, -30, 0.8)}
    <rect x="72" y="30" width="12" height="7" rx="2" fill="#2a2a2e"/>
    <rect x="22" y="74" width="56" height="4" rx="2" fill="#2a2a2e"/>`,

  cd: `<circle cx="50" cy="50" r="40" fill="#dfe3ea" ${LINE}/>
    <circle cx="50" cy="50" r="12" fill="#f7f8fb" ${LINE}/><circle cx="50" cy="50" r="5" fill="#fff" ${LINE}/>
    <path d="M50 10 A40 40 0 0 1 86 32 L60 45 A12 12 0 0 0 50 38 Z" fill="#ffb3e6" opacity="0.7"/>
    <path d="M14 68 A40 40 0 0 0 40 89 L47 62 A12 12 0 0 1 39 56 Z" fill="#9ff7ff" opacity="0.7"/>
    <path d="M86 62 A40 40 0 0 1 72 84 L57 60 Z" fill="#fff36b" opacity="0.6"/>`,

  // ===== Musik =====
  guitar: `<path d="M64 14 L76 4 L90 18 L80 28 Z" fill="${DARK}" ${DLINE}/>
    <path d="M72 22 L46 48" stroke="${DARK}" stroke-width="10" stroke-linecap="round"/>
    <path d="M72 22 L46 48" stroke="#a46a3a" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M44 36 C36 28 20 32 22 44 C12 44 4 56 12 68 C20 82 36 88 46 80 C56 76 56 64 52 58 C62 56 62 44 44 36 Z" fill="#b3392f" ${DLINE}/>
    <circle cx="36" cy="58" r="6" fill="${DARK}"/>
    <path d="M26 68 L40 54" stroke="#e8dcc0" stroke-width="3" stroke-linecap="round"/>
    <path d="M20 46 C16 52 16 60 20 66" fill="none" stroke="#d96a5c" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
    <circle cx="78" cy="10" r="2" fill="#e8dcc0"/><circle cx="86" cy="18" r="2" fill="#e8dcc0"/>`,

  pick: `<path d="M50 92 C30 70 12 46 14 28 C16 12 32 8 50 8 C68 8 84 12 86 28 C88 46 70 70 50 92 Z" fill="#d4a531" ${DLINE}/>
    <path d="M50 82 C34 64 22 46 24 30" fill="none" stroke="#ecc768" stroke-width="5" stroke-linecap="round" opacity="0.8"/>
    ${word('ROCK', 52, 38, 15, '#e8dcc0', { rot: -6, gap: 2.4, w: 3.4 })}
    <path d="M34 56 L66 56" stroke="${DARK}" stroke-width="2.4" stroke-dasharray="3 3"/>`,

  vinyl: `<circle cx="50" cy="50" r="42" fill="#18161a" ${DLINE}/>
    <g fill="none" stroke="#3a3740" stroke-width="1.3"><circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="31"/><circle cx="50" cy="50" r="26"/><circle cx="50" cy="50" r="21"/></g>
    <circle cx="50" cy="50" r="14" fill="#b3392f"/><circle cx="50" cy="50" r="2.6" fill="#e8dcc0"/>
    <path d="M42 46 Q50 40 58 46" fill="none" stroke="#e8dcc0" stroke-width="1.6"/>
    <path d="M20 30 A36 36 0 0 1 36 16" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.35"/>
    <path d="M80 70 A36 36 0 0 1 64 84" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.2"/>`,

  headphones: `<path d="M18 62 L18 48 C18 16 82 16 82 48 L82 62" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>
    <path d="M18 62 L18 48 C18 16 82 16 82 48 L82 62" fill="none" stroke="#ff7fb0" stroke-width="5.5" stroke-linecap="round"/>
    <rect x="8" y="52" width="22" height="34" rx="10" fill="#3ff0ff" ${LINE}/>
    <rect x="70" y="52" width="22" height="34" rx="10" fill="#3ff0ff" ${LINE}/>
    <rect x="14" y="60" width="10" height="18" rx="5" fill="#b6fbff"/><rect x="76" y="60" width="10" height="18" rx="5" fill="#b6fbff"/>
    <path d="M40 60 Q44 56 40 52 M48 64 Q56 56 48 48 M56 68 Q68 56 56 44" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" opacity="0.65"/>`,

  speaker: `<rect x="20" y="8" width="60" height="84" rx="6" fill="#2b2a2f" ${DLINE}/>
    <circle cx="50" cy="30" r="12" fill="#55545c" ${lineAttr(DARK, 2)}/><circle cx="50" cy="30" r="5" fill="#d4a531"/>
    <circle cx="50" cy="64" r="20" fill="#55545c" ${lineAttr(DARK, 2)}/><circle cx="50" cy="64" r="13" fill="#3a3940"/><circle cx="50" cy="64" r="6" fill="#d4a531"/>
    <path d="M86 40 Q92 50 86 60 M90 32 Q100 50 90 68" fill="none" stroke="${DARK}" stroke-width="3" stroke-linecap="round"/>
    ${shine(26, 22, 1.8, 8, 0, 0.35)}`,

  mic: `<rect x="44" y="50" width="12" height="42" rx="5" fill="#2b2a2f" ${DLINE}/>
    <circle cx="50" cy="30" r="22" fill="#c9ccd3" ${DLINE}/>
    <path d="M32 24 L68 24 M30 32 L70 32 M33 40 L67 40 M50 9 L50 51 M40 11 L40 49 M60 11 L60 49" stroke="#8d9099" stroke-width="1.6"/>
    <rect x="40" y="50" width="20" height="8" rx="2" fill="#b3392f" ${lineAttr(DARK, 2)}/>
    ${shine(40, 20, 3.5, 7, -30, 0.8)}`,

  horns: `<path d="M27 52 L27 18 Q27 9 33.5 9 Q40 9 40 18 L40 44 L61 44 L61 22 Q61 13 67 13 Q73 13 73 22 L73 72 Q73 92 52 92 Q31 92 27 74 Z" fill="#e9c9a8" ${DLINE}/>
    <path d="M40 46 Q40 37 45.5 37 Q51 37 51 44 Q51 37 56 37 Q61 37 61 46" fill="#e9c9a8" ${DLINE}/>
    <path d="M27 64 Q38 54 54 57 Q60 60 56 65 Q44 67 29 72" fill="#ddb994" ${DLINE}/>
    <path d="M33 15 L33 30 M67 19 L67 32" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity="0.45"/>
    <rect x="30" y="80" width="40" height="9" rx="2" fill="#b3392f" ${lineAttr(DARK, 2.2)}/>
    <circle cx="40" cy="84.5" r="1.7" fill="#e8dcc0"/><circle cx="50" cy="84.5" r="1.7" fill="#e8dcc0"/><circle cx="60" cy="84.5" r="1.7" fill="#e8dcc0"/>`,

  // ===== Herzen & Sterne (inkl. Glitzer und Holo) =====
  heartholo: `<path d="M50 88 C20 66 8 50 11 33 C14 16 38 10 50 29 C62 10 86 16 89 33 C92 50 80 66 50 88Z" fill="#dfe3ee" ${LINE}/>
    <path d="M50 78 C28 62 18 48 20 36" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>`,

  starglitter: `<polygon points="${starPts(50, 53, 44, 19)}" fill="#e2b84a" ${LINE}/>
    <polygon points="${starPts(50, 53, 30, 13)}" fill="#f4d77a"/>`,

  heartglitter: `<path d="M50 86 C22 66 10 50 13 34 C16 18 38 12 50 30 C62 12 84 18 87 34 C90 50 78 66 50 86Z" fill="#c2185b" ${LINE}/>
    <path d="M50 78 C30 62 20 50 22 38" fill="none" stroke="#e64a8b" stroke-width="5" stroke-linecap="round"/>`,

  shootingstar: `<path d="M8 86 Q34 70 52 50" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
    <path d="M8 86 Q34 70 52 50" fill="none" stroke="#ff8fd0" stroke-width="5" stroke-linecap="round"/>
    <path d="M16 90 Q38 78 54 58" fill="none" stroke="#3ff0ff" stroke-width="3.2" stroke-linecap="round" opacity="0.9"/>
    <path d="M6 76 Q30 62 46 46" fill="none" stroke="#fff36b" stroke-width="3.2" stroke-linecap="round" opacity="0.9"/>
    <polygon points="${starPts(62, 38, 30, 13, 5, -70)}" fill="#ffd83b" ${LINE}/>
    ${shine(56, 28, 2.5, 6, -10, 0.8)}`,

  starholo: `<polygon points="${starPts(50, 53, 44, 20, 5)}" fill="#e3e6f0" ${LINE}/>
    <polygon points="${starPts(50, 53, 18, 8, 5)}" fill="#fff" opacity="0.7"/>`,

  // ===== Natur =====
  rose: `<path d="M50 54 L50 94" stroke="${DARK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M50 54 L50 94" stroke="#4b6b3f" stroke-width="4" stroke-linecap="round"/>
    <path d="M50 76 C36 64 24 70 22 78 C34 84 44 82 50 76Z" fill="#5f8a4c" ${DLINE}/>
    <path d="M50 70 C62 60 76 64 78 72 C66 78 56 76 50 70Z" fill="#5f8a4c" ${DLINE}/>
    <path d="M28 30 C26 50 38 60 50 60 C62 60 74 50 72 30 C66 36 60 34 50 30 C40 34 34 36 28 30 Z" fill="#9e2b2b" ${DLINE}/>
    <path d="M34 24 C38 10 62 10 66 24 C62 32 38 32 34 24 Z" fill="#c23b3b" ${DLINE}/>
    <path d="M42 22 Q50 14 58 22 Q54 30 46 28" fill="none" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M36 40 Q50 52 64 40" fill="none" stroke="#6e1d1d" stroke-width="2.4" stroke-linecap="round"/>
    ${shine(38, 40, 2, 5, -20, 0.4)}`,

  butterfly: `<path d="M50 50 C36 20 8 14 10 34 C11 46 26 52 48 52 Z" fill="#c9b6ff" ${LINE}/>
    <path d="M50 50 C64 20 92 14 90 34 C89 46 74 52 52 52 Z" fill="#c9b6ff" ${LINE}/>
    <path d="M48 54 C30 56 16 68 24 80 C32 90 44 76 49 58 Z" fill="#9ff7ff" ${LINE}/>
    <path d="M52 54 C70 56 84 68 76 80 C68 90 56 76 51 58 Z" fill="#9ff7ff" ${LINE}/>
    <circle cx="26" cy="34" r="5" fill="#fff" opacity="0.7"/><circle cx="74" cy="34" r="5" fill="#fff" opacity="0.7"/>
    <ellipse cx="50" cy="54" rx="4" ry="18" fill="${INK}"/>
    <path d="M48 38 Q42 24 36 22 M52 38 Q58 24 64 22" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,

  sun: (() => {
    let rays = '';
    for (let i = 0; i < 12; i++) {
      const a = i * 30;
      rays += `<polygon points="50,4 56,20 44,20" transform="rotate(${a} 50 50)"/>`;
    }
    return `<g fill="#ffa04d" ${LINE}>${rays}</g><circle cx="50" cy="50" r="27" fill="#ffd83b" ${LINE}/>
      <path d="M38 46 q4 -4 8 0 M54 46 q4 -4 8 0" fill="none" ${LINE}/>
      <path d="M40 58 Q50 66 60 58" fill="none" ${LINE}/>${shine(40, 36, 3, 6, -40, 0.7)}`;
  })(),

  // ===== Essen =====
  pizza: `<path d="M50 94 L12 18 Q50 0 88 18 Z" fill="#f6c35a" ${LINE}/>
    <path d="M12 18 Q50 0 88 18 L84 26 Q50 10 16 26 Z" fill="#d18a3a" ${LINE}/>
    <circle cx="40" cy="36" r="7" fill="#c8323c" ${lineAttr(INK, 2)}/><circle cx="60" cy="42" r="6.5" fill="#c8323c" ${lineAttr(INK, 2)}/>
    <circle cx="48" cy="62" r="6" fill="#c8323c" ${lineAttr(INK, 2)}/>
    <path d="M30 50 Q32 60 28 64 M66 58 Q64 66 60 70" fill="none" stroke="#ffe08a" stroke-width="4" stroke-linecap="round"/>
    <circle cx="56" cy="30" r="2" fill="#4caf6e"/><circle cx="36" cy="50" r="2" fill="#4caf6e"/>`,

  donut: `<circle cx="50" cy="50" r="40" fill="#d9a066" ${LINE}/>
    <path d="M14 46 C14 20 86 20 86 46 C88 56 80 54 78 62 C74 70 66 62 60 70 C54 76 46 70 40 74 C32 76 30 66 22 66 C14 64 12 56 14 46 Z" fill="#ff8fc4" ${LINE}/>
    <circle cx="50" cy="48" r="12" fill="#fff" ${LINE}/>
    <g stroke-width="3.2" stroke-linecap="round"><path d="M28 36 l5 -3" stroke="#fff36b"/><path d="M68 32 l4 4" stroke="#3ff0ff"/><path d="M36 60 l5 2" stroke="#9ff2d0"/><path d="M70 52 l-3 5" stroke="#fff36b"/><path d="M48 28 l5 1" stroke="#c9b6ff"/><path d="M24 50 l2 5" stroke="#3ff0ff"/></g>
    ${shine(30, 28, 3, 7, -50, 0.6)}`,

  bubbletea: `<path d="M24 30 L76 30 L68 92 L32 92 Z" fill="#e8d5c0" ${LINE}/>
    <path d="M27 52 L73 52 L68 92 L32 92 Z" fill="#c9a27e"/>
    <g fill="#3a2418"><circle cx="38" cy="84" r="4"/><circle cx="48" cy="86" r="4"/><circle cx="58" cy="84" r="4"/><circle cx="43" cy="77" r="4"/><circle cx="54" cy="78" r="4"/><circle cx="62" cy="76" r="3.6"/></g>
    <path d="M24 30 L76 30 L68 92 L32 92 Z" fill="none" ${LINE}/>
    <rect x="20" y="22" width="60" height="10" rx="4" fill="#ff9ec7" ${LINE}/>
    <path d="M56 24 L64 2" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M56 24 L64 2" stroke="#3ff0ff" stroke-width="5" stroke-linecap="round"/>
    ${face(50, 62, 0.7)}`,

  icecream: `<path d="M34 54 L50 94 L66 54 Z" fill="#e8b071" ${LINE}/>
    <path d="M38 62 L60 58 M42 72 L58 68 M36 58 L56 80" stroke="#c78a4c" stroke-width="2"/>
    <circle cx="50" cy="40" r="20" fill="#ffc4dd" ${LINE}/>
    <circle cx="36" cy="52" r="10" fill="#ffc4dd" ${LINE}/><circle cx="64" cy="52" r="10" fill="#ffc4dd" ${LINE}/>
    <circle cx="50" cy="16" r="7" fill="#ff3b5c" ${LINE}/>
    ${shine(42, 30, 3, 6, -40, 0.8)}`,

  // ===== Wörter & Schriftzüge (erfundene Sprüche) =====
  loud: `<path d="M6 30 L94 22 L90 76 L10 80 Z" fill="#d4a531" ${DLINE}/>
    ${word('LOUD', 50, 51, 21, '#1e1a20', { rot: -3, gap: 2.6, ink: '#d4a531', w: 5.2 })}`,

  ninety: `<circle cx="50" cy="50" r="40" fill="#ff4fa3" ${LINE}/>
    <circle cx="50" cy="50" r="32" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="4 4"/>
    ${word('90', 44, 51, 26, '#fff36b', { rot: -8, gap: 3.4, ink: INK, w: 3.6 })}
    ${word('S', 70, 56, 15, '#3ff0ff', { rot: -8, ink: INK, w: 4.2 })}`,

  nosleep: `<rect x="6" y="24" width="88" height="52" rx="6" fill="#1e1a20" ${DLINE}/>
    ${word('NO', 50, 38, 15, '#e8dcc0', { gap: 3, ink: '#1e1a20', w: 3.6 })}
    ${word('SLEEP', 50, 61, 15, '#e4572e', { gap: 2.4, ink: '#1e1a20', w: 3.6 })}`,

  rewind: `<rect x="4" y="30" width="92" height="40" rx="20" fill="#3f7f80" ${DLINE}/>
    <polygon points="12,50 22,42 22,58" fill="#e8dcc0"/><polygon points="20,50 30,42 30,58" fill="#e8dcc0"/>
    ${word('REWIND', 62, 50, 13, '#e8dcc0', { gap: 2, ink: '#1e1a20', w: 3.2 })}`,

  mixtape: `<path d="M8 34 Q50 20 92 34 L92 66 Q50 80 8 66 Z" fill="#fff6e0" ${LINE}/>
    <path d="M8 40 Q50 26 92 40" fill="none" stroke="#ff4fa3" stroke-width="3"/>
    <path d="M8 60 Q50 74 92 60" fill="none" stroke="#3ff0ff" stroke-width="3"/>
    ${word('MIXTAPE', 50, 50, 13, '#ff4fa3', { rot: -4, gap: 1.6, ink: INK, w: 3.2 })}`,

  xoxo: `<path d="M50 90 C18 68 6 50 9 32 C12 14 38 8 50 28 C62 8 88 14 91 32 C94 50 82 68 50 90Z" fill="#ff9ec7" ${LINE}/>
    ${word('XOXO', 50, 46, 16, '#fff', { rot: -6, gap: 2.4, ink: INK, w: 4 })}`,

  nope: `<rect x="10" y="22" width="80" height="56" rx="4" fill="#e4572e" ${DLINE} transform="rotate(-4 50 50)"/>
    ${word('NOPE', 50, 50, 24, '#fff6e0', { rot: -4, gap: 2.8, ink: '#1e1a20', w: 5 })}`,

  rock: `<polygon points="${starPts(50, 50, 46, 30, 12)}" fill="#1e1a20" ${DLINE}/>
    ${word('ROCK', 50, 50, 17, '#d4a531', { rot: -10, gap: 2, ink: '#1e1a20', w: 4 })}`,

  playloud: `<rect x="6" y="18" width="88" height="64" rx="4" fill="#e8dcc0" ${DLINE}/>
    <rect x="6" y="18" width="88" height="14" fill="#b3392f"/>
    <polygon points="14,21 14,29 21,25" fill="#e8dcc0"/>
    ${word('PLAY', 50, 48, 13, '#1e1a20', { gap: 2.4, ink: '#e8dcc0', w: 3.4 })}
    ${word('IT LOUD', 50, 68, 11, '#b3392f', { gap: 1.6, ink: '#e8dcc0', w: 3 })}`,

  // ===== Smileys =====
  wink: `<circle cx="50" cy="50" r="39" fill="#9ff2d0" ${LINE}/>
    <ellipse cx="37" cy="41" rx="4.5" ry="7" fill="${INK}"/>
    <path d="M56 42 Q63 36 70 42" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M30 58 Q50 78 70 58" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    <path d="M54 66 Q56 78 64 74 Q66 68 62 64" fill="#ff6f91" ${lineAttr(INK, 2.4)}/>
    ${shine(32, 24, 5, 9, -50, 0.6)}`,

  dizzy: `<circle cx="50" cy="50" r="39" fill="#d4a531" ${DLINE}/>
    <path d="M37 41 m-8 0 a8 8 0 1 1 8 8 a5.5 5.5 0 1 1 -5 -6 a3 3 0 1 1 3 3" fill="none" stroke="${DARK}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M63 41 m-8 0 a8 8 0 1 1 8 8 a5.5 5.5 0 1 1 -5 -6 a3 3 0 1 1 3 3" fill="none" stroke="${DARK}" stroke-width="2.8" stroke-linecap="round"/>
    <ellipse cx="50" cy="66" rx="7" ry="6" fill="${DARK}"/>
    ${shine(30, 26, 4, 8, -50, 0.4)}`,

  melt: `<path d="M14 50 C14 14 86 14 86 50 C86 62 84 70 80 74 C78 86 70 90 68 78 C66 70 60 76 58 86 C56 96 46 96 46 86 C46 76 40 74 36 80 C32 88 22 86 24 76 C16 70 14 62 14 50 Z" fill="#ffe14d" ${LINE}/>
    <ellipse cx="38" cy="42" rx="4" ry="6.5" fill="${INK}"/><ellipse cx="62" cy="42" rx="4" ry="6.5" fill="${INK}"/>
    <path d="M36 58 Q50 68 64 58" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>
    ${shine(30, 28, 4, 8, -50, 0.6)}`,

  alien: `<path d="M50 8 C80 8 90 34 84 52 C78 72 62 90 50 90 C38 90 22 72 16 52 C10 34 20 8 50 8 Z" fill="#9be37a" ${LINE}/>
    <path d="M24 44 C30 36 44 44 44 54 C40 60 26 58 24 44 Z" fill="${INK}"/>
    <path d="M76 44 C70 36 56 44 56 54 C60 60 74 58 76 44 Z" fill="${INK}"/>
    <ellipse cx="32" cy="46" rx="3" ry="2" fill="#fff" opacity="0.8"/><ellipse cx="68" cy="46" rx="3" ry="2" fill="#fff" opacity="0.8"/>
    <path d="M44 72 Q50 76 56 72" fill="none" ${LINE}/>
    ${shine(36, 20, 4, 7, -50, 0.5)}`,

  // ===== Grunge / Dark =====
  skull: `<path d="M50 8 C76 8 88 26 86 46 C85 58 78 62 76 66 L76 78 L24 78 L24 66 C22 62 15 58 14 46 C12 26 24 8 50 8 Z" fill="#e8dcc0" ${DLINE}/>
    <path d="M30 78 L30 90 L70 90 L70 78" fill="#e8dcc0" ${DLINE}/>
    <path d="M40 78 L40 90 M50 78 L50 90 M60 78 L60 90" stroke="${DARK}" stroke-width="2.6"/>
    <path d="M24 44 C26 34 42 34 44 46 C44 56 28 58 24 44 Z" fill="${DARK}"/>
    <path d="M76 44 C74 34 58 34 56 46 C56 56 72 58 76 44 Z" fill="${DARK}"/>
    <path d="M50 56 L44 68 L56 68 Z" fill="${DARK}"/>
    <path d="M20 30 Q26 18 36 14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
    <path d="M64 18 L70 26 L66 30" fill="none" stroke="#b0a284" stroke-width="2" stroke-linecap="round"/>`,

  flame: `<path d="M50 94 C24 94 14 74 20 56 C24 44 32 40 30 26 C42 32 44 42 44 48 C50 36 52 20 46 6 C66 16 80 36 78 58 C84 52 84 44 82 40 C92 54 90 94 50 94 Z" fill="#e4572e" ${DLINE}/>
    <path d="M50 90 C34 90 28 78 32 66 C36 58 42 56 42 48 C52 56 54 62 52 70 C58 64 60 58 58 52 C68 60 70 90 50 90 Z" fill="#f0a33a"/>
    <path d="M50 88 C42 88 40 80 42 74 C46 70 48 70 48 66 C54 72 58 88 50 88 Z" fill="#ffe08a"/>`,

  web: (() => {
    let s = '';
    const cx = 50, cy = 50;
    const spokes = 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      s += `M${cx} ${cy} L${(cx + Math.cos(a) * 44).toFixed(1)} ${(cy + Math.sin(a) * 44).toFixed(1)} `;
    }
    for (const r of [12, 22, 32, 42]) {
      for (let i = 0; i < spokes; i++) {
        const a0 = (i / spokes) * Math.PI * 2, a1 = ((i + 1) / spokes) * Math.PI * 2, am = (a0 + a1) / 2;
        const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r], p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
        const c = [cx + Math.cos(am) * r * 0.82, cy + Math.sin(am) * r * 0.82];
        s += `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} `;
      }
    }
    return `<circle cx="50" cy="50" r="46" fill="#2b2a2f"/><path d="${s}" fill="none" stroke="#e8dcc0" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M72 16 L72 34" stroke="#e8dcc0" stroke-width="1.2"/>
      <ellipse cx="72" cy="38" rx="5" ry="6" fill="#1e1a20" stroke="#e8dcc0" stroke-width="1.4"/>
      <path d="M67 34 l-5 -3 M67 38 l-6 0 M67 42 l-5 3 M77 34 l5 -3 M77 38 l6 0 M77 42 l5 3" stroke="#e8dcc0" stroke-width="1.4" stroke-linecap="round"/>`;
  })(),

  safetypin: `<g transform="rotate(-35 50 50)">
    <path d="M16 46 L80 40 Q96 40 96 50 Q96 60 80 60 L22 56" fill="none" stroke="${DARK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M16 46 L80 40 Q96 40 96 50 Q96 60 80 60 L22 56" fill="none" stroke="#c9ccd3" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="4" y="38" width="24" height="22" rx="4" fill="#c9ccd3" ${DLINE}/>
    <path d="M9 43 L23 43 M9 49 L23 49 M9 55 L23 55" stroke="#8d9099" stroke-width="1.8"/>
    <circle cx="90" cy="47" r="2.6" fill="#fff" opacity="0.8"/></g>`,

  daggerheart: `<path d="M50 86 C22 66 10 50 13 34 C16 18 38 12 50 30 C62 12 84 18 87 34 C90 50 78 66 50 86Z" fill="#b3392f" ${DLINE}/>
    <path d="M24 30 Q30 22 38 24" fill="none" stroke="#e07a6c" stroke-width="3.4" stroke-linecap="round"/>
    <g transform="rotate(35 50 50)">
      <path d="M46 2 L54 2 L54 12 L46 12 Z" fill="#d4a531" ${lineAttr(DARK, 2.2)}/>
      <rect x="36" y="12" width="28" height="6" rx="2" fill="#d4a531" ${lineAttr(DARK, 2.2)}/>
      <path d="M45 18 L55 18 L55 70 L50 82 L45 70 Z" fill="#d9dce3" ${lineAttr(DARK, 2.2)}/>
      <path d="M50 20 L50 74" stroke="#9a9ea8" stroke-width="1.6"/></g>
    <path d="M60 74 Q62 82 60 88 Q58 82 60 74Z" fill="#7a1f1f"/>`,

  eye: `<path d="M4 50 Q50 6 96 50 Q50 94 4 50 Z" fill="#e8dcc0" ${DLINE}/>
    <circle cx="50" cy="50" r="18" fill="#3f7f80" ${DLINE}/><circle cx="50" cy="50" r="8" fill="${DARK}"/>
    <circle cx="44" cy="44" r="3.4" fill="#fff"/>
    <path d="M14 30 L20 36 M30 20 L33 28 M50 16 L50 24 M70 20 L67 28 M86 30 L80 36" stroke="${DARK}" stroke-width="3" stroke-linecap="round"/>`,

  bat: `<path d="M50 40 C54 32 58 32 60 38 C66 30 76 28 94 34 C86 40 86 46 90 54 C80 50 74 52 72 60 C66 54 58 56 54 64 L50 70 L46 64 C42 56 34 54 28 60 C26 52 20 50 10 54 C14 46 14 40 6 34 C24 28 34 30 40 38 C42 32 46 32 50 40 Z" fill="#2b2a2f" ${DLINE}/>
    <path d="M45 38 L44 32 L48 36 M55 38 L56 32 L52 36" fill="#2b2a2f" ${lineAttr(DARK, 2)}/>
    <circle cx="46.5" cy="44" r="1.8" fill="#e4572e"/><circle cx="53.5" cy="44" r="1.8" fill="#e4572e"/>`,

  brokenheart: `<path d="M48 30 C36 12 14 18 12 34 C10 50 22 66 46 86 L42 66 L50 54 L42 42 Z" fill="#8e2f2b" ${DLINE}/>
    <path d="M54 30 C66 12 88 18 90 34 C92 50 80 66 56 86 L60 66 L52 54 L60 42 Z" fill="#8e2f2b" ${DLINE}/>
    <path d="M20 32 Q24 22 34 24" fill="none" stroke="#c4554f" stroke-width="3.4" stroke-linecap="round"/>`,

  coffin: `<path d="M36 6 L64 6 L80 28 L68 94 L32 94 L20 28 Z" fill="#3b2a22" ${DLINE}/>
    <path d="M40 12 L60 12 L72 30 L62 88 L38 88 L28 30 Z" fill="none" stroke="#6b4c3a" stroke-width="2"/>
    <path d="M50 30 L50 66 M40 42 L60 42" stroke="#e8dcc0" stroke-width="5" stroke-linecap="round"/>`,

  chain: (() => {
    let s = '';
    for (let i = 0; i < 4; i++) {
      const x = 18 + i * 21, y = 72 - i * 15;
      const r = i % 2 ? -35 : 55;
      s += `<rect x="${x - 14}" y="${y - 7.5}" width="28" height="15" rx="7.5" transform="rotate(${r} ${x} ${y})" fill="none" stroke="${DARK}" stroke-width="9"/>`;
      s += `<rect x="${x - 14}" y="${y - 7.5}" width="28" height="15" rx="7.5" transform="rotate(${r} ${x} ${y})" fill="none" stroke="#b9bcc4" stroke-width="4.5"/>`;
    }
    return s;
  })(),
};

const NAMES = {
  star: 'Stern', heart: 'Herz', bolt: 'Blitz', flower: 'Blume', smiley: 'Smiley',
  rainbow: 'Regenbogen', cloud: 'Wolke', moon: 'Mond', cherry: 'Kirschen', mushroom: 'Pilz',
  crown: 'Krone', note: 'Musiknote', snowflake: 'Schneeflocke', tree: 'Tannenbaum',
  kiss: 'Kussmund', sparkle: 'Glitzer', candy: 'Zuckerstange', gift: 'Geschenk', tape: 'Kassette',
  player: 'Kassettenspieler', floppy: 'Diskette', console: 'Spielkonsole', skate: 'Rollschuh',
  pager: 'Pager', boombox: 'Ghettoblaster', camera: 'Sofortbildkamera', cd: 'CD',
  guitar: 'Gitarre', pick: 'Plektrum', vinyl: 'Schallplatte', headphones: 'Kopfhörer',
  speaker: 'Lautsprecher', mic: 'Mikrofon', horns: 'Rock-Hand',
  heartholo: 'Holo-Herz', starglitter: 'Glitzer-Stern', heartglitter: 'Glitzer-Herz',
  shootingstar: 'Sternschnuppe', starholo: 'Holo-Stern',
  rose: 'Rose', butterfly: 'Schmetterling', sun: 'Sonne',
  pizza: 'Pizza', donut: 'Donut', bubbletea: 'Bubble Tea', icecream: 'Eis',
  loud: 'LOUD', ninety: '90s', nosleep: 'NO SLEEP', rewind: 'REWIND', mixtape: 'MIXTAPE',
  xoxo: 'XOXO', nope: 'NOPE', rock: 'ROCK', playloud: 'PLAY IT LOUD',
  wink: 'Zwinker-Smiley', dizzy: 'Schwindel-Smiley', melt: 'Schmelz-Smiley', alien: 'Alien',
  skull: 'Totenkopf', flame: 'Flamme', web: 'Spinnennetz', safetypin: 'Sicherheitsnadel',
  daggerheart: 'Dolch-Herz', eye: 'Auge', bat: 'Fledermaus', brokenheart: 'Gebrochenes Herz',
  coffin: 'Sarg', chain: 'Kette',
  ...NEUE_NAMEN,
};

// Effekte: 'glitter' = Funkel-Punkte, 'holo' = Regenbogen-Schimmer (Hologramm-Folie)
const FX = {
  starglitter: 'glitter', heartglitter: 'glitter', sparkle: 'glitter', crown: 'glitter',
  heartholo: 'holo', starholo: 'holo', butterfly: 'holo', cd: 'holo', moon: 'holo',
  ...NEUE_FX,
};

/** Kategorien für die Sticker-Auswahl. Vertrag mit main.js: [{ id, name, types: [type, …] }] */
export const STICKER_CATEGORIES = [
  ...NEUE_KATEGORIEN,
  { id: 'retro', name: 'Retro', types: ['tape', 'player', 'boombox', 'floppy', 'console', 'pager', 'camera', 'cd', 'skate'] },
  { id: 'musik', name: 'Musik', types: ['note', 'guitar', 'pick', 'vinyl', 'headphones', 'speaker', 'mic', 'horns'] },
  { id: 'herzen', name: 'Herzen & Sterne', types: ['heart', 'heartglitter', 'heartholo', 'star', 'starglitter', 'starholo', 'shootingstar', 'sparkle', 'kiss', 'crown'] },
  { id: 'natur', name: 'Natur', types: ['flower', 'rose', 'butterfly', 'mushroom', 'moon', 'sun', 'cloud', 'rainbow', 'bolt'] },
  { id: 'essen', name: 'Essen', types: ['cherry', 'pizza', 'donut', 'bubbletea', 'icecream', 'candy'] },
  { id: 'woerter', name: 'Wörter', types: ['loud', 'ninety', 'nosleep', 'rewind', 'mixtape', 'xoxo', 'nope', 'rock', 'playloud'] },
  { id: 'smileys', name: 'Smileys', types: ['smiley', 'wink', 'dizzy', 'melt', 'alien'] },
  { id: 'dark', name: 'Dark', types: ['skull', 'flame', 'web', 'safetypin', 'daggerheart', 'eye', 'bat', 'brokenheart', 'coffin', 'chain'] },
  { id: 'winter', name: 'Winter & Feiern', types: ['snowflake', 'tree', 'gift'] },
];

// kleiner deterministischer Zufall (damit jeder Sticker immer gleich aussieht)
function rnd(seed) {
  let a = 0;
  for (const ch of seed) a = (a * 31 + ch.charCodeAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function glitterDots(type) {
  const r = rnd(type);
  let s = '';
  for (let i = 0; i < 70; i++) {
    const x = (r() * 100).toFixed(1), y = (r() * 100).toFixed(1);
    const col = r() < 0.6 ? '#ffffff' : r() < 0.5 ? '#fff3b0' : '#ffd1f0';
    s += `<circle cx="${x}" cy="${y}" r="${(0.5 + r() * 1.3).toFixed(2)}" fill="${col}" opacity="${(0.45 + r() * 0.55).toFixed(2)}"/>`;
  }
  for (let i = 0; i < 6; i++) s += twinkle(+(12 + r() * 76).toFixed(1), +(12 + r() * 76).toFixed(1), 2.6 + r() * 3.2, '#fff', 0.95);
  return s;
}

// Funkelsterne im äußeren Bereich, damit Gesichter in der Mitte frei bleiben
function funkeln(r) {
  let s = '';
  for (let i = 0; i < 5; i++) {
    const a = (i + r() * 0.7) / 5 * Math.PI * 2, q = 27 + r() * 8;
    s += twinkle(+(50 + Math.cos(a) * q).toFixed(1), +(50 + Math.sin(a) * q).toFixed(1), +(3 + r() * 3.6).toFixed(1), '#fff', 0.95);
  }
  return s;
}

// Dichter Folien-Glitzer: viele kleine Rauten, pro Farbe ein einziger Pfad (hält das SVG klein)
function glitterDense(type) {
  const r = rnd(type + 'd');
  const farben = [['#ffffff', 0.8, 300], ['#000000', 0.22, 240], ['#ffc2ea', 0.8, 90], ['#a8ecff', 0.8, 90], ['#fff0a0', 0.85, 100]];
  let s = '';
  for (const [c, op, n] of farben) {
    let d = '';
    for (let i = 0; i < n; i++) {
      const a = (0.4 + r() * 0.8).toFixed(1), b = (0.4 + r() * 0.8).toFixed(1);
      d += `M${(4 + r() * 92).toFixed(1)} ${(3 + r() * 93).toFixed(1)}l${a} ${b}-${a} ${b}-${a}-${b}z`;
    }
    s += `<path d="${d}" fill="${c}" opacity="${op}"/>`;
  }
  return s + funkeln(r);
}

// Holo-Folie: Regenbogen-Fläche mit hellen und dunklen Dreieck-Splittern
function prismaShards(type) {
  const r = rnd(type + 'p');
  const pfad = (n, g) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      d += `M${(r() * 100).toFixed(1)} ${(r() * 100).toFixed(1)}`;
      for (let j = 0; j < 2; j++) d += `l${((r() - 0.5) * g).toFixed(1)} ${((r() - 0.5) * g).toFixed(1)}`;
      d += 'z';
    }
    return d;
  };
  const s = `<path d="${pfad(50, 20)}" fill="#fff" opacity="0.24"/><path d="${pfad(26, 20)}" fill="#6a4fc0" opacity="0.16"/><path d="${pfad(26, 20)}" fill="#fff59a" opacity="0.3"/>`;
  return s + funkeln(r);
}

// Abnutzung: kleine Abplatzer und feine Kratzer in Creme
function kratzer(type) {
  const r = rnd(type + 'a');
  let a = '', b = '';
  for (let i = 0; i < 46; i++) { const g = (0.25 + r() * 0.75).toFixed(1); a += `M${(r() * 100).toFixed(1)} ${(r() * 100).toFixed(1)}h${g}l.3 ${g}h-${g}z`; }
  for (let i = 0; i < 9; i++) b += `M${(8 + r() * 84).toFixed(1)} ${(8 + r() * 84).toFixed(1)}l${(3 + r() * 9).toFixed(1)} ${(-6 + r() * 5).toFixed(1)}`;
  return `<path d="${a}" fill="#f3ead2" opacity="0.6"/><path d="${b}" stroke="#f3ead2" stroke-width="0.45" fill="none" opacity="0.5"/>`;
}

/** Klebeband, Papier und Stoff: nur Motiv + weicher Schatten, kein weißer Rand, kein Glanz. */
function wrapMatt(type, inner, material) {
  const id = 'st-' + type;
  const [dy, blur, op] = { band: [0.8, 0.7, 0.22], papier: [1.3, 1, 0.34], stoff: [1.6, 1, 0.5] }[material];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256">` +
    `<defs><filter id="${id}-r" x="-10%" y="-10%" width="120%" height="125%" color-interpolation-filters="sRGB">` +
    `<feDropShadow dx="0.5" dy="${dy}" stdDeviation="${blur}" flood-color="#1c0f1e" flood-opacity="${op}"/></filter></defs>` +
    `<g filter="url(#${id}-r)"${material === 'band' ? ' opacity="0.9"' : ''}><g transform="translate(50 49.5) scale(0.93) translate(-50 -50)">${inner}</g></g></svg>`;
}

function wrap(type, inner) {
  if (NEUES_MATERIAL[type]) return wrapMatt(type, inner, NEUES_MATERIAL[type]);
  const id = 'st-' + type; // eindeutige IDs, falls das SVG doch einmal direkt ins HTML kommt
  const fx = FX[type];
  // Filter: Silhouette ausdehnen → weich runden → weiß füllen; darunter ein versetzter Schatten.
  const filter = `<filter id="${id}-r" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
<feMorphology in="SourceAlpha" operator="dilate" radius="4.2" result="d"/>
<feGaussianBlur in="d" stdDeviation="1.4" result="b"/>
<feComponentTransfer in="b" result="m"><feFuncA type="linear" slope="5" intercept="-1.2"/></feComponentTransfer>
<feFlood flood-color="#ffffff"/><feComposite in2="m" operator="in" result="w"/>
<feOffset in="m" dx="0.8" dy="2" result="o"/><feFlood flood-color="#2a1238" flood-opacity="0.32"/><feComposite in2="o" operator="in" result="sh"/>
<feMerge><feMergeNode in="sh"/><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="${id}-wd" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
<feMorphology in="SourceAlpha" operator="dilate" radius="4.2" result="d"/>
<feGaussianBlur in="d" stdDeviation="1.4" result="b"/>
<feComponentTransfer in="b" result="m"><feFuncA type="linear" slope="5" intercept="-1.2"/></feComponentTransfer>
<feFlood flood-color="#ffffff"/><feComposite in2="m" operator="in"/></filter>
<filter id="${id}-wi" color-interpolation-filters="sRGB"><feFlood flood-color="#ffffff"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
  const grads = `<linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#fff" stop-opacity="0.5"/><stop offset="0.3" stop-color="#fff" stop-opacity="0.06"/>
<stop offset="0.52" stop-color="#fff" stop-opacity="0"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.22"/>
<stop offset="0.66" stop-color="#fff" stop-opacity="0"/></linearGradient>` + (fx === 'holo' || fx === 'prisma' || fx === 'folie' ? `
<linearGradient id="${id}-h" x1="0" y1="0" x2="1" y2="0.8">
<stop offset="0" stop-color="#ff7ad9"/><stop offset="0.2" stop-color="#ffe27a"/><stop offset="0.4" stop-color="#7dffb2"/>
<stop offset="0.6" stop-color="#7ad7ff"/><stop offset="0.8" stop-color="#b98cff"/><stop offset="1" stop-color="#ff7ad9"/></linearGradient>` : '');
  const art = `<g id="${id}-a" transform="translate(50 50) scale(0.86) translate(-50 -50)">${inner}</g>`;
  const masks = `<mask id="${id}-mf" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><use href="#${id}-a" filter="url(#${id}-wd)"/></mask>` +
    (fx ? `<mask id="${id}-mi" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><use href="#${id}-a" filter="url(#${id}-wi)"/></mask>` : '');
  let over = '';
  if (fx === 'holo') over = `<rect width="100" height="100" fill="url(#${id}-h)" opacity="0.55" mask="url(#${id}-mi)"/>`;
  if (fx === 'folie') over = `<rect width="100" height="100" fill="url(#${id}-h)" opacity="0.4" mask="url(#${id}-mi)"/>`;
  if (fx === 'glitter') over = `<g mask="url(#${id}-mi)">${glitterDots(type)}</g>`;
  if (fx === 'prisma') over = `<g mask="url(#${id}-mi)"><rect width="100" height="100" fill="url(#${id}-h)" opacity="0.28"/>${prismaShards(type)}</g>`;
  if (fx === 'dicht') over = `<g mask="url(#${id}-mi)">${glitterDense(type)}</g>`;
  if (fx === 'alt') over = `<g mask="url(#${id}-mi)">${kratzer(type)}</g>`;
  // Glanzstreifen über den ganzen Sticker (inkl. weißem Rand) = Vinyl-Look
  const gloss = `<rect width="100" height="100" fill="url(#${id}-g)" mask="url(#${id}-mf)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100" width="256" height="256">` +
    `<defs>${filter}${grads}${art}${masks}</defs>` +
    `<use href="#${id}-a" filter="url(#${id}-r)"/>${over}${gloss}</svg>`;
}

Object.assign(ART, neueSticker({ word, starPts, twinkle, rnd }));

export const STICKERS = Object.keys(ART).map((type) => ({ type, name: NAMES[type] || type, svg: wrap(type, ART[type]) }));

const BY_TYPE = new Map(STICKERS.map((s) => [s.type, s]));
const urlCache = new Map();
const imgCache = new Map();

export function stickerDataUrl(type) {
  const s = BY_TYPE.get(type) || STICKERS[0];
  let url = urlCache.get(s.type);
  if (!url) {
    url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.svg);
    urlCache.set(s.type, url);
  }
  return url;
}

/**
 * Schimmer-Maske für Holo- und Glitzer-Sticker (cassette.js macht daraus den Glanz, der sich beim Drehen ändert):
 * Rot = Regenbogen-Folie, Grün = Glitzer, der weiße Rand bleibt schwarz (kein Schimmer). null = Sticker ohne Effekt.
 */
const FX_KANAL = { holo: '#ff0000', folie: '#ff0000', prisma: '#ff5000', glitter: '#00ff00', dicht: '#00ff00' };
export const schimmert = (type) => !!FX_KANAL[FX[type]] && !NEUES_MATERIAL[type];
const maskenCache = new Map();
export function stickerMaske(type) {
  if (!schimmert(type) || !ART[type]) return Promise.resolve(null);
  if (!maskenCache.has(type)) {
    const id = 'sm-' + type;
    const fuell = (n, farbe, rand) => `<filter id="${id}-${n}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">` +
      (rand ? '<feMorphology in="SourceAlpha" operator="dilate" radius="4.2" result="d"/>' : '') +
      `<feFlood flood-color="${farbe}"/><feComposite in2="${rand ? 'd' : 'SourceAlpha'}" operator="in"/></filter>`;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256">' +
      `<defs>${fuell('r', '#000000', true)}${fuell('i', FX_KANAL[FX[type]], false)}<g id="${id}-a" transform="translate(50 50) scale(0.86) translate(-50 -50)">${ART[type]}</g></defs>` +
      `<use href="#${id}-a" filter="url(#${id}-r)"/><use href="#${id}-a" filter="url(#${id}-i)"/></svg>`;
    maskenCache.set(type, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { maskenCache.delete(type); resolve(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }));
  }
  return maskenCache.get(type);
}

export function stickerImage(type) {
  const key = BY_TYPE.has(type) ? type : STICKERS[0].type;
  let p = imgCache.get(key);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => { imgCache.delete(key); reject(new Error('Sticker konnte nicht geladen werden: ' + key)); };
      img.src = stickerDataUrl(key);
    });
    imgCache.set(key, p);
  }
  return p;
}
