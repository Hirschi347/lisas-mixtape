// Eigene Bilder (Etikett-Bild, Innenbild): Datei vom Handy/iPad lesen, verkleinern, als JPEG-data-URL zurückgeben.
// Die Bilder landen in den Kassettendaten (localStorage + Sicherungsdatei), deshalb müssen sie klein sein:
// längste Seite IMAGE_LIMITS.maxSide, JPEG-Qualität IMAGE_LIMITS.quality, höchstens IMAGE_LIMITS.maxChars Zeichen.
import { IMAGE_LIMITS } from './katalog.js';

/** Fehler mit einer Meldung, die man Lisa direkt zeigen kann. */
export class BildFehler extends Error {}

function istHeic(file) {
  return /image\/hei[cf]/i.test(file.type || '') || /\.(heic|heif)$/i.test(file.name || '');
}

/** Datei → zeichenbares Bild (ImageBitmap oder <img>), Handyfotos richtig herum gedreht. */
async function dekodieren(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Ohne die Option würde die EXIF-Drehung ignoriert (Handyfoto läge quer) → lieber direkt der <img>-Weg,
      // denn <img> dreht in allen aktuellen Browsern nach EXIF.
    }
  }
  // Ersatzweg (älteres Safari): <img> aus einer Objekt-URL. Moderne Browser drehen dabei nach EXIF.
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Bild nicht lesbar'));
      img.src = url;
    });
    return img;
  } finally {
    // erst nach dem Zeichnen freigeben wäre schöner, aber ein geladenes <img> bleibt auch ohne URL zeichenbar
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

function groesse(bild) {
  return { w: bild.naturalWidth || bild.width || 0, h: bild.naturalHeight || bild.height || 0 };
}

function zeichnen(bild, w, h, quality) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  // JPEG kennt keine Durchsichtigkeit: durchsichtige PNG-Stellen weiß statt schwarz
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bild, 0, 0, w, h);
  const url = c.toDataURL('image/jpeg', quality);
  c.width = c.height = 0; // Canvas-Speicher sofort freigeben (iOS hat ein knappes Limit)
  return url;
}

/**
 * Verkleinert ein Bild auf die Grenzen aus IMAGE_LIMITS und gibt eine JPEG-data-URL zurück.
 * Ist das Ergebnis zu lang, werden erst die Qualität und dann die Größe schrittweise reduziert.
 * @param {File|Blob} file
 * @param {{maxSide?: number, quality?: number, maxChars?: number}} [grenzen]
 * @returns {Promise<string>} data:image/jpeg;base64,…
 */
export async function bildVerkleinern(file, grenzen = {}) {
  const { maxSide, quality, maxChars } = { ...IMAGE_LIMITS, ...grenzen };
  if (!file) throw new BildFehler('Kein Bild ausgewählt');
  if (file.type && !/^image\//i.test(file.type)) throw new BildFehler('Das ist kein Bild – bitte ein Foto (JPG/PNG) wählen');
  let bild;
  try {
    bild = await dekodieren(file);
  } catch {
    throw new BildFehler(istHeic(file)
      ? 'HEIC-Fotos kann dieser Browser nicht öffnen – bitte als JPG speichern (oder ein Bildschirmfoto davon nehmen)'
      : 'Dieses Bild lässt sich leider nicht öffnen – probier ein anderes (JPG oder PNG)');
  }
  try {
    const { w, h } = groesse(bild);
    if (!w || !h) throw new BildFehler('Dieses Bild ist leer oder kaputt');
    let k = Math.min(1, maxSide / Math.max(w, h));
    let q = quality;
    for (let versuch = 0; versuch < 12; versuch++) {
      const tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
      const url = zeichnen(bild, tw, th, q);
      if (!url.startsWith('data:image/jpeg')) throw new BildFehler('Dieser Browser kann keine Bilder umwandeln');
      if (url.length <= maxChars) return url;
      // zu groß: erst Qualität runter (bis 0,5), dann Bild kleiner
      if (q > 0.55) q = Math.max(0.5, q - 0.1);
      else k *= 0.8;
    }
    throw new BildFehler('Das Bild ist zu groß – probier ein kleineres');
  } finally {
    bild.close?.(); // ImageBitmap freigeben
  }
}
