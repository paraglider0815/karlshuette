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

  // ---------- Baukörper (massiv gefüllt) ----------
  for (let x = -28; x <= 27; x++)
    for (let z = -18; z <= 17; z++) {
      const top = YR(A(z)) - 3;
      for (let y = 2; y <= top; y++) P(x, y, z, K.WOOD, wallCol(x, y, z));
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
    // Fensterbank
    for (let du = -1; du <= W; du++) {
      const [x, y, z] = face(f, u0 + du, v0 - 1, -1);
      P(x, y, z, K.WOOD, vary(0x8b5e34, 0.05, hash3(du, 1, 2)));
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
        if (G(lx, y, lz) === K.ROOF) {
          if (Math.hypot(lx - chim[0], lz - chim[1]) < 6) return false;
          return noise2(lx * 0.07, lz * 0.1, 5) > 0.2;
        }
        return true;
      },
    });
    // Eiszapfen an den Rinnen
    for (let x = -34; x <= 33; x++)
      for (const z of [23, -24]) {
        const h = hash3(x, z, 12);
        if (h > 0.2) continue;
        const len = 1 + Math.floor(hash3(x, z, 13) * 4);
        for (let i = 0; i < len; i++) P(x, 15 - i, z, K.ICE, vary(0xd5eaf5, 0.04, hash3(x, i, z)));
      }
  }

  const v = HUT_VOXEL;
  return {
    grid: g,
    anchors: {
      chimney: [32 * v, 55 * v, 7 * v],
      windowLights: [
        [-4.25, 1.5, -0.06],   // Westfenster
        [-2.31, 1.6, 3.0],     // Südfenster
        [-2.69, 1.5, -3.0],    // Rückseite, Essecke
        [-0.44, 1.5, -3.0],    // Rückseite, Hüttenmitte
      ],
      lantern: [-5.5 * v, 15.5 * v, 18.5 * v],
    },
  };
}
