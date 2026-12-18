// Holzschopf und Klohäuschen im Feinraster (12,5 cm) mit Innenraum, nach Fotos 2024–2026.
// Jedes Gebäude liefert { grid, roof }: das Dach liegt in einem eigenen Gitter und wird
// in der Innenansicht (Knopf „Innenraum“) zusammen mit dem Hüttendach ausgeblendet.
import { VoxelGrid, K, hash3, vary, shade, snowPass, noise2 } from 'voxel';

const V = 0.125;

// Gitter um einen Grundriss anlegen: lokale Indizes i (x), j (y), k (z); Boden des Innenraums bei j = F
function frame(x0, z0, nx, nz, floorY, F, ny) {
  const g = new VoxelGrid({ nx, ny, nz, size: V, ox: x0, oy: floorY - F * V, oz: z0 });
  const roof = new VoxelGrid({ nx, ny, nz, size: V, ox: x0, oy: floorY - F * V, oz: z0 });
  return { g, roof };
}

// ---------------- Holzschopf ----------------
// Tür zur Wegseite (-z). Innen: Bretterboden, Brennholz links und hinten, Mittelpfosten,
// Hackklotz, Regal rechts mit schwarzer Pfanne, Grillrost, Schaufeln, Karton mit Anfeuerholz.
// Wände aus senkrechten Brettern mit Luftspalten (seitlich/hinten), Pultdach.
export function buildShed(season, c, groundAt) {
  const winter = season === 'winter';
  const L = 40, D = 27, O = 9, F = 16;              // 5,0 × 3,4 m, Rand 9 (offener Türflügel), 2 m Platz für Steinsockel
  const x0 = c[0] - (L / 2 + O) * V, z0 = c[1] - (D / 2 + O) * V;
  let gmax = -1e9;
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) gmax = Math.max(gmax, groundAt(c[0] + (a / 4 - 0.5) * L * V, c[1] + (b / 4 - 0.5) * D * V));
  const floorY = gmax + 0.2;
  const { g, roof } = frame(x0, z0, L + 2 * O, D + 2 * O, floorY, F, F + 30);
  const P = (i, j, k, kind, col) => g.set(i + O, j, k + O, kind, col);
  const R = (i, j, k, kind, col) => roof.set(i + O, j, k + O, kind, col);
  const top = (k) => F + 19 - Math.round((k * 3) / (D - 1));   // vorne (Tür) höher
  const BOARD = (i, j, k, s) => {
    const b = i + k * 7 + s;
    let col = vary(hash3(b, 1, 1) < 0.5 ? 0x7d6a54 : 0x907a62, 0.08, hash3(b, 2, 2));
    return vary(col, 0.035, hash3(i, j, k));
  };

  // Steinsockel / Betonschwelle bis zum Gelände
  for (let i = 0; i < L; i++) for (let k = 0; k < D; k++) {
    const edge = i === 0 || i === L - 1 || k === 0 || k === D - 1;
    if (!edge && !(i % 13 === 0 && k % 13 === 0)) continue;
    const gy = Math.floor((groundAt(x0 + (i + O + 0.5) * V, z0 + (k + O + 0.5) * V) - g.oy) / V);
    for (let j = Math.max(0, gy - 1); j < F; j++) P(i, j, k, K.SOLID, vary(k === 0 ? 0x9a9893 : 0x7a6e66, 0.08, hash3(i, j, k)));
  }
  // Bretterboden mit Fugen
  for (let i = 0; i < L; i++) for (let k = 0; k < D; k++)
    P(i, F, k, K.WOOD, i % 3 === 2 ? 0x5e4a38 : vary(0xa88a64, 0.07, hash3(i >> 1, F, k)));
  // Wände
  for (let i = 0; i < L; i++) for (let k = 0; k < D; k++) {
    const front = k === 0, side = i === 0 || i === L - 1, back = k === D - 1;
    if (!front && !side && !back) continue;
    const along = front || back ? i : k;
    for (let j = F + 1; j <= top(k); j++) {
      const gap = !front && along % 3 === 1 && j > F + 1 && j < top(k) - 1 && j !== F + 9;   // Luftspalten
      if (gap) continue;
      let col = BOARD(along, j, k, front ? 0 : back ? 50 : i);
      if (j === F + 9 && !front) col = vary(0x8a7660, 0.05, hash3(i, j, k));                 // Querriegel
      P(i, j, k, K.WOOD, col);
    }
  }
  // Doppeltür: linker Flügel zu, rechter Flügel offen (um 90° nach außen gedreht), Z-Strebe
  for (let i = 12; i <= 27; i++) for (let j = F + 1; j <= F + 16; j++) P(i, j, 0, K.EMPTY, 0);
  const leaf = (put) => {
    for (let u = 0; u < 8; u++) for (let j = F + 1; j <= F + 16; j++) {
      let col = vary(0xb88c5a, 0.06, hash3(u >> 1, j, 3));
      if (u % 2 === 1) col = shade(col, 0.93);
      const t = (j - F - 1) / 15;
      if (j === F + 3 || j === F + 14 || Math.abs(u - t * 7) < 0.6) col = 0x9b7044;
      put(u, j, col);
    }
  };
  leaf((u, j, col) => P(12 + u, j, 0, K.WOOD, col));
  for (const j of [F + 4, F + 13]) for (let u = 0; u < 4; u++) P(12 + u, j, -1, K.SOLID, 0x9aa0a4);   // Bänder
  P(13, F + 11, -1, K.SOLID, 0xe9edd2); P(14, F + 11, -1, K.SOLID, 0xe9edd2); P(13, F + 10, -1, K.SOLID, 0xd8ddc0); // Zettel
  leaf((u, j, col) => P(27 - u, j, 0, K.WOOD, col));                                         // rechter Flügel (drehbar, tagsüber offen)
  // Pfosten
  for (const [i, k] of [[20, 13], [0, 0], [L - 1, 0], [0, D - 1], [L - 1, D - 1], [11, 0], [28, 0]])
    for (let j = F + 1; j <= top(k); j++) P(i, j, k, K.WOOD, vary(0xa3845c, 0.05, hash3(i, j, k)));
  for (let i = 1; i < L - 1; i++) P(i, top(13), 13, K.WOOD, vary(0xa3845c, 0.05, hash3(i, 1, 13)));   // Pfette

  // Brennholz: links und hinten aufgeschichtet (Stirnseiten hell, Rinde dunkel), oben unregelmäßig.
  // pile: Gitterindizes des Stapels in der Reihenfolge, in der Holz geholt wird (oben vorn zuerst)
  const pile = [];
  for (let i = 1; i < L - 1; i++) for (let k = 1; k < D - 1; k++) {
    let h = 0;
    if (i < 19 && k > 5) h = 15 - Math.floor(Math.max(0, 9 - k) * 1.2) - Math.floor(hash3(i, k, 4) * 3);
    if (i >= 19 && k > 17 && i < 31) h = 12 - Math.floor(hash3(i, k, 5) * 3);
    if (i < 19 && k <= 5 && k > 2 && hash3(i, k, 6) < 0.25) h = 1;                         // herumliegende Scheite
    for (let j = F + 1; j <= F + h; j++) {
      const r = hash3(i, j, k);
      const col = r < 0.55 ? vary(0xdcbb88, 0.1, hash3(i + 1, j, k)) : r < 0.85 ? vary(0xc49a66, 0.1, r) : vary(0x5a4a3e, 0.1, r);
      P(i, j, k, K.WOOD, col);
      if (h > 1) pile.push([g.idx(i + O, j, k + O), j, k, col]);
    }
  }
  pile.sort((a, b) => b[1] - a[1] || a[2] - b[2]);
  // Hackklotz (Mitte vorn) mit hellem Schnittholz
  for (let i = 19; i <= 21; i++) for (let k = 5; k <= 7; k++) for (let j = F + 1; j <= F + 4; j++)
    P(i, j, k, K.WOOD, j === F + 4 ? 0xd8c09a : vary(0x6b5442, 0.1, hash3(i, j, k)));
  // Axt im Klotz (Stiel schräg nach hinten), ein paar Späne
  for (let s2 = 0; s2 < 6; s2++) P(20, F + 5 + s2, 7 + (s2 >> 1), K.WOOD, 0x9c7445);
  P(20, F + 5, 6, K.SOLID, 0x8d9296); P(20, F + 5, 5, K.SOLID, 0x8d9296);
  for (const [i, k] of [[17, 4], [23, 6], [22, 9], [18, 8]]) P(i, F + 1, k, K.WOOD, 0xdcbb88);
  // Regal rechts mit schwarzer Pfanne, Grillrost, Schaufeln, Säge, Karton mit Anfeuerholz
  for (let i = 32; i <= 38; i++) for (let k = 4; k <= 12; k++) P(i, F + 7, k, K.WOOD, vary(0xb08f62, 0.06, hash3(i, 7, k)));
  for (const [i, k] of [[32, 4], [32, 12], [38, 4], [38, 12]]) for (let j = F + 1; j < F + 7; j++) P(i, j, k, K.WOOD, 0xa3845c);
  for (let i = 33; i <= 36; i++) for (let k = 6; k <= 9; k++) P(i, F + 8, k, K.SOLID, (i === 33 || i === 36 || k === 6 || k === 9) ? 0x1c1d1f : 0x2a2b2e);
  for (let j = F + 1; j <= F + 6; j++) for (let k = 13; k <= 16; k++) if ((j + k) % 2 === 0) P(31, j, k, K.SOLID, 0x3a3c3f);   // Grillrost
  for (let n = 0; n < 3; n++) for (let s = 0; s <= 13; s++)                                                  // Schaufeln
    P(37 - Math.floor(s / 3), F + 1 + s, 14 + n * 2, K.WOOD, s < 3 ? (n === 1 ? 0x9aa0a4 : 0xb3243a) : 0xc9a77a);
  for (let s = 0; s < 5; s++) P(34 + s, F + 7 + (s === 0 || s === 4 ? 1 : 2), 3, K.SOLID, 0x2f5fb0);          // Bügelsäge
  for (let i = 25; i <= 30; i++) for (let k = 2; k <= 6; k++) for (let j = F + 1; j <= F + 3; j++) {
    const wall = i === 25 || i === 30 || k === 2 || k === 6;
    if (wall) P(i, j, k, K.SOLID, vary(0xb48a58, 0.05, hash3(i, j, k)));
    else if (j === F + 3) P(i, j, k, K.WOOD, vary(hash3(i, k, 9) < 0.5 ? 0x4a3a2e : 0x9a7a55, 0.15, hash3(i, k, 8)));
  }

  // Pultdach mit Überstand und Sparren (eigenes Gitter)
  for (let i = -5; i < L + 5; i++) for (let k = -5; k < D + 5; k++) {
    const kk = Math.max(0, Math.min(D - 1, k));
    const y = top(kk) + 1;
    R(i, y, k, K.ROOF, vary(0x5f6163, 0.05, hash3(i >> 1, k, 9)));
    if (i % 6 === 0 && i >= 0 && i < L) R(i, y - 1, k, K.WOOD, 0x6e5a46);
  }

  if (winter) {
    snowPass(g, { prob: { [K.SOLID]: 0.6 }, mask: (x, y, z) => { const i = x - O, k = z - O; return !(i >= 0 && i < L && k >= 0 && k < D); } });
    snowPass(roof, { prob: { [K.ROOF]: 1 } });
  }
  // Innenraum (ohne Raureif): innerhalb der Wände, Boden bis knapp unter das Dach
  // rechter Türflügel: Scharnier an der Außenkante bei i = 28, öffnet nach außen (−z)
  const door = { box: [20 + O, 27 + O, F + 1, F + 16, O, O], hinge: [x0 + (28 + O) * V, z0 + O * V], open: -Math.PI / 2 };
  return { grid: g, roof, door, pile: pile.map(([i, , , c]) => [i, c]), inner: [x0 + (O + 1) * V, floorY - 0.3, z0 + (O + 1) * V, x0 + (O + L - 1) * V, floorY + 2.0, z0 + (O + D - 1) * V] };
}

// ---------------- Klohäuschen ----------------
// Tür zur Böschung (-z), vom Weg abgewandt. Innen: Sitzbank rechts mit runder Holzklappe und hochgeklapptem Holzsitz,
// Rundholzpfosten mit roten Haken und Klopapier, A-Streben an der Rückwand, Fenster oben,
// Gießkanne, Besen, Laterne. Waagerechte Bretter, Pultdach.
export function buildKlo(season, c, groundAt) {
  const winter = season === 'winter';
  const W = 13, D = 15, O = 4, F = 12;              // ca. 1,6 × 1,9 m
  const x0 = c[0] - (W / 2 + O) * V, z0 = c[1] - (D / 2 + O) * V;
  let gmax = -1e9;
  for (let a = 0; a <= 2; a++) for (let b = 0; b <= 2; b++) gmax = Math.max(gmax, groundAt(c[0] + (a / 2 - 0.5) * W * V, c[1] + (b / 2 - 0.5) * D * V));
  const floorY = gmax + 0.15;
  const { g, roof } = frame(x0, z0, W + 2 * O, D + 2 * O, floorY, F, F + 26);
  // lokal ist k = D-1 die Türseite; gebaut wird gespiegelt, damit die Tür zur Böschung (-z) zeigt
  const P = (i, j, k, kind, col) => g.set(i + O, j, D - 1 - k + O, kind, col);
  const R = (i, j, k, kind, col) => roof.set(i + O, j, D - 1 - k + O, kind, col);
  const top = (k) => F + 17 + Math.round((k * 2) / (D - 1));   // zur Tür hin höher
  const OUT = (i, j, k) => { let col = vary(0xb29c82, 0.08, hash3(j >> 1, i + k, 3)); if (j % 2 === 0) col = shade(col, 0.9); return vary(col, 0.03, hash3(i, j, k)); };

  for (let i = 0; i < W; i++) for (let k = 0; k < D; k++) {
    const gy = Math.floor((groundAt(x0 + (i + O + 0.5) * V, z0 + (D - 1 - k + O + 0.5) * V) - g.oy) / V);
    const corner = (i === 0 || i === W - 1) && (k === 0 || k === D - 1);
    if (corner) for (let j = Math.max(0, gy - 1); j < F; j++) P(i, j, k, K.SOLID, vary(0x75706a, 0.1, hash3(i, j, k)));
    P(i, F, k, K.WOOD, i % 3 === 2 ? 0x6a5340 : vary(0xa98763, 0.07, hash3(i >> 1, F, k)));   // Dielen
    const wall = i === 0 || i === W - 1 || k === 0 || k === D - 1;
    if (!wall) continue;
    for (let j = F + 1; j <= top(k); j++) P(i, j, k, K.WOOD, OUT(i, j, k));
  }
  // A-Streben + Riegel an der Rückwand (k = 1)
  for (let s = 0; s <= 14; s++) {
    P(1 + Math.round(s * 0.33), F + 1 + s, 1, K.WOOD, vary(0xa58560, 0.05, hash3(s, 17, 29)));
    P(W - 2 - Math.round(s * 0.33), F + 1 + s, 1, K.WOOD, vary(0xa58560, 0.05, hash3(s + 20, 17, 29)));
  }
  for (let i = 1; i < W - 1; i++) P(i, F + 11, 1, K.WOOD, vary(0xa58560, 0.05, hash3(i + 40, 17, 29)));
  // Fenster oben in der Rückwand
  for (let i = 4; i <= 8; i++) for (let j = F + 12; j <= F + 15; j++) {
    const fr = i === 4 || i === 8 || j === F + 12 || j === F + 15;
    P(i, j, 0, fr ? K.WOOD : K.GLASS, fr ? 0x9c7a55 : 0xb9c7cf);
  }
  // Tür (+z) mit Griff
  for (let i = 3; i <= 9; i++) for (let j = F + 1; j <= F + 15; j++) {
    let col = vary(0x8d7a66, 0.06, hash3(i, j >> 1, 7));
    if (i === 3 || i === 9) col = shade(col, 0.85);
    P(i, j, D - 1, K.WOOD, col);
  }
  P(8, F + 8, D, K.SOLID, 0xa9aeb2);
  // Sitzbank rechts (+x) mit Klappe und hochgeklapptem Sitz
  for (let i = 7; i <= W - 2; i++) for (let k = 1; k <= D - 3; k++) for (let j = F + 1; j <= F + 4; j++) {
    const front = i === 7, topL = j === F + 4;
    if (!front && !topL) continue;
    P(i, j, k, K.WOOD, topL ? vary(0xd2ad78, 0.05, hash3(i, j, k >> 1)) : vary(0x7c5e42, 0.07, hash3(i, j, k)));
  }
  for (let i = 8; i <= 10; i++) for (let k = 5; k <= 8; k++) P(i, F + 5, k, K.WOOD, (k === 6 || k === 7) && i === 9 ? 0x8f6b45 : 0xc9a06a);   // Klappe
  for (let k = 9; k <= 12; k++) for (let j = F + 5; j <= F + 8; j++) P(W - 2, j, k, K.WOOD, vary(0xc49563, 0.05, hash3(k, j, 3)));        // Sitz hochgeklappt
  // Rundholzpfosten mit roten Haken und Klopapier
  for (let j = F + 1; j <= F + 10; j++) P(4, j, 3, K.WOOD, hash3(j, 4, 3) < 0.25 ? [0x4aa0d8, 0xe0c040, 0x7ac043][Math.floor(hash3(j, 5, 3) * 3)] : vary(0xe0c08c, 0.06, hash3(j, 17, 29)));
  P(3, F + 8, 3, K.SOLID, 0xc8323a); P(5, F + 8, 3, K.SOLID, 0xc8323a);
  P(6, F + 8, 3, K.SOLID, 0xf4f4f2); P(6, F + 7, 3, K.SOLID, 0xe8e8e6);
  P(4, F + 6, 4, K.SOLID, 0xf4f4f2);
  // Zettel an der Wand, Gießkanne, Besen, Laterne
  P(5, F + 9, 1, K.SOLID, 0xf2f0ea); P(6, F + 9, 1, K.SOLID, 0xf2f0ea);
  for (const [i, k] of [[1, 10], [2, 10], [1, 11], [2, 11]]) { P(i, F + 1, k, K.SOLID, 0x4a5058); P(i, F + 2, k, K.SOLID, 0x555b63); }
  P(3, F + 3, 10, K.SOLID, 0x4a5058);
  for (let s = 0; s <= 9; s++) P(1, F + 1 + s, 12 - Math.floor(s / 4), K.WOOD, s < 2 ? 0x2a2a2a : 0xc9a77a);
  P(10, F + 5, 2, K.SOLID, 0x1c1c1e); P(10, F + 6, 2, K.GLASS, 0xffe2a8); P(10, F + 7, 2, K.SOLID, 0x1c1c1e);
  // Pultdach mit Überstand und Sparrenköpfen
  for (let i = -O + 1; i < W + O - 1; i++) for (let k = -O + 1; k < D + O; k++) {
    const kk = Math.max(0, Math.min(D - 1, k));
    // Dachpappe mit dicken Moospolstern (Foto Klohäuschen)
    const mz = noise2(i * 0.35, k * 0.35, 8) + (k < 2 || k > D - 3 ? 0.12 : 0);
    R(i, top(kk) + 1, k, K.ROOF, mz > 0.5 ? vary(mz > 0.62 ? 0x6b8a36 : 0x7f8a5a, 0.1, hash3(i, k, 4)) : vary(0x8a8580, 0.05, hash3(i >> 1, k, 3)));
    if (mz > 0.66 && !winter) R(i, top(kk) + 2, k, K.LEAF, vary(0x6f9a3a, 0.1, hash3(i, k, 5)));
    if (i % 4 === 0 && (k < 0 || k >= D)) R(i, top(kk), k, K.WOOD, 0x6a5a48);
  }

  if (winter) {
    snowPass(g, { prob: { [K.SOLID]: 0.5 }, mask: (x, y, z) => { const i = x - O, k = z - O; return !(i >= 0 && i < W && k >= 0 && k < D); } });
    snowPass(roof, { prob: { [K.ROOF]: 1 } });
  }
  // Kerze in der Laterne (lokal 10, F+6, 2): Mitte des Glas-Voxels in Weltkoordinaten
  const candle = [g.wx(10 + O) + V / 2, (g.wy(F + 6) + g.wy(F + 7)) / 2, g.wz(D - 1 - 2 + O) + V / 2];
  // Tür als drehbares Teil: Türblatt (lokal i 3..9, k = D-1 → Gitter-z O) und Griff außen (Gitter-z O-1);
  // Scharnier an der Außenkante bei i = 3, geht nach außen (-z) auf
  const door = { box: [3 + O, 9 + O, F + 1, F + 15, O - 1, O], hinge: [g.wx(3 + O), g.wz(O)], open: 1.65 };
  return { grid: g, roof, candle, door, inner: [x0 + (O + 1) * V, floorY - 0.3, z0 + (O + 1) * V, x0 + (O + W - 1) * V, floorY + 1.9, z0 + (O + D - 1) * V] };
}
