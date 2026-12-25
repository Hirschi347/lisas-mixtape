// Lisas Mixtape – Hauptmodul: Szene, Ansichten, Kamera, Animationen, Verdrahtung der Module.
import * as THREE from 'three';
import { createRoom } from './scene/room.js';
import { createCassette, createAddSlot, preloadCassetteAssets, etikettVorschau } from './scene/cassette.js';
import { createRecorder } from './scene/recorder.js';
import { STICKERS, STICKER_CATEGORIES, stickerDataUrl } from './stickers.js';
import * as storage from './storage.js';
import { parseYouTubeId, fetchTitle, YTPlayer } from './youtube.js';
import { sfx } from './audio.js';
import { Deck } from './deck.js';
import { tween, ease, updateTweens, wait, cancelTween, activeTweens } from './tween.js';
import { design, farben, text, ENTWICKLER_SCHALTER, DESIGN_AUSWAHL, setzeEntwicklerDesign } from './design.js';
import { MAX_BEADS, BEAD_SHAPES, BEAD_PRESETS, PENDANTS, SHELL_TYPES, CLEAR_TINTS, LABEL_FONTS, LABEL_STYLES, SHELL_EXTRA, LABEL_EXTRA, LETTER_RE } from './katalog.js';
import { bildVerkleinern, BildFehler } from './bilder.js';
import { createGrain } from './grain.js';
import { mkFarbrad } from './farbrad.js';
import { istMix, songZahl, laengeVon, hatMixLink, mixAusLink } from './mixtape.js';
import { createMixtapeUI } from './mixtape-ui.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const V3 = THREE.Vector3;

// Auswahl-Farben beim Gestalten – aus dem aktiven Design (designs/<name>/design.json)
const KASSETTEN = farben('kassetten', {
  gehaeuse: ['#ff9ec7', '#ffc8a2', '#fff3a8', '#9ff2d0', '#a8e6ff', '#c9b6ff', '#fffaf2', '#2b2238', '#ff4fa3', '#3ff0ff', '#b6ff5c', '#ff7b54'],
  etikett: ['#fff6e0', '#ffffff', '#ffe1f0', '#e3fff3', '#fff7b0', '#e6ddff'],
  perlen: ['#ff4fa3', '#ff9ec7', '#3ff0ff', '#fff36b', '#9ff2d0', '#c9b6ff', '#ffffff', '#ff7b54', '#b6ff5c', '#2b2238'],
});
// Farben des Designs + Zusatzfarben aus dem Katalog (fast gleiche Töne nur einmal)
function mitExtra(liste, extra) {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const nah = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 26; };
  return [...liste, ...extra.filter((e) => !liste.some((c) => nah(c, e.c)))];
}
const SHELL_COLORS = mitExtra(KASSETTEN.gehaeuse, SHELL_EXTRA);
const LABEL_COLORS = mitExtra(KASSETTEN.etikett, LABEL_EXTRA);

// Grunge-Designs (Lisa) haben keine Herzchen im Grundstil – nur noch als Sticker/Perle/Anhänger.
const HERZEN = design.stil?.herzen ?? (design.stil?.raum || 'emilia') !== 'grunge';
/** Entfernt ♥ aus Oberflächentexten, wenn das Design keine Herzen will. */
function herz(msg) { return HERZEN || typeof msg !== 'string' ? msg : msg.replace(/\s*♥\s*/g, ' ').replace(/\s{2,}/g, ' ').trim(); }

// Oberfläche (Knöpfe, Leisten, Dialoge) + Texte aus dem Design übernehmen
function applyDesignToPage() {
  const root = document.documentElement;
  // data-design="<id>": CSS kann pro Design feine Unterschiede machen (html[data-design="lisa"] …).
  // Emilias Werte sind die Standardwerte in style.css.
  root.dataset.design = design.id;
  const ui = farben('oberflaeche', {});
  const map = { tinte: '--ink', nacht: '--night', creme: '--cream', pink: '--pink', rosa: '--pink-soft', cyan: '--cyan', gelb: '--yellow', mint: '--mint', lavendel: '--lav', pfirsich: '--peach' };
  for (const [k, v] of Object.entries(ui)) if (map[k] && typeof v === 'string') root.style.setProperty(map[k], v);
  // Schriften der Oberfläche (design.json → "schriften": { "ui": …, "titel": … })
  const fonts = design.schriften || {};
  if (typeof fonts.ui === 'string' && fonts.ui) root.style.setProperty('--font-ui', fonts.ui);
  if (typeof fonts.titel === 'string' && fonts.titel) root.style.setProperty('--font-title', fonts.titel);
  if (!HERZEN) {
    for (const el of document.querySelectorAll('[placeholder*="♥"]')) el.placeholder = herz(el.placeholder);
  }
  const appName = text('appName', 'Lisas Mixtape');
  document.title = appName;
  const brand = document.querySelector('.brand');
  if (design.stil?.raum === 'grunge') brand.remove(); // Lisas Design: kein Logo oben links (Runde 3)
  else {
    const [m1, m2] = text('marke', ['Lisas', 'Mixtape']);
    brand.innerHTML = '<span class="brand-tape" aria-hidden="true">▭</span> <span class="m1"></span> <b></b>';
    brand.querySelector('.m1').textContent = m1 ?? '';
    brand.querySelector('b').textContent = m2 ?? '';
  }
  document.querySelector('.gift-card h1').textContent = text('geschenkTitel', appName);
  document.querySelector('#gift-text').textContent = text('geschenkText', 'Ein Geschenk für dich ♥');
  document.querySelector('#dedication').textContent = text('widmung', 'Frohe Weihnachten, Lisa! ♥');
  // Empfänger: „Zum Startbildschirm“ soll wieder im neutralen Zimmer landen (iPhone/iPad trennt den Speicher)
  if (design.gast) document.querySelector('link[rel="manifest"]').href = 'gast.webmanifest';
  if (ui.nacht) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ui.nacht);
}
applyDesignToPage();
// Bildrauschen über der ganzen App; im Grunge-Design (Lisa) etwas wärmer und minimal stärker
const GRUNGE = design.stil?.raum === 'grunge';
const grain = createGrain({ warm: GRUNGE, scanlines: GRUNGE, staerkeFaktor: Number(design.stil?.koernungFaktor) || (GRUNGE ? 1.2 : 1) });
const MAX_STICKERS = 30;
const FOV = 45;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

// ---------------------------------------------------------------------------
// Grundgerüst
// ---------------------------------------------------------------------------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const MAX_DPR = Math.min(window.devicePixelRatio || 1, 1.75);
let curDpr = MAX_DPR;
renderer.setPixelRatio(curDpr);
// Adaptive Auflösung: ruckelt das Gerät, wird die Pixeldichte schrittweise gesenkt (nie unter 1).
const perf = { acc: 0, n: 0 };
function adaptResolution(dtMs) {
  if (document.hidden) return;
  perf.acc += dtMs; perf.n++;
  if (perf.acc < 2000) return;
  const avg = perf.acc / perf.n;
  perf.acc = 0; perf.n = 0;
  if (avg > 40 && curDpr > 1) {
    curDpr = Math.max(1, +(curDpr - 0.25).toFixed(2));
    renderer.setPixelRatio(curDpr);
    const { W, H } = viewportSize();
    renderer.setSize(W, H, false);
  }
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 120);
const raycaster = new THREE.Raycaster();

const app = {
  view: 'intro',
  cassettes: [],
  objs: new Map(),      // id → Cassette
  addSlot: null,
  shelf: null,          // Ergebnis von room.shelf.build
  shelfOrder: [],       // ids im Regal (Reihenfolge)
  page: 0,              // aktuelles Regalteil (beim Wischen auch Zwischenwerte)
  pages: 1,
  perPage: 1,           // Plätze je Regalteil (alle Bretter zusammen)
  held: null,           // id der Kassette in der Hand
  inDeck: null,         // id der Kassette im Rekorder (für die 3D-Platzierung)
  locked: new Set(),    // ids, die gerade von einer Einlege-/Auswurf-Animation bewegt werden
  studio: null,         // { draft, original, isNew, obj }
  rot: { x: 0, y: 0, vx: 0, vy: 0 }, // Finger-Drehung (Hand / Gestalten)
};

let room, recorder, deck, player, mixtape;
let recorderBox = new THREE.Box3();

// Kamera-Zustand (wird getweent)
const cam = {
  cur: { pos: new V3(0, 3, 14), target: new V3(0, 2, 0), offX: 0, offY: 0 },
  goal: { pos: new V3(0, 3, 14), target: new V3(0, 2, 0), offX: 0, offY: 0 },
};

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------
let toastTimer = 0;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = herz(msg);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}
let hintTimer = 0;
function setHint(msg) {
  const el = $('#hint'), t = herz(msg) || '';
  if (GRUNGE && el.textContent === t) return;
  el.textContent = t;
  if (!GRUNGE) return;
  // Lisas Zimmer: Hinweis nach ein paar Sekunden ausblenden, sonst verdeckt er Poster und Polaroids
  el.classList.remove('weg');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.add('weg'), 7000);
}
function show(el, on = true) { (typeof el === 'string' ? $(el) : el).classList.toggle('hidden', !on); }
function byId(id) { return app.cassettes.find((c) => c.id === id) || null; }
function fmtTime(s) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}
function hash(str) { let h = 0; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function displayTitle(c) { return (c && (c.title || c.labelText)) || 'Ohne Titel'; }

// ---------------------------------------------------------------------------
// Freier Bildschirmbereich (ohne Leisten/Panels) → Kamera-Framing
// ---------------------------------------------------------------------------
function viewportSize() { return { W: canvas.clientWidth || innerWidth, H: canvas.clientHeight || innerHeight }; }

function freeRect() {
  const { W, H } = viewportSize();
  const r = { left: 0, top: 0, right: W, bottom: H, W, H };
  const tb = $('#topbar').getBoundingClientRect();
  r.top = tb.bottom + (W >= 700 ? 34 : 28);
  for (const sel of ['#deck-panel', '#studio-panel', '#hand-panel']) {
    const el = $(sel);
    if (!el || el.classList.contains('hidden') || getComputedStyle(el).display === 'none') continue;
    const b = el.getBoundingClientRect();
    if (b.width === 0) continue;
    if (b.width < W * 0.6 && b.left > W * 0.4) r.right = Math.min(r.right, b.left - 10);
    else r.bottom = Math.min(r.bottom, b.top - 8);
  }
  // Regal: unten liegt der runde Rekorder-Knopf → Platz freihalten (wie früher für die untere Leiste).
  // offsetTop statt getBoundingClientRect: unabhängig von der Einblend-Animation (transform).
  if (app.view === 'shelf') {
    const nb = $('#nav-desk');
    if (nb && nb.offsetParent) r.bottom = Math.min(r.bottom, nb.offsetTop - 8);
    const sp = $('#shelf-pages');
    if (sp && sp.offsetParent) r.bottom = Math.min(r.bottom, sp.offsetTop - 4);
  }
  if (r.bottom - r.top < 120) r.top = Math.max(0, r.bottom - 120);
  return r;
}

/** Kamera so wählen, dass eine Box (Mitte c, Breite w, Höhe h) in den freien Bereich passt. */
function frameBox(c, w, h, { pitch = 0.08, margin = 1.1, fr = freeRect() } = {}) {
  const fw = Math.max(60, fr.right - fr.left), fh = Math.max(60, fr.bottom - fr.top);
  // Pixel pro Welteinheit im Abstand d: H / (2 d tan(fov/2))
  const dWidth = (w * margin * fr.H) / (fw * 2 * TAN);
  const dHeight = (h * margin * fr.H) / (fh * 2 * TAN);
  const d = Math.max(dWidth, dHeight, 1.2);
  const dir = new V3(0, Math.sin(pitch), Math.cos(pitch));
  const cx = (fr.left + fr.right) / 2, cy = (fr.top + fr.bottom) / 2;
  return {
    pos: c.clone().addScaledVector(dir, d),
    target: c.clone(),
    offX: fr.W / 2 - cx,
    offY: fr.H / 2 - cy,
    d,
  };
}

function setCamGoal(goal, { instant = false, duration = 900 } = {}) {
  cam.goal = goal;
  if (instant) {
    cancelTween('camera');
    copyCam(cam.cur, goal);
    return Promise.resolve();
  }
  const from = { pos: cam.cur.pos.clone(), target: cam.cur.target.clone(), offX: cam.cur.offX, offY: cam.cur.offY };
  return tween({
    key: 'camera', duration, ease: ease.inOut,
    onUpdate: (k) => {
      cam.cur.pos.lerpVectors(from.pos, goal.pos, k);
      // kleiner Bogen nach hinten, damit Fahrten weicher wirken
      cam.cur.pos.z += Math.sin(k * Math.PI) * Math.min(2.5, from.pos.distanceTo(goal.pos) * 0.15);
      cam.cur.target.lerpVectors(from.target, goal.target, k);
      cam.cur.offX = from.offX + (goal.offX - from.offX) * k;
      cam.cur.offY = from.offY + (goal.offY - from.offY) * k;
    },
  });
}
function copyCam(dst, src) {
  dst.pos.copy(src.pos); dst.target.copy(src.target); dst.offX = src.offX; dst.offY = src.offY;
}

function applyCamState(c, state) {
  const { W, H } = viewportSize();
  c.aspect = W / H;
  c.position.copy(state.pos);
  c.lookAt(state.target);
  c.setViewOffset(W, H, state.offX, state.offY, W, H);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
}

// ---------------------------------------------------------------------------
// Ansichten
// ---------------------------------------------------------------------------
function shelfGoal() {
  const s = app.shelf;
  if (!s) return cam.goal;
  const fr = freeRect();
  const rowH = 0.95;
  // ein Regalteil passt immer ganz ins Bild
  return frameBox(new V3(s.centerX, s.top - s.height / 2 + 0.05, s.z), s.width, (s.rows + 0.3) * rowH, { pitch: 0.04, margin: 1.06, fr });
}

function deskGoal() {
  const portrait = isPortraitDesk();
  const box = recorderBox.clone();
  const n = deck ? deck.stack.length : 0;
  if (portrait) {
    const top = stackBase().pos.y + 0.1 + Math.max(1, n) * 0.125;
    box.max.y = Math.max(box.max.y, top);
  } else {
    const sp = stackBase().pos;
    box.expandByPoint(new V3(sp.x + 0.75, sp.y + 0.15 + Math.max(1, n) * 0.125, sp.z));
    box.expandByPoint(new V3(sp.x - 0.75, sp.y, sp.z));
  }
  const c = box.getCenter(new V3()), size = box.getSize(new V3());
  return frameBox(c, size.x, size.y, { pitch: 0.2, margin: 1.08 });
}

function studioGoal() {
  const a = room.desk.studioAnchor.getWorldPosition(new V3());
  const charm = app.studio?.draft?.charm?.enabled;
  const c = a.clone();
  if (charm) c.y -= 0.18;
  return frameBox(c, 1.25, charm ? 1.25 : 0.85, { pitch: 0.06, margin: 1.12 });
}

function setView(view, opts = {}) {
  const prev = app.view;
  if (view !== 'shelf' && view !== 'intro') armBack();
  app.view = view;
  document.body.dataset.view = view;
  document.body.classList.toggle('studio', view === 'studio');
  document.body.classList.toggle('hand', view === 'hand');
  show('#hand-panel', view === 'hand');
  show('#deck-panel', view === 'desk');
  show('#studio-panel', view === 'studio');
  updateHint();
  if (view === 'hand') return Promise.resolve(); // Kamera bleibt vor dem Regal
  const goal = view === 'shelf' ? shelfGoal() : view === 'desk' ? deskGoal() : studioGoal();
  const p = setCamGoal(goal, { instant: opts.instant, duration: opts.duration ?? (prev === view ? 400 : 950) });
  if (view === 'shelf' && prev === 'hand') layout();
  return p;
}

/** Navigation per Knopf: Regal ↔ Rekorder (benutzt die bestehende Kamerafahrt aus setView). */
function goView(v) {
  sfx.clack('key');
  if (app.view === 'hand') { app.held = null; layout(); }
  if (app.view === v) return;
  setView(v);
}

function updateHint() {
  const v = app.view;
  if (v === 'shelf') setHint(app.pages > 1 ? 'Tippe eine Kassette an · zur Seite wischen für mehr' : 'Tippe eine Kassette an – oder das ＋ für eine neue');
  else if (v === 'hand') setHint('Mit dem Finger drehen ↻');
  else if (v === 'desk') setHint(app.inDeck ? '' : 'Keine Kassette drin – hol eine aus dem Regal');
  else if (v === 'studio') {
    const tab = $('.tab.active')?.dataset.tab;
    if (tab !== 'sticker') setHint('Mit dem Finger drehen ↻');
    else if (stickerMode.mode === 'edit') setHint(stickerMode.sel >= 0 ? 'Drehen & Größe mit den Reglern' : 'Tippe auf einen aufgeklebten Sticker');
    else setHint(app.studio?.draft.stickers.length ? 'Tippen klebt · 2 Finger drehen + Größe' : 'Sticker wählen, dann auf die Kassette tippen');
  } else setHint('');
}

function isPortraitDesk() {
  const { W, H } = viewportSize();
  return W / H < 0.9;
}

// ---------------------------------------------------------------------------
// Platzierung (wo gehört jede Kassette hin?)
// ---------------------------------------------------------------------------
function columnsFor() {
  const { W, H } = viewportSize();
  const a = W / H;
  return a < 0.62 ? 3 : a < 0.9 ? 4 : a < 1.25 ? 5 : 6;
}

function stackBase() {
  if (isPortraitDesk()) {
    const p = (recorder.topAnchor || recorder.group).getWorldPosition(new V3());
    if (!recorder.topAnchor) p.y = recorderBox.max.y;
    return { pos: p };
  }
  return { pos: room.desk.stackAnchor.getWorldPosition(new V3()) };
}

const _flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
function stackTransform(i, id) {
  const base = stackBase().pos;
  const yaw = ((hash(id) % 100) / 100) * 0.3 - 0.15;
  const q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw).multiply(_flat);
  return { pos: base.clone().add(new V3(0, 0.065 + i * 0.125, 0)), quat: q, scale: 1 };
}

const HALB = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI);
/** Bandstand zeigen. Umgedreht liegen die Wickel spiegelverkehrt. */
function zeigeBand(obj, p) { obj.setProgress(deck?.seite === 1 ? 1 - p : p); }
function slotTransform() {
  const pos = recorder.slot.getWorldPosition(new V3());
  const quat = recorder.slot.getWorldQuaternion(new THREE.Quaternion());
  const scale = recorder.slot.getWorldScale(new V3()).x;
  if (deck?.seite === 1) quat.multiply(HALB); // Mixtape: Seite B liegt vorn
  return { pos, quat, scale };
}

// ---------- Regalteile: dazwischen wird geblättert ----------
/** Bretter je Regalteil: im Querformat zwei, im Hochformat so viele, wie untereinander auf den Bildschirm passen. */
function bretterFor(columns) {
  const { W, H } = viewportSize();
  if (W / H >= 0.9) return 2;
  const ratio = (H - 170) / Math.max(1, W); // ohne Kopfzeile und Rekorder-Knopf
  return THREE.MathUtils.clamp(Math.floor((ratio * (columns * 1.2 + 0.5)) / 0.95) - 1, 2, 5);
}
function regalMitte() { const s = app.shelf; return new V3(s.centerX, s.top - s.height / 2, s.z); }
/** Lage eines Regalteils, das d Seiten von der aktuellen entfernt ist: Versatz x und Größe k. */
function teilLage(d) {
  const a = Math.min(1, Math.abs(d));
  const { W, H } = viewportSize();
  const quer = W / H >= 0.9; // im Querformat sieht man neben dem Regal ins Zimmer → dort schrumpft das Teil beim Gehen
  const k = a >= 0.999 ? 0.01 : quer ? Math.max(0.01, 1 - Math.pow(a, 1.6)) : 1;
  return { x: Math.sign(d) * a * (app.shelf.width + 0.5), k };
}
function shelfTransform(i) {
  const l = teilLage(Math.floor(i / app.perPage) - app.page), m = regalMitte();
  const pos = app.shelf.slots[i % app.perPage].clone().sub(m).multiplyScalar(l.k).add(m);
  pos.x += l.x;
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(app.shelf.slotRotationX || 0, 0, 0));
  return { pos, quat, scale: l.k };
}
/** Die (höchstens zwei) sichtbaren Regalteile und die Plus-Kassette hinstellen. */
function stelleRegal() {
  const nah = Math.round(app.page), rest = nah - app.page;
  const nachbar = Math.abs(rest) < 0.001 ? null : teilLage(nah + (rest > 0 ? -1 : 1) - app.page);
  room.shelf.teile(teilLage(rest), nachbar, regalMitte());
  const t = shelfTransform(app.shelfOrder.length);
  app.addSlot.position.copy(t.pos); app.addSlot.quaternion.copy(t.quat); app.addSlot.scale.setScalar(t.scale);
  zeigePunkte();
}
function zuSeite(p) {
  app.page = THREE.MathUtils.clamp(p, 0, app.pages - 1);
  stelleRegal();
  app.shelfOrder.forEach((id, i) => {
    if (id === app.held || app.locked.has(id)) return;
    const o = app.objs.get(id);
    if (o) place(o, shelfTransform(i), false);
  });
}
function blaettern(ziel) {
  ziel = THREE.MathUtils.clamp(Math.round(ziel), 0, app.pages - 1);
  const von = app.page;
  if (Math.abs(ziel - von) < 0.001) { cancelTween('regal'); zuSeite(ziel); return Promise.resolve(true); }
  return tween({ key: 'regal', duration: 420, ease: ease.out, onUpdate: (k) => zuSeite(von + (ziel - von) * k) });
}
/** Zur Seite mit dieser Kassette springen (z. B. nach dem Gestalten einer neuen). */
function seiteMit(id) {
  rebuildShelf();
  const i = app.shelfOrder.indexOf(id);
  if (i >= 0) { cancelTween('regal'); app.page = Math.floor(i / app.perPage); }
}
function zeigePunkte() {
  const nav = $('#shelf-pages'), box = $('#page-dots'), jetzt = Math.round(app.page);
  show(nav, app.pages > 1);
  if (box.childElementCount !== app.pages) {
    box.textContent = '';
    for (let i = 0; i < app.pages; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'page-dot';
      b.setAttribute('aria-label', `Regalteil ${i + 1} von ${app.pages}`);
      b.addEventListener('click', () => { sfx.clack('key'); blaettern(i); });
      box.appendChild(b);
    }
  }
  [...box.children].forEach((b, i) => { if (i === jetzt) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  nav.querySelector('[data-dir="-1"]').disabled = jetzt === 0;
  nav.querySelector('[data-dir="1"]').disabled = jetzt === app.pages - 1;
}
/** Nur zeichnen, was man sehen kann: Kassetten auf anderen Regalteilen bleiben unsichtbar. */
function sichtbarkeit() {
  for (const o of app.objs.values()) o.group.visible = true;
  app.shelfOrder.forEach((id, i) => {
    const o = app.objs.get(id);
    if (o) o.group.visible = Math.abs(Math.floor(i / app.perPage) - app.page) < 0.999 || flyingIds.has(id) || id === app.held || app.locked.has(id);
  });
  app.addSlot.visible = Math.abs(Math.floor(app.shelfOrder.length / app.perPage) - app.page) < 0.999;
  // Unsichtbare trotzdem auf die Grafikkarte laden (eine pro Bild): gibt ihre großen Zeichenflächen frei
  // (iPhone/iPad haben dafür wenig Platz) und beim Blättern ruckelt nichts.
  for (const o of app.objs.values()) if (!o.group.visible && o.hochladen(renderer)) break;
}

function handTransform() {
  const hc = camera.clone();
  const goal = cam.goal;
  applyCamState(hc, goal);
  const fr = freeRect();
  const fw = fr.right - fr.left, fh = fr.bottom - fr.top;
  const cx = (fr.left + fr.right) / 2, cy = (fr.top + fr.bottom) / 2;
  // Abstand so, dass die Kassette ~70 % der freien Breite füllt
  const d = Math.max(1.1, (1.0 / 0.7) * fr.H / (2 * TAN * Math.min(fw, fh * 1.6)));
  const ndc = new THREE.Vector2((cx / fr.W) * 2 - 1, -(cy / fr.H) * 2 + 1);
  raycaster.setFromCamera(ndc, hc);
  const pos = raycaster.ray.at(d, new V3());
  return { pos, quat: hc.quaternion.clone(), scale: 1 };
}

function studioTransform() {
  const pos = room.desk.studioAnchor.getWorldPosition(new V3());
  return { pos, quat: new THREE.Quaternion(), scale: 1 };
}

function rebuildShelf() {
  const order = app.cassettes
    .map((c) => c.id)
    .filter((id) => id !== app.inDeck && !(deck && deck.stack.includes(id)) && id !== app.studio?.draft?.id);
  // Kassette in der Hand behält ihren Platz im Regal
  app.shelfOrder = order;
  const columns = columnsFor(), per = columns * bretterFor(columns);
  if (!app.shelf || app.columns !== columns || app.perPage !== per) {
    const erste = Math.round(app.page) * app.perPage; // beim Drehen des Geräts dieselben Kassetten zeigen
    app.shelf = room.shelf.build(per, columns);
    app.columns = columns; app.perPage = per;
    app.page = Math.floor(erste / per);
  }
  app.pages = Math.ceil((order.length + 1) / per); // +1 = Plus-Kassette, immer ganz am Ende
  app.page = THREE.MathUtils.clamp(app.page, 0, app.pages - 1);
}

/** Alle Kassetten an ihren Platz bringen (animiert oder sofort). */
function layout({ animate = true } = {}) {
  if (!room) return;
  const prevPages = app.pages;
  const prevCols = app.columns, prevPer = app.perPage;
  rebuildShelf();
  const shelfChanged = (prevPages > 1) !== (app.pages > 1) || prevCols !== app.columns || prevPer !== app.perPage;

  app.shelfOrder.forEach((id, i) => {
    if (id === app.held || app.locked.has(id)) return;
    const obj = app.objs.get(id);
    if (obj) place(obj, shelfTransform(i), animate);
  });
  stelleRegal();

  if (deck) {
    deck.stack.forEach((id, i) => {
      if (app.locked.has(id) || id === app.held) return;
      const obj = app.objs.get(id);
      if (obj) place(obj, stackTransform(i, id), animate);
    });
  }
  if (app.inDeck && !app.locked.has(app.inDeck)) {
    const obj = app.objs.get(app.inDeck);
    if (obj) place(obj, slotTransform(), animate);
  }
  if (app.held) {
    const obj = app.objs.get(app.held);
    if (obj) place(obj, handTransform(), animate, { arc: 0.2 });
  }
  if (shelfChanged && app.view === 'shelf') setCamGoal(shelfGoal(), { duration: 500 });
  if (app.view === 'desk') setCamGoal(deskGoal(), { duration: 500 });
}

const _tmpQ = new THREE.Quaternion();
function place(obj, t, animate, { arc = 0.35, duration = 750 } = {}) {
  const g = obj.group;
  const same = g.position.distanceTo(t.pos) < 1e-3 && g.quaternion.angleTo(t.quat) < 1e-3;
  if (same) return Promise.resolve(true);
  if (!animate) {
    cancelTween('fly-' + obj.data.id);
    flyingIds.delete(obj.data.id);
    g.position.copy(t.pos); g.quaternion.copy(t.quat); g.scale.setScalar(t.scale ?? 1);
    return Promise.resolve(true);
  }
  return flyTo(obj, t.pos, t.quat, { arc, duration, scale: t.scale ?? 1 });
}

let flyToken = 0;
const flyingIds = new Set();
function flyTo(obj, pos, quat, { duration = 750, arc = 0.35, scale = 1, easing = ease.inOut } = {}) {
  const g = obj.group;
  const p0 = g.position.clone(), q0 = g.quaternion.clone(), s0 = g.scale.x;
  const tok = ++flyToken;
  g.userData.flyToken = tok;
  flyingIds.add(obj.data.id);
  const dist = p0.distanceTo(pos);
  const a = arc * Math.min(1, dist / 2);
  const done = (r) => { if (g.userData.flyToken === tok) flyingIds.delete(obj.data.id); return r; };
  return tween({
    key: 'fly-' + obj.data.id, duration, ease: easing,
    onUpdate: (k) => {
      g.position.lerpVectors(p0, pos, k);
      const s = Math.sin(k * Math.PI);
      g.position.y += s * a;
      g.position.z += s * a * 1.2;
      g.quaternion.slerpQuaternions(q0, quat, k);
      g.scale.setScalar(s0 + (scale - s0) * k);
    },
  }).then(done);
}

// ---------------------------------------------------------------------------
// Kassetten-Objekte
// ---------------------------------------------------------------------------
function ensureObj(data) {
  let obj = app.objs.get(data.id);
  if (!obj) {
    obj = createCassette(data);
    app.objs.set(data.id, obj);
    scene.add(obj.group);
  }
  return obj;
}

function removeObj(id) {
  const obj = app.objs.get(id);
  if (!obj) return;
  scene.remove(obj.group);
  obj.dispose?.();
  app.objs.delete(id);
}

function pickables() {
  const list = [];
  if (app.view === 'shelf') {
    for (const id of app.shelfOrder) {
      const o = app.objs.get(id);
      if (o && o.group.visible) list.push(...o.getPickMeshes());
    }
    if (app.addSlot.visible) app.addSlot.traverse((m) => { if (m.isMesh && m.userData.isAddSlot) list.push(m); });
  } else if (app.view === 'desk') {
    list.push(...Object.values(recorder.keys));
    for (const id of deck.stack) { const o = app.objs.get(id); if (o) list.push(...o.getPickMeshes()); }
  }
  return list;
}

// ---------------------------------------------------------------------------
// Rekorder-Animationen (vom Deck aufgerufen)
// ---------------------------------------------------------------------------
function doorTo(t, duration = 260) {
  const from = app.door ?? 0;
  return tween({
    key: 'door', duration, ease: ease.out,
    onUpdate: (k) => { app.door = from + (t - from) * k; recorder.setDoor(app.door); },
  });
}

async function animInsert(data) {
  const obj = ensureObj(data);
  app.locked.add(data.id);
  // Nur wenn Lisa die Kassette selbst „In den Rekorder“ legt, fährt die Kamera zum Rekorder.
  // Der automatische Wechsler lässt sie in Ruhe weiterbasteln.
  if (app.held === data.id) {
    app.held = null;
    if (app.view === 'hand') setView('desk');
  }
  app.inDeck = data.id;
  try {
    const slot = slotTransform();
    const front = slot.pos.clone().add(new V3(0, 0.35, 1.1));
    await Promise.all([doorTo(1, 300), flyTo(obj, front, slot.quat, { duration: 750, arc: 0.6 })]);
    await flyTo(obj, slot.pos, slot.quat, { duration: 260, arc: 0, easing: ease.out, scale: slot.scale });
    await doorTo(0, 200);
  } finally {
    app.locked.delete(data.id);
    obj.setProgress(0);
    updateHint();
    layout();
  }
}

/** Mixtape umdrehen: Klappe auf, Kassette raus, wenden, wieder rein. */
async function animUmdrehen(data, gedreht) {
  const obj = ensureObj(data);
  app.locked.add(data.id);
  try {
    let slot = slotTransform();
    const vorn = slot.pos.clone().add(new V3(0, 0.3, 1.1));
    await doorTo(1, 220);
    await flyTo(obj, vorn, slot.quat, { duration: 340, arc: 0.1, easing: ease.out });
    gedreht();
    zeigeBand(obj, 0);
    slot = slotTransform();
    await flyTo(obj, vorn, slot.quat, { duration: 480, arc: 0.15 });
    await flyTo(obj, slot.pos, slot.quat, { duration: 280, arc: 0, easing: ease.out, scale: slot.scale });
    await doorTo(0, 200);
  } finally {
    app.locked.delete(data.id);
    layout();
  }
}

async function animEject(data, { instant = false } = {}) {
  const obj = app.objs.get(data.id);
  if (!obj || instant) { app.inDeck = null; recorder.setDoor(0); app.door = 0; updateHint(); return; }
  app.locked.add(data.id);
  try {
    const slot = slotTransform();
    await doorTo(1, 220);
    const out = slot.pos.clone().add(new V3(0, -0.05, 1.0));
    await flyTo(obj, out, slot.quat, { duration: 360, arc: 0.1, easing: ease.back });
  } finally {
    app.inDeck = null;
    app.locked.delete(data.id);
    doorTo(0, 260);
    obj.setProgress(0);
    layout();
    updateHint();
  }
  await wait(350);
}

// ---------------------------------------------------------------------------
// Regal: Kassette in die Hand nehmen
// ---------------------------------------------------------------------------
function pickUp(id) {
  const data = byId(id);
  if (!data) return;
  if (app.held && app.held !== id) putBack();
  app.held = id;
  app.rot = { x: 0, y: 0, vx: 0, vy: 0.9 };
  $('#hand-title').textContent = displayTitle(data);
  const mix = istMix(data);
  show('#hand-mix', mix);
  show('#hand-share', mix);
  if (mix) {
    $('#hand-von').textContent = data.von ? `von ${data.von}` : '';
    mixtape.songliste($('#hand-songs'), data);
    $('#hand-songs').scrollTop = 0;
  }
  setView('hand');
  const obj = app.objs.get(id);
  sfx.clack('key');
  place(obj, handTransform(), true, { arc: 0.25, duration: 600 });
}

function putBack() {
  app.held = null;
  setView('shelf');
  layout();
}

// ---------------------------------------------------------------------------
// Neue Kassette
// ---------------------------------------------------------------------------
let newTitleReq = 0;
let newTitlePromise = null;
function openNewDialog(zurueck = false) {
  if (zurueck !== true) mixtape.vergiss(); // nur der Wechsel „Playlist → Normal“ behält die Auswahl
  sfx.clack('key');
  $('#new-url').value = '';
  $('#new-title').value = '';
  newTitlePromise = null;
  setStatus('');
  show('#dlg-new');
  armBack();
  setTimeout(() => $('#new-url').focus(), 50);
}
function setStatus(msg, cls = '') {
  const s = $('#new-status');
  s.textContent = msg;
  s.className = 'status ' + cls;
}
async function onNewUrlInput() {
  const raw = $('#new-url').value.trim();
  if (!raw) { setStatus(''); return; }
  if (hatMixLink(raw)) { newTitleReq++; setStatus('Das ist ein verschicktes Mixtape ✓ – tippe auf „Weiter“', 'ok'); return; }
  const id = parseYouTubeId(raw);
  if (!id) { setStatus('Das sieht nicht nach einem YouTube-Link aus', 'err'); return; }
  setStatus('Link erkannt ✓ – hole den Titel …', 'ok');
  const req = ++newTitleReq;
  newTitlePromise = fetchTitle(id);
  const title = await newTitlePromise;
  if (req !== newTitleReq) return;
  if (title) {
    if (!$('#new-title').value.trim() || $('#new-title').dataset.auto === '1') {
      $('#new-title').value = title;
      $('#new-title').dataset.auto = '1';
    }
    setStatus('Link erkannt ✓', 'ok');
  } else {
    setStatus('Link erkannt ✓ – Titel bitte selbst eintippen', 'ok');
  }
}

let creating = false;
let urlTimer = 0;
async function createFromDialog() {
  if (creating) return;
  const url = $('#new-url').value.trim();
  if (hatMixLink(url)) {
    creating = true;
    const ok = await nimmMixtape(url).finally(() => { creating = false; });
    if (ok) show('#dlg-new', false);
    else setStatus('Der Mixtape-Link ist nicht vollständig – kopier ihn nochmal ganz', 'err');
    return;
  }
  const videoId = parseYouTubeId(url);
  if (!videoId) { setStatus('Bitte einen YouTube-Link einfügen (z. B. https://youtu.be/…)', 'err'); $('#new-url').focus(); return; }
  if (!$('#new-title').value.trim()) {
    // zu schnell auf „Gestalten“ getippt: Titel kurz abwarten
    creating = true;
    setStatus('Hole den Titel …', 'ok');
    clearTimeout(urlTimer);
    if (!newTitlePromise) onNewUrlInput();
    const t = await Promise.race([newTitlePromise || Promise.resolve(null), wait(2500).then(() => null)]);
    creating = false;
    if (t && !$('#new-title').value.trim()) $('#new-title').value = t;
  }
  const title = $('#new-title').value.trim() || 'Mein Song';
  show('#dlg-new', false);
  openStudio(leereKassette({ title, url, videoId }), true);
}

/** Frische Kassette zum Gestalten. */
function leereKassette(inhalt) {
  return storage.normalizeCassette({
    id: storage.newId(),
    ...inhalt,
    shellColor: KASSETTEN.gehaeuse[Math.floor(Math.random() * Math.min(6, KASSETTEN.gehaeuse.length))],
    labelColor: KASSETTEN.etikett[0],
    labelText: '',
    stickers: [],
    shellType: 'solid',
    labelFont: '',
    labelImage: '',
    labelPhoto: '',
    labelStyle: '',
    // Runde 2: die Schnur startet leer – Lisa fädelt selbst auf
    charm: { enabled: false, beads: [], pendant: 'none', pendantLetter: '' },
    createdAt: Date.now(),
  });
}

// ---------------------------------------------------------------------------
// Mixtape: neu aufnehmen, geschenkt bekommen
// ---------------------------------------------------------------------------
function neuesMixtape() {
  sfx.clack('key');
  show('#dlg-new', false);
  mixtape.aufnehmen(null, (seiten) => openStudio(leereKassette({ title: 'Mixtape', seiten }), true), () => openNewDialog(true));
  armBack();
}

/** Länge eines Songs an seiner Kassette merken, damit sie nur einmal gemessen werden muss. */
function merkeDauer(id, dauer) {
  const c = byId(id);
  const d = Math.round(dauer);
  if (!c || istMix(c) || !(d > 0) || c.dauer) return;
  c.dauer = d;
  storage.saveCassettes(app.cassettes);
}

/**
 * Verschicktes Mixtape aus einem Link ins Regal stellen und in die Hand nehmen.
 * @returns {Promise<boolean>} false = Link kaputt
 */
async function nimmMixtape(link, { zeigen = true } = {}) {
  const m = await mixAusLink(link);
  if (!m) return false;
  let data = byId(m.data.id) || byId(m.original);
  const neu = !data;
  if (neu) {
    data = storage.normalizeCassette(m.data);
    app.cassettes.push(data);
    if (storage.saveCassettes(app.cassettes) === false) toast('Speicher voll – das Mixtape bleibt nur bis zum Schließen der App 😕', 5000);
    ensureObj(data);
    layout({ animate: false });
  }
  const frei = app.view !== 'studio' && data.id !== app.inDeck && !deck.stack.includes(data.id);
  if (zeigen && frei) {
    if (app.view !== 'shelf') await setView('shelf');
    seiteMit(data.id);
    layout({ animate: false });
    pickUp(data.id);
  }
  if (neu) toast(data.von ? `Ein Mixtape von ${data.von} – steht jetzt in deinem Regal ♥` : 'Neues Mixtape – steht jetzt in deinem Regal ♥', 3500);
  else toast('Dieses Mixtape hast du schon', 3000);
  return true;
}

/** Mixtape-Daten aus der Adresszeile nehmen, sonst käme die Kassette bei jedem Neuladen wieder. */
function leereAdresse() {
  const url = new URL(location.href);
  url.hash = '';
  if (design.gast) url.searchParams.set('gast', '1');
  try { history.replaceState(history.state, '', url.href.replace(/#$/, '')); } catch { /* egal */ }
}

// ---------------------------------------------------------------------------
// Gestalten
// ---------------------------------------------------------------------------
// Sticker: mode 'place' = Tippen klebt, 'edit' = Tippen wählt einen aufgeklebten Sticker aus
const stickerMode = { type: null, size: 1, mode: 'place', cat: null, sel: -1 };
// Perlen: Form für die nächsten Perlen + zuletzt gewählte Farbe/Material (für Buchstabenperlen)
const beadMode = { shape: 'round', c: null, m: null };
const STICKER_BY_TYPE = new Map(STICKERS.map((s) => [s.type, s]));
let studioUpdateQueued = false;

// Angefangene Kassette sofort mitspeichern: Wird die App mittendrin beendet, geht es beim nächsten Öffnen weiter.
let entwurfUhr = 0;
function sichereEntwurf(sofort = false) {
  clearTimeout(entwurfUhr);
  const st = app.studio;
  if (!st) return;
  if (!sofort) { entwurfUhr = setTimeout(sichereEntwurf, 120, true); return; } // beim Ziehen nicht bei jedem Pixel
  storage.saveEntwurf({ isNew: st.isNew, draft: st.draft, url: $('#edit-url').value, titel: $('#edit-title').value });
}
function verwerfeEntwurf() { clearTimeout(entwurfUhr); storage.saveEntwurf(null); }

/** Beim Start: war beim letzten Mal eine Kassette in Arbeit? Dann dort weitermachen. */
function setzeEntwurfFort() {
  const e = storage.loadEntwurf();
  if (!e) return false;
  const alt = byId(e.draft.id);
  if (!e.isNew && !alt) { verwerfeEntwurf(); return false; }
  const draft = storage.normalizeCassette(e.draft);
  if (alt && deck.current?.id === draft.id) { verwerfeEntwurf(); return false; }
  openStudio(alt || draft, !alt, draft);
  if (typeof e.url === 'string') $('#edit-url').value = e.url;
  if (typeof e.titel === 'string') $('#edit-title').value = e.titel;
  queueStudioUpdate();
  toast('Weiter geht’s – deine angefangene Kassette ist noch da ♥', 3500);
  return true;
}

function openStudio(data, isNew, fortsetzung = null) {
  const draft = clone(fortsetzung || data);
  normalizeDraft(draft, isNew && !fortsetzung);
  let obj;
  if (isNew) {
    obj = ensureObj(draft);
    const t = shelfTransform(app.shelfOrder.length); // startet an der Plus-Kassette
    obj.group.position.copy(t.pos); obj.group.quaternion.copy(t.quat);
  } else {
    obj = app.objs.get(data.id);
  }
  app.held = null;
  zuletztSticker = -1; geste = null;
  app.studio = { draft, original: clone(data), isNew, obj, lastSolid: null, lastClear: null };
  app.rot = { x: 0.15, y: -0.5, vx: 0, vy: 0.6 };
  stickerMode.sel = -1;
  beadMode.shape = 'round';
  fillStudioUI();
  setStickerMode('place');
  selectTab('color');
  setView('studio');
  layout();
  sichereEntwurf(true);
  app.locked.add(draft.id);
  flyTo(obj, studioTransform().pos, studioQuat(), { duration: 900, arc: 0.8 }).then(() => app.locked.delete(draft.id));
}

/** Entwurf vervollständigen (alte Kassetten / alte Speicherstände haben die Runde-2-Felder noch nicht). */
function normalizeDraft(d, isNew) {
  if (d.shellType !== 'clear') d.shellType = 'solid';
  if (typeof d.labelFont !== 'string') d.labelFont = '';
  if (typeof d.labelImage !== 'string') d.labelImage = '';
  if (typeof d.labelPhoto !== 'string') d.labelPhoto = '';
  if (!LABEL_STYLES.some((x) => x.id === d.labelStyle)) d.labelStyle = '';
  if (!Array.isArray(d.stickers)) d.stickers = [];
  const ch = d.charm && typeof d.charm === 'object' ? d.charm : (d.charm = {});
  ch.enabled = !!ch.enabled;
  ch.beads = Array.isArray(ch.beads) ? ch.beads.map(beadObj).filter(Boolean).slice(0, MAX_BEADS) : [];
  if (isNew) { ch.beads = []; ch.enabled = false; }
  if (!PENDANTS.some((p) => p.id === ch.pendant)) ch.pendant = isNew ? 'none' : 'heart';
  if (typeof ch.pendantLetter !== 'string') ch.pendantLetter = '';
}

/** Perle als Objekt {c, s, m, l?} – alte Kassetten speichern nur die Farbe als String. */
function beadObj(b) {
  if (typeof b === 'string') return { c: b, s: 'round', m: 'glossy' };
  if (!b || typeof b !== 'object' || typeof b.c !== 'string') return null;
  const o = { c: b.c, s: b.s || 'round', m: b.m || 'glossy' };
  if (o.s === 'letter') o.l = String(b.l || '?').slice(0, 1);
  return o;
}

function studioQuat() {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(app.rot.x, app.rot.y, 0, 'YXZ'));
}

function queueStudioUpdate() {
  sichereEntwurf();
  if (studioUpdateQueued) return;
  studioUpdateQueued = true;
  requestAnimationFrame(async () => {
    studioUpdateQueued = false;
    const st = app.studio;
    if (!st) return;
    await st.obj.update(clone(st.draft));
    if (app.studio === st && stickerMode.sel >= 0) st.obj.highlightSticker?.(stickerMode.sel);
  });
}

/** Farbfelder bauen. sel = aktuell gewählte Farbe. */
function mkSwatches(wrap, colors, sel, onPick, { round = false, keepSel = true, label = (c) => 'Farbe ' + (c.name || c), cls = '', rad = false } = {}) {
  wrap.innerHTML = '';
  for (const item of colors) {
    const c = typeof item === 'string' ? item : item.c;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch' + (round ? ' round' : '') + (cls ? ' ' + cls : '') + (c.toLowerCase() === (sel || '').toLowerCase() ? ' sel' : '');
    b.style.setProperty('--c', c);
    b.style.background = cls ? '' : c;
    b.setAttribute('aria-label', label(item));
    if (typeof item === 'object' && item.name) b.title = item.name;
    b.dataset.color = c;
    b.addEventListener('click', () => {
      onPick(item);
      if (keepSel) wrap.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('sel', x === b));
      if (rad) wrap.querySelector('.farbrad')?.setzeFarbe(c);
    });
    wrap.appendChild(b);
  }
  if (rad) mkFarbrad(wrap, sel, onPick);
}

function fillStudioUI() {
  const d = app.studio.draft;
  renderShellUI();
  renderLabelColors();
  $('#label-text').value = d.labelText || '';
  $('#edit-title').value = d.title || '';
  $('#edit-url').value = d.url || '';
  const mix = istMix(d);
  show('#edit-url-field', !mix);
  show('#edit-mix', mix);
  $('#edit-title-label').textContent = mix ? 'Name des Mixtapes' : 'Songtitel';
  renderFonts();
  renderImages();
  $('#charm-on').checked = !!d.charm.enabled;
  $('#bead-letters').value = '';
  renderBeadShapes();
  renderBeadPresets();
  renderBeads();
  renderPendants();
  renderStickerCats();
  if (!stickerMode.type || !STICKER_BY_TYPE.has(stickerMode.type)) stickerMode.type = stickerCats()[0].types.find((t) => STICKER_BY_TYPE.has(t));
  renderStickerGrid();
}

const farbeVon = (item) => (typeof item === 'string' ? item : item.c);
function renderLabelColors() {
  const d = app.studio.draft;
  mkSwatches($('#label-swatches'), LABEL_COLORS, d.labelColor, (item, live) => {
    d.labelColor = farbeVon(item);
    if (!live) sfx.clack('key');
    queueStudioUpdate();
  }, { rad: true });
}

// ---------- Gehäuse ----------
function renderShellUI() {
  const st = app.studio, d = st.draft;
  const seg = $('#shell-type');
  if (!seg.childElementCount) {
    for (const t of SHELL_TYPES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.type = t.id;
      b.textContent = t.name;
      b.addEventListener('click', () => setShellType(t.id));
      seg.appendChild(b);
    }
  }
  const clear = d.shellType === 'clear';
  seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === d.shellType)));
  $('#shell-label').textContent = clear ? 'Tönung' : 'Farbe';
  const pick = (item, live) => { d.shellColor = farbeVon(item); if (!live) sfx.clack('key'); queueStudioUpdate(); };
  if (clear) mkSwatches($('#shell-swatches'), CLEAR_TINTS, d.shellColor, pick, { cls: 'clear', label: (t) => 'Tönung ' + t.name, rad: true });
  else mkSwatches($('#shell-swatches'), SHELL_COLORS, d.shellColor, pick, { rad: true });
}

function setShellType(type) {
  const st = app.studio;
  if (!st) return;
  const d = st.draft;
  sfx.clack('key');
  if (d.shellType === type) return;
  if (d.shellType === 'clear') st.lastClear = d.shellColor; else st.lastSolid = d.shellColor;
  d.shellType = type;
  if (type === 'clear') {
    d.shellColor = st.lastClear || CLEAR_TINTS[0].c;
  } else {
    d.shellColor = st.lastSolid || (st.original.shellType !== 'clear' && st.original.shellColor ? st.original.shellColor : KASSETTEN.gehaeuse[0]);
  }
  renderShellUI();
  queueStudioUpdate();
}

// ---------- Etikett: Schrift + Bilder ----------
function labelFontCss(id) {
  const f = LABEL_FONTS.find((x) => x.id === id) || LABEL_FONTS.find((x) => x.id === design.stil?.etikettSchrift) || LABEL_FONTS[0];
  return f.css;
}

/** Etikett-Vorlagen mit echten Vorschaubildern (erst beim Öffnen des Etikett-Tabs gebaut). */
function renderLabelStyles() {
  const d = app.studio?.draft;
  const wrap = $('#label-styles');
  if (!d) return;
  if (!wrap.childElementCount) {
    for (const st of LABEL_STYLES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'style-btn';
      b.dataset.style = st.id;
      const name = document.createElement('span');
      name.textContent = st.name;
      b.append(etikettVorschau({ id: 'v' + st.id, shellType: 'solid', shellColor: '#4a4a50', labelStyle: st.id,
        labelColor: st.farbe || KASSETTEN.etikett[0], labelFont: st.schrift || '', labelText: 'Mixtape', title: '' }), name);
      b.addEventListener('click', () => setLabelStyle(st));
      wrap.appendChild(b);
    }
  }
  wrap.querySelectorAll('.style-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === (d.labelStyle || ''))));
}

function setLabelStyle(style) {
  const st = app.studio, d = st?.draft;
  if (!d) return;
  sfx.clack('key');
  // eigene Farbe/Schrift des normalen Etiketts merken, damit „Standard“ sie zurückbringt
  if (!d.labelStyle) d.labelBasis = { labelColor: d.labelColor, labelFont: d.labelFont };
  d.labelStyle = style.id;
  if (style.id) { d.labelColor = style.farbe; d.labelFont = style.schrift; }
  else { Object.assign(d, d.labelBasis || { labelColor: KASSETTEN.etikett[0], labelFont: '' }); d.labelBasis = null; }
  renderLabelStyles();
  renderLabelColors();
  renderFonts();
  queueStudioUpdate();
}

function renderFonts() {
  const d = app.studio.draft;
  const wrap = $('#label-fonts');
  if (!wrap.childElementCount) {
    const std = LABEL_FONTS.find((x) => x.id === design.stil?.etikettSchrift) || LABEL_FONTS[0];
    const opts = [{ id: '', name: 'Standard', css: std.css }, ...LABEL_FONTS];
    for (const f of opts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'font-btn';
      b.dataset.font = f.id;
      b.setAttribute('aria-label', 'Schrift ' + f.name);
      b.innerHTML = '<span class="font-prev"></span><span class="font-name"></span>';
      b.querySelector('.font-prev').textContent = 'Mixtape';
      b.querySelector('.font-prev').style.fontFamily = f.css;
      b.querySelector('.font-name').textContent = f.name;
      b.addEventListener('click', () => {
        const dd = app.studio?.draft;
        if (!dd) return;
        dd.labelFont = f.id;
        sfx.clack('key');
        renderFonts();
        // Schrift erst laden, dann neu zeichnen – sonst malt der Canvas mit der Ersatzschrift
        queueStudioUpdate();
        document.fonts?.load?.(`32px ${labelFontCss(f.id)}`).then(() => queueStudioUpdate()).catch(() => {});
      });
      wrap.appendChild(b);
    }
  }
  wrap.querySelectorAll('.font-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.font === (d.labelFont || ''))));
  $('#label-text').style.fontFamily = labelFontCss(d.labelFont);
}

function renderImages() {
  const d = app.studio?.draft;
  if (!d) return;
  for (const row of $$('.img-row')) {
    const url = d[row.dataset.img] || '';
    const img = row.querySelector('.img-thumb');
    img.hidden = !url;
    if (url) img.src = url; else img.removeAttribute('src');
    row.querySelector('.img-remove').hidden = !url;
    row.querySelector('.img-add-txt').textContent = url ? '🖼 Anderes Bild' : '🖼 Bild einfügen';
  }
  show('#label-photo-row', !!d.labelImage);
  for (const b of $$('#label-photo button')) b.setAttribute('aria-pressed', String(b.dataset.photo === (d.labelPhoto || '')));
}

async function onImageChosen(key, file) {
  const st = app.studio;
  if (!st || !file) return;
  const row = $(`.img-row[data-img="${key}"]`);
  row.classList.add('busy');
  try {
    const url = await bildVerkleinern(file);
    if (app.studio !== st) return; // inzwischen abgebrochen
    if (key === 'labelImage' && !st.draft.labelImage) st.draft.labelPhoto = 'foto'; // neues Bild zuerst ganz zeigen
    st.draft[key] = url;
    sfx.clack('key');
    renderImages();
    queueStudioUpdate();
  } catch (e) {
    console.warn('[bild]', e);
    toast(e instanceof BildFehler ? e.message : 'Das Bild ließ sich leider nicht laden – probier ein anderes', 4500);
  } finally {
    row.classList.remove('busy');
  }
}

function removeImage(key) {
  const d = app.studio?.draft;
  if (!d || !d[key]) return;
  d[key] = '';
  sfx.clack('key');
  renderImages();
  queueStudioUpdate();
}

// ---------- Sticker ----------
function stickerCats() {
  const cats = (Array.isArray(STICKER_CATEGORIES) ? STICKER_CATEGORIES : [])
    .filter((c) => c && Array.isArray(c.types) && c.types.some((t) => STICKER_BY_TYPE.has(t)));
  return cats.length ? cats : [{ id: 'alle', name: 'Alle', types: STICKERS.map((s) => s.type) }];
}

function renderStickerCats() {
  const cats = stickerCats();
  if (!cats.some((c) => c.id === stickerMode.cat)) stickerMode.cat = cats[0].id;
  const wrap = $('#sticker-cats');
  if (!wrap.childElementCount) {
    for (const c of cats) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cat-tab';
      b.dataset.cat = c.id;
      b.setAttribute('role', 'tab');
      b.textContent = c.name || c.id;
      b.addEventListener('click', () => {
        stickerMode.cat = c.id;
        sfx.clack('key');
        renderStickerCats();
        renderStickerGrid();
        b.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      });
      wrap.appendChild(b);
    }
  }
  wrap.classList.toggle('hidden', cats.length < 2);
  wrap.querySelectorAll('.cat-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === stickerMode.cat)));
}

function renderStickerGrid() {
  const cat = stickerCats().find((c) => c.id === stickerMode.cat) || stickerCats()[0];
  const grid = $('#sticker-grid');
  grid.innerHTML = '';
  for (const type of cat.types) {
    const s = STICKER_BY_TYPE.get(type);
    if (!s) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sticker-btn' + (s.type === stickerMode.type ? ' sel' : '');
    b.dataset.type = s.type;
    b.setAttribute('aria-label', 'Sticker ' + s.name);
    b.title = s.name;
    const img = document.createElement('img');
    img.src = stickerDataUrl(s.type);
    img.alt = '';
    img.decoding = 'async';
    b.appendChild(img);
    b.addEventListener('click', () => {
      stickerMode.type = s.type;
      grid.querySelectorAll('.sticker-btn').forEach((x) => x.classList.toggle('sel', x === b));
      sfx.clack('key');
      updateHint();
    });
    grid.appendChild(b);
  }
  grid.scrollTop = 0;
}

function setStickerMode(mode) {
  stickerMode.mode = mode === 'edit' ? 'edit' : 'place';
  $$('#sticker-mode button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === stickerMode.mode)));
  show('#sticker-place', stickerMode.mode === 'place');
  show('#sticker-edit', stickerMode.mode === 'edit');
  if (stickerMode.mode === 'place') selectSticker(-1);
  else {
    // beim Wechsel zum Bearbeiten gleich den obersten (zuletzt geklebten) Sticker auswählen
    const n = app.studio?.draft.stickers.length || 0;
    selectSticker(stickerMode.sel >= 0 && stickerMode.sel < n ? stickerMode.sel : n - 1);
  }
}

function selectSticker(i) {
  const d = app.studio?.draft;
  stickerMode.sel = d && i >= 0 && i < d.stickers.length ? i : -1;
  app.studio?.obj.highlightSticker?.(stickerMode.sel); // optionale 3D-Markierung (falls die Kassette sie anbietet)
  renderSelTools();
  updateHint();
}

const RAD = Math.PI / 180;
function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

function renderSelTools() {
  const d = app.studio?.draft;
  const s = d && stickerMode.sel >= 0 ? d.stickers[stickerMode.sel] : null;
  const info = $('#sel-info');
  info.innerHTML = '';
  $('#sel-tools').classList.toggle('off', !s);
  for (const el of $$('#sel-tools input, #sel-tools button')) el.disabled = !s;
  if (!s) {
    info.textContent = d && d.stickers.length ? 'Tippe auf einen Sticker auf der Kassette' : 'Noch keine Sticker drauf – erst mit „Kleben“ aufkleben';
    return;
  }
  const img = document.createElement('img');
  img.src = stickerDataUrl(s.type);
  img.alt = '';
  const t = document.createElement('span');
  t.textContent = `${STICKER_BY_TYPE.get(s.type)?.name || 'Sticker'} ausgewählt (${stickerMode.sel + 1} von ${d.stickers.length})`;
  info.append(img, t);
  $('#sel-rot').value = String(Math.round(wrapAngle(s.rot || 0) / RAD));
  $('#sel-scale').value = String(s.scale || 1);
}

function selectedSticker() {
  const d = app.studio?.draft;
  return d && stickerMode.sel >= 0 ? d.stickers[stickerMode.sel] || null : null;
}

/** Obersten Sticker unter (u, v) finden – die Kassette kann das genauer (stickerIndexAt), sonst Abstand. */
function stickerAt(obj, stickers, uv) {
  if (typeof obj.stickerIndexAt === 'function') {
    const i = obj.stickerIndexAt(uv.u, uv.v);
    return Number.isInteger(i) ? i : -1;
  }
  // Ersatz: Sticker sind ca. 0,18 Kassettenbreiten groß; v-Abstände auf Breiten umrechnen (0,64 = H/W)
  for (let i = stickers.length - 1; i >= 0; i--) {
    const s = stickers[i];
    const dd = Math.hypot(s.u - uv.u, (s.v - uv.v) * 0.64);
    if (dd < 0.082 * (s.scale || 1) + 0.012) return i;
  }
  return -1;
}

// ---------- Perlen ----------
// kleine Symbole für Formen und Anhänger (currentColor = passt sich dem Design an)
const ICON = {
  none: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6.5 17.5l11-11" stroke="currentColor" stroke-width="2"/>',
  round: '<circle cx="12" cy="12" r="7.5" fill="currentColor"/>',
  heart: '<path d="M12 20C5 15 3 11.5 3.6 8.6 4.3 5.2 8.6 4 12 7.6 15.4 4 19.7 5.2 20.4 8.6 21 11.5 19 15 12 20Z" fill="currentColor"/>',
  star: '<path d="M12 2.8l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.6l-5.6 3.2 1.3-6.2L3 9.3l6.3-.7z" fill="currentColor"/>',
  cube: '<rect x="4.5" y="4.5" width="15" height="15" rx="3" fill="currentColor"/>',
  letter: '<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="700" font-family="sans-serif" fill="currentColor">A</text>',
  moon: '<path d="M15.5 3.5A8.5 8.5 0 1 0 20.5 16 7 7 0 0 1 15.5 3.5Z" fill="currentColor"/>',
  cherry: '<path d="M8 15c1-5 3-9 9-11M16 15c-1-4-1-7 1-11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="7.5" cy="16.5" r="4" fill="currentColor"/><circle cx="16.5" cy="16.5" r="4" fill="currentColor"/>',
  smiley: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="1.4" fill="currentColor"/><circle cx="15" cy="10" r="1.4" fill="currentColor"/><path d="M8 14q4 4 8 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  bolt: '<path d="M14 2L5 13.5h6L9.5 22 19 10h-6.2z" fill="currentColor"/>',
  note: '<path d="M10 17.5V5l9-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><ellipse cx="7.3" cy="17.8" rx="3.2" ry="2.5" fill="currentColor"/><ellipse cx="16.3" cy="15.3" rx="3.2" ry="2.5" fill="currentColor"/>',
  pick: '<path d="M12 21C8 17 4.5 11 4.5 7.5 4.5 4.5 8 3 12 3s7.5 1.5 7.5 4.5C19.5 11 16 17 12 21Z" fill="currentColor"/>',
};
function iconSvg(id, fallback = '') {
  const inner = ICON[id] || `<text x="12" y="17" text-anchor="middle" font-size="14" font-family="sans-serif" fill="currentColor">${fallback}</text>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}

function renderBeadShapes() {
  const wrap = $('#bead-shapes');
  if (!wrap.childElementCount) {
    for (const sh of BEAD_SHAPES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.shape = sh.id;
      b.title = sh.name;
      b.setAttribute('aria-label', 'Form ' + sh.name);
      b.innerHTML = iconSvg(sh.id, sh.name[0]) + '<span></span>';
      b.querySelector('span').textContent = sh.name;
      b.addEventListener('click', () => {
        beadMode.shape = sh.id;
        sfx.clack('key');
        renderBeadShapes();
        if (sh.id === 'letter') setTimeout(() => $('#bead-letters').focus(), 30);
      });
      wrap.appendChild(b);
    }
  }
  wrap.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shape === beadMode.shape)));
  const letter = beadMode.shape === 'letter';
  show('#bead-letter-row', letter);
  $('#bead-presets-label').textContent = letter ? 'Farbe für die Buchstaben (antippen), dann Namen eintippen' : 'Perle antippen = auffädeln';
}

function renderBeadPresets() {
  const wrap = $('#bead-presets');
  if (wrap.childElementCount) return;
  for (const grp of BEAD_PRESETS) {
    const g = document.createElement('div');
    g.className = 'bead-group';
    const name = document.createElement('span');
    name.className = 'bead-group-name';
    name.textContent = grp.group;
    const sw = document.createElement('div');
    sw.className = 'swatches';
    g.append(name, sw);
    mkSwatches(sw, grp.items, null, (item) => onBeadPreset(item, sw), {
      round: true, keepSel: false, cls: 'bead-sw',
      label: (it) => `Perle ${grp.group} ${it.c}`,
    });
    // Material-Optik (Perlmutt, durchsichtig, Metallic, Holz …) per CSS-Klasse
    sw.querySelectorAll('.swatch').forEach((b, i) => b.classList.add('m-' + (grp.items[i].m || 'glossy')));
    wrap.appendChild(g);
  }
}

function onBeadPreset(item, sw) {
  const d = app.studio?.draft;
  if (!d) return;
  beadMode.c = item.c; beadMode.m = item.m || 'glossy';
  $$('#bead-presets .swatch').forEach((x) => x.classList.toggle('sel', x.dataset.color === item.c && x.classList.contains('m-' + beadMode.m)));
  if (beadMode.shape === 'letter') {
    // Buchstaben-Modus: Farbe merken; stehen schon Buchstaben im Feld, gleich auffädeln
    sfx.clack('key');
    if ($('#bead-letters').value.trim()) addLetterBeads();
    else { toast('Jetzt den Namen eintippen und „Auffädeln“ drücken', 2200); $('#bead-letters').focus(); }
    return;
  }
  addBeads([{ c: item.c, s: beadMode.shape, m: beadMode.m }]);
}

function addBeads(list) {
  const d = app.studio?.draft;
  if (!d || !list.length) return 0;
  const free = MAX_BEADS - d.charm.beads.length;
  if (free <= 0) { toast(`Mehr als ${MAX_BEADS} Perlen passen nicht auf die Schnur`); return 0; }
  const add = list.slice(0, free);
  d.charm.beads.push(...add);
  if (add.length < list.length) toast(`Nur noch ${add.length} Perle${add.length === 1 ? '' : 'n'} passt auf die Schnur (max. ${MAX_BEADS})`, 3000);
  d.charm.enabled = true;
  $('#charm-on').checked = true;
  sfx.clack('key');
  renderBeads(); queueStudioUpdate(); refreshStudioCam();
  return add.length;
}

function addLetterBeads() {
  const input = $('#bead-letters');
  const chars = [...input.value.toLocaleUpperCase('de-DE')].filter((ch) => LETTER_RE.test(ch));
  if (!chars.length) { toast('Tippe Buchstaben ein, z. B. LISA'); input.focus(); return; }
  // Buchstabenperlen sind klassisch weiß – außer Lisa hat eine Farbe angetippt
  const c = beadMode.c || '#f7f4ee', m = beadMode.m || 'glossy';
  const n = addBeads(chars.map((l) => ({ c, s: 'letter', m, l })));
  if (n) input.value = '';
}

function isDarkColor(hex) {
  const h = String(hex || '').replace('#', '');
  const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6);
  const n = parseInt(f, 16);
  if (!Number.isFinite(n)) return false;
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

function renderBeads() {
  const d = app.studio.draft;
  const p = $('#bead-preview');
  p.innerHTML = '';
  for (const raw of d.charm.beads) {
    const b = beadObj(raw);
    if (!b) continue;
    const s = document.createElement('span');
    s.className = `bead s-${b.s} m-${b.m}`;
    s.style.setProperty('--c', b.c);
    if (b.s === 'letter') {
      const i = document.createElement('i');
      i.textContent = b.l || '?';
      i.style.color = isDarkColor(b.c) ? '#fff' : '#222';
      s.appendChild(i);
    }
    p.appendChild(s);
  }
  const n = d.charm.beads.length;
  $('#bead-count').textContent = `${n}/${MAX_BEADS}`;
  $('#bead-pop').disabled = !n;
  $('#bead-clear').disabled = !n;
}

function renderPendants() {
  const d = app.studio.draft;
  const wrap = $('#pendants');
  if (!wrap.childElementCount) {
    for (const pd of PENDANTS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pendant-btn';
      b.dataset.pendant = pd.id;
      b.title = pd.name;
      b.setAttribute('aria-label', 'Anhänger ' + pd.name);
      b.innerHTML = iconSvg(pd.id, pd.name[0]) + '<span></span>';
      b.querySelector('span').textContent = pd.name;
      b.addEventListener('click', () => setPendant(pd.id));
      wrap.appendChild(b);
    }
  }
  wrap.querySelectorAll('.pendant-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pendant === d.charm.pendant)));
  show('#pendant-letter-row', d.charm.pendant === 'letter');
  $('#pendant-letter').value = d.charm.pendantLetter || '';
}

function setPendant(id) {
  const d = app.studio?.draft;
  if (!d) return;
  d.charm.pendant = id;
  if (id === 'letter' && !d.charm.pendantLetter) {
    const first = [...(d.labelText || d.title || 'L').toLocaleUpperCase('de-DE')].find((ch) => LETTER_RE.test(ch));
    d.charm.pendantLetter = first || 'L';
  }
  if (id !== 'none') { d.charm.enabled = true; $('#charm-on').checked = true; }
  sfx.clack('key');
  renderPendants();
  queueStudioUpdate(); refreshStudioCam();
}

function selectTab(name) {
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  $$('.tab-body').forEach((b) => b.classList.toggle('hidden', b.dataset.body !== name));
  // 3D-Markierung nur im Sticker-Tab zeigen
  if (app.studio) app.studio.obj.highlightSticker?.(name === 'sticker' && stickerMode.mode === 'edit' ? stickerMode.sel : -1);
  if (name === 'label') renderLabelStyles();
  updateHint();
  refreshStudioCam();
}

function refreshStudioCam() {
  if (app.view === 'studio') setCamGoal(studioGoal(), { duration: 350 });
}

function studioTap(ndc) {
  const st = app.studio;
  const tab = $('.tab.active')?.dataset.tab;
  raycaster.setFromCamera(ndc, camera);
  const uv = st.obj.pickStickerUV(raycaster);
  if (tab !== 'sticker') {
    if (uv) { selectTab('sticker'); toast('Sticker wählen und auf die Kassette tippen ✨', 1800); }
    return;
  }
  if (!uv) {
    // Rückseite getroffen?
    const hits = raycaster.intersectObjects(st.obj.getPickMeshes(), false);
    if (hits.length) toast('Sticker kommen auf die Vorderseite – dreh die Kassette um ↻');
    return;
  }
  const d = st.draft;
  if (stickerMode.mode === 'edit') {
    const i = stickerAt(st.obj, d.stickers, uv);
    if (i >= 0) sfx.clack('key');
    selectSticker(i);
    return;
  }
  if (d.stickers.length >= MAX_STICKERS) { toast('Die Kassette ist voll beklebt! 🎉'); return; }
  // neue Sticker kommen oben drauf (Ende der Liste = vorne)
  d.stickers.push({
    type: stickerMode.type || STICKERS[0].type,
    u: +uv.u.toFixed(4), v: +uv.v.toFixed(4),
    rot: +((Math.random() - 0.5) * 0.7).toFixed(3),
    scale: +stickerMode.size.toFixed(2),
  });
  updateHint();
  sfx.clack('key');
  queueStudioUpdate();
}

async function studioDone() {
  const st = app.studio;
  if (!st || st.fertig) return; // doppelt getippt: sonst stünde die Kassette zweimal im Regal
  const d = st.draft;
  // Titel + Link aus dem Etikett-Tab übernehmen
  const url = $('#edit-url').value.trim();
  if (url !== (d.url || '')) {
    const vid = parseYouTubeId(url);
    if (!vid) { selectTab('label'); toast('Der YouTube-Link stimmt nicht – bitte prüfen'); $('#edit-url').focus(); return; }
    if (vid !== d.videoId) delete d.dauer; // anderer Song, andere Länge
    d.url = url; d.videoId = vid;
  }
  st.fertig = true;
  d.title = $('#edit-title').value.trim() || d.title || (istMix(d) ? 'Mixtape' : 'Mein Song');
  d.labelText = $('#label-text').value.trim();
  clearTimeout(radTimer);
  st.obj.setLive(false);
  st.obj.highlightSticker?.(-1);
  const data = storage.normalizeCassette(d);
  if (st.isNew) app.cassettes.push(data);
  else app.cassettes = app.cassettes.map((c) => (c.id === data.id ? data : c));
  if (storage.saveCassettes(app.cassettes) === false) toast('Speicher voll – die Kassette bleibt nur bis zum Schließen der App 😕', 5000);
  else verwerfeEntwurf();
  await st.obj.update(clone(data));
  st.obj.data = data;
  app.studio = null;
  app.locked.delete(data.id);
  sfx.clack('insert');
  seiteMit(data.id);
  setView('shelf');
  layout();
  toast(st.isNew ? 'Ab ins Regal! ♥' : 'Gespeichert ♥');
}

async function studioCancel() {
  const st = app.studio;
  if (!st) return;
  app.studio = null;
  verwerfeEntwurf();
  app.locked.delete(st.draft.id);
  clearTimeout(radTimer);
  st.obj.setLive(false);
  st.obj.highlightSticker?.(-1);
  if (st.isNew) {
    const g = st.obj.group;
    const s0 = g.scale.x;
    setView('shelf');
    await tween({ duration: 350, ease: ease.in, onUpdate: (k) => g.scale.setScalar(s0 * (1 - k) + 0.001) });
    removeObj(st.draft.id);
    layout();
  } else {
    await st.obj.update(clone(st.original));
    setView('shelf');
    layout();
  }
}

// ---------------------------------------------------------------------------
// Löschen (mit Rückfrage)
// ---------------------------------------------------------------------------
function confirmDialog(text) {
  return new Promise((resolve) => {
    $('#confirm-text').textContent = text;
    show('#dlg-confirm');
    const done = (v) => {
      show('#dlg-confirm', false);
      $('#confirm-yes').onclick = $('#confirm-no').onclick = null;
      resolve(v);
    };
    $('#confirm-yes').onclick = () => done(true);
    $('#confirm-no').onclick = () => done(false);
    setTimeout(() => $('#confirm-no').focus(), 30);
  });
}

async function deleteCassette(id) {
  const data = byId(id);
  if (!data) return;
  const ok = await confirmDialog(`Kassette „${displayTitle(data)}“ wirklich wegwerfen? Das kann man nicht rückgängig machen.`);
  if (!ok) return;
  if (deck.current?.id === id || deck.stack.includes(id)) await deck.removeCassette(id);
  if (app.held === id) app.held = null;
  app.cassettes = app.cassettes.filter((c) => c.id !== id);
  storage.saveCassettes(app.cassettes);
  const obj = app.objs.get(id);
  setView('shelf');
  if (obj) {
    app.locked.add(id);
    const g = obj.group, p0 = g.position.clone(), s0 = g.scale.x;
    await tween({
      duration: 450, ease: ease.in,
      onUpdate: (k) => { g.position.set(p0.x, p0.y - k * 2.5, p0.z + k * 0.6); g.rotation.z = k * 2; g.scale.setScalar(s0 * (1 - k * 0.8)); },
    });
    app.locked.delete(id);
    removeObj(id);
  }
  layout();
  toast('Kassette gelöscht');
}

// ---------------------------------------------------------------------------
// Rekorder-Bedienung
// ---------------------------------------------------------------------------
function onKey(name) {
  sfx.unlock();
  if (name !== 'stop' && name !== 'ff' && name !== 'rew') sfx.clack('key');
  if (!['ff', 'rew', 'pause'].includes(name)) recorder.pressKey(name, false);
  switch (name) {
    case 'play':
      if (!deck.current && !deck.stack.length) { toast('Erst eine Kassette einlegen – tippe im Regal eine an'); return; }
      deck.play(); break;
    case 'pause': deck.pause(); break;
    case 'stop': deck.stopOrEject(); break;
    case 'ff': deck.ff(); break;
    case 'rew': deck.rew(); break;
  }
}

function renderStack() {
  const list = $('#stack-list');
  list.innerHTML = '';
  deck.stack.forEach((id, i) => {
    const c = byId(id);
    if (!c) return;
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.innerHTML = '<span class="dot"></span><span class="txt"></span><button class="x" aria-label="Vom Stapel nehmen">✕</button>';
    chip.querySelector('.dot').style.background = c.shellColor;
    chip.querySelector('.txt').textContent = `${i + 1}. ${displayTitle(c)}`;
    chip.querySelector('.x').addEventListener('click', () => { sfx.clack('key'); deck.removeFromStack(id); });
    list.appendChild(chip);
  });
}

function openPicker() {
  sfx.clack('key');
  renderPicker();
  show('#dlg-pick');
}
function renderPicker() {
  const list = $('#pick-list');
  list.innerHTML = '';
  for (const c of app.cassettes) {
    if (c.id === deck.current?.id) continue;
    const idx = deck.stack.indexOf(c.id);
    const b = document.createElement('button');
    b.className = 'pick-item' + (idx >= 0 ? ' on' : '');
    b.innerHTML = '<span class="dot"></span><span class="txt"></span><span class="num"></span>';
    b.querySelector('.dot').style.background = c.shellColor;
    b.querySelector('.txt').textContent = displayTitle(c);
    b.querySelector('.num').textContent = idx >= 0 ? String(idx + 1) : '';
    b.addEventListener('click', () => {
      sfx.clack('key');
      if (deck.stack.includes(c.id)) deck.removeFromStack(c.id); else deck.addToStack(c.id);
      renderPicker();
    });
    list.appendChild(b);
  }
  if (!list.childElementCount) list.innerHTML = '<p class="status">Noch keine weiteren Kassetten im Regal.</p>';
}

function syncKeysUI(latched) {
  $$('.deck-keys .key').forEach((k) => k.classList.toggle('down', k.dataset.key === latched));
}

// ---------------------------------------------------------------------------
// YouTube-Bildschirm über den 3D-Bildschirm legen
// ---------------------------------------------------------------------------
const ytWrap = $('#yt-wrap');
// Normalerweise nimmt der Bildschirm keine Fingertipps an – im YouTube-Bild gibt es Links zu YouTube
// (Titel, Kanal), und die App darf nie zu YouTube weiterleiten. Nur wenn der Browser den Start blockiert,
// wird das Bild kurz antippbar; die Titelzeile bleibt dabei abgedeckt.
let tapTimer = 0;
function enableScreenTap() {
  ytWrap.classList.add('yt-tap');
  clearTimeout(tapTimer);
  tapTimer = setTimeout(disableScreenTap, 20000);
}
function disableScreenTap() {
  clearTimeout(tapTimer);
  ytWrap.classList.remove('yt-tap');
}
const ytState = { x: NaN, y: NaN, w: NaN, h: NaN, mode: '' };
const _corner = new V3();
/**
 * Das Video liegt immer genau auf dem Bildschirm des Rekorders. In allen anderen Ansichten ist es unsichtbar,
 * bleibt aber an seinem Platz und spielt weiter ('ton' = nur durchsichtig, damit der Browser die Musik nicht
 * anhält). Es gibt keine schwebende Mini-Ansicht mehr.
 */
function positionYT() {
  const hasTape = !!deck?.current;
  // Während eine Kassette ein- oder ausfliegt, liegt sie vor dem Bildschirm – das HTML-Iframe würde
  // sie verdecken. In dieser Zeit läuft ohnehin nichts, also kurz ausblenden.
  const animating = (app.door ?? 0) > 0.02 || (deck?.current && app.locked.has(deck.current.id)) || deck?.state === 'ejecting';
  let mode = 'hidden';
  if (hasTape && !animating) {
    // während der Kamerafahrt erst einblenden, wenn der Rekorder (fast) an seinem Platz ist
    const da = app.view === 'desk' && cam.cur.pos.distanceTo(cam.goal.pos) < 0.35;
    mode = da ? 'screen' : 'ton';
  }
  if (mode !== ytState.mode) {
    ytWrap.classList.toggle('yt-hidden', mode === 'hidden');
    ytWrap.classList.toggle('yt-ton', mode === 'ton');
    ytState.mode = mode;
  }
  if (mode !== 'screen') return;
  const scr = recorder.screen;
  const p = scr.geometry.parameters;
  const w = p.width, h = p.height;
  const { W, H } = viewportSize();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    _corner.set((sx * w) / 2, (sy * h) / 2, 0);
    scr.localToWorld(_corner);
    _corner.project(camera);
    const x = (_corner.x * 0.5 + 0.5) * W, y = (-_corner.y * 0.5 + 0.5) * H;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const nw = Math.max(40, maxX - minX), nh = Math.max(24, maxY - minY);
  if (!(Math.abs(nw - ytState.w) <= 0.5 && Math.abs(nh - ytState.h) <= 0.5)) {
    ytWrap.style.width = nw.toFixed(1) + 'px';
    ytWrap.style.height = nh.toFixed(1) + 'px';
    ytState.w = nw; ytState.h = nh;
  }
  if (!(Math.abs(minX - ytState.x) <= 0.3 && Math.abs(minY - ytState.y) <= 0.3)) {
    ytWrap.style.transform = `translate(${minX.toFixed(1)}px, ${minY.toFixed(1)}px)`;
    ytState.x = minX; ytState.y = minY;
  }
}

// ---------------------------------------------------------------------------
// Zeiger / Touch
// ---------------------------------------------------------------------------
let ptr = null;
const finger = new Map(); // alle Finger auf der 3D-Fläche: pointerId → {x, y}

// ---------- Sticker direkt mit den Fingern (Gestalten) ----------
// 1 Finger auf einem Sticker = verschieben, 2 Finger = drehen + Größe, daneben = Kassette drehen.
// Am Laptop: ziehen = verschieben, Mausrad = Größe, Umschalt + Mausrad = drehen.
const STICKER_MIN = 0.4, STICKER_MAX = 2.2; // wie der Regler „Größe“
let geste = null;       // laufende Zwei-Finger-Geste
let zuletztSticker = -1; // zuletzt mit den Fingern bewegter Sticker
let radTimer = 0;
function flaechenUV(x, y) {
  raycaster.setFromCamera(ndcFromEvent(x, y), camera);
  return app.studio?.obj.planeUV(raycaster) || null;
}
const kUV = (n) => +THREE.MathUtils.clamp(n, 0.01, 0.99).toFixed(4);
/** Sticker unter dem Finger greifen (oder i vorgeben). Abstand Finger–Mitte merken, damit nichts springt. */
function stickerGreifen(x, y, i = -1) {
  const st = app.studio, uv = st && flaechenUV(x, y);
  if (!uv) return null;
  if (i < 0) i = stickerAt(st.obj, st.draft.stickers, uv);
  const s = st.draft.stickers[i];
  return s ? { i, s, du: s.u - uv.u, dv: s.v - uv.v } : null;
}
function stickerZeigen(i) {
  const st = app.studio;
  app.rot.vx = app.rot.vy = 0;
  zuletztSticker = i;
  st.obj.setLive(true);
  if (!st.obj.moveStickers(clone(st.draft.stickers))) queueStudioUpdate();
}
function stickerSchieben(g, x, y) {
  const uv = app.studio && flaechenUV(x, y);
  if (!uv || app.studio.draft.stickers[g.i] !== g.s) return;
  g.s.u = kUV(uv.u + g.du); g.s.v = kUV(uv.v + g.dv);
  stickerZeigen(g.i);
}
function zweiFingerLage() {
  // laufende Geste: immer dieselben zwei Finger, ein dritter (Handballen) zählt nicht
  const [a, b] = geste ? geste.ids.map((id) => finger.get(id)) : [...finger.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(12, Math.hypot(b.x - a.x, b.y - a.y)), w: Math.atan2(b.y - a.y, b.x - a.x) };
}
function zweiFingerStart(vorgabe = -1) {
  const st = app.studio;
  if (app.view !== 'studio' || !st) return;
  const list = st.draft.stickers;
  const L = zweiFingerLage(), uv = flaechenUV(L.x, L.y);
  if (!uv || !list.length) return;
  // Welcher Sticker? Der schon gegriffene, sonst der unter einem Finger oder dazwischen, sonst der nächste in der Nähe
  let i = vorgabe >= 0 ? vorgabe : ptr?.griff ? ptr.griff.i : -1;
  for (const p of [{ x: L.x, y: L.y }, ...finger.values()]) {
    if (i >= 0) break;
    const u = flaechenUV(p.x, p.y);
    if (u) i = stickerAt(st.obj, list, u);
  }
  if (i < 0) {
    let best = 0.26;
    list.forEach((s, k) => {
      const dd = Math.hypot(s.u - uv.u, (s.v - uv.v) * 0.64) - (k === zuletztSticker || k === stickerMode.sel ? 0.05 : 0);
      if (dd < best) { best = dd; i = k; }
    });
  }
  const s = list[i];
  if (!s) return;
  geste = { i, s, ids: [...finger.keys()].slice(0, 2), d: L.d, w: L.w, scale: s.scale || 1, rot: s.rot || 0, du: s.u - uv.u, dv: s.v - uv.v };
}
function zweiFingerBewegen() {
  if (finger.size < 2 || !app.studio || app.studio.draft.stickers[geste.i] !== geste.s) return;
  const L = zweiFingerLage(), s = geste.s;
  s.scale = +THREE.MathUtils.clamp(geste.scale * (L.d / geste.d), STICKER_MIN, STICKER_MAX).toFixed(3);
  s.rot = +wrapAngle(geste.rot + (L.w - geste.w)).toFixed(3);
  const uv = flaechenUV(L.x, L.y);
  if (uv) { s.u = kUV(uv.u + geste.du); s.v = kUV(uv.v + geste.dv); }
  stickerZeigen(geste.i);
}
function stickerGesteEnde() {
  const st = app.studio;
  if (!st) return;
  st.obj.setLive(false);
  queueStudioUpdate();
  if (stickerMode.mode === 'edit') selectSticker(zuletztSticker);
  else renderSelTools();
}
function stickerRad(e) {
  const g = stickerGreifen(e.clientX, e.clientY);
  if (!g) return;
  e.preventDefault();
  const delta = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 30 : 1); // mit Umschalt liefern manche Browser deltaX
  if (e.shiftKey || e.altKey) g.s.rot = +wrapAngle((g.s.rot || 0) + delta * 0.0022).toFixed(3);
  else g.s.scale = +THREE.MathUtils.clamp((g.s.scale || 1) * Math.exp(-delta * 0.0012), STICKER_MIN, STICKER_MAX).toFixed(3);
  stickerZeigen(g.i);
  clearTimeout(radTimer);
  radTimer = setTimeout(stickerGesteEnde, 220);
}
function ndcFromEvent(x, y) {
  const r = canvas.getBoundingClientRect();
  return new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (e.isPrimary) { finger.clear(); geste = null; ptr = null; } // neue Berührung – nichts Altes mitschleppen
  finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptr) {
    ptr.mehr = true; // mehrere Finger sind nie ein „Tippen“ (sonst klebt beim Zoomen ein Sticker)
    // zweiter Finger: im Gestalten-Bereich Sticker drehen + Größe ändern
    try { canvas.setPointerCapture(e.pointerId); } catch { /* egal */ }
    if (finger.size === 2) zweiFingerStart();
    return;
  }
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp, moved: false, lt: performance.now() };
  if (app.view === 'studio') ptr.griff = stickerGreifen(e.clientX, e.clientY);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* egal */ }
  app.rot.vx = app.rot.vy = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const f = finger.get(e.pointerId);
  if (f) { f.x = e.clientX; f.y = e.clientY; }
  if (geste) { zweiFingerBewegen(); return; }
  if (!ptr || e.pointerId !== ptr.id) return;
  const dx = e.clientX - ptr.lx, dy = e.clientY - ptr.ly;
  if (Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) > 8) ptr.moved = true;
  if (!ptr.moved) return;
  const now = performance.now(), dtm = Math.max(1, now - ptr.lt);
  ptr.lx = e.clientX; ptr.ly = e.clientY; ptr.lt = now;
  if (ptr.griff) { stickerSchieben(ptr.griff, e.clientX, e.clientY); return; }
  if (app.view === 'shelf' && app.pages > 1) {
    // seitlich wischen: das Regalteil folgt dem Finger
    if (!ptr.wisch) { ptr.wisch = { von: Math.round(app.page), v: 0 }; cancelTween('regal'); }
    const { W, H } = viewportSize();
    ptr.wisch.v = ptr.wisch.v * 0.6 + (dx / dtm) * 0.4;
    const { von } = ptr.wisch; // ein Wisch blättert höchstens ein Regalteil weiter
    zuSeite(THREE.MathUtils.clamp(app.page - dx / (W * (W / H >= 0.9 ? 0.45 : 0.9)), von - 1, von + 1));
  } else if (app.view === 'studio' || app.view === 'hand') {
    app.rot.y += dx * 0.012;
    app.rot.x = THREE.MathUtils.clamp(app.rot.x + dy * 0.008, -1.1, 1.1);
    app.rot.vy = (dx * 0.012) / dtm * 16;
    app.rot.vx = (dy * 0.008) / dtm * 16;
  }
});
function endPtr(e) {
  finger.delete(e.pointerId);
  if (geste && finger.size >= 2) {
    // einer der beiden Finger ist weg, aber es liegen noch zwei auf → Geste mit denen neu ansetzen
    if (geste.ids.includes(e.pointerId)) { const i = geste.i; geste = null; zweiFingerStart(i); }
    return;
  }
  if (geste) {
    // ein Finger ist weg: der andere schiebt denselben Sticker weiter
    const i = geste.i;
    geste = null;
    const rest = [...finger.entries()][0];
    if (rest) {
      const [id, p] = rest;
      ptr = { id, x: p.x, y: p.y, lx: p.x, ly: p.y, t: e.timeStamp, moved: true, lt: performance.now(), griff: stickerGreifen(p.x, p.y, i) };
    } else { ptr = null; stickerGesteEnde(); }
    return;
  }
  if (!ptr || e.pointerId !== ptr.id) return;
  const p = ptr;
  ptr = null;
  try { canvas.releasePointerCapture(e.pointerId); } catch { /* egal */ }
  if (p.griff && p.moved) { stickerGesteEnde(); return; }
  if (p.wisch) {
    // schneller Wisch → nächstes Teil, langsamer → das nähere
    const v = performance.now() - p.lt > 120 ? 0 : p.wisch.v;
    blaettern(Math.abs(v) > 0.3 ? p.wisch.von - Math.sign(v) : app.page);
    return;
  }
  if (e.type === 'pointercancel') return;
  // Zeitstempel der Eingabe selbst (nicht der Bearbeitung) – sonst zählt ein Tipp auf langsamen Geräten nicht
  if (!p.moved && !p.mehr && e.timeStamp - p.t < 800) onTap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
let radPause = 0;
canvas.addEventListener('wheel', (e) => {
  if (app.view === 'studio') { stickerRad(e); return; }
  if (app.view !== 'shelf' || app.pages < 2) return;
  e.preventDefault();
  const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  if (Math.abs(delta) < 6 || e.timeStamp < radPause) return;
  radPause = e.timeStamp + 480; // ein Dreh am Rad = ein Regalteil
  blaettern(Math.round(app.page) + Math.sign(delta));
}, { passive: false });

function onTap(x, y) {
  const ndc = ndcFromEvent(x, y);
  if (app.view === 'studio') { studioTap(ndc); return; }
  if (app.view === 'hand') {
    raycaster.setFromCamera(ndc, camera);
    const o = app.objs.get(app.held);
    if (o && raycaster.intersectObjects(o.getPickMeshes(), false).length) { app.rot.vy = 1.6; return; }
    putBack();
    return;
  }
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(pickables(), false);
  if (!hits.length) return;
  const m = hits[0].object;
  if (app.view === 'shelf') {
    if (m.userData.isAddSlot) { openNewDialog(); return; }
    const id = findCassetteId(m);
    if (id) pickUp(id);
  } else if (app.view === 'desk') {
    if (m.userData.key) { onKey(m.userData.key); return; }
    if (findCassetteId(m)) openPicker();
  }
}
function findCassetteId(m) {
  let o = m;
  while (o) { if (o.userData?.cassetteId) return o.userData.cassetteId; o = o.parent; }
  return null;
}

// ---------------------------------------------------------------------------
// UI verdrahten
// ---------------------------------------------------------------------------
function wireUI() {
  document.addEventListener('pointerdown', () => sfx.unlock(), { capture: true });

  // Navigation: runder Rekorder-Knopf (Regal) und Regal-Knopf oben links (Rekorder) – bestehende Kamerafahrt
  $('#nav-desk').addEventListener('click', () => goView('desk'));
  $('#nav-shelf').addEventListener('click', () => goView('shelf'));
  // Regalteile: Pfeile neben den Punkten und Pfeiltasten
  $$('#shelf-pages .page-arrow').forEach((b) => b.addEventListener('click', () => { sfx.clack('key'); blaettern(Math.round(app.page) + +b.dataset.dir); }));
  document.addEventListener('keydown', (e) => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || app.view !== 'shelf' || document.querySelector('.modal:not(.hidden)')) return;
    e.preventDefault();
    blaettern(Math.round(app.page) + (e.key === 'ArrowRight' ? 1 : -1));
  });

  // Hand
  $('#hand-play').addEventListener('click', async () => {
    const id = app.held;
    const data = byId(id);
    if (!data) return;
    if (deck.busy) { toast('Moment – der Rekorder ist gerade beschäftigt'); return; }
    if (deck.stack.includes(id)) deck.removeFromStack(id);
    show('#hand-panel', false);
    const ok = await deck.insert(data, { autoplay: true });
    if (!ok && app.held === id) { show('#hand-panel', true); }
  });
  $('#hand-stack').addEventListener('click', () => {
    const id = app.held;
    if (!id) return;
    deck.addToStack(id);
    app.held = null;
    sfx.clack('key');
    setView('shelf');
    layout();
    toast(`Liegt auf dem Stapel (Platz ${deck.stack.length}) – zum Rekorder ▸ 📻`);
  });
  $('#hand-edit').addEventListener('click', () => {
    const data = byId(app.held);
    if (data) openStudio(data, false);
  });
  $('#hand-delete').addEventListener('click', () => { if (app.held) deleteCassette(app.held); });
  $('#hand-share').addEventListener('click', () => {
    const data = byId(app.held);
    if (data) { sfx.clack('key'); mixtape.verschicken(data); }
  });
  $('#hand-back').addEventListener('click', () => { sfx.clack('key'); putBack(); });

  // Rekorder-Tasten (HTML)
  $$('.deck-keys .key').forEach((k) => k.addEventListener('click', () => onKey(k.dataset.key)));
  $('#deck-flip').addEventListener('click', () => deck.umdrehen());
  $('#stack-add').addEventListener('click', openPicker);
  $('#pick-done').addEventListener('click', () => { sfx.clack('key'); show('#dlg-pick', false); });
  $('#pick-clear').addEventListener('click', () => { deck.clearStack(); renderPicker(); });

  // Mixtape
  mixtape = createMixtapeUI({ kassetten: () => app.cassettes, stapel: () => deck?.stack || [], merkeDauer, parseId: parseYouTubeId, holeTitel: fetchTitle, show, toast, klack: () => sfx.clack('key'), storage });
  // Nur wenn der Finger auch auf dem Knopf aufgesetzt hat: Nach dem Tipp aufs Plus kommt am Handy noch ein
  // „Geister-Klick“ hinterher, und der trifft genau diesen Knopf im gerade geöffneten Dialog (Tastatur: detail 0).
  let mixUnten = false;
  document.addEventListener('pointerdown', (e) => { mixUnten = !!e.target.closest?.('#new-mix'); }, { capture: true });
  $('#new-mix').addEventListener('click', (e) => { if (mixUnten || e.detail === 0) neuesMixtape(); mixUnten = false; });
  $('#edit-songs').addEventListener('click', () => {
    const st = app.studio;
    if (!st) return;
    sfx.clack('key');
    mixtape.aufnehmen(st.draft.seiten, (seiten) => { if (app.studio === st) { st.draft.seiten = seiten; queueStudioUpdate(); } });
  });
  // Link angetippt, während die App schon offen ist
  window.addEventListener('hashchange', async () => {
    if (!hatMixLink(location.hash) || app.view === 'intro') return;
    const link = location.hash;
    leereAdresse();
    if (!await nimmMixtape(link)) toast('Der Mixtape-Link ist nicht vollständig – lass ihn dir nochmal schicken', 5000);
  });

  // Neue Kassette
  $('#new-url').addEventListener('input', () => { newTitlePromise = null; clearTimeout(urlTimer); urlTimer = setTimeout(onNewUrlInput, 350); });
  $('#new-url').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#new-title').focus(); });
  $('#new-title').addEventListener('input', () => { $('#new-title').dataset.auto = '0'; });
  $('#new-title').addEventListener('keydown', (e) => { if (e.key === 'Enter') createFromDialog(); });
  $('#new-go').addEventListener('click', createFromDialog);
  $('#new-cancel').addEventListener('click', () => { show('#dlg-new', false); });

  // Gestalten
  $$('.tab').forEach((t) => t.addEventListener('click', () => { sfx.clack('key'); selectTab(t.dataset.tab); }));
  // Sticker
  $('#sticker-size').addEventListener('input', (e) => { stickerMode.size = +e.target.value; });
  $$('#sticker-mode button').forEach((b) => b.addEventListener('click', () => { sfx.clack('key'); setStickerMode(b.dataset.mode); }));
  $('#sticker-undo').addEventListener('click', () => {
    const d = app.studio?.draft;
    if (!d || !d.stickers.length) return;
    d.stickers.pop();
    sfx.clack('key');
    if (stickerMode.sel >= d.stickers.length) selectSticker(stickerMode.mode === 'edit' ? d.stickers.length - 1 : -1);
    else renderSelTools();
    updateHint();
    queueStudioUpdate();
  });
  $('#sel-rot').addEventListener('input', (e) => {
    const s = selectedSticker();
    if (!s) return;
    s.rot = +(+e.target.value * RAD).toFixed(3);
    queueStudioUpdate();
  });
  $('#sel-scale').addEventListener('input', (e) => {
    const s = selectedSticker();
    if (!s) return;
    s.scale = +(+e.target.value).toFixed(2);
    queueStudioUpdate();
  });
  $('#sel-front').addEventListener('click', () => {
    const d = app.studio?.draft, s = selectedSticker();
    if (!s) return;
    d.stickers.splice(stickerMode.sel, 1);
    d.stickers.push(s); // Ende der Liste = ganz vorne
    sfx.clack('key');
    selectSticker(d.stickers.length - 1);
    queueStudioUpdate();
  });
  $('#sel-remove').addEventListener('click', () => {
    const d = app.studio?.draft;
    if (!selectedSticker()) return;
    d.stickers.splice(stickerMode.sel, 1);
    sfx.clack('key');
    selectSticker(-1);
    queueStudioUpdate();
  });
  // Etikett
  $('#label-text').addEventListener('input', (e) => { if (app.studio) { app.studio.draft.labelText = e.target.value; queueStudioUpdate(); } });
  $('#edit-title').addEventListener('input', (e) => { if (app.studio) { app.studio.draft.title = e.target.value; queueStudioUpdate(); } });
  // Eigenes Bild aufs Etikett
  for (const row of $$('.img-row')) {
    const key = row.dataset.img;
    const input = row.querySelector('input[type="file"]');
    input.addEventListener('change', () => { const f = input.files?.[0]; input.value = ''; if (f) onImageChosen(key, f); });
    row.querySelector('.img-remove').addEventListener('click', () => removeImage(key));
  }
  for (const b of $$('#label-photo button')) b.addEventListener('click', () => {
    const d = app.studio?.draft;
    if (!d) return;
    d.labelPhoto = b.dataset.photo;
    sfx.clack('key');
    renderImages(); queueStudioUpdate();
  });
  // Perlen
  $('#charm-on').addEventListener('change', (e) => {
    const d = app.studio?.draft;
    if (!d) return;
    d.charm.enabled = e.target.checked; // die Schnur darf auch leer sein
    sfx.clack('key');
    queueStudioUpdate(); refreshStudioCam();
  });
  $('#bead-pop').addEventListener('click', () => {
    const d = app.studio?.draft;
    if (!d || !d.charm.beads.length) return;
    d.charm.beads.pop();
    sfx.clack('key');
    renderBeads(); queueStudioUpdate(); refreshStudioCam();
  });
  $('#bead-clear').addEventListener('click', () => {
    const d = app.studio?.draft;
    if (!d) return;
    d.charm.beads = [];
    if (d.charm.pendant === 'none') { d.charm.enabled = false; $('#charm-on').checked = false; }
    sfx.clack('key');
    renderBeads(); queueStudioUpdate(); refreshStudioCam();
  });
  $('#bead-letters-add').addEventListener('click', addLetterBeads);
  $('#bead-letters').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addLetterBeads(); } });
  $('#pendant-letter').addEventListener('input', (e) => {
    const d = app.studio?.draft;
    if (!d) return;
    // nur Zeichen, die auch gespeichert werden (sonst würde später ein ♥ daraus)
    const ch = [...e.target.value.toLocaleUpperCase('de-DE')].filter((x) => LETTER_RE.test(x)).pop() || '';
    e.target.value = ch;
    d.charm.pendantLetter = ch;
    queueStudioUpdate();
  });
  $('#studio-done').addEventListener('click', studioDone);
  $('#studio-cancel').addEventListener('click', studioCancel);

  // Einstellungen
  const settings = storage.loadSettings();
  $('#noise-on').checked = settings.noiseOn !== false;
  $('#noise-level').value = settings.noise ?? storage.DEFAULT_SETTINGS.noise;
  sfx.setNoiseEnabled($('#noise-on').checked);
  sfx.setNoiseLevel(+$('#noise-level').value);
  const saveSet = () => storage.saveSettings({ noise: +$('#noise-level').value, noiseOn: $('#noise-on').checked });
  $('#noise-on').addEventListener('change', (e) => { sfx.setNoiseEnabled(e.target.checked); saveSet(); });
  $('#noise-level').addEventListener('input', (e) => { sfx.setNoiseLevel(+e.target.value); saveSet(); });
  // Bildrauschen (Körnung) – gleich aufgebaut wie das Kassettenrauschen, wirkt sofort
  $('#grain-on').checked = settings.grainOn !== false;
  $('#grain-level').value = settings.grain ?? storage.DEFAULT_SETTINGS.grain;
  const applyGrain = () => grain.set(+$('#grain-level').value, $('#grain-on').checked);
  const saveGrain = () => storage.saveSettings({ grain: +$('#grain-level').value, grainOn: $('#grain-on').checked });
  applyGrain();
  $('#grain-on').addEventListener('change', () => { applyGrain(); saveGrain(); });
  $('#grain-level').addEventListener('input', () => { applyGrain(); saveGrain(); });
  renderDevDesign();
  $('#btn-settings').addEventListener('click', () => { sfx.clack('key'); show('#dlg-settings'); });
  $('#set-done').addEventListener('click', () => show('#dlg-settings', false));
  $('#backup-save').addEventListener('click', exportBackup);
  $('#backup-load').addEventListener('change', (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importBackup(f); });

  const zu = (id) => { if (id === '#dlg-mix') mixtape.schliessen(); else if (id === '#dlg-share') mixtape.teilenZu(); else show(id, false); };
  schliesseDialog = zu;
  // Dialoge per Tipp auf den Hintergrund schließen (außer Rückfrage und Mixtape-Aufnahme, da ginge die Auswahl verloren)
  for (const id of ['#dlg-new', '#dlg-pick', '#dlg-settings', '#dlg-share']) {
    // Nur schließen, wenn der Finger auch auf dem Hintergrund aufgesetzt hat
    // (sonst schließt der „Geister-Klick“ nach einem Touch den gerade geöffneten Dialog sofort wieder).
    let downOnBackdrop = false;
    $(id).addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === e.currentTarget; });
    $(id).addEventListener('click', (e) => { if (downOnBackdrop && e.target === e.currentTarget) zu(id); downOnBackdrop = false; });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    for (const id of ['#dlg-new', '#dlg-pick', '#dlg-settings', '#dlg-mix', '#dlg-share']) zu(id);
  });

  window.addEventListener('popstate', onBack);
  // Größe/Ausrichtung
  let rt = 0;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(resize, 120); };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
}

// TODO VOR UEBERGABE: Entwickler-Schalter „Design“ in den Einstellungen.
// Er erscheint nur, solange FESTES_DESIGN in js/design.js null ist (ENTWICKLER_SCHALTER) –
// mit FESTES_DESIGN = 'lisa' wird hier nichts gebaut und der Platzhalter entfernt.
function renderDevDesign() {
  const slot = $('#dev-design-slot');
  if (!slot) return;
  if (!ENTWICKLER_SCHALTER) { slot.remove(); return; }
  slot.className = 'dev-box';
  slot.innerHTML = '<div class="dev-head"><span class="dev-title">Entwickler: Design</span><span class="dev-tag">vorübergehend</span></div>'
    + '<div class="dev-btns btn-row small"></div>'
    + '<p class="dev-note">Nur für Emilia zum Ausprobieren – kommt vor der Übergabe weg. Jedes Design hat seine eigenen Kassetten, beim Umschalten geht nichts verloren. Die Seite lädt neu.</p>';
  const row = slot.querySelector('.dev-btns');
  for (const d of DESIGN_AUSWAHL) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-small dev-btn';
    b.dataset.design = d.id;
    b.textContent = d.name;
    b.setAttribute('aria-pressed', String(d.id === design.id));
    b.addEventListener('click', () => {
      if (d.id === design.id) return;
      sfx.clack('key');
      row.querySelectorAll('button').forEach((x) => { x.disabled = true; });
      toast(`Wechsle zum ${d.name}-Design …`, 1500);
      setTimeout(() => setzeEntwicklerDesign(d.id), 200);
    });
    row.appendChild(b);
  }
  // TODO VOR UEBERGABE: verschwindet zusammen mit dem Design-Schalter
  const ex = document.createElement('button');
  ex.type = 'button';
  ex.id = 'starter-export';
  ex.className = 'btn btn-small dev-export';
  ex.textContent = 'Als Lisa-Startkassetten speichern';
  ex.addEventListener('click', exportStarter);
  slot.appendChild(ex);
}

// ---------------------------------------------------------------------------
// Sicherung: alle Kassetten als Datei speichern / laden (zusammenführen)
// ---------------------------------------------------------------------------
function ladeHerunter(name, daten) {
  const blob = new Blob([JSON.stringify(daten, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  return blob.size;
}
function exportBackup() {
  ladeHerunter(`mixtape-sicherung-${new Date().toISOString().slice(0, 10)}.json`,
    { app: 'lisas-mixtape', version: 1, exportedAt: new Date().toISOString(), cassettes: app.cassettes });
  toast('Sicherung gespeichert 💾');
}
/** Entwickler: alle Kassetten als designs/lisa/starter-lisa.json herunterladen (Bilder stecken als Data-URL drin). */
function exportStarter() {
  sfx.clack('key');
  const cassettes = app.cassettes.map((c) => { const { starter, ...rest } = storage.normalizeCassette(c); return rest; });
  const groesse = ladeHerunter('starter-lisa.json', {
    _hinweis: 'Lisas Startkassetten, exportiert aus der App. Diese Datei nach designs/lisa/starter-lisa.json kopieren und dort die alte ersetzen (ANLEITUNG.md, Abschnitt 1b).',
    app: 'lisas-mixtape', design: 'lisa', version: 1, exportedAt: new Date().toISOString(), cassettes,
  });
  const mb = (groesse / 1e6).toFixed(1).replace('.', ',');
  if (groesse > 2.3e6) toast(`${cassettes.length} Kassetten gespeichert – aber ${mb} MB ist viel für Lisas Geräte, besser weniger Bilder`, 6500);
  else toast(`${cassettes.length} Kassetten als starter-lisa.json gespeichert`, 3500);
}

async function importBackup(file) {
  if (app.studio) await studioCancel();
  if (app.held) { app.held = null; }
  try {
    const json = JSON.parse(await file.text());
    const list = Array.isArray(json) ? json : json.cassettes;
    if (!Array.isArray(list)) throw new Error('kein Mixtape');
    let added = 0, updated = 0;
    for (const raw of list) {
      if (!raw || typeof raw !== 'object' || !raw.id) continue;
      const data = storage.starterUmbenennen(storage.normalizeCassette(raw));
      if (!data.videoId && !istMix(data)) continue;
      const i = app.cassettes.findIndex((c) => c.id === data.id);
      // Startkassetten eines ANDEREN Designs (z. B. Emilias Sicherung im Lisa-Design) nicht übernehmen
      if (data.starter && i < 0) continue;
      if (i >= 0 && app.cassettes[i].starter) data.starter = true;
      if (i >= 0) { app.cassettes[i] = data; updated++; } else { app.cassettes.push(data); added++; }
      const obj = ensureObj(data);
      obj.data = data;
      obj.update(clone(data));
    }
    const gespeichert = storage.saveCassettes(app.cassettes) !== false;
    show('#dlg-settings', false);
    setView('shelf');
    layout();
    if (!gespeichert) toast('Speicher voll – die Sicherung ist nur bis zum Schließen der App geladen 😕 (weniger/kleinere Bilder helfen)', 6000);
    else toast(`Sicherung geladen: ${added} neu, ${updated} aktualisiert ♥`, 3500);
  } catch (err) {
    console.warn('Sicherung', err);
    toast('Diese Datei ist keine Mixtape-Sicherung 🤔', 3500);
  }
}

// ---------------------------------------------------------------------------
// Android-Zurück-Taste: schließt Dialog / Hand / Gestalten statt die App zu beenden
// ---------------------------------------------------------------------------
let backGuard = false;
let schliesseDialog = (id) => show(id, false);
function armBack() {
  if (backGuard) return;
  try { history.pushState({ mixtape: 1 }, ''); backGuard = true; } catch { /* egal */ }
}
async function onBack() {
  // Mixtape-Link in der offenen App angetippt: Das meldet der Browser auch als „Zurück“, ist aber keins
  if (hatMixLink(location.hash)) return;
  backGuard = false;
  const openDlg = ['#dlg-confirm', '#dlg-mix', '#dlg-share', '#dlg-new', '#dlg-pick', '#dlg-settings'].find((id) => !$(id).classList.contains('hidden'));
  if (openDlg === '#dlg-confirm') { $('#confirm-no').click(); armBack(); return; }
  if (openDlg) { schliesseDialog(openDlg); armBack(); return; }
  if (app.view === 'studio' && app.studio) {
    armBack();
    const ok = await confirmDialog('Gestalten abbrechen? Deine Änderungen an dieser Kassette gehen verloren.');
    if (ok) studioCancel();
    return;
  }
  if (app.view === 'hand') { putBack(); armBack(); return; }
  if (app.view === 'desk') { setView('shelf'); armBack(); return; }
  // im Regal: nichts mehr offen → nächster Zurück-Druck beendet die App wie gewohnt
}

function resize() {
  const { W, H } = viewportSize();
  renderer.setSize(W, H, false);
  applyCamState(camera, cam.cur);
  if (!room) return;
  layout({ animate: false });
  if (app.view === 'hand') {
    const o = app.objs.get(app.held);
    if (o) place(o, handTransform(), false);
  } else if (app.view !== 'intro') {
    const g = app.view === 'shelf' ? shelfGoal() : app.view === 'desk' ? deskGoal() : studioGoal();
    setCamGoal(g, { instant: true });
  }
}

// ---------------------------------------------------------------------------
// Deck verdrahten
// ---------------------------------------------------------------------------
/** Rekorder-Zustand merken: welche Kassette steckt drin und wo steht das Band? */
let bandGesichert = 0;
function sichereRekorder() {
  const c = deck?.current;
  bandGesichert = performance.now();
  if (!c || deck.state === 'ejecting') { storage.saveDeck(null); return; }
  const { time, duration } = deck.progress;
  storage.saveDeck({ id: c.id, time, duration, seite: deck.seite });
}
/** Seite wird verlassen oder geht in den Hintergrund (iPhone beendet Apps oft ohne weitere Warnung). */
function allesSichern() {
  if (!deck) return;
  sichereRekorder();
  sichereEntwurf(true);
  storage.nachsichern();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') allesSichern(); });
window.addEventListener('pagehide', allesSichern);

/** Was gerade läuft: bei Mixtapes Seite + Song an der Bandstelle. */
function zeigeTitel() {
  const s = deck.song, c = deck.current;
  const t = !c ? 'Keine Kassette drin' : s ? `${s.seite ? 'B' : 'A'}${s.nr + 1} · ${s.title || displayTitle(c)}` : displayTitle(c);
  const e = $('#now-title');
  if (e.textContent !== t) e.textContent = t;
}
function zeigeUmdrehen() {
  const f = $('#deck-flip');
  show(f, !!deck.current && istMix(deck.current));
  f.textContent = `↻ Umdrehen auf Seite ${deck.seite ? 'A' : 'B'}`;
  f.disabled = !deck.hatAndereSeite;
}

function wireDeck() {
  deck.addEventListener('seite', () => { ytWrap.classList.remove('yt-error'); zeigeUmdrehen(); zeigeTitel(); sichereRekorder(); });
  deck.addEventListener('state', (e) => {
    const s = e.detail.state;
    recorder.setScreenOn(!!deck.current);
    if (s === 'playing') { ytWrap.classList.remove('yt-error'); disableScreenTap(); }
    updateHint();
    sichereRekorder();
  });
  deck.addEventListener('keys', (e) => {
    const latched = e.detail.latched;
    recorder.releaseKeys();
    if (latched) recorder.pressKey(latched, true);
    syncKeysUI(latched);
  });
  deck.addEventListener('inserted', () => {
    ytWrap.classList.remove('yt-error');
    zeigeTitel();
    zeigeUmdrehen();
    if (app.view === 'desk') setCamGoal(deskGoal(), { duration: 400 }); // mit Umdreh-Taste ist das Feld höher
    recorder.setScreenOn(true);
  });
  deck.addEventListener('ejected', () => {
    ytWrap.classList.remove('yt-error');
    zeigeTitel();
    zeigeUmdrehen();
    $('#now-time').textContent = '0:00';
    $('#now-bar').style.width = '0%';
    recorder.setScreenOn(false);
  });
  deck.addEventListener('progress', (e) => {
    const { p, time, duration } = e.detail;
    $('#now-bar').style.width = (Math.max(0, Math.min(1, p || 0)) * 100).toFixed(1) + '%';
    $('#now-time').textContent = duration ? `${fmtTime(time)} / ${fmtTime(duration)}` : fmtTime(time);
    const o = app.inDeck && app.objs.get(app.inDeck);
    if (o) zeigeBand(o, Math.max(0, Math.min(1, p || 0)));
    zeigeTitel();
    const c = deck.current;
    if (c && !c.dauer && !istMix(c) && deck.state === 'playing' && duration > 0) merkeDauer(c.id, duration);
    if (deck.state === 'playing' && performance.now() - bandGesichert > 4000) sichereRekorder();
  });
  deck.addEventListener('stack', () => {
    renderStack();
    if (!$('#dlg-pick').classList.contains('hidden')) renderPicker();
    layout();
  });
  deck.addEventListener('error', (e) => {
    toast(e.detail.message || 'Da ist was schiefgelaufen', 4500);
    if (deck.current) ytWrap.classList.add('yt-error');
  });
  deck.addEventListener('hint', (e) => {
    if (player && !player._isReady) {
      toast('Keine Verbindung zu YouTube – Musik braucht Internet 📶', 4500);
      player.retry?.();
      return;
    }
    toast(e.detail.message, 4500);
    if (e.detail.code === 'autoplay-blocked' || /tippe/i.test(e.detail.message || '')) enableScreenTap();
  });
  deck.addEventListener('ended', (e) => {
    if (e.detail.umdrehen) toast('Klack – Seite A ist zu Ende. Dreh die Kassette um ↻', 5000);
    else if (!deck.stack.length) toast('Klack – Seite zu Ende ♥');
  });
}

// ---------------------------------------------------------------------------
// Render-Loop
// ---------------------------------------------------------------------------
let last = performance.now();
let lastRender = 0;
let vu = 0;
function isIdle() {
  const s = deck?.state;
  return !ptr && activeTweens() === 0 && s !== 'playing' && s !== 'ff' && s !== 'rew'
    && app.view !== 'hand' && app.view !== 'studio' && Math.abs(app.rot.vy) < 0.01;
}
function frame(now) {
  // Im Leerlauf nur ~20 Bilder pro Sekunde (schont Akku), sonst volle Rate
  if (isIdle() && now - lastRender < 48) return;
  lastRender = now;
  if (!isIdle()) adaptResolution(now - last);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateTweens(now);

  // Finger-Drehung mit Schwung
  const r = app.rot;
  if (!ptr && (app.view === 'studio' || app.view === 'hand')) {
    r.y += r.vy * dt;
    r.x = THREE.MathUtils.clamp(r.x + r.vx * dt, -1.1, 1.1);
    r.vy *= Math.pow(0.12, dt);
    r.vx *= Math.pow(0.05, dt);
    if (app.view === 'hand' && Math.abs(r.vy) < 0.25) r.vy += (0.25 * Math.sign(r.vy || 1) - r.vy) * dt; // sanftes Weiterdrehen
  }
  if (app.view === 'studio' && app.studio && !app.locked.has(app.studio.draft.id)) {
    app.studio.obj.group.quaternion.copy(studioQuat());
  }
  if (app.view === 'hand' && app.held) {
    const o = app.objs.get(app.held);
    if (o && !isTweeningObj(o)) {
      const base = handTransform();
      o.group.position.copy(base.pos);
      o.group.position.y += Math.sin(now / 600) * 0.02;
      o.group.quaternion.copy(base.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r.x, r.y, 0, 'YXZ')));
    }
  }

  applyCamState(camera, cam.cur);
  room.tick(dt, now / 1000);
  recorder.tick(dt);
  sichtbarkeit();
  app.addSlot.userData.tick?.(dt, now / 1000);
  for (const o of app.objs.values()) o.tick(dt);

  const cur = app.inDeck && app.objs.get(app.inDeck);
  const s = deck.state;
  const sp = s === 'playing' ? 1 : s === 'ff' ? 6 : s === 'rew' ? -6 : 0;
  if (cur && sp) cur.spin(dt, deck.seite === 1 ? -sp : sp);
  const target = s === 'playing' ? 0.35 + Math.random() * 0.55 : 0;
  vu += (target - vu) * Math.min(1, dt * 12);
  recorder.setVU(vu);

  renderer.render(scene, camera);
  positionYT();
}
function isTweeningObj(o) { return flyingIds.has(o.data.id); }

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
async function init() {
  // Erst die gespeicherten Werte holen, dann die Bedienung aufbauen (die Regler lesen ihre Einstellungen sofort)
  storage.beiSpeicherfehler(() => toast('Speicher voll – die letzte Änderung bleibt nur bis zum Schließen der App 😕', 5000));
  await storage.oeffnen();
  wireUI();
  const { W, H } = viewportSize();
  renderer.setSize(W, H, false);

  room = createRoom(scene);
  recorder = createRecorder();
  room.desk.recorderAnchor.add(recorder.group);
  scene.updateMatrixWorld(true);
  recorderBox = new THREE.Box3().setFromObject(recorder.group);
  if (GRUNGE) recorderBox.max.y += 1; // Platz über dem Rekorder lassen, damit Neon-Schild und Poster im Bild bleiben

  app.addSlot = createAddSlot();
  scene.add(app.addSlot);

  const [cassettes] = await Promise.all([
    storage.loadCassettes(),
    preloadCassetteAssets().catch((e) => console.warn('Assets', e)),
  ]);
  app.cassettes = cassettes;
  for (const c of app.cassettes) ensureObj(c);

  player = new YTPlayer($('#yt-player'));
  // Auf dem Startbildschirm nur melden, wenn das Gerät wirklich offline ist – sonst war es bloß langsam,
  // und beim ersten ▶ wird die Verbindung ohnehin neu versucht (mit eigener Meldung).
  player.ready?.catch?.(() => (app.view !== 'intro' || navigator.onLine === false) && toast('Keine Verbindung zu YouTube – Musik braucht Internet 📶', 5000));
  deck = new Deck({
    player, sfx,
    getCassette: byId,
    animator: { insert: animInsert, eject: animEject, umdrehen: animUmdrehen },
    storage,
  });
  wireDeck();
  renderStack();
  recorder.setScreenOn(false);
  // Rekorder wie beim letzten Mal: Kassette steckt noch drin, das Band steht an der alten Stelle
  const war = storage.loadDeck(), drin = war && byId(war.id);
  if (drin) {
    app.inDeck = drin.id;
    if (!deck.restore(drin, war)) app.inDeck = null;
    else if (deck.stack.includes(drin.id)) deck.removeFromStack(drin.id);
  }

  layout({ animate: false });
  // Start: weite Einstellung auf das ganze Zimmer
  const sg = shelfGoal();
  const wide = { pos: sg.target.clone().add(new V3(3.5, 1.5, 16)), target: sg.target.clone().add(new V3(3, 0, 0)), offX: sg.offX, offY: sg.offY };
  copyCam(cam.cur, wide); cam.goal = wide;
  applyCamState(camera, cam.cur);
  renderer.setAnimationLoop(frame);


  // Über einen Mixtape-Link geöffnet? Dann ist das Mixtape das Geschenk.
  const mixLink = hatMixLink(location.hash) ? location.hash : '';
  const geschenk = mixLink ? await mixAusLink(mixLink) : null;
  if (geschenk) {
    const c = storage.normalizeCassette(geschenk.data), n = songZahl(c);
    $('.gift-card h1').textContent = c.title || 'Mixtape';
    $('#gift-text').textContent = (`${c.von ? `${c.von} hat dir ein Mixtape aufgenommen` : 'Ein Mixtape für dich'}. ${n} ${n === 1 ? 'Song' : 'Songs'}, ${Math.max(1, Math.round((laengeVon(c.seiten[0]) + laengeVon(c.seiten[1])) / 60))} Minuten`);
  }
  /** Zimmer betreten: angefangene Kassette fortsetzen, dann ein mitgebrachtes Mixtape auspacken. */
  const rein = async (dauer) => {
    const imStudio = setzeEntwurfFort();
    const da = imStudio ? null : setView('shelf', dauer ? { duration: dauer } : { instant: true });
    if (!mixLink) { if (design.gast) leereAdresse(); return; }
    await da;
    const ok = await nimmMixtape(mixLink, { zeigen: !imStudio });
    leereAdresse();
    if (!ok) toast('Der Mixtape-Link ist nicht vollständig – lass ihn dir nochmal schicken', 6000);
  };

  const btn = $('#gift-open');
  btn.disabled = false;
  btn.textContent = 'Auspacken 🎁';
  // Vorschau-Modus (Design-Editor): ?direkt=1&ansicht=shelf|desk → ohne Auspacken direkt hinein
  const qs = new URLSearchParams(location.search);
  if (qs.get('direkt') === '1') {
    $('#gift').classList.add('hidden');
    const v = qs.get('ansicht') === 'desk' ? 'desk' : 'shelf';
    storage.dauerhaft();
    if (v === 'desk') { setView(v, { instant: true }); setzeEntwurfFort(); } else rein(0);
    return;
  }
  btn.addEventListener('click', () => {
    sfx.unlock();
    sfx.clack('insert');
    $('#gift').classList.add('gone');
    setTimeout(() => $('#gift').classList.add('hidden'), 700);
    storage.dauerhaft();
    rein(1800);
  }, { once: true });
}

init().catch((err) => {
  console.error(err);
  $('#gift-text').textContent = 'Uups – da hat was nicht geklappt. Bitte neu laden.';
  $('#gift-open').textContent = 'Neu laden';
  $('#gift-open').disabled = false;
  $('#gift-open').onclick = () => location.reload();
});

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !new URLSearchParams(location.search).has('nosw')) {
  // design.js lädt vorab per await – das load-Ereignis kann daher schon vorbei sein
  const registerSW = () => navigator.serviceWorker.register(design.gast ? './sw.js?gast' : './sw.js').catch((e) => console.warn('SW', e));
  if (document.readyState === 'complete') registerSW();
  else window.addEventListener('load', registerSW);
}

// Für Tests
window.__mixtape = { app, get deck() { return deck; }, get player() { return player; }, get recorder() { return recorder; }, setView, layout, blaettern, camera, cam, pickables: () => pickables(), raycaster, get flying() { return flyingIds.size; }, design, grain, freeRect: () => freeRect(), stickerSel: () => stickerMode.sel };
