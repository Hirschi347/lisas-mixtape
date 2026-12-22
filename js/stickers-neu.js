// Runde 3: neue Sticker im Stil der Pinterest-Pins (Klebeband, Aufnäher, Grunge, 90er-Kram,
// Schriftzüge, Glitzer). Alles eigene Motive, keine Marken, Logos oder Bandnamen.
// Diese Datei liefert nur die Zeichnungen; Rand, Schatten, Glanz und Effekte macht wrap() in stickers.js.
// Die gemeinsamen Helfer kommen als Parameter herein (kein Kreis-Import).

const DARK = '#1f1b20';
const CREME = '#ece0c4';
const f = (n) => +n.toFixed(1);

/** Farbe abdunkeln (k < 1) oder aufhellen (k > 1). */
export function ton(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1)));
  return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

// ---------- Kurzformen zum Zeichnen ----------
const st = (c, w) => (c ? ` stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : '');
const p = (d, fill, w = 2.2, c = DARK) => `<path d="${d}" fill="${fill}"${st(w ? c : '', w)}/>`;
const l = (d, c = DARK, w = 2, op = 1) => `<path d="${d}" fill="none"${st(c, w)}${op < 1 ? ` opacity="${op}"` : ''}/>`;
const fl = (d, fill, op = 1) => `<path d="${d}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`;
const k = (x, y, r, fill, w = 2.2, c = DARK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${st(w ? c : '', w)}/>`;
const r = (x, y, b, h, rx, fill, w = 2.2, c = DARK) => `<rect x="${x}" y="${y}" width="${b}" height="${h}" rx="${rx}" fill="${fill}"${st(w ? c : '', w)}/>`;
const g = (tf, s) => `<g transform="${tf}">${s}</g>`;
const dreh = (a, s, x = 50, y = 50) => g(`rotate(${a} ${x} ${y})`, s);
// Verlauf; ID immer mit Typ-Präfix, damit sie eindeutig bleibt
const verlauf = (T, n, farben, x2 = 0, y2 = 1) => `<linearGradient id="st-${T}-v${n}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
  farben.map((c, i) => `<stop offset="${f(i / (farben.length - 1) * 100)}%" stop-color="${c}"/>`).join('') + '</linearGradient>';
const u = (T, n) => `url(#st-${T}-v${n})`;
// Metall-Draht: dunkle Kontur, grauer Kern, Lichtkante
const draht = (d, w = 4, c = '#b9b8b6') => l(d, DARK, w + 3.4) + l(d, c, w) + l(d, '#fff', w * 0.3, 0.75);

export function neueSticker({ word, starPts, twinkle, rnd }) {
  const stern = (x, y, R, i, c, w = 0, rot = -90, n = 5) => `<polygon points="${starPts(x, y, R, i, n, rot)}" fill="${c}"${st(w ? DARK : '', w)}/>`;

  // ---------- Papier & Klebeband ----------
  /** Rechteck mit gerissenen Seiten (sides: l r o u), Rest gerade. zack = Zickzack wie vom Abroller. */
  function riss(T, x, y, b, h, sides = 'lr', amp = 2, zack = false) {
    const z = rnd(T + x + y + sides);
    const pts = [];
    const seite = (x0, y0, x1, y1, torn) => {
      const len = Math.hypot(x1 - x0, y1 - y0), n = torn ? Math.max(3, Math.round(len / (zack ? 1.7 : 2.6))) : 1;
      const nx = (y1 - y0) / len, ny = -(x1 - x0) / len;
      for (let i = 0; i < n; i++) {
        const o = !torn ? 0 : zack ? (i % 2 ? amp : 0) : (z() - 0.5) * 2 * amp;
        pts.push(`${f(x0 + (x1 - x0) * i / n + nx * o)} ${f(y0 + (y1 - y0) * i / n + ny * o)}`);
      }
    };
    seite(x, y, x + b, y, sides.includes('o'));
    seite(x + b, y, x + b, y + h, sides.includes('r'));
    seite(x + b, y + h, x, y + h, sides.includes('u'));
    seite(x, y + h, x, y, sides.includes('l'));
    return 'M' + pts.join(' L') + ' Z';
  }
  /** Knitterfalten: Paare aus dunkler und heller Linie. */
  function knitter(T, x, y, b, h, n = 6, op = 0.2) {
    const z = rnd(T + 'k');
    let a = '', c = '';
    for (let i = 0; i < n; i++) {
      const x0 = x + z() * b, y0 = y + z() * h, w = z() * Math.PI, L = 5 + z() * Math.min(b, h) * 0.6;
      const q = (v, lo, hi) => f(Math.max(lo, Math.min(hi, v)));
      const x1 = q(x0 + Math.cos(w) * L, x, x + b), y1 = q(y0 + Math.sin(w) * L, y, y + h);
      const mx = q((x0 + x1) / 2 + z() * 4 - 2, x, x + b), my = q((y0 + y1) / 2 + z() * 4 - 2, y, y + h);
      a += `M${f(x0)} ${f(y0)} L${mx} ${my} L${x1} ${y1} `;
      c += `M${f(x0 + 0.7)} ${f(y0 + 0.7)} L${f(mx + 0.7)} ${f(my + 0.7)} L${f(x1 + 0.7)} ${f(y1 + 0.7)} `;
    }
    return l(a, '#3a2410', 0.7, op) + l(c, '#fff', 0.8, op * 2);
  }
  /** Feine Flecken (Altpapier, abgeplatzte Farbe) als ein einziger Pfad. */
  function flecken(T, x, y, b, h, n, c, op = 0.5, gr = 0.8) {
    const z = rnd(T + 'f' + c);
    let d = '';
    for (let i = 0; i < n; i++) { const s = f(0.2 + z() * gr); d += `M${f(x + z() * b)} ${f(y + z() * h)}h${s}l${f(s * 0.4)} ${s}h-${s}z`; }
    return fl(d, c, op);
  }
  /** Kreppstreifen mit Faserrillen und gezackten Enden */
  function krepp(T, y, h, c, x = 4, b = 92) {
    const z = rnd(T + y);
    let ril = '';
    for (let i = 0; i < 34; i++) { const xx = f(x + 3 + z() * (b - 6)), a = y + z() * h * 0.6; ril += `M${xx} ${f(a)} L${f(xx + z() * 1.6 - 0.8)} ${f(Math.min(y + h - 0.5, a + h * (0.15 + z() * 0.4)))} `; }
    const d = riss(T, x, y, b, h, 'lr', 1.8, true);
    return fl(d, c) + fl(`M${x + 2} ${y} H${x + b - 2} V${f(y + h * 0.16)} H${x + 2}Z`, '#fff', 0.28) +
      fl(`M${x + 2} ${f(y + h * 0.86)} H${x + b - 2} V${y + h} H${x + 2}Z`, '#000', 0.08) +
      l(ril, ton(c, 0.7), 0.6, 0.42) + knitter(T, x + 4, y + 1, b - 8, h - 2, 7, 0.16);
  }

  // ---------- Stickerei ----------
  /** Werkzeugkasten für einen Aufnäher: Flächen mit Fadenlagen, Satinstich-Linien und Kettelrand. */
  function garn(T) {
    const muster = [0, 35, 90, 140].map((a) => `<pattern id="st-${T}-s${a}" width="7" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(${a})">` +
      '<path d="M0 .2H7M0 1.4H7" stroke="#000" stroke-width=".42" opacity=".34"/><path d="M.5 .75H6.4M0 1.95H2.8M3.8 1.95H7" stroke="#fff" stroke-width=".5" opacity=".3"/>' +
      '<path d="M0 .2V1.4M3.4 1.4V2.6" stroke="#000" stroke-width=".4" opacity=".4"/></pattern>').join('');
    return {
      defs: `<defs>${muster}</defs>`,
      flaeche: (d, c, a = 0) => `<path d="${d}" fill="${c}"/><path d="${d}" fill="url(#st-${T}-s${a})"/>`,
      satin: (d, c, w = 1.8) => `<path d="${d}" fill="none" stroke="${ton(c, 0.55)}" stroke-width="${w}" stroke-linejoin="round"/>` +
        `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-dasharray=".8 .32" stroke-linejoin="round"/>`,
      rand: (d, c, w = 5) => `<path d="${d}" fill="none" stroke="${ton(c, 0.5)}" stroke-width="${w + 0.8}" stroke-linejoin="round"/>` +
        `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="1.25 .5" stroke-linejoin="round"/>` +
        `<path d="${d}" fill="none" stroke="#fff" stroke-width="${f(w * 0.3)}" stroke-dasharray="1.25 .5" stroke-linejoin="round" opacity=".3"/>`,
    };
  }
  const kreis = (x, y, q, e = q) => `M${x - q} ${y} a${q} ${e} 0 1 0 ${2 * q} 0 a${q} ${e} 0 1 0 ${-2 * q} 0Z`;
  const HERZ = 'M50 88 C22 68 9 51 12 34 C15 17 38 12 50 30 C62 12 85 17 88 34 C91 51 78 68 50 88Z';

  /** Dicke Plakat-Schrift: Tiefe (versetzte Lagen), Kontur, Farbe, Lichtlinie */
  function dick(txt, x, y, size, c, { ink = DARK, tiefe = 0, tc = ink, w = 5, gap = 3.4, rot = 0, slant = 0, licht = '' } = {}) {
    let s = '';
    for (let i = tiefe; i > 0; i--) s += word(txt, x + i * 0.8, y + i * 0.8, size, tc, { ink: tc, w: w + 0.6, gap, rot, slant });
    s += word(txt, x, y, size, c, { ink, w, gap, rot, slant });
    if (licht) s += word(txt, x - 0.4, y - 0.5, size, licht, { ink: null, w: w * 0.24, gap, rot, slant });
    return s;
  }
  // Schrift ohne Kontur
  const text = (txt, x, y, size, c, o = {}) => word(txt, x, y, size, c, { ink: null, w: 2.4, gap: 3, ...o });

  // Spielkarten-Zeichen (Mitte x/y, s = halbe Höhe)
  const PIK = 'M0 -10 C3 -5 10 -2 10 3 C10 8 4 9 1.4 5.4 L4 10 L-4 10 L-1.4 5.4 C-4 9 -10 8 -10 3 C-10 -2 -3 -5 0 -10Z';
  const HRZ = 'M0 9.5 C-6 4 -10 0 -9.4 -4.4 C-9 -10 -2.4 -10 0 -4.6 C2.4 -10 9 -10 9.4 -4.4 C10 0 6 4 0 9.5Z';
  const KARO = 'M0 -10 L7.4 0 L0 10 L-7.4 0Z';

  const FLAMME = ['M50 93 C25 93 12 76 17 57 C20 45 29 40 28 24 C38 30 42 38 42 46 C48 36 50 20 43 7 C62 14 74 30 72 48 C77 44 79 38 78 31 C88 42 90 56 86 68 C81 84 69 93 50 93Z',
    'M50 87 C33 87 24 75 27 62 C29 54 35 50 35 40 C42 46 44 52 44 58 C52 48 56 36 54 24 C64 34 68 46 65 60 C70 57 72 52 73 48 C80 62 74 87 50 87Z',
    'M50 83 C40 83 35 75 38 67 C40 62 44 59 44 53 C50 57 52 62 51 68 C56 63 58 57 58 51 C67 61 66 83 50 83Z'];
  const BLITZ = 'M58 5 L18 55 L44 55 L33 95 L83 40 L56 40 L70 5Z';

  // ---------- Bausteine Glitzer ----------
  // pralle Vinyl-Form: Verlauf + Lichtkante
  const smile = (x, y, q, c = DARK) => `<ellipse cx="${x - q * 0.34}" cy="${y - q * 0.22}" rx="${f(q * 0.12)}" ry="${f(q * 0.2)}" fill="${c}"/><ellipse cx="${x + q * 0.34}" cy="${y - q * 0.22}" rx="${f(q * 0.12)}" ry="${f(q * 0.2)}" fill="${c}"/>` +
    l(`M${f(x - q * 0.58)} ${f(y + q * 0.16)} Q${x} ${f(y + q * 0.92)} ${f(x + q * 0.58)} ${f(y + q * 0.16)}`, c, f(q * 0.12)) +
    l(`M${f(x - q * 0.67)} ${f(y + q * 0.1)} l${f(q * 0.17)} ${f(q * 0.08)} M${f(x + q * 0.67)} ${f(y + q * 0.1)} l${f(-q * 0.17)} ${f(q * 0.08)}`, c, f(q * 0.09));
  /** gefalteter 3D-Stern (jede Zacke halb hell, halb dunkel) */
  function faltstern(x, y, R, i, hell, dunkel, rot = -90) {
    const q = starPts(x, y, R, i, 5, rot).split(' ');
    let a = '', b = '';
    q.forEach((pt, n) => { const nx = q[(n + 1) % 10]; const d = `M${x} ${y} L${pt.replace(',', ' ')} L${nx.replace(',', ' ')}Z `; if (n % 2) a += d; else b += d; });
    return fl(a, hell) + fl(b, dunkel) + `<polygon points="${q.join(' ')}" fill="none"${st(DARK, 2.2)}/>`;
  }
  const bluete = (x, y, n, abst, rx, ry, c, w = 2.2, rot = 0) => {
    let s = '';
    for (let i = 0; i < n; i++) s += `<ellipse cx="${x}" cy="${y - abst}" rx="${rx}" ry="${ry}" transform="rotate(${f(rot + i * 360 / n)} ${x} ${y})" fill="${c}"${st(w ? DARK : '', w)}/>`;
    return s;
  };

  /** Spinnennetz-Viertel aus einer Ecke */
  function netz(cx, cy, R, ringe, speichen = 6) {
    let d = '';
    const pt = (i, q) => { const a = i / speichen * Math.PI / 2; return [f(cx + Math.cos(a) * q), f(cy + Math.sin(a) * q)]; };
    for (let i = 0; i <= speichen; i++) d += `M${cx} ${cy} L${pt(i, R * (i % 2 ? 0.9 : 1)).join(' ')} `;
    for (const q of ringe) for (let i = 0; i < speichen; i++) d += `M${pt(i, q).join(' ')} Q${pt(i + 0.5, q * 0.84).join(' ')} ${pt(i + 1, q).join(' ')} `;
    let rand = `M${cx} ${cy} L${pt(0, R).join(' ')} `;
    for (let i = 0; i < speichen; i++) rand += `Q${pt(i + 0.5, R * 0.78).join(' ')} ${pt(i + 1, R * ((i + 1) % 2 ? 0.9 : 1)).join(' ')} `;
    return [d, rand + 'Z'];
  }
  const knochen = (x0, x1, y, w, c) => { const m = w * 0.62; return p(`M${x0} ${y - w / 2} H${x1} a${m} ${m} 0 1 1 ${w * 0.75} ${w / 2} a${m} ${m} 0 1 1 ${-w * 0.75} ${w / 2} H${x0} a${m} ${m} 0 1 1 ${-w * 0.75} ${-w / 2} a${m} ${m} 0 1 1 ${w * 0.75} ${-w / 2}Z`, c); };
  const spinne = (x, y, s = 1) => g(`translate(${x} ${y}) scale(${s})`,
    l('M-3 -2 L-10 -8 L-13 -3 M-3 0 L-11 -1 L-14 5 M-3 3 L-10 5 L-11 12 M-2 5 L-7 11 L-6 16 M3 -2 L10 -8 L13 -3 M3 0 L11 -1 L14 5 M3 3 L10 5 L11 12 M2 5 L7 11 L6 16', DARK, 1.6) +
    `<ellipse cy="5" rx="5" ry="6.5" fill="${DARK}"/>` + k(0, -3, 3.4, DARK, 0) + fl('M0 2 L2 5 L0 8 L-2 5Z', '#b23a30'));

  const ART = {
    // ===== Klebeband & Etiketten =====
    krepp: (T) => dreh(-7, krepp(T, 35, 30, '#dcc79a')),

    kreppnotiz: (T) => dreh(4, krepp(T, 32, 36, '#c9cfae') + text('SEITE A', 47, 50, 14, '#2b2a33', { w: 2.6, gap: 2.4, rot: -2, slant: -8 }) +
      l('M12 61 Q30 58 48 61 T84 59', '#a8382f', 1.8)),

    kreuzband: (T) => dreh(38, krepp(T + '1', 38, 24, '#d9c08c', 2, 96)) + dreh(-42, krepp(T + '2', 38, 24, '#e6d3a4', 2, 96)),

    absperrband: (T) => {
      const band = (n, y, wort, rot) => {
        const d = riss(T + n, 1, y, 98, 27, 'lr', 2.4);
        let s1 = '';
        for (let x = 4; x < 94; x += 8) s1 += `M${x} ${y + 4.4} l3 -4.4 h4 l-3 4.4Z M${x} ${y + 27} l3 -4.4 h4 l-3 4.4Z `;
        return dreh(rot, fl(d, '#e8b92c') + fl(`M3 ${y} H97 V${y + 5} H3Z`, '#fff', 0.2) + fl(s1, DARK) +
          text(wort, 50, y + 13.6, 13.4, DARK, { w: 3.6, gap: wort.length > 5 ? 2.6 : 3.6 }) +
          knitter(T + n, 5, y + 1, 90, 25, 9, 0.24) + flecken(T + n, 6, y + 2, 88, 23, 42, '#f7e3a0', 0.7), 50, y + 13);
      };
      return band('a', 18, 'DO NOT', -9) + band('b', 53, 'CROSS', 7);
    },

    gaffa: (T) => {
      let web = '';
      for (let x = 7; x < 95; x += 2.4) web += `M${f(x)} 31 V69 `;
      for (let y = 33; y < 69; y += 2.4) web += `M5 ${f(y)} H95 `;
      return dreh(-14, verlauf(T, 'a', ['#8f9296', '#c9cbcd', '#9a9da1', '#7f8287']) + fl(riss(T, 4, 31, 92, 38, 'lr', 2.6), u(T, 'a')) +
        `<path d="${web}" stroke="#3c3f45" stroke-width=".45" opacity=".24" fill="none"/>` + knitter(T, 8, 32, 84, 36, 14, 0.36) +
        fl('M10 36 L90 34 L90 38 L10 41Z', '#fff', 0.3));
    },

    karoband: (T) => {
      let s = '';
      for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) s += `M${f(5 + i * 5.65)} ${35 + j * 7.5}h5.65v7.5h-5.65z`;
      return dreh(9, fl(riss(T, 4, 35, 92, 30, 'lr', 1.8, true), '#ece4d2') + fl(s, '#2a2529') + fl('M6 35 H94 V40 H6Z', '#fff', 0.22) +
        flecken(T, 6, 36, 88, 28, 60, '#ece4d2', 0.75) + knitter(T, 7, 36, 86, 28, 6, 0.2));
    },

    papierlabel: (T) => dreh(-4, fl(riss(T, 5, 19, 90, 62, 'ru', 2.4), '#fbf6ea') + fl(riss(T + 'i', 5, 19, 87, 59, 'ru', 1.6), '#e2d3ae') +
      r(10, 24, 77, 15, 1, '#a8382f', 0) + text('MIX NR. 7', 48.5, 31.5, 8.6, CREME, { w: 2.8, gap: 2.6 }) +
      l('M12 50 H84 M12 59 H84 M12 68 H78', '#7d6a4a', 0.9, 0.7) + text('FÜR DICH', 44, 47, 7.4, '#2f3d5c', { w: 2, gap: 2.6, slant: -10 }) + text('LAUT HÖREN', 46, 56.4, 6.6, '#2f3d5c', { w: 2, gap: 2.2, slant: -10 }) +
      flecken(T, 8, 40, 80, 36, 50, '#8a6a3a', 0.4) + knitter(T, 8, 21, 80, 55, 9, 0.24) + l(kreis(74, 66, 9), '#7a5630', 1.6, 0.28)),

    papierriss: (T) => {
      let li = '';
      for (let y = 26; y < 86; y += 8) li += `M12 ${y} H88 `;
      return dreh(6, fl(riss(T, 10, 9, 80, 82, 'lrou', 2.6), '#fffdf4') + fl(riss(T + 'i', 12.5, 11.5, 75, 77, 'lrou', 1.8), '#efe6cf') +
        l(li, '#7fa0b4', 0.9, 0.75) + l('M25 13 V87', '#b8544c', 1, 0.75) +
        g('translate(50 47) scale(1.9)', l(HRZ, '#a8382f', 1.7) + l('M-8 -5 Q-4 -10.4 0.6 -3.6 Q4 -10.6 8.6 -6', '#a8382f', 1.1)) +
        l('M36 76 Q44 71 50 76 T66 75', '#2f3d5c', 1.8) + knitter(T, 14, 13, 72, 74, 11, 0.26) + flecken(T, 14, 13, 72, 74, 30, '#8a6a3a', 0.35));
    },

    fragile: (T) => dreh(-5, fl(riss(T, 4, 25, 92, 50, 'r', 1.8), '#b23a30') + r(8, 29, 83, 42, 1.5, 'none', 1.6, CREME) +
      p('M13 37 H27 C27 46 25 50 21.4 51 V59 H26 V62 H14 V59 H18.6 V51 C15 50 13 46 13 37Z', CREME, 0) + l('M20 38 L17.6 42 L21.6 44.4 L19.4 49', '#b23a30', 1.3) +
      text('FRAGILE', 59.4, 43.6, 10, CREME, { w: 3.6, gap: 2 }) + r(31, 56, 56, 9.6, 1, CREME, 0) + text('BITTE LIEB SEIN', 59, 60.8, 3.9, '#b23a30', { w: 2.6, gap: 2.4 }) +
      flecken(T, 6, 27, 86, 46, 75, CREME, 0.6) + knitter(T, 8, 27, 84, 45, 9, 0.28)),

    barcode: (T) => {
      const z = rnd('strichcode');
      let s = '', x = 15;
      while (x < 84) { const w = [0.9, 1.5, 2.4, 3.2][Math.floor(z() * 4)]; s += `M${f(x)} 26 h${w} v${x < 18 || x > 80 ? 45 : 40} h-${w}Z `; x += w + [0.9, 1.3, 2][Math.floor(z() * 3)]; }
      return dreh(3, fl(riss(T, 7, 18, 86, 64, 'lu', 2), '#fffdf4') + fl(riss(T + 'i', 9, 18, 84, 61.5, 'lu', 1.4), '#efe7d3') + fl(s, DARK) +
        text('0 171294 199024', 50, 73, 4.4, DARK, { w: 2, gap: 3.6 }) + flecken(T, 12, 24, 76, 42, 45, '#efe7d3', 0.85) + knitter(T, 11, 20, 78, 58, 7, 0.22));
    },

    praegeband: (T) => dreh(-6, r(3, 37, 94, 26, 2.4, '#8f2f2b', 0) + fl('M4 38 H96 V42 H4Z', '#fff', 0.24) + fl('M4 58.5 H96 V62.5 H4Z', '#000', 0.24) +
      text('PLAY ME', 50.5, 51.2, 13.4, '#3f1012', { w: 3.4, gap: 3.2 }) + text('PLAY ME', 50, 50, 13.4, '#f3e8df', { w: 2.8, gap: 3.2 }) +
      flecken(T, 6, 40, 88, 20, 20, '#f3e8df', 0.5) + l('M3 44 L6 47 M97 52 L93.6 55', '#f3e8df', 1, 0.7)),

    preisschild: (T) => dreh(-8, fl('M8 26 H92 L95 29 L92 32 L95 35 L92 38 L95 41 L92 44 L95 47 L92 50 L95 53 L92 56 L95 59 L92 62 L95 65 L92 68 L95 71 L92 74 H8 L5 71 L8 68 L5 65 L8 62 L5 59 L8 56 L5 53 L8 50 L5 47 L8 44 L5 41 L8 38 L5 35 L8 32 L5 29Z', '#e07a3a') +
      r(11, 30, 78, 11, 1, '#f3e6c8', 0) + text('SONDERPREIS', 50, 35.6, 6.2, '#a8382f', { w: 2.6, gap: 2.6 }) +
      text('4.99', 38, 57.4, 20, DARK, { w: 3, gap: 3 }) + text('DM', 78, 62, 8.6, DARK, { w: 2.8, gap: 2.6 }) +
      flecken(T, 9, 28, 82, 44, 45, '#f7d9bd', 0.65) + knitter(T, 10, 28, 80, 44, 8, 0.24)),

    // ===== Aufnäher =====
    nahtflamme: (T) => { const n = garn(T); return n.defs + n.flaeche(FLAMME[0], '#b5372b', 90) + n.rand(FLAMME[0], '#2b2429') + n.flaeche(FLAMME[1], '#e0792c', 35) + n.satin(FLAMME[1], '#c55a22', 1.6) + n.flaeche(FLAMME[2], '#f1c24b', 140) + n.satin(FLAMME[2], '#f7dc85', 1.4); },

    nahtwuerfel: (T) => {
      const n = garn(T);
      const wuerfel = (x, y, s, a, au) => {
        const o = 'M0 -24 L21 -12 L21 12 L0 24 L-21 12 L-21 -12Z';
        const e = (pts, tf) => pts.map(([q, w]) => `<ellipse cx="${q}" cy="${w}" rx="3.2" ry="3.2" transform="${tf}" fill="#f0e6cf"/>`).join('');
        return g(`translate(${x} ${y}) rotate(${a}) scale(${s})`, n.flaeche(o, '#b5372b', 0) + n.flaeche('M0 0 L21 -12 L21 12 L0 24Z', '#8a2723', 90) + n.flaeche('M0 0 L-21 -12 L-21 12 L0 24Z', '#a63029', 35) +
          n.rand(o, '#2b2429', 4.4) + n.satin('M-21 -12 L0 0 L21 -12 M0 0 V24', '#e08a78', 1.4) +
          e(au[0], 'matrix(.88 .5 -.88 .5 0 -12)') + e(au[1], 'matrix(.88 .5 0 1 -10.5 6)') + e(au[2], 'matrix(.88 -.5 0 1 10.5 6)'));
      };
      return n.defs + wuerfel(67, 33, 1.12, 14, [[[0, 0]], [[-6, -6], [0, 0], [6, 6]], [[-5, -6], [5, 6]]]) +
        wuerfel(35, 62, 1.32, -10, [[[-6, -6], [6, 6], [6, -6], [-6, 6], [0, 0]], [[-5, -6], [5, -6], [-5, 6], [5, 6]], [[-5, -7], [5, -7], [-5, 0], [5, 0], [-5, 7], [5, 7]]]);
    },

    nahtkarten: (T) => {
      const n = garn(T);
      const karte = (a, zeichen, c) => dreh(a, n.flaeche('M31 14 Q31 10 35 10 H65 Q69 10 69 14 V64 Q69 68 65 68 H35 Q31 68 31 64Z', '#eadfc6', 0) + n.rand('M31 14 Q31 10 35 10 H65 Q69 10 69 14 V64 Q69 68 65 68 H35 Q31 68 31 64Z', '#2b2429', 4) +
        g('translate(50 41) scale(1.15)', n.flaeche(zeichen, c, 35) + n.satin(zeichen, ton(c, 1.15), 1)) + word('A', 39.5, 20, 8, c, { ink: null, w: 2.8, stich: true }) + dreh(180, word('A', 39.5, 20, 8, c, { ink: null, w: 2.8, stich: true }), 50, 39), 50, 100);
      return g('translate(6 12) scale(.88)', n.defs + karte(-24, KARO, '#b5372b') + karte(0, HRZ, '#b5372b') + karte(24, PIK, '#2b2429'));
    },

    nahtblitz: (T) => { const n = garn(T); return n.defs + n.flaeche(BLITZ, '#e5b434', 35) + n.flaeche('M44 55 L33 95 L83 40 L70 40 L48 68 L52 55Z', '#cf7f2a', 140) + n.rand(BLITZ, '#2b2429') + n.satin('M57 14 L30 48 L46 48', '#f7e29a', 2.2); },

    nahtfledermaus: (T) => {
      const n = garn(T);
      const d = 'M50 36 L45 22 L41 36 C36 40 33 37 30 28 C22 21 11 24 3 34 C12 38 14 47 12 61 C20 54 27 55 31 65 C36 58 42 60 45 68 L50 80 L55 68 C58 60 64 58 69 65 C73 55 80 54 88 61 C86 47 88 38 97 34 C89 24 78 21 70 28 C67 37 64 40 59 36 L55 22Z';
      return n.defs + n.flaeche(d, '#a5322c', 90) + n.rand(d, '#2b2429') +
        n.flaeche('M50 40 L46 32 L43 40 Q40 56 50 74 Q60 56 57 40 L54 32Z', '#2b2429', 0) + n.satin('M42 46 C36 46 32 42 29 34 M42 48 C32 48 22 44 13 36 M42 50 C32 52 24 52 17 54 M43 54 C38 54 34 56 31.6 60 M58 46 C64 46 68 42 71 34 M58 48 C68 48 78 44 87 36 M58 50 C68 52 76 52 83 54 M57 54 C62 54 66 56 68.4 60', '#4a1a1c', 1.7) +
        k(47.2, 44, 1.6, '#f1c24b', 0) + k(52.8, 44, 1.6, '#f1c24b', 0) + fl('M48 49 L49 52.4 L50 49 L51 52.4 L52 49Z', '#f0e6cf');
    },

    nahtkatze: (T) => {
      const n = garn(T), W = '#f0e8d4';
      const d = 'M31 9 L42 17 Q50 14.6 58 17 L69 9 L71 30 Q71 42 62 47 Q72 58 72.6 76 Q80 72 78 60 Q77 49 85 48 Q93 50 92 64 Q90 86 72 92 L29 92 Q26 66 38 47 Q29 42 29 30Z';
      return n.defs + n.flaeche(d, '#2b2830', 90) + n.rand(d, '#d9cfb8', 4.4) +
        n.flaeche('M36 28 Q36 20 50 20 Q64 20 64 28 Q64 36 58 38 L57 43 H43 L42 38 Q36 36 36 28Z', W, 0) + n.satin('M35 16 L37 22 M65 16 L63 22', W, 2) +
        `<ellipse cx="43.4" cy="29" rx="4" ry="4.6" fill="#2b2830"/><ellipse cx="56.6" cy="29" rx="4" ry="4.6" fill="#2b2830"/>` + fl('M50 33.4 L52 36.4 H48Z', '#2b2830') + l('M46.6 39.6 V43 M50 39.6 V43 M53.4 39.6 V43', '#2b2830', 1) +
        n.satin('M50 47 V78', W, 3) + n.satin('M50 53 Q41 51 39 59 M50 53 Q59 51 61 59 M50 59.5 Q40 58 37.6 66 M50 59.5 Q60 58 62.4 66 M50 66 Q42 65 39.6 72 M50 66 Q58 65 60.4 72', W, 2) +
        n.satin('M43 77 Q50 72 57 77 M43 77 L36 84 L41 88 H33 M57 77 L64 84 L59 88 H67 M45.6 80 V88 M54.4 80 V88', W, 2.2) + `<path d="M71 86 Q85 81 86 65 Q86 58 84.6 53" fill="none" stroke="${W}" stroke-width="2.6" stroke-dasharray="3.4 1.6"/>`;
    },

    nahtwelle: (T) => {
      const n = garn(T);
      const rahmen = 'M8 14 Q8 8 14 8 H86 Q92 8 92 14 V86 Q92 92 86 92 H14 Q8 92 8 86Z';
      const w = 'M8 88 V56 C16 30 40 17 62 23 C80 28 86 42 78 53 C76 43 68 39 60 42 C49 47 50 63 62 70 C72 76 84 73 92 67 V88 Q92 92 86 92 H14 Q8 92 8 88Z';
      return n.defs + n.flaeche(rahmen, '#e6d2a8', 0) + n.flaeche(kreis(74, 27, 11), '#b5372b', 0) + n.flaeche(w, '#3f6f92', 35) +
        n.satin('M14 84 C14 58 28 38 50 34 M24 87 C22 66 32 48 45 43 M36 88 C32 74 36 60 43 53 M48 89 C43 82 42 74 44 67 M60 89 C54 86 52 82 51 78 M92 80 C82 85 74 85 66 82', '#a9c9d2', 2.4) +
        n.satin('M9 56 C17 31 40 18 62 23.6 C80 28 86 42 78 53 C76 43 68 39 60 42', '#f0e8d4', 3.6) +
        [[79, 54, 3.6], [73, 47, 3], [84, 45, 3.4], [68, 44, 2.6], [83, 36, 3], [64, 49, 2.2], [86, 58, 2.2], [72, 57, 2]].map((q) => n.flaeche(kreis(...q), '#f0e8d4', 0)).join('') + n.rand(rahmen, '#26344f');
    },

    nahtlava: (T) => {
      const n = garn(T);
      return n.defs + n.flaeche('M42 7 H58 L70 62 L60 76 L70 93 H30 L40 76 L30 62Z', '#5a4a86', 90) + n.flaeche('M42 7 H58 L61 21 H39Z', '#b9b2a6', 0) + n.flaeche('M30 62 H70 L60 76 L70 93 H30 L40 76Z', '#b9b2a6', 0) +
        n.flaeche('M33 62 C34 52 44 55 46 49 C48 43 55 45 54 51 C53 57 64 53 67 62Z', '#d9577a', 35) + n.flaeche(kreis(51, 34, 6, 7.4), '#d9577a', 35) + n.flaeche(kreis(45.6, 25, 2.8), '#e88a9e', 35) + n.flaeche(kreis(59, 43, 2.6), '#e88a9e', 35) +
        n.satin('M40.6 24 L34 56', '#a99ad0', 1.8) + n.satin('M39 21 H61 M31 62 H69 M40 76 H60', '#2b2429', 1.8) + n.rand('M42 7 H58 L70 62 L60 76 L70 93 H30 L40 76 L30 62Z', '#2b2429', 4.6);
    },

    nahtplanet: (T) => {
      const n = garn(T);
      return n.defs + n.flaeche(kreis(50, 50, 42), '#2d2f55', 0) + n.flaeche(kreis(50, 50, 22), '#d98a5a', 35) + n.satin('M30 42 Q50 50 70 41 M29 53 Q50 62 71 52 M35 64 Q50 70 65 63', '#b8603e', 3) +
        dreh(-20, n.satin('M29 46 C12 46 8 54 22 58 C38 63 62 63 78 58 C92 54 88 46 71 46', '#ecd08a', 4.4)) +
        [[24, 25, 5], [78, 74, 5.4], [73, 20, 3.4], [22, 76, 3.4]].map(([x, y, q]) => twinkle(x, y, q, '#f0e8d4')).join('') + n.rand(kreis(50, 50, 42), '#c9973a');
    },

    nahtherz: (T) => {
      const n = garn(T);
      return n.defs + n.flaeche(HERZ, '#b03a4a', 35) + n.rand(HERZ, '#e2b8b4') + n.satin('M26 32 Q31 24 39 28', '#e58f97', 3) +
        dreh(-32, n.flaeche('M28 44 H72 Q78 44 78 51 Q78 58 72 58 H28 Q22 58 22 51 Q22 44 28 44Z', '#dcb98c', 90) + n.satin('M28 44 H72 Q78 44 78 51 Q78 58 72 58 H28 Q22 58 22 51 Q22 44 28 44Z', '#a5794c', 1.5) + n.flaeche('M41 44 H59 V58 H41Z', '#ecd9b8', 0) + [[45, 48], [50, 48], [55, 48], [45, 54], [50, 54], [55, 54]].map(([x, y]) => k(x, y, 0.9, '#a5794c', 0)).join(''), 50, 51);
    },

    nahtpilz: (T) => {
      const n = garn(T);
      const d = 'M37 56 C18 60 8 54 9 45 C12 22 32 10 50 10 C68 10 88 22 91 45 C92 54 82 60 63 56 C62 68 66 78 70 86 Q50 96 30 86 C34 78 38 68 37 56Z';
      return n.defs + n.flaeche(d, '#e6d7b4', 90) + n.flaeche('M9 45 C12 22 32 10 50 10 C68 10 88 22 91 45 C92 54 82 60 50 57 C18 60 8 54 9 45Z', '#a8382f', 35) + [[31, 32, 6], [53, 24, 7], [72, 37, 5.6], [47, 44, 4.4], [19, 45, 3.4], [83, 48, 2.8]].map((q) => n.flaeche(kreis(...q), '#f0e8d4', 0)).join('') +
        n.satin('M14 53 Q50 62 86 53', '#c9a878', 2.4) + n.satin('M44 62 Q43 74 40 84 M50 62 V87 M56 62 Q57 74 60 84', '#bda57a', 1.4) + n.rand(d, '#4a3a2c', 4.6);
    },

    nahtrockon: (T) => {
      const n = garn(T), d = 'M50 13 C78 13 95 29 95 50 C95 71 78 87 50 87 C22 87 5 71 5 50 C5 29 22 13 50 13Z';
      return n.defs + n.flaeche(d, '#3f6e6b', 0) + n.satin('M50 20 C74 20 88 33 88 50 C88 67 74 80 50 80 C26 80 12 67 12 50 C12 33 26 20 50 20Z', '#e0b552', 1.5) +
        word('ROCK', 50, 43, 20, '#f0e8d4', { ink: '#1f3a3a', w: 4.4, gap: 3.4, stich: true }) + word('ON', 50, 66, 14, '#e0b552', { ink: '#1f3a3a', w: 4.2, gap: 3.4, stich: true }) +
        `<polygon points="${starPts(28, 66, 6, 2.6)}" fill="#c9503e"/><polygon points="${starPts(72, 66, 6, 2.6)}" fill="#c9503e"/>` + n.rand(d, '#a8382f');
    },

    // ===== Grunge & Metal =====
    metalschaedel: () => g('translate(4 2) scale(.92)', dreh(28, knochen(12, 88, 72, 9, '#cfc1a0'), 50, 72) + dreh(-28, knochen(12, 88, 72, 9, '#dccfae'), 50, 72) +
      p('M50 6 C74 6 86 22 84 42 C83 52 77 55 75 60 L73 68 L66 70 L65 84 Q50 90 35 84 L34 70 L27 68 L25 60 C23 55 17 52 16 42 C14 22 26 6 50 6Z', '#e6dabb', 2.8) +
      fl('M84 42 C83 52 77 55 75 60 L73 68 L66 70 L65 84 Q58 87 52 87.4 Q66 66 70 46 Q74 26 62 9 C78 13 86 26 84 42Z', '#a8946c', 0.45) +
      fl('M25 43 C26 33 42 33 45 44 C46 55 29 60 25 50Z', DARK) + fl('M75 43 C74 33 58 33 55 44 C54 55 71 60 75 50Z', DARK) + k(36, 47, 2.4, '#b23a30', 0) + k(64, 47, 2.4, '#b23a30', 0) +
      fl('M50 52 L44.6 63 Q47 65 50 62 Q53 65 55.4 63Z', DARK) + l('M36 71 Q50 76 64 71 M40 69 V83 M45 70 V85 M50 70 V86 M55 70 V85 M60 69 V83', DARK, 2) +
      l('M58 7 L54 16 L60 21 L56 29 M60 21 L66 23', DARK, 1.8) + l('M23 30 Q28 17 39 12', '#fff', 3, 0.6) + l('M70 60 L66 65 M73 56 L68 62 M78 44 L76 50 M80 34 L78 40', '#6d5c3c', 1.2, 0.8)),

    metalhand: () => {
      const H = '#dfb894', S = '#b98a66';
      return dreh(-5, r(23, 9, 14, 46, 7, H, 2.8), 30, 50) + dreh(8, r(66, 17, 12.4, 42, 6.2, H, 2.8), 72, 56) + l('M27.6 16 V34', '#fff', 2.2, 0.45) + l('M74 24 L72.6 38', '#fff', 2, 0.45) +
        p('M24 46 H76 V64 Q75 76 67 80 V86 H33 V80 Q24 74 24 62Z', H, 2.8) + fl('M75 52 V64 Q74 75 66 79 L60 79 Q70 66 70 52Z', S, 0.6) +
        r(37, 34, 14, 26, 6.6, H, 2.6) + r(51.6, 35, 13.6, 25, 6.4, H, 2.6) + r(40.4, 49, 7.4, 8.6, 3, DARK, 0) + r(54.8, 49, 7.2, 8.4, 3, DARK, 0) +
        p('M25 68 C22 58 28 54 34 57 L56 63 C63 65 62 74 54 73.4 L38 74', H, 2.6) + dreh(16, r(49.6, 64, 9, 6.4, 3, DARK, 0), 54, 67) +
        r(27, 80, 46, 14, 2.4, '#2f2a30', 2.6) + [34, 42, 50, 58, 66].map((x) => p(`M${x - 3.2} 90 L${x} 82.4 L${x + 3.2} 90Z`, '#c9c7c2', 1)).join('');
    },

    metalnadel: () => dreh(-32, l('M22 41 H84', DARK, 7.6) + l('M24 59 H84', DARK, 7.6) + k(86, 50, 9, 'none', 7.6) + `<g fill="none" stroke="#bdbbb8" stroke-width="4.2" stroke-linecap="round"><path d="M22 41 H86 M24 59 H86"/><circle cx="86" cy="50" r="9"/></g>` + l('M24 40 H84 M30 58 H80 M80 44 A9 9 0 0 1 93 46', '#fff', 1.3, 0.85) +
      p('M27 34 C12 31 4 40 4 50 C4 60 12 69 27 66 C31 65 31 60 28 58 L20 54 V46 L28 42 C31 40 31 35 27 34Z', '#c4c2bf', 2.8) + l('M10 45 Q12 38 22 38', '#fff', 2, 0.8) + l('M9 55 Q12 62 22 62', '#77747a', 1.6, 0.8), 50, 42) +
      draht('M55 53 V62', 1.8) + stern(56, 76, 15, 6.4, '#a8382f', 2.6) + stern(56, 76, 7, 3, '#d8685a'),

    metalplek: (T) => {
      const z = rnd(T); let m = '';
      for (let i = 0; i < 13; i++) { const x = 20 + z() * 56, y = 14 + z() * 52; m += `M${f(x)} ${f(y)} q${f(3 + z() * 6)} ${f(-5 - z() * 3)} ${f(8 + z() * 5)} ${f(z() * 4)} q${f(-1 - z() * 3)} ${f(5 + z() * 4)} ${f(-7)} ${f(3 + z() * 3)} q-6 -1 ${f(-3)} ${f(-6)}Z `; }
      const d = 'M50 94 C30 74 10 48 12 28 C14 12 32 7 50 7 C68 7 86 12 88 28 C90 48 70 74 50 94Z';
      return `<clipPath id="st-${T}-c"><path d="${d}"/></clipPath>` + p(d, '#7a3b22', 0) + `<g clip-path="url(#st-${T}-c)">${fl(m, '#d08a3c', 0.75)}${fl('M88 28 C90 48 70 74 50 94 Q74 50 74 8 Q88 14 88 28Z', '#2a120c', 0.35)}</g>` + p(d, 'none', 3) +
        g('translate(50 41) scale(.52) translate(-50 -50)', p(BLITZ, '#efe3c6', 5)) + l('M22 34 Q22 18 40 15', '#fff', 3, 0.55) + l('M42 76 L48 82 M58 70 L63 74 M36 68 L40 70', '#efe3c6', 1, 0.7);
    },

    metalkette: () => {
      let a = '', b = '';
      const N = 12;
      for (let i = 0; i <= N; i++) {
        const t = i / N * 2 - 1, x = 50 + t * 43, y = 12 + (1 - t * t) * 40, w = Math.atan2(-2 * t * 40, 43) * 180 / Math.PI;
        const tf = `translate(${f(x)} ${f(y)}) rotate(${f(w)})`;
        if (i % 2) b += g(tf, l('M-5.4 0 H5.4', DARK, 7) + l('M-5.4 0 H5.4', '#a5a3a2', 3.8) + l('M-5 -1 H5', '#fff', 1, 0.8));
        else a += g(tf, `<rect x="-8" y="-5.6" width="16" height="11.2" rx="5.6" fill="none" stroke="${DARK}" stroke-width="6.4"/><rect x="-8" y="-5.6" width="16" height="11.2" rx="5.6" fill="none" stroke="#c6c4c1" stroke-width="3.4"/><path d="M-5 -6.4 H4" stroke="#fff" stroke-width="1.1" opacity=".9"/>`);
      }
      return g('translate(4 3) scale(.92)', a + b + draht('M41 68 V58 Q41 49 50 49 Q59 49 59 58 V68', 4.6) + r(33, 64, 34, 29, 4, '#c79a3e', 2.8) + fl('M36 67 H64 V71 H36Z', '#f3d88f', 0.8) + fl('M58 72 H64 V90 H40 Q56 88 58 72Z', '#7c5718', 0.45) + k(50, 76, 3.6, DARK, 0) + fl('M48.4 77 H51.6 L53 86 H47Z', DARK));
    },

    metalrose: () => l('M50 56 Q46 76 52 95', DARK, 7.4) + l('M50 56 Q46 76 52 95', '#4f6b45', 3.8) + p('M48.6 70 L42 67 L47.6 75Z M49.6 82 L56 78.6 L50.4 87Z', '#4f6b45', 1.6) +
      p('M48 80 C38 66 22 66 12 74 C20 88 36 90 48 80Z', '#5d7b4c', 2.6) + l('M18 75 Q32 74 46 80 M28 75 L26 70 M34 76 L36 70 M30 75.6 L28 82', '#2f4429', 1.3) + p('M50 72 C58 58 74 56 86 62 C80 78 64 82 50 72Z', '#5d7b4c', 2.6) + l('M80 63 Q66 64 52 72 M70 64.6 L70 59 M64 66 L68 73', '#2f4429', 1.3) +
      p('M24 32 C14 18 30 4 46 9 C60 0 82 10 78 28 C90 40 78 58 62 57 C48 68 26 60 26 46 C16 44 18 36 24 32Z', '#7e2226', 2.8) + p('M27 28 C24 14 42 8 50 14 C62 6 78 18 72 32 C74 46 60 52 50 48 C36 52 24 42 27 28Z', '#a02e30', 2.2) +
      p('M35 28 C33 18 46 14 52 19 C62 15 69 26 63 34 C60 43 48 44 43 39 C36 39 33 34 35 28Z', '#bd433f', 2) + l('M44 28 C44 22 55 21 56 28 C57 35 47 37 46 31 C46 28 51 27 51.4 30', DARK, 2) + l('M26 46 C36 54 48 54 54 48 M62 57 C70 52 74 44 72 34 M31 20 C28 26 29 32 32 36', '#4c1016', 1.8) + l('M33 17 Q38 12 45 13 M60 13 Q69 15 71 23', '#e58a7c', 2, 0.8),

    metalnetz: () => { const [d, rand] = netz(6, 6, 88, [16, 30, 45, 60, 74]); return fl(rand, '#2f2b33') + l(rand, DARK, 3) + l(d, '#e4dcc8', 1.7) + l('M72 40 V60', '#e4dcc8', 3.6) + l('M72 40 V60', DARK, 1.2) + spinne(72, 69, 1.45); },

    metalkerze: () => {
      const flamme = (x, y, s) => g(`translate(${x} ${y}) scale(${s})`, p('M0 0 C-8 0 -8 -9 -3 -13 C0 -16 0 -19 -1 -23 C7 -18 9 -10 7 -5 C6 -1 3 0 0 0Z', '#e0792c', 2) + fl('M0 -1 C-4 -1 -4 -6 -1 -9 C1 -11 1 -12 1 -14 C5 -9 5 -1 0 -1Z', '#f8e08c'));
      const stab = (x, y, b, c) => p(`M${x} ${y} Q${x + b / 2} ${y - 4} ${x + b} ${y} V86 H${x}Z`, c, 2.6) + fl(`M${x + b * 0.68} ${y} H${x + b - 1} V86 H${x + b * 0.6}Z`, '#000', 0.25) + p(`M${x - 1} ${y} Q${x + b / 2} ${y - 6} ${x + b + 1} ${y} V${y + 13} q-2.4 5 -4 0 V${y + 8} q-2 -3 -3.6 0 V${y + 21} q-2.6 6 -4.4 0 V${y + 9} q-1.6 -3 -3 0 V${y + 15} q-1.8 4 -3.4 0Z`, ton(c, 1.22), 2) + l(`M${x + b / 2} ${y - 2} V${y - 6}`, DARK, 2);
      return p('M8 88 C8 80 20 80 26 82 H76 C84 80 93 82 92 89 C90 95 12 95 8 88Z', '#4b454d', 2.6) + stab(17, 48, 18, '#6e2428') + flamme(26, 43, 0.86) + stab(66, 56, 17, '#6e2428') + flamme(74.5, 51, 0.78) + stab(39, 30, 22, '#35303a') + flamme(50, 25, 0.98);
    },

    metalshirt: (T) => {
      const d = 'M34 10 Q50 20 66 10 L80 16 L97 38 L83 49 L76 42 V92 H24 V42 L17 49 L3 38 L20 16Z';
      return p(d, '#2c292f', 2.8) + fl('M76 42 V92 H64 Q72 66 70 30Z', '#000', 0.35) + l('M34 10 Q50 24 66 10', '#57525b', 3) + l('M24 42 L27 32 M76 42 L73 32 M8 40 L20 47 M92 40 L80 47 M25 88.4 H75', '#57525b', 1.4) +
        dick('LISA', 50, 36, 12, '#e6dabb', { ink: '#a8382f', w: 3, gap: 3 }) + g('translate(50 57) scale(.3) translate(-50 -48)', p('M50 6 C74 6 86 22 84 42 C83 52 77 55 75 60 L73 68 L66 70 L65 84 Q50 90 35 84 L34 70 L27 68 L25 60 C23 55 17 52 16 42 C14 22 26 6 50 6Z', '#e6dabb', 0) + fl('M25 43 C26 33 42 33 45 44 C46 55 29 60 25 50Z M75 43 C74 33 58 33 55 44 C54 55 71 60 75 50Z M50 52 L44 64 H56Z M41 72 h3 v14 h-3z M48.5 72 h3 v14 h-3z M56 72 h3 v14 h-3z', DARK)) +
        g('translate(35 57) scale(.2) translate(-50 -50)', fl(BLITZ, '#d3a032')) + g('translate(65 57) scale(-.2 .2) translate(-50 -50)', fl(BLITZ, '#d3a032')) + text('WORLD TOUR 94', 50, 76, 4, '#d0584c', { w: 2.6, gap: 2.4 }) + text('LAUT + SCHIEF', 50, 82.6, 3.4, '#e6dabb', { w: 2.2, gap: 2.6 }) + flecken(T, 28, 28, 44, 56, 50, '#2c292f', 0.9, 0.9);
    },

    metalaufnaeher: (T) => {
      const n = garn(T), d = riss(T, 6, 22, 88, 56, 'lrou', 1.5);
      let faden = ''; const z = rnd(T);
      for (let i = 0; i < 16; i++) { const x = f(8 + z() * 84), o = i % 2; faden += `M${x} ${o ? 22 : 78} q${f(z() * 4 - 2)} ${o ? -3 : 3} ${f(z() * 5 - 2.5)} ${o ? -5 : 5} `; }
      const nadel = (x, y, a) => g(`translate(${x} ${y}) rotate(${a}) scale(.2) translate(-50 -50)`, l('M18 41 H86 M24 59 H86', DARK, 13) + l('M18 41 H86 M24 59 H86', '#d2d0cc', 7.6) + k(88, 50, 9, '#d2d0cc', 5) + p('M27 34 C12 31 4 40 4 50 C4 60 12 69 27 66Z', '#d2d0cc', 5));
      return n.defs + l(faden, '#3a363e', 0.8) + n.flaeche(d, '#2a272d', 0) + `<path d="M10 26 H90 V74 H10Z" fill="none" stroke="#d9cfb8" stroke-width="1.3" stroke-dasharray="3.4 2"/>` +
        // gezacktes Metal-Logo „KRACH“ (ausgedacht)
        fl('M12 46 L30 40 L26 45Z M88 46 L70 40 L74 45Z M50 30 L46.6 41 H53.4Z M50 73 L47 61 H53Z M30 60 L20 70 L25 59Z M70 60 L80 70 L75 59Z M32 34 L30 44 H35Z M68 34 L70 44 H65Z', '#e6dabb') + word('KRACH', 50, 50.6, 16.4, '#e6dabb', { ink: '#8e2f2b', w: 3.4, gap: 2.8 }) + flecken(T, 14, 30, 72, 40, 80, '#2a272d', 0.85) + nadel(15, 24, 32) + nadel(85, 24, 148);
    },

    metalherz: () => {
      let s = '';
      const pt = [[50, 86, 0], [32, 72, 40], [18, 55, 60], [13, 36, 90], [25, 19, 150], [41, 21, 30], [50, 31, 0], [59, 21, 150], [75, 19, 30], [87, 36, 90], [82, 55, 120], [68, 72, 140]];
      for (const [x, y, a] of pt) s += g(`translate(${x} ${y}) rotate(${a})`, p('M-9 -5 L0 -2 L9 -6 L2.4 0 L9 5 L0 2 L-9 6 L-2.4 0Z', '#d6d3ce', 1.8));
      return fl(HERZ, '#8e2a2c') + fl('M50 80 C74 62 84 48 82 34 C78 56 60 68 44 76Z', '#4c1016', 0.6) + l('M24 34 Q28 24 37 27', '#e58a7c', 3, 0.8) + draht(HERZ, 3, '#a9a6a3') + `<path d="${HERZ}" fill="none" stroke="${DARK}" stroke-width="3" stroke-dasharray=".9 3"/>` + s + p('M66 84 q-4 6 0 8.4 q4 -2.4 0 -8.4Z', '#8e2a2c', 1.4);
    },

    metallippen: () => p('M4 44 C18 24 36 18 50 28 C64 18 82 24 96 44 C86 74 66 84 50 84 C34 84 14 74 4 44Z', '#8c1f2b', 2.8) + p('M14 45 C30 38 40 42 50 42 C60 42 70 38 86 45 C78 62 64 67 50 67 C36 67 22 62 14 45Z', '#26090f', 2.2) +
      p('M22 42.6 Q36 38 50 42 Q64 38 78 42.6 L75 50 L70 49 L66 64 L60.6 48.6 L50 49.6 L39.4 48.6 L34 64 L30 49 L25 50Z', '#f1ead8', 1.8) + l('M39.4 42 V48.6 M50 42 V49.6 M60.6 42 V48.6', '#a39a86', 1) + l('M20 37 Q34 26 44 32 M58 31 Q68 28 78 36', '#e58a92', 2.6, 0.7) + l('M32 76 Q50 81 68 75', '#e58a92', 3, 0.6) + p('M66 66 q-4.4 8 0 11 q4.4 -3 0 -11Z', '#b5232f', 1.4),

    metalacht: () => p(FLAMME[0], '#b5372b', 2.8) + fl(FLAMME[1], '#e0792c') + l('M22 60 Q25 50 31 45 M79 52 Q83 60 81 68', '#f1c24b', 2.4) + k(50, 64, 27, '#262329', 2.8) + fl('M74 54 A26 26 0 0 1 36 86 Q66 82 74 54Z', '#000', 0.5) + k(50, 62, 12.6, CREME, 0) + word('8', 50, 62, 14, DARK, { ink: null, w: 3.2 }) + l('M30 56 Q33 46 42 42', '#fff', 3.4, 0.75),

    // ===== 90er-Kram =====
    kofferplayer: () => l('M15 52 C10 -6 90 -6 85 52', DARK, 7) + l('M15 52 C10 -6 90 -6 85 52', '#b9bcc0', 3.4) + l('M20 28 C28 8 60 4 74 16', '#fff', 1.2, 0.8) +
      l('M16 62 C14 84 22 92 34 90', DARK, 2.6) + r(26, 30, 48, 64, 5, '#4a6a94', 2.8) + fl('M66 32 H70 Q72 32 72 35 V90 Q72 92 70 92 H64Z', '#1d3152', 0.5) + r(29, 25, 9, 7, 1.6, '#c9503e', 2) + r(41, 25, 9, 7, 1.6, '#c4c2bd', 2) + r(53, 25, 9, 7, 1.6, '#c4c2bd', 2) +
      r(31, 37, 38, 34, 3, '#c6cfd2', 2.2) + r(34, 41, 32, 25, 2, '#33313a', 0) + r(36, 43, 28, 8, 1, '#e8dcc0', 0) + r(36, 47, 28, 2, 0, '#c9503e', 0) + k(43, 58, 4.4, '#e8dcc0', 0) + k(57, 58, 4.4, '#e8dcc0', 0) + k(43, 58, 1.8, DARK, 0) + k(57, 58, 1.8, DARK, 0) + fl('M32 38 H48 L38 70 H32Z', '#fff', 0.28) +
      r(31, 76, 24, 5, 1, '#d3a032', 0) + l('M31 86 H50', '#a9bdd6', 1.6) + k(64, 82, 4.6, '#c4c2bd', 1.8) + l('M64 82 L66.6 79.4', DARK, 1.4) + r(6, 42, 17, 22, 8, '#d9763a', 2.8) + r(77, 42, 17, 22, 8, '#d9763a', 2.8) + l('M11 49 V57 M89 49 V57', '#f3b98c', 2.4),

    ghettokiste: () => {
      const box = (x) => k(x, 62, 16.6, '#35333a', 2.6) + k(x, 62, 12.4, '#55525b', 1.4) + k(x, 62, 7.4, '#2a282e', 1.2) + k(x, 62, 3, '#a9a6a3', 0) + l(`M${x - 10} 56 A12 12 0 0 1 ${x - 3} 50.6`, '#fff', 1.6, 0.5) + [45, 135, 225, 315].map((a) => k(f(x + Math.cos(a * Math.PI / 180) * 16.6), f(62 + Math.sin(a * Math.PI / 180) * 16.6), 1.3, '#d8d6d1', 0.8)).join('');
      let eq = '';
      [5, 8, 4, 9, 6, 3, 7].forEach((h, i) => { eq += `M${f(39.2 + i * 3.2)} ${46 - h} h2 v${h} h-2Z `; });
      return l('M80 32 L93 5', DARK, 4) + l('M80 32 L93 5', '#cfcdc9', 1.8) + k(93, 5, 2.2, '#cfcdc9', 1.4) + l('M19 32 V20 Q19 14 26 14 H74 Q81 14 81 20 V32', DARK, 8) + l('M19 32 V20 Q19 14 26 14 H74 Q81 14 81 20 V32', '#8e8c8d', 4) +
        r(3, 29, 94, 57, 5, '#bdbbb7', 2.8) + fl('M5 31 H95 V35 H5Z', '#fff', 0.55) + fl('M5 79 H95 V84 H5Z', '#000', 0.18) + box(21.5) + box(78.5) + r(37.4, 34.4, 25.2, 13, 1.4, '#22262b', 1.4) + fl(eq, '#8fd08a') + r(38, 50, 24, 19, 2, '#55525b', 1.8) + r(41, 53, 18, 10, 1, '#e8dcc0', 1) + k(46, 58.6, 2.2, DARK, 0) + k(54, 58.6, 2.2, DARK, 0) + r(41, 54, 18, 2, 0, '#c9503e', 0) +
        [38, 43, 48, 53, 58].map((x, i) => r(x, 73, 4, 5, 0.8, i ? '#e4e1da' : '#c9503e', 1)).join('') + r(7, 36.6, 14, 4.4, 1, '#d3a032', 1) + k(88, 38.6, 3, '#e4e1da', 1.2) + k(80.4, 38.6, 2.4, '#e4e1da', 1.2);
    },

    pixelspiel: () => {
      // eigene Quer-Form mit Griffen
      let px = '';
      const bild = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
      bild.forEach((z, j) => [...z].forEach((c, i) => { if (c === 'X') px += `M${f(41.6 + i * 2.4)} ${f(35 + j * 2.4)}h2.4v2.4h-2.4z`; }));
      return p('M18 24 H82 C94 24 98 36 97 52 C96 72 92 80 84 79 C76 78 76 68 68 68 H32 C24 68 24 78 16 79 C8 80 4 72 3 52 C2 36 6 24 18 24Z', '#7f6fa8', 2.8) + fl('M97 50 C96 72 92 80 84 79 C78 78 76 70 70 68 Q88 64 90 28 Q98 34 97 50Z', '#3d3163', 0.45) + l('M9 40 Q10 29 20 28 H60', '#fff', 2, 0.5) +
        r(31, 29, 38, 31, 3, '#35323b', 2) + r(35, 32.6, 30, 23, 1, '#a9bd7c', 0) + fl('M35 32.6 H50 L42 55.6 H35Z', '#fff', 0.2) + fl(px, '#3a4a2c') + l('M37 53 H63', '#3a4a2c', 1.6) +
        p('M13.4 38 H19 V43.6 H24.6 V49.2 H19 V54.8 H13.4 V49.2 H7.8 V43.6 H13.4Z', '#2b2830', 1.4) + k(86.4, 41, 4.4, '#d3a032', 1.8) + k(78, 50, 4.4, '#c9503e', 1.8) + l('M43 64 H48 M52 64 H57', '#2b2830', 2.6) + l('M78 62 L82 58 M81.6 65 L85.6 61 M85 68 L89 64', '#3d3163', 1.6);
    },

    klapphandy: (T) => dreh(14, l('M69 16 V4', DARK, 6) + l('M69 16 V4', '#8d95a5', 2.6) + p('M31 12 Q31 7 37 7 H67 Q73 7 73 12 V46 H31Z', '#9fb0c8', 2.8) + fl('M67 9 Q71 9 71 13 V46 H65Z', '#4b5d7c', 0.5) + r(36, 13, 32, 26, 2, '#23304a', 1.8) + verlauf(T, 'd', ['#5d8fd0', '#a8d4e8']) + r(38, 15, 28, 22, 1, u(T, 'd'), 0) +
      l('M41 20 V18.6 M43.6 20 V17.6 M46.2 20 V16.8', '#fff', 1.5) + r(58, 17, 5.6, 3, 0.6, '#fff', 0) + g('translate(52 28.6) scale(.52)', fl(HRZ, '#fff')) + l('M46 42.6 H58', '#4b5d7c', 1.6) +
      r(33, 45, 38, 7, 3, '#6f8099', 2.4) + p('M31 51 H73 V86 Q73 95 63 95 H41 Q31 95 31 86Z', '#b2c1d6', 2.8) + fl('M66 53 H71 V86 Q71 93 63 93 H58 Q66 90 66 80Z', '#4b5d7c', 0.4) + k(52, 60, 5.4, '#dfe7ef', 1.8) + k(52, 60, 2, '#6f8099', 0) + r(36, 57, 7, 4, 2, '#7fae7a', 1.2) + r(61, 57, 7, 4, 2, '#c9503e', 1.2) +
      [0, 1, 2, 3].map((j) => [0, 1, 2].map((i) => r(37 + i * 11, 69 + j * 5.8, 8, 3.8, 1.6, '#eef3f7', 1)).join('')).join('')),

    pixelei: () => {
      let px = '';
      ['.XX..XX.', '.XXXXXX.', 'XX.XX.XX', 'XXXXXXXX', 'XX.XX.XX', '.XX..XX.', '..XXXX..', '.X....X.'].forEach((z, j) => [...z].forEach((c, i) => { if (c === 'X') px += `M${f(41.2 + i * 2.2)} ${f(43 + j * 2.2)}h2.2v2.2h-2.2z`; }));
      let kette = '';
      for (let i = 0; i < 14; i++) { const a = 2.5 + i * 0.449; kette += k(f(63 + Math.cos(a) * 14), f(13 + Math.sin(a) * 9), 2.5, '#c9c7c2', 1.3); }
      return kette + g('translate(6 12) scale(.88)', k(50, 12, 4.6, '#dc8ba6', 2.8) + p('M50 14 C72 14 88 42 88 62 C88 82 72 94 50 94 C28 94 12 82 12 62 C12 42 28 14 50 14Z', '#dc8ba6', 2.8) + fl('M88 62 C88 82 72 94 50 94 C42 94 34 92 28 89 Q76 88 78 38 C84 46 88 54 88 62Z', '#8c4468', 0.4) + l('M21 54 Q26 32 41 21', '#fff', 3.2, 0.6) +
        p('M29 40 L35 35 L41 37 L50 33.6 L59 37 L65 35 L71 40 L69 47 L72 53 L69 60 L71 66 L65 70 L59 67.6 L50 71 L41 67.6 L35 70 L29 66 L31 60 L28 53 L31 47Z', '#e9c35a', 2) + r(36, 40, 28, 24, 2, '#c4d0a4', 2) + fl(px, '#3a4030') + [33, 50, 67].map((x, i) => k(x, i === 1 ? 84 : 81, 4, '#5e9a9a', 1.8) + k(x - 1, i === 1 ? 83 : 80, 1.2, '#d3ecea', 0)).join('') + stern(20, 68, 4, 1.8, '#f3e2a2') + stern(80, 68, 4, 1.8, '#f3e2a2') + stern(24, 78, 2.6, 1.2, '#fff') + stern(77, 78, 2.6, 1.2, '#fff'));
    },

    diskettemix: () => dreh(-5, p('M12 14 Q12 10 16 10 H80 L90 20 V86 Q90 90 86 90 H16 Q12 90 12 86Z', '#3a3f78', 2.8) + fl('M84 16 L88 21 V86 Q88 88 86 88 H76 Q84 60 84 16Z', '#12153c', 0.45) + r(30, 10, 42, 27, 1.6, '#c6c8ca', 2.4) + fl('M32 12 H44 L38 35 H32Z', '#fff', 0.55) + r(57, 14, 9, 18, 1, '#3a3f78', 1.6) +
      r(21, 46, 60, 44, 2, '#efe5cc', 2.4) + r(21, 46, 60, 8, 1, '#c9503e', 0) + l('M26 66 H76 M26 75 H76 M26 84 H76', '#93a5b0', 1) + text('MIX 94', 50, 61.4, 8.6, '#23304a', { w: 2.8, gap: 3, slant: -8, rot: -3 }) + text('GEHEIM!', 47, 78, 7.4, '#a8382f', { w: 2.6, gap: 2.6, slant: -8, rot: -3 }) + r(15, 80, 3.4, 5, 0.4, DARK, 0) + r(83.6, 80, 3.4, 5, 0.4, DARK, 0) + p('M15 18 L18 13 L21 18Z', '#8a90c8', 0)),

    gebranntecd: (T) => {
      let s = '';
      ['#e79ac0', '#f0cf86', '#a6d9a8', '#8cc7dc', '#a99ad6'].forEach((c, i) => { for (const o of [20, 200]) { const a = (o + i * 13) * Math.PI / 180, b = (o + i * 13 + 14) * Math.PI / 180; s += fl(`M50 50 L${f(50 + Math.cos(a) * 43)} ${f(50 + Math.sin(a) * 43)} A43 43 0 0 1 ${f(50 + Math.cos(b) * 43)} ${f(50 + Math.sin(b) * 43)}Z`, c, 0.75); } });
      return verlauf(T, 'a', ['#eceef0', '#b4b9c0', '#e2e5e8', '#a9aeb7'], 1, 1) + k(50, 50, 44, u(T, 'a'), 2.6) + s + `<g fill="none" stroke="#fff" stroke-width=".6" opacity=".55"><circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="32"/><circle cx="50" cy="50" r="26"/></g>` + k(50, 50, 14, '#d9dce0', 1.4) + k(50, 50, 9.6, '#f4f5f6', 1.2) + k(50, 50, 5.4, '#fff', 2.2) +
        text('SOMMER', 50, 24, 9.6, '#23202a', { w: 2.4, gap: 2.4, slant: -10, rot: -4 }) + text('MIT DIR', 50, 77, 8.6, '#23202a', { w: 2.4, gap: 2.4, slant: -10, rot: -4 });
    },

    plattenhuelle: () => k(64, 50, 32, '#232026', 2.8) + `<g fill="none" stroke="#5a5560" stroke-width=".9"><circle cx="64" cy="50" r="28"/><circle cx="64" cy="50" r="24.6"/><circle cx="64" cy="50" r="21"/><circle cx="64" cy="50" r="17.6"/></g>` + l('M86 32 A29 29 0 0 1 93 48', '#fff', 3, 0.5) + k(64, 50, 11, '#c9503e', 1.4) + k(64, 50, 2, CREME, 0) +
      dreh(-3, r(4, 17, 61, 66, 1.6, '#d8c08a', 2.8) + fl('M4 60 C16 48 24 54 34 47 C46 39 54 46 65 34 V83 H4Z', '#4f8a86') + fl('M4 68 C16 58 26 64 36 56 C48 48 56 54 65 45 V83 H4Z', '#c9803a') + fl('M4 76 C16 68 28 73 38 66 C50 58 58 62 65 55 V83 H4Z', '#8e3a30') + k(24, 38, 9, '#c9503e', 0) + text('SONNTAGS', 38, 25, 6, DARK, { w: 2.6, gap: 2.2 }) + l('M8 21 V79 M4 17 L9 22 M65 83 L60 78', '#fff', 1.2, 0.5) + r(4, 17, 61, 66, 1.6, 'none', 2.8), 35, 50),

    knipskiste: () => p('M26 66 H74 V95 H26Z', '#f4efe2', 2.4) + r(30, 68, 40, 20, 0.6, '#4b5a78', 0) + fl('M30 88 L42 76 L50 83 L58 74 L70 85 V88Z', '#7f9a6a') + k(60, 74, 3, '#f1c24b', 0) + p('M16 26 L22 8 H78 L84 26Z', '#3f6e6b', 2.8) + r(9, 24, 82, 44, 6, '#5a918c', 2.8) + fl('M82 27 Q89 27 89 32 V62 Q89 66 84 66 H74 Q84 50 82 27Z', '#1f4441', 0.5) + r(9, 57, 82, 13, 4, '#ece0c4', 2.6) + r(20, 62.4, 60, 3.4, 1.7, DARK, 0) +
      k(50, 38, 19, '#2b2830', 2.6) + k(50, 38, 13.6, '#4a4752', 1.4) + k(50, 38, 8.6, '#1c2438', 1.2) + k(50, 38, 4, '#4b6a9a', 0) + `<ellipse cx="45.6" cy="33" rx="2.6" ry="3.6" fill="#fff" opacity=".85" transform="rotate(35 45.6 33)"/>` + r(27, 12, 24, 9.4, 1.6, '#f3ecd6', 2) + l('M31 13 V20 M35 13 V20 M39 13 V20 M43 13 V20 M47 13 V20', '#b9b09a', 1) + r(60, 12, 13, 9, 1.6, '#23304a', 2) + k(19, 45, 5, '#c9503e', 2) + k(80, 34, 3, '#d3a032', 1.4) + l('M14 30 H26', '#fff', 1.8, 0.5),

    handycam: () => p('M14 34 H62 Q68 34 68 40 V68 Q68 76 60 76 H22 Q14 76 14 68Z', '#a3a1a3', 2.8) + fl('M16 60 H66 V68 Q66 74 60 74 H22 Q16 74 16 68Z', '#4a474e', 0.6) + p('M20 34 V25 Q20 22 24 22 H48 L52 34Z', '#7f7d82', 2.6) + p('M2 42 H14 V56 H2 Q-0 49 2 42Z', '#4a474e', 2.4) + r(4, 24, 18, 9, 3, '#4a474e', 2.4) +
      r(58, 36, 17, 26, 3, '#35333a', 2.6) + r(73, 33, 11, 32, 4, '#55525b', 2.6) + `<ellipse cx="83" cy="49" rx="5" ry="14" fill="#1f2a44"${st(DARK, 2.4)}/><ellipse cx="82.4" cy="44" rx="1.8" ry="4.4" fill="#cfe0ee" opacity=".9"/>` + dreh(-7, r(22, 43, 34, 26, 2.4, '#35333a', 2.4) + r(25.6, 46.4, 27, 19, 1, '#6f9cba', 0) + fl('M25.6 65.4 L34 55 L40 61 L46 53 L52.6 61 V65.4Z', '#4d6b52') + k(46, 51, 2.2, '#f1c24b', 0), 39, 56) +
      k(26, 27.6, 1.8, '#c9503e', 0) + word('REC', 38, 28, 5.6, '#f3ecd6', { ink: null, w: 2.4, gap: 2.4 }) + l('M20 78 C16 92 54 94 60 78', DARK, 7) + l('M20 78 C16 92 54 94 60 78', '#55525b', 3.4) + l('M18 38 H46', '#fff', 1.8, 0.6),

    feuerzeug: (T) => g('translate(-1 7) scale(.9)', verlauf(T, 'a', ['#8b888a', '#e2e0dc', '#aaa7a6', '#747176'], 1, 0) + p('M48 34 C36 33 34 21 41 13 C45 9 46 6 45 1 C57 7 62 18 58 27 C56 32 53 34 48 34Z', '#e0792c', 2.4) + fl('M48 32 C42 31 41 24 45 19 C48 16 48 14 48 11 C54 18 55 31 48 32Z', '#f8e08c') +
      dreh(24, p('M68 21 H94 Q97 21 97 25 V49 H68Z', u(T, 'a'), 2.6), 70, 49) + r(35, 34, 30, 18, 1.4, '#7f7c7e', 2.4) + [40, 45, 50].map((x) => k(x, 40, 1.4, DARK, 0) + k(x, 46, 1.4, DARK, 0)).join('') + k(60, 37, 5.4, '#a9a6a3', 2) + l('M57 34 L63 40 M57 40 L63 34 M60 32.4 V41.6', DARK, 1) +
      p('M27 50 H70 V90 Q70 95 65 95 H32 Q27 95 27 90Z', u(T, 'a'), 2.8) + l('M29 56 H68', DARK, 1.2, 0.6) + g('translate(48.5 75)', stern(0, 0, 14, 6, 'none', 1.8) + stern(0, 0, 8, 3.4, DARK)) + l('M31 60 V88', '#fff', 2, 0.7) + l('M60 88 L66 82 M34 91 L38 87 M62 62 L66 59', '#4a474e', 0.9, 0.6)),

    leinenschuh: () => {
      let s = '';
      for (let i = 0; i < 5; i++) { const x = 40 + i * 6.2, y = 25 + i * 7; s += l(`M${x - 5} ${y + 4} L${x + 9} ${y - 3}`, DARK, 5) + l(`M${x - 5} ${y + 4} L${x + 9} ${y - 3}`, '#f1ead8', 2.8); }
      return p('M14 10 L44 6 Q46 26 64 42 C78 49 95 50 96 68 V74 H10 C9 50 16 34 14 10Z', '#8e2f2f', 2.8) + fl('M12 60 Q30 66 46 50 Q36 30 34 8 L15 11 Q17 32 12 60Z', '#5a1a20', 0.45) + p('M36 7 L46 5 Q49 24 68 41 L58 50 Q38 30 36 7Z', '#c9b896', 2) + p('M68 74 C66 58 74 50 84 53 C94 56 97 64 96 74Z', '#efe7d2', 2.4) + l('M73 60 Q82 56 91 62', '#b9ad92', 1.4) + s +
        p('M7 72 H97 V80 Q97 86 90 86 H14 Q7 86 7 80Z', '#efe7d2', 2.8) + l('M10 77 H95', '#a8382f', 1.8) + l('M10 82 H94', '#23304a', 1.2) + l('M18 16 L20 66 M23 15 L25 64', '#e2a79c', 1, 0.8) + [[37, 18], [40, 28], [46, 38], [53, 46]].map(([x, y]) => k(x, y, 1.4, '#d8d6d1', 0.8)).join('') + l('M50 20 C62 8 70 20 60 24 C52 26 50 20 60 14 C74 8 80 16 74 26', DARK, 4.4) + l('M50 20 C62 8 70 20 60 24 C52 26 50 20 60 14 C74 8 80 16 74 26', '#f1ead8', 2.2) + l('M74 82 V86 M80 82 V86 M86 82 V86', '#b9ad92', 1);
    },

    discokugel: (T) => {
      const z = rnd(T), farben = ['#f4f6f8', '#c9ced6', '#9aa2ae', '#6d7480', '#454a56', '#d8b7c8', '#a9c6d4', '#e2d09a'], teile = farben.map(() => '');
      const R = 36, cx = 50, cy = 58, N = 12, M = 14;
      for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) {
        const v = (a, b) => { const ph = -Math.PI / 2 + a / N * Math.PI, la = -Math.PI / 2 + b / M * Math.PI; return `${f(cx + R * Math.cos(ph) * Math.sin(la))} ${f(cy + R * Math.sin(ph))}`; };
        const licht = 1 - Math.hypot(i / M - 0.3, j / N - 0.28) * 1.35 + (z() - 0.5) * 0.7;
        const n = z() < 0.16 ? 5 + Math.floor(z() * 3) : Math.max(0, Math.min(4, Math.round((1 - licht) * 4)));
        teile[n] += `M${v(j + 0.07, i + 0.07)} L${v(j + 0.07, i + 0.93)} L${v(j + 0.93, i + 0.93)} L${v(j + 0.93, i + 0.07)}Z`;
      }
      return l('M50 2 V18', DARK, 3.4) + l('M50 2 V18', '#c9c7c2', 1.4) + r(44, 15, 12, 8, 1.6, '#8d8b8e', 2.2) + k(cx, cy, R + 0.6, '#2c2f38', 2.6) + teile.map((d, i) => fl(d, farben[i])).join('') + twinkle(36, 42, 11) + twinkle(67, 70, 7) + twinkle(62, 36, 5) + twinkle(30, 72, 4.6);
    },

    videokassette: () => dreh(-4, r(4, 21, 92, 58, 3, '#2c2a30', 2.8) + l('M7 25 H93', '#7a7780', 1.6) + r(9, 40, 22, 26, 2, '#1a181c', 1.6, '#55525b') + r(69, 40, 22, 26, 2, '#1a181c', 1.6, '#55525b') + k(20, 53, 9, '#e6e1d4', 0) + k(80, 53, 9, '#e6e1d4', 0) + k(20, 53, 4, '#2c2a30', 0) + k(80, 53, 4, '#2c2a30', 0) + l('M20 44 V48 M20 58 V62 M11 53 H15 M25 53 H29 M80 44 V48 M80 58 V62 M71 53 H75 M85 53 H89', '#2c2a30', 2) +
      r(33, 32, 34, 40, 1.6, '#efe5cc', 1.6) + r(33, 32, 34, 5, 0, '#c9503e', 0) + r(33, 37, 34, 4, 0, '#d9a23c', 0) + r(33, 41, 34, 4, 0, '#4f8a86', 0) + text('NICHT', 50, 53, 6, '#23304a', { w: 2.6, gap: 2.2 }) + text('LÖSCHEN!', 50, 64, 4, '#a8382f', { w: 2.6, gap: 2.2 }) + l('M8 74 H92', '#000', 1.6, 0.6)),

    roehrentv: () => l('M50 22 L32 3 M50 22 L70 5', DARK, 4.2) + l('M50 22 L32 3 M50 22 L70 5', '#c9c7c2', 1.8) + k(32, 3.6, 2.4, '#c9c7c2', 1.4) + k(70, 5, 2.4, '#c9c7c2', 1.4) + l('M22 86 L17 95 M78 86 L83 95', DARK, 6) + r(5, 20, 90, 68, 7, '#8a5a3a', 2.8) + l('M9 26 H60 M9 82 H88 M9 79 H60', '#c98f5e', 1.2, 0.7) + r(11, 27, 60, 54, 10, '#2c2a30', 2.4) +
      ['#e4dcc6', '#d9b23c', '#5aa3a0', '#6f9a58', '#b05a8a', '#b5402f', '#3f538c'].map((c, i) => fl(`M${f(16 + i * 7.2)} 32 h7.3 v32 h-7.3Z`, c)).join('') + ['#3f538c', '#26232a', '#b05a8a', '#26232a', '#5aa3a0', '#26232a', '#e4dcc6'].map((c, i) => fl(`M${f(16 + i * 7.2)} 64 h7.3 v12 h-7.3Z`, c)).join('') + r(14.6, 30.6, 53, 47, 7, 'none', 3.6, '#2c2a30') + fl('M20 34 H40 L28 72 H20Z', '#fff', 0.22) + k(83, 36, 6, '#e6dabb', 2) + l('M83 36 L86 32.6', DARK, 1.6) + k(83, 52, 4.6, '#e6dabb', 2) + l('M77 64 H89 M77 69 H89 M77 74 H89', DARK, 2),

    gamepad: () => l('M50 34 C50 18 66 26 66 14 C66 6 58 4 52 4', DARK, 4.6) + l('M50 34 C50 18 66 26 66 14 C66 6 58 4 52 4', '#77747a', 2) + p('M24 32 H76 C92 32 98 46 97 64 C96 82 92 90 84 89 C75 88 74 74 64 74 H36 C26 74 25 88 16 89 C8 90 4 82 3 64 C2 46 8 32 24 32Z', '#c5c0b6', 2.8) + fl('M97 62 C96 82 92 90 84 89 C76 88 74 76 66 74 Q88 72 89 38 Q98 48 97 62Z', '#7a746a', 0.5) + l('M9 52 Q12 38 26 37 H50', '#fff', 2.4, 0.7) +
      p('M20 43 H28 V50 H35 V58 H28 V65 H20 V58 H13 V50 H20Z', '#35323b', 2) + k(76, 45, 4.6, '#d3a032', 1.8) + k(76, 62, 4.6, '#c9503e', 1.8) + k(67.4, 53.6, 4.6, '#4f8a86', 1.8) + k(84.6, 53.6, 4.6, '#7f6fa8', 1.8) + l('M42 56 L47 53 M52 56 L57 53', '#35323b', 3.4) + r(43, 41, 14, 5, 1.6, '#a8382f', 1.2),

    // ===== Schriftzüge =====
    neunzigerbaby: () => g('translate(3 3) scale(.92)', dick("90'S", 49, 31, 33, CREME, { w: 4.4, gap: 2.8, tiefe: 4, tc: '#8e2f2b', slant: -4 }) + dick('BABY', 48.5, 72, 21.5, CREME, { w: 5.2, gap: 3.4, tiefe: 4, tc: '#8e2f2b', slant: -4 })),

    zurueck90: () => stern(50, 52, 48, 33, '#4f8a86', 2.8, -84, 13) + stern(50, 52, 41, 29, '#e2b84a', 0, -84, 13) + dick('BACK TO THE', 50, 27, 9, '#f6efdc', { w: 3.6, gap: 2.4, rot: -6, ink: '#3d2a5c', tiefe: 1 }) + dick('90', 41, 59, 37, '#dc6f98', { w: 5, gap: 3.6, rot: -6, tiefe: 5, tc: '#3d2a5c', ink: '#3d2a5c', licht: '#fbd3df' }) + dick('S', 79, 62, 22, '#7fc4c4', { w: 5, rot: -6, tiefe: 3, tc: '#3d2a5c', ink: '#3d2a5c', licht: '#e2f6f4' }),

    // bewusst eigenes Layout: runder Stempel statt schwarz-weißem Balken-Kasten
    explizit: (T) => {
      let zacken = '';
      for (let i = 0; i < 24; i++) zacken += `${i ? 'L' : 'M'}${f(50 + Math.cos(i / 12 * Math.PI) * 47)} ${f(50 + Math.sin(i / 12 * Math.PI) * 47)} L${f(50 + Math.cos((i + 0.5) / 12 * Math.PI) * 42)} ${f(50 + Math.sin((i + 0.5) / 12 * Math.PI) * 42)} `;
      return p(zacken + 'Z', '#b23a30', 2.6) + k(50, 50, 37, 'none', 1.6, CREME) + p('M43 18 L50 9.6 L57 18 L55 24 H45Z', CREME, 0) + word('!', 50, 18, 7.6, '#b23a30', { ink: null, w: 3 }) + dreh(-7, r(0, 35, 100, 30, 2, DARK, 2.4) + r(2.4, 37.4, 95.2, 25.2, 1, 'none', 1.1, CREME) + text('EXPLICIT', 50, 46.4, 12.4, CREME, { w: 3.4, gap: 2.2 }) + text('CONTENT', 50, 57.6, 6, '#e2b84a', { w: 2.8, gap: 5.4 })) + text('SEHR', 50, 72.6, 5.4, CREME, { w: 2.8, gap: 3 }) + text('LAUT', 50, 81, 5, CREME, { w: 2.8, gap: 3 }) + l('M30 28 H40 M60 28 H70', CREME, 1.6) + flecken(T, 12, 14, 76, 74, 50, '#7c211e', 0.8);
    },

    goodtimes: (T) => {
      const d = 'M6 24 H94 V41 Q86 42 86 50 Q86 58 94 59 V76 H6 V59 Q14 58 14 50 Q14 42 6 41Z';
      return dreh(-5, p(d, '#dd8a62', 2.4, '#7a3a26') + r(23, 29, 54, 42, 1.4, 'none', 1.6, '#8e3a2a') + `<path d="M19 27 V73 M81 27 V73" stroke="#8e3a2a" stroke-width="1.4" stroke-dasharray="2 2.4"/>` + text('GOOD', 50, 40.6, 11.6, '#8e2f2b', { w: 4, gap: 3.6 }) + text('TIMES', 50, 59.4, 10.4, '#8e2f2b', { w: 4, gap: 3 }) + [[12.6, 33], [87.4, 33], [12.6, 67], [87.4, 67]].map(([x, y]) => stern(x, y, 3.4, 1.5, '#8e2f2b')).join('') + flecken(T, 10, 27, 80, 46, 70, '#f3cfae', 0.7) + knitter(T, 10, 27, 80, 46, 8, 0.24));
    },

    stoppschild: (T) => {
      const o = (q) => 'M' + [...Array(8)].map((_, i) => { const a = (22.5 + i * 45) * Math.PI / 180; return `${f(50 + Math.cos(a) * q)} ${f(50 + Math.sin(a) * q)}`; }).join(' L') + 'Z';
      return p(o(48), '#efe9da', 2.4) + fl(o(44), '#b8352c') + fl('M66.8 9.4 L90.6 33.2 V66.8 L66.8 90.6 H56 Q82 60 62 9.4Z', '#6e1717', 0.35) + text('STOP', 50, 47, 21, '#f6f0e2', { w: 3.8, gap: 2.6 }) + k(50, 17, 1.8, '#77747a', 1) + k(50, 83, 1.8, '#77747a', 1) + text('NICHT SPULEN', 50, 70, 4.8, '#f6f0e2', { w: 2.4, gap: 2.4 }) + flecken(T, 14, 18, 72, 66, 34, '#7a4a2a', 0.7, 1.2) + l('M22 28 L30 34 M76 74 L82 66 M70 24 L74 30', '#efe9da', 1, 0.8);
    },

    fingerweg: () => dreh(-3, p('M50 6 Q54 6 56 9 L95 80 Q98 88 89 88 H11 Q2 88 5 80 L44 9 Q46 6 50 6Z', DARK, 2) + p('M50 12 L90 83 H10Z', '#e0b030', 2.4, '#e0b030') + r(30, 45, 40, 23, 3, DARK, 0) + r(34, 48, 32, 5.4, 1, '#e0b030', 0) + k(41, 60, 4, '#e0b030', 0) + k(59, 60, 4, '#e0b030', 0) + k(41, 60, 1.6, DARK, 0) + k(59, 60, 1.6, DARK, 0) + word('!', 50, 32, 14, DARK, { ink: null, w: 4.4 }) + text('FINGER WEG', 50, 76.4, 7.4, DARK, { w: 3, gap: 2.4 })),

    lautstark: () => p('M10 10 L88 4 L96 44 L70 50 L74 70 L52 53 L6 58Z', '#e8dcc0', 2.8) + dick('KAWUMM', 51, 30, 13.4, '#c9503e', { w: 4.6, gap: 2.2, rot: -5, tiefe: 3, licht: '#f0a58c' }) + stern(24, 78, 14, 6, '#e2b84a', 2.4, -70) + l('M46 78 L54 74 L58 84 L68 78 M80 66 L88 72 M82 80 L92 82', DARK, 3),

    seiteb: () => k(50, 50, 45, '#2b2830', 2.8) + k(50, 50, 40, 'none', 1.4, '#d9a23c') + dick('B', 50, 40, 40, '#d9a23c', { w: 4.6, ink: '#7a2f22', tiefe: 3, tc: '#7a2f22', licht: '#f7dfa0' }) + text('SEITE', 50, 78, 9, CREME, { w: 2.8, gap: 3.4 }) + stern(22, 50, 5.4, 2.4, CREME) + stern(78, 50, 5.4, 2.4, CREME),

    bleibseltsam: () => dreh(-3, p('M4 24 L94 18 L97 76 L6 82Z', '#7a2440', 2.8) + dick('BLEIB', 50, 37, 13, CREME, { w: 4.2, gap: 3, tiefe: 2 }) + dick('SELTSAM', 50, 61, 14, '#e2b84a', { w: 4.6, gap: 2, tiefe: 3, licht: '#fbeec0' }) + twinkle(14, 34, 5, CREME) + twinkle(87, 33, 5, CREME)),

    playpause: () => r(3, 31, 94, 38, 8, '#4a7470', 2.8) + r(6, 34, 88, 32, 6, 'none', 1.4, '#a9d0c8') + [15, 39, 63].map((x) => r(x - 2, 38, 21, 24, 3, CREME, 2)).join('') + fl('M18 43 L29 50 L18 57Z', '#a8382f') + r(43, 43.4, 4, 13.2, 0.8, DARK, 0) + r(50.4, 43.4, 4, 13.2, 0.8, DARK, 0) + k(71.5, 50, 6.4, '#c9503e', 0) + l('M87 42 V58 M91 46 V54', CREME, 2.4),

    // ===== Glitzer & Holo =====
    silberstern: () => faltstern(50, 53, 47, 20, '#eceef2', '#a9adb8'),
    schwarzstern: () => faltstern(50, 53, 47, 20, '#4a4754', '#211e27'),
    spiralstern: (T) => {
      let d = 'M50 54';
      for (let i = 1; i < 150; i++) { const a = i * 0.24, q = i * 0.33; d += ` L${f(50 + Math.cos(a) * q)} ${f(54 + Math.sin(a) * q)}`; }
      return `<clipPath id="st-${T}-c"><polygon points="${starPts(50, 53, 47, 21)}"/></clipPath>` + stern(50, 53, 47, 21, '#efeae0', 0) + `<path d="${d}" clip-path="url(#st-${T}-c)" fill="none" stroke="${DARK}" stroke-width="4.2"/>` + stern(50, 53, 47, 21, 'none', 3);
    },
    sternstreifen: (T) => {
      let d = '';
      for (let i = -4; i < 14; i++) d += `M${i * 12 - 30} 104 L${i * 12 + 28} 0 h6 L${i * 12 - 24} 104Z `;
      return `<clipPath id="st-${T}-c"><polygon points="${starPts(50, 53, 47, 22)}"/></clipPath>` + stern(50, 53, 47, 22, '#e2b13c', 0) + `<path d="${d}" clip-path="url(#st-${T}-c)" fill="#c24c62"/>` + stern(50, 53, 47, 22, 'none', 2.6);
    },
    smileyglitzer: (T) => verlauf(T, 'a', ['#f7dc5a', '#e0a92a']) + k(50, 50, 44, u(T, 'a'), 2.8) + smile(50, 50, 38),
    smileypink: (T) => verlauf(T, 'a', ['#f09ac0', '#c84f8a']) + k(50, 50, 44, u(T, 'a'), 2.8) + stern(35, 40, 11, 4.8, '#fbeeb0', 2) + stern(65, 40, 11, 4.8, '#fbeeb0', 2) + p('M25 58 Q50 66 75 58 Q70 82 50 82 Q30 82 25 58Z', '#5a1638', 2.4) + p('M38 77 Q50 68 62 77 Q50 85 38 77Z', '#f07a92', 0),
    kirschglitzer: (T) => l('M32 62 Q40 32 62 14 M72 60 Q74 34 62 14', DARK, 7) + l('M32 62 Q40 32 62 14 M72 60 Q74 34 62 14', '#5f9a55', 3.4) + p('M62 14 C48 2 28 6 22 18 C36 28 54 26 62 14Z', '#6fae5e', 2.6) + l('M29 17 Q44 18 58 14', '#38632f', 1.6) + verlauf(T, 'a', ['#e8455a', '#9c1a34']) + k(29, 72, 20, u(T, 'a'), 2.8) + k(73, 70, 20, u(T, 'a'), 2.8) + l('M17 69 Q19 60 27 58 M61 67 Q63 58 71 56', '#ffc4c8', 4, 0.9),
    pilzglitzer: (T) => p('M37 52 C38 66 34 76 31 86 Q50 96 69 86 C66 76 62 66 63 52Z', '#f3e8d2', 2.8) + l('M44 60 Q43 74 41 84 M56 60 Q57 74 59 84', '#c9b48e', 1.6) + verlauf(T, 'a', ['#e2505a', '#a8263c']) + p('M7 52 C6 20 32 7 50 7 C68 7 94 20 93 52 C93 62 7 62 7 52Z', u(T, 'a'), 2.8) + [[29, 32, 7], [54, 24, 8.4], [75, 40, 6.4], [48, 46, 5], [16, 47, 3.8]].map((q) => k(...q, '#fbf4e4', 0)).join(''),
    pilztrio: (T) => {
      const pilz = (x, y, s, a, c) => g(`translate(${x} ${y}) rotate(${a}) scale(${s})`, p('M-6 -2 C-5 14 -8 24 -7 34 Q0 38 7 34 C8 24 5 14 6 -2Z', '#e9ddf0', 2.6) + p('M-25 0 C-24 -10 -12 -28 0 -30 C12 -28 24 -10 25 0 Q0 9 -25 0Z', c, 2.8) + l('M-15 -8 Q-9 -20 -2 -24', '#fff', 3, 0.7));
      return verlauf(T, 'a', ['#7fb6e0', '#5a5fb0']) + verlauf(T, 'b', ['#c69ae0', '#7a4fa6']) + pilz(27, 60, 0.86, -12, u(T, 'b')) + pilz(76, 64, 0.76, 12, u(T, 'b')) + pilz(51, 42, 1.28, 0, u(T, 'a')) + p('M14 90 Q50 80 88 90 Q80 96 50 96 Q20 96 14 90Z', '#5f9a7a', 2.6);
    },
    blumenglitzer: () => bluete(50, 50, 6, 27, 15.6, 18, '#d8425a') + bluete(50, 50, 6, 26, 7, 11, '#ee8794', 0) + k(50, 50, 18.6, '#f2c93e', 2.8) + smile(50, 50, 15),
    gaenseblume: () => bluete(50, 50, 12, 30, 8, 17, '#f6f2ea', 2, 15) + bluete(50, 50, 12, 28, 8.4, 17, '#ffffff', 2) + k(50, 50, 14, '#e2a92e', 2.8) + fl(kreis(46, 45, 4, 3), '#fbe7a0', 0.8),
    hippieblume: () => bluete(50, 50, 5, 26, 19, 21, '#8a6fc4') + bluete(50, 50, 5, 27, 10, 13, '#c3a8ea', 0) + k(50, 50, 13, '#ee8a4c', 2.8) + k(50, 50, 6, '#fbe09a', 0),
    herzprisma: (T) => verlauf(T, 'a', ['#f2a4c4', '#b48ae0', '#7fc0e6'], 1, 1) + p(HERZ, u(T, 'a'), 2.8) + l('M50 78 C32 64 21 50 23 38', '#fff', 4, 0.6),
    erdbeerglitzer: (T) => verlauf(T, 'a', ['#ec5560', '#ae1f3a']) + p('M50 95 C28 86 9 58 13 38 C16 24 34 22 50 28 C66 22 84 24 87 38 C91 58 72 86 50 95Z', u(T, 'a'), 2.8) + [[28, 44], [42, 42], [58, 42], [72, 44], [24, 57], [36, 57], [50, 55], [64, 57], [76, 57], [34, 70], [46, 70], [56, 70], [67, 70], [44, 82], [55, 82]].map(([x, y]) => p(`M${x} ${y - 2.6} q2.4 3 0 5 q-2.4 -2 0 -5Z`, '#fbe09a', 0)).join('') + p('M50 30 L36 40 L34 28 L18 26 L32 18 L34 8 L45 15 L50 3 L56 15 L67 8 L68 18 L82 26 L66 28 L64 40Z', '#6fa858', 2.6),
    falterholo: () => p('M50 48 C38 14 8 6 6 28 C5 44 24 54 48 54Z M50 48 C62 14 92 6 94 28 C95 44 76 54 52 54Z', '#a98ad8', 2.8) + p('M48 54 C28 54 14 68 22 84 C32 96 46 78 50 60 C54 78 68 96 78 84 C86 68 72 54 52 54Z', '#7fb6e0', 2.8) + fl('M42 44 C34 24 16 18 14 30 C14 40 28 46 42 46Z M58 44 C66 24 84 18 86 30 C86 40 72 46 58 46Z', '#e6d6fa', 0.7) + fl('M44 60 C32 62 24 72 28 80 C36 84 42 72 44 60Z M56 60 C68 62 76 72 72 80 C64 84 58 72 56 60Z', '#d9f0fa', 0.7) + l('M48 34 Q42 20 34 18 M52 34 Q58 20 66 18', DARK, 2.4) + `<ellipse cx="50" cy="54" rx="4.6" ry="20" fill="${DARK}"/>`,
    // ===== Runde 4: Holo-Folie (silbriger Grund, den Regenbogen macht der Schimmer in cassette.js) + mehr Glitzer =====
    holostern: () => faltstern(50, 53, 47, 20, '#f6f7fa', '#c2c6d2'),
    holosternschwarz: () => faltstern(50, 53, 47, 20, '#6b6679', '#45404f'),
    holosmiley: (T) => verlauf(T, 'a', ['#fafafc', '#bfc4d0'], 1, 1) + k(50, 50, 44, u(T, 'a'), 2.8) + smile(50, 50, 38),
    holokirschen: (T) => l('M32 62 Q40 32 62 14 M72 60 Q74 34 62 14', DARK, 7) + l('M32 62 Q40 32 62 14 M72 60 Q74 34 62 14', '#b9d8c0', 3.4) + p('M62 14 C48 2 28 6 22 18 C36 28 54 26 62 14Z', '#d3ecd8', 2.6) + l('M29 17 Q44 18 58 14', '#6f9a7c', 1.6) + verlauf(T, 'a', ['#ffe3ea', '#e39db4']) + k(29, 72, 20, u(T, 'a'), 2.8) + k(73, 70, 20, u(T, 'a'), 2.8) + l('M17 69 Q19 60 27 58 M61 67 Q63 58 71 56', '#fff', 4, 0.9),
    holopilz: (T) => p('M37 52 C38 66 34 76 31 86 Q50 96 69 86 C66 76 62 66 63 52Z', '#fbf8f4', 2.8) + l('M44 60 Q43 74 41 84 M56 60 Q57 74 59 84', '#a9a6b4', 1.6) + verlauf(T, 'a', ['#e9d6fa', '#a994d8']) + p('M7 52 C6 20 32 7 50 7 C68 7 94 20 93 52 C93 62 7 62 7 52Z', u(T, 'a'), 2.8) + [[29, 32, 7], [54, 24, 8.4], [75, 40, 6.4], [48, 46, 5], [16, 47, 3.8]].map((q) => k(...q, '#ffffff', 1.4)).join(''),
    holoblume: () => bluete(50, 50, 6, 27, 15.6, 18, '#e4e7f0') + bluete(50, 50, 6, 26, 7, 11, '#ffffff', 0) + k(50, 50, 18.6, '#f7e3a0', 2.8) + smile(50, 50, 15),
    holoherz: (T) => verlauf(T, 'a', ['#ffffff', '#c6cad6'], 1, 1) + p(HERZ, u(T, 'a'), 2.8) + l('M50 78 C32 64 21 50 23 38', '#fff', 4, 0.8),
    holoblitz: (T) => verlauf(T, 'a', ['#ffffff', '#bcc2d0'], 1, 1) + p(BLITZ, u(T, 'a'), 3) + l('M57 14 L29 51 L50 51', '#fff', 3, 0.8),
    holoschaedel: (T) => verlauf(T, 'a', ['#fbfbfd', '#bdc1ce']) + p('M50 7 C24 7 11 25 12 46 C13 58 20 64 28 68 L30 87 Q50 95 70 87 L72 68 C80 64 87 58 88 46 C89 25 76 7 50 7Z', u(T, 'a'), 3) + p('M22 47 C22 36 42 36 43 47 C43 59 24 61 22 47Z M78 47 C78 36 58 36 57 47 C57 59 76 61 78 47Z', DARK, 0) + p('M50 57 L44 67 H56Z', DARK, 0) + l('M40 76 V88 M50 77 V90 M60 76 V88', DARK, 2.6),
    holoplatte: (T) => verlauf(T, 'a', ['#dfe2ea', '#a9aebd'], 1, 1) + k(50, 50, 45, u(T, 'a'), 2.8) + [38, 33, 28, 23].map((q) => `<circle cx="50" cy="50" r="${q}" fill="none" stroke="#6d6a7a" stroke-width="1" opacity=".6"/>`).join('') + k(50, 50, 16, '#c24c62', 2.4) + k(50, 50, 3.6, CREME, 2) + l('M22 34 Q30 20 44 15', '#fff', 4, 0.8),
    holo90s: () => dick('90S', 50, 50, 40, '#eef0f5', { tiefe: 5, tc: '#5a4f86', w: 4.6, gap: 3.2, rot: -7, licht: '#ffffff' }),

    goldstern: () => faltstern(50, 53, 47, 20, '#f6d576', '#c18c26'),
    smileysilber: (T) => verlauf(T, 'a', ['#e9ebf0', '#9da2af']) + k(50, 50, 44, u(T, 'a'), 2.8) + smile(50, 50, 38),
    kirschschwarz: (T) => l('M32 62 Q40 32 62 14 M72 60 Q74 34 62 14', DARK, 7) + l('M32 62 Q40 32 62 14 M72 60 Q74 34 62 14', '#8f95a0', 3.4) + p('M62 14 C48 2 28 6 22 18 C36 28 54 26 62 14Z', '#a9aeb8', 2.6) + l('M29 17 Q44 18 58 14', '#565b66', 1.6) + verlauf(T, 'a', ['#5b5566', '#2a2632']) + k(29, 72, 20, u(T, 'a'), 2.8) + k(73, 70, 20, u(T, 'a'), 2.8) + l('M17 69 Q19 60 27 58 M61 67 Q63 58 71 56', '#fff', 4, 0.8),
    pilzlila: (T) => p('M37 52 C38 66 34 76 31 86 Q50 96 69 86 C66 76 62 66 63 52Z', '#efe3ee', 2.8) + l('M44 60 Q43 74 41 84 M56 60 Q57 74 59 84', '#b59cba', 1.6) + verlauf(T, 'a', ['#a877cf', '#5c3288']) + p('M7 52 C6 20 32 7 50 7 C68 7 94 20 93 52 C93 62 7 62 7 52Z', u(T, 'a'), 2.8) + [[29, 32, 7], [54, 24, 8.4], [75, 40, 6.4], [48, 46, 5], [16, 47, 3.8]].map((q) => k(...q, '#f7ecfb', 0)).join(''),
    blumeschwarz: () => bluete(50, 50, 6, 27, 15.6, 18, '#3d3845') + bluete(50, 50, 6, 26, 7, 11, '#6a6475', 0) + k(50, 50, 18.6, '#d9dce4', 2.8) + smile(50, 50, 15),
    herzrot: (T) => verlauf(T, 'a', ['#d43c50', '#7c1226'], 1, 1) + p(HERZ, u(T, 'a'), 2.8) + l('M50 78 C32 64 21 50 23 38', '#ffb9c0', 4, 0.7),
    blitzgold: (T) => verlauf(T, 'a', ['#f9e08a', '#cf9423'], 1, 1) + p(BLITZ, u(T, 'a'), 3),
  };


  const art = {};
  for (const t of Object.keys(ART)) art[t] = ART[t](t);
  return art;
}

export const NEUE_NAMEN = {
  krepp: 'Malerkrepp', kreppnotiz: 'Beschriftetes Krepp', kreuzband: 'Klebeband-Kreuz', absperrband: 'Absperrband DO NOT CROSS',
  gaffa: 'Gewebeband', karoband: 'Karo-Klebeband', papierlabel: 'Altes Etikett', papierriss: 'Abgerissener Zettel',
  fragile: 'FRAGILE', barcode: 'Barcode', praegeband: 'Prägeband PLAY ME', preisschild: 'Preisschild',
  nahtflamme: 'Flammen-Aufnäher', nahtwuerfel: 'Würfel-Aufnäher', nahtkarten: 'Spielkarten-Aufnäher', nahtblitz: 'Blitz-Aufnäher',
  nahtfledermaus: 'Fledermaus-Aufnäher', nahtkatze: 'Skelett-Katze', nahtwelle: 'Wellen-Aufnäher', nahtlava: 'Lavalampen-Aufnäher',
  nahtplanet: 'Planeten-Aufnäher', nahtherz: 'Geflicktes Herz', nahtpilz: 'Pilz-Aufnäher', nahtrockon: 'ROCK ON Aufnäher',
  metalschaedel: 'Totenkopf mit Knochen', metalhand: 'Pommesgabel', metalnadel: 'Sicherheitsnadel mit Stern', metalplek: 'Schildpatt-Plektrum',
  metalkette: 'Kette mit Schloss', metalrose: 'Dunkle Rose', metalnetz: 'Spinnennetz mit Spinne', metalkerze: 'Tropfkerzen',
  metalshirt: 'Band-Shirt', metalaufnaeher: 'Kutten-Aufnäher KRACH', metalherz: 'Stacheldraht-Herz', metallippen: 'Vampir-Lippen', metalacht: 'Brennende Acht',
  kofferplayer: 'Kassettenspieler mit Kopfhörern', ghettokiste: 'Großer Ghettoblaster', pixelspiel: 'Handheld-Konsole', klapphandy: 'Klapphandy',
  pixelei: 'Pixel-Haustier-Ei', diskettemix: 'Diskette MIX 94', gebranntecd: 'Gebrannte CD', plattenhuelle: 'Vinyl mit Hülle',
  knipskiste: 'Sofortbildkamera mit Foto', handycam: 'Camcorder', feuerzeug: 'Feuerzeug', leinenschuh: 'Sneaker', discokugel: 'Discokugel',
  videokassette: 'Videokassette', roehrentv: 'Röhrenfernseher', gamepad: 'Gamepad',
  neunzigerbaby: "90's Baby", zurueck90: 'Back to the 90s', explizit: 'Explicit Content', goodtimes: 'Good-Times-Ticket',
  stoppschild: 'Stoppschild', fingerweg: 'Finger weg!', lautstark: 'KAWUMM', seiteb: 'Seite B', bleibseltsam: 'Bleib seltsam', playpause: 'Play, Pause, Rec',
  silberstern: 'Silberner Glitzerstern', schwarzstern: 'Schwarzer Glitzerstern', spiralstern: 'Spiral-Stern', sternstreifen: 'Streifen-Stern',
  smileyglitzer: 'Glitzer-Smiley', smileypink: 'Holo-Smiley mit Sternaugen', kirschglitzer: 'Glitzer-Kirschen', pilzglitzer: 'Glitzer-Pilz',
  pilztrio: 'Holo-Pilze', blumenglitzer: 'Glitzer-Blume', gaenseblume: 'Holo-Gänseblümchen', hippieblume: 'Glitzer-Hippieblume',
  herzprisma: 'Prisma-Herz', erdbeerglitzer: 'Glitzer-Erdbeere', falterholo: 'Holo-Falter',
  holostern: 'Holo-Stern Silber', holosternschwarz: 'Holo-Stern Schwarz', holosmiley: 'Holo-Smiley', holokirschen: 'Holo-Kirschen', holopilz: 'Holo-Pilz',
  holoblume: 'Holo-Blume', holoherz: 'Holo-Herz Silber', holoblitz: 'Holo-Blitz', holoschaedel: 'Holo-Totenkopf', holoplatte: 'Holo-Schallplatte', holo90s: 'Holo 90s',
  goldstern: 'Goldener Glitzerstern', smileysilber: 'Silberner Glitzer-Smiley', kirschschwarz: 'Schwarze Glitzer-Kirschen', pilzlila: 'Lila Glitzer-Pilz',
  blumeschwarz: 'Schwarze Glitzer-Blume', herzrot: 'Dunkelrotes Glitzer-Herz', blitzgold: 'Goldener Glitzer-Blitz',
};

// Runde 4
const HOLO_FOLIE = ['holostern', 'holosternschwarz', 'holosmiley', 'holokirschen', 'holopilz', 'holoblume', 'holoherz', 'holoblitz', 'holoschaedel', 'holoplatte', 'holo90s'];
const GLITZER_NEU = ['goldstern', 'smileysilber', 'kirschschwarz', 'pilzlila', 'blumeschwarz', 'herzrot', 'blitzgold'];

export const NEUE_KATEGORIEN = [
  { id: 'tape_etiketten', name: 'Klebeband & Etiketten', types: ['krepp', 'kreppnotiz', 'absperrband', 'fragile', 'barcode', 'papierlabel', 'papierriss', 'gaffa', 'karoband', 'kreuzband', 'praegeband', 'preisschild'] },
  { id: 'patches', name: 'Aufnäher', types: ['nahtflamme', 'nahtwuerfel', 'nahtkarten', 'nahtblitz', 'nahtfledermaus', 'nahtkatze', 'nahtwelle', 'nahtlava', 'nahtplanet', 'nahtherz', 'nahtpilz', 'nahtrockon'] },
  { id: 'grunge', name: 'Grunge & Metal', types: ['metalschaedel', 'metalhand', 'metalnadel', 'metalplek', 'metalkette', 'metalrose', 'metalnetz', 'metalkerze', 'metalshirt', 'metalaufnaeher', 'metalherz', 'metallippen', 'metalacht'] },
  { id: 'neunziger', name: '90er-Kram', types: ['kofferplayer', 'ghettokiste', 'pixelspiel', 'klapphandy', 'pixelei', 'diskettemix', 'gebranntecd', 'plattenhuelle', 'knipskiste', 'handycam', 'feuerzeug', 'leinenschuh', 'discokugel', 'videokassette', 'roehrentv', 'gamepad'] },
  { id: 'schriftzuege', name: 'Schriftzüge', types: ['neunzigerbaby', 'zurueck90', 'explizit', 'goodtimes', 'stoppschild', 'fingerweg', 'lautstark', 'seiteb', 'bleibseltsam', 'playpause'] },
  { id: 'glitzer', name: 'Glitzer & Holo', types: [...HOLO_FOLIE, ...GLITZER_NEU, 'silberstern', 'schwarzstern', 'spiralstern', 'sternstreifen', 'smileyglitzer', 'smileypink', 'kirschglitzer', 'pilzglitzer', 'pilztrio', 'blumenglitzer', 'gaenseblume', 'hippieblume', 'herzprisma', 'erdbeerglitzer', 'falterholo'] },
];

// Effekte: 'dicht' = dichter Folien-Glitzer, 'prisma' = Holo-Folie mit Splittern, 'folie' = glatte Holo-Folie, 'alt' = abgenutzt/verkratzt
const [, , grunge, neunziger, schrift] = NEUE_KATEGORIEN;
export const NEUE_FX = {
  ...Object.fromEntries([...grunge.types, ...neunziger.types, ...schrift.types].map((t) => [t, 'alt'])),
  silberstern: 'dicht', schwarzstern: 'dicht', spiralstern: 'dicht', sternstreifen: 'dicht', smileyglitzer: 'dicht', kirschglitzer: 'dicht',
  pilzglitzer: 'dicht', blumenglitzer: 'dicht', hippieblume: 'dicht', erdbeerglitzer: 'dicht',
  smileypink: 'prisma', pilztrio: 'prisma', gaenseblume: 'prisma', herzprisma: 'prisma', falterholo: 'prisma', gebranntecd: 'holo',
  ...Object.fromEntries(HOLO_FOLIE.map((t) => [t, 'folie'])), ...Object.fromEntries(GLITZER_NEU.map((t) => [t, 'dicht'])),
  discokugel: 'glitter', goodtimes: '',
};

// Material: 'vinyl' ist der Standard (weißer Rand + Glanz); 'band' = durchscheinendes Klebeband,
// 'papier' = nur Schatten, 'stoff' = Aufnäher (matt, ohne weißen Rand)
export const NEUES_MATERIAL = {
  krepp: 'band', kreppnotiz: 'band', kreuzband: 'band', absperrband: 'band', gaffa: 'band', karoband: 'band',
  papierlabel: 'papier', papierriss: 'papier', fragile: 'papier', barcode: 'papier', praegeband: 'papier', preisschild: 'papier', goodtimes: 'papier',
  ...Object.fromEntries(NEUE_KATEGORIEN[1].types.map((t) => [t, 'stoff'])), metalaufnaeher: 'stoff',
};
