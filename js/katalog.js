// Katalog: alle Auswahl-Listen fürs Gestalten (Runde 2).
// Gemeinsamer "Vertrag" zwischen Oberfläche (main.js) und 3D-Kassette (scene/cassette.js):
// IDs hier NIE umbenennen, sonst passen gespeicherte Kassetten nicht mehr. Neue Einträge anhängen ist ok.

/** Höchstzahl Perlen auf der Schnur (reicht für Namen wie „LISA ♥ 2026“ nicht ganz – 10 ist das Maß). */
export const MAX_BEADS = 10;

/** Erlaubte Zeichen für Buchstabenperlen und den Buchstaben-Anhänger (ein Zeichen, schon großgeschrieben). */
export const LETTER_RE = /^[A-Z0-9ÄÖÜ♥★!?&+#.*\-]$/;

/** Perlenformen. 'letter' braucht zusätzlich einen Buchstaben (bead.l). */
export const BEAD_SHAPES = [
  { id: 'round', name: 'Rund' },
  { id: 'heart', name: 'Herz' },
  { id: 'star', name: 'Stern' },
  { id: 'cube', name: 'Würfel' },
  { id: 'letter', name: 'Buchstabe' },
];

/** Perlen-Materialien (wie die 3D-Perle glänzt). */
export const BEAD_MATERIALS = [
  { id: 'glossy', name: 'Glänzend' },
  { id: 'matte', name: 'Matt' },
  { id: 'pearl', name: 'Perlmutt' },
  { id: 'clear', name: 'Durchsichtig' },
  { id: 'metal', name: 'Metallic' },
  { id: 'wood', name: 'Holz' },
];

/** Fertige Perlen zum Antippen, in Gruppen. c = Farbe, m = Material. */
export const BEAD_PRESETS = [
  { group: 'Knallig', items: [
    { c: '#ff4fa3', m: 'glossy' }, { c: '#3ff0ff', m: 'glossy' }, { c: '#fff36b', m: 'glossy' }, { c: '#b6ff5c', m: 'glossy' },
    { c: '#ff7b54', m: 'glossy' }, { c: '#8a5cff', m: 'glossy' }, { c: '#ffffff', m: 'glossy' }, { c: '#1d1b22', m: 'glossy' },
  ] },
  { group: 'Pastell', items: [
    { c: '#ffc4dd', m: 'matte' }, { c: '#c9b6ff', m: 'matte' }, { c: '#a8e6ff', m: 'matte' }, { c: '#b9f3d6', m: 'matte' },
    { c: '#fff1a8', m: 'matte' }, { c: '#ffd2b5', m: 'matte' },
  ] },
  { group: 'Gedeckt', items: [
    { c: '#8e2f2b', m: 'matte' }, { c: '#c9962b', m: 'matte' }, { c: '#2f6b6b', m: 'matte' }, { c: '#a4532a', m: 'matte' },
    { c: '#4a4f45', m: 'matte' }, { c: '#6b5a7a', m: 'matte' }, { c: '#2b2b2e', m: 'matte' }, { c: '#cfc6b4', m: 'matte' },
  ] },
  { group: 'Holz', items: [
    { c: '#d8b083', m: 'wood' }, { c: '#a8713f', m: 'wood' }, { c: '#6b4226', m: 'wood' },
  ] },
  { group: 'Perlmutt', items: [
    { c: '#f7f1e8', m: 'pearl' }, { c: '#f6dfe8', m: 'pearl' }, { c: '#e3e7f2', m: 'pearl' },
  ] },
  { group: 'Durchsichtig', items: [
    { c: '#eef6ff', m: 'clear' }, { c: '#ff8fc4', m: 'clear' }, { c: '#7fc8ff', m: 'clear' }, { c: '#8fe3b0', m: 'clear' },
    { c: '#ffd36b', m: 'clear' }, { c: '#4a4a52', m: 'clear' }, { c: '#c44a3a', m: 'clear' },
  ] },
  { group: 'Metallic', items: [
    { c: '#dcdde2', m: 'metal', name: 'Silber' }, { c: '#f0b93a', m: 'metal', name: 'Gold' }, { c: '#eba79c', m: 'metal', name: 'Rosé' },
    { c: '#c8693a', m: 'metal', name: 'Kupfer' }, { c: '#565b66', m: 'metal', name: 'Gunmetal' },
  ] },
];

/** Anhänger am Ende der Schnur. 'none' = kein Anhänger, 'letter' braucht charm.pendantLetter. */
export const PENDANTS = [
  { id: 'none', name: 'Keiner' },
  { id: 'heart', name: 'Herz' },
  { id: 'star', name: 'Stern' },
  { id: 'moon', name: 'Mond' },
  { id: 'cherry', name: 'Kirsche' },
  { id: 'smiley', name: 'Smiley' },
  { id: 'bolt', name: 'Blitz' },
  { id: 'note', name: 'Musiknote' },
  { id: 'pick', name: 'Plektrum' },
  { id: 'letter', name: 'Buchstabe' },
];

/** Gehäuse-Arten. Bei 'clear' ist shellColor die Tönung des Plastiks. */
export const SHELL_TYPES = [
  { id: 'solid', name: 'Farbig' },
  { id: 'clear', name: 'Durchsichtig' },
];

/** Tönungen für durchsichtige Gehäuse. */
export const CLEAR_TINTS = [
  { name: 'Klar', c: '#eef3f6' },
  { name: 'Rauchig', c: '#4a4a52' },
  { name: 'Rosa', c: '#ff9ec7' },
  { name: 'Blau', c: '#7fc8ff' },
  { name: 'Grün', c: '#8fe3b0' },
  { name: 'Gelb', c: '#ffd36b' },
  { name: 'Lila', c: '#b9a0ff' },
  { name: 'Rot', c: '#c44a3a' },
];

/** Schriften fürs Etikett. css = font-family für Canvas/CSS. '' bei labelFont = Standard des Designs. */
export const LABEL_FONTS = [
  { id: 'marker', name: 'Marker', css: '"Permanent Marker", cursive' },
  { id: 'typewriter', name: 'Schreibmaschine', css: '"Special Elite", monospace' },
  { id: 'stencil', name: 'Stencil', css: '"Stardos Stencil", sans-serif' },
  { id: 'scrawl', name: 'Gekritzel', css: '"Rock Salt", cursive' },
  { id: 'round', name: 'Rund', css: '"Fredoka", sans-serif' },
];

/** Eigene Bilder: werden vor dem Speichern verkleinert (längste Seite, JPEG-Qualität, max. Länge der data-URL). */
export const IMAGE_LIMITS = { maxSide: 640, quality: 0.78, maxChars: 350000 };

/** Etikett-Vorlagen (Runde 3). '' = bisheriges Etikett des Designs. farbe/schrift = Vorschlag beim Antippen,
 *  beides lässt sich danach frei ändern. Gezeichnet werden sie in js/scene/etiketten.js. */
export const LABEL_STYLES = [
  { id: '', name: 'Standard' },
  { id: 'liniert', name: 'Klassisch liniert', farbe: '#f6efdc', schrift: 'marker' },
  { id: 'retro', name: 'Retro-Streifen', farbe: '#f6e6c2', schrift: 'round' },
  { id: 'index', name: 'Index', farbe: '#f7f5ee', schrift: 'typewriter' },
  { id: 'krepp', name: 'Malerkrepp', farbe: '#e6cb92', schrift: 'marker' },
  { id: 'kraft', name: 'Kraftpapier', farbe: '#bd9160', schrift: 'typewriter' },
  { id: 'silber', name: 'Silberstift', farbe: '#17161a', schrift: 'scrawl' },
  { id: 'kopie', name: 'Fotokopie', farbe: '#eeeeea', schrift: 'stencil' },
  { id: 'karo', name: 'Schachbrett', farbe: '#f5f1e6', schrift: 'stencil' },
  { id: 'absperr', name: 'Absperrband', farbe: '#f5c518', schrift: 'stencil' },
  { id: 'ticket', name: 'Konzertticket', farbe: '#f3dcab', schrift: 'stencil' },
];

/** Zusatzfarben (Runde 3) – kommen in beiden Designs hinter die Farben aus design.json. */
export const SHELL_EXTRA = [
  { name: 'Schwarz', c: '#141316' }, { name: 'Olive', c: '#6b6b35' }, { name: 'Rost', c: '#b2522a' }, { name: 'Bordeaux', c: '#6a1f2e' },
  { name: 'Petrol', c: '#1f5f66' }, { name: 'Senf', c: '#d2a02c' }, { name: 'Silbergrau', c: '#b4b6bb' },
];
export const LABEL_EXTRA = [
  { name: 'Weiß', c: '#ffffff' }, { name: 'Gelb', c: '#f7d038' }, { name: 'Rot', c: '#d0342c' }, { name: 'Blau', c: '#2f62b5' },
  { name: 'Schwarz', c: '#17161a' }, { name: 'Kraftpapier', c: '#bd9160' },
  { name: 'Neongrün', c: '#5dff3b' }, { name: 'Neonpink', c: '#ff2fa0' }, { name: 'Neonorange', c: '#ff7a1a' }, { name: 'Neongelb', c: '#eaff2b' },
];
