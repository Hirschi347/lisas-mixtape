// mixtape-ui.js – Dialoge rund ums Mixtape: Songs auf Seite A/B aufnehmen, Songliste zeigen, per Link verschicken.
import { SEITE_MAX, SONGS_MAX, istMix, laengeVon, mixAlsLink } from './mixtape.js';
import { laenge, aufraeumen } from './laengen.js';
import { ENTWICKLER_SCHALTER } from './design.js';

const $ = (s) => document.querySelector(s);
const NAME = ['A', 'B'];
/** Adresse der App im Netz. Links von einem Laptop-Server (localhost) kann sonst niemand öffnen. */
const ONLINE = 'https://hirschi347.github.io/lisas-mixtape/';

function zeit(s) {
  s = Math.max(0, Math.round(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function el(tag, cls, inhalt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (inhalt !== undefined) e.textContent = inhalt;
  return e;
}

/**
 * @param {object} o
 * @param {(text:string) => string|null} o.parseId          YouTube-Link → Video-ID
 * @param {(videoId:string) => Promise<string|null>} o.holeTitel
 * @param {() => object[]} o.kassetten       alle Kassetten im Besitz
 * @param {() => string[]} o.stapel          ids der Kassetten auf dem Stapel neben dem Rekorder (oberste zuerst)
 * @param {(id:string, dauer:number) => void} o.merkeDauer  gemessene Länge an der Kassette speichern
 * @param {(sel:string, an?:boolean) => void} o.show
 * @param {(msg:string, ms?:number) => void} o.toast
 * @param {() => void} o.klack               Tastengeräusch
 * @param {{loadSettings:Function, saveSettings:Function}} o.storage
 */
export function createMixtapeUI({ kassetten, stapel, merkeDauer, parseId, holeTitel, show, toast, klack, storage }) {
  // ---------------------------------------------------------------- Aufnehmen
  let bau = null; // { seiten, seite, fertig, misst:Set, tot:Set, links:[] }
  let gemerkt = null; // Songs, wenn man zwischendurch auf „Normal“ schaut und wieder zurückkommt

  /**
   * Dialog öffnen. fertig(seiten) wird gerufen, wenn mindestens ein Song drauf ist und „Fertig“ gedrückt wurde.
   * normal() = neue Kassette: oben kann man zurück zu „Normal“ wechseln.
   */
  function aufnehmen(seiten, fertig, normal = null) {
    if (normal && gemerkt) seiten = gemerkt;
    gemerkt = null;
    bau = { seiten: [0, 1].map((i) => (seiten?.[i] || []).map((s) => ({ ...s }))), seite: 0, fertig, normal, misst: new Set(), tot: new Set(), links: [] };
    show('#mix-art', !!normal);
    $('#mix-h').textContent = normal ? 'Neue Kassette' : 'Songs ändern';
    reiter('wahl');
    $('#mix-links').textContent = '';
    neuerLink();
    status('');
    show('#dlg-mix');
    zeichne();
    $('#mix-quelle').scrollTop = 0;
    // Längen schon mal im Hintergrund holen, dann geht das Antippen ohne Warten
    for (const c of quellen()) if (!c.dauer) messe(c);
  }
  function schliessen() {
    if (!bau) return;
    bau = null;
    show('#dlg-mix', false);
    aufraeumen();
  }
  const quellen = () => kassetten().filter((c) => !istMix(c) && c.videoId);
  /** Einzelne Songs, die gerade auf dem Stapel neben dem Rekorder liegen, in Spielreihenfolge. */
  const vomStapel = () => { const alle = quellen(); return stapel().map((id) => alle.find((c) => c.id === id)).filter(Boolean); };

  /** Ganzen Stapel der Reihe nach aufnehmen; was auf die gewählte Seite nicht passt, kommt auf die andere. */
  async function nimmStapel() {
    const b = bau;
    if (b.stapelLaeuft) return;
    b.stapelLaeuft = true;
    klack();
    let drauf = 0, uebrig = 0, ohne = 0;
    const seite = b.seite;
    status('Nehme den Stapel auf …', 'ok');
    zeichneQuelle();
    for (const c of vomStapel()) {
      if (wo(c.videoId)) continue;
      const dauer = c.dauer || await messe(c, true);
      if (bau !== b) return;
      if (wo(c.videoId)) continue; // inzwischen selbst angetippt
      const song = { videoId: c.videoId, title: c.title || c.labelText || 'Ohne Titel', dauer };
      if (!dauer) ohne++; else if (!legeAuf(song, seite) || !legeAuf(song, 1 - seite)) drauf++; else uebrig++;
    }
    b.stapelLaeuft = false;
    zeichneQuelle();
    const songs = (n) => `${n} ${n === 1 ? 'Song' : 'Songs'}`;
    if (ohne) status(`${songs(drauf)} vom Stapel aufgenommen. Bei ${ohne} ${ohne === 1 ? 'Song' : 'Songs'} lässt sich die Länge nicht herausfinden – Internet da?`, 'err');
    else if (uebrig) status(`${songs(drauf)} vom Stapel aufgenommen, ${songs(uebrig)} ${uebrig === 1 ? 'passt' : 'passen'} nicht mehr drauf.`, 'err');
    else status(`${songs(drauf)} vom Stapel aufgenommen ✓`, 'ok');
  }
  function status(msg, cls = '') {
    const s = $('#mix-status');
    s.textContent = msg;
    s.className = 'status ' + cls;
  }

  async function messe(c, zuerst = false) {
    const b = bau;
    const d = await laenge(c.videoId, zuerst);
    if (d > 0) merkeDauer(c.id, d);
    if (bau !== b) return 0;
    if (d > 0) b.tot.delete(c.videoId); else b.tot.add(c.videoId);
    zeichneQuelle();
    return d;
  }

  function wo(videoId) {
    for (const i of [0, 1]) { const nr = bau.seiten[i].findIndex((s) => s.videoId === videoId); if (nr >= 0) return { seite: i, nr }; }
    return null;
  }

  async function antippen(c) {
    klack();
    const da = wo(c.videoId);
    if (da) { bau.seiten[da.seite].splice(da.nr, 1); status(''); zeichne(); wartendeLinks(); return; }
    const b = bau, seite = bau.seite;
    let dauer = c.dauer || 0;
    if (!dauer) {
      if (b.misst.has(c.videoId)) return;
      b.misst.add(c.videoId);
      b.tot.delete(c.videoId);
      status('Messe, wie lang der Song ist …', 'ok');
      zeichneQuelle();
      dauer = await messe(c, true);
      b.misst.delete(c.videoId);
      if (bau !== b) return;
      zeichneQuelle();
      if (!dauer) { status('Die Länge dieses Songs lässt sich gerade nicht herausfinden – Internet da? Sonst nimm einen anderen.', 'err'); return; }
      if (wo(c.videoId)) return;
    }
    const problem = legeAuf({ videoId: c.videoId, title: c.title || c.labelText || 'Ohne Titel', dauer }, seite);
    status(problem, 'err');
  }

  /** Song ans Ende einer Seite hängen. Rückgabe: '' = drauf, sonst der Grund, warum es nicht geht. */
  function legeAuf(song, seite) {
    const liste = bau.seiten[seite];
    const frei = SEITE_MAX - laengeVon(liste);
    if (song.dauer > SEITE_MAX) return 'Der Song ist länger als 45 Minuten – der passt auf keine Seite.';
    if (song.dauer > frei || liste.length >= SONGS_MAX) {
      const andere = 1 - seite;
      const tipp = song.dauer <= SEITE_MAX - laengeVon(bau.seiten[andere]) ? ` Auf Seite ${NAME[andere]} passt er noch.` : '';
      return `Seite ${NAME[seite]} hat nur noch ${zeit(frei)} Platz, der Song dauert ${zeit(song.dauer)}.${tipp}`;
    }
    liste.push(song);
    zeichne();
    if (bau.seite === seite) { const band = $('#mix-band'); band.scrollTop = band.scrollHeight; }
    return '';
  }

  // ---------- YouTube-Links: jedes Feld gehört zu höchstens einem Song auf dem Band ----------
  /** Neues leeres Link-Feld. Ein gültiger Link landet von selbst auf der Seite, die gerade gewählt ist. */
  function neuerLink() {
    const b = bau;
    const z = { song: null, nr: 0, uhr: 0, laeuft: null, kaputt: false, doppelt: '', wartet: false };
    const box = el('div', 'mix-link'), feld = el('div', 'field');
    z.feld = el('input');
    z.feld.type = 'url'; z.feld.inputMode = 'url'; z.feld.autocomplete = 'off';
    z.feld.placeholder = 'https://youtu.be/…';
    z.feld.setAttribute('aria-label', `YouTube-Link ${b.links.length + 1}`);
    z.info = el('p', 'status');
    z.sag = (msg, cls = '') => { z.info.textContent = msg; z.info.className = 'status ' + cls; };
    z.feld.addEventListener('input', () => {
      status('');
      clearTimeout(z.uhr);
      z.uhr = setTimeout(() => { z.uhr = 0; z.laeuft = pruefeLink(b, z); }, 350);
    });
    feld.append(z.feld);
    box.append(feld, z.info);
    $('#mix-links').append(box);
    b.links.push(z);
    return z;
  }

  async function pruefeLink(b, z) {
    const nr = ++z.nr; // wird inzwischen weitergetippt, zählt nur der letzte Stand
    const text = z.feld.value.trim();
    const id = parseId(text);
    if (z.song && z.song.videoId === id) return;
    if (z.song) { // Link geändert oder gelöscht → alter Song kommt vom Band
      const da = wo(z.song.videoId);
      z.song = null;
      if (da) { b.seiten[da.seite].splice(da.nr, 1); zeichne(); }
    }
    const nein = (msg) => { z.kaputt = true; z.sag(msg, 'err'); };
    z.kaputt = z.wartet = false; z.doppelt = '';
    if (!text) { z.sag(''); return; }
    if (!id) { nein('Das sieht nicht nach einem YouTube-Link aus'); return; }
    const doppelt = () => { if (!wo(id)) return false; z.doppelt = id; zeigeLinks(); return true; }; // kein Fehler: Der Song ist ja drauf
    if (doppelt()) return;
    const seite = b.seite;
    z.sag('Link erkannt ✓ – hole Titel und Länge …', 'ok');
    const [titel, dauer] = await Promise.all([holeTitel(id), laenge(id, true)]);
    if (bau !== b || nr !== z.nr || doppelt()) return;
    if (!dauer) { nein('Die Länge lässt sich nicht herausfinden – Internet da? Sonst nimm einen anderen Link.'); return; }
    const song = { videoId: id, title: (titel || 'YouTube-Song').slice(0, 80), dauer };
    const problem = legeAuf(song, seite);
    if (problem) { nein(problem); z.wartet = true; return; }
    z.song = song;
    zeigeLinks();
  }

  /** Unter jedem Feld zeigen, wo der Song liegt. Wurde er oben vom Band genommen, wird das Feld wieder leer. */
  function zeigeLinks() {
    for (const z of bau.links) {
      if (z.doppelt) {
        const da = wo(z.doppelt);
        if (da) z.sag(`Der Song ist schon drauf (${NAME[da.seite]}${da.nr + 1})`, 'ok');
        else { z.doppelt = ''; z.feld.value = ''; z.sag(''); }
      }
      if (!z.song) continue;
      const da = wo(z.song.videoId);
      if (da) z.sag(`✓ ${NAME[da.seite]}${da.nr + 1} · ${z.song.title}`, 'ok');
      else { z.song = null; z.feld.value = ''; z.sag(''); }
    }
  }

  /** Seite gewechselt oder Platz gemacht: Links, die vorhin nicht draufgepasst haben, nochmal versuchen. */
  function wartendeLinks() {
    for (const z of bau.links) if (z.wartet && !z.uhr) z.laeuft = pruefeLink(bau, z);
  }

  function zeichne() { zeichneSeiten(); zeichneBand(); zeichneQuelle(); zeigeLinks(); }
  function zeichneSeiten() {
    for (const b of document.querySelectorAll('#mix-seiten button')) {
      const i = +b.dataset.seite, l = laengeVon(bau.seiten[i]);
      b.setAttribute('aria-pressed', String(i === bau.seite));
      b.querySelector('span').textContent = l ? `noch ${zeit(SEITE_MAX - l)}` : '45 Min. frei';
      b.querySelector('u').style.width = Math.min(100, (l / SEITE_MAX) * 100).toFixed(1) + '%';
    }
  }
  /** Handy: zwischen „Songs aussuchen“ und „Reihenfolge“ umschalten (am Laptop sieht man beides). */
  function reiter(name) {
    $('.mix-karte').dataset.reiter = name;
    for (const b of document.querySelectorAll('#mix-reiter button')) b.setAttribute('aria-selected', String(b.dataset.reiter === name));
  }
  function zeichneBand() {
    const box = $('#mix-band'), liste = bau.seiten[bau.seite];
    box.textContent = '';
    $('#mix-reiter [data-reiter="band"]').textContent = `Reihenfolge ${NAME[bau.seite]}` + (liste.length ? ` (${liste.length})` : '');
    if (!liste.length) { box.append(el('p', 'mix-leer', `Seite ${NAME[bau.seite]} ist noch leer. Such dir Songs aus, sie laufen in der Reihenfolge, in der du sie antippst.`)); return; }
    liste.forEach((s, i) => {
      const z = el('div', 'mix-song');
      const hoch = el('button', 'mix-knopf', '▲');
      hoch.type = 'button'; hoch.disabled = i === 0;
      hoch.setAttribute('aria-label', `${s.title} weiter nach vorn`);
      hoch.addEventListener('click', () => { klack(); liste.splice(i - 1, 0, liste.splice(i, 1)[0]); zeichne(); });
      const weg = el('button', 'mix-knopf', '✕');
      weg.type = 'button';
      weg.setAttribute('aria-label', `${s.title} vom Band nehmen`);
      weg.addEventListener('click', () => { klack(); liste.splice(i, 1); status(''); zeichne(); wartendeLinks(); });
      z.append(el('span', 'nr', String(i + 1)), el('span', 'txt', s.title), el('span', 'zeit', zeit(s.dauer)), hoch, weg);
      box.append(z);
    });
  }
  function zeichneQuelle() {
    const box = $('#mix-quelle'), oben = box.scrollTop, alle = quellen(), stoss = vomStapel();
    box.textContent = '';
    const kopf = (text) => { const k = el('div', 'mix-kopf'); k.append(el('span', '', text)); box.append(k); return k; };
    if (stoss.length) {
      const k = kopf('Vom Stapel am Rekorder');
      if (stoss.length > 1) {
        const b = el('button', 'mix-alle', 'Alle nehmen');
        b.type = 'button'; b.id = 'mix-stapel';
        b.disabled = !!bau.stapelLaeuft || stoss.every((c) => wo(c.videoId));
        b.addEventListener('click', nimmStapel);
        k.append(b);
      }
    }
    const rest = alle.filter((c) => !stoss.includes(c));
    for (const c of [...stoss, ...rest]) {
      if (c === rest[0]) kopf(stoss.length ? 'Aus deinem Regal' : 'Deine Kassetten');
      const da = wo(c.videoId);
      const b = el('button', 'mix-zeile' + (da ? ' on' : ''));
      b.type = 'button';
      b.dataset.id = c.id;
      const dot = el('span', 'dot');
      dot.style.background = c.shellColor;
      const dauer = c.dauer ? zeit(c.dauer) : bau.tot.has(c.videoId) ? '?' : '…';
      b.append(dot, el('span', 'txt', c.title || c.labelText || 'Ohne Titel'), el('span', 'zeit', dauer), el('span', 'num', da ? NAME[da.seite] + (da.nr + 1) : '＋'));
      b.addEventListener('click', () => antippen(c));
      box.append(b);
    }
    if (!alle.length) box.append(el('p', 'status', 'Noch keine Kassetten im Regal – füg unten einfach YouTube-Links ein.'));
    box.scrollTop = oben;
  }

  for (const b of document.querySelectorAll('#mix-seiten button')) b.addEventListener('click', () => { klack(); bau.seite = +b.dataset.seite; status(''); zeichne(); wartendeLinks(); });
  for (const b of document.querySelectorAll('#mix-reiter button')) b.addEventListener('click', () => { klack(); reiter(b.dataset.reiter); });
  $('#mix-link-mehr').addEventListener('click', () => {
    klack();
    const z = neuerLink();
    z.feld.focus();
    $('#mix-link-mehr').scrollIntoView({ block: 'nearest' });
  });
  $('#mix-normal').addEventListener('click', () => {
    const { normal, seiten } = bau;
    schliessen();
    if (seiten[0].length || seiten[1].length) gemerkt = seiten;
    normal?.();
  });
  $('#mix-cancel').addEventListener('click', () => { klack(); schliessen(); });
  $('#mix-done').addEventListener('click', async () => {
    if (!bau) return;
    const b = bau;
    // Gerade eingefügte Links erst zu Ende prüfen, sonst fehlen sie auf der Kassette
    for (const z of b.links) if (z.uhr) { clearTimeout(z.uhr); z.uhr = 0; z.laeuft = pruefeLink(b, z); }
    if (b.links.some((z) => z.laeuft)) {
      status('Moment, ich prüfe noch die Links …', 'ok');
      await Promise.all(b.links.map((z) => z.laeuft));
      if (bau !== b) return;
      status('');
    }
    const kaputt = b.links.find((z) => z.kaputt);
    if (kaputt) { status('Ein Link hat nicht geklappt. Ändere ihn oder lösch ihn aus dem Feld.', 'err'); reiter('wahl'); kaputt.feld.scrollIntoView({ block: 'nearest' }); return; }
    if (!bau.seiten[0].length && !bau.seiten[1].length) { status('Tippe mindestens eine Kassette an oder füg einen YouTube-Link ein.', 'err'); return; }
    const { seiten, fertig } = bau;
    if (!seiten[0].length) seiten.reverse(); // nur B bespielt → das ist dann Seite A
    klack();
    schliessen();
    fertig(seiten);
  });

  // ---------------------------------------------------------------- Songliste (Kassette in der Hand)
  function songliste(box, c) {
    box.textContent = '';
    c.seiten.forEach((songs, i) => {
      if (!songs.length) return;
      box.append(el('h3', '', `Seite ${NAME[i]} · ${zeit(laengeVon(songs))}`));
      const ol = el('ol');
      for (const s of songs) ol.append(el('li', '', s.title || 'Ohne Titel'));
      box.append(ol);
    });
  }

  // ---------------------------------------------------------------- Verschicken
  let teil = null; // { c, link, nr }
  const lokal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // Beim Ausprobieren auf dem Laptop (npm run serve) soll der Link auch dort aufgehen
  const basis = lokal && !ENTWICKLER_SCHALTER ? ONLINE : location.origin + location.pathname;
  const textFuer = (c) => `Ich hab dir ein Mixtape aufgenommen: „${c.title || c.labelText || 'Mixtape'}“`;

  async function baueLink() {
    const t = teil;
    if (!t) return;
    const nr = ++t.nr;
    const link = await mixAlsLink(t.c, { basis, von: $('#share-von').value });
    if (teil !== t || nr !== t.nr) return; // inzwischen weitergetippt
    t.link = link;
    $('#share-link').value = link;
    $('#share-wa').href = 'https://wa.me/?text=' + encodeURIComponent(`${textFuer(t.c)}\n${link}`);
  }
  // Link immer schon vorher bauen: Teilen und Kopieren erlaubt der Browser nur direkt beim Antippen.
  async function verschicken(c) {
    teil = { c, link: '', nr: 0 };
    $('#share-von').value = storage.loadSettings().von || '';
    show('#share-foto', !!c.labelImage);
    show('#share-link', false);
    show('#share-send', !!navigator.share);
    show('#share-wa', !navigator.share);
    await baueLink();
    show('#dlg-share');
  }
  function teilenZu() { teil = null; show('#dlg-share', false); }

  $('#share-von').addEventListener('input', (e) => { storage.saveSettings({ von: e.target.value.trim().slice(0, 30) }); baueLink(); });
  $('#share-send').addEventListener('click', async () => {
    if (!teil?.link) return;
    try { await navigator.share({ title: teil.c.title || 'Mixtape', text: textFuer(teil.c), url: teil.link }); teilenZu(); }
    catch (e) { if (e?.name !== 'AbortError') zeigeLink(); }
  });
  $('#share-copy').addEventListener('click', async () => {
    if (!teil?.link) return;
    try { await navigator.clipboard.writeText(teil.link); klack(); toast('Link kopiert – jetzt einfach in einen Chat einfügen'); }
    catch { zeigeLink(); }
  });
  function zeigeLink() {
    show('#share-link');
    $('#share-link').select();
    toast('Markier den Link und kopier ihn von Hand');
  }
  $('#share-done').addEventListener('click', () => { klack(); teilenZu(); });

  /** ＋ frisch angetippt: nichts mehr von der letzten angefangenen Playlist übrig. */
  const vergiss = () => { gemerkt = null; };

  return { aufnehmen, vergiss, songliste, verschicken, schliessen, teilenZu, zeit };
}
