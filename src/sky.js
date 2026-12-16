// Himmel, Sonne/Mond (echter Sonnenstand für 48,44° N / 8,27° O), Sterne, Wolken, Lichtstimmung.
import * as THREE from 'three';
import { rng, clamp, lerp, smoothstep } from 'voxel';
import { realDirToScene } from 'geo';

const LAT = 48.4366 * Math.PI / 180;
// Wahrer Mittag in Uhrzeit: Längenkorrektur (15° − 8,27° = 27 min) plus Zeitgleichung
// (Mitte Januar +9 min, Mitte Juli +6 min, d. h. die Sonne ist spät); im Juli gilt Sommerzeit (MESZ, +1 h).
// Ergebnis: Januar 12:36 MEZ, Juli 13:33 MESZ; Auf-/Untergang (−0,83°) Januar 8:10/17:01, Juli 5:39/21:26.
const NOON = { winter: 12 + (15 - 8.271) / 15 + 9.2 / 60, summer: 13 + (15 - 8.271) / 15 + 6.0 / 60 };

function dirFrom(hourAngle, decl) {
  const sinAlt = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(hourAngle);
  const alt = Math.asin(clamp(sinAlt, -1, 1));
  const cosAz = (Math.sin(decl) - sinAlt * Math.sin(LAT)) / (Math.cos(alt) * Math.cos(LAT) + 1e-9);
  let az = Math.acos(clamp(cosAz, -1, 1));
  if (Math.sin(hourAngle) > 0) az = Math.PI * 2 - az;
  // real: Ost/Süd -> Szene (die Szene ist um die Hütte gedreht, Türseite zeigt nach NNO)
  const [sx, sz] = realDirToScene(Math.sin(az) * Math.cos(alt), -Math.cos(az) * Math.cos(alt));
  return { dir: new THREE.Vector3(sx, Math.sin(alt), sz), alt: alt * 180 / Math.PI };
}

// ---------- Mond: Alter im synodischen Monat ----------
export const SYNODIC = 29.530589;
const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14);           // bekannter Neumond (6.1.2000, 18:14 UTC)
/** Mondalter in Tagen (0 = Neumond, 14,8 = Vollmond) zum echten Zeitpunkt */
export function moonAgeAt(ms = Date.now()) {
  const a = ((ms - NEW_MOON_REF) / 86400000) % SYNODIC;
  return a < 0 ? a + SYNODIC : a;
}
/** beleuchteter Anteil der Scheibe 0..1 */
export const moonLit = (age) => (1 - Math.cos(age / SYNODIC * Math.PI * 2)) / 2;
const PHASES = [['🌑', 'Neumond'], ['🌒', 'zunehmende Sichel'], ['🌓', 'zunehmender Halbmond'], ['🌔', 'zunehmender Mond'],
  ['🌕', 'Vollmond'], ['🌖', 'abnehmender Mond'], ['🌗', 'abnehmender Halbmond'], ['🌘', 'abnehmende Sichel']];
export function moonPhaseName(age) { const [s, n] = PHASES[Math.round(age / SYNODIC * 8) % 8]; return { sym: s, name: n }; }

const EPS = 23.44 * Math.PI / 180;
export function celestial(hours, season, moonAge = 14.77) {
  const decl = (season === 'winter' ? -20.6 : 21.8) * Math.PI / 180;
  const H = (hours - NOON[season === 'winter' ? 'winter' : 'summer']) * 15 * Math.PI / 180;
  const sun = dirFrom(H, decl);
  // Mond: um die Elongation E hinter der Sonne (geht je Tag ~50 min später auf), auf der Ekliptik (Bahnneigung vernachlässigt)
  const E = moonAge / SYNODIC * Math.PI * 2;
  const s0 = Math.asin(clamp(Math.sin(decl) / Math.sin(EPS), -1, 1));
  const lamSun = season === 'winter' ? s0 : Math.PI - s0;      // Mitte Januar ~298°, Mitte Juli ~111°
  const moon = dirFrom(H - E, Math.asin(Math.sin(EPS) * Math.sin(lamSun + E)));
  moon.age = moonAge; moon.lit = moonLit(moonAge);
  return { sun, moon };
}

// Farb-Keyframes nach Sonnenhöhe (Grad)
const KEYS = [
  { a: -90, zen: 0x02040c, hor: 0x070c1c, hemi: 0x34467c, hemiI: 0.62, stars: 1 },
  { a: -16, zen: 0x03060f, hor: 0x0b1428, hemi: 0x34467c, hemiI: 0.62, stars: 1 },
  { a: -10, zen: 0x0b1432, hor: 0x1f2a52, hemi: 0x384a80, hemiI: 0.6, stars: 0.75 },
  { a: -4.5, zen: 0x1c2a58, hor: 0x8c5b6c, hemi: 0x45507a, hemiI: 0.55, stars: 0.2 },
  { a: 0, zen: 0x33508c, hor: 0xf08a52, hemi: 0x7a7f9a, hemiI: 0.75, stars: 0 },
  { a: 5, zen: 0x3e69aa, hor: 0xf4b27c, hemi: 0x9fb0cc, hemiI: 0.95, stars: 0 },
  { a: 12, zen: 0x3a72c4, hor: 0xc6dbef, hemi: 0xb4c8e4, hemiI: 1.1, stars: 0 },
  { a: 35, zen: 0x2d68cc, hor: 0xbcd6f0, hemi: 0xbad0ec, hemiI: 1.2, stars: 0 },
  { a: 90, zen: 0x2d68cc, hor: 0xbcd6f0, hemi: 0xbad0ec, hemiI: 1.2, stars: 0 },
];
const tmpA = new THREE.Color(), tmpB = new THREE.Color();
function lerpHex(out, a, b, t) { tmpA.setHex(a); tmpB.setHex(b); return out.copy(tmpA).lerp(tmpB, t); }

export function atmosphere(sunAlt) {
  let i = 0;
  while (i < KEYS.length - 2 && sunAlt > KEYS[i + 1].a) i++;
  const A = KEYS[i], B = KEYS[i + 1];
  const t = clamp((sunAlt - A.a) / (B.a - A.a), 0, 1);
  const zen = lerpHex(new THREE.Color(), A.zen, B.zen, t);
  const hor = lerpHex(new THREE.Color(), A.hor, B.hor, t);
  const hemi = lerpHex(new THREE.Color(), A.hemi, B.hemi, t);
  const sunCol = new THREE.Color();
  if (sunAlt < 2) sunCol.setHex(0xff7a3a);
  else if (sunAlt < 10) lerpHex(sunCol, 0xff9450, 0xffcf9a, (sunAlt - 2) / 8);
  else lerpHex(sunCol, 0xffcf9a, 0xfff2e2, clamp((sunAlt - 10) / 20, 0, 1));
  return { zen, hor, hemi, hemiI: lerp(A.hemiI, B.hemiI, t), stars: lerp(A.stars, B.stars, t), sunCol };
}

export class Sky {
  constructor(scene) {
    this.uniforms = {
      uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uSunCol: { value: new THREE.Color() }, uSunVis: { value: 1 }, uMoonVis: { value: 0 }, uMoonLit: { value: 1 }, uGlow: { value: 1 },
      uOver: { value: 0 }, uDark: { value: 0 }, uFlash: { value: 0 },
    };
    this.weather = { cloud: 0, dark: 0, fog: 0, flash: 0 };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
      fragmentShader: `
        varying vec3 vDir;
        uniform vec3 uZen, uHor, uSunDir, uMoonDir, uSunCol; uniform float uSunVis, uMoonVis, uMoonLit, uGlow, uOver, uDark, uFlash;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          vec3 d = normalize(vDir);
          float t = pow(clamp(d.y, 0.0, 1.0), 0.42);
          vec3 col = mix(uHor, uZen, t);
          if (d.y < 0.0) col = mix(uHor, uHor * 0.45, clamp(-d.y * 3.0, 0.0, 1.0));
          float sd = max(dot(d, uSunDir), 0.0);
          col += uSunCol * (pow(sd, 5.0) * 0.32 + pow(sd, 48.0) * 0.5) * uGlow * (1.0 - t * 0.55);
          col += uSunCol * smoothstep(0.99965, 0.99985, sd) * 7.0 * uSunVis;
          float md = dot(d, uMoonDir);
          if (md > 0.9993) {
            vec3 e1 = normalize(cross(uMoonDir, vec3(0.0,1.0,0.0)));
            vec3 e2 = cross(e1, uMoonDir);
            vec2 q = vec2(dot(d,e1), dot(d,e2)) * 2400.0;
            float crater = h(floor(q*0.9)) * 0.18 + h(floor(q*0.35)) * 0.12;
            // Phase: Kugelnormale auf der sichtbaren Seite, beleuchtet wo sie zur Sonne zeigt
            vec2 p = q / 2400.0 / 0.0257;
            vec3 n = normalize(p.x * e1 + p.y * e2 - sqrt(max(0.0, 1.0 - dot(p, p))) * uMoonDir);
            float lit = smoothstep(-0.06, 0.06, dot(n, uSunDir));
            float shine = mix(0.05 * (1.0 - uMoonLit), 1.0, lit);                 // Erdschein auf der Nachtseite
            float disc = smoothstep(0.99962, 0.99972, md);
            col = mix(col, col * 0.35, disc * uMoonVis * (1.0 - lit));         // dunkle Scheibe verdeckt den Himmelsschein dahinter
            col += vec3(0.88,0.9,0.96) * (1.0 - crater) * disc * 1.6 * uMoonVis * shine;
          }
          col += vec3(0.32,0.38,0.55) * pow(max(md,0.0), 160.0) * 0.6 * uMoonVis * (0.12 + 0.88 * uMoonLit);
          // Bedeckter Himmel: grau, Sonne/Mond verschwinden, zum Horizont heller; Blitz hellt alles auf
          float lum = dot(mix(uHor, uZen, 0.35), vec3(0.3, 0.55, 0.15));
          vec3 over = vec3(lum) * vec3(0.93, 0.96, 1.02) * (1.0 - 0.55 * uDark) * (1.0 + 0.25 * (1.0 - t));
          col = mix(col, over, uOver);
          col += vec3(0.72, 0.78, 1.0) * uFlash * (0.6 + 0.4 * t);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    // Sterne (drehen sich um den Himmelspol)
    const R = rng(3), N = 2600, pos = new Float32Array(N * 3), rnd = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      pos.set([Math.cos(a) * s * 900, u * 900, Math.sin(a) * s * 900], i * 3);
      rnd[i] = R();
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
    this.starU = { uI: { value: 0 }, uT: { value: 0 }, uPR: { value: Math.min(2, window.devicePixelRatio) } };
    const sm = new THREE.ShaderMaterial({
      uniforms: this.starU, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aR; uniform float uT, uPR; varying float vA; varying vec3 vC;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
          float tw = 0.65 + 0.35 * sin(uT * (2.0 + aR * 5.0) + aR * 60.0);
          vA = tw * (aR > 0.93 ? 1.0 : 0.25 + aR * 0.7);
          vC = aR > 0.97 ? vec3(1.0,0.85,0.7) : aR < 0.06 ? vec3(0.75,0.85,1.0) : vec3(1.0);
          gl_PointSize = (aR > 0.985 ? 3.0 : aR > 0.9 ? 2.0 : 1.4) * uPR; }`,
      fragmentShader: `uniform float uI; varying float vA; varying vec3 vC;
        void main(){ gl_FragColor = vec4(vC * vA * uI, 1.0); }`,
    });
    this.stars = new THREE.Points(sg, sm);
    this.stars.frustumCulled = false;
    this.starPivot = new THREE.Group();
    this.starPivot.add(this.stars);
    scene.add(this.starPivot);
    const [px, pz] = realDirToScene(0, -Math.cos(LAT));   // Himmelspol im Norden
    this.polar = new THREE.Vector3(px, Math.sin(LAT), pz).normalize();

    // Voxel-Wolken
    const CR = rng(8), boxes = [];
    for (let c = 0; c < 16; c++) {
      const cx = (CR() - 0.5) * 700, cz = (CR() - 0.5) * 700, cy = 110 + CR() * 50;
      const n = 6 + Math.floor(CR() * 10);
      for (let i = 0; i < n; i++)
        boxes.push([cx + (CR() - 0.5) * 60, cy + (CR() - 0.5) * 6, cz + (CR() - 0.5) * 30, 14 + CR() * 20, 5 + CR() * 4, 10 + CR() * 14]);
    }
    const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.88 });
    this.clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cm, boxes.length);
    const m = new THREE.Matrix4();
    this.cloudData = boxes;
    boxes.forEach((b, i) => { m.makeScale(b[3], b[4], b[5]); m.setPosition(b[0], b[1], b[2]); this.clouds.setMatrixAt(i, m); });
    this.clouds.frustumCulled = false;
    scene.add(this.clouds);
    this.cloudShift = 0;
  }

  update(hours, season, dt, elapsed, camPos, moonAge) {
    const { sun, moon } = celestial(hours, season, moonAge);
    const at = atmosphere(sun.alt);
    const u = this.uniforms;
    u.uZen.value.copy(at.zen); u.uHor.value.copy(at.hor);
    u.uSunDir.value.copy(sun.dir); u.uMoonDir.value.copy(moon.dir);
    u.uSunCol.value.copy(at.sunCol);
    u.uSunVis.value = smoothstep(-1.2, 0.6, sun.alt);
    u.uGlow.value = smoothstep(-12, -2, sun.alt) * (1 - 0.6 * smoothstep(15, 40, sun.alt));
    u.uMoonVis.value = smoothstep(-3, 3, moon.alt) * (1 - 0.85 * smoothstep(-4, 6, sun.alt));
    u.uMoonLit.value = moon.lit;
    this.dome.position.copy(camPos);
    this.starPivot.position.copy(camPos);
    this.starPivot.quaternion.setFromAxisAngle(this.polar, (hours / 24) * Math.PI * 2);
    const W = this.weather;
    u.uOver.value = smoothstep(0.35, 1.0, W.cloud) * 0.95 + W.fog * 0.3;
    u.uDark.value = W.dark; u.uFlash.value = W.flash;
    // Sterne: in mondlosen Nächten kräftiger, bei hellem Mond über dem Horizont blasser
    const moonUp = smoothstep(-2, 8, moon.alt) * moon.lit;
    this.starU.uI.value = at.stars * (1 - smoothstep(0.3, 0.8, W.cloud)) * (1.15 - 0.4 * moonUp);
    this.starU.uT.value = elapsed;
    // Wolken treiben
    this.cloudShift += dt * (2.2 + (W.wind || 0) * 1.6);
    const m = new THREE.Matrix4();
    const grow = 1 + 1.6 * W.cloud, low = 35 * W.cloud;
    this.cloudData.forEach((b, i) => {
      const x = ((b[0] + this.cloudShift + 400) % 800) - 400;
      m.makeScale(b[3] * grow, b[4] * (1 + W.cloud), b[5] * grow); m.setPosition(x + camPos.x, b[1] - low, b[2] + camPos.z); this.clouds.setMatrixAt(i, m);
    });
    this.clouds.instanceMatrix.needsUpdate = true;
    this.clouds.material.opacity = (0.35 + 0.5 * smoothstep(-10, 5, sun.alt)) * (0.85 + 0.15 * W.cloud);
    this.clouds.material.color.setScalar(1 - 0.55 * W.dark).lerp(new THREE.Color(0xdde4ff), W.flash);
    return { sun, moon, at };
  }
}
