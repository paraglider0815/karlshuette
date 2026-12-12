// Nebelmeer bei Inversion: Talnebel unterhalb der Hütte, aus dem die Höhenzüge ragen.
// Zwei große, flache Schichten mit wogender Oberfläche; am Ufer (Gelände knapp unter/über der
// Nebelobergrenze) läuft der Nebel weich aus. Gelände aus EU-DEM als kleine Höhentextur.
import * as THREE from 'three';
import { demAt } from 'geo';

const R = 2300;          // Ausdehnung (bis knapp vor die Sichtweite der Kamera)
const HR = 720;          // bis hierhin gibt es Gelände (Horizont), dahinter nur Nebel
const HN = 96;

export class FogSea {
  constructor(scene) {
    const hm = new Float32Array(HN * HN);
    for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) hm[i + HN * j] = demAt(-HR + (i / (HN - 1)) * 2 * HR, -HR + (j / (HN - 1)) * 2 * HR);
    const tex = new THREE.DataTexture(hm, HN, HN, THREE.RedFormat, THREE.FloatType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.u = {
      uSea: { value: 0 }, uY: { value: -95 }, uT: { value: 0 }, uHM: { value: tex }, uHR: { value: HR },
      uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.6, 0.65, 0.75) },
      uFogCol: { value: new THREE.Color() }, uFogD: { value: 0.001 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.group = new THREE.Group();
    this.top = -95;
    for (let layer = 0; layer < 2; layer++) {
      const geo = new THREE.CircleGeometry(R, 96);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...this.u, uL: { value: layer } },
        transparent: true, depthWrite: false, fog: false,
        vertexShader: `
          uniform float uY, uL; varying vec3 vP;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            w.y = uY - uL * 7.0;
            vP = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `
          uniform float uSea, uT, uL, uHR, uFogD; uniform sampler2D uHM;
          uniform vec3 uLit, uShade, uFogCol, uSunDir; varying vec3 vP;
          float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
          float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * vn(p); p = p * 2.07 + 13.1; a *= 0.5; } return s; }
          void main() {
            vec2 drift = vec2(uT * 0.9, uT * 0.35);                 // träge wogend (m)
            float f = fbm((vP.xz + drift) * 0.011 + uL * 5.3);
            float g = fbm((vP.xz - drift * 0.6) * 0.045 + uL * 2.1);
            float dens = smoothstep(0.25, 0.6, f * 0.7 + g * 0.3 + uL * 0.2);
            // Ufer: wo das Gelände bis an die Nebelobergrenze reicht, wird der Nebel dünn
            float thick = 1e3;
            if (max(abs(vP.x), abs(vP.z)) < uHR) thick = vP.y + uL * 7.0 - texture2D(uHM, (vP.xz + uHR) / (2.0 * uHR)).r;
            float shore = smoothstep(2.0, 30.0, thick);
            float a = uSea * dens * shore * (uL > 0.5 ? 0.9 : 0.75);
            // Licht: Kuppen der Nebelwogen hell, Mulden dazwischen im Schatten
            float lit = clamp(0.5 + 1.3 * (g - 0.45) + 0.9 * (f - 0.5), 0.0, 1.0) * smoothstep(-0.05, 0.25, uSunDir.y + 0.1);
            vec3 col = mix(uShade, uLit, lit);
            // Gegenlicht: zur Sonne hin leuchtet der Nebel auf
            vec3 vd = normalize(vP - cameraPosition);
            col += uLit * 0.3 * pow(max(dot(vd, uSunDir), 0.0), 6.0) * smoothstep(-0.05, 0.1, uSunDir.y);
            float d = length(vP.xz - cameraPosition.xz);
            col = mix(col, uFogCol, clamp(1.0 - exp(-uFogD * uFogD * d * d), 0.0, 1.0) * 0.85);
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.renderOrder = 2 - layer;
      this.group.add(m);
    }
    this.group.visible = false;
    scene.add(this.group);
    this.seed = Math.random();
  }

  /** amount 0..1 (Nebelmeer), lit/shade: Farben, fogCol/fogD: Dunst wie die Szene */
  update(dt, amount, { lit, shade, fogCol, fogD, sunDir }) {
    // jedes neue Nebelmeer liegt etwas anders hoch (ca. 770–825 m ü. NN; Hütte 894 m)
    if (amount < 0.01) { if (this.group.visible) this.top = -125 + Math.random() * 55; this.group.visible = false; return; }
    this.group.visible = true;
    this.u.uSea.value = Math.min(1, amount);
    this.u.uY.value = this.top + 6 * Math.sin(this.u.uT.value * 0.004);
    this.u.uT.value += dt;
    this.u.uLit.value.copy(lit); this.u.uShade.value.copy(shade);
    this.u.uFogCol.value.copy(fogCol); this.u.uFogD.value = fogD;
    this.u.uSunDir.value.copy(sunDir);
  }
}
