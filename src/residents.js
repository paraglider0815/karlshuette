// Hüttenbewohner: drei durchsichtige Figuren, die man nur beim Beobachten sieht (nicht im Zu-Fuß-Modus).
// Sie holen Holz im Schopf, zünden das Lagerfeuer an und stehen daran, gehen aufs Klo, wandern auf dem
// Erdweg in den Wald und holen Wasser am Bächlein. Abläufe in Echtzeit (Gehen ca. 1,25 m/s), der
// Tagesplan in Szenenstunden. Ihr Tun läuft auch unsichtbar weiter (Fußspuren, Kerze im Klo).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from 'voxel';

const SPEED = 1.25, CYCLE = 1.4, TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const plen = (p) => p.reduce((L, q, i) => L + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
const rev = (p) => [...p].reverse();
const join = (...ps) => ps.reduce((a, p) => a.concat(a.length && Math.hypot(a[a.length - 1][0] - p[0][0], a[a.length - 1][1] - p[0][1]) < 0.05 ? p.slice(1) : p), []);
// Zwei Bewohner; Kleidung und Haut nur leicht durchscheinend angedeutet (mit einem hellen Geisterton gemischt)
const PALETTES = [
  { jacket: 0xb5473a, pants: 0x3b4a66, boots: 0x5a3f2c, skin: 0xe6bfa0, cap: 0x2f6b4a },   // rote Jacke, Jeans, grüne Mütze
  { jacket: 0x3f7896, pants: 0x5b5047, boots: 0x3a3430, skin: 0xd9ae8c, cap: 0xc9a23a },   // blaue Jacke, braune Hose, gelbe Mütze
];
const GHOST = 0xdfe8f5, TINT_K = 0.6;    // Anteil der echten Farbe
// Wanderwege: Erdweg an der Hütte (OSM, Szenenkoordinaten) nach Osten zur Wegkreuzung und weiter nach Norden, bzw. nach Westen
const HIKES = [
  [[1.6, 7.15], [11.17, 6.99], [21.5, 6.18], [35.36, 5.63], [45.17, 5.36], [48.91, 12.01], [47.6, 20.5]],
  [[1.6, 7.15], [-10.13, 6.69], [-18.96, 5.64], [-30.7, 5.52], [-42.3, 5.87], [-49.24, 6.25], [-56, 5.9]],
];
const HIKE_FADE = [38, 50];        // Entfernung von der Hütte: hier verschwinden sie im Wald

// ---------- Figur ----------
const G = (() => {
  const box = (w, h, d, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(0, y, z);
  return {
    torso: box(0.38, 0.64, 0.22, 0.32), head: box(0.22, 0.25, 0.23, 0.13), cap: box(0.24, 0.1, 0.25, 0.29),
    arm: box(0.11, 0.6, 0.12, -0.28), thigh: box(0.15, 0.46, 0.17, -0.23), shin: box(0.13, 0.42, 0.15, -0.21),
    foot: box(0.13, 0.07, 0.25, -0.43, 0.04), log: new THREE.BoxGeometry(0.5, 0.1, 0.1),
    stick: box(0.025, 1.25, 0.025, -0.62), sausage: box(0.05, 0.16, 0.05, -1.17),
    handle: box(0.04, 0.72, 0.04, -0.3), axe: box(0.05, 0.1, 0.2, -0.62, 0.07),
    pot: box(0.28, 0.2, 0.28), potSnow: box(0.24, 0.06, 0.24, 0.12),
  };
})();

function buildFigure(tint, scale, depthMat) {
  const mix = (c) => new THREE.Color(GHOST).lerp(new THREE.Color(c), TINT_K);
  const part = (c) => { const col = mix(c); return new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.15, transparent: true, opacity: 0.42, depthWrite: false }); };
  const ghost = part(tint.jacket), pants = part(tint.pants), boots = part(tint.boots), skin = part(tint.skin), capM = part(tint.cap);
  const wood = new THREE.MeshLambertMaterial({ color: 0xa07850, emissive: 0x6a4428, emissiveIntensity: 0.15, transparent: true, opacity: 0.5, depthWrite: false });
  // Tiefen-Vorpass: die Figur schreibt erst nur die Tiefe, dann die Farbe. So sieht man durch sie hindurch,
  // aber nicht ihre eigenen Innenflächen (Arm hinter Rumpf usw.).
  const add = (parent, geo, mat = ghost) => {
    const d = new THREE.Mesh(geo, depthMat), m = new THREE.Mesh(geo, mat);
    d.renderOrder = 20; m.renderOrder = 21;
    parent.add(d, m); return m;
  };
  const root = new THREE.Group(), body = new THREE.Group();
  body.scale.setScalar(scale); root.add(body);
  const hip = new THREE.Group(); hip.position.y = 0.88; body.add(hip);
  const torso = new THREE.Group(); hip.add(torso);
  add(torso, G.torso);
  const head = new THREE.Group(); head.position.y = 0.67; torso.add(head);
  add(head, G.head, skin);
  const cap = add(head, G.cap, capM);
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(); a.position.set(s * 0.25, 0.6, 0); torso.add(a); add(a, G.arm); return a; });
  const legs = [-1, 1].map((s) => {
    const th = new THREE.Group(); th.position.x = s * 0.1; hip.add(th); add(th, G.thigh, pants);
    const kn = new THREE.Group(); kn.position.y = -0.46; th.add(kn); add(kn, G.shin, pants); add(kn, G.foot, boots);
    return { th, kn };
  });
  const logs = new THREE.Group(); logs.position.set(0, 0.56, 0.36); torso.add(logs);   // Holz liegt auf den Unterarmen, vor der Brust
  for (let k = 0; k < 4; k++) {
    const l = new THREE.Group(); l.position.set((k % 2) * 0.04 - 0.02, (k >> 1) * 0.1 + (k % 2) * 0.05, (k % 2) * 0.11 - 0.05);
    logs.add(l); add(l, G.log, wood);
  }
  logs.visible = false;
  // Gegenstände: Grillstock mit Wurst und Axt in der rechten Hand, Topf (leer/voll Schnee) vor dem Bauch
  const mat = (c, e = 0.15, o = 0.5) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e, transparent: true, opacity: o, depthWrite: false });
  const metal = mat(0x6a6f74), snow = mat(0xf2f6ff, 0.3), meat = mat(0xa8503a, 0.25);
  const hand = new THREE.Group(); hand.position.y = -0.56; arms[0].add(hand);
  const stick = new THREE.Group(); stick.rotation.x = -0.35; hand.add(stick); add(stick, G.stick, wood); add(stick, G.sausage, meat);
  const axe = new THREE.Group(); axe.rotation.x = -0.7; hand.add(axe); add(axe, G.handle, wood); add(axe, G.axe, metal);
  const pot = new THREE.Group(); pot.position.set(0, 0.18, 0.3); torso.add(pot); add(pot, G.pot, metal);
  const potSnow = new THREE.Group(); pot.add(potSnow); add(potSnow, G.potSnow, snow);
  const items = { stick, axe, pot, potSnow };
  for (const k in items) items[k].visible = false;
  root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; });
  return { root, hip, torso, head, cap, arms, legs, logs, items, mats: [ghost, pants, boots, skin, capM, wood, metal, snow, meat], body: [ghost, pants, boots, skin, capM], ghost, wood, scale };
}

// Posen: Hüfthöhe, Vorbeugen, Oberschenkel, Knie, Arme (vor/zurück), Arme seitlich, Kopf
const POSE = {
  stand: { hip: 0.88, lean: 0, th: [0, 0], kn: [0, 0], arm: [0.04, 0.04], armZ: 0, head: 0 },
  warm: { hip: 0.88, lean: 0.06, th: [0, 0], kn: [0, 0], arm: [-0.95, -0.95], armZ: 0.28, head: 0.12 },
  kneel: { hip: 0.5, lean: 0.38, th: [-1.45, 0.05], kn: [1.45, 1.5], arm: [-0.85, -0.95], armZ: 0.12, head: 0.2 },
  look: { hip: 0.88, lean: -0.04, th: [0, 0], kn: [0, 0], arm: [0.1, 0.1], armZ: -0.05, head: -0.35 },
  grill: { hip: 0.88, lean: 0.1, th: [0, -0.1], kn: [0, 0.15], arm: [-0.95, -0.45], armZ: 0.12, head: 0.3 },
  sit: { hip: 0.08, lean: -0.1, th: [-1.5, -1.5], kn: [1.5, 1.5], arm: [-0.55, -0.55], armZ: 0.12, head: -0.28 },
};

class Resident {
  constructor(i, fig) {
    Object.assign(this, { i, fig, x: 0, z: 0, y: 0, yaw: 0, yawGoal: 0, where: 'hut', job: null, plan: [], step: null,
      vis: 0, visGoal: 0, carry: false, item: null, pose: 'stand', chopT: 0, ph: 0, amp: 0, stepAcc: 0, side: 1, hut: 0 });
    this.cur = { ...POSE.stand, th: [0, 0], kn: [0, 0], arm: [0.04, 0.04] };
  }
}

export class Residents {
  constructor(scene) {
    this.scene = scene;
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
    this.list = PALETTES.map((t, i) => new Resident(i, buildFigure(t, [1.0, 0.95][i], this.depthMat)));
    for (const r of this.list) { r.fig.root.visible = false; scene.add(r.fig.root); }
    this.env = null; this.kloVisits = 0; this.log = [];
  }

  /** Wege und Gelände nach dem Aufbau der Welt */
  setWorld({ door, paths, shed, klo, fire, floor, ground, stamp, season, benches, openDoor }) {
    // erst einen Schritt gerade aus der Tür, dann erst abbiegen (sonst streifen sie den Tisch neben der Tür)
    const step = [door[0], door[1] + 0.75];
    const out = (p) => (Math.hypot(p[0][0] - door[0], p[0][1] - door[1]) < 0.05 ? [p[0], step, ...p.slice(1)] : p);
    const [toFire, toKlo, toShed, water] = paths.map(out);
    benches = (benches || []).map((b) => ({ ...b, path: out(b.path) }));
    // Schopf: Tür vorne (−z), nur der rechte Flügel (+x) ist offen; Brennholz links hinten; drinnen vor dem Stapel knien
    const inShed = [[shed[0] + 0.5, shed[1] - 2.45], [shed[0] + 0.5, shed[1] - 1.3], [shed[0] - 0.95, shed[1] - 1.22]];   // rechter Flügel offen
    const ring = (a, r = 1.45) => [fire[0] + Math.cos(a) * r, fire[2] + Math.sin(a) * r];
    this.P = {
      door, fire: [fire[0], fire[2]],
      shed: join(toShed, inShed), shedPile: [shed[0] - 0.95, shed[1] + 0.2],
      fireFromShed: join(rev(toShed), toFire, [ring(0.95, 1.35)]), fireKneel: ring(0.95, 1.35),
      toFire, spots: [0.95, 1.95, 2.95, -0.2].map((a) => ring(a, 1.6)),
      klo: toKlo, kloDoor: toKlo[toKlo.length - 1],
      water: join(toFire.slice(0, 2), [[-5.3, 2.6], [-5.45, -2.2], water[1]]), waterFace: [water[1][0], water[1][1] - 1],
      // Hackklotz im Schopf (Mitte vorn): davor stehen, zum Klotz hin hacken
      chop: join(toShed, [[shed[0] + 0.5, shed[1] - 2.45], [shed[0] + 0.5, shed[1] - 1.42], [shed[0] + 0.06, shed[1] - 1.45]]), block: [shed[0] + 0.06, shed[1] - 0.88],
      // Schnee für den Topf: unberührte Stellen auf der Lichtung neben der Hütte
      snowSpots: [[5.6, 4.4], [7.4, 4.9], [-5.6, 5.1], [-2.2, 4.6]],
      benches,
    };
    this.env = { floor, ground, stamp, openDoor, winter: season === 'winter' };
    this.fireTravel = plen(this.P.shed) * 2 + plen(this.P.fireFromShed) - plen(toShed);   // Meter bis zum Anzünden
    for (const r of this.list) {
      Object.assign(r, { where: 'hut', job: null, plan: [], step: null, vis: 0, visGoal: 0, carry: false, x: door[0], z: door[1] });
      r.y = ground(r.x, r.z);
      r.fig.cap.visible = this.env.winter;
    }
    Object.assign(this, { lastH: null, kloNext: 0.4, kloRest: 0, woodNext: 0.5, woodRest: 0, chopNext: 1, chopRest: 30, benchRest: 20, fireDone: false, atFire: new Set() });
    this._newDay(null);
  }

  get inKlo() { return this.list.some((r) => r.where === 'klo'); }
  get outside() { return this.list.filter((r) => r.where === 'out').length; }

  _newDay(h) {
    const w = this.env?.winter;
    this.hikeAt = rnd(w ? 8.5 : 8, w ? 11.5 : 13); this.hikeDone = Math.random() < 0.3;
    this.waterAt = rnd(7.5, 10); this.waterDone = Math.random() < 0.4;
    this.snow2At = rnd(13, 15); this.snow2Done = Math.random() < 0.5;
    
  }

  /** Geräusch am Ort des Bewohners; nur beim Beobachten (im Zu-Fuß-Modus sind sie unsichtbar) */
  _snd(kind, r, dy = 0.5) { if (this.onSound && this.ctx?.show) this.onSound(kind, r.x, r.y + dy, r.z); }
  _doorAt(p) {
    const P = this.P, near = (q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3;
    return near(P.door) ? 'hut' : near(P.kloDoor) ? 'klo' : null;
  }
  _home() { return this.list.filter((r) => r.where === 'hut' && !r.job); }
  _pick(list = this._home()) { return list.length ? list[Math.floor(Math.random() * list.length)] : null; }
  _start(r, job, plan) { r.job = job; r.plan = plan; r.step = null; this.log.push(`${(this.h ?? 0).toFixed(2)} ${r.i}:${job}`); if (this.log.length > 30) this.log.shift(); }

  // ---------- Tätigkeiten ----------
  /** Holz holen; toFire: damit gleich das Lagerfeuer anzünden */
  _wood(r, toFire) {
    const P = this.P, plan = [{ t: 'show', at: P.door }, { t: 'go', pts: P.shed }, { t: 'pose', pose: 'kneel', dur: rnd(5, 8), face: P.shedPile }, { t: 'carry', on: true }];
    if (!toFire) plan.push({ t: 'go', pts: rev(P.shed) }, { t: 'hide', where: 'hut' }, { t: 'carry', on: false });
    else plan.push({ t: 'go', pts: P.fireFromShed }, { t: 'pose', pose: 'kneel', face: P.fire, min: 4, until: (c) => c.fire.flame > 0.05 },
      { t: 'pose', pose: 'kneel', face: P.fire, dur: 4 }, { t: 'carry', on: false }, ...this._fireStay(r, P.fireKneel));
    this._start(r, toFire ? 'feuer' : 'holz', plan);
  }
  _fireStay(r, from) {
    // Platz erst beim Losgehen wählen: sonst bekommen gleichzeitig geplante Bewohner denselben
    const P = this.P;
    const pick = (q) => {
      const used = new Set([...this.atFire].map((o) => o.spot));
      q.spot = P.spots.find((s) => !used.has(s)) || P.spots[q.i % P.spots.length];
      this.atFire.add(q);
    };
    return [{ t: 'fn', fn: pick }, { t: 'go', ptsFn: (q) => (from ? [from, q.spot] : join(P.toFire, [q.spot])) },
      { t: 'fire' }, { t: 'fn', fn: (q) => this.atFire.delete(q) }, { t: 'go', ptsFn: (q) => join([q.spot], rev(P.toFire)) }, { t: 'hide', where: 'hut' }];
  }
  _joinFire(r, grill) {
    this._start(r, grill ? 'grillen' : 'am feuer', [{ t: 'item', it: grill ? 'stick' : null }, { t: 'show', at: this.P.door }, ...this._fireStay(r, null), { t: 'item', it: null }]);
  }
  _klo(r) {
    const P = this.P;
    this.kloVisits++;
    this._start(r, 'klo', [{ t: 'show', at: P.door }, { t: 'go', pts: P.klo }, { t: 'hide', where: 'klo' }, { t: 'wait', dur: rnd(12, 25) },
      { t: 'show', at: P.kloDoor }, { t: 'go', pts: rev(P.klo) }, { t: 'hide', where: 'hut' }]);
  }
  _water(r) {
    const P = this.P;
    this._start(r, 'wasser', [{ t: 'show', at: P.door }, { t: 'go', pts: P.water }, { t: 'pose', pose: 'kneel', dur: rnd(5, 8), face: P.waterFace, fn: (q) => this._snd('splash', q, 0) },
      { t: 'go', pts: rev(P.water) }, { t: 'hide', where: 'hut' }]);
  }
  /** Winter: Topf mit Schnee füllen (Wasser schmelzen) */
  _snowPot(r) {
    const P = this.P, sp = P.snowSpots[Math.floor(Math.random() * P.snowSpots.length)];
    const spot = [sp[0] + rnd(-0.6, 0.6), sp[1] + rnd(-0.4, 0.4)], face = [spot[0] + rnd(-1, 1), spot[1] + 1];
    const path = join([P.door, [P.door[0], P.door[1] + 0.75]], [[(P.door[0] + spot[0]) / 2, Math.max(P.door[1], spot[1]) + 0.4], spot]);
    this._start(r, 'schnee', [{ t: 'item', it: 'pot' }, { t: 'show', at: P.door }, { t: 'go', pts: path },
      { t: 'pose', pose: 'scoop', dur: rnd(7, 11), face, fn: (q) => this._scoop(q, face) }, { t: 'item', it: 'potfull' },
      { t: 'go', pts: rev(path) }, { t: 'hide', where: 'hut' }, { t: 'item', it: null }]);
  }
  _scoop(r, face) {   // Schnee vor sich wegnehmen
    if (!this.env.stamp) return;
    const dx = face[0] - r.x, dz = face[1] - r.z, d = Math.hypot(dx, dz) || 1;
    for (const k of [0.35, 0.55]) for (const s of [-0.15, 0.15]) this.env.stamp(r.x + dx / d * k - dz / d * s, r.z + dz / d * k + dx / d * s);
  }
  /** In der Sonne auf der Bank sitzen (Bank, die zur Sonne schaut) */
  _bench(rs, c) {
    const P = this.P, sd = c.sunDir;
    const B = P.benches.map((b) => ({ b, v: b.face[0] * sd.x + b.face[1] * sd.z })).sort((a, b) => b.v - a.v)[0];
    if (!B || B.v < -0.2) return false;
    const b = B.b, dur = rnd(35, 70);
    rs.forEach((r, k) => {
      const seat = b.seats[k % b.seats.length];
      const appr = [seat[0] + b.face[0] * 0.45, seat[1] + b.face[1] * 0.45];
      this._start(r, 'bank', [{ t: 'wait', dur: k * rnd(3, 8) }, { t: 'show', at: P.door }, { t: 'go', pts: join(b.path, [appr]) },
        { t: 'go', pts: [seat] }, { t: 'pose', pose: 'sit', dur: dur - k * 5, face: [seat[0] + b.face[0], seat[1] + b.face[1]] },
        { t: 'go', pts: [appr, ...rev(b.path)] }, { t: 'hide', where: 'hut' }]);
    });
    return true;
  }
  /** Holz hacken am Hackklotz, danach einen Arm voll in die Hütte */
  _chop(r) {
    const P = this.P;
    this._start(r, 'hacken', [{ t: 'item', it: 'axe' }, { t: 'show', at: P.door }, { t: 'go', pts: P.chop },
      { t: 'pose', pose: 'chop', dur: rnd(14, 24), face: P.block }, { t: 'item', it: null }, { t: 'pose', pose: 'kneel', dur: rnd(3, 5), face: P.block },
      { t: 'carry', on: true }, { t: 'go', pts: rev(P.chop) }, { t: 'hide', where: 'hut' }, { t: 'carry', on: false }]);
  }
  _hike(rs, ctx) {
    const route = HIKES[Math.floor(Math.random() * HIKES.length)], out = join([this.P.door, [this.P.door[0], this.P.door[1] + 0.75]], route);
    const hours = rnd(1.5, 3.5), back = ctx.winter ? 15 : 19;
    rs.forEach((r, k) => this._start(r, 'wandern', [{ t: 'wait', dur: k * 2.2 }, { t: 'show', at: this.P.door }, { t: 'go', pts: out },
      { t: 'away', hours, until: (c, h) => h >= back || h < 6, minReal: 12 }, { t: 'wait', dur: k * 2.2 },
      { t: 'show', at: route[route.length - 1] }, { t: 'go', pts: rev(out) }, { t: 'hide', where: 'hut' }]));
  }
  /** Konsole: Tätigkeit sofort auslösen (holz, feuer, klo, wasser, wandern) */
  job(kind) {
    const r = this._pick(); if (!r) return 'niemand frei';
    if (kind === 'holz') this._wood(r, false); else if (kind === 'feuer') this._wood(r, true);
    else if (kind === 'klo') { if (this.list.some((q) => q.job === 'klo')) return 'Klo besetzt'; this._klo(r); } else if (kind === 'wasser') this._water(r);
    else if (kind === 'wandern') this._hike([r], this.ctx || { winter: this.env.winter });
    else if (kind === 'amfeuer') this._joinFire(r, false);
    else if (kind === 'grillen') this._joinFire(r, true);
    else if (kind === 'schnee') this._snowPot(r);
    else if (kind === 'hacken') this._chop(r);
    else if (kind === 'bank') { if (!this._bench([r], this.ctx)) { r.job = null; return 'keine Bank in der Sonne'; } }
    return `${r.i}: ${kind}`;
  }

  // ---------- Tagesplan ----------
  _schedule(dt, dh, h, c) {
    if (this.lastH !== null && h < this.lastH - 12) this._newDay(h);
    this.lastH = h;
    if (dh <= 0) return;
    const night = h > 23.3 || h < 6.6, home = this._home();
    // Lagerfeuer: so früh losgehen, dass das Holz zum Anzünden da ist
    const tTo = (c.fireWin[0] - h + 24) % 24, travelH = (this.fireTravel / SPEED + 12) * 24 / c.dayLen;
    if (tTo > 10) this.fireDone = false;
    if (!this.fireDone && tTo <= Math.min(travelH, 9) + 0.05 && home.length) { this.fireDone = true; this._wood(this._pick(home), true); return; }
    // vor dem Feuer bleibt einer zum Anzünden daheim
    const keep = !this.fireDone && tTo <= Math.min(travelH, 9) + 3 ? 1 : 0;
    // Wenn es brennt, kommen andere dazu
    if ((c.fire.phase === 'wird angezündet' || c.fire.phase === 'brennt an' || c.fire.phase === 'lodert') && home.length && this.atFire.size < 3 && Math.random() < dt * 0.1) { this._joinFire(this._pick(home), c.fire.phase !== 'wird angezündet' && Math.random() < 0.6); return; }
    // Klo
    this.kloNext -= dh; this.kloRest -= dt;
    if (this.kloNext <= 0 && this.kloRest <= 0 && home.length > keep && !this.list.some((r) => r.job === 'klo')) { this._klo(this._pick(home)); this.kloNext = night ? rnd(3, 6) : rnd(1, 3); this.kloRest = rnd(45, 100); return; }
    if (night) return;
    // Holz für den Ofen
    this.woodNext -= dh; this.woodRest -= dt;
    if (this.woodNext <= 0 && this.woodRest <= 0 && c.heat >= 1 && home.length > keep) { this._wood(this._pick(home), false); this.woodNext = rnd(1.5, 3); this.woodRest = rnd(60, 120); return; }
    // Wasser holen (morgens): im Sommer am Bächlein, im Winter Schnee in den Topf (zum Schmelzen); im Winter nachmittags noch einmal Schnee
    if (!this.waterDone && h >= this.waterAt && h < 11 && home.length > keep) { this.waterDone = true; (c.winter ? this._snowPot : this._water).call(this, this._pick(home)); return; }
    if (c.winter && !this.snow2Done && h >= this.snow2At && h < 16 && home.length > keep) { this.snow2Done = true; this._snowPot(this._pick(home)); return; }
    // Holz hacken (tagsüber, nicht bei Regen)
    this.chopNext -= dh; this.chopRest -= dt;
    if (this.chopNext <= 0 && this.chopRest <= 0 && h > 9 && h < 17 && c.precip < 0.3 && home.length > keep) { this._chop(this._pick(home)); this.chopNext = rnd(3, 6); this.chopRest = rnd(150, 260); return; }
    // In der Sonne auf der Bank sitzen
    this.benchRest -= dt;
    const sunny = c.sunAlt > 6 && c.cloud < 0.45 && c.precip < 0.05 && c.temp > -12;
    if (sunny && this.benchRest <= 0 && home.length > keep && !this.list.some((q) => q.job === 'bank')) {
      const n = home.length - keep >= 2 && Math.random() < 0.4 ? 2 : 1;
      this.benchRest = rnd(120, 240);
      if (this._bench(home.sort(() => Math.random() - 0.5).slice(0, n), c)) return;
    }
    // Wandern: tagsüber, trocken, nicht im Sturm
    if (!this.hikeDone && h >= this.hikeAt && h < this.hikeAt + 2 && c.precip < 0.2 && c.wind < 9 && home.length > keep) {
      this.hikeDone = true;
      const n = home.length - keep >= 2 && Math.random() < 0.55 ? 2 : 1;
      this._hike(home.sort(() => Math.random() - 0.5).slice(0, n), c);
    }
  }

  // ---------- Ablauf je Bewohner ----------
  _run(r, dt, dh, h, c) {
    for (let guard = 0; guard < 12; guard++) {
      if (!r.step) {
        r.step = r.plan.shift();
        if (!r.step) { r.job = null; r.pose = 'stand'; return; }
        r.step.t0 = 0;
      }
      const s = r.step, next = () => { r.step = null; };
      switch (s.t) {
        case 'show': {
          // aus Hütte oder Klo: erst die Tür aufmachen, dann heraustreten
          const dn = this._doorAt(s.at);
          if (dn && !s.opened) { s.opened = true; this.env.openDoor?.(dn); }
          if (dn && (s.t0 += dt) < 0.7) return;
        }
          r.x = s.at[0]; r.z = s.at[1]; r.y = this._floorY(r.x, r.z); r.visGoal = 1; r.where = 'out'; r.pose = 'stand'; next(); continue;
        case 'hide': if (!s.opened) { s.opened = true; if (s.where === 'hut' || s.where === 'klo') this.env.openDoor?.(s.where); }
          r.visGoal = 0; r.amp = 0; r.pose = 'stand'; s.t0 += dt; if (r.vis < 0.03 || s.t0 > 1.5) { r.where = s.where; r.vis = 0; next(); continue; } return;
        case 'carry': if (r.carry !== s.on) this._snd('logs', r, 0.8); r.carry = s.on; next(); continue;
        case 'item': r.item = s.it; next(); continue;
        case 'fn': s.fn(r); next(); continue;
        case 'wait': s.t0 += dt; if (s.t0 >= s.dur) { next(); continue; } return;
        case 'away': r.where = 'away'; r.vis = 0; r.visGoal = 0; s.t0 += dt; s.left = (s.left ?? s.hours) - dh;
          if (s.t0 >= s.minReal && (s.left <= 0 || s.until(c, h))) { next(); continue; } return;
        case 'pose': {
          r.pose = s.pose; r.amp = 0; s.t0 += dt;
          if (s.face) r.yawGoal = Math.atan2(s.face[0] - r.x, s.face[1] - r.z);
          if (s.fn && !s.did && s.t0 > 2) { s.did = true; s.fn(r); }
          if (s.until ? s.t0 >= (s.min || 0) && s.until(c) : s.t0 >= s.dur) { next(); continue; }
          return;
        }
        case 'fire': {   // am Feuer stehen, Hände wärmen, ab und zu nachlegen; hinein, wenn es herunterbrennt
          r.yawGoal = Math.atan2(this.P.fire[0] - r.x, this.P.fire[1] - r.z); r.amp = 0;
          s.t0 += dt; s.sub = (s.sub ?? 0) - dt;
          if (s.sub <= 0) {
            const u = Math.random();
            r.pose = r.item === 'stick' ? (u < 0.75 ? 'grill' : 'stand')
              : c.fire.phase === 'lodert' && u < 0.15 ? 'kneel' : u < 0.6 ? 'warm' : u < 0.85 ? 'stand' : 'look';
            s.sub = r.pose === 'kneel' ? rnd(3, 5) : rnd(4, 10);
          }
          const done = c.fire.phase === '' || c.fire.phase === 'Glut' || (c.fire.phase === 'brennt herunter' && c.fire.flame < 0.4 + 0.1 * r.i);
          if (done && s.t0 > 3) { r.pose = 'stand'; next(); continue; }
          return;
        }
        case 'go': {
          if (!s.pts) s.pts = s.ptsFn(r);
          if (!s.pts2) { s.pts2 = Math.hypot(s.pts[0][0] - r.x, s.pts[0][1] - r.z) > 0.3 ? [[r.x, r.z], ...s.pts] : s.pts; s.seg = 0; s.s = 0; }
          const P = s.pts2;
          let move = SPEED * dt;
          while (move > 0 && s.seg < P.length - 1) {
            const a = P[s.seg], b = P[s.seg + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
            const m = Math.min(move, len - s.s);
            s.s += m; move -= m;
            r.x = a[0] + (b[0] - a[0]) * (s.s / len); r.z = a[1] + (b[1] - a[1]) * (s.s / len);
            r.yawGoal = Math.atan2(b[0] - a[0], b[1] - a[1]);
            if (s.s >= len - 1e-6) { s.seg++; s.s = 0; }
          }
          r.pose = 'walk'; r.amp = 1;
          // Schritte hören (main.js wählt Schnee, Harsch oder Boden)
          r.sndAcc = (r.sndAcc || 0) + SPEED * dt;
          if (r.sndAcc > 0.7) { r.sndAcc = 0; this._snd('step', r, 0); }
          // Fußspuren im Schnee
          r.stepAcc += SPEED * dt;
          if (this.env.winter && this.env.stamp && dh > 0 && r.stepAcc > 0.36) {
            r.stepAcc = 0; r.side = -r.side;
            this.env.stamp(r.x + Math.cos(r.yaw) * 0.13 * r.side, r.z - Math.sin(r.yaw) * 0.13 * r.side);
          }
          if (s.seg >= P.length - 1) { r.amp = 0; next(); continue; }
          return;
        }
      }
    }
  }

  /** Standhöhe: Gelände, Schnee, Schopfboden; höher als maxUp über dem Gelände nur zum Sitzen (Bank) */
  _floorY(x, z, maxUp = 0.45) {
    const g = this.env.ground(x, z);
    const f = this.env.floor ? this.env.floor(x, z) : -Infinity;
    return Number.isFinite(f) && f > g - 0.5 && f - g <= maxUp ? f : g;
  }

  // ---------- Darstellung ----------
  _animate(r, dt, run, elapsed, show, sunAlt) {   // run: Zeit für Bewegungsabläufe (0 in der Pause)
    const F = r.fig;
    let k = Math.min(1, dt * 7);
    r.vis += (r.visGoal - r.vis) * Math.min(1, dt * 2.5);
    const far = 1 - smoothstep(HIKE_FADE[0], HIKE_FADE[1], Math.hypot(r.x, r.z));
    const op = r.vis * far;
    F.root.visible = show && op > 0.01 && r.where === 'out';
    if (!F.root.visible) return;
    for (const m of F.mats) m.opacity = (F.body.includes(m) ? 0.45 : 0.5) * op;
    const it = F.items; it.stick.visible = r.item === 'stick'; it.axe.visible = r.item === 'axe';
    it.pot.visible = r.item === 'pot' || r.item === 'potfull'; it.potSnow.visible = r.item === 'potfull';
    const em = lerp(0.42, 0.12, smoothstep(-6, 4, sunAlt));
    for (const m of F.body) m.emissiveIntensity = em;
    F.logs.visible = r.carry;
    // Richtung
    let dy = r.yawGoal - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    r.yaw += clamp(dy, -dt * 5, dt * 5);
    // Höhe: Boden, Schnee (man sinkt ein), Böden von Schopf und Klo
    const fy = this._floorY(r.x, r.z, r.pose === 'sit' ? 0.8 : 0.45);
    r.y += (fy - r.y) * Math.min(1, dt * 12);
    F.root.position.set(r.x, r.y, r.z); F.root.rotation.y = r.yaw;
    // Pose
    let T;
    if (r.pose === 'walk') {
      r.ph += SPEED / CYCLE * TAU * run;
      const s = Math.sin(r.ph), c = Math.cos(r.ph);
      T = { hip: 0.88 - 0.025 * Math.abs(s), lean: 0.05, th: [-0.42 * s, 0.42 * s], kn: [0.7 * Math.max(0, -c), 0.7 * Math.max(0, c)],
        arm: r.carry ? [-1.2, -1.2] : [0.35 * s, -0.35 * s], armZ: r.carry ? 0.18 : 0, head: 0.05 };
    } else if (r.pose === 'chop') {   // Axt über den Kopf heben, zuschlagen, kurz halten
      const prev = (r.chopT % 1.7) / 1.7; r.chopT += run;
      const u = (r.chopT % 1.7) / 1.7;
      const a = u < 0.6 ? lerp(-0.9, -2.9, smoothstep(0, 0.6, u)) : u < 0.7 ? lerp(-2.9, -0.5, (u - 0.6) / 0.1) : -0.5;
      if (prev < 0.68 && u >= 0.68 && this.onSound) this.onSound('chop', r.x + Math.sin(r.yaw) * 0.8, r.y + 0.6, r.z + Math.cos(r.yaw) * 0.8);
      T = { hip: 0.85, lean: u > 0.6 && u < 0.9 ? 0.45 : 0.05, th: [-0.12, 0.08], kn: [0.2, 0.15], arm: [a, a], armZ: 0.32, head: 0.25 };
      k = u > 0.58 && u < 0.75 ? 1 : Math.min(1, dt * 14);
    } else if (r.pose === 'scoop') {  // kniend Schnee in den Topf schaufeln
      const w0 = Math.sin(r.chopT * 3.2);
      r.chopT += run;
      const w = Math.sin(r.chopT * 3.2);
      if (w0 < 0 && w >= 0) this._snd('scoop', r, 0.2);
      T = { ...POSE.kneel, arm: [-0.75 - 0.35 * w, -0.95], lean: 0.45 + 0.08 * w };
    } else T = POSE[r.pose] || POSE.stand;
    if (r.pose === 'grill' && run > 0 && Math.random() < run / 1.6) this._snd('sizzle', { x: r.x + Math.sin(r.yaw) * 1.3, y: r.y, z: r.z + Math.cos(r.yaw) * 1.3 }, 0.5);
    if (r.carry && r.pose !== 'walk') T = { ...T, arm: [-1.2, -1.2], armZ: 0.18 };
    if (r.item === 'pot' || r.item === 'potfull') { if (r.pose !== 'scoop') T = { ...T, arm: [-1.05, -1.05], armZ: 0.3 }; }
    const C = r.cur;
    C.hip += (T.hip - C.hip) * k; C.lean += (T.lean - C.lean) * k; C.armZ += (T.armZ - C.armZ) * k; C.head += (T.head - C.head) * k;
    for (const j of [0, 1]) { C.th[j] += (T.th[j] - C.th[j]) * k; C.kn[j] += (T.kn[j] - C.kn[j]) * k; C.arm[j] += (T.arm[j] - C.arm[j]) * k; }
    const breathe = r.pose === 'walk' ? 0 : Math.sin(elapsed * 1.3 + r.i * 2) * 0.03;
    F.hip.position.y = C.hip; F.torso.rotation.x = C.lean + breathe * 0.3; F.head.rotation.x = C.head;
    F.arms.forEach((a, j) => { a.rotation.x = C.arm[j] + breathe; a.rotation.z = (j ? -1 : 1) * C.armZ; });
    F.legs.forEach((L, j) => { L.th.rotation.x = C.th[j]; L.kn.rotation.x = C.kn[j]; });
  }

  update(dt, dh, h, elapsed, c) {
    if (!this.env) return;
    this.h = h; this.ctx = c;
    const run = c.paused ? 0 : dt;
    if (!c.paused) this._schedule(dt, dh, h, c);
    for (const r of this.list) {
      if (r.job && run > 0) this._run(r, run, dh, h, c);
      this._animate(r, dt, run, elapsed, c.show, c.sunAlt);
    }
  }

  /** Bewohner draußen (für das Wild): Position mit Kopfhöhe */
  people() { return this.list.filter((r) => r.where === 'out').map((r) => ({ x: r.x, y: r.y + 1.6, z: r.z })); }

  status() {
    return { klo: this.kloVisits, amFeuer: this.atFire.size, log: this.log.slice(-8),
      bewohner: this.list.map((r) => ({ wo: r.where, tut: r.job, schritt: r.step?.t, pose: r.pose, x: +r.x.toFixed(1), z: +r.z.toFixed(1), sichtbar: r.fig.root.visible })) };
  }
}
