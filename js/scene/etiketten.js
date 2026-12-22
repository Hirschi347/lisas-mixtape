// Etikett-Vorlagen (Runde 3): zeichnet die auswählbaren Etiketten auf die Vorderseite der Kassette.
// Die Liste (IDs, Namen, Standardfarben) steht in js/katalog.js → LABEL_STYLES.
//
// Jede Vorlage hat zwei Teile:
//   papier(c, K)  malt das Etikett auf eine Hilfsfläche (Ursprung = linke obere Etikett-Ecke) …
//   maske(c, K)   … und füllt (optional) dessen Umriss, z. B. mit Risskante. Ohne maske: abgerundetes Rechteck.
//   schrift(c, K) kommt nach dem Fensterrahmen oben drauf (Titel, Seite, Zusatztexte).
// Kein ctx.clip(): in Chrome kamen damit Füllungen nicht in der WebGL-Textur an → Masken per 'destination-in'.

const STENCIL = '"Stardos Stencil", "Special Elite", sans-serif';
const TIPPE = '"Special Elite", monospace';
const MARKER = '"Permanent Marker", "Fredoka", cursive';

/** Zufall mit festem Startwert – jede Kassette sieht immer gleich aus. */
function zufall(seed) {
  let a = (seed | 0) || 1;
  return () => { a = (a * 1664525 + 1013904223) | 0; return ((a >>> 8) & 0xffff) / 65536; };
}

function rund(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function text(c, t, x, y, { px = 24, font = TIPPE, weight = 400, align = 'center', farbe = '#1d1b1f', rot = 0, max = 0 } = {}) {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.font = `${weight} ${px}px ${font}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = farbe;
  if (max && c.measureText(t).width > max) {
    while (t.length > 1 && c.measureText(t + '…').width > max) t = t.slice(0, -1);
    t += '…';
  }
  c.fillText(t, 0, 0);
  c.restore();
}

function linie(c, x0, y0, x1, y1, farbe, breite = 2, strich = []) {
  c.save();
  c.strokeStyle = farbe; c.lineWidth = breite; c.setLineDash(strich);
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.restore();
}

/** Papierfasern und Flecken. */
function fasern(c, K, n, farben, lang = 3) {
  const r = zufall(K.seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = farben[i % farben.length];
    c.fillRect(r() * K.w, r() * K.h, 1 + r() * lang, 1 + r() * 1.6);
  }
}

/** Vieleck mit gezackten linken/rechten Enden (abgerissenes Klebeband). */
function bandForm(c, x, y, w, h, r, zack = 9) {
  const n = Math.max(4, Math.round(h / 11));
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  for (let i = 1; i <= n; i++) c.lineTo(x + w - (i % 2 ? r() * zack : -r() * zack * 0.4), y + (h * i) / n);
  c.lineTo(x, y + h);
  for (let i = n - 1; i >= 0; i--) c.lineTo(x + (i % 2 ? r() * zack : -r() * zack * 0.4), y + (h * i) / n);
  c.closePath();
}

function stern(c, x, y, R, farbe, breite = 0) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? R * 0.42 : R;
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  if (breite) { c.strokeStyle = farbe; c.lineWidth = breite; c.lineJoin = 'round'; c.stroke(); } else { c.fillStyle = farbe; c.fill(); }
}

function karos(c, x, y, w, h, s, farbe) {
  c.fillStyle = farbe;
  for (let j = 0; j * s < h; j++) for (let i = (j % 2); i * s < w; i += 2) c.fillRect(x + i * s, y + j * s, Math.min(s, w - i * s), Math.min(s, h - j * s));
}

/** Schräge Balken über die ganze Fläche (was frei bleiben soll, wird danach übermalt). */
function schraegstreifen(c, w, h, s, farbe) {
  c.fillStyle = farbe;
  for (let q = -h; q < w; q += s * 2) {
    c.beginPath(); c.moveTo(q, h); c.lineTo(q + s, h); c.lineTo(q + s + h, 0); c.lineTo(q + h, 0); c.closePath(); c.fill();
  }
}

const NR = (K) => String(1 + (Math.abs(K.seed) % 98)).padStart(2, '0');

const VORLAGEN = {
  // 1 – klassisch liniert wie eine Leerkassette aus dem Kaufhaus
  liniert: {
    papier(c, K) {
      const l = K.dunkel ? 'rgba(255,255,255,.4)' : 'rgba(60,90,150,.5)';
      for (const y of [64, 104, 138]) linie(c, 96, y, K.w - 24, y, l, 2);
      linie(c, 18, K.h - 38, K.w - 18, K.h - 38, l, 2);
      c.strokeStyle = K.tinte; c.lineWidth = 3; rund(c, 7, 7, K.w - 14, K.h - 14, 22); c.stroke();
      c.fillStyle = '#b8402f'; c.fillRect(9, 148, K.w - 18, 10);
    },
    schrift(c, K) {
      c.fillStyle = K.tinte; c.fillRect(22, 24, 62, 62);
      text(c, 'A', 53, 58, { px: 58, font: STENCIL, weight: 700, farbe: K.farbe });
      text(c, 'SIDE', 53, 108, { px: 22, farbe: K.tinte });
      for (const [i, s] of ['A', 'B'].entries()) {
        c.strokeStyle = K.tinte; c.lineWidth = 3;
        c.beginPath(); c.arc(38, 212 + i * 74, 14, 0, 7); c.stroke();
        if (!i) { c.fillStyle = K.tinte; c.beginPath(); c.arc(38, 212, 8, 0, 7); c.fill(); }
        text(c, s, 82, 214 + i * 74, { px: 38, font: STENCIL, weight: 700, farbe: K.tinte });
      }
      text(c, 'C-90', K.w - 62, 200, { px: 32, font: STENCIL, weight: 700, farbe: K.tinte });
      text(c, 'STEREO', K.w - 62, 250, { px: 20, farbe: K.tinte });
      text(c, 'NR ☐ ☒', K.w - 62, 300, { px: 20, farbe: K.tinte });
      K.titel({ y: 72, h: 118, x: 96 + (K.w - 120) / 2, max: K.w - 180 });
      K.unterzeile(K.h - 20);
    },
  },

  // 2 – Regenbogen-Streifen in 70er-Farben, laufen als Bogen ums Fenster
  retro: {
    papier(c, K) {
      ['#7a3b1e', '#c4532a', '#e08a2c', '#eebc4a', '#2f7a74'].forEach((f, i) => {
        const o = 8 + i * 15, l = K.fx - o, r = K.fx + K.fw + o, t = K.fy - o;
        c.strokeStyle = f; c.lineWidth = 15.5;
        c.beginPath(); c.moveTo(l, K.h + 10); c.lineTo(l, t + 70); c.quadraticCurveTo(l, t, l + 70, t);
        c.lineTo(r - 70, t); c.quadraticCurveTo(r, t, r, t + 70); c.lineTo(r, K.h + 10); c.stroke();
      });
    },
    schrift(c, K) {
      text(c, 'A', 26, 40, { px: 46, font: '"Fredoka", sans-serif', weight: 700, farbe: '#c4532a' });
      text(c, '90', K.w - 34, 40, { px: 38, font: '"Fredoka", sans-serif', weight: 700, farbe: '#c4532a' });
      K.titel({ y: 40, h: 74, max: K.w - 150, rot: 0 });
      K.unterzeile(K.h - 19, { seite: false, laenge: false });
    },
  },

  // 3 – Index-Etikett mit Feldern
  index: {
    papier(c, K) {
      const t = K.tinte;
      c.fillStyle = t; c.fillRect(0, 0, K.w, 38);
      c.strokeStyle = t; c.lineWidth = 4; rund(c, 4, 4, K.w - 8, K.h - 8, 26); c.stroke();
      linie(c, 0, 146, K.w, 146, t, 3);
      for (let y = 190; y < K.h - 60; y += 44) { linie(c, 10, y, K.fx, y, t, 1.5); linie(c, K.fx + K.fw, y, K.w - 10, y, t, 1.5); }
      linie(c, 10, K.h - 40, K.w - 10, K.h - 40, t, 2);
    },
    schrift(c, K) {
      const f = K.farbe, t = K.tinte;
      text(c, 'INDEX', 34, 21, { px: 28, font: STENCIL, weight: 700, align: 'left', farbe: f });
      text(c, 'SIDE A', K.w / 2, 21, { px: 24, farbe: f });
      text(c, `No. ${NR(K)}`, K.w - 34, 21, { px: 26, align: 'right', farbe: f });
      text(c, 'No.', 60, 170, { px: 20, farbe: t }); text(c, NR(K), 62, 214, { px: 34, farbe: K.rot });
      text(c, 'SEITE', 62, 258, { px: 20, farbe: t }); text(c, 'A', 62, 302, { px: 36, farbe: K.rot });
      text(c, 'DAUER', K.w - 63, 170, { px: 20, farbe: t }); text(c, '90:00', K.w - 63, 214, { px: 30, farbe: K.rot });
      text(c, 'STEREO', K.w - 63, 258, { px: 20, farbe: t }); text(c, 'x', K.w - 63, 300, { px: 38, farbe: K.rot });
      K.titel({ y: 92, h: 104, max: K.w - 70, rot: 0 });
      K.unterzeile(K.h - 20, { seite: false, laenge: false });
    },
  },

  // 4 – Malerkrepp-Streifen mit Edding (dazwischen sieht man das Gehäuse)
  krepp: {
    bildVoll: true, // eigenes Bild: ganzes Etikett statt nur der Streifen
    streifen(K) { return [[12, 10, K.w - 24, 128, -0.008], [K.w * 0.14, K.h - 36, K.w * 0.72, 36, 0.004], [22, 214, 84, 74, -0.09]]; },
    papier(c, K) {
      const r = zufall(K.seed + 5);
      for (let x = 0; x < K.w; x += 3 + r() * 5) {
        c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(110,70,20,.12)';
        c.fillRect(x, 0, 1 + r() * 2, K.h);
      }
      fasern(c, K, 300, ['rgba(110,70,20,.12)', 'rgba(255,255,255,.2)']);
    },
    maske(c, K) {
      const r = zufall(K.seed + 9);
      for (const [x, y, w, h, rot] of this.streifen(K)) {
        c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(rot);
        bandForm(c, -w / 2, -h / 2, w, h, r); c.fill(); c.restore();
      }
    },
    schrift(c, K) {
      text(c, 'A', 64, 254, { px: 60, font: MARKER, farbe: K.tinte, rot: -0.12 });
      K.titel({ y: 74, h: 116, max: K.w - 110 });
      K.unterzeile(K.h - 17, { seite: false, laenge: false, font: MARKER, px: 24, max: K.w * 0.62 });
    },
  },

  // 5 – Kraftpapier, Schreibmaschine und Stempel
  kraft: {
    papier(c, K) {
      fasern(c, K, 900, ['rgba(70,40,15,.22)', 'rgba(255,235,200,.22)', 'rgba(70,40,15,.12)'], 9);
      c.strokeStyle = K.dunkel ? 'rgba(255,255,255,.5)' : 'rgba(60,35,15,.6)'; c.lineWidth = 3; c.setLineDash([13, 9]);
      rund(c, 12, 12, K.w - 24, K.h - 24, 18); c.stroke(); c.setLineDash([]);
    },
    schrift(c, K) {
      const rot = K.dunkel ? '#e58a6a' : '#8a2a1c';
      c.save(); c.globalAlpha = 0.85; c.translate(66, 262); c.rotate(-0.22);
      c.strokeStyle = rot; c.lineWidth = 4;
      c.beginPath(); c.arc(0, 0, 45, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 38, 0, 7); c.stroke();
      text(c, 'SIDE', 0, -16, { px: 19, farbe: rot }); text(c, 'A', 0, 14, { px: 40, font: STENCIL, weight: 700, farbe: rot });
      c.restore();
      text(c, `Nr. ${NR(K)}`, K.w - 64, 222, { px: 26, farbe: K.tinte });
      linie(c, K.w - 104, 244, K.w - 24, 244, K.tinte, 2);
      text(c, '90 min', K.w - 64, 278, { px: 23, farbe: K.tinte });
      linie(c, 70, 122, K.w - 70, 122, K.dunkel ? 'rgba(255,255,255,.4)' : 'rgba(50,30,10,.45)', 2);
      K.titel({ y: 78, h: 108, max: K.w - 110, rot: -0.008 });
      K.unterzeile(K.h - 23, { seite: false, laenge: false, font: TIPPE, px: 23 });
    },
  },

  // 6 – schwarzes Etikett mit Silberstift
  silber: {
    papier(c, K) {
      fasern(c, K, 260, ['rgba(255,255,255,.05)', 'rgba(255,255,255,.09)']);
      const s = K.silber(c);
      c.strokeStyle = s; c.lineWidth = 3; c.lineCap = 'round';
      const r = zufall(K.seed + 2);
      const w = () => (r() - 0.5) * 7;
      for (let k = 0; k < 2; k++) {
        c.beginPath(); c.moveTo(14 + w(), 14 + w());
        for (const [x, y] of [[K.w / 2, 12], [K.w - 14, 14], [K.w - 12, K.h / 2], [K.w - 14, K.h - 13], [K.w / 2, K.h - 11], [14, K.h - 13], [12, K.h / 2], [15, 12]]) c.lineTo(x + w(), y + w());
        c.stroke();
      }
    },
    schrift(c, K) {
      const s = K.silber(c);
      text(c, 'A', 66, 210, { px: 62, font: MARKER, farbe: s, rot: -0.1 });
      stern(c, 50, 300, 21, s, 3); stern(c, 88, 340, 12, s, 2.5);
      stern(c, K.w - 74, 206, 25, s, 3); stern(c, K.w - 40, 262, 12, s, 2.5);
      text(c, 'x x x', K.w - 64, 326, { px: 32, font: MARKER, farbe: s });
      c.strokeStyle = s; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(K.w * 0.26, 130); c.bezierCurveTo(K.w * 0.4, 118, K.w * 0.55, 140, K.w * 0.75, 126); c.stroke();
      K.titel({ y: 72, h: 106, max: K.w - 120, farbe: s });
      K.unterzeile(K.h - 23, { seite: false, laenge: false, farbe: s, px: 22 });
    },
  },

  // 7 – eingerissen und fotokopiert
  kopie: {
    papier(c, K) {
      const r = zufall(K.seed + 3);
      for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`; c.fillRect(r() * K.w, 0, 3 + r() * 40, K.h); }
      fasern(c, K, 1500, ['rgba(0,0,0,.5)', 'rgba(0,0,0,.25)', 'rgba(0,0,0,.14)'], 2.4);
      const g = c.createLinearGradient(0, 0, 46, 0);
      g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.5, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, 46, K.h);
      c.fillStyle = 'rgba(0,0,0,.88)'; c.fillRect(0, 160, K.w, 30); c.fillRect(0, 352, K.w, 22);
      // Knick
      linie(c, K.w * 0.8, 0, K.w * 0.93, K.h, 'rgba(0,0,0,.22)', 3); linie(c, K.w * 0.803, 0, K.w * 0.933, K.h, 'rgba(255,255,255,.8)', 2);
    },
    maske(c, K) {
      const r = zufall(K.seed + 17), z = (a) => (r() - 0.5) * a;
      c.beginPath(); c.moveTo(4, 5);
      for (let x = 30; x < K.w - 60; x += 24) c.lineTo(x, 6 + z(9));
      c.lineTo(K.w - 58, 9); c.lineTo(K.w - 44, 34); c.lineTo(K.w - 20, 40); c.lineTo(K.w - 5, 66); // abgerissene Ecke
      for (let y = 90; y < K.h - 40; y += 24) c.lineTo(K.w - 6 + z(9), y);
      for (let x = K.w - 14; x > 30; x -= 20) c.lineTo(x, K.h - 8 + z(14));
      for (let y = K.h - 20; y > 20; y -= 26) c.lineTo(5 + z(7), y);
      c.closePath(); c.fill();
    },
    schrift(c, K) {
      const t = '#141414';
      c.fillStyle = t; c.save(); c.translate(68, 266); c.rotate(-0.07); c.fillRect(-36, -40, 72, 80);
      text(c, 'A', 0, 4, { px: 70, font: STENCIL, weight: 700, farbe: '#f2f2ee' }); c.restore();
      text(c, 'COPY', K.w - 64, 232, { px: 28, font: STENCIL, weight: 700, farbe: K.tinte, rot: 0.06 });
      text(c, `#${NR(K)}/100`, K.w - 64, 272, { px: 22, farbe: K.tinte, rot: 0.06 });
      text(c, '✂ - - -', K.w - 64, 316, { px: 24, farbe: K.tinte });
      K.titel({ y: 80, h: 122, x: K.w / 2 - 8, max: K.w - 160 });
      K.unterzeile(K.h - 24, { seite: false, laenge: false, font: TIPPE });
    },
  },

  // 8 – Schachbrett (Ska/Skater)
  karo: {
    papier(c, K) {
      karos(c, 0, 0, K.w, K.h, 31, K.dunkel ? '#f2ecdf' : '#17161a');
      c.fillStyle = K.farbe; c.fillRect(0, 31, K.w, 108); c.fillRect(0, K.h - 40, K.w, 40);
      linie(c, 0, 31, K.w, 31, K.tinte, 4); linie(c, 0, 139, K.w, 139, K.tinte, 4); linie(c, 0, K.h - 40, K.w, K.h - 40, K.tinte, 4);
    },
    schrift(c, K) {
      for (const [x, s, p] of [[63, 'A', 56], [K.w - 63, '90', 42]]) {
        c.fillStyle = K.farbe; c.strokeStyle = K.tinte; c.lineWidth = 6;
        c.beginPath(); c.arc(x, 268, 44, 0, 7); c.fill(); c.stroke();
        text(c, s, x, 272, { px: p, font: STENCIL, weight: 700, farbe: K.tinte });
      }
      K.titel({ y: 86, h: 98, max: K.w - 70, rot: 0 });
      K.unterzeile(K.h - 19);
    },
  },

  // 9 – Absperrband gelb-schwarz
  absperr: {
    papier(c, K) {
      const s = K.dunkel ? '#f5c518' : '#17161a';
      schraegstreifen(c, K.w, K.h, 44, s);
      c.fillStyle = K.farbe; c.fillRect(0, 28, K.w, 118); c.fillRect(0, K.h - 42, K.w, 42);
      fasern(c, K, 260, ['rgba(255,255,255,.18)', 'rgba(0,0,0,.12)'], 14);
    },
    schrift(c, K) {
      for (const [x, s, p] of [[63, 'A', 56], [K.w - 63, '90', 42]]) {
        c.fillStyle = K.farbe; c.fillRect(x - 40, 228, 80, 80);
        c.strokeStyle = K.tinte; c.lineWidth = 5; c.strokeRect(x - 40, 228, 80, 80);
        text(c, s, x, 272, { px: p, font: STENCIL, weight: 700, farbe: K.tinte });
      }
      K.titel({ y: 87, h: 108, max: K.w - 60, rot: 0 });
      text(c, 'DO NOT CROSS', 24, K.h - 20, { px: 25, font: STENCIL, weight: 700, align: 'left', farbe: K.tinte });
      text(c, 'DO NOT CROSS', K.w - 24, K.h - 20, { px: 25, font: STENCIL, weight: 700, align: 'right', farbe: K.tinte });
      K.unterzeile(K.h - 20, { seite: false, laenge: false, max: K.w - 480 });
    },
  },

  // 10 – Konzertticket mit Abrisskante rechts
  ticket: {
    ab: (K) => K.fx + K.fw + 14,
    papier(c, K) {
      const x = this.ab(K), rot = K.rot;
      fasern(c, K, 420, ['rgba(120,70,20,.12)', 'rgba(255,255,255,.25)'], 5);
      c.fillStyle = '#a63a26'; c.fillRect(0, 0, x, 34); // Kopfbalken immer dunkelrot (helle Schrift darauf)
      c.fillStyle = 'rgba(166,58,38,.16)'; c.fillRect(0, 150, x, K.h - 190); c.fillRect(x, 0, K.w - x, K.h);
      c.strokeStyle = rot; c.lineWidth = 3; c.strokeRect(24, 44, x - 40, K.h - 54);
      linie(c, x, 22, x, K.h - 22, K.tinte, 4, [4, 11]);
    },
    maske(c, K) {
      const x = this.ab(K);
      c.fillRect(0, 0, K.w, K.h);
      c.save(); c.globalCompositeOperation = 'destination-out';
      for (const y of [0, K.h]) { c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill(); }
      for (let y = 18; y < K.h; y += 33) for (const kx of [0, K.w]) { c.beginPath(); c.arc(kx, y, 8.5, 0, 7); c.fill(); }
      c.restore();
    },
    schrift(c, K) {
      const x = this.ab(K), rot = K.rot, m = (x + K.w) / 2;
      text(c, '★ LIVE TONIGHT ★ ONE NIGHT ONLY ★', x / 2 + 6, 19, { px: 23, font: STENCIL, weight: 700, farbe: '#f8ecd2' });
      text(c, 'ADMIT ONE', m - 18, K.h / 2, { px: 46, font: STENCIL, weight: 700, farbe: rot, rot: Math.PI / 2 });
      text(c, `No. 0019${NR(K)}`, m + 26, K.h / 2, { px: 24, farbe: K.tinte, rot: Math.PI / 2 });
      text(c, 'SIDE', 76, 196, { px: 22, farbe: rot }); text(c, 'A', 76, 240, { px: 62, font: STENCIL, weight: 700, farbe: rot });
      text(c, 'ROW 1', 76, 300, { px: 20, farbe: K.tinte }); text(c, 'SEAT 90', 76, 328, { px: 20, farbe: K.tinte });
      K.titel({ y: 96, h: 96, x: x / 2 + 6, max: x - 90, rot: 0 });
      K.unterzeile(K.h - 24, { seite: false, laenge: false, mitte: x / 2 + 6, px: 22 });
    },
  },
};

export function hatVorlage(id) { return Object.prototype.hasOwnProperty.call(VORLAGEN, id); }

let HILF = null;
/** Papier der Vorlage auf die Kassette kleben. ctx = Kassetten-Zeichenfläche, K = Maße/Farben/Hilfen. */
export function zeichnePapier(ctx, id, K, bild, cover, streifen = true) {
  const V = VORLAGEN[id];
  if (!HILF) HILF = [document.createElement('canvas'), document.createElement('canvas')];
  const [a, m] = HILF, w = Math.round(K.w), h = Math.round(K.h);
  for (const c of HILF) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const c = a.getContext('2d'), mc = m.getContext('2d');
  c.clearRect(0, 0, w, h);
  c.save();
  c.fillStyle = K.farbe; c.fillRect(0, 0, w, h);
  V.papier(c, K);
  if (bild) {
    // eigenes Bild füllt das Etikett; hinter Titel und Unterzeile bleibt (wenn gewünscht) ein Schreibstreifen
    cover(c, bild, 0, 0, w, h);
    if (streifen) {
      c.globalAlpha = 0.93; c.fillStyle = K.farbe;
      c.fillRect(w * 0.03, 16, w * 0.94, 116); c.fillRect(w * 0.03, h - 42, w * 0.94, 34);
    }
  }
  c.restore();
  // Umriss ausstanzen
  mc.clearRect(0, 0, w, h);
  mc.fillStyle = '#000';
  if (V.maske && !(bild && V.bildVoll)) V.maske(mc, K); else { rund(mc, 0, 0, w, h, K.r); mc.fill(); }
  c.save(); c.globalCompositeOperation = 'destination-in'; c.drawImage(m, 0, 0); c.restore();
  ctx.save();
  if (!K.klar) { ctx.shadowColor = 'rgba(30,12,20,.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; }
  ctx.drawImage(a, K.x, K.y);
  ctx.restore();
}

/** Schrift der Vorlage (nach dem Fensterrahmen). Mit eigenem Bild nur Titel und Unterzeile. */
export function zeichneSchrift(ctx, id, K, bild) {
  ctx.save();
  ctx.translate(K.x, K.y);
  if (bild) { K.titel({ y: 74, h: 104, max: K.w - 90, farbe: id === 'silber' ? K.silber(ctx) : undefined }); K.unterzeile(K.h - 25, { seite: false, laenge: false }); }
  else VORLAGEN[id].schrift(ctx, K);
  ctx.restore();
}
