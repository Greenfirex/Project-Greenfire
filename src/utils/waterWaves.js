// Vlny vodní hladiny — jediné místo, kde jsou jejich čísla i výpočet.
// Fáze se bere ze vzdálenosti od břehu, takže hřebeny jsou obrysy ostrova
// a na každé straně běží ke břehu; kratší vlnky dodělá až jemný šum v programu.
import { smoothstep } from './noise.js';

const SURF_PERIOD = 5.625;
const SWELL_WAVES = [
  { wavelength: 9, period: SURF_PERIOD, height: 0.055, phase: 0.6, shape: true },
  { wavelength: 5.6, period: SURF_PERIOD, height: 0.032, phase: 2.4, shape: true },
  { wavelength: 4, period: SURF_PERIOD, height: 0.018, phase: 4.9, shape: false },
  { wavelength: 2.8, period: SURF_PERIOD, height: 0.01, phase: 1.2, shape: false },
];

export const WAVE_REACH = SWELL_WAVES
  .filter((wave) => wave.shape)
  .reduce((sum, wave) => sum + wave.height, 0);
export const WAVE_CREST_SCALE = WAVE_REACH * 1.35;
export const WAVE_TIME_WRAP = 3600;
export const CRASH_LIFT = 1.2;
const CLIFF_SHOAL = 0.45;
export const CLIFF_RISE_MIN = 1.2;
export const WATER_MAX_DEPTH = 2.5;
export const SHORE_FOAM_WIDTH = 1.5;
export const SEA_DISTANCE_REACH = 6;
export const SHORE_ARRIVAL_REACH = 12;
const SHOAL_REACH = 7;
const SHOAL_GAIN = 0.85;
const WAVE_AMP_MIN = 1.2;
const WAVE_AMP_MAX = 2.6;
const GUST = {
  base: 0.86,
  slow: 0.14,
  slowSpeed: (Math.PI * 2) / 40,
  fast: 0.05,
  fastSpeed: (Math.PI * 2) / 16,
};
const SWASH_TIME = (Math.PI * 2) / SURF_PERIOD;
const SWASH_DIST = 0.9;
export const FOAM_SWING = 0.5;
export const SHORE_SWING = 0.08;
const RIPPLE_WAVES = [
  { wavelength: 0.78, period: 2.4, slope: 0.022, angle: -0.25, phase: 0.7 },
  { wavelength: 0.64, period: 2, slope: 0.02, angle: 0.55, phase: 2.1 },
  { wavelength: 0.52, period: 1.8, slope: 0.018, angle: -0.85, phase: 4.3 },
  { wavelength: 0.43, period: 1.5, slope: 0.017, angle: 1.05, phase: 1.4 },
  { wavelength: 0.36, period: 1.5, slope: 0.015, angle: -1.25, phase: 5.2 },
  { wavelength: 0.31, period: 1.8, slope: 0.014, angle: 0.15, phase: 3 },
  { wavelength: 0.26, period: 1.2, slope: 0.013, angle: 1.25, phase: 0.3 },
  { wavelength: 0.22, period: 1.5, slope: 0.012, angle: -0.55, phase: 2.7 },
  { wavelength: 0.18, period: 1.2, slope: 0.011, angle: 0.75, phase: 4.9 },
  { wavelength: 0.15, period: 1.2, slope: 0.01, angle: -1.05, phase: 1.9 },
];
const CHOP_WAVES = [
  { wavelength: 4.3, period: 4, height: 0.5, phase: 0.4, bend: [3.4, 1.2] },
  { wavelength: 2.7, period: 3, height: 0.32, phase: 2.6, bend: [-2.6, 2.4] },
  { wavelength: 1.7, period: 2.4, height: 0.18, phase: 4.4, bend: [1.4, -3.2] },
];
const RIPPLE_WARP = { scale: 0.33, amount: 0.15 };
export const SHORE_BREATH = { scale: 0.26, amount: 0.3, speed: 0.06 };
const ENVELOPE = {
  mid: 0.78,
  slow: 0.14,
  fast: 0.08,
  slowDir: [0.033, -0.021],
  fastDir: [0.077, -0.052],
  slowSpeed: (Math.PI * 2) / 90,
  fastSpeed: (Math.PI * 2) / 40,
};

const WAVES = SWELL_WAVES.map((wave) => ({
  k: (Math.PI * 2) / wave.wavelength,
  omega: (Math.PI * 2) / wave.period,
  height: wave.height,
  phase: wave.phase,
  shape: wave.shape === true,
}));

const SHAPE_WAVES = WAVES.filter((wave) => wave.shape);

export function waveAmpFor(depth, taperDepth) {
  const t = Math.min(1, Math.max(0, (depth - 0.15) / (taperDepth - 0.15)));
  return WAVE_AMP_MIN + (WAVE_AMP_MAX - WAVE_AMP_MIN) * (t * t * (3 - 2 * t));
}

export function waveAmpGlsl(depthExpr, taperExpr) {
  const span = Number((WAVE_AMP_MAX - WAVE_AMP_MIN).toFixed(3));
  return `(${glslFloat(WAVE_AMP_MIN)} + ${glslFloat(span)}
       * smoothstep(0.15, ${taperExpr}, ${depthExpr}))`;
}

function gustAt(time) {
  return GUST.base
    + GUST.slow * Math.sin(time * GUST.slowSpeed)
    + GUST.fast * Math.sin(time * GUST.fastSpeed);
}

function envelopeAt(x, z, time) {
  return ENVELOPE.mid
    + ENVELOPE.slow * Math.sin(x * ENVELOPE.slowDir[0] + z * ENVELOPE.slowDir[1] - time * ENVELOPE.slowSpeed)
    + ENVELOPE.fast * Math.sin(x * ENVELOPE.fastDir[0] + z * ENVELOPE.fastDir[1] + time * ENVELOPE.fastSpeed);
}

function shoalAt(dist) {
  return 1 + SHOAL_GAIN * (1 - smoothstep(0.5, SHOAL_REACH, dist));
}

export function shoalWithCliff(dist, cliff) {
  return shoalAt(dist) * (1 + CLIFF_SHOAL * cliff);
}

export function swellAt(dist, x, z, time) {
  let height = 0;
  for (const wave of SHAPE_WAVES) {
    height += Math.sin(wave.k * dist + wave.omega * time + wave.phase) * wave.height;
  }
  return height * gustAt(time) * envelopeAt(x, z, time);
}

export function glslFloat(value) {
  const text = String(value);
  return text.includes('.') || text.includes('e') ? text : `${text}.0`;
}

export function rippleSlopeGlsl() {
  return RIPPLE_WAVES.map((wave) => {
    const k = Number(((Math.PI * 2) / wave.wavelength).toFixed(4));
    const omega = Number(((Math.PI * 2) / wave.period).toFixed(4));
    return `  g += rippleTerm(p, time, ripplePhaseDir(dir, perp, ${glslFloat(wave.angle)}), ${glslFloat(k)}, ${glslFloat(omega)}, ${glslFloat(wave.phase)}, ${glslFloat(wave.slope)}, ${glslFloat(wave.wavelength)});`;
  }).join('\n');
}

export function chopGlsl() {
  return CHOP_WAVES.map((wave) => {
    const k = Number(((Math.PI * 2) / wave.wavelength).toFixed(4));
    const omega = Number(((Math.PI * 2) / wave.period).toFixed(4));
    return `  sum += chopTerm(d + dot(bend, vec2(${wave.bend.map(glslFloat).join(', ')})), time, ${glslFloat(k)}, ${glslFloat(omega)}, ${glslFloat(wave.phase)}, ${glslFloat(wave.height)});`;
  }).join('\n');
}

export function surfWobbleGlsl(hashName) {
  return `vec2 hashGradient(vec2 p) {
  vec2 g = vec2(${hashName}(p * 1.37), ${hashName}(p * 1.37 + vec2(19.7, 7.3))) * 2.0 - 1.0;
  return g / max(length(g), 1e-4);
}

float rippleNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(hashGradient(i), f);
  float b = dot(hashGradient(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hashGradient(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hashGradient(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float surfWobbleAt(vec2 p) {
  return rippleNoise(p * 0.16) * 0.16 + rippleNoise(p * 0.6 + 3.7) * 0.05;
}
`;
}

const HIT_LEAD = 0.08;
const HIT = { calm: 0.2, foam: [0.08, 0.5], weakest: 0.7, step: 0.618034, spread: 7.31 };

function crestOffset() {
  return Number((SWELL_WAVES[0].phase / (Math.PI * 2) - 0.25).toFixed(4));
}

export function hitPhaseAt(dist, time) {
  const main = SWELL_WAVES[0];
  return dist / main.wavelength + time / main.period + crestOffset() + HIT_LEAD;
}

export function waveLuckAt(beat, foam) {
  const value = beat * HIT.step + foam * HIT.spread;
  return value - Math.floor(value);
}

export function hitForceAt(beat, foam) {
  return (HIT.calm + (1 - HIT.calm) * smoothstep(HIT.foam[0], HIT.foam[1], foam))
    * (HIT.weakest + (1 - HIT.weakest) * waveLuckAt(beat, foam));
}

export function hitPhaseGlsl(distExpr, timeExpr) {
  return `(${surfPhaseGlsl(distExpr, timeExpr)} + ${glslFloat(HIT_LEAD)})`;
}

export function hitForceGlsl(beatExpr, foamExpr) {
  return `(mix(${glslFloat(HIT.calm)}, 1.0, smoothstep(${HIT.foam.map(glslFloat).join(', ')}, ${foamExpr}))
       * mix(${glslFloat(HIT.weakest)}, 1.0, fract(${beatExpr} * ${glslFloat(HIT.step)} + ${foamExpr} * ${glslFloat(HIT.spread)})))`;
}

export function surfPhaseGlsl(distExpr, timeExpr) {
  const main = SWELL_WAVES[0];
  const crest = crestOffset();
  return `(${distExpr} / ${glslFloat(main.wavelength)} + ${timeExpr} / ${glslFloat(main.period)} + (${glslFloat(crest)}))`;
}

export function rippleWarpGlsl() {
  return `vec2 rippleWarp(vec2 p) {
  return vec2(
    rippleNoise(p * ${glslFloat(RIPPLE_WARP.scale)} + vec2(7.1, 3.3)),
    rippleNoise(p * ${glslFloat(RIPPLE_WARP.scale)} + vec2(-4.7, 9.2))
  ) * ${glslFloat(RIPPLE_WARP.amount)};
}`;
}

function gustGlsl() {
  return `${glslFloat(GUST.base)}
       + ${glslFloat(GUST.slow)} * sin(time * ${glslFloat(GUST.slowSpeed)})
       + ${glslFloat(GUST.fast)} * sin(time * ${glslFloat(GUST.fastSpeed)})`;
}

function phaseGlsl(wave) {
  return `${glslFloat(wave.k)} * d + ${glslFloat(wave.omega)} * time + ${glslFloat(wave.phase)}`;
}

function envelopeGlsl() {
  const slow = `vec2(${glslFloat(ENVELOPE.slowDir[0])}, ${glslFloat(ENVELOPE.slowDir[1])})`;
  const fast = `vec2(${glslFloat(ENVELOPE.fastDir[0])}, ${glslFloat(ENVELOPE.fastDir[1])})`;
  return `(${glslFloat(ENVELOPE.mid)}
       + ${glslFloat(ENVELOPE.slow)} * sin(dot(p, ${slow}) - time * ${glslFloat(ENVELOPE.slowSpeed)})
       + ${glslFloat(ENVELOPE.fast)} * sin(dot(p, ${fast}) + time * ${glslFloat(ENVELOPE.fastSpeed)}))`;
}

function swellGlsl() {
  const sum = SHAPE_WAVES
    .map((wave) => `sin(${phaseGlsl(wave)}) * ${glslFloat(wave.height)}`)
    .join('\n       + ');
  return `((${sum}) * (${gustGlsl()}) * ${envelopeGlsl()})`;
}

function swellSlopeGlsl() {
  const sum = WAVES
    .map((wave) => `cos(${phaseGlsl(wave)}) * ${glslFloat(wave.k * wave.height)}`)
    .join('\n       + ');
  return `((${sum}) * (${gustGlsl()}) * ${envelopeGlsl()})`;
}

function swashGlsl() {
  return `(0.5 + 0.5 * sin(time * ${glslFloat(SWASH_TIME)}
       + noise(p * 0.14) * 6.2831 - d * ${glslFloat(SWASH_DIST)}))`;
}

export function waveFieldGlsl() {
  return `
float swellAt(float d, vec2 p, float time) {
  return ${swellGlsl()};
}

float swellSlopeAt(float d, vec2 p, float time) {
  return ${swellSlopeGlsl()};
}

float shoalAt(float d) {
  return (1.0 + ${glslFloat(SHOAL_GAIN)} * (1.0 - smoothstep(0.5, ${glslFloat(SHOAL_REACH)}, d)));
}

float shoalWithCliff(float d, float cliff) {
  return shoalAt(d) * (1.0 + ${glslFloat(CLIFF_SHOAL)} * cliff);
}

float swashAt(float d, vec2 p, float time) {
  return ${swashGlsl()};
}
`;
}
