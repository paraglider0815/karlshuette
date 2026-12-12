// Wetter: Wetterlagen mit weichen Übergängen, Wind mit Böen, Blitze, Schneedecke und Nässe.
// Außerdem ein Shader-Baustein für alle Voxel-Materialien: frischer Schnee lagert sich auf
// freien Oberseiten ab (Attribut aSky aus dem Mesher), Regen macht Flächen dunkler,
// Bäume biegen sich im Wind.
import * as THREE from 'three';
import { realDirToScene } from 'geo';
import { clamp, lerp, smoothstep } from 'voxel';

// cloud: Bewölkung, precip: Niederschlag, fog: Nebel, wind: 0..1, dark: Verdunkelung, bolt: Gewitter,
// warm: Temperaturabweichung der Wetterlage (°C), sea: Nebelmeer im Tal (Inversion)
export const PRESETS = {
  klar:     { cloud: 0.08, precip: 0, fog: 0, wind: 0.12, dark: 0, bolt: 0, warm: -1.5 },
  wolkig:   { cloud: 0.6, precip: 0, fog: 0.08, wind: 0.32, dark: 0.15, bolt: 0, warm: 0 },
  nieder:   { cloud: 0.88, precip: 0.65, fog: 0.25, wind: 0.3, dark: 0.32, bolt: 0, warm: 0.5 },
  nebel:    { cloud: 0.75, precip: 0, fog: 1, wind: 0.04, dark: 0.22, bolt: 0, warm: 0 },
  sturm:    { cloud: 0.97, precip: 1, fog: 0.35, wind: 1, dark: 0.5, bolt: 0, warm: 1 },
  gewitter: { cloud: 1, precip: 0.95, fog: 0.15, wind: 0.65, dark: 0.68, bolt: 1, warm: 0 },
  tau:      { cloud: 0.9, precip: 0.5, fog: 0.35, wind: 0.38, dark: 0.3, bolt: 0, warm: 7.5 },   // Tauwetter: milder Regen auf Schnee
  inversion: { cloud: 0.03, precip: 0, fog: 0, wind: 0.03, dark: 0, bolt: 0, warm: 4 },          // Hochdruck: Nebelmeer im Tal, oben Sonne und mild
};
for (const k in PRESETS) PRESETS[k].sea = k === 'inversion' ? 1 : 0;
export const LABEL = {
  klar: 'klar', wolkig: 'bewölkt', nebel: 'Nebel', sturm: 'Sturm', gewitter: 'Gewitter', tau: 'Tauwetter',
  inversion: (s) => (s === 'winter' ? 'Inversion' : 'Talnebel'),
  nieder: (s) => (s === 'winter' ? 'Schneefall' : 'Regen'),
};
const AUTO = {
  winter: { klar: 3, wolkig: 3, nieder: 4, nebel: 2, sturm: 1.2, tau: 1.1, inversion: 2 },
  summer: { klar: 5, wolkig: 3, nieder: 2, nebel: 1, gewitter: 1.3, sturm: 0.4, inversion: 0.8 },
};

// Hauptwindrichtung: aus WSW (real), umgerechnet in Szenenrichtung
const [WDX, WDZ] = realDirToScene(0.91, -0.41);
const WIND_ANGLE = Math.atan2(WDZ, WDX);
export const WIND_MAIN = [WDX, WDZ];

// gemeinsame Uniforms für alle Voxel-Materialien
export const WX = {
  uWxT: { value: 0 }, uWxSnow: { value: 0 }, uWxTreeSnow: { value: 0 }, uWxWet: { value: 0 },
  uWxWind: { value: new THREE.Vector2() }, uWxDrift: { value: new THREE.Vector2() },
  // Raureif: Last 0..1, Hauptwindrichtung (Windseite), Innenräume (bis 3 Quader) ohne Raureif
  uWxRime: { value: 0 }, uWxWd: { value: new THREE.Vector2(WDX, WDZ).normalize() },
  uWxInMin: { value: [0, 1, 2].map(() => new THREE.Vector3(1e5, 1e5, 1e5)) },
  uWxInMax: { value: [0, 1, 2].map(() => new THREE.Vector3(-1e5, -1e5, -1e5)) },
};

/** Schnee/Nässe/Wind-Biegung in ein Lambert-Material einbauen. sway: null | 'inst' | 'attr' */
export function weatherize(material, sway = null) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WX);
    if (sway === 'inst') sh.defines = { ...(sh.defines || {}), WX_SWAY_INST: 1 };
    if (sway === 'attr') sh.defines = { ...(sh.defines || {}), WX_SWAY_ATTR: 1 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uWxT; uniform vec2 uWxWind;
        attribute float aSky; attribute float aSnw;
        varying float vWxSnw;
        #ifdef WX_SWAY_ATTR
          attribute float aBase;
        #endif
        varying vec3 vWxPos; varying float vWxUp; varying float vWxSky; varying vec3 vWxN;`)
      .replace('#include <project_vertex>', `
        vec4 wsPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wsPos = instanceMatrix * wsPos;
        #endif
        wsPos = modelMatrix * wsPos;
        #if defined(WX_SWAY_INST) || defined(WX_SWAY_ATTR)
          #ifdef WX_SWAY_INST
            float wxBase = (modelMatrix * instanceMatrix[3]).y;
            float wxPh = dot(instanceMatrix[3].xz, vec2(0.37, 0.71));
          #else
            float wxBase = aBase;
            float wxPh = aBase * 7.3 + dot(floor(wsPos.xz * 0.25), vec2(0.37, 0.71));
          #endif
          float wxH = max(0.0, wsPos.y - wxBase);
          float wxK = wxH * wxH * 0.0016;
          float wxSp = length(uWxWind);
          float wxOsc = sin(uWxT * (1.1 + 0.25 * sin(wxPh)) + wxPh) * (0.35 + 0.02 * wxSp)
                      + 0.25 * sin(uWxT * 3.7 + wxPh * 2.1 + wsPos.y * 0.4);
          vec2 wxBend = uWxWind * (0.6 + wxOsc) * wxK * 0.055;
          wsPos.xz += wxBend;
          wsPos.y -= dot(wxBend, wxBend) * 0.5 / max(wxH, 1.0);
        #endif
        vWxPos = wsPos.xyz;
        vec3 wxN = objectNormal;
        #ifdef USE_INSTANCING
          wxN = mat3(instanceMatrix) * wxN;
        #endif
        vWxN = normalize(mat3(modelMatrix) * wxN); vWxUp = vWxN.y;
        vWxSky = aSky; vWxSnw = aSnw;
        vec4 mvPosition = viewMatrix * wsPos;
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uWxSnow, uWxTreeSnow, uWxWet, uWxRime; uniform vec2 uWxDrift, uWxWd;
        uniform vec3 uWxInMin[3], uWxInMax[3];
        varying vec3 vWxPos; varying float vWxUp; varying float vWxSky; varying float vWxSnw; varying vec3 vWxN;
        float wxHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float up = smoothstep(0.5, 0.9, vWxUp) * vWxSky;
          vec2 cell = floor(vWxPos.xz * 4.0 + uWxDrift);
          float n = wxHash(cell) * 0.6 + wxHash(floor(cell * 0.25)) * 0.4;   // fleckig, Verwehungen wandern mit dem Wind
          #if defined(WX_SWAY_INST) || defined(WX_SWAY_ATTR)
            float wxS = uWxTreeSnow;      // Bäume: eigene Schneelast (Wind schüttelt sie ab)
            // eingebaute Schnee-Voxel: unter ihrer Schwelle abgeschüttelt -> Nadeln bzw. Rinde
            float wxV = vWxSnw * 255.0;
            if (wxV > 0.5) {
              bool wxLeaf = wxV < 127.5;
              float wxThr = wxLeaf ? (wxV - 1.0) / 126.0 : (wxV - 128.0) / 126.0;
              if (wxThr >= uWxTreeSnow) {
                float wxJ = 0.8 + 0.4 * fract(wxV * 0.618);
                diffuseColor.rgb = (wxLeaf ? vec3(0.03, 0.065, 0.035) : vec3(0.075, 0.058, 0.045)) * wxJ;
              }
            }
          #else
            float wxS = uWxSnow;
          #endif
          float cov = smoothstep(n * 0.9, n * 0.9 + 0.12, wxS * 1.2) * up;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.985), cov);
          // Raureif: Eisnadeln wachsen gegen den Wind, Bäume werden weißlich, Innenräume bleiben frei
          if (uWxRime > 0.002) {
            bool wxIn = false;
            for (int k = 0; k < 3; k++) if (all(greaterThan(vWxPos, uWxInMin[k])) && all(lessThan(vWxPos, uWxInMax[k]))) wxIn = true;
            if (!wxIn) {
              vec3 wxNn = normalize(vWxN);
              float wxWw = clamp(-dot(wxNn.xz, uWxWd), 0.0, 1.0);          // Windseite
              // Nadeln (grün) bereifen rundum, Rinde, Wände und Gelände vor allem auf der Windseite
              float wxGreen = smoothstep(0.0, 0.02, diffuseColor.g - diffuseColor.r);
              #if defined(WX_SWAY_INST) || defined(WX_SWAY_ATTR)
                float wxB = mix(0.15 + 0.75 * wxWw, 0.85 + 0.3 * wxWw, wxGreen), wxMax = mix(0.6, 0.72, wxGreen);
              #else
                float wxB = (0.1 + 0.6 * wxWw + 0.1 * max(wxNn.y, 0.0)) * mix(1.0, 0.6, step(0.5, vWxUp)), wxMax = 0.5;
              #endif
              vec3 wxC = floor(vWxPos * 6.0);
              float wxG = wxHash(wxC.xz + wxC.y * vec2(0.37, 1.71));
              float wxR = smoothstep(wxG * 0.35, wxG * 0.35 + 0.7, uWxRime * wxB);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.885, 0.93), wxR * wxMax);
            }
          }
          diffuseColor.rgb *= 1.0 - uWxWet * (0.12 + 0.28 * up);
        }`);
  };
  material.customProgramCacheKey = () => 'wx-' + (sway || 'none');
  return material;
}

export class Weather {
  constructor() {
    this.mode = 'auto';                    // 'auto' oder ein Preset-Name
    this.target = 'wolkig';
    this.cur = { ...PRESETS.wolkig };
    this.next = 4;                         // Szenenstunden bis zum nächsten Wechsel (Auto)
    this.wind = new THREE.Vector3();       // m/s, Szenenrichtung
    this.speed = 0; this.gust = 0; this.boost = 0;
    this.dirWander = 0;
    this.snow = 0;                         // dynamische Schneedecke 0..1
    this.treeSnow = 0;                     // Schnee auf den Ästen 0..1
    this.rime = 0;                         // Raureif 0..1
    this.rimeShake = 0;                    // wie stark der Wind gerade Raureif abschüttelt (für Eisstaub)
    this.wet = 0;                          // Nässe 0..1
    this.temp = -3;                        // Lufttemperatur °C
    this.rainFrac = 0;                     // Anteil Regen am Niederschlag (Rest Schnee)
    this._season = null;
    this.drift = new THREE.Vector2();
    this.flash = 0; this._flashes = []; this.onThunder = null;
    this.t = 0;
  }
  set(mode, jump = false) {
    this.mode = mode; if (mode !== 'auto') this.target = mode; this.next = 4 + Math.random() * 6;
    if (jump) Object.assign(this.cur, PRESETS[this.target]);
  }
  label(season) { const l = LABEL[this.target]; return typeof l === 'function' ? l(season) : l; }

  _pick(season) {
    const w = AUTO[season];
    let sum = 0; for (const k in w) if (k !== this.target) sum += w[k];
    let r = Math.random() * sum;
    for (const k in w) { if (k === this.target) continue; r -= w[k]; if (r <= 0) return k; }
    return 'klar';
  }

  /** dt: Echtzeit (Wind, Böen, Blitze), dh: Szenenstunden (Wetterwechsel, Nässe) */
  update(dt, season, sunAlt, dh = dt / 7.5) {
    this.t += dt;
    const winter = season === 'winter';
    if (this.mode === 'auto') {
      this.next -= dh;
      if (this.next <= 0) { this.target = this._pick(season); this.next = 3 + Math.random() * 7; }   // alle 3–10 Szenenstunden
    }
    if (winter && this.target === 'gewitter') this.target = 'sturm';
    if (!winter && this.target === 'tau') this.target = 'nieder';
    // Inversion im Sommer: nur Talnebel am Morgen, danach klar
    if (!winter && this.target === 'inversion' && this.mode === 'auto' && this._hours != null && this._hours > 11) this.target = 'klar';
    // weiche Übergänge (ca. 20 s), Wind etwas schneller
    const P = PRESETS[this.target], c = this.cur;
    for (const k in P) c[k] += (P[k] - c[k]) * Math.min(1, dt * (k === 'wind' ? 0.12 : 0.06));

    // Wind: Grundstärke, langsame Richtungsänderung, Böen (Überlagerung + zufällige Stöße)
    const t = this.t;
    this.dirWander = 0.35 * Math.sin(t * 0.011) + 0.15 * Math.sin(t * 0.047) + c.wind * 0.25 * Math.sin(t * 0.23);
    const osc = 0.5 + 0.5 * (0.5 * Math.sin(t * 0.37) + 0.3 * Math.sin(t * 1.13 + 1) + 0.2 * Math.sin(t * 2.9 + 2));
    if (Math.random() < dt * (0.03 + 0.12 * c.wind)) this.boost = 0.6 + Math.random() * 0.6;
    this.boost *= Math.exp(-dt * 0.9);
    this.gust = clamp(osc * 0.7 + this.boost, 0, 1.6);
    this.speed = (0.6 + 15 * c.wind) * (0.55 + 0.45 * this.gust + 0.35 * this.boost);
    const a = WIND_ANGLE + this.dirWander;
    this.wind.set(Math.cos(a) * this.speed, 0, Math.sin(a) * this.speed);
    this.drift.x += this.wind.x * dt * 0.02 * c.precip; this.drift.y += this.wind.z * dt * 0.02 * c.precip;

    const sun = smoothstep(-2, 25, sunAlt) * (1 - 0.8 * c.cloud);
    // Temperatur: Jahreszeit + Sonne (klare Nächte kälter) + Wetterlage, folgt träge (ca. 1 Szenenstunde)
    const clear = 1 - c.cloud;
    const tGoal = (winter ? -3.5 : 11) + (winter ? 5.5 : 10) * sun - (winter ? 3 : 4) * clear * (1 - smoothstep(-6, 6, sunAlt)) + c.warm - (winter ? 0 : 3.5 * c.sea);   // Sommer-Talnebel: kühler Morgen
    if (this._season !== season) { this._season = season; this.temp = tGoal; }
    this.temp += (tGoal - this.temp) * Math.min(1, dh * 0.9);
    // Niederschlag fällt über ca. +1 °C als Regen
    this.rainFrac = smoothstep(0.2, 2.2, this.temp);
    // this.snow (Schnee auf Ästen/Fernbereich im Shader) setzt die Schneedecke (snowpack.js)
    // Nässe: Regen macht nass, Tauwetter auch, Sonne/Wind/Frost trocknen
    const rain = c.precip * this.rainFrac + (winter ? 0.25 * smoothstep(0.5, 4, this.temp) : 0);
    this.wet = clamp(this.wet + dh * (rain * 0.4 - (rain < 0.1 ? 0.03 + sun * 0.06 + c.wind * 0.03 + (this.temp < -1 ? 0.05 : 0) : 0)), 0, 1);
    // Raureif (nur Winter): wächst bei Nebel und Frost (ca. 3 h dichter Nebel: kräftig), in klaren Frostnächten
    // schwacher Reif; Sonne, Wärme und Regen lassen ihn fallen bzw. tauen, Wind schüttelt ihn ab (Echtzeit)
    if (winter) {
      const T = this.temp;
      const fogGrow = smoothstep(0.35, 0.9, c.fog) * (1 - c.precip) * smoothstep(-0.5, -3, T) * 0.35;   // nur echter Nebel, nicht bei Schneefall
      const hoar = this.rime < 0.35 ? clear * (1 - smoothstep(-6, -2, sunAlt)) * smoothstep(-1, -5, T) * 0.06 : 0;
      const loss = (T > 0 ? 0.4 * T + 0.1 : 0) + smoothstep(4, 25, sunAlt) * clear * (c.fog > 0.5 ? 0.05 : 0.3) + c.precip * this.rainFrac * 1.2;
      this.rimeShake = smoothstep(4, 10, this.speed) * this.rime;
      this.rime = clamp(this.rime + (fogGrow + hoar - loss) * dh - this.rimeShake * 0.04 * dt * (0.5 + this.gust), 0, 1);
    } else { this.rime = 0; this.rimeShake = 0; }

    // Blitze: Folge kurzer Lichtblitze, Donner mit Verzögerung (Entfernung)
    if (!winter && c.bolt > 0.6 && Math.random() < dt * 0.07 * c.bolt) {
      const n = 2 + Math.floor(Math.random() * 3), dist = 0.4 + Math.random() * 3;
      let t0 = 0;
      for (let i = 0; i < n; i++) { this._flashes.push({ t: t0, a: 0.6 + Math.random() * 0.6 }); t0 += 0.06 + Math.random() * 0.12; }
      if (this.onThunder) setTimeout(() => this.onThunder(1 / (0.6 + dist), dist), dist * 1000 * 1.2);
    }
    this.flash = 0;
    this._flashes = this._flashes.filter((f) => {
      f.t -= dt;
      if (f.t < 0) this.flash = Math.max(this.flash, f.a * Math.exp(f.t * 9) * (0.75 + 0.25 * Math.sin(f.t * 90)));
      return f.t > -0.7;
    });

    WX.uWxT.value = t;
    WX.uWxSnow.value = this.snow;
    WX.uWxTreeSnow.value = this.treeSnow;
    WX.uWxWet.value = this.wet;
    WX.uWxRime.value = this.rime;
    WX.uWxWind.value.set(this.wind.x, this.wind.z);
    WX.uWxDrift.value.copy(this.drift);
    return c;
  }
}
