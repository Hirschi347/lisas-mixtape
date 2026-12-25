// youtube.js – YouTube-Link → Video-ID, Titel holen, Player-Wrapper um die IFrame Player API.
// Reines ES-Modul, keine Fremdbibliotheken. Öffnet niemals einen neuen Tab.

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Holt die 11-stellige Video-ID aus allen gängigen Link-Formaten.
 * @param {string} input
 * @returns {string|null}
 */
export function parseYouTubeId(input) {
  if (input == null) return null;
  let s = String(input).trim();
  if (!s) return null;
  // Nackte ID
  if (ID_RE.test(s)) return s;
  // Ohne Schema → https davor
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    if (s.startsWith('//')) s = 'https:' + s;
    else s = 'https://' + s;
  }
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const ok = (id) => (id && ID_RE.test(id) ? id : null);
  const parts = u.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    return ok(parts[0]);
  }
  const ytHosts = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'gaming.youtube.com'];
  if (!ytHosts.includes(host)) return null;

  if (parts[0] === 'watch' || u.pathname === '/watch') {
    return ok(u.searchParams.get('v'));
  }
  if (['shorts', 'embed', 'live', 'v', 'e'].includes(parts[0])) {
    return ok(parts[1]);
  }
  // Manche Links: youtube.com/?v=ID oder attribution_link?u=/watch%3Fv%3DID
  const v = u.searchParams.get('v');
  if (v) return ok(v);
  const inner = u.searchParams.get('u');
  if (inner) {
    try {
      return ok(new URL(inner, 'https://www.youtube.com').searchParams.get('v'));
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Holt den Videotitel über noembed.com (CORS erlaubt). Wirft nie.
 * @param {string} videoId
 * @returns {Promise<string|null>}
 */
export async function fetchTitle(videoId) {
  if (!videoId || !ID_RE.test(videoId)) return null;
  let timer = null;
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (ctrl) timer = setTimeout(() => ctrl.abort(), 5000);
    const url = `https://noembed.com/embed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}`;
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res || !res.ok) return null;
    const json = await res.json();
    if (!json || json.error) return null;
    const t = typeof json.title === 'string' ? json.title.trim() : '';
    return t || null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let apiPromise = null;

/**
 * Lädt die YouTube IFrame API genau einmal.
 * @returns {Promise<any>} window.YT
 */
export function loadYouTubeApi() {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('youtube-api-no-window'));
      return;
    }
    if (window.YT && typeof window.YT.Player === 'function') {
      resolve(window.YT);
      return;
    }
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      apiPromise = null; // späterer Versuch darf neu laden
      reject(new Error('youtube-api-timeout'));
    }, 15000);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function (...args) {
      if (typeof prev === 'function') {
        try { prev.apply(this, args); } catch (e) { console.error(e); }
      }
      // Kam YouTube erst nach dem Zeitlimit (langsames Netz/Handy)? Dann von selbst weitermachen.
      if (done) { window.dispatchEvent(new Event('yt-api-da')); return; }
      done = true;
      clearTimeout(timer);
      resolve(window.YT);
    };
    const already = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!already) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        tag.remove(); // damit ein späterer Versuch das Skript neu anhängt
        if (done) return;
        done = true;
        clearTimeout(timer);
        apiPromise = null;
        reject(new Error('youtube-api-load-failed'));
      };
      document.head.appendChild(tag);
    }
  });
  return apiPromise;
}

export const ERROR_MESSAGES = {
  2: 'Dieser Link enthält keine gültige Video-ID – bitte den Link der Kassette prüfen.',
  5: 'Der Video-Player hat sich verschluckt – tippe nochmal auf ▶ (Fehler im Player).',
  100: 'Das Video wurde nicht gefunden oder ist privat – bitte einen anderen Link nehmen.',
  101: 'Dieses Video darf nicht außerhalb von YouTube abgespielt werden – bitte einen anderen Link nehmen',
  150: 'Dieses Video darf nicht außerhalb von YouTube abgespielt werden – bitte einen anderen Link nehmen',
  153: 'YouTube erkennt die App gerade nicht (Fehler 153). Schließ die App und öffne sie neu – an der Kassette liegt es nicht.',
};

export function errorMessage(code) {
  return ERROR_MESSAGES[code] || `Das Video kann gerade nicht abgespielt werden (Fehler ${code}).`;
}

// YT.PlayerState
const S = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 };
const STATE_EVENT = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'cued' };

export class YTPlayer {
  /** @param {HTMLElement} container */
  constructor(container) {
    this.container = container;
    this.player = null;
    this.videoId = null;
    this._listeners = new Map();
    this._state = S.UNSTARTED;
    this._isReady = false;
    this._pending = null; // { load: {videoId, autoplay}|null, action: 'play'|'pause'|'stop'|null, seek: number|null }
    this._lastDuration = 0;

    this.ready = new Promise((resolve, reject) => {
      this._resolveReady = resolve;
      this._rejectReady = reject;
    });
    // Unbehandelte Ablehnungen vermeiden – Aufrufer können ready trotzdem awaiten.
    this.ready.catch(() => {});
    this._failed = false;
    this._initing = false;

    this._init();
    // Kommt das Netz zurück (z. B. App in der U-Bahn geöffnet), neuen Versuch starten.
    if (typeof window !== 'undefined') for (const e of ['online', 'yt-api-da']) window.addEventListener(e, () => this.retry());
  }

  /** Neuer Ladeversuch, falls die YouTube-API vorher nicht geladen werden konnte. */
  retry() {
    if (this._isReady || this._initing || !this._failed) return;
    this._failed = false;
    this.ready = new Promise((resolve, reject) => { this._resolveReady = resolve; this._rejectReady = reject; });
    this.ready.catch(() => {});
    this._init();
  }

  get failed() { return this._failed; }

  async _init() {
    let YT;
    this._initing = true;
    try {
      YT = await loadYouTubeApi();
    } catch (err) {
      this._initing = false;
      this._failed = true;
      this._emit('error', { code: -1, message: 'Keine Verbindung zu YouTube – Musik braucht Internet. Prüf das WLAN und tippe nochmal auf ▶.' });
      this._rejectReady(err);
      return;
    }
    this._initing = false;
    const playerVars = {
      playsinline: 1,
      controls: 0,
      rel: 0,
      fs: 0,
      disablekb: 1,
      iv_load_policy: 3,
      modestbranding: 1,
      enablejsapi: 1,
    };
    if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) {
      playerVars.origin = window.location.origin;
    }

    try {
      // Den Rahmen selbst bauen: referrerpolicy muss gesetzt sein, BEVOR YouTube lädt – sonst meldet es Fehler 153.
      const host = document.createElement('iframe');
      host.className = 'yt-player-host';
      host.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      host.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
      host.setAttribute('title', 'Musik-Player');
      host.src = 'https://www.youtube.com/embed/?' + new URLSearchParams(playerVars);
      this.container.replaceChildren(host);
      this.player = new YT.Player(host, {
        width: '100%',
        height: '100%',
        playerVars,
        events: {
          onReady: () => this._onReady(),
          onStateChange: (e) => this._onState(e.data),
          onError: (e) => this._onError(e.data),
        },
      });
    } catch (err) {
      this._emit('error', { code: -1, message: 'Der YouTube-Player konnte nicht gestartet werden.' });
      this._rejectReady(err);
    }
  }

  _onReady() {
    this._isReady = true;
    try {
      const iframe = this.player.getIframe && this.player.getIframe();
      if (iframe) {
        iframe.style.width = '100%';
        iframe.style.height = '100%';
        iframe.style.border = '0';
      }
    } catch { /* egal */ }
    this._resolveReady();
    this._emit('ready', {});
    this._flush();
  }

  _flush() {
    const p = this._pending;
    this._pending = null;
    if (!p) return;
    if (p.load) this.load(p.load.videoId, { autoplay: p.load.autoplay, start: p.load.start });
    if (p.seek != null) this.seekTo(p.seek);
    if (p.action === 'play') this.play();
    else if (p.action === 'pause') this.pause();
    else if (p.action === 'stop') this.stop();
  }

  _queue(patch) {
    this._pending = Object.assign({ load: null, action: null, seek: null }, this._pending || {}, patch);
  }

  _onState(n) {
    this._state = n;
    this._emit('state', { state: n });
    const name = STATE_EVENT[n];
    if (name) this._emit(name, { state: n });
  }

  /** Fehler von YouTube – je nach Ursache anders behandeln. */
  _onError(code) {
    switch (code) {
      case 5: // HTML5-Player hat sich verschluckt: einmal still neu laden, erst dann melden
        if (this.videoId && this._neuVersucht !== this.videoId) {
          this._neuVersucht = this.videoId;
          const start = this.getTime();
          try { this.player[this._soll ? 'loadVideoById' : 'cueVideoById']({ videoId: this.videoId, startSeconds: start }); return; } catch { /* dann eben melden */ }
        }
        this._melde(code, 'player');
        break;
      case 2: this._melde(code, 'link'); break;                // falsche Video-ID
      case 100: this._melde(code, 'weg'); break;               // gelöscht oder privat
      case 101: case 150: this._melde(code, 'gesperrt'); break; // Einbetten verboten
      case 153: this._melde(code, 'herkunft'); break;          // YouTube bekommt keinen Referrer – liegt an der Seite
      default: this._melde(code, 'unbekannt');
    }
  }

  _melde(code, art) {
    console.info(`[youtube] Fehler ${code} (${art})`, this.videoId);
    this._emit('error', { code, art, message: errorMessage(code) });
  }

  _emit(event, detail) {
    const set = this._listeners.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(detail); } catch (e) { console.error(e); }
    }
  }

  /** Listener registrieren; gibt eine Abmelde-Funktion zurück. */
  on(event, fn) {
    if (!this._listeners.has(event)) this._listeners.set(event, new Set());
    this._listeners.get(event).add(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    const set = this._listeners.get(event);
    if (set) set.delete(fn);
  }

  /** autoplay → loadVideoById, sonst cueVideoById; start = Sekunde, an der es losgeht */
  load(videoId, { autoplay = false, start = 0 } = {}) {
    if (typeof arguments[1] === 'boolean') autoplay = arguments[1]; // auch load(id, true) erlauben
    this.videoId = videoId;
    this._soll = !!autoplay; // soll gerade gespielt werden? (für den stillen Neuversuch)
    this._neuVersucht = null;
    this._lastDuration = 0;
    if (!this._isReady) {
      // letzter load gewinnt; ein vorher gepuffertes play/pause verfällt
      this._pending = { load: { videoId, autoplay, start }, action: null, seek: null };
      this.retry();
      return;
    }
    try {
      if (autoplay) this.player.loadVideoById({ videoId, startSeconds: start });
      else this.player.cueVideoById({ videoId, startSeconds: start });
    } catch (e) { console.error(e); }
  }

  play() {
    this._soll = true;
    if (!this._isReady) { this.retry(); return this._queue({ action: 'play' }); }
    try { this.player.playVideo(); } catch (e) { console.error(e); }
  }

  pause() {
    this._soll = false;
    if (!this._isReady) return this._queue({ action: 'pause' });
    try { this.player.pauseVideo(); } catch (e) { console.error(e); }
  }

  /** Stoppt die Wiedergabe ganz (stopVideo). Für „Band anhalten“ benutzt das Deck pause(). */
  stop() {
    if (!this._isReady) return this._queue({ action: 'stop' });
    try { this.player.stopVideo(); } catch (e) { console.error(e); }
  }

  seekTo(sec) {
    const t = Math.max(0, Number(sec) || 0);
    if (!this._isReady) return this._queue({ seek: t });
    try { this.player.seekTo(t, true); } catch (e) { console.error(e); }
  }

  getTime() {
    try { return this.player && this.player.getCurrentTime ? this.player.getCurrentTime() || 0 : 0; } catch { return 0; }
  }

  getDuration() {
    try {
      const d = this.player && this.player.getDuration ? this.player.getDuration() || 0 : 0;
      if (d > 0) this._lastDuration = d;
      return d || this._lastDuration;
    } catch { return this._lastDuration; }
  }

  /** YT.PlayerState-Zahl (-1, 0, 1, 2, 3, 5) */
  getState() {
    try { return this.player && this.player.getPlayerState ? this.player.getPlayerState() : this._state; } catch { return this._state; }
  }

  isPlaying() {
    return this.getState() === S.PLAYING;
  }

  setVolume(v) {
    try { this.player && this.player.setVolume(Math.round(Math.max(0, Math.min(100, v)))); } catch { /* */ }
  }

  mute() { try { this.player && this.player.mute(); } catch { /* */ } }
  unMute() { try { this.player && this.player.unMute(); } catch { /* */ } }

  getIframe() {
    try { return this.player && this.player.getIframe ? this.player.getIframe() : null; } catch { return null; }
  }

  destroy() {
    try { this.player && this.player.destroy(); } catch { /* */ }
    this.player = null;
    this._isReady = false;
    this._listeners.clear();
  }
}

YTPlayer.State = S;
