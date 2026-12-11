// Laufzeit-Hilfen für die echten Geodaten (OSM + EU-DEM) in Szenen-Koordinaten.
import { GEO } from 'geodata';

const R = GEO.rot;
const [HCX, HCZ] = GEO.hutCenterReal;

// Szene -> reale Versätze (Ost, Süd) und umgekehrt (orthonormale Drehung)
export const sceneToReal = (sx, sz) => [R.xe * sx + R.ze * sz, R.xs * sx + R.zs * sz];
export const realDirToScene = (e, s) => [R.xe * e + R.xs * s, R.ze * e + R.zs * s];

function bil(g, x, z) {
  const { n, origin: o, step: st, h } = g;
  const fx = (x - o) / st, fz = (z - o) / st;
  const i = Math.max(0, Math.min(n - 2, Math.floor(fx))), j = Math.max(0, Math.min(n - 2, Math.floor(fz)));
  const tx = Math.min(1, Math.max(0, fx - i)), tz = Math.min(1, Math.max(0, fz - j));
  const a = h[j * n + i] * (1 - tx) + h[j * n + i + 1] * tx;
  const b = h[(j + 1) * n + i] * (1 - tx) + h[(j + 1) * n + i + 1] * tx;
  return a * (1 - tz) + b * tz;
}
const F = GEO.dem.fine, FMAX = F.origin + F.step * (F.n - 1);

/** Geländehöhe laut EU-DEM, relativ zur Hütte (m). */
export function demAt(sx, sz) {
  const [e, s] = sceneToReal(sx, sz);
  const x = HCX + e, z = HCZ + s;
  const m = 40; // weicher Übergang fein -> grob am Rand
  const edge = Math.min(x - F.origin, FMAX - x, z - F.origin, FMAX - z);
  if (edge > m) return bil(F, x, z);
  const c = bil(GEO.dem.coarse, x, z);
  if (edge <= 0) return c;
  const t = edge / m;
  return c + (bil(F, x, z) - c) * t;
}

/** Räumlicher Index für Liniensegmente (Wege, Bäche): schnelle Abfrage des nächsten Segments. */
export class LineIndex {
  constructor(lines, { cell = 8, pad = 10 } = {}) {
    this.cell = cell; this.map = new Map();
    for (const line of lines) {
      const p = line.pts;
      for (let i = 0; i < p.length - 1; i++) {
        const s = { ax: p[i][0], az: p[i][1], bx: p[i + 1][0], bz: p[i + 1][1], line };
        const x0 = Math.floor((Math.min(s.ax, s.bx) - pad) / cell), x1 = Math.floor((Math.max(s.ax, s.bx) + pad) / cell);
        const z0 = Math.floor((Math.min(s.az, s.bz) - pad) / cell), z1 = Math.floor((Math.max(s.az, s.bz) + pad) / cell);
        for (let cx = x0; cx <= x1; cx++)
          for (let cz = z0; cz <= z1; cz++) {
            const k = cx * 65536 + cz;
            let arr = this.map.get(k);
            if (!arr) this.map.set(k, (arr = []));
            arr.push(s);
          }
      }
    }
  }
  /** Nächster Punkt: { d, px, pz, line } oder null, wenn nichts in Reichweite (pad). */
  nearest(x, z, filter = null) {
    const arr = this.map.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell));
    if (!arr) return null;
    let best = null, bd = Infinity;
    for (const s of arr) {
      if (filter && !filter(s.line)) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az;
      const L2 = dx * dx + dz * dz || 1e-9;
      let t = ((x - s.ax) * dx + (z - s.az) * dz) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.ax + dx * t, pz = s.az + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < bd) { bd = d; const L = Math.sqrt(L2); best = { d, px, pz, line: s.line, sx: dx / L, sz: dz / L }; }
    }
    return best;
  }
}

export { GEO };
