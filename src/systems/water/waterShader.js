// Vlastní program pro vodu — vlny, odlesk slunce, odraz okolí, barva podle hloubky, pěna a světlo ohně.
// Vlny se počítají ze vzdálenosti od břehu, takže hřebeny jdou na každé straně k ostrovu.
// Za deště se po hladině rozbíhají drobné kroužky od kapek (rainRipples = síla deště).
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Vector2, Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import {
  WAVE_TIME_WRAP, WAVE_CREST_SCALE, WAVE_REACH, CRASH_LIFT, SHORE_FOAM_WIDTH, SHORE_BREATH,
  FOAM_SWING, SHORE_SWING,
  waveAmpGlsl, waveFieldGlsl, rippleSlopeGlsl, rippleWarpGlsl, chopGlsl, surfPhaseGlsl, surfWobbleGlsl, glslFloat,
} from '../../utils/waterWaves.js';
import { ASSET_DIRS } from '../../data/catalogs/assetPaths.js';
import { WATER_SINK, FLOW_CYCLE, FLOW_TIME_WRAP, PLUNGE_SPOTS, PLUNGE_RING_REACH, SEA_COLORS, LAKE_COLORS } from './waterSettings.js';
import { REVEAL_UNIFORMS, REVEAL_UNIFORM_NAMES, REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, revealBlock } from '../../utils/revealGlsl.js';
import { FIRE_LIGHTS, FIRE_UNIFORM_NAMES, FIRE_SAMPLERS } from '../../utils/fireGlsl.js';

const FOAM_DIR = ASSET_DIRS.textures;
const FOAM_FILES = {
  fineColor: `${FOAM_DIR}foam_fine_color.jpg`,
  fineOpacity: `${FOAM_DIR}foam_fine_opacity.jpg`,
  fineNormal: `${FOAM_DIR}foam_fine_normal.jpg`,
  coarseColor: `${FOAM_DIR}foam_coarse_color.jpg`,
  coarseOpacity: `${FOAM_DIR}foam_coarse_opacity.jpg`,
};
const foamTextures = new WeakMap();

function seaColorGlsl(name) {
  return `vec3(${SEA_COLORS[name].map(glslFloat).join(', ')})`;
}

function lakeColorGlsl(name) {
  return `vec3(${LAKE_COLORS[name].map(glslFloat).join(', ')})`;
}

export function foamTextureSet(scene) {
  const cached = foamTextures.get(scene);
  if (cached) return cached;
  const load = (url, normal) => {
    const texture = new Texture(url, scene);
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 4;
    if (normal) texture.gammaSpace = false;
    return texture;
  };
  const set = {
    fineColor: load(FOAM_FILES.fineColor, false),
    fineOpacity: load(FOAM_FILES.fineOpacity, false),
    fineNormal: load(FOAM_FILES.fineNormal, true),
    coarseColor: load(FOAM_FILES.coarseColor, false),
    coarseOpacity: load(FOAM_FILES.coarseOpacity, false),
  };
  foamTextures.set(scene, set);
  return set;
}

export const REVEAL_WATER = { above: '1.0', hide: 'revealSightDepth.w * (1.0 - exitShare)', keep: '0.0', inside: '0.0', restore: '0.0', dark: '1.0' };

export const WAVE = `
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
${waveFieldGlsl()}
`;

const VERTEX = `
precision highp float;

attribute vec3 position;
attribute float waveDist;
attribute float waveAmp;
attribute vec2 waveDir;
attribute float waveCliff;
attribute vec3 waveFlow;

uniform mat4 viewProjection;
uniform float waterTime;
${WAVE}
varying vec3 vPosition;
varying float vDist;
varying vec2 vDir;
varying float vRest;
varying vec3 vFlow;

void main(void) {
  vRest = position.y;
  vFlow = waveFlow;
  float d = max(waveDist, 0.0);
  float cliff = clamp(waveCliff, 0.0, 1.0);
  float swell = swellAt(d, position.xz, waterTime);
  float rise = swell * waveAmp * shoalWithCliff(d, cliff);
  float wall = (1.0 - smoothstep(0.5, 4.5, d)) * smoothstep(1.5, 2.1, waveAmp);
  rise += wall * max(swell, 0.0) * ${glslFloat(CRASH_LIFT)} * (0.3 + 0.7 * cliff);
  vec3 world = vec3(position.x, position.y + rise, position.z);
  vPosition = world;
  vDist = d;
  vDir = waveDir;
  gl_Position = viewProjection * vec4(world, 1.0);
}
`;

const FRAGMENT = `
precision highp float;

uniform float waterTime;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float sunIntensity;
uniform vec3 skyColor;
uniform vec3 cameraDir;
uniform vec3 shallowColor;
uniform vec3 deepColor;
uniform vec3 foamColor;
uniform float dayness;
uniform float maxDepth;
uniform float flowTime;
uniform float swellScale;
uniform float reflectionOn;
uniform float detailPixel;
uniform float rainRipples;
uniform vec4 plungeSpots[${PLUNGE_SPOTS}];
uniform sampler2D depthMap;
uniform vec2 depthOrigin;
uniform vec2 depthScale;
uniform float depthRange;
uniform sampler2D reflectionSampler;
uniform mat4 reflectionViewProjection;
uniform vec2 foamDir;
uniform sampler2D foamFineColor;
uniform sampler2D foamFineOpacity;
uniform sampler2D foamFineNormal;
uniform sampler2D foamCoarseColor;
uniform sampler2D foamCoarseOpacity;
${REVEAL_UNIFORMS}
${FIRE_LIGHTS}

varying vec3 vPosition;
varying float vDist;
varying vec2 vDir;
varying float vRest;
varying vec3 vFlow;
${WAVE}
${surfWobbleGlsl('hash')}
float detailWeight(float metres) {
  return smoothstep(3.0, 9.0, metres / max(detailPixel, 1e-5));
}

float rippleWeight(float metres) {
  return smoothstep(18.0, 40.0, metres / max(detailPixel, 1e-5));
}

vec2 ripplePhaseDir(vec2 dir, vec2 perp, float angle) {
  return -(dir * cos(angle) + perp * sin(angle));
}

vec2 rippleTerm(vec2 p, float time, vec2 dir, float k, float omega, float phase, float slope, float metres) {
  return dir * (slope * cos(dot(p, dir) * k + omega * time + phase)) * rippleWeight(metres);
}

${rippleWarpGlsl()}

vec2 rippleSlope(vec2 p, float time, vec2 dir, vec2 perp) {
  vec2 g = vec2(0.0);
${rippleSlopeGlsl()}
  return g;
}

vec2 bumpSlope(vec2 p, vec2 warp, float time, vec2 dir, vec2 perp) {
  return rippleSlope(p + warp * 1.2 + rippleWarp(p), time, dir, perp);
}

vec2 chopTerm(float d, float time, float k, float omega, float phase, float height) {
  float angle = d * k + omega * time + phase;
  float crest = exp(1.6 * (sin(angle) - 1.0));
  return vec2(crest, crest * cos(angle)) * height;
}

vec2 chopAt(float d, vec2 bend, float time) {
  vec2 sum = vec2(0.0);
${chopGlsl()}
  return sum;
}

vec3 surfaceRing(vec2 p, float time, float cellSize, float seed, float amount) {
  vec2 cell = floor(p / cellSize);
  vec2 local = p / cellSize - cell;
  float cycleTime = time * (0.8 + 0.5 * hash(cell + seed + 5.3)) + hash(cell + seed) * 7.0;
  float cycle = floor(cycleTime);
  float phase = fract(cycleTime);
  vec2 key = cell + seed + cycle * vec2(17.31, 9.73);
  vec2 middle = vec2(0.4) + 0.2 * vec2(hash(key * 1.7 + 3.1), hash(key * 2.3 + 8.7));
  float shown = step(hash(key), amount * 0.75) * (1.0 - phase);
  float reach = 0.16 + 0.08 * hash(key + 21.9);
  vec2 offset = local - middle;
  float dist = length(offset);
  float ring = (dist - phase * reach) / 0.035;
  float wave = exp(-ring * ring) * shown;
  vec2 slope = offset / max(dist, 1e-4) * (-2.0 * ring * wave) * 0.1;
  return vec3(slope, wave);
}

vec3 rainRings(vec2 p, float time) {
  if (rainRipples <= 0.001) return vec3(0.0);
  vec2 pb = mat2(0.8, -0.6, 0.6, 0.8) * p + vec2(0.45, 0.3);
  vec2 pc = mat2(0.28, 0.96, -0.96, 0.28) * p + vec2(-0.2, 0.7);
  vec3 a = surfaceRing(p, time, 1.2, 0.0, rainRipples);
  vec3 b = surfaceRing(pb, time * 1.13, 1.0, 13.7, rainRipples);
  vec3 c = surfaceRing(pc, time * 0.91, 1.35, 41.3, rainRipples);
  b.xy = vec2(0.8 * b.x - 0.6 * b.y, 0.6 * b.x + 0.8 * b.y);
  c.xy = vec2(0.28 * c.x + 0.96 * c.y, -0.96 * c.x + 0.28 * c.y);
  return a + b + c;
}

vec2 warpAt(vec2 p) {
  return vec2(
    noise(p * 0.045 + vec2(11.3, 5.7)),
    noise(p * 0.045 + vec2(-7.9, 19.1))
  ) - 0.5;
}

float lakeRelief(vec2 p) {
  vec2 a = mat2(0.45, 0.75, -1.5, 0.9) * p;
  vec2 b = mat2(0.95, -1.1, 2.2, 1.9) * p;
  vec2 driftA = vec2(0.1, 0.34) * waterTime;
  vec2 driftB = vec2(-0.16, 0.5) * waterTime;
  float broad = rippleNoise(a + driftA) - rippleNoise(a + driftA + vec2(0.12, 0.38));
  float small = rippleNoise(b + driftB) - rippleNoise(b + driftB + vec2(0.15, 0.4));
  return broad * 0.36 * detailWeight(0.35) + small * 0.26 * detailWeight(0.2);
}

vec2 plungeRings(vec2 p) {
  float wave = 0.0;
  float cover = 0.0;
  for (int i = 0; i < ${PLUNGE_SPOTS}; i++) {
    vec4 spot = plungeSpots[i];
    if (spot.w <= 0.0) break;
    vec2 away = p - spot.xy;
    float dist = length(away);
    if (dist > ${glslFloat(PLUNGE_RING_REACH)} || abs(vRest - spot.z) > 0.4) continue;
    float bent = dist + rippleNoise(p * 0.55 + spot.xy) * 0.5;
    float fade = 1.0 - smoothstep(1.2, ${glslFloat(PLUNGE_RING_REACH)}, dist);
    float shown = smoothstep(0.9, 1.7, dist) * fade * fade * spot.w;
    shown *= clamp(0.75 + rippleNoise(p * 0.45 + spot.yx + flowTime * 0.1) * 1.6, 0.15, 1.1);
    wave += sin(6.28318 * (bent / 0.7 - flowTime * 0.9)) * shown;
    cover = max(cover, shown);
  }
  return vec2(wave, cover);
}

float flowLines(vec2 q, vec2 dir) {
  float sum = 0.0;
  for (int i = 0; i < 7; i++) {
    sum += rippleNoise((q + dir * (float(i) - 3.0) * 0.23) * 3.4);
  }
  return sum / 7.0;
}

vec4 foamLayers(vec2 q, vec2 drifts) {
  vec2 warp = warpAt(q);
  mat2 turnFine = mat2(0.98, -0.19, 0.19, 0.98);
  mat2 turnMid = mat2(0.82, -0.57, 0.57, 0.82);
  mat2 turnChop = mat2(0.55, 0.83, -0.83, 0.55);
  vec2 uvFine = turnFine * q * 0.19 + warp * 1.2 - drifts * 0.19;
  vec2 uvMid = turnMid * q * 0.08 + warp * 2.1 + vec2(0.37, 0.19) - drifts * 0.08;
  vec2 uvChop = turnChop * q * 0.43 + warp * 0.6 + vec2(0.61, 0.43) - drifts * 0.43;
  float fineWeight = detailWeight(0.2);
  float chopWeight = detailWeight(0.1);
  vec3 fineColor = texture2D(foamFineColor, uvFine).rgb;
  vec3 coarseColor = texture2D(foamCoarseColor, uvMid).rgb;
  vec3 chopColor = texture2D(foamFineColor, uvChop).rgb;
  float fineAlpha = texture2D(foamFineOpacity, uvFine).r;
  float coarseAlpha = texture2D(foamCoarseOpacity, uvMid).r;
  float chopAlpha = texture2D(foamFineOpacity, uvChop).r;
  vec3 fineNormal = texture2D(foamFineNormal, uvFine * 1.31).xyz * 2.0 - 1.0;
  float texFoam = clamp(fineAlpha * 0.7 * fineWeight + coarseAlpha * 0.55 + chopAlpha * 0.35 * chopWeight, 0.0, 1.0);
  vec3 foamTexel = fineColor * 0.55 + coarseColor * 0.45 + chopColor * 0.25;
  float foamLift = 0.78 + 0.44 * clamp(fineNormal.y * 0.5 + 0.5, 0.0, 1.0);
  return vec4(foamTexel * foamLift, texFoam);
}

void main(void) {
  vec2 p = vPosition.xz;
  vec2 depthUv = (p - depthOrigin) * depthScale;
  vec4 depthSample = texture2D(depthMap, clamp(depthUv, vec2(0.0), vec2(1.0)));
  float rawDrop = (depthSample.r - 0.5) * 2.0 * depthRange;
  float cliff = clamp(depthSample.g, 0.0, 1.0);
  float inside = clamp(depthSample.b, 0.0, 1.0);
  float depth = max(rawDrop, 0.0);
  float wet = vPosition.y - vRest - ${glslFloat(WATER_SINK)} + rawDrop;
  float d = max(vDist, 0.0);
  float cliffFill = cliff * (1.0 - smoothstep(0.0, 1.6, d));
  depth = max(depth, cliffFill * 1.5);
  wet = max(wet, cliffFill * 0.5);

  if (swellScale > 0.5) wet -= smoothstep(0.35, 0.8, noise(p * 0.31 + 4.3)) * 0.07 * (1.0 - cliff);

  float amp = ${waveAmpGlsl('depth', 'maxDepth')} * swellScale;
  float shoal = shoalWithCliff(d, cliff);
  float swell = swellAt(d, p, waterTime) * swellScale;
  vec2 grad = clamp(vDir, vec2(-2.0), vec2(2.0));
  vec2 bigSlope = grad * (swellSlopeAt(d, p, waterTime) * amp * shoal);
  vec2 toward = -normalize(grad + vec2(1e-5, 1e-5));
  vec2 blendDir = foamDir * 0.65 + toward * 0.35;
  bool sea = swellScale > 0.5;
  vec2 rippleBase = !sea && length(blendDir) > 0.2 ? normalize(blendDir) : foamDir;
  float flowSpeed = length(vFlow.xy);
  float flowBlend = smoothstep(0.02, 0.3, flowSpeed);
  bool flowing = flowBlend > 0.0;
  if (flowing) rippleBase = normalize(mix(rippleBase, vFlow.xy / flowSpeed, flowBlend) + vec2(1e-5, 0.0));
  vec2 ripplePerp = vec2(-rippleBase.y, rippleBase.x);
  float swash = swashAt(d, p, waterTime);
  float shoreRise = clamp(swell / ${glslFloat(WAVE_REACH)}, -1.0, 1.0);
  vec2 drifts = foamDir * (shoreRise * ${glslFloat(FOAM_SWING)});

  float flowPhaseA = fract(flowTime / ${glslFloat(FLOW_CYCLE)});
  float flowPhaseB = fract(flowTime / ${glslFloat(FLOW_CYCLE)} + 0.5);
  float flowWeightA = 1.0 - abs(1.0 - 2.0 * flowPhaseA);
  vec2 flowShiftA = vFlow.xy * (flowPhaseA * ${glslFloat(FLOW_CYCLE)});
  vec2 flowShiftB = vFlow.xy * (flowPhaseB * ${glslFloat(FLOW_CYCLE)}) - vec2(17.3, 9.1);

  vec2 surfaceWarp = warpAt(p);
  vec2 detailSlope = bumpSlope(p, surfaceWarp, waterTime, rippleBase, ripplePerp);
  if (flowing) {
    vec2 slopeA = bumpSlope(p - flowShiftA, warpAt(p - flowShiftA), waterTime, rippleBase, ripplePerp);
    vec2 slopeB = bumpSlope(p - flowShiftB, warpAt(p - flowShiftB), waterTime, rippleBase, ripplePerp);
    detailSlope = mix(detailSlope, mix(slopeB, slopeA, flowWeightA), flowBlend);
  }
  vec3 rings = rainRings(p, waterTime);
  if (depthSample.a < 0.8) rings += surfaceRing(p, waterTime * 0.55, 1.85, 23.7, 0.16 * (1.0 - depthSample.a));
  vec2 chop = vec2(0.0);
  float relief = 0.0;
  float surfWobble = 0.0;
  float behind = 0.0;
  if (sea) {
    detailSlope = 0.6 * (detailSlope + bumpSlope(p, surfaceWarp, -waterTime, rippleBase, ripplePerp));
    vec2 bend = vec2(rippleNoise(p * 0.19 + 5.1), rippleNoise(p * 0.23 - 8.3));
    vec2 chopWave = chopAt(d, bend, waterTime) * smoothstep(0.1, 0.9, depth);
    chop = grad * chopWave.y * 0.22;
    surfWobble = surfWobbleAt(p);
    float surfPhase = ${surfPhaseGlsl('d', 'waterTime')} + surfWobble;
    behind = fract(surfPhase);
    float lit = smoothstep(0.0, 0.04, behind) * (1.0 - smoothstep(0.04, 0.42, behind)) * smoothstep(0.5, 6.0, d);
    float shade = smoothstep(0.66, 0.96, behind) * (1.0 - smoothstep(0.985, 1.0, behind)) * smoothstep(1.5, 7.0, d);
    float roller = 0.85 + 0.5 * rippleNoise(p * 0.055);
    roller *= smoothstep(0.02, 0.2, depth) * (1.0 - 0.45 * smoothstep(14.0, 40.0, d)) * (1.0 - 0.6 * cliff);
    relief = (lit * 0.55 - shade * 0.42) * roller + (chopWave.x - 0.33) * 0.42 * smoothstep(0.1, 0.9, depth);
  }
  vec2 slope = detailSlope + bigSlope + chop + rings.xy;
  float waveSlope = length(bigSlope);
  vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 waveNormal = normalize(vec3(-bigSlope.x, 1.0, -bigSlope.y));
  vec3 shadeNormal = normalize(mix(waveNormal, normal, 0.55));
  vec3 viewDir = normalize(cameraDir);

  float sun = max(dot(shadeNormal, sunDir), 0.0);
  float fresnel = pow(1.0 - max(dot(waveNormal, viewDir), 0.0), 5.0);
  float daylight = 0.55 + 0.45 * dayness;

  float t = clamp(depth / maxDepth, 0.0, 1.0);
  vec3 scatter = 1.0 - exp(-depth * vec3(1.2, 0.5, 0.32));
  vec3 base = mix(shallowColor, deepColor, clamp(scatter.r, 0.0, 1.0));
  vec3 marsh = mix(vec3(0.31, 0.34, 0.15), vec3(0.09, 0.16, 0.095), scatter.r);
  base = mix(base, marsh, (1.0 - depthSample.a) * 0.78);
  vec2 plunge = plungeRings(p) * smoothstep(0.03, 0.3, depth);
  plunge.x *= detailWeight(0.4);
  float clearLake = sea ? 0.0 : smoothstep(0.35, 1.0, depthSample.a);
  if (clearLake > 0.0) {
    float bed = depth + (surfaceWarp.x * 1.2 + rippleNoise(p * 0.07 + 3.7) * 1.3) * smoothstep(0.3, 1.4, depth);
    vec3 lake = mix(${lakeColorGlsl('shallow')}, ${lakeColorGlsl('middle')}, smoothstep(0.1, 1.3, bed));
    lake = mix(lake, ${lakeColorGlsl('deep')}, smoothstep(1.1, 3.4, bed));
    float breeze = smoothstep(0.1, 0.75, rippleNoise(p * 0.11 + waterTime * 0.03) + 0.35);
    lake *= clamp(1.0 + lakeRelief(p) * breeze * (1.0 - flowBlend), 0.72, 1.5);
    if (flowing) {
      vec2 flowDir = vFlow.xy / flowSpeed;
      float lines = mix(flowLines(p - flowShiftB, flowDir), flowLines(p - flowShiftA, flowDir), flowWeightA);
      lines /= length(vec2(flowWeightA, 1.0 - flowWeightA));
      float swift = clamp(0.45 + 0.35 * smoothstep(0.6, 2.4, flowSpeed) + 0.4 * vFlow.z, 0.0, 1.0);
      swift *= (1.0 - 0.8 * plunge.y) * flowBlend * detailWeight(0.2) * smoothstep(0.05, 0.4, depth);
      lake *= clamp(1.0 + lines * 1.7 * swift, 0.78, 1.3);
      lake += (lake * 0.45 + 0.03) * smoothstep(0.06, 0.26, lines) * swift;
    }
    base = mix(base, lake, clearLake);
  }
  if (sea) {
    float murk = depth + surfaceWarp.x * 0.7 * smoothstep(0.5, 1.6, depth);
    base = mix(${seaColorGlsl('shallow')}, ${seaColorGlsl('middle')}, smoothstep(0.1, 1.1, murk));
    base = mix(base, ${seaColorGlsl('deep')}, smoothstep(0.9, 2.6, murk));
    base = mix(base, ${seaColorGlsl('shallow')}, clamp(relief, 0.0, 1.0) * 0.3);
    base *= clamp(1.0 + relief * 0.9 - dot(chop + detailSlope + bigSlope * 0.6, sunDir.xz) * 1.7, 0.45, 1.8);
  }

  float ringCrest = smoothstep(0.35, 1.0, plunge.x / max(plunge.y, 0.001)) * plunge.y;
  base *= 1.0 + clamp(plunge.x, -1.0, 1.0) * 0.14;
  base += (base * 0.3 + 0.012) * ringCrest;

  vec3 ambient = vec3(0.1, 0.15, 0.18) * daylight;
  vec3 fire = fireLightAt(vPosition, shadeNormal, 0.0);
  vec3 color = base * (ambient + sunColor * sunIntensity * (0.34 + sun * 0.66) + fire);

  vec3 reflected = skyColor;
  if (reflectionOn > 0.5) {
    vec4 reflectionPos = reflectionViewProjection * vec4(vPosition, 1.0);
    vec2 reflectionUv = reflectionPos.xy / max(abs(reflectionPos.w), 1e-4) * 0.5 + 0.5;
    reflectionUv += bigSlope * 0.02;
    vec2 blurOffset = vec2(clamp(0.001 + waveSlope * 0.01, 0.0, 0.004));
    blurOffset.y *= 0.6;
    reflected = texture2D(reflectionSampler, clamp(reflectionUv + blurOffset, vec2(0.002), vec2(0.998))).rgb
      + texture2D(reflectionSampler, clamp(reflectionUv - blurOffset, vec2(0.002), vec2(0.998))).rgb;
    reflected *= 0.5;
    reflected = mix(reflected, skyColor, 0.08);
  }

  float mirror = clamp(0.08 + 0.45 * fresnel + 0.28 * waveSlope, 0.0, 0.55);
  mirror *= (0.5 + 0.5 * smoothstep(0.0, 0.9, depth)) * (0.6 + 0.4 * dayness);
  color = mix(color, reflected, mirror);
  color = mix(color, reflected * 1.15 + 0.02, clamp(rings.z, 0.0, 1.0) * 0.35);

  float crestNoise = noise(p * 0.045 + vec2(waterTime * 0.02, -waterTime * 0.015));
  float crest = smoothstep(0.05, 0.22, waveSlope) * (0.4 + 0.9 * crestNoise);
  color = mix(color, shallowColor * 1.05 + 0.02, crest * 0.1);

  vec3 halfDir = normalize(sunDir + viewDir + vec3(0.0, 1e-4, 0.0));
  float facing = max(dot(normal, halfDir), 0.0);
  float sheen = pow(facing, 26.0) * 0.1;
  float sparkleNoise = clamp(rippleNoise(p * 0.35 + waterTime * 0.02) * 1.4 + 0.5, 0.0, 1.0);
  float sparkle = pow(facing, 48.0) * sparkleNoise * 0.2 * rippleWeight(2.8);
  color += sunColor * (sheen + sparkle) * sunIntensity * dayness * 0.35;

  if (sea || clearLake > 0.0) {
    float glintA = rippleNoise(p * 5.2 + rippleBase * waterTime * 0.55);
    float glintB = rippleNoise(p * 6.7 - rippleBase * waterTime * 0.45 + 17.0);
    float glint = smoothstep(0.1, 0.2, glintA * glintB) * step(0.0, glintA) * smoothstep(0.0, 0.1, dot(slope, -sunDir.xz));
    color += sunColor * glint * sunIntensity * dayness * (sea ? 0.45 : 0.3 * clearLake) * detailWeight(0.1) * smoothstep(0.3, 1.2, depth);
  }

  vec4 layers = foamLayers(p, drifts);
  #ifndef WEBGPU
  if (flowing)
  #endif
  {
    layers = mix(layers, mix(foamLayers(p - flowShiftB, drifts), foamLayers(p - flowShiftA, drifts), flowWeightA), flowBlend);
  }
  float texFoam = layers.a;
  float patchNoise = rippleNoise(p * 0.075 + drifts * 0.06) * 1.6 + 0.5;
  float gateNoise = rippleNoise(p * 0.1 + drifts * 0.09) * 1.6 + 0.5;
  float foamPatch = smoothstep(0.22, 0.78, patchNoise);

  float seaCrest = swell / ${glslFloat(WAVE_CREST_SCALE)};
  float crestGate = 0.1 + 0.35 * gateNoise;
  float crestShape = smoothstep(crestGate, crestGate + 0.22, seaCrest);

  float shoreBreath = rippleNoise(p * ${glslFloat(SHORE_BREATH.scale)} + waterTime * ${glslFloat(SHORE_BREATH.speed)}) * ${glslFloat(SHORE_BREATH.amount)};
  float dShore = max(0.0, d - shoreBreath);
  float shoreWidth = ${glslFloat(SHORE_FOAM_WIDTH)} * (0.6 + 0.8 * swash);
  float shoreBand = 1.0 - smoothstep(0.0, shoreWidth, dShore);
  float shoreLace = shoreBand * (0.85 + 0.6 * foamPatch) * (0.65 + 0.35 * swash) * (1.0 - 0.9 * cliff);
  float shallowFoam = (1.0 - smoothstep(0.03, 0.5, rawDrop + shoreRise * ${glslFloat(SHORE_SWING)})) * (0.45 + 0.85 * foamPatch) * (0.6 + 0.4 * swash);
  shallowFoam *= sea ? 1.0 : mix(0.3, 0.12, clearLake);

  float breaker = crestShape * (1.0 - smoothstep(2.5, 10.0, d)) * (0.2 + 0.9 * foamPatch);
  float whitecap = crestShape * smoothstep(10.0, 26.0, d) * 0.08 * foamPatch;
  float cliffReach = 1.0 - smoothstep(0.0, 2.2 + 2.6 * cliff, d);
  float crash = cliff * cliffReach * (0.35 + 0.95 * crestShape) * (0.45 + 0.75 * foamPatch);

  float rapids = clamp(vFlow.z, 0.0, 1.0) * (0.3 + 0.9 * texFoam);
  float streaks = smoothstep(0.5, 0.85, texFoam) * 0.3 * flowBlend;
  float foam = max(max(max(shoreLace, breaker), max(crash, whitecap)), max(shallowFoam, max(rapids, streaks)));
  foam *= mix(0.6, 1.0, texFoam);
  if (sea) {
    float surfBuild = 1.0 - smoothstep(1.0, 13.0, d);
    float surfZone = smoothstep(0.12, 0.65, surfBuild + rippleNoise(p * 0.07) * 0.3) * (1.0 - cliff);
    float softEdge = mix(0.12, 0.02, smoothstep(1.0, 6.0, d));
    float front = smoothstep(0.0, softEdge, behind) * (1.0 - smoothstep(0.03, 0.14, behind));
    float wake = smoothstep(0.0, softEdge, behind) * (1.0 - smoothstep(0.06, 0.45, behind));
    float surf = max(front, wake * 0.36) * surfZone;
    float edge = max(1.0 - smoothstep(0.0, 0.5 + 0.7 * swash, dShore), 1.0 - smoothstep(0.04, 0.2 + 0.16 * swash, rawDrop + surfWobble * 0.4));
    float cliffLace = cliff * cliffReach * (0.5 + 0.45 * swash) * (0.6 + 0.6 * foamPatch);
    float cover = max(max(surf, edge * 0.9), max(cliffLace, whitecap * 2.0));
    float lace = smoothstep(1.0 - cover, 1.45 - cover, texFoam * 1.5 + 0.42);
    foam = max(max(crash, breaker * 0.25) * mix(0.6, 1.0, texFoam), lace * smoothstep(0.02, 0.3, cover));
  }
  float shoreCut = smoothstep(-0.015, 0.02, rawDrop);
  float visible = max(smoothstep(-0.02, 0.04, wet) * shoreCut, cliffFill) * inside;
  foam *= smoothstep(0.0, 0.03, wet) * max(shoreCut, cliffFill) * inside;
  float foamAmount = clamp(foam, 0.0, 1.0) * (sea ? 0.68 : 1.0);
  if (sea) layers.rgb = mix(vec3(0.95), layers.rgb, 0.35);
  vec3 foamTint = foamColor * layers.rgb * (sea ? 0.2 + 0.68 * dayness : 0.5 + 0.6 * dayness);
  if (sea) foamTint *= mix(vec3(0.85, 1.15, 1.45), vec3(1.0), dayness);
  color = mix(color, foamTint + foamColor * layers.rgb * fire, foamAmount);
  color += foamColor * crash * 0.1 * dayness;

  float lakeAlpha = mix(mix(0.62, 0.96, t), mix(0.28, 0.96, 1.0 - exp(-depth * 1.15)), clearLake);
  float lap = depth + rippleNoise(p * 0.7 + waterTime * 0.12) * 0.05;
  lakeAlpha *= mix(1.0, mix(0.3, 1.0, smoothstep(0.0, 0.16, lap)), clearLake);
  float alpha = (sea ? mix(0.3, 0.97, 1.0 - exp(-depth * 1.5)) : lakeAlpha) * visible;
  alpha = max(alpha, mix(foamAmount * 0.5, 0.96, foamAmount * foamAmount));
  ${revealBlock('color', 'vPosition', REVEAL_WATER)}
  gl_FragColor = vec4(color, alpha);
}
`;

const SIDE_VERTEX = `
precision highp float;

attribute vec3 position;
attribute vec2 uv;
attribute float waveDist;
attribute float waveAmp;

uniform mat4 viewProjection;
uniform float waterTime;
${WAVE}
varying vec2 vUV;
varying vec3 vPosition;

void main(void) {
  vec3 pos = position;
  if (uv.y < 0.5) {
    float d = max(waveDist, 0.0);
    pos.y += swellAt(d, position.xz, waterTime) * shoalAt(d) * waveAmp;
  }
  vUV = uv;
  vPosition = pos;
  gl_Position = viewProjection * vec4(pos, 1.0);
}
`;


const SIDE_FRAGMENT = `
precision highp float;

uniform vec3 surfaceColor;
uniform vec3 deepColor;
uniform vec3 foamColor;
uniform float dayness;
uniform float waterTime;
${REVEAL_UNIFORMS}
${FIRE_LIGHTS}

varying vec2 vUV;
varying vec3 vPosition;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main(void) {
  float t = clamp(vUV.y, 0.0, 1.0);
  vec3 color = mix(surfaceColor, deepColor, t);
  float pattern = noise(vec2(vPosition.x * 0.7, vPosition.z * 0.7 - waterTime * 0.05));
  float foam = (1.0 - smoothstep(0.02, 0.22, t)) * (0.3 + 0.7 * pattern);
  color = mix(color, foamColor, clamp(foam, 0.0, 1.0) * 0.45);
  color *= 0.45 + 0.55 * dayness + fireLightAt(vPosition, vec3(0.0, 1.0, 0.0), 1.0);
  ${revealBlock('color', 'vPosition', REVEAL_WATER)}
  gl_FragColor = vec4(color, 0.94);
}
`;

let registered = false;

function registerShaders() {
  if (registered) return;
  registered = true;
  Effect.ShadersStore.waterVertexShader = VERTEX;
  Effect.ShadersStore.waterFragmentShader = FRAGMENT;
  Effect.ShadersStore.waterSideVertexShader = SIDE_VERTEX;
  Effect.ShadersStore.waterSideFragmentShader = SIDE_FRAGMENT;
}

export function createWaterMaterial(scene, options) {
  registerShaders();
  const material = new ShaderMaterial('waterSurfaceMat', scene, { vertex: 'water', fragment: 'water' }, {
    attributes: ['position', 'waveDist', 'waveAmp', 'waveDir', 'waveCliff', 'waveFlow'],
    samplers: [REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, ...FIRE_SAMPLERS],
    uniforms: [
      'viewProjection', 'waterTime', 'sunDir', 'sunColor', 'sunIntensity', 'skyColor',
      'cameraDir', 'shallowColor', 'deepColor', 'foamColor', 'dayness', 'maxDepth',
      'reflectionSampler', 'reflectionViewProjection', 'flowTime', 'swellScale',
      'depthMap', 'reflectionOn', 'detailPixel', 'rainRipples', 'plungeSpots', 'depthOrigin', 'depthScale', 'depthRange', 'foamDir',
      ...REVEAL_UNIFORM_NAMES,
      ...FIRE_UNIFORM_NAMES,
    ],
  });
  material.backFaceCulling = false;
  material.alpha = 0.999;
  material.setFloat('waterTime', 0);
  material.setMatrix('reflectionViewProjection', Matrix.Identity());
  material.setVector3('sunDir', new Vector3(0.35, 0.8, 0.45).normalize());
  material.setColor3('sunColor', options.sunColor);
  material.setFloat('sunIntensity', 1);
  material.setColor3('skyColor', options.skyColor);
  material.setVector3('cameraDir', new Vector3(0, 1, 0));
  material.setColor3('shallowColor', options.shallowColor);
  material.setColor3('deepColor', options.deepColor);
  material.setColor3('foamColor', options.foamColor);
  material.setFloat('dayness', 1);
  material.setFloat('maxDepth', options.maxDepth);
  material.setFloat('flowTime', 0);
  material.setFloat('swellScale', Number.isFinite(options.swellScale) ? options.swellScale : 1);
  material.setFloat('reflectionOn', 1);
  material.setFloat('detailPixel', 0.02);
  material.setFloat('rainRipples', 0);
  material.setArray4('plungeSpots', new Array(PLUNGE_SPOTS * 4).fill(0));
  material.setVector2('foamDir', new Vector2(0, -1));
  const foam = foamTextureSet(scene);
  material.setTexture('foamFineColor', foam.fineColor);
  material.setTexture('foamFineOpacity', foam.fineOpacity);
  material.setTexture('foamFineNormal', foam.fineNormal);
  material.setTexture('foamCoarseColor', foam.coarseColor);
  material.setTexture('foamCoarseOpacity', foam.coarseOpacity);
  return material;
}

export function createWaterSideMaterial(scene, options) {
  registerShaders();
  const material = new ShaderMaterial('waterSideMat', scene, { vertex: 'waterSide', fragment: 'waterSide' }, {
    attributes: ['position', 'uv', 'waveDist', 'waveAmp'],
    uniforms: ['viewProjection', 'waterTime', 'surfaceColor', 'deepColor', 'foamColor', 'dayness', ...REVEAL_UNIFORM_NAMES, ...FIRE_UNIFORM_NAMES],
    samplers: [REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, ...FIRE_SAMPLERS],
  });
  material.backFaceCulling = false;
  material.alpha = 0.999;
  material.setFloat('waterTime', 0);
  material.setColor3('surfaceColor', options.shallowColor);
  material.setColor3('deepColor', options.deepColor);
  material.setColor3('foamColor', options.foamColor);
  material.setFloat('dayness', 1);
  return material;
}

export function tickWater(material, seconds) {
  material.setFloat('waterTime', seconds % WAVE_TIME_WRAP);
  material.setFloat('flowTime', seconds % FLOW_TIME_WRAP);
}

