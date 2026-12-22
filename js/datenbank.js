// datenbank.js – kleiner Schlüssel-Wert-Speicher in IndexedDB (mehr Platz als localStorage, wird auf iPhone/iPad
// zuverlässiger behalten). Jeder Eintrag: { v: Text, t: Zeitstempel }. Kann das Gerät kein IndexedDB
// (Privatmodus, sehr alte Browser), liefern alle Funktionen einfach „geht nicht“ – dann bleibt localStorage.
const NAME = 'lisas-mixtape', FACH = 'werte';
let db = null;
let laeuft = null;

function verbinden() {
  if (db) return Promise.resolve(db);
  if (laeuft) return laeuft;
  laeuft = new Promise((fertig) => {
    let req;
    try { req = globalThis.indexedDB?.open(NAME, 1); } catch { /* gesperrt */ }
    if (!req) { fertig(null); return; }
    const uhr = setTimeout(() => fertig(null), 4000); // Safari antwortet selten gar nicht
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(FACH)) req.result.createObjectStore(FACH); };
    req.onsuccess = () => {
      clearTimeout(uhr);
      db = req.result;
      db.onversionchange = () => { db?.close(); db = null; };
      db.onclose = () => { db = null; };
      fertig(db);
    };
    req.onerror = req.onblocked = () => { clearTimeout(uhr); fertig(null); };
  }).finally(() => { laeuft = null; });
  return laeuft;
}

/** Alle Einträge, deren Schlüssel mit prefix beginnt: Map(Schlüssel → {v, t}); null = IndexedDB geht nicht. */
export async function alles(prefix) {
  const d = await verbinden();
  if (!d) return null;
  return new Promise((fertig) => {
    const aus = new Map();
    try {
      const req = d.transaction(FACH, 'readonly').objectStore(FACH).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) { fertig(aus); return; }
        if (String(c.key).startsWith(prefix) && typeof c.value?.v === 'string') aus.set(c.key, c.value);
        c.continue();
      };
      req.onerror = () => fertig(null);
    } catch { fertig(null); }
  });
}

/** Sofort schreiben. Ist die Verbindung schon offen, startet der Schreibvorgang noch im selben Moment. */
export async function schreibe(key, eintrag, nochmal = true) {
  const d = db || await verbinden();
  if (!d) return false;
  const ok = await new Promise((fertig) => {
    try {
      const tx = d.transaction(FACH, 'readwrite');
      tx.objectStore(FACH).put(eintrag, key);
      tx.oncomplete = () => fertig(true);
      tx.onerror = tx.onabort = () => fertig(false);
      tx.commit?.();
    } catch { db = null; fertig(null); } // Verbindung verloren (iOS nach dem Aufwecken) → einmal neu verbinden
  });
  return ok === null ? (nochmal ? schreibe(key, eintrag, false) : false) : ok;
}
