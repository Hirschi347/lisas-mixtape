// mixtape.js – Mixtape-Kassetten: mehrere Songs auf Seite A und B (je höchstens 45 Minuten) + Verschicken per Link.
// Reine Logik ohne Oberfläche. Es gibt keinen Server: Die ganze Kassette steckt gepackt im Link hinter dem #.
// Dieser Teil der Adresse wird vom Browser nie an einen Server geschickt.

/** Bandlänge je Seite in Sekunden (C-90 = 2 × 45 Minuten). */
export const SEITE_MAX = 45 * 60;
/** Höchstzahl Songs je Seite (schützt vor kaputten Links; 45 Minuten sind normalerweise 10–15 Songs). */
export const SONGS_MAX = 60;

const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const MARKE = 'mix';                // …/#mix=z.<daten>
const LINK_RE = /#mix=([zj])\.([A-Za-z0-9_-]+)/;
const LINK_MAX = 60000;             // Zeichen im Link
const DATEN_MAX = 200000;           // Bytes nach dem Auspacken

/** Ist das eine Mixtape-Kassette? */
export function istMix(c) { return Array.isArray(c?.seiten); }
/** Gesamtlänge einer Songliste in Sekunden. */
export function laengeVon(songs) { return (songs || []).reduce((s, x) => s + (x.dauer || 0), 0); }
/** Anzahl Songs auf beiden Seiten. */
export function songZahl(c) { return istMix(c) ? c.seiten[0].length + c.seiten[1].length : 1; }

function normalizeSong(s) {
  if (!s || typeof s !== 'object' || typeof s.videoId !== 'string' || !ID_RE.test(s.videoId)) return null;
  const dauer = Math.round(Number(s.dauer));
  if (!(dauer > 0 && dauer <= SEITE_MAX)) return null;
  return { videoId: s.videoId, title: typeof s.title === 'string' ? s.title.slice(0, 80) : '', dauer };
}

/**
 * Beide Seiten prüfen und auf 45 Minuten begrenzen. Seite A ist nie leer (sonst rückt B nach vorn).
 * @returns {Array<Array<{videoId:string,title:string,dauer:number}>>|null} null = kein Mixtape
 */
export function normalizeSeiten(v) {
  if (!Array.isArray(v)) return null;
  const seiten = [0, 1].map((i) => {
    const out = [];
    let sum = 0;
    for (const roh of Array.isArray(v[i]) ? v[i] : []) {
      const s = normalizeSong(roh);
      if (!s) continue;
      if (out.length >= SONGS_MAX || sum + s.dauer > SEITE_MAX) break;
      out.push(s);
      sum += s.dauer;
    }
    return out;
  });
  if (!seiten[0].length) seiten.reverse();
  return seiten[0].length ? seiten : null;
}

// ---------------------------------------------------------------- Packen
function zuText(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 4096) s += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function zuBytes(text) {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}
async function durch(strom, bytes, max = Infinity) {
  const w = strom.writable.getWriter();
  // Fehler kommen beim Lesen an; hier nur verhindern, dass sie zusätzlich unbehandelt gemeldet werden
  w.write(bytes).catch(() => {});
  w.close().catch(() => {});
  const teile = [];
  let n = 0;
  const r = strom.readable.getReader();
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > max) { r.cancel().catch(() => {}); throw new Error('zu groß'); }
    teile.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const t of teile) { out.set(t, o); o += t.length; }
  return out;
}

function kurzHash(text) { // FNV-1a, zweimal mit anderem Start → 2 × 32 Bit
  const f = (h) => { for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  return f(2166136261) + f(84696351);
}

// Aussehen, das mitgeschickt wird. Ein eigenes Foto (labelImage) ist viel zu groß für einen Link und bleibt zu Hause.
const AUSSEHEN = ['title', 'labelText', 'shellType', 'shellColor', 'labelColor', 'labelFont', 'labelStyle'];

/**
 * Mixtape als Link.
 * @param {object} c      Kassette mit seiten
 * @param {{basis:string, von?:string}} o  basis = Adresse der App
 */
export async function mixAlsLink(c, { basis, von = '' }) {
  const p = { i: c.id, s: c.seiten.map((seite) => seite.map((x) => [x.videoId, x.title.slice(0, 60), x.dauer])) };
  for (const k of AUSSEHEN) if (c[k]) p[k] = c[k];
  if (c.stickers?.length) p.k = c.stickers.map((s) => [s.type, +s.u.toFixed(3), +s.v.toFixed(3), +s.rot.toFixed(2), +s.scale.toFixed(2)]);
  if (c.charm?.enabled) p.charm = c.charm;
  const name = von.trim().slice(0, 30);
  if (name) p.v = name;
  const roh = new TextEncoder().encode(JSON.stringify(p));
  let daten;
  try { daten = 'z.' + zuText(await durch(new CompressionStream('deflate-raw'), roh)); }
  catch { daten = 'j.' + zuText(roh); } // ältere Browser können nicht packen → etwas längerer Link
  // „.x“ am Ende: Messenger schneiden ein - oder _ am Schluss eines Links manchmal ab
  return `${basis.replace(/[#?].*$/, '')}#${MARKE}=${daten}.x`;
}

/** Steckt in diesem Text (Adresse, eingefügter Link, ganze WhatsApp-Nachricht) ein Mixtape? */
export function hatMixLink(text) { return LINK_RE.test(String(text || '')); }

/**
 * Mixtape aus einem Link holen. Alles darin kommt von außen: Der Aufrufer muss das Ergebnis noch durch
 * storage.normalizeCassette schicken, das nur bekannte Felder mit gültigen Werten übernimmt.
 * @returns {Promise<{data:object, original:string}|null>} original = id bei der Person, die es verschickt hat
 */
export async function mixAusLink(text) {
  const m = LINK_RE.exec(String(text || ''));
  if (!m || m[2].length > LINK_MAX) return null;
  try {
    let bytes = zuBytes(m[2]);
    if (m[1] === 'z') bytes = await durch(new DecompressionStream('deflate-raw'), bytes, DATEN_MAX);
    const p = JSON.parse(new TextDecoder().decode(bytes));
    const seiten = normalizeSeiten((Array.isArray(p.s) ? p.s : []).map((seite) => (Array.isArray(seite) ? seite : [])
      .map((x) => (Array.isArray(x) ? { videoId: x[0], title: x[1], dauer: x[2] } : null))));
    if (!seiten) return null;
    const data = { seiten, von: typeof p.v === 'string' ? p.v : '', createdAt: Date.now() };
    for (const k of AUSSEHEN) if (typeof p[k] === 'string') data[k] = p[k];
    data.stickers = (Array.isArray(p.k) ? p.k : []).map((s) => (Array.isArray(s) ? { type: s[0], u: s[1], v: s[2], rot: s[3], scale: s[4] } : null));
    data.charm = p.charm && typeof p.charm === 'object' ? p.charm : { enabled: false, beads: [], pendant: 'none' };
    // Eigene id aus dem Inhalt: Derselbe Link zweimal geöffnet ergibt nur eine Kassette.
    data.id = 'g_' + kurzHash(JSON.stringify({ ...p, v: '' }));
    return { data, original: typeof p.i === 'string' ? p.i : '' };
  } catch {
    return null; // abgeschnittener oder kaputter Link
  }
}
