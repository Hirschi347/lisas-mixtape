// Bildrauschen (90er-Look): leichte Film-/Videokörnung über der ganzen App.
//
// Leistung (Handy!): Die Rauschkachel wird EINMAL per Canvas erzeugt und als Hintergrundbild gekachelt.
// Bewegt wird sie nur per CSS-Animation (transform mit steps(), ~10 Sprünge/s) auf einer eigenen
// Compositor-Ebene – kein JavaScript pro Bild, kein mix-blend-mode. Die Körner sind halbtransparente
// helle und dunkle Punkte, die Stärke ist einfach die Deckkraft der Ebene.

const KACHEL = 256;

/**
 * Rauschkachel als Blob-URL (oder data-URL als Ersatz). warm = helle Körner leicht cremefarben.
 * scanlines = jede 3. Zeile etwas dunkler (Videolook). Sie stecken MIT in der Kachel statt in einer eigenen
 * Ebene: Jede zusätzliche bildschirmfüllende Ebene über der 3D-Szene kostete in der Messung ~16 % Bildrate
 * (tests/bildrate.mjs), die bewegte Kachel allein dagegen nichts Messbares.
 */
function erzeugeKachel(warm, scanlines) {
  const c = document.createElement('canvas');
  c.width = c.height = KACHEL;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(KACHEL, KACHEL);
  const d = img.data;
  const hell = warm ? [255, 236, 205] : [255, 255, 255];
  const dunkel = warm ? [28, 16, 6] : [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    // zwei Zufallszahlen gemittelt → weicheres, filmähnlicheres Korn (mehr Mitte, weniger Ausreißer)
    const v = (Math.random() + Math.random()) / 2 - 0.5; // -0.5 … 0.5
    const f = v > 0 ? hell : dunkel;
    d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2];
    d[i + 3] = Math.min(255, Math.abs(v) * 2 * 255 * 0.9);
    if (scanlines && Math.floor(i / 4 / KACHEL) % 3 === 0) {
      // Scanline: dunkles Pixel, mindestens halb deckend (256 ist durch 3 nicht teilbar – egal, das Korn tarnt die Naht)
      d[i] = dunkel[0]; d[i + 1] = dunkel[1]; d[i + 2] = dunkel[2];
      d[i + 3] = Math.max(d[i + 3], 120);
    }
  }
  ctx.putImageData(img, 0, 0);
  return new Promise((resolve) => {
    const fertig = (url) => { c.width = c.height = 0; resolve(url); };
    if (c.toBlob) c.toBlob((b) => fertig(b ? URL.createObjectURL(b) : c.toDataURL('image/png')), 'image/png');
    else fertig(c.toDataURL('image/png'));
  });
}

/**
 * Körnung starten. Erwartet im HTML: <div id="grain"><div class="grain-korn"></div></div>
 * @param {{warm?: boolean, staerkeFaktor?: number, scanlines?: boolean}} opts z. B. fürs Lisa-Design
 * @returns {{ set(staerke: number, an: boolean): void }}
 */
export function createGrain({ warm = false, staerkeFaktor = 1, scanlines = false } = {}) {
  const el = document.getElementById('grain');
  const korn = el?.querySelector('.grain-korn');
  let zustand = { staerke: 0.35, an: true };
  let kachelBereit = false;

  function anwenden() {
    if (!el) return;
    const sichtbar = zustand.an && zustand.staerke > 0.001;
    el.classList.toggle('aus', !sichtbar);
    // Stärke 0…1 → Deckkraft 0…0,5 (Lisa etwas mehr) – Standard 0,35 ergibt dezente ~0,18
    const op = sichtbar ? Math.min(0.75, zustand.staerke * 0.5 * staerkeFaktor) : 0;
    // Deckkraft an der Korn-Ebene statt am Behälter – siehe css/style.css (#grain)
    el.style.setProperty('--korn-op', op.toFixed(3));
  }

  if (korn) {
    erzeugeKachel(warm, scanlines).then((url) => {
      korn.style.backgroundImage = `url("${url}")`;
      kachelBereit = true;
      el.classList.add('bereit');
    }).catch((e) => console.warn('[grain] Rauschkachel', e));
  }

  return {
    set(staerke, an) {
      zustand = { staerke: Math.max(0, Math.min(1, Number(staerke) || 0)), an: !!an };
      anwenden();
    },
    get bereit() { return kachelBereit; },
  };
}
