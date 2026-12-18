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
      uWd: { value: new THREE.Vector2(1, 0) }, uRip: { value: 0 },
      uSG2: { value: null }, uCrust: { value: 0 }, uSunD: { value: new THREE.Vector3(0, 1, 0) },
    };
    // Alterung: Harsch (0..1, global), nasse Oberfläche, Neuschnee über dem Harsch (m)
    this.crust = 0; this.crustVis = 0; this.wetS = 0; this.overCrust = 1;
    this.freshFrac = 0; this.dirtMean = 0; this.state = '';
    this.rip = 0;
    this.meanCm = 0; this.maxCm = 0; this.roofCm = 0; this.meltRate = 0;
    this.walker = null; this.nextWalkH = 0.5;
    this.roofHeat = 0;            // Ofenwärme 0..1 (taut das Hüttendach von unten)
    this.onSound = null;          // (kind, x, y, z)
    this.onAvalanche = null;      // (x0, z0, x1, z1) Bereich unter der Traufe (Eiszapfen brechen ab)
    this.slides = [];             // laufende Dachlawinen
    this.avLog = [];
  }

  /**
   * Untergrund bestimmen und Geometrie anlegen.
   * world: Gitter der Detailwelt (gleiches Raster), trees: Gitter der nahen Bäume,
   * solids: [{ grid, roof }] weitere Gitter (Hütte, Dach, Nebengebäude), paths: Trampelpfade
   */
  build({ world, trees, solids, paths, noSnow = null, cover = null }) {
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
    const roofOf = new Int8Array(N).fill(-1), heatedRoof = [];
    for (const [si, { grid: G, roof, heated }] of solids.entries()) {
      heatedRoof[si] = !!heated;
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
          if (wy > base[i] + 0.01) { base[i] = wy; flag[i] = roof ? 2 : 1; roofOf[i] = roof ? si : -1; }
        }
    }
    // Unter Baumkronen fängt die Krone einen Großteil des Schnees ab (am Stamm fast alles, fleckig nach außen);
    // Büsche und Jungwuchs (eigene Voxel nahe am Boden) bleiben schneefrei bzw. tragen den Shader-Schnee
    this.icpt = new Float32Array(N).fill(1);
    for (let iz = 0; iz < H; iz++)
      for (let ix = 0; ix < W; ix++) {
        const i = ix + W * iz;
        for (let y = trees.ny - 1; y >= 0; y--)
          if (trees.kind[ix + W * iz + sxz * y]) { if (trees.oy + (y + 1) * trees.size > base[i] + 0.3 && trees.oy + y * trees.size < base[i] + 1.2) flag[i] = 0; break; }
        if (cover && cover[i] > 0) {
          const h = ((Math.imul(ix * 73856093 ^ iz * 19349663, 2654435761) >>> 0) / 4294967296);
          this.icpt[i] = Math.max(0, 1 - cover[i] * (0.95 + 0.35 * h));
        }
      }
    for (let i = 0; i < N; i++) surf[i] = base[i];
    Object.assign(this, { base, flag });
    // Schneehauben: Auf erhöhten Flächen (Tisch, Bank, Steine, Dachränder) hält sich Schnee an der Kante nur
    // ca. 12 cm hoch und wird nach innen um ca. 20 cm je 25-cm-Feld höher (Böschungswinkel), der Rest rutscht ab.
    this.cap = new Float32Array(N);
    {
      const dist = new Int8Array(N).fill(-1), queue = [];
      const nb = [1, -1, W, -W];
      for (let i = 0; i < N; i++) {
        if (!flag[i]) continue;
        const ix = i % W;
        for (const o of nb) {
          const j = i + o;
          if ((o === 1 && ix === W - 1) || (o === -1 && ix === 0) || j < 0 || j >= N) continue;
          if (base[j] < base[i] - 0.3) { dist[i] = 0; queue.push(i); break; }
        }
      }
      for (let q = 0; q < queue.length; q++) {
        const i = queue[q], ix = i % W;
        if (dist[i] >= 8) continue;
        for (const o of nb) {
          const j = i + o;
          if ((o === 1 && ix === W - 1) || (o === -1 && ix === 0) || j < 0 || j >= N) continue;
          if (!flag[j] || dist[j] >= 0 || Math.abs(base[j] - base[i]) > 0.3) continue;
          dist[j] = dist[i] + 1; queue.push(j);
        }
      }
      for (let i = 0; i < N; i++) {
        const c = flag[i] === 2 ? 0.95 : 1.6;                          // Dach: bis knapp 1 m, dann rutscht es (Dachlawine)
        this.cap[i] = dist[i] >= 0 ? Math.min(c, 0.12 + 0.2 * dist[i]) : c;
      }
      // Wechten: Kanten mit Absturz (Dachtraufe, Tisch, Bank, Steine) in alle vier Richtungen
      const ci = [], cd = [];
      for (let i = 0; i < N; i++) {
        if (dist[i] !== 0) continue;
        const ix = i % W;
        DIRS.forEach(([dx, dz], d) => {
          if ((dx === 1 && ix === W - 1) || (dx === -1 && ix === 0)) return;
          const j = i + dx + dz * W;
          if (j < 0 || j >= N || base[j] < base[i] - 0.3) { ci.push(i); cd.push(d); }
        });
      }
      this.cornI = Int32Array.from(ci); this.cornD = Int8Array.from(cd); this.corn = new Float32Array(ci.length);
    }
    this.depth = new Float32Array(N);
    this.nw = new Float32Array(N);       // noch ungesetzter Neuschnee (m)
    this.dirt = new Float32Array(N);     // Verschmutzung 0..1 (Nadeln, Rinde, Staub)
    this.tread = new Float32Array(N);    // Trittzähler: wo oft gegangen wird, entsteht ein Hohlweg
    this.crust = this.crustVis = this.wetS = 0; this.overCrust = 1;
    this._roofSides(roofOf, heatedRoof);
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
    this.texG = new THREE.DataTexture(this.dirt, W, H, THREE.RedFormat, THREE.FloatType); this.texG.needsUpdate = true;
    for (const t of [this.texB, this.texD, this.texG]) { t.magFilter = t.minFilter = THREE.NearestFilter; }
    Object.assign(this.u, { uSD: { value: this.texD }, uSB: { value: this.texB }, uSG2: { value: this.texG } });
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
          uniform sampler2D uSD, uSB, uSG2; uniform vec2 uSG, uSO; uniform float uSC, uSS, uCut;
          varying float vSnowD; varying vec3 vSnowP; varying float vSnowTop; varying float vSnowG;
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
          vSnowD = sd; vSnowP = snowP; vSnowTop = sDir == 4 ? 1.0 : 0.0; vSnowG = texelFetch(uSG2, sc, 0).r;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = snowP;');
      sh.fragmentShader = sh.fragmentShader
        // Normale nicht nach Blickseite umdrehen (Flächen werden beidseitig gezeichnet, ihre Normale stimmt aber):
        // ersetzt wird nach dem Chunk, weil die #include-Zeilen hier noch nicht aufgelöst sind
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n          normal = normalize(vNormal);')
        .replace('#include <common>', `#include <common>
          varying float vSnowD; varying vec3 vSnowP; varying float vSnowTop; varying float vSnowG;
          uniform vec2 uWd; uniform float uRip, uCrust; uniform vec3 uSunD;
          float sHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb *= 0.93 + 0.07 * smoothstep(0.0, 0.3, vSnowD);   // dünner Schnee etwas grauer
          // Windgangeln: feine Rippen quer zum Wind auf windgepacktem Schnee
          float wr = dot(vSnowP.xz, uWd) * 11.0 + sin(dot(vSnowP.xz, vec2(-uWd.y, uWd.x)) * 1.9) * 1.6;
          diffuseColor.rgb *= 1.0 - uRip * vSnowTop * 0.07 * smoothstep(0.2, 0.95, sin(wr));
          // Altschnee: grauer, unter Bäumen Nadeln und Rindenstücke als Sprenkel
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.78, 0.76, 0.72), clamp(vSnowG, 0.0, 1.0) * 0.85);
          if (vSnowTop > 0.5 && sHash(floor(vSnowP.xz * 16.0)) < vSnowG * 0.12) diffuseColor.rgb *= vec3(0.42, 0.36, 0.28);
          // Harsch: glatter, leicht bläulich
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.95, 0.975, 1.0), uCrust);`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          {
            // Glitzern: einzelne Kristalle blitzen im Sonnen-/Lampenlicht auf (mehr auf Harsch), dazu Glanz auf Harsch
            vec3 sV = normalize(cameraPosition - vSnowP), sHv = normalize(sV + uSunD);
            float sSpec = pow(max(sHv.y, 0.0), 2.5);                     // Kristalle liegen kreuz und quer: aus vielen Richtungen
            float sTw = sHash(floor(vSnowP.xz * 26.0) + floor(sV.xz * 14.0) * 7.1);
            float sGl = step(1.0 - (0.005 + 0.016 * uCrust) * (1.0 - clamp(vSnowG * 1.5, 0.0, 0.9)), sTw) * sSpec * vSnowTop;
            float sSheen = pow(max(sHv.y, 0.0), 70.0) * uCrust * vSnowTop * 0.5;
            reflectedLight.directDiffuse += reflectedLight.directDiffuse * (sGl * (5.0 + 8.0 * uCrust) + sSheen);
          }`);
    };
    mat.customProgramCacheKey = () => 'snowpack';
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = false;
    this._surfOk = true;
    // Wechten: Überhang (Platte) und hängende Lippe je Kante, als Instanzen
    const nC = Math.max(1, this.corn.length);
    const cm = new THREE.MeshLambertMaterial({ color: 0xf1f5fa });
    this.cornMesh = [new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cm, nC), new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cm, nC)];
    for (const m of this.cornMesh) { m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.mesh.add(m); }
    return this.mesh;
  }

  /** Windschatten (Ablagerung) und Windangriff (Abtrag) für die Zeilen z0..z1 neu berechnen */
  _shelterRows(z0, z1, wind) {
    const { W, H, base, depth, flag, fac, shel } = this;
    const sp = Math.hypot(wind.x, wind.z), wn = Math.min(1.5, sp / 12);
    const ux = sp > 0.01 ? wind.x / sp : 1, uz = sp > 0.01 ? wind.z / sp : 0;
    // Versätze gegen den Wind (bis 7 m: Wehen reichen weit hinter Hindernisse), einmal berechnet
    const NK = 14, KX = new Int32Array(NK), KZ = new Int32Array(NK), KD = new Float32Array(NK);
    for (let k = 1; k <= NK; k++) { KX[k - 1] = Math.round(-ux * k * 2); KZ[k - 1] = Math.round(-uz * k * 2); KD[k - 1] = 1 / (k * 2 * CELL); }
    for (let iz = z0; iz < z1; iz++)
      for (let ix = 0; ix < W; ix++) {
        const i = ix + W * iz;
        if (!flag[i]) continue;
        const s0 = base[i] + depth[i];
        let maxSl = 0, sum = 0, cnt = 0;
        for (let k = 0; k < NK; k++) {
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

  _cornices(D, snowfall, wx, sun) {
    const { corn, cornI, cornD, depth, base, flag } = this;
    if (!corn || !corn.length) return;
    const sp = wx.speed, ux = sp > 0.01 ? wx.wind.x / sp : 1, uz = sp > 0.01 ? wx.wind.z / sp : 0;
    const blow = smoothstep(4, 12, sp), T = wx.temp ?? -3;
    // Transport über die Kante: Schneefall oder aufgewirbelter Altschnee
    const transport = (snowfall + (sp > 7 && this.meanCm > 3 ? 0.5 : 0)) * blow;
    for (let k = 0; k < corn.length; k++) {
      const i = cornI[k], [dx, dz] = DIRS[cornD[k]];
      const dot = dx * ux + dz * uz;
      let c = corn[k];
      if (depth[i] < 0.04) c = 0;
      else {
        if (dot > 0.4 && transport > 0) c += transport * dot * 0.35 * D * (1 - c / 0.6);       // wächst im Lee über die Kante
        if (T > 0) c -= (T * 0.04 + sun * 0.03) * D; else c -= sun * 0.01 * D;
        if (c > 0.42 && Math.random() < D * 0.25) {                                               // bricht ab
          c = 0.05;
          const j = i + dx + dz * this.W;
          if (j >= 0 && j < this.N && flag[j] === 1) depth[j] += 0.12;
        }
        c = Math.min(c, depth[i] * 2 + 0.1);
      }
      corn[k] = c < 0 ? 0 : c;
    }
    this._cornDirty = true;
  }

  _cornWrite() {
    const { corn, cornI, cornD, depth, base, flag, W } = this;
    const [slab, lip] = this.cornMesh, m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const cut = this.u.uCut.value > 0.5;
    let n = 0;
    for (let k = 0; k < corn.length; k++) {
      const L = corn[k], i = cornI[k];
      if (L < 0.03 || (cut && flag[i] === 2)) continue;
      const [dx, dz] = DIRS[cornD[k]];
      const sd = Math.floor(depth[i] / STEP + 0.35) * STEP, top = base[i] + sd;
      const cx = this.x0 + ((i % W) + 0.5) * CELL, cz = this.z0 + (Math.floor(i / W) + 0.5) * CELL;
      const h = Math.min(sd, 0.05 + 0.35 * L);
      const ex = cx + dx * CELL / 2, ez = cz + dz * CELL / 2;
      // Platte: von der Kante nach außen
      p.set(ex + dx * L / 2, top - h / 2, ez + dz * L / 2);
      sc.set(dx ? L : CELL, h, dz ? L : CELL); m.compose(p, q, sc); slab.setMatrixAt(n, m);
      // Lippe: hängt vorne etwas herab
      const ll = Math.max(0.04, L * 0.35), lh = h * 1.7;
      p.set(ex + dx * (L - ll / 2), top - h * 0.25 - lh / 2, ez + dz * (L - ll / 2));
      sc.set(dx ? ll : CELL * 0.9, lh, dz ? ll : CELL * 0.9); m.compose(p, q, sc); lip.setMatrixAt(n, m);
      n++;
    }
    slab.count = lip.count = n;
    slab.instanceMatrix.needsUpdate = lip.instanceMatrix.needsUpdate = true;
    this.cornCount = n;
  }

  _relax() {
    const { W, N, depth, flag, base } = this, MAX = 0.21;
    for (let i = 0; i < N; i++) {
      if (flag[i] !== 1) continue;
      for (let k = 0; k < 2; k++) {
        const j = k === 0 ? i + 1 : i + W;
        if (j >= N || flag[j] !== 1 || (k === 0 && j % W === 0)) continue;
        if (Math.abs(base[i] - base[j]) > 0.3) continue;          // Objektkante: dort gilt die Haube
        if (this.icpt[i] < 0.6 || this.icpt[j] < 0.6) continue;     // Baumtrichter unter der Krone bleibt stehen
        const dd = depth[i] - depth[j];
        if (dd > MAX) { const m = (dd - MAX) * 0.35; depth[i] -= m; depth[j] += m; }
        else if (dd < -MAX) { const m = (-dd - MAX) * 0.35; depth[j] -= m; depth[i] += m; }
      }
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

  /** Dachflächen nach Dach und Gefällerichtung gruppieren (je Dach bis zu vier Seiten) */
  _roofSides(roofOf, heatedRoof) {
    const { W, N, base, flag } = this, groups = new Map();
    this.side = new Int16Array(N).fill(-1);
    const roofBase = (i, r) => (i >= 0 && i < N && flag[i] === 2 && roofOf[i] === r ? base[i] : null);
    for (let i = 0; i < N; i++) {
      if (flag[i] !== 2) continue;
      const r = roofOf[i], ix = i % W, b = base[i];
      const xp = ix < W - 1 ? roofBase(i + 1, r) : null, xm = ix > 0 ? roofBase(i - 1, r) : null;
      const zp = roofBase(i + W, r), zm = roofBase(i - W, r);
      // Gefälle (nach unten): Differenzen zu den Nachbarn auf demselben Dach
      const gx = (xp ?? b) - (xm ?? b), gz = (zp ?? b) - (zm ?? b);
      if (Math.abs(gx) < 0.02 && Math.abs(gz) < 0.02) continue;          // First/flach: bleibt liegen
      const d = Math.abs(gx) > Math.abs(gz) ? (gx > 0 ? 1 : 0) : (gz > 0 ? 3 : 2);   // DIRS-Index bergab
      const key = r * 4 + d;
      if (!groups.has(key)) groups.set(key, { roof: r, dir: d, heated: heatedRoof[r], cells: [], cool: 0.5 });
      groups.get(key).cells.push(i);
      this.side[i] = key;
    }
    this.roofGroups = [...groups.values()].filter((g) => g.cells.length >= 6);
    for (const g of this.roofGroups) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const i of g.cells) { const x = this.x0 + ((i % W) + 0.5) * CELL, z = this.z0 + (Math.floor(i / W) + 0.5) * CELL; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      g.box = [x0, z0, x1, z1];
    }
    // Lawinen-Schnee: ein Block je 25-cm-Feld
    if (!this.slideMesh) {
      const geo = new THREE.BoxGeometry(CELL * 0.98, 1, CELL * 0.98);
      geo.translate(0, 0.5, 0);
      this.slideMesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 0.95 }), 3000);
      this.slideMesh.castShadow = true; this.slideMesh.receiveShadow = true;
      this.slideMesh.frustumCulled = false; this.slideMesh.count = 0;
      this.scene.add(this.slideMesh);
    }
    this.slides = [];
  }

  /** Dachlawine auf einer Dachseite auslösen (g: Eintrag aus roofGroups oder Index) */
  avalanche(g) {
    if (typeof g === 'number') g = this.roofGroups[g];
    if (!g) return false;
    const { W, depth, base } = this, [dx, dz] = DIRS[g.dir];
    const blocks = [];
    // Abstand zur Traufe (in Gefällerichtung) für die Reihenfolge: unten geht es zuerst los
    let lo = Infinity;
    for (const i of g.cells) { const p = (i % W) * dx + Math.floor(i / W) * dz; if (p < lo) lo = p; }
    let hi = -Infinity;
    for (const i of g.cells) { const p = (i % W) * dx + Math.floor(i / W) * dz; if (p > hi) hi = p; }
    for (const i of g.cells) {
      const d = depth[i];
      if (d < 0.08) continue;
      const keep = Math.min(0.03, d * 0.15), h = d - keep;
      depth[i] = keep;
      const x = this.x0 + ((i % W) + 0.5) * CELL, z = this.z0 + (Math.floor(i / W) + 0.5) * CELL;
      const row = hi - ((i % W) * dx + Math.floor(i / W) * dz);       // 0 an der Traufe
      blocks.push({ x, z, y: base[i], h, vx: 0, vz: 0, vy: 0, roof: true, wait: row * 0.035 + Math.random() * 0.12, rx: 0, rz: 0, wr: 0, done: false });
    }
    if (!blocks.length) return false;
    this.texD.needsUpdate = true; this._cornDirty = true;
    const [x0, z0, x1, z1] = g.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    this.slides.push({ g, blocks, dx, dz, t: 0, thump: false });
    if (this.onSound) this.onSound('roofslide', cx, base[g.cells[0]], cz);
    if (this.onAvalanche) this.onAvalanche(Math.min(x0, x0 + dx * 1.2) - 0.4, Math.min(z0, z0 + dz * 1.2) - 0.4, Math.max(x1, x1 + dx * 1.2) + 0.4, Math.max(z1, z1 + dz * 1.2) + 0.4);
    this.avLog.push(`Dach ${g.roof} Seite ${g.dir}: ${blocks.length} Felder, Ø ${(blocks.reduce((a, b) => a + b.h, 0) / blocks.length * 100).toFixed(0)} cm`);
    g.cool = 1.5 + Math.random() * 2;
    return true;
  }

  /** Echtzeit: Lawinenblöcke rutschen über das Dach, fallen über die Traufe und bleiben als Wall liegen */
  _animSlides(dt) {
    if (!this.slides.length) { if (this.slideMesh && this.slideMesh.count) this.slideMesh.count = 0; return; }
    const { W, H, N, base, flag, depth } = this, m = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()), e = this._e || (this._e = new THREE.Euler());
    const p = this._p || (this._p = new THREE.Vector3()), sc = this._s || (this._s = new THREE.Vector3());
    const cellAt = (x, z) => { const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL); return cx < 0 || cz < 0 || cx >= W || cz >= H ? -1 : cx + W * cz; };
    let n = 0, changed = false;
    const cut = this.u.uCut.value > 0.5;
    for (const S of this.slides) {
      S.t += dt;
      let alive = 0;
      for (const b of S.blocks) {
        if (b.done) continue;
        alive++;
        if (b.wait > 0) { b.wait -= dt; }
        else if (b.roof) {
          // auf dem Dach: beschleunigt hangabwärts, folgt der Dachfläche
          const a = 3.2;
          b.vx += S.dx * a * dt; b.vz += S.dz * a * dt;
          const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt, j = cellAt(nx, nz);
          if (j >= 0 && flag[j] === 2 && this.side[j] === this.side[cellAt(b.x, b.z)]) { const ny = base[j]; b.vy = (ny - b.y) / Math.max(dt, 1e-3); b.y = ny; }
          else { b.roof = false; b.vy = Math.min(b.vy, -0.5); b.wr = (Math.random() - 0.3) * 4; }   // über die Traufe
          b.x = nx; b.z = nz;
        } else {
          b.vy -= 9.81 * dt; b.vx *= 1 - 0.4 * dt; b.vz *= 1 - 0.4 * dt;
          b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
          b.rx += b.wr * dt * S.dz; b.rz -= b.wr * dt * S.dx;
          const j = cellAt(b.x, b.z);
          const floor = j < 0 ? -1e3 : base[j] + (flag[j] === 1 ? depth[j] : 0);
          if (j < 0 || b.y <= floor) {
            b.done = true; alive--;
            if (j >= 0) this._deposit(j, b.h * 1.1);                 // Lawinenschnee ist dichter gepackt, türmt sich aber locker
            changed = true;
            if (!S.thump && this.onSound) { S.thump = true; this.onSound('thump', b.x, b.y, b.z); }
            continue;
          }
        }
        if (cut || n >= this.slideMesh.instanceMatrix.count) continue;
        e.set(b.rx, 0, b.rz); q.setFromEuler(e);
        p.set(b.x, b.y, b.z); sc.set(1, Math.max(0.03, b.h), 1);
        m.compose(p, q, sc);
        this.slideMesh.setMatrixAt(n++, m);
      }
      S.alive = alive;
    }
    this.slides = this.slides.filter((S) => S.alive > 0);
    this.slideMesh.count = n;
    this.slideMesh.instanceMatrix.needsUpdate = true;
    if (changed) { this.texD.needsUpdate = true; this._relax(); }
  }

  /** Schnee am Landepunkt ablegen (etwas verteilt) */
  _deposit(j, h) {
    const { W, N, flag, depth } = this;
    const nb = [[0, 0.5], [1, 0.125], [-1, 0.125], [W, 0.125], [-W, 0.125]];
    let rest = 0;
    for (const [o, w] of nb) {
      const k = j + o;
      if (k < 0 || k >= N || flag[k] !== 1) { rest += h * w; continue; }
      depth[k] = Math.min(1.6, depth[k] + h * w);
    }
    if (rest > 0 && flag[j] === 1) depth[j] = Math.min(1.6, depth[j] + rest);
  }

  /** Oberfläche zum Darauftreten (man sinkt etwa 40 % ein), -Infinity ohne Schnee */
  topAt(x, z) {
    const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL);
    if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return -Infinity;
    const i = cx + this.W * cz, d = this.depth[i];
    if (this.flag[i] !== 1 || d < 0.04) return -Infinity;
    return this.base[i] + d * (0.6 + 0.34 * this.crustVis);        // Harsch trägt fast
  }

  /** Schneeoberfläche für leichte Tiere (k: Anteil der Tiefe, den sie nicht einsinken), -Infinity ohne Schnee */
  surfaceAt(x, z, k = 1) {
    const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL);
    if (!this.depth || cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return -Infinity;
    const i = cx + this.W * cz, d = this.depth[i];
    if (this.flag[i] !== 1 || d < 0.02) return -Infinity;
    return this.base[i] + d * k;
  }

  /** Fußabdruck: Schnee an der Stelle festtreten */
  stamp(x, z, keep = 0.22, tread = false) {
    const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL);
    if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return;
    const i = cx + this.W * cz;
    if (this.flag[i] !== 1) return;
    if (tread) {
      // jeder weitere Tritt drückt tiefer (bis etwa 5 cm über Grund); oft begangen wird die Spur breiter
      const t = this.tread[i] = Math.min(12, this.tread[i] + 1);
      const k = Math.max(0.04, keep * (1 - 0.06 * Math.min(t, 10)));
      this.depth[i] = Math.max(Math.min(this.depth[i], 0.05), this.depth[i] * k);
      if (t > 5) for (const j of [i - 1, i + 1, i - this.W, i + this.W]) if (j >= 0 && j < this.N && this.flag[j] === 1) this.depth[j] = Math.max(Math.min(this.depth[j], 0.05), this.depth[j] * (0.92 - 0.02 * (t - 5)));
    } else this.depth[i] *= keep;
    if (this.nw[i] > this.depth[i]) this.nw[i] = this.depth[i];
    this.texD.needsUpdate = true;
  }
  _cell(x, z) {
    const cx = Math.floor((x - this.x0) / CELL), cz = Math.floor((z - this.z0) / CELL);
    return cx < 0 || cz < 0 || cx >= this.W || cz >= this.H ? -1 : cx + this.W * cz;
  }
  /** Schneehöhe (m) an der Stelle, Mittel über Radius r */
  depthAt(x, z, r = 0) {
    if (!this.depth) return 0;
    let t = 0, n = 0;
    for (let dx = -r; dx <= r + 1e-6; dx += CELL) for (let dz = -r; dz <= r + 1e-6; dz += CELL) { const i = this._cell(x + dx, z + dz); if (i >= 0 && this.flag[i] === 1) { t += this.depth[i]; n++; } }
    return n ? t / n : 0;
  }
  /** Schaufeln: im Umkreis r bis auf keep abtragen und die Menge bei (tx, tz) aufhäufen (massenerhaltend); liefert m³ */
  shovel(x, z, tx, tz, r = 0.38, keep = 0.08, pileR = 0.55) {
    if (!this.depth) return 0;
    let vol = 0;
    for (let dx = -r; dx <= r + 1e-6; dx += CELL) for (let dz = -r; dz <= r + 1e-6; dz += CELL) {
      if (dx * dx + dz * dz > r * r + 0.01) continue;
      const i = this._cell(x + dx, z + dz);
      if (i < 0 || this.flag[i] !== 1 || this.depth[i] <= keep) continue;
      vol += this.depth[i] - keep; this.depth[i] = keep; if (this.nw[i] > keep) this.nw[i] = keep;
    }
    if (vol > 0) this.addAt(tx, tz, vol, pileR);
    this.texD.needsUpdate = true;
    return vol * CELL * CELL;
  }
  /** Schnee (Höhe·Zellen) um (x, z) verteilen, zur Mitte hin mehr */
  addAt(x, z, vol, r = 0.55) {
    const cells = [];
    for (let dx = -r; dx <= r + 1e-6; dx += CELL) for (let dz = -r; dz <= r + 1e-6; dz += CELL) {
      const d = Math.hypot(dx, dz); if (d > r + 0.01) continue;
      const i = this._cell(x + dx, z + dz); if (i >= 0 && this.flag[i] === 1) cells.push([i, 1.2 - d / r]);
    }
    const sum = cells.reduce((t, c) => t + c[1], 0) || 1;
    for (const [i, w] of cells) this.depth[i] = Math.min(1.8, this.depth[i] + vol * w / sum);
    this.texD.needsUpdate = true;
  }
  /** Schnee wegnehmen (Topf füllen): bis zu amount (m Höhe auf einer Zelle) am höchsten Feld im Umkreis */
  take(x, z, amount = 0.25, r = 0.5) {
    let best = -1;
    for (let dx = -r; dx <= r + 1e-6; dx += CELL) for (let dz = -r; dz <= r + 1e-6; dz += CELL) { const i = this._cell(x + dx, z + dz); if (i >= 0 && this.flag[i] === 1 && (best < 0 || this.depth[i] > this.depth[best])) best = i; }
    if (best < 0) return 0;
    const t = Math.min(amount, this.depth[best]); this.depth[best] -= t; this.texD.needsUpdate = true;
    return t;
  }

  /**
   * dt: Echtzeit, dh: vergangene Szenenstunden, wx: Weather, winter, sunAlt, hours
   */
  update(dt, dh, wx, winter, sunAlt, hours, cut) {
    if (!this.mesh) return;
    this.u.uCut.value = cut ? 1 : 0;
    const { N, H, depth, flag, fac, shel } = this, c = wx.cur;
    // Trittzähler vergessen langsam (ohne Begehen füllt Neuschnee den Hohlweg wieder auf)
    if (dh > 0 && (this._treadT = (this._treadT || 0) + dh) > 0.25) { const k = Math.exp(-this._treadT * 0.08); for (let i = 0; i < N; i++) if (this.tread[i]) this.tread[i] = this.tread[i] * k < 0.05 ? 0 : this.tread[i] * k; this._treadT = 0; }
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
      // Alterung: Setzung (Neuschnee verliert in 1–3 Tagen ca. die Hälfte seiner Höhe, mild schneller),
      // Verschmutzung (Nadeln, Rinde; unter Kronen stärker, Wind schüttelt mehr herunter), Zudecken durch Neuschnee
      const { nw, dirt } = this;
      const settleK = 0.035 * (1 + 0.12 * Math.max(0, T + 8)) * D;
      const shakeN = 1 + 2 * smoothstep(4, 12, wx.speed);
      for (let i = 0; i < N; i++) {
        const fl = flag[i];
        if (!fl) continue;
        const add = rate * fac[i] * edge[i] * this.icpt[i];
        let d = depth[i] + add - melt;
        let n = nw[i] + add;
        if (n > 0.001) { const st = n * settleK; d -= st * 0.5; n -= st; }
        if (melt > 0) n -= melt * 4;                                                  // Tauen zerstört die lockere Neuschneestruktur
        if (add > 0) dirt[i] *= Math.exp(-add / 0.015);                              // 1,5 cm Neuschnee deckt gut zu
        dirt[i] = Math.min(1, dirt[i] + (0.0006 + 0.014 * (1 - this.icpt[i]) * shakeN) * D + (melt > 0 && depth[i] > 0 ? Math.min(melt, depth[i]) * (0.6 + 2.5 * (1 - this.icpt[i])) : 0));
        nw[i] = n < 0 ? 0 : n;
        if (fl === 1) { nm++; if (melt > 0) melted += Math.min(melt, depth[i]); }
        const sh = shel[i];
        if (erode && sh < -0.05 && d > 0) { let e = erode * -sh * 3; if (e > d) e = d; d -= e; moved += e; }
        else if (erode && sh > 0.05) wsum += sh;
        const cap = this.cap[i] * edge[i];                                           // Dach ~35 cm, Hauben auf Kanten
        depth[i] = d < 0 ? 0 : d > cap ? cap : d;
        if (nw[i] > depth[i]) nw[i] = depth[i];
        if (depth[i] < 0.005) dirt[i] = 0;
      }
      // Harsch: nasse Oberfläche (Tauen, Sonne, Regen) gefriert bei Frost zu einer Kruste; mildes Wetter weicht sie auf,
      // Neuschnee deckt sie zu (ab ca. 3 cm nicht mehr zu sehen/zu spüren)
      {
        const rainS = c.precip * wx.rainFrac;
        this.wetS = clamp(this.wetS + melt * 35 + rainS * D * 1.5, 0, 1);
        if (T < -0.5 && this.wetS > 0) {
          const f = Math.min(this.wetS, D * 0.6 * smoothstep(-0.5, -4, T));
          this.wetS -= f; this.crust = clamp(this.crust + f * 1.4, 0, 1);
          if (f > 0.02) this.overCrust = Math.min(this.overCrust, 0);
        }
        if (T > 0.5 || rainS > 0.1) this.crust = clamp(this.crust - D * (0.15 + 0.1 * Math.max(0, T)), 0, 1);
        this.overCrust += snowfall * 0.045 * D;
        if (this.meanCm < 1) this.crust = 0;
        this.crustVis = this.crust * (1 - smoothstep(0.01, 0.03, this.overCrust));
        this.wetNow = T > 0 && this.wetS > 0.4;
      }
      this.texG.needsUpdate = true;
      // Lagerfeuer: Schnee schmilzt in der Nähe (bis ca. 1 m/h direkt am Ring, in 2 m noch einige cm/h), auch Neuschnee bleibt nicht liegen
      if (this.heat > 0.01 && this.heatIdx) {
        const hk = this.heat * 1.5 * D;
        for (let k = 0; k < this.heatIdx.length; k++) { const i = this.heatIdx[k]; const d = depth[i] - hk * this.heatW[k]; depth[i] = d > 0 ? d : 0; }
      }
      if (moved > 0 && wsum > 0) {
        const k = moved / wsum;
        for (let i = 0; i < N; i++) if (flag[i] === 1 && shel[i] > 0.05) { const d = depth[i] + shel[i] * k; depth[i] = d > 1.6 ? 1.6 : d; }
      }
      // Abrutschen: Zwischen benachbarten Bodenfeldern ist der Höhenunterschied der Schneedecke begrenzt
      // (ca. 40°), Wehen laufen deshalb als Hang aus statt als senkrechte Wand
      this._relax();
      this._cornices(D, snowfall, wx, sun);
      // Dach: geheiztes Hüttendach taut von unten; Dachlawinen bei Last und Wärme
      if (this.roofGroups) {
        const rain = c.precip * wx.rainFrac;
        for (const g of this.roofGroups) {
          if (g.heated && this.roofHeat > 0) { const hm = this.roofHeat * 0.004 * D * (0.25 + 0.75 * smoothstep(-10, -1, wx.temp)); for (const i of g.cells) { const d = depth[i] - hm; depth[i] = d > 0 ? d : 0; } }
          g.cool -= D;
          if (!winter || g.cool > 0 || this.slides.some((S) => S.g === g)) continue;
          let sum = 0; for (const i of g.cells) sum += depth[i];
          const md = sum / g.cells.length;
          g.md = md;
          if (md < 0.2) continue;
          const warm = (T > -1 ? 1 + Math.max(0, T) * 0.5 : 0) + (T > -6 ? sun * 0.8 : 0) + (g.heated ? this.roofHeat * 0.7 : 0) + rain * 1.5;
          const p = 0.2 * smoothstep(0.2, 0.7, md) * warm + (md > 0.8 ? 0.4 : 0);   // je Szenenstunde
          if (Math.random() < p * D) this.avalanche(g);
        }
      }
      // Windgangeln: entstehen bei Wind auf liegendem Schnee, frischer Schnee deckt sie zu
      this.rip = clamp(this.rip + D * (smoothstep(5, 12, wx.speed) * 0.6 - snowfall * 0.8 * (1 - smoothstep(5, 12, wx.speed))), 0, 1);
      this.texD.needsUpdate = true;
      // Schmelzwasser (m Schneehöhe je Szenenstunde, Mittel über die Bodenflächen) für Bach und Pfützen
      this.meltRate = nm ? melted / nm / D : 0;
      // Fußspuren: tagsüber/abends gehen ab und zu Leute zur Feuerstelle, zum Klo, zum Schopf oder zum Bach
      this.nextWalkH -= D;
      if (!this.walker && this.autoWalks !== false && this.nextWalkH <= 0 && winter && hours > 7 && hours < 23 && this.paths?.length) {
        const ps = this.paths.filter((q) => q !== this.skipPath), p = ps[Math.floor(Math.random() * ps.length)];   // Klogänge steuert main.js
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
    this._animSlides(Math.min(dt, 0.05));
    if (this._cornDirty || this._cutPrev !== cut) { this._cornWrite(); this._cornDirty = false; this._cutPrev = cut; }
    if (wx.speed > 0.5) this.u.uWd.value.set(wx.wind.x / wx.speed, wx.wind.z / wx.speed);
    this.u.uCrust.value = this.crustVis;
    if (this.sunDir) this.u.uSunD.value.copy(this.sunDir);
    this.u.uRip.value = this.rip;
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
      {
        let ns = 0, ds = 0;
        for (let i = 0; i < N; i += 7) if (flag[i] === 1) { ns += this.nw[i]; ds += this.dirt[i]; }
        this.freshFrac = sum > 0 ? ns / sum : 0; this.dirtMean = cnt ? ds / cnt : 0;
        this.state = this.meanCm < 0.5 ? '' : this.wetNow ? 'Nassschnee' : this.crustVis > 0.4 ? 'Harsch' : this.freshFrac > 0.45 ? 'Pulver'
          : this.dirtMean > 0.3 ? 'Altschnee' : 'gesetzt';
      }
      this.roofCm = rc ? (rs / rc) * 100 : 0;
    }
  }

  reset() { if (this.depth) { this.depth.fill(0); this.nw.fill(0); this.dirt.fill(0); this.tread.fill(0); } this.crust = this.crustVis = this.wetS = 0; this.overCrust = 1; }
}
