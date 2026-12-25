// deck.js – Zustandsmaschine des Kassettenrekorders + Stapel (Kassettenwechsler).
//
// Zustände: "empty" | "loading" | "stopped" | "playing" | "paused" | "ff" | "rew" | "ejecting"
// Stapel: stack[0] ist die OBERSTE Kassette = die nächste, die eingelegt wird.
//
// Events (CustomEvent, detail):
//   "state"    {state, prev}
//   "inserted" {data}            "ejected" {data}
//   "progress" {p, time, duration}
//   "stack"    {stack}
//   "error"    {message, code}
//   "ended"    {data}
//   "keys"     {latched: "ff"|"rew"|"pause"|"play"|null}
//   "hint"     {message}         (Zusatz: freundlicher Hinweis, z. B. wenn der Browser Autoplay blockiert)
//   "busy"     {busy}            (Zusatz: Einlegen/Auswerfen läuft → UI kann Tasten dimmen)
//   "seite"    {seite}           (Mixtape umgedreht: 0 = A, 1 = B)
//
// Mixtape-Kassetten (data.seiten = [SongsA, SongsB]): Alle Songs einer Seite liegen hintereinander auf EINEM Band.
// Zeit, Dauer und Spulen gelten deshalb für die ganze Seite; das Deck lädt selbst den Song, der an der Stelle liegt.

const SPOOL_SPEED = 12;        // Spulen = 12-fache Geschwindigkeit
const MIX_SPOOL_SPEED = 40;    // Mixtape: 45 Minuten Band, da muss es schneller gehen (ein Song ≈ 6 s)
const SPOOL_TICK = 100;        // ms
const PLAY_TICK = 250;         // ms
const CHANGER_DELAY = 700;     // ms Pause nach Songende vor dem Wechsel
const ERROR_NEXT_DELAY = 1500; // ms nach Fehler im Stapel-Betrieb
const LOAD_WATCHDOG = 4000;    // ms – so lange darf "loading" dauern (puffert YouTube noch: einmal +6 s)
const PLAY_WATCHDOG = 5000;    // ms – kommt nach Play kein "playing", Hinweis zeigen
const RACE_WINDOW = 1500;      // ms – späte Player-Events nach eigenem Befehl ignorieren

// YT.PlayerState
const YT_PLAYING = 1;
const YT_BUFFERING = 3;

const defaultClock = {
  now: () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
  setInterval: (fn, ms) => setInterval(fn, ms),
  clearInterval: (id) => clearInterval(id),
};

const ID_RE = /^[A-Za-z0-9_-]{11}$/;
function videoIdOf(data) {
  if (!data) return null;
  if (typeof data.videoId === 'string' && ID_RE.test(data.videoId)) return data.videoId;
  // Fallback ohne Import (deck.js bleibt unabhängig): einfache Suche nach v=, youtu.be/, /shorts/ usw.
  const url = typeof data.url === 'string' ? data.url.trim() : '';
  if (ID_RE.test(url)) return url;
  const m = url.match(/(?:[?&]v=|youtu\.be\/|\/(?:shorts|embed|live|v|e)\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
  return m ? m[1] : null;
}

/** Songs einer Mixtape-Seite oder null bei einer normalen Kassette. */
function songsVon(data, seite) {
  return Array.isArray(data?.seiten) ? data.seiten[seite] || [] : null;
}
/** Kann man die Kassette einlegen? */
function spielbar(data) {
  const songs = songsVon(data, 0);
  return songs ? songs.length > 0 : !!videoIdOf(data);
}

export class Deck extends EventTarget {
  /**
   * @param {object} o
   * @param {object} o.player     YTPlayer-kompatibel (load, play, pause, stop, seekTo, getTime, getDuration, getState, on)
   * @param {object} [o.sfx]      audio.js-sfx (alles optional)
   * @param {(id:string)=>object|null} [o.getCassette]
   * @param {{insert?:(data)=>Promise, eject?:(data, opts)=>Promise}} [o.animator]
   * @param {{loadStack?:()=>string[], saveStack?:(ids:string[])=>void}} [o.storage]
   * @param {object} [o.clock]    nur für Tests (simulierte Zeit)
   */
  constructor({ player, sfx = null, getCassette = null, animator = null, storage = null, clock = null } = {}) {
    super();
    this.player = player;
    this.sfx = sfx;
    this.getCassette = typeof getCassette === 'function' ? getCassette : () => null;
    this.animator = animator || {};
    this.storage = storage || null;
    this.clock = { ...defaultClock, ...(clock || {}) };

    this.state = 'empty';
    this.current = null;
    this.stack = [];
    try {
      const s = this.storage && typeof this.storage.loadStack === 'function' ? this.storage.loadStack() : [];
      if (Array.isArray(s)) this.stack = [...new Set(s.filter((x) => typeof x === 'string' && x))];
    } catch { /* */ }

    this._busy = false;          // Einlegen/Auswerfen/Wechseln läuft
    this._op = Promise.resolve();
    this._want = 'stop';         // was der Nutzer zuletzt wollte: 'play' | 'stop'
    this._cmdAt = -Infinity;     // Zeitpunkt des letzten eigenen Player-Befehls
    this._time = 0;
    this._duration = 0;
    this._spoolPos = 0;
    this._spoolLast = 0;
    this._pendingSeek = null;    // nach dem Spulen: Position, die beim nächsten Play angefahren wird
    this.seite = 0;              // Mixtape: 0 = Seite A oben, 1 = Seite B
    this._songs = null;          // Mixtape: Songs der Seite, die oben liegt (sonst null)
    this._nr = 0;                // Mixtape: welcher Song ist im Player geladen
    this._wartet = false;        // Mixtape: Song geladen, spielt aber noch nicht (Zeit des Players gilt noch nicht)
    this._timers = new Set();
    this._interval = null;
    this._watchdog = null;
    this._changerTimer = null;
    this._disposed = false;
    this._unsubs = [];
    this._keys = null;

    this._bindPlayer();
  }

  // ---------------------------------------------------------------- öffentliche Infos
  get progress() {
    const duration = this._duration || 0;
    const time = Math.max(0, this._time || 0);
    const p = duration > 0 ? Math.max(0, Math.min(1, time / duration)) : 0;
    return { p, time, duration };
  }

  get busy() {
    return this._busy;
  }

  /** Mixtape: welcher Song liegt gerade an der Bandstelle? null bei normalen Kassetten. */
  get song() {
    if (!this.current || !this._songs?.length) return null;
    const { nr } = this._stelle(this._time);
    return { nr, anzahl: this._songs.length, seite: this.seite, title: this._songs[nr].title };
  }

  /** Mixtape: Ist auf der anderen Seite auch Musik? */
  get hatAndereSeite() {
    return !!(this.current && songsVon(this.current, 1 - this.seite)?.length);
  }

  // ---------------------------------------------------------------- Tasten
  /**
   * Kassette einlegen. Ist schon eine drin → erst auswerfen.
   * @returns {Promise<boolean>} true, wenn eingelegt
   */
  async insert(data, { autoplay = true } = {}) {
    if (this._disposed || this._busy || this.state === 'ejecting') return false;
    if (!data) return false;
    if (!spielbar(data)) {
      this._emit('error', { message: 'Diese Kassette hat keinen gültigen YouTube-Link.', code: 'no-video' });
      return false;
    }
    return this._lock(async () => {
      this._cancelChanger();
      if (this.current) await this._doEject(true);
      return this._doInsert(data, autoplay);
    });
  }

  /** Nach dem Öffnen der App: Kassette steckt noch drin, Band steht an der alten Stelle. Spielt nicht von selbst los. */
  restore(data, { time = 0, duration = 0, seite = 0 } = {}) {
    if (this._disposed || this._busy || this.current || !spielbar(data)) return false;
    this.current = data;
    this._duration = duration > 0 ? duration : 0;
    this._legeSeite(seite === 1 && songsVon(data, 1)?.length ? 1 : 0);
    this._time = Math.max(0, this._songs ? Math.min(time, this._duration) : time);
    if (this._songs) { this._nr = this._stelle(this._time).nr; this._wartet = true; }
    const vid = this._songs ? this._songs[this._nr].videoId : videoIdOf(data);
    this._pendingSeek = this._time > 1 ? this._time : null;
    this._cmd('stop');
    this._setState('stopped');
    this._safe(() => this.player.load(vid, { autoplay: false }));
    this._emit('inserted', { data });
    this._emitProgress();
    return true;
  }

  play() {
    if (this._disposed || this._busy) return;
    switch (this.state) {
      case 'empty':
        if (this._nextStackId(false)) {
          this._sfx('clack', 'key');
          this._lock(async () => {
            this._cancelChanger();
            await this._insertNextFromStack(true);
          });
        } else {
          this._emit('hint', { message: 'Leg zuerst eine Kassette ein.' });
        }
        return;
      case 'ff':
      case 'rew': {
        this._sfx('clack', 'key');
        const pos = this._spoolPos;
        this._stopSpool();
        this._startPlayback(pos);
        return;
      }
      case 'stopped':
      case 'paused':
      case 'loading': {
        this._sfx('clack', 'key');
        let pos = this._pendingSeek;
        const dur = this._duration || this._safe(() => this.player.getDuration(), 0) || 0;
        const t = pos != null ? pos : this._jetzt();
        if (dur > 0 && t >= dur - 1) pos = 0; // am Ende → von vorn
        this._startPlayback(pos);
        return;
      }
      default:
        return; // playing / ejecting
    }
  }

  /** Pause rastet ein; nochmal drücken → weiter. */
  pause() {
    if (this._disposed || this._busy) return;
    if (this.state === 'playing') {
      this._sfx('clack', 'key');
      this._cmd('stop');
      this._safe(() => this.player.pause());
      this._setState('paused');
    } else if (this.state === 'paused') {
      this._sfx('clack', 'key');
      this._startPlayback(this._pendingSeek);
    }
  }

  /** Läuft etwas → Stopp. Steht die Kassette (oder lädt) → Auswerfen. */
  async stopOrEject() {
    if (this._disposed || this._busy) return;
    switch (this.state) {
      case 'playing':
      case 'paused':
      case 'ff':
      case 'rew': {
        if (this.state === 'ff' || this.state === 'rew') {
          this._pendingSeek = this._spoolPos;
          this._stopSpool();
        } else {
          this._pendingSeek = null;
        }
        this._cmd('stop');
        this._safe(() => this.player.pause());
        this._sfx('clack', 'stop');
        this._setState('stopped');
        this._emitProgress();
        return;
      }
      case 'stopped':
      case 'loading':
        this._cancelChanger();
        await this._lock(() => this._doEject(true));
        return;
      default:
        return;
    }
  }

  /** Mixtape umdrehen: Die andere Seite liegt oben und läuft von vorn los. */
  async umdrehen() {
    if (this._disposed || this._busy || !this._songs || this.state === 'empty' || this.state === 'ejecting') return false;
    if (!this.hatAndereSeite) {
      this._emit('hint', { message: `Seite ${this.seite ? 'A' : 'B'} ist leer – da ist nichts drauf.` });
      return false;
    }
    return this._lock(async () => {
      const data = this.current;
      this._cancelChanger();
      this._clearWatchdog();
      if (this.state === 'ff' || this.state === 'rew') this._stopSpool();
      this._cmd('stop');
      this._safe(() => this.player.pause());
      this._sfx('clack', 'eject');
      this._setState('loading');
      const drehe = () => {
        this._legeSeite(1 - this.seite);
        this._emit('seite', { seite: this.seite });
        this._emitProgress(0);
      };
      if (this.animator && typeof this.animator.umdrehen === 'function') {
        let gedreht = false;
        try { await this.animator.umdrehen(data, () => { if (!gedreht) { gedreht = true; drehe(); } }); } catch (e) { console.error('[deck] animator.umdrehen', e); }
        if (!gedreht) drehe();
      } else drehe();
      if (this._disposed) return false;
      this._sfx('clack', 'insert');
      this._legeAuf(true);
      return true;
    });
  }

  ff() { this._spool(1); }
  rew() { this._spool(-1); }

  /** Kassette wird gelöscht: auswerfen (falls drin) und aus dem Stapel nehmen. */
  async removeCassette(id) {
    if (!id) return;
    // laufende Aktion abwarten
    while (this._busy) {
      try { await this._op; } catch { /* */ }
    }
    if (this.stack.includes(id)) {
      this.stack = this.stack.filter((x) => x !== id);
      this._saveStack();
    }
    if (this.current && this.current.id === id) {
      this._cancelChanger();
      await this._lock(() => this._doEject(false));
    }
  }

  // ---------------------------------------------------------------- Stapel
  addToStack(id) {
    if (typeof id !== 'string' || !id || this.stack.includes(id)) return false;
    this.stack = [...this.stack, id];
    this._saveStack();
    return true;
  }

  removeFromStack(id) {
    if (!this.stack.includes(id)) return false;
    this.stack = this.stack.filter((x) => x !== id);
    this._saveStack();
    return true;
  }

  clearStack() {
    this._cancelChanger();
    if (!this.stack.length) return;
    this.stack = [];
    this._saveStack();
  }

  moveInStack(id, newIndex) {
    const i = this.stack.indexOf(id);
    if (i < 0) return false;
    const arr = [...this.stack];
    arr.splice(i, 1);
    const j = Math.max(0, Math.min(arr.length, Math.round(Number(newIndex) || 0)));
    arr.splice(j, 0, id);
    this.stack = arr;
    this._saveStack();
    return true;
  }

  /** Entfernt Stapel-ids, deren Kassette es nicht mehr gibt. */
  pruneStack() {
    const before = this.stack.length;
    this.stack = this.stack.filter((id) => !!this._safe(() => this.getCassette(id), null));
    if (this.stack.length !== before) this._saveStack();
  }

  dispose() {
    this._disposed = true;
    this._stopInterval();
    this._clearWatchdog();
    this._cancelChanger();
    for (const t of this._timers) this.clock.clearTimeout(t);
    this._timers.clear();
    for (const u of this._unsubs) this._safe(u);
    this._unsubs = [];
    this._sfx('setTapeRunning', false);
    this._sfx('stopWhirr');
  }

  // ================================================================= intern
  _bindPlayer() {
    const p = this.player;
    if (!p || typeof p.on !== 'function') return;
    const sub = (name, fn) => {
      const h = (d) => { if (!this._disposed) { try { fn(d); } catch (e) { console.error(e); } } };
      const r = p.on(name, h);
      if (typeof r === 'function') this._unsubs.push(r);
      else if (typeof p.off === 'function') this._unsubs.push(() => p.off(name, h));
    };
    sub('playing', () => this._onPlayerPlaying());
    sub('paused', () => this._onPlayerPaused());
    sub('cued', () => this._onPlayerCued());
    sub('ended', () => this._onPlayerEnded());
    sub('error', (d) => this._onPlayerError(d || {}));
  }

  _recent() {
    return this.clock.now() - this._cmdAt < RACE_WINDOW;
  }

  _cmd(want) {
    this._want = want;
    this._cmdAt = this.clock.now();
  }

  _onPlayerPlaying() {
    const s = this.state;
    if (s === 'empty' || s === 'ejecting' || s === 'ff' || s === 'rew') {
      // Beim Spulen/Auswerfen bleibt das Band stumm
      this._safe(() => this.player.pause());
      return;
    }
    if (this._want !== 'play' && this._recent()) {
      // spätes Event nach Stopp/Pause → erneut anhalten
      this._safe(() => this.player.pause());
      return;
    }
    // auch wenn Lisa direkt aufs Video tippt: dem Player folgen
    this._want = 'play';
    this._wartet = false;
    this._pendingSeek = null;
    this._clearWatchdog();
    this._readTime();
    this._setState('playing');
  }

  _onPlayerPaused() {
    if (this.state !== 'playing') return;
    if (this._want === 'play' && this._recent()) return; // veraltetes Event
    this._want = 'stop';
    this._readTime();
    this._setState('paused');
  }

  _onPlayerCued() {
    if (this.state !== 'loading') return;
    if (this._want === 'play') {
      this._safe(() => this.player.play());
      return;
    }
    this._clearWatchdog();
    this._readDuration();
    this._setState('stopped');
  }

  _onPlayerEnded() {
    if (!this.current) return;
    const s = this.state;
    if (s === 'empty' || s === 'ejecting' || s === 'ff' || s === 'rew') return;
    if (this._songs) {
      if (this._wartet) return; // spätes Ende des vorigen Songs, der nächste lädt schon
      if (this._nr + 1 < this._songs.length) { this._naechsterSong(); return; } // Band läuft einfach weiter
    }
    this._clearWatchdog();
    this._want = 'stop';
    this._pendingSeek = null;
    this._readDuration();
    if (this._duration > 0) this._time = this._duration;
    this._sfx('clack', 'stop');
    this._setState('stopped');
    this._emitProgress(1);
    const data = this.current;
    const umdrehen = this._seiteBWartet();
    this._emit('ended', { data, umdrehen });
    if (!umdrehen && this._nextStackId(false)) this._scheduleChanger(CHANGER_DELAY, data);
  }

  _onPlayerError(d) {
    if (!this.current || this.state === 'ejecting' || this.state === 'empty') return;
    this._clearWatchdog();
    if (this.state === 'ff' || this.state === 'rew') this._stopSpool();
    const wollteSpielen = this._want === 'play';
    this._want = 'stop';
    const message = d.message || 'Das Video kann gerade nicht abgespielt werden.';
    this._setState('stopped');
    this._emit('error', { message, code: d.code ?? null });
    // Mixtape: gesperrten Song überspringen. -1 = keine Verbindung, da hilft auch der nächste Song nicht.
    if (this._songs) {
      if (!wollteSpielen || d.code === 153 || d.code === -1) return;
      if (this._nr + 1 < this._songs.length) { this._spaeter(ERROR_NEXT_DELAY, this.current, () => this._naechsterSong()); return; }
      if (this._seiteBWartet()) return;
    }
    // 153 = YouTube lehnt die ganze Seite ab: die nächste Kassette hätte denselben Fehler → Stapel stehen lassen
    // Nur weiterschalten, wenn gerade gespielt werden sollte – nicht, wenn die Kassette bloß drinsteckt (z. B. nach dem Öffnen)
    if (wollteSpielen && d.code !== 153 && this._nextStackId(false)) this._scheduleChanger(ERROR_NEXT_DELAY, this.current);
  }

  // ---------------------------------------------------------------- Abläufe
  _lock(fn) {
    if (this._busy) return Promise.resolve(false);
    this._busy = true;
    this._emit('busy', { busy: true });
    const run = (async () => {
      try {
        return await fn();
      } catch (e) {
        console.error('[deck]', e);
        return false;
      } finally {
        this._busy = false;
        if (!this._disposed) this._emit('busy', { busy: false });
      }
    })();
    this._op = run;
    return run;
  }

  /** Seite nach oben legen, Band am Anfang. Bei normalen Kassetten bleibt alles beim Alten. */
  _legeSeite(seite) {
    this._songs = songsVon(this.current, seite);
    this.seite = this._songs ? seite : 0;
    this._nr = 0;
    this._wartet = false;
    if (!this._songs) return;
    this._time = 0;
    this._pendingSeek = null;
    this._duration = this._start(this._songs.length);
  }

  /** Bandstelle, an der Song nr anfängt (nr = Anzahl → Länge der ganzen Seite). */
  _start(nr) {
    let s = 0;
    for (let i = 0; i < nr; i++) s += this._songs[i].dauer;
    return s;
  }

  /** Bandstelle → Song und Sekunde darin. */
  _stelle(pos) {
    let t = Math.max(0, pos), nr = 0;
    while (nr < this._songs.length - 1 && t >= this._songs[nr].dauer) { t -= this._songs[nr].dauer; nr++; }
    return { nr, t: Math.min(t, this._songs[nr].dauer) };
  }

  /** Aktuelle Bandstelle in Sekunden. */
  _jetzt() {
    if (this._songs && this._wartet) return this._time;
    const t = this._safe(() => this.player.getTime(), 0) || 0;
    return this._songs ? this._start(this._nr) + Math.min(t, this._songs[this._nr].dauer) : t;
  }

  _seiteBWartet() { return !!this._songs && this.seite === 0 && this.hatAndereSeite; }

  _ladeSong(nr, t, autoplay) {
    this._nr = nr;
    this._wartet = true;
    this._time = this._start(nr) + t;
    this._safe(() => this.player.load(this._songs[nr].videoId, { autoplay, start: t }));
  }

  _naechsterSong() {
    this._cmd('play');
    this._pendingSeek = null;
    this._ladeSong(this._nr + 1, 0, true);
    this._setState('playing');
    this._emitProgress();
    this._wacheStart();
  }

  async _doInsert(data, autoplay) {
    if (!spielbar(data)) return false;
    this.current = data;
    this._time = 0;
    this._duration = 0;
    this._legeSeite(0);
    this._pendingSeek = null;
    this._want = autoplay ? 'play' : 'stop';
    this._setState('loading');
    this._emitProgress(0);
    if (this.animator && typeof this.animator.insert === 'function') {
      try { await this.animator.insert(data); } catch (e) { console.error('[deck] animator.insert', e); }
    }
    if (this._disposed) return false;
    this._sfx('clack', 'insert');
    this._legeAuf(autoplay);
    this._emit('inserted', { data });
    return true;
  }

  /** Tonkopf aufs Band: (ersten) Song laden und aufpassen, dass er auch startet. */
  _legeAuf(autoplay) {
    this._cmd(autoplay ? 'play' : 'stop');
    if (this._songs) this._ladeSong(0, 0, autoplay);
    else this._safe(() => this.player.load(videoIdOf(this.current), { autoplay }));
    let extended = false;
    const check = () => {
      if (this.state !== 'loading') return;
      const st = this._safe(() => this.player.getState(), -1);
      if (st === YT_PLAYING) { this._onPlayerPlaying(); return; }
      // YouTube lädt noch (langsames Netz) → noch etwas Geduld, statt zu früh zu meckern
      if (st === YT_BUFFERING && !extended) { extended = true; this._armWatchdog(6000, check); return; }
      this._setState('stopped');
      if (this._want === 'play') {
        this._want = 'stop';
        this._emit('hint', { message: 'Der Song startet nicht von allein – tippe auf Play oder direkt aufs Video.', code: 'autoplay-blocked' });
      }
    };
    this._armWatchdog(LOAD_WATCHDOG, check);
  }

  async _doEject(animate) {
    const data = this.current;
    if (!data) { this._setState('empty'); return; }
    this._clearWatchdog();
    if (this.state === 'ff' || this.state === 'rew') this._stopSpool();
    this._want = 'stop';
    this._cmd('stop');
    this._setState('ejecting');
    this._sfx('clack', 'eject');
    this._safe(() => this.player.stop());
    if (this.animator && typeof this.animator.eject === 'function') {
      try { await this.animator.eject(data, { instant: !animate }); } catch (e) { console.error('[deck] animator.eject', e); }
    }
    this.current = null;
    this._legeSeite(0);
    this._time = 0;
    this._duration = 0;
    this._pendingSeek = null;
    this._setState('empty');
    this._emitProgress(0);
    this._emit('ejected', { data });
  }

  /** Oberste gültige id liefern; take=true nimmt sie vom Stapel. Fehlende ids werden entfernt. */
  _nextStackId(take) {
    let changed = false;
    let found = null;
    while (this.stack.length) {
      const id = this.stack[0];
      const c = this._safe(() => this.getCassette(id), null);
      if (c) { found = { id, data: c }; break; }
      this.stack = this.stack.slice(1);
      changed = true;
    }
    if (found && take) {
      this.stack = this.stack.slice(1);
      changed = true;
    }
    if (changed) this._saveStack();
    return found;
  }

  async _insertNextFromStack(autoplay) {
    // Kassetten ohne gültigen Link überspringen (sonst hängt der Wechsler)
    for (;;) {
      const next = this._nextStackId(true);
      if (!next) return false;
      if (!spielbar(next.data)) {
        this._emit('error', { message: 'Eine Kassette im Stapel hat keinen gültigen YouTube-Link und wird übersprungen.', code: 'no-video' });
        continue;
      }
      return this._doInsert(next.data, autoplay);
    }
  }

  /** Nach einer Pause etwas tun – aber nur, wenn sich am Rekorder inzwischen nichts getan hat. */
  _spaeter(delay, data, fn) {
    this._cancelChanger();
    this._changerTimer = this._after(delay, () => {
      this._changerTimer = null;
      if (this._disposed || this._busy) return;
      if (this.state !== 'stopped' || this.current !== data) return;
      fn();
    });
  }

  _scheduleChanger(delay, endedData) {
    this._spaeter(delay, endedData, () => {
      if (!this._nextStackId(false)) return;
      this._lock(async () => {
        await this._doEject(true);
        await this._insertNextFromStack(true);
      });
    });
  }

  _cancelChanger() {
    if (this._changerTimer != null) {
      this.clock.clearTimeout(this._changerTimer);
      this._timers.delete(this._changerTimer);
      this._changerTimer = null;
    }
  }

  _startPlayback(pos) {
    this._cancelChanger();
    this._cmd('play');
    if (pos != null && this._songs) {
      // Mixtape: Liegt an der Stelle ein anderer Song, muss er erst geladen werden
      let s = this._stelle(pos);
      // Gerundete Längen: In der letzten Sekunde eines Songs kann das Video schon aus sein → gleich der nächste Song
      if (s.nr + 1 < this._songs.length && this._songs[s.nr].dauer - s.t < 1) { pos = this._start(s.nr + 1); s = this._stelle(pos); }
      if (s.nr !== this._nr) this._ladeSong(s.nr, s.t, true);
      else this._safe(() => this.player.seekTo(s.t));
    } else if (pos != null) this._safe(() => this.player.seekTo(pos));
    if (pos != null) this._time = pos;
    this._pendingSeek = null;
    this._safe(() => this.player.play());
    this._setState('playing'); // optimistisch; Player-Events bestätigen
    this._wacheStart();
  }

  /** Kommt nach dem Start kein Ton, hat der Browser blockiert → Hinweis. */
  _wacheStart() {
    this._armWatchdog(PLAY_WATCHDOG, () => {
      if (this.state !== 'playing') return;
      const st = this._safe(() => this.player.getState(), YT_PLAYING);
      if (st === YT_PLAYING || st === YT_BUFFERING) return;
      this._want = 'stop';
      this._setState('paused');
      this._emit('hint', { message: 'Der Browser hat das Abspielen blockiert – tippe einmal direkt aufs Video.' });
    });
  }

  // ---------------------------------------------------------------- Spulen
  _spool(dir) {
    if (this._disposed || this._busy) return;
    const s = this.state;
    const name = dir > 0 ? 'ff' : 'rew';
    if (s === name) {
      // gleiche Taste nochmal → Spulen aus, Band steht
      this._sfx('clack', 'key');
      this._pendingSeek = this._spoolPos;
      this._stopSpool();
      this._setState('stopped');
      this._emitProgress();
      return;
    }
    if (!(s === 'playing' || s === 'paused' || s === 'stopped' || s === 'ff' || s === 'rew')) return;
    this._sfx('clack', 'key');
    if (s !== 'ff' && s !== 'rew') {
      this._spoolPos = this._pendingSeek != null ? this._pendingSeek : this._jetzt();
      this._readDuration();
      this._cmd('stop');
      this._safe(() => this.player.pause());
    }
    this._clearWatchdog();
    this._cancelChanger();
    this._spoolLast = this.clock.now();
    this._sfx('startWhirr', dir);
    this._setState(name);
    this._time = this._spoolPos;
    this._emitProgress();
  }

  _spoolTick() {
    const now = this.clock.now();
    const dt = Math.max(0, (now - this._spoolLast) / 1000);
    this._spoolLast = now;
    const dir = this.state === 'ff' ? 1 : this.state === 'rew' ? -1 : 0;
    if (!dir) return;
    if (!(this._duration > 0)) this._readDuration();
    let pos = this._spoolPos + dir * (this._songs ? MIX_SPOOL_SPEED : SPOOL_SPEED) * dt;
    let hit = false;
    if (pos <= 0) { pos = 0; hit = true; }
    if (this._duration > 0 && pos >= this._duration) { pos = this._duration; hit = true; }
    this._spoolPos = pos;
    this._time = pos;
    this._emitProgress();
    if (hit) {
      // Bandende/-anfang: automatisch Stopp
      this._pendingSeek = pos;
      this._stopSpool();
      this._sfx('clack', 'stop');
      this._setState('stopped');
    }
  }

  _stopSpool() {
    this._sfx('stopWhirr');
  }

  // ---------------------------------------------------------------- Zustand & Fortschritt
  _setState(next) {
    const prev = this.state;
    if (prev === next) return;
    this.state = next;
    this._sfx('setTapeRunning', next === 'playing');
    if (next !== 'ff' && next !== 'rew') this._sfx('stopWhirr');
    this._updateInterval();
    this._emit('state', { state: next, prev });
    const latched = next === 'playing' ? 'play'
      : next === 'paused' ? 'pause'
        : next === 'ff' ? 'ff'
          : next === 'rew' ? 'rew' : null;
    if (latched !== this._keys) {
      this._keys = latched;
      this._emit('keys', { latched });
    }
  }

  _updateInterval() {
    this._stopInterval();
    const s = this.state;
    if (s === 'playing') {
      this._interval = this.clock.setInterval(() => {
        this._readTime();
        this._emitProgress();
      }, PLAY_TICK);
    } else if (s === 'ff' || s === 'rew') {
      this._interval = this.clock.setInterval(() => this._spoolTick(), SPOOL_TICK);
    }
  }

  _stopInterval() {
    if (this._interval != null) this.clock.clearInterval(this._interval);
    this._interval = null;
  }

  _readTime() {
    if (this._songs) { this._time = this._jetzt(); return; }
    const t = this._safe(() => this.player.getTime(), null);
    if (typeof t === 'number' && Number.isFinite(t)) this._time = t;
    this._readDuration();
  }

  _readDuration() {
    if (this._songs) return; // die Länge der Seite steht fest
    const d = this._safe(() => this.player.getDuration(), 0);
    if (typeof d === 'number' && d > 0) this._duration = d;
  }

  _emitProgress(forceP) {
    const pr = this.progress;
    if (typeof forceP === 'number') pr.p = forceP;
    this._emit('progress', pr);
  }

  _armWatchdog(ms, fn) {
    this._clearWatchdog();
    this._watchdog = this._after(ms, () => { this._watchdog = null; fn(); });
  }

  _clearWatchdog() {
    if (this._watchdog != null) {
      this.clock.clearTimeout(this._watchdog);
      this._timers.delete(this._watchdog);
      this._watchdog = null;
    }
  }

  _after(ms, fn) {
    const id = this.clock.setTimeout(() => {
      this._timers.delete(id);
      if (!this._disposed) fn();
    }, ms);
    this._timers.add(id);
    return id;
  }

  // ---------------------------------------------------------------- Helfer
  _saveStack() {
    try {
      if (this.storage && typeof this.storage.saveStack === 'function') this.storage.saveStack([...this.stack]);
    } catch { /* */ }
    this._emit('stack', { stack: [...this.stack] });
  }

  _sfx(name, ...args) {
    const s = this.sfx;
    if (!s || typeof s[name] !== 'function') return;
    try { s[name](...args); } catch { /* Geräusche dürfen nie stören */ }
  }

  _safe(fn, fallback) {
    try {
      const r = fn();
      return r === undefined ? fallback : r;
    } catch {
      return fallback;
    }
  }

  _emit(type, detail) {
    if (this._disposed) return;
    try {
      this.dispatchEvent(new CustomEvent(type, { detail }));
    } catch (e) {
      console.error('[deck] listener', e);
    }
  }
}

export default Deck;
