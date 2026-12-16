// Soundkulisse (Web Audio): Wind, Bach, Feuer, Regen prozedural; Tierrufe wahlweise synthetisch
// oder als echte Aufnahmen (kurze Ausschnitte, siehe sounds/CREDITS.md).
// Abhängig von Jahreszeit, Tageszeit, Zoomstufe (Kameraabstand) und davon, was im Bild ist.
import * as THREE from 'three';
import { nearestWater } from 'world';
import { CLIPS } from 'clips';

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Soundscape {
  constructor() {
    this.ctx = null; this.running = false; this.enabled = true;
    this.next = {}; this.events = {}; this.gust = 0.5; this.gustTarget = 0.5; this.v = new THREE.Vector3();
    this.real = true;          // Tierrufe, Bach und Schritte im Schnee als echte Aufnahmen (sofern vorhanden)
    this.clipBufs = {};        // Ruf -> [{ buf, gain, segs }]
    this.clipState = 'idle';
  }

  /** Aufnahmen laden und dekodieren (einmal, nach dem ersten Start des AudioContext) */
  async _loadClips() {
    if (this.clipState !== 'idle') return;
    this.clipState = 'loading';
    const data = window.__clipData || {};
    const jobs = [];
    for (const [kind, list] of Object.entries(CLIPS)) for (const c of list) {
      jobs.push((async () => {
        try {
          const r = await fetch(data[c.file] || c.file);
          const buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
          if (c.loop) this._startLoop(kind, this._seamless(buf), c.gain ?? 1);
          else (this.clipBufs[kind] ||= []).push({ buf, gain: c.gain ?? 1, segs: c.segs });
        } catch (e) { console.warn('[audio] Aufnahme nicht ladbar', c.file, e); }
      })());
    }
    await Promise.all(jobs);
    this.clipState = 'ready';
  }

  /** Schleife nahtlos machen: das letzte Stück (1,5 s) wird gleichleistend in den Anfang geblendet */
  _seamless(buf) {
    const xf = Math.min(Math.floor(buf.sampleRate * 1.5), buf.length >> 2), n = buf.length - xf;
    const out = this.ctx.createBuffer(buf.numberOfChannels, n, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const a = buf.getChannelData(ch), o = out.getChannelData(ch);
      o.set(a.subarray(0, n));
      for (let i = 0; i < xf; i++) { const k = i / xf; o[i] = a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k); }
    }
    return out;
  }

  /** Dauerklang als Aufnahme (Bach): läuft ständig, update() blendet zwischen Aufnahme und Synthese um */
  _startLoop(kind, buf, gain) {
    if (kind !== 'stream') return;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    src.connect(this.streamRec); src.start(0, Math.random() * buf.duration);
    this.streamRecGain = gain;
  }

  /** Ruf als Aufnahme abspielen; false, wenn keine vorhanden (dann synthetisch) */
  _clip(kind, vol, pan, lp = 0) {
    if (!this.real) return false;
    const list = this.clipBufs[kind];
    if (!list || !list.length) return false;
    const c = list[Math.floor(Math.random() * list.length)];
    const ctx = this.ctx, t = ctx.currentTime + 0.03;
    const src = ctx.createBufferSource(); src.buffer = c.buf;
    src.playbackRate.value = rand(0.97, 1.03);                     // kleine Variation, damit Wiederholungen weniger auffallen
    const v = this._voice(pan, vol * c.gain * 1.6, lp);
    if (c.segs) {                                                  // ein einzelner Abschnitt (z. B. ein Schritt), weich ausgeblendet
      const [s0, d] = c.segs[Math.floor(Math.random() * c.segs.length)];
      const env = ctx.createGain();
      env.gain.setValueAtTime(1, t); env.gain.setValueAtTime(1, t + d * 0.75); env.gain.linearRampToValueAtTime(0, t + d);
      src.connect(env).connect(v); src.start(t, s0, d + 0.02);
    } else { src.connect(v); src.start(t); }
    return true;
  }

  get active() { return this.running && this.ctx && this.ctx.state === 'running'; }

  start() {
    if (!this.ctx) this._init();
    this.ctx.resume();
    this._loadClips();
    this.running = true;
    this.master.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.8);
  }

  stop() {
    if (!this.ctx) return;
    this.running = false;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  _init() {
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    this.master.connect(comp).connect(ctx.destination);
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 2048; comp.connect(this.analyser);

    // Rauschquellen
    const len = ctx.sampleRate * 3;
    this.white = ctx.createBuffer(1, len, ctx.sampleRate);
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = this.white.getChannelData(0), b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      w[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * w[i]) / 1.02; b[i] = last * 3.5;
    }
    const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 2); return s; };
    const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const filt = (type, f, q = 1) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };

    // Wind (tief, böig) und Rauschen in Nadeln/Blättern (hoch)
    this.windF = filt('bandpass', 400, 0.6);
    this.windG = gain();
    loop(this.brown).connect(this.windF).connect(this.windG).connect(this.master);
    // Regen (breites Rauschen) und Sturmheulen (zweites, höheres Windband)
    this.rainG = gain();
    loop(this.white).connect(filt('highpass', 500)).connect(filt('lowpass', 6500)).connect(this.rainG).connect(this.master);
    this.howlF = filt('bandpass', 700, 3);
    this.howlG = gain();
    loop(this.brown).connect(this.howlF).connect(this.howlG).connect(this.master);
    this._loop = loop; this._filt = filt; this._gain = gain;
    this.rustleF = filt('bandpass', 3200, 0.5);
    this.rustleG = gain();
    loop(this.white).connect(filt('highpass', 1800)).connect(this.rustleF).connect(this.rustleG).connect(this.master);

    // Bach: mehrere springende Bandpässe ergeben das Plätschern
    this.streamG = gain(); this.streamPan = ctx.createStereoPanner();
    this.streamG.connect(this.streamPan).connect(this.master);
    this.streamSyn = gain(1); this.streamSyn.connect(this.streamG);   // synthetisches Plätschern
    this.streamRec = gain(0); this.streamRec.connect(this.streamG);   // Aufnahme (Schleife), sobald geladen
    this.bubbles = [700, 1300, 2100, 3300].map((f) => {
      const bp = filt('bandpass', f, 9); const g = gain(0.5);
      loop(this.white).connect(bp).connect(g).connect(this.streamSyn);
      return { bp, g, base: f };
    });
    const rumble = filt('lowpass', 380); const rg = gain(0.6);
    loop(this.brown).connect(rumble).connect(rg).connect(this.streamSyn);

    // Feuer: tiefes Fauchen + geplante Knackser
    this.fireG = gain(); this.firePan = ctx.createStereoPanner();
    this.fireG.connect(this.firePan).connect(this.master);
    const roar = filt('lowpass', 220); const roarG = gain(0.7);
    loop(this.brown).connect(roar).connect(roarG).connect(this.fireG);
    this.fireBus = gain(1); this.fireBus.connect(this.fireG);

    // Grillen (Sommernacht): amplitudenmodulierter Sinus, mehrere Tiere
    this.cricketG = gain();
    this.cricketG.connect(this.master);
    this.crickets = [4300, 4650, 4950].map((f, i) => {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const am = gain(0); const mod = ctx.createOscillator(); mod.type = 'square'; mod.frequency.value = 26 + i * 3;
      const depth = gain(0.5); mod.connect(depth).connect(am.gain);
      const env = gain(0); const pan = ctx.createStereoPanner(); pan.pan.value = [-0.7, 0.2, 0.8][i];
      o.connect(am).connect(env).connect(pan).connect(this.cricketG);
      o.start(); mod.start();
      return { env };
    });
  }

  // Pegel (dBFS) und Lautstärken der Schichten – für Tests
  debug() {
    if (!this.analyser) return null;
    const a = new Float32Array(this.analyser.fftSize); this.analyser.getFloatTimeDomainData(a);
    let sum = 0; for (const x of a) sum += x * x;
    const g = (n) => +n.gain.value.toFixed(4);
    let peak = 0; for (const x of a) peak = Math.max(peak, Math.abs(x));
    return { state: this.ctx.state, events: { ...this.events }, peak: +peak.toFixed(3), dB: +(10 * Math.log10(sum / a.length + 1e-12)).toFixed(1),
      wind: g(this.windG), rustle: g(this.rustleG), stream: g(this.streamG), fire: g(this.fireG), crickets: g(this.cricketG) };
  }

  // --- Einzelereignisse ---
  /** Stimme: Lautstärke, Panorama und optional Tiefpass (Entfernung dämpft die Höhen) */
  _voice(pan, vol, lp = 0) {
    const ctx = this.ctx; const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
    const g = ctx.createGain(); g.gain.value = vol;
    if (lp > 0 && lp < 17000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5; g.connect(f).connect(p); }
    else g.connect(p);
    p.connect(this.master); return g;
  }
  _tone(dest, t, f0, f1, dur, vol, type = 'sine', vib = 0) {
    const ctx = this.ctx; const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    if (vib) { const l = ctx.createOscillator(); l.frequency.value = 28; const lg = ctx.createGain(); lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  _noise(dest, t, dur, vol, type, f, q = 1, buf = this.white) {
    const ctx = this.ctx; const s = ctx.createBufferSource(); s.buffer = buf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(fl).connect(g).connect(dest); s.start(t, Math.random() * 2, dur + 0.05);
  }

  /** Vogelruf; pan und lp (Tiefpass in Hz) kommen vom Ort des Vogels (songbirds.js) */
  bird(kind, vol, pan = rand(-0.9, 0.9), lp = 0) {
    if (!this.active) return;
    this.events[kind] = (this.events[kind] || 0) + 1;
    if (this._clip(kind, vol, pan, lp)) return;
    const t = this.ctx.currentTime + 0.05, d = this._voice(pan, vol, lp);
    if (kind === 'tit') {                     // Kohlmeise "zi-zi-bä"
      const n = 2 + Math.floor(rand(0, 3));
      for (let i = 0; i < n; i++) { const s = t + i * 0.32; this._tone(d, s, 7200, 6900, 0.09, 0.35); this._tone(d, s + 0.13, 4600, 4300, 0.13, 0.32); }
    } else if (kind === 'chaffinch') {        // Buchfink: fallender Triller + Schnörkel
      const n = 9 + Math.floor(rand(0, 5));
      for (let i = 0; i < n; i++) { const f = 5400 - i * 190; this._tone(d, t + i * 0.065, f, f * 0.9, 0.055, 0.3); }
      this._tone(d, t + n * 0.065 + 0.03, 3400, 6200, 0.18, 0.35);
    } else if (kind === 'blackbird') {        // Amsel: flötend
      let s = t; const n = 4 + Math.floor(rand(0, 4));
      for (let i = 0; i < n; i++) { const f = rand(1700, 3200), dur = rand(0.12, 0.28); this._tone(d, s, f, f * rand(0.85, 1.2), dur, 0.38, 'sine', rand(10, 60)); s += dur + rand(0.03, 0.09); }
    } else if (kind === 'robin') {            // Rotkehlchen: hohe, perlende Phrasen
      let s = t; const n = 6 + Math.floor(rand(0, 6));
      for (let i = 0; i < n; i++) { const f = rand(3800, 8200), dur = rand(0.04, 0.12); this._tone(d, s, f, f * rand(0.8, 1.25), dur, 0.25); s += dur + 0.02; }
    } else if (kind === 'raven') {            // Kolkrabe "krok"
      const n = 1 + Math.floor(rand(0, 3));
      for (let i = 0; i < n; i++) {
        const s = t + i * 0.45; const o = this.ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(360, s); o.frequency.linearRampToValueAtTime(300, s + 0.2);
        const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 2.5;
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.5, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + 0.22);
        o.connect(bp).connect(g).connect(d); o.start(s); o.stop(s + 0.25);
      }
    } else if (kind === 'woodpecker') {       // Buntspecht trommelt
      const n = 14 + Math.floor(rand(0, 8));
      for (let i = 0; i < n; i++) this._noise(d, t + i * (0.052 + i * 0.0012), 0.03, 0.55 * (1 - i / (n * 1.4)), 'bandpass', 1300, 4);
    } else if (kind === 'owl') {              // Waldkauz "huu … hu-hu-huuuu"
      this._tone(d, t, 440, 400, 0.7, 0.32, 'sine', 6);
      const s = t + 2.2;
      this._tone(d, s, 420, 410, 0.12, 0.22); this._tone(d, s + 0.25, 420, 410, 0.12, 0.22);
      this._tone(d, s + 0.55, 430, 380, 0.9, 0.3, 'sine', 9);
    } else if (kind === 'snowplop') {         // Schnee rutscht vom Ast
      this._noise(d, t, 0.35, 0.5, 'lowpass', 500, 0.7, this.brown);
      this._noise(d, t + 0.02, 0.2, 0.18, 'bandpass', 1500, 1.2);
    }
  }

  /** Wild und Eis: 'bark' Rehbock schreckt, 'fox' Füchsin bellt (Ranzzeit), 'clink' Eiszapfen zerspringt, 'drip' Tropfen */
  /** Laute, die bird() erzeugt (alle anderen über animal()) */
  isBird(kind) { return ['tit', 'chaffinch', 'blackbird', 'robin', 'raven', 'woodpecker', 'owl', 'snowplop'].includes(kind); }

  animal(kind, vol, pan = 0, lp = 0) {
    if (!this.active || vol < 0.003) return;
    this.events[kind] = (this.events[kind] || 0) + 1;
    if (this._clip(kind, vol, pan, lp)) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.03, d = this._voice(pan, vol, lp);
    if (kind === 'bark') {                      // heiseres "böö … böö"
      const n = 2 + Math.floor(rand(0, 3));
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.7, 1.1);
        this._noise(d, s, 0.28, 0.7, 'bandpass', 650, 2.5, this.brown);
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(240, s); o.frequency.exponentialRampToValueAtTime(170, s + 0.25);
        const bp = this._filt('bandpass', 800, 1.5), g = this._gain(0);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.4, s + 0.03); g.gain.exponentialRampToValueAtTime(0.001, s + 0.3);
        o.connect(bp).connect(g).connect(d); o.start(s); o.stop(s + 0.32);
      }
    } else if (kind === 'fox') {                // Füchsin: gellender, abfallender Schrei
      const n = 1 + Math.floor(rand(0, 3));
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(1.2, 1.8), dur = rand(0.55, 0.85);
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(700, s); o.frequency.linearRampToValueAtTime(1250, s + 0.12); o.frequency.exponentialRampToValueAtTime(520, s + dur);
        const lfo = ctx.createOscillator(), lg = this._gain(28); lfo.frequency.value = 23; lfo.connect(lg).connect(o.frequency);
        const bp = this._filt('bandpass', 1500, 1.8), g = this._gain(0);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.35, s + 0.06); g.gain.setTargetAtTime(0, s + dur * 0.7, 0.08);
        o.connect(bp).connect(g).connect(d); o.start(s); o.stop(s + dur + 0.3); lfo.start(s); lfo.stop(s + dur + 0.3);
      }
    } else if (kind === 'clink') {              // Eis zerspringt
      this._noise(d, t, 0.12, 0.6, 'highpass', 3500, 0.7);
      for (let i = 0; i < 5; i++) this._tone(d, t + rand(0, 0.12), rand(2800, 5200), rand(2600, 5000), rand(0.05, 0.14), 0.18, 'sine');
    } else if (kind === 'stepsnow') {           // Schritt im Schnee: Knirschen
      this._noise(d, t, 0.16, 0.7, 'bandpass', rand(900, 1500), 1.2);
      this._noise(d, t + 0.03, 0.12, 0.45, 'lowpass', 400, 0.7, this.brown);
    } else if (kind === 'stepcrust') {          // Schritt auf Harsch: Kruste bricht hart und knackend
      this._noise(d, t, 0.05, 0.9, 'highpass', rand(1800, 2600), 0.9);
      for (let i = 0; i < 3; i++) this._noise(d, t + 0.015 + i * rand(0.012, 0.03), 0.025, 0.6, 'bandpass', rand(2200, 3800), 2.5);
      this._noise(d, t + 0.04, 0.12, 0.5, 'lowpass', 300, 0.7, this.brown);
    } else if (kind === 'door') {               // Holztür knarrt beim Aufgehen
      const dur = rand(0.35, 0.6), o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(rand(150, 190), t); o.frequency.linearRampToValueAtTime(rand(230, 300), t + dur);
      const lfo = ctx.createOscillator(), lg = this._gain(25); lfo.frequency.value = rand(28, 40); lfo.connect(lg).connect(o.frequency);
      const bp = this._filt('bandpass', 900, 3), g = this._gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.06); g.gain.setTargetAtTime(0, t + dur * 0.7, 0.06);
      o.connect(bp).connect(g).connect(d); o.start(t); o.stop(t + dur + 0.3); lfo.start(t); lfo.stop(t + dur + 0.3);
    } else if (kind === 'doorclose') {          // Tür fällt ins Schloss: dumpfer Schlag, Klinke
      this._noise(d, t, 0.16, 0.8, 'lowpass', 220, 0.8, this.brown);
      this._tone(d, t, 120, 70, 0.14, 0.4, 'sine');
      this._noise(d, t + 0.02, 0.03, 0.25, 'bandpass', 3200, 3);
    } else if (kind === 'chop') {               // Axt spaltet ein Scheit: harter Schlag, kurzes Holzknacken
      this._noise(d, t, 0.04, 0.9, 'bandpass', rand(1400, 2200), 1.5);
      this._noise(d, t, 0.14, 0.8, 'lowpass', 260, 0.8, this.brown);
      this._tone(d, t, rand(190, 230), 90, 0.12, 0.5, 'sine');
      if (Math.random() < 0.6) this._noise(d, t + rand(0.05, 0.12), 0.05, 0.4, 'highpass', 2500, 0.8);   // Scheit fällt auseinander
    } else if (kind === 'step') {               // Schritt auf Boden/Gras
      this._noise(d, t, 0.09, 0.6, 'lowpass', rand(350, 600), 0.8, this.brown);
      this._noise(d, t, 0.05, 0.2, 'highpass', 3000, 0.7);
    } else if (kind === 'finch') {             // Gimpel "düh" bzw. Buchfink "pink"
      const n = 1 + Math.floor(rand(0, 2));
      for (let i = 0; i < n; i++) { const s = t + i * rand(0.35, 0.7), f = rand(1250, 1500); this._tone(d, s, f, f * 0.86, 0.22, 0.35, 'sine'); this._tone(d, s, f * 2, f * 1.7, 0.12, 0.06, 'sine'); }
    } else if (kind === 'flutter') {           // Vögel fliegen auf
      for (let i = 0; i < 9; i++) this._noise(d, t + i * 0.035 + rand(0, 0.01), 0.04, 0.5 * (1 - i / 10), 'bandpass', rand(500, 900), 1.2);
    } else if (kind === 'buzzard') {           // Mäusebussard "hiäh", gedehnt und abfallend
      const n = 1 + Math.floor(rand(0, 2));
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(1.4, 2.2), dur = rand(0.9, 1.3);
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(2300, s); o.frequency.linearRampToValueAtTime(2700, s + 0.1); o.frequency.exponentialRampToValueAtTime(1350, s + dur);
        const bp = this._filt('bandpass', 2600, 2.2), g = this._gain(0);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.3, s + 0.08); g.gain.setTargetAtTime(0, s + dur * 0.75, 0.1);
        o.connect(bp).connect(g).connect(d); o.start(s); o.stop(s + dur + 0.4);
      }
    } else if (kind === 'squirrel') {          // Eichhörnchen keckert "tuk-tuk-tuk"
      const n = 5 + Math.floor(rand(0, 6));
      for (let i = 0; i < n; i++) this._noise(d, t + i * rand(0.08, 0.12), 0.035, 0.55, 'bandpass', rand(2200, 3000), 3);
    } else if (kind === 'roofslide') {         // Dachlawine: Rauschen, das anschwillt
      const s = ctx.createBufferSource(); s.buffer = this.brown;
      const lp = this._filt('lowpass', 420, 0.7), g = this._gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.7); g.gain.setTargetAtTime(0, t + 1.3, 0.35);
      s.connect(lp).connect(g).connect(d); s.start(t, rand(0, 2), 3);
      this._noise(d, t + 0.2, 1.2, 0.18, 'bandpass', 1400, 0.8);
    } else if (kind === 'thump') {             // schwerer Schnee schlägt auf: dumpfer Schlag
      this._noise(d, t, 0.6, 1, 'lowpass', 160, 0.8, this.brown);
      this._tone(d, t, 70, 38, 0.4, 0.8, 'sine');
      this._noise(d, t + 0.05, 0.35, 0.25, 'lowpass', 600, 0.7, this.brown);
    } else if (kind === 'howl') {               // Wolf: langgezogenes Heulen, steigt an, hält, fällt ab
      const n = 1 + Math.floor(rand(0, 2));
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(4.5, 6), dur = rand(3.2, 4.6), f0 = rand(330, 400), f1 = f0 * rand(1.35, 1.6);
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(f0, s); o.frequency.linearRampToValueAtTime(f1, s + 0.9); o.frequency.setValueAtTime(f1, s + dur * 0.6);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.8, s + dur);
        const lfo = ctx.createOscillator(), lg = this._gain(4); lfo.frequency.value = 5.5; lfo.connect(lg).connect(o.frequency);
        const lp = this._filt('lowpass', 1600, 0.8), g = this._gain(0);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.32, s + 0.7); g.gain.setValueAtTime(0.32, s + dur * 0.65); g.gain.linearRampToValueAtTime(0, s + dur);
        o.connect(lp).connect(g).connect(d); o.start(s); o.stop(s + dur + 0.1); lfo.start(s); lfo.stop(s + dur + 0.1);
        this._noise(d, s, dur, 0.035, 'bandpass', f1 * 2, 2);
      }
    } else if (kind === 'stagbark') {          // Rotwild schreckt: tiefes, kurzes "böh"
      const n = 1 + Math.floor(rand(0, 2));
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.9, 1.4);
        this._noise(d, s, 0.32, 0.8, 'bandpass', 380, 2, this.brown);
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(150, s); o.frequency.exponentialRampToValueAtTime(105, s + 0.3);
        const bp = this._filt('bandpass', 450, 1.4), g = this._gain(0);
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.5, s + 0.04); g.gain.exponentialRampToValueAtTime(0.001, s + 0.35);
        o.connect(bp).connect(g).connect(d); o.start(s); o.stop(s + 0.38);
      }
    } else if (kind === 'squeak') {            // Maus fiept
      for (let i = 0; i < 2 + Math.floor(rand(0, 3)); i++) { const s = t + i * rand(0.07, 0.14), f = rand(5500, 7500); this._tone(d, s, f, f * 1.1, 0.05, 0.2, 'sine'); }
    } else if (kind === 'drip') {               // Tropfen
      const f = rand(1500, 2600);
      this._tone(d, t, f, f * 1.6, 0.05, 0.25, 'sine');
    }
  }

  _crackle(vol) {
    const t = this.ctx.currentTime + rand(0.01, 0.05);
    if (Math.random() < 0.12) this._noise(this.fireBus, t, rand(0.05, 0.1), vol * 1.3, 'bandpass', rand(600, 1100), 1.5);
    else this._noise(this.fireBus, t, rand(0.005, 0.025), vol * rand(0.3, 1), 'highpass', rand(1800, 4000), 0.8);
  }

  // Sichtbarkeit/Panorama eines Punktes: 1 im Bild, gedämpft außerhalb
  _view(camera, p) {
    this.v.copy(p).project(camera);
    const behind = this.v.z > 1;
    const inView = !behind && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.1;
    return { f: inView ? 1 : 0.55, pan: clamp((behind ? -this.v.x : this.v.x) * 0.85, -0.95, 0.95) };
  }

  _due(key, now, min, max) {
    if (this.next[key] === undefined) this.next[key] = now + rand(min * 0.3, max * 0.6);
    if (now < this.next[key]) return false;
    this.next[key] = now + rand(min, max);
    return true;
  }

  /** Donner: tiefes Grollen, bei nahem Einschlag mit Krachen. vol 0..1, dist in km */
  thunder(vol, dist) {
    if (!this.active) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.brown; src.loop = true;
    const lp = this._filt('lowpass', 900 / (1 + dist), 0.7), g = this._gain(0);
    src.connect(lp).connect(g).connect(this.master);
    const v = Math.min(1, vol) * 0.9, dur = 3.5 + dist * 1.5;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(v, now + 0.08 + dist * 0.15);
    g.gain.setTargetAtTime(v * 0.5, now + 0.5, 0.4);
    g.gain.setTargetAtTime(0, now + 1.2, dur / 3);
    lp.frequency.setTargetAtTime(120, now + 0.3, 1.2);
    src.start(now, Math.random() * 2); src.stop(now + dur + 2);
  }

  update(s) {
    if (!this.active) return;
    const ctx = this.ctx, now = ctx.currentTime, T = 0.4;
    const winter = s.season === 'winter';
    const day = sstep(-6, 4, s.sunAlt), night = 1 - day;
    // Zoom: 0 = nah an der Hütte, 1 = weit draußen
    const far = sstep(14, 70, s.camDist);
    const near = 1 - far;

    // Wind aus der Wettersimulation (m/s, Böen), sonst eigene Böen
    const wx = s.wx || null;
    if (wx) this.gust = Math.min(1.4, wx.speed / 12);
    else {
      if (Math.random() < 0.01) this.gustTarget = rand(0.2, 1);
      this.gust += (this.gustTarget - this.gust) * 0.02;
    }
    const windBase = winter ? 0.32 : 0.2;
    this.windG.gain.setTargetAtTime(windBase * (0.35 + 0.9 * far) * (0.3 + this.gust), now, T);
    this.windF.frequency.setTargetAtTime(220 + this.gust * 380 + far * 120, now, T);
    const howl = wx ? Math.max(0, wx.speed - 8) / 10 : 0;
    this.howlG.gain.setTargetAtTime(0.09 * Math.min(1, howl), now, T);
    this.howlF.frequency.setTargetAtTime(520 + 380 * Math.min(1, howl) + 120 * Math.sin(now * 0.7), now, T);
    this.rainG.gain.setTargetAtTime(wx ? 0.22 * wx.precip : 0, now, 1.2);
    this.rustleG.gain.setTargetAtTime((winter ? 0.05 : 0.11) * (0.35 + 0.8 * far) * (0.3 + this.gust), now, T);
    this.rustleF.frequency.setTargetAtTime(2600 + this.gust * 1600, now, T);

    // Bach (im Winter größtenteils zugefroren)
    const wp = nearestWater(s.camPos.x, s.camPos.z);
    const sp = new THREE.Vector3(wp.px, 0, wp.pz);
    const sd = s.camPos.distanceTo(sp);
    const sv = this._view(s.camera, sp);
    const lvl = s.water ? clamp(s.water.level / 0.45, 0.3, 2.8) * (1 - 0.8 * s.water.ice) : winter ? 0.5 : 1;   // Pegel und Eis
    this.streamG.gain.setTargetAtTime(0.4 * lvl * (wp.small ? 0.45 : 1) * sv.f / (1 + (sd / (9 * Math.sqrt(lvl))) ** 2), now, T);
    this.streamPan.pan.setTargetAtTime(sv.pan, now, T);
    const rec = this.real && this.streamRecGain ? 1 : 0, recG = this.streamRecGain || 0;              // Aufnahme oder Synthese, weich umgeblendet
    this.streamRec.gain.setTargetAtTime(rec * recG * 2.6, now, 0.3);       // 2,6: gleich laut wie die Synthese
    this.streamSyn.gain.setTargetAtTime(1 - rec, now, 0.3);
    for (const b of this.bubbles)
      if (Math.random() < 0.25) {
        b.bp.frequency.setTargetAtTime(b.base * rand(0.75, 1.45), now, 0.02);
        b.g.gain.setTargetAtTime(rand(0.15, 0.9), now, 0.03);
      }

    // Lagerfeuer
    const fp = new THREE.Vector3(...s.firePos);
    const fd = s.camPos.distanceTo(fp);
    const fv = this._view(s.camera, fp);
    const fireVol = s.fireLevel * fv.f / (1 + (fd / 8) ** 2);
    this.fireG.gain.setTargetAtTime(fireVol * 0.9, now, T);
    this.firePan.pan.setTargetAtTime(fv.pan, now, T);
    if (fireVol > 0.01 && Math.random() < 0.2 * Math.min(1, s.dt * 60)) this._crackle(0.5);

    // Grillen (Sommernacht)
    const crick = !winter ? sstep(2, -4, s.sunAlt) : 0;
    this.cricketG.gain.setTargetAtTime(0.025 * crick * (0.5 + 0.5 * near), now, T);
    if (crick > 0.01) for (const c of this.crickets)
      if (Math.random() < 0.06) { c.env.gain.setTargetAtTime(1, now, 0.02); c.env.gain.setTargetAtTime(0, now + rand(0.15, 0.4), 0.03); }

    // Vogelrufe kommen von den Vögeln selbst (songbirds.js); hier nur Schnee, der von den Ästen plumpst
    if (winter && this._due('plop', now, 5, 14 - 6 * this.gust)) this.bird('snowplop', 0.12 * (0.4 + 0.6 * near));
  }
}
