// laengen.js – misst, wie lang ein YouTube-Song ist (für die 45 Minuten je Mixtape-Seite).
// Dafür gibt es einen zweiten, unsichtbaren Player: Er legt das Video nur bereit, ohne es abzuspielen –
// die Musik im Rekorder läuft ungestört weiter. Ein Song dauert etwa eine Sekunde.
import { YTPlayer } from './youtube.js';

const CUE_MS = 5000;   // so lange auf die Länge warten, ohne abzuspielen
const STUMM_MS = 7000; // danach: kurz stumm anspielen, dann kennt YouTube die Länge sicher
const bekannt = new Map();   // videoId → Sekunden
const wartend = new Map();   // videoId → { versprechen, fertig }
let reihe = [];
let player = null, kasten = null, laeuft = false;
let abbruch = null; // Dialog zu, bevor YouTube bereit war: Dann meldet sich der Player nie mehr

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

function starte() {
  if (player) return;
  kasten = document.createElement('div');
  kasten.className = 'laengen-player';
  kasten.setAttribute('aria-hidden', 'true');
  const innen = document.createElement('div');
  kasten.appendChild(innen);
  document.body.appendChild(kasten);
  player = new YTPlayer(innen);
  player.weg = new Promise((r) => { abbruch = r; });
}

async function miss(id) {
  starte();
  const p = player;
  try { await Promise.race([p.ready, p.weg]); } catch { return 0; } // kein Netz
  if (p !== player) return 0;
  let kaputt = false;
  const ab = p.on('error', () => { kaputt = true; });
  const lies = async (ms) => {
    const ende = performance.now() + ms;
    while (performance.now() < ende && !kaputt && p === player) {
      await warte(100);
      let da = '';
      try { da = p.player.getVideoData()?.video_id; } catch { /* noch nicht so weit */ }
      const d = da === id ? p.getDuration() : 0;
      if (d > 0) return d;
    }
    return 0;
  };
  p.load(id, { autoplay: false });
  let d = await lies(CUE_MS);
  if (!d && !kaputt && p === player) {
    p.mute();
    p.load(id, { autoplay: true });
    d = await lies(STUMM_MS);
    p.stop();
  }
  ab();
  return Math.round(d);
}

async function arbeite() {
  if (laeuft) return;
  laeuft = true;
  while (reihe.length) {
    const id = reihe.shift();
    const d = await miss(id).catch(() => 0);
    if (d > 0) bekannt.set(id, d);
    wartend.get(id)?.fertig(d);
    wartend.delete(id);
  }
  laeuft = false;
}

/**
 * Länge eines Songs in Sekunden; 0 = nicht herauszufinden (kein Netz, Video gelöscht).
 * @param {string} videoId
 * @param {boolean} [zuerst] vor allen anderen messen (gerade angetippt)
 */
export function laenge(videoId, zuerst = false) {
  if (bekannt.has(videoId)) return Promise.resolve(bekannt.get(videoId));
  let w = wartend.get(videoId);
  if (w) {
    const i = reihe.indexOf(videoId);
    if (zuerst && i > 0) { reihe.splice(i, 1); reihe.unshift(videoId); }
    return w.versprechen;
  }
  w = {};
  w.versprechen = new Promise((r) => { w.fertig = r; });
  wartend.set(videoId, w);
  if (zuerst) reihe.unshift(videoId); else reihe.push(videoId);
  arbeite();
  return w.versprechen;
}

/** Fertig gemessen (Dialog zu): Player wegräumen, das spart Speicher auf dem Handy. */
export function aufraeumen() {
  for (const id of reihe) { wartend.get(id)?.fertig(0); wartend.delete(id); }
  reihe = [];
  abbruch?.();
  player?.destroy();
  kasten?.remove();
  player = kasten = null;
}
