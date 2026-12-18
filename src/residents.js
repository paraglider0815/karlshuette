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
// Wanderwege (OSM, Szenenkoordinaten): talwärts auf dem Fußweg am Klo vorbei, oder bergwärts am Holzschopf vorbei
// zur Wegkreuzung und dort geradeaus (Sumpfweg), links (nach Norden) oder rechts (Schnepfenmoosweg)
const UP = [[1.6, 7.15], [11.17, 6.99], [21.5, 6.18], [35.36, 5.63], [45.17, 5.36]];
const HIKES = {
  talwärts: [[1.6, 7.15], [-1.5, 6.95], [-10.13, 6.69], [-18.96, 5.64], [-30.7, 5.52], [-42.3, 5.87], [-49.24, 6.25], [-58.43, 5.82], [-67.34, 4.44], [-83.14, 1.35], [-91.73, -0.79], [-103.52, -3.43]],
  geradeaus: [...UP, [48.91, 12.01], [85.91, -7.29], [107.74, -28.4]],
  links: [...UP, [48.91, 12.01], [46.53, 27.63], [35.31, 47.47], [12.76, 79.0], [-19.87, 106.45]],
  rechts: [...UP, [31.74, -10.98], [16.43, -26.86], [-70.89, -95.84]],
};
const HIKE_FADE = [70, 90];        // Entfernung von der Hütte: hier verschwinden sie im Wald
const STORM = 0.75;                // Niederschlag: darüber bleiben sie drinnen (nur Klo und Holz)
const ABORT = new Set(['bank', 'hacken', 'wasser', 'schnee', 'am feuer', 'grillen', 'feuer', 'wandern', 'räumen']);

// ---------- Innenraum (Hütte, Weltkoordinaten; y = Standhöhe) ----------
const V = 0.125, F = 3 * V, AF = 22 * V;
const IN = {
  door: [0.3, 1.6, F], hub: [0.3, 0.7, F],
  // Wege von der Raummitte zu den Plätzen (letzter Punkt = Platz)
  route: {
    door: [[0.3, 0.7, F], [0.3, 1.6, F]],
    hub: [[0.3, 0.7, F]],
    bed: [[0.3, 0.7, F], [-1.45, 0.85, F]],
    stove: [[0.3, 0.7, F], [2.2, 0.62, F]],
    benchA: [[0.3, 0.7, F], [-0.95, -0.3, F], [-0.95, -1.2, F], [-1.55, -1.72, F]],
    benchB: [[0.3, 0.7, F], [-2.0, 0.35, F], [-2.65, 0.15, F], [-3.0, -0.75, F]],
    mat: [[0.3, 0.7, F], [2.35, -0.3, F], [2.85, -1.75, F], [2.85, -0.75, AF], [2.2, -0.3, AF], [-0.2, -0.3, AF]],
  },
  // was man am Platz tut: Pose, Blickrichtung, Körperlage
  at: {
    door: { pose: 'stand', face: [0.3, 0] }, hub: { pose: 'stand', face: [0, -1] },
    bed: { pose: 'lie', pos: [-1.62, 1.56, 7 * V + 0.11], yaw: Math.PI / 2 },
    stove: { pose: 'cook', face: [3, 0.62] },
    benchA: { pose: 'sit', pos: [-1.55, -1.76, 7 * V], face: [-1.55, 0] },
    benchB: { pose: 'sit', pos: [-3.02, -0.75, 7 * V], face: [0, -0.75] },
    mat: { pose: 'lie', pos: [-0.3, -0.94, 25 * V + 0.11], yaw: Math.PI / 2 },
  },
};
const SLEEP_AT = ['bed', 'mat'];   // fest: rote Jacke unten im Bett, blaue Jacke oben auf der Matratze

// ---------- Wegplanung: flacherer Weg in der Nähe der geplanten Linie ----------
/** A* auf 0,5-m-Raster in einem Korridor (±corr m) um die Linie pts; Kosten Länge × (1 + k·Steigung²);
 *  gesperrte Zellen (Hütte, Stämme …) meiden. Ergebnis nur, wenn höchstens 30 % länger, sonst die Linie. */
export function flatterPath(pts, ground, blocked, { corr = 8, cell = 0.5, k = 14, maxLonger = 1.3 } = {}) {
  if (pts.length < 2) return pts;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  x0 -= corr; z0 -= corr; x1 += corr; z1 += corr;
  const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1, N = nx * nz;
  const segD = (x, z) => {
    let d = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return d;
  };
  const H = new Float32Array(N), ok = new Uint8Array(N);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell, c = i + nx * j;
    if (segD(x, z) > corr) continue;
    H[c] = ground(x, z); ok[c] = blocked(x, z) ? 0 : 1;
  }
  const cellOf = ([x, z]) => clamp(Math.round((x - x0) / cell), 0, nx - 1) + nx * clamp(Math.round((z - z0) / cell), 0, nz - 1);
  const s0 = cellOf(pts[0]), s1 = cellOf(pts[pts.length - 1]);
  ok[s0] = ok[s1] = 1; H[s0] = ground(...pts[0]); H[s1] = ground(...pts[pts.length - 1]);
  const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const ex = (s1 % nx) * cell, ez = Math.floor(s1 / nx) * cell, hEst = (c) => Math.hypot((c % nx) * cell - ex, Math.floor(c / nx) * cell - ez);
  // einfacher Binärheap
  const heap = [], push = (c, f) => { heap.push([f, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  g[s0] = 0; push(s0, hEst(s0));
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (heap.length) {
    const [, c] = pop();
    if (done[c]) continue; done[c] = 1;
    if (c === s1) break;
    const ci = c % nx, cj = Math.floor(c / nx);
    for (const [di, dj] of NB) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const n = i + nx * j;
      if (!ok[n] || done[n]) continue;
      if (di && dj && (!ok[ci + di + nx * cj] || !ok[ci + nx * (cj + dj)])) continue;   // keine Ecken schneiden
      const d = Math.hypot(di, dj) * cell, sl = (H[n] - H[c]) / d;
      const ng = g[c] + d * (1 + k * sl * sl);
      if (ng < g[n]) { g[n] = ng; from[n] = c; push(n, ng + hEst(n)); }
    }
  }
  if (from[s1] < 0) return pts;
  let route = [];
  for (let c = s1; c >= 0; c = from[c]) route.push([x0 + (c % nx) * cell, z0 + Math.floor(c / nx) * cell]);
  route.reverse();
  route[0] = pts[0]; route[route.length - 1] = pts[pts.length - 1];
  // Rastertreppen glätten (Chaikin, zweimal) und auf etwa 0,8 m Punktabstand ausdünnen; Endpunkte bleiben
  for (let it = 0; it < 2; it++) {
    const sm = [route[0]];
    for (let i = 0; i < route.length - 1; i++) {
      const [ax, az] = route[i], [bx, bz] = route[i + 1];
      if (i > 0) sm.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25]);
      if (i < route.length - 2) sm.push([ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    sm.push(route[route.length - 1]); route = sm;
  }
  const out = [route[0]];
  for (let i = 1; i < route.length - 1; i++) if (Math.hypot(route[i][0] - out[out.length - 1][0], route[i][1] - out[out.length - 1][1]) >= 0.8) out.push(route[i]);
  out.push(route[route.length - 1]);
  if (plen(out) > plen(pts) * maxLonger) return pts;
  return out;
}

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
    book: box(0.24, 0.03, 0.17), blade: box(0.26, 0.03, 0.3, -1.0, 0.1), seat: box(0.3, 0.05, 0.3, 0.42), leg: box(0.04, 0.4, 0.04, 0.2),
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
  // Buch in beiden Händen vor der Brust; Hocker: getragen vor dem Bauch bzw. abgestellt unter der Figur
  const book = new THREE.Group(); book.position.set(0, 0.28, 0.33); book.rotation.x = -0.6; torso.add(book); add(book, G.book, mat(0x8a3a2e, 0.25, 0.6));
  const stoolMesh = (parent) => { const g = new THREE.Group(); parent.add(g); add(g, G.seat, wood); for (const [x, z] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) { const l = new THREE.Group(); l.position.set(x, 0, z); g.add(l); add(l, G.leg, wood); } return g; };
  const stoolHeld = stoolMesh(torso); stoolHeld.position.set(0, -0.05, 0.3); stoolHeld.scale.setScalar(0.9);
  const stoolDown = stoolMesh(root); stoolDown.position.set(0, 0, -0.05);
  const shovel = new THREE.Group(); shovel.rotation.x = -0.9; hand.add(shovel); add(shovel, G.stick, wood); add(shovel, G.blade, metal);
  const items = { stick, axe, pot, potSnow, book, stoolHeld, stoolDown, shovel };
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
  read: { hip: 0.08, lean: 0.12, th: [-1.5, -1.5], kn: [1.5, 1.5], arm: [-1.1, -1.1], armZ: 0.32, head: 0.45 },
  stool: { hip: 0.5, lean: 0.12, th: [-1.45, -1.45], kn: [1.45, 1.45], arm: [-0.75, -0.75], armZ: 0.18, head: 0.12 },
  lie: { hip: 0.88, lean: 0, th: [-0.05, 0.05], kn: [0.15, 0.1], arm: [0.08, 0.08], armZ: 0.05, head: 0 },
  stretch: { hip: 0.9, lean: -0.18, th: [0, 0], kn: [0, 0], arm: [-2.95, -2.95], armZ: 0.22, head: -0.35 },
};

class Resident {
  constructor(i, fig) {
    Object.assign(this, { i, fig, x: 0, z: 0, y: 0, yaw: 0, yawGoal: 0, where: 'hut', job: null, plan: [], step: null,
      vis: 0, visGoal: 0, carry: false, item: null, pose: 'stand', chopT: 0, ph: 0, amp: 0, stepAcc: 0, side: 1, hut: 0,
      place: 'door', inPlan: null, inVis: 0, attic: false, stool: false, trail: [], stretchDay: -1, spd: SPEED * [1.06, 0.93][i], v: 0, speedNow: 0, look: 0, lookGoal: 0, lookT: 0 });
    this.cur = { ...POSE.stand, th: [0, 0], kn: [0, 0], arm: [0.04, 0.04] };
  }
}

const _p = new THREE.Vector3();
const r_since = (r, h) => (r.lyingSince ? ((h - r.lyingSince) + 24) % 24 : 0);

export class Residents {
  constructor(scene) {
    this.scene = scene;
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
    this.list = PALETTES.map((t, i) => new Resident(i, buildFigure(t, [1.0, 0.95][i], this.depthMat)));
    for (const r of this.list) { r.fig.root.visible = false; scene.add(r.fig.root); }
    this.env = null; this.kloVisits = 0; this.log = [];
  }

  /** Wege und Gelände nach dem Aufbau der Welt */
  setWorld({ door, paths, shed, klo, fire, floor, ground, stamp, season, benches, openDoor, blocked, shedDoor, wood, logs, snow }) {
    // erst einen Schritt gerade aus der Tür, dann erst abbiegen (sonst streifen sie den Tisch neben der Tür);
    // danach im Korridor um die Linie einen flacheren Weg suchen (Endpunkte bleiben)
    const step = [door[0], door[1] + 0.75];
    this.planned = [];
    const flat = (p) => {
      if (!blocked) return p;
      const q = flatterPath(p, ground, blocked);
      this.planned.push({ from: p.length, to: q.length, len0: +plen(p).toFixed(1), len: +plen(q).toFixed(1) });
      return q;
    };
    const out = (p) => (Math.hypot(p[0][0] - door[0], p[0][1] - door[1]) < 0.05 ? [p[0], ...flat([step, ...p.slice(1)])] : p);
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
      pile: [-2.4, 4.7],      // Schneehaufen neben dem Eingang (seitlich, nicht auf dem Weg)
      benches,
    };
    this.env = { floor, ground, stamp, openDoor, shedDoor, wood, snow, winter: season === 'winter' };
    // Schopftür von außen; Holzpolter (Rundholz zum Hacken) am Erdweg Richtung Wegkreuzung
    this.P.shedFront = toShed[toShed.length - 1];
    this.P.toLogs = join([this.P.shedFront], [[shed[0] + 4.5, shed[1] - 2.6], [logs.x0 + 1, logs.z - 1.6]]);
    this.P.logsFace = [logs.x0 + 1, logs.z];
    // Winter: der Schneehaufen neben dem Eingang liegt schon (vom letzten Freischaufeln)
    if (this.env.winter && snow?.add) snow.add(...this.P.pile, 9, 0.6);
    this.fireTravel = plen(this.P.shed) * 2 + plen(this.P.fireFromShed) - plen(toShed);   // Meter bis zum Anzünden
    for (const r of this.list) {
      Object.assign(r, { where: 'hut', job: null, plan: [], step: null, vis: 0, visGoal: 0, carry: false, place: 'door', inPlan: null, attic: false });
      [r.x, r.z, r.y] = IN.door;
      r.fig.cap.visible = this.env.winter;
    }
    Object.assign(this, { lastH: null, kloNext: 0.4, kloRest: 0, woodNext: 0.5, woodRest: 0, chopNext: 1, chopRest: 30, benchRest: 20, fireDone: false, fireOff: false, atFire: new Set(), day: 0, cook: null });
    this._newDay(null);
  }

  get inKlo() { return this.list.some((r) => r.where === 'klo'); }
  get outside() { return this.list.filter((r) => r.where === 'out').length; }

  _newDay(h) {
    const w = this.env?.winter;
    this.day = (this.day || 0) + 1;
    this.hikeAt = rnd(w ? 9 : 8.5, w ? 11 : 12.5); this.hikeDone = Math.random() < 0.15;
    this.waterAt = rnd(7.5, 10); this.waterDone = Math.random() < 0.4;
    this.snow2At = rnd(13, 15); this.snow2Done = Math.random() < 0.5;
    // Schlafenszeit (als Stunde > 12, auch nach Mitternacht) und Aufstehen, je Bewohner etwas verschieden
    const bed = rnd(22.1, 23.6) + (w ? 0 : 0.4), wake = rnd(6.3, 7.3);
    this.sleep = this.list.map((r, i) => ({ bed: bed + (i ? rnd(-0.3, 0.6) : rnd(-0.4, 0.3)), wake: wake + rnd(-0.25, 0.35) }));
    // Kochen am Herd: Frühstück kurz nach dem Aufstehen, Abendessen
    this.meals = [[wake + rnd(0.3, 0.6), rnd(0.4, 0.7)], [rnd(18, 19.2), rnd(0.5, 0.8)]];
  }
  /** schläft der Bewohner gerade (nach Plan)? */
  _asleep(r, h = this.h ?? 12) {
    const S = this.sleep?.[r.i]; if (!S) return false;
    const H = h < 12 ? h + 24 : h;
    return H >= S.bed && H < S.wake + 24;
  }

  /** Geräusch am Ort des Bewohners; nur beim Beobachten (im Zu-Fuß-Modus sind sie unsichtbar) */
  _snd(kind, r, dy = 0.5) { if (this.onSound && this.ctx?.show) this.onSound(kind, r.x, r.y + dy, r.z); }
  _doorAt(p) {
    const P = this.P, near = (q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3;
    return near(P.door) ? 'hut' : near(P.kloDoor) ? 'klo' : null;
  }
  /** daheim und frei; awake: nur wache (für Tätigkeiten am Tag) */
  _home(awake = false) { return this.list.filter((r) => r.where === 'hut' && !r.job && (!awake || !this._asleep(r))); }
  _pick(list = this._home()) { return list.length ? list[Math.floor(Math.random() * list.length)] : null; }
  _start(r, job, plan) {
    // drinnen erst zur Tür gehen; morgens beim ersten Hinausgehen manchmal recken und strecken
    if (r.where === 'hut') {
      const k = plan.findIndex((s) => s.t === 'show');
      if (k >= 0 && this.h > 5 && this.h < 11 && r.stretchDay !== this.day) {
        r.stretchDay = this.day;
        if (Math.random() < 0.55) plan.splice(k + 1, 0, { t: 'pose', pose: 'stretch', dur: rnd(2.5, 4), face: [plan[k].at[0], plan[k].at[1] + 3] });
      }
      if (r.place !== 'door' || r.inPlan) plan.unshift({ t: 'in', to: 'door' });
    }
    r.job = job; r.plan = plan; r.step = null; r.inPlan = null;
    this.log.push(`${(this.h ?? 0).toFixed(2)} ${r.i}:${job}`); if (this.log.length > 30) this.log.shift();
  }

  // ---------- Tätigkeiten ----------
  /** Holz holen; toFire: damit gleich das Lagerfeuer anzünden */
  _wood(r, toFire) {
    const P = this.P, plan = [{ t: 'show', at: P.door }, { t: 'fn', fn: () => this.env.openDoor?.('shed', 40) }, { t: 'go', pts: P.shed },
      { t: 'pose', pose: 'kneel', dur: rnd(5, 8), face: P.shedPile }, { t: 'fn', fn: () => this.env.wood?.take() }, { t: 'carry', on: true }];
    if (!toFire) plan.push({ t: 'go', pts: rev(P.shed) }, { t: 'hide', where: 'hut' }, { t: 'carry', on: false });
    // am Feuer erst alle Scheite ablegen, dann knien und anzünden
    else plan.push({ t: 'go', pts: P.fireFromShed }, { t: 'pose', pose: 'kneel', face: P.fire, dur: 1.6 }, { t: 'carry', on: false },
      { t: 'pose', pose: 'stand', face: P.fire, dur: 0.8 },
      { t: 'pose', pose: 'kneel', face: P.fire, min: 4, until: (c) => c.fire.flame > 0.05 },
      { t: 'pose', pose: 'kneel', face: P.fire, dur: 4 }, ...this._fireStay(r, P.fireKneel));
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
    // meist einen Hocker aus der Hütte mitnehmen, am Feuer darauf sitzen, danach wieder hineintragen
    const stool = Math.random() < 0.7;
    this._start(r, grill ? 'grillen' : 'am feuer', [{ t: 'item', it: grill ? 'stick' : null }, { t: 'fn', fn: (q) => { q.stool = stool ? 'held' : false; } },
      { t: 'show', at: this.P.door }, ...this._fireStay(r, null), { t: 'item', it: null }, { t: 'fn', fn: (q) => { q.stool = false; } }]);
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
  /** Winter: Topf mit Schnee füllen (Wasser schmelzen) – vom Schneehaufen neben dem Eingang. Gibt es noch keinen
   *  Haufen, wird erst der Platz vor der Tür freigeschaufelt (der Schnee landet auf dem Haufen). */
  _snowPot(r) {
    const P = this.P, S = this.env.snow, pile = P.pile;
    const plan = [];
    if (S && S.depth(...pile, 0.25) < 0.3 && S.depth(P.door[0], P.door[1] + 1.2, 0.5) > 0.12) plan.push(...this._clearDoorSteps());
    const appr = [pile[0] + 0.55, pile[1] - 0.35], face = pile;
    const path = [P.door, [P.door[0], P.door[1] + 0.75], appr];
    plan.unshift({ t: 'item', it: plan.length ? 'shovel' : 'pot' }, { t: 'show', at: P.door });
    if (plan.length > 2) plan.push({ t: 'go', pts: [[P.door[0], P.door[1] + 0.75], P.door] }, { t: 'hide', where: 'hut' }, { t: 'item', it: 'pot' }, { t: 'show', at: P.door });
    plan.push({ t: 'go', pts: path }, { t: 'pose', pose: 'scoop', dur: rnd(7, 11), face, fn: () => S?.take(...pile, 0.3) }, { t: 'item', it: 'potfull' },
      { t: 'go', pts: rev(path) }, { t: 'hide', where: 'hut' }, { t: 'item', it: null });
    this._start(r, 'schnee', plan);
  }
  /** Platz vor der Tür freischaufeln, Schnee auf den Haufen werfen */
  _clearDoorSteps() {
    const P = this.P, out = [];
    for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) {
      const x = P.door[0] - 0.4 + (row % 2 ? 3 - k : k) * 0.5, z = P.door[1] + 0.45 + row * 0.5;
      out.push({ t: 'go', pts: [[x, z]] }, { t: 'pose', pose: 'shovel', dur: 1.3, fnAt: 0.8, face: P.pile, fn: () => this.env.snow?.shovel(x, z, P.pile[0] + rnd(-0.2, 0.2), P.pile[1] + rnd(-0.2, 0.2), 0.3) });
    }
    return out;
  }
  /** Ab 1 m Schnee: Wege zum Klo und zum Schopf freischaufeln, Schnee seitlich als Wall */
  _clearPaths(r) {
    const P = this.P, steps = [{ t: 'item', it: 'shovel' }, { t: 'show', at: P.door }];
    for (const path of [P.klo, P.shed.slice(0, P.shed.indexOf(P.shedFront) + 1)]) {
      const pts = [];
      for (let i = 0; i < path.length - 1; i++) {
        const [ax, az] = path[i], [bx, bz] = path[i + 1], L = Math.hypot(bx - ax, bz - az);
        for (let d = 0; d < L; d += 0.6) pts.push([ax + (bx - ax) * d / L, az + (bz - az) * d / L, (bx - ax) / L, (bz - az) / L]);
      }
      pts.forEach(([x, z, dx, dz], k) => {
        const side = k % 2 ? 1 : -1, tx = x - dz * side * 1.05, tz = z + dx * side * 1.05;
        steps.push({ t: 'go', pts: [[x, z]] }, { t: 'pose', pose: 'shovel', dur: 1.2, fnAt: 0.7, face: [tx, tz], fn: () => this.env.snow?.shovel(x, z, tx, tz, 0.38, 0.1, 0.4) });
      });
      steps.push({ t: 'go', pts: rev(path) });
    }
    steps.push({ t: 'hide', where: 'hut' }, { t: 'item', it: null });
    this._start(r, 'räumen', steps);
  }
  /** In der Sonne auf der Bank sitzen (Bank, die zur Sonne schaut) */
  _bench(rs, c) {
    const P = this.P, sd = c.sunDir;
    const B = P.benches.map((b) => ({ b, v: b.face[0] * sd.x + b.face[1] * sd.z })).sort((a, b) => b.v - a.v)[0];
    if (!B || B.v < -0.2) return false;
    const b = B.b, dur = rnd(25, 50);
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
  /** Rundholz vom Holzpolter holen, im Schopf am Hackklotz spalten und aufschichten (der Stapel wächst wieder) */
  _chop(r) {
    const P = this.P, toBlock = P.chop.slice(P.chop.findIndex((q) => q === P.shedFront) >= 0 ? P.chop.findIndex((q) => q === P.shedFront) : 0);
    this._start(r, 'hacken', [{ t: 'show', at: P.door }, { t: 'fn', fn: () => this.env.openDoor?.('shed', 120) },
      { t: 'go', pts: P.chop.slice(0, P.chop.indexOf(P.shedFront) + 1 || P.chop.length) }, { t: 'go', pts: P.toLogs },
      { t: 'pose', pose: 'kneel', dur: rnd(3, 5), face: P.logsFace }, { t: 'carry', on: true },
      { t: 'go', pts: rev(P.toLogs) }, { t: 'go', pts: toBlock }, { t: 'carry', on: false }, { t: 'item', it: 'axe' },
      { t: 'pose', pose: 'chop', dur: rnd(14, 24), face: P.block }, { t: 'item', it: null },
      { t: 'pose', pose: 'kneel', dur: rnd(3, 5), face: P.shedPile }, { t: 'fn', fn: () => this.env.wood?.add() },
      { t: 'go', pts: rev(P.chop) }, { t: 'hide', where: 'hut' }]);
  }
  /** Schopftür: morgens öffnet einer den rechten Flügel, abends schließt er ihn */
  _shedDoor(r, open) {
    const P = this.P, front = P.shedFront, to = P.shed.slice(0, P.shed.indexOf(front) + 1);
    this._start(r, open ? 'schopf auf' : 'schopf zu', [{ t: 'show', at: P.door }, { t: 'go', pts: to },
      { t: 'pose', pose: 'warm', dur: 1.2, face: [front[0], front[1] + 2] }, { t: 'fn', fn: () => this.env.shedDoor?.(open) },
      { t: 'pose', pose: 'stand', dur: 1.2, face: [front[0], front[1] + 2] }, { t: 'go', pts: rev(to) }, { t: 'hide', where: 'hut' }]);
  }
  _hike(rs, ctx, which) {
    const names = Object.keys(HIKES), name = which || names[Math.floor(Math.random() * names.length)];
    const route = HIKES[name], out = join([this.P.door, [this.P.door[0], this.P.door[1] + 0.75]], route);
    this.hikeRoute = name;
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
    else if (kind === 'wandern' || kind.startsWith('wandern:')) {
      const rs = this._home(); if (rs.length < 2) { return 'beide müssen daheim sein'; }
      this._hike(rs, this.ctx || { winter: this.env.winter }, kind.split(':')[1]);
    }
    else if (kind === 'amfeuer') this._joinFire(r, false);
    else if (kind === 'grillen') this._joinFire(r, true);
    else if (kind === 'schnee') this._snowPot(r);
    else if (kind === 'hacken') this._chop(r);
    else if (kind === 'räumen' || kind === 'raeumen') this._clearPaths(r);
    else if (kind === 'schopfzu' || kind === 'schopfauf') this._shedDoor(r, kind === 'schopfauf');
    else if (kind === 'bank') { if (!this._bench([r], this.ctx)) { r.job = null; return 'keine Bank in der Sonne'; } }
    return `${r.i}: ${kind}`;
  }

  // ---------- Tagesplan ----------
  _schedule(dt, dh, h, c) {
    if (this.lastH !== null && h < this.lastH - 12) this._newDay(h);
    this.lastH = h;
    if (dh <= 0) return;
    const storm = c.precip > STORM;
    const all = this._home(), home = this._home(true), night = !home.length && !this.list.some((r) => r.where !== 'hut');
    // Lagerfeuer: so früh losgehen, dass das Holz zum Anzünden da ist; bei Unwetter fällt es aus
    const tTo = (c.fireWin[0] - h + 24) % 24, travelH = (this.fireTravel / (SPEED * 0.8) + 30) * 24 / c.dayLen;   // Gehtempo, Anlaufen, Tür, Knien
    if (tTo > 10) { this.fireDone = false; this.fireOff = false; }
    if (!this.fireDone && tTo <= Math.min(travelH, 9) + 0.05) {
      if (storm) { this.fireDone = true; this.fireOff = true; }
      else if (home.length) { this.fireDone = true; this._wood(this._pick(home), true); return; }
    }
    // vor dem Feuer bleibt einer zum Anzünden daheim
    const keep = !this.fireDone && tTo <= Math.min(travelH, 9) + 3 ? 1 : 0;
    // Wenn es brennt, kommen die anderen wahrscheinlich dazu
    if (!storm && !this.fireOff && (c.fire.phase === 'wird angezündet' || c.fire.phase === 'brennt an' || c.fire.phase === 'lodert') && home.length && Math.random() < dt * 0.5) { this._joinFire(this._pick(home), c.fire.phase !== 'wird angezündet' && Math.random() < 0.6); return; }
    // Klo (auch nachts, aus dem Bett)
    this.kloNext -= dh; this.kloRest -= dt;
    if (this.kloNext <= 0 && this.kloRest <= 0 && all.length > keep && !this.list.some((r) => r.job === 'klo')) { this._klo(this._pick(all)); this.kloNext = night ? rnd(3, 6) : rnd(2, 4); this.kloRest = rnd(60, 130); return; }
    if (!home.length) return;
    // Schopftür: tagsüber offen, nachts zu (abends zumachen, morgens aufmachen)
    if (this.env.shedDoor) {
      const want = h >= (this.sleep?.[0]?.wake ?? 7) + 0.6 && h < 19.6;
      if (this.shedOpen === undefined) { this.shedOpen = want; this.env.shedDoor(want); }
      if (want !== this.shedOpen && !this.list.some((q) => q.job?.startsWith('schopf'))) { this.shedOpen = want; this._shedDoor(this._pick(home), want); return; }
    }
    // Holz für den Ofen (auch bei Unwetter)
    this.woodNext -= dh; this.woodRest -= dt;
    if (this.woodNext <= 0 && this.woodRest <= 0 && c.heat >= 1 && home.length > keep) { this._wood(this._pick(home), false); this.woodNext = rnd(2.5, 4.5); this.woodRest = rnd(100, 180); return; }
    if (storm) return;
    // Wasser holen (morgens): im Sommer am Bächlein, im Winter Schnee in den Topf (zum Schmelzen); im Winter nachmittags noch einmal Schnee
    if (!this.waterDone && h >= this.waterAt && h < 11 && home.length > keep) { this.waterDone = true; (c.winter ? this._snowPot : this._water).call(this, this._pick(home)); return; }
    if (c.winter && !this.snow2Done && h >= this.snow2At && h < 16 && home.length > keep) { this.snow2Done = true; this._snowPot(this._pick(home)); return; }
    // Wandern: immer zu zweit, tagsüber, trocken, nicht im Sturm
    if (!this.hikeDone && h >= this.hikeAt && h < this.hikeAt + 3 && c.precip < 0.2 && c.wind < 9 && home.length >= 2 && !keep) {
      this.hikeDone = true; this._hike(home, c); return;
    }
    // Ab 1 m Schnee auf den Wegen: freischaufeln (einmal am Tag)
    if (c.winter && this.env.snow && this.clearDay !== this.day && h > 9 && h < 15.5 && home.length > keep) {
      const P = this.P, mid = (p) => p[Math.floor(p.length / 2)];
      const d = (this.env.snow.depth(...mid(P.klo), 0.3) + this.env.snow.depth(...mid(P.shed), 0.3)) / 2;
      if (d > 1.0) { this.clearDay = this.day; this._clearPaths(this._pick(home)); return; }
    }
    // Holz hacken (tagsüber, nicht bei Regen)
    this.chopNext -= dh; this.chopRest -= dt;
    if (this.chopNext <= 0 && this.chopRest <= 0 && h > 9 && h < 17 && c.precip < 0.3 && home.length > keep) { this._chop(this._pick(home)); this.chopNext = rnd(5, 9); this.chopRest = rnd(300, 520); return; }
    // In der Sonne auf der Bank sitzen
    this.benchRest -= dt;
    const sunny = c.sunAlt > 6 && c.cloud < 0.45 && c.precip < 0.05 && c.temp > -12;
    if (sunny && this.benchRest <= 0 && home.length > keep && !this.list.some((q) => q.job === 'bank')) {
      const n = home.length - keep >= 2 && Math.random() < 0.4 ? 2 : 1;
      this.benchRest = rnd(300, 600);
      if (this._bench(home.sort(() => Math.random() - 0.5).slice(0, n), c)) return;
    }
  }

  /** Unwetter: draußen Begonnenes abbrechen und auf dem gegangenen Weg zurück in die Hütte; Wanderer kehren um */
  _storm(c) {
    if (c.precip <= STORM) return;
    for (const r of this.list) {
      if (!r.job || !ABORT.has(r.job) || r.aborted === r.job) continue;
      if (r.step?.t === 'away') { r.step.left = 0; r.step.minReal = 0; r.aborted = r.job; continue; }
      if (r.where !== 'out') continue;
      r.aborted = r.job;
      this.atFire.delete(r);
      const path = rev([...r.trail, [r.x, r.z]]);
      r.plan = [{ t: 'go', pts: path.length > 1 ? path : [this.P.door] }, { t: 'hide', where: 'hut' }, { t: 'item', it: null }, { t: 'carry', on: false }, { t: 'fn', fn: (q) => { q.stool = false; } }];
      r.step = null; r.pose = 'stand';
    }
  }

  // ---------- drinnen ----------
  /** Wunschplatz in der Hütte: schlafen, kochen, lesen, sitzen */
  _wantPlace(r, h) {
    if (this._asleep(r, h)) return SLEEP_AT[r.i];
    const H = h < 5 ? h + 24 : h;
    const meal = this.meals?.find(([t0, d]) => H >= t0 && H < t0 + d);
    if (meal) {
      if (!this.cook || this.cook.job || this.cook.where !== 'hut' || this._asleep(this.cook, h)) this.cook = r;
      if (this.cook === r) return 'stove';
    }
    return r.i === 0 ? 'benchA' : 'benchB';
  }
  _indoor(r, dt, h) {
    if (r.job || r.where !== 'hut') return;
    if (!r.inPlan) {
      const want = this._wantPlace(r, h);
      if (want !== r.place) {
        const from = IN.route[r.place] || IN.route.hub, to = IN.route[want];
        r.inPlan = { pts: [[r.x, r.z, r.y], ...rev(from).slice(1), ...to.slice(1)], seg: 0, s: 0, to: want };
        if (r.place === 'door') r.inPlan.pts.splice(1, 0, IN.door);
        r.place = 'moving';
        if (r.lyingSince) r.lyingSince = 0;
      }
    }
    const P = r.inPlan;
    if (P) {
      let move = SPEED * 0.75 * dt;
      while (move > 0 && P.seg < P.pts.length - 1) {
        const a = P.pts[P.seg], b = P.pts[P.seg + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-6;
        const m = Math.min(move, len - P.s); P.s += m; move -= m;
        const t = P.s / len;
        r.x = a[0] + (b[0] - a[0]) * t; r.z = a[1] + (b[1] - a[1]) * t; r.y = a[2] + (b[2] - a[2]) * t;
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.05) r.yawGoal = Math.atan2(b[0] - a[0], b[1] - a[1]);
        if (P.s >= len - 1e-6) { P.seg++; P.s = 0; }
      }
      r.pose = 'walk'; r.amp = 1; r.speedNow = SPEED * 0.75;
      if (P.seg >= P.pts.length - 1) { r.place = P.to; r.inPlan = null; }
    } else {
      const A = IN.at[r.place] || IN.at.hub;
      if (A.pos) { [r.x, r.z, r.y] = A.pos; }
      if (A.yaw !== undefined) r.yawGoal = A.yaw; else if (A.face) r.yawGoal = Math.atan2(A.face[0] - r.x, A.face[1] - r.z);
      r.pose = A.pose; r.amp = 0;
      // abends am Tisch lesen
      if (A.pose === 'sit' && (h >= 16.5 || h < 3)) r.pose = 'read';
      if (A.pose === 'lie' && !r.lyingSince) r.lyingSince = this.h;
    }
    r.attic = r.y > 1.7;
  }
  get cooking() { return this.list.some((r) => r.where === 'hut' && r.place === 'stove' && !r.job); }
  /** Licht: unten, solange jemand unten wach ist; oben, wenn der Dachboden-Schläfer wach oben ist oder sich gerade hingelegt hat */
  lights(h) {
    const eg = this.list.some((r) => !this._asleep(r, h) && r.where !== 'away' && !(r.where === 'hut' && r.attic));
    const up = this.list.find((r) => r.where === 'hut' && r.attic);
    const og = !!up && (!this._asleep(up, h) || r_since(up, h) < 0.35 || up.place !== 'mat');
    return { eg, og };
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
        case 'in': {   // drinnen zur Tür gehen (vom Platz über die Raummitte)
          if (r.place === 'door' && !r.inPlan) { next(); continue; }
          if (!r.inPlan) {
            const from = IN.route[r.place] || IN.route.hub;
            r.inPlan = { pts: [[r.x, r.z, r.y], ...rev(from).slice(1), IN.door], seg: 0, s: 0, to: 'door' };
            r.place = 'moving'; r.lyingSince = 0;
          }
          const job = r.job; r.job = null; this._indoor(r, dt, h); r.job = job;
          if (!r.inPlan) { next(); continue; }
          return;
        }
        case 'show': {
          // aus Hütte oder Klo: erst die Tür aufmachen, dann heraustreten
          const dn = this._doorAt(s.at);
          if (dn && !s.opened) { s.opened = true; this.env.openDoor?.(dn); }
          if (dn && (s.t0 += dt) < 0.7) return;
        }
          r.x = s.at[0]; r.z = s.at[1]; r.y = this._floorY(r.x, r.z); r.visGoal = 1; r.where = 'out'; r.pose = 'stand'; r.attic = false;
          r.trail = [[r.x, r.z]]; r.aborted = null; next(); continue;
        case 'hide': if (!s.opened) { s.opened = true; if (s.where === 'hut' || s.where === 'klo') this.env.openDoor?.(s.where); }
          r.visGoal = 0; r.amp = 0; r.pose = 'stand'; s.t0 += dt;
          if (r.vis < 0.03 || s.t0 > 1.5) {
            r.where = s.where; r.vis = 0;
            if (s.where === 'hut') { [r.x, r.z, r.y] = IN.door; r.place = 'door'; r.inPlan = null; r.yaw = r.yawGoal = Math.PI; }
            next(); continue;
          }
          return;
        case 'carry': if (r.carry !== s.on) this._snd('logs', r, 0.8); r.carry = s.on; next(); continue;
        case 'item': r.item = s.it; next(); continue;
        case 'fn': s.fn(r); next(); continue;
        case 'wait': s.t0 += dt; if (s.t0 >= s.dur) { next(); continue; } return;
        case 'away': r.where = 'away'; r.vis = 0; r.visGoal = 0; s.t0 += dt; s.left = (s.left ?? s.hours) - dh;
          if (s.t0 >= s.minReal && (s.left <= 0 || s.until(c, h))) { next(); continue; } return;
        case 'pose': {
          r.pose = s.pose; r.amp = 0; s.t0 += dt;
          if (s.face) r.yawGoal = Math.atan2(s.face[0] - r.x, s.face[1] - r.z);
          if (s.fn && !s.did && s.t0 > (s.fnAt ?? 2)) { s.did = true; s.fn(r); if (s.pose === 'shovel') this._snd('scoop', r, 0.2); }
          if (s.until ? s.t0 >= (s.min || 0) && s.until(c) : s.t0 >= s.dur) { next(); continue; }
          return;
        }
        case 'fire': {   // am Feuer stehen, Hände wärmen, ab und zu nachlegen; hinein, wenn es herunterbrennt
          r.yawGoal = Math.atan2(this.P.fire[0] - r.x, this.P.fire[1] - r.z); r.amp = 0;
          s.t0 += dt; s.sub = (s.sub ?? 0) - dt;
          if (s.sub <= 0) {
            const u = Math.random();
            if (r.stool) { r.stool = 'down'; r.pose = u < 0.85 ? 'stool' : 'warm'; if (r.pose === 'warm') r.stool = 'down-empty'; }
            else r.pose = r.item === 'stick' ? (u < 0.75 ? 'grill' : 'stand')
              : c.fire.phase === 'lodert' && u < 0.15 ? 'kneel' : u < 0.6 ? 'warm' : u < 0.85 ? 'stand' : 'look';
            s.sub = r.pose === 'kneel' ? rnd(3, 5) : rnd(4, 10);
          }
          const done = c.fire.phase === '' || c.fire.phase === 'Glut' || (c.fire.phase === 'brennt herunter' && c.fire.flame < 0.4 + 0.1 * r.i);
          if (done && s.t0 > 3) { r.pose = 'stand'; if (r.stool) r.stool = 'held'; next(); continue; }
          return;
        }
        case 'go': {
          if (!s.pts) s.pts = s.ptsFn(r);
          if (!s.pts2) { s.pts2 = Math.hypot(s.pts[0][0] - r.x, s.pts[0][1] - r.z) > 0.3 ? [[r.x, r.z], ...s.pts] : s.pts; s.seg = 0; s.s = 0; }
          const P = s.pts2;
          // natürlicher: eigenes Tempo, sanft anlaufen und auslaufen, bergauf langsamer, Kurven vorausschauend
          if (s.rest === undefined) { s.rest = plen(P); s.done = 0; if (r.pose !== 'walk') r.v = 0; }
          const left = s.rest - s.done, x0 = r.x, z0 = r.z;
          const up = this.env.ground(r.x + Math.sin(r.yaw) * 0.6, r.z + Math.cos(r.yaw) * 0.6) - this.env.ground(r.x, r.z);
          const want = r.spd * clamp(1 - up * 1.4, 0.6, 1.08) * clamp(0.35 + left / 1.2, 0.35, 1);
          r.v = (r.v || 0) + (want - (r.v || 0)) * Math.min(1, dt * 2.5);
          let move = Math.max(0.15, r.v) * dt;
          while (move > 0 && s.seg < P.length - 1) {
            const a = P[s.seg], b = P[s.seg + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
            const m = Math.min(move, len - s.s);
            s.s += m; move -= m; s.done += m;
            r.x = a[0] + (b[0] - a[0]) * (s.s / len); r.z = a[1] + (b[1] - a[1]) * (s.s / len);
            if (s.s >= len - 1e-6) { s.seg++; s.s = 0; r.trail.push(b); }
          }
          // Blick auf einen Punkt etwa 0,7 m voraus: rundet Ecken
          { let k = s.seg, d = 0.7, px = r.x, pz = r.z;
            while (k < P.length - 1) { const b = P[k + 1], l = Math.hypot(b[0] - px, b[1] - pz); if (l >= d) { px += (b[0] - px) * d / l; pz += (b[1] - pz) * d / l; break; } d -= l; px = b[0]; pz = b[1]; k++; }
            if (Math.hypot(px - r.x, pz - r.z) > 0.05) r.yawGoal = Math.atan2(px - r.x, pz - r.z); }
          r.speedNow = Math.hypot(r.x - x0, r.z - z0) / Math.max(dt, 1e-4);
          r.pose = 'walk'; r.amp = 1;
          // Schritte hören (main.js wählt Schnee, Harsch oder Boden)
          r.sndAcc = (r.sndAcc || 0) + r.speedNow * dt;
          if (r.sndAcc > 0.7) { r.sndAcc = 0; this._snd('step', r, 0); }
          // Fußspuren im Schnee
          r.stepAcc += r.speedNow * dt;
          if (this.env.winter && this.env.stamp && dh > 0 && r.stepAcc > 0.36) {
            r.stepAcc = 0; r.side = -r.side;
            this.env.stamp(r.x + Math.cos(r.yaw) * 0.13 * r.side, r.z - Math.sin(r.yaw) * 0.13 * r.side, 0.22, true);   // Trittzähler: Hohlweg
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
  _animate(r, dt, run, elapsed, show, sunAlt, c = {}) {   // run: Zeit für Bewegungsabläufe (0 in der Pause)
    const F = r.fig;
    let k = Math.min(1, dt * 7);
    r.vis += (r.visGoal - r.vis) * Math.min(1, dt * 2.5);
    // drinnen nur in der Innenansicht: Dachboden bei abgenommenem Dach, Erdgeschoss erst ohne Dachboden
    const inView = r.where === 'hut' && (r.attic ? (c.cut ?? 0) > 0.5 && (c.cut2 ?? 0) < 0.5 : (c.cut2 ?? 0) > 0.5);
    r.inVis += ((inView ? 1 : 0) - r.inVis) * Math.min(1, dt * 3);
    const far = 1 - smoothstep(HIKE_FADE[0], HIKE_FADE[1], Math.hypot(r.x, r.z));
    const op = r.where === 'hut' ? r.inVis : r.vis * far;
    F.root.visible = show && op > 0.01 && (r.where === 'out' || r.where === 'hut');
    if (!F.root.visible) return;
    for (const m of F.mats) m.opacity = (F.body.includes(m) ? 0.45 : 0.5) * op;
    const it = F.items; it.stick.visible = r.item === 'stick'; it.axe.visible = r.item === 'axe';
    it.pot.visible = r.item === 'pot' || r.item === 'potfull'; it.potSnow.visible = r.item === 'potfull';
    it.book.visible = r.pose === 'read'; it.shovel.visible = r.item === 'shovel';
    it.stoolHeld.visible = r.stool === 'held' && r.where === 'out'; it.stoolDown.visible = r.where === 'out' && (r.stool === 'down' || r.stool === 'down-empty');
    const em = lerp(0.42, 0.12, smoothstep(-6, 4, sunAlt));
    for (const m of F.body) m.emissiveIntensity = em;
    F.logs.visible = r.carry;
    // Richtung
    let dy = r.yawGoal - r.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    r.yaw += clamp(dy, -dt * 5, dt * 5);
    // Höhe: Boden, Schnee (man sinkt ein), Böden von Schopf und Klo
    if (r.where === 'hut') {           // drinnen: Höhe kommt aus dem Innenweg bzw. dem Platz; sanft hinlegen
      const kk = Math.min(1, dt * 5);
      F.root.position.x += (r.x - F.root.position.x) * kk; F.root.position.y += (r.y - F.root.position.y) * kk; F.root.position.z += (r.z - F.root.position.z) * kk;
      if (F.root.position.distanceToSquared(_p.set(r.x, r.y, r.z)) > 9) F.root.position.copy(_p);
    } else {
      const fy = this._floorY(r.x, r.z, r.pose === 'sit' ? 0.8 : 0.45);
      r.y += (fy - r.y) * Math.min(1, dt * 12);
      F.root.position.set(r.x, r.y, r.z);
    }
    F.root.rotation.y = r.yaw;
    // Liegen: ganze Figur nach hinten kippen (Gesicht nach oben, Kopf entgegen der Blickrichtung)
    const lie = r.pose === 'lie' ? -Math.PI / 2 : 0;
    F.root.rotation.x += (lie - F.root.rotation.x) * Math.min(1, dt * 3);
    // Pose
    let T;
    if (r.pose === 'walk') {
      // Schrittlänge und Takt wachsen mit dem Tempo; Hüfte dreht mit, Schultern gegen, Körper hebt sich je Schritt
      const v = clamp(r.speedNow || 0, 0, 1.6), f = clamp(v / SPEED, 0.25, 1.15);
      r.ph += (0.55 + 0.45 * f) * SPEED / CYCLE * TAU * run;
      const s = Math.sin(r.ph), c = Math.cos(r.ph);
      T = { hip: 0.88 - 0.035 * Math.abs(c) * f, lean: 0.04 + 0.04 * f, th: [-0.42 * s * f, 0.42 * s * f], kn: [(0.1 + 0.65 * Math.max(0, -c)) * f, (0.1 + 0.65 * Math.max(0, c)) * f],
        arm: r.carry ? [-1.2, -1.2] : [0.38 * s * f, -0.38 * s * f], armZ: r.carry ? 0.18 : 0.04, head: 0.05 };
      F.hip.rotation.y = 0.1 * s * f; F.torso.rotation.y = -0.16 * s * f; F.hip.rotation.z = 0.035 * c * f;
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
    } else if (r.pose === 'shovel') {   // Schaufel vorstoßen, anheben, zur Seite werfen
      r.chopT += run;
      const u = (r.chopT % 1.25) / 1.25;
      const a = u < 0.45 ? lerp(-0.5, -0.95, u / 0.45) : u < 0.7 ? lerp(-0.95, -1.6, (u - 0.45) / 0.25) : lerp(-1.6, -0.5, (u - 0.7) / 0.3);
      T = { hip: 0.8, lean: u < 0.45 ? 0.45 : 0.25, th: [-0.3, 0.15], kn: [0.45, 0.3], arm: [a, a + 0.1], armZ: 0.2, head: 0.3 };
    } else if (r.pose === 'cook') {   // am Herd im Topf rühren
      r.chopT += run;
      const w = Math.sin(r.chopT * 2.4);
      T = { hip: 0.88, lean: 0.12, th: [0, 0], kn: [0, 0], arm: [-0.85 + 0.12 * w, -0.5], armZ: 0.12 + 0.1 * Math.cos(r.chopT * 2.4), head: 0.35 };
    } else T = POSE[r.pose] || POSE.stand;
    if (r.pose === 'grill' && run > 0 && Math.random() < run / 1.6) this._snd('sizzle', { x: r.x + Math.sin(r.yaw) * 1.3, y: r.y, z: r.z + Math.cos(r.yaw) * 1.3 }, 0.5);
    if (r.carry && r.pose !== 'walk') T = { ...T, arm: [-1.2, -1.2], armZ: 0.18 };
    if (r.stool === 'held') T = { ...T, arm: [-1.05, -1.05], armZ: 0.3 };
    if (r.item === 'pot' || r.item === 'potfull') { if (r.pose !== 'scoop') T = { ...T, arm: [-1.05, -1.05], armZ: 0.3 }; }
    const C = r.cur;
    C.hip += (T.hip - C.hip) * k; C.lean += (T.lean - C.lean) * k; C.armZ += (T.armZ - C.armZ) * k; C.head += (T.head - C.head) * k;
    for (const j of [0, 1]) { C.th[j] += (T.th[j] - C.th[j]) * k; C.kn[j] += (T.kn[j] - C.kn[j]) * k; C.arm[j] += (T.arm[j] - C.arm[j]) * k; }
    const breathe = r.pose === 'walk' ? 0 : Math.sin(elapsed * 1.3 + r.i * 2) * 0.03;
    if (r.pose !== 'walk') {
      // im Stehen: Gewicht verlagern, ab und zu den Kopf drehen und umschauen
      const stand = r.pose === 'stand' || r.pose === 'warm' || r.pose === 'look';
      F.hip.rotation.y *= 1 - Math.min(1, dt * 4); F.torso.rotation.y *= 1 - Math.min(1, dt * 4);
      F.hip.rotation.z = stand ? 0.03 * Math.sin(elapsed * 0.45 + r.i * 3) : F.hip.rotation.z * (1 - Math.min(1, dt * 4));
      if ((r.lookT -= dt) <= 0) { r.lookT = rnd(2.5, 7); r.lookGoal = r.pose === 'lie' ? 0 : Math.random() < 0.4 ? rnd(-0.7, 0.7) : 0; }
      r.look += (r.lookGoal - r.look) * Math.min(1, dt * 1.8);
    } else r.look *= 1 - Math.min(1, dt * 3);
    F.head.rotation.y = r.look;
    F.hip.position.y = C.hip; F.torso.rotation.x = C.lean + breathe * 0.3; F.head.rotation.x = C.head;
    F.arms.forEach((a, j) => { a.rotation.x = C.arm[j] + breathe; a.rotation.z = (j ? -1 : 1) * C.armZ; });
    F.legs.forEach((L, j) => { L.th.rotation.x = C.th[j]; L.kn.rotation.x = C.kn[j]; });
  }

  update(dt, dh, h, elapsed, c) {
    if (!this.env) return;
    this.h = h; this.ctx = c;
    const run = c.paused ? 0 : dt;
    if (!c.paused) { this._schedule(dt, dh, h, c); this._storm(c); }
    for (const r of this.list) {
      if (r.job && run > 0) this._run(r, run, dh, h, c);
      else if (run > 0) this._indoor(r, run, h);
      this._animate(r, dt, run, elapsed, c.show, c.sunAlt, c);
    }
  }

  /** Bewohner draußen (für das Wild): Position mit Kopfhöhe */
  people() { return this.list.filter((r) => r.where === 'out').map((r) => ({ x: r.x, y: r.y + 1.6, z: r.z })); }

  status() {
    return { klo: this.kloVisits, amFeuer: this.atFire.size, log: this.log.slice(-8),
      bewohner: this.list.map((r) => ({ wo: r.where, tut: r.job, schritt: r.step?.t, pose: r.pose, x: +r.x.toFixed(1), z: +r.z.toFixed(1), sichtbar: r.fig.root.visible })) };
  }
}
