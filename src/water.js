// Wasser: Bach mit veränderlichem Pegel (Regen und Schmelzwasser lassen ihn anschwellen, er trübt sich,
// bei Hochwasser tritt er über die flachen Ufer), Eis bei Frost, Pfützen auf dem Erdweg (frieren bei Frost).
// Die Wasserflächen kommen als Feldliste aus world.js; Pegel, Eis und Pfützen setzt der Shader.
import * as THREE from 'three';
import { clamp, smoothstep } from 'voxel';

export class Hydro {
  constructor() {
    this.store = 0;      // Wasser im Einzugsgebiet (relativ)
    this.level = 0.45;   // Bachpegel: ~0,2 Niedrigwasser, 0,45 normal, >1 Hochwasser
    this.ice = 0;        // Anteil zugefrorener Bach 0..0,9
    this.puddle = 0;     // Pfützenfüllung 0..1
    this.freeze = 0;     // Pfützen gefroren 0..1
    this.mesh = null;
    this._season = null;
    this.u = {
      uRise: { value: 0 }, uLevel: { value: 0.45 }, uIce: { value: 0 }, uPud: { value: 0 }, uFrz: { value: 0 },
      uT: { value: 0 }, uTurb: { value: 0 },
    };
  }

  /** Feldliste aus buildWorld: je 7 Werte x, z, y, fx, fz, Art (0 Bett, 1 Ufer, 2 Pfütze), Zufall */
  build(cells, cellSize) {
    const n = cells.length / 7;
    const pos = new Float32Array(n * 12), info = new Float32Array(n * 16), idx = new Uint32Array(n * 6);
    for (let c = 0; c < n; c++) {
      const [x, z, y, fx, fz, kind, r] = cells.subarray(c * 7, c * 7 + 7);
      const corners = [[0, 0], [0, 1], [1, 1], [1, 0]];
      corners.forEach(([a, b], k) => {
        pos.set([x + a * cellSize, y, z + b * cellSize], (c * 4 + k) * 3);
        info.set([fx, fz, kind, r], (c * 4 + k) * 4);
      });
      idx.set([c * 4, c * 4 + 1, c * 4 + 2, c * 4, c * 4 + 2, c * 4 + 3], c * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 12).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();

    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 1, emissive: 0x9fc6dc, emissiveIntensity: 0.02 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aInfo; uniform float uRise; varying vec4 vInfo; varying vec3 vWP;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position;
          if (aInfo.z < 1.5) transformed.y += uRise;
          vInfo = aInfo; vWP = transformed;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uLevel, uIce, uPud, uFrz, uT, uTurb; varying vec4 vInfo; varying vec3 vWP;
          float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            float kind = vInfo.z;
            vec3 col; float a;
            if (kind > 1.5) {                                   // Pfütze
              if (vInfo.w > uPud) discard;
              float edge = smoothstep(uPud, uPud - 0.15, vInfo.w);
              float rip = wn(vWP.xz * 9.0 + uT * 1.7) * 0.5 + wn(vWP.xz * 15.0 - uT * 2.3) * 0.5;
              col = mix(vec3(0.09, 0.1, 0.1), vec3(0.3, 0.36, 0.42), rip * 0.4);
              col = mix(col, vec3(0.6, 0.68, 0.74), uFrz);                       // gefroren
              a = mix(0.55, 0.9, uFrz) * edge;
            } else {                                            // Bach
              vec2 fl = vInfo.xy, pr = vec2(-fl.y, fl.x);
              float s = dot(vWP.xz, fl), c = dot(vWP.xz, pr), sp = 0.5 + uLevel * 1.6;
              float st = wn(vec2(s * 2.2 - uT * sp * 1.3, c * 5.0)) * 0.6 + wn(vec2(s * 5.0 - uT * sp * 2.1, c * 9.0)) * 0.4;
              vec3 clear = vec3(0.03, 0.075, 0.095), muddy = vec3(0.16, 0.11, 0.055);   // linear
              col = mix(clear, muddy, uTurb);
              col += vec3(0.02, 0.03, 0.035) * st + vec3(0.32, 0.32, 0.3) * smoothstep(0.7, 0.92, st) * (0.12 + 0.88 * smoothstep(0.55, 1.15, uLevel));   // Schaumschlieren
              a = 0.8;
              if (vInfo.w < uIce) { col = vec3(0.62, 0.72, 0.8) + 0.05 * wn(vWP.xz * 6.0); a = 0.96; }               // Eis
            }
            diffuseColor.rgb = col; diffuseColor.a = a;
          }`);
    };
    mat.customProgramCacheKey = () => 'water-dyn';
    if (this.mesh) this.mesh.geometry.dispose();
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    return this.mesh;
  }

  /** dh: Szenenstunden; wx: Weather; melt: Schmelzrate der Schneedecke (m/h) */
  update(dt, dh, wx, winter, melt) {
    const c = wx.cur, T = wx.temp;
    if (this._season !== (winter ? 'w' : 's')) {
      this._season = winter ? 'w' : 's';
      this.ice = winter ? 0.5 : 0; this.store = 0; this.freeze = winter ? 1 : 0;
    }
    // Zufluss: Regen und Schmelzwasser; Abfluss mit ca. 3 Szenenstunden Verzögerung
    const rain = c.precip * wx.rainFrac;
    this.store += (rain * 1.0 + melt * 40) * dh;
    this.melt = (this.melt || 0) + ((melt || 0) - (this.melt || 0)) * Math.min(1, dh * 1.5);   // geglättet, für den Klang (Schmelzwasser)
    this.store -= this.store * Math.min(1, dh / 3);
    const goal = (winter ? 0.3 : 0.42) + 0.95 * (1 - Math.exp(-this.store * 0.55));
    this.level += (goal - this.level) * Math.min(1, dh * 1.5);
    // Eis: wächst bei Frost, taut über 0 °C, Hochwasser bricht es auf
    if (winter) this.ice += dh * (T < -1 ? (-T - 1) * 0.02 : -(T + 0.5) * 0.12) - dh * Math.max(0, this.level - 0.75) * 0.5;
    else this.ice -= dh;
    this.ice = clamp(this.ice, 0, 0.88);
    // Pfützen: folgen der Nässe; frieren bei Frost
    this.puddle += (clamp(wx.wet * 1.25 + melt * 30, 0, 1) - this.puddle) * Math.min(1, dh * 0.8);
    this.freeze += ((T < -0.5 ? 1 : 0) - this.freeze) * Math.min(1, dh * 0.7);

    const u = this.u;
    u.uLevel.value = this.level;
    u.uRise.value = (this.level - 0.5) * 0.38;
    u.uIce.value = this.ice;
    u.uPud.value = this.puddle * 1.05;
    u.uFrz.value = this.freeze;
    u.uTurb.value = smoothstep(0.6, 1.2, this.level);
    u.uT.value += dt;
  }
}
