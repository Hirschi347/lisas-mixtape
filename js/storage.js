// storage.js – Kassetten, Einstellungen, Stapel, Rekorder und angefangene Kassette.
// Jede Änderung geht sofort in IndexedDB (js/datenbank.js) und als Zweitkopie in localStorage.
// Robust gegen Privatmodus/Quota (In-Memory-Ersatz) und kaputtes JSON.
import * as datenbank from './datenbank.js';
import { parseYouTubeId } from './youtube.js';
import { normalizeSeiten } from './mixtape.js';

import { design, designPfad } from './design.js';
import { MAX_BEADS, BEAD_SHAPES, BEAD_MATERIALS, PENDANTS, SHELL_TYPES, LABEL_FONTS, LABEL_STYLES, IMAGE_LIMITS, LETTER_RE } from './katalog.js';

// Jedes Design hat seine eigene Sammlung (speicherName aus design.json),
// damit sich z. B. Emilias und Lisas Kassetten nie vermischen.
const PREFIX = (design.speicherName || 'lisasMixtape') + '.v1.';
const KEY_CASSETTES = PREFIX + 'cassettes';
const KEY_SEEN = PREFIX + 'seenStarters';
const KEY_SETTINGS = PREFIX + 'settings';
const KEY_STACK = PREFIX + 'stack';
const KEY_DECK = PREFIX + 'rekorder';
const KEY_ENTWURF = PREFIX + 'entwurf';
const KEY_ZEITEN = PREFIX + 'zeiten'; // wann welcher Wert in localStorage geschrieben wurde

// Lisas Design rauscht seit Runde 3 leiser (25 %); Emilias Design behält seine Werte.
const LEISE = design.stil?.raum === 'grunge';
export const DEFAULT_SETTINGS = Object.freeze(LEISE
  ? { noise: 0.25, noiseOn: true, grain: 0.25, grainOn: true }
  : { noise: 0.5, noiseOn: true, grain: 0.35, grainOn: true });
// Stand der Einstellungen (nur Lisa): Ist er älter, werden die alten Rausch-Werte einmalig auf den Standard gesetzt.
const SETTINGS_STAND = 3;
export const DEFAULT_SHELL_COLOR = '#ff9ec7';
export const DEFAULT_LABEL_COLOR = '#fff6e0';
// Wird seit Runde 2 nicht mehr zum Auffüllen benutzt (Schnur startet leer), bleibt aber als Export erhalten.
export const DEFAULT_BEADS = Object.freeze(['#ff6fb5', '#7df9ff', '#fff36b', '#b98cff', '#8dffb0']);

// ---------- Low-Level: localStorage mit Fallback ----------
const memory = new Map();

function ls() {
  try {
    return typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null;
  } catch {
    return null; // Zugriff selbst kann im Privatmodus werfen
  }
}

// ---------- IndexedDB: Hauptspeicher ----------
// Gelesen wird beim Start einmal (oeffnen), danach arbeitet die App mit den Werten im Speicher weiter.
let dbDa = false;
const offen = new Map(); // noch nicht bestätigte Schreibvorgänge: Schlüssel → {v, t}
let zeiten = null;       // Zeitstempel der localStorage-Kopie
let letzte = 0;
let beiFehler = null;

function leseZeiten() {
  if (!zeiten) {
    try { zeiten = JSON.parse(ls()?.getItem(KEY_ZEITEN) || '{}') || {}; } catch { zeiten = {}; }
  }
  return zeiten;
}
function merkeZeit(key, t) {
  const z = leseZeiten();
  if (t) z[key] = t; else delete z[key];
  try { ls()?.setItem(KEY_ZEITEN, JSON.stringify(z)); } catch { /* voll – dann gewinnt IndexedDB */ }
}

/**
 * Vor dem ersten Lesen aufrufen: holt alles aus IndexedDB. Neuer als die Kopie in localStorage → IndexedDB gewinnt.
 * Daten aus der Zeit vor IndexedDB (nur localStorage) werden dabei übernommen.
 */
export async function oeffnen() {
  const da = await datenbank.alles(PREFIX);
  dbDa = !!da;
  if (!da) return false;
  const z = leseZeiten();
  for (const [key, e] of da) {
    letzte = Math.max(letzte, e.t || 0);
    const kopie = readRaw(key);
    if (kopie == null || (e.t || 0) > (z[key] || 0)) memory.set(key, e.v);
  }
  for (const key of [KEY_CASSETTES, KEY_SEEN, KEY_SETTINGS, KEY_STACK, KEY_DECK, KEY_ENTWURF]) {
    const wert = readRaw(key);
    if (wert != null && da.get(key)?.v !== wert) inDatenbank(key, wert, z[key] || Date.now());
  }
  return true;
}

function inDatenbank(key, v, t) {
  if (!dbDa) return;
  const eintrag = { v, t };
  offen.set(key, eintrag);
  datenbank.schreibe(key, eintrag).then((ok) => {
    if (ok) { if (offen.get(key) === eintrag) offen.delete(key); }
    else if (memory.has(key)) beiFehler?.(key); // weder IndexedDB noch localStorage hat es genommen
  });
}

/** Seite geht in den Hintergrund: alles, was noch nicht bestätigt ist, noch einmal schreiben. */
export function nachsichern() {
  for (const [key, e] of [...offen]) inDatenbank(key, e.v, e.t);
}
/** Wird gerufen, wenn ein Wert nirgends gespeichert werden konnte. */
export function beiSpeicherfehler(fn) { beiFehler = fn; }

/** Den Browser bitten, die Daten nicht von selbst zu löschen (gegen Aufräumen bei wenig Platz). */
export async function dauerhaft() {
  try {
    if (!navigator.storage?.persist) return false;
    return (await navigator.storage.persisted?.()) || await navigator.storage.persist();
  } catch { return false; }
}

// memory enthält nur Werte, die nicht (aktuell) in localStorage stehen.
function readRaw(key) {
  if (memory.has(key)) return memory.get(key);
  const store = ls();
  if (!store) return null;
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key, value) {
  const t = letzte = Math.max(Date.now(), letzte + 1); // immer aufsteigend, auch wenn die Uhr zurückgestellt wird
  inDatenbank(key, value, t);
  const store = ls();
  if (store) {
    try {
      store.setItem(key, value);
      memory.delete(key);
      if (dbDa) merkeZeit(key, t);
      return true;
    } catch (e) {
      if (!dbDa) console.warn('[storage] Speichern fehlgeschlagen (Privatmodus oder Speicher voll?)', e && e.name);
    }
  }
  memory.set(key, value);
  if (dbDa) merkeZeit(key, 0); // die Kopie in localStorage ist veraltet
  return dbDa;
}

function readJSON(key, fallback) {
  const raw = readRaw(key);
  if (raw == null) return fallback;
  try {
    const v = JSON.parse(raw);
    return v === null || v === undefined ? fallback : v;
  } catch {
    console.warn('[storage] Kaputte Daten unter', key, '– werden ignoriert');
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    return writeRaw(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

/** Nur für Tests: In-Memory-Ersatz leeren. */
export function _resetMemoryForTests() {
  memory.clear();
}

// ---------- Helfer ----------
export function newId() {
  let r = '';
  try {
    if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
      const a = new Uint32Array(2);
      globalThis.crypto.getRandomValues(a);
      r = a[0].toString(36) + a[1].toString(36);
    }
  } catch { /* */ }
  if (!r) r = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  return 'c_' + Date.now().toString(36) + r.slice(0, 10);
}

const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
function color(v, fallback) {
  return typeof v === 'string' && HEX_RE.test(v.trim()) ? v.trim() : fallback;
}
function num(v, fallback, min = -Infinity, max = Infinity) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeSticker(s) {
  if (!s || typeof s !== 'object' || typeof s.type !== 'string' || !s.type) return null;
  return {
    type: s.type.slice(0, 40),
    u: num(s.u, 0.5, 0, 1),
    v: num(s.v, 0.5, 0, 1),
    rot: num(s.rot, 0, -100, 100),
    scale: num(s.scale, 1, 0.1, 5),
  };
}

const SHAPE_IDS = new Set(BEAD_SHAPES.map((x) => x.id));
const MATERIAL_IDS = new Set(BEAD_MATERIALS.map((x) => x.id));
const PENDANT_IDS = new Set(PENDANTS.map((x) => x.id));
const SHELL_IDS = new Set(SHELL_TYPES.map((x) => x.id));
const STYLE_IDS = new Set(LABEL_STYLES.map((x) => x.id));
const FONT_IDS = new Set(LABEL_FONTS.map((x) => x.id));
// Buchstabenperlen: Großbuchstaben (auch ÄÖÜ), Ziffern, Herz und ein paar Zeichen – LETTER_RE aus katalog.js
const IMAGE_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** Ein Zeichen für Buchstabenperlen/-anhänger (klein → groß), sonst ''. */
export function normalizeLetter(v) {
  if (typeof v !== 'string' || !v) return '';
  const ch = [...v.trim()][0] || '';
  const up = ch.toUpperCase();
  return LETTER_RE.test(up) ? up : '';
}

/** Eigenes Bild: nur kleine data-URLs (JPEG/PNG/WebP) – alles andere wird ''. */
export function normalizeImage(v) {
  if (typeof v !== 'string' || !v) return '';
  if (v.length > IMAGE_LIMITS.maxChars) return '';
  return IMAGE_RE.test(v) ? v : '';
}

/**
 * Eine Perle: alte Daten sind nur '#hex' → { c, s: 'round', m: 'glossy' }.
 * Neue Daten: { c, s, m, l? } – unbekannte Form/Material werden zu rund/glänzend.
 */
export function normalizeBead(b) {
  if (typeof b === 'string') {
    const c = color(b, null);
    return c ? { c, s: 'round', m: 'glossy' } : null;
  }
  if (!b || typeof b !== 'object') return null;
  const c = color(b.c, null);
  if (!c) return null;
  const s = SHAPE_IDS.has(b.s) ? b.s : 'round';
  const m = MATERIAL_IDS.has(b.m) ? b.m : 'glossy';
  const out = { c, s, m };
  if (s === 'letter') {
    const l = normalizeLetter(b.l);
    if (l) out.l = l; else out.s = 'round'; // Buchstabenperle ohne Buchstabe → runde Perle
  }
  return out;
}

/**
 * Füllt fehlende Felder mit Standardwerten. Verändert das Original nicht.
 * @param {object} obj
 * @returns {object} vollständiges Kassetten-Datenobjekt
 */
export function normalizeCassette(obj) {
  const o = obj && typeof obj === 'object' ? obj : {};
  const url = typeof o.url === 'string' ? o.url.trim() : '';
  const videoId = (typeof o.videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(o.videoId))
    ? o.videoId
    : parseYouTubeId(url);
  const charmIn = o.charm && typeof o.charm === 'object' ? o.charm : {};
  // Runde 2: Die Schnur startet leer – kein Auffüllen mit Standard-Perlen mehr.
  const beads = Array.isArray(charmIn.beads) ? charmIn.beads.map(normalizeBead).filter(Boolean).slice(0, MAX_BEADS) : [];
  // Alte Kassetten haben kein pendant-Feld → Herz wie bisher; neue starten mit „Keiner“.
  let pendant = 'heart';
  if ('pendant' in charmIn) pendant = PENDANT_IDS.has(charmIn.pendant) ? charmIn.pendant : 'none';
  const pendantLetter = normalizeLetter(charmIn.pendantLetter);
  // Nur bekannte Felder, mit Obergrenzen (schützt vor kaputten/manipulierten Sicherungsdateien)
  const out = {
    id: typeof o.id === 'string' && o.id ? o.id.slice(0, 64) : newId(),
    title: typeof o.title === 'string' ? o.title.slice(0, 80) : '',
    url: url.slice(0, 300),
    videoId: videoId || null,
    shellType: SHELL_IDS.has(o.shellType) ? o.shellType : 'solid',
    shellColor: color(o.shellColor, DEFAULT_SHELL_COLOR),
    labelColor: color(o.labelColor, DEFAULT_LABEL_COLOR),
    labelText: typeof o.labelText === 'string' ? o.labelText.slice(0, 40) : '',
    labelFont: FONT_IDS.has(o.labelFont) ? o.labelFont : '',
    labelStyle: STYLE_IDS.has(o.labelStyle) ? o.labelStyle : '',
    labelImage: normalizeImage(o.labelImage),
    // Foto-Etikett: '' = Schrift auf Papierstreifen, 'schrift' = Schrift direkt aufs Foto, 'foto' = nur das Foto
    labelPhoto: o.labelPhoto === 'schrift' || o.labelPhoto === 'foto' ? o.labelPhoto : '',
    // Farbe/Schrift vor der Etikett-Vorlage, damit „Standard“ sie auch später zurückbringt
    labelBasis: o.labelStyle && o.labelBasis && typeof o.labelBasis === 'object'
      ? { labelColor: color(o.labelBasis.labelColor, DEFAULT_LABEL_COLOR), labelFont: FONT_IDS.has(o.labelBasis.labelFont) ? o.labelBasis.labelFont : '' }
      : null,
    stickers: Array.isArray(o.stickers) ? o.stickers.slice(0, 30).map(normalizeSticker).filter(Boolean) : [],
    charm: { enabled: !!charmIn.enabled, beads, pendant, pendantLetter },
    createdAt: num(o.createdAt, Date.now()),
  };
  if (o.starter) out.starter = true;
  // Länge des Songs in Sekunden, sobald die App sie einmal kennt (für die 45 Minuten je Mixtape-Seite)
  const dauer = Math.round(num(o.dauer, 0, 0, 86400));
  if (dauer) out.dauer = dauer;
  // Mixtape: statt eines einzelnen Links zwei Seiten mit Songs
  const seiten = normalizeSeiten(o.seiten);
  if (seiten) {
    out.seiten = seiten;
    out.url = ''; out.videoId = null;
    delete out.dauer;
    const von = typeof o.von === 'string' ? o.von.trim().slice(0, 30) : '';
    if (von) out.von = von; // geschenkt von …
  }
  return out;
}

// ---------- Kassetten ----------
const umbenannt = new Map(); // id → { vorher, labelText } aus starter.json
/** Startkassette mit altem Text (z. B. aus einer alten Sicherung) auf die neue Beschriftung umstellen. */
export function starterUmbenennen(c) {
  const u = umbenannt.get(c.id);
  if (u && c.labelText === u.vorher) c.labelText = u.labelText;
  return c;
}

function readCassetteList() {
  const list = readJSON(KEY_CASSETTES, []);
  if (!Array.isArray(list)) return [];
  return list.filter((c) => c && typeof c === 'object').map(normalizeCassette);
}

/**
 * Lädt alle Kassetten. Startkassetten aus starter.json, deren id noch nie gesehen wurde,
 * werden hinten angefügt. Gelöschte kommen nicht wieder.
 */
export async function loadCassettes() {
  const list = readCassetteList();
  if (design.gast) return list; // Empfänger eines verschickten Mixtapes: Lisas Startkassetten gehören nur Lisa
  let starter = null;
  try {
    // Startsongs des aktiven Designs; gibt es dort keine, die allgemeine starter.json
    let res = await fetch(designPfad(design.starterDatei || 'starter.json'), { cache: 'no-cache' });
    if (!res.ok) res = await fetch('./starter.json', { cache: 'no-cache' });
    if (res && res.ok) starter = await res.json();
  } catch {
    starter = null; // offline o. ä. → einfach die gespeicherte Liste
  }
  const items = starter && Array.isArray(starter.cassettes) ? starter.cassettes : null;
  if (!items) return list;

  const seenRaw = readJSON(KEY_SEEN, []);
  const seen = new Set(Array.isArray(seenRaw) ? seenRaw.filter((x) => typeof x === 'string') : []);
  const have = new Set(list.map((c) => c.id));
  let changed = false;
  let t = Date.now();
  for (const item of items) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id) continue;
    // Beschriftung einer Startkassette nachträglich geändert (Feld "vorher" = alter Text): schon gespeicherte
    // Kassetten genau einmal umbenennen – aber nur, wenn Lisa sie nicht selbst anders beschriftet hat.
    if (typeof item.vorher === 'string' && typeof item.labelText === 'string') {
      umbenannt.set(item.id, { vorher: item.vorher, labelText: item.labelText.slice(0, 40) });
      const marke = item.id + '#' + item.labelText;
      if (!seen.has(marke)) {
        seen.add(marke);
        changed = true;
        const alt = list.find((c) => c.id === item.id);
        if (alt) starterUmbenennen(alt);
      }
    }
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    changed = true;
    if (have.has(item.id)) continue;
    const c = normalizeCassette({ ...item, starter: true, createdAt: item.createdAt ?? t++ });
    c.starter = true;
    list.push(c);
    have.add(c.id);
  }
  if (changed) {
    // Erst die Kassetten, dann „gesehen“: Passt die Sammlung nicht in den Speicher (viele Bilder), kommen die
    // Startkassetten beim nächsten Öffnen wieder, statt für immer zu fehlen.
    if (saveCassettes(list)) writeJSON(KEY_SEEN, [...seen]);
  }
  return list;
}

export function saveCassettes(list) {
  const arr = Array.isArray(list) ? list.filter((c) => c && typeof c === 'object') : [];
  return writeJSON(KEY_CASSETTES, arr);
}

// ---------- Einstellungen ----------
export function loadSettings() {
  const s = readJSON(KEY_SETTINGS, {});
  const o = s && typeof s === 'object' && !Array.isArray(s) ? { ...s } : {};
  if (LEISE && o.stand !== SETTINGS_STAND) {
    // Runde 3: Rauschen ist leiser. Alte Werte einmalig vergessen, danach gilt wieder die eigene Wahl.
    delete o.noise; delete o.grain;
    o.stand = SETTINGS_STAND;
    if (s && Object.keys(s).length) writeJSON(KEY_SETTINGS, o);
  }
  return {
    ...o,
    noise: num(o.noise, DEFAULT_SETTINGS.noise, 0, 1),
    noiseOn: typeof o.noiseOn === 'boolean' ? o.noiseOn : DEFAULT_SETTINGS.noiseOn,
    // Bildrauschen (Körnung über der ganzen App), Runde 2
    grain: num(o.grain, DEFAULT_SETTINGS.grain, 0, 1),
    grainOn: typeof o.grainOn === 'boolean' ? o.grainOn : DEFAULT_SETTINGS.grainOn,
  };
}

export function saveSettings(obj) {
  const cur = loadSettings();
  return writeJSON(KEY_SETTINGS, { ...cur, ...(obj && typeof obj === 'object' ? obj : {}) });
}

// ---------- Stapel ----------
export function loadStack() {
  const s = readJSON(KEY_STACK, []);
  return Array.isArray(s) ? s.filter((x) => typeof x === 'string' && x) : [];
}

export function saveStack(ids) {
  const arr = Array.isArray(ids) ? ids.filter((x) => typeof x === 'string' && x) : [];
  return writeJSON(KEY_STACK, arr);
}

// ---------- Rekorder: eingelegte Kassette + Bandstelle ----------
export function loadDeck() {
  const d = readJSON(KEY_DECK, null);
  if (!d || typeof d !== 'object' || typeof d.id !== 'string' || !d.id) return null;
  return { id: d.id, time: num(d.time, 0, 0, 86400), duration: num(d.duration, 0, 0, 86400), ...(d.seite === 1 ? { seite: 1 } : {}) };
}
export function saveDeck(d) {
  return writeJSON(KEY_DECK, d && d.id ? { id: d.id, time: Math.round((d.time || 0) * 10) / 10, duration: d.duration || 0, ...(d.seite === 1 ? { seite: 1 } : {}) } : null);
}

// ---------- Angefangene Kassette (Gestalten noch nicht mit „Fertig“ beendet) ----------
export function loadEntwurf() {
  const e = readJSON(KEY_ENTWURF, null);
  return e && typeof e === 'object' && e.draft && typeof e.draft === 'object' && typeof e.draft.id === 'string' ? e : null;
}
export function saveEntwurf(e) {
  if (!e && readRaw(KEY_ENTWURF) == null) return true;
  return writeJSON(KEY_ENTWURF, e || null);
}
