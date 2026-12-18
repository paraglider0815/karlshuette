// Wild an der Lichtung: Rehe kommen in der Morgen- und Abenddämmerung aus dem Wald und äsen,
// ein Fuchs schnürt nachts über die Lichtung, schnuppert an der Feuerstelle und springt im Schnee nach Mäusen.
// Kommt die Kamera zu nah, flüchten sie (Reh mit Schrecklaut). Im Schnee bleiben Trittsiegel zurück.
import * as THREE from 'three';
import { VoxelGrid, K, meshGrid, hash3, vary, clamp, lerp, smoothstep } from 'voxel';
import { animalBlocked, openness } from 'world';

const TAU = Math.PI * 2;
// Trittsiegel: wie viel Schnee unter dem Tritt bleibt (schwer = tief)
const STAMP = { reh: 0.35, hirsch: 0.25, wolf: 0.45, fuchs: 0.55, hase: 0.7 };
// Harsch trägt: so weit bleiben diese Arten auf der Schneeoberfläche (Reh und Rotwild brechen ein)
const CRUST_K = { fuchs: 0.9, wolf: 0.6, hase: 1 };

function partMesh(mat, nx, ny, nz, V, pivot, fill) {
  const g = new VoxelGrid({ nx, ny, nz, size: V, ox: -pivot[0] * V, oy: -pivot[1] * V, oz: -pivot[2] * V });
  for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const c = fill(x, y, z);
    if (c) g.set(x, y, z, K.SOLID, c);
  }
  const m = new THREE.Mesh(meshGrid(g).opaque, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const corner = (x, y, z, nx, ny, nz) => (x === 0 || x === nx - 1) + (y === 0 || y === ny - 1) + (z === 0 || z === nz - 1) >= 2;

// ---------- Modelle ----------
export function buildDeer(mat, winter, seed) {
  const V = 0.0625, legH = 7;
  const coat = winter ? 0x84705c : 0xa8592f, belly = winter ? 0xa08e7a : 0xc89262, rump = winter ? 0xf0ece4 : 0xe0d0b6, dark = 0x2a2420;
  const v = (c, x, y, z) => vary(c, 0.07, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = partMesh(mat, 14, 6, 5, V, [7, 0, 2.5], (x, y, z) => {
    if (corner(x, y, z, 14, 6, 5)) return 0;
    if (x <= 1 && y >= 1) return v(rump, x, y, z);
    return v(y <= 1 ? belly : coat, x, y, z);
  });
  torso.position.y = legH * V; body.add(torso);
  const neck = new THREE.Group();
  neck.position.set(5.5 * V, (legH + 4) * V, 0);
  body.add(neck);
  neck.add(partMesh(mat, 2, 7, 2, V, [1, 0, 1], (x, y, z) => v(y < 2 ? coat : shadeLight(coat, y), x, y, z)));
  const head = new THREE.Group();
  head.position.y = 6.5 * V;
  neck.add(head);
  head.add(partMesh(mat, 5, 5, 3, V, [1, 1, 1.5], (x, y, z) => {
    if (y >= 3) return x <= 1 && z !== 1 ? (y === 4 ? dark : coat) : 0;   // Lauscher
    if (x === 4) return y <= 1 && z === 1 ? 0x111111 : y === 2 ? 0 : v(coat, x, y, z);
    if (x === 2 && y === 2 && z !== 1) return 0x111111;                     // Lichter (Augen)
    if (x >= 3 && y === 0) return 0xd9d2c4;                                 // helles Äser
    return v(coat, x, y, z);
  }));
  const legs = [[5, -1.5, 0.0], [5, 1.5, 0.5], [-5, -1.5, 0.75], [-5, 1.5, 0.25]].map(([lx, lz, off]) => {
    const m = partMesh(mat, 2, legH, 2, V, [1, legH, 1], (x, y, z) => (y === 0 ? dark : v(y < 3 ? shadeLight(coat, -2) : coat, x, y, z)));
    m.position.set(lx * V, legH * V, lz * V);
    body.add(m);
    return { m, lx: lx * V, lz: lz * V, off, prev: 0 };
  });
  return { root, body, neck, head, legs, tail: null, legH: legH * V, len: 14 * V, stride: 0.75, kind: 'reh' };
}
function shadeLight(c, k) { const f = 1 + k * 0.03; return ((clamp(((c >> 16) & 255) * f, 0, 255) << 16) | (clamp(((c >> 8) & 255) * f, 0, 255) << 8) | clamp((c & 255) * f, 0, 255)) >>> 0; }

export function buildFox(mat, winter, seed) {
  const V = 0.05, legH = 5;
  const coat = winter ? 0xc4622c : 0xc8692f, white = 0xf2ece2, black = 0x2b2320;
  const v = (c, x, y, z) => vary(c, 0.07, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = partMesh(mat, 12, 4, 4, V, [6, 0, 2], (x, y, z) => {
    if (corner(x, y, z, 12, 4, 4)) return 0;
    return v(x >= 9 && y <= 1 ? white : coat, x, y, z);
  });
  torso.position.y = legH * V; body.add(torso);
  const neck = new THREE.Group();          // beim Fuchs nur ein Kopfgelenk
  neck.position.set(5.5 * V, (legH + 2) * V, 0);
  body.add(neck);
  const head = new THREE.Group();
  neck.add(head);
  head.add(partMesh(mat, 7, 6, 4, V, [0, 0, 2], (x, y, z) => {
    if (y >= 3) { if (x >= 1 && x <= 2 && (z === 0 || z === 3)) return y === 5 ? black : y === 4 && x === 2 ? 0 : coat; return 0; }   // Ohren
    if (x <= 3) { if (x === 3 && y === 2 && (z === 0 || z === 3)) return 0x111111; return v(y === 0 && x >= 1 ? white : coat, x, y, z); }
    if (y <= 1 && z >= 1 && z <= 2) return x === 6 ? black : v(y === 0 ? white : coat, x, y, z);   // Schnauze
    return 0;
  }));
  const tail = new THREE.Group();
  tail.position.set(-5.5 * V, (legH + 3) * V, 0);
  tail.rotation.z = 0.35;
  body.add(tail);
  tail.add(partMesh(mat, 11, 3, 3, V, [10.5, 1.5, 1.5], (x, y, z) => {
    if (corner(x, y, z, 11, 3, 3) && x > 2) return 0;
    if (x <= 1 && (y === 1 || z === 1)) return white;
    if (x <= 1) return 0;
    return v(coat, x, y, z);
  }));
  const legs = [[4, -1, 0], [4, 1, 0.5], [-4, -1, 0.5], [-4, 1, 0]].map(([lx, lz, off]) => {
    const m = partMesh(mat, 2, legH, 2, V, [1, legH, 1], (x, y, z) => (y < 3 ? black : v(coat, x, y, z)));
    m.position.set(lx * V, legH * V, lz * V);
    body.add(m);
    return { m, lx: lx * V, lz: lz * V, off, prev: 0 };
  });
  return { root, body, neck, head, legs, tail, mouth: [0.33, 0.03], legH: legH * V, len: 12 * V, stride: 0.55, kind: 'fuchs' };
}

// Gimpel (Winter) bzw. Buchfink (Sommer): Rumpf, Kopf, Schwanz, zwei Flügel
// Farbschemata der kleinen Vogelmodelle; face: Gesicht in Brustfarbe (Gimpel, Rotkehlchen, Waldkauz)
export const BIRD_COLORS = {
  gimpel: { back: 0x7c8089, breast: 0xd4573c, cap: 0x1c1c22, wing: 0x23232a, bar: 0xe8e8e8, rump: 0xf0f0f0, beak: 0x222222, face: true },
  buchfink: { back: 0x8a6a4c, breast: 0xc98e72, cap: 0x6d7f96, wing: 0x2a2624, bar: 0xf2efe6, rump: 0x7d9a5a, beak: 0x9aa3a8 },
  amsel: { back: 0x1c1b1d, breast: 0x222124, cap: 0x18171a, wing: 0x141316, bar: 0x1c1b1d, rump: 0x1c1b1d, beak: 0xe0a024, tail: 0x111013 },
  rotkehlchen: { back: 0x7d6a4e, breast: 0xd8722e, cap: 0x7d6a4e, wing: 0x6a5840, bar: 0x7d6a4e, rump: 0x7d6a4e, beak: 0x2a2420, face: true, tail: 0x6a5840 },
  kohlmeise: { back: 0x6f8a4e, breast: 0xe6cf3c, cap: 0x121214, wing: 0x5b6c7c, bar: 0xeeeeee, rump: 0x7a8f9e, beak: 0x1c1c1c, tail: 0x4e5c6a },
  specht: { back: 0x15151a, breast: 0xe6e0d4, cap: 0x15151a, wing: 0x15151a, bar: 0xf2f2f2, rump: 0xc8202a, beak: 0x3a3a3a },
  kauz: { back: 0x7a5a3a, breast: 0xa98760, cap: 0x6e5034, wing: 0x664a2e, bar: 0xb59670, rump: 0x7a5a3a, beak: 0xc8b070, face: true, tail: 0x5e4428 },
  rabe: { back: 0x0f0f14, breast: 0x121217, cap: 0x0d0d12, wing: 0x0b0b10, bar: 0x101015, rump: 0x0f0f14, beak: 0x18181c, tail: 0x0b0b10 },
};
function buildFinch(mat, winter, seed) { return buildBird(mat, BIRD_COLORS[winter ? 'gimpel' : 'buchfink'], seed); }
/** Kleiner Voxel-Vogel (12 cm lang, für größere Arten skalieren) mit Farbschema aus BIRD_COLORS */
export function buildBird(mat, C, seed) {
  const V = 0.02;
  const v = (c, x, y, z) => vary(c, 0.05, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.add(partMesh(mat, 6, 4, 4, V, [3, 0, 2], (x, y, z) => {
    if (corner(x, y, z, 6, 4, 4)) return 0;
    if (x === 0 && y >= 2) return C.rump;
    return v(y <= 1 && x >= 2 ? C.breast : C.back, x, y, z);
  }));
  const head = new THREE.Group();
  head.position.set(3 * V, 3 * V, 0);
  body.add(head);
  head.add(partMesh(mat, 4, 3, 3, V, [0.5, 0, 1.5], (x, y, z) => {
    if (x === 3) return y === 1 && z === 1 ? C.beak : 0;
    if (y === 2) return x === 0 && z !== 1 ? 0 : C.cap;
    if (x === 2 && y === 1 && z !== 1) return 0x0c0c0c;
    return C.face ? (x === 2 && y === 0 ? C.cap : C.breast) : v(y === 0 ? C.breast : C.cap, x, y, z);
  }));
  const tail = partMesh(mat, 5, 1, 2, V, [5, 0, 1], (x) => (x === 0 ? 0x1c1c1c : C.tail ?? C.wing));
  tail.position.set(-2.5 * V, 2 * V, 0); tail.rotation.z = 0.25; body.add(tail);
  const wings = [-1, 1].map((sd) => {
    const w = new THREE.Group();
    w.position.set(0.5 * V, 3 * V, sd * 2 * V);
    w.add(partMesh(mat, 4, 1, 5, V, [2.5, 0.5, sd < 0 ? 5 : 0], (x, y, z) => {
      const k = sd < 0 ? 4 - z : z;
      if (k === 4 && (x === 0 || x === 3)) return 0;
      return k === 2 ? C.bar : C.wing;
    }));
    body.add(w);
    return { g: w, sd };
  });
  return { root, body, head, wings, len: 0.12 };
}

// Gimpel-Weibchen: Brust graubraun statt rot (Farben neu einfärben ist aufwendig; einfacher neu bauen)
function recolorFemale(m) {
  m.root.traverse((o) => {
    if (!o.isMesh) return;
    const c = o.geometry.getAttribute('color'); if (!c) return;
    for (let i = 0; i < c.count; i++) {
      const r = c.getX(i), g = c.getY(i), b = c.getZ(i);
      if (r > g * 2.2 && r > 0.25) { const l = (r + g + b) / 3; c.setXYZ(i, l * 1.15, l * 0.95, l * 0.85); }
    }
    c.needsUpdate = true;
  });
}

// Mäusebussard: von unten hell gebändert, dunkle Flügelspitzen, gefächerter Stoß
function buildBuzzard(mat, seed) {
  const V = 0.06;
  const v = (c, x, y, z) => vary(c, 0.09, hash3(x + seed, y, z));
  const brown = 0x5e4430, light = 0xd2c0a0, dark = 0x2e241c;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.add(partMesh(mat, 8, 3, 3, V, [4, 1.5, 1.5], (x, y, z) => {
    if (corner(x, y, z, 8, 3, 3)) return 0;
    if (x === 7) return y === 1 && z === 1 ? 0xd9b23a : 0;   // Schnabel/Wachshaut
    if (x === 6 && y === 2) return z === 1 ? brown : 0x0c0c0c;
    return v(y === 0 && x > 1 && x < 6 ? ((x + z) % 2 ? light : 0xa48a68) : brown, x, y, z);
  }));
  const tail = partMesh(mat, 4, 1, 5, V, [4, 0.5, 2.5], (x, y, z) => (x === 0 && (z === 0 || z === 4) ? 0 : x === 1 ? dark : v(light, x, y, z)));
  tail.position.set(-4 * V, 0, 0); body.add(tail);
  const wings = [-1, 1].map((sd) => {
    const w = new THREE.Group();
    w.position.set(0.5 * V, 0.6 * V, sd * 1.4 * V);
    w.add(partMesh(mat, 5, 1, 11, V, [2.5, 0.5, sd < 0 ? 11 : 0], (x, y, z) => {
      const k = sd < 0 ? 10 - z : z;
      if (k >= 8 && x === 0) return 0;               // Handschwingen gefingert
      if (k >= 9) return (k + x) % 2 ? dark : 0;
      if (k >= 7) return dark;
      return v(x === 4 ? 0x4a3a2c : x === 0 ? 0x7a6450 : (k + x) % 3 ? light : 0xb6a080, x, y, z);
    }));
    body.add(w);
    return { g: w, sd };
  });
  return { root, body, head: null, wings, len: 0.5 };
}

// Eichhörnchen: buschiger, aufgestellter Schwanz, im Winter Pinselohren und dunkleres Fell
function buildSquirrel(mat, winter, seed) {
  const V = 0.025;
  const fur = winter ? 0x7a4632 : 0xb05a2a, belly = 0xf0e6d6, dark = 0x2a1a12;
  const v = (c, x, y, z) => vary(c, 0.08, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.add(partMesh(mat, 8, 4, 4, V, [4, 0, 2], (x, y, z) => {
    if (corner(x, y, z, 8, 4, 4)) return 0;
    return v(y === 0 && x >= 2 ? belly : fur, x, y, z);
  }));
  const head = new THREE.Group();
  head.position.set(3.5 * V, 3 * V, 0);
  body.add(head);
  head.add(partMesh(mat, 5, 6, 4, V, [0.5, 0, 2], (x, y, z) => {
    if (y >= 3) { if (x === 1 && (z === 0 || z === 3)) return y === 5 ? (winter ? dark : 0) : fur; return 0; }   // Ohren (Pinsel im Winter)
    if (x === 4) return y === 1 && z >= 1 && z <= 2 ? dark : 0;
    if (x === 2 && y === 2 && (z === 0 || z === 3)) return 0x0a0a0a;
    return v(y === 0 && x >= 2 ? belly : fur, x, y, z);
  }));
  const tail = new THREE.Group();
  tail.position.set(-4 * V, 1.5 * V, 0);
  body.add(tail);
  // zwei Stücke: nach hinten, dann aufwärts mit eingerollter Spitze
  const t1 = partMesh(mat, 4, 3, 4, V, [4, 0.5, 2], (x, y, z) => (corner(x, y, z, 4, 3, 4) ? 0 : v(fur, x, y, z)));
  tail.add(t1);
  const t2 = new THREE.Group(); t2.position.set(-3.5 * V, 0.5 * V, 0); tail.add(t2);
  t2.add(partMesh(mat, 5, 9, 5, V, [3, 0, 2.5], (x, y, z) => {
    if (corner(x, y, z, 5, 9, 5)) return 0;
    if (y >= 7 && x <= 1) return 0;
    if (y >= 6 && x >= 4) return 0;
    return v(shadeLight(fur, (x + y) % 3 === 0 ? 3 : 0), x, y, z);
  }));
  const legs = [[2.5, -1.5], [2.5, 1.5], [-2.5, -1.5], [-2.5, 1.5]].map(([lx, lz]) => {
    const m = partMesh(mat, 2, 2, 1, V, [1, 2, 0.5], (x, y) => (y === 0 ? dark : fur));
    m.position.set(lx * V, 0.5 * V, lz * V); body.add(m);
    return m;
  });
  return { root, body, head, tail, legs, len: 0.2 };
}

// Rotwild: deutlich größer als ein Reh, Hirsch mit Geweih (im Winter mit dunkler Halsmähne), Kahlwild ohne
export function buildRed(mat, winter, seed, stag) {
  const V = 0.0625, legH = 11;
  const coat = winter ? 0x6b5848 : 0x9a5430, belly = winter ? 0x8c7a68 : 0xb07a50, rump = 0xd4bd8a, dark = 0x2a2420;
  const mane = stag && winter ? 0x3e3128 : coat;
  const v = (c, x, y, z) => vary(c, 0.07, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = partMesh(mat, 19, 8, 7, V, [9.5, 0, 3.5], (x, y, z) => {
    if (corner(x, y, z, 19, 8, 7)) return 0;
    if (x <= 1 && y >= 2) return v(rump, x, y, z);          // heller Spiegel
    if (x >= 16 && y >= 3) return v(mane, x, y, z);
    return v(y <= 1 ? belly : coat, x, y, z);
  });
  torso.position.y = legH * V; body.add(torso);
  const neck = new THREE.Group();
  neck.position.set(8 * V, (legH + 5) * V, 0);
  body.add(neck);
  neck.add(partMesh(mat, 4, 9, 4, V, [2, 0, 2], (x, y, z) => (corner(x, y, z, 4, 9, 4) ? 0 : v(mane, x, y, z))));
  const head = new THREE.Group();
  head.position.y = 8.5 * V;
  neck.add(head);
  head.add(partMesh(mat, 8, 7, 4, V, [1, 1, 2], (x, y, z) => {
    if (y >= 4) return x <= 1 && (z === 0 || z === 3) ? (y === 6 ? dark : coat) : 0;   // Lauscher
    if (x === 7) return y <= 1 && (z === 1 || z === 2) ? 0x141210 : 0;
    if (x === 6 && y === 3) return 0;
    if (x === 3 && y === 2 && (z === 0 || z === 3)) return 0x111111;
    if (x >= 4 && y === 0) return 0xcfc6b6;
    return v(coat, x, y, z);
  }));
  if (stag) {
    // Geweih: zwei Stangen, nach hinten und außen geschwungen, Aug-, Eis-, Mittelsprosse und Krone; helle Enden
    const pts = new Map();
    for (const s of [-1, 1]) for (let y = 0; y <= 12; y++) {
      const bx = 3 - Math.floor(y / 4), bz = 5 + s * (1 + Math.floor(y / 3.2));
      pts.set(`${bx},${y},${bz}`, y >= 12 ? 2 : 1);
      if (y === 1 || y === 3 || y === 7) for (let k = 1; k <= (y === 1 ? 3 : 2); k++) pts.set(`${bx + k},${y + (k > 1 ? 1 : 0)},${bz}`, k === (y === 1 ? 3 : 2) ? 2 : 1);
      if (y === 11) { pts.set(`${bx + 1},12,${bz}`, 2); pts.set(`${bx - 1},12,${bz}`, 2); pts.set(`${bx},12,${bz - s}`, 2); }
    }
    const ant = partMesh(mat, 8, 13, 11, V, [3, 0, 5.5], (x, y, z) => {
      const k = pts.get(`${x},${y},${z}`);
      return k === 2 ? (winter ? 0xe8e0d0 : 0x8a7058) : k ? (winter ? 0x5a4632 : 0x6e5644) : 0;   // im Sommer im Bast
    });
    ant.position.set(1.5 * V, 4.5 * V, 0); ant.rotation.z = -0.15;
    head.add(ant);
  }
  const legs = [[7, -2, 0.0], [7, 2, 0.5], [-7, -2, 0.75], [-7, 2, 0.25]].map(([lx, lz, off]) => {
    const m = partMesh(mat, 2, legH, 2, V, [1, legH, 1], (x, y, z) => (y === 0 ? dark : v(y < 4 ? shadeLight(coat, -3) : coat, x, y, z)));
    m.position.set(lx * V, legH * V, lz * V);
    body.add(m);
    return { m, lx: lx * V, lz: lz * V, off, prev: 0 };
  });
  return { root, body, neck, head, legs, tail: null, legH: legH * V, len: 19 * V, stride: 1.05, kind: 'hirsch', stag };
}

// Wolf: grau mit dunklem Sattel, hellen Wangen und Bauch, hängende Rute
export function buildWolf(mat, winter, seed) {
  const V = 0.06, legH = 9;
  const coat = winter ? 0x8a8276 : 0x857a68, saddle = 0x4c463e, light = 0xd2c8b6, black = 0x24201c;
  const v = (c, x, y, z) => vary(c, 0.09, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = partMesh(mat, 14, 6, 5, V, [7, 0, 2.5], (x, y, z) => {
    if (corner(x, y, z, 14, 6, 5)) return 0;
    if (y === 0 || (x >= 11 && y <= 2)) return v(light, x, y, z);
    return v(y >= 4 && x >= 3 && x <= 11 ? saddle : coat, x, y, z);
  });
  torso.position.y = legH * V; body.add(torso);
  const neck = new THREE.Group();
  neck.position.set(6.5 * V, (legH + 3.5) * V, 0);
  body.add(neck);
  neck.add(partMesh(mat, 3, 4, 4, V, [1, 0, 2], (x, y, z) => v(y >= 3 ? saddle : coat, x, y, z)));
  const head = new THREE.Group();
  head.position.set(0.5 * V, 3 * V, 0); head.scale.setScalar(0.72);
  neck.add(head);
  head.add(partMesh(mat, 8, 6, 5, V, [0, 0, 2.5], (x, y, z) => {
    if (y >= 4) return x >= 1 && x <= 2 && (z === 0 || z === 4) ? (y === 5 ? saddle : coat) : 0;   // Ohren
    if (x <= 4) {
      if (x === 4 && y === 3 && (z === 1 || z === 3)) return 0xb08a3a;   // gelbe Augen
      if (y === 3 && x === 4) return 0;
      return v(y <= 1 || z === 0 || z === 4 ? light : coat, x, y, z);
    }
    if (y <= 1 && z >= 1 && z <= 3) return x === 7 ? (y === 1 && z === 2 ? black : 0) : v(y === 0 ? light : coat, x, y, z);   // Fang
    return 0;
  }));
  const tail = new THREE.Group();
  tail.position.set(-6.5 * V, (legH + 4.5) * V, 0);
  body.add(tail);
  tail.add(partMesh(mat, 8, 3, 3, V, [7.5, 1.5, 1.5], (x, y, z) => (corner(x, y, z, 8, 3, 3) ? 0 : x <= 1 ? black : v(x >= 6 ? coat : shadeLight(coat, -2), x, y, z))));
  const legs = [[5, -1.3, 0], [5, 1.3, 0.5], [-5, -1.3, 0.5], [-5, 1.3, 0]].map(([lx, lz, off]) => {
    const m = partMesh(mat, 2, legH, 2, V, [1, legH, 1], (x, y, z) => v(y < 4 ? light : coat, x, y, z));
    m.position.set(lx * V, legH * V, lz * V);
    body.add(m);
    return { m, lx: lx * V, lz: lz * V, off, prev: 0 };
  });
  return { root, body, neck, head, legs, tail, tailRest: 0.85, mouth: [0.47, 0.04], legH: legH * V, len: 14 * V, stride: 1.0, kind: 'wolf' };   // mouth in Kopfkoordinaten (vor der Skalierung)
}

// Feldhase: graubraun gesprenkelt, lange Löffel mit schwarzen Spitzen, lange Hinterläufe, Blume oben schwarz
export function buildHare(mat, winter, seed) {
  const V = 0.032, legH = 3;
  const coat = winter ? 0x8a7a64 : 0x8c6e4c, belly = 0xeee6da, black = 0x1e1a16;
  const v = (c, x, y, z) => vary(c, 0.12, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = partMesh(mat, 11, 6, 5, V, [5.5, 0, 2.5], (x, y, z) => {
    if (corner(x, y, z, 11, 6, 5)) return 0;
    if (x === 0) return y >= 3 && z >= 1 && z <= 3 ? (y === 5 ? black : belly) : 0;   // Blume
    return v(y === 0 && x >= 3 ? belly : coat, x, y, z);
  });
  torso.position.y = legH * V; body.add(torso);
  const neck = new THREE.Group();
  neck.position.set(4.5 * V, (legH + 4) * V, 0);
  body.add(neck);
  const head = new THREE.Group();
  neck.add(head);
  head.add(partMesh(mat, 5, 12, 4, V, [0.5, 0.5, 2], (x, y, z) => {
    if (y >= 4) return (x === 0 || x === 1) && (z === 0 || z === 3) && x === (y > 8 ? 0 : x) ? (y >= 10 ? black : v(coat, x, y, z)) : 0;   // Löffel
    if (x === 4) return y === 1 && (z === 1 || z === 2) ? 0x5a4434 : y === 0 ? v(coat, x, y, z) : 0;
    if (x === 2 && y === 2 && (z === 0 || z === 3)) return 0x2a1a0a;
    return v(y === 0 && x >= 2 ? belly : coat, x, y, z);
  }));
  // Vorderläufe schlank, Hinterläufe als kräftige, angewinkelte Keulen
  const legs = [[3.5, -1.2, 0, 1], [3.5, 1.2, 0.15, 1], [-3, -1.8, 0.5, 3], [-3, 1.8, 0.6, 3]].map(([lx, lz, off, w]) => {
    const m = partMesh(mat, w, legH + 1, 2, V, [w / 2, legH + 1, 1], (x, y, z) => v(y === 0 ? shadeLight(coat, -4) : coat, x, y, z));
    m.position.set(lx * V, (legH + 1) * V, lz * V);
    body.add(m);
    return { m, lx: lx * V, lz: lz * V, off, prev: 0 };
  });
  return { root, body, neck, head, legs, tail: null, legH: legH * V, len: 11 * V, stride: 0.6, kind: 'hase', floatK: 0.8 };
}

// Maus: Wald- bzw. Rötelmaus, klein, große Ohren, langer Schwanz
function buildMouse(mat, seed, red) {
  const V = 0.014;
  const fur = red ? 0x8a4a2c : 0x7a5c40, belly = 0xd6ccbc;
  const v = (c, x, y, z) => vary(c, 0.08, hash3(x + seed, y, z));
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.add(partMesh(mat, 7, 4, 4, V, [3.5, 0, 2], (x, y, z) => (corner(x, y, z, 7, 4, 4) ? 0 : v(y === 0 ? belly : fur, x, y, z))));
  const head = new THREE.Group();
  head.position.set(3 * V, 1 * V, 0);
  body.add(head);
  head.add(partMesh(mat, 4, 4, 4, V, [0, 0, 2], (x, y, z) => {
    if (y === 3) return x === 1 && (z === 0 || z === 3) ? 0xb08870 : 0;   // Ohren
    if (x === 3) return y === 1 && (z === 1 || z === 2) ? 0xd89890 : 0;   // Nase
    if (x === 2 && y === 2 && (z === 0 || z === 3)) return 0x050505;
    return v(fur, x, y, z);
  }));
  const tail = new THREE.Group();
  tail.position.set(-3.5 * V, 1 * V, 0);
  body.add(tail);
  tail.add(partMesh(mat, 8, 1, 1, V, [8, 0.5, 0.5], () => 0x9a8070));
  return { root, body, head, tail, len: 0.1 };
}

// ---------- Ein Tier mit Gangarten ----------
export class Animal {
  constructor(model, x, z, env) {
    Object.assign(this, model, { env, x, z, yaw: Math.random() * TAU, phase: 0, speed: 0, gait: 'walk', target: null,
      neckGoal: -0.35, neckLook: 0, task: null, t: 0, alive: true, jump: null });
    this.root.position.set(x, env.groundAt(x, z), z);
    env.scene.add(this.root);
  }
  goTo(x, z, speed, gait) { this.target = [x, z]; this.tSpeed = speed; this.gait = gait; }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.alive = false;
  }
  update(dt, elapsed) {
    const e = this.env;
    // Bewegung zum Ziel
    let moving = false;
    if (this.target) {
      const dx = this.target[0] - this.x, dz = this.target[1] - this.z, d = Math.hypot(dx, dz);
      const want = Math.atan2(-dz, dx);
      let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      // angekommen; bei hohem Tempo genügt die Nähe (sonst umkreist das Tier das Ziel, weil der Wendekreis größer ist)
      if (d < Math.max(0.15, this.speed * 0.12) || (d < 1.5 && Math.abs(dy) > 1.6)) { this.target = null; }
      else {
        this.yaw += clamp(dy, -dt * 3.2, dt * 3.2);
        const sp = this.tSpeed * (Math.abs(dy) > 1.2 ? 0.3 : 1) * Math.min(1, d / 0.6 + 0.3);
        this.speed += (sp - this.speed) * Math.min(1, dt * 4);
        moving = true;
      }
    }
    if (!moving) this.speed *= Math.exp(-dt * 6);
    const fx = Math.cos(this.yaw), fz = -Math.sin(this.yaw);
    this.x += fx * this.speed * dt; this.z += fz * this.speed * dt;
    // Gelände: Höhe und Neigung
    // leichte Tiere (Hase) laufen auf dem Schnee, auf Harsch auch Fuchs und Wolf
    const crust = e.crust ? e.crust() : 0;
    const fk = Math.max(this.floatK || 0, (CRUST_K[this.kind] || 0) * crust);
    const gAt = fk > 0.05 ? (x, z) => e.top(x, z, fk) : e.groundAt;
    const g0 = gAt(this.x, this.z), gf = gAt(this.x + fx * this.len * 0.4, this.z + fz * this.len * 0.4), gb = gAt(this.x - fx * this.len * 0.4, this.z - fz * this.len * 0.4);
    let y = Math.max(g0, (gf + gb) / 2);
    // Gangart: Beine schwingen, Körper wippt
    const gallop = this.gait === 'run';
    this.phase += (this.speed / this.stride) * TAU * dt;
    const amp = clamp(this.speed / (gallop ? 2 : 1.1), 0, 1) * (gallop ? 0.75 : 0.5);
    for (const L of this.legs) {
      const off = gallop ? (L.lx > 0 ? 0 : 0.5) : this.gait === 'trot' ? ((L.lx > 0) === (L.lz < 0) ? 0 : 0.5) : L.off;
      const p = this.phase / TAU + off;
      L.m.rotation.z = Math.sin(p * TAU) * amp;
      // Tritt: wenn das Bein nach hinten durchschwingt, steht der Huf/die Pfote
      const f = ((p % 1) + 1) % 1;
      if (this.speed > 0.15 && L.prev < 0.5 && f >= 0.5 && e.stamp) {
        const wx = this.x + fx * L.lx + Math.sin(this.yaw) * L.lz, wz = this.z + fz * L.lx + Math.cos(this.yaw) * L.lz;
        { const k = STAMP[this.kind] ?? 0.55, c = CRUST_K[this.kind] ? crust : crust * 0.4; e.stamp(wx, wz, k + (1 - k) * 0.75 * c); }   // Harsch: flachere Trittsiegel
      }
      L.prev = f;
    }
    let bob = Math.abs(Math.sin(this.phase)) * amp * 0.06;
    let pitch = Math.atan2(gf - gb, this.len * 0.8) * 0.8;
    if (gallop) pitch += Math.sin(this.phase) * 0.12 * amp;
    // Sprung (Fuchs: Mäusesprung)
    if (this.jump) {
      this.jump.t += dt;
      const u = this.jump.t / this.jump.dur;
      if (u >= 1) { this.jump = null; if (e.stamp) { e.stamp(this.x + fx * 0.3, this.z + fz * 0.3, 0.05); e.stamp(this.x + fx * 0.55, this.z + fz * 0.55, 0.15); } }
      else {
        this.x += fx * (this.jump.dist / this.jump.dur) * dt; this.z += fz * (this.jump.dist / this.jump.dur) * dt;
        bob += Math.sin(u * Math.PI) * 0.75; pitch += lerp(0.5, -1.1, u);
        for (const L of this.legs) L.m.rotation.z = L.lx > 0 ? lerp(0.9, -0.6, u) : lerp(-0.8, 0.5, u);
      }
    }
    this.root.position.set(this.x, y + bob, this.z);
    this.root.rotation.set(0, this.yaw, 0);
    this.body.rotation.z = pitch + (this.pitchAdd || 0);
    // Hals/Kopf: Äsen, Sichern, Umschauen
    this.neck.rotation.z += (this.neckGoal - this.neck.rotation.z) * Math.min(1, dt * 3);
    this.neck.rotation.y += (this.neckLook - this.neck.rotation.y) * Math.min(1, dt * 2.5);
    if (this.kind === 'reh' || this.kind === 'hirsch') this.head.rotation.z = -this.neck.rotation.z * 0.55 - 0.25 + (this.neckGoal < -1 ? Math.sin(elapsed * 6) * 0.06 : 0);
    if (this.tail) this.tail.rotation.z = (this.tailRest ?? 0.3) - amp * 0.35 + Math.sin(elapsed * 2 + this.x) * 0.04;
  }
}

// ---------- Kleintiere und Vögel (eigene, einfache Steuerungen) ----------
export const bez = (a, b, c, t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]; };
export const bezLen = (a, b, c) => { let L = 0, p = a; for (let i = 1; i <= 12; i++) { const q = bez(a, b, c, i / 12); L += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; } return L; };

function addModel(env, m) { m.root.traverse((o) => { if (o.isMesh) o.frustumCulled = true; }); env.scene.add(m.root); return m; }
export function disposeModel(m) { m.root.removeFromParent(); m.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }

/** Ein Fink: fliegt auf einer Kurve, landet, hüpft und pickt, fliegt in eine Baumkrone ab */
class Finch {
  constructor(model, path, delay) {
    Object.assign(this, model, { s: 'wait', delay, path, u: 0, flap: Math.random() * 6, x: 0, y: 0, z: 0, yaw: 0,
      hop: null, nextHop: 0, peck: 0, ground: 0 });
    this.root.visible = false;
  }
  fly(a, c, rise) {
    const b = [(a[0] + c[0]) / 2, Math.max(a[1], c[1]) + rise, (a[2] + c[2]) / 2];
    this.path = [a, b, c]; this.u = 0; this.len = bezLen(a, b, c);
  }
  flapWings(mode, dt) {
    if (mode === 'fold') { for (const w of this.wings) { w.g.rotation.x = w.sd * 1.35; w.g.scale.z = 0.5; } return; }
    this.flap += dt;
    // Wellenflug: kurze Schlagserie, dann mit angelegten Flügeln gleiten
    const cyc = this.flap % 0.75, beating = mode === 'land' || cyc < 0.42;
    const a = beating ? Math.sin(this.flap * 2 * Math.PI * 16) * 0.95 : 0;
    for (const w of this.wings) { w.g.rotation.x = beating ? -w.sd * a : w.sd * 1.2; w.g.scale.z = beating ? 1 : 0.55; }
    return beating;
  }
  update(dt, env, elapsed) {
    if (this.s === 'wait') { this.delay -= dt; if (this.delay > 0) return; this.s = 'in'; this.root.visible = true; this.len = bezLen(...this.path); }
    if (this.s === 'in' || this.s === 'out') {
      const sp = this.s === 'in' ? 7 : 8.5;
      this.u = Math.min(1, this.u + sp * dt / this.len);
      const p = bez(...this.path, this.u), q = bez(...this.path, Math.min(1, this.u + 0.02));
      const dx = q[0] - p[0], dz = q[2] - p[2], dy = q[1] - p[1];
      if (Math.hypot(dx, dz) > 1e-4) this.yaw = Math.atan2(-dz, dx);
      const near = this.s === 'in' && this.u > 0.88;
      const beat = this.flapWings(near ? 'land' : 'fly', dt);
      const wave = this.s === 'in' && this.u < 0.85 ? Math.sin(this.flap * 8.4) * 0.12 : 0;
      this.x = p[0]; this.y = p[1] + (beat ? 0 : -0.05) + wave; this.z = p[2];
      this.body.rotation.z = near ? 0.6 : clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6);
      if (this.u >= 1) {
        if (this.s === 'in') { this.s = 'ground'; this.y = env.top ? env.top(this.x, this.z, 0.95) : env.groundAt(this.x, this.z); this.nextHop = elapsed + 0.4; this.flapWings('fold'); this.body.rotation.z = 0.15; }
        else this.s = 'gone';
      }
    } else if (this.s === 'ground') {
      this.flapWings('fold');
      if (this.hop) {
        const H = this.hop; H.t += dt; const k = Math.min(1, H.t / 0.16);
        this.x = lerp(H.a[0], H.b[0], k); this.z = lerp(H.a[1], H.b[1], k);
        this.y = (env.top ? env.top(this.x, this.z, 0.95) : env.groundAt(this.x, this.z)) + Math.sin(k * Math.PI) * 0.06;   // auf dem Schnee
        if (k >= 1) { this.hop = null; if (env.stamp && Math.random() < 0.5) env.stamp(this.x, this.z, 0.85); }
      } else if (elapsed > this.nextHop) {
        const r = Math.random();
        if (r < 0.55) {                                    // hüpfen
          const a = this.yaw + (Math.random() - 0.5) * 2.2, d = 0.08 + Math.random() * 0.2;
          const b = [this.x + Math.cos(a) * d, this.z - Math.sin(a) * d];
          if (!animalBlocked(b[0], b[1])) { this.yaw = a; this.hop = { t: 0, a: [this.x, this.z], b }; }
          this.nextHop = elapsed + 0.3 + Math.random() * 1.2;
        } else if (r < 0.85) { this.peck = 0.5 + Math.random() * 0.9; this.nextHop = elapsed + this.peck + 0.2; }   // picken
        else { this.yaw += (Math.random() - 0.5) * 2; this.nextHop = elapsed + 0.6 + Math.random(); }                 // umschauen
      }
      this.peck = Math.max(0, this.peck - dt);
      this.body.rotation.z = this.peck > 0 ? -0.45 - Math.abs(Math.sin(elapsed * 14)) * 0.25 : 0.15;
    }
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(0, this.yaw, 0);
  }
}

/** Mäusebussard: kreist hoch über der Lichtung, ruft, stößt auf Mäuse herab, gleitet davon */
class Buzzard {
  constructor(model, C, R, H, dir) {
    Object.assign(this, model, { C, R, H, dir, s: 'in', ang: Math.random() * TAU, t: 0, rounds: 1.5 + Math.random() * 2, flap: 0, nextFlap: 3, call: 4 + Math.random() * 8, u: 0 });
    const q = this._circ(this.ang), tang = this.ang + dir * Math.PI / 2;
    this.x = q[0] - Math.cos(tang) * 150; this.z = q[1] + Math.sin(tang) * 150; this.y = H + 6;
    this.yaw = Math.atan2(-(q[1] - this.z), q[0] - this.x);
  }
  _circ(a) { return [this.C[0] + Math.cos(a) * this.R, this.C[1] - Math.sin(a) * this.R]; }
  /** Stoß auf eine Maus: steile Kurve hinab bis knapp über den Boden */
  stoopAt(m, success, gy) {
    const a = [this.x, this.y, this.z], c = [m.x, gy + 0.12, m.z];
    this.path = [a, [lerp(a[0], c[0], 0.3), lerp(a[1], c[1], 0.15) - 2, lerp(a[2], c[2], 0.3)], c];
    this.plen = bezLen(...this.path); this.u = 0; this.s = 'stoop'; this.prey = m; this.success = success;
  }
  lift() {
    const ang = this.yaw, a = [this.x, this.y, this.z];
    this.path = [a, [a[0] + Math.cos(ang) * 10, a[1] + 2, a[2] - Math.sin(ang) * 10], [a[0] + Math.cos(ang) * 45, this.H, a[2] - Math.sin(ang) * 45]];
    this.plen = bezLen(...this.path); this.u = 0; this.s = 'lift';
  }
  update(dt, env, elapsed, onCall, onStrike) {
    const v = 9;
    let roll = 0, pitch = 0;
    if (this.s === 'in') {
      const q = this._circ(this.ang), dx = q[0] - this.x, dz = q[1] - this.z, d = Math.hypot(dx, dz);
      this.yaw = Math.atan2(-dz, dx); this.x += dx / d * v * dt; this.z += dz / d * v * dt; this.y = lerp(this.y, this.H, dt * 0.3);
      if (d < v * dt * 2) this.s = 'circle';
    } else if (this.s === 'circle') {
      const w = v / this.R; this.ang += this.dir * w * dt; this.t += w * dt;
      this.C[0] += dt * 0.25; this.y = this.H + Math.sin(this.t * 0.7) * 1.5 + this.t * 0.4;   // Thermik: langsam höher
      const q = this._circ(this.ang); this.x = q[0]; this.z = q[1];
      this.yaw = this.ang + this.dir * Math.PI / 2; roll = this.dir * 0.32;
      this.call -= dt;
      if (this.call <= 0) { this.call = 14 + Math.random() * 20; if (Math.random() < 0.7 && onCall) onCall(this.x, this.y, this.z); }
      if (this.t > this.rounds * TAU) { this.s = 'out'; this.t = 0; }
    } else if (this.s === 'stoop' || this.s === 'lift') {
      const sp = this.s === 'stoop' ? lerp(9, 17, this.u) : lerp(5, 9, this.u);
      this.u = Math.min(1, this.u + sp * dt / this.plen);
      const p = bez(...this.path, this.u), q = bez(...this.path, Math.min(1, this.u + 0.02));
      const dx = q[0] - p[0], dz = q[2] - p[2], h = Math.hypot(dx, dz);
      if (h > 1e-4) this.yaw = Math.atan2(-dz, dx);
      pitch = clamp(Math.atan2(q[1] - p[1], h), -1.0, 0.5);
      this.x = p[0]; this.y = p[1]; this.z = p[2];
      if (this.u >= 1) {
        if (this.s === 'stoop') { pitch = 0; if (onStrike) onStrike(this); else this.lift(); }
        else { this.s = 'out'; this.t = 0; }
      }
    } else if (this.s === 'mantle') {            // auf der Beute: Flügel darüber gebreitet
      this.t += dt; this.y = Math.max(env.groundAt(this.x, this.z), env.top(this.x, this.z, 1)) + 0.1;
      if (this.t > 2.6) this.lift();
    } else if (this.s === 'out') {
      this.x += Math.cos(this.yaw) * v * 1.2 * dt; this.z -= Math.sin(this.yaw) * v * 1.2 * dt; this.y += dt * 0.6; this.t += dt;
      if (this.t > 16) this.s = 'gone';
    }
    // meist segeln (leichte V-Stellung), selten ein paar Flügelschläge; beim Stoß angelegt, am Boden gebreitet
    this.nextFlap -= dt;
    if (this.nextFlap <= 0) { this.flap = 1.1; this.nextFlap = 6 + Math.random() * 10; }
    if (this.s === 'lift') this.flap = Math.max(this.flap, 0.5);
    this.flap = Math.max(0, this.flap - dt);
    const a = this.flap > 0 ? Math.sin(this.flap * TAU * 3) * 0.45 : 0;
    for (const w of this.wings) {
      if (this.s === 'stoop') w.g.rotation.x = this.u < 0.85 ? w.sd * 0.85 : -w.sd * 0.35;
      else if (this.s === 'mantle') w.g.rotation.x = w.sd * (0.25 + Math.sin(elapsed * 3) * 0.05);
      else w.g.rotation.x = -w.sd * (0.12 + a);
    }
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(0, this.yaw, 0);
    this.body.rotation.x = roll; this.body.rotation.z = pitch;
  }
}

/** Eichhörnchen: kommt einen Stamm herab, hüpft über den Boden, macht Männchen, klettert einen anderen Baum hinauf */
class Squirrel {
  constructor(model, plan) {
    Object.assign(this, model, plan, { s: 'down', t: 0, phase: 0, sit: 0, pause: 0, flee: false });
    const A = this.trees[0]; this.x = A.px; this.z = A.pz; this.y = A.gy + 6 + Math.random() * 2; this.yaw = A.face;
  }
  update(dt, env, elapsed) {
    let climb = 0, move = false;
    if (this.s === 'down' || this.s === 'up') {
      const T = this.s === 'down' ? this.trees[0] : this.trees[1];
      this.pause -= dt;
      if (this.pause <= 0) {
        const sp = this.flee ? 2.6 : 1.4;
        this.y += (this.s === 'down' ? -1 : 1) * sp * dt; this.phase += dt * 14; move = true;
        if (!this.flee && Math.random() < dt * 0.5) this.pause = 0.5 + Math.random() * 1.5;   // am Stamm innehalten
      }
      this.x = T.px; this.z = T.pz; this.yaw = T.face;
      climb = this.s === 'down' ? -1 : 1;
      if (this.s === 'down' && this.y <= T.gy + 0.05) { this.y = T.gy; this.s = 'ground'; this.i = 0; this.yaw = T.face + Math.PI; }
      if (this.s === 'up' && this.y > T.gy + 8.5) this.s = 'gone';
    } else if (this.s === 'ground') {
      if (this.sit > 0) {
        this.sit -= dt;
        if (this.sit <= 0) this.i++;
      } else {
        const last = this.i >= this.stops.length, goal = last ? [this.trees[1].px, this.trees[1].pz] : this.stops[this.i];
        const dx = goal[0] - this.x, dz = goal[1] - this.z, d = Math.hypot(dx, dz);
        if (d < 0.1) {
          if (last) { this.s = 'up'; this.y = this.trees[1].gy + 0.05; }
          else { this.sit = 2.5 + Math.random() * 5; }
        } else {
          const sp = this.flee ? 3.4 : 1.7;
          this.yaw = Math.atan2(-dz, dx);
          const st = Math.min(d, sp * dt); this.x += dx / d * st; this.z += dz / d * st;
          const before = this.phase % TAU; this.phase += dt * sp / 0.32 * TAU; move = true;
          if (env.stamp && (this.phase % TAU) < before) env.stamp(this.x, this.z, 0.7);
        }
      }
      this.y = env.groundAt(this.x, this.z);
    }
    // Haltung
    const hopU = move ? Math.abs(Math.sin(this.phase / 2)) : 0;
    this.root.position.set(this.x, this.y + (climb ? 0 : hopU * 0.09), this.z);
    this.root.rotation.set(0, this.yaw, 0);
    if (climb) {
      this.body.rotation.z = climb * Math.PI / 2;
      this.body.position.set(0, 0.1, 0);
      this.tail.rotation.z = -climb * 0.9 + 0.2 + Math.sin(elapsed * 3) * 0.1;
    } else if (this.sit > 0) {
      this.body.rotation.z = 0.95; this.body.position.set(0, 0, 0);         // Männchen machen, Pfoten am Mäulchen
      this.tail.rotation.z = -0.7 + Math.sin(elapsed * 2.5) * 0.08;
      this.head.rotation.z = -0.75 + Math.sin(elapsed * 9) * 0.04;
    } else {
      this.body.rotation.z = move ? Math.sin(this.phase) * 0.25 : 0.1; this.body.position.set(0, 0, 0);
      this.head.rotation.z = 0;
      this.tail.rotation.z = move ? -0.2 + Math.sin(this.phase) * 0.3 : 0.1;
    }
    for (let k = 0; k < 4; k++) this.legs[k].rotation.z = move ? Math.sin(this.phase + (k < 2 ? 0 : Math.PI)) * 0.8 : 0;
  }
}

/** Maus: huscht in kurzen Sätzen, hält schnuppernd inne, taucht wieder ab (im Winter in den Schnee) */
class Mouse {
  constructor(model, x, z, stay) {
    Object.assign(this, model, { x, z, y: -9, yaw: Math.random() * TAU, s: 'pop', t: 0, goal: null, pause: 0.6, stay, phase: 0, hunted: false });
  }
  flee(from) {
    if (this.s !== 'run' && this.s !== 'pop') return;
    this.s = 'flee'; this.pause = 0;
    const a = Math.atan2(-(this.z - from[1]), this.x - from[0]) + (Math.random() - 0.5) * 0.8;
    this.goal = [this.x + Math.cos(a) * 0.8, this.z - Math.sin(a) * 0.8];
  }
  _top(env) { return env.top(this.x, this.z, 1); }
  update(dt, env, elapsed) {
    let move = false;
    if (this.s === 'pop') {
      this.t += dt; this.y = this._top(env) - 0.07 * (1 - Math.min(1, this.t / 0.5));
      if (this.t >= 0.5) this.s = 'run';
    } else if (this.s === 'run' || this.s === 'flee') {
      if (this.s === 'run') { this.stay -= dt; if (this.stay <= 0 && !this.hunted) { this.s = 'dive'; this.t = 0; } }
      if (this.pause > 0) this.pause -= dt;
      else if (!this.goal) {
        for (let i = 0; i < 6 && !this.goal; i++) {
          const a = this.yaw + (Math.random() - 0.5) * 2.4, d = 0.3 + Math.random() * 1.1, q = [this.x + Math.cos(a) * d, this.z - Math.sin(a) * d];
          if (!animalBlocked(q[0], q[1])) this.goal = q;
        }
        if (!this.goal) this.yaw += 1;
      } else {
        const dx = this.goal[0] - this.x, dz = this.goal[1] - this.z, d = Math.hypot(dx, dz);
        if (d < 0.03) {
          this.goal = null;
          if (this.s === 'flee') { this.s = 'dive'; this.t = 0; } else this.pause = 0.2 + Math.random() * 1.8;
        } else {
          this.yaw = Math.atan2(-dz, dx);
          const st = Math.min(d, (this.s === 'flee' ? 2.2 : 1.1) * dt); this.x += dx / d * st; this.z += dz / d * st;
          this.phase += dt * 30; move = true;
        }
      }
      this.y = this._top(env);
    } else if (this.s === 'dive') {
      this.t += dt; this.y = this._top(env) - 0.08 * Math.min(1, this.t / 0.35);
      if (this.t > 0.35) this.s = 'gone';
    }
    this.root.position.set(this.x, this.y + (move ? Math.abs(Math.sin(this.phase)) * 0.012 : 0), this.z);
    this.root.rotation.set(0, this.yaw, 0);
    this.head.rotation.z = !move && this.pause > 0 ? 0.1 + Math.sin(elapsed * 18) * 0.12 : 0;   // schnuppern
    this.tail.rotation.y = Math.sin(elapsed * 5 + this.x) * 0.3;
  }
}

// ---------- Verwaltung: wann wer kommt und was er tut ----------
const NAME = { reh: 'Reh', hirsch: 'Rotwild', fuchs: 'Fuchs', wolf: 'Wolf', hase: 'Hase', maus: 'Maus', bussard: 'Bussard', vogel: 'Vögel', eichhorn: 'Eichhörnchen' };
// Häufigkeit nach der Population im Nordschwarzwald (Holzwald liegt im Rotwildgebiet und zwischen den Wolfsterritorien
// Hornisgrinde und Enztal): mittlere Sekunden bis zum nächsten Besuch zur passenden Tageszeit
const RATE = { maus: 90, reh: 150, vogel: 180, fuchs: 220, eichhorn: 260, bussard: 320, hirsch: 450, hase: 520, wolf: 2400 };
// Jagdbeziehungen: r Entdeckungsweite (m), p Erfolgsquote, maxT so lange wird gehetzt (s)
const HUNT = {
  wolf: { hirsch: { r: 40, p: 0.1, maxT: 22 }, reh: { r: 35, p: 0.18, maxT: 18 }, hase: { r: 18, p: 0.12, maxT: 10 }, fuchs: { r: 15, p: 0, maxT: 6 } },
  fuchs: { hase: { r: 14, p: 0.1, maxT: 7 }, maus: { r: 9, p: 0.35 } },
  bussard: { maus: { p: 0.45 } },
};
const now = () => new Date().toLocaleTimeString();
const FAR = { x: 1e6, y: 0, z: 1e6 };
// Fluchtdistanz vor Bewohnern (m): echtes Wild flieht vor Menschen viel früher als vor der Kamera,
// die man zum Beobachten nah heranführen können soll
const PEOPLE_SHY = { reh: 25, hirsch: 32, fuchs: 18, wolf: 45, hase: 14 };
const BIG = new Set(['reh', 'hirsch', 'fuchs', 'wolf', 'hase']);

export class Wildlife {
  constructor(scene, mat) {
    this.people = [];   // Bewohner draußen (residents.js): verscheuchen wie die Kamera
    this.scene = scene; this.mat = mat;
    this.herds = []; this.fox = null; this.wolf = null; this.hare = null; this.mice = [];
    this.small = [];        // Vögel, Bussard, Eichhörnchen: { kind, list, ... }
    this.cool = { any: 60, maus: 40, reh: 90, vogel: 60, fuchs: 150, eichhorn: 90, bussard: 120, hirsch: 240, hase: 200, wolf: 900, enc: 30 };
    this.precip = 0; this.sunAlt = 0;
    this.groundAt = () => 0; this.snowAt = () => -Infinity; this.crust = () => 0; this.stamp = null; this.season = 'winter'; this.bases = []; this.treeSolid = null;
    this.onSound = null;   // (kind, x, y, z)
    // Revierwild (forest.js): diese Arten kommen aus dem Wald und gehen dorthin zurück
    this.managed = new Set(); this.reserved = null;
    this.pull = null;      // (kind, near) → { members } | null: ein Tier aus dem Wald für eine Begegnung holen
    this.onGone = null;    // (kind, x, z): Tier hat die Lichtung verlassen
    this.log = [];
  }
  setWorld({ groundAt, stamp, snowAt = () => -Infinity, crust = () => 0, season, bases = [], treeSolid = null }) {
    for (const H of this.herds) for (const a of H.deer) a.dispose();
    for (const a of [this.fox, this.wolf, this.hare]) if (a) a.dispose();
    for (const m of this.mice) disposeModel(m);
    for (const g of this.small) for (const m of g.list) disposeModel(m);
    this.herds = []; this.fox = null; this.wolf = null; this.hare = null; this.mice = []; this.small = [];
    Object.assign(this, { groundAt, stamp, snowAt, crust, season, bases, treeSolid });
  }
  get herd() { return this.herds.find((H) => H.kind === 'reh') || null; }
  get busy() { return !!(this.reserved || this.herds.length || this.fox || this.wolf || this.hare || this.mice.length || this.small.length); }
  _has(kind) {
    if (kind === 'reh' || kind === 'hirsch') return this.herds.some((H) => H.kind === kind);
    if (kind === 'fuchs') return !!this.fox;
    if (kind === 'wolf') return !!this.wolf;
    if (kind === 'hase') return !!this.hare;
    if (kind === 'maus') return this.mice.length > 0;
    return this.small.some((G) => G.kind === kind);
  }
  _sound(kind, x, y, z) { if (this.onSound) this.onSound(kind, x, y, z); }

  /** Stamm eines großen Baums nahe der Lichtung: Punkt auf der Rinde, zur Lichtung hin */
  _trunk(test) {
    const cands = this.bases.filter((b) => b[3] >= 5 && test(b));
    for (let i = 0; i < 30 && cands.length; i++) {
      const b = cands[Math.floor(Math.random() * cands.length)];
      let dx = -3 - b[0], dz = 3 - b[1]; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      // Rindenoberfläche suchen (Stamm ist 1 oder 3 Voxel breit)
      let r = 0.6;
      if (this.treeSolid) { const hy = b[2] + 1.2; r = 0; while (r < 0.9 && this.treeSolid(b[0] + dx * r, hy, b[1] + dz * r)) r += 0.04; if (r === 0) continue; r += 0.015; }
      const px = b[0] + dx * r, pz = b[1] + dz * r, out = [b[0] + dx * (r + 0.6), b[1] + dz * (r + 0.6)];
      if (animalBlocked(out[0], out[1])) continue;
      return { px, pz, gy: this.groundAt(px, pz), face: Math.atan2(dz, -dx), out, b };
    }
    return null;
  }
  _env() {
    const groundAt = this.groundAt, snowAt = this.snowAt;
    return { scene: this.scene, groundAt, stamp: this.season === 'winter' ? this.stamp : null, top: (x, z, k) => Math.max(groundAt(x, z), snowAt(x, z, k)), crust: this.crust };
  }

  // Stellen suchen
  _pick(test, tries = 300) {
    for (let i = 0; i < tries; i++) {
      const x = lerp(-33, 43, Math.random()), z = lerp(-27, 31, Math.random());
      if (!animalBlocked(x, z) && test(x, z)) return [x, z];
    }
    return null;
  }
  _edge(avoid) { return this._pick((x, z) => { const o = openness(x, z); return o > 0.02 && o < 0.2 && Math.hypot(x, z) > 13 && (!avoid || Math.hypot(x - avoid[0], z - avoid[1]) > 18); }); }
  /** Waldrand auf der dem Verfolger abgewandten Seite */
  _edgeAway(from, at) {
    const fx = at[0] - from[0], fz = at[1] - from[1], fl = Math.hypot(fx, fz) || 1;
    return this._pick((x, z) => {
      const o = openness(x, z); if (o <= 0.02 || o >= 0.2) return false;
      const ex = x - at[0], ez = z - at[1], d = Math.hypot(ex, ez);
      return d > 6 && d < 35 && (ex * fx + ez * fz) / (d * fl) > 0.35;
    }) || this._edge(from) || [at[0] + fx / fl * 15, at[1] + fz / fl * 15];
  }
  /** Waldrand möglichst nah an einem Punkt im Wald (Übergabe aus dem Revierwild) */
  edgeNear(p) {
    let best = null, bd = 1e9;
    for (let i = 0; i < 12; i++) { const q = this._edge(); if (q) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; } } }
    return best;
  }
  /** Lichtungsbesuch möglich (nie zwei Arten gleichzeitig, Pausen zwischen Besuchen) */
  // Großwild kommt nicht, solange jemand auf der Lichtung ist (Wanderer weit weg, Klo-Gänger am Rand zählen nicht)
  canVisit(kind) { return !this.busy && this.cool.any <= 0 && (this.cool[kind] ?? 0) <= 0 && !(BIG.has(kind) && this.people.some((p) => Math.hypot(p.x + 4, p.z - 2) < 24)); }
  /** Punkt einige Meter weiter in den Wald hinein (öffentlich für forest.js) */
  deepOf(p, dist) { return this._deep(p, dist); }

  /** Startpunkt am Waldrand, von dem aus ein Ort frei erreichbar ist (für Begegnungen) */
  _startNear(near) {
    if (!near) return this._edge();
    return this._pick((x, z) => { const o = openness(x, z), d = Math.hypot(x - near[0], z - near[1]); return o > 0.02 && o < 0.25 && d > 14 && d < 34 && this._segOk([x, z], near); }, 400) || this._edge();
  }
  /** Punkt einige Meter weiter in den Wald hinein (weg von der Lichtung) */
  _deep(p, dist = 7) {
    let dx = p[0] + 2, dz = p[1] - 2; const d = Math.hypot(dx, dz) || 1;
    for (let k = dist; k > 0; k -= 1) {
      const q = [p[0] + dx / d * k, p[1] + dz / d * k];
      if (!animalBlocked(q[0], q[1])) return q;
    }
    return p;
  }
  _segOk(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0.5; s < d; s += 0.5) if (animalBlocked(a[0] + (b[0] - a[0]) * s / d, a[1] + (b[1] - a[1]) * s / d)) return false;
    return true;
  }
  _reach(from, test) {
    for (let i = 0; i < 40; i++) { const p = this._pick(test, 60); if (p && this._segOk(from, p)) return p; }
    return null;
  }

  // ---------- Erscheinen ----------
  spawn(kind, opts = {}) {
    const near = opts.near, winter = this.season === 'winter';
    if ((kind === 'reh' || kind === 'hirsch') && !this._has(kind)) return this._spawnHerd(kind, opts);
    if ((kind === 'fuchs' && !this.fox) || (kind === 'wolf' && !this.wolf)) return this._spawnRover(kind, near, opts.from);
    if (kind === 'hase' && !this.hare) return this._spawnHare(opts.from);
    if (kind === 'maus') return this._spawnMice(near);
    if (kind === 'vogel') {
      const L = this._pick((x, z) => openness(x, z) > 0.5 && Math.hypot(x + 0.3, z - 0.3) > 6);
      if (!L) return false;
      const r = Math.random(), n = r < 0.55 ? 1 : r < 0.85 ? 2 : 3;
      const a = Math.random() * TAU, gy = this.groundAt(L[0], L[1]), list = [];
      for (let i = 0; i < n; i++) {
        const m = new Finch(buildFinch(this.mat, winter, i * 17 + 3), null, i * (0.25 + Math.random() * 0.5));
        if (winter && i % 2 === 1) recolorFemale(m);
        const off = [L[0] + (Math.random() - 0.5) * 1.6, L[1] + (Math.random() - 0.5) * 1.6];
        const tgt = animalBlocked(off[0], off[1]) ? L : off;
        m.fly([L[0] + Math.cos(a) * 32, gy + 11, L[1] - Math.sin(a) * 32], [tgt[0], this.groundAt(tgt[0], tgt[1]), tgt[1]], 2);
        m.x = m.path[0][0]; m.y = m.path[0][1]; m.z = m.path[0][2];
        addModel(this._env(), m); list.push(m);
      }
      this.small.push({ kind: 'vogel', list, t: 0, stay: 15 + Math.random() * 25, left: false });
      this.log.push(`${winter ? 'Gimpel' : 'Buchfinken'} (${n}) ${now()}`);
      return true;
    }
    if (kind === 'bussard' && !this._has('bussard')) {
      const C = near ? [near[0] + (Math.random() - 0.5) * 8, near[1] + (Math.random() - 0.5) * 8] : [-4 + Math.random() * 10, 2 + Math.random() * 6];
      const m = new Buzzard(buildBuzzard(this.mat, 11), C, 14 + Math.random() * 9, this.groundAt(-3, 3) + 26 + Math.random() * 14, Math.random() < 0.5 ? 1 : -1);
      m.root.scale.setScalar(1.15);
      // hoch oben: kein Schattenwurf (dünne Flügel flimmern in der Schattenkarte), Flügel etwas dicker gegen Kantenflimmern
      m.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      for (const w of m.wings) w.g.scale.y = 1.8;
      addModel(this._env(), m);
      this.small.push({ kind: 'bussard', list: [m] });
      this.log.push(`Bussard ${now()}`);
      return true;
    }
    if (kind === 'eichhorn') {
      const A = this._trunk((b) => { const o = openness(b[0], b[1]); return o > 0.03 && o < 0.6; });
      if (!A) return false;
      const B = this._trunk((b) => { const d = Math.hypot(b[0] - A.b[0], b[1] - A.b[1]); return b !== A.b && d > 5 && d < 18; });
      if (!B) return false;
      // Weg über den Boden: ein bis zwei Zwischenhalte, alles frei erreichbar
      const stops = [], n = 1 + (Math.random() < 0.5 ? 1 : 0);
      let p = A.out;
      for (let i = 0; i < n; i++) {
        const q = this._reach(p, (x, z) => Math.hypot(x - lerp(A.out[0], B.out[0], (i + 1) / (n + 1)), z - lerp(A.out[1], B.out[1], (i + 1) / (n + 1))) < 3.5);
        if (q) { stops.push(q); p = q; }
      }
      stops.unshift(A.out); stops.push(B.out);
      for (let i = 1; i < stops.length; i++) if (!this._segOk(stops[i - 1], stops[i])) return false;
      const m = new Squirrel(buildSquirrel(this.mat, winter, 5), { trees: [A, B], stops });
      addModel(this._env(), m);
      this.small.push({ kind: 'eichhorn', list: [m] });
      this.log.push(`Eichhörnchen ${now()}`);
      return true;
    }
    return false;
  }

  _spawnHerd(kind, opts = {}) {
    const start = opts.from ? this.edgeNear(opts.from) : this._edge(); if (!start) return false;
    const deep = this._deep(start), winter = this.season === 'winter';
    const r = Math.random();
    // Rehe meist einzeln; Rotwild: ein Hirsch, zwei Hirsche oder ein Kahlwildrudel (Alttier, Kalb, Schmaltier)
    const members = opts.members || (kind === 'reh'
      ? [{}, ...(r > 0.8 ? [{ s: 0.88 }] : []), ...(r > 0.97 ? [{ s: 0.88 }] : [])]
      : r < 0.45 ? [{ stag: true }] : r < 0.7 ? [{ stag: true }, { stag: true, s: 0.92 }] : [{}, { s: 0.75 }, ...(Math.random() < 0.6 ? [{ s: 0.9 }] : [])]);
    const deer = members.map((M, i) => {
      const a = new Animal(kind === 'reh' ? buildDeer(this.mat, winter, i * 13 + 5) : buildRed(this.mat, winter, i * 13 + 5, !!M.stag),
        deep[0] + (Math.random() - 0.5) * 2.5, deep[1] + (Math.random() - 0.5) * 2.5, this._env());
      if (M.s) a.root.scale.setScalar(M.s);
      a.task = { s: 'enter', wait: i * (1.5 + Math.random() * 2) };
      a.goTo(start[0] + (Math.random() - 0.5) * 2, start[1] + (Math.random() - 0.5) * 2, kind === 'reh' ? 0.7 : 0.85, 'walk');
      return a;
    });
    this.herds.push({ kind, deer, start, stay: 60 + Math.random() * 70, t: 0, fled: false });
    this.log.push(`${kind === 'reh' ? 'Rehe' : members.some((M) => M.stag) ? 'Rothirsch' : 'Kahlwild'} (${deer.length}) ${now()}`);
    return true;
  }

  _spawnRover(kind, near, from) {
    const wolf = kind === 'wolf', winter = this.season === 'winter';
    const start = !near && from ? this.edgeNear(from) : this._startNear(near); if (!start) return false;
    const deep = this._deep(start);
    const a = new Animal(wolf ? buildWolf(this.mat, winter, 9) : buildFox(this.mat, winter, 7), deep[0], deep[1], this._env());
    // Route: über die Lichtung (bei einer Begegnung zuerst dorthin, wo die Beute ist), auf der anderen Seite in den Wald
    const route = [start];
    let p = start;
    if (near) { const q = this._segOk(p, near) ? near : this._reach(p, (x, z) => Math.hypot(x - near[0], z - near[1]) < 4); if (q) { route.push(q); p = q; } }
    for (let i = 0; i < (near ? 2 : 4); i++) {
      const q = !wolf && !near && i === 1 && Math.random() < 0.7 ? this._reach(p, (x, z) => Math.hypot(x + 7.8, z - 0.8) < 3.2 && Math.hypot(x + 7.8, z - 0.8) > 1.6)
        : this._reach(p, (x, z) => openness(x, z) > 0.3 && Math.hypot(x - p[0], z - p[1]) > 5);
      if (q) { route.push(q); p = q; }
    }
    const end = this._edge(start);
    if (end && this._segOk(p, end)) route.push(end, this._deep(end)); else route.push(start, this._deep(start));
    a.task = { s: 'route', route, i: 0, pause: 0 };
    this[wolf ? 'wolf' : 'fox'] = a;
    this.log.push(`${NAME[kind]}${near ? ' (Begegnung)' : ''} ${now()}`);
    if (wolf && this.sunAlt < -4 && Math.random() < 0.6) this._sound('howl', deep[0], this.groundAt(deep[0], deep[1]) + 0.7, deep[1]);
    return true;
  }

  _spawnHare(from) {
    const start = from ? this.edgeNear(from) : this._edge(); if (!start) return false;
    const deep = this._deep(start, 4);
    const a = new Animal(buildHare(this.mat, this.season === 'winter', 21), deep[0], deep[1], this._env());
    a.goTo(start[0], start[1], 1.2, 'run');
    a.task = { s: 'enter', left: 0 };
    this.hare = a;
    this.log.push(`Feldhase ${now()}`);
    return true;
  }

  _spawnMice(near) {
    if (this.mice.length) return false;
    const winter = this.season === 'winter';
    const L = near ? this._pick((x, z) => Math.hypot(x - near[0], z - near[1]) < 3 && openness(x, z) > 0.15, 150)
      : this._pick((x, z) => openness(x, z) > 0.15 && Math.hypot(x + 0.3, z - 0.3) > 5);
    if (!L) return false;
    const n = Math.random() < 0.2 ? 2 : 1, red = Math.random() < 0.45;   // Rötel- oder Waldmaus
    for (let i = 0; i < n; i++) {
      const m = new Mouse(buildMouse(this.mat, i * 7 + 3, red), L[0] + (Math.random() - 0.5) * 0.8, L[1] + (Math.random() - 0.5) * 0.8,
        winter ? 8 + Math.random() * 14 : 25 + Math.random() * 45);
      m.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      addModel(this._env(), m); this.mice.push(m);
    }
    this.log.push(`${red ? 'Rötelmaus' : 'Waldmaus'} (${n})${near ? ' (Begegnung)' : ''} ${now()}`);
    return true;
  }

  // ---------- Jagd ----------
  _preyList() {
    const L = [];
    for (const H of this.herds) if (!H.fled) for (const a of H.deer) if (a.task.s !== 'enter' || !a.target) L.push({ kind: H.kind, a, H });
    if (this.hare && ['enter', 'feed', 'going'].includes(this.hare.task.s)) L.push({ kind: 'hase', a: this.hare });
    if (this.fox && this.fox.task.s === 'route') L.push({ kind: 'fuchs', a: this.fox });
    for (const m of this.mice) if (m.s === 'run' && !m.hunted) L.push({ kind: 'maus', a: m });
    return L;
  }
  _hunts(dt) {
    for (const P of [this.fox, this.wolf]) {
      if (!P || P.task.s !== 'route' || P.task.hunt || P.jump) continue;
      const rel = HUNT[P.kind];
      for (const q of this._preyList()) {
        const r = rel[q.kind]; if (!r || q.a === P || openness(q.a.x, q.a.z) < 0.15) continue;   // nur Beute auf der Lichtung
        if (Math.hypot(q.a.x - P.x, q.a.z - P.z) < r.r && Math.random() < dt * 1.5) { this._startHunt(P, q, r); break; }
      }
    }
    // Bussard: kreist er über einer Maus auf offener Fläche, stößt er herab
    const G = this.small.find((g) => g.kind === 'bussard'), B = G && G.list[0];
    if (!B) return;
    if (B.s === 'circle') {
      for (const m of this.mice) {
        if (m.s !== 'run' || m.hunted || openness(m.x, m.z) < 0.25 || Math.hypot(m.x - B.C[0], m.z - B.C[1]) > B.R + 15) continue;
        if (Math.random() < dt * 0.35) {
          m.hunted = true; m.stay = Math.max(m.stay, 12);
          const ok = Math.random() < HUNT.bussard.maus.p;
          B.stoopAt(m, ok, Math.max(this.groundAt(m.x, m.z), this.snowAt(m.x, m.z, 1)));
          this.log.push(`Bussard stößt auf Maus${ok ? ' (Erfolg)' : ''} ${now()}`);
        }
        break;
      }
    } else if (B.s === 'stoop' && B.prey) {
      const m = B.prey;
      if (B.success) m.pause = Math.max(m.pause, 0.2);                       // die Maus ahnt nichts
      else if (B.u > 0.72 && m.s === 'run') m.flee([B.x, B.z]);             // sie taucht gerade noch ab
    }
  }
  _startHunt(P, q, r) {
    const success = Math.random() < r.p;
    P.task.hunt = { q, t: 0, success, maxT: r.maxT || 10 };
    this.log.push(`${NAME[P.kind]} jagt ${NAME[q.kind]}${success ? ' (Erfolg)' : ''} ${now()}`);
    if (q.kind === 'maus') { q.a.hunted = true; q.a.stay = Math.max(q.a.stay, 20); return; }
    // erst anpirschen; die Beute bemerkt den Räuber auf 8–20 m, sonst startet er auf kurze Distanz den Spurt
    Object.assign(P.task.hunt, { stalk: true, notice: 8 + Math.random() * 12, rush: P.kind === 'wolf' ? 12 : 6 });
  }
  /** Beute flüchtet vor src ({x, z}: Räuber oder Kamera) */
  _scare(q, src) {
    if (q.kind === 'reh' || q.kind === 'hirsch') {
      const H = q.H; if (H.fled) return;
      H.fled = true;
      const a0 = q.a;
      this._sound(H.kind === 'reh' ? 'bark' : 'stagbark', a0.x, a0.root.position.y, a0.z);
      const away = this._edgeAway([src.x, src.z], [a0.x, a0.z]);
      for (const a of H.deer) {
        a.task = { s: 'flee', to: away }; a.neckGoal = -0.15;
        a.goTo(away[0] + (Math.random() - 0.5) * 2, away[1] + (Math.random() - 0.5) * 2, H.kind === 'reh' ? 6.3 + Math.random() * 0.6 : 7 + Math.random() * 0.5, 'run');
      }
    } else if (q.kind === 'hase') {
      this.hare.task = { s: 'flee', src, zig: 0, t: 0 };
      this.hare.neckGoal = 0;
    } else if (q.kind === 'fuchs') {
      const F = this.fox; F.task.hunt = null; F.jump = null; F.task.s = 'flee'; F.neckGoal = 0;
      const away = this._edgeAway([src.x, src.z], [F.x, F.z]); F.goTo(away[0], away[1], 6.5, 'run');
    }
  }
  /** Maus wird gefangen und im Fang/in den Fängen davongetragen */
  _carry(P, m) {
    this.mice = this.mice.filter((x) => x !== m);
    m.s = 'caught';
    const bird = P instanceof Buzzard, host = bird ? P.body : P.head;
    m.root.removeFromParent(); host.add(m.root);
    if (bird) { m.root.position.set(0.03, -0.09, 0); m.root.rotation.set(0, 0, -0.3); }
    else { m.root.position.set(P.mouth[0], P.mouth[1] - 0.03, 0); m.root.rotation.set(0, Math.PI / 2, 0.2); }
    m.root.scale.setScalar(1 / (P.root.scale.x * host.scale.x));
    P.carry = { m, t: bird ? 1e9 : 6 + Math.random() * 3 };
    this._sound('squeak', P.x, P.y ?? P.root.position.y, P.z);
  }
  /** Räuber hetzt (große Beute) bzw. schleicht an und springt (Maus) */
  _chase(P, dt) {
    const T = P.task, Hn = T.hunt, Q = Hn.q.a;
    Hn.t += dt;
    if (Hn.q.kind === 'maus') {
      if (!Hn.pounced) {
        if (Q.s !== 'run') { T.hunt = null; T.pause = 1; return; }
        const dx = Q.x - P.x, dz = Q.z - P.z, d = Math.hypot(dx, dz);
        if (d < 3) Q.pause = Math.max(Q.pause, 0.3);                        // die Maus erstarrt
        if (d > 1.5) { P.goTo(Q.x, Q.z, d > 4 ? 1.0 : 0.45, 'walk'); P.neckGoal = -0.6; P.neckLook = 0; }
        else { P.target = null; P.yaw = Math.atan2(-dz, dx); P.jump = { t: 0, dur: 0.75, dist: Math.max(0.3, d - 0.15) }; Hn.pounced = true; }
      } else if (!P.jump) {
        if (Hn.success && (Q.s === 'run' || Q.s === 'flee')) this._carry(P, Q); else Q.flee([P.x, P.z]);
        this.log.push(`${NAME[P.kind]}: Mäusesprung ${Hn.success ? 'erfolgreich' : 'daneben'} ${now()}`);
        T.hunt = null; T.pause = 2; T.arrive = false; P.neckGoal = -0.2;
      }
      return;
    }
    if (Hn.stalk) {
      const d = Math.hypot(Q.x - P.x, Q.z - P.z), alarmed = Hn.q.H ? Hn.q.H.fled : Q.task.s === 'flee';
      if (d < Hn.rush || d < Hn.notice || alarmed) { Hn.stalk = false; Hn.t = 0; if (!alarmed) this._scare(Hn.q, P); }
      else if (Hn.t > 40 || !Q.alive || ['deep', 'gone', 'going'].includes(Q.task.s)) { T.hunt = null; T.s = 'leave'; return; }
      else { P.goTo(Q.x, Q.z, P.kind === 'wolf' ? 1.4 : 0.8, 'walk'); P.neckGoal = -0.35; P.neckLook = 0; return; }
    }
    const preyDone = !Q.alive || Q.task.s === 'gone';
    if (preyDone) {
      if (Hn.success) {
        // geschlagen wird außer Sicht im Wald
        // die Beute ist im Wald verschwunden; der Räuber folgt bis dorthin und noch tiefer hinein
        if (Q.alive) Q.task.s = 'gone';
        Q.killed = true;
        this.log.push(`${NAME[P.kind]} hat ${NAME[Hn.q.kind]} im Wald geschlagen ${now()}`);
        const q = this._deep([Q.x, Q.z], 6); P.goTo(q[0], q[1], Math.max(4, P.speed), 'run'); T.s = 'deep';
      } else { T.s = 'leave'; this.log.push(`${NAME[Hn.q.kind]} entkommt ${NAME[P.kind]} ${now()}`); }
      T.hunt = null; return;
    }
    if (!Hn.success && Hn.t > Hn.maxT) { T.hunt = null; T.s = 'leave'; P.neckGoal = -0.2; this.log.push(`${NAME[P.kind]} gibt auf ${now()}`); return; }
    const d = Math.hypot(Q.x - P.x, Q.z - P.z), qs = Math.max(Q.speed, 2.5), open = openness(Q.x, Q.z) > 0.05;
    // Erfolg: dranbleiben, aber auf der Lichtung nicht einholen; sonst fällt der Räuber zurück
    const sp = Hn.success ? (d < 1.8 && open ? qs * 0.97 : qs * 1.12) : (d < 2.5 ? qs * 0.8 : qs * 0.96);
    P.goTo(Q.x, Q.z, sp, 'run'); P.neckGoal = -0.05; P.neckLook = 0;
  }

  // ---------- Steuerung der Arten ----------
  _updateHerd(H, dt, elapsed, camPos) {
    const red = H.kind === 'hirsch', walk = red ? 0.85 : 0.7;
    H.t += dt;
    const shy = red ? 10 : 7;
    const close = H.deer.find((a) => { const c = this._src(a.x, a.z, camPos, H.kind); return Math.hypot(c.x - a.x, c.z - a.z) < shy && c.y - a.root.position.y < 6; });
    if (close && !H.fled) { const c = this._src(close.x, close.z, camPos, H.kind); this._scare({ kind: H.kind, a: close, H }, { x: c.x, z: c.z }); }
    for (const a of H.deer) {
      const T = a.task;
      T.wait = (T.wait || 0) - dt;
      if (T.wait > 0) { a.update(dt, elapsed); continue; }
      if (T.s === 'enter') {
        if (a.target) { a.update(dt, elapsed); continue; }
        const p = this._reach([a.x, a.z], (x, z) => openness(x, z) > 0.45 && Math.hypot(x, z) > 8);
        if (p) { a.goTo(p[0], p[1], walk, 'walk'); T.s = 'walking'; } else T.wait = 1;
      } else if (T.s === 'walking') {
        a.neckGoal = -0.35;
        if (!a.target) { T.s = 'graze'; T.wait = 0; T.left = 8 + Math.random() * 14; }
      } else if (T.s === 'graze') {
        T.left -= dt;
        // äsen, ab und zu sichern (Kopf hoch, umschauen)
        if (!T.next || elapsed > T.next) {
          const r = Math.random();
          if (r < 0.25) { a.neckGoal = -0.25; a.neckLook = (Math.random() - 0.5) * 1.6; T.next = elapsed + 2 + Math.random() * 3; }
          else { a.neckGoal = red ? -2.1 : -2.3; a.neckLook = 0; T.next = elapsed + 3 + Math.random() * 6; }
        }
        if (T.left <= 0) {
          if (H.t > H.stay) { T.s = 'leave'; }
          else {
            const p = this._reach([a.x, a.z], (x, z) => openness(x, z) > 0.4 && Math.hypot(x - a.x, z - a.z) < 6 && Math.hypot(x, z) > 7);
            if (p) { a.neckGoal = -0.6; a.goTo(p[0], p[1], walk * 0.7, 'walk'); T.s = 'walking'; } else T.left = 5;
          }
        }
      } else if (T.s === 'leave') {
        const p = H.exit || (H.exit = this._edge() || H.start);
        a.neckGoal = -0.35; a.neckLook = 0;
        if (this._segOk([a.x, a.z], p)) a.goTo(p[0], p[1], walk * 1.1, 'walk');
        else { const q = this._reach([a.x, a.z], (x, z) => openness(x, z) < 0.25); if (q) a.goTo(q[0], q[1], walk * 1.1, 'walk'); }
        T.s = 'going';
      } else if (T.s === 'going' || T.s === 'flee') {
        if (!a.target) { const q = this._deep([a.x, a.z], T.s === 'flee' ? 10 : 7); a.goTo(q[0], q[1], T.s === 'flee' ? 5 : walk, T.s === 'flee' ? 'run' : 'walk'); T.s = 'deep'; }
      } else if (T.s === 'deep') {
        if (!a.target) T.s = 'gone';
      }
      a.update(dt, elapsed);
    }
    if (H.t > H.stay + 300) for (const a of H.deer) a.task.s = 'gone';   // Absicherung: niemand bleibt ewig hängen
    if (H.deer.every((a) => a.task.s === 'gone')) {
      if (this.onGone) { const a = H.deer.find((d) => !d.killed) || H.deer[0]; this.onGone(H.kind, a.x, a.z, H.deer.filter((d) => d.killed).length); }
      for (const a of H.deer) a.dispose();
      this.cool[H.kind] = red ? 600 + Math.random() * 600 : 240 + Math.random() * 360; this.cool.any = 90 + Math.random() * 120;
      return true;
    }
    return false;
  }

  _updateRover(F, dt, elapsed, camPos) {
    const T = F.task, wolf = F.kind === 'wolf';
    if (F.carry) { F.carry.t -= dt; if (F.carry.t <= 0) { disposeModel(F.carry.m); F.carry = null; } }
    // Menschen: der Wolf meidet sie weiträumig, der Fuchs erst auf kurze Distanz
    const shy = wolf ? 14 : 5;
    const src = this._src(F.x, F.z, camPos, F.kind);
    const close = Math.hypot(src.x - F.x, src.z - F.z) < shy && src.y - F.root.position.y < shy;
    if (close && !['flee', 'deep', 'gone'].includes(T.s)) {
      if (T.hunt && T.hunt.q.kind === 'maus') T.hunt.q.a.hunted = false;
      T.hunt = null; F.jump = null;
      const away = this._edgeAway([src.x, src.z], [F.x, F.z]);
      T.s = 'flee'; F.neckGoal = 0; F.goTo(away[0], away[1], wolf ? 7 : 5.5, 'run');
    }
    if (T.hunt) this._chase(F, dt);
    else if (T.s === 'route') {
      if (T.pause > 0) {
        T.pause -= dt;
        if (T.pounce && T.pause < 1.1 && !F.jump) { F.jump = { t: 0, dur: 0.75, dist: 1.1 }; T.pounce = false; T.pounced = true; }
      } else if (!F.target) {
        if (T.i >= T.route.length) T.s = 'gone';
        else {
          const p = T.route[T.i++];
          F.neckGoal = wolf ? -0.05 : -0.15; F.neckLook = 0; F.goTo(p[0], p[1], wolf ? 1.9 : 1.3, 'trot');
          T.arrive = true;
        }
      }
      // Mäusesprung in den Schnee: manchmal kommt er mit einer Maus im Fang wieder hoch
      if (T.pounced && !F.jump) {
        T.pounced = false;
        if (Math.random() < 0.3) {
          const m = buildMouse(this.mat, 5, Math.random() < 0.45); addModel(this._env(), m);
          this._carry(F, m); this.log.push(`Fuchs fängt Maus unter dem Schnee ${now()}`);
        }
      }
      if (!F.target && T.arrive && T.pause <= 0) {
        T.arrive = false;
        if (wolf) {                                    // stehen, wittern, umschauen; nachts selten heulen
          T.pause = 1.5 + Math.random() * 2.5; F.neckGoal = Math.random() < 0.5 ? -0.6 : 0.05; F.neckLook = (Math.random() - 0.5) * 1.4;
          if (this.sunAlt < -6 && Math.random() < 0.15) this._sound('howl', F.x, F.root.position.y + 0.7, F.z);
        } else {
          // am Wegpunkt: schnuppern oder (im Schnee) Mäusesprung
          if (this.season === 'winter' && Math.random() < 0.55) { T.pause = 2.6; T.pounce = true; F.neckGoal = -0.5; }
          else { T.pause = 2 + Math.random() * 3; F.neckGoal = -0.9; }
          if (Math.random() < 0.35 && this.sunAlt < -6 && this.season === 'winter') this._sound('fox', F.x, F.root.position.y, F.z);
        }
      }
    } else if (T.s === 'flee' && !F.target) { const q = this._deep([F.x, F.z], 10); F.goTo(q[0], q[1], 4, 'run'); T.s = 'deep'; }
    else if (T.s === 'leave') { const q = this._deep([F.x, F.z], 10); F.neckGoal = -0.1; F.goTo(q[0], q[1], wolf ? 1.9 : 1.3, 'trot'); T.s = 'deep'; }
    else if (T.s === 'deep' && !F.target) T.s = 'gone';
    F.update(dt, elapsed);
    T.life = (T.life || 0) + dt; if (T.life > 400) T.s = 'gone';
    if (T.s === 'gone') {
      if (this.onGone) this.onGone(F.kind, F.x, F.z, F.killed ? 1 : 0);
      F.dispose(); this[wolf ? 'wolf' : 'fox'] = null;
      this.cool[F.kind] = wolf ? 1800 + Math.random() * 1800 : 300 + Math.random() * 420; this.cool.any = 90 + Math.random() * 120;
    }
  }

  _updateHare(dt, elapsed, camPos) {
    const A = this.hare, T = A.task;
    const src = this._src(A.x, A.z, camPos, 'hase');
    if (!['flee', 'deep', 'gone'].includes(T.s) && Math.hypot(src.x - A.x, src.z - A.z) < 8 && src.y - A.root.position.y < 5)
      this._scare({ kind: 'hase', a: A }, { x: src.x, z: src.z });
    A.pitchAdd = 0;
    if (T.s === 'enter') {
      if (!A.target) { T.s = 'feed'; T.left = 25 + Math.random() * 45; T.next = 0; }
    } else if (T.s === 'feed') {
      // äsen in kleinen Sprüngen, zwischendurch Männchen machen
      T.left -= dt;
      if (!A.target && elapsed > T.next) {
        const r = Math.random();
        if (r < 0.35) {
          const q = this._reach([A.x, A.z], (x, z) => Math.hypot(x - A.x, z - A.z) < 2.5 && openness(x, z) > 0.15);
          if (q) A.goTo(q[0], q[1], 0.9, 'run');
          T.next = elapsed + 1;
        } else if (r < 0.55) { T.up = 2 + Math.random() * 2; T.next = elapsed + T.up; }
        else { A.neckGoal = -0.9; T.next = elapsed + 2 + Math.random() * 4; }
      }
      if (T.up > 0) { T.up -= dt; A.pitchAdd = 0.75; A.neckGoal = 0.5; A.neckLook = Math.sin(elapsed * 0.9) * 0.5; }
      else if (!A.target) { A.pitchAdd = 0.12; if (A.neckGoal > 0) A.neckGoal = -0.2; A.neckLook = 0; }
      if (T.left <= 0 && !A.target) {
        const e = this._reach([A.x, A.z], (x, z) => { const o = openness(x, z); return o > 0.02 && o < 0.2; });
        if (e) A.goTo(e[0], e[1], 1.6, 'run');
        T.s = 'going';
      }
    } else if (T.s === 'going') {
      if (!A.target) { const q = this._deep([A.x, A.z], 6); A.goTo(q[0], q[1], 1.4, 'run'); T.s = 'deep'; }
    } else if (T.s === 'flee') {
      // Haken schlagen: alle halbe Sekunde neue Richtung, weg vom Verfolger
      T.t += dt; T.zig -= dt; A.neckGoal = 0.1;
      if (T.zig <= 0) {
        T.zig = 0.4 + Math.random() * 0.5;
        if (openness(A.x, A.z) < 0.04 && T.t > 2) { const q = this._deep([A.x, A.z], 10); A.goTo(q[0], q[1], 7, 'run'); T.s = 'deep'; }
        else {
          const base = Math.atan2(-(A.z - T.src.z), A.x - T.src.x);
          for (let i = 0; i < 6; i++) {
            const ang = base + (Math.random() - 0.5) * (1.6 + i * 0.4), q = [A.x + Math.cos(ang) * 5, A.z - Math.sin(ang) * 5];
            if (!animalBlocked(q[0], q[1])) { A.goTo(q[0], q[1], 9, 'run'); break; }
          }
        }
      }
    } else if (T.s === 'deep') {
      if (!A.target) T.s = 'gone';
    }
    // in Ruhe geduckt (Läufe unter dem Körper), beim Hoppeln aufgerichtet
    A.body.position.y += ((A.speed < 0.3 && !(T.up > 0) ? -0.06 : 0) - A.body.position.y) * Math.min(1, dt * 6);
    A.update(dt, elapsed);
    A.life = (A.life || 0) + dt; if (A.life > 300) T.s = 'gone';
    if (T.s === 'gone') { if (this.onGone) this.onGone('hase', A.x, A.z, A.killed ? 1 : 0); A.dispose(); this.hare = null; this.cool.hase = 400 + Math.random() * 500; this.cool.any = 90 + Math.random() * 120; }
  }

  _updateMice(dt, elapsed, camPos) {
    for (const m of this.mice) {
      const c = this._src(m.x, m.z, camPos);
      if (Math.hypot(c.x - m.x, c.z - m.z) < 2.5 && c.y - m.y < 2.5) m.flee([c.x, c.z]);
      m.update(dt, this._env(), elapsed);
    }
    const gone = this.mice.filter((m) => m.s === 'gone');
    if (gone.length) {
      for (const m of gone) disposeModel(m);
      this.mice = this.mice.filter((m) => m.s !== 'gone');
      if (!this.mice.length) { this.cool.maus = 60 + Math.random() * 120; this.cool.any = 40 + Math.random() * 60; }
    }
  }

  _updateSmall(dt, elapsed, camPos) {
    for (const G of this.small) {
      if (G.kind === 'vogel') {
        G.t += dt;
        const onGround = G.list.filter((m) => m.s === 'ground');
        const scared = onGround.some((m) => { const c = this._src(m.x, m.z, camPos); return Math.hypot(c.x - m.x, c.y - m.y, c.z - m.z) < 5; });
        if (onGround.length && !G.left && (scared || G.t > G.stay)) {
          G.left = true;
          const T = this._trunk(() => true);
          onGround.forEach((m, i) => {
            const to = T ? [T.b[0] + (Math.random() - 0.5) * 2, T.gy + 6 + Math.random() * 3, T.b[1] + (Math.random() - 0.5) * 2]
              : [m.x + 30, m.y + 12, m.z];
            m.fly([m.x, m.y, m.z], to, 1.5); m.s = 'out'; m.delay = scared ? 0 : i * 0.4;
          });
          const m = onGround[0]; this._sound(scared ? 'flutter' : 'finch', m.x, m.y, m.z);
        } else if (onGround.length && Math.random() < dt / 15) { const m = onGround[0]; this._sound('finch', m.x, m.y, m.z); }
        // abfliegende Vögel ggf. kurz verzögert starten
        for (const m of G.list) {
          if (m.s === 'out' && m.delay > 0) { m.delay -= dt; m.flapWings('fold'); continue; }
          m.update(dt, this._env(), elapsed);
        }
      } else if (G.kind === 'bussard') {
        G.list[0].update(dt, this._env(), elapsed, (x, y, z) => this._sound('buzzard', x, y, z), (B) => {
          const m = B.prey; B.prey = null;
          if (B.success && m.s !== 'gone' && m.s !== 'dive' && m.s !== 'caught') { this._carry(B, m); B.s = 'mantle'; B.t = 0; }
          else B.lift();
        });
      } else if (G.kind === 'eichhorn') {
        const m = G.list[0];
        const c = this._src(m.x, m.z, camPos);
        if (!m.flee && Math.hypot(c.x - m.x, c.z - m.z) < 4 && c.y - m.y < 4) {
          m.flee = true; m.pause = 0;
          this._sound('squirrel', m.x, m.y, m.z);
          if (m.s === 'down') m.s = 'up', m.trees[1] = m.trees[0];
          else if (m.s === 'ground') { m.sit = 0; m.i = m.stops.length; }
        }
        m.update(dt, this._env(), elapsed);
      }
      if (G.list.every((m) => m.s === 'gone')) {
        for (const m of G.list) disposeModel(m);
        G.done = true;
        this.cool.any = 60 + Math.random() * 120;
        this.cool[G.kind] = { vogel: 200 + Math.random() * 300, bussard: 400 + Math.random() * 500, eichhorn: 300 + Math.random() * 400 }[G.kind];
      }
    }
    this.small = this.small.filter((G) => !G.done);
  }

  /** Begegnungen: ist Beute da, kann ein passender Räuber dazukommen (und beim Fuchs eine Maus) */
  _encounters(dt, dusk, night, sunAlt, dry, winter) {
    if (this.cool.enc > 0) return;
    const E = (rate, kind, near) => {
      if (this._has(kind) || Math.random() >= dt / rate) return;
      let members;
      if (this.managed.has(kind)) {                     // nur wenn so ein Tier gerade im Wald unterwegs ist
        const P = this.pull ? this.pull(kind, near) : null;
        if (!P) return;
        members = P.members;
      }
      if (this.spawn(kind, { near, members })) this.cool.enc = 120;
      else if (this.managed.has(kind) && this.onGone) this.onGone(kind, null, null);   // zurück an den alten Platz im Wald
    };
    const m = this.mice.find((x) => x.s === 'run' && !x.hunted);
    if (m) { if (dusk) E(150, 'fuchs', [m.x, m.z]); else if (sunAlt > 10 && dry > 0.7) E(winter ? 240 : 120, 'bussard', [m.x, m.z]); }
    if (this.hare && this.hare.task.s === 'feed' && dusk) { E(200, 'fuchs', [this.hare.x, this.hare.z]); E(2500, 'wolf', [this.hare.x, this.hare.z]); }
    for (const H of this.herds) if (!H.fled && dusk) E(H.kind === 'reh' ? 2500 : 1600, 'wolf', [H.deer[0].x, H.deer[0].z]);
    const F = this.fox;
    if (F && F.task.s === 'route' && !F.task.hunt) {
      const wp = F.task.route[Math.min(F.task.i, F.task.route.length - 1)];
      if (!winter && dusk) E(30, 'maus', wp);
      if (night) E(3000, 'wolf', [F.x, F.z]);
    }
  }

  /** Nächste Störung an (x, z): Kamera oder ein Bewohner draußen (this.people, je { x, y: Kopfhöhe, z }) */
  _src(x, z, cam, kind) {
    let best = cam, d = Math.hypot(cam.x - x, cam.z - z);
    // Bewohner wirken auf größere Distanz: Abstand für den Vergleich mit der Fluchtdistanz der Kamera skalieren
    const k = kind && PEOPLE_SHY[kind] ? (kind === 'reh' ? 7 : kind === 'hirsch' ? 10 : kind === 'wolf' ? 14 : kind === 'fuchs' ? 5 : 8) / PEOPLE_SHY[kind] : 1;
    for (const p of this.people) { const e = Math.hypot(p.x - x, p.z - z) * k; if (e < d) { d = e; best = { x: x + (p.x - x) * k, y: p.y, z: z + (p.z - z) * k, person: true }; } }
    return best;
  }
  /** Bewohner im Umkreis r um (x, z)? */
  peopleNear(x, z, r) { return this.people.some((p) => Math.hypot(p.x - x, p.z - z) < r); }

  /** dt Echtzeit; hours Szenenzeit; sunAlt; camPos */
  update(dt, elapsed, hours, sunAlt, camPos, paused) {
    this.sunAlt = sunAlt;
    if (this.tame) { camPos = FAR; this.people = []; }   // Debug: Kamera und Bewohner verscheuchen nichts
    else if (this.calmCam) camPos = FAR;                  // Einstieg: Großaufnahme des Vogels
    const twilight = sunAlt > -12 && sunAlt < 10, night = sunAlt < -6, day = sunAlt > 2, dusk = twilight || night;
    const winter = this.season === 'winter', dry = 1 - clamp(this.precip * 1.3, 0, 0.95);
    if (!paused) {
      for (const k in this.cool) this.cool[k] -= dt;
      // Tageszeit der Arten: Reh und Rotwild in der Dämmerung, Fuchs und Wolf nachts, Maus nachts (im Winter meist unter dem Schnee)
      const act = {
        maus: (dusk ? 1 : 0.25) * (winter ? 0.35 : 1),
        reh: twilight ? 1 : night ? 0.15 : 0.02,
        hirsch: twilight ? 1 : night ? 0.6 : 0.03,
        hase: twilight ? 1 : night ? 0.7 : 0.05,
        fuchs: night ? 1 : twilight ? 0.2 : 0,
        wolf: night ? 1 : twilight ? 0.5 : 0.02,
        vogel: day ? dry : 0, eichhorn: day ? dry : 0,
        bussard: sunAlt > 10 && this.precip <= 0.2 ? 1 : 0,
      };
      // selten, und nie zwei Arten gleichzeitig (außer bei einer Jagdbegegnung)
      if (!this.busy && this.cool.any <= 0) {
        for (const k in RATE) if (!this.managed.has(k) && this.cool[k] <= 0 && act[k] > 0 && Math.random() < dt / RATE[k] * act[k] && this.spawn(k)) break;
      }
      this._encounters(dt, dusk, night, sunAlt, dry, winter);
    }
    this._hunts(dt);
    this._updateSmall(dt, elapsed, camPos);
    this._updateMice(dt, elapsed, camPos);
    this.herds = this.herds.filter((H) => !this._updateHerd(H, dt, elapsed, camPos));
    if (this.fox) this._updateRover(this.fox, dt, elapsed, camPos);
    if (this.wolf) this._updateRover(this.wolf, dt, elapsed, camPos);
    if (this.hare) this._updateHare(dt, elapsed, camPos);
  }

  /** Begegnung zum Testen: Beute erscheinen lassen, dann den Räuber dorthin schicken */
  encounter(pred, prey) {
    if (!this._has(prey) && !this.spawn(prey)) return false;
    const P = prey === 'maus' ? this.mice[0] : prey === 'hase' ? this.hare : prey === 'fuchs' ? this.fox : this.herds.find((H) => H.kind === prey)?.deer[0];
    const near = P ? (P.target || [P.x, P.z]) : null;
    return this.spawn(pred, { near });
  }

  get status() {
    const st = (a) => `${a.task.s}${a.task.hunt ? '→' + a.task.hunt.q.kind : ''} @${a.x.toFixed(1)},${a.z.toFixed(1)}`;
    return {
      klein: this.small.map((G) => `${G.kind}: ${G.list.map((m) => `${m.s} @${m.x.toFixed(1)},${m.y.toFixed(1)},${m.z.toFixed(1)}`).join(' | ')}`),
      rudel: this.herds.map((H) => `${H.kind}: ${H.deer.map((a) => `${a.task.s} @${a.x.toFixed(1)},${a.z.toFixed(1)}`).join(' | ')}`),
      fuchs: this.fox ? st(this.fox) : null, wolf: this.wolf ? st(this.wolf) : null, hase: this.hare ? `${this.hare.task.s} @${this.hare.x.toFixed(1)},${this.hare.z.toFixed(1)}` : null,
      maus: this.mice.map((m) => `${m.s} @${m.x.toFixed(1)},${m.z.toFixed(1)}`),
      log: this.log.slice(-8),
    };
  }
}
