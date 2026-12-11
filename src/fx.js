// Partikeleffekte: Kaminrauch, Lagerfeuer + Funken, Schneefall, Glühwürmchen.
import * as THREE from 'three';
import { rng } from 'voxel';

const dummy = new THREE.Object3D();

export class Smoke {
  constructor(scene, origin, max = 90) {
    this.origin = new THREE.Vector3(...origin);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshLambertMaterial({ color: 0xd4d6d8, transparent: true, opacity: 0.5, depthWrite: false }), max);
    this.mesh.frustumCulled = false;
    this.p = Array.from({ length: max }, () => ({ alive: false }));
    this.acc = 0; this.R = rng(5);
    scene.add(this.mesh);
  }
  /** opts (optional, für das Lagerfeuer): rise (Steiggeschwindigkeit), grow (Aufquellen), drift (Windverwehung),
   *  color (THREE.Color je neuem Partikel), opacity */
  update(dt, rate, wind, opts = null) {
    const o = opts || {};
    if (o.opacity !== undefined) this.mesh.material.opacity += (o.opacity - this.mesh.material.opacity) * Math.min(1, dt * 2);
    this.acc += dt * rate;
    while (this.acc > 1) {
      this.acc -= 1;
      const q = this.p.find((o) => !o.alive);
      if (!q) break;
      Object.assign(q, {
        alive: true, age: 0, life: 6 + this.R() * 4,
        x: this.origin.x + (this.R() - 0.5) * 0.15, y: this.origin.y, z: this.origin.z + (this.R() - 0.5) * 0.15,
        vy: (0.55 + this.R() * 0.3) * (o.rise ?? 1), s0: (0.12 + this.R() * 0.08) * (o.size ?? 1), rot: this.R() * 3,
        grow: o.grow ?? 0.9, drift: o.drift ?? 1, col: o.color ? (q.col || new THREE.Color()).copy(o.color) : null,
      });
    }
    let n = 0;
    for (const q of this.p) {
      if (!q.alive) continue;
      q.age += dt;
      if (q.age > q.life) { q.alive = false; continue; }
      const t = q.age / q.life;
      q.y += q.vy * dt * (1 - t * 0.6);
      q.x += wind.x * dt * (0.3 + t) * q.drift; q.z += wind.z * dt * (0.3 + t) * q.drift;
      const s = q.s0 + t * q.grow * (t < 0.8 ? 1 : (1 - t) * 5);
      dummy.position.set(q.x, q.y, q.z);
      dummy.rotation.set(0, q.rot + t, 0);
      dummy.scale.setScalar(Math.max(0.01, s));
      dummy.updateMatrix();
      if (q.col) this.mesh.setColorAt(n, q.col);
      this.mesh.setMatrixAt(n++, dummy.matrix);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Fire {
  constructor(scene, origin, max = 110) {
    this.origin = new THREE.Vector3(...origin);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), max);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color());
    this.p = Array.from({ length: max }, () => ({ alive: false }));
    this.light = new THREE.PointLight(0xff7a2a, 0, 14, 1.6);
    this.light.position.copy(this.origin).add(new THREE.Vector3(0, 0.6, 0));
    scene.add(this.light);
    this.R = rng(9); this.acc = 0; this.level = 0;
    this.smoke = new Smoke(scene, [this.origin.x, this.origin.y + 0.9, this.origin.z], 40);
    this.smoke.mesh.material = this.smoke.mesh.material.clone();
    this.smoke.mesh.material.color.setHex(0xffffff);
    this.smoke.mesh.setColorAt(0, new THREE.Color(0x9a9a9a));
    this.smokeCol = new THREE.Color();
    scene.add(this.mesh);
    this.c = new THREE.Color();
    // Glutbett: glimmende Stücke in der Asche
    const NE = 34;
    this.embers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), NE);
    this.embers.frustumCulled = false;
    this.emb = Array.from({ length: NE }, (_, i) => {
      const a = this.R() * Math.PI * 2, r = Math.sqrt(this.R()) * 0.5, sz = 0.08 + this.R() * 0.08;
      dummy.position.set(this.origin.x + Math.cos(a) * r, this.origin.y + 0.2 + sz * 0.35 + this.R() * 0.04, this.origin.z + Math.sin(a) * r);   // auf den Scheiten/der Asche
      dummy.rotation.set(0, this.R() * Math.PI, 0); dummy.scale.set(sz * 1.6, sz, sz); dummy.updateMatrix();
      this.embers.setMatrixAt(i, dummy.matrix);
      this.embers.setColorAt(i, new THREE.Color(0, 0, 0));
      return { ph: this.R() * 10, sp: 0.6 + this.R() * 1.4, r };
    });
    scene.add(this.embers);
    this.flame = 0; this.ember = 0;
  }
  /** life: { flame 0..1 (Flammengröße), ember 0..1 (Glut), smoke (Zusatzrauch, z. B. beim Anzünden) } */
  update(dt, life, elapsed, wind) {
    if (typeof life === 'boolean') life = { flame: life ? 1 : 0, ember: life ? 0.6 : 0, smoke: 0 };
    this.flame += (life.flame - this.flame) * Math.min(1, dt * 0.8);
    this.ember += (life.ember - this.ember) * Math.min(1, dt * 0.5);
    const lv = this.flame, em = this.ember;
    // Nachlegen: ab und zu flackert das volle Feuer kurz auf
    if (lv > 0.8 && this.R() < dt * 0.04) this.flare = 1;
    this.flare = (this.flare || 0) * Math.exp(-dt * 0.5);
    const big = lv * (1 + 0.35 * this.flare);
    this.level = Math.min(1.2, big + em * 0.12);
    this.acc += dt * 70 * Math.min(1.3, big * 1.1);
    while (this.acc > 1) {
      this.acc -= 1;
      const q = this.p.find((o) => !o.alive);
      if (!q) break;
      const spark = this.R() < 0.06 + 0.1 * big;                 // kleines Feuer: kaum Funken
      const k = 0.4 + 0.65 * Math.min(1.3, big);                 // Größe/Höhe der Flammen
      const a = this.R() * Math.PI * 2, r = this.R() * 0.32 * (0.35 + 0.65 * Math.min(1, big));
      Object.assign(q, {
        alive: true, age: 0, spark, life: spark ? 1.4 + this.R() : (0.5 + this.R() * 0.6) * (0.6 + 0.4 * k),
        x: this.origin.x + Math.cos(a) * r, y: this.origin.y + 0.18, z: this.origin.z + Math.sin(a) * r,
        vx: (this.R() - 0.5) * (spark ? 0.8 : 0.15), vy: spark ? 1.6 + this.R() * 1.5 : (0.9 + this.R() * 0.8) * k, vz: (this.R() - 0.5) * (spark ? 0.8 : 0.15),
        s: spark ? 0.035 : (0.1 + this.R() * 0.12) * k,
      });
    }
    let n = 0;
    for (const q of this.p) {
      if (!q.alive) continue;
      q.age += dt;
      if (q.age > q.life) { q.alive = false; continue; }
      const t = q.age / q.life;
      q.x += (q.vx + wind.x * 0.3) * dt; q.y += q.vy * dt; q.z += (q.vz + wind.z * 0.3) * dt;
      if (!q.spark) { q.x += (this.origin.x - q.x) * dt * 1.5; q.z += (this.origin.z - q.z) * dt * 1.5; }
      dummy.position.set(q.x, q.y, q.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(q.spark ? q.s : q.s * (1 - t * 0.7));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(n, dummy.matrix);
      if (q.spark) this.c.setRGB(3, 1.6, 0.5);
      else if (t < 0.3) this.c.setRGB(3.2, 2.6, 1.0);
      else if (t < 0.65) this.c.setRGB(2.8, 1.1, 0.25);
      else this.c.setRGB(1.3, 0.25, 0.08);
      this.mesh.setColorAt(n, this.c);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    // Glut: pulsierendes Rot-Orange, heller unter den Flammen
    const glow = Math.max(em, lv * 0.7);
    this.embers.visible = glow > 0.01;
    this.emb.forEach((e, i) => {
      const p = 0.55 + 0.45 * Math.sin(elapsed * e.sp + e.ph) * Math.sin(elapsed * e.sp * 0.37 + e.ph * 2);
      const g = glow * p * (1 - e.r * (1 - em) * 1.2);                           // verlöschende Glut zuerst am Rand
      this.c.setRGB(Math.max(0.05, g * 2.4), Math.max(0.02, g * g * 0.55), g * g * 0.06);
      this.embers.setColorAt(i, this.c);
    });
    if (this.embers.instanceColor) this.embers.instanceColor.needsUpdate = true;
    const flick = 0.75 + 0.15 * Math.sin(elapsed * 13) + 0.1 * Math.sin(elapsed * 31 + 1.3);
    this.light.intensity = 16 * big * flick + 2.6 * em * (0.85 + 0.15 * Math.sin(elapsed * 1.7));
    this.light.color.setRGB(1, 0.48 - 0.2 * (1 - Math.min(1, lv * 2)) * em, 0.16);     // Glut tiefer rot
    // Rauch passend zum Feuer: beim Anzünden dicker, heller Qualm, der schwer und tief abzieht;
    // lodernd wenig, dünner, bläulicher Rauch, der schnell und hoch steigt; Glut: dünne, langsame Fäden
    const heavy = Math.min(1, (life.smoke || 0) / 5);
    const hot = Math.min(1, big);
    const g = 0.5 + 0.3 * heavy - 0.08 * hot + 0.08 * em * (1 - hot);
    this.smokeCol.setRGB(g, g, g + 0.05 * hot);
    this.smoke.update(dt, 2.2 * lv + (life.smoke || 0) + em * 0.9, wind, {
      rise: 0.35 + 1.1 * hot - 0.1 * heavy, grow: 0.35 + 0.55 * hot + 1.0 * heavy, drift: 1 + 0.8 * heavy - 0.4 * hot,
      size: 0.6 + 0.5 * heavy + 0.3 * hot, color: this.smokeCol, opacity: 0.28 + 0.24 * heavy + 0.08 * hot,
    });
  }
}

// Gemeinsame Shader-Bausteine: Bodenhöhe aus einer Höhenkarte, Wind-Versatz, Wirbel
const HM_GLSL = `uniform sampler2D uHM; uniform vec2 uHMo; uniform float uHMs;
  float groundAt(vec2 xz){ return texture2D(uHM, clamp((xz - uHMo) / uHMs, 0.0, 1.0)).r; }`;
function hmUniforms() { return { uHM: { value: null }, uHMo: { value: new THREE.Vector2(-90, -90) }, uHMs: { value: 180 } }; }

/**
 * Schneeflocken (auch Schneefegen am Boden): fallen über dem echten Gelände (Höhenkarte), treiben mit dem
 * aufsummierten Wind, wirbeln je nach Windstärke, verschwinden am Boden und starten oben neu.
 */
export class Flakes {
  constructor(scene, { count = 30000, H = 30, R = 36, size = 55, alpha = 0.85, fall = 1, seed = 12 } = {}) {
    const rr0 = rng(seed);
    const pos = new Float32Array(count * 3), rr = new Float32Array(count);
    for (let i = 0; i < count; i++) { pos.set([(rr0() - 0.5) * 2 * R, rr0() * H, (rr0() - 0.5) * 2 * R], i * 3); rr[i] = rr0(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
    this.off = new THREE.Vector2(); this.fallT = 0; this.mul = 1;
    this.u = { uT: { value: 0 }, uFt: { value: 0 }, uC: { value: new THREE.Vector3() }, uL: { value: 1 }, uD: { value: 1 },
      uPR: { value: Math.min(2, window.devicePixelRatio) }, uOff: { value: new THREE.Vector2() }, uTurb: { value: 0.5 },
      uH: { value: H }, uR: { value: R }, uSz: { value: size }, uA: { value: alpha }, ...hmUniforms() };
    this.fall = fall;
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aR; uniform float uT, uFt, uD, uPR, uTurb, uH, uR, uSz; uniform vec3 uC; uniform vec2 uOff; varying float vA;
        ${HM_GLSL}
        void main(){
          if (aR > uD) { gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return; }
          float y = mod(position.y - uFt * (0.75 + aR * 0.6), uH);
          vec2 xz = position.xz + uOff * (0.75 + aR * 0.5)
            + vec2(sin(uT * 0.8 + aR * 40.0), cos(uT * 0.6 + aR * 23.0)) * (0.4 + 0.5 * uTurb)
            + vec2(sin(uT * 2.7 + aR * 91.0 + y * 0.7), cos(uT * 2.2 + aR * 57.0 - y * 0.5)) * uTurb * 0.7;
          xz = mod(xz - uC.xz + uR, 2.0 * uR) - uR + uC.xz;
          vec3 p = vec3(xz.x, groundAt(xz) + y + 0.05, xz.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uSz / -mv.z, 1.0, 4.5) * uPR;
          vA = clamp(1.0 - (-mv.z - uR * 1.1) / (uR * 0.8), 0.0, 1.0) * smoothstep(0.0, 0.4, y) * smoothstep(uH, uH * 0.8, y);
        }`,
      fragmentShader: `uniform float uL, uA; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.92,0.95,1.0) * uL, uA * vA); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  setHeightmap(tex, origin, size) { this.u.uHM.value = tex; this.u.uHMo.value.set(origin[0], origin[1]); this.u.uHMs.value = size; }
  update(dt, elapsed, center, light, density, wind, { offMul = 1, fallMul = 1 } = {}) {
    const sp = Math.hypot(wind.x, wind.z);
    this.off.x += wind.x * dt * offMul; this.off.y += wind.z * dt * offMul;
    this.off.x %= 4000; this.off.y %= 4000;
    this.fallT += dt * this.fall * fallMul * (1 + 0.04 * sp);
    const u = this.u;
    u.uT.value = elapsed; u.uFt.value = this.fallT; u.uC.value.copy(center); u.uL.value = light; u.uD.value = density;
    u.uOff.value.copy(this.off); u.uTurb.value = Math.min(2.5, 0.2 + sp * 0.12);
    this.points.visible = density > 0.001 && !!u.uHM.value;
  }
}

/** Regen: kurze Schlieren in Fallrichtung (Wind + 9 m/s nach unten). */
export class Rain {
  constructor(scene, count = 7000, R = 30, H = 22) {
    const r0 = rng(77);
    const pos = new Float32Array(count * 6), rr = new Float32Array(count * 2), end = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = (r0() - 0.5) * 2 * R, y = r0() * H, z = (r0() - 0.5) * 2 * R, r = r0();
      pos.set([x, y, z, x, y, z], i * 6); rr[i * 2] = rr[i * 2 + 1] = r; end[i * 2] = 0; end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
    g.setAttribute('aE', new THREE.BufferAttribute(end, 1));
    this.off = new THREE.Vector2(); this.fallT = 0;
    this.u = { uFt: { value: 0 }, uC: { value: new THREE.Vector3() }, uL: { value: 1 }, uD: { value: 0 }, uOff: { value: new THREE.Vector2() },
      uW: { value: new THREE.Vector2() }, uH: { value: H }, uR: { value: R }, ...hmUniforms() };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aR, aE; uniform float uFt, uD, uH, uR; uniform vec3 uC; uniform vec2 uOff, uW; varying float vA;
        ${HM_GLSL}
        void main(){
          if (aR > uD) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
          float y = mod(position.y - uFt * (0.85 + aR * 0.3), uH);
          vec2 xz = position.xz + uOff;
          xz = mod(xz - uC.xz + uR, 2.0 * uR) - uR + uC.xz;
          vec3 p = vec3(xz.x, groundAt(xz) + y, xz.y);
          p -= vec3(uW.x, -9.0, uW.y) * 0.045 * aE;          // Schlierenlänge
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vA = clamp(1.0 - (-mv.z - 20.0) / 15.0, 0.0, 1.0) * (1.0 - 0.6 * aE);
        }`,
      fragmentShader: `uniform float uL; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.72,0.78,0.86) * uL, 0.42 * vA); }`,
    });
    this.lines = new THREE.LineSegments(g, m);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
  }
  setHeightmap(tex, origin, size) { this.u.uHM.value = tex; this.u.uHMo.value.set(origin[0], origin[1]); this.u.uHMs.value = size; }
  update(dt, center, light, density, wind) {
    this.off.x += wind.x * dt; this.off.y += wind.z * dt; this.off.x %= 4000; this.off.y %= 4000;
    this.fallT += dt * 9;
    const u = this.u;
    u.uFt.value = this.fallT; u.uC.value.copy(center); u.uL.value = light; u.uD.value = density;
    u.uOff.value.copy(this.off); u.uW.value.set(wind.x, wind.z);
    this.lines.visible = density > 0.001 && !!u.uHM.value;
  }
}

/** Schnee stäubt bei Böen von den Fichten: 8 Wolken zu je 90 Flocken. */
export class TreePuffs {
  constructor(scene) {
    const SL = 8, N = 90, r0 = rng(5);
    const pos = new Float32Array(SL * N * 3), slot = new Float32Array(SL * N), rr = new Float32Array(SL * N);
    for (let s = 0; s < SL; s++) for (let i = 0; i < N; i++) {
      const k = s * N + i, a = r0() * Math.PI * 2, r = Math.sqrt(r0());
      pos.set([Math.cos(a) * r, (r0() - 0.5) * 1.6, Math.sin(a) * r], k * 3); slot[k] = s; rr[k] = r0();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(slot, 1));
    g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
    this.spawn = Array.from({ length: SL }, () => new THREE.Vector4(0, -999, 0, -99));
    this.u = { uT: { value: 0 }, uSp: { value: this.spawn }, uW: { value: new THREE.Vector2() }, uL: { value: 1 }, uPR: { value: Math.min(2, window.devicePixelRatio) } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aS, aR; uniform float uT, uPR; uniform vec4 uSp[8]; uniform vec2 uW; varying float vA;
        void main(){
          vec4 sp = uSp[int(aS + 0.5)];
          float age = uT - sp.w;
          if (age < 0.0 || age > 5.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return; }
          vec3 p = sp.xyz + position * (0.6 + 2.2 * sqrt(age)) + vec3(uW.x, 0.0, uW.y) * age * 0.35;
          p.y -= age * age * (0.25 + aR * 0.35) + age * 0.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(70.0 / -mv.z, 1.0, 8.0) * uPR;
          vA = (1.0 - age / 5.0) * smoothstep(0.0, 0.15, age);
        }`,
      fragmentShader: `uniform float uL; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.93,0.96,1.0) * uL, 0.75 * vA); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.next = 0;
  }
  /** Neue Staubwolke an einer Baumkrone (x, y, z) */
  puff(t, x, y, z) { const s = this.spawn[this.next]; s.set(x, y, z, t); this.next = (this.next + 1) % this.spawn.length; }
  update(elapsed, light, wind) { this.u.uT.value = elapsed; this.u.uL.value = light; this.u.uW.value.set(wind.x, wind.z); }
}

export class Fireflies {
  constructor(scene, count = 160) {
    const R = rng(21);
    const pos = new Float32Array(count * 3), rr = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = (R() - 0.5) * 50;   // entlang des Bächleins am Böschungsfuß
      pos.set([x, 0.3 + R() * 1.6, -5.8 - x * 0.03 + (R() - 0.5) * 7], i * 3);
      rr[i] = R();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
    this.u = { uT: { value: 0 }, uI: { value: 0 }, uPR: { value: Math.min(2, window.devicePixelRatio) } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aR; uniform float uT, uPR; varying float vA;
        void main(){ vec3 p = position + vec3(sin(uT*0.5+aR*30.0), sin(uT*0.7+aR*11.0)*0.4, cos(uT*0.4+aR*17.0)) * 0.8;
          vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
          vA = pow(max(0.0, sin(uT * (0.8 + aR) + aR * 50.0)), 6.0);
          gl_PointSize = clamp(40.0 / -mv.z, 1.5, 5.0) * uPR; }`,
      fragmentShader: `uniform float uI; varying float vA; void main(){ gl_FragColor = vec4(vec3(1.0,1.0,0.45) * vA * uI * 2.0, 1.0); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  update(elapsed, intensity) { this.u.uT.value = elapsed; this.u.uI.value = intensity; this.points.visible = intensity > 0.01; }
}
