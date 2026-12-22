// Winzige Animations-Hilfe: Tweens werden vom Render-Loop über updateTweens(now) getrieben.

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  back: (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  bounce: (t) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

const active = new Set();

/**
 * tween({ duration, ease, onUpdate(k), key }) → Promise (resolved am Ende oder beim Abbrechen).
 * Mit gleichem `key` wird ein laufender Tween abgebrochen (z. B. Kamera oder eine bestimmte Kassette).
 */
export function tween({ duration = 600, ease: e = ease.inOut, onUpdate, key = null, delay = 0 }) {
  if (key != null) cancelTween(key);
  return new Promise((resolve) => {
    const tw = { t0: performance.now() + delay, duration: Math.max(1, duration), delay, e, onUpdate, resolve, key };
    active.add(tw);
  });
}

export function cancelTween(key) {
  for (const tw of active) {
    if (tw.key === key) { active.delete(tw); tw.resolve(false); }
  }
}

export function isTweening(key) {
  for (const tw of active) if (tw.key === key) return true;
  return false;
}

export function updateTweens(now) {
  for (const tw of [...active]) {
    if (!active.has(tw)) continue;
    if (now < tw.t0) continue;
    const k = Math.min(1, (now - tw.t0) / tw.duration);
    try { tw.onUpdate?.(tw.e(k), k); } catch (err) { console.warn('tween', err); }
    if (k >= 1) { active.delete(tw); tw.resolve(true); }
  }
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Anzahl laufender Animationen (für die Leerlauf-Drosselung des Render-Loops). */
export function activeTweens() { return active.size; }
