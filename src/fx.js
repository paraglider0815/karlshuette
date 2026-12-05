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
  update(dt, rate, wind) {
    this.acc += dt * rate;
    while (this.acc > 1) {
      this.acc -= 1;
      const q = this.p.find((o) => !o.alive);
      if (!q) break;
      Object.assign(q, {
        alive: true, age: 0, life: 6 + this.R() * 4,
        x: this.origin.x + (this.R() - 0.5) * 0.15, y: this.origin.y, z: this.origin.z + (this.R() - 0.5) * 0.15,
        vy: 0.55 + this.R() * 0.3, s0: 0.12 + this.R() * 0.08, rot: this.R() * 3,
      });
    }
    let n = 0;
    for (const q of this.p) {
      if (!q.alive) continue;
      q.age += dt;
      if (q.age > q.life) { q.alive = false; continue; }
      const t = q.age / q.life;
      q.y += q.vy * dt * (1 - t * 0.6);
      q.x += wind.x * dt * (0.3 + t); q.z += wind.z * dt * (0.3 + t);
      const s = q.s0 + t * 0.9 * (t < 0.8 ? 1 : (1 - t) * 5);
      dummy.position.set(q.x, q.y, q.z);
      dummy.rotation.set(0, q.rot + t, 0);
      dummy.scale.setScalar(Math.max(0.01, s));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(n++, dummy.matrix);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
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
    this.smoke.mesh.material.color.setHex(0x9a9a9a);
    scene.add(this.mesh);
    this.c = new THREE.Color();
  }
  update(dt, on, elapsed, wind) {
    this.level += ((on ? 1 : 0) - this.level) * Math.min(1, dt * 0.8);
    const lv = this.level;
    this.acc += dt * 70 * lv;
    while (this.acc > 1) {
      this.acc -= 1;
      const q = this.p.find((o) => !o.alive);
      if (!q) break;
      const spark = this.R() < 0.12;
      const a = this.R() * Math.PI * 2, r = this.R() * 0.32;
      Object.assign(q, {
        alive: true, age: 0, spark, life: spark ? 1.4 + this.R() : 0.5 + this.R() * 0.6,
        x: this.origin.x + Math.cos(a) * r, y: this.origin.y, z: this.origin.z + Math.sin(a) * r,
        vx: (this.R() - 0.5) * (spark ? 0.8 : 0.15), vy: spark ? 1.6 + this.R() * 1.5 : 0.9 + this.R() * 0.8, vz: (this.R() - 0.5) * (spark ? 0.8 : 0.15),
        s: spark ? 0.035 : 0.1 + this.R() * 0.12,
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
    const flick = 0.75 + 0.15 * Math.sin(elapsed * 13) + 0.1 * Math.sin(elapsed * 31 + 1.3);
    this.light.intensity = 16 * lv * flick;
    this.smoke.update(dt, 4 * lv, wind);
  }
}

export class Snowfall {
  constructor(scene, count = 9000) {
    const R = rng(12);
    const pos = new Float32Array(count * 3), rr = new Float32Array(count);
    for (let i = 0; i < count; i++) { pos.set([(R() - 0.5) * 70, R() * 34, (R() - 0.5) * 70], i * 3); rr[i] = R(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
    this.u = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uL: { value: 1 }, uD: { value: 1 }, uPR: { value: Math.min(2, window.devicePixelRatio) }, uW: { value: new THREE.Vector2() } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute float aR; uniform float uT, uD, uPR; uniform vec3 uC; uniform vec2 uW; varying float vA;
        void main(){
          vec3 p = position;
          if (aR > uD) { gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return; }
          float sp = 0.9 + aR * 0.7;
          p.y = mod(p.y - uT * sp, 34.0) - 6.0 + uC.y;
          p.x += sin(uT * 0.8 + aR * 40.0) * 0.6 + uW.x * uT;
          p.z += cos(uT * 0.6 + aR * 23.0) * 0.6 + uW.y * uT;
          p.xz = mod(p.xz - uC.xz + 35.0, 70.0) - 35.0 + uC.xz;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(55.0 / -mv.z, 1.0, 7.0) * uPR;
          vA = clamp(1.0 - (-mv.z - 40.0) / 30.0, 0.0, 1.0);
        }`,
      fragmentShader: `uniform float uL; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.92,0.95,1.0) * uL, 0.85 * vA); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  update(elapsed, center, light, density, wind) {
    this.u.uT.value = elapsed; this.u.uC.value.copy(center); this.u.uL.value = light; this.u.uD.value = density;
    this.u.uW.value.set(wind.x * 0.6, wind.z * 0.6);
    this.points.visible = density > 0.001;
  }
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
