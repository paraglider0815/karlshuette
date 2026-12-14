// Eiszapfen an den Traufen von Hütte, Schopf und Klo.
// Sie wachsen, wenn Schnee auf dem Dach schmilzt (Sonne, über der geheizten Hütte auch die Ofenwärme)
// und das Schmelzwasser an der Traufe in kalter Luft gefriert. Über 0 °C tropfen und schrumpfen sie,
// bei Tauwetter oder Sturm brechen sie ab, fallen herunter und zerspringen.
import * as THREE from 'three';
import { clamp, smoothstep } from 'voxel';

const DROPS = 320;

export class Icicles {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.mesh = null;
    this.onBreak = null;          // (x, y, z, len) => Klang
    const pos = new Float32Array(DROPS * 3).fill(-1e5);
    this.drops = Array.from({ length: DROPS }, () => ({ on: false, x: 0, y: 0, z: 0, v: 0, y0: 0 }));
    this.dropGeo = new THREE.BufferGeometry();
    this.dropGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dropPts = new THREE.Points(this.dropGeo, new THREE.PointsMaterial({ color: 0xd8ecf8, size: 0.045, transparent: true, opacity: 0.85, depthWrite: false }));
    this.dropPts.frustumCulled = false;
    scene.add(this.dropPts);
    this._m = new THREE.Matrix4(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._q = new THREE.Quaternion();
  }

  /**
   * Traufen aus den Dachgittern bestimmen: tiefste Dachvoxel mit freiem Raum darunter (Überstand).
   * sources: [{ roof, body, heated, maxLen }], groundAt(x, z)
   */
  build(sources, groundAt, winter) {
    this.list = [];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const { roof: G, body: B, heated, maxLen } of sources) {
      const gs = G.nx * G.nz, cols = [];
      let minY = 1e9;
      for (let iz = 0; iz < G.nz; iz++)
        for (let ix = 0; ix < G.nx; ix++) {
          let y0 = -1;
          for (let y = 0; y < G.ny; y++) if (G.kind[ix + G.nx * iz + gs * y]) { y0 = y; break; }
          if (y0 < 0) continue;
          // darunter mindestens 1 m frei (weder Dach noch Gebäude)?
          const need = Math.round(1 / G.size);
          let free = true;
          for (let y = y0 - 1; y >= Math.max(0, y0 - need); y--)
            if (G.kind[ix + G.nx * iz + gs * y] || B.kind[ix + B.nx * iz + gs * y]) { free = false; break; }
          if (!free || y0 - need < 0) continue;
          cols.push([ix, iz, y0]);
          if (y0 < minY) minY = y0;
        }
      for (const [ix, iz, y0] of cols) {
        if (y0 > minY + 1 || rnd() > 0.32) continue;
        const L = maxLen * (0.35 + 0.65 * rnd());
        this.list.push({
          x: G.ox + (ix + 0.5) * G.size, y: G.oy + y0 * G.size, z: G.oz + (iz + 0.5) * G.size,
          max: L, len: winter ? L * (0.15 + 0.6 * rnd()) : 0, gf: 0.5 + rnd(), heated,
          ground: 0, fall: null, w: 0.6 + 0.6 * rnd(),
        });
      }
    }
    for (const c of this.list) c.ground = groundAt(c.x, c.z);
    // Geometrie: drei gestufte Quader, Spitze nach unten (Einheitshöhe, skaliert nach Länge)
    const parts = [[0.085, 0, 0.35], [0.055, 0.35, 0.7], [0.026, 0.7, 1]];
    const geos = parts.map(([w, a, b]) => { const g = new THREE.BoxGeometry(w, b - a, w); g.translate(0, -(a + b) / 2, 0); return g; });
    const pos = [], nor = [], idx = [];
    let off = 0;
    for (const g of geos) {
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      idx.push(...Array.from(g.index.array, (i) => i + off)); off += g.attributes.position.count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xd3e8f4, emissive: 0x4a6878, emissiveIntensity: 0.35, transparent: true, opacity: 0.88 }), Math.max(1, this.list.length));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.scene.add(this.mesh);
    this._write();
  }

  _write() {
    const m = this._m, s = this._s, p = this._p, q = this._q;
    this.list.forEach((c, i) => {
      const L = c.fall ? c.fall.len : c.len;
      p.set(c.x, c.fall ? c.fall.y : c.y, c.z);
      s.set(L > 0.01 ? c.w : 0, Math.max(L, 0.0001), L > 0.01 ? c.w : 0);
      m.compose(p, q, s);
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** dt Echtzeit, dh Szenenstunden; wx Weather; heat 0..1 (Ofen); hidden bei Innenansicht; roofCm Schnee auf dem Dach */
  update(dt, dh, wx, winter, sunAlt, heat, hidden, roofCm = 10) {
    if (!this.mesh) return;
    this.mesh.visible = winter && !hidden;
    this.dropPts.visible = winter && !hidden;
    const T = wx.temp, c0 = wx.cur;
    const sun = smoothstep(-2, 20, sunAlt) * (1 - 0.8 * c0.cloud);
    let dripping = 0;
    if (winter) {
      for (const c of this.list) {
        if (c.fall) {                                               // fällt
          c.fall.v += 9.81 * dt; c.fall.y -= c.fall.v * dt;
          if (c.fall.y - c.fall.len <= c.ground) { if (this.onBreak) this.onBreak(c.x, c.ground, c.z, c.fall.len); c.fall = null; }
          continue;
        }
        // Schmelzwasser vom Dach (nur wenn dort Schnee liegt): Sonne, Ofenwärme (Hütte), milde Luft
        const snowOn = smoothstep(0.5, 3, roofCm);
        const sunW = (T > -8 ? sun * 0.8 : 0) * snowOn, heatW = (c.heated ? heat * 0.55 : 0) * snowOn, airW = Math.max(0, T) * 0.4;
        const src = sunW + heatW + airW;
        // bei Frost gefriert das Wasser an der Spitze (Zapfen wächst); abtropfen kann es nur knapp unter 0 °C,
        // in der Sonne (die den Zapfen selbst erwärmt) bis etwa -5 °C
        const wet = sunW * smoothstep(-6, -2.5, T) + heatW * smoothstep(-2.5, -0.3, T) + airW;
        if (T < 0) c.len += src * c.gf * 0.06 * Math.min(1, -T / 2 + 0.3) * dh * (1 - c.len / c.max);   // gefriert an der Spitze
        else c.len -= (0.012 + T * 0.02 + c0.precip * wx.rainFrac * 0.03) * dh;                         // taut
        c.len = clamp(c.len, 0, c.max);
        if (wet > 0.12 && c.len > 0.04) {
          // jeder Zapfen tropft in eigenem Takt: eigene Rate (Wasserzufluss), zufällige Startphase
          if (c.dripRate === undefined) { c.dripRate = 0.45 + Math.random() * 1.1; c.drip = Math.random(); }
          c.drip += dt * Math.min(1.6, wet * (T > 0 ? 0.55 : 0.25)) * c.dripRate * (0.7 + Math.min(1, c.len * 3) * 0.6);
          dripping++;
        }
        // abbrechen: bei Tauwetter, Sturmböen oder wenn er zu schwer wird
        const p = (T > 0.5 ? 0.06 + T * 0.03 : 0) + (wx.speed > 13 ? 0.15 : 0) + (c.len >= c.max * 0.98 ? 0.02 : 0);
        if (c.len > 0.08 && Math.random() < p * c.len * dh * 6) { c.fall = { y: c.y, v: 0, len: c.len }; c.len = 0; }
      }
      // Tropfen
      for (const c of this.list) {
        if (!(c.drip > 1)) continue;
        c.drip -= 1 + (Math.random() - 0.5) * 0.7;                  // unregelmäßige Abstände
        const d = this.drops.find((q) => !q.on);
        if (!d) break;
        Object.assign(d, { on: true, x: c.x, y: c.y - c.len, z: c.z, v: 0, y0: c.ground });
      }
    }
    const pos = this.dropGeo.attributes.position.array;
    this.drops.forEach((d, i) => {
      if (d.on) { d.v += 9.81 * dt; d.y -= d.v * dt; if (d.y < d.y0) d.on = false; }
      pos[i * 3] = d.on ? d.x : 0; pos[i * 3 + 1] = d.on ? d.y : -1e5; pos[i * 3 + 2] = d.on ? d.z : 0;
    });
    this.dropGeo.attributes.position.needsUpdate = true;
    this.dripping = dripping;
    this._write();
  }

  /** Dachlawine: Zapfen im Bereich reißen mit ab */
  breakIn(x0, z0, x1, z1) {
    for (const c of this.list) {
      if (c.fall || c.len < 0.03 || c.x < x0 || c.x > x1 || c.z < z0 || c.z > z1) continue;
      c.fall = { y: c.y, v: -0.5 - Math.random(), len: c.len }; c.len = 0;
    }
  }

  get stats() {
    const on = this.list.filter((c) => c.len > 0.02);
    return { count: this.list.length, visible: on.length, maxCm: Math.round(Math.max(0, ...on.map((c) => c.len)) * 100), meanCm: Math.round(on.reduce((a, c) => a + c.len, 0) / (on.length || 1) * 100), dripping: this.dripping };
  }
}
