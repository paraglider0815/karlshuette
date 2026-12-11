// Schneedecke mit echter Höhe: pro 25-cm-Feld wird die Schneehöhe simuliert
// (Schneefall in Szenenzeit, Verwehungen im Windschatten, Abtrag an windexponierten Stellen,
// Tauen, Fußspuren, die wieder zuschneien). Die Geometrie wird einmal angelegt; ihre Höhe
// liest der Vertex-Shader aus zwei Texturen (Untergrund, Schneehöhe) – pro Bild wird nur die
// kleine Höhentextur aktualisiert.
import * as THREE from 'three';
import { K, clamp, smoothstep } from 'voxel';

const CELL = 0.25, STEP = 0.0625;          // Feldgröße, Höhenstufe der Darstellung (6,25 cm)
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class SnowPack {
  constructor(scene) {
    this.scene = scene;
    this.mesh = null;
    this.u = {
      uSD: { value: null }, uSB: { value: null }, uSG: { value: new THREE.Vector2() }, uSO: { value: new THREE.Vector2() },
      uSC: { value: CELL }, uSS: { value: STEP }, uCut: { value: 0 },
    };
    this.meanCm = 0; this.maxCm = 0; this.roofCm = 0; this.meltRate = 0;
    this.walker = null; this.nextWalkH = 0.5;
  }

  /**
   * Untergrund bestimmen und Geometrie anlegen.
   * world: Gitter der Detailwelt (gleiches Raster), trees: Gitter der nahen Bäume,
   * solids: [{ grid, roof }] weitere Gitter (Hütte, Dach, Nebengebäude), paths: Trampelpfade
   */
  build({ world, trees, solids, paths, noSnow = null }) {
    const W = world.nx, H = world.nz, N = W * H;
    Object.assign(this, { W, H, N, x0: world.ox, z0: world.oz, paths });
    const base = new Float32Array(N).fill(-1e4), flag = new Uint8Array(N), surf = new Float32Array(N);
    // Detailwelt: oberster belegter Voxel je Spalte (Wasser: kein Schnee)
    const { kind } = world, sxz = W * H;
    for (let iz = 0; iz < H; iz++)
      for (let ix = 0; ix < W; ix++) {
        for (let y = world.ny - 1; y >= 0; y--) {
          const k = kind[ix + W * iz + sxz * y];
          if (!k) continue;
          const i = ix + W * iz;
          base[i] = world.oy + (y + 1) * world.size;
          flag[i] = k === K.WATER || (noSnow && noSnow[i]) ? 0 : 1;
          break;
        }
      }
    // Hütte, Dach, Nebengebäude (feineres Raster): höchste Oberseite je 25-cm-Feld
    for (const { grid: G, roof } of solids) {
      const gs = G.nx * G.nz;
      for (let iz = 0; iz < G.nz; iz++)
        for (let ix = 0; ix < G.nx; ix++) {
          let top = -1;
          for (let y = G.ny - 1; y >= 0; y--) if (G.kind[ix + G.nx * iz + gs * y]) { top = y; break; }
          if (top < 0) continue;
          const wx = G.ox + (ix + 0.5) * G.size, wz = G.oz + (iz + 0.5) * G.size;
          const cx = Math.floor((wx - this.x0) / CELL), cz = Math.floor((wz - this.z0) / CELL);
          if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue;
          const i = cx + W * cz, wy = G.oy + (top + 1) * G.size;
          if (wy > base[i] + 0.01) { base[i] = wy; flag[i] = roof ? 2 : 1; }
        }
    }
    // unter Baumkronen keine geschlossene Schneedecke (dort sorgt der Shader für Schnee auf den Ästen)
    for (let iz = 0; iz < H; iz++)
      for (let ix = 0; ix < W; ix++) {
        const i = ix + W * iz;
        for (let y = trees.ny - 1; y >= 0; y--)
          if (trees.kind[ix + W * iz + sxz * y]) { if (trees.oy + (y + 1) * trees.size > base[i] + 0.3) flag[i] = 0; break; }
      }
    for (let i = 0; i < N; i++) surf[i] = base[i];
    Object.assign(this, { base, flag });
    this.depth = new Float32Array(N);
    // zum Rand der Detailzone hin auslaufen lassen (3 m), damit keine Stufe zum Fernbereich entsteht
    this.edge = new Float32Array(N);
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const d = Math.min(ix, iz, W - 1 - ix, H - 1 - iz) * CELL;
      this.edge[ix + W * iz] = smoothstep(0.5, 3.5, d);
    }
    this.facMean = 1;
    this.fac = new Float32Array(N).fill(1);
    this.shel = new Float32Array(N);

    // Texturen
    const sb = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { sb[i * 2] = base[i]; sb[i * 2 + 1] = flag[i]; }
    this.texB = new THREE.DataTexture(sb, W, H, THREE.RGFormat, THREE.FloatType); this.texB.needsUpdate = true;
    this.texD = new THREE.DataTexture(this.depth, W, H, THREE.RedFormat, THREE.FloatType); this.texD.needsUpdate = true;
    for (const t of [this.texB, this.texD]) { t.magFilter = t.minFilter = THREE.NearestFilter; }
    Object.assign(this.u, { uSD: { value: this.texD }, uSB: { value: this.texB } });
    this.u.uSG.value.set(W, H); this.u.uSO.value.set(this.x0, this.z0);

    // Geometrie: je Feld mit Schnee-Möglichkeit eine Deckfläche + vier Seitenflächen (Höhe im Shader)
    let cells = 0; for (let i = 0; i < N; i++) if (flag[i]) cells++;
    const pos = new Float32Array(cells * 20 * 3), idx = new Uint32Array(cells * 30);
    let v = 0, n = 0;
    for (let i = 0; i < N; i++) {
      if (!flag[i]) continue;
      for (let dir = 0; dir < 5; dir++) {
        const b = v;
        for (let c = 0; c < 4; c++) { pos[v * 3] = i; pos[v * 3 + 1] = (dir === 4 ? 4 : dir) * 4 + c; pos[v * 3 + 2] = 0; v++; }
        idx.set([b, b + 1, b + 2, b, b + 2, b + 3], n); n += 6;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(this.x0 + W * CELL / 2, 0, this.z0 + H * CELL / 2), Math.hypot(W, H) * CELL);

    const mat = new THREE.MeshLambertMaterial({ color: 0xf1f5fa, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D uSD, uSB; uniform vec2 uSG, uSO; uniform float uSC, uSS, uCut;
          varying float vSnowD;
          float sdep(ivec2 c){ return floor(texelFetch(uSD, c, 0).r / uSS + 0.35) * uSS; }
          bool sOn(vec2 b){ return b.g > 0.5 && !(b.g > 1.5 && uCut > 0.5); }`)
        .replace('#include <beginnormal_vertex>', `
          int sCol = int(position.x + 0.5), sKind = int(position.y + 0.5), sW = int(uSG.x);
          ivec2 sc = ivec2(sCol - (sCol / sW) * sW, sCol / sW);
          int sDir = sKind / 4, sCorner = sKind - sDir * 4;
          vec2 sb = texelFetch(uSB, sc, 0).rg;
          float sd = sdep(sc), sh = sb.r + sd;
          bool sHide = sd <= 0.0 || !sOn(sb);
          float scx = (sCorner == 1 || sCorner == 2) ? 1.0 : 0.0, scz = sCorner >= 2 ? 1.0 : 0.0;
          vec2 so = uSO + vec2(sc) * uSC;
          vec3 snowP; vec3 objectNormal;
          if (sDir == 4) { snowP = vec3(so.x + scx * uSC, sh, so.y + scz * uSC); objectNormal = vec3(0.0, 1.0, 0.0); }
          else {
            ivec2 dn = sDir == 0 ? ivec2(1, 0) : sDir == 1 ? ivec2(-1, 0) : sDir == 2 ? ivec2(0, 1) : ivec2(0, -1);
            ivec2 cn = sc + dn;
            float hn = -1e4;
            if (cn.x >= 0 && cn.y >= 0 && cn.x < sW && cn.y < int(uSG.y)) { vec2 nb = texelFetch(uSB, cn, 0).rg; hn = nb.r + (sOn(nb) ? sdep(cn) : 0.0); }
            float bot = max(sb.r, hn);
            if (bot >= sh - 0.001) sHide = true;
            float y = scz > 0.5 ? sh : bot;
            if (sDir == 0) snowP = vec3(so.x + uSC, y, so.y + scx * uSC);
            else if (sDir == 1) snowP = vec3(so.x, y, so.y + scx * uSC);
            else if (sDir == 2) snowP = vec3(so.x + scx * uSC, y, so.y + uSC);
            else snowP = vec3(so.x + scx * uSC, y, so.y);
            objectNormal = vec3(float(dn.x), 0.0, float(dn.y));
          }
          if (sHide) snowP = vec3(0.0, -1e5, 0.0);
          vSnowD = sd;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = snowP;');
      sh.fragmentShader = sh.fragmentShader
        .replace('normal *= faceDirection;', '')
        .replace('#include <common>', '#include <common>\nvarying float vSnowD;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb *= 0.93 + 0.07 * smoothstep(0.0, 0.3, vSnowD);   // dünner Schnee etwas grauer`);
    };
    mat.customProgramCacheKey = () => 'snowpack';
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this._surfOk = true;
    return this.mesh;
  }

  /** Windschatten (Ablagerung) und Windangriff (Abtrag) für die Zeilen z0..z1 neu berechnen */
  _shelterRows(z0, z1, wind) {
    const { W, H, base, depth, flag, fac, shel } = this;
    const sp = Math.hypot(wind.x, wind.z), wn = Math.min(1.5, sp / 12);
    const ux = sp > 0.01 ? wind.x / sp : 1, uz = sp > 0.01 ? wind.z / sp : 0;
    // Versätze gegen den Wind (bis 4 m), einmal berechnet
    const KX = new Int32Array(10), KZ = new Int32Array(10), KD = new Float32Array(10);
    for (let k = 1; k <= 10; k++) { KX[k - 1] = Math.round(-ux * k * 1.6); KZ[k - 1] = Math.round(-uz * k * 1.6); KD[k - 1] = 1 / (k * 1.6 * CELL); }
    for (let iz = z0; iz < z1; iz++)
      for (let ix = 0; ix < W; ix++) {
        const i = ix + W * iz;
        if (!flag[i]) continue;
        const s0 = base[i] + depth[i];
        let maxSl = 0, sum = 0, cnt = 0;
        for (let k = 0; k < 10; k++) {
          const x = ix + KX[k], z = iz + KZ[k];
          if (x < 0 || z < 0 || x >= W || z >= H) break;
          const j = x + W * z, d = base[j] + depth[j] - s0;
          const sl = d * KD[k]; if (sl > maxSl) maxSl = sl;
          if (k < 5) { sum += d; cnt++; }
        }
        const sheltered = maxSl > 1.5 ? 1.5 : maxSl;
        let exposed = cnt ? -(sum / cnt) / 0.6 : 0; exposed = exposed < 0 ? 0 : exposed > 1 ? 1 : exposed;
        let f = 1 + wn * (2.4 * sheltered - 1.4 * exposed); f = f < 0.1 ? 0.1 : f > 4.5 ? 4.5 : f;
        fac[i] = f; shel[i] = wn * (sheltered - exposed);
      }
  }

  /** Wärmequelle (Lagerfeuer): Felder im Umkreis r mit Gewicht (1 - d/r)^1,2 */
  setHeatSource(x, z, r) {
    const idx = [], w = [];
    const c0 = Math.floor((x - r - this.x0) / CELL), c1 = Math.ceil((x + r - this.x0) / CELL);
    const r0 = Math.floor((z - r - this.z0) / CELL), r1 = Math.ceil((z + r - this.z0) / CELL);
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
      if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) continue;
      const d = Math.hypot(this.x0 + (cx + 0.5) * CELL - x, this.z0 + (cz + 0.5) * CELL - z);
      if (d < r) { idx.push(cx + this.W * cz); w.push((1 - d / r) ** 1.2); }
    }
    this.heatIdx = Int32Array.from(idx); this.heatW = Float32Array.from(w);
    this.heat = 0;
  }

  /** Fußabdruck: Schnee an der Stelle festtreten */
  stamp(x, z, keep = 0.22) {
    const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL);
    if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return;
    const i = cx + this.W * cz;
    if (this.flag[i] === 1) { this.depth[i] *= keep; this.texD.needsUpdate = true; }
  }

  /**
   * dt: Echtzeit, dh: vergangene Szenenstunden, wx: Weather, winter, sunAlt, hours
   */
  update(dt, dh, wx, winter, sunAlt, hours, cut) {
    if (!this.mesh) return;
    this.u.uCut.value = cut ? 1 : 0;
    const { N, H, depth, flag, fac, shel } = this, c = wx.cur;
    // Windschatten fortlaufend, 32 Zeilen pro Bild
    this._row = ((this._row || 0) + 32) % (H + 32);
    if (this._row < H) this._shelterRows(this._row, Math.min(H, this._row + 32), wx.wind);
    // Schneehöhen 5× pro Sekunde fortschreiben (Szenenzeit sammeln)
    this._dh = (this._dh || 0) + dh; this._acc = (this._acc || 0) + dt;
    if (this._acc >= 0.2 && this._dh > 0) {
      const D = this._dh; this._dh = 0; this._acc = 0;
      const snowfall = winter ? c.precip * (1 - wx.rainFrac) : 0;
      const rate = snowfall * 0.045 * D / this.facMean;                             // bis ca. 4,5 cm/h (Wehen verteilen nur um)
      const edge = this.edge;
      const sun = smoothstep(-2, 25, sunAlt) * (1 - 0.8 * c.cloud);
      // Tauen: über 0 °C (Grad-Stunden), Sonne auch bei leichtem Frost, Regen auf Schnee
      const T = wx.temp ?? -3;
      const melt = (snowfall > 0.1 ? 0 : (T > 0 ? T * 0.0035 : 0) + (T > -4 ? sun * 0.004 : 0) + c.precip * wx.rainFrac * 0.008) * D;
      let melted = 0, nm = 0;
      const erode = winter && wx.speed > 7 ? 0.012 * (wx.speed - 7) / 8 * D : 0;
      let moved = 0, wsum = 0;
      for (let i = 0; i < N; i++) {
        const fl = flag[i];
        if (!fl) continue;
        let d = depth[i] + rate * fac[i] * edge[i] - melt;
        if (fl === 1) { nm++; if (melt > 0) melted += Math.min(melt, depth[i]); }
        const sh = shel[i];
        if (erode && sh < -0.05 && d > 0) { let e = erode * -sh * 3; if (e > d) e = d; d -= e; moved += e; }
        else if (erode && sh > 0.05) wsum += sh;
        const cap = (fl === 2 ? 0.35 : 1.6) * edge[i];                               // Dach: rutscht ab ~35 cm ab
        depth[i] = d < 0 ? 0 : d > cap ? cap : d;
      }
      // Lagerfeuer: Schnee schmilzt in der Nähe (bis ca. 1 m/h direkt am Ring, in 2 m noch einige cm/h), auch Neuschnee bleibt nicht liegen
      if (this.heat > 0.01 && this.heatIdx) {
        const hk = this.heat * 1.5 * D;
        for (let k = 0; k < this.heatIdx.length; k++) { const i = this.heatIdx[k]; const d = depth[i] - hk * this.heatW[k]; depth[i] = d > 0 ? d : 0; }
      }
      if (moved > 0 && wsum > 0) {
        const k = moved / wsum;
        for (let i = 0; i < N; i++) if (flag[i] === 1 && shel[i] > 0.05) { const d = depth[i] + shel[i] * k; depth[i] = d > 1.6 ? 1.6 : d; }
      }
      this.texD.needsUpdate = true;
      // Schmelzwasser (m Schneehöhe je Szenenstunde, Mittel über die Bodenflächen) für Bach und Pfützen
      this.meltRate = nm ? melted / nm / D : 0;
      // Fußspuren: tagsüber/abends gehen ab und zu Leute zur Feuerstelle, zum Klo, zum Schopf oder zum Bach
      this.nextWalkH -= D;
      if (!this.walker && this.nextWalkH <= 0 && winter && hours > 7 && hours < 23 && this.paths?.length) {
        const p = this.paths[Math.floor(Math.random() * this.paths.length)];
        this.walker = { pts: Math.random() < 0.5 ? p : [...p].reverse(), seg: 0, s: 0, step: 0 };
        this.nextWalkH = 1 + Math.random() * 2.5;
      }
    }
    // Spaziergänger hinterlässt in Echtzeit Schritt für Schritt Abdrücke (ca. 1,3 m/s)
    if (this.walker && dh > 0) {
      const w = this.walker, a = w.pts[w.seg], b = w.pts[w.seg + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      w.s += dt * 1.3;
      while (w.step * 0.36 < Math.min(w.s, len)) {
        const t = (w.step * 0.36) / len, side = w.step % 2 ? 0.14 : -0.14;
        const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
        this.stamp(a[0] + (b[0] - a[0]) * t + nx * side, a[1] + (b[1] - a[1]) * t + nz * side);
        w.step++; this.texD.needsUpdate = true;
      }
      if (w.s >= len) { w.seg++; w.s = 0; w.step = 0; if (w.seg >= w.pts.length - 1) this.walker = null; }
    }
    // Statistik (offene Bodenflächen) und Textur
    this._statT = (this._statT || 0) - dt;
    if (this._statT <= 0) {
      let sum = 0, cnt = 0, mx = 0, fs = 0, fc = 0, rs = 0, rc = 0;
      for (let i = 0; i < N; i += 7) {
        if (flag[i] === 1) { sum += depth[i]; cnt++; if (depth[i] > mx) mx = depth[i]; }
        else if (flag[i] === 2) { rs += depth[i]; rc++; }
        if (flag[i]) { fs += fac[i]; fc++; }
      }
      this.facMean = fc ? Math.max(0.3, fs / fc) : 1;
      this.meanCm = cnt ? (sum / cnt) * 100 : 0; this.maxCm = mx * 100; this._statT = 0.5;
      this.roofCm = rc ? (rs / rc) * 100 : 0;
    }
  }

  reset() { if (this.depth) this.depth.fill(0); }
}
