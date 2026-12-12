// Zu Fuß durch die Welt, Steuerung wie in Minecraft:
//   W/A/S/D bzw. Pfeiltasten laufen, Maus umsehen (Mauszeiger wird gefangen), Leertaste springen,
//   Shift schleichen, Strg oder doppelt W sprinten, Esc Maus freigeben, F Modus beenden.
// Touch: Joystick links (bis zum Rand = sprinten), rechts wischen zum Umsehen, Knöpfe Springen/Schleichen/✕.
// Beim Start fliegt die Kamera über die Lichtung und sinkt auf Augenhöhe vor der Hütte.
// Kollision mit den Voxelgittern (Gelände, Hütte, Nebengebäude, Stämme), Schnee trägt halb (man sinkt ein).
import * as THREE from 'three';
import { K, clamp, smoothstep, lerp } from 'voxel';

const EYE = 1.62, HEIGHT = 1.8, HALF = 0.3, STEP = 0.55;
const SPEED = { sneak: 1.3, walk: 4.3, sprint: 5.6 };
const GRAV = 24, JUMP = 7.6;
const INTRO_SEC = 9;

export class Walker {
  constructor(camera, canvas) {
    Object.assign(this, { camera, canvas });
    this.active = false; this.intro = -1;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.onGround = false; this.eyeY = 0;
    this.keys = new Set(); this.sprint = false; this.lastW = 0;
    this.dist = 0; this.stepSide = 1; this.bob = 0;
    this.grids = []; this.trunks = []; this.snowTop = null; this.stamp = null; this.bounds = null;
    this.onStep = null;   // (surface) => Klang
    this.onExit = null;
    this.spawn = { x: 1.2, z: 9.5, yaw: 0 };
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._c = new THREE.Vector3();

    document.addEventListener('mousemove', (e) => {
      if (!this.active || this.intro >= 0 || document.pointerLockElement !== this.canvas) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = clamp(this.pitch - e.movementY * 0.0022, -1.55, 1.55);
    });
    canvas.addEventListener('click', () => { if (this.active && document.pointerLockElement !== canvas) this.lock(); });
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'KeyW' && !e.repeat) { const now = performance.now(); if (now - this.lastW < 300) this.sprint = true; this.lastW = now; }
      if (e.code === 'ControlLeft' || e.code === 'ControlRight') this.sprint = true;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyW' || e.code === 'ArrowUp') this.sprint = false;
    });
    window.addEventListener('blur', () => this.keys.clear());
    // Touch (Tablet/Smartphone): Joystick links, Wischen rechts zum Umsehen, Knöpfe für Springen/Schleichen
    this.touch = { move: [0, 0], jump: false, sneak: false, used: false };
    this.coarse = !!window.matchMedia?.('(pointer: coarse)').matches;   // Tablet/Smartphone
    this._buildTouchUi();
  }

  _buildTouchUi() {
    const el = (tag, id, parent, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; parent.appendChild(e); return e; };
    const ui = el('div', 'touchui', document.body);
    const joy = el('div', 'tjoy', ui), knob = el('div', 'tknob', joy);
    const jump = el('button', 'tjump', ui, '⤒'), sneak = el('button', 'tsneak', ui, '⇩'), exit = el('button', 'texit', ui, '✕');
    jump.title = 'Springen'; sneak.title = 'Schleichen'; exit.title = 'Zu Fuß beenden';
    this.touchUi = ui;
    const T = this.touch, R = 60;
    let joyId = null, joyX = 0, joyY = 0, lookId = null, lookX = 0, lookY = 0;
    ui.addEventListener('pointerdown', (e) => {
      if (!this.active || e.target !== ui) return;
      T.used = true; document.body.classList.add('touchwalk');
      try { ui.setPointerCapture(e.pointerId); } catch { /* Zeiger nicht mehr aktiv */ }
      if (e.clientX < window.innerWidth * 0.45 && joyId === null) {
        joyId = e.pointerId; joyX = e.clientX; joyY = e.clientY;
        joy.style.left = `${joyX}px`; joy.style.top = `${joyY}px`; joy.classList.add('on');
        knob.style.transform = 'translate(-50%, -50%)';
      } else if (lookId === null) { lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY; }
      e.preventDefault();
    });
    ui.addEventListener('pointermove', (e) => {
      if (e.pointerId === joyId) {
        let dx = e.clientX - joyX, dy = e.clientY - joyY;
        const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        T.move = [dx / R, -dy / R];
      } else if (e.pointerId === lookId && this.intro < 0) {
        this.yaw -= (e.clientX - lookX) * 0.0055;
        this.pitch = clamp(this.pitch - (e.clientY - lookY) * 0.0055, -1.55, 1.55);
        lookX = e.clientX; lookY = e.clientY;
      }
    });
    const end = (e) => {
      if (e.pointerId === joyId) { joyId = null; T.move = [0, 0]; joy.classList.remove('on'); }
      if (e.pointerId === lookId) lookId = null;
    };
    ui.addEventListener('pointerup', end); ui.addEventListener('pointercancel', end);
    const hold = (b, on, off) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); T.used = true; on(); });
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, (e) => { e.stopPropagation(); off(); });
    };
    hold(jump, () => { T.jump = true; jump.classList.add('on'); }, () => { T.jump = false; jump.classList.remove('on'); });
    sneak.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); T.sneak = !T.sneak; sneak.classList.toggle('on', T.sneak); });
    exit.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.onExit) this.onExit(); });
  }

  lock() { if (!this.coarse) try { this.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* nicht erlaubt */ } }

  /** grids: [{ grid, solid: Set(kinds) }], trunks: [[x, z, r]], snowTop(x, z) -> Höhe oder -Infinity, bounds(x, z) -> erlaubt? */
  setWorld({ grids, trunks, snowTop, stamp, bounds, spawn }) {
    Object.assign(this, { grids, trunks, snowTop, stamp, bounds });
    if (spawn) this.spawn = spawn;
    // Stämme in Zellen (4 m) für schnelle Abfrage
    this.trunkCell = new Map();
    for (const t of trunks) {
      const k = Math.floor(t[0] / 4) * 4096 + Math.floor(t[1] / 4);
      (this.trunkCell.get(k) || this.trunkCell.set(k, []).get(k)).push(t);
    }
  }

  start() {
    this.active = true;
    this.touchUi.classList.add('on');
    if (this.coarse) document.body.classList.add('touchwalk');
    const s = this.spawn;
    this.pos.set(s.x, this.floorAt(s.x, s.z, 60, -60), s.z);
    this.vel.set(0, 0, 0);
    // Anflug: von der aktuellen Kamera hoch über die Lichtung, dann hinunter auf Augenhöhe
    this.from = this.camera.position.clone();
    this.fromQ = this.camera.quaternion.clone();
    this.intro = 0;
    this.camera.rotation.order = 'YXZ';
    this.lock();
  }

  stop() {
    this.active = false; this.intro = -1; this.keys.clear();
    this.touchUi.classList.remove('on'); document.body.classList.remove('touchwalk');
    Object.assign(this.touch, { move: [0, 0], jump: false });
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  // ---------- Kollision ----------
  _solid(x, y, z) {
    for (const { grid: g, solid } of this.grids) {
      const ix = Math.floor((x - g.ox) / g.size), iy = Math.floor((y - g.oy) / g.sy), iz = Math.floor((z - g.oz) / g.size);
      if (ix < 0 || iy < 0 || iz < 0 || ix >= g.nx || iy >= g.ny || iz >= g.nz) continue;
      if (solid.has(g.kind[ix + g.nx * iz + g.sxz * iy])) return true;
    }
    return false;
  }
  /** Spielerquader (Füße bei y) stößt irgendwo an? */
  hits(x, y, z) {
    if (this.bounds && !this.bounds(x, z)) return true;
    for (const { grid: g, solid } of this.grids) {
      const s = g.size;
      const x0 = Math.floor((x - HALF - g.ox) / s), x1 = Math.floor((x + HALF - 1e-4 - g.ox) / s);
      const z0 = Math.floor((z - HALF - g.oz) / s), z1 = Math.floor((z + HALF - 1e-4 - g.oz) / s);
      const y0 = Math.floor((y + 0.02 - g.oy) / g.sy), y1 = Math.floor((y + HEIGHT - g.oy) / g.sy);
      if (x1 < 0 || z1 < 0 || y1 < 0 || x0 >= g.nx || z0 >= g.nz || y0 >= g.ny) continue;
      for (let iy = Math.max(0, y0); iy <= Math.min(g.ny - 1, y1); iy++)
        for (let iz = Math.max(0, z0); iz <= Math.min(g.nz - 1, z1); iz++)
          for (let ix = Math.max(0, x0); ix <= Math.min(g.nx - 1, x1); ix++)
            if (solid.has(g.kind[ix + g.nx * iz + g.sxz * iy])) return true;
    }
    const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this.trunkCell.get((cx + a) * 4096 + cz + b);
      if (L) for (const t of L) if (Math.hypot(x - t[0], z - t[1]) < HALF + t[2] && y < t[3]) return true;
    }
    return false;
  }
  /** höchste begehbare Oberfläche unter dem Fußabdruck zwischen yHigh und yLow (Voxel und Schnee) */
  floorAt(x, z, yHigh, yLow) {
    let best = -Infinity;
    for (const [dx, dz] of [[0, 0], [-HALF + 0.05, -HALF + 0.05], [HALF - 0.05, -HALF + 0.05], [-HALF + 0.05, HALF - 0.05], [HALF - 0.05, HALF - 0.05]]) {
      const px = x + dx, pz = z + dz;
      for (const { grid: g, solid } of this.grids) {
        const ix = Math.floor((px - g.ox) / g.size), iz = Math.floor((pz - g.oz) / g.size);
        if (ix < 0 || iz < 0 || ix >= g.nx || iz >= g.nz) continue;
        const top = Math.min(g.ny - 1, Math.floor((yHigh - g.oy) / g.sy)), bot = Math.max(0, Math.floor((yLow - g.oy) / g.sy));
        for (let iy = top; iy >= bot; iy--)
          if (solid.has(g.kind[ix + g.nx * iz + g.sxz * iy])) { const t = g.oy + (iy + 1) * g.sy; if (t > best) best = t; break; }
      }
      if (this.snowTop) { const s = this.snowTop(px, pz); if (s <= yHigh && s > best) best = s; }
    }
    return best;
  }

  // ---------- Bewegung ----------
  update(dt, elapsed) {
    if (!this.active) return;
    const cam = this.camera;
    if (this.intro >= 0) {
      this.intro += dt;
      const t = Math.min(1, this.intro / INTRO_SEC), e = t * t * (3 - 2 * t);
      const end = this._a.set(this.pos.x, this.pos.y + EYE, this.pos.z);
      const p1 = this._b.set(10, 38, -10), p2 = this._c.set(-4, 9, 18);
      const u = 1 - e;
      cam.position.set(
        u * u * u * this.from.x + 3 * u * u * e * p1.x + 3 * u * e * e * p2.x + e * e * e * end.x,
        u * u * u * this.from.y + 3 * u * u * e * p1.y + 3 * u * e * e * p2.y + e * e * e * end.y,
        u * u * u * this.from.z + 3 * u * u * e * p1.z + 3 * u * e * e * p2.z + e * e * e * end.z);
      // Blick: erst auf die Lichtung, zum Schluss geradeaus zur Hütte
      const look = smoothstep(0.55, 1, t);
      const tx = lerp(-2, this.pos.x - Math.sin(this.spawn.yaw) * 20, look), tz = lerp(2, this.pos.z - Math.cos(this.spawn.yaw) * 20, look);
      const ty = lerp(0, end.y, look);
      cam.lookAt(tx, ty, tz);
      if (t >= 1) {
        this.intro = -1; this.yaw = this.spawn.yaw; this.pitch = 0; this.eyeY = end.y;
        cam.rotation.order = 'YXZ';
      }
      return;
    }

    const k = this.keys;
    const T = this.touch;
    const fwd = clamp((k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + T.move[1], -1, 1);
    const side = clamp((k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) + T.move[0], -1, 1);
    const sneak = k.has('ShiftLeft') || k.has('ShiftRight') || T.sneak;
    const touchSprint = Math.hypot(T.move[0], T.move[1]) > 0.97 && T.move[1] > 0.5;      // Joystick ganz nach vorn = sprinten
    const sp = sneak ? SPEED.sneak : (this.sprint || touchSprint) && fwd > 0 ? SPEED.sprint : SPEED.walk;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let wx = -sy * fwd + cy * side, wz = -cy * fwd - sy * side;
    const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
    const acc = this.onGround ? 18 : 4;
    this.vel.x += (wx * sp - this.vel.x) * Math.min(1, dt * acc);
    this.vel.z += (wz * sp - this.vel.z) * Math.min(1, dt * acc);
    if ((k.has('Space') || T.jump) && this.onGround) { this.vel.y = JUMP; this.onGround = false; }
    this.vel.y -= GRAV * dt;

    const n = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.z, this.vel.y) * dt / 0.1));
    const h = dt / n, p = this.pos;
    const x0 = p.x, z0 = p.z;
    for (let s = 0; s < n; s++) {
      // waagrecht, Achse für Achse; kleine Stufen automatisch hinauf; beim Schleichen nicht über Kanten
      for (const axis of ['x', 'z']) {
        const d = this.vel[axis] * h;
        if (!d) continue;
        const nx = axis === 'x' ? p.x + d : p.x, nz = axis === 'z' ? p.z + d : p.z;
        if (!this.hits(nx, p.y, nz)) {
          if (sneak && this.onGround && this.floorAt(nx, nz, p.y + 0.05, p.y - 0.6) < p.y - 0.55) { this.vel[axis] = 0; continue; }
          p[axis] += d;
        } else if (this.onGround && !this.hits(nx, p.y + STEP, nz)) {
          const f = this.floorAt(nx, nz, p.y + STEP, p.y);
          if (f > p.y && !this.hits(nx, f, nz)) { p[axis] += d; p.y = f; }
          else this.vel[axis] = 0;
        } else this.vel[axis] = 0;
      }
      // senkrecht
      const ny = p.y + this.vel.y * h;
      if (this.vel.y <= 0) {
        const f = this.floorAt(p.x, p.z, p.y + 0.05, ny - 0.02);
        if (f > -Infinity && ny <= f) { p.y = f; this.vel.y = 0; this.onGround = true; }
        else { p.y = ny; this.onGround = false; }
      } else if (this.hits(p.x, ny, p.z)) this.vel.y = 0;
      else { p.y = ny; this.onGround = false; }
    }
    if (p.y < -60) { const s = this.spawn; p.set(s.x, this.floorAt(s.x, s.z, 60, -60), s.z); this.vel.set(0, 0, 0); }

    // Schritte: Fußspuren im Schnee, Geräusch, leichtes Wippen
    const moved = Math.hypot(p.x - x0, p.z - z0);
    if (this.onGround && moved > 0) {
      this.dist += moved;
      this.bob += moved * 2.2;
      if (this.dist > (sneak ? 0.5 : 0.75)) {
        this.dist = 0; this.stepSide = -this.stepSide;
        const ox = cy * 0.14 * this.stepSide, oz = -sy * 0.14 * this.stepSide;
        if (this.stamp) this.stamp(p.x + ox, p.z + oz);
        if (this.onStep) this.onStep(this.snowTop && this.snowTop(p.x, p.z) >= p.y - 0.05 ? 'snow' : 'ground', sneak);
      }
    }
    // Kamera: Augenhöhe (beim Schleichen tiefer), Stufen weich nachgeführt
    const eye = p.y + (sneak ? EYE - 0.3 : EYE);
    this.eyeY = eye > this.eyeY ? this.eyeY + (eye - this.eyeY) * Math.min(1, dt * 14) : eye;
    const bobY = this.onGround ? Math.abs(Math.sin(this.bob)) * 0.045 * Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 4) : 0;
    cam.position.set(p.x, this.eyeY + bobY, p.z);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  get status() {
    return { pos: [this.pos.x, this.pos.y, this.pos.z].map((v) => +v.toFixed(2)), onGround: this.onGround, intro: this.intro, locked: document.pointerLockElement === this.canvas };
  }
}
