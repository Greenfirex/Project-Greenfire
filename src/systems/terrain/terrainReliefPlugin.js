// Doplňek materiálu země — skládá reliéf z několika map nerovností a v přechodu ho míchá s povrchem souseda.
// Boky nerovností umí i ztmavit přímo v barvě, aby byly vidět i při slunci shora.
// Umí povrch i přebarvit (tone). Čísla se pečou do shaderu jako konstanty; váhu přechodu bere z doplňku, který míchá barvy.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const RELIEF_CHANNELS = ['a', 'r', 'g', 'b'];

export function scatteredColor(source, uv, output) {
  return `{
    vec2 patchUV = ${uv};
    SurfacePatch p = surfacePatch(patchUV);
    vec2 dx = dFdx(patchUV), dy = dFdy(patchUV);
    ${output} = textureGrad(${source}, p.a, dx, dy) * p.weights.x
       + textureGrad(${source}, p.b, dx, dy) * p.weights.y
       + textureGrad(${source}, p.c, dx, dy) * p.weights.z;
  }`;
}

function reliefDefines(surfaces) {
  const values = { RELIEF_BLENDED: surfaces.length > 1 };
  for (const [i, surface] of surfaces.entries()) {
    const { primary, detail } = surface;
    const prefix = `RELIEF_${i}_`;
    values[prefix + 'ACTIVE'] = true;
    values[prefix + 'SCATTER'] = Boolean(surface.scatter);
    values[prefix + 'TILE'] = asFloat(primary.tile);
    values[prefix + 'ANGLE'] = asFloat(primary.angle);
    values[prefix + 'STRENGTH'] = asFloat(surface.strength);
    values[prefix + 'MACRO'] = asFloat(surface.macro);
    values[prefix + 'MACRO_TILE'] = asFloat(surface.macroTile);
    values[prefix + 'CAVITY'] = asFloat(surface.cavity);
    values[prefix + 'DETAIL'] = Boolean(detail);
    values[prefix + 'TONE'] = Boolean(surface.tone);
    if (surface.tone) {
      values[prefix + 'TONE_LIGHT'] = asColor(surface.tone.light);
      values[prefix + 'TONE_DARK'] = asColor(surface.tone.dark);
      values[prefix + 'TONE_CLEAN'] = asColor(surface.tone.clean);
      values[prefix + 'TONE_TILE'] = asFloat(surface.tone.tile);
    }
    if (detail) {
      values[prefix + 'DETAIL_TILE'] = asFloat(detail.tile);
      values[prefix + 'DETAIL_ANGLE'] = asFloat(detail.angle);
      values[prefix + 'DETAIL_MIX'] = asFloat(detail.mix);
      values[prefix + 'MASK_TILE'] = asFloat(surface.maskTile);
    }
  }
  return values;
}

const asFloat = (value) => Number(value).toFixed(3);
const asColor = (rgb) => `vec3(${rgb.map(asFloat).join(', ')})`;

const RELIEF_CODE = `
uniform highp sampler2DArray reliefLayers;

struct SurfacePatch {
  vec2 a;
  vec2 b;
  vec2 c;
  vec3 weights;
};

vec2 patchOffset(vec2 cell) {
  vec3 p = fract(cell.xyx * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xx + p.yz) * p.zy);
}

SurfacePatch surfacePatch(vec2 uv) {
  vec2 grid = vec2(uv.x - uv.y * 0.57735, uv.y * 1.1547) * 1.65;
  vec2 cell = floor(grid);
  vec2 f = fract(grid);
  float side = step(1.0, f.x + f.y);
  vec2 edge = mix(f, 1.0 - f.yx, side);
  vec3 w = vec3(abs(1.0 - f.x - f.y), edge);
  w = w * w * w * w;
  return SurfacePatch(
    uv + patchOffset(cell + side),
    uv + patchOffset(cell + vec2(1.0, 0.0)),
    uv + patchOffset(cell + vec2(0.0, 1.0)),
    w / dot(w, vec3(1.0))
  );
}


vec3 scatteredRelief(vec2 uv, float layer) {
  SurfacePatch p = surfacePatch(uv);
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  vec3 value = textureGrad(reliefLayers, vec3(p.a, layer), dx, dy).xyz * p.weights.x
             + textureGrad(reliefLayers, vec3(p.b, layer), dx, dy).xyz * p.weights.y
             + textureGrad(reliefLayers, vec3(p.c, layer), dx, dy).xyz * p.weights.z;
  return value * 2.0 - 1.0;
}

vec3 reliefTexel(vec2 uv, float layer) {
  return texture(reliefLayers, vec3(uv, layer)).xyz * 2.0 - 1.0;
}

float reliefHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float reliefNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = reliefHash(i);
  float b = reliefHash(i + vec2(1.0, 0.0));
  float c = reliefHash(i + vec2(0.0, 1.0));
  float d = reliefHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

vec3 groundTone(vec3 texel, vec2 p, vec3 light, vec3 dark, vec3 clean, float tile) {
  float broad = reliefNoise(p / tile + 5.3);
  float small = reliefNoise(p / tile * 3.7 + 17.1);
  float litter = smoothstep(0.45, 0.75, mix(1.0 - broad, small, 0.55));
  vec3 swept = mix(max(texel, clean), texel, litter);
  return swept * mix(dark, light, smoothstep(0.15, 0.85, broad * 0.7 + small * 0.3));
}

vec2 reliefTurn(vec2 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * p.x + s * p.y, c * p.y - s * p.x);
}

mat3 reliefFrame(vec3 n) {
  vec3 alongX = vec3(1.0, 0.0, 0.0) - n * n.x;
  vec3 tangent = length(alongX) > 0.001 ? normalize(alongX) : vec3(0.0, 0.0, 1.0);
  vec3 bitangent = normalize(cross(tangent, n));
  return mat3(tangent, bitangent, n);
}

vec3 reliefNormal(vec3 base, vec3 texel, float strength, float angle) {
  vec3 n = texel;
  n.xy = reliefTurn(n.xy, -angle) * strength;
  return normalize(reliefFrame(base) * normalize(n));
}
`;

function reliefSample(channel, i) {
  const p = `RELIEF_${i}_`;
  return `
    #ifdef ${p}ACTIVE
    {
      #ifdef RELIEF_BLENDED
        float weight = blendWeights.${channel};
      #else
        float weight = 1.0;
      #endif
      vec2 uv = reliefTurn(reliefWorld / ${p}TILE, ${p}ANGLE);
      #ifdef ${p}SCATTER
        vec3 texel = scatteredRelief(uv, reliefLayer.${channel});
      #else
        vec3 texel = reliefTexel(uv, reliefLayer.${channel});
      #endif
      vec3 n = reliefNormal(reliefBase, texel, ${p}STRENGTH, ${p}ANGLE);
      #ifdef ${p}DETAIL
        vec2 detailUv = reliefTurn(reliefWorld / ${p}DETAIL_TILE, ${p}DETAIL_ANGLE);
        vec3 detail = reliefNormal(reliefBase, reliefTexel(detailUv, reliefDetail.${channel}), ${p}STRENGTH, ${p}DETAIL_ANGLE);
        float mask = smoothstep(0.32, 0.78, reliefNoise(reliefWorld / ${p}MASK_TILE)) * ${p}DETAIL_MIX;
        n = normalize(mix(n, detail, mask));
      #endif
      reliefResult += n * weight;
      reliefCavity += ${p}CAVITY * weight;
      reliefMacro += ${p}MACRO * weight;
      reliefMacroTile += ${p}MACRO_TILE * weight;
    }
    #endif
  `;
}

export default class TerrainReliefPlugin extends MaterialPluginBase {
  constructor(material, surfaces, layers) {
    const settings = reliefDefines(surfaces);
    super(material, 'TerrainRelief', 120, settings, true, true);
    this.settings = settings;
    this.layers = layers;
    this.primary = RELIEF_CHANNELS.map((_, i) => surfaces[i]?.primary.layer ?? 0);
    this.detail = RELIEF_CHANNELS.map((_, i) => surfaces[i]?.detail?.layer ?? 0);
  }

  getClassName() {
    return 'TerrainReliefPlugin';
  }

  prepareDefines(defines) {
    Object.assign(defines, this.settings);
  }

  getSamplers(samplers) {
    samplers.push('reliefLayers');
  }

  getUniforms() {
    return { ubo: [
      { name: 'reliefLayer', size: 4, type: 'vec4' },
      { name: 'reliefDetail', size: 4, type: 'vec4' },
    ] };
  }

  bindForSubMesh(ubo) {
    ubo.updateFloat4('reliefLayer', this.primary[1], this.primary[2], this.primary[3], this.primary[0]);
    ubo.updateFloat4('reliefDetail', this.detail[1], this.detail[2], this.detail[3], this.detail[0]);
    ubo.setTexture('reliefLayers', this.layers);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: RELIEF_CODE,
      '!baseColor=texture2D\\(diffuseSampler,vDiffuseUV\\+uvOffset\\);': `
        #ifdef RELIEF_0_SCATTER
          ${scatteredColor('diffuseSampler', 'vPositionW.xz / RELIEF_0_TILE', 'baseColor')}
        #else
          baseColor = texture2D(diffuseSampler, vDiffuseUV + uvOffset);
        #endif
        #ifdef RELIEF_0_TONE
          baseColor.rgb = groundTone(baseColor.rgb, vPositionW.xz, RELIEF_0_TONE_LIGHT, RELIEF_0_TONE_DARK, RELIEF_0_TONE_CLEAN, RELIEF_0_TONE_TILE);
        #endif
      `,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        vec2 reliefWorld = vPositionW.xz;
        vec3 reliefBase = normalize(normalW);
        vec3 reliefResult = vec3(0.0);
        float reliefCavity = 0.0;
        float reliefMacro = 0.0;
        float reliefMacroTile = 0.0;
        ${RELIEF_CHANNELS.map(reliefSample).join('\n')}
        normalW = normalize(reliefResult);
        float reliefFlat = clamp(dot(normalW, reliefBase), 0.0, 1.0);
      `,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        color.rgb *= 1.0 - reliefCavity * (1.0 - reliefFlat);
        if (reliefMacro > 0.0) {
          float reliefPatch = reliefNoise(vPositionW.xz / reliefMacroTile + vec2(3.7, 1.9));
          color.rgb *= 1.0 + (reliefPatch - 0.5) * 2.0 * reliefMacro;
        }
      `,
    };
  }
}
