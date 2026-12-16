// Umgebung der Karlshütte nach echten Geodaten:
//   Gelände: EU-DEM 25 m (OpenTopoData), Wege/Bäche/Felsen/Gebäude: OpenStreetMap,
//   Lichtung und Details: Satellitenbild (Google Maps) und eigene Fotos.
// Szenen-Koordinaten: Hütte im Ursprung, +z = Türseite (real NNO), -x = Tisch-Giebel (real OSO, talabwärts).
import {
  VoxelGrid, K, hash3, rng, noise2, fbm2, clamp, lerp, smoothstep, shade, mixc, vary, snowPass,
} from 'voxel';
import { GEO, demAt, LineIndex } from 'geo';
import { PLANT_KINDS } from 'undergrowth';

// Detailbereich (Voxel 0,25 m): reicht vom Klohäuschen bis zur Wegkreuzung am Schnepfenmoosweg
export const BOUNDS = { x0: -36, x1: 46, z0: -30, z1: 34 };
export const inInner = (x, z, m = 0) => x > BOUNDS.x0 + m && x < BOUNDS.x1 - m && z > BOUNDS.z0 + m && z < BOUNDS.z1 - m;
export const NEAR_TREE_R = 30;
export const FAR = 180;          // Fernbereich (1 m) ±180 m
export const HORIZON = 720;      // Horizont (6 m) ±720 m

// ---------- Linien aus OSM (+ kleiner Graben neben der Feuerstelle, siehe Fotos) ----------
// Bächlein am Fuß der Böschung: läuft immer entlang der Böschung hinter der Hütte (talwärts Richtung Tisch-Giebel)
const DITCH = { name: 'Böschungsbach', small: true, culvert: false,
  pts: [[46, -6.6], [30, -6.2], [18, -5.9], [9, -5.4], [2, -5.3], [-6, -5.5], [-13, -5.9], [-20, -6.4], [-28, -6.9], [-37, -7.4]] };
const STREAMS = [...GEO.streams, DITCH];
// Der zweispurige Erdweg von der Wegkreuzung endet in Wirklichkeit vor der Hütte (OSM führt ihn durch).
// Talwärts geht es als schmaler Fußweg weiter: ohne Reifenspuren und Pfützen, ca. 1 m breit.
const TRACK_END_X = -1.5;                              // vor der Türseite, etwa Hüttenmitte
function splitAtHut(lines) {
  const out = [];
  for (const l of lines) {
    const p = l.pts, i = p.findIndex((q, k) => k > 0 && p[k - 1][0] >= TRACK_END_X && q[0] < TRACK_END_X && Math.abs(q[1] - 6) < 4);
    if (l.grade !== 'grade5' || i < 0) { out.push(l); continue; }
    const [a, b] = [p[i - 1], p[i]], f = (a[0] - TRACK_END_X) / (a[0] - b[0]);
    const cut = [TRACK_END_X, a[1] + (b[1] - a[1]) * f];
    out.push({ ...l, pts: [...p.slice(0, i), cut] });
    out.push({ ...l, w: 1.0, grade: 'path', surface: 'ground', foot: true, pts: [cut, ...p.slice(i)] });
  }
  return out;
}
const TRACKS = splitAtHut(GEO.tracks);
const tracks = new LineIndex(TRACKS, { cell: 8, pad: 12 });
const streams = new LineIndex(STREAMS, { cell: 8, pad: 6 });
const cliffs = new LineIndex(GEO.cliffs.map((pts) => ({ pts })), { cell: 8, pad: 6 });

export const SHED = GEO.buildings.find((b) => b.size[0] > 4) || { c: [13.7, 11.2], rot: Math.PI, size: [6.3, 5] };
export const KLO = GEO.buildings.find((b) => b.size[0] <= 4) || { c: [-31.3, 1.2], rot: 0, size: [3, 2.4] };
const LOGS = { x0: 24, x1: 32, z: 10.6 };     // Holzpolter am Erdweg Richtung Wegkreuzung (Foto-GPS)
const FIRE = [-7.8, 0.8];
// Trampelpfade der Hüttengäste (für Fußspuren im Schnee)
const DOOR = [0.4, 2.7];
export const FOOTPATHS = [
  [DOOR, [-3, 3.4], [FIRE[0] + 1, FIRE[1] + 1.5]],                                  // zur Feuerstelle
  [DOOR, [-1, 5.6], [-14, 5.0], [-24, 4.6], [KLO.c[0] + 2.2, KLO.c[1] + 1.2], [KLO.c[0] + 1.6, KLO.c[1] - 1.8], [KLO.c[0], KLO.c[1] - 1.7]],   // zum Klo, Tür zur Böschung
  [DOOR, [3, 5.8], [SHED.c[0] - 2.5, SHED.c[1] - 2.3]],                              // zum Holzschopf
  [[-4.2, -2.6], [-4.6, -4.6]],                                                       // Wasser holen am Bächlein hinter der Hütte
];

export function trackAt(x, z) {
  const t = tracks.nearest(x, z);
  if (!t) return null;
  return { ...t, edge: t.d - t.line.w / 2 };
}
export function streamAt(x, z) { return streams.nearest(x, z); }
/** Nächster Wasserpunkt (für die Geräuschkulisse). */
export function nearestWater(x, z) {
  let best = null;
  for (const s of STREAMS) {
    const p = s.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1];
      const t = clamp(((x - p[i][0]) * dx + (z - p[i][1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const px = p[i][0] + dx * t, pz = p[i][1] + dz * t, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { d, px, pz, small: !!s.small };
    }
  }
  return best;
}

/** Für Wildtiere nicht begehbar: Gebäude, Feuerstelle, Tisch, Holzpolter, Rand der Detailzone */
export function animalBlocked(x, z) {
  if (!inInner(x, z, 3)) return true;
  if (x > -5.6 && x < 5 && z > -4 && z < 4.6) return true;                                   // Hütte mit Bänken
  if (x > -7.4 && x < -4.6 && z > -4.2 && z < -1.2) return true;                             // Picknickgarnitur
  if (Math.hypot(x - FIRE[0], z - FIRE[1]) < 1.5) return true;
  if (Math.hypot(x - SHED.c[0], z - SHED.c[1]) < 4) return true;
  if (Math.hypot(x - KLO.c[0], z - KLO.c[1]) < 2.3) return true;
  if (x > LOGS.x0 - 1 && x < LOGS.x1 + 1 && Math.abs(z - LOGS.z) < 1.8) return true;
  return false;
}

// ---------- Lichtung (nach Satellitenbild) ----------
const ell = (x, z, cx, cz, rx, rz) => ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
function capsule(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** 0 = Wald, 1 = offene Lichtung */
export function openness(x, z) {
  let o = 0;
  o = Math.max(o, 1 - smoothstep(0.75, 1.1, ell(x, z, -5, 2.5, 21, 10)));            // um die Hütte
  o = Math.max(o, 1 - smoothstep(5.5, 8, capsule(x, z, -35, 4.5, 26, 7.5)));           // entlang des Erdwegs
  o = Math.max(o, 1 - smoothstep(0.75, 1.1, ell(x, z, 19, 10, 11, 8)));               // Wiese beim Schopf
  o = Math.max(o, 1 - smoothstep(4.5, 6.5, Math.hypot(x - KLO.c[0], z - KLO.c[1])));
  o = Math.max(o, 0.6 * (1 - smoothstep(0.7, 1.0, ell(x, z, -2, -8, 17, 4))));        // Böschung: Gestrüpp, keine hohen Bäume
  o = Math.max(o, 1 - smoothstep(0.7, 1.05, ell(x, z, 41, 3, 9, 7.5)));                 // Wegkreuzung mit Holzstapeln
  return o;
}

// ---------- Gelände ----------
const PAD = { x0: -14, x1: 10, z0: -4.5, z1: 5.2 };   // ebenes Plateau vor und um die Hütte bis an den Erdweg
export function terrainH(x, z, detail = 1) {
  const base = demAt(x, z);
  let h = base + (fbm2(x * 0.09, z * 0.09, 3, 11) - 0.5) * 1.1 * detail;
  // Böschung: die Hütte ist in den Hang gesetzt, dahinter steigt es steil an (Fotos)
  const along = 1 - smoothstep(13, 22, Math.abs(x + 2));
  h += 2.6 * smoothstep(-4.5, -9.5, z) * (1 - smoothstep(-15, -26, z)) * along;
  // Wege folgen dem geglätteten Gelände
  const t = tracks.nearest(x, z);
  if (t) {
    const e = t.d - t.line.w / 2;
    const m = 1 - smoothstep(0.1, 2.4, e);
    if (m > 0) h = lerp(h, demAt(t.px, t.pz) - 0.08 - 0.02 * Math.max(0, t.d - 0.3), m);
  }
  // Plätze unter Holzschopf und Klohäuschen weitgehend eingeebnet (etwas Hang bleibt, Steine darunter)
  for (const [b, hx, hz, k] of [[SHED, 2.8, 2.0, 0.75], [KLO, 1.1, 1.2, 0.85]]) {
    const ddx = Math.max(Math.abs(x - b.c[0]) - hx, 0), ddz = Math.max(Math.abs(z - b.c[1]) - hz, 0);
    const m = k * (1 - smoothstep(0, 2.2, Math.hypot(ddx, ddz)));
    if (m > 0) h = lerp(h, demAt(b.c[0], b.c[1]), m);
  }
  // Hüttenplatz: kleines ebenes Plateau mit kurzer Kante (ca. 1,2 m breite Böschung)
  const dx = Math.max(PAD.x0 - x, x - PAD.x1, 0), dz = Math.max(PAD.z0 - z, z - PAD.z1, 0);
  h = lerp(h, 0, 1 - smoothstep(0, 1.2, Math.hypot(dx, dz)));
  // Bäche (nicht unter Durchlässen/Wegen)
  const s = streams.nearest(x, z);
  if (s && !s.line.culvert && !(t && t.d - t.line.w / 2 < 0.8)) {
    const w = s.line.small ? 0.35 : 0.7;
    if (s.d < w) h -= s.line.small ? 0.3 : 0.55;
    else h -= (s.line.small ? 0.12 : 0.25) * (1 - smoothstep(w, w * 2.4, s.d));
  }
  return h;
}

// Bäume dürfen hier nicht stehen
function treeBlocked(x, z) {
  if (openness(x, z) > 0.35) return true;
  const t = tracks.nearest(x, z);
  if (t && t.d < t.line.w / 2 + (t.line.grade === 'path' ? 0.8 : 2.4)) return true;
  const s = streams.nearest(x, z);
  if (s && s.d < 1.3) return true;
  if (Math.hypot(x - SHED.c[0], z - SHED.c[1]) < 5.5) return true;
  if (x > LOGS.x0 - 2 && x < LOGS.x1 + 2 && Math.abs(z - LOGS.z) < 2.5) return true;
  return false;
}

// Baum-Standorte für die ganze Welt (deterministisch)
export function treeSites() {
  const R = rng(4242);
  const sites = [];
  const cell = 3.6;
  for (let gx = -FAR + 2; gx < FAR - 2; gx += cell)
    for (let gz = -FAR + 2; gz < FAR - 2; gz += cell) {
      const x = gx + R() * cell, z = gz + R() * cell;
      const d = Math.hypot(x + 3, z - 2);
      let dens = 0.66 + 0.45 * (fbm2(x * 0.03, z * 0.03, 2, 21) - 0.5) * 2;
      const r = R();
      if (r > dens) continue;
      if (treeBlocked(x, z)) continue;
      const edge = openness(x, z) > 0.05 || (tracks.nearest(x, z)?.d ?? 99) < 7;
      const site = { x, z, d, s: 0.55 + 0.45 * R(), rot: Math.floor(R() * 4), v: Math.floor(R() * 6), young: (d < 32 || edge) && R() < 0.22 };
      site.sp = speciesAt(x, z, edge);
      site.vi = site.sp === 'spruce' ? site.v : site.sp === 'fir' ? 6 + (site.v & 1) : site.sp === 'beech' ? 8 + (site.v & 1) : 10;
      sites.push(site);
    }
  return sites;
}

// Baumart nach den Fotos: Fichten, eingestreut Weißtannen, Buchengruppen, Birken am Rand
export const TREE_VARIANTS = 11;     // 0–5 Fichte, 6–7 Weißtanne, 8–9 Buche, 10 Birke
export const beechZone = (x, z) => fbm2(x * 0.018, z * 0.018, 2, 33);
function speciesAt(x, z, edge) {
  const n = beechZone(x, z), h = hash3(Math.floor(x * 7), Math.floor(z * 7), 77);
  if (n > 0.6 && h < 0.62) return 'beech';
  if (edge && h < 0.1) return 'birch';
  if (h < (n < 0.42 ? 0.34 : 0.17)) return 'fir';
  return 'spruce';
}

// ---------- Fichte (in Voxeleinheiten eines Gitters) ----------
const LICHEN = 0x839072, MOSS = 0x5d7f30;
/** Moos am Stammfuß, abgestorbene untere Äste mit Bartflechten (Fotos: Fichten/Tannen im Holzwald) */
function trunkDetails(g, cx, by, cz, trunkW, crownBase, R) {
  const vs = g.size, mossH = Math.round(1.1 / vs);
  for (let y = 0; y < mossH; y++)
    for (let dx = -trunkW; dx <= trunkW; dx++)
      for (let dz = -trunkW; dz <= trunkW; dz++)
        if (hash3(cx + dx * 3, by + y, cz + dz * 5) < 0.75 - y / mossH * 0.6) g.set(cx + dx, by + y, cz + dz, K.WOOD, vary(MOSS, 0.15, hash3(cx + dx, y, cz + dz)));
  if (vs <= 0.25)                                                       // Moospolster um die Wurzeln
    for (let dx = -trunkW - 1; dx <= trunkW + 1; dx++) for (let dz = -trunkW - 1; dz <= trunkW + 1; dz++)
      if (!g.get(cx + dx, by, cz + dz) && hash3(cx + dx, by, cz + dz) < 0.55) g.set(cx + dx, by, cz + dz, K.LEAF, vary(0x6a9136, 0.12, hash3(dx, by, dz)));
  if (vs > 0.5) return;
  const y0 = Math.round(1.8 / vs);
  for (let y = y0; y < crownBase - 1; y += Math.max(2, Math.round(0.7 / vs))) {
    if (R() < 0.35) continue;
    const a = R() * Math.PI * 2, L = 1 + Math.floor(R() * Math.max(1, 0.9 / vs));
    let x = cx, z = cz;
    for (let k = 1; k <= L + trunkW; k++) {
      x = cx + Math.round(Math.cos(a) * k); z = cz + Math.round(Math.sin(a) * k);
      g.set(x, by + y, z, K.TWIG, vary(0x5d5148, 0.12, hash3(x, y, z)));
    }
    if (R() < 0.7) { const n = 1 + Math.floor(R() * 2); for (let k = 1; k <= n; k++) g.set(x, by + y - k, z, K.LEAF, vary(LICHEN, 0.08, hash3(x, y - k, z))); }
  }
}

/** Kronenansatz: Altbäume im Bestand unten kahl (Krone ab 35–60 % der Höhe), selten bis zum Boden beastet
 *  (freistehend/Waldrand, ca. 12 %); Jungbäume bis 8 m bis unten benadelt */
function crownStart(g, Hv, R, extra) {
  const Hm = Hv * g.size, r = R(), low = R() < 0.12;
  let f;
  if (Hm < 8) f = 0.06 + r * 0.1;
  else if (low) f = 0.08 + r * 0.1;
  else f = 0.35 + r * 0.25 + extra;
  return Math.max(1, Math.floor(Hv * f));
}

/** Feiner als 25 cm (nahe Bäume bei der Hütte, 12,5 cm): Maße in Metern statt fester Voxelzahlen, Rinde, Wurzelanläufe */
const fineQ = (g) => Math.max(1, 0.25 / g.size);
/** Wurzelanläufe: flache Holzrippen, die vom Stamm schräg in den Boden laufen */
function rootFlares(g, cx, by, cz, rv, col, R) {
  const n = 4 + Math.floor(R() * 3), a0 = R() * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    const a = a0 + k * Math.PI * 2 / n + (R() - 0.5) * 0.5, L = rv + (0.5 + R() * 0.6) / g.size;
    for (let t = rv * 0.6; t <= L; t += 0.5) {
      const h = Math.round((1 - (t - rv * 0.6) / (L - rv * 0.6)) * rv * 1.1);
      const x = cx + Math.round(Math.cos(a) * t), z = cz + Math.round(Math.sin(a) * t);
      for (let y = -1; y <= h; y++) g.set(x, by + y, z, K.WOOD, col(x, y, z));
    }
  }
}
/** runder, sich verjüngender Stamm (nur fein) */
function trunkDisc(g, cx, y, cz, r, col) {
  const ri = Math.ceil(r);
  for (let dx = -ri; dx <= ri; dx++) for (let dz = -ri; dz <= ri; dz++)
    if (dx * dx + dz * dz <= r * r + 0.35) g.set(cx + dx, y, cz + dz, K.WOOD, col(cx + dx, y, cz + dz));
}

/** V (optional, nur nahe Bäume): Abwechslung je Baum – Schiefstand, einseitige Krone, Zwiesel, dürre Spitze,
 *  Astdichte, Helligkeit. Ohne V und ab 25 cm Voxel entspricht die Form genau der bisherigen (Instanzbäume). */
export function spruce(g, cx, by, cz, Hv, Rv, R, winterFrost = false, V = null) {
  const q = fineQ(g), fine = q > 1;
  const trunkW = Rv / q > 9 ? 1 : 0;
  const off = (y) => (V ? [Math.round(V.lean[0] * y), Math.round(V.lean[1] * y)] : [0, 0]);
  const topY = V && V.dead ? Math.floor(Hv * (1 - V.dead)) : Hv;
  const forkY = V && V.fork ? Math.floor(Hv * 0.68) : Infinity;
  const fd = V && V.fork ? [Math.cos(V.forkDir), Math.sin(V.forkDir)] : [0, 0];
  const fOff = (y) => (y <= forkY ? 0 : Math.min(1, (y - forkY) / (0.12 * Hv)) * 0.45 / g.size);
  const bark = (x, y, z) => {
    let c = vary(0x4a3a2f, 0.1, hash3(x, y, z));
    if (fine) { if (hash3(x, y >> 1, z) < 0.28) c = shade(c, 0.76); else if (hash3(x + 7, y >> 2, z) < 0.16) c = mixc(c, 0x7c4e33, 0.5); }   // Schuppenborke
    return c;
  };
  const trunkTop = V && V.dead ? Math.floor(Hv * (1 - V.dead * 0.35)) : Hv * 0.93;
  const rv0 = (trunkW ? 0.37 : 0.13) / g.size;
  for (let y = 0; y < trunkTop; y++) {
    const [ox, oz] = off(y);
    for (const sg of y > forkY ? [1, -1] : [0]) {
      const x0 = cx + ox + Math.round(fd[0] * fOff(y) * sg), z0 = cz + oz + Math.round(fd[1] * fOff(y) * sg);
      if (!fine) {
        for (let dx = -trunkW; dx <= trunkW; dx++)
          for (let dz = -trunkW; dz <= trunkW; dz++)
            g.set(x0 + dx, by + y, z0 + dz, K.WOOD, V && y > topY ? vary(0x77716a, 0.08, hash3(x0 + dx, y, z0 + dz)) : vary(0x4a3a2f, 0.1, hash3(cx + dx, y, cz + dz)));
      } else trunkDisc(g, x0, by + y, z0, Math.max(0.5, rv0 * (1 - 0.6 * y / Hv) * (sg ? 0.72 : 1)), y > topY ? (x, yy, z) => vary(0x77716a, 0.08, hash3(x, yy, z)) : bark);
    }
  }
  if (fine && Hv * g.size > 6) rootFlares(g, cx, by, cz, rv0, bark, R);
  const crownBase = crownStart(g, Hv, R, 0);
  if (Hv * g.size > 6) trunkDetails(g, cx, by, cz, fine ? Math.ceil(rv0) : trunkW, crownBase, R);
  const period = Math.max(2, Math.round(Hv / 13));
  const sect = [];
  for (let w = 0; w < 64; w++) { const a = []; for (let s = 0; s < 8; s++) a.push((0.72 + R() * 0.42) * (V ? V.dense : 1)); sect.push(a); }
  const tint = R();
  let base = mixc(0x21412b, 0x2c4a2a, tint), tip = mixc(0x355d38, 0x3f6134, tint);
  if (V) { base = shade(base, V.bright); tip = shade(tip, V.bright); }
  for (let y = crownBase; y <= topY; y++) {
    const t = (y - crownBase) / (Hv - crownBase);
    const Rl = Rv * Math.pow(1 - t, 1.02);
    const ph = (y - crownBase) % period, wi = Math.floor((y - crownBase) / period) % 64;
    const Rr0 = Rl * (1 - 0.48 * (ph / period)) + 0.55 * q;
    const [ox, oz] = off(y);
    for (const sg of y > forkY ? [1, -1] : [0]) {
      const Rr = Rr0 * (sg ? 0.62 : 1), A = V ? V.asym.a : 0;
      const mx = cx + ox + Math.round(fd[0] * fOff(y) * sg), mz = cz + oz + Math.round(fd[1] * fOff(y) * sg);
      const Ri = Math.ceil(Rr * (1 + A));
      for (let dx = -Ri; dx <= Ri; dx++)
        for (let dz = -Ri; dz <= Ri; dz++) {
          const d = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
          let RrA = A ? Rr * (1 + A * Math.cos(ang - V.asym.dir)) : Rr;   // einseitige Krone (zum Licht)
          if (fine) RrA *= 0.86 + 0.24 * hash3(mx + dx, (by + y) >> 1, mz + dz);   // ausgefranste Astspitzen statt glatter Teller
          if (d > RrA) continue;
          const s = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 8;
          if (d > 1.2 * q && d > RrA * sect[wi][s]) continue;
          const outer = d > RrA - 1.6 * q;
          const x = mx + dx, z = mz + dz;
          if (outer && hash3(x, by + y, z) < 0.12) continue;
          let c = outer ? tip : base;
          c = vary(c, 0.13, hash3(mx + dx * 3, by + y, z));   // wie bisher: hash3(cx + dx * 3, …)
          if (ph === period - 1) c = shade(c, 0.82);
          if (winterFrost && outer && hash3(dx, y, dz + cx) < 0.08) c = mixc(c, 0xdfe8ef, 0.6);
          if (outer && t < 0.45 && hash3(x, by + y * 3, z) < (fine ? 0.01 : 0.03)) {          // Bartflechten in der unteren Krone
            c = vary(LICHEN, 0.08, hash3(dx, y, dz));
            if (g.size <= 0.5 && !g.get(x, by + y - 1, z)) g.set(x, by + y - 1, z, K.LEAF, vary(LICHEN, 0.1, hash3(dx, y, dz + 1)));
          }
          g.set(x, by + y, z, K.LEAF, c);
          if (fine && outer) {
            if (t > 0.1 && t < 0.85 && hash3(x, y * 5, z) < 0.2) {             // Behang: hängende Zweige unter den Ästen
              const n = 1 + (hash3(x, y, z * 7) < 0.4 ? 1 : 0);
              for (let k = 1; k <= n; k++) if (!g.get(x, by + y - k, z)) g.set(x, by + y - k, z, K.LEAF, shade(vary(base, 0.1, hash3(x, y - k, z)), 0.9));
            }
            if (t > 0.7 && hash3(x + 3, y, z) < 0.03 && !g.get(x, by + y - 1, z)) g.set(x, by + y - 1, z, K.LEAF, vary(0x6b4226, 0.1, hash3(x, y, z)));   // Zapfen
          }
        }
    }
  }
  if (!V || !V.dead) {
    for (const sg of V && V.fork ? [1, -1] : [0]) {
      const [ox, oz] = off(topY);
      const mx = cx + ox + Math.round(fd[0] * fOff(topY) * sg), mz = cz + oz + Math.round(fd[1] * fOff(topY) * sg);
      for (let y = topY + 1; y <= topY + 2 * q; y++) g.set(mx, by + y, mz, K.LEAF, tip);
    }
  }
}

// ---------- Weißtanne: silbergraue Rinde, waagrechte Astetagen, walzenförmig, flache Krone ----------
export function silverFir(g, cx, by, cz, Hv, Rv, R, winterFrost = false, V = null) {
  const q = fineQ(g), fine = q > 1;
  const trunkW = Rv / q > 9 ? 1 : 0;
  const off = (y) => (V ? [Math.round(V.lean[0] * y), Math.round(V.lean[1] * y)] : [0, 0]);
  const topY = V && V.dead ? Math.floor(Hv * (1 - V.dead)) : Hv;
  const bark = (x, y, z) => {
    let c = vary(0x8a877f, 0.08, hash3(x, y, z));
    if (fine && ((x * 3 + z * 5) & 3) === 0 && hash3(x, y >> 2, z) < 0.5) c = shade(c, 0.8);   // feine Längsrisse in der silbergrauen Rinde
    return c;
  };
  const rv0 = (trunkW ? 0.36 : 0.13) / g.size;
  const trunkTop = V && V.dead ? Math.floor(Hv * (1 - V.dead * 0.35)) : Hv * 0.95;
  for (let y = 0; y < trunkTop; y++) {
    const [ox, oz] = off(y);
    if (!fine) {
      for (let dx = -trunkW; dx <= trunkW; dx++)
        for (let dz = -trunkW; dz <= trunkW; dz++)
          g.set(cx + ox + dx, by + y, cz + oz + dz, K.WOOD, vary(0x8a877f, 0.08, hash3(cx + dx, y, cz + dz)));
    } else trunkDisc(g, cx + ox, by + y, cz + oz, Math.max(0.5, rv0 * (1 - 0.55 * y / Hv)), bark);
  }
  if (fine && Hv * g.size > 6) rootFlares(g, cx, by, cz, rv0, bark, R);
  const crownBase = crownStart(g, Hv, R, 0.04);
  if (Hv * g.size > 6) trunkDetails(g, cx, by, cz, fine ? Math.ceil(rv0) : trunkW, crownBase, R);
  const period = Math.max(2, Math.round(Hv / 10));
  const tint = R();
  let base = mixc(0x1c3a2c, 0x23402f, tint), tip = mixc(0x355847, 0x3d6150, tint);
  if (V) { base = shade(base, V.bright); tip = shade(tip, V.bright); }
  const sect = [];
  for (let w = 0; w < 64; w++) { const a = []; for (let s = 0; s < 8; s++) a.push((0.78 + R() * 0.3) * (V ? V.dense : 1)); sect.push(a); }
  for (let y = crownBase; y <= topY; y++) {
    const t = (y - crownBase) / (Hv - crownBase);
    let Rl = Rv * (t < 0.72 ? 0.92 - 0.3 * t : 0.7 * Math.pow(Math.max(0, (1 - t) / 0.28), 0.5));   // walzenförmig, oben stumpf
    if (V && V.flatTop && t > 0.86) Rl = Math.max(Rl, Rv * 0.5);                                     // Storchennest: alte Tanne mit flacher Spitze
    const ph = (y - crownBase) % period, wi = Math.floor((y - crownBase) / period) % 64;
    if (ph >= Math.ceil(period * 0.55) && t < 0.8) Rl = 0.6 * q;                                     // Lücke zwischen den Etagen
    const Rr = Rl * (1 - 0.3 * (ph / period)) + 0.5 * q, A = V ? V.asym.a : 0, Ri = Math.ceil(Rr * (1 + A));
    const [ox, oz] = off(y);
    for (let dx = -Ri; dx <= Ri; dx++)
      for (let dz = -Ri; dz <= Ri; dz++) {
        const d = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
        let RrA = A ? Rr * (1 + A * Math.cos(ang - V.asym.dir)) : Rr;
        if (fine) RrA *= 0.86 + 0.24 * hash3(cx + ox + dx, (by + y) >> 1, cz + oz + dz);
        if (d > RrA) continue;
        const s = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 8) % 8;
        if (d > 1.2 * q && d > RrA * sect[wi][s]) continue;
        const outer = d > RrA - 1.5 * q;
        const x = cx + ox + dx, z = cz + oz + dz;
        if (outer && hash3(x, by + y, z) < 0.1) continue;
        let c = vary(outer ? tip : base, 0.1, hash3(cx + ox + dx * 3, by + y, z));
        if (ph === 0) c = mixc(c, 0x8da698, 0.22);                       // silbrige Nadelunterseite
        if (winterFrost && outer && hash3(dx, y, dz + cx) < 0.08) c = mixc(c, 0xdfe8ef, 0.6);
        if (outer && t < 0.5 && hash3(x, by + y * 3, z) < (fine ? 0.012 : 0.035)) c = vary(LICHEN, 0.08, hash3(dx, y, dz));
        g.set(x, by + y, z, K.LEAF, c);
        // aufrechte Zapfen auf den oberen Ästen
        if (fine && outer && t > 0.75 && ph === period - 1 && hash3(x + 5, y, z) < 0.04)
          for (let k = 1; k <= 2; k++) if (!g.get(x, by + y + k, z)) g.set(x, by + y + k, z, K.LEAF, vary(0x5c4a3b, 0.08, hash3(x, y + k, z)));
      }
  }
}

// ---------- junge Buche: behält im Winter ihr rostbraunes Laub (Fotos Nov./Dez.) ----------
function sapling(g, cx, by, cz, Hv, R, winter) {
  const stem = 0x6f6a62;
  for (let y = 0; y < Hv; y++) g.set(cx, by + y, cz, K.TWIG, vary(stem, 0.1, hash3(cx, by + y, cz)));
  const n = 3 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) {
    const y0 = Math.floor(Hv * (0.3 + 0.65 * R())), a = R() * Math.PI * 2, L = 1 + Math.floor(R() * Math.max(1, Hv * 0.35));
    for (let k = 1; k <= L; k++) {
      const x = cx + Math.round(Math.cos(a) * k), z = cz + Math.round(Math.sin(a) * k), y = by + y0 + Math.floor(k * 0.4);
      g.set(x, y, z, K.TWIG, vary(stem, 0.1, hash3(x, y, z)));
      for (const [ox, oy, oz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]])
        if (R() < (winter ? 0.45 : 0.62) && !g.get(x + ox, y + oy, z + oz))
          g.set(x + ox, y + oy, z + oz, K.LEAF, winter ? vary(R() < 0.55 ? 0xb5652f : 0x96532f, 0.12, R()) : vary(0x6c9c3e, 0.12, R()));
    }
  }
}

// ---------- Laubbaum ohne Laub (Birke/Buche) bzw. mit Laub im Sommer ----------
function branchTree(g, cx, by, cz, Hv, R, type, season, bush = false, V = null) {
  const winter = season === 'winter';
  const q = fineQ(g), fine = q > 1;
  const trunkCol = type === 'birch' ? 0xe6e2d8 : 0x8a8781;
  const twigCol = type === 'birch' ? 0x5c3f37 : 0x6a625b;
  const leafCol = type === 'birch' ? 0x7fa443 : 0x5d8a3a;
  const lowBark = 1.3 / g.size;                                   // Birke: unten dunkle, rissige Borke
  const put = (x, y, z, rad) => {
    const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
    let c;
    if (rad >= 1 && !bush) {
      c = trunkCol;
      if (type === 'birch') {
        if (!fine) { if (hash3(xi, yi, zi) < 0.18) c = 0x2b2826; }
        else {
          if (yi % 4 === 0 && hash3(xi >> 1, yi, zi >> 1) < 0.6) c = 0x2b2826;                  // schwarze Querstreifen
          if (yi - by < lowBark * (0.7 + 0.5 * hash3(xi, 3, zi)) && hash3(xi, yi, zi) < 0.7) c = mixc(c, 0x3b3633, 0.75);
        }
      } else if (fine && hash3(xi >> 1, yi >> 1, zi) < 0.14) c = mixc(c, 0xb9b6ae, 0.6);         // Buche: hellere Flecken
      c = vary(c, 0.06, hash3(xi, yi, zi + 1));
    } else {
      c = vary(twigCol, 0.12, hash3(xi, yi, zi));
      if (winter && hash3(xi, yi, zi + 3) < 0.45) c = mixc(c, 0xe3eaf0, 0.65); // Raureif
    }
    const k = rad >= 1 ? K.WOOD : K.TWIG;
    if (fine) {
      const w = rad >= 1.5 ? (type === 'birch' ? 2 : 4) : rad >= 1 ? 2 : 1, o = -Math.floor((w - 1) / 2);
      for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < w; dz++) g.set(xi + o + dx, yi, zi + o + dz, k, c);
    } else if (rad >= 1.5 && type !== 'birch' && g.size <= 0.3) {
      for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) g.set(xi + dx, yi, zi + dz, k, c);
    } else g.set(xi, yi, zi, k, c);
  };
  const leaves = [];
  const grow = (x, y, z, dx, dy, dz, len, rad, depth) => {
    for (let s = 0; s < len * 2; s++) { put(x, y, z, rad); x += dx * 0.5; y += dy * 0.5; z += dz * 0.5; }
    if (depth <= 0) { leaves.push([x, y, z]); return; }
    const n = 2 + (R() < 0.45 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const ndx = dx + (R() - 0.5) * 1.5, ndy = dy + 0.25 + (R() - 0.2) * 0.6, ndz = dz + (R() - 0.5) * 1.5;
      const l = Math.hypot(ndx, ndy, ndz);
      grow(x, y, z, ndx / l, ndy / l, ndz / l, Math.max(2, Math.round(len * (0.62 + R() * 0.2))), rad - 0.7, depth - 1);
    }
  };
  const lx = V ? V.lean[0] * 3 : 0, lz = V ? V.lean[1] * 3 : 0;
  if (bush) {
    for (let i = 0; i < 4; i++) {
      const a = R() * Math.PI * 2;
      grow(cx, by, cz, Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5, Math.max(2, Math.round(Hv * 0.5)), 0, 2);
    }
  } else grow(cx, by, cz, (R() - 0.5) * 0.15 + lx, 1, (R() - 0.5) * 0.15 + lz, Math.round(Hv * 0.45), 1.6, fine ? 5 : 4);
  if (!winter)
    for (const [x, y, z] of leaves) {
      const r = (bush ? 1.6 : 2.2 + R() * 1.6) * (fine ? q * 0.8 : 1), ri = fine ? Math.ceil(r) : 3;   // grob wie bisher (±3)
      for (let dx = -ri; dx <= ri; dx++) for (let dy = -ri; dy <= ri; dy++) for (let dz = -ri; dz <= ri; dz++) {
        if (Math.hypot(dx, dy * 1.2, dz) > r) continue;
        const xi = Math.round(x + dx), yi = Math.round(y + dy), zi = Math.round(z + dz);
        if (hash3(xi, yi, zi) < 0.22 || g.get(xi, yi, zi)) continue;
        g.set(xi, yi, zi, K.LEAF, vary(leafCol, 0.14, hash3(xi, zi, yi)));
      }
    }
}

// Bodenfarbe der obersten Schicht
function groundColor(winter, x, z, ix, iz, t, s, bed, voxel, cover = 0) {
  const r = hash3(ix, iz, 1);
  if (bed) return vary(hash3(ix >> 1, iz >> 1, 2) < 0.5 ? 0x7d4a3b : 0x6e6258, 0.12, r);
  if (t && t.edge < 0) {
    const gravel = t.line.surface === 'gravel' || t.line.grade === 'grade2';
    if (winter) {
      let c = vary(0xe4eaf1, 0.03, r);
      if (t.line.grade !== 'path' && Math.abs(t.d - 0.85) < 0.28) c = vary(0xc9d2dd, 0.04, r);   // Reifenspuren
      if (t.line.grade === 'path') c = vary(0xd6dee8, 0.04, r);
      return c;
    }
    let c = gravel ? vary(0xaaa08c, 0.1, r) : vary(0x8b7458, 0.12, r);
    if (t.line.foot) {                                                                            // Fußweg: Erde, quer laufende Wurzeln
      c = vary(0x765c42, 0.12, r);
      if (voxel < 1 && noise2(x * 0.9 + z * 0.3, z * 2.6, 21) > 0.72) c = vary(0x4c3828, 0.1, r);
    } else if (!gravel && t.d < 0.35 && voxel < 1) c = vary(0x6f8a45, 0.12, r);                  // Grasnarbe in der Mitte
    if (t.edge > -0.5) c = mixc(c, 0x6f8a45, 0.4);
    return c;
  }
  const forest = 1 - openness(x, z);
  const beech = smoothstep(0.52, 0.62, beechZone(x, z));
  const moss = smoothstep(0.58, 0.68, noise2(x * 0.45, z * 0.45, 12));
  // Waldboden: Nadelstreu, leuchtende Moospolster, rotbraunes Buchenlaub (Fotos)
  let floor = vary(mixc(0x4f6a33, 0x6b5a3e, noise2(x * 0.2, z * 0.2, 4)), 0.12, r);
  if (moss > 0) floor = mixc(floor, vary(0x6e9a34, 0.1, r), moss);
  if (beech > 0) floor = mixc(floor, vary(hash3(ix, iz, 5) < 0.5 ? 0x8a4a2a : 0x9c5a32, 0.1, r), beech * 0.9);
  if (winter) {
    const snow = shade(vary(0xedf2f8, 0.025, r), 0.97 + 0.04 * noise2(x * 0.5, z * 0.5, 3));
    if (voxel > 0.5) return snow;
    let bare = forest < 0.75 ? 0 : smoothstep(0.56, 0.7, noise2(x * 0.4, z * 0.4, 14)) * smoothstep(0.75, 0.95, forest);   // unter dichten Kronen kaum Schnee
    // unter einzelnen Bäumen fängt die Krone den Schnee ab: Moos, Nadelstreu, dürres Gras schauen heraus
    if (cover > 0.1) bare = Math.max(bare, smoothstep(0.1, 0.5, cover) * (0.6 + 0.4 * noise2(x * 1.4, z * 1.4, 15)));
    if (bare <= 0) return snow;
    const under = forest > 0.5 ? floor : mixc(vary(0x8c8a55, 0.1, r), vary(0x5f7f34, 0.12, r), noise2(x * 0.9, z * 0.9, 16));
    return mixc(snow, shade(under, 0.85), Math.min(0.95, bare));
  }
  let c = vary(mixc(0x6a9a3e, 0x93a94e, noise2(x * 0.35, z * 0.35, 9)), 0.1, r);
  if (forest > 0.5) c = floor;
  return c;
}

// ---------- Nahe Bäume fein (12,5 cm): eigenes kleines Gitter je Baum, nur für die Darstellung ----------
export function buildFineTree(t, season) {
  const V = 0.125, winter = season === 'winter';
  const spread = t.kind === 'branch' ? t.Hv * 0.55 : t.Rv * 1.45;
  const W = Math.ceil(spread + t.Hv * 0.1 + 14), ny = t.Hv + 24;
  const g = new VoxelGrid({ nx: 2 * W + 1, ny, nz: 2 * W + 1, size: V, ox: t.x - (W + 0.5) * V, oy: t.baseY - 2 * V, oz: t.z - (W + 0.5) * V });
  const R = rng(t.seed);
  if (t.preDraw) for (let k = 0; k < t.preDraw; k++) R();                 // gleiche Zufallsfolge wie im groben Gitter (Höhe schon gezogen)
  if (t.kind === 'branch') branchTree(g, W, 2, W, t.Hv, R, t.sp, season, false, t.V);
  else {
    if (t.young) R();                                                      // Höhe junger Nadelbäume wurde schon gezogen
    (t.kind === 'fir' ? silverFir : spruce)(g, W, 2, W, t.Hv, t.Rv, R, winter, t.V);
  }
  if (winter) snowPass(g, {
    prob: { [K.LEAF]: 0.5, [K.WOOD]: 0.9, [K.TWIG]: 0.03 },
    mask: (x, y, z) => {
      if (g.get(x, y, z) !== K.WOOD) return true;
      let n = 0;
      if (g.get(x + 1, y, z)) n++; if (g.get(x - 1, y, z)) n++; if (g.get(x, y, z + 1)) n++; if (g.get(x, y, z - 1)) n++;
      return n >= 2;
    },
  });
  return g;
}

// ---------- Detailwelt (0,25 m) ----------
export function buildWorld(season, sites) {
  const winter = season === 'winter';
  const S = 0.25;
  const nx = Math.round((BOUNDS.x1 - BOUNDS.x0) / S), nz = Math.round((BOUNDS.z1 - BOUNDS.z0) / S);
  const g = new VoxelGrid({ nx, ny: 168, nz, size: S, ox: BOUNDS.x0, oy: -10, oz: BOUNDS.z0 });
  // nahe Bäume, Birken, Buchen, Gestrüpp: eigenes Gitter (biegt sich im Wind), Fußpunkte für den Shader
  const tg = new VoxelGrid({ nx, ny: 168, nz, size: S, ox: BOUNDS.x0, oy: -10, oz: BOUNDS.z0 });
  const bases = [];
  const top = new Int16Array(nx * nz);
  const bedMask = new Uint8Array(nx * nz);

  // Kronendach einzelner Bäume (Schneeabfang): 1 am Stamm, nach außen 0; Nadelbäume fangen mehr ab als kahle Laubbäume
  const covBins = new Map();
  for (const s of sites) {
    if (!inInner(s.x, s.z, -4)) continue;
    const k = Math.floor(s.x / 6) * 4096 + Math.floor(s.z / 6);
    (covBins.get(k) || covBins.set(k, []).get(k)).push(s);
  }
  const coverAt = (x, z) => {
    let c = 0;
    const bx = Math.floor(x / 6), bz = Math.floor(z / 6);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = covBins.get((bx + a) * 4096 + bz + b);
      if (L) for (const s of L) {
        const conifer = s.sp === 'spruce' || s.sp === 'fir' || !s.sp;
        const r = s.young ? 1.6 : conifer ? 2.5 + s.s * 1.2 : 2.6;
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < r) { const v = Math.pow(1 - d / r, 0.5) * (conifer ? 1 : winter ? 0.3 : 0.8); if (v > c) c = v; }
      }
    }
    return c;
  };
  const cover = new Float32Array(nx * nz);

  // --- Gelände ---
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      const x = g.wx(ix) + S / 2, z = g.wz(iz) + S / 2;
      const h = terrainH(x, z);
      top[ix + nx * iz] = clamp(Math.ceil((h - g.oy) / S) - 1, 1, g.ny - 40);
    }
  const T = (ix, iz) => top[clamp(ix, 0, nx - 1) + nx * clamp(iz, 0, nz - 1)];
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      const t = T(ix, iz);
      const lo = Math.min(t, T(ix - 1, iz), T(ix + 1, iz), T(ix, iz - 1), T(ix, iz + 1)) - 2;
      const x = g.wx(ix) + S / 2, z = g.wz(iz) + S / 2;
      const tr = trackAt(x, z), st = streamAt(x, z);
      const bed = st && !st.line.culvert && st.d < (st.line.small ? 0.35 : 0.7) && !(tr && tr.edge < 0.8);
      for (let y = Math.max(0, lo); y <= t; y++) {
        const depth = t - y;
        let c;
        if (depth === 0) { cover[ix + nx * iz] = coverAt(x, z); c = groundColor(winter, x, z, ix, iz, tr, st, bed, S, cover[ix + nx * iz]); }
        else if (winter && y > lo + 2 && !bed) c = vary(0xdfe6ee, 0.03, hash3(ix, y, iz));
        else if (depth < 3) c = vary(0x5b4433, 0.1, hash3(ix, y, iz));
        else c = vary(0x744a3b, 0.12, hash3(ix >> 1, y >> 1, iz >> 1)); // Buntsandstein
        g.set(ix, y, iz, K.GROUND, c);
      }
      if (bed) bedMask[ix + nx * iz] = 1;
    }

  const IX = (x) => g.vx(x), IZ = (z) => g.vz(z);
  const ground = (x, z) => T(IX(x), IZ(z)) + 1;
  const B = (x0, y0, z0, x1, y1, z1, k, c) => g.box(x0, y0, z0, x1, y1, z1, k, c);

  // --- Durchlässe (Rohre unter dem Weg, wo OSM Bäche/Gräben kreuzen) ---
  for (const s of STREAMS) {
    const p = s.pts;
    for (let i = 0; i < p.length - 1; i++)
      for (let k = 0; k <= 20; k++) {
        const x = lerp(p[i][0], p[i + 1][0], k / 20), z = lerp(p[i][1], p[i + 1][1], k / 20);
        if (!inInner(x, z, 1)) continue;
        const tr = trackAt(x, z);
        if (!tr || Math.abs(tr.edge - 0.9) > 0.15) continue;
        const ix = IX(x), iz = IZ(z), y = T(ix, iz);
        for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++)
          for (let dy = 0; dy <= 1; dy++) g.set(ix + dx, y + dy, iz + dz, K.SOLID, dx === 0 && dz === 0 && dy === 1 ? 0x222428 : vary(0x7d5446, 0.12, hash3(dx, dy, dz + i)));
      }
  }

  // --- Felsbrocken (Buntsandstein) ---
  const rock = (x, z, r, h) => {
    const cx = IX(x), cz = IZ(z), by = ground(x, z) - 1;
    const ri = Math.ceil(r / S), hi = Math.ceil(h / S);
    for (let dx = -ri; dx <= ri; dx++) for (let dz = -ri; dz <= ri; dz++) for (let dy = 0; dy <= hi; dy++) {
      const d = Math.hypot(dx / ri, dz / ri, dy / hi) + (hash3(cx + dx, dy, cz + dz) - 0.5) * 0.25;
      if (d > 1) continue;
      let c = vary(mixc(0x8a5141, 0x6f6660, hash3((cx + dx) >> 1, dy, (cz + dz) >> 1)), 0.1, hash3(dx, dy, dz));
      if (dy >= hi * 0.45 && hash3(cx + dx, dy, cz + dz + 9) < 0.6) c = vary(winter ? 0x4d6a30 : 0x5f8a32, 0.14, hash3(dx, dy, dz + 2));   // Moos (Fotos)
      g.set(cx + dx, by + dy, cz + dz, K.SOLID, c);
    }
  };
  const RR = rng(19);
  for (let i = 0; i < 70; i++) {
    const x = lerp(BOUNDS.x0 + 3, BOUNDS.x1 - 3, RR()), z = lerp(BOUNDS.z0 + 3, BOUNDS.z1 - 3, RR());
    const tr = trackAt(x, z);
    if ((tr && tr.edge < 1.5) || (Math.abs(x + 2) < 13 && Math.abs(z) < 6) || Math.hypot(x - SHED.c[0], z - SHED.c[1]) < 5) continue;
    rock(x, z, 0.35 + RR() * 0.7, 0.3 + RR() * 0.5);
  }
  [[-3, -7.4, 0.7, 0.6], [2.5, -7.6, 0.9, 0.7], [-8.5, -7.6, 0.6, 0.5], [7.5, -7.2, 0.8, 0.6], [-6, -9, 1.1, 0.8], [5, -10, 0.9, 0.7], [-1, -4.4, 0.4, 0.3], [11, -4.5, 0.45, 0.35]]
    .forEach(([x, z, r, h]) => rock(x, z, r, h));   // Steine an der Böschung hinter der Hütte

  // --- Feuerstelle: Ring aus großen roten Buntsandsteinen, Asche, Scheite, Grillrost (Fotos 2024–2026) ---
  {
    const cx = IX(FIRE[0]), cz = IZ(FIRE[1]), y = ground(FIRE[0], FIRE[1]);
    // Asche innen; im Winter darum ein ausgetauter Ring aus nasser Erde, der fleckig in den Schnee übergeht
    for (let dx = -9; dx <= 9; dx++) for (let dz = -9; dz <= 9; dz++) {
      const d = Math.hypot(dx, dz) + (hash3(cx + dx, cz + dz, 3) - 0.5) * 1.6, t = T(cx + dx, cz + dz);
      if (d < 2.6) g.set(cx + dx, t, cz + dz, K.GROUND, vary(0x2c2623, 0.15, hash3(dx, dz, 1)));
      else if (d < 4.8) g.set(cx + dx, t, cz + dz, K.GROUND, vary(winter ? 0x4a3d33 : 0x4e3e30, 0.1, hash3(dx, dz, 2)));
      else if (winter && d < 8.5 && hash3(cx + dx, cz + dz, 4) < smoothstep(8.5, 5, d))
        g.set(cx + dx, t, cz + dz, K.GROUND, vary(hash3(dx, dz, 5) < 0.4 ? 0x6e7a4a : 0x5a4a3c, 0.12, hash3(dx, dz, 6)));   // nasse Erde, braunes Gras
    }
    for (let i = 0; i < 10; i++) {                                 // 10 Brocken, je ca. 40–50 cm
      const a = (i / 10) * Math.PI * 2 + hash3(i, 1, 7) * 0.3, rr = 3.3;
      const sx = cx + Math.round(Math.cos(a) * rr), sz = cz + Math.round(Math.sin(a) * rr);
      const base = hash3(i, 2, 7) < 0.75 ? 0x8b4636 : 0x6e5f58, h = hash3(i, 3, 7) < 0.5 ? 2 : 1;
      for (let ox = 0; ox <= 1; ox++) for (let oz = 0; oz <= 1; oz++) for (let oy = 0; oy < h + (ox + oz === 0 ? 1 : 0); oy++)
        g.set(sx + ox - 1 + (Math.cos(a) > 0 ? 1 : 0), y + oy, sz + oz - 1 + (Math.sin(a) > 0 ? 1 : 0), K.SOLID, vary(base, 0.1, hash3(i, oy, ox + oz * 2)));
    }
    for (let i = -2; i <= 2; i++) { g.set(cx + i, y, cz + (i > 0 ? 1 : 0), K.SOLID, 0x1f1a17); g.set(cx, y, cz + i, K.SOLID, i === 2 ? 0xb08a5e : 0x2a211c); }
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 0; dz++)                // Grillrost auf den Steinen
      if ((dx + dz) % 2 === 0) g.set(cx + dx, y + 2, cz + dz, K.SOLID, 0x3a3b3d);
  }

  // --- Picknickgarnitur (massiv, seitlich vor dem Tisch-Giebel, Richtung Böschung) ---
  {
    const x0 = -6.6, z0 = -3.6, ix = IX(x0), iz = IZ(z0), y = ground(x0, z0 + 1);
    const W = (s) => (x, yy, z) => vary(0x8d7e6c, 0.08, hash3(x, yy, z + s));
    B(ix, y + 2, iz, ix + 2, y + 2, iz + 7, K.WOOD, W(1));
    for (const dz of [1, 5]) B(ix, y, iz + dz, ix + 1, y + 1, iz + dz + 1, K.WOOD, W(2));
    for (const bx of [ix - 2, ix + 4]) {
      B(bx, y + 1, iz, bx, y + 1, iz + 7, K.WOOD, W(3));
      for (const dz of [1, 6]) g.set(bx, y, iz + dz, K.WOOD, vary(0x6f6152, 0.08, hash3(dz, 17, 29)));
    }
  }

  // Hilfsfunktion: gedrehtes Rechteck (Gebäude aus OSM) -> Voxel-Schleife in lokalen Koordinaten
  const placeRect = (cx, cz, rot, L, D, fn) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const r = Math.hypot(L, D) / 2 + 1;
    for (let x = cx - r; x <= cx + r; x += S / 2)
      for (let z = cz - r; z <= cz + r; z += S / 2) {
        const u = (x - cx) * c + (z - cz) * s, v = -(x - cx) * s + (z - cz) * c;
        if (Math.abs(u) > L / 2 + 0.75 || Math.abs(v) > D / 2 + 0.75) continue;
        fn(IX(x), IZ(z), u, v);
      }
  };

  // Holzschopf und Klohäuschen: eigene Feinvoxel-Modelle mit Innenraum (src/outbuildings.js)

  // --- Holzpolter am Erdweg ---
  {
    const by = ground((LOGS.x0 + LOGS.x1) / 2, LOGS.z);
    const r = 1.25;
    const logs = [[0, 0], [2.5, 0], [5, 0], [1.25, 2.2], [3.75, 2.2], [2.5, 4.3]];
    for (const seg of [[LOGS.x0, LOGS.x0 + 4], [LOGS.x0 + 4.2, LOGS.x1]])
      for (const [dz, dy] of logs) {
        const cz = IZ(LOGS.z) - 2 + dz, cy = by + 1 + dy;
        const xs = IX(seg[0]) + Math.floor(hash3(dz * 3, dy, seg[0]) * 2), xe = IX(seg[1]) - Math.floor(hash3(dz, dy * 7, seg[1]) * 2);
        for (let x = xs; x <= xe; x++)
          for (let oz = -2; oz <= 2; oz++) for (let oy = -2; oy <= 2; oy++) {
            const d = Math.hypot(oz, oy);
            if (d > r + 0.2) continue;
            let c;
            if (x === xs || x === xe) c = d > r - 0.5 ? 0x6a5442 : vary(d < 0.6 ? 0xc79f6a : 0xdcb98a, 0.05, hash3(x, oy, oz));
            else c = vary(0x5e5044, 0.12, hash3(x, oy + cy, oz + cz));
            g.set(x, Math.round(cy + oy), Math.round(cz + oz), K.WOOD, c);
          }
      }
  }

  // --- Brennholzstapel unter schwarzen Planen im Zwickel der Wegkreuzung (Foto Nov. 2026) ---
  {
    const A = [45.2, 5.4], dir = [-0.635, -0.772], nrm = [-0.772, 0.635];
    for (const [s0, s1] of [[8.5, 14.5], [16, 19]])
      for (let s = s0; s <= s1; s += S / 2)
        for (let o = 3.6; o <= 4.6; o += S / 2) {
          const x = A[0] + dir[0] * s + nrm[0] * o, z = A[1] + dir[1] * s + nrm[1] * o;
          const tr = trackAt(x, z);
          if (tr && tr.edge < 0.5) continue;
          const ix = IX(x), iz = IZ(z), by = ground(x, z);
          const end = s - s0 < 0.3 || s1 - s < 0.3;
          for (let k = 0; k < 5; k++)
            g.set(ix, by + k, iz, K.WOOD, end ? vary(hash3(ix, k, iz) < 0.5 ? 0xd8b07c : 0xc29a68, 0.1, hash3(ix, k, iz + 1)) : vary(0x7e6650, 0.14, hash3(ix, k, iz)));
          g.set(ix, by + 5, iz, K.SOLID, vary(0x1d1f22, 0.08, hash3(ix, 5, iz)));                 // Plane
          if (o > 4.4) g.set(ix, by + 4, iz, K.SOLID, 0x1d1f22);
          if (hash3(ix, iz, 6) < 0.03) g.set(ix, by + 6, iz, K.SOLID, 0x7a6a62);                  // Steine auf der Plane
        }
  }

  // --- Wegweiser (Schwarzwaldverein, gelb) an der Wegkreuzung ---
  {
    const x = 43.2, z = 8.6, ix = IX(x), iz = IZ(z), y = ground(x, z);
    for (let h = 0; h < 9; h++) g.set(ix, y + h, iz, K.WOOD, vary(0x6e6152, 0.07, hash3(h, 17, 29)));
    for (let d = -3; d <= 3; d++) if (d) g.set(ix + d, y + 8 - (d < 0 ? 1 : 0), iz, K.SOLID, Math.abs(d) === 3 ? 0xd9a91a : 0xf0c12a);
    g.set(ix, y + 6, iz + 1, K.SOLID, 0xf4f4f0); g.set(ix, y + 5, iz + 1, K.SOLID, 0xc0392b);
  }

  // --- Hackklotz mit Axt vor dem Schopf ---
  {
    const x = SHED.c[0] - 3.4, z = SHED.c[1] - 1.2, ix = IX(x), iz = IZ(z), y = ground(x, z);
    for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) { g.set(ix + dx, y, iz + dz, K.WOOD, 0x6b5543); g.set(ix + dx, y + 1, iz + dz, K.WOOD, 0xc9a477); }
    g.set(ix, y + 2, iz, K.SOLID, 0x8d9296); g.set(ix + 1, y + 2, iz, K.WOOD, 0x9c7445); g.set(ix + 2, y + 2, iz, K.WOOD, 0x9c7445);
  }

  // --- Nahe Bäume (einzeln) ---
  // Im 25-cm-Gitter für Kollision, Schnee, Sichtprüfung; dargestellt werden sie fein (12,5 cm, buildFineTree).
  // nearIdx merkt sich ihre Voxel, damit main.js sie beim Meshen des groben Gitters weglässt.
  const near = [], fineTrees = [], nearIdx = [];
  const rec = { size: tg.size, sy: tg.sy, get: (x, y, z) => tg.get(x, y, z),
    set: (x, y, z, k, c) => { if (tg.inb(x, y, z)) { tg.set(x, y, z, k, c); nearIdx.push(tg.idx(x, y, z)); } } };
  // Abwechslung je Baum: Schiefstand, einseitige Krone (meist zur Lichtung), Zwiesel, dürre Spitze, Dichte, Helligkeit
  const treeVar = (x, z, young, seed) => {
    const r = rng(seed * 7 + 13), a = r() * Math.PI * 2, tilt = r() < 0.3 ? 0.03 + r() * 0.06 : r() * 0.02;
    const toOpen = Math.atan2(2.5 - z, -2 - x);
    return { lean: [Math.cos(a) * tilt, Math.sin(a) * tilt], asym: { a: 0.08 + r() * 0.3, dir: r() < 0.65 ? toOpen + (r() - 0.5) * 0.8 : r() * Math.PI * 2 },
      fork: !young && r() < 0.08, forkDir: r() * Math.PI * 2, dead: !young && r() < 0.07 ? 0.08 + r() * 0.14 : 0,
      dense: 0.86 + r() * 0.26, bright: 0.84 + r() * 0.3, flatTop: !young && r() < 0.35 };
  };
  for (const s of sites) {
    if (s.d >= NEAR_TREE_R || !inInner(s.x, s.z, 4)) continue;
    near.push(s);
    const ix = IX(s.x), iz = IZ(s.z), y = ground(s.x, s.z);
    const seed = Math.floor(s.x * 1000 + s.z * 7), TR = rng(seed), V = treeVar(s.x, s.z, s.young, seed);
    const conifer = s.sp === 'fir' ? silverFir : spruce;
    const spec = { x: g.wx(ix) + S / 2, z: g.wz(iz) + S / 2, baseY: g.wy(y), seed, V, sp: s.sp };
    if (s.sp === 'beech' || s.sp === 'birch') {
      const Hv = Math.floor((s.young ? 5 + s.s * 4 : 11 + s.s * 8) / S);
      branchTree(rec, ix, y, iz, Hv, TR, s.sp, season, false, V);
      fineTrees.push({ ...spec, kind: 'branch', Hv: Hv * 2 });
    } else {
      // gleiche Zufallsfolge wie bisher: Höhe junger Bäume wird zuerst gezogen
      const H = s.young ? 8 + Math.floor(TR() * 14) : Math.floor((10 + s.s * 9) / S), Rv = s.young ? H * 0.33 + 1 : Math.min(13, H * 0.2 + 1);
      conifer(rec, ix, y, iz, H, Rv, TR, winter, V);
      fineTrees.push({ ...spec, kind: s.sp === 'fir' ? 'fir' : 'spruce', Hv: H * 2, Rv: Rv * 2, young: s.young });
    }
    bases.push([s.x, s.z, g.wy(y), s.young ? 2 : 5]);
  }
  // Birken & Buchen am Lichtungsrand (Fotos)
  const BT = rng(900);
  let placed = 0;
  for (let i = 0; i < 400 && placed < 12; i++) {
    const a = BT() * Math.PI * 2, x = -5 + Math.cos(a) * 21 * (1.02 + BT() * 0.15), z = 2.5 + Math.sin(a) * 10 * (1.05 + BT() * 0.2);
    if (!inInner(x, z, 3)) continue;
    const tr = trackAt(x, z);
    if ((tr && tr.edge < 2.5) || Math.hypot(x - SHED.c[0], z - SHED.c[1]) < 5 || Math.hypot(x - KLO.c[0], z - KLO.c[1]) < 4) continue;
    const TR = rng(950 + i), Hv = Math.floor((8 + TR() * 6) / S), sp = BT() < 0.6 ? 'birch' : 'beech', V = treeVar(x, z, false, 950 + i);
    branchTree(rec, IX(x), ground(x, z), IZ(z), Hv, TR, sp, season, false, V);
    fineTrees.push({ kind: 'branch', sp, x: g.wx(IX(x)) + S / 2, z: g.wz(IZ(z)) + S / 2, baseY: g.wy(ground(x, z)), seed: 950 + i, V, Hv: Hv * 2, preDraw: 1 });
    bases.push([x, z, g.wy(ground(x, z)), 6]);
    placed++;
  }
  // Gestrüpp am Rand der Lichtung und an der Böschung
  const BR = rng(31);
  for (let i = 0; i < 160; i++) {
    const x = lerp(BOUNDS.x0 + 2, BOUNDS.x1 - 2, BR()), z = lerp(BOUNDS.z0 + 2, BOUNDS.z1 - 2, BR());
    const o = openness(x, z);
    if (o < 0.05 || o > 0.7) continue;
    const tr = trackAt(x, z);
    if ((tr && tr.edge < 1.2) || Math.hypot(x - SHED.c[0], z - SHED.c[1]) < 4 || Math.hypot(x - KLO.c[0], z - KLO.c[1]) < 3) continue;
    if (Math.abs(x + 2) < 11 && z > -5 && z < 5) continue;
    branchTree(tg, IX(x), ground(x, z), IZ(z), 4 + Math.floor(BR() * 4), BR, 'beech', season, true);
    bases.push([x, z, g.wy(ground(x, z)), 2]);
  }


  // --- Unterholz und Bodenpflanzen nach den Fotos (Nov./Dez. 2026) ---
  // junge Buchen mit rostbraunem Winterlaub, Fichten-/Tannen-Jungwuchs, Heidelbeere, Rippenfarn,
  // Adlerfarn (im Winter braun), Brombeere, Weidenröschen mit Samenwolle, dürres Gras, Totholz mit Moos und Pilzen
  const pathDist = (x, z) => {
    let best = 99;
    for (const p of FOOTPATHS) for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return best;
  };
  const vegFree = (x, z, streamMin = 1.2) => {
    if (!inInner(x, z, 2)) return false;
    const tr = trackAt(x, z);
    if (tr && tr.edge < 0.7) return false;
    const st = streamAt(x, z);
    if (st && st.d < streamMin) return false;
    if (x > PAD.x0 - 0.5 && x < PAD.x1 + 0.5 && z > PAD.z0 - 0.3 && z < PAD.z1 + 0.5) return false;   // Plateau vor der Hütte
    if (Math.hypot(x - SHED.c[0], z - SHED.c[1]) < 4.6 || Math.hypot(x - KLO.c[0], z - KLO.c[1]) < 2.8) return false;
    if (Math.hypot(x - FIRE[0], z - FIRE[1]) < 3) return false;
    if (x > LOGS.x0 - 1.5 && x < LOGS.x1 + 1.5 && Math.abs(z - LOGS.z) < 2) return false;
    return pathDist(x, z) > 0.8;
  };
  const occupied = (ix, y, iz) => g.get(ix, y, iz) || tg.get(ix, y, iz);
  const VR = rng(77);
  const leaf = (G, x, y, z, c) => { if (!occupied(x, y, z)) G.set(x, y, z, K.LEAF, c); };
  // Unterholz als Standortliste (Modelle im 12,5-cm-Raster: src/undergrowth.js, per Instancing in main.js):
  // je Pflanze Art, x, y (Bodenoberkante), z, Drehung 0..3, Zufall
  const plants = [], plantCell = new Set();
  const plant = (kind, jx, jz, R) => {
    const jy = T(jx, jz) + 1;
    if (occupied(jx, jy, jz) || plantCell.has(jx + nx * jz)) return false;
    plantCell.add(jx + nx * jz);
    plants.push(PLANT_KINDS.indexOf(kind), g.wx(jx) + S / 2, g.wy(jy), g.wz(jz) + S / 2, Math.floor(R() * 4), R());
    return true;
  };
  const brackenStand = (ix, iz, n, spread, R) => {
    for (let c = 0; c < n; c++) {
      const jx = ix + Math.round((R() - 0.5) * spread), jz = iz + Math.round((R() - 0.5) * spread);
      if (vegFree(g.wx(jx) + S / 2, g.wz(jz) + S / 2, 0.8)) plant('bracken', jx, jz, R);
    }
  };
  const veg = { saplings: 0, young: 0, ferns: 0, bracken: 0, bramble: 0, fireweed: 0, bilberry: 0, logs: 0 };
  for (let i = 0; i < 9000; i++) {
    const x = lerp(BOUNDS.x0 + 2, BOUNDS.x1 - 2, VR()), z = lerp(BOUNDS.z0 + 2, BOUNDS.z1 - 2, VR());
    const o = openness(x, z), r = VR();
    const ix = IX(x), iz = IZ(z), y = ground(x, z);
    if (occupied(ix, y, iz)) continue;
    const beech = beechZone(x, z), slope = z < -5 && z > -12;                               // Böschung hinter der Hütte
    if (r < 0.012 && o < 0.45 && vegFree(x, z)) {                                             // junge Buche
      sapling(tg, ix, y, iz, 3 + Math.floor(VR() * 6), VR, winter);
      bases.push([x, z, g.wy(y), 1.5]); veg.saplings++;
    } else if (r < 0.02 && o < 0.4 && vegFree(x, z)) {                                        // Fichten-/Tannen-Jungwuchs
      const H = 2 + Math.floor(VR() * 4);
      (VR() < 0.4 ? silverFir : spruce)(tg, ix, y, iz, H, H * 0.45 + 0.6, VR, winter);
      bases.push([x, z, g.wy(y), 1]); veg.young++;
    } else if (r < 0.05 && o < 0.5 && vegFree(x, z, 0.6)) {                                   // Rippenfarn (immergrün)
      plant('ribfern', ix, iz, VR);
      veg.ferns++;
    } else if (r < 0.085 && o > 0.05 && o < 0.75 && vegFree(x, z)) {                          // Adlerfarn-Gruppe
      brackenStand(ix, iz, 4 + Math.floor(VR() * 5), 8, VR);
      veg.bracken++;
    } else if (r < 0.1 && (o > 0.1 && o < 0.7 || slope) && vegFree(x, z, 0.9)) {               // Brombeere
      plant('bramble', ix, iz, VR);
      if (VR() < 0.5) plant('bramble', ix + Math.round((VR() - 0.5) * 6), iz + Math.round((VR() - 0.5) * 6), VR);
      veg.bramble++;
    } else if (r < 0.115 && o > 0.3 && o < 0.85 && vegFree(x, z)) {                            // Weidenröschen
      for (let c = 0; c < 1 + VR() * 2; c++) plant('fireweed', ix + Math.round((VR() - 0.5) * 6), iz + Math.round((VR() - 0.5) * 6), VR);
      veg.fireweed++;
    } else if (r < 0.15 && o < 0.35 && vegFree(x, z, 0.8)) {                                   // Heidelbeer-Teppich
      const rad = 3 + VR() * 6;
      for (let dx = -Math.ceil(rad); dx <= rad; dx++) for (let dz = -Math.ceil(rad); dz <= rad; dz++) {
        if (Math.hypot(dx, dz) > rad * (0.7 + 0.3 * hash3(dx, dz, ix))) continue;
        const jx = ix + dx, jz = iz + dz, jy = T(jx, jz) + 1;
        if (((jx | jz) & 1) || hash3(jx, jz, 41) > (winter ? 0.45 : 0.75) || occupied(jx, jy, jz)) continue;   // Sträucher im 50-cm-Abstand
        const tr = trackAt(g.wx(jx), g.wz(jz));
        if (tr && tr.edge < 0.5) continue;
        plant('bilberry', jx, jz, VR);
      }
      veg.bilberry++;
    } else if (r < 0.154 && o < 0.4 && beech > 0.45 && vegFree(x, z)) {                        // Totholz mit Moos und Baumpilzen
      const a = VR() * Math.PI, L = Math.round((2.5 + VR() * 2.5) / S);
      for (let k = 0; k < L; k++) {
        const px = x + Math.cos(a) * k * S, pz = z + Math.sin(a) * k * S;
        if (!vegFree(px, pz, 0.8)) break;
        const jx = IX(px), jz = IZ(pz), jy = ground(px, pz);
        for (let dy = 0; dy <= 1; dy++) {
          g.set(jx, jy + dy, jz, K.WOOD, vary(0x5a4a3a, 0.12, hash3(jx, dy, jz)));
          g.set(jx + (Math.abs(Math.sin(a)) > 0.7 ? 1 : 0), jy + dy, jz + (Math.abs(Math.sin(a)) > 0.7 ? 0 : 1), K.WOOD, vary(0x4e4034, 0.12, hash3(jx, dy, jz + 1)));
        }
        if (hash3(jx, jz, 51) < 0.6) g.set(jx, jy + 2, jz, K.LEAF, vary(0x5f8a32, 0.14, hash3(jx, jz, 52)));
        if (hash3(jx, jz, 53) < 0.12) g.set(jx - 1, jy + 1, jz - 1, K.SOLID, vary(0xd8c8a8, 0.08, hash3(jx, jz, 54)));
      }
      veg.logs++;
    } else if (winter && r < 0.2 && o > 0.15 && o < 0.8 && vegFree(x, z)) {                    // dürres Gras ragt aus dem Schnee
      for (let c = 0; c < 5; c++) plant('grass', ix + Math.round((VR() - 0.5) * 4), iz + Math.round((VR() - 0.5) * 4), VR);
    }
  }

  // --- Adlerfarn-Bestände an Wald- und Lichtungsrändern und an der Böschung (eigener Zufall, damit das übrige Unterholz bleibt) ---
  const FR = rng(78);
  for (let i = 0; i < 2600; i++) {
    const x = lerp(BOUNDS.x0 + 3, BOUNDS.x1 - 3, FR()), z = lerp(BOUNDS.z0 + 3, BOUNDS.z1 - 3, FR());
    const o = openness(x, z), slope = z < -5 && z > -12;
    const edge = o > 0.2 && o < 0.92;                                          // Saum zwischen Wald und Lichtung
    const patch = fbm2(x * 0.09, z * 0.09, 2, 91);                             // Farn wächst fleckig in Herden
    if (!(edge || slope) || patch < 0.52 || !vegFree(x, z)) continue;
    brackenStand(IX(x), IZ(z), 5 + Math.floor(FR() * 6), 9, FR);
    veg.bracken++;
  }

  // --- Wasserflächen: Bach mit veränderlichem Pegel, Pfützen auf dem Erdweg (src/water.js) ---
  // je Feld: x, z, Bezugshöhe, Fließrichtung x/z, Art (0 Bachbett, 1 Ufer, 2 Pfütze), Zufallswert
  const water = [];
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      const x = g.wx(ix) + S / 2, z = g.wz(iz) + S / 2;
      const st = streamAt(x, z), tr = trackAt(x, z);
      if (st && !st.line.culvert && !(tr && tr.edge < 0.8)) {
        const w = st.line.small ? 0.35 : 0.7;
        if (st.d < w + 0.9) {
          const tb = clamp(Math.ceil((terrainH(st.px, st.pz) - g.oy) / S) - 1, 1, g.ny - 40);
          water.push(g.wx(ix), g.wz(iz), g.wy(tb + 2), st.sx, st.sz, st.d < w ? 0 : 1, hash3(ix >> 1, iz >> 1, 6));
          continue;
        }
      }
      if (tr && tr.edge < -0.15 && !tr.line.foot) {
        const rut = tr.line.grade !== 'path' && Math.abs(tr.d - 0.85) < 0.3;
        const need = fbm2(x * 0.55, z * 0.55, 2, 13) - (rut ? 0.1 : 0);
        if (need < 0.38) water.push(g.wx(ix), g.wz(iz), g.wy(T(ix, iz) + 1) + 0.025, 0, 0, 2, need / 0.38);
      }
    }

  // --- Gräser, Blumen, Lupinen (Sommer) ---
  const GR = rng(55);
  for (let iz = 2; iz < nz - 2; iz++)
    for (let ix = 2; ix < nx - 2; ix++) {
      const x = g.wx(ix), z = g.wz(iz), t = T(ix, iz);
      if (g.get(ix, t + 1, iz) || tg.get(ix, t + 1, iz) || plantCell.has(ix + nx * iz)) continue;
      const tr = trackAt(x, z);
      if ((tr && tr.edge < 0) || (streamAt(x, z)?.d ?? 9) < 0.9) continue;
      if (Math.abs(x) < 4.5 && Math.abs(z) < 3.2) continue;
      const r = GR();
      if (winter) {
        if (r < 0.003 && z < -5) plant('grass', ix, iz, GR);
      } else {
        const edge = tr && tr.edge > 0.2 && tr.edge < 1.4;
        if (edge && r < 0.018) {
          plant('lupine', ix, iz, GR);
        } else if (r < 0.07 * (0.3 + openness(x, z))) plant('grass', ix, iz, GR);
        else if (r < 0.082 && openness(x, z) > 0.5) plant('flower', ix, iz, GR);
      }
    }

  // --- Winter: Schnee auf Objekten, Fußspuren ---
  if (winter) {
    for (const G of [g, tg])
      snowPass(G, {
        prob: { [K.LEAF]: 0.5, [K.WOOD]: 0.9, [K.ROOF]: 0.95, [K.SOLID]: 0.75, [K.TWIG]: 0.03, [K.ICE]: 0.3 },
        mask: (x, y, z) => {
          if (Math.hypot(G.wx(x) - FIRE[0], G.wz(z) - FIRE[1]) < 2.1) return false;      // am Feuer taut der Schnee
          if (G.get(x, y, z) !== K.WOOD) return true;
          let n = 0;
          if (G.get(x + 1, y, z)) n++; if (G.get(x - 1, y, z)) n++; if (G.get(x, y, z + 1)) n++; if (G.get(x, y, z - 1)) n++;
          return n >= 2;
        },
      });
    const paths = FOOTPATHS;
    for (const p of paths)
      for (let i = 0; i < p.length - 1; i++) {
        const [ax, az] = p[i], [bx, bz] = p[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const nxv = -(bz - az) / len, nzv = (bx - ax) / len;
        for (let s = 0; s < len; s += 0.36) {
          const side = Math.round(s / 0.36) % 2 ? 0.14 : -0.14;
          const x = ax + (bx - ax) * (s / len) + nxv * side, z = az + (bz - az) * (s / len) + nzv * side;
          const ix = IX(x), iz = IZ(z);
          for (let y = T(ix, iz) + 4; y >= T(ix, iz) - 1; y--) {
            const k = g.get(ix, y, iz);
            if (k === K.GROUND || k === K.SNOW) { g.set(ix, y, iz, k, vary(0xc6d0dc, 0.04, hash3(ix, iz, 3))); break; }
          }
        }
      }
  }

  return {
    grid: g, trees: tg, bases, near, fineTrees, nearIdx, water: new Float32Array(water), bedMask, veg, cover, plants: new Float32Array(plants),
    firePit: [FIRE[0], g.wy(T(IX(FIRE[0]), IZ(FIRE[1])) + 1) + 0.05, FIRE[1]],
    groundAt: (x, z) => g.wy(T(IX(x), IZ(z)) + 1),
  };
}

// ---------- Fernlandschaft (1 m, ±180 m) ----------
// Ring mit 0,5 m um die Detailwelt (weicher Übergang 25 cm -> 50 cm -> 1 m), danach Fernbereich
export const MID = { x0: BOUNDS.x0 - 32, x1: BOUNDS.x1 + 32, z0: BOUNDS.z0 - 32, z1: BOUNDS.z1 + 32 };
export const inMid = (x, z, m = 0) => x > MID.x0 + m && x < MID.x1 - m && z > MID.z0 + m && z < MID.z1 - m;

export function buildFar(season) {
  return buildBand(season, { S: 1, x0: -FAR, x1: FAR, z0: -FAR, z1: FAR, skip: (x, z) => inMid(x, z), detail: 0.6 });
}
export function buildMid(season) {
  return buildBand(season, { S: 0.5, SY: 0.25, ...MID, skip: (x, z) => inInner(x, z), detail: 0.85 });   // 50 cm breit, 25 cm hoch
}

/** Gelände-Band in Voxelgröße S über [x0,x1]×[z0,z1], ohne den inneren Bereich skip(x, z) */
function buildBand(season, { S, SY = S, x0, x1, z0, z1, skip, detail }) {
  const winter = season === 'winter';
  const nx = Math.round((x1 - x0) / S), nz = Math.round((z1 - z0) / S);
  // Höhenbereich bestimmen
  let mn = 1e9, mx = -1e9;
  for (let x = x0; x <= x1; x += 4) for (let z = z0; z <= z1; z += 4) { const h = demAt(x, z); mn = Math.min(mn, h); mx = Math.max(mx, h); }
  const oy = Math.floor(mn) - 8, ny = Math.ceil((mx - mn + 26) / SY);
  const g = new VoxelGrid({ nx, ny, nz, size: S, sy: SY, ox: x0, oy, oz: z0 });
  const top = new Int16Array(nx * nz);
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      const x = g.wx(ix) + S / 2, z = g.wz(iz) + S / 2;
      top[ix + nx * iz] = clamp(Math.ceil((terrainH(x, z, detail) - oy) / SY) - 1, 0, ny - Math.ceil(6 / SY));
    }
  const T = (ix, iz) => top[clamp(ix, 0, nx - 1) + nx * clamp(iz, 0, nz - 1)];
  const R = rng(Math.round(S * 100) + 3);
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      const x = g.wx(ix), z = g.wz(iz), cx = x + S / 2, cz = z + S / 2;
      if (skip(cx, cz)) continue;
      const t = T(ix, iz);
      const lo = Math.min(T(ix - 1, iz), T(ix + 1, iz), T(ix, iz - 1), T(ix, iz + 1)) - 1;
      const tr = trackAt(cx, cz), st = streamAt(cx, cz);
      const bed = st && !st.line.culvert && st.d < (st.line.small ? 0.35 : 0.7) + S * 0.3 && !(tr && tr.edge < 0.8);
      for (let y = Math.max(0, Math.min(lo, t)); y <= t; y++) {
        const r = hash3(ix, iz, y);
        let c;
        if (y === t) c = groundColor(winter, x, z, ix, iz, tr, st, bed, S);
        else c = winter && y > lo + 1 ? vary(0xdde4ec, 0.03, r) : vary(0x6b4a3c, 0.1, r);
        g.set(ix, y, iz, K.GROUND, c);
      }
      if (bed) g.set(ix, t + 1, iz, winter && hash3(ix, iz, 4) < 0.6 ? K.ICE : K.WATER, winter ? 0xcfe2ee : 0x5b8aa0);
      // im 50-cm-Ring: im Sommer Grasbüschel auf offenen Flächen (wie in der Detailwelt, nur gröber)
      else if (S < 1 && !winter && !(tr && tr.edge < 0) && R() < 0.05 * (0.3 + openness(cx, cz))) g.set(ix, t + 1, iz, K.LEAF, vary(0x88ad52, 0.12, R()));
    }
  const inBand = (x, z, m) => x > x0 + m && x < x1 - m && z > z0 + m && z < z1 - m && !skip(x, z);
  // Felsen (OSM natural=cliff): Buntsandstein-Wände
  for (const pts of GEO.cliffs)
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      for (let s = 0; s < len; s += 0.7 * S) {
        const x = lerp(pts[i][0], pts[i + 1][0], s / len), z = lerp(pts[i][1], pts[i + 1][1], s / len);
        if (!inBand(x, z, 1)) continue;
        const ix = g.vx(x), iz = g.vz(z), t = T(ix, iz), h = Math.round((2 + Math.floor(hash3(ix, iz, 5) * 5)) / SY);
        for (let dx = -1; dx <= 1; dx++) for (let y = t; y <= t + h; y++)
          g.set(ix + dx, y, iz, K.SOLID, vary(hash3(ix, y >> 1, iz) < 0.6 ? 0x8a5243 : 0x6e6560, 0.12, hash3(ix + dx, y, iz)));
      }
    }
  // Wasserfall (OSM): Gischt und Steinstufe
  for (const p of GEO.pois.filter((q) => q.type === 'waterfall')) {
    const [x, z] = p.p;
    if (!inBand(x, z, 3)) continue;
    const ix = g.vx(x), iz = g.vz(z), t = T(ix, iz), k = Math.round(1 / S), ky = Math.round(1 / SY);
    for (let dx = -2 * k; dx <= 2 * k; dx++) for (let dz = -k; dz <= k; dz++) for (let y = t; y <= t + 3 * ky; y++)
      g.set(ix + dx, y, iz + dz - 2 * k, K.SOLID, vary(0x7d4a3b, 0.12, hash3(dx, y, dz)));
    for (let y = t + 1; y <= t + 4 * ky; y++) g.set(ix, y, iz - k, winter ? K.ICE : K.WATER, winter ? 0xdbeaf3 : 0x9cc4d8);
  }
  if (winter) snowPass(g, { prob: { [K.SOLID]: 0.7 } });
  return {
    grid: g,
    inside: (x, z) => x > x0 && x < x1 && z > z0 && z < z1,
    heightAt: (x, z) => (x > x0 && x < x1 && z > z0 && z < z1 ? g.wy(T(g.vx(x), g.vz(z)) + 1) : demAt(x, z)),
  };
}

// ---------- Horizont (6 m, bis ±720 m): Gelände aus EU-DEM, Wald als Kronendach ----------
export function buildHorizon(season) {
  const winter = season === 'winter';
  const S = 6, n = Math.round((HORIZON * 2) / S);
  let mn = 1e9, mx = -1e9;
  for (let x = -HORIZON; x <= HORIZON; x += 24) for (let z = -HORIZON; z <= HORIZON; z += 24) { const h = demAt(x, z); mn = Math.min(mn, h); mx = Math.max(mx, h); }
  const oy = Math.floor(mn / S) * S - 3 * S, ny = Math.ceil((mx - oy) / S) + 4;
  const g = new VoxelGrid({ nx: n, ny, nz: n, size: S, ox: -HORIZON, oy, oz: -HORIZON });
  const top = new Int16Array(n * n);
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) top[ix + n * iz] = clamp(Math.ceil((demAt(g.wx(ix) + S / 2, g.wz(iz) + S / 2) - oy) / S) - 1, 0, ny - 3);
  const T = (ix, iz) => top[clamp(ix, 0, n - 1) + n * clamp(iz, 0, n - 1)];
  for (let iz = 0; iz < n; iz++)
    for (let ix = 0; ix < n; ix++) {
      const x = g.wx(ix), z = g.wz(iz);
      if (x >= -FAR + 2 && x + S <= FAR - 2 && z >= -FAR + 2 && z + S <= FAR - 2) continue;
      const t = T(ix, iz);
      const lo = Math.min(T(ix - 1, iz), T(ix + 1, iz), T(ix, iz - 1), T(ix, iz + 1)) - 1;
      for (let y = Math.max(0, Math.min(lo, t)); y <= t; y++)
        g.set(ix, y, iz, K.GROUND, winter ? vary(0xe3e9f0, 0.04, hash3(ix, y, iz)) : vary(0x5d7a3a, 0.08, hash3(ix, y, iz)));
      // Kronendach: fast überall Wald, einzelne Lichtungen
      const clearing = fbm2(x * 0.006, z * 0.006, 3, 77) > 0.66;
      if (!clearing) {
        const r = hash3(ix, iz, 9);
        let c = winter ? mixc(0x2c4430, 0xd9e2ea, r * 0.55) : vary(mixc(0x22402a, 0x335a33, r), 0.08, r);
        g.set(ix, t + 1, iz, K.LEAF, c);
        if (hash3(ix, iz, 10) < 0.35) g.set(ix, t + 2, iz, K.LEAF, winter ? mixc(0x2f4a33, 0xe2e9ef, hash3(ix, iz, 11) * 0.7) : shade(c, 1.1));
      }
    }
  return { grid: g };
}

// ---------- Baumvarianten für Instancing ----------
export function treeVariant(i, voxel, season) {
  const winter = season === 'winter';
  const R = rng(1000 + i * 31 + (voxel < 1 ? 0 : 500));
  const kind = i < 6 ? 'spruce' : i < 8 ? 'fir' : i < 10 ? 'beech' : 'birch';
  if (kind === 'beech' || kind === 'birch') {
    const Hm = kind === 'birch' ? 13 + R() * 5 : 17 + R() * 7;
    const Hv = Math.max(6, Math.round(Hm / voxel)), n = Math.ceil(Hv * 1.3) + 6, ny = Math.ceil(Hv * 1.45) + 6;
    const g = new VoxelGrid({ nx: n, ny, nz: n, size: voxel, ox: -n * voxel / 2, oy: 0, oz: -n * voxel / 2 });
    branchTree(g, Math.floor(n / 2), 0, Math.floor(n / 2), Hv, R, kind, season);
    if (winter) snowPass(g, { prob: { [K.TWIG]: 0.04, [K.WOOD]: 0.3 }, seed: i });
    return { grid: g, height: Hm };
  }
  const Hm = 15 + R() * 9;
  const Hv = Math.round(Hm / voxel), Rv = Math.max(2, Math.round((Hm * 0.2 + 0.4) / voxel));
  const n = Rv * 2 + 5, ny = Hv + 6;
  const g = new VoxelGrid({ nx: n, ny, nz: n, size: voxel, ox: -n * voxel / 2, oy: 0, oz: -n * voxel / 2 });
  (kind === 'fir' ? silverFir : spruce)(g, Math.floor(n / 2), 0, Math.floor(n / 2), Hv, Rv, R, winter);
  if (winter) snowPass(g, { prob: { [K.LEAF]: voxel < 1 ? 0.5 : 0.55, [K.WOOD]: 0 }, seed: i });
  return { grid: g, height: Hm };
}
