// Hörbarkeit von Tierlauten: jeder Laut erklingt am Ort des Tiers, wird mit der Entfernung leiser
// (Amplitude ~ 1/Abstand ab der Bezugsweite r0) und dumpfer (Tiefpass) und ist jenseits der Hörweite R stumm.
// Gilt für Vögel (songbirds.js), Wild (wildlife.js) und künftig auch für Wanderer.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Laut → [Grundlautstärke, Bezugsweite r0 in m, Hörweite R in m] */
export const HEAR = {
  // Singvögel, Specht, Kauz, Rabe
  chaffinch: [0.2, 20, 70], blackbird: [0.22, 20, 80], robin: [0.18, 20, 60], tit: [0.18, 20, 60],
  woodpecker: [0.16, 20, 110], owl: [0.16, 25, 200], raven: [0.18, 25, 200],
  // gelandete Finken, Auffliegen, Bussard, Eichhörnchen, Maus
  finch: [0.25, 8, 40], flutter: [0.35, 6, 25], buzzard: [0.9, 12, 300], squirrel: [0.35, 10, 60], squeak: [0.3, 4, 15],
  // Großwild: Fuchs bellt, Reh und Rothirsch schrecken, Wolf heult
  fox: [0.5, 15, 250], bark: [0.6, 15, 300], stagbark: [0.8, 20, 400], howl: [1, 25, 1000],
  // Bewohner: Holzhacken
  chop: [0.45, 8, 200], door: [0.35, 5, 50], doorclose: [0.45, 6, 90],
  stepsnow: [0.12, 3, 30], stepcrust: [0.12, 3, 35], step: [0.1, 3, 25], logs: [0.3, 4, 60], scoop: [0.2, 3, 30],
  sizzle: [0.18, 2, 20], splash: [0.25, 3, 35],
};

/** Lautstärke (0 = unhörbar) und Tiefpass in Hz für Laut kind in Entfernung d; base ersetzt die Grundlautstärke */
export function hearing(kind, d, base) {
  const H = HEAR[kind];
  if (!H) return null;
  const [b0, r0, R] = H;
  if (d >= R) return { vol: 0, lp: 0 };
  return { vol: (base ?? b0) * r0 / (r0 + d) * (1 - sstep(0.65 * R, R, d)), lp: Math.max(2500, 18000 * Math.exp(-d / 60)) };
}
