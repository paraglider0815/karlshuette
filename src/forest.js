// Revierwild: Rehe, Rotwild, Fuchs, Feldhasen und ein durchziehender Wolf leben ständig im ganzen Wald.
// Jedes Tier hat ein Streifgebiet und einen Tagesablauf (ruhen, ziehen, äsen), gibt Laute an seinem Ort von sich
// (Hörweite: hearing.js) und flüchtet vor der Kamera. Für einen Lichtungsbesuch läuft es an den Waldrand und wird an
// wildlife.js übergeben; danach zieht es dort weiter, wo es die Lichtung verlassen hat.
// Modelle (Animal aus wildlife.js) gibt es nur in Kameranähe; weiter weg wird nur die Position fortgeschrieben.
import { Animal, buildDeer, buildRed, buildFox, buildWolf, buildHare } from 'wildlife';
import { animalBlocked, openness, inInner } from 'world';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const HUT = [-3, 2];
const EDGE = 168;                 // Rand des Waldes mit Baumstandorten
const SHOW = 90, HIDE = 110;      // Modelle bauen / freigeben (Abstand zur Kamera)

// Art: Gehtempo, Fluchttempo, Gangart, Scheu (m), Streifgebiet (m), Besuchsrate der Lichtung (s)
const SPEC = {
  reh: { walk: 0.7, run: 6, gait: 'walk', shy: 16, range: 55, rate: 150 },
  hirsch: { walk: 0.85, run: 7, gait: 'walk', shy: 22, range: 110, rate: 450 },
  fuchs: { walk: 1.3, run: 5.5, gait: 'trot', shy: 8, range: 110, rate: 220 },
  hase: { walk: 1.2, run: 7, gait: 'run', shy: 8, range: 45, rate: 520 },
  wolf: { walk: 1.9, run: 7, gait: 'trot', shy: 30, range: 0, rate: 2400 },
};

export class ForestWild {
  constructor(scene, mat, wildlife) {
    this.scene = scene; this.mat = mat; this.wild = wildlife;
    this.list = []; this.onSound = null; this.log = [];
    wildlife.managed = new Set(Object.keys(SPEC));
    wildlife.pull = (kind, near) => this._pull(kind, near);
    wildlife.onGone = (kind, x, z, lost) => this._back(kind, x, z, lost);
  }

  /** sites: Baumstandorte (Stämme zum Ausweichen); groundAt über die ganze Fläche; stamp/snowAt/crust für Spuren im Schnee */
  setWorld({ sites, season, groundAt, stamp = null, snowAt = () => -Infinity, crust = () => 0 }) {
    for (const A of this.list) this._hide(A);
    this.list = []; this.wild.reserved = null;
    Object.assign(this, { season, groundAt });
    const winter = season === 'winter';
    this.env = {
      scene: this.scene, groundAt,
      stamp: winter && stamp ? (x, z, k) => { if (inInner(x, z, 1)) stamp(x, z, k); } : null,
      top: (x, z, k) => Math.max(groundAt(x, z), snowAt(x, z, k)), crust,
    };
    // Stämme im 4-m-Raster (Radius wie im Zu-Fuß-Modus)
    this.trunks = new Map();
    for (const s of sites) {
      const k = this._key(s.x, s.z), r = s.young ? 0.15 : 0.25 + 0.15 * s.s;
      (this.trunks.get(k) || this.trunks.set(k, []).get(k)).push([s.x, s.z, r]);
    }
    const homes = [];
    const home = (test, gap) => {
      for (let i = 0; i < 400; i++) {
        const p = [rand(-150, 150), rand(-150, 150)];
        if (this._blocked(p[0], p[1]) || openness(p[0], p[1]) > 0.05 || !test(p)) continue;
        if (homes.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < gap)) continue;
        homes.push(p); return p;
      }
      return [rand(-120, 120), rand(-120, 120)];
    };
    const nearHut = (r) => (p) => Math.hypot(p[0] - HUT[0], p[1] - HUT[1]) < r;
    for (let i = 0; i < 3; i++) {                       // Rehe: meist einzeln, auch zu zweit oder dritt
      const r = Math.random();
      this._add('reh', home(nearHut(140), 70), [{}, ...(r > 0.55 ? [{ s: 0.88 }] : []), ...(r > 0.85 ? [{ s: 0.85 }] : [])]);
    }
    const r = Math.random();                            // Rotwild: Hirsch, zwei Hirsche oder Kahlwild
    this._add('hirsch', home(nearHut(130), 60), r < 0.45 ? [{ stag: true }] : r < 0.7 ? [{ stag: true }, { stag: true, s: 0.92 }] : [{}, { s: 0.75 }, { s: 0.9 }]);
    this._add('fuchs', home(nearHut(60), 30), [{}]);
    for (let i = 0; i < 2; i++) this._add('hase', home(nearHut(90), 50), [{}]);
    const W = this._add('wolf', [0, 0], [{}]);
    W.s = 'away'; W.t = rand(300, 1200);
  }

  _add(kind, home, members) {
    const A = { kind, S: SPEC[kind], members, home, x: home[0], z: home[1], s: 'rest', t: rand(5, 60), wp: null, speed: 0,
      models: null, soundT: rand(60, 600), id: this.list.length };
    this.list.push(A);
    return A;
  }

  // ---------- Wege ----------
  _key(x, z) { return Math.floor(x / 4) * 4096 + Math.floor(z / 4); }
  _blocked(x, z) {
    if (Math.abs(x) > EDGE || Math.abs(z) > EDGE) return true;
    if (inInner(x, z, 3) && animalBlocked(x, z)) return true;           // Hütte, Schopf, Klo, Feuerstelle, Holzpolter
    const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++)
      for (const t of this.trunks.get((cx + a) * 4096 + cz + c) || []) if (Math.hypot(x - t[0], z - t[1]) < t[2] + 0.35) return true;
    return false;
  }
  _segOk(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0.6; s < d; s += 0.6) if (this._blocked(a[0] + (b[0] - a[0]) * s / d, a[1] + (b[1] - a[1]) * s / d)) return false;
    return !this._blocked(b[0], b[1]);
  }
  /** nächster Wegpunkt: im Streifgebiet, im Wald (die Lichtung gehört dem Besuch), frei erreichbar */
  _waypoint(A, test = null) {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * TAU, d = rand(6, 30);
      const p = [A.x + Math.cos(a) * d, A.z + Math.sin(a) * d];
      if (A.S.range && Math.hypot(p[0] - A.home[0], p[1] - A.home[1]) > A.S.range && Math.hypot(A.x - A.home[0], A.z - A.home[1]) < Math.hypot(p[0] - A.home[0], p[1] - A.home[1])) continue;
      if (openness(p[0], p[1]) > 0.08 || (test && !test(p))) continue;
      if (this._segOk([A.x, A.z], p)) return p;
    }
    return null;
  }

  // ---------- Tagesablauf ----------
  _act(kind, sunAlt) {
    const twilight = sunAlt > -12 && sunAlt < 10, night = sunAlt <= -12;
    return {
      reh: twilight ? 1 : night ? 0.6 : 0.15,
      hirsch: twilight ? 1 : night ? 0.8 : 0.05,
      fuchs: night ? 1 : twilight ? 0.5 : 0.05,
      hase: twilight ? 1 : night ? 0.8 : 0.1,
      wolf: night ? 1 : twilight ? 0.5 : 0,
    }[kind];
  }

  update(dt, elapsed, sunAlt, camPos, paused) {
    if (!this.list.length) return;
    if (this.wild.tame) camPos = { x: 1e6, y: 0, z: 1e6 };
    for (const A of this.list) {
      if (A.s === 'stage') continue;                           // gerade auf der Lichtung (wildlife.js)
      if (A.s === 'away') { this._away(A, dt, sunAlt); continue; }
      const act = this._act(A.kind, sunAlt);
      const dCam = Math.hypot(camPos.x - A.x, camPos.z - A.z);
      // Kamera oder ein Bewohner zu nah: Flucht
      const src = this.wild._src(A.x, A.z, camPos), dSrc = Math.hypot(src.x - A.x, src.z - A.z), up = src.y - this.groundAt(A.x, A.z);
      if (dSrc < A.S.shy && up < 8 && A.s !== 'flee') this._flee(A, src);
      this._think(A, dt, act, sunAlt);
      this._move(A, dt, elapsed, camPos, dCam);
    }
    if (!paused) this._approach(dt, sunAlt);              // wie wildlife.js: in der Pause keine neuen Besuche
  }

  _think(A, dt, act, sunAlt) {
    A.t -= dt;
    // Laute im Wald: Rehe schrecken in der Dämmerung, Füchsin bellt in Winternächten (Ranz), Wolf heult nachts
    A.soundT -= dt;
    if (A.soundT <= 0) {
      const winter = this.season === 'winter', y = this.groundAt(A.x, A.z);
      if (A.kind === 'reh' && act > 0.5) { if (Math.random() < 0.5) this._say('bark', A, y + 0.6); A.soundT = rand(300, 900); }
      else if (A.kind === 'hirsch' && act > 0.5) { if (Math.random() < 0.3) this._say('stagbark', A, y + 1); A.soundT = rand(600, 1500); }
      else if (A.kind === 'fuchs' && sunAlt < -6) { if (winter || Math.random() < 0.2) this._say('fox', A, y + 0.4); A.soundT = winter ? rand(120, 400) : rand(900, 2000); }
      else if (A.kind === 'wolf' && sunAlt < -6) { this._say('howl', A, y + 0.7); A.soundT = rand(120, 400); }
      else A.soundT = rand(60, 200);
    }
    if (A.s === 'flee') { if (!A.wp) { A.s = 'graze'; A.t = rand(20, 50); } return; }
    if (A.s === 'approach') {
      if (!A.wp || A.t < -400) { A.s = 'graze'; A.t = 10; this.wild.reserved = null; return; }   // nicht hingekommen
      if (Math.hypot(A.x - A.wp[0], A.z - A.wp[1]) < 2) this._handOver(A);
      return;
    }
    if (A.kind === 'wolf' && A.route) { if (!A.wp) this._wolfNext(A); return; }
    if (A.wp) return;                                               // unterwegs
    if (A.t > 0) return;                                            // ruht oder äst noch
    if (Math.random() < act) {                                      // aktiv: ein Stück weiterziehen, dann äsen
      A.wp = this._waypoint(A); A.s = 'walk';
      if (!A.wp) { A.s = 'graze'; A.t = rand(5, 15); }
    } else { A.s = 'rest'; A.t = rand(30, 120); }
  }

  _arrived(A) { A.wp = null; if (A.s === 'walk') { A.s = 'graze'; A.t = rand(10, 40); } }

  /** Bewegung: mit Modell über Animal (Beine, Gelände), sonst nur die Position */
  _move(A, dt, elapsed, camPos, dCam) {
    if (!A.models && dCam < SHOW) this._show(A);
    else if (A.models && dCam > HIDE) this._hide(A);
    const sp = A.s === 'flee' ? A.S.run : A.s === 'approach' ? A.S.walk * 1.1 : A.S.walk;
    const gait = A.s === 'flee' ? 'run' : A.S.gait;
    if (!A.models) {
      if (A.wp) {
        const dx = A.wp[0] - A.x, dz = A.wp[1] - A.z, d = Math.hypot(dx, dz), step = sp * dt;
        if (d <= step) { A.x = A.wp[0]; A.z = A.wp[1]; this._arrived(A); }
        else { A.x += dx / d * step; A.z += dz / d * step; }
      }
      return;
    }
    const [L, ...F] = A.models;
    if (A.wp) {
      if (!L.target || L.target[0] !== A.wp[0] || L.target[1] !== A.wp[1]) L.goTo(A.wp[0], A.wp[1], sp, gait);
      L.neckGoal = A.s === 'flee' ? 0 : -0.35; L.neckLook = 0;
    } else if (A.s === 'graze') this._graze(L, elapsed);
    else { L.neckGoal = -0.6; L.neckLook = 0; }
    L.update(dt, elapsed);
    if (A.wp && !L.target) this._arrived(A);
    A.x = L.x; A.z = L.z;
    // Gruppe folgt dem Leittier versetzt
    F.forEach((a, i) => {
      const off = [-1.6 * (i + 1), (i % 2 ? 1 : -1) * 0.9], c = Math.cos(L.yaw), s = Math.sin(L.yaw);
      const p = [L.x + off[0] * c + off[1] * s, L.z - off[0] * s + off[1] * c];
      if (Math.hypot(p[0] - a.x, p[1] - a.z) > 1.2 && !this._blocked(p[0], p[1])) a.goTo(p[0], p[1], Math.max(sp, 0.5) * 1.1, gait);
      else if (!a.target) this._graze(a, elapsed + i * 3.1);
      a.update(dt, elapsed);
    });
  }
  _graze(a, elapsed) {
    if (!a.nextLook || elapsed > a.nextLook) {
      if (Math.random() < 0.3) { a.neckGoal = -0.25; a.neckLook = (Math.random() - 0.5) * 1.6; a.nextLook = elapsed + 2 + Math.random() * 3; }
      else { a.neckGoal = a.kind === 'hirsch' ? -2.1 : a.kind === 'reh' ? -2.3 : -0.9; a.neckLook = 0; a.nextLook = elapsed + 3 + Math.random() * 6; }
    }
  }

  _flee(A, camPos) {
    if (A.s === 'approach') this.wild.reserved = null;
    const a = Math.atan2(A.z - camPos.z, A.x - camPos.x);
    let p = null;
    for (let i = 0; i < 12 && !p; i++) {
      const b = a + (Math.random() - 0.5) * (0.8 + i * 0.25), d = rand(25, 40);
      const q = [A.x + Math.cos(b) * d, A.z + Math.sin(b) * d];
      if (this._segOk([A.x, A.z], q)) p = q;
    }
    if (!p) return;
    A.s = 'flee'; A.wp = p;
    const y = this.groundAt(A.x, A.z);
    if (A.kind === 'reh') this._say('bark', A, y + 0.6);
    else if (A.kind === 'hirsch') this._say('stagbark', A, y + 1);
    this.log.push(`Wald: ${A.kind} flüchtet`);
  }

  // ---------- Modelle ----------
  _show(A) {
    const winter = this.season === 'winter';
    A.models = A.members.map((M, i) => {
      const m = A.kind === 'reh' ? buildDeer(this.mat, winter, i * 13 + 5 + A.id) : A.kind === 'hirsch' ? buildRed(this.mat, winter, i * 13 + 5, !!M.stag)
        : A.kind === 'fuchs' ? buildFox(this.mat, winter, 7) : A.kind === 'wolf' ? buildWolf(this.mat, winter, 9) : buildHare(this.mat, winter, 21);
      const a = new Animal(m, A.x - i * 1.5, A.z + (i % 2 ? 0.8 : -0.8), this.env);
      if (M.s) a.root.scale.setScalar(M.s);
      a.root.traverse((o) => { if (o.isMesh) o.frustumCulled = true; });
      a.neckGoal = -0.6;
      return a;
    });
  }
  _hide(A) { if (A.models) { for (const a of A.models) a.dispose(); A.models = null; } }

  _say(kind, A, y) { if (this.onSound) this.onSound(kind, A.x, y, A.z); }

  // ---------- Lichtung ----------
  /** aktive Tiere in der Nähe ziehen ab und zu an den Waldrand, um die Lichtung zu besuchen */
  _approach(dt, sunAlt) {
    const W = this.wild;
    if (W.reserved) return;
    for (const A of this.list) {
      if (!['walk', 'graze', 'rest'].includes(A.s) || (A.kind === 'wolf' && !A.route)) continue;
      const act = this._act(A.kind, sunAlt) * (A.kind === 'hase' || A.kind === 'reh' || A.kind === 'hirsch' ? (this.wild.precip > 0.6 ? 0.3 : 1) : 1);
      if (A.s === 'rest' && act < 0.5) continue;
      if (Math.hypot(A.x - HUT[0], A.z - HUT[1]) > 160 || !W.canVisit(A.kind) || Math.random() >= dt / A.S.rate * act) continue;
      const edge = W.edgeNear([A.x, A.z]); if (!edge) continue;
      const spot = W.deepOf(edge, A.kind === 'hase' ? 4 : 7);
      A.s = 'approach'; A.wp = spot; A.edge = edge; A.t = 0; W.reserved = A.kind;
      // Weg dorthin: gerade, sonst über einen Zwischenpunkt; Stämme blockieren nur das Modell
      this.log.push(`Wald: ${A.kind} zieht zur Lichtung`);
      return;
    }
  }
  _handOver(A) {
    const W = this.wild;
    W.reserved = null;
    if (W.spawn(A.kind, { from: A.edge, members: A.members })) { A.s = 'stage'; this._hide(A); A.wp = null; }
    else { A.s = 'graze'; A.t = rand(20, 60); A.wp = null; }
  }
  /** Begegnung: Räuber aus dem Wald holen, wenn er in Reichweite unterwegs ist */
  _pull(kind, near) {
    const A = this.list.find((B) => B.kind === kind && ['walk', 'graze', 'rest'].includes(B.s) && (kind !== 'wolf' || B.route)
      && Math.hypot(B.x - near[0], B.z - near[1]) < 150);
    if (!A) return null;
    A.prev = [A.x, A.z]; A.s = 'stage'; this._hide(A); A.wp = null;
    return { members: A.members };
  }
  /** zurück aus der Lichtung: dort weiter, wo das Tier sie verlassen hat */
  _back(kind, x, z, lost = 0) {
    const A = this.list.find((B) => B.kind === kind && B.s === 'stage');
    if (!A) return;
    if (x === null) [x, z] = A.prev || [A.x, A.z];
    A.x = x; A.z = z; A.wp = null; A.s = 'graze'; A.t = rand(20, 60);
    if (lost) {                                         // geschlagen: fehlt im Bestand, ein neues Tier wandert später zu
      A.members = A.members.slice(0, Math.max(0, A.members.length - lost));
      if (!A.members.length) { A.s = 'away'; A.t = rand(1800, 3600); A.dead = true; }
    }
  }

  // ---------- Wolf: zieht nachts durch ----------
  _away(A, dt, sunAlt) {
    A.t -= dt;
    if (A.t > 0) return;
    if (A.dead) {                                       // Ersatz wandert zu
      A.dead = false; A.members = A.kind === 'reh' ? [{}] : A.kind === 'hirsch' ? [{ stag: true }] : [{}];
      const e = this._rim(); A.x = e[0]; A.z = e[1];
      if (A.kind !== 'wolf') { A.s = 'graze'; A.t = 10; return; }
    }
    if (A.kind !== 'wolf') return;
    if (sunAlt > -4) { A.t = 120; return; }
    // Route quer durch den Wald, an der Hütte vorbei
    const a = Math.random() * TAU, c = [HUT[0] + rand(-50, 50), HUT[1] + rand(-50, 50)];
    const from = [c[0] + Math.cos(a) * 200, c[1] + Math.sin(a) * 200].map((v) => Math.max(-EDGE + 2, Math.min(EDGE - 2, v)));
    const to = [c[0] - Math.cos(a) * 200, c[1] - Math.sin(a) * 200].map((v) => Math.max(-EDGE + 2, Math.min(EDGE - 2, v)));
    A.x = from[0]; A.z = from[1]; A.route = [c, to]; A.s = 'walk'; A.wp = null; A.soundT = rand(20, 90);
    this.log.push('Wald: Wolf zieht durch');
  }
  _wolfNext(A) {
    const goal = A.route[0];
    if (Math.hypot(goal[0] - A.x, goal[1] - A.z) < 8) {
      A.route.shift();
      if (!A.route.length) { A.route = null; this._hide(A); A.s = 'away'; A.t = rand(900, 2400); return; }
    }
    const g = A.route[0], d = Math.hypot(g[0] - A.x, g[1] - A.z), step = Math.min(25, d);
    for (let i = 0; i < 12; i++) {
      const b = Math.atan2(g[1] - A.z, g[0] - A.x) + (Math.random() - 0.5) * (0.4 + i * 0.3);
      const p = [A.x + Math.cos(b) * step, A.z + Math.sin(b) * step];
      if (openness(p[0], p[1]) < 0.3 && this._segOk([A.x, A.z], p)) { A.wp = p; A.s = 'walk'; return; }
    }
    A.wp = [A.x + (g[0] - A.x) / d * 3, A.z + (g[1] - A.z) / d * 3]; A.s = 'walk';       // notfalls kleiner Schritt
  }
  _rim() { const a = Math.random() * TAU; return [Math.cos(a) * (EDGE - 5), Math.sin(a) * (EDGE - 5)].map((v) => Math.max(-EDGE + 3, Math.min(EDGE - 3, v))); }

  /** Debug: Zustand mit Abstand zur Kamera */
  status(camPos) {
    return {
      tiere: this.list.map((A) => ({ art: A.kind, n: A.members.length, zustand: A.s, x: Math.round(A.x), z: Math.round(A.z),
        abstand: camPos ? Math.round(Math.hypot(camPos.x - A.x, camPos.z - A.z)) : null, modell: !!A.models })),
      lichtung: this.wild.reserved, log: this.log.slice(-8),
    };
  }
}
