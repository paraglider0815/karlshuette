import * as THREE from 'three';
import { meshGrid, smoothstep, clamp, lerp, K, VoxelGrid } from 'voxel';
import { buildHut } from 'hut';
import { buildWorld, buildFineTree, buildFar, buildMid, inMid, buildHorizon, treeSites, treeVariant, NEAR_TREE_R, inInner, terrainH, SHED, KLO, FOOTPATHS, TREE_VARIANTS } from 'world';
import { plantVariant, PLANT_KINDS, PLANT_VARIANTS, PLANT_SHADOW } from 'undergrowth';
import { buildShed, buildKlo } from 'outbuildings';
import { Sky, celestial, moonAgeAt, moonPhaseName } from 'sky';
import { Smoke, Fire, Flakes, Rain, TreePuffs, Fireflies } from 'fx';
import { Weather, weatherize, LABEL, WX } from 'weather';
import { FogSea } from 'fogsea';
import { CREDITS } from 'clips';
import { SnowPack } from 'snowpack';
import { Soundscape } from 'audio';
import { Hydro } from 'water';
import { Icicles } from 'icicles';
import { Wildlife } from 'wildlife';
import { Songbirds } from 'songbirds';
import { hearing } from 'hearing';
import { ForestWild } from 'forest';
import { Walker } from 'walk';
import { Residents } from 'residents';

// ---------- Renderer / Szene ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
window.__scene = scene;   // Debug
scene.fog = new THREE.FogExp2(0xbcd6f0, 0.0028);
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 2400);

const hemi = new THREE.HemisphereLight(0xbad0ec, 0x9aa0ad, 1.0);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 3);
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
Object.assign(key.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 260 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.05;
scene.add(key, key.target);

const sky = new Sky(scene);

// ---------- Materialien ----------
const matOpaque = weatherize(new THREE.MeshLambertMaterial({ vertexColors: true }));
const matTreeInst = weatherize(new THREE.MeshLambertMaterial({ vertexColors: true }), 'inst');   // Fichten per Instancing, biegen sich
const matPlant = weatherize(new THREE.MeshLambertMaterial({ vertexColors: true }));   // Unterholz (12,5 cm) per Instancing: Schnee wie am Boden, keine Baum-Biegung
const matTreeNear = weatherize(new THREE.MeshLambertMaterial({ vertexColors: true }), 'attr');   // nahe Bäume (Fußpunkt als Attribut)
const weather = new Weather();
const snowpack = new SnowPack(scene);
const fogSea = new FogSea(scene);
const hydro = new Hydro();
const icicles = new Icicles(scene);
const wildlife = new Wildlife(scene, matOpaque);
const birds = new Songbirds(scene, matOpaque);
const forest = new ForestWild(scene, matOpaque, wildlife);
const residents = new Residents(scene);
const walker = new Walker(camera, canvas);
const glassEmit = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    'vec3 totalEmissiveRadiance = emissive;',
    'vec3 totalEmissiveRadiance = emissive * (0.55 + 1.1 * vColor.r);');
};
const matGlass = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffa24c, emissiveIntensity: 0 });
matGlass.onBeforeCompile = glassEmit;
// Klohäuschen: Kerze in der Laterne, eigener (schwacher, flackernder) Schein für Laterne und Fenster
// Laternenglas (warm, r ≫ b) leuchtet, das bläuliche Fenster bekommt nur einen schwachen Abglanz
const matGlassOG = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffa24c, emissiveIntensity: 0 });   // obere Giebelfenster (Dachboden)
const matCandle = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xff8a30, emissiveIntensity: 0 });
matCandle.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    'vec3 totalEmissiveRadiance = emissive;',
    'vec3 totalEmissiveRadiance = emissive * clamp((vColor.r - vColor.b) * 6.0, 0.12, 1.6);');
};
const matWater = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, emissive: 0x9fc6dc, emissiveIntensity: 0.05 });

// ---------- Kamera-Steuerung ----------
const orbit = {
  // fester Startblick: vom Fahrweg oberhalb des Holzschopfs auf die Hütte, Schopf links im Vordergrund
  target: new THREE.Vector3(3, 2.4, 2.2), goalTarget: new THREE.Vector3(3, 2.4, 2.2),
  theta: 1.355, phi: 1.24, r: 26, gTheta: 1.355, gPhi: 1.24, gR: 26,
  drag: null, lastInput: -1e9, pointers: new Map(), pinch: 0,
};
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (state.walk) return;
  canvas.setPointerCapture(e.pointerId);
  orbit.pointers.set(e.pointerId, [e.clientX, e.clientY]);
  orbit.drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
  orbit.lastInput = performance.now();
});
canvas.addEventListener('pointermove', (e) => {
  if (state.walk) return;
  if (!orbit.drag || !orbit.pointers.has(e.pointerId)) return;
  const prev = orbit.pointers.get(e.pointerId);
  orbit.pointers.set(e.pointerId, [e.clientX, e.clientY]);
  orbit.lastInput = performance.now();
  if (orbit.pointers.size === 2) {
    const [a, b] = [...orbit.pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (orbit.pinch) orbit.gR = clamp(orbit.gR * orbit.pinch / d, 5, 90);
    orbit.pinch = d;
    return;
  }
  const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
  if (orbit.drag.pan) {
    const s = orbit.r * 0.0016;
    const rx = Math.cos(orbit.theta), rz = -Math.sin(orbit.theta);   // rechts
    const fx = -Math.sin(orbit.theta), fz = -Math.cos(orbit.theta);  // vorwärts
    orbit.goalTarget.x += (-rx * dx + fx * dy) * s;
    orbit.goalTarget.z += (-rz * dx + fz * dy) * s;
    orbit.goalTarget.x = clamp(orbit.goalTarget.x, -40, 48); orbit.goalTarget.z = clamp(orbit.goalTarget.z, -30, 34);
  } else {
    orbit.gTheta -= dx * 0.005;
    orbit.gPhi = clamp(orbit.gPhi - dy * 0.004, 0.18, 1.53);
  }
});
const endPtr = (e) => { orbit.pointers.delete(e.pointerId); orbit.pinch = 0; if (!orbit.pointers.size) orbit.drag = null; };
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (state.walk) return;
  orbit.gR = clamp(orbit.gR * Math.pow(1.0015, e.deltaY), 3, 90);
  orbit.lastInput = performance.now();
}, { passive: false });

let heightAt = (x, z) => terrainH(x, z);
const INTRO_SEC = 24, INTRO_R = 90, INTRO_PHI = 0.72;

// ---------- Kamerafahrt über alle Highlights ----------
// p/t: Kameraposition / Blickziel in Szenen-Metern, Höhe jeweils über Gelände (bei der Hütte über dem Hüttenplatz).
// in: bei diesem Wegpunkt ist das Dach abgenommen (Blick in den Innenraum); in: 1 nur das Dach (Dachboden sichtbar).
const TOUR = [
  { name: 'Türseite',          p: [4, 2.4, 10.5],   t: [0, 1.4, 1] },
  { name: 'Holzschopf',        p: [6.5, 2.6, 4.2],  t: [13.7, 1.4, 11.2] },
  { name: 'Holzschopf innen',  p: [13.4, 8.2, 8.4], t: [13.7, 0.2, 11.4], in: true },
  { name: 'Holzpolter',        p: [16, 5.0, 1.5],   t: [28, 1.0, 10.6] },
  { name: 'Wegkreuzung',       p: [43, 3.4, 6.8],   t: [35.5, 1.0, -0.5] },
  { name: 'Rückflug',          p: [14, 7.5, 3.5],   t: [3, 2.0, -1] },
  { name: 'Dach mit PV',       p: [3, 11, -10],     t: [2.5, 3.2, -1.5] },
  { name: 'Böschung + Bach',   p: [-1, 5.5, -10.5], t: [-1, 0.8, -3.8] },
  { name: 'Feuerstelle',       p: [-14.5, 2.0, 3],  t: [-6.5, 0.8, -0.5] },
  { name: 'Klohäuschen',       p: [-29.3, 2.6, -5.0], t: [-31.3, 1.1, 0.8] },
  { name: 'Klo innen',         p: [-30.4, 5.2, 3.6], t: [-31.3, 0.2, 1.0], in: true },
  { name: 'Anflug Hütte',      p: [-8, 3.4, 9.5],   t: [-1, 1.2, 1] },
  { name: 'Innen: Türseite',   p: [-1, 6.6, 6.2],   t: [-0.5, 0.5, -0.4], in: true },
  { name: 'Innen: Küche',      p: [5.5, 7.2, -4],   t: [1.2, 0.5, 0.3], in: true },
  { name: 'Innen: Essecke',    p: [-6.8, 6.2, -2.5], t: [-1.6, 0.6, 0.2], in: true },
  { name: 'Innen: Dachboden',  p: [-3.5, 8.4, 5.5],  t: [-0.8, 2.9, -0.6], in: 1 },
  { name: 'Überblick',         p: [-10, 18, 6],     t: [0, 1.0, 0] },
];
let tourCurves = null, tourDur = [], tourTotal = 0;
function buildTour() {
  const gy = (x, z) => (Math.abs(x) < 5 && Math.abs(z) < 4 ? 0 : heightAt(x, z));
  const P = TOUR.map((w) => new THREE.Vector3(w.p[0], gy(w.p[0], w.p[2]) + w.p[1], w.p[2]));
  const T = TOUR.map((w) => new THREE.Vector3(w.t[0], gy(w.t[0], w.t[2]) + w.t[1], w.t[2]));
  tourCurves = { p: new THREE.CatmullRomCurve3(P, true, 'centripetal'), t: new THREE.CatmullRomCurve3(T, true, 'centripetal') };
  tourDur = P.map((a, i) => Math.max(7, a.distanceTo(P[(i + 1) % P.length]) / 1.5 + 4));
  tourTotal = tourDur.reduce((a, b) => a + b, 0);
}
function tourPose(time) {
  let t = ((time % tourTotal) + tourTotal) % tourTotal, i = 0;
  while (t > tourDur[i]) { t -= tourDur[i]; i++; }
  const f = t / tourDur[i], e = f * f * (3 - 2 * f);           // an jedem Highlight kurz verweilen
  const u = (i + e) / TOUR.length;
  const n = TOUR.length, a = TOUR[i], b = TOUR[(i + 1) % n];
  const cut = (a.in ? 1 - smoothstep(0.55, 0.9, f) * (b.in ? 0 : 1) : 0) + (!a.in && b.in ? smoothstep(0.5, 0.85, f) : 0);
  return { p: tourCurves.p.getPoint(u), t: tourCurves.t.getPoint(u), cut, name: (f < 0.5 ? a : b).name };
}
window.__tour = { TOUR, pose: (s) => tourPose(s), get total() { return tourTotal; }, at: (i) => tourDur.slice(0, i).reduce((a, b) => a + b, 0) };

const _v = new THREE.Vector3();

// ---------- Klo-Kerze: brennt nur, solange im Dunkeln ein Bewohner auf dem Klo ist (Klogänge: residents.js) ----------
const klo = { lit: 0, light: null, go: () => residents.job('klo'), get visits() { return residents.kloVisits; } };
function updateKlo(dt, sunAlt, elapsed) {
  // anzünden (kurz), auslöschen (schnell); Kerzenflackern unruhiger als das Feuer
  const want = residents.inKlo && sunAlt < 1 ? 1 : 0;
  klo.lit += (want - klo.lit) * Math.min(1, dt * (want ? 1.2 : 5));
  const fl = 0.82 + 0.1 * Math.sin(elapsed * 11.3) + 0.06 * Math.sin(elapsed * 27.1 + 1.3) + 0.04 * Math.sin(elapsed * 4.7);
  matCandle.emissiveIntensity = klo.lit * 0.6 * fl;
  if (klo.light) klo.light.intensity = klo.lit * 1.2 * fl;
}
// ---------- Regie der Kamerafahrt ----------
// Statt fester Kurven: Einstellungen nacheinander. Ist gerade eine Person oder ein Tier zu sehen, fährt die Kamera
// dorthin, umkreist sie langsam und folgt ihr; sonst die bisherigen Stationen (TOUR). Drehung, Neigung und Fahrt
// sind auf langsame Höchstgeschwindigkeiten begrenzt. Als Blickwinkel nimmt sie den nächstliegenden freien.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const director = { shot: null, station: 0, seen: new Map(), log: [], queue: [] };
let treeGrid = null;   // nahe Bäume (alle Voxel inkl. Nadeln) für die Sichtprüfung
/** sichtbare Motive: Bewohner draußen, Wild auf der Lichtung, gelandete Vögel, Eichhörnchen */
function subjects() {
  const out = [];
  const add = (key, kind, obj, pos, r) => { if (Math.hypot(pos[0], pos[2]) < 92) { const o = { key, kind, obj, pos, r }; out.push(o); return o; } };
  residents.list.forEach((q, i) => {
    if (q.where === 'out' && q.vis > 0.5 && Math.hypot(q.x, q.z) < 88) add('bewohner' + i, 'bewohner', q, [q.x, q.y + 1.0, q.z], 7.5);
    else if (q.where === 'hut' && !state.walk) { const o = add('bewohner' + i, 'bewohner', q, [q.x, q.y + 0.6, q.z], 6.5); if (o) o.in = q.attic ? 1 : 2; }
  });
  for (const H of wildlife.herds) H.deer.forEach((a, i) => { if (a.alive !== false) add(`${H.kind}${i}@${wildlife.herds.indexOf(H)}`, H.kind, a, [a.x, a.root.position.y + 0.8, a.z], 10); });
  for (const [k, a] of [['fuchs', wildlife.fox], ['wolf', wildlife.wolf], ['hase', wildlife.hare]]) if (a && a.root && a.alive !== false) add(k, k, a, [a.x, a.root.position.y + 0.4, a.z], 8);
  for (const G of wildlife.small) {
    if (G.kind === 'vogel') { const m = G.list.find((q) => q.s === 'ground'); if (m) add('vogel', 'vogel', m, [m.x, m.y + 0.2, m.z], 5); }
    if (G.kind === 'eichhorn') { const m = G.list[0]; if (m && m.s !== 'gone') add('eichhorn', 'eichhorn', m, [m.x, m.y + 0.3, m.z], 6); }
  }
  return out;
}
/** Sichtlinie frei? Gitter (Hütte, Gelände, nahe Bäume samt Nadeln) und Instanzbäume (Stamm, Krone grob) */
function lineFree(a, b) {
  const d = a.distanceTo(b), n = Math.ceil(d / 0.3);
  for (let i = 2; i < n - 1; i++) {
    _c.lerpVectors(a, b, i / n);
    if (walker._solid(_c.x, _c.y, _c.z)) return false;
    if (treeGrid) { const g = treeGrid, ix = Math.floor((_c.x - g.ox) / g.size), iy = Math.floor((_c.y - g.oy) / g.sy), iz = Math.floor((_c.z - g.oz) / g.size);
      if (ix >= 0 && iy >= 0 && iz >= 0 && ix < g.nx && iy < g.ny && iz < g.nz && g.kind[ix + g.nx * iz + g.sxz * iy]) return false; }
    const L = walker.trunkCell?.get(Math.floor(_c.x / 4) * 4096 + Math.floor(_c.z / 4));
    if (L) for (const t of L) { const gy = t[3] - 18, crown = _c.y > gy + 5 ? 1.8 : 0; if (Math.hypot(_c.x - t[0], _c.z - t[1]) < t[2] + crown && _c.y < t[3]) return false; }
  }
  return true;
}
/** Kamera für Blickpunkt t, Abstand r, Neigung ph: Blickwinkel nahe am aktuellen, Sicht frei */
function freeAngle(t, r, ph) {
  const offs = [0]; for (let k = 1; k <= 9; k++) offs.push(k * 0.35, -k * 0.35);
  for (const [rr, pp] of [[r, ph], [r * 0.75, ph - 0.2], [r * 1.3, ph - 0.35]])
    for (const o of offs) {
      const th = orbit.theta + o;
      _b.set(t.x + rr * Math.sin(pp) * Math.sin(th), t.y + rr * Math.cos(pp), t.z + rr * Math.sin(pp) * Math.cos(th));
      if (_b.y < heightAt(_b.x, _b.z) + 1) continue;
      if (lineFree(t, _b)) return { th, r: rr, ph: pp };
    }
  return null;
}
function nextShot() {
  const now = performance.now() / 1000;
  const subs = subjects().filter((q) => now - (director.seen.get(q.key) ?? -1e9) > 40);
  // Tiere zuerst (seltener), dann Bewohner; jeweils zufällig
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // Bewohner drinnen (Dach ab) nur selten und nur, wenn draußen niemand zu sehen ist
  const outside = subs.filter((q) => q.kind === 'bewohner' && !q.in);
  const animals = subs.filter((q) => q.kind !== 'bewohner'), people = outside.length ? outside : Math.random() < 0.2 ? subs.filter((q) => q.in) : [];
  for (const q of [...(animals.length ? [pick(animals)] : []), ...(people.length ? [pick(people)] : [])]) {
    _a.set(...q.pos);
    // drinnen: von schräg oben durch das abgenommene Dach
    const ang = q.in ? { th: orbit.theta, r: q.r, ph: 0.75 } : freeAngle(_a, q.r, 1.2);
    if (!ang) continue;
    director.seen.set(q.key, now);
    director.log.push(`${state.hours.toFixed(1)} ${q.key}`); if (director.log.length > 20) director.log.shift();
    return { kind: q.kind, key: q.key, obj: q.obj, in: q.in || 0, get: () => (q.kind === 'bewohner' ? (q.obj.where === 'out' && !q.in ? [q.obj.x, q.obj.y + 1.0, q.obj.z]
        : q.in && q.obj.where === 'hut' && (q.obj.attic ? 1 : 2) === q.in ? [q.obj.x, q.obj.y + 0.6, q.obj.z] : null)
      : q.obj.s === 'gone' || q.obj.alive === false ? null : q.obj.root ? [q.obj.x, q.obj.root.position.y + (q.pos[1] - q.obj.root.position.y), q.obj.z] : [q.obj.x, q.obj.y + 0.2, q.obj.z]),
      th: ang.th, r: ang.r, ph: ang.ph, spin: (Math.random() < 0.5 ? -1 : 1) * 0.03, dur: 14 + Math.random() * 8, t: 0, lost: 0 };
  }
  // sonst die nächste Station der bisherigen Kamerafahrt
  const w = TOUR[director.station++ % TOUR.length];
  const gy = (x, z) => (Math.abs(x) < 5 && Math.abs(z) < 4 ? 0 : heightAt(x, z));
  const P = new THREE.Vector3(w.p[0], gy(w.p[0], w.p[2]) + w.p[1], w.p[2]), T = new THREE.Vector3(w.t[0], gy(w.t[0], w.t[2]) + w.t[1], w.t[2]);
  _v.copy(P).sub(T);
  const r = _v.length();
  director.log.push(`${state.hours.toFixed(1)} Station ${w.name}`); if (director.log.length > 20) director.log.shift();
  return { kind: 'station', key: w.name, in: w.in === true ? 2 : w.in || 0, tgt: [T.x, T.y, T.z], get() { return this.tgt; },
    th: Math.atan2(_v.x, _v.z), r, ph: Math.acos(clamp(_v.y / r, -1, 1)), spin: w.in ? 0 : 0.015, dur: w.in ? 12 : 9, t: 0, lost: 0 };
}
function directorUpdate(dt) {
  let S = director.shot;
  // Einstellung beenden: Zeit um (erst nach der Anfahrt gezählt), Motiv weg oder dauerhaft verdeckt
  if (S) {
    const p = S.get();
    if (!p) S.lost += 3;
    else {
      orbit.goalTarget.set(...p);
      const arrived = orbit.target.distanceTo(orbit.goalTarget) < 1.5;
      if (arrived) S.t += dt;
      S.th += S.spin * dt;
      if (S.kind !== 'station' && !S.in && (S.chk = (S.chk || 0) - dt) <= 0) {       // ab und zu Sicht prüfen, ggf. Blickwinkel wechseln
        S.chk = 1;
        _b.set(orbit.target.x + orbit.r * Math.sin(orbit.phi) * Math.sin(orbit.theta), orbit.target.y + orbit.r * Math.cos(orbit.phi), orbit.target.z + orbit.r * Math.sin(orbit.phi) * Math.cos(orbit.theta));
        if (!lineFree(orbit.target, _b)) { S.lost += 1; const a = freeAngle(orbit.goalTarget, S.r, S.ph); if (a) Object.assign(S, { th: a.th, r: a.r, ph: a.ph }); }
        else S.lost = Math.max(0, S.lost - 1);
      }
    }
    if (S.t > S.dur || S.lost > 4) { S.onEnd?.(); S = null; }
  }
  if (!S) { S = director.shot = director.queue.length ? director.queue.shift() : nextShot(); orbit.goalTarget.set(...(S.get() || S.keep || [orbit.target.x, orbit.target.y, orbit.target.z])); }
  // weite Wege: etwas höher und weiter weg fahren (über Hindernisse, ruhiger Überblick)
  const travel = smoothstep(4, 14, orbit.target.distanceTo(orbit.goalTarget));
  let th = S.th;
  while (th - orbit.theta > Math.PI) th -= Math.PI * 2;
  while (th - orbit.theta < -Math.PI) th += Math.PI * 2;
  Object.assign(orbit, { gTheta: th, gPhi: lerp(S.ph, Math.min(S.ph, 0.95), travel), gR: lerp(S.r, Math.max(S.r, 14), travel) });
  state.tourCut = S.in ? 1 - smoothstep(0.5, 3, orbit.target.distanceTo(orbit.goalTarget)) : 0;
  state.tourLevel = S.in || 0;
}
window.__director = director;

// ---------- Einstieg: ein Vogel landet auf dem Boden (Großaufnahme), dann Blick auf die ganze Hütte, erst danach Bewohner ----------
const opening = { bird: null, pose: null };
function openingStart() {
  if (!wildlife.spawn('vogel')) return false;
  const G = wildlife.small[wildlife.small.length - 1];
  G.stay = 60;                                                // lange genug sitzen bleiben
  const m = G.list[0];
  // Landeplatz auf dem Fahrweg vor der Hütte (dort wächst nichts, was der nahen Kamera im Weg stünde)
  const L = [5.2 + Math.random() * 2, 0, 7.1 + (Math.random() - 0.5) * 0.4];
  opening.bird = m;
  wildlife.calmCam = true;                                    // die Großaufnahme verscheucht ihn nicht
  // schon gelandet: sitzt von Anfang an am Boden (die anderen des Trupps fliegen noch dazu)
  Object.assign(m, { s: 'ground', delay: 0, u: 1, x: L[0], y: wildlife._env().top(L[0], L[2], 0.95), z: L[2], nextHop: 1.5 });
  m.root.visible = true; m.flapWings('fold');
  // Kamera weiter oben auf dem Weg (Osten), Blick den Weg entlang zur Hütte
  const th = Math.PI / 2 + 0.25;
  opening.pose = { t: [L[0], m.y + 0.1, L[2]], r: 1.0, th, ph: 1.36 };
  const P = opening.pose;
  orbit.target.set(...P.t); orbit.goalTarget.copy(orbit.target);
  Object.assign(orbit, { r: P.r, gR: P.r, theta: th, gTheta: th, phi: P.ph, gPhi: P.ph });
  openingShots();
  return true;
}
function openingShots() {
  const m = opening.bird, P = opening.pose;
  const birdPos = () => (m.s === 'gone' || m.s === 'out' ? null : [m.x, m.y + 0.12, m.z]);
  director.queue.push(
    { kind: 'vogel', key: 'vogel', obj: m, get: birdPos, th: P.th, r: P.r, ph: P.ph, spin: 0.01, dur: 10, t: 0, lost: 0, keep: P.t, low: true, onEnd: () => { wildlife.calmCam = false; } },
    { kind: 'station', key: 'Hütte ganz', tgt: [0, 1.8, 0.5], get() { return this.tgt; }, th: P.th, r: 23, ph: 1.18, spin: 0.012, dur: 14, t: 0, lost: 0, rRate: 3,
      onEnd: () => { state.quietUntil = Math.min(state.quietUntil ?? Infinity, elapsed + 4); } });
  director.shot = null;
}

function updateCamera(dt, elapsed) {
  const idle = performance.now() - orbit.lastInput > 10000;
  if (state.intro >= 0 && !idle) state.intro = -1;          // Nutzer greift ein: Anflug beenden
  state.tourCut = 0; state.tourLevel = 0;
  const auto = state.tour && idle && tourCurves;
  if (auto && state.intro >= 0) {                            // Anflug: von weit oben in die erste Station hineinzoomen (ohne Drehung)
    if (!state.building) state.intro += dt;
    const t = Math.min(1, state.intro / INTRO_SEC), e = t * t * (3 - 2 * t);
    const O = opening.bird && opening.pose;
    let r, th, ph;
    if (O) { ({ r, th, ph } = O); orbit.goalTarget.set(...O.t); }
    else {
      const pose = tourPose(0);
      _v.copy(pose.p).sub(pose.t);
      r = _v.length(); th = Math.atan2(_v.x, _v.z); ph = Math.acos(clamp(_v.y / r, -1, 1));
      orbit.goalTarget.copy(pose.t);
    }
    Object.assign(orbit, { gTheta: th, gPhi: lerp(INTRO_PHI, ph, e), gR: INTRO_R * Math.pow(r / INTRO_R, e) });
    if (t >= 1) { state.intro = -1; director.station = 1; director.shot = null; if (O) openingShots(); }
  } else if (auto && !state.building) directorUpdate(dt);
  if (auto && state.intro < 0) {
    // Regie: weich und mit Höchstgeschwindigkeit (keine schnellen Schwenks)
    const ks = 1 - Math.exp(-dt * 0.6);
    orbit.theta += clamp((orbit.gTheta - orbit.theta) * ks, -0.1 * dt, 0.1 * dt);
    orbit.phi += clamp((orbit.gPhi - orbit.phi) * ks, -0.06 * dt, 0.06 * dt);
    const rRate = director.shot?.rRate || 1;
    orbit.r += clamp((orbit.gR - orbit.r) * (director.shot?.rRate ? 1 - Math.exp(-dt * 0.9) : ks), -rRate * dt, rRate * dt);
    _a.copy(orbit.goalTarget).sub(orbit.target);
    // zwischen Orten langsam (1,2 m/s); ist die Kamera schon beim Motiv, darf sie ihm folgen (Bewohner gehen 1,25 m/s)
    const d = _a.length(), follow = director.shot && director.shot.kind !== 'station' && d < 6;
    const step = Math.min(d * (follow ? 1 - Math.exp(-dt * 1.5) : ks), (follow ? 2.5 : 1.2) * dt);
    if (d > 1e-4) orbit.target.addScaledVector(_a, step / d);
  } else {
    const k = 1 - Math.exp(-dt * 6);
    orbit.theta += (orbit.gTheta - orbit.theta) * k;
    orbit.phi += (orbit.gPhi - orbit.phi) * k;
    orbit.r += (orbit.gR - orbit.r) * k;
    orbit.target.lerp(orbit.goalTarget, k);
  }
  const sp = Math.sin(orbit.phi);
  camera.position.set(
    orbit.target.x + orbit.r * sp * Math.sin(orbit.theta),
    orbit.target.y + orbit.r * Math.cos(orbit.phi),
    orbit.target.z + orbit.r * sp * Math.cos(orbit.theta));
  const gmin = heightAt(camera.position.x, camera.position.z) + (director.shot?.low && state.tour ? 0.3 : 1.0);
  if (camera.position.y < gmin) camera.position.y = gmin;
  camera.lookAt(orbit.target);
  // Dach abnehmen: per Knopf oder an den Innen-Stationen der Kamerafahrt
  // zweistufig: 1 = Dach weg (Dachboden sichtbar), 2 = auch der Dachboden weg
  const lvl = state.tourLevel || 0, want = Math.max(state.inside >= 1 ? 1 : 0, lvl >= 1 ? state.tourCut : 0);
  const want2 = Math.max(state.inside >= 2 ? 1 : 0, lvl >= 2 ? state.tourCut : 0);
  state.cut += (want - state.cut) * Math.min(1, dt * 3);
  state.cut2 += (want2 - state.cut2) * Math.min(1, dt * 3);
  if (roofGroup) roofGroup.visible = state.cut < 0.5;
  if (atticGroup) atticGroup.visible = state.cut2 < 0.5;
}

// ---------- Zustand ----------
const state = {
  hours: 15.6, season: 'winter', paused: false, dayLen: 720, tour: false,
  glow: 0, glowOG: 0, building: false, intro: -1, sound: true, firePos: [0, 0, 0],
  inside: 0, cut: 0, cut2: 0, tourT: 0, walk: false,
};
const sound = new Soundscape();
const HUT_CENTER = new THREE.Vector3(0, 1.5, 0);
const qs = new URLSearchParams(location.search);
if (qs.has('t')) state.hours = parseFloat(qs.get('t'));
// Mondalter: echtes Datum beim Öffnen, danach mit den Szenentagen weiter; ?mond=0..29.5 setzt es (Tage seit Neumond)
state.moonAge = qs.has('mond') ? ((parseFloat(qs.get('mond')) % 29.53) + 29.53) % 29.53 : moonAgeAt();
if (qs.get('season') === 'summer') state.season = 'summer';
if (qs.has('pause')) state.paused = true;
// Kamerafahrt nur auf Wunsch (Knopf oder ?tour); dann beginnt die Szene mit der Großaufnahme eines Vogels am Boden
if (qs.has('tour')) state.tour = true;
if (state.tour && !qs.has('view') && !qs.has('nointro')) state.opening = true;
// Screenshots/Doku: ?hideui, ?inside, ?target=x,y,z
if (qs.has('hideui')) document.body.classList.add('hideui');
if (qs.has('inside')) state.inside = qs.get('inside') === '1' ? 1 : 2;
if (qs.has('target')) { const [x, y, z] = qs.get('target').split(',').map(Number); orbit.target.set(x, y, z); orbit.goalTarget.set(x, y, z); }
if (qs.has('view')) {
  const [th, ph, r] = qs.get('view').split(',').map(Number);
  Object.assign(orbit, { theta: th, gTheta: th, phi: ph, gPhi: ph, r, gR: r });
}

// ---------- Welt aufbauen ----------
let worldGroup = null, fx = null, roofGroup = null, atticGroup = null, hmTex = null, puffSites = [], plantStats = null;
const loading = document.getElementById('loading');
const loadMsg = document.getElementById('loadmsg');
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

function addGeo(group, res, { cast = true, receive = true, mat = matOpaque, glass = matGlass } = {}) {
  if (res.opaque) { const m = new THREE.Mesh(res.opaque, mat); m.castShadow = cast; m.receiveShadow = receive; group.add(m); }
  if (res.glass) { const m = new THREE.Mesh(res.glass, glass); m.receiveShadow = receive; group.add(m); }
  if (res.water) { const m = new THREE.Mesh(res.water, matWater); m.receiveShadow = true; group.add(m); }
}

// ---------- Türen: als eigenes Teil drehbar (Bewohner öffnen sie) ----------
// Die Voxel des Türblatts werden zum Meshen aus dem Gitter gelöst und danach zurückgelegt: Kollision und Schnee
// rechnen weiter mit geschlossener Tür.
// Türen: open() kurz aufhalten (Bewohner gehen durch); stay: bleibt offen (Schopf tagsüber), bis stay wieder false ist
const doors = { list: [], open(name, secs = 2.6) { const d = this.list.find((q) => q.name === name); if (d) d.hold = Math.max(d.hold, secs); },
  set(name, on) { const d = this.list.find((q) => q.name === name); if (d) d.stay = on; }, isOpen(name) { const d = this.list.find((q) => q.name === name); return !!d && d.t > 0.5; } };
function doorPart(grid, { box: [x0, x1, y0, y1, z0, z1], hinge, open }, name, group) {
  const d = new VoxelGrid({ nx: x1 - x0 + 1, ny: y1 - y0 + 1, nz: z1 - z0 + 1, size: grid.size, sy: grid.sy,
    ox: grid.ox + x0 * grid.size, oy: grid.oy + y0 * grid.sy, oz: grid.oz + z0 * grid.size });
  const saved = [];
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const i = grid.idx(x, y, z);
    if (!grid.kind[i]) continue;
    d.set(x - x0, y - y0, z - z0, grid.kind[i], grid.col[i]);
    saved.push([i, grid.kind[i]]); grid.kind[i] = 0;
  }
  const pivot = new THREE.Group();
  pivot.position.set(hinge[0], 0, hinge[1]);
  addGeo(pivot, meshGrid(d, { offset: [-hinge[0], 0, -hinge[1]] }));
  group.add(pivot);
  const entry = { name, pivot, max: open, t: 0, hold: 0, stay: false, pos: [hinge[0], d.oy + 1, hinge[1]] };
  doors.list.push(entry);
  const restore = () => { for (const [i, k] of saved) grid.kind[i] = k; };
  // Kollision folgt dem Zustand (nur wo gewünscht): offen → Flügel aus dem Gitter, zu → wieder hinein
  entry.solid = (closed) => { for (const [i, k] of saved) grid.kind[i] = closed ? k : 0; };
  return { restore, entry };
}
function updateDoors(dt) {
  for (const d of doors.list) {
    d.hold -= dt;
    const goal = d.hold > 0 || d.stay ? 1 : 0, was = d.t, span = Math.abs(d.max);
    if (goal > 0 && was < 0.02 && sound.active) placeSound('door', undefined, ...d.pos);          // knarrt beim Aufgehen
    d.t += clamp(goal - d.t, -dt * 2.2 / span, dt * 1.6 / span);
    if (goal === 0 && was > 0.02 && d.t <= 0.02) { d.t = 0; placeSound('doorclose', undefined, ...d.pos); }   // fällt zu
    d.pivot.rotation.y = d.t * d.max;
    if (d.solid && (d.t > 0.5) !== d.wasOpen) { d.wasOpen = d.t > 0.5; d.solid(!d.wasOpen); }
  }
}
window.__doors = doors;
const woodpile = { take: () => 0, add: () => 0, left: () => 1 };
window.__woodpile = woodpile;

async function build(season) {
  state.building = true;
  loading.classList.add('show');
  const t0 = performance.now();
  const step = async (msg) => { loadMsg.textContent = msg; await frame(); };
  const group = new THREE.Group();

  await step('Karlshütte zimmern …');
  const hut = buildHut(season);
  doors.list = [];
  const hutDoor = doorPart(hut.grid, hut.door, 'hut', group);
  addGeo(group, meshGrid(hut.grid, { occluders: [hut.roof, hut.attic] }));
  hutDoor.restore(); hutDoor.entry.solid = null;
  roofGroup = new THREE.Group();
  addGeo(roofGroup, meshGrid(hut.roof, { occluders: [hut.attic] }), { glass: matGlassOG });     // Dachboden: obere Giebelfenster mit eigenem Licht
  group.add(roofGroup);
  atticGroup = new THREE.Group();
  addGeo(atticGroup, meshGrid(hut.attic));
  group.add(atticGroup);

  await step('Gelände, Bach und Forstweg anlegen …');
  const sites = treeSites();
  window.__sites = sites; window.__h = (x, z) => heightAt(x, z);
  const world = buildWorld(season, sites);
  const outb = [buildShed(season, SHED.c, world.groundAt), buildKlo(season, KLO.c, world.groundAt)];
  let shedBody = null;
  for (const b of outb) {
    const name = b.candle ? 'klo' : 'shed';
    const dp = b.door ? doorPart(b.grid, b.door, name, group) : null;
    const body = new THREE.Group(); group.add(body);
    addGeo(body, meshGrid(b.grid, { occluders: [b.roof] }), { glass: b.candle ? matCandle : matGlass });
    if (dp) dp.restore();
    if (name === 'shed') { shedBody = body; dp.entry.solid = dp.entry.solid; dp.entry.wasOpen = false; }
    else if (dp) dp.entry.solid = null;
    addGeo(roofGroup, meshGrid(b.roof));
  }
  // Brennholzstapel im Schopf: nimmt beim Holzholen ab, wächst beim Hacken wieder (neu meshen, Tür dabei kurz herausnehmen)
  {
    const sh = outb[0], pile = sh.pile, sd = doors.list.find((d) => d.name === 'shed');
    let n = pile.length;                                   // so viele Voxel liegen noch
    const minN = Math.floor(pile.length * 0.12);
    const remesh = () => {
      for (const c of [...shedBody.children]) { shedBody.remove(c); c.geometry?.dispose(); }
      const closed = sd.t <= 0.5; if (closed) sd.solid(false);       // Flügel ist eigenes Teil
      addGeo(shedBody, meshGrid(sh.grid, { occluders: [sh.roof] }), { glass: matGlass });
      if (closed) sd.solid(true);
    };
    woodpile.take = (k = 260) => { const m = Math.max(minN, n - k); for (let i = n - 1; i >= m; i--) sh.grid.kind[pile[pile.length - 1 - i][0]] = 0; n = m; remesh(); return n; };
    woodpile.add = (k = 320) => { const m = Math.min(pile.length, n + k); for (let i = n; i < m; i++) { const [gi, c] = pile[pile.length - 1 - i]; sh.grid.kind[gi] = K.WOOD; sh.grid.col[gi] = c; } n = m; remesh(); return n; };
    woodpile.left = () => n / pile.length;
  }
  // Schneedecke mit echter Höhe (nur Winter)
  if (season === 'winter') {
    await step('Schneedecke vorbereiten …');
    const solids = [{ grid: hut.grid, roof: false }, { grid: hut.roof, roof: true, heated: true }];
    for (const b of outb) solids.push({ grid: b.grid, roof: false }, { grid: b.roof, roof: true });
    group.add(snowpack.build({ world: world.grid, trees: world.trees, solids, paths: FOOTPATHS, noSnow: world.bedMask, cover: world.cover }));
    snowpack.setHeatSource(world.firePit[0], world.firePit[2], 2.5);
  } else if (snowpack.mesh) { snowpack.mesh.geometry.dispose(); snowpack.mesh = null; }
  // Innenräume ohne Raureif: Hütte (Dielen bis Decke, innerhalb der Wände), Schopf, Klo
  [[-3.25, 0.2, -2.0, 3.25, 2.63, 2.0], ...outb.map((b) => b.inner)].forEach((r, k) => {
    WX.uWxInMin.value[k].set(r[0] - 0.01, r[1], r[2] - 0.01); WX.uWxInMax.value[k].set(r[3] + 0.01, r[4], r[5] + 0.01);
  });
  // Bach mit veränderlichem Pegel, Pfützen; Eiszapfen an den Traufen; Wild
  group.add(hydro.build(world.water, world.grid.size));
  icicles.build([
    { roof: hut.roof, body: hut.grid, heated: true, maxLen: 0.6 },
    ...outb.map((b) => ({ roof: b.roof, body: b.grid, heated: false, maxLen: 0.32 })),
  ], world.groundAt, season === 'winter');
  wildlife.setWorld({ groundAt: world.groundAt, stamp: (x, z, k) => snowpack.stamp(x, z, k), snowAt: (x, z, k) => snowpack.surfaceAt(x, z, k), crust: () => (season === 'winter' ? snowpack.crustVis : 0), season, bases: world.bases,
    treeSolid: (x, y, z) => { const t = world.trees; return t.get(t.vx(x), t.vy(y), t.vz(z)) === K.WOOD; } });
  console.info('[karlshuette] Vegetation', world.veg, 'Wasserfelder', world.water.length / 7, 'Eiszapfen', icicles.list.length);
  await step('Voxel verbinden …');
  addGeo(group, meshGrid(world.grid, { occluders: [world.trees] }));
  treeGrid = world.trees;
  // nahe Bäume: im groben Gitter (Kollision, Schnee, Sicht) bleiben sie, dargestellt werden sie fein (12,5 cm).
  // Für das Meshen des groben Gitters (dann nur Gestrüpp) ihre Voxel samt aufliegendem Schnee kurz herausnehmen.
  const tgk = world.trees.kind, hidden = [];
  for (const i of world.nearIdx) {
    if (tgk[i]) { hidden.push(i, tgk[i]); tgk[i] = 0; }
    const up = i + world.trees.sxz;
    if (tgk[up] === K.SNOW) { hidden.push(up, K.SNOW); tgk[up] = 0; }
  }
  // nahe Bäume: jedem Eckpunkt den Fußpunkt des nächsten Baums mitgeben (für die Windbiegung)
  {
    const res = meshGrid(world.trees);
    if (res.opaque) {
      const pos = res.opaque.attributes.position.array, n = pos.length / 3, base = new Float32Array(n);
      const cell = new Map();
      for (const b of world.bases) { const k = Math.floor(b[0] / 4) * 4096 + Math.floor(b[1] / 4); (cell.get(k) || cell.set(k, []).get(k)).push(b); }
      for (let v = 0; v < n; v++) {
        const x = pos[v * 3], z = pos[v * 3 + 2];
        let best = null, bd = 1e9;
        for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
          const list = cell.get((Math.floor(x / 4) + a) * 4096 + Math.floor(z / 4) + c);
          if (list) for (const b of list) { const d = (b[0] - x) ** 2 + (b[1] - z) ** 2; if (d < bd) { bd = d; best = b; } }
        }
        base[v] = best ? best[2] : pos[v * 3 + 1] - 1;
      }
      res.opaque.setAttribute('aBase', new THREE.BufferAttribute(base, 1));
      addGeo(group, res, { mat: matTreeNear });
    }
  }
  for (let k = 0; k < hidden.length; k += 2) tgk[hidden[k]] = hidden[k + 1];
  await step('Bäume bei der Hütte fein schnitzen …');
  let fineTris = 0;
  for (const t of world.fineTrees) {
    const res = meshGrid(buildFineTree(t, season));
    if (!res.opaque) continue;
    res.opaque.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(res.opaque.attributes.position.count).fill(t.baseY), 1));
    fineTris += res.opaque.index.count / 3;
    addGeo(group, res, { mat: matTreeNear });
  }
  state.fineTrees = { n: world.fineTrees.length, tris: fineTris };
  // Unterholz im 12,5-cm-Raster: je Art und Variante ein InstancedMesh (Standorte aus world.plants)
  {
    const P = world.plants, cnt = PLANT_KINDS.map(() => new Array(PLANT_VARIANTS).fill(0));
    const varOf = (i) => Math.floor(P[i + 5] * PLANT_VARIANTS) % PLANT_VARIANTS;
    for (let i = 0; i < P.length; i += 6) cnt[P[i]][varOf(i)]++;
    const meshes = PLANT_KINDS.map((kind, k) => cnt[k].map((n, v) => {
      if (!n) return null;
      const geo = meshGrid(plantVariant(kind, v, season)).opaque;
      if (!geo) return null;
      const im = new THREE.InstancedMesh(geo, matPlant, n);
      im.castShadow = PLANT_SHADOW[kind]; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
      group.add(im);
      return im;
    }));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
    for (let i = 0; i < P.length; i += 6) {
      const im = meshes[P[i]][varOf(i)];
      if (!im) continue;
      q.setFromAxisAngle(up, P[i + 4] * Math.PI / 2);
      m4.compose(new THREE.Vector3(P[i + 1], P[i + 2] - 0.02, P[i + 3]), q, one);
      im.setMatrixAt(im.count, m4);
      const tint = 0.9 + ((P[i + 5] * 7919) % 1) * 0.2;                 // leicht unterschiedliche Helligkeit
      im.setColorAt(im.count, col.setRGB(tint, tint, tint));
      im.count++;
    }
    plantStats = { plants: P.length / 6, meshes: meshes.flat().filter(Boolean).length };
  }
  const tWorld = performance.now();

  await step('Fernwald pflanzen …');
  const far = buildFar(season);
  addGeo(group, meshGrid(far.grid), { cast: false, receive: true });
  // Ring mit 50-cm-Voxeln zwischen Detailwelt und Fernbereich
  const mid = buildMid(season);
  addGeo(group, meshGrid(mid.grid), { cast: false, receive: true });

  heightAt = (x, z) => (inInner(x, z, 0.5) ? world.groundAt(x, z) : mid.inside(x, z) ? mid.heightAt(x, z) : far.heightAt(x, z));

  // Höhenkarte für Schnee/Regen (1,5 m Raster, ±90 m)
  {
    const N = 120, hm = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hm[j * N + i] = heightAt(-90 + (i + 0.5) * 1.5, -90 + (j + 0.5) * 1.5);
    if (hmTex) hmTex.dispose();
    hmTex = new THREE.DataTexture(hm, N, N, THREE.RedFormat, THREE.FloatType);
    hmTex.magFilter = hmTex.minFilter = THREE.LinearFilter; hmTex.needsUpdate = true;
  }

  await step('Horizont auffalten …');
  addGeo(group, meshGrid(buildHorizon(season).grid), { cast: false, receive: false });

  // Baumvarianten per Instancing; Detailstufe nach Entfernung zur Kamera (alle 0,5 s neu verteilt, siehe updateTreeLod)
  await step('Fichten wachsen lassen …');
  const nearSet = new Set(world.near);
  const inst = sites.filter((s) => !nearSet.has(s) && !(s.d < NEAR_TREE_R && inInner(s.x, s.z, 4)));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const perVar = Array.from({ length: TREE_VARIANTS }, () => 0);
  for (const s of inst) {
    const sc = s.young ? 0.35 + s.s * 0.2 : 0.72 + s.s * 0.5;
    q.setFromAxisAngle(up, s.rot * Math.PI / 2);
    m4.compose(new THREE.Vector3(s.x, heightAt(s.x, s.z) - 0.1, s.z), q, new THREE.Vector3(sc, sc, sc));
    s.mat = Float32Array.from(m4.elements); s.lod = -1; s.y = heightAt(s.x, s.z) + 8;
    perVar[s.vi]++;
  }
  const varH = [];
  const lodMeshes = TREE_LODS.map((L) => perVar.map((n, v) => {
    if (!n) return null;
    const tv = treeVariant(v, L.voxel, season); varH[v] ??= tv.height;
    const im = new THREE.InstancedMesh(meshGrid(tv.grid).opaque, matTreeInst, n);
    im.count = 0; im.castShadow = L.cast; im.receiveShadow = true; im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(im);
    return im;
  }));
  treeLod = { inst, meshes: lodMeshes, t: -1 };
  updateTreeLod(camera.position, true);
  const treeCount = inst.length;
  // Vögel: Reviere im ganzen Wald; Singwarte auf der Baumspitze (nahe Bäume: im Voxelgitter gesucht)
  {
    const t = world.trees;
    const topOf = (s) => {
      if (!s.mat) {                                        // Baum im Detailgitter
        const g0 = heightAt(s.x, s.z);
        for (let y = g0 + 30; y > g0 + 1; y -= t.sy) if (t.get(t.vx(s.x), t.vy(y), t.vz(s.z))) return t.wy(t.vy(y) + 1);
        return g0 + 10 + s.s * 9;
      }
      const sc = s.young ? 0.35 + s.s * 0.2 : 0.72 + s.s * 0.5;
      return heightAt(s.x, s.z) - 0.1 + (varH[s.vi] ?? 18) * sc;
    };
    birds.setWorld({ sites, season, topOf, trunkR: (s) => (s.young ? 0.12 : 0.22 + 0.15 * s.s), groundAt: heightAt });
    // Revierwild im ganzen Wald (Lichtungsbesuche übernimmt wildlife.js)
    forest.setWorld({ sites, season, groundAt: (x, z) => heightAt(x, z), stamp: (x, z, k) => snowpack.stamp(x, z, k),
      snowAt: (x, z, k) => (inInner(x, z, 1) ? snowpack.surfaceAt(x, z, k) : -Infinity), crust: () => (season === 'winter' ? snowpack.crustVis : 0) });
  }

  // Zu-Fuß-Modus: Kollision mit den Voxelgittern; Stämme der Instanz-Bäume als Zylinder
  {
    const SOLID = new Set([K.SOLID, K.GROUND, K.ROOF, K.GLASS, K.WOOD, K.ICE]);
    const grids = [{ grid: world.grid, solid: SOLID }, { grid: world.trees, solid: new Set([K.WOOD]) },
      { grid: hut.grid, solid: SOLID }, { grid: hut.roof, solid: SOLID }, { grid: hut.attic, solid: SOLID }];
    for (const b of outb) grids.push({ grid: b.grid, solid: SOLID }, { grid: b.roof, solid: SOLID });
    grids.push({ grid: mid.grid, solid: SOLID });
    const trunks = sites.filter((s) => !nearSet.has(s) && inMid(s.x, s.z, -2))
      .map((s) => [s.x, s.z, s.young ? 0.12 : 0.22 + 0.15 * s.s, heightAt(s.x, s.z) + (s.young ? 4 : 18)]);
    walker.setWorld({
      grids, trunks,
      snowTop: (x, z) => (snowpack.mesh ? snowpack.topAt(x, z) : -Infinity),
      stamp: (x, z) => { if (snowpack.mesh) snowpack.stamp(x, z, 0.3); },
      bounds: (x, z) => inMid(x, z, 1.5),
      spawn: { x: 1.2, z: 9.5, yaw: 0 },
    });
  }

  puffSites = sites.filter((s) => !s.young && s.d < 60 && (s.sp === 'spruce' || s.sp === 'fir')).map((s) => [s.x, heightAt(s.x, s.z), s.z, 10 + s.s * 9]);

  // Alte Welt entsorgen
  if (worldGroup) {
    scene.remove(worldGroup);
    worldGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  worldGroup = group;
  scene.add(group);

  // Effekte und Lichter
  if (!fx) {
    fx = {
      smoke: new Smoke(scene, hut.anchors.chimney),
      fire: new Fire(scene, world.firePit),
      snow: new Flakes(scene),
      drift: new Flakes(scene, { count: 6000, H: 1.6, R: 26, size: 40, alpha: 0.55, fall: 0.25, seed: 31 }),
      rain: new Rain(scene),
      puffs: new TreePuffs(scene),
      flies: new Fireflies(scene),
      // Fensterlicht als Lichtkegel schräg nach unten ins Freie (Punktlichter werfen keine Schatten und
      // würden sonst durch den Dachüberstand die Stufen des Voxeldachs anstrahlen)
      windows: hut.anchors.windowLights.map((p) => {
        const l = new THREE.SpotLight(0xffa04a, 0, 9, 0.75, 0.6, 1.6);
        const out = Math.abs(p[0]) / 4.25 > Math.abs(p[2]) / 3 ? new THREE.Vector3(Math.sign(p[0]), 0, 0) : new THREE.Vector3(0, 0, Math.sign(p[2]));   // senkrecht aus der Wand
        l.position.set(p[0] - out.x * 0.15, p[1] + 0.1, p[2] - out.z * 0.15);
        l.target.position.set(p[0] + out.x * 3, p[1] - 1.6, p[2] + out.z * 3);
        scene.add(l, l.target); return l;
      }),
      inside: hut.anchors.inside.map((p, i) => {
        const l = new THREE.PointLight(i === 1 ? 0xff8a3a : 0xffc887, 0, i === 2 ? 3.6 : 2.6, 2);
        l.position.set(...p); scene.add(l); return l;
      }),
      lantern: (() => { const l = new THREE.PointLight(0xffb45e, 0, 4, 2); l.position.set(...hut.anchors.lantern); l.position.z += 0.25; scene.add(l); return l; })(),
      // Dachboden: Lampe unter dem First, Lichtkegel schräg nach unten aus den oberen Giebelfenstern
      attic: (() => { const l = new THREE.PointLight(0xffc887, 0, 4.2, 2); l.position.set(...hut.anchors.attic); scene.add(l); return l; })(),
      atticWin: hut.anchors.atticWindows.map((p) => {
        const l = new THREE.SpotLight(0xffa04a, 0, 8, 0.6, 0.6, 1.6), sx = Math.sign(p[0]);
        l.position.set(p[0] - sx * 0.2, p[1], p[2]); l.target.position.set(p[0] + sx * 3, p[1] - 2.6, p[2]);
        scene.add(l, l.target); return l;
      }),
      // Deckenluke: schmale Kegel nach unten (OG → EG) und nach oben (EG → OG), ohne Schatten nur im Lukenquerschnitt
      hatchDown: (() => { const a = hut.anchors.hatch, l = new THREE.SpotLight(0xffc887, 0, 4.5, 0.5, 0.7, 1.2);
        l.position.set(a[0], a[1] + 0.9, a[2]); l.target.position.set(a[0] - 0.2, 0, a[2] - 0.3); scene.add(l, l.target); return l; })(),
      hatchUp: (() => { const a = hut.anchors.hatch, l = new THREE.SpotLight(0xffc887, 0, 3.5, 0.5, 0.75, 1.4);
        l.position.set(a[0], a[1] - 0.7, a[2]); l.target.position.set(a[0], a[1] + 3, a[2]); scene.add(l, l.target); return l; })(),
    };
  }
  state.firePos = world.firePit;
  // Kerzenlicht als breiter Kegel nach oben: Wände und Dach innen, nicht der Schnee unter dem Häuschen (ohne Schatten)
  if (!klo.light) { klo.light = new THREE.SpotLight(0xff9440, 0, 1.8, 1.45, 0.6, 2); scene.add(klo.light, klo.light.target); }
  klo.light.position.set(...outb[1].candle);
  klo.light.target.position.set(outb[1].candle[0], outb[1].candle[1] + 1, outb[1].candle[2]);
  snowpack.autoWalks = false;          // Fußspuren machen die Bewohner
  residents.setWorld({ door: FOOTPATHS[0][0], paths: FOOTPATHS, shed: SHED.c, klo: KLO.c, fire: world.firePit, season,
    // Boden unter der Mitte, höchstens 0,8 m über dem Gelände (Bank, Schopfboden, Schnee). Würde ab der aktuellen
    // Höhe gesucht, stiegen die Figuren Bild für Bild über Tisch, Bank und Wand bis aufs Dach.
    floor: (x, z) => { const g = heightAt(x, z); return walker.floorAt(x, z, g + 0.8, g - 2.5, 0); }, ground: (x, z) => heightAt(x, z),
    openDoor: (name, secs) => { if (!state.walk) doors.open(name, secs); },
    shedDoor: (open) => doors.set('shed', open), wood: woodpile, logs: { x0: 24, x1: 32, z: 10.6 },          // im Zu-Fuß-Modus sieht man niemanden: Türen bleiben zu
    // für die Wegplanung gesperrt: fest in Knie- oder Brusthöhe (Hütte, Schopf, Tisch, Stämme), etwas Abstand
    blocked: (x, z) => { const g = heightAt(x, z); for (const [dx, dz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (walker._solid(x + dx, g + 0.55, z + dz) || walker._solid(x + dx, g + 1.3, z + dz)) return true; return false; },
    // Bänke an der Hütte (Hüttenvoxel 12,5 cm): Blickrichtung, Sitzplätze, Weg ab der Tür
    benches: [
      { face: [-1, 0], seats: [[-3.75, 0.5], [-3.75, -0.5]], path: [FOOTPATHS[0][0], [-3, 3.4], [-4.15, 2.5]] },        // Westgiebel (real OSO)
      { face: [1, 0], seats: [[3.81, -0.4], [3.81, -1.2]], path: [FOOTPATHS[0][0], [3, 3.4], [4.3, 2.4]] },             // Ostgiebel (real WNW)
      { face: [0, 1], seats: [[1.6, 2.56], [2.3, 2.56]], path: [FOOTPATHS[0][0], [1.2, 3.3]] },                          // vor der Tür (real NNO)
    ],
    stamp: (x, z, keep, tread) => { if (snowpack.mesh) snowpack.stamp(x, z, keep, tread); },
    // Schnee: Höhe abfragen, schaufeln (mit Haufen bzw. Wall), wegnehmen (Topf) – nur im Winter mit Schneedecke
    snow: { depth: (x, z, r) => (snowpack.mesh ? snowpack.depthAt(x, z, r) : 0), shovel: (...a) => (snowpack.mesh ? snowpack.shovel(...a) : 0), take: (...a) => (snowpack.mesh ? snowpack.take(...a) : 0), add: (...a) => (snowpack.mesh ? snowpack.addAt(...a) : 0) } });
  for (const f of [fx.snow, fx.drift, fx.rain]) f.setHeightmap(hmTex, [-90, -90], 180);
  buildTour();
  console.info(`[karlshuette] Welt gebaut (${season}) in ${(performance.now() - t0).toFixed(0)} ms, Detailwelt ${(tWorld - t0).toFixed(0)} ms, ${treeCount} Instanz-Bäume, ${world.near.length} Detail-Bäume, Unterholz ${plantStats.plants} Pflanzen in ${plantStats.meshes} Varianten`);
  state.season = season;
  loading.classList.remove('show');
  state.building = false;
  if (state.opening && !opening.bird) openingStart();
  window.__ready = true;
  if (qs.has('walk') && !state.walkDone) { state.walkDone = true; setWalk(true); }
  if (qs.get('wild') && !state.wildDone) { state.wildDone = true; for (const k of qs.get('wild').split(',')) wildlife.spawn(k); }
}

// ---------- Baum-Detailstufen nach Entfernung zur Kamera ----------
const TREE_LODS = [{ voxel: 0.5, maxD: 65, cast: true }, { voxel: 1, maxD: 140, cast: false }, { voxel: 2, maxD: 1e9, cast: false }];
let treeLod = null;
function updateTreeLod(cam, force = false) {
  if (!treeLod) return;
  const { inst, meshes } = treeLod, HYS = 4;
  const fovK = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(24));   // weites Sichtfeld: alles kleiner
  for (const row of meshes) for (const im of row) if (im) im.count = 0;
  const counts = { 0: 0, 1: 0, 2: 0 };
  for (const s of inst) {
    const d = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z) * fovK;
    let l = d < TREE_LODS[0].maxD ? 0 : d < TREE_LODS[1].maxD ? 1 : 2;
    // Spielraum an den Grenzen, damit Bäume nicht hin- und herspringen
    if (!force && s.lod >= 0 && l !== s.lod) {
      const edge = TREE_LODS[Math.min(l, s.lod)].maxD;
      if (Math.abs(d - edge) < HYS) l = s.lod;
    }
    s.lod = l; counts[l]++;
    const im = meshes[l][s.vi];
    im.instanceMatrix.array.set(s.mat, im.count * 16);
    im.count++;
  }
  for (const row of meshes) for (const im of row) if (im) im.instanceMatrix.needsUpdate = true;
  treeLod.counts = counts;
}

// ---------- Tageslauf ----------
const windFx = new THREE.Vector3(), _flashCol = new THREE.Color(0xdfe6ff), _grey = new THREE.Color();
function phaseName(h, alt) {
  if (alt < -6) return h > 12 ? 'Nacht' : h < 3 ? 'Nacht' : 'vor Tagesanbruch';
  if (alt < 0) return h < 12 ? 'Morgendämmerung' : 'Abenddämmerung';
  if (alt < 6) return h < 12 ? 'Sonnenaufgang' : 'Sonnenuntergang';
  if (h < 10) return 'Morgen';
  if (h < 11.5) return 'Vormittag';
  if (h < 13.5) return 'Mittag';
  return h < 17 ? 'Nachmittag' : 'Abend';
}
const fmt = (h) => { const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

const ui = {
  phase: document.getElementById('phase'), slider: document.getElementById('time'),
  play: document.getElementById('play'), wx: document.getElementById('wx'),
};
// Sonnenbogen statt Uhr: Sonnenhöhe über 24 h (x = Uhrzeit, y = Höhe), Horizont bei y = 32, Auf- und Untergang darunter
const sunArc = {
  sun: document.getElementById('saSun'), season: null,
  x: (h) => 4 + (h / 24) * 176,
  y: (alt) => 32 - alt * (alt > 0 ? 0.42 : 0.26),
  build(season) {
    if (this.season === season) return;
    this.season = season;
    const alt = (h) => celestial(h, season).sun.alt, pts = [];
    for (let i = 0; i <= 96; i++) pts.push(`${this.x(i / 4).toFixed(1)} ${this.y(alt(i / 4)).toFixed(1)}`);
    const d = 'M' + pts.join(' L');
    document.getElementById('saDayC').setAttribute('d', d);
    document.getElementById('saNightC').setAttribute('d', d);
    // Auf- und Untergang: Vorzeichenwechsel der Sonnenhöhe
    let rise = null, set = null, prev = alt(0) + 0.833;
    for (let h = 0.01; h <= 24; h += 0.01) { const a = alt(h) + 0.833; if (prev < 0 && a >= 0) rise = h; if (prev >= 0 && a < 0) set = h; prev = a; }   // oberer Sonnenrand mit Lichtbrechung
    for (const [id, h, sym] of [['saRise', rise, '↑'], ['saSet', set, '↓']]) {
      const t = document.getElementById(id);
      t.textContent = h === null ? '' : `${sym} ${fmt(h)}`;
      t.setAttribute('x', h === null ? -99 : Math.max(22, Math.min(162, this.x(h))).toFixed(1));
    }
  },
  update(h, alt) {
    this.sun.setAttribute('cx', this.x(h).toFixed(1));
    this.sun.setAttribute('cy', Math.max(3, Math.min(52, this.y(alt))).toFixed(1));
    this.sun.classList.toggle('below', alt < 0);
  },
};
// Lagerfeuer im Lauf des Abends: anzünden (klein, viel Rauch) → anwachsen → lodern (ab und zu nachgelegt)
// → herunterbrennen → Glut, die noch ca. 2,5 Szenenstunden nachglimmt
// Licht in Erdgeschoss und Dachboden, unabhängig voneinander. Je Tag neu gewürfelt: Schlafenszeit (OG kurz an,
// dann EG aus), Aufstehen (OG an, dann EG), abends ab und zu jemand oben. Gilt nur im Dunkeln (siehe loop).
const LP = { day: null, prevH: null };
function lightPlan(h, winter) {
  const jump = LP.prevH !== null && Math.min(Math.abs(h - LP.prevH), 24 - Math.abs(h - LP.prevH)) > 1.5;   // Zeitregler
  if (LP.day === null || jump || (LP.prevH < 12 && h >= 12)) {                    // neuer Tag ab Mittag (Abend und Nacht gehören zusammen)
    const r = (a, b) => a + Math.random() * (b - a), bed = r(22.1, 23.7) + (winter ? 0 : 0.4), wake = r(6.2, 7.4);
    const visits = [];
    for (let k = 0, n = Math.floor(r(0, 3)); k < n; k++) { const t = r(17.5, bed - 1); visits.push([t, t + r(0.2, 0.6)]); }
    LP.day = { bed, wake, visits };
  }
  LP.prevH = h;
  const D = LP.day, H = h < 12 ? h + 24 : h;               // Abend durchgehend bis in die Nacht zählen (Schlafenszeit kann nach Mitternacht liegen)
  const eg = (H >= 15.5 && H < D.bed) || (h >= D.wake + 0.15 && h < 9.5);
  const og = (H >= D.bed - 0.45 && H < D.bed + 0.35) || (h >= D.wake - 0.35 && h < D.wake + 0.25) || D.visits.some(([v0, v1]) => h >= v0 && h < v1);
  return { eg, og };
}
window.__lights = () => ({ plan: LP.day, eg: state.glow, og: state.glowOG });
const FIRE_WIN = { winter: [16.3, 22.5], summer: [20.5, 0.5] }, EMBER_H = 2.5;   // Sommer: Uhrzeit in MESZ
function fireLifeRaw(h, winter) {
  const [a, b] = FIRE_WIN[winter ? 'winter' : 'summer'];
  const L = (b - a + 24) % 24, t = (h - a + 24) % 24;
  if (t < L) {
    const u = t / L;
    let flame, phase;
    if (u < 0.1) { flame = lerp(0.1, 0.28, u / 0.1); phase = 'wird angezündet'; }
    else if (u < 0.32) { flame = lerp(0.28, 1, smoothstep(0, 1, (u - 0.1) / 0.22)); phase = 'brennt an'; }
    else if (u < 0.68) { flame = 1; phase = 'lodert'; }
    else { flame = lerp(1, 0.12, smoothstep(0, 1, (u - 0.68) / 0.32)); phase = 'brennt herunter'; }
    return { flame, ember: smoothstep(0.08, 0.45, u), smoke: u < 0.18 ? 5 * (1 - u / 0.18) : 0, phase };
  }
  if (t < L + EMBER_H) { const e = 1 - (t - L) / EMBER_H; return { flame: 0, ember: e * e * (3 - 2 * e), smoke: 0, phase: 'Glut' }; }
  return { flame: 0, ember: 0, smoke: 0, phase: '' };
}
// Wetter und Bewohner: bei Unwetter zu Beginn bleibt das Feuer aus; kommt Unwetter, brennt es schneller herunter
function fireLife(h, winter) {
  const f = fireLifeRaw(h, winter);
  if (residents.fireOff) return { flame: 0, ember: 0, smoke: 0, phase: '' };
  const d = state.fireDamp ?? 1;
  if (d < 1 && f.flame > 0) {
    const flame = f.flame * d;
    return { ...f, flame, smoke: f.smoke * d, phase: flame < 0.06 ? 'Glut' : f.phase === 'lodert' || f.phase === 'brennt an' ? 'brennt herunter' : f.phase };
  }
  return f;
}
window.__fireLife = fireLife;
function inRange(h, a, b) { return a <= b ? h >= a && h < b : h >= a || h < b; }

const clock = new THREE.Clock();
const _seaLit = new THREE.Color(), _seaShade = new THREE.Color(), _c2 = new THREE.Color();
let elapsed = 0, fpsAcc = 0, fpsN = 0;
window.__fps = 0;
// Bildschirmfoto in voller Auflösung direkt nach dem Rendern (für Vorher-nachher-Vergleiche): await __shot() -> PNG-Data-URL
const shotWait = [];
window.__shot = () => new Promise((res) => shotWait.push(res));
window.__rinfo = () => ({ ...renderer.info.render, ...renderer.info.memory });   // Dreiecke, Draw-Calls, Geometrien
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.1);
  elapsed += dt;
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 1) { window.__fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; }
  if (!state.paused && !state.building) { state.hours = (state.hours + dt * 24 / state.dayLen) % 24; state.moonAge = (state.moonAge + dt / state.dayLen) % 29.530589; }
  const h = state.hours;
  const winter = state.season === 'winter';

  if (state.walk) {
    walker.update(dt, elapsed);
    orbit.target.copy(walker.intro >= 0 ? camera.position : walker.pos); orbit.target.y += walker.intro >= 0 ? 0 : 1;
    orbit.goalTarget.copy(orbit.target);
    state.cut += (0 - state.cut) * Math.min(1, dt * 3); state.cut2 += (0 - state.cut2) * Math.min(1, dt * 3);
    if (roofGroup) roofGroup.visible = state.cut < 0.5;
    if (atticGroup) atticGroup.visible = state.cut2 < 0.5;
  } else updateCamera(dt, elapsed);
  if (treeLod && elapsed - treeLod.t > 0.5) { treeLod.t = elapsed; updateTreeLod(camera.position); }
  const W = weather.cur;
  Object.assign(sky.weather, { cloud: W.cloud, dark: W.dark, fog: W.fog, wind: W.wind, flash: weather.flash });
  const { sun, moon, at } = sky.update(h, state.season, dt, elapsed, camera.position, state.moonAge);
  const dh = state.paused || state.building ? 0 : dt * 24 / state.dayLen;          // vergangene Szenenstunden
  weather._hours = h;
  weather.update(state.building ? 0 : dt, state.season, sun.alt, dh);
  snowpack.sunDir = sun.alt > -1.6 ? sun.dir : moon.dir;
  snowpack.update(dt, dh, weather, winter, sun.alt, h, state.cut > 0.5);
  updateKlo(dt, sun.alt, elapsed);
  weather.snow = winter ? clamp(snowpack.meanCm / 18, 0, 1) : 0;   // Schnee auf Ästen und im Fernbereich
  // Schnee auf den Ästen: wächst bei Schneefall (Szenenzeit), Wind schüttelt ihn schnell ab (Echtzeit), Sonne/Tauwetter lassen ihn tauen
  {
    const fall = winter ? W.precip * (1 - weather.rainFrac) : 0, T = weather.temp;
    if (state.tsSeason !== state.season) { state.tsSeason = state.season; state.treeSnow = winter ? 0.85 : 0; }   // Winterwelt startet mit verschneiten Bäumen
    state.shake = winter ? smoothstep(3.5, 11, weather.speed) : 0;
    let ts = state.treeSnow + fall * 0.3 * dh                                   // ~3 h kräftiger Schneefall: voll
      - state.shake * 0.07 * dt * (0.3 + state.treeSnow)                          // Sturm: in ca. 15–30 s abgeschüttelt
      - ((T > 0 ? 0.25 * T : 0) + (T > -5 ? 0.12 * smoothstep(0, 25, sun.alt) * (1 - W.cloud) : 0) + W.precip * weather.rainFrac * 0.6) * dh;
    state.treeSnow = clamp(ts, 0, 1);
    weather.treeSnow = state.treeSnow;
  }
  hydro.update(dt, dh, weather, winter, snowpack.mesh ? snowpack.meltRate : 0);
  const heat = winter ? (inRange(h, 6.5, 10) || inRange(h, 15.5, 23.5) ? 1 : 0.35) : (inRange(h, 7, 9) ? 1 : 0);   // Ofen
  snowpack.roofHeat = winter ? heat : 0;
  icicles.update(dt, dh, weather, winter, sun.alt, heat, state.cut > 0.5, snowpack.roofCm);
  wildlife.precip = W.precip;
  if (!state.building) wildlife.update(dt, elapsed, h, sun.alt, camera.position, state.paused);
  if (!state.building) birds.update(dt, h, sun.alt, W.precip, camera.position);
  if (!state.building) forest.update(dt, elapsed, sun.alt, camera.position, state.paused);
  // nach dem ersten Laden erst eine Weile niemand zu sehen (?bewohner=sofort zum Testen)
  if (state.quietUntil === undefined && !state.building) state.quietUntil = qs.get('bewohner') === 'sofort' ? 0 : opening.bird ? Infinity : elapsed + 120 + Math.random() * 60;
  if (state.quietUntil === Infinity && (!state.tour || state.walk || performance.now() - orbit.lastInput < 10000)) state.quietUntil = elapsed + 90;   // Nutzer übernimmt
  const quiet = elapsed < (state.quietUntil ?? Infinity);
  // in den ersten Minuten sicher ein Tier: einmal zufällig 25–70 s nach dem Aufbau (nicht im Zu-Fuß-Modus nötig, schadet aber nicht)
  if (state.firstAnimal === undefined && !state.building) state.firstAnimal = opening.bird ? 0 : elapsed + 25 + Math.random() * 45;
  if (state.firstAnimal && elapsed > state.firstAnimal) {
    const night = h < 7 || h > 18;
    const kinds = night ? ['reh', 'hirsch', 'fuchs', 'hase', 'fuchs'] : ['reh', 'hirsch', 'fuchs', 'hase', 'vogel', 'bussard'];
    for (const k of kinds.sort(() => Math.random() - 0.5)) if (wildlife.spawn(k)) { state.firstAnimal = 0; break; }
    if (state.firstAnimal) state.firstAnimal = elapsed + 10;     // nichts frei: gleich noch einmal
  }
  if (!state.building) residents.update(dt, dh, h, elapsed, { paused: state.paused || quiet, show: !state.walk && !quiet, sunAlt: sun.alt, winter, dayLen: state.dayLen,
    fire: fireLife(h, winter), fireWin: FIRE_WIN[winter ? 'winter' : 'summer'], heat: winter ? (inRange(h, 6.5, 10) || inRange(h, 15.5, 22) ? 1 : 0) : (inRange(h, 7, 9) ? 1 : 0),
    precip: W.precip, wind: weather.speed, cloud: W.cloud, temp: weather.temp, sunDir: sun.dir, cut: state.cut, cut2: state.cut2 });
  {
    const raw = fireLifeRaw(h, winter);
    if (!raw.flame) state.fireDamp = 1;
    else if (W.precip > 0.75 && !state.paused) state.fireDamp = Math.max(0, (state.fireDamp ?? 1) - dt * 0.04);
  }
  wildlife.people = residents.people();
  const wind = windFx.copy(weather.wind).multiplyScalar(0.12);   // für Rauch und Feuer (gedämpft)

  // Licht
  const sunI = 3.1 * smoothstep(-1.2, 7, sun.alt) * (1 - 0.82 * smoothstep(0.3, 1, W.cloud));
  const moonI = 1.25 * (0.04 + 0.96 * Math.pow(moon.lit, 1.6)) * (1 - smoothstep(-7, -1.5, sun.alt)) * smoothstep(-3, 12, moon.alt) * (1 - 0.85 * smoothstep(0.3, 1, W.cloud));
  const useSun = sun.alt > -1.6;
  const dir = useSun ? sun.dir : moon.dir;
  key.position.copy(orbit.target).addScaledVector(dir, 120);
  key.target.position.copy(orbit.target);
  key.intensity = useSun ? sunI : moonI;
  if (useSun) key.color.copy(at.sunCol); else key.color.setHex(0xa9c1ff);
  key.castShadow = key.intensity > 0.02;
  hemi.color.copy(at.hemi);
  hemi.groundColor.copy(at.hemi).multiplyScalar(winter ? 0.75 : 0.45);
  hemi.intensity = at.hemiI * (1 - 0.35 * W.dark) * (1 + 0.25 * W.cloud) + weather.flash * 4;
  if (weather.flash > 0.01) hemi.color.lerp(_flashCol, Math.min(1, weather.flash));
  scene.fog.color.copy(at.hor).lerp(at.zen, 0.15);
  const fogGrey = (scene.fog.color.r + scene.fog.color.g + scene.fog.color.b) / 3;
  scene.fog.color.lerp(_grey.setScalar(fogGrey * (1 - 0.3 * W.dark)), Math.min(1, W.cloud * 0.7 + W.fog * 0.3));
  scene.fog.density = lerp(0.0026, 0.0042, 1 - smoothstep(-8, 8, sun.alt)) * (1 + 9 * W.fog + 2.5 * W.precip) * (1 - 0.55 * W.sea);   // Inversion: klare Fernsicht
  // Nebelmeer im Tal (Inversion); im Sommer nur Talnebel am Morgen
  {
    const amt = W.sea * (winter ? 1 : 1 - smoothstep(9.5, 11.5, h));
    const sunUp = smoothstep(-4, 6, sun.alt);
    _seaLit.copy(at.sunCol).multiplyScalar(0.85 * sunUp).add(_c2.copy(at.hemi).multiplyScalar(at.hemiI * 0.55 + 0.04));
    _seaShade.copy(at.hemi).multiplyScalar(at.hemiI * 0.62 + 0.03).lerp(_c2.setRGB(0.55, 0.6, 0.72), 0.15 * sunUp);
    fogSea.update(dt, amt, { lit: _seaLit, shade: _seaShade, fogCol: scene.fog.color, fogD: scene.fog.density * 0.8, sunDir: sun.dir });
  }
  renderer.toneMappingExposure = lerp(1.45, 1.0, smoothstep(-10, 2, sun.alt));

  // Hüttenleben: Licht an, Ofen, Lagerfeuer
  updateHeadlamp(dt, sun.alt, W, W.precip);
  const lp = residents.env ? residents.lights(h) : lightPlan(h, winter);   // Licht folgt den Bewohnern
  const dark = sun.alt < 4;
  state.glow += ((dark && lp.eg ? 1 : 0) - state.glow) * Math.min(1, dt * 1.5);          // Erdgeschoss
  state.glowOG += ((dark && lp.og ? 1 : 0) - state.glowOG) * Math.min(1, dt * 1.5);      // Dachboden
  updateDoors(dt);
  const flick = 0.93 + 0.05 * Math.sin(elapsed * 9.1) + 0.03 * Math.sin(elapsed * 23.7);
  matGlass.emissiveIntensity = state.glow * 1.25 * flick;
  const flickOG = 0.94 + 0.04 * Math.sin(elapsed * 8.3 + 1) + 0.02 * Math.sin(elapsed * 21.1);
  matGlassOG.emissiveIntensity = state.glowOG * 1.6 * flickOG;   // kleine Scheiben: etwas kräftiger
  if (fx) {
    fx.windows.forEach((l) => { l.intensity = state.glow * 7 * flick; });
    fx.lantern.intensity = state.glow * 1.8 * flick;
    // Innen: Tischlampe und Raumlicht abends, Herdglut sobald geheizt wird; bei abgenommenem Dach etwas mehr Raumlicht
    // Innenlichter: von außen nur durch die Fenster zu ahnen, bei abgenommenem Dach heller
    const inK = 0.35 + 0.65 * state.cut;
    fx.inside[0].intensity = state.glow * 1.4 * flick * inK;
    const cook = residents.cooking ? 1 : 0;
    fx.inside[1].intensity = Math.min(1.4, heat + cook * 0.6) * 1.6 * (0.8 + 0.2 * Math.sin(elapsed * 7.3)) * inK;
    fx.inside[2].intensity = (state.glow * 1.1 + 0.6) * state.cut;
    // Dachboden: Lampe (nur bei aufgesetztem Dach, sonst stünde sie frei über dem Erdgeschoss), Lichtkegel aus den Giebelfenstern,
    // Licht durch die Deckenluke: von oben auf Treppe und Boden, von unten in den Dachboden
    const roofOn = 1 - state.cut;
    fx.attic.intensity = state.glowOG * 1.5 * flickOG * roofOn;
    fx.atticWin.forEach((l) => { l.intensity = state.glowOG * 3.2 * flickOG * roofOn; });
    fx.hatchDown.intensity = state.glowOG * 7 * flickOG;
    fx.hatchUp.intensity = state.glow * 1.6 * flick * roofOn;
    fx.fire.update(dt, fireLife(h, winter), elapsed, wind);
    snowpack.heat = fx.fire.flame + fx.fire.ember * 0.3;           // Wärme des Feuers schmilzt Schnee ringsum
    const smokeRate = (winter ? 3 : 1.2) + state.glow * 3 + (inRange(h, 6.5, 9) ? 2 : 0) + (residents.cooking ? 2.5 : 0);
    fx.smoke.update(dt, smokeRate, wind);
    // Niederschlag und Wind
    const pLight = clamp(at.hemiI * 0.9 + sunI * 0.08, 0.25, 1.2) + weather.flash;
    fx.snow.update(dt, elapsed, orbit.target, pLight, winter ? W.precip * (1 - weather.rainFrac) : 0, weather.wind, { offMul: 0.9 });
    const driftD = winter ? smoothstep(6, 13, weather.speed) * (0.4 + 0.6 * W.precip + 0.3 * weather.snow) : 0;
    fx.drift.update(dt, elapsed, orbit.target, pLight, driftD, weather.wind, { offMul: 1.5 });
    fx.rain.update(dt, orbit.target, pLight, W.precip * weather.rainFrac, weather.wind);
    fx.puffs.update(elapsed, pLight, weather.wind);
    // Schneewolken aus den Kronen: je mehr Schnee auf den Ästen und je stärker der Wind, desto öfter
    const shakeP = state.shake * state.treeSnow + weather.rimeShake * 0.5;   // auch Raureif stäubt als Eisstaub ab
    if (winter && shakeP > 0.03 && puffSites.length && Math.random() < dt * (1.5 + 18 * shakeP) * (weather.boost > 0.5 ? 1.5 : 1)) {
      const t = puffSites[Math.floor(Math.random() * puffSites.length)];
      fx.puffs.puff(elapsed, t[0] + (Math.random() - 0.5) * 2, t[1] + t[3] * (0.45 + Math.random() * 0.4), t[2] + (Math.random() - 0.5) * 2);
      if (sound.active && camera.position.distanceTo(_v.set(t[0], t[1], t[2])) < 30 && Math.random() < 0.4) sound.bird('snowplop', 0.12);
    }
    fx.flies.update(elapsed, !winter ? 1 - smoothstep(-6, -1, sun.alt) : 0);
  }
  matWater.emissiveIntensity = 0.04 + 0.03 * Math.sin(elapsed * 2.3);

  // Klang
  if (fx) sound.update({
    dt, season: state.season, hours: h, sunAlt: sun.alt, camera, camPos: camera.position,
    camDist: camera.position.distanceTo(HUT_CENTER), firePos: state.firePos, fireLevel: fx.fire.level,
    wx: { speed: weather.speed, precip: W.precip * weather.rainFrac, snow: W.precip * (1 - weather.rainFrac) },
    water: { level: hydro.level, ice: winter ? hydro.ice : 0 },
  });
  // Tropfen von den Eiszapfen hörbar, wenn die Kamera nah an der Hütte ist
  if (sound.active && icicles.dripping && Math.random() < dt * Math.min(6, icicles.dripping * 0.15)) {
    const d = camera.position.distanceTo(HUT_CENTER);
    if (d < 25) sound.animal('drip', 0.12 / (1 + (d / 8) ** 2), (Math.random() - 0.5) * 0.8);
  }
  ui.wx.textContent = `${weather.label(state.season)}${weather.mode === 'auto' ? ' (auto)' : ''} · Wind ${weather.speed.toFixed(0)} m/s`
    + ` · ${Math.round(weather.temp)} °C`
    + ` · ${moonPhaseName(state.moonAge).name}`
    + ((fl) => (fl.phase ? ` · Lagerfeuer ${fl.phase}` : ''))(fireLife(h, winter))
    + (hydro.level > 0.95 ? ' · Bach führt Hochwasser' : hydro.level > 0.7 ? ' · Bach angeschwollen' : '')
    + (snowpack.mesh && snowpack.meanCm >= 0.5 ? ` · Schnee ${Math.round(snowpack.meanCm)} cm` + (snowpack.state ? ` ${snowpack.state}` : '') + (snowpack.maxCm > snowpack.meanCm * 1.8 + 3 ? ` (Wehen bis ${Math.round(snowpack.maxCm)})` : '') : '')
    + (weather.rime > 0.15 ? ' · Raureif' : '') + (W.sea > 0.5 ? ' · Nebelmeer im Tal' : '') + (weather.wet > 0.15 ? ' · nass' : '');

  // UI
  sunArc.build(state.season);
  sunArc.update(h, sun.alt);
  const mp = moonPhaseName(state.moonAge);
  ui.phase.textContent = `${fmt(h)} · ${phaseName(h, sun.alt)} ${mp.sym}`;
  ui.phase.title = `${mp.name} (Mondalter ${state.moonAge.toFixed(1)} Tage)`;
  if (!ui.slider.matches(':active')) ui.slider.value = h;

  renderer.render(scene, camera);
  if (shotWait.length) { const url = renderer.domElement.toDataURL('image/png'); shotWait.splice(0).forEach((f) => f(url)); }
}

// ---------- UI ----------
ui.slider.addEventListener('input', () => { state.hours = parseFloat(ui.slider.value); });
ui.play.addEventListener('click', () => { state.paused = !state.paused; ui.play.textContent = state.paused ? '▶' : '❚❚'; ui.play.title = state.paused ? 'Weiter' : 'Anhalten'; });
document.querySelectorAll('#speed button').forEach((b) => b.addEventListener('click', () => {
  state.dayLen = parseFloat(b.dataset.s);
  document.querySelectorAll('#speed button').forEach((x) => x.classList.toggle('on', x === b));
}));
document.querySelectorAll('#season button').forEach((b) => b.addEventListener('click', async () => {
  if (state.building || b.dataset.v === state.season) return;
  document.querySelectorAll('#season button').forEach((x) => x.classList.toggle('on', x === b));
  syncWeatherUi(b.dataset.v);
  await build(b.dataset.v);
}));
const toggle = (id, keyName) => {
  const el = document.getElementById(id);
  el.addEventListener('click', () => { state[keyName] = !state[keyName]; el.classList.toggle('on', state[keyName]); });
  el.classList.toggle('on', state[keyName]);
};
// Wetter
const wxBtns = document.querySelectorAll('#weather button');
function syncWeatherUi(season) {
  wxBtns.forEach((x) => {
    if (x.dataset.w === 'nieder') x.textContent = season === 'winter' ? 'Schnee' : 'Regen';
    if (x.dataset.w === 'gewitter') x.style.display = season === 'winter' ? 'none' : '';
    if (x.dataset.w === 'tau') x.style.display = season === 'winter' ? '' : 'none';
    if (x.dataset.w === 'inversion') x.textContent = season === 'winter' ? 'Inversion' : 'Talnebel';
    x.classList.toggle('on', x.dataset.w === weather.mode);
  });
  if (season === 'winter' && weather.mode === 'gewitter') weather.set('sturm');
  if (season !== 'winter' && weather.mode === 'tau') weather.set('nieder');
}
wxBtns.forEach((b) => b.addEventListener('click', () => { weather.set(b.dataset.w); syncWeatherUi(state.season); }));
if (qs.has('weather')) weather.set(qs.get('weather'), true);
weather.onThunder = (vol, dist) => sound.thunder(vol, dist);
window.__weather = weather; window.__snow = snowpack;
window.__hydro = hydro; window.__ice = icicles; window.__wild = wildlife;
// Klang für Wild und Eis: Lautstärke nach Entfernung, Panorama nach Blickrichtung
// Tierlaute nach hearing.js (leiser und dumpfer mit der Entfernung, jenseits der Hörweite stumm), sonst (Eis, Schnee) quadratisch gedämpft
const placeSound = (kind, base, x, y, z) => {
  if (!sound.active) return false;
  const p = _v.set(x, y, z), d = camera.position.distanceTo(p), pan = sound._view(camera, p).pan;
  const hr = hearing(kind, d, base);
  if (!hr) { sound.animal(kind, base / (1 + (d / 14) ** 2), pan); return true; }
  if (hr.vol < 0.004) return false;
  if (sound.isBird(kind)) sound.bird(kind, hr.vol, pan, hr.lp); else sound.animal(kind, hr.vol, pan, hr.lp);
  return true;
};
wildlife.onSound = (kind, x, y, z) => placeSound(kind, undefined, x, y, z);
birds.onCall = (kind, x, y, z) => placeSound(kind, undefined, x, y, z);
forest.onSound = (kind, x, y, z) => placeSound(kind, undefined, x, y, z);
residents.onSound = (kind, x, y, z) => {
  // Schritte: im Schnee knirschen, auf Harsch knacken, sonst Boden/Gras
  if (kind === 'step' && state.season === 'winter' && snowpack.mesh && snowpack.topAt(x, z) > y - 0.3) kind = snowpack.crustVis > 0.4 ? 'stepcrust' : 'stepsnow';
  placeSound(kind, undefined, x, y, z);
};
icicles.onBreak = (x, y, z, len) => placeSound('clink', 0.15 + len * 0.8, x, y, z);
snowpack.onSound = (kind, x, y, z) => placeSound(kind, kind === 'thump' ? 0.9 : 0.7, x, y, z);
snowpack.onAvalanche = (x0, z0, x1, z1) => icicles.breakIn(x0, z0, x1, z1);
window.__birds = birds; window.__birdStatus = () => birds.status(camera.position);
window.__klo = klo; window.__res = residents; window.__forest = forest; window.__forestStatus = () => forest.status(camera.position);
// Ton: Browser erlauben Audio erst nach einer Nutzeraktion
const soundBtn = document.getElementById('sound'), soundCta = document.getElementById('soundcta');
const syncSound = () => {
  const waiting = state.sound && !sound.active;          // Ton gewünscht, aber vom Browser noch nicht freigegeben
  soundBtn.classList.toggle('on', state.sound && !waiting);
  soundBtn.classList.toggle('attention', waiting);
  soundBtn.textContent = waiting ? '🔈 Ton einschalten' : state.sound ? '♪ Ton an' : '♪ Ton aus';
  soundBtn.title = waiting ? 'Browser spielen Ton erst nach einem Klick ab' : '';
  soundCta.classList.toggle('gone', !waiting);
};
const enableSound = () => { state.sound = true; sound.start(); setTimeout(syncSound, 250); };
const unlock = (e) => {
  if (e.target === soundBtn || (e.target instanceof Node && soundCta.contains(e.target))) return;
  if (state.sound && !sound.active) sound.start();
  setTimeout(syncSound, 300);
};
window.addEventListener('pointerdown', unlock, true);
window.addEventListener('keydown', unlock, true);
soundCta.addEventListener('click', enableSound);
soundBtn.addEventListener('click', () => {
  if (state.sound && !sound.active) return enableSound();
  state.sound = !state.sound;
  if (state.sound) sound.start(); else sound.stop();
  setTimeout(syncSound, 250);
});
if (qs.has('mute')) state.sound = false;
syncSound();
// Steuerbox: eingeklappt bis auf Uhrzeit und Monat; Maus darüber klappt sie auf, auf Touch-Geräten ein Tippen auf die Uhrzeit
{
  const panel = document.getElementById('panel');
  panel.querySelector('.clockrow').addEventListener('click', () => panel.classList.toggle('open'));
  document.addEventListener('pointerdown', (e) => { if (!panel.contains(e.target)) panel.classList.remove('open'); });
}
{
  const box = document.getElementById('credits'), list = document.getElementById('creditsList');
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  list.innerHTML = CREDITS.map((c) => `<li>${esc(c.title)}: <a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.file)}</a>, ${esc(c.author)}, ${esc(c.license)}</li>`).join('') || '<li>keine</li>';
  document.getElementById('creditsLink').addEventListener('click', (e) => { e.preventDefault(); box.hidden = !box.hidden; });
  document.getElementById('creditsClose').addEventListener('click', () => { box.hidden = true; });
}
toggle('tour', 'tour');
{
  // Innenraum: aus → Dach weg (Dachboden sichtbar) → auch Dachboden weg → aus
  const el = document.getElementById('inside');
  const sync = () => { el.classList.toggle('on', state.inside > 0); el.textContent = ['Innenraum', 'Innen: Dachboden', 'Innen: Erdgeschoss'][state.inside]; };
  el.addEventListener('click', () => { state.inside = (state.inside + 1) % 3; sync(); });
  sync();
}
// ---------- Zu Fuß (Steuerung wie in Minecraft) ----------
const walkBtn = document.getElementById('walk');
function setWalk(on) {
  if (on === state.walk || state.building) return;
  state.walk = on;
  document.body.classList.toggle('walking', on);
  walkBtn.classList.toggle('on', on);
  if (on) {
    state.tour = false; document.getElementById('tour').classList.remove('on');
    if (state.inside) { state.inside = 2; document.getElementById('inside').click(); }
    state.intro = -1;
    camera.fov = 70; camera.updateProjectionMatrix();
    walker.start();
  } else {
    walker.stop();
    camera.fov = 48; camera.updateProjectionMatrix();
    // zurück zur Umlaufkamera, mit Blick auf die Stelle, an der man stand
    const p = walker.pos;
    orbit.goalTarget.set(p.x, p.y + 1, p.z); orbit.target.copy(orbit.goalTarget);
    Object.assign(orbit, { theta: walker.yaw, gTheta: walker.yaw, phi: 1.2, gPhi: 1.2, r: 9, gR: 9, lastInput: performance.now() });
  }
}
walkBtn.addEventListener('click', () => setWalk(!state.walk));
walker.onExit = () => setWalk(false);
walker.onStep = (surface, quiet) => sound.animal(surface === 'snow' ? (snowpack.crustVis > 0.4 ? 'stepcrust' : 'stepsnow') : 'step', quiet ? 0.05 : 0.1, 0);
window.__walk = walker;

// Stirnlampe im Zu-Fuß-Modus: nachts automatisch an, Taste L (bzw. Knopf auf Touch-Geräten) schaltet um.
// Lichtkegel: hintereinander gestaffelte, weich auslaufende Scheiben (Streulicht in Luft, Dunst und Schneefall) –
// ein Kegelkörper wäre aus der Ich-Perspektive unsichtbar, weil man genau aus seiner Spitze blickt.
const headlamp = (() => {
  const light = new THREE.SpotLight(0xeef2ff, 0, 30, 0.4, 0.6, 1.3);
  light.castShadow = false;
  scene.add(light, light.target);
  const beam = new THREE.Group(), slices = [], ANG = 0.33;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uO: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uO; varying vec2 vU; void main() { float r = length(vU); float a = (1.0 - smoothstep(0.35, 1.0, r)) * uO; gl_FragColor = vec4(vec3(0.86, 0.9, 1.0) * a, a); }',
  });
  for (let k = 0; k < 10; k++) {
    const d = 0.6 + k * k * 0.16 + k * 0.5, r = d * Math.tan(ANG);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), mat);
    m.position.z = -d; m.renderOrder = 5; m.frustumCulled = false;
    beam.add(m); slices.push(m);
  }
  beam.visible = false;
  scene.add(beam);
  return { light, beam, mat, mode: null, on: false, k: 0 };
})();
window.__lamp = headlamp;
function toggleLamp() { headlamp.mode = !headlamp.on; }
if (walker.touchUi) {
  const b = document.createElement('button'); b.id = 'tlamp'; b.textContent = '🔦'; b.title = 'Stirnlampe';
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); toggleLamp(); });
  walker.touchUi.appendChild(b);
}
const _lp = new THREE.Vector3(), _lq = new THREE.Quaternion(), _tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.14);
function updateHeadlamp(dt, sunAlt, W, precip) {
  const L = headlamp, want = state.walk && walker.intro < 0 && (L.mode ?? sunAlt < -3);
  L.on = want;
  L.k += ((want ? 1 : 0) - L.k) * Math.min(1, dt * 10);
  const vis = L.k > 0.01;
  L.light.visible = vis; L.beam.visible = vis;
  if (!vis) return;
  // an der Stirn, leicht nach unten geneigt
  _lq.copy(camera.quaternion).multiply(_tilt);
  _lp.set(0, 0.06, 0.05).applyQuaternion(camera.quaternion).add(camera.position);
  L.light.position.copy(_lp);
  L.light.target.position.set(0, 0, -10).applyQuaternion(_lq).add(_lp);
  L.light.target.updateMatrixWorld();
  L.light.intensity = 26 * L.k;
  L.beam.position.copy(_lp); L.beam.quaternion.copy(_lq);
  L.mat.uniforms.uO.value = L.k * (0.012 + W.fog * 0.03 + precip * 0.035);
}

window.__treeLod = () => treeLod && treeLod.counts;
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  if (e.code === 'KeyF' && !e.repeat) { setWalk(!state.walk); return; }
  if (e.code === 'KeyL' && state.walk && !e.repeat) { toggleLamp(); return; }
  if (state.walk) return;                       // im Zu-Fuß-Modus gehören die Tasten der Figur
  if (e.code === 'Space') { e.preventDefault(); ui.play.click(); }
  if (e.key === 'n') state.hours = 21;
  if (e.key === 't') state.hours = 12;
  if (e.key === 'i') document.getElementById('inside').click();
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.__state = state;
window.__dbg = () => { const { sun, moon } = celestial(state.hours, state.season, state.moonAge); return { sun: sun.alt, moon: moon.alt, key: key.intensity, hemi: hemi.intensity }; };
window.__orbit = orbit; window.__camera = camera; window.__sky = sky;
window.__sound = sound;

// Diskette: ZIP mit den Fotos (vom Build-Skript eingetragen)
{
  const zip = window.__photoZip, a = document.getElementById('floppy'), cap = document.getElementById('floppycap'), toast = document.getElementById('toast');
  const show = (msg) => { toast.textContent = msg; toast.classList.add('show'); clearTimeout(show.t); show.t = setTimeout(() => toast.classList.remove('show'), 5000); };
  if (zip && zip.protected) {
    // Diskette nur zeigen, wenn der Server den ZIP wirklich bereithält
    fetch(zip.file, { method: 'POST', body: new URLSearchParams({ probe: '1' }), credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.file) document.body.classList.add('hasdl'); }).catch(() => {});
    // Server-Variante: Passwort abfragen, prüfen, dann per POST herunterladen
    const modal = document.getElementById('pwmodal'), form = document.getElementById('pwform'), pw = document.getElementById('pw');
    const err = document.getElementById('pwerr'), ok = document.getElementById('pwok'), box = form;
    const mb = zip.mb.toLocaleString('de-DE');
    cap.textContent = `${zip.count} Fotos · ${mb} MB · 🔒`;
    a.removeAttribute('download'); a.href = '#';
    a.title = `Fotos der Karlshütte (${zip.von} bis ${zip.bis}) – Download mit Passwort`;
    document.getElementById('pwinfo').textContent = `${zip.count} Fotos, ${mb} MB als ZIP. Bitte Passwort eingeben.`;
    form.action = zip.file;
    const close = () => { modal.hidden = true; pw.value = ''; err.textContent = ''; };
    a.addEventListener('click', (e) => { e.preventDefault(); modal.hidden = false; err.textContent = ''; setTimeout(() => pw.focus(), 30); });
    document.getElementById('pwcancel').addEventListener('click', close);
    modal.addEventListener('pointerdown', (e) => { if (e.target === modal) close(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) close(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      ok.disabled = true; err.textContent = 'Prüfe …';
      try {
        const fd = new URLSearchParams(new FormData(form)); fd.append('check', '1');
        const r = await fetch(form.action, { method: 'POST', body: fd, credentials: 'same-origin' });
        if (r.ok) {
          err.textContent = '';
          form.submit();                       // echter POST: Browser lädt den ZIP herunter, Seite bleibt
          close();
          show(`Download startet: ${zip.count} Fotos (${mb} MB). Das kann einige Minuten dauern.`);
        } else {
          let reason = '';
          try { reason = (await r.json()).error || ''; } catch { /* keine JSON-Antwort */ }
          err.textContent = reason === 'passwort' ? 'Falsches Passwort.'
            : `Seite veraltet oder Serverfehler (${r.status}) – bitte Seite neu laden.`;
          box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
          pw.select();
        }
      } catch {
        err.textContent = 'Keine Verbindung zum Server.';
      } finally { ok.disabled = false; }
    });
  }
}

// Start
document.querySelectorAll('#season button').forEach((x) => x.classList.toggle('on', x.dataset.v === state.season));
syncWeatherUi(state.season);
if (state.paused) { ui.play.textContent = '▶'; }
build(state.season).then(() => { clock.getDelta(); });
loop();
