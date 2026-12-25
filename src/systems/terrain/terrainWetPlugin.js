// Mokrý pruh na zemi u vody — ztmaví a mírně ochladí písek i trávu jen kousek od moře či jezera a nízko nad hladinou.
// U jezer a řek je navíc úzký tmavší proužek přímo u čáry vody.
// Drží jen tvar pruhu; kde je voda a jak vysoko, mu hlásí systém terénu.
// Na mořské pláži kreslí i tenké jazyky vody, které vlna vyplaví na písek, a mokré fleky, které po nich vysychají.
// Po dešti ztmavne a zaleskne se i ostatní zem; mokrost platí pro všechnu zem naráz (setRainWet).
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { surfPhaseGlsl, surfWobbleGlsl } from '../../utils/waterWaves.js';

const WET_SEA_NEAR = '1.4';
const WET_SEA_FAR = '3.2';
const WET_SEA_WOBBLE = '1.4';
const BANK_WET_NEAR = '0.15';
const BANK_WET_FAR = '0.75';
const SWASH_REACH_MIN = '0.03';
const SWASH_REACH_MAX = '0.19';
const SWASH_TOP = '0.23';
const SWASH_PEAK = '0.32';
const RAIN_SURFACE_MIN = '0.45';
const RAIN_SHINE = 0.22;
const RAIN_GLOSS = 40;
const rain = { wet: 0 };

export function setRainWet(amount) {
  rain.wet = Math.max(0, Math.min(1, Number(amount) || 0));
}

const WET_CODE = `
float wetHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float wetNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = wetHash(i);
  float b = wetHash(i + vec2(1.0, 0.0));
  float c = wetHash(i + vec2(0.0, 1.0));
  float d = wetHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float wetShape(vec2 p) {
  float broad = wetNoise(mat2(0.8, -0.6, 0.6, 0.8) * p);
  float fine = wetNoise(mat2(0.28, 0.96, -0.96, 0.28) * p * 2.3 + vec2(17.3, 5.1));
  return broad * 0.7 + fine * 0.3;
}

${surfWobbleGlsl('wetHash')}
float swashReach(vec2 p, float wave) {
  float seed = wetHash(vec2(wave, 3.1)) * 60.0;
  float tongue = smoothstep(0.3, 0.78, wetNoise(p * 0.34 + vec2(seed, -seed * 0.7)));
  float ragged = wetNoise(p * 1.7 + vec2(-seed, seed)) - 0.5;
  return mix(${SWASH_REACH_MIN}, ${SWASH_REACH_MAX}, tongue) + ragged * 0.03;
}

vec3 swashAtShore(vec2 p, float above, float shoreDist, float time) {
  float phase = ${surfPhaseGlsl('shoreDist', 'time')} + surfWobbleAt(p);
  float wave = floor(phase);
  float now = phase - wave;
  float reach = swashReach(p, wave);
  float rush = 1.0 - clamp(now / ${SWASH_PEAK}, 0.0, 1.0);
  float swing = (1.0 - rush * rush) * (1.0 - smoothstep(${SWASH_PEAK}, 0.95, now));
  float height = mix(-0.03, reach, swing);
  float film = (1.0 - smoothstep(height - 0.012, height, above)) * smoothstep(0.05, 0.3, swing);
  float bubbles = wetNoise(p * 13.0) * 0.55 + wetNoise(p * 5.0 + 3.0) * 0.45;
  float lace = smoothstep(height - 0.05, height - 0.006, above) * film * smoothstep(0.28, 0.62, bubbles + swing * 0.1);
  float left = now < ${SWASH_PEAK} ? film : (1.0 - smoothstep(reach - 0.02, reach, above)) * (1.0 - (now - ${SWASH_PEAK}) / 2.68);
  for (int back = 1; back < 3; back++) {
    float before = float(back);
    float old = swashReach(p, wave - before);
    left = max(left, (1.0 - smoothstep(old - 0.02, old, above)) * (1.0 - clamp((now - ${SWASH_PEAK} + before) / 2.68, 0.0, 1.0)));
  }
  float shown = smoothstep(-0.13, 0.03, above);
  return vec3(film * mix(0.35, 1.0, smoothstep(0.0, 0.11, height - above)) * shown, lace * shown, left);
}
`;

export default class TerrainWetPlugin extends MaterialPluginBase {

  constructor(material, strength = 0.5) {
    super(material, 'TerrainWet', 200, {}, true, true);
    this.baseStrength = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0));
    this.level = null;
    this.tint = new Color3(0.66, 0.7, 0.75);
    this.rain = 0;
    this.dry = null;
  }

  followRain() {
    if (this.rain === rain.wet) return;
    const material = this._material;
    this.rain = rain.wet;
    this.dry = this.dry || { shine: material.specularColor.clone(), gloss: material.specularPower };
    const { shine, gloss } = this.dry;
    material.specularColor.set(
      shine.r + (RAIN_SHINE - shine.r) * this.rain,
      shine.g + (RAIN_SHINE - shine.g) * this.rain,
      shine.b + (RAIN_SHINE - shine.b) * this.rain,
    );
    material.specularPower = gloss + (RAIN_GLOSS - gloss) * this.rain;
  }

  wetShine(shine) {
    return shine + (RAIN_SHINE - shine) * this.rain;
  }

  getClassName() {
    return 'TerrainWetPlugin';
  }

  setWet(level) {
    this.level = Number.isFinite(level) ? level : null;
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'wetLevel', size: 1, type: 'float' },
        { name: 'wetStrength', size: 1, type: 'float' },
        { name: 'wetTint', size: 3, type: 'vec3' },
        { name: 'rainWet', size: 1, type: 'float' },
      ],
    };
  }

  bindForSubMesh(ubo) {
    this.followRain();
    ubo.updateFloat('wetLevel', this.level !== null ? this.level : -1000);
    ubo.updateFloat('wetStrength', this.baseStrength);
    ubo.updateColor3('wetTint', this.tint);
    ubo.updateFloat('rainWet', this.rain);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: WET_CODE,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        float wetLake = lakeLevelAt(vPositionW.xz, seaDryArea);
        bool wetNearLake = wetLake > -999.0;
        float surfaceWet = wetStrength;
        #ifdef RELIEF_BLENDED
          surfaceWet = dot(blendWeights, vec4(blendWet, wetStrength));
        #endif
        float wetAmount = 0.0;
        float bankWet = 0.0;
        vec3 swash = vec3(0.0);
        if (surfaceWet > 0.0 && (wetNearLake || seaDryAt(vPositionW.xz, seaDryArea) < 0.5)) {
          float wetAbove = vPositionW.y - (wetNearLake ? bankLevelAt(vPositionW.xz, wetLake, seaDryArea) : wetLevel);
          float wetEdge = wetShape(vPositionW.xz * 0.85) - 0.5;
          float wetTop = wetNearLake ? 0.30 : mix(0.05, 0.30, smoothstep(0.25, 0.75, wetNoise(vPositionW.xz * 0.23 + 9.4)));
          float wetByHeight = 1.0 - smoothstep(-0.05, wetTop, wetAbove + wetEdge * 0.18);
          if (wetNearLake && waterCellAt(vPositionW.xz, seaDryArea) < 0.5) wetByHeight *= smoothstep(-0.6, -0.2, wetAbove);
          float wetFromSea = seaDistanceAt(vPositionW.xz, seaDryArea) + wetEdge * ${WET_SEA_WOBBLE};
          float wetBySea = 1.0 - smoothstep(${WET_SEA_NEAR}, ${WET_SEA_FAR}, wetFromSea);
          wetAmount = clamp(min(wetByHeight, wetBySea), 0.0, 1.0) * surfaceWet;
          if (wetNearLake) {
            float bankUp = clamp(abs(normalize(vNormalW).y), 0.2, 1.0);
            float bankSlope = max(sqrt(1.0 - bankUp * bankUp) / bankUp, 0.12);
            float bankDist = max(wetAbove, 0.0) / bankSlope + wetEdge * 0.7;
            bankWet = (1.0 - smoothstep(${BANK_WET_NEAR}, ${BANK_WET_FAR}, bankDist)) * min(wetByHeight, wetBySea);
            bankWet *= mix(0.35, 1.0, smoothstep(-0.3, -0.02, wetAbove));
          }
          if (!wetNearLake && wetAbove > -0.15 && wetAbove < ${SWASH_TOP} && abs(normalize(vNormalW).y) > 0.75) {
            swash = swashAtShore(vPositionW.xz, wetAbove, shoreWaveDistAt(vPositionW.xz, seaDryArea), causticTime) * (1.0 - smoothstep(${WET_SEA_FAR}, 4.5, wetFromSea));
            wetAmount = max(wetAmount, swash.z * 0.85 * surfaceWet);
          }
        }
        float rainPatch = clamp(0.7 + (wetShape(vPositionW.xz * 0.4 + vec2(31.0, 7.0)) - 0.5) * 0.9, 0.0, 1.0);
        float rainAmount = rainWet * rainPatch * max(surfaceWet, ${RAIN_SURFACE_MIN});
        color.rgb *= mix(vec3(1.0), wetTint, max(wetAmount, rainAmount) * (1.0 - swash.x * 0.5));
        color.rgb *= mix(vec3(1.0), vec3(0.62, 0.59, 0.57), bankWet * (1.0 - 0.6 * rainAmount));
        color.rgb *= mix(vec3(1.0), vec3(0.66, 1.3, 1.45), swash.x * 0.85);
        color.rgb = mix(color.rgb, vec3(dot(color.rgb, vec3(0.34))) * vec3(1.55, 1.75, 1.75), swash.y * 0.6);
      `,
    };
  }
}
