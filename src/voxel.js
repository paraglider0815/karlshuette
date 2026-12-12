// Voxel-Grundlagen: Gitter, Farben, Rauschen und ein Mesher mit Face-Culling + Ambient Occlusion.
import * as THREE from 'three';

export const K = {
  EMPTY: 0, SOLID: 1, LEAF: 2, GROUND: 3, ROOF: 4, GLASS: 5, WATER: 6,
  SNOW: 7, WOOD: 8, ICE: 9, TWIG: 10,
};

// ---------- Zufall & Rauschen ----------
export function hash3(x, y, z) {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x1b873593)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function noise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash3(ix, iy, seed), b = hash3(ix + 1, iy, seed);
  const c = hash3(ix, iy + 1, seed), d = hash3(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2(x, y, oct = 4, seed = 0) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x * f, y * f, seed + i * 17);
    n += a; a *= 0.5; f *= 2.03;
  }
  return s / n;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// ---------- Farben (0xRRGGBB, sRGB) ----------
export function shade(hex, f) {
  const r = clamp(Math.round(((hex >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((hex >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((hex & 255) * f), 0, 255);
  return (r << 16) | (g << 8) | b;
}
export function mixc(a, b, t) {
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return (r << 16) | (g << 8) | bl;
}
export const vary = (hex, amt, r) => shade(hex, 1 + (r * 2 - 1) * amt);

// ---------- Gitter ----------
export class VoxelGrid {
  /** size: Kantenlänge waagrecht; sy (optional): Höhe eines Voxels, z. B. halb so hoch wie breit ("Halbstufen") */
  constructor({ nx, ny, nz, size, sy = size, ox, oy, oz }) {
    Object.assign(this, { nx, ny, nz, size, sy, ox, oy, oz });
    this.sxz = nx * nz;
    this.kind = new Uint8Array(nx * ny * nz);
    this.col = new Uint32Array(nx * ny * nz);
  }
  inb(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz; }
  idx(x, y, z) { return x + this.nx * z + this.sxz * y; }
  set(x, y, z, k, c) {
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return;
    const i = x + this.nx * z + this.sxz * y;
    this.kind[i] = k; this.col[i] = c;
  }
  get(x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return 0;
    return this.kind[x + this.nx * z + this.sxz * y];
  }
  getCol(x, y, z) {
    if (!this.inb(x, y, z)) return 0;
    return this.col[x + this.nx * z + this.sxz * y];
  }
  // Welt (Meter) <-> Voxelindex
  vx(w) { return Math.floor((w - this.ox) / this.size); }
  vy(w) { return Math.floor((w - this.oy) / this.sy); }
  vz(w) { return Math.floor((w - this.oz) / this.size); }
  wx(i) { return this.ox + i * this.size; }
  wy(i) { return this.oy + i * this.sy; }
  wz(i) { return this.oz + i * this.size; }
  // Quader in Voxelindizes (inklusive), Farbe als Zahl oder Funktion (x,y,z)=>hex
  box(x0, y0, z0, x1, y1, z1, k, c) {
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++)
          this.set(x, y, z, k, typeof c === 'function' ? c(x, y, z) : c);
  }
}

// ---------- Mesher ----------
const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const AO = [0.5, 0.67, 0.84, 1.0];
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

class Buf {
  constructor() { this.cap = 0; this.v = 0; this.i = 0; this.grow(1 << 14); }
  grow(nv) {
    const cap = Math.max(nv, this.cap * 2);
    const pos = new Float32Array(cap * 3), nor = new Int8Array(cap * 3), col = new Float32Array(cap * 3);
    const sky = new Uint8Array(cap), snw = new Uint8Array(cap);
    const idx = new Uint32Array(cap * 1.5);
    if (this.cap) { pos.set(this.pos); nor.set(this.nor); col.set(this.col); idx.set(this.idx); sky.set(this.sky); snw.set(this.snw); }
    Object.assign(this, { pos, nor, col, idx, cap, sky, snw });
  }
  geometry() {
    if (!this.v) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.v * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.v * 3), 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.v * 3), 3));
    g.setAttribute('aSky', new THREE.BufferAttribute(this.sky.slice(0, this.v), 1, true));   // Himmel über der Fläche (Schnee/Nässe)
    // Schnee-Voxel: 1..127 auf Nadeln/Laub, 128..254 auf Holz; der Wert ist zugleich die Schwelle, ab der er abgeschüttelt ist
    g.setAttribute('aSnw', new THREE.BufferAttribute(this.snw.slice(0, this.v), 1, true));
    g.setIndex(new THREE.BufferAttribute(this.idx.slice(0, this.i), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/**
 * Erzeugt Geometrien (opak, Glas, Wasser) aus einem Gitter.
 * Unterhalb des Gitters gilt alles als gefüllt; Seiten/oben als leer.
 */
export function meshGrid(grid, { offset = [0, 0, 0], occluders = [] } = {}) {
  const { nx, ny, nz, size, sy, kind, col } = grid;
  const ox = grid.ox + offset[0], oy = grid.oy + offset[1], oz = grid.oz + offset[2];
  const sxz = nx * nz;
  // Himmelssicht einer Oberseite: 255 frei, 120 unter Laub/Nadeln, 0 unter festem Material
  // (occluders: weitere Gitter gleicher Größe, z. B. das abnehmbare Dach)
  const kinds = [kind, ...occluders.map((o) => o.kind)];
  const skyOf = (x, y, z) => {
    let soft = false;
    for (let yy = y + 1; yy < ny; yy++) {
      const j = x + nx * z + sxz * yy;
      for (const kk of kinds) {
        const q = kk[j];
        if (!q || q === K.WATER) continue;
        if (q === K.LEAF || q === K.TWIG) soft = true; else return 0;
      }
    }
    return soft ? 120 : 255;
  };
  const bufs = [new Buf(), new Buf(), new Buf()];
  const occ = (x, y, z) => {
    if (y < 0) return 1;
    if (x < 0 || z < 0 || x >= nx || z >= nz || y >= ny) return 0;
    const k = kind[x + nx * z + sxz * y];
    return k !== 0 && k !== K.WATER ? 1 : 0;
  };
  const ao = [0, 0, 0, 0];
  for (let y = 0; y < ny; y++) {
    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) {
        const i = x + nx * z + sxz * y;
        const k = kind[i];
        if (!k) continue;
        const c = col[i];
        const r = LIN[(c >> 16) & 255], g = LIN[(c >> 8) & 255], b = LIN[c & 255];
        const B = k === K.GLASS ? bufs[1] : k === K.WATER ? bufs[2] : bufs[0];
        for (let f = 0; f < 6; f++) {
          const F = FACES[f], n = F.n;
          const qx = x + n[0], qy = y + n[1], qz = z + n[2];
          let nk;
          if (qy < 0) nk = 1;
          else if (qx < 0 || qz < 0 || qx >= nx || qz >= nz || qy >= ny) nk = 0;
          else nk = kind[qx + nx * qz + sxz * qy];
          if (nk !== 0 && !(nk === K.WATER && k !== K.WATER)) continue;
          if (f === 3 && k === K.GROUND) continue; // Unterseiten des Bodens nie sichtbar
          const u = F.u, v = F.v;
          for (let cI = 0; cI < 4; cI++) {
            const a = cI === 1 || cI === 2 ? 1 : -1;
            const bb = cI >= 2 ? 1 : -1;
            const s1 = occ(qx + u[0] * a, qy + u[1] * a, qz + u[2] * a);
            const s2 = occ(qx + v[0] * bb, qy + v[1] * bb, qz + v[2] * bb);
            const cc = occ(qx + u[0] * a + v[0] * bb, qy + u[1] * a + v[1] * bb, qz + u[2] * a + v[2] * bb);
            ao[cI] = k === K.WATER ? 3 : (s1 && s2 ? 0 : 3 - (s1 + s2 + cc));
          }
          if (B.v + 4 > B.cap || B.i + 6 > B.idx.length) B.grow(B.v + 4096);
          const px = x + (n[0] > 0 ? 1 : 0), py = y + (n[1] > 0 ? 1 : 0), pz = z + (n[2] > 0 ? 1 : 0);
          const base = B.v;
          const skyV = f === 2 ? skyOf(x, y, z) : 0;
          const snwV = k === K.SNOW ? (y > 0 && kind[i - sxz] === K.LEAF ? 1 : 128) + Math.floor(hash3(x, y, z * 3 + 11) * 126) : 0;
          // Wasseroberfläche etwas absenken
          const drop = k === K.WATER && f === 2 ? -0.3 : 0;
          for (let cI = 0; cI < 4; cI++) {
            const a = cI === 1 || cI === 2 ? 1 : 0;
            const bb = cI >= 2 ? 1 : 0;
            const p3 = B.v * 3;
            B.pos[p3] = ox + (px + u[0] * a + v[0] * bb) * size;
            B.pos[p3 + 1] = oy + (py + u[1] * a + v[1] * bb + drop) * sy;
            B.pos[p3 + 2] = oz + (pz + u[2] * a + v[2] * bb) * size;
            B.nor[p3] = n[0] * 127; B.nor[p3 + 1] = n[1] * 127; B.nor[p3 + 2] = n[2] * 127;
            const l = AO[ao[cI]];
            B.col[p3] = r * l; B.col[p3 + 1] = g * l; B.col[p3 + 2] = b * l;
            B.sky[B.v] = skyV; B.snw[B.v] = snwV;
            B.v++;
          }
          const I = B.idx;
          if (ao[0] + ao[2] >= ao[1] + ao[3]) {
            I[B.i++] = base; I[B.i++] = base + 1; I[B.i++] = base + 2;
            I[B.i++] = base; I[B.i++] = base + 2; I[B.i++] = base + 3;
          } else {
            I[B.i++] = base + 1; I[B.i++] = base + 2; I[B.i++] = base + 3;
            I[B.i++] = base + 1; I[B.i++] = base + 3; I[B.i++] = base;
          }
        }
      }
    }
  }
  return { opaque: bufs[0].geometry(), glass: bufs[1].geometry(), water: bufs[2].geometry() };
}

// Schnee auf freiliegende Oberseiten legen (Winter)
export function snowPass(grid, { prob = {}, mask = null, seed = 7 } = {}) {
  const { nx, ny, nz, kind } = grid;
  const sxz = nx * nz;
  const P = Object.assign({ [K.LEAF]: 0.55, [K.ROOF]: 0.9, [K.WOOD]: 0.85, [K.SOLID]: 0.7, [K.TWIG]: 0.22 }, prob);
  for (let y = ny - 2; y >= 0; y--) {
    for (let z = 0; z < nz; z++) {
      for (let x = 0; x < nx; x++) {
        const i = x + nx * z + sxz * y;
        const k = kind[i];
        const p = P[k];
        if (!p) continue;
        if (kind[i + sxz] !== 0) continue;
        if (hash3(x, y, z + seed) > p) continue;
        if (mask && !mask(x, y, z)) continue;
        grid.set(x, y + 1, z, K.SNOW, vary(0xeef3fa, 0.035, hash3(x, z, y)));
      }
    }
  }
}
