// Unterholz im 12,5-cm-Raster: je Art mehrere Varianten (Sommer/Winter), die main.js per Instancing verteilt.
// Standorte liefert world.js (world.plants: [Art, x, y, z, Drehung 0..3, Zufall 0..1]).
import { VoxelGrid, K, rng, vary, snowPass } from 'voxel';

export const PLANT_V = 0.125;                 // Kantenlänge eines Pflanzenvoxels (m)
export const PLANT_VARIANTS = 6;              // Varianten je Art

/** Modellgitter: Fußpunkt (Mitte, Unterkante) liegt im Ursprung */
function grid(n, ny) {
  return new VoxelGrid({ nx: n, ny, nz: n, size: PLANT_V, ox: -n * PLANT_V / 2, oy: 0, oz: -n * PLANT_V / 2 });
}
const put = (g, x, y, z, c, k = K.LEAF) => {
  x = Math.round(x); y = Math.round(y); z = Math.round(z);
  if (x < 0 || z < 0 || y < 0 || x >= g.nx || z >= g.nz || y >= g.ny || g.get(x, y, z)) return;
  g.set(x, y, z, k, c);
};
const pick = (R, a) => a[Math.floor(R() * a.length)];

// --- Adlerfarn: Stiel, waagrechte, zur Spitze abfallende Spreite, Fiedern zu beiden Seiten (doppelt gefiedert angedeutet)
function bracken(R, winter) {
  const n = 22, g = grid(n, 12), c = n / 2;
  const greens = [0x5c8c34, 0x4f8530, 0x6a9a3c, 0x578f36], browns = [0xc49a62, 0xb48a52, 0xd2ae78, 0xbf9058];
  const fronds = 1 + Math.floor(R() * 3);
  for (let f = 0; f < fronds; f++) {
    const bent = winter && R() < 0.35;
    const H = winter ? (bent ? 1 + Math.floor(R() * 2) : 3 + Math.floor(R() * 3)) : 5 + Math.floor(R() * 3);
    const L = winter ? 5 + Math.floor(R() * 3) : 6 + Math.floor(R() * 3);
    const col = pick(R, winter ? browns : greens), stem = winter ? 0x8f6a40 : 0x4d7a2a;
    const a = (f / fronds) * Math.PI * 2 + R() * 1.2, ca = Math.cos(a), sa = Math.sin(a);
    const bx = c + Math.round(ca * R()), bz = c + Math.round(sa * R());
    for (let k = 0; k < H; k++) put(g, bx, k, bz, vary(stem, 0.08, R()));
    for (let k = 1; k <= L; k++) {
      const t = k / L, px = bx + ca * k, pz = bz + sa * k;
      const py = H - 1 + (t < 0.35 ? 1 : 0) - Math.round(t * t * (winter ? 3 : 2));       // leicht aufsteigend, dann abfallend
      put(g, px, Math.max(0, py), pz, vary(winter ? 0x9a7448 : 0x8aa64a, 0.08, R()));       // Mittelrippe, heller
      const w0 = Math.round((1 - Math.abs(t - 0.35) * 1.3) * (winter ? 2.4 : 3.4));         // Fiederlänge: breiteste Stelle im unteren Drittel
      const w = k % 2 ? w0 : Math.max(1, w0 - 2);                                             // lange und kurze Fiedern im Wechsel
      for (let q = 1; q <= w; q++) {
        const dy = py - (q > 1 ? 1 : 0) - (winter && q > 2 ? 1 : 0);
        if (winter && R() < 0.18) continue;                                                  // dürr: Lücken
        put(g, px - sa * q, Math.max(0, dy), pz + ca * q, vary(col, 0.13, R()));
        put(g, px + sa * q, Math.max(0, dy), pz - ca * q, vary(col, 0.13, R()));
      }
    }
  }
  return g;
}

// --- Rippenfarn: Rosette schmaler, aufrechter, außen überhängender Wedel (immergrün)
function ribfern(R, winter) {
  const n = 12, g = grid(n, 7), c = n / 2;
  const col = winter ? 0x355f2a : 0x3c6a2e;
  put(g, c, 0, c, vary(col, 0.1, R()));
  const fronds = 6 + Math.floor(R() * 4);
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + R() * 0.5, L = 3 + Math.floor(R() * 3), rise = 2 + Math.floor(R() * 3);
    for (let k = 1; k <= L; k++) {
      const t = k / L, y = Math.round(Math.sin(t * Math.PI * 0.8) * rise);
      put(g, c + Math.cos(a) * k * 0.9, y, c + Math.sin(a) * k * 0.9, vary(col, 0.12, R()));
      if (k < L && R() < 0.5) put(g, c + Math.cos(a + 0.35) * k, y, c + Math.sin(a + 0.35) * k, vary(col, 0.14, R()));
    }
  }
  return g;
}

// --- Brombeere: überhängende Ranken mit dreizähligen Blättern; im Winter rötliche Ranken, wenige Blätter
function bramble(R, winter) {
  const n = 28, g = grid(n, 12), c = n / 2;
  const canes = 3 + Math.floor(R() * 3);
  for (let i = 0; i < canes; i++) {
    const a = R() * Math.PI * 2, L = 8 + Math.floor(R() * 6), hm = 4 + R() * 4;
    for (let k = 0; k <= L; k++) {
      const t = k / L, px = c + Math.cos(a) * k * 0.9, pz = c + Math.sin(a) * k * 0.9, py = Math.round(4 * t * (1 - t) * hm);
      put(g, px, py, pz, vary(0x6a2e3c, 0.12, R()));
      if (k > 1 && k % 2 === 0 && R() < (winter ? 0.35 : 0.9)) {
        const lc = winter ? (R() < 0.5 ? 0x4a5a2e : 0x6b3a40) : pick(R, [0x3d6b2c, 0x46772f, 0x35602a]);
        put(g, px, py + 1, pz, vary(lc, 0.12, R()));
        put(g, px - Math.sin(a), py + 1, pz + Math.cos(a), vary(lc, 0.12, R()));
        put(g, px + Math.sin(a), py + 1, pz - Math.cos(a), vary(lc, 0.12, R()));
      }
      if (!winter && t > 0.5 && R() < 0.08) put(g, px, py - 1, pz, R() < 0.5 ? 0x1c1a2e : 0x8a1f2a);   // Beeren
    }
  }
  return g;
}

// --- Weidenröschen: mehrere Stängel mit schmalen Blättern, rosa Blütentraube; im Winter braun mit Samenwolle
function fireweed(R, winter) {
  const n = 12, g = grid(n, 18), c = n / 2;
  const stalks = 3 + Math.floor(R() * 4);
  for (let i = 0; i < stalks; i++) {
    const x = c + Math.round((R() - 0.5) * 6), z = c + Math.round((R() - 0.5) * 6), H = 8 + Math.floor(R() * 5);
    for (let k = 0; k < H; k++) {
      put(g, x, k, z, winter ? vary(0x7a5c44, 0.1, R()) : vary(0x5b7a3a, 0.1, R()));
      if (!winter && k > 1 && k < H - 1 && k % 2 === 0) {
        const a = R() * Math.PI * 2;
        put(g, x + Math.round(Math.cos(a)), k, z + Math.round(Math.sin(a)), vary(0x5f8a3c, 0.12, R()));
      }
    }
    if (winter) { put(g, x, H, z, vary(0xebe6dc, 0.04, R())); if (R() < 0.6) put(g, x + 1, H - 1, z, vary(0xe4ded2, 0.05, R())); }
    else for (let k = 0; k < 4; k++) {
      put(g, x, H + k, z, vary(k === 3 ? 0xb64a88 : 0xd0589a, 0.1, R()));
      if (k < 2) { put(g, x + 1, H + k, z, vary(0xd8649f, 0.1, R())); put(g, x - 1, H + k, z, vary(0xd8649f, 0.1, R())); }
    }
  }
  return g;
}

// --- Heidelbeere: kleiner, dichter Zwergstrauch; im Sommer mit Beeren, im Winter grüne Zweige
function bilberry(R, winter) {
  const n = 8, g = grid(n, 5), c = n / 2;
  const rad = 2 + R() * 1.6;
  for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    if (d > rad) continue;
    const h = Math.max(1, Math.round((1 - d / (rad + 0.5)) * (winter ? 2.5 : 3.5) + R() * 0.8));
    for (let y = 0; y < h; y++) {
      if (y < h - 1 && R() < 0.35) continue;
      const col = winter ? vary(0x4c7434, 0.14, R()) : vary(y === h - 1 ? 0x6a9a40 : 0x5e8f3a, 0.12, R());
      put(g, x, y, z, col);
    }
    if (!winter && R() < 0.035) put(g, x, h, z, vary(0x232a4c, 0.1, R()));   // vereinzelt Beeren, fast schwarzblau
  }
  return g;
}

// --- Grasbüschel (Sommerwiese) und dürres Gras (Winter, ragt aus dem Schnee)
function grass(R, winter) {
  const n = 6, g = grid(n, winter ? 6 : 4), c = n / 2;
  const blades = winter ? 6 + Math.floor(R() * 5) : 4 + Math.floor(R() * 4);
  const base = winter ? [0xb99d5c, 0xa88c50, 0xc8ae72] : [0x88ad52, 0x7aa04a, 0x96b85c];
  for (let i = 0; i < blades; i++) {
    const a = R() * Math.PI * 2, H = winter ? 2 + Math.floor(R() * 4) : 1 + Math.floor(R() * 3), lean = R() * 0.6;
    for (let k = 0; k < H; k++) put(g, c - 0.5 + Math.cos(a) * k * lean, k, c - 0.5 + Math.sin(a) * k * lean, vary(pick(R, base), 0.1, R()));
  }
  return g;
}

// --- Wiesenblume: Stängel, ein paar Blätter, Blüte (gelb, weiß, rosa, violett)
function flower(R) {
  const n = 4, g = grid(n, 6), c = 2;
  const H = 2 + Math.floor(R() * 3), bloom = pick(R, [0xf2d43a, 0xffffff, 0xd94f8a, 0x8a6fd0, 0xf2d43a]);
  for (let k = 0; k < H; k++) put(g, c, k, c, vary(0x5b8a3a, 0.1, R()));
  put(g, c + 1, 0, c, vary(0x6a9a40, 0.1, R())); put(g, c - 1, 1, c, vary(0x6a9a40, 0.1, R()));
  put(g, c, H, c, bloom); put(g, c + 1, H, c, vary(bloom, 0.06, R())); put(g, c, H, c + 1, vary(bloom, 0.06, R()));
  put(g, c - 1, H, c, vary(bloom, 0.06, R())); put(g, c, H, c - 1, vary(bloom, 0.06, R()));
  put(g, c, H + 1, c, bloom === 0xffffff ? 0xf2d43a : vary(bloom, 0.1, R()));
  return g;
}

// --- Lupine am Wegrand: gefingerte Blätter unten, Blütenkerze violett oder hell
function lupine(R) {
  const n = 6, g = grid(n, 11), c = 3;
  const H = 3 + Math.floor(R() * 2), bloom = R() < 0.75 ? 0x7a5cc4 : 0xd7b8f0;
  for (let k = 0; k < H; k++) put(g, c, k, c, vary(0x5b8a3a, 0.1, R()));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; put(g, c + Math.cos(a) * 1.6, 1, c + Math.sin(a) * 1.6, vary(0x4f7e34, 0.12, R())); }
  for (let k = 0; k < 5; k++) {
    put(g, c, H + k, c, vary(bloom, 0.1, R()));
    if (k < 3) { put(g, c + 1, H + k, c, vary(bloom, 0.12, R())); put(g, c, H + k, c + 1, vary(bloom, 0.12, R())); }
  }
  return g;
}

const BUILDERS = { bracken, ribfern, bramble, fireweed, bilberry, grass, flower, lupine };
export const PLANT_KINDS = Object.keys(BUILDERS);
/** hohe Pflanzen werfen Schatten, kleine nicht (spart Dreiecke im Schattenpass) */
export const PLANT_SHADOW = { bracken: true, bramble: true, fireweed: true, ribfern: false, bilberry: false, grass: false, flower: false, lupine: false };

/** Modellgitter einer Variante, mit Schneehauben im Winter */
export function plantVariant(kind, v, season) {
  const winter = season === 'winter';
  const R = rng(7000 + PLANT_KINDS.indexOf(kind) * 97 + v * 13 + (winter ? 500 : 0));
  const g = BUILDERS[kind](R, winter);
  if (winter) snowPass(g, { prob: { [K.LEAF]: 0.14 }, seed: 31 + v });   // wenig Hauben: das Hellbraun soll sichtbar bleiben
  return g;
}
