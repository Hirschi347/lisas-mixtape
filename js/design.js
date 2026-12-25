// Design-System: lädt das aktive Design (Theme) aus designs/<name>/design.json.
//
// Welches Design aktiv ist, entscheidet diese Reihenfolge (das Erste, was passt, gewinnt):
//   1. FESTES_DESIGN (unten) – ist es gesetzt, zählt NUR das, alles andere wird ignoriert
//   2. ?design=lisa in der Adresse (zum schnellen Ausprobieren)
//   3. Entwickler-Schalter in den Einstellungen (localStorage „mixtapeEntwicklerDesign“)
//   4. designs/aktiv.json ({"design": "emilia"})
// Alles, was in design.json fehlt, nimmt automatisch den Standardwert aus dem Code –
// ein Design muss also nur die Dinge enthalten, die anders sein sollen.

const NAME_RE = /^[a-z0-9-]{1,40}$/;

// TODO VOR UEBERGABE: FESTES_DESIGN = 'lisa' setzen.
// Dann ist Lisas Design fest eingestellt: ?design=, Entwickler-Wahl und aktiv.json werden ignoriert,
// und der Bereich „Entwickler: Design“ in den Einstellungen verschwindet von selbst.
// null = Design ist umschaltbar (nur für Emilia zum Ausprobieren).
export const FESTES_DESIGN = 'lisa';

/** true = Entwickler-Schalter in den Einstellungen anzeigen (nur solange kein festes Design gesetzt ist). */
export const ENTWICKLER_SCHALTER = FESTES_DESIGN === null;

/** Designs, zwischen denen der Entwickler-Schalter wechselt. */
export const DESIGN_AUSWAHL = [
  { id: 'emilia', name: 'Emilia' },
  { id: 'lisa', name: 'Lisa' },
];

/**
 * Empfänger-Modus („Gast“): Wer die App zum ersten Mal über einen Mixtape-Link öffnet, bekommt ein neutrales Zimmer –
 * ohne eigene Polaroids, Widmung und Startkassetten. Das Gerät merkt sich das. Geräte, auf denen die App schon
 * benutzt wurde (Lisa), bleiben immer, wie sie sind. Notausgang: ?lisa in der Adresse macht wieder Lisas Zimmer daraus.
 * Solange der Entwickler-Schalter da ist, zeigt ?gast=1 eine Vorschau mit eigenem, leerem Regal.
 */
const GAST_KEY = 'mixtapeGast';
const GAST_TEXTE = {
  appName: 'Mixtape', marke: ['Mein', 'Mixtape'], geschenkTitel: 'Mixtape', geschenkText: 'Dein Kassettenregal', widmung: '',
  rekorderBildschirm: 'MIX', kassettenRueckseite: 'Mixtape', zettel: [['Music', 'for Life'], ['lauter', 'drehen!!']],
};
function istGast(params, speicherName) {
  let ls = null;
  try { ls = localStorage; } catch { /* Privatmodus */ }
  const mitLink = params.has('gast') || location.hash.includes('#mix=');
  try {
    if (params.has('lisa')) { ls?.removeItem(GAST_KEY); return false; }
    if (ENTWICKLER_SCHALTER) return params.has('gast');
    if (ls?.getItem(GAST_KEY) === '1') return true;
    if (!mitLink) return false;
    for (let i = 0; i < (ls?.length || 0); i++) if (ls.key(i).startsWith(speicherName + '.v1.')) return false;
    ls?.setItem(GAST_KEY, '1');
  } catch { /* nicht speicherbar – dann hält ?gast in der Adresse den Modus */ }
  return mitLink;
}

const ENTWICKLER_KEY = 'mixtapeEntwicklerDesign';

function leseEntwicklerDesign() {
  try {
    const v = localStorage.getItem(ENTWICKLER_KEY);
    return v && NAME_RE.test(v) ? v : null;
  } catch {
    return null; // Privatmodus o. ä.
  }
}

/**
 * Entwickler-Schalter: Design merken und die Seite neu laden.
 * Ein ?design=-Parameter in der Adresse würde die Wahl überstimmen, deshalb wird er entfernt.
 * Die Kassetten gehen dabei nicht verloren – jedes Design hat seine eigene Sammlung (speicherName).
 */
export function setzeEntwicklerDesign(name) {
  if (!ENTWICKLER_SCHALTER || !NAME_RE.test(name || '')) return false;
  try { localStorage.setItem(ENTWICKLER_KEY, name); } catch { return false; }
  const url = new URL(location.href);
  url.searchParams.delete('design');
  url.searchParams.delete('entwurf');
  location.replace(url.toString());
  return true;
}
const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof location !== 'undefined';

/** Grundwerte (= Emilias Original-Design). Farben der 3D-Szene haben ihre Standards in den Szene-Dateien. */
const BASE = {
  id: 'emilia',
  speicherName: 'lisasMixtape',
  texte: {},
  farben: {},
};

function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

/** Tiefes Zusammenführen: b überschreibt a, Arrays werden ersetzt. */
export function merge(a, b) {
  if (!isObj(b)) return a;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (k.startsWith('_')) continue; // _hilfe-Felder sind nur Erklärungen
    out[k] = isObj(v) && isObj(a?.[k]) ? merge(a[k], v) : v;
  }
  return out;
}

async function fetchJSON(url) {
  try {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

async function load() {
  const params = new URLSearchParams(location.search);
  let name = FESTES_DESIGN && NAME_RE.test(FESTES_DESIGN) ? FESTES_DESIGN : null;
  if (!name) {
    name = params.get('design');
    if (!name || !NAME_RE.test(name)) name = leseEntwicklerDesign();
  }
  if (!name) {
    const cfg = await fetchJSON('./designs/aktiv.json');
    name = cfg && NAME_RE.test(cfg.design || '') ? cfg.design : 'emilia';
  }
  let d = await fetchJSON(`./designs/${name}/design.json`);
  if (!d) {
    console.warn(`[design] designs/${name}/design.json fehlt oder ist kein gültiges JSON – nehme Standard.`);
    d = {};
  }
  // Entwurf aus dem Design-Editor (nur Vorschau, gleiche Herkunft): ?entwurf=1
  if (params.get('entwurf') === '1') {
    try {
      const draft = JSON.parse(localStorage.getItem('mixtapeDesignEntwurf.' + name) || 'null');
      if (draft) d = draft;
    } catch { /* egal */ }
  }
  const out = merge(BASE, d);
  out.id = name;
  if (!out.speicherName || typeof out.speicherName !== 'string') out.speicherName = 'mixtape-' + name;
  out.gast = istGast(params, out.speicherName);
  if (out.gast) {
    out.texte = { ...out.texte, ...GAST_TEXTE };
    if (ENTWICKLER_SCHALTER) out.speicherName += '-gast';
  }
  return out;
}

export const design = isBrowser ? await load() : merge(BASE, {});

/** Farbtabelle eines Bereichs: Standardwerte aus dem Code, überschrieben vom Design. */
export function farben(bereich, standard) {
  return merge(standard, design.farben?.[bereich]);
}

/** Text aus dem Design oder Standard. */
export function text(key, standard) {
  const v = design.texte?.[key];
  return v === undefined || v === null ? standard : v;
}

/** Pfad zu einer Datei des aktiven Designs, z. B. designPfad('starter.json'). */
export function designPfad(datei) {
  return `./designs/${design.id}/${datei}`;
}
