// Farbrad: Knopf hinter den Farbfeldern, klappt einen Kreis (Farbton + Sättigung) und einen Helligkeits-Regler auf.
// Wird von mkSwatches() in main.js für Gehäuse- und Etikettfarbe benutzt.

const kl = (n, a, b) => Math.min(b, Math.max(a, n));

export function hsvZuHex(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0');
  };
  return '#' + f(5) + f(3) + f(1);
}

export function hexZuHsv(hex) {
  let t = String(hex || '').replace('#', '');
  if (t.length === 3) t = [...t].map((x) => x + x).join('');
  const n = parseInt(t.slice(0, 6), 16);
  if (!Number.isFinite(n)) return { h: 0, s: 0, v: 1 };
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

/** wrap = Behälter der Farbfelder, sel = aktuelle Farbe, onPick(hex, live) – live = true, solange gezogen wird. */
export function mkFarbrad(wrap, sel, onPick) {
  let { h, s, v } = hexZuHsv(sel);
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.className = 'swatch rad';
  knopf.title = 'Eigene Farbe';
  knopf.setAttribute('aria-label', 'Eigene Farbe (Farbrad)');
  knopf.setAttribute('aria-expanded', 'false');
  const box = document.createElement('div');
  box.className = 'farbrad hidden';
  box.innerHTML = '<div class="farbrad-kreis" tabindex="0" role="slider" aria-label="Farbton und Sättigung (Pfeiltasten)" aria-valuemin="0" aria-valuemax="360">'
    + '<div class="farbrad-dunkel"></div><div class="farbrad-punkt"></div></div>'
    + '<div class="farbrad-rechts"><label>Helligkeit<input type="range" min="0" max="1" step="0.01"></label><div class="farbrad-probe"></div></div>';
  const kreis = box.querySelector('.farbrad-kreis'), punkt = box.querySelector('.farbrad-punkt');
  const regler = box.querySelector('input'), probe = box.querySelector('.farbrad-probe');

  const zeigen = () => {
    const a = (h * Math.PI) / 180, hex = hsvZuHex(h, s, v);
    punkt.style.left = 50 + Math.sin(a) * s * 50 + '%';
    punkt.style.top = 50 - Math.cos(a) * s * 50 + '%';
    box.querySelector('.farbrad-dunkel').style.opacity = String(Math.min(0.5, 1 - v)) /* Farben müssen erkennbar bleiben */;
    regler.value = String(v);
    probe.style.background = hex;
    kreis.setAttribute('aria-valuenow', String(Math.round(h)));
    kreis.setAttribute('aria-valuetext', hex);
    return hex;
  };
  const waehlen = (live) => {
    const hex = zeigen();
    wrap.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('sel', x === knopf));
    knopf.style.setProperty('--c', hex);
    onPick(hex, live);
  };
  const ausZeiger = (e) => {
    const r = kreis.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    h = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    s = Math.min(1, Math.hypot(dx, dy) * 2);
    if (v < 0.35) v = 0.8; // auf sehr dunklen Farben sähe man sonst keinen Unterschied
    waehlen(true);
  };
  let zieht = false;
  kreis.addEventListener('pointerdown', (e) => { zieht = true; try { kreis.setPointerCapture(e.pointerId); } catch { /* egal */ } ausZeiger(e); });
  kreis.addEventListener('pointermove', (e) => { if (zieht) ausZeiger(e); });
  const ende = () => { if (zieht) { zieht = false; waehlen(false); } };
  kreis.addEventListener('pointerup', ende);
  kreis.addEventListener('pointercancel', ende);
  kreis.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
    if (!k) return;
    e.preventDefault();
    h = (h + k[0] + 360) % 360; s = kl(s + k[1], 0, 1);
    waehlen(true);
  });
  regler.addEventListener('input', () => { v = +regler.value; waehlen(true); });
  regler.addEventListener('change', () => waehlen(false));

  knopf.addEventListener('click', () => {
    const auf = box.classList.toggle('hidden') === false;
    knopf.setAttribute('aria-expanded', String(auf));
    if (auf) { zeigen(); box.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }
  });
  /** Von außen: Farbfeld angetippt → Rad zeigt dieselbe Farbe. */
  box.setzeFarbe = (hex) => { ({ h, s, v } = hexZuHsv(hex)); zeigen(); };

  const eigene = sel && ![...wrap.querySelectorAll('.swatch')].some((x) => x.classList.contains('sel'));
  if (eigene) { knopf.classList.add('sel'); knopf.style.setProperty('--c', sel); }
  wrap.append(knopf, box);
  zeigen();
}
