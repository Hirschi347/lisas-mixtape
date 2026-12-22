// Grunge-Look für das Lisa-Design (design.stil.raum = 'grunge'):
// Retro-Tapete in Ocker, warmer Dielenboden, geflochtener Teppich, eigene Fotos, selbstgemachte
// Fan-/Konzertposter (fotokopiert, Klebeband, eingerissene Ecken) und die Pinnwand im 90er-Stil.
// Alles wird in Canvas gezeichnet – eigene Motive und Schriften, keine echten Bandlogos.

// ---------- kleine Helfer ----------
export function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function star(ctx, x, y, R, r, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n, rad = i % 2 ? r : R;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath();
}

/** Text so klein machen, dass er in maxW passt. */
function fitText(ctx, txt, font, size, maxW) {
  let s = size;
  ctx.font = font.replace('{s}', s);
  while (s > 8 && ctx.measureText(txt).width > maxW) { s -= 2; ctx.font = font.replace('{s}', s); }
  return s;
}

/** Halbton-Raster: Punktgröße folgt f(u, v) ∈ 0..1 (wie bei einer Fotokopie). */
function halftone(ctx, x, y, w, h, color, f, step = 7, angle = 0.4) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = color;
  const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2 + step;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  for (let i = -R; i <= R; i += step) {
    for (let j = -R; j <= R; j += step) {
      const X = cx + i * ca - j * sa, Y = cy + i * sa + j * ca;
      if (X < x - step || X > x + w + step || Y < y - step || Y > y + h + step) continue;
      const k = f((X - x) / w, (Y - y) / h);
      if (k <= 0.02) continue;
      ctx.beginPath(); ctx.arc(X, Y, Math.min(1, k) * step * 0.62, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/** Kopierer-Körnung + Toner-Streifen + dunklere Ränder. */
function photocopy(ctx, x, y, w, h, seed, ink = '0,0,0') {
  const r = rand(seed);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let i = 0; i < w * h / 55; i++) {
    ctx.fillStyle = r() < 0.55 ? `rgba(${ink},${0.05 + r() * 0.18})` : `rgba(255,255,255,${0.04 + r() * 0.1})`;
    ctx.fillRect(x + r() * w, y + r() * h, 1 + r() * 1.6, 1 + r() * 1.6);
  }
  // Toner-Streifen (senkrecht, wie vom Kopierer)
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = `rgba(${ink},${0.03 + r() * 0.05})`;
    ctx.fillRect(x + r() * w, y, 1 + r() * 4, h);
  }
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.3, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, `rgba(${ink},0)`); g.addColorStop(1, `rgba(${ink},0.28)`);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Papier mit eingerissener Ecke(n): Pfad des Blattes. */
function paperPath(ctx, x, y, w, h, seed, torn = [1, 0, 0, 1]) {
  const r = rand(seed);
  const tear = (ax, ay, bx, by) => {
    // gezackte Linie von a nach b
    const n = 7;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const jx = i < n ? (r() - 0.5) * w * 0.025 : 0, jy = i < n ? (r() - 0.5) * h * 0.02 : 0;
      ctx.lineTo(ax + (bx - ax) * t + jx, ay + (by - ay) * t + jy);
    }
  };
  const cw = w * (0.1 + r() * 0.08), ch = h * (0.06 + r() * 0.06);
  ctx.beginPath();
  // oben links
  if (torn[0]) { ctx.moveTo(x, y + ch); tear(x, y + ch, x + cw, y); } else ctx.moveTo(x, y);
  // oben rechts
  if (torn[1]) { ctx.lineTo(x + w - cw, y); tear(x + w - cw, y, x + w, y + ch); } else ctx.lineTo(x + w, y);
  // unten rechts
  if (torn[2]) { ctx.lineTo(x + w, y + h - ch); tear(x + w, y + h - ch, x + w - cw, y + h); } else ctx.lineTo(x + w, y + h);
  // unten links
  if (torn[3]) { ctx.lineTo(x + cw, y + h); tear(x + cw, y + h, x, y + h - ch); } else ctx.lineTo(x, y + h);
  ctx.closePath();
}

/** Klebeband-Streifen (leicht durchscheinend, gerissene Enden). */
function tape(ctx, x, y, len, thick, rot, seed, color = 'rgba(226,214,176,0.88)') {
  const r = rand(seed);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len / 2, -thick / 2);
  ctx.lineTo(len / 2, -thick / 2);
  for (let i = 1; i <= 4; i++) ctx.lineTo(len / 2 + (r() - 0.5) * thick * 0.25, -thick / 2 + (thick * i) / 4);
  ctx.lineTo(-len / 2, thick / 2);
  for (let i = 1; i <= 4; i++) ctx.lineTo(-len / 2 + (r() - 0.5) * thick * 0.25, thick / 2 - (thick * i) / 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(-len / 2, -thick / 2, len, thick * 0.3);
  ctx.restore();
}

// ---------- Wand, Boden, Teppich ----------
/** Verblichene 70er-Tapete: ineinanderliegende Ovale Ton in Ton, leicht fleckig (kachelbar, 3 × 3 Welteinheiten). */
export function drawWall(col) {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d');
  ctx.fillStyle = col.grund; ctx.fillRect(0, 0, S, S);
  const r = rand(4242);
  // Muster: versetzte Ovale, über den Rand hinaus gezeichnet → nahtlos
  const oval = (x, y, k) => { ctx.beginPath(); ctx.ellipse(x, y, 58 * k, 78 * k, 0, 0, Math.PI * 2); };
  for (let row = -1; row <= 6; row++) {
    for (let i = -1; i <= 4; i++) {
      const x = i * 128 + (row & 1 ? 64 : 0) + 32, y = row * (S / 6) + 40;
      ctx.strokeStyle = col.muster; ctx.fillStyle = col.muster;
      ctx.globalAlpha = 0.3; ctx.lineWidth = 7; oval(x, y, 0.62); ctx.stroke();
      ctx.globalAlpha = 0.2; ctx.lineWidth = 5; oval(x, y, 0.4); ctx.stroke();
      ctx.globalAlpha = 0.34; oval(x, y, 0.17); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // weiche Flecken (mit Umbruch an den Rändern → nahtlos kachelbar)
  const blob = (x, y, rad, color) => {
    const leer = color.replace(/[\d.]+\)$/, '0)');
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      g.addColorStop(0, color); g.addColorStop(1, leer);
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  };
  for (let i = 0; i < 16; i++) blob(r() * S, r() * S, 60 + r() * 120, i % 2 ? col.hell : col.dunkel);
  // feine Körnung (altes Papier)
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(110,70,20,0.09)' : 'rgba(255,245,215,0.10)';
    ctx.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
  }
  return c;
}

/** Abgenutzte, honigfarbene Dielen. */
export function drawFloor() {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const r = rand(77);
  const rows = 8, ph = S / rows;
  for (let i = 0; i < rows; i++) {
    const off = (i % 2) * 180 + r() * 60;
    for (let x = -off; x < S; x += 360) {
      const l = 0.45 + r() * 0.1;
      ctx.fillStyle = `hsl(${27 + r() * 6}, ${42 + r() * 10}%, ${l * 100}%)`;
      ctx.fillRect(x, i * ph, 360, ph);
      ctx.strokeStyle = 'rgba(80,42,16,0.25)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        const y = i * ph + 6 + r() * (ph - 12);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 120, y + r() * 6 - 3, x + 240, y + r() * 6 - 3, x + 360, y); ctx.stroke();
      }
      // abgelaufene, hellere Stellen
      ctx.fillStyle = 'rgba(255,225,170,0.10)';
      ctx.fillRect(x + r() * 200, i * ph + 4, 80 + r() * 100, ph - 8);
      ctx.fillStyle = 'rgba(60,30,10,0.55)'; ctx.fillRect(x, i * ph, 3, ph);
    }
    ctx.fillStyle = 'rgba(60,30,10,0.5)'; ctx.fillRect(0, i * ph, S, 3);
  }
  for (let i = 0; i < 3000; i++) { ctx.fillStyle = 'rgba(60,30,10,0.15)'; ctx.fillRect(r() * S, r() * S, 1, 1); }
  return c;
}

/** Runder, geflochtener Flickenteppich in 70er-Farben. */
export function drawRug(cols) {
  const S = 512, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const r = rand(5);
  const rings = 15;
  for (let i = 0; i < rings; i++) {
    const rad = S / 2 - 4 - i * ((S / 2 - 20) / rings);
    ctx.fillStyle = cols[(i * 7 + (i % 3)) % cols.length];
    ctx.beginPath(); ctx.arc(S / 2, S / 2, rad, 0, Math.PI * 2); ctx.fill();
    // Flecht-Struktur
    ctx.strokeStyle = 'rgba(70,35,10,0.2)'; ctx.lineWidth = 2;
    const n = Math.round(rad / 4);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(S / 2 + Math.cos(a) * rad, S / 2 + Math.sin(a) * rad);
      ctx.lineTo(S / 2 + Math.cos(a + 0.04) * (rad - 14), S / 2 + Math.sin(a + 0.04) * (rad - 14));
      ctx.stroke();
    }
  }
  for (let i = 0; i < 5000; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,220,0.06)'; ctx.fillRect(r() * S, r() * S, 2, 2); }
  return c;
}

// ---------- Neon-Schild (Leuchtröhren auf dunklem Holzbrett) ----------
// Eigene Röhren-Buchstaben (Einheitsfeld: Breite 0…w, Höhe 0 = oben … 1 = unten). Jeder Zug ist eine Glasröhre.
const ROEHREN = {
  R: { w: 0.62, zug(c) { c.moveTo(0.05, 1); c.lineTo(0.05, 0.03); c.lineTo(0.34, 0.03); c.bezierCurveTo(0.68, 0.03, 0.68, 0.52, 0.34, 0.52); c.lineTo(0.18, 0.52); c.moveTo(0.33, 0.62); c.lineTo(0.6, 1); } },
  H: { w: 0.62, zug(c) { c.moveTo(0.05, 0); c.lineTo(0.05, 1); c.moveTo(0.57, 0); c.lineTo(0.57, 1); c.moveTo(0.16, 0.5); c.lineTo(0.46, 0.5); } },
  C: { w: 0.6, zug(c) { c.moveTo(0.58, 0.2); c.bezierCurveTo(0.46, -0.07, 0.05, -0.05, 0.05, 0.5); c.bezierCurveTo(0.05, 1.05, 0.46, 1.07, 0.58, 0.8); } },
  P: { w: 0.6, zug(c) { c.moveTo(0.05, 1); c.lineTo(0.05, 0.03); c.lineTo(0.34, 0.03); c.bezierCurveTo(0.7, 0.03, 0.7, 0.56, 0.34, 0.56); c.lineTo(0.18, 0.56); } },
};

/** Eine Röhre leuchten lassen: weicher Schein, farbiges Glas, heller Kern. pfad() zeichnet nur den Weg. */
function roehre(ctx, pfad, dicke, farbe, kern) {
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.shadowColor = farbe; ctx.strokeStyle = farbe;
  for (const [b, d] of [[dicke * 4, 1], [dicke * 1.8, 1]]) { ctx.shadowBlur = b; ctx.lineWidth = dicke * d; ctx.beginPath(); pfad(); ctx.stroke(); }
  ctx.shadowBlur = dicke * 0.5; ctx.strokeStyle = kern; ctx.lineWidth = dicke * 0.45;
  ctx.beginPath(); pfad(); ctx.stroke();
  ctx.shadowBlur = 0;
}

export function drawNeonSign(ctx, w, h, oben, unten, col) {
  oben = String(oben ?? '').trim(); unten = String(unten ?? '').trim();
  ctx.clearRect(0, 0, w, h);
  // dunkles Brett, damit die Röhren auch vor der hellen Wand leuchten
  const m = h * 0.03;
  const brett = () => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(m, m, w - 2 * m, h - 2 * m, h * 0.09) : ctx.rect(m, m, w - 2 * m, h - 2 * m); };
  ctx.fillStyle = col.brett || '#2a1c15'; brett(); ctx.fill();
  ctx.save(); brett(); ctx.clip();
  const r = rand(6);
  for (let i = 0; i < 26; i++) { // Maserung
    ctx.strokeStyle = `rgba(${r() < 0.5 ? '0,0,0' : '190,130,80'},${0.05 + r() * 0.08})`; ctx.lineWidth = 1 + r() * 2;
    const y = r() * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.3, y + r() * 12 - 6, w * 0.6, y + r() * 12 - 6, w, y); ctx.stroke();
  }
  const schein = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5); // Widerschein auf dem Holz
  ctx.globalAlpha = 0.28; schein.addColorStop(0, col.a); schein.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = schein; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,140,80,0.35)'; ctx.lineWidth = h * 0.012; brett(); ctx.stroke();
  for (const [x, y] of [[0.045, 0.1], [0.955, 0.1], [0.045, 0.9], [0.955, 0.9]]) { ctx.fillStyle = '#b89250'; ctx.beginPath(); ctx.arc(w * x, h * y, h * 0.018, 0, Math.PI * 2); ctx.fill(); }

  // Wörter: eigene Röhren-Buchstaben, sonst (andere Texte) eine Schrift als Leuchtschrift
  const worte = [oben && { t: oben, f: col.a, k: col.aKern, font: '400 {s}px "Permanent Marker", cursive' },
    unten && { t: unten, f: col.b, k: col.bKern, font: '700 {s}px "Stardos Stencil", sans-serif' }].filter(Boolean);
  const abstand = 0.17;
  const breite = (o, s) => {
    if ([...o.t].every((c) => ROEHREN[c])) return s * ([...o.t].reduce((a, c) => a + ROEHREN[c].w + abstand, 0) - abstand);
    ctx.font = o.font.replace('{s}', Math.round(s * 1.05));
    return ctx.measureText(o.t).width;
  };
  const luecke = 0.3; // zwischen den Wörtern und vor dem Blitz, in Buchstabenhöhen
  const gesamt = (s) => worte.reduce((a, o) => a + breite(o, s) + luecke * s, 0) + 0.32 * s;
  let s = h * 0.5;
  s *= Math.min(1, (w * 0.84) / gesamt(s));
  let x = (w - gesamt(s)) / 2;
  const x0 = x, y0 = h * 0.45 - s / 2, dicke = s * 0.105;
  for (const o of worte) {
    const b = breite(o, s);
    if ([...o.t].every((c) => ROEHREN[c])) {
      let cx = x;
      [...o.t].forEach((c, i) => {
        const auf = (i % 2 ? 0.03 : -0.03) * s; // Buchstaben tanzen ein wenig
        const pfad = () => { ctx.save(); ctx.translate(cx, y0 + auf); ctx.scale(s, s); ROEHREN[c].zug(ctx); ctx.restore(); };
        roehre(ctx, pfad, dicke, o.f, o.k);
        cx += (ROEHREN[c].w + abstand) * s;
      });
    } else {
      ctx.font = o.font.replace('{s}', Math.round(s * 1.05));
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.shadowColor = o.f;
      for (const bl of [36, 14]) { ctx.shadowBlur = bl; ctx.fillStyle = o.f; ctx.fillText(o.t, x, h * 0.46); }
      ctx.shadowBlur = 4; ctx.fillStyle = o.k; ctx.fillText(o.t, x, h * 0.46); ctx.shadowBlur = 0;
    }
    x += b + luecke * s;
  }
  // Blitz rechts daneben und Unterstrich, beide in Bernstein
  const bx = x + 0.12 * s, by = h * 0.45;
  roehre(ctx, () => { ctx.moveTo(bx + 0.14 * s, by - 0.42 * s); ctx.lineTo(bx - 0.12 * s, by + 0.04 * s); ctx.lineTo(bx + 0.16 * s, by - 0.02 * s); ctx.lineTo(bx - 0.08 * s, by + 0.42 * s); }, dicke * 0.75, col.b, col.bKern);
  roehre(ctx, () => { ctx.moveTo(x0, h * 0.835); ctx.lineTo(x0 + gesamt(s), h * 0.815); }, dicke * 0.6, col.b, col.bKern);
}

// ---------- Bandposter ----------
const F = {
  stencil: '700 {s}px "Stardos Stencil", sans-serif',
  type: '400 {s}px "Special Elite", monospace',
  marker: '400 {s}px "Permanent Marker", cursive',
  salt: '400 {s}px "Rock Salt", cursive',
};

// Motive (eigene Zeichnungen), jeweils in ein Feld x, y, w, h
const MOTIFS = {
  // Sägeblatt mit Rissen
  saw(ctx, x, y, w, h, ink, paper) {
    const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) * 0.46;
    ctx.fillStyle = ink;
    ctx.beginPath();
    const n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.lineTo(cx + Math.cos(a + 0.09) * R * 0.84, cy + Math.sin(a + 0.09) * R * 0.84);
    }
    ctx.closePath(); ctx.fill();
    // Nabe + Kühlschlitze + Riss
    ctx.fillStyle = paper;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = paper; ctx.lineWidth = R * 0.035; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, a, a + 0.6); ctx.stroke();
    }
    ctx.lineWidth = R * 0.02;
    ctx.beginPath(); ctx.moveTo(cx + R * 0.75, cy + R * 0.2); ctx.lineTo(cx + R * 0.6, cy + R * 0.28); ctx.lineTo(cx + R * 0.62, cy + R * 0.42); ctx.stroke();
  },
  // Mond + Sterne (Schlaflied-Gruselstimmung)
  moon(ctx, x, y, w, h, ink, paper) {
    const cx = x + w * 0.52, cy = y + h * 0.48, R = Math.min(w, h) * 0.38;
    halftone(ctx, x, y, w, h, ink, (u, v) => 0.25 + 0.6 * Math.hypot(u - 0.5, v - 0.5), 6);
    ctx.fillStyle = paper;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(cx + R * 0.42, cy - R * 0.18, R * 0.86, 0, Math.PI * 2); ctx.fill();
    for (const [u, v, s] of [[0.15, 0.2, 0.06], [0.85, 0.15, 0.045], [0.2, 0.82, 0.05], [0.88, 0.78, 0.04]]) {
      ctx.fillStyle = paper; star(ctx, x + u * w, y + v * h, w * s, w * s * 0.4); ctx.fill();
    }
  },
  // Blume mit Halbton-Blättern und Wellen
  flower(ctx, x, y, w, h, ink, paper) {
    const cx = x + w / 2, cy = y + h * 0.42, R = Math.min(w, h) * 0.2;
    ctx.strokeStyle = ink; ctx.lineWidth = w * 0.025; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.bezierCurveTo(cx - w * 0.05, cy + h * 0.2, cx + w * 0.06, cy + h * 0.3, cx, y + h); ctx.stroke();
    ctx.fillStyle = ink;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      ctx.save(); ctx.translate(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.75, R * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0, Math.PI * 2); ctx.fill();
    halftone(ctx, cx - R * 0.55, cy - R * 0.55, R * 1.1, R * 1.1, ink, (u, v) => 1 - Math.hypot(u - 0.5, v - 0.5) * 1.6, 5);
    ctx.lineWidth = w * 0.012;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const X = x + (i / 20) * w, Y = y + h * (0.86 + k * 0.05) + Math.sin(i * 0.9 + k) * h * 0.012;
        if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
      }
      ctx.stroke();
    }
  },
  // Chilischoten (über Kreuz) + Flammen
  chili(ctx, x, y, w, h, ink, paper, accent) {
    const pod = (cx, cy, L, rot) => {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(L, L);
      ctx.fillStyle = accent || ink;
      ctx.beginPath(); ctx.moveTo(-0.5, -0.09);
      ctx.bezierCurveTo(-0.1, -0.16, 0.3, -0.06, 0.5, 0.22);
      ctx.bezierCurveTo(0.25, 0.06, -0.1, 0.1, -0.5, 0.09);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 0.025; ctx.stroke();
      // Glanzlicht
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.02; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.35, -0.06); ctx.quadraticCurveTo(0, -0.1, 0.25, -0.02); ctx.stroke();
      // Kelch + Stiel
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.moveTo(-0.5, -0.11); ctx.lineTo(-0.6, -0.05); ctx.lineTo(-0.6, 0.05); ctx.lineTo(-0.5, 0.11); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 0.035;
      ctx.beginPath(); ctx.moveTo(-0.6, 0); ctx.quadraticCurveTo(-0.72, -0.02, -0.75, -0.14); ctx.stroke();
      ctx.restore();
    };
    const L = Math.min(w, h) * 0.95;
    pod(x + w * 0.5, y + h * 0.42, L, 0.6);
    pod(x + w * 0.5, y + h * 0.42, L * 0.92, Math.PI - 0.6);
    // Flammen am Boden
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.moveTo(x, y + h);
    for (let i = 0; i <= 10; i++) ctx.lineTo(x + (i / 10) * w, y + h - (i % 2 ? h * 0.18 : h * 0.06));
    ctx.lineTo(x + w, y + h); ctx.fill();
  },
  // schwarze Rose mit Dornen, rotes Kreuz
  rose(ctx, x, y, w, h, ink, paper, accent) {
    const cx = x + w / 2, cy = y + h * 0.36, R = Math.min(w, h) * 0.24;
    ctx.strokeStyle = ink; ctx.lineWidth = w * 0.02;
    ctx.beginPath(); ctx.moveTo(cx, cy + R); ctx.lineTo(cx - w * 0.03, y + h); ctx.stroke();
    for (const [t, d] of [[0.4, 1], [0.6, -1], [0.8, 1]]) {
      const yy = cy + R + (y + h - cy - R) * t;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.015, yy); ctx.lineTo(cx - w * 0.015 + d * w * 0.04, yy - h * 0.02); ctx.stroke();
    }
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.ellipse(cx - w * 0.1, cy + R * 1.4, w * 0.09, h * 0.03, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = paper; ctx.lineWidth = w * 0.012;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx + (i % 2) * R * 0.08, cy, R * (0.25 + i * 0.18), 0.3 + i, 3.6 + i); ctx.stroke(); }
    // roter Stempel-Ring hinter der Blüte + Tropfen
    ctx.strokeStyle = accent; ctx.lineWidth = w * 0.025;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.45, -0.2, Math.PI * 1.75); ctx.stroke();
    ctx.fillStyle = accent;
    for (const [u, l] of [[0.3, 0.08], [0.62, 0.12], [0.72, 0.06]]) {
      const dx = x + w * u, dy = cy + R * 1.3;
      ctx.fillRect(dx - w * 0.008, dy, w * 0.016, h * l);
      ctx.beginPath(); ctx.arc(dx, dy + h * l, w * 0.014, 0, Math.PI * 2); ctx.fill();
    }
  },
  // Zielscheibe + Megafon-Strahlen
  target(ctx, x, y, w, h, ink, paper, accent) {
    const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) * 0.45;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); // Strahlen nur im Motivfeld
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 ? paper : ink;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R * 1.6, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? paper : (i === 4 ? accent : ink);
      ctx.beginPath(); ctx.arc(cx, cy, R * (1 - i * 0.2), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },
  // Knoten aus Seil + Strichcode
  knot(ctx, x, y, w, h, ink, paper) {
    const cx = x + w * 0.35, cy = y + h * 0.5, R = Math.min(w, h) * 0.3;
    ctx.strokeStyle = ink; ctx.lineWidth = R * 0.22; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy - R * 0.2, R * 0.7, Math.PI * 0.6, Math.PI * 2.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - R * 0.3, cy + R * 0.4); ctx.lineTo(cx - R * 0.2, cy + R * 1.4);
    ctx.moveTo(cx + R * 0.3, cy + R * 0.4); ctx.lineTo(cx + R * 0.45, cy + R * 1.4); ctx.stroke();
    ctx.strokeStyle = paper; ctx.lineWidth = R * 0.05;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.7 + i * 0.2;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 0.6, cy - R * 0.2 + Math.sin(a) * R * 0.6);
      ctx.lineTo(cx + Math.cos(a + 0.1) * R * 0.8, cy - R * 0.2 + Math.sin(a + 0.1) * R * 0.8); ctx.stroke();
    }
    // Strichcode
    const r = rand(9);
    let bx = x + w * 0.62;
    ctx.fillStyle = ink;
    while (bx < x + w * 0.95) { const bw = 1 + r() * 5; ctx.fillRect(bx, y + h * 0.22, bw, h * 0.5); bx += bw + 1 + r() * 4; }
  },
  // Auge mit Zensur-Balken („blind“)
  eye(ctx, x, y, w, h, ink, paper, accent) {
    const cx = x + w / 2, cy = y + h / 2, ew = w * 0.46, eh = h * 0.3;
    ctx.save();
    // Wimpern-Strahlen
    ctx.strokeStyle = ink; ctx.lineWidth = w * 0.02; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + 0.35 + i * (Math.PI - 0.7) / 6;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * ew * 0.95, cy + Math.sin(a) * eh * 1.25);
      ctx.lineTo(cx + Math.cos(a) * ew * 1.15, cy + Math.sin(a) * eh * 1.7); ctx.stroke();
    }
    // Augenform (hell mit dicker Kontur)
    ctx.beginPath(); ctx.moveTo(cx - ew, cy); ctx.quadraticCurveTo(cx, cy - eh * 2, cx + ew, cy); ctx.quadraticCurveTo(cx, cy + eh * 2, cx - ew, cy); ctx.closePath();
    ctx.fillStyle = paper; ctx.fill();
    ctx.lineWidth = w * 0.03; ctx.stroke();
    const ir = eh * 0.8;
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(cx, cy, ir, 0, Math.PI * 2); ctx.fill();
    halftone(ctx, cx - ir, cy - ir, ir * 2, ir * 2, paper, (u, v) => 0.6 - Math.hypot(u - 0.5, v - 0.5) * 1.1, 4);
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(cx, cy, ir * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(cx - ir * 0.3, cy - ir * 0.3, ir * 0.14, 0, Math.PI * 2); ctx.fill();
    // schiefer Balken
    ctx.fillStyle = accent; ctx.translate(cx, cy + eh * 0.15); ctx.rotate(-0.08);
    ctx.fillRect(-w * 0.46, -eh * 0.28, w * 0.92, eh * 0.56);
    ctx.restore();
  },
  // Meereswellen + Möwen (verträumt)
  waves(ctx, x, y, w, h, ink, paper) {
    halftone(ctx, x, y, w, h * 0.55, ink, (u, v) => 0.15 + v * 0.7, 6, 0.2);
    ctx.fillStyle = paper;
    ctx.beginPath(); ctx.arc(x + w * 0.68, y + h * 0.3, Math.min(w, h) * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = w * 0.012; ctx.lineCap = 'round';
    for (const [u, v] of [[0.22, 0.2], [0.35, 0.3], [0.28, 0.12]]) {
      const bx = x + u * w, by = y + v * h, s = w * 0.04;
      ctx.beginPath(); ctx.moveTo(bx - s, by); ctx.quadraticCurveTo(bx - s / 2, by - s * 0.6, bx, by); ctx.quadraticCurveTo(bx + s / 2, by - s * 0.6, bx + s, by); ctx.stroke();
    }
    ctx.fillStyle = ink;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(x, y + h);
      const base = y + h * (0.55 + k * 0.11);
      for (let i = 0; i <= 24; i++) {
        const X = x + (i / 24) * w;
        ctx.lineTo(X, base + Math.sin(i * 0.8 + k * 1.7) * h * 0.03);
      }
      ctx.lineTo(x + w, y + h); ctx.closePath();
      ctx.globalAlpha = 0.35 + k * 0.2; ctx.fill(); ctx.globalAlpha = 1;
    }
  },
  // Blitz + Totenkopf-Silhouette (allgemein)
  skull(ctx, x, y, w, h, ink, paper) {
    const cx = x + w / 2, cy = y + h * 0.45, R = Math.min(w, h) * 0.36;
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(cx + R * 0.55, cy + R * 1.05); ctx.lineTo(cx - R * 0.55, cy + R * 1.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = paper;
    ctx.beginPath(); ctx.ellipse(cx - R * 0.38, cy + R * 0.05, R * 0.24, R * 0.3, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + R * 0.38, cy + R * 0.05, R * 0.24, R * 0.3, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, cy + R * 0.38); ctx.lineTo(cx - R * 0.1, cy + R * 0.58); ctx.lineTo(cx + R * 0.1, cy + R * 0.58); ctx.fill();
    for (let i = -2; i <= 2; i++) ctx.fillRect(cx + i * R * 0.2 - R * 0.03, cy + R * 0.78, R * 0.06, R * 0.27);
  },
};

// Bandname → Gestaltung. Unbekannte Namen bekommen eine Standard-Gestaltung.
const BAND_STYLE = {
  metallica: { paper: '#141315', ink: '#e9e2d0', accent: '#b8402f', font: 'stencil', motif: 'saw', lines: ['LIVE · TOUR ’97', 'bootleg tape · side A'] },
  nirvana: { paper: '#d9b44a', ink: '#1b1a17', accent: '#1b1a17', font: 'type', motif: 'flower', lines: ['all ages · doors 8 pm', 'in bloom · demo tape'] },
  'red hot chili peppers': { paper: '#e6dcc8', ink: '#1b1a17', accent: '#b3392f', font: 'marker', motif: 'chili', lines: ['funk · punk · LIVE', 'basement show ’95'] },
  'my chemical romance': { paper: '#ece6da', ink: '#121113', accent: '#a12a26', font: 'type', motif: 'rose', lines: ['the black parade fan club', 'xoxo · never forget'] },
  'system of a down': { paper: '#b3392f', ink: '#151416', accent: '#d4a531', font: 'stencil', motif: 'target', lines: ['LIVE · TOUR ’98', 'wake up!'] },
  slipknot: { paper: '#2a2b2e', ink: '#d6d1c4', accent: '#c4552c', font: 'stencil', motif: 'knot', lines: ['LIVE · LOUD · TOUR ’99', 'bootleg tape · do not copy'] },
  korn: { paper: '#d7d2c4', ink: '#18171a', accent: '#18171a', font: 'stencil', motif: 'eye', lines: ['blind · tour ’96', 'no ticket no entry'] },
  deftones: { paper: '#2f5656', ink: '#e6dcc6', accent: '#e6dcc6', font: 'type', motif: 'waves', lines: ['around the fur · live', 'sacramento ’97'] },
};

/**
 * Selbstgemachtes Bandposter. Leicht schief, mit Klebeband und eingerissenen Ecken.
 * Die Leinwand hat einen durchsichtigen Rand (für das Klebeband) → Material mit alphaTest.
 */
export function drawBandPoster(ctx, w, h, band) {
  const key = String(band || '').toLowerCase().trim();
  const st = BAND_STYLE[key] || { paper: '#e2d8c2', ink: '#18171a', accent: '#8e2f2b', font: ['stencil', 'type', 'marker'][hash(key) % 3], motif: 'skull', lines: ['LIVE · TOUR ’97', 'bootleg tape'] };
  const seed = hash(key || 'band');
  const r = rand(seed);
  ctx.clearRect(0, 0, w, h);
  const m = Math.round(Math.min(w, h) * 0.06); // Rand für Klebeband
  const x = m, y = m, pw = w - 2 * m, ph = h - 2 * m;
  const torn = [r() < 0.5 ? 1 : 0, r() < 0.4 ? 1 : 0, r() < 0.4 ? 1 : 0, r() < 0.6 ? 1 : 0];
  if (!torn.some(Boolean)) torn[3] = 1;

  ctx.save();
  paperPath(ctx, x, y, pw, ph, seed, torn);
  ctx.clip();
  ctx.fillStyle = st.paper; ctx.fillRect(x, y, pw, ph);

  const wide = pw > ph * 1.2;
  const fam = F[st.font];
  const name = String(band || '').toUpperCase();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (wide) {
    // Querformat: Motiv links, Name rechts
    MOTIFS[st.motif](ctx, x + pw * 0.04, y + ph * 0.1, pw * 0.36, ph * 0.8, st.ink, st.paper, st.accent);
    ctx.fillStyle = st.ink;
    const size = fitText(ctx, name, fam, Math.round(ph * 0.3), pw * 0.54);
    ctx.save(); ctx.translate(x + pw * 0.7, y + ph * 0.42); ctx.rotate(-0.04);
    ctx.fillText(name, 0, 0); ctx.restore();
    ctx.font = F.type.replace('{s}', Math.round(size * 0.38));
    ctx.fillStyle = st.accent;
    ctx.fillText(st.lines[0], x + pw * 0.7, y + ph * 0.68);
    ctx.fillStyle = st.ink; ctx.globalAlpha = 0.8;
    ctx.font = F.type.replace('{s}', Math.round(size * 0.3));
    ctx.fillText(st.lines[1], x + pw * 0.7, y + ph * 0.83);
    ctx.globalAlpha = 1;
  } else {
    // Hochformat: Name oben (ggf. zweizeilig), Motiv in der Mitte, Zeilen unten
    const words = name.split(' ');
    const lines = name.length > 12 && words.length > 1
      ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]
      : [name];
    ctx.fillStyle = st.ink;
    let size = Math.round(pw * (lines.length > 1 ? 0.15 : 0.2));
    for (const l of lines) size = Math.min(size, fitText(ctx, l, fam, size, pw * 0.88));
    ctx.font = fam.replace('{s}', size);
    ctx.save(); ctx.translate(x + pw / 2, y + ph * 0.1); ctx.rotate((r() - 0.5) * 0.08);
    lines.forEach((l, i) => ctx.fillText(l, 0, i * size * 1.02));
    ctx.restore();
    const top = y + ph * 0.1 + lines.length * size * 1.02 + ph * 0.01;
    // Balken in Akzentfarbe
    ctx.fillStyle = st.accent; ctx.fillRect(x + pw * 0.08, top - size * 0.35, pw * 0.84, Math.max(3, ph * 0.008));
    MOTIFS[st.motif](ctx, x + pw * 0.1, top, pw * 0.8, ph * 0.86 - top + y - ph * 0.04, st.ink, st.paper, st.accent);
    ctx.fillStyle = st.ink;
    ctx.font = F.type.replace('{s}', Math.round(pw * 0.065));
    ctx.fillText(st.lines[0], x + pw / 2, y + ph * 0.88);
    ctx.globalAlpha = 0.75;
    ctx.font = F.type.replace('{s}', Math.round(pw * 0.05));
    ctx.fillText(st.lines[1], x + pw / 2, y + ph * 0.945);
    ctx.globalAlpha = 1;
  }
  // Fotokopie: Körnung, Toner-Streifen, Knick
  const dark = st.paper === '#141315' || st.paper === '#2a2b2e' || st.paper === '#2f5656';
  photocopy(ctx, x, y, pw, ph, seed, dark ? '255,255,255' : '0,0,0');
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y + ph * (0.45 + r() * 0.1)); ctx.lineTo(x + pw, y + ph * (0.45 + r() * 0.1)); ctx.stroke();
  ctx.restore();

  // Klebeband an zwei bis vier Ecken (über dem Papierrand)
  const t = Math.min(pw, ph) * 0.09, L = Math.min(pw, ph) * 0.32;
  const corners = [[x + L * 0.25, y + t * 0.2, -0.7], [x + pw - L * 0.25, y + t * 0.2, 0.7], [x + pw - L * 0.25, y + ph - t * 0.2, -0.7], [x + L * 0.25, y + ph - t * 0.2, 0.7]];
  corners.forEach(([cx, cy, rot], i) => {
    if (torn[i] && r() < 0.7) return; // an eingerissenen Ecken fehlt das Band oft
    tape(ctx, cx, cy, L, t, rot + (r() - 0.5) * 0.2, seed + i);
  });
}

// ---------- Pinnwand ----------
const GPICS = {
  concert(ctx, w, h) {
    ctx.fillStyle = '#1b1517'; ctx.fillRect(0, 0, w, h);
    for (const [c, x] of [['rgba(255,180,90,0.45)', 0.25], ['rgba(200,80,60,0.4)', 0.55], ['rgba(255,210,140,0.35)', 0.8]]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(w * x, 0); ctx.lineTo(w * (x - 0.22), h * 0.8); ctx.lineTo(w * (x + 0.22), h * 0.8); ctx.fill();
    }
    ctx.fillStyle = '#0c0a0b';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(w * (0.05 + i * 0.115), h * 0.86, w * 0.07, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    // erhobene Hand
    ctx.fillRect(w * 0.6, h * 0.55, w * 0.03, h * 0.3);
  },
  road(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3a3f4a'); g.addColorStop(0.5, '#8a6a4a'); g.addColorStop(0.52, '#2a2526'); g.addColorStop(1, '#18161a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d9b46a';
    for (let i = 0; i < 5; i++) ctx.fillRect(w * 0.48, h * (0.56 + i * 0.09), w * 0.04, h * 0.04 * (1 + i * 0.4));
    ctx.fillStyle = '#1a1719';
    ctx.fillRect(w * 0.1, h * 0.2, w * 0.02, h * 0.32); ctx.fillRect(w * 0.1, h * 0.2, w * 0.12, h * 0.015);
    ctx.fillStyle = 'rgba(255,200,120,0.9)'; ctx.beginPath(); ctx.arc(w * 0.21, h * 0.23, w * 0.02, 0, Math.PI * 2); ctx.fill();
  },
  tapes(ctx, w, h) {
    ctx.fillStyle = '#6e6152'; ctx.fillRect(0, 0, w, h);
    ['#2b2b2e', '#b3392f', '#d4a531'].forEach((c, i) => {
      ctx.save(); ctx.translate(w * (0.3 + i * 0.2), h * (0.35 + i * 0.15)); ctx.rotate(-0.3 + i * 0.25);
      ctx.fillStyle = c; ctx.fillRect(-w * 0.22, -h * 0.14, w * 0.44, h * 0.28);
      ctx.fillStyle = '#e6dcc6'; ctx.fillRect(-w * 0.17, -h * 0.1, w * 0.34, h * 0.12);
      ctx.fillStyle = '#1b1a1c'; ctx.beginPath(); ctx.arc(-w * 0.08, -h * 0.04, 4, 0, Math.PI * 2); ctx.arc(w * 0.08, -h * 0.04, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
  },
  forest(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#9aa39a'); g.addColorStop(1, '#3b4a40');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const r = rand(31);
    for (let i = 0; i < 9; i++) {
      const x = r() * w, s = 0.5 + r() * 0.6;
      ctx.fillStyle = `rgba(30,40,34,${0.5 + r() * 0.4})`;
      ctx.beginPath(); ctx.moveTo(x, h * (0.2 + (1 - s) * 0.4)); ctx.lineTo(x - w * 0.09 * s, h); ctx.lineTo(x + w * 0.09 * s, h); ctx.fill();
    }
    ctx.fillStyle = 'rgba(230,230,220,0.25)'; ctx.fillRect(0, h * 0.62, w, h * 0.12);
  },
  record(ctx, w, h) {
    ctx.fillStyle = '#7a3b2a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#141215'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.52, w * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let i = 1; i < 7; i++) { ctx.beginPath(); ctx.arc(w * 0.5, h * 0.52, w * (0.12 + i * 0.04), 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#d4a531'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.52, w * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#cfcfd2'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(w * 0.92, h * 0.1); ctx.lineTo(w * 0.85, h * 0.45); ctx.lineTo(w * 0.66, h * 0.58); ctx.stroke();
  },
  city(ctx, w, h) {
    ctx.fillStyle = '#23283a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8d6a8'; ctx.beginPath(); ctx.arc(w * 0.75, h * 0.25, w * 0.08, 0, Math.PI * 2); ctx.fill();
    const r = rand(17);
    let x = 0;
    while (x < w) {
      const bw = w * (0.1 + r() * 0.12), bh = h * (0.3 + r() * 0.4);
      ctx.fillStyle = '#121420'; ctx.fillRect(x, h - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,200,110,0.8)';
      for (let k = 0; k < 6; k++) if (r() < 0.5) ctx.fillRect(x + 3 + r() * (bw - 8), h - bh + 4 + r() * (bh - 10), 3, 4);
      x += bw + 2;
    }
  },
};

function grungePolaroid(ctx, x, y, w, rot, pic, caption, seed) {
  const h = w * 1.18, pw = w * 0.86;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#ece5d6'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.beginPath(); ctx.rect(-pw / 2, -h / 2 + w * 0.07, pw, pw); ctx.clip();
  ctx.translate(-pw / 2, -h / 2 + w * 0.07);
  pic(ctx, pw, pw);
  // ausgeblichener Film-Look
  ctx.fillStyle = 'rgba(255,220,170,0.12)'; ctx.fillRect(0, 0, pw, pw);
  ctx.restore();
  ctx.fillStyle = '#26232a';
  ctx.font = `400 ${Math.round(w * 0.12)}px "Permanent Marker", cursive`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(caption, 0, h / 2 - w * 0.12);
  // Klebeband statt Pin
  tape(ctx, 0, -h / 2 + 4, w * 0.45, w * 0.12, (rand(seed)() - 0.5) * 0.3, seed);
  ctx.restore();
}

// ---------- Eigene Bilder (bilder/poster-*, bilder/polaroid-*) ----------
/** Durchsichtiger Rand ums Poster (Anteil der kürzeren Bildseite), auf den das Klebeband übersteht. */
export const POSTER_RAND = 0.05;

/** Eigenes Poster: ganzes Bild unverzerrt, dazu nur Gebrauchsspuren am Papier und Klebeband. */
export function drawEigenesPoster(ctx, w, h, img, nr) {
  const seed = 900 + nr * 37, r = rand(seed);
  ctx.clearRect(0, 0, w, h);
  const m = Math.min(w, h) * POSTER_RAND / (1 + 2 * POSTER_RAND), pw = w - 2 * m, ph = h - 2 * m;
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, m, m, pw, ph);
  ctx.beginPath(); ctx.rect(m, m, pw, ph); ctx.clip();
  ctx.fillStyle = 'rgba(255,214,150,0.05)'; ctx.fillRect(m, m, pw, ph); // minimal vergilbt
  // Knicke vom Zusammenfalten: heller Grat, daneben ein Hauch Schatten
  const knick = (x1, y1, x2, y2) => {
    for (const [o, c, l] of [[1.5, 'rgba(0,0,0,0.12)', 2.5], [0, 'rgba(255,245,225,0.22)', 1.3]]) {
      ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.moveTo(x1 + o, y1 + o); ctx.lineTo(x2 + o, y2 + o); ctx.stroke();
    }
  };
  knick(m, h * 0.5, w - m, h * (0.497 + r() * 0.008));
  knick(w * 0.5, m, w * (0.497 + r() * 0.008), h - m);
  knick(w - m - pw * 0.13, m, w - m, m + pw * 0.11); // Eselsohr
  // blasse, abgestoßene Kanten
  const k = Math.min(pw, ph) * 0.035;
  for (const [x1, y1, x2, y2, fx, fy, fw, fh] of [[m, 0, m + k, 0, m, m, k, ph], [w - m, 0, w - m - k, 0, w - m - k, m, k, ph], [0, m, 0, m + k, m, m, pw, k], [0, h - m, 0, h - m - k, m, h - m - k, pw, k]]) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    g.addColorStop(0, 'rgba(250,238,212,0.55)'); g.addColorStop(1, 'rgba(250,238,212,0)');
    ctx.fillStyle = g; ctx.fillRect(fx, fy, fw, fh);
  }
  for (let i = 0; i < 60; i++) { // kleine Abplatzer nur ganz am Rand
    const t = r(), s = 1 + r() * 3, seite = Math.floor(r() * 4);
    ctx.fillStyle = `rgba(248,238,216,${0.4 + r() * 0.5})`;
    ctx.fillRect(seite === 0 ? m : seite === 1 ? w - m - s : m + t * pw, seite === 2 ? m : seite === 3 ? h - m - s : m + t * ph, s, s);
  }
  ctx.restore();
  const L = Math.min(pw, ph) * 0.2, t = L * 0.34;
  [[m, m, -0.75], [w - m, m, 0.75], [w - m, h - m, -0.75], [m, h - m, 0.75]].forEach(([x, y, rot], i) => {
    const zx = x < w / 2 ? 1 : -1, zy = y < h / 2 ? 1 : -1;
    tape(ctx, x + zx * t * 0.35, y + zy * t * 0.35, L, t, rot + (r() - 0.5) * 0.25, seed + i, 'rgba(236,222,180,0.92)');
  });
}

/** Plätze der Polaroids auf der Pinnwand: [x, y, breite, drehung] bei 1024 px Breite. Die ersten drei sieht man
 *  beim Gestalten auf Handy und iPad immer (oben links/rechts neben und unten links unter der Kassette). */
export const POLAROID_PLAETZE = [
  [357, 191, 124, -0.07], [669, 191, 124, 0.07], [385, 516, 124, 0.05],
  [120, 230, 170, -0.12], [890, 220, 170, 0.14], [150, 500, 160, 0.1],
];
/** Plätze der eigenen Fotos. Auch hier sind die ersten drei beim Gestalten immer zu sehen. */
export const EIGENE_PLAETZE = [
  [357, 191, 124, -0.07], [669, 191, 124, 0.07], [385, 516, 124, 0.05],
  [120, 178, 146, -0.1], [905, 176, 146, 0.09], [118, 535, 146, -0.06],
  [212, 358, 138, 0.08], [822, 350, 134, -0.08], [513, 170, 120, 0.02],
];
/** Leinwand ist etwas höher als das Polaroid (Platz für Schatten und Pinnadel). */
export const POLAROID_LUFT = 1.12;

/** Fotofeld: annähernd quadratisch, folgt aber leicht dem Bildformat → es muss weniger abgeschnitten werden. */
export function polaroidFormat(img) {
  const a = Math.min(1.15, Math.max(0.86, img.naturalWidth / img.naturalHeight));
  const bild = { w: a, h: 1 }, rand = 0.075, unten = 0.22;
  const w = bild.w + 2 * rand, h = bild.h + rand + unten;
  const luft = h * (POLAROID_LUFT - 1);
  return { a, rand, w, h, breite: w + luft, hoehe: h + luft };
}

export function drawEigenesPolaroid(ctx, W, H, img, titel, nr) {
  const f = polaroidFormat(img), e = H / f.hoehe; // Pixel pro Einheit
  const w = f.w * e, h = f.h * e, x = (W - w) / 2, y = (H - h) / 2;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = 'rgba(50,22,5,0.5)'; ctx.shadowBlur = H * 0.022; ctx.shadowOffsetY = H * 0.012;
  ctx.fillStyle = '#f8f2e4'; ctx.fillRect(x, y, w, h);
  ctx.restore();
  // Zuschnitt: Hochformat von oben (Köpfe bleiben drauf), Querformat mittig
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const sw = Math.min(iw, ih * f.a), sh = Math.min(ih, iw / f.a);
  const fx = x + f.rand * e, fy = y + f.rand * e, fw = f.a * e, fh = e;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (iw - sw) / 2, 0, sw, sh, fx, fy, fw, fh);
  ctx.fillStyle = 'rgba(255,220,170,0.05)'; ctx.fillRect(fx, fy, fw, fh);
  ctx.strokeStyle = 'rgba(60,40,20,0.25)'; ctx.lineWidth = 1.5; ctx.strokeRect(fx, fy, fw, fh);
  if (titel) {
    ctx.fillStyle = '#26232a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitText(ctx, titel, F.marker, Math.round(e * 0.12), w * 0.86);
    ctx.fillText(titel, x + w / 2, y + h - f.rand * e * 1.5);
  }
  // Pinnadel oben im weißen Rand
  const px = x + w * (0.5 + (nr % 2 ? 0.04 : -0.04)), py = y + f.rand * e * 0.45, pr = H * 0.024, farbe = ['#c8452c', '#dba531', '#6f8f4a'][nr % 3];
  ctx.save();
  ctx.shadowColor = 'rgba(40,18,5,0.6)'; ctx.shadowBlur = pr * 0.7; ctx.shadowOffsetX = pr * 0.3; ctx.shadowOffsetY = pr * 0.6;
  const g = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.35, pr * 0.1, px, py, pr);
  g.addColorStop(0, '#fff4e0'); g.addColorStop(0.35, farbe); g.addColorStop(1, farbe);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawPinboard(ctx, w, h, polaroids, zettel, eigene = 0) {
  // heller, warmer Kork
  ctx.fillStyle = '#cf9a60'; ctx.fillRect(0, 0, w, h);
  const r = rand(21);
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = r() < 0.55 ? 'rgba(125,72,30,0.32)' : 'rgba(250,215,160,0.35)';
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
  }
  const s = w / 1024;
  // alte Pinnadel-Löcher + Kleberreste
  for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(80,42,16,0.6)'; ctx.beginPath(); ctx.arc(r() * w, r() * h, 1.6 * s + r(), 0, Math.PI * 2); ctx.fill(); }
  // Fotostreifen-Kette oben: Schnur mit Klammern statt Wimpeln
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 2.5 * s;
  ctx.beginPath(); ctx.moveTo(20 * s, 34 * s); ctx.quadraticCurveTo(w / 2, 80 * s, w - 20 * s, 34 * s); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = 20 * s + t * (w - 40 * s), y = 34 * s + 4 * t * (1 - t) * 23 * s;
    ctx.fillStyle = '#e0b878'; ctx.fillRect(x - 4 * s, y - 8 * s, 8 * s, 18 * s);
  }
  const P = (i) => polaroids[i] ?? '';
  const motive = [GPICS.road, GPICS.concert, GPICS.record, GPICS.city, GPICS.tapes, GPICS.forest];
  // sobald eigene Fotos da sind (eigene Flächen darüber), hängen keine gezeichneten mehr
  POLAROID_PLAETZE.forEach(([x, y, b, rot], i) => { if (!eigene) grungePolaroid(ctx, x * s, y * s, b * s, rot, motive[i], P(i), i + 1); });
  // Zettel: liniertes Notizpapier mit Lochrand, Klebeband oben
  const note = (x, y, rot, lines, size, seed) => {
    ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#f6eed8'; ctx.fillRect(-82 * s, -72 * s, 164 * s, 144 * s);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(70,100,150,0.35)'; ctx.lineWidth = 1.5 * s;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-82 * s, (-40 + i * 22) * s); ctx.lineTo(82 * s, (-40 + i * 22) * s); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(180,60,50,0.45)';
    ctx.beginPath(); ctx.moveTo(-58 * s, -72 * s); ctx.lineTo(-58 * s, 72 * s); ctx.stroke();
    ctx.fillStyle = '#b98550';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-72 * s, (-50 + i * 34) * s, 4 * s, 0, Math.PI * 2); ctx.fill(); }
    tape(ctx, 0, -72 * s, 70 * s, 20 * s, 0.05, seed);
    ctx.fillStyle = '#1e1b26';
    ctx.font = `400 ${Math.round(size * s)}px "Permanent Marker", cursive`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, 6 * s, (i - (lines.length - 1) / 2) * size * 1.15 * s));
    ctx.restore();
  };
  note(890, 510, 0.07, zettel[0] || [], 32, 11);
  note(640, 530, -0.06, zettel[1] || [], 32, 12);
  // Konzertkarte (Abriss)
  ctx.save(); ctx.translate(512 * s, 632 * s); ctx.rotate(0.03);
  ctx.fillStyle = '#c9b48a'; ctx.fillRect(-95 * s, -28 * s, 190 * s, 56 * s);
  ctx.strokeStyle = '#3b2e22'; ctx.setLineDash([4 * s, 4 * s]); ctx.beginPath(); ctx.moveTo(50 * s, -28 * s); ctx.lineTo(50 * s, 28 * s); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#2a211a'; ctx.font = `400 ${Math.round(19 * s)}px "Special Elite", monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ADMIT ONE', -22 * s, -8 * s);
  ctx.fillText('ROW 7 · ’97', -22 * s, 12 * s);
  ctx.font = `700 ${Math.round(22 * s)}px "Stardos Stencil", sans-serif`;
  ctx.fillText('№ 042', 72 * s, 2 * s);
  ctx.restore();
  // Sicherheitsnadeln + Gitarren-Plektrum statt Herz-Sticker
  const pin = (x, y, rot) => {
    ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(rot);
    ctx.strokeStyle = '#c9ccd3'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24 * s, -3 * s); ctx.lineTo(20 * s, -5 * s); ctx.arc(20 * s, 0, 5 * s, -Math.PI / 2, Math.PI / 2); ctx.lineTo(-20 * s, 4 * s); ctx.stroke();
    ctx.fillStyle = '#a9adb6'; ctx.fillRect(-30 * s, -6 * s, 10 * s, 12 * s);
    ctx.restore();
  };
  if (eigene < 7) { pin(250, 365, 0.5); pin(790, 375, -0.4); }
  pin(60, 640, 0.2);
  ctx.save(); ctx.translate(520 * s, 70 * s); ctx.rotate(0.3);
  ctx.fillStyle = '#d4a531';
  ctx.beginPath(); ctx.moveTo(0, 26 * s); ctx.bezierCurveTo(-24 * s, 4 * s, -26 * s, -22 * s, 0, -22 * s); ctx.bezierCurveTo(26 * s, -22 * s, 24 * s, 4 * s, 0, 26 * s); ctx.fill();
  ctx.restore();
  // Rahmen-Schatten innen
  const v = ctx.createLinearGradient(0, 0, 0, 30 * s);
  v.addColorStop(0, 'rgba(70,35,10,0.4)'); v.addColorStop(1, 'rgba(70,35,10,0)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, 30 * s);
}
