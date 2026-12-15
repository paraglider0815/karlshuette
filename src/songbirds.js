// Vogel-Population: feste Reviere im begehbaren Gebiet. Jeder Vogel sitzt auf einer Singwarte (Baumspitze,
// Specht am Stamm, Kauz in der Krone), singt in Strophenfolgen mit Pausen und wechselt ab und zu die Warte.
// Rufe gehen nur von diesen Vögeln aus; ob und wie laut sie zu hören sind, entscheidet die Entfernung (hearing.js).
import { BIRD_COLORS, buildBird, bez, bezLen, disposeModel } from 'wildlife';
import { openness } from 'world';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const HUT = [-3, 2];

// Arten: Modell, Größe, Ruf, Strophenabstand [s], Warte
const SPECIES = {
  buchfink: { col: 'buchfink', scale: 1.15, call: 'chaffinch', gap: [7, 14], perch: 'top' },
  amsel: { col: 'amsel', scale: 1.9, call: 'blackbird', gap: [6, 13], perch: 'top' },
  rotkehlchen: { col: 'rotkehlchen', scale: 1.1, call: 'robin', gap: [5, 11], perch: 'top' },
  kohlmeise: { col: 'kohlmeise', scale: 1.1, call: 'tit', gap: [5, 12], perch: 'top' },
  specht: { col: 'specht', scale: 1.9, call: 'woodpecker', gap: [20, 50], perch: 'trunk' },
  kauz: { col: 'kauz', scale: 3.1, call: 'owl', gap: [25, 60], perch: 'crown' },
};
// Reviere je Hektar im ganzen Wald mit Baumstandorten (±180 m, rund 13 ha); Kauz und Specht brauchen große Reviere
const DENSITY = {
  summer: { buchfink: 2.4, amsel: 1.2, rotkehlchen: 1.2, kohlmeise: 1.0, specht: 0.15, kauz: 0.2 },
  winter: { kohlmeise: 1.6, rotkehlchen: 0.8, specht: 0.15, kauz: 0.2 },
};
const SHOW = 70, HIDE = 90;     // Modell erst in Kameranähe bauen, weiter weg wieder freigeben

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = (a, b) => a + Math.random() * (b - a);

export class Songbirds {
  constructor(scene, mat) {
    this.scene = scene; this.mat = mat; this.list = []; this.raven = null;
    this.onCall = null;          // (kind, x, y, z) → true, wenn hörbar abgespielt
    this.stats = { calls: 0, heard: 0 };
  }

  /** sites: Baumstandorte (treeSites); topOf(site) → Höhe der Spitze; trunkR(site) → Stammradius; groundAt(x, z) */
  setWorld({ sites, season, topOf, trunkR, groundAt }) {
    for (const b of this.list) if (b.m) disposeModel(b.m);
    if (this.raven) for (const m of this.raven.ms) disposeModel(m);
    this.list = []; this.raven = null;
    Object.assign(this, { season, topOf, trunkR, groundAt });
    const R = rng(season === 'winter' ? 731 : 137);
    const pool = sites.filter((s) => !s.young);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const s of pool) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
    this.area = (x1 - x0) * (z1 - z0) / 1e4;                                   // ha
    // Raster für die Bäume eines Reviers
    const cell = new Map(), key = (x, z) => Math.floor(x / 20) * 4096 + Math.floor(z / 20);
    for (const s of pool) { const k = key(s.x, s.z); (cell.get(k) || cell.set(k, []).get(k)).push(s); }
    this._near = (x, z, r) => {
      const out = [], n = Math.ceil(r / 20);
      for (let a = -n; a <= n; a++) for (let c = -n; c <= n; c++)
        for (const s of cell.get(key(x + a * 20, z + c * 20)) || []) if (Math.hypot(s.x - x, s.z - z) < r) out.push(s);
      return out;
    };
    const centers = [];
    for (const [sp, dens] of Object.entries(DENSITY[season === 'winter' ? 'winter' : 'summer'])) {
      const n = Math.round(dens * this.area), gap = Math.sqrt(1e4 / dens) * 0.7;   // Mindestabstand gleichartiger Reviere
      // Singvögel gern an Waldrändern (Lichtung, Wege), Amsel besonders; Specht an alten Fichten
      const test = sp === 'specht' ? (s) => s.sp === 'spruce' && s.s > 0.5
        : sp === 'kauz' ? () => true
        : (s) => openness(s.x, s.z) > 0.02 || R() < (sp === 'amsel' ? 0.25 : 0.5);
      for (let i = 0; i < n; i++) {
        let c = null;
        for (let k = 0; k < 300 && !c; k++) {
          const s = pool[Math.floor(R() * pool.length)];
          if (test(s) && !centers.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < (q.sp === sp ? gap : 8))) c = s;
        }
        if (!c) continue;
        centers.push({ x: c.x, z: c.z, sp });
        this._add(sp, c);
      }
    }
    if (season === 'winter') this._addRavens();
  }

  _add(sp, center) {
    const S = SPECIES[sp];
    const trees = this._near(center.x, center.z, sp === 'kauz' ? 60 : 28).filter((s) => S.perch !== 'trunk' || s.sp === 'spruce' || s.sp === 'fir');
    if (!trees.includes(center)) trees.push(center);
    const b = { sp, S, m: null, trees, s: 'perch', bout: false, boutT: rand(5, 60), songT: rand(1, S.gap[1]), moveT: rand(40, 200), x: 0, y: 0, z: 0, yaw: Math.random() * TAU, rz: 0, flap: 0 };
    this._perch(b, this._spot(b, center));
    this.list.push(b);
  }
  _model(b) {
    const m = buildBird(this.mat, BIRD_COLORS[b.S.col], Math.floor(Math.random() * 999));
    m.root.scale.setScalar(b.S.scale);
    m.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = true; } });
    this._fold(m);
    this.scene.add(m.root);
    return m;
  }

  _addRavens() {
    const ms = [0, 1].map((i) => {
      const m = buildBird(this.mat, BIRD_COLORS.rabe, 40 + i);
      m.root.scale.setScalar(4.8);
      m.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = true; } });
      m.root.visible = false; this.scene.add(m.root);
      return m;
    });
    this.raven = { ms, s: 'away', t: rand(30, 200), path: null, u: 0, len: 1, callT: 0, flap: 0 };
  }

  /** Platz auf der Warte eines Baums: Position, Blickrichtung, Körperneigung */
  _spot(b, site) {
    const gy = this.groundAt(site.x, site.z), top = this.topOf(site);
    if (b.S.perch === 'top') return { site, x: site.x, y: top + 0.02, z: site.z, yaw: null, rz: 0.25 };
    const a = Math.atan2(HUT[1] - site.z, HUT[0] - site.x) + rand(-1.2, 1.2), trunk = b.S.perch === 'trunk';
    const r = this.trunkR(site) + (trunk ? 0.06 : 0.55);
    const x = site.x + Math.cos(a) * r, z = site.z + Math.sin(a) * r;
    const yaw = Math.atan2(-(site.z - z), site.x - x);              // Bauch zum Stamm
    return { site, x, z, y: gy + (top - gy) * (trunk ? rand(0.3, 0.55) : rand(0.4, 0.6)), yaw: trunk ? yaw : yaw + Math.PI, rz: trunk ? 1.35 : 0.55 };   // Kauz schaut vom Stamm weg
  }
  _perch(b, P) {
    Object.assign(b, { site: P.site, x: P.x, y: P.y, z: P.z, s: 'perch' });
    if (P.yaw !== null) b.yaw = P.yaw;
    b.rz = P.rz;
  }

  _fold(m) { for (const w of m.wings) { w.g.rotation.x = w.sd * 1.35; w.g.scale.z = 0.5; } }
  _beat(m, t, k = 1) {
    const a = Math.sin(t * TAU * 12 * k) * 0.95;
    for (const w of m.wings) { w.g.rotation.x = -w.sd * a; w.g.scale.z = 1; }
  }

  /** Gesangsbereitschaft 0..1 je Art nach Tageszeit, Jahreszeit und Regen */
  _act(sp, e) {
    let a = 0;
    if (sp === 'kauz') a = e.night > 0.7 ? (e.winter ? 0.5 : 0.25) : 0;
    else if (sp === 'specht') a = e.winter ? (e.day > 0.6 ? 0.12 : 0) : (e.day > 0.5 ? 0.25 : 0);
    else if (e.winter) a = e.day > 0.4 ? 0.15 : 0;
    else {
      a = e.day * 0.2 + e.chorus * 0.75;
      if (sp === 'kohlmeise') a *= 0.7;
      if (sp === 'amsel' || sp === 'rotkehlchen') a += e.evening * 0.35;     // Abendgesang
    }
    return a * (1 - 0.75 * e.wet);
  }

  update(dt, hours, sunAlt, precip, camPos) {
    if (!this.list.length) return;
    const winter = this.season === 'winter';
    const day = sstep(-6, 4, sunAlt), night = 1 - day, morning = hours < 12;
    const e = {
      day, night, winter, wet: sstep(0.25, 0.6, precip),
      chorus: morning ? sstep(-8, -1, sunAlt) * (1 - sstep(10, 25, sunAlt)) : 0,
      evening: !morning ? sstep(12, 3, sunAlt) * sstep(-7, -2, sunAlt) : 0,
    };
    for (const b of this.list) {
      const act = this._act(b.sp, e);
      b.boutT -= dt;
      if (Math.abs(act - (b.lastAct ?? act)) > 0.2) b.boutT = Math.min(b.boutT, rand(0, 8));   // Tageszeit springt: bald neu entscheiden
      b.lastAct = act;
      if (act < 0.01) b.bout = false;
      else if (b.boutT <= 0) { b.bout = Math.random() < act; b.boutT = rand(30, 120); if (b.bout) b.songT = rand(0.5, 4); }
      if (b.s === 'perch') {
        if (b.bout) {
          b.songT -= dt;
          if (b.songT <= 0) { b.songT = rand(...b.S.gap); this._call(b.S.call, b.x, b.y + 0.1, b.z); b.sing = 0.6; }
        }
        b.moveT -= dt;
        if (b.moveT <= 0 && b.trees.length > 1 && (!b.bout || b.songT > 3)) this._fly(b);
        // kleine Kopfbewegungen, beim Singen Kopf leicht gehoben
        b.sing = Math.max(0, (b.sing || 0) - dt);
        if (b.m) {
          if (Math.random() < dt * 0.8) b.m.head.rotation.y = rand(-0.7, 0.7);
          b.m.head.rotation.z = b.sing > 0 ? 0.35 : 0;
          b.m.body.rotation.z = b.rz;
        }
      } else if (b.s === 'fly') {
        b.u = Math.min(1, b.u + 8 * dt / b.len);
        const p = bez(...b.path, b.u), q = bez(...b.path, Math.min(1, b.u + 0.02));
        if (Math.hypot(q[0] - p[0], q[2] - p[2]) > 1e-4) b.yaw = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
        b.x = p[0]; b.y = p[1]; b.z = p[2];
        b.flap += dt;
        if (b.m) { if (b.flap % 0.75 < 0.42 || b.u > 0.85) this._beat(b.m, b.flap); else this._fold(b.m); b.m.body.rotation.z = 0; }
        if (b.u >= 1) { if (b.m) this._fold(b.m); this._perch(b, b.dest); b.moveT = rand(60, 240); }
      }
      // Modell nur in Kameranähe zeigen
      const d = Math.hypot(camPos.x - b.x, camPos.y - b.y, camPos.z - b.z);
      if (!b.m && d < SHOW) b.m = this._model(b);
      else if (b.m && d > HIDE) { disposeModel(b.m); b.m = null; }
      if (b.m) { b.m.root.position.set(b.x, b.y, b.z); b.m.root.rotation.set(0, b.yaw, 0); }
    }
    if (this.raven) this._updateRaven(dt, e, camPos);
  }

  _fly(b) {
    const cand = b.trees.filter((s) => s !== b.site);
    b.dest = this._spot(b, cand[Math.floor(Math.random() * cand.length)]);
    const from = [b.x, b.y, b.z], to = [b.dest.x, b.dest.y, b.dest.z];
    b.s = 'fly'; b.u = 0;
    b.path = [from, [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 2, (from[2] + to[2]) / 2], to];
    b.len = bezLen(...b.path);
  }

  /** Kolkrabenpaar: streicht ab und zu hoch über das Gebiet und ruft dabei */
  _updateRaven(dt, e, camPos) {
    const V = this.raven;
    V.t -= dt;
    if (V.s === 'away') {
      if (V.t <= 0 && e.day > 0.4) {
        const a = Math.random() * TAU, c = [HUT[0] + rand(-30, 30), HUT[1] + rand(-30, 30)];
        const A = [c[0] + Math.cos(a) * 150, 0, c[1] + Math.sin(a) * 150], B = [c[0] - Math.cos(a) * 150, 0, c[1] - Math.sin(a) * 150];
        const h = this.groundAt(c[0], c[1]) + rand(28, 42);
        A[1] = h + 6; B[1] = h + 10;
        V.path = [A, [c[0], h, c[1]], B]; V.len = bezLen(...V.path); V.u = 0; V.s = 'over'; V.callT = rand(2, 6);
        for (const m of V.ms) m.root.visible = true;
      } else if (V.t <= 0) V.t = 60;
      return;
    }
    V.u += 11 * dt / V.len; V.flap += dt;
    if (V.u >= 1) { V.s = 'away'; V.t = rand(150, 420); for (const m of V.ms) m.root.visible = false; return; }
    V.callT -= dt;
    V.ms.forEach((m, i) => {
      const u = clamp(V.u - i * 0.03, 0, 1), p = bez(...V.path, u), q = bez(...V.path, Math.min(1, u + 0.02));
      m.root.position.set(p[0] + i * 1.5, p[1] + i * 0.8, p[2]);
      m.root.rotation.set(0, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), 0);
      const a = Math.sin((V.flap + i * 0.4) * TAU * 2.6) * 0.6;
      for (const w of m.wings) { w.g.rotation.x = -w.sd * a; w.g.scale.z = 1; }
      if (i === 0 && V.callT <= 0) { V.callT = rand(3, 9); this._call('raven', p[0], p[1], p[2]); }
    });
  }

  _call(kind, x, y, z) {
    this.stats.calls++;
    if (this.onCall && this.onCall(kind, x, y, z)) this.stats.heard++;
  }

  /** Debug: Zustand aller Vögel mit Abstand zur Kamera */
  status(camPos) {
    const d = (x, y, z) => (camPos ? Math.round(Math.hypot(camPos.x - x, camPos.y - y, camPos.z - z)) : null);
    const out = this.list.map((b) => ({ art: b.sp, zustand: b.s, singt: b.bout, x: +b.x.toFixed(1), y: +b.y.toFixed(1), z: +b.z.toFixed(1), abstand: d(b.x, b.y, b.z) }));
    if (this.raven) { const p = this.raven.ms[0].root.position; out.push({ art: 'rabe', zustand: this.raven.s, abstand: this.raven.s === 'over' ? d(p.x, p.y, p.z) : null }); }
    const arten = {}; for (const b of this.list) arten[b.sp] = (arten[b.sp] || 0) + 1;
    out.sort((p, q) => (p.abstand ?? 1e9) - (q.abstand ?? 1e9));
    return { ...this.stats, flaeche_ha: +this.area.toFixed(1), modelle: this.list.filter((b) => b.m).length, arten, naechste: out.slice(0, 10) };
  }
}
