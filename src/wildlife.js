// Wild an der Lichtung: Rehe kommen in der Morgen- und Abenddämmerung aus dem Wald und äsen,
// ein Fuchs schnürt nachts über die Lichtung, schnuppert an der Feuerstelle und springt im Schnee nach Mäusen.
// Kommt die Kamera zu nah, flüchten sie (Reh mit Schrecklaut). Im Schnee bleiben Trittsiegel zurück.
import * as THREE from 'three';
import { VoxelGrid, K, meshGrid, hash3, vary, clamp, lerp, smoothstep } from 'voxel';
import { animalBlocked, openness } from 'world';

const TAU = Math.PI * 2;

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
function buildDeer(mat, winter, seed) {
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

function buildFox(mat, winter, seed) {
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
  return { root, body, neck, head, legs, tail, legH: legH * V, len: 12 * V, stride: 0.55, kind: 'fuchs' };
}

// Gimpel (Winter) bzw. Buchfink (Sommer): Rumpf, Kopf, Schwanz, zwei Flügel
function buildFinch(mat, winter, seed) {
  const V = 0.02;
  const v = (c, x, y, z) => vary(c, 0.05, hash3(x + seed, y, z));
  const C = winter
    ? { back: 0x7c8089, breast: 0xd4573c, cap: 0x1c1c22, wing: 0x23232a, bar: 0xe8e8e8, rump: 0xf0f0f0, beak: 0x222222 }   // Gimpel-Männchen
    : { back: 0x8a6a4c, breast: 0xc98e72, cap: 0x6d7f96, wing: 0x2a2624, bar: 0xf2efe6, rump: 0x7d9a5a, beak: 0x9aa3a8 };  // Buchfink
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
    return winter ? (x === 2 && y === 0 ? C.cap : C.breast) : v(y === 0 ? C.breast : C.cap, x, y, z);
  }));
  const tail = partMesh(mat, 5, 1, 2, V, [5, 0, 1], (x) => (x === 0 ? 0x1c1c1c : C.wing));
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

// ---------- Ein Tier mit Gangarten ----------
class Animal {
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
      if (d < 0.15) { this.target = null; }
      else {
        const want = Math.atan2(-dz, dx);
        let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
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
    const g0 = e.groundAt(this.x, this.z), gf = e.groundAt(this.x + fx * this.len * 0.4, this.z + fz * this.len * 0.4), gb = e.groundAt(this.x - fx * this.len * 0.4, this.z - fz * this.len * 0.4);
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
        e.stamp(wx, wz, this.kind === 'reh' ? 0.35 : 0.55);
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
    this.body.rotation.z = pitch;
    // Hals/Kopf: Äsen, Sichern, Umschauen
    this.neck.rotation.z += (this.neckGoal - this.neck.rotation.z) * Math.min(1, dt * 3);
    this.neck.rotation.y += (this.neckLook - this.neck.rotation.y) * Math.min(1, dt * 2.5);
    if (this.kind === 'reh') this.head.rotation.z = -this.neck.rotation.z * 0.55 - 0.25 + (this.neckGoal < -1 ? Math.sin(elapsed * 6) * 0.06 : 0);
    if (this.tail) this.tail.rotation.z = 0.3 - amp * 0.35 + Math.sin(elapsed * 2 + this.x) * 0.04;
  }
}

// ---------- Kleintiere und Vögel (eigene, einfache Steuerungen) ----------
const bez = (a, b, c, t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]; };
const bezLen = (a, b, c) => { let L = 0, p = a; for (let i = 1; i <= 12; i++) { const q = bez(a, b, c, i / 12); L += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; } return L; };

function addModel(env, m) { m.root.traverse((o) => { if (o.isMesh) o.frustumCulled = true; }); env.scene.add(m.root); return m; }
function disposeModel(m) { m.root.removeFromParent(); m.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }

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
        if (this.s === 'in') { this.s = 'ground'; this.y = env.groundAt(this.x, this.z); this.nextHop = elapsed + 0.4; this.flapWings('fold'); this.body.rotation.z = 0.15; }
        else this.s = 'gone';
      }
    } else if (this.s === 'ground') {
      this.flapWings('fold');
      if (this.hop) {
        const H = this.hop; H.t += dt; const k = Math.min(1, H.t / 0.16);
        this.x = lerp(H.a[0], H.b[0], k); this.z = lerp(H.a[1], H.b[1], k);
        this.y = env.groundAt(this.x, this.z) + Math.sin(k * Math.PI) * 0.06;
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

/** Mäusebussard: kreist hoch über der Lichtung, ruft, gleitet davon */
class Buzzard {
  constructor(model, C, R, H, dir) {
    Object.assign(this, model, { C, R, H, dir, s: 'in', ang: Math.random() * TAU, t: 0, rounds: 1.5 + Math.random() * 2, flap: 0, nextFlap: 3, call: 4 + Math.random() * 8 });
    const q = this._circ(this.ang), tang = this.ang + dir * Math.PI / 2;
    this.x = q[0] - Math.cos(tang) * 150; this.z = q[1] + Math.sin(tang) * 150; this.y = H + 6;
    this.yaw = Math.atan2(-(q[1] - this.z), q[0] - this.x);
  }
  _circ(a) { return [this.C[0] + Math.cos(a) * this.R, this.C[1] - Math.sin(a) * this.R]; }
  update(dt, env, elapsed, onCall) {
    const v = 9;
    let roll = 0;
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
    } else if (this.s === 'out') {
      this.x += Math.cos(this.yaw) * v * 1.2 * dt; this.z -= Math.sin(this.yaw) * v * 1.2 * dt; this.y += dt * 0.6; this.t += dt;
      if (this.t > 16) this.s = 'gone';
    }
    // meist segeln (leichte V-Stellung), selten ein paar Flügelschläge
    this.nextFlap -= dt;
    if (this.nextFlap <= 0) { this.flap = 1.1; this.nextFlap = 6 + Math.random() * 10; }
    this.flap = Math.max(0, this.flap - dt);
    const a = this.flap > 0 ? Math.sin(this.flap * TAU * 3) * 0.45 : 0;
    for (const w of this.wings) w.g.rotation.x = -w.sd * (0.12 + a);
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(0, this.yaw, 0);
    this.body.rotation.x = roll;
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

// ---------- Verwaltung: wann wer kommt und was er tut ----------
export class Wildlife {
  constructor(scene, mat) {
    this.scene = scene; this.mat = mat;
    this.animals = []; this.herd = null; this.fox = null;
    this.small = [];        // Vögel und Eichhörnchen: { kind, list, ... }
    this.coolReh = 90; this.coolFox = 150; this.coolAny = 60;
    this.coolVogel = 60; this.coolHorn = 90; this.coolBussard = 120;
    this.precip = 0;
    this.groundAt = () => 0; this.stamp = null; this.season = 'winter'; this.bases = []; this.treeSolid = null;
    this.onSound = null;   // (kind, x, y, z)
    this.log = [];
  }
  setWorld({ groundAt, stamp, season, bases = [], treeSolid = null }) {
    for (const a of this.animals) a.dispose();
    for (const g of this.small) for (const m of g.list) disposeModel(m);
    this.animals = []; this.herd = null; this.fox = null; this.small = [];
    Object.assign(this, { groundAt, stamp, season, bases, treeSolid });
  }
  get busy() { return !!(this.herd || this.fox || this.small.length); }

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
  _env() { return { scene: this.scene, groundAt: this.groundAt, stamp: this.season === 'winter' ? this.stamp : null }; }

  // Stellen suchen
  _pick(test, tries = 300) {
    for (let i = 0; i < tries; i++) {
      const x = lerp(-33, 43, Math.random()), z = lerp(-27, 31, Math.random());
      if (!animalBlocked(x, z) && test(x, z)) return [x, z];
    }
    return null;
  }
  _edge(avoid) { return this._pick((x, z) => { const o = openness(x, z); return o > 0.02 && o < 0.2 && Math.hypot(x, z) > 13 && (!avoid || Math.hypot(x - avoid[0], z - avoid[1]) > 18); }); }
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

  spawn(kind) {
    if (kind === 'reh' && !this.herd) {
      const start = this._edge(); if (!start) return false;
      const deep = this._deep(start);
      const r = Math.random(), n = r < 0.8 ? 1 : r < 0.97 ? 2 : 3, deer = [];   // meist ein einzelnes Reh
      for (let i = 0; i < n; i++) {
        const a = new Animal(buildDeer(this.mat, this.season === 'winter', i * 13 + 5), deep[0] + (Math.random() - 0.5) * 2.5, deep[1] + (Math.random() - 0.5) * 2.5, this._env());
        if (i > 0) { a.root.scale.setScalar(0.88); }      // Kitz/Schmalreh etwas kleiner
        a.task = { s: 'enter', wait: i * (1.5 + Math.random() * 2) };
        a.goTo(start[0] + (Math.random() - 0.5) * 2, start[1] + (Math.random() - 0.5) * 2, 0.7, 'walk');
        deer.push(a); this.animals.push(a);
      }
      this.herd = { deer, start, stay: 60 + Math.random() * 70, t: 0, fled: false };
      this.log.push(`Rehe (${n}) ${new Date().toLocaleTimeString()}`);
      return true;
    }
    if (kind === 'fuchs' && !this.fox) {
      const start = this._edge(); if (!start) return false;
      const deep = this._deep(start);
      const a = new Animal(buildFox(this.mat, this.season === 'winter', 7), deep[0], deep[1], this._env());
      // Route: über die Lichtung, an der Feuerstelle schnuppern, auf der anderen Seite wieder in den Wald
      const route = [start];
      let p = start;
      for (let i = 0; i < 4; i++) {
        const q = i === 1 && Math.random() < 0.7 ? this._reach(p, (x, z) => Math.hypot(x + 7.8, z - 0.8) < 3.2 && Math.hypot(x + 7.8, z - 0.8) > 1.6)
          : this._reach(p, (x, z) => openness(x, z) > 0.3 && Math.hypot(x - p[0], z - p[1]) > 5);
        if (q) { route.push(q); p = q; }
      }
      const end = this._edge(start);
      if (end && this._segOk(p, end)) route.push(end, this._deep(end)); else route.push(start, this._deep(start));
      a.task = { s: 'route', route, i: 0, pause: 0 };
      this.fox = a; this.animals.push(a);
      this.log.push(`Fuchs ${new Date().toLocaleTimeString()}`);
      return true;
    }
    if (kind === 'vogel') {
      const L = this._pick((x, z) => openness(x, z) > 0.5 && Math.hypot(x + 0.3, z - 0.3) > 6);
      if (!L) return false;
      const winter = this.season === 'winter', r = Math.random(), n = r < 0.55 ? 1 : r < 0.85 ? 2 : 3;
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
      this.log.push(`${winter ? 'Gimpel' : 'Buchfinken'} (${n}) ${new Date().toLocaleTimeString()}`);
      return true;
    }
    if (kind === 'bussard') {
      const m = new Buzzard(buildBuzzard(this.mat, 11), [-4 + Math.random() * 10, 2 + Math.random() * 6], 14 + Math.random() * 9, this.groundAt(-3, 3) + 26 + Math.random() * 14, Math.random() < 0.5 ? 1 : -1);
      m.root.scale.setScalar(1.15);
      // hoch oben: kein Schattenwurf (dünne Flügel flimmern in der Schattenkarte), Flügel etwas dicker gegen Kantenflimmern
      m.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      for (const w of m.wings) w.g.scale.y = 1.8;
      addModel(this._env(), m);
      this.small.push({ kind: 'bussard', list: [m] });
      this.log.push(`Bussard ${new Date().toLocaleTimeString()}`);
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
      const m = new Squirrel(buildSquirrel(this.mat, this.season === 'winter', 5), { trees: [A, B], stops });
      addModel(this._env(), m);
      this.small.push({ kind: 'eichhorn', list: [m] });
      this.log.push(`Eichhörnchen ${new Date().toLocaleTimeString()}`);
      return true;
    }
    return false;
  }

  _updateSmall(dt, elapsed, camPos) {
    for (const G of this.small) {
      if (G.kind === 'vogel') {
        G.t += dt;
        const onGround = G.list.filter((m) => m.s === 'ground');
        const scared = onGround.some((m) => Math.hypot(camPos.x - m.x, camPos.y - m.y, camPos.z - m.z) < 5);
        if (onGround.length && !G.left && (scared || G.t > G.stay)) {
          G.left = true;
          const T = this._trunk(() => true);
          onGround.forEach((m, i) => {
            const to = T ? [T.b[0] + (Math.random() - 0.5) * 2, T.gy + 6 + Math.random() * 3, T.b[1] + (Math.random() - 0.5) * 2]
              : [m.x + 30, m.y + 12, m.z];
            m.fly([m.x, m.y, m.z], to, 1.5); m.s = 'out'; m.delay = scared ? 0 : i * 0.4;
          });
          if (this.onSound) { const m = onGround[0]; this.onSound(scared ? 'flutter' : 'finch', m.x, m.y, m.z); }
        } else if (onGround.length && Math.random() < dt / 9 && this.onSound) { const m = onGround[0]; this.onSound('finch', m.x, m.y, m.z); }
        // abfliegende Vögel ggf. kurz verzögert starten
        for (const m of G.list) {
          if (m.s === 'out' && m.delay > 0) { m.delay -= dt; m.flapWings('fold'); continue; }
          m.update(dt, this._env(), elapsed);
        }
      } else if (G.kind === 'bussard') {
        G.list[0].update(dt, this._env(), elapsed, (x, y, z) => this.onSound && this.onSound('buzzard', x, y, z));
      } else if (G.kind === 'eichhorn') {
        const m = G.list[0];
        if (!m.flee && Math.hypot(camPos.x - m.x, camPos.z - m.z) < 4 && camPos.y - m.y < 4) {
          m.flee = true; m.pause = 0;
          if (this.onSound) this.onSound('squirrel', m.x, m.y, m.z);
          if (m.s === 'down') m.s = 'up', m.trees[1] = m.trees[0];
          else if (m.s === 'ground') { m.sit = 0; m.i = m.stops.length; }
        }
        m.update(dt, this._env(), elapsed);
      }
      if (G.list.every((m) => m.s === 'gone')) {
        for (const m of G.list) disposeModel(m);
        G.done = true;
        this.coolAny = 60 + Math.random() * 120;
        if (G.kind === 'vogel') this.coolVogel = 200 + Math.random() * 300;
        if (G.kind === 'bussard') this.coolBussard = 400 + Math.random() * 500;
        if (G.kind === 'eichhorn') this.coolHorn = 300 + Math.random() * 400;
      }
    }
    this.small = this.small.filter((G) => !G.done);
  }

  /** dt Echtzeit; hours Szenenzeit; sunAlt; camPos */
  update(dt, elapsed, hours, sunAlt, camPos, paused) {
    // Wer kommt wann? Rehe in der Dämmerung (selten nachts/tags), Fuchs nachts
    const twilight = sunAlt > -12 && sunAlt < 10;
    const night = sunAlt < -6;
    if (!paused) {
      this.coolReh -= dt; this.coolFox -= dt; this.coolAny -= dt;
      // selten, und nie Reh und Fuchs gleichzeitig
      const free = !this.busy && this.coolAny <= 0;
      if (free && this.coolReh <= 0 && Math.random() < dt / 150 * (twilight ? 1 : night ? 0.15 : 0.02)) this.spawn('reh');
      else if (free && this.coolFox <= 0 && Math.random() < dt / 220 * (night ? 1 : twilight ? 0.2 : 0)) this.spawn('fuchs');
      // tagsüber: Finken, Eichhörnchen, Bussard (kaum bei Niederschlag)
      this.coolVogel -= dt; this.coolHorn -= dt; this.coolBussard -= dt;
      const day = sunAlt > 2, dry = 1 - clamp(this.precip * 1.3, 0, 0.95);
      const free2 = !this.busy && this.coolAny <= 0;
      if (free2 && day && this.coolVogel <= 0 && Math.random() < dt / 180 * dry) this.spawn('vogel');
      else if (free2 && day && this.coolHorn <= 0 && Math.random() < dt / 260 * dry) this.spawn('eichhorn');
      else if (free2 && sunAlt > 10 && this.coolBussard <= 0 && Math.random() < dt / 320 * (this.precip > 0.2 ? 0 : 1)) this.spawn('bussard');
    }
    this._updateSmall(dt, elapsed, camPos);

    // Rehe
    const H = this.herd;
    if (H) {
      H.t += dt;
      const close = H.deer.some((a) => Math.hypot(camPos.x - a.x, camPos.z - a.z) < 7 && camPos.y - a.root.position.y < 6);
      if (close && !H.fled) {
        H.fled = true;
        if (this.onSound) this.onSound('bark', H.deer[0].x, H.deer[0].root.position.y, H.deer[0].z);
        const away = this._edge([camPos.x, camPos.z]) || H.start;
        for (const a of H.deer) { a.task = { s: 'flee', to: away }; a.neckGoal = -0.15; a.goTo(away[0], away[1], 6 + Math.random(), 'run'); }
      }
      for (const a of H.deer) {
        const T = a.task;
        T.wait = (T.wait || 0) - dt;
        if (T.wait > 0) { a.update(dt, elapsed); continue; }
        if (T.s === 'enter') {
          if (a.target) { a.update(dt, elapsed); continue; }
          const p = this._reach([a.x, a.z], (x, z) => openness(x, z) > 0.45 && Math.hypot(x, z) > 8);
          if (p) { a.goTo(p[0], p[1], 0.75, 'walk'); T.s = 'walking'; } else T.wait = 1;
        } else if (T.s === 'walking') {
          a.neckGoal = -0.35;
          if (!a.target) { T.s = 'graze'; T.wait = 0; T.left = 8 + Math.random() * 14; }
        } else if (T.s === 'graze') {
          T.left -= dt;
          // äsen, ab und zu sichern (Kopf hoch, umschauen)
          if (!T.next || elapsed > T.next) {
            const r = Math.random();
            if (r < 0.25) { a.neckGoal = -0.25; a.neckLook = (Math.random() - 0.5) * 1.6; T.next = elapsed + 2 + Math.random() * 3; }
            else { a.neckGoal = -2.3; a.neckLook = 0; T.next = elapsed + 3 + Math.random() * 6; }
          }
          if (T.left <= 0) {
            if (H.t > H.stay) { T.s = 'leave'; }
            else {
              const p = this._reach([a.x, a.z], (x, z) => openness(x, z) > 0.4 && Math.hypot(x - a.x, z - a.z) < 6 && Math.hypot(x, z) > 7);
              if (p) { a.neckGoal = -0.6; a.goTo(p[0], p[1], 0.5, 'walk'); T.s = 'walking'; } else T.left = 5;
            }
          }
        } else if (T.s === 'leave') {
          const p = H.exit || (H.exit = this._edge() || H.start);
          a.neckGoal = -0.35; a.neckLook = 0;
          if (this._segOk([a.x, a.z], p)) a.goTo(p[0], p[1], 0.8, 'walk');
          else { const q = this._reach([a.x, a.z], (x, z) => openness(x, z) < 0.25); if (q) a.goTo(q[0], q[1], 0.8, 'walk'); }
          T.s = 'going';
        } else if (T.s === 'going' || T.s === 'flee') {
          if (!a.target) { const q = this._deep([a.x, a.z]); a.goTo(q[0], q[1], T.s === 'flee' ? 4 : 0.8, T.s === 'flee' ? 'run' : 'walk'); T.s = 'deep'; }
        } else if (T.s === 'deep') {
          if (!a.target) T.s = 'gone';
        }
        a.update(dt, elapsed);
      }
      if (H.deer.every((a) => a.task.s === 'gone')) {
        for (const a of H.deer) a.dispose();
        this.animals = this.animals.filter((a) => a.alive);
        this.herd = null; this.coolReh = 240 + Math.random() * 360; this.coolAny = 90 + Math.random() * 120;
      }
    }

    // Fuchs
    const F = this.fox;
    if (F) {
      const T = F.task;
      const close = Math.hypot(camPos.x - F.x, camPos.z - F.z) < 5 && camPos.y - F.root.position.y < 5;
      if (close && T.s !== 'flee') {
        const away = this._edge([camPos.x, camPos.z]) || T.route[T.route.length - 1];
        T.s = 'flee'; F.neckGoal = 0; F.goTo(away[0], away[1], 5.5, 'run');
      }
      if (T.s === 'route') {
        if (T.pause > 0) {
          T.pause -= dt;
          if (T.pounce && T.pause < 1.1 && !F.jump) { F.jump = { t: 0, dur: 0.75, dist: 1.1 }; T.pounce = false; }
        } else if (!F.target) {
          if (T.i >= T.route.length) T.s = 'gone';
          else {
            const p = T.route[T.i++];
            F.neckGoal = -0.15; F.goTo(p[0], p[1], 1.3, 'trot');
            T.arrive = true;
          }
        }
        if (!F.target && T.arrive && T.pause <= 0) {
          T.arrive = false;
          // am Wegpunkt: schnuppern oder (im Schnee) Mäusesprung
          if (this.season === 'winter' && Math.random() < 0.55) { T.pause = 2.6; T.pounce = true; F.neckGoal = -0.5; }
          else { T.pause = 2 + Math.random() * 3; F.neckGoal = -0.9; }
          if (Math.random() < 0.35 && sunAlt < -6 && this.season === 'winter' && this.onSound) this.onSound('fox', F.x, F.root.position.y, F.z);
        }
      } else if (T.s === 'flee' && !F.target) { const q = this._deep([F.x, F.z]); F.goTo(q[0], q[1], 4, 'run'); T.s = 'deep'; }
      else if (T.s === 'deep' && !F.target) T.s = 'gone';
      F.update(dt, elapsed);
      if (T.s === 'gone') { F.dispose(); this.animals = this.animals.filter((a) => a.alive); this.fox = null; this.coolFox = 300 + Math.random() * 420; this.coolAny = 90 + Math.random() * 120; }
    }
  }

  get status() {
    return { klein: this.small.map((G) => `${G.kind}: ${G.list.map((m) => `${m.s} @${m.x.toFixed(1)},${m.y.toFixed(1)},${m.z.toFixed(1)}`).join(' | ')}`), rehe: this.herd ? this.herd.deer.map((a) => `${a.task.s} @${a.x.toFixed(1)},${a.z.toFixed(1)}`) : [], fuchs: this.fox ? `${this.fox.task.s} @${this.fox.x.toFixed(1)},${this.fox.z.toFixed(1)}` : null, log: this.log.slice(-6) };
  }
}
