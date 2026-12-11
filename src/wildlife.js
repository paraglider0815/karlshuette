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

// ---------- Verwaltung: wann wer kommt und was er tut ----------
export class Wildlife {
  constructor(scene, mat) {
    this.scene = scene; this.mat = mat;
    this.animals = []; this.herd = null; this.fox = null;
    this.coolReh = 90; this.coolFox = 150; this.coolAny = 60;
    this.groundAt = () => 0; this.stamp = null; this.season = 'winter';
    this.onSound = null;   // (kind, x, y, z)
    this.log = [];
  }
  setWorld({ groundAt, stamp, season }) {
    for (const a of this.animals) a.dispose();
    this.animals = []; this.herd = null; this.fox = null;
    Object.assign(this, { groundAt, stamp, season });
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
    return false;
  }

  /** dt Echtzeit; hours Szenenzeit; sunAlt; camPos */
  update(dt, elapsed, hours, sunAlt, camPos, paused) {
    // Wer kommt wann? Rehe in der Dämmerung (selten nachts/tags), Fuchs nachts
    const twilight = sunAlt > -12 && sunAlt < 10;
    const night = sunAlt < -6;
    if (!paused) {
      this.coolReh -= dt; this.coolFox -= dt; this.coolAny -= dt;
      // selten, und nie Reh und Fuchs gleichzeitig
      const free = !this.herd && !this.fox && this.coolAny <= 0;
      if (free && this.coolReh <= 0 && Math.random() < dt / 150 * (twilight ? 1 : night ? 0.15 : 0.02)) this.spawn('reh');
      else if (free && this.coolFox <= 0 && Math.random() < dt / 220 * (night ? 1 : twilight ? 0.2 : 0)) this.spawn('fuchs');
    }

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
    return { rehe: this.herd ? this.herd.deer.map((a) => `${a.task.s} @${a.x.toFixed(1)},${a.z.toFixed(1)}`) : [], fuchs: this.fox ? `${this.fox.task.s} @${this.fox.x.toFixed(1)},${this.fox.z.toFixed(1)}` : null, log: this.log.slice(-6) };
  }
}
