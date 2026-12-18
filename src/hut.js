// Die Karlshütte im Detail (Voxel 12,5 cm). Nachgebaut nach Fotos (Jan. 2024–2026).
// Lokale Koordinaten: x = Längsachse (West -, Ost +), z = Breite (Nord -, Süd +), y = Höhe.
// Westgiebel: Fenster, Bank/Tisch, Firstsäule. Ostgiebel: Namensschild, Edelstahlkamin, Regentonnen.
// Südseite (Traufe): Fenster mit roten Vorhängen, Tür, ForstBW-Schild, Bänke.
import { VoxelGrid, K, hash3, vary, shade, mixc, noise2, snowPass } from 'voxel';

export const HUT_VOXEL = 0.125;
const OX = 48, OZ = 40; // Index-Versatz: lokale (0,0) = Weltursprung

export function buildHut(season) {
  const g = new VoxelGrid({ nx: 96, ny: 64, nz: 80, size: HUT_VOXEL, ox: -6, oy: 0, oz: -5 });
  const P = (x, y, z, k, c) => g.set(x + OX, y, z + OZ, k, c);
  const G = (x, y, z) => g.get(x + OX, y, z + OZ);
  const BOX = (x0, y0, z0, x1, y1, z1, k, c) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++)
      P(x, y, z, k, typeof c === 'function' ? c(x, y, z) : c);
  };
  const A = (z) => Math.abs(z + 0.5) - 0.5;        // Abstand zur Firstlinie in Voxeln
  const YR = (a) => 40 - a;                         // Oberkante Ziegel bei Abstand a (45°)
  const winter = season === 'winter';

  // ---------- Wandfarben ----------
  const FACE_BASE = { S: 0x7d6956, N: 0x6e5c4a, W: 0x8c6a47, E: 0x7a6552 };
  const UPPER = { W: 0xa57f52, E: 0x8d7458 };
  const faceOf = (x, z) => (x === -28 ? 'W' : x === 27 ? 'E' : z === 17 ? 'S' : z === -18 ? 'N' : null);
  const FID = { S: 1, N: 2, W: 3, E: 4 };
  function wallCol(x, y, z) {
    const f = faceOf(x, z);
    if (!f) return 0x4a3a2c;
    if ((x === -28 || x === 27) && (z === -18 || z === 17) && y <= 20) return vary(0x4a392b, 0.06, hash3(x, y, z)); // Eckbretter
    if (y >= 22 && (f === 'W' || f === 'E')) {
      const board = Math.floor((z + 40) / 2);
      let c = vary(UPPER[f], 0.09, hash3(board, FID[f], 11));
      c = vary(c, 0.035, hash3(x, y, z));
      if ((z + 40) % 2 === 0) c = shade(c, 0.93);
      return c;
    }
    const plank = Math.floor((y - 2) / 2);
    const u = f === 'W' || f === 'E' ? z : x;
    let c = vary(FACE_BASE[f], 0.1, hash3(plank, FID[f], 3));
    c = vary(c, 0.05, hash3(Math.floor((u + 64) / 11), plank, FID[f]));
    c = vary(c, 0.03, hash3(x, y, z));
    if ((y - 2) % 2 === 0) c = shade(c, 0.84); // Fuge
    return c;
  }

  // ---------- Sockel ----------
  BOX(-29, 0, -19, 28, 1, 18, K.SOLID, (x, y, z) =>
    vary(0x77726b, 0.13, hash3(Math.floor((x + z) / 3), y, Math.floor(z / 3))));

  // ---------- Baukörper: Außenwand + Innenverschalung, innen hohl (Innenraum siehe unten) ----------
  // Innenverschalung: helle Fichte, senkrechte Profilbretter
  const PINE = (x, y, z, u) => {
    let c = vary(0xcf9d62, 0.07, hash3(Math.floor((u + 64) / 3), 2, 7));
    c = vary(c, 0.03, hash3(x, y, z));
    if ((u + 64) % 3 === 0) c = shade(c, 0.86);
    if (hash3(x, y, z + 41) < 0.015) c = shade(c, 0.6);                          // Äste
    return c;
  };
  const BOARD = (base, x, y, z, along) => {                                      // Dielen/Deckenbretter
    let c = vary(base, 0.07, hash3(Math.floor((along + 64) / 2), 3, 9));
    if ((along + 64) % 2 === 0) c = shade(c, 0.9);
    return vary(c, 0.03, hash3(x, y, z));
  };
  for (let x = -28; x <= 27; x++)
    for (let z = -18; z <= 17; z++) {
      const top = YR(A(z)) - 3;
      const outer = x === -28 || x === 27 || z === -18 || z === 17;
      const inner = !outer && (x === -27 || x === 26 || z === -17 || z === 16);
      for (let y = 2; y <= top; y++) {
        if (outer) P(x, y, z, K.WOOD, wallCol(x, y, z));
        else if (inner) P(x, y, z, K.WOOD, PINE(x, y, z, x === -27 || x === 26 ? z : x));
        else if (y === 2) P(x, y, z, K.WOOD, BOARD(0x7b5534, x, y, z, z));              // Holzdielen
        else if (y === 21) P(x, y, z, K.WOOD, BOARD(0xd6a86c, x, y, z, z));             // Decke = Dachbodenboden
        else if (y > 21 && y >= top - 1) P(x, y, z, K.WOOD, BOARD(0xb98a55, x, y, z, y)); // Dachschräge innen
      }
    }

  // ---------- Dach ----------
  for (let x = -34; x <= 33; x++)
    for (let z = -23; z <= 22; z++) {
      const a = A(z), y1 = YR(a);
      const course = Math.floor(a / 2);
      let c = vary(0xb2542f, 0.08, hash3(Math.floor((x + 64) / 2), course, z < 0 ? 1 : 2));
      if (a % 2 === 1) c = shade(c, 0.86);
      if ((x + 64) % 2 === 0) c = shade(c, 0.95);
      if (hash3(x, course, 99) < 0.06) c = mixc(c, 0x6c5442, 0.5); // verwitterte Ziegel
      P(x, y1, z, K.ROOF, c);
      P(x, y1 - 1, z, K.ROOF, shade(c, 0.78));
      P(x, y1 - 2, z, K.WOOD, vary(0x6b5440, 0.06, hash3(x, z, 5))); // Schalung
    }
  // First
  for (let x = -34; x <= 33; x++) {
    const c = vary(0x8e3c22, 0.07, hash3(Math.floor(x / 2), 7, 7));
    P(x, 41, -1, K.ROOF, c); P(x, 41, 0, K.ROOF, c);
    P(x, 40, -2, K.ROOF, shade(c, 0.9)); P(x, 40, 1, K.ROOF, shade(c, 0.9));
  }
  // Ortgangbretter
  for (let z = -23; z <= 22; z++) {
    const y1 = YR(A(z));
    for (let y = y1 - 2; y <= y1; y++) {
      P(-35, y, z, K.WOOD, vary(0x7d6853, 0.05, hash3(z, y, 1)));
      P(34, y, z, K.WOOD, vary(0x7a6550, 0.05, hash3(z, y, 2)));
    }
  }
  // Sparrenköpfe unter der Traufe
  for (let x = -32; x <= 32; x += 6)
    for (const s of [1, -1])
      for (let a = 18; a <= 22; a++) {
        const z = s > 0 ? a : -a - 1;
        P(x, YR(a) - 3, z, K.WOOD, vary(0x5e4834, 0.05, hash3(x, a, 3)));
      }
  // Pfetten, Kopfbänder, Firstsäule, Bundbalken an beiden Giebeln
  const BEAM = (x, y, z, h = 0) => P(x, y, z, K.WOOD, vary(0x5a4331, 0.06, hash3(x, y, z + h)));
  for (const side of [-1, 1]) {
    const xs = side < 0 ? [-34, -29] : [28, 33];
    for (let x = xs[0]; x <= xs[1]; x++) {
      for (const z of [-1, 0]) { BEAM(x, 36, z); BEAM(x, 37, z); }
      for (const z of [9, -10]) { BEAM(x, 27, z); BEAM(x, 28, z); }
      for (const z of [17, -18]) { BEAM(x, 19, z); BEAM(x, 20, z); }
    }
    const xo = side < 0 ? -29 : 28; // vor der Giebelwand
    for (let z = -18; z <= 17; z++) { BEAM(xo, 20, z, 4); BEAM(xo, 21, z, 4); }        // Bundbalken
    for (let y = 22; y <= 35; y++) for (const z of [-1, 0]) BEAM(xo, y, z, 6);      // Firstsäule
    for (const z of [17, -18]) {
      for (let y = 2; y <= 19; y++) BEAM(xo, y, z, 8);                                // Eckpfosten
      for (let k = 0; k <= 4; k++) BEAM(xo + side * -0 + (side < 0 ? -k : k), 14 + k, z, 9); // Kopfband
    }
    // Deckleisten der senkrechten Giebelschalung
    for (let z = -16; z <= 15; z++) {
      if ((z + 40) % 4 !== 0 || z === -1 || z === 0) continue;
      const top = YR(A(z)) - 3;
      for (let y = 22; y <= top; y++) P(xo, y, z, K.WOOD, vary(0x5c4733, 0.07, hash3(z, y, side)));
    }
  }

  // ---------- Fenster ----------
  // face: W/E/S/N, u0/v0 linke untere Ecke, cols/rows: Segmentlängen Rahmen/Glas/Rahmen/...
  function face(f, u, v, d) { // d: 0 = Wandoberfläche, 1 = nach innen, -1 = nach außen
    if (f === 'W') return [-28 + d, v, u];
    if (f === 'E') return [27 - d, v, u];
    if (f === 'S') return [u, v, 17 - d];
    return [u, v, -18 + d];
  }
  function windowAt(f, u0, v0, cols, rows, { curtain = false, frame = 0xb4733d } = {}) {
    const W = cols.reduce((s, n) => s + n, 0), H = rows.reduce((s, n) => s + n, 0);
    const segOf = (arr, i) => { let acc = 0; for (let s = 0; s < arr.length; s++) { acc += arr[s]; if (i < acc) return s; } return 0; };
    // horizontale Lage: bei W/N läuft u in umgekehrter Blickrichtung, egal für Symmetrie
    for (let du = 0; du < W; du++)
      for (let dv = 0; dv < H; dv++) {
        const cs = segOf(cols, du), rs = segOf(rows, dv);
        const isFrame = cs % 2 === 0 || rs % 2 === 0;
        const u = u0 + du, v = v0 + dv;
        if (isFrame) {
          const [x, y, z] = face(f, u, v, 0);
          P(x, y, z, K.WOOD, vary(frame, 0.05, hash3(u, v, 31)));
        } else {
          const [x, y, z] = face(f, u, v, 0);
          P(x, y, z, K.EMPTY, 0);
          const [xi, yi, zi] = face(f, u, v, 1);
          const edgeCol = du === 1 || du === W - 2;
          let c = curtain && edgeCol ? vary(0xa8323a, 0.08, hash3(u, v, 5)) : mixc(0x22303a, 0x46596a, dv / H);
          P(xi, yi, zi, K.GLASS, c);
        }
      }
    // Fensterbank außen und innen
    for (let du = -1; du <= W; du++) {
      const [x, y, z] = face(f, u0 + du, v0 - 1, -1);
      P(x, y, z, K.WOOD, vary(0x8b5e34, 0.05, hash3(du, 1, 2)));
      const [xi, yi, zi] = face(f, u0 + du, v0 - 1, 2);
      P(xi, yi, zi, K.WOOD, vary(0xc08a50, 0.05, hash3(du, 2, 2)));
    }
    // innen: rote Vorhänge mit weißen Tupfen links und rechts, Stange darüber
    if (curtain) {
      for (const du of [-1, 0, W - 1, W])
        for (let dv = 0; dv <= H; dv++) {
          const [x, y, z] = face(f, u0 + du, v0 + dv, 2);
          const dot = (dv + (du & 1)) % 2 === 0 && hash3(du, dv, 61) < 0.5;
          P(x, y, z, K.SOLID, dot ? 0xf1e6e6 : vary(0xa3283a, 0.08, hash3(du, dv, 62)));
        }
      for (let du = -2; du <= W + 1; du++) { const [x, y, z] = face(f, u0 + du, v0 + H + 1, 2); P(x, y, z, K.SOLID, 0xc9a56b); }
    }
  }
  windowAt('W', -4, 8, [1, 2, 1, 2, 1], [1, 3, 1, 3, 1], { curtain: true });
  windowAt('W', -7, 26, [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]);
  windowAt('W', 2, 26, [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]);
  windowAt('E', -7, 26, [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]);
  windowAt('E', 2, 26, [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]);
  windowAt('S', -22, 8, [1, 2, 1, 2, 1], [1, 2, 1, 2, 1, 2, 1], { curtain: true });
  // Rückseite (Böschung): zwei Fenster, rekonstruiert aus Innenfotos –
  // eins an der Essecke (Tisch-Giebel-Ende), eins etwa in der Hüttenmitte über der Kommode; Küchenende ohne Fenster
  windowAt('N', -25, 8, [1, 2, 1, 2, 1], [1, 3, 1, 3, 1], { curtain: true });
  windowAt('N', -7, 8, [1, 2, 1, 2, 1], [1, 3, 1, 3, 1], { curtain: true });

  // ---------- Tür (Südseite) ----------
  for (let x = -2; x <= 5; x++)
    for (let y = 2; y <= 17; y++) {
      P(x, y, 17, K.EMPTY, 0);
      let c = vary(0x6b4834, 0.07, hash3(Math.floor(y / 2), 9, 9));
      if (y % 2 === 0) c = shade(c, 0.85);
      P(x, y, 16, K.WOOD, vary(c, 0.03, hash3(x, y, 4)));
    }
  const TRIM = (x, y) => { P(x, y, 17, K.WOOD, vary(0x7f6046, 0.05, hash3(x, y, 8))); P(x, y, 18, K.WOOD, vary(0x7a5c43, 0.05, hash3(x, y, 9))); };
  for (let y = 2; y <= 18; y++) { TRIM(-3, y); TRIM(6, y); }
  for (let x = -3; x <= 6; x++) TRIM(x, 18);
  P(4, 9, 17, K.SOLID, 0x9a9da0); P(3, 9, 17, K.SOLID, 0xb5b8bb); P(4, 8, 17, K.SOLID, 0x7d8083);
  BOX(-4, 0, 18, 7, 0, 20, K.SOLID, (x, y, z) => vary(0x8b8780, 0.08, hash3(Math.floor(x / 3), z, 1))); // Trittstein

  // ForstBW-Schild + Thermometer
  BOX(8, 14, 18, 18, 17, 18, K.SOLID, 0xefefea);
  for (let x = 9; x <= 13; x++) if (hash3(x, 16, 1) > 0.35) P(x, 16, 18, K.SOLID, 0x2f5f3a);
  for (let x = 9; x <= 15; x++) if (hash3(x, 14, 1) > 0.6) P(x, 15, 18, K.SOLID, 0x9a9a9a);
  for (let x = 14; x <= 17; x++) P(x, 15, 18, K.SOLID, 0x6cab4a);
  P(16, 16, 18, K.SOLID, 0x8cc46a); P(17, 16, 18, K.SOLID, 0x8cc46a);
  BOX(13, 9, 18, 13, 12, 18, K.SOLID, 0xf2f2f2); P(13, 10, 18, K.SOLID, 0x3a6fb5);

  // Laterne neben der Tür
  P(-6, 16, 18, K.SOLID, 0x1f1f1f); P(-6, 17, 18, K.SOLID, 0x1f1f1f);
  P(-6, 15, 18, K.GLASS, 0xffd59a); P(-6, 14, 18, K.SOLID, 0x262626);

  // ---------- Bänke & Tische ----------
  const RUSTIC = (s) => (x, y, z) => vary(0x8a7358, 0.1, hash3(x, y, z + s));
  // Bank rechts der Tür, mit Rundholz-Armlehnen
  BOX(9, 4, 19, 21, 4, 21, K.WOOD, RUSTIC(1));
  for (const x of [9, 21]) { BOX(x, 0, 19, x, 3, 19, K.WOOD, RUSTIC(2)); BOX(x, 0, 21, x, 6, 21, K.WOOD, RUSTIC(3)); BOX(x, 6, 19, x, 6, 21, K.WOOD, RUSTIC(4)); }
  BOX(9, 7, 18, 21, 8, 18, K.WOOD, RUSTIC(5));
  // kleiner Tisch links der Tür
  BOX(-11, 6, 19, -7, 6, 21, K.WOOD, RUSTIC(6));
  for (const x of [-11, -7]) for (const z of [19, 21]) BOX(x, 0, z, x, 5, z, K.WOOD, RUSTIC(7));
  // Westgiebel: lange Tischbohle auf zwei Klötzen + Wandbank
  BOX(-38, 7, -15, -35, 7, 13, K.WOOD, (x, y, z) => vary(0x958877, 0.08, hash3(x, z >> 2, 3)));
  for (const z0 of [-12, 9]) BOX(-37, 0, z0, -36, 6, z0 + 1, K.WOOD, RUSTIC(8));
  BOX(-31, 3, -15, -30, 3, 13, K.WOOD, (x, y, z) => vary(0x8f8170, 0.08, hash3(x, z >> 2, 4)));
  for (const z of [-14, -1, 12]) BOX(-31, 0, z, -30, 2, z, K.WOOD, RUSTIC(9));
  // Ostgiebel: Bank
  BOX(29, 3, -12, 31, 3, 10, K.WOOD, (x, y, z) => vary(0x857258, 0.08, hash3(x, z >> 2, 5)));
  for (const z of [-11, 0, 9]) BOX(29, 0, z, 31, 2, z, K.WOOD, RUSTIC(10));

  // ================= Innenraum (nach Innenfotos 2024–2026) =================
  // Freier Raum: x -26..25, z -16..15, Boden y = 2 (Dielen), Decke y = 21, Dachboden darüber.
  // -x: Essecke (Eckbank, Tisch, Bett), Mitte: Kommode, Garderobe, Regal, +x: Küche (Herd, Treppe zum Dachboden).
  {
    const OAK = (s, base = 0xc48d55) => (x, y, z) => vary(base, 0.07, hash3(x, y, z + s));
    // Tür innen: Z-Strebe
    for (let x = -2; x <= 5; x++) for (let y = 3; y <= 16; y++) {
      const t = (y - 3) / 13, onZ = y === 4 || y === 15 || Math.abs(x - (-2 + t * 7)) < 0.6;
      if (onZ) P(x, y, 15, K.WOOD, vary(0x9b6a3e, 0.05, hash3(x, y, 15)));
    }
    P(4, 9, 15, K.SOLID, 0xc9ccce);
    // Deckenbalken
    for (const x of [-21, -14, -7, 0, 7, 14])
      for (let z = -16; z <= 15; z++) P(x, 20, z, K.WOOD, vary(0xb27a45, 0.05, hash3(x, 20, z >> 2)));

    // --- Essecke: Eckbank an Giebel- und Rückwand ---
    BOX(-26, 3, -16, -24, 5, 6, K.WOOD, OAK(1, 0xb07c48));        // Sockel
    BOX(-26, 6, -16, -23, 6, 6, K.WOOD, OAK(2));                  // Sitz
    BOX(-26, 7, -16, -26, 7, 6, K.WOOD, OAK(3, 0xb88250));        // Lehne (unter dem Fenster)
    BOX(-23, 3, -16, -9, 5, -14, K.WOOD, OAK(4, 0xb07c48));
    BOX(-23, 6, -16, -9, 6, -13, K.WOOD, OAK(5));
    BOX(-23, 7, -16, -9, 7, -16, K.WOOD, OAK(6, 0xb88250));
    // Tisch mit abgeschrägten Ecken auf zwei Wangen
    for (let x = -22; x <= -11; x++) for (let z = -12; z <= -4; z++) {
      const cx = Math.min(x + 22, -11 - x), cz = Math.min(z + 12, -4 - z);
      if (cx + cz < 1) continue;                                  // Ecken abgeschrägt
      P(x, 8, z, K.WOOD, vary(0xd8b07a, 0.05, hash3(x >> 1, 8, z)));
    }
    for (const x of [-20, -13]) { BOX(x, 3, -10, x + 1, 7, -6, K.WOOD, OAK(7)); BOX(x - 1, 3, -11, x + 2, 3, -5, K.WOOD, OAK(8)); }
    BOX(-19, 4, -8, -14, 4, -8, K.WOOD, OAK(9));                  // Fußbalken
    // Akku-Lampe, Kerzen, Teller auf dem Tisch
    P(-17, 9, -8, K.SOLID, 0x2b2b2b); P(-17, 10, -8, K.SOLID, 0x3a3a3a); P(-17, 11, -8, K.GLASS, 0xffe2b0); P(-17, 12, -8, K.GLASS, 0xfff0d0);
    for (const [x, z, c] of [[-20, -6, 0xeeeeea], [-14, -10, 0x8dbf6a], [-15, -6, 0xeeeeea]]) { P(x, 9, z, K.SOLID, c); P(x, 10, z, K.GLASS, 0xffc46a); }
    for (const [x, z] of [[-21, -10], [-12, -5]]) { P(x, 9, z, K.SOLID, 0xf4f4f8); P(x + 1, 9, z, K.SOLID, 0x3d5a9e); }
    // Bett an der Türseite unter dem Fenster
    BOX(-26, 3, 10, -12, 4, 15, K.WOOD, OAK(10, 0xb98652));
    BOX(-25, 5, 10, -13, 5, 15, K.SOLID, (x, y, z) => vary(0x8f9aa6, 0.05, hash3(x, y, z)));
    BOX(-24, 6, 11, -17, 6, 14, K.SOLID, (x, y, z) => vary(0x3f8a3a, 0.08, hash3(x, y, z)));   // grüner Schlafsack
    BOX(-26, 5, 10, -26, 9, 15, K.WOOD, OAK(11)); BOX(-12, 5, 10, -12, 7, 15, K.WOOD, OAK(12));
    // Wanduhr und Forstteller an der Giebelwand
    for (const [dz, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(-26, 15 + dy, 8 + dz, K.SOLID, 0xf2f2f2);
    P(-26, 14, 8, K.SOLID, 0x9a9a9a); P(-26, 17, 9, K.SOLID, 0x9a9a9a);
    for (const [dz, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(-26 + 0, 15 + dy, -11 + dz, K.SOLID, dz + dy === 1 ? 0x5d7f9a : 0xc9b58a);

    // --- Mitte: Kommode unter dem Rückfenster, Garderobe, Regal an der Türwand ---
    BOX(-8, 3, -16, 0, 8, -13, K.WOOD, (x, y, z) => { let c = vary(0xcf9c5e, 0.05, hash3(x, y, z)); if (y === 5 || y === 7) c = shade(c, 0.8); return c; });
    P(-6, 6, -12, K.SOLID, 0x6a4a2a); P(-2, 6, -12, K.SOLID, 0x6a4a2a);
    for (const x of [-7, -6, -3]) { BOX(x, 9, -15, x, 11, -14, K.SOLID, 0xf1f3f4); }                // Wasserkanister
    for (let x = 2; x <= 9; x++) P(x, 15, -16, K.SOLID, 0x8a8f93);                                  // Hakenleiste
    for (const [x, c] of [[3, 0x23272e], [5, 0x2f3d57], [7, 0x1d1f24], [9, 0x3c4a3a]])
      BOX(x, 9, -16, x + 1, 14, -15, K.SOLID, (xx, y, z) => vary(c, 0.06, hash3(xx, y, z)));
    // Geschirrregal zwischen Fenster und Tür
    BOX(-11, 3, 13, -11, 16, 15, K.WOOD, OAK(13)); BOX(-5, 3, 13, -5, 16, 15, K.WOOD, OAK(14));
    for (const y of [3, 7, 10, 13, 16]) BOX(-10, y, 13, -6, y, 15, K.WOOD, OAK(15));
    for (const y of [8, 11, 14]) for (let x = -10; x <= -6; x++)
      if (hash3(x, y, 3) < 0.7) P(x, y, 14, K.SOLID, [0xf2f2f4, 0x3d5a9e, 0xe9e2d0, 0xc9473a][Math.floor(hash3(x, y, 4) * 4)]);
    P(-8, 4, 14, K.SOLID, 0xc0392b); P(-8, 5, 14, K.SOLID, 0xc0392b);                             // Feuerlöscher
    // Getränkekisten und Hocker
    BOX(-2, 3, 10, 1, 5, 12, K.SOLID, (x, y, z) => vary(y === 5 ? 0x7ac043 : 0x2c2f33, 0.06, hash3(x, y, z)));

    // --- Küche: Fliesen, Herd, Ofenrohr, Hitzeschild, Wäscheständer, Treppe zum Dachboden ---
    for (let x = 14; x <= 25; x++) for (let z = -16; z <= 15; z++)
      P(x, 2, z, K.SOLID, (x % 3 === 0 || (z + 64) % 3 === 0) ? 0x9b6e55 : vary(0xc48963, 0.06, hash3(x >> 1, 2, z >> 1)));
    // Holzherd (weiß, schwarze Platte), am Giebel unter dem Kamin
    BOX(21, 3, 2, 25, 9, 8, K.SOLID, (x, y, z) => vary(0xeceeee, 0.02, hash3(x, y, z)));
    BOX(21, 3, 2, 25, 3, 8, K.SOLID, 0x2a2a2a);
    BOX(21, 10, 2, 25, 10, 8, K.SOLID, (x, y, z) => vary(0x2b2b2d, 0.06, hash3(x, y, z)));
    BOX(21, 5, 3, 21, 7, 5, K.GLASS, 0xff8a3a);                    // Backofenfenster (Feuerschein)
    BOX(21, 7, 6, 21, 8, 7, K.GLASS, 0xffa040);                    // Feuertür
    for (let z = 2; z <= 8; z++) P(20, 9, z, K.SOLID, 0xc9cdd0);  // Griffstange
    P(22, 11, 3, K.SOLID, 0xd9cfbf); P(22, 12, 3, K.SOLID, 0xc0533a); P(23, 11, 3, K.SOLID, 0xd9cfbf);  // Wasserkessel
    BOX(22, 11, 6, 23, 11, 7, K.SOLID, 0x56595c);                  // Topf
    // Ofenrohr: senkrecht, dann waagerecht durch die Giebelwand zum Außenkamin
    BOX(23, 11, 6, 24, 17, 7, K.SOLID, (x, y, z) => vary(0x2a2b2d, 0.05, hash3(x, y, z)));
    BOX(25, 16, 6, 27, 17, 7, K.SOLID, 0x2a2b2d);
    BOX(25, 12, 3, 25, 19, 10, K.SOLID, (x, y, z) => (z >= 6 && z <= 7 && y >= 16 && y <= 17) ? 0x2a2b2d : vary(0xf4f4f2, 0.02, hash3(x, y, z)));
    // Wäscheständer an der Decke über dem Herd
    for (const z of [1, 9]) BOX(17, 18, z, 24, 18, z, K.WOOD, OAK(16, 0xd2a46c));
    for (const x of [18, 21, 24]) { BOX(x, 18, 1, x, 18, 9, K.WOOD, OAK(17, 0xd2a46c)); P(x, 19, 5, K.WOOD, 0xb27a45); }
    P(19, 17, 4, K.SOLID, 0x3b5a8a); P(19, 16, 4, K.SOLID, 0x3b5a8a); P(22, 17, 8, K.SOLID, 0x7a7d80);
    // Ablage mit Konserven an der Giebelwand
    BOX(23, 9, -4, 25, 9, 0, K.WOOD, OAK(18));
    BOX(25, 13, -4, 25, 13, 0, K.WOOD, OAK(19));
    for (let z = -4; z <= 0; z++) { if (hash3(z, 1, 9) < 0.75) P(25, 14, z, K.SOLID, [0xd8a030, 0x9a4a3a, 0xe8e2d0, 0x6b8f4a][Math.floor(hash3(z, 2, 9) * 4)]); P(24, 10, z, K.SOLID, z % 2 ? 0xc9cdd0 : 0x8a8f93); }
    // steile Treppe zum Dachboden an der Giebelwand (Böschungsseite)
    for (let i = 0; i <= 17; i++) {
      const z = Math.round(-16 + i * 0.62), y = 3 + i;
      for (const x of [20, 25]) { P(x, y, z, K.WOOD, vary(0xd9a868, 0.05, hash3(x, y, 1))); P(x, y, z + 1, K.WOOD, vary(0xd9a868, 0.05, hash3(x, y, 2))); }
      if (i % 2 === 1) for (let x = 21; x <= 24; x++) P(x, y, z + 1, K.WOOD, vary(0xc7955a, 0.05, hash3(x, y, 3)));
    }
    for (let x = 20; x <= 25; x++) for (let z = -10; z <= -4; z++) P(x, 21, z, K.EMPTY, 0);   // Luke
    // Holzkisten unter der Treppe
    BOX(21, 3, -15, 24, 5, -12, K.WOOD, (x, y, z) => vary(y === 5 || x === 21 ? 0xd2b27c : 0xbf9a62, 0.06, hash3(x, y, z)));
    BOX(21, 6, -15, 23, 6, -13, K.WOOD, (x, y, z) => vary(0xa8794a, 0.12, hash3(x, y, z)));  // Brennholz
    // zwei Hocker mit schwarzen Sitzkissen
    for (const [x, z] of [[15, 1], [14, -4]]) {
      for (const [dx, dz] of [[0, 0], [2, 0], [0, 2], [2, 2]]) BOX(x + dx, 3, z + dz, x + dx, 5, z + dz, K.WOOD, OAK(20));
      BOX(x, 6, z, x + 2, 6, z + 2, K.WOOD, OAK(21, 0xd2a46c));
      BOX(x, 7, z, x + 2, 7, z + 2, K.SOLID, 0x1f2124);
    }

    // --- Dachboden: Matratzen, Firstsäulen innen ---
    for (const x of [-26, 25]) BOX(x, 22, -1, x, 35, 0, K.WOOD, (xx, y, z) => vary(0x9c7448, 0.05, hash3(xx, y, z)));
    // Schlafplatz des zweiten Bewohners: Matratze mit blauem Schlafsack (Kopf zum Westgiebel)
    BOX(-16, 22, -10, -2, 23, -5, K.SOLID, (x, y, z) => vary(0xc6ccd0, 0.04, hash3(x, y, z)));
    BOX(-15, 24, -9, -6, 24, -6, K.SOLID, (x, y, z) => vary(0x3b5f8f, 0.08, hash3(x, y, z)));
    BOX(-16, 24, -9, -15, 24, -6, K.SOLID, (x, y, z) => vary(0xe8e6df, 0.04, hash3(x, y, z)));   // Kissen
    for (const [x0, z0, w, h] of [[-22, -9, 5, 3], [-2, 3, 7, 3], [8, 2, 7, 3], [-20, 2, 7, 6], [2, -9, 7, 6]])
      BOX(x0, 22, z0, x0 + w, 22 + Math.min(h, 2), z0 + (h > 3 ? 1 : 4), K.SOLID, (x, y, z) => vary(0xc6ccd0, 0.04, hash3(x, y, z)));
  }

  // ---------- Regenrinnen, Fallrohre, Eiszapfen ----------
  const MET = (s) => (x, y, z) => vary(0xb0b5b8, 0.04, hash3(x, y, z + s));
  for (let x = -34; x <= 33; x++) {
    P(x, 16, 23, K.SOLID, 0xa9aeb1); P(x, 17, 23, K.SOLID, 0xc6cbcd);
    P(x, 16, -24, K.SOLID, 0xa9aeb1); P(x, 17, -24, K.SOLID, 0xc6cbcd);
  }
  BOX(28, 15, 19, 28, 15, 22, K.SOLID, MET(1)); BOX(28, 1, 18, 28, 15, 18, K.SOLID, MET(2)); P(28, 1, 19, K.SOLID, 0xa0a5a8);
  BOX(29, 15, -23, 29, 15, -19, K.SOLID, MET(3)); BOX(29, 8, -19, 29, 14, -19, K.SOLID, MET(4));

  // Regentonnen (grün)
  for (const [cx, cz] of [[31.5, -19.5], [37.5, -16.5]]) {
    for (let y = 0; y <= 7; y++)
      for (let x = Math.floor(cx - 3); x <= Math.ceil(cx + 3); x++)
        for (let z = Math.floor(cz - 3); z <= Math.ceil(cz + 3); z++) {
          const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
          if (d > 2.9) continue;
          let c = vary(0x2f8a6c, 0.05, hash3(x, y, z));
          if (y === 1 || y === 6) c = 0x23705a;
          if (y === 7) c = d > 2.1 ? 0x23705a : 0x1f5d4a;
          P(x, y, z, K.SOLID, c);
        }
  }

  // ---------- Edelstahlkamin am Ostgiebel ----------
  const STEEL = (x, y, z) => {
    let c = x === 31 ? 0xd9dde0 : 0xb9bec2;
    if (y === 24 || y === 36 || y === 46) c = 0x9aa0a4;
    return c;
  };
  // Hitzeschild-Scheibe
  for (let y = 12; y <= 21; y++)
    for (let z = 2; z <= 11; z++)
      if ((y + 0.5 - 17) ** 2 + (z + 0.5 - 7) ** 2 <= 3.3 ** 2) P(28, y, z, K.SOLID, mixc(0xe3e6e8, 0xb7bcc0, (z - 2) / 9));
  BOX(29, 16, 6, 30, 17, 7, K.SOLID, 0xc3c8cb);           // Verbindungsrohr
  BOX(31, 12, 6, 32, 52, 7, K.SOLID, STEEL);              // senkrechtes Rohr (durch den Dachüberstand)
  BOX(31, 12, 6, 32, 12, 7, K.SOLID, 0xe8ebed);           // Reinigungsdeckel
  BOX(30, 53, 5, 33, 53, 8, K.SOLID, 0x9fa5a9);           // Regenhaube
  BOX(31, 54, 6, 32, 54, 7, K.SOLID, 0x8e9498);
  BOX(28, 30, 6, 30, 30, 6, K.SOLID, 0x8a9094);           // Wandhalter

  // Namensschild "Karls-Hütte" am Ostgiebel
  BOX(28, 23, -4, 28, 25, 2, K.SOLID, 0xe8e4d8);
  for (let z = -3; z <= 1; z++) for (const y of [23, 24, 25]) if (hash3(z, y, 77) > (y === 25 ? 0.3 : 0.55)) P(28, y, z, K.SOLID, 0x77736b);

  // ---------- Zwei PV-Module auf der Dachseite zur Böschung (keine Dachfenster) ----------
  // je ca. 1,0 m breit (8 Voxel) und 1,7 m lang (10 Schritte auf der 45°-Fläche), Hochformat, kleiner Spalt
  const PV = [];
  for (const x0 of [4, 13])   // laut Satellitenbild im Drittel zum Kamingiebel
    for (let x = x0; x <= x0 + 7; x++)
      for (let a = 6; a <= 15; a++) {
        const edge = x === x0 || x === x0 + 7 || a === 6 || a === 15;
        const line = (x - x0) % 4 === 0 || (a - 6) % 3 === 0;   // Zellraster
        P(x, YR(a) + 1, -a - 1, K.SOLID, edge ? 0xb4bac0 : line ? 0x4d5b75 : vary(0x18233b, 0.06, hash3(x, a, 1)));
        PV.push([x, a]);
      }
  const onPV = (x, a) => PV.some(([px, pa]) => px === x && pa === a);
  // Schneefanghölzer
  for (const a of [11, 19])
    for (let x = -33; x <= 32; x++) {
      const c = vary(0x6b5848, 0.07, hash3(x >> 2, a, 3));
      P(x, YR(a) + 1, a, K.WOOD, c);
      if (!onPV(x, a)) P(x, YR(a) + 1, -a - 1, K.WOOD, c);
    }

  // ---------- Winter ----------
  if (winter) {
    const chim = [31.5 - 0, 6.5];
    snowPass(g, {
      prob: { [K.ROOF]: 1, [K.WOOD]: 0.9, [K.SOLID]: 0.55 },
      mask: (x, y, z) => {
        const lx = x - OX, lz = z - OZ;
        if (lx >= -28 && lx <= 27 && lz >= -18 && lz <= 17 && y < YR(A(lz)) - 2) return false;   // kein Schnee im Innenraum
        if (lx >= 4 && lx <= 20 && lz >= -16 && lz <= -7) return false;                           // PV-Module bleiben frei
        if (G(lx, y, lz) === K.ROOF) {
          if (Math.hypot(lx - chim[0], lz - chim[1]) < 6) return false;
          return noise2(lx * 0.07, lz * 0.1, 5) > 0.2;
        }
        return true;
      },
    });
    // Eiszapfen: dynamisch in src/icicles.js (wachsen, tropfen, brechen ab)
  }

  // ---------- Aufteilen: Dach/Decke/Dachboden (für die Innenansicht ausblendbar) und Rest ----------
  const roof = new VoxelGrid({ nx: g.nx, ny: g.ny, nz: g.nz, size: g.size, ox: g.ox, oy: g.oy, oz: g.oz });
  for (let y = 0; y < g.ny; y++)
    for (let iz = 0; iz < g.nz; iz++)
      for (let ix = 0; ix < g.nx; ix++) {
        const i = g.idx(ix, y, iz), k = g.kind[i];
        if (!k) continue;
        const x = ix - OX, z = iz - OZ;
        if (x >= 28 && x <= 34 && z >= 4 && z <= 9) continue;                 // Kamin bleibt stehen
        const eave = (z >= 18 || z <= -19) && z >= -23 && z <= 22 && x >= -35 && x <= 34 && y >= YR(A(z)) - 3;
        const gutter = (z === 23 || z === -24) && y >= 10;                    // Rinnen + Eiszapfen gehören zum Dach
        if (y >= 21 || eave || gutter) { roof.kind[i] = k; roof.col[i] = g.col[i]; g.kind[i] = 0; }
      }

  // Dachboden (Boden und was darauf liegt) getrennt vom Dach: Innenansicht zweistufig (erst Dach weg, dann auch Dachboden)
  const attic = new VoxelGrid({ nx: g.nx, ny: g.ny, nz: g.nz, size: g.size, ox: g.ox, oy: g.oy, oz: g.oz });
  for (let y = 21; y <= 27; y++)
    for (let iz = 0; iz < g.nz; iz++)
      for (let ix = 0; ix < g.nx; ix++) {
        const x = ix - OX, z = iz - OZ;
        if (x < -26 || x > 25 || z < -16 || z > 15) continue;
        if (y > 21 && (x === -26 || x === 25)) continue;                       // Firstsäulen gehören zum Dach
        const i = g.idx(ix, y, iz), k = roof.kind[i];
        if (!k) continue;
        attic.kind[i] = k; attic.col[i] = roof.col[i]; roof.kind[i] = 0;
      }

  const v = HUT_VOXEL;
  return {
    grid: g, roof, attic,
    anchors: {
      chimney: [32 * v, 55 * v, 7 * v],
      windowLights: [
        [-4.25, 1.5, -0.06],   // Westfenster
        [-2.31, 1.6, 3.0],     // Südfenster
        [-2.69, 1.5, -3.0],    // Rückseite, Essecke
        [-0.44, 1.5, -3.0],    // Rückseite, Hüttenmitte
      ],
      lantern: [-5.5 * v, 15.5 * v, 18.5 * v],
      inside: [[-17 * v, 13 * v, -8 * v], [23 * v, 9 * v, 5 * v], [0, 16 * v, 0]],   // Tischlampe, Herd, Raum
      hatch: [22.5 * v + v / 2, 21 * v, -7 * v + v / 2],                              // Deckenluke über der Treppe (Mitte, Unterkante Decke)
      attic: [0, 29 * v, 0],                                                           // Lampe im Dachboden
      atticWindows: [[-3.45, 3.55, 0], [3.35, 3.55, 0]],                               // Giebelfenster oben (W, O)
    },
    // Tür als drehbares Teil: Gitterindizes (Türblatt z = 16, Strebe innen z = 15, Griff außen z = 17),
    // Scharnier links (x = -2) an der Innenkante des Türblatts; geht nach innen (-z) auf
    door: { box: [-2 + OX, 5 + OX, 2, 17, 15 + OZ, 17 + OZ], hinge: [-2 * v, 16 * v], open: 1.35 },
  };
}
