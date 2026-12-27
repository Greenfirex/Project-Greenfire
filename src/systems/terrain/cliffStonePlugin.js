// Doplněk kamenů obkladu a rámů — kámen má tvar a reliéf z modelu, ale barvu a texturu stěny útesu,
// promítnutou podle polohy ve světě, takže vypadá vytesaný ze stejné skály. Volitelně přidá vrstvy
// a mech jako na stěně, nebo i hrubý reliéf a kolísání odstínu stěny (rámy vchodů).
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const NOISE = `
float cliffStoneHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float cliffStoneNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cliffStoneHash(i), cliffStoneHash(i + vec2(1.0, 0.0)), f.x), mix(cliffStoneHash(i + vec2(0.0, 1.0)), cliffStoneHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const DEFINITIONS = `uniform sampler2D cliffStoneStrataSampler;
uniform sampler2D cliffStoneMossSampler;
uniform sampler2D cliffStoneReliefSampler;
${NOISE}`;

const SEEPS = ['rockSeepA', 'rockSeepB', 'rockSeepC'];

const COASTAL_DEFINITIONS = `
${NOISE}
uniform sampler2D coastalNormal;
uniform sampler2D coastalSurface;
uniform sampler2D coastalDark;
float seepZone(vec3 point, vec4 source, float grain, inout float dampStone) {
  vec3 delta = point - source.xyz;
  float height = 1.0 - smoothstep(2.4, 3.35, delta.y);
  float spread = 1.0 - smoothstep(0.21, 1.36, dot(delta.xz, delta.xz));
  float wet = spread * height * smoothstep(-0.3, 0.02, delta.y) * abs(source.w);
  dampStone = max(dampStone, wet);
  if (wet <= 0.0) return 0.0;
  float across = source.w < 0.0 ? delta.z : delta.x;
  float bend = (grain - 0.5) * 0.12 + 0.035 * sin(delta.y * 3.1 + source.x);
  float line = across + bend;
  float stream = 1.0 - smoothstep(0.045, 0.19, abs(line));
  float threads = cliffStoneNoise(vec2(line * 10.5 + source.z, delta.y * 0.62));
  return wet * max(stream, smoothstep(0.37, 0.7, threads));
}
vec3 coastalSample(sampler2D tex, vec3 point, vec3 weights) {
  return texture2D(tex, point.zy).rgb * weights.x
    + texture2D(tex, point.xz).rgb * weights.y
    + texture2D(tex, point.xy).rgb * weights.z;
}`;

const COASTAL_CODE = `
vec3 rockPoint = vPositionW / COASTAL_TILE;
vec3 rockWeights = pow(abs(normalW), vec3(4.0));
rockWeights /= max(dot(rockWeights, vec3(1.0)), 0.0001);
vec3 rockColor = coastalSample(diffuseSampler, rockPoint, rockWeights);
vec2 rockSurface = coastalSample(coastalSurface, rockPoint, rockWeights).rg;
float rockPatch = cliffStoneNoise(vPositionW.xz * 0.49 + vec2(3.7, 9.2));
float rockBand = sin(vPositionW.y * 3.6 + rockPatch * 4.1 + vPositionW.x * 0.27);
float rockVein = smoothstep(0.35, 1.0, rockBand) * (0.18 + 0.34 * rockPatch);
vec3 rockDark = coastalSample(coastalDark, rockPoint * 0.69, rockWeights);
float rockSeep = cliffStoneNoise(vPositionW.xz * 2.4 + vPositionW.y * 0.14);
float rockLow = 1.0 - smoothstep(0.45, 1.65, vPositionW.y);
float rockWet = smoothstep(0.5, 0.86, 0.52 * rockPatch + 0.38 * rockSeep + 0.21 * rockLow);
float dampStone = 0.0;
float seep = seepZone(vPositionW, rockSeepA, rockSeep, dampStone);
seep = max(seep, seepZone(vPositionW, rockSeepB, rockSeep, dampStone));
seep = max(seep, seepZone(vPositionW, rockSeepC, rockSeep, dampStone));
float rockCavity = mix(0.48, 1.0, rockSurface.r);
baseColor.rgb = mix(rockColor * vec3(0.86, 0.96, 1.04), rockDark, rockVein);
baseColor.rgb *= rockCavity * mix(vec3(1.0), vec3(0.59, 0.66, 0.72), rockWet);
baseColor.rgb *= mix(vec3(1.0), vec3(0.24, 0.33, 0.39), seep);
rockWet = max(rockWet, seep);
float rockShine = mix(0.025, 0.32, rockWet) * (1.45 - rockSurface.g) * rockCavity;
vec2 rockX = texture2D(coastalNormal, rockPoint.zy).rg * 2.0 - 1.0;
vec2 rockY = texture2D(coastalNormal, rockPoint.xz).rg * 2.0 - 1.0;
vec2 rockZ = texture2D(coastalNormal, rockPoint.xy).rg * 2.0 - 1.0;
vec3 rockSlope = vec3(0.0, rockX.y, rockX.x) * rockWeights.x
  + vec3(rockY.x, 0.0, rockY.y) * rockWeights.y
  + vec3(rockZ.x, rockZ.y, 0.0) * rockWeights.z;
vec3 entranceDelta = vPositionW - coastalEntrance.xyz;
float mossLight = coastalEntrance.w * (1.0 - smoothstep(2.0, 12.0, length(entranceDelta)));
float moss = 0.0;
if (mossLight > 0.0 && normalW.y > -0.5) {
  vec2 mossPlane = vPositionW.xz + vPositionW.y * vec2(0.73, -0.86);
  float clumps = cliffStoneNoise(mossPlane * 2.8 + rockSeep * 0.64);
  float grain = clamp(0.5 + dot(rockSlope, vec3(0.65, 0.92, 0.51)) + rockDark.g - rockColor.g, 0.0, 1.0);
  float ledge = smoothstep(-0.15, 0.75, normalW.y);
  float growth = 0.44 * clumps + 0.20 * grain + 0.14 * rockSeep + 0.12 * ledge
    + 0.18 * rockWet + 0.36 * dampStone + 0.28 * mossLight;
  moss = smoothstep(0.72, 0.86, growth) * smoothstep(-0.5, 0.08, normalW.y)
    * smoothstep(0.0, 0.42, mossLight) * (1.0 - smoothstep(0.28, 0.88, seep));
  vec3 mossColor = mix(vec3(0.105, 0.15, 0.072), vec3(0.37, 0.405, 0.185),
    clamp(0.55 * grain + 0.28 * clumps + 0.25 * mossLight - 0.22 * rockWet, 0.0, 1.0));
  baseColor.rgb = mix(baseColor.rgb, mossColor * rockCavity, moss * 0.9);
  rockShine *= 1.0 - 0.78 * moss;
}
normalW = normalize(normalW + (rockSlope - normalW * dot(normalW, rockSlope)) * (0.91 - 0.35 * moss));
`;

export class CoastalRockPlugin extends MaterialPluginBase {
  constructor(material, textures, tile, pools, entrance) {
    super(material, 'CoastalRock', 200, { COASTAL_TILE: tile.toFixed(3) }, true, true);
    this.textures = textures;
    this.pools = pools;
    this.entrance = entrance;
  }

  getClassName() {
    return 'CoastalRockPlugin';
  }

  getSamplers(samplers) {
    samplers.push('coastalNormal', 'coastalSurface', 'coastalDark');
  }

  getUniforms() {
    return { ubo: [...SEEPS, 'coastalEntrance'].map(name => ({ name, size: 4, type: 'vec4' })) };
  }

  bindForSubMesh(ubo) {
    ubo.updateFloat4('coastalEntrance', ...this.entrance);
    let index = 0;
    for (const pools of this.pools.values()) {
      for (const p of pools) {
        const offset = p.out - 0.2;
        const strength = p.drip ? 1 : 0.82;
        ubo.updateFloat4(SEEPS[index++], p.x + p.dx * offset, p.floor, p.z + p.dz * offset, p.dx ? -strength : strength);
        if (index === SEEPS.length) break;
      }
      if (index === SEEPS.length) break;
    }
    while (index < SEEPS.length) ubo.updateFloat4(SEEPS[index++], 0, 0, 0, 0);
    ubo.setTexture('coastalNormal', this.textures.normal);
    ubo.setTexture('coastalSurface', this.textures.surface);
    ubo.setTexture('coastalDark', this.textures.dark);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: COASTAL_DEFINITIONS,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: COASTAL_CODE,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
        if (seep > 0.0) {
          float facing = abs(dot(normalW, viewDirectionW));
          float sheen = smoothstep(0.71, 0.98, facing) * (1.0 - rockSurface.g);
          color.rgb += vec3(0.18, 0.20, 0.21) * seep * sheen * min(diffuseBase.r, 1.0);
        }
      `,
      '!vec3 specularColor=vSpecularColor\\.rgb;': 'vec3 specularColor = vec3(rockShine);',
    };
  }
}

const STONE_CODE = `
vec3 stoneWeights = pow(abs(normalW), vec3(4.0));
stoneWeights /= max(dot(stoneWeights, vec3(1.0)), 0.0001);
vec3 stonePoint = vPositionW / CLIFF_STONE_TILE;
vec2 stoneSideUv = abs(normalW.x) > abs(normalW.z) ? stonePoint.zy : stonePoint.xy;
vec3 stoneColor = texture2D(diffuseSampler, stonePoint.zy).rgb * stoneWeights.x
  + texture2D(diffuseSampler, stonePoint.xz).rgb * stoneWeights.y
  + texture2D(diffuseSampler, stonePoint.xy).rgb * stoneWeights.z;
baseColor.rgb = stoneColor * CLIFF_STONE_SHADE;
float stoneStripe = 0.5 + 0.5 * sin(vPositionW.y * 1.15 + sin(vPositionW.x * 0.13 + vPositionW.z * 0.17) * 2.1);
vec3 stoneStrata = texture2D(cliffStoneStrataSampler, stoneSideUv * 0.55 + vec2(13.1, 7.7)).rgb * CLIFF_STONE_SHADE;
baseColor.rgb = mix(baseColor.rgb, stoneStrata, smoothstep(0.32, 0.80, stoneStripe) * 0.30 * CLIFF_STONE_STRATA);
#ifdef CLIFF_STONE_TINT
baseColor.rgb *= vColor.rgb;
float stoneLayer = vPositionW.y * 1.7 + cliffStoneNoise(vPositionW.xz * 0.22) * 2.4;
float stoneLayerPlace = smoothstep(0.45, 0.7, cliffStoneNoise(vPositionW.xz * 0.055 + 17.3));
float stoneLayerTone = smoothstep(0.3, 0.7, cliffStoneNoise(vec2(stoneLayer, 5.3)));
baseColor.rgb *= mix(vec3(1.0), mix(vec3(0.78, 0.79, 0.82), vec3(1.14, 1.12, 1.07), stoneLayerTone), CLIFF_STONE_STRATA * stoneLayerPlace);
#endif
vec2 stoneMossUv = stoneWeights.y > 0.5 ? vPositionW.xz : stoneSideUv * CLIFF_STONE_TILE;
float stoneMossUp = smoothstep(0.2, 0.7, normalW.y);
float stoneMossPatch = cliffStoneNoise(stoneMossUv * 1.6) * 0.65 + cliffStoneNoise(stoneMossUv * 4.3 + 7.1) * 0.35;
float stoneMossSide = smoothstep(0.42, 0.62, stoneMossPatch) * smoothstep(-0.35, 0.1, normalW.y) * 0.75;
vec3 stoneMoss = texture2D(cliffStoneMossSampler, stoneMossUv * 0.7).rgb * vec3(0.82, 0.95, 0.72);
baseColor.rgb = mix(baseColor.rgb, stoneMoss, max(stoneMossUp * 0.85, stoneMossSide) * CLIFF_STONE_MOSS);
#ifdef CLIFF_STONE_RELIEF
float stoneGrain = cliffStoneNoise(vPositionW.xz * 0.37 + vec2(4.1, -2.3));
float stoneBand = 0.5 + 0.5 * sin(vPositionW.y * 0.95 + stoneGrain * 3.1);
baseColor.rgb *= (0.86 + 0.16 * stoneGrain) * (0.90 + 0.14 * stoneBand);
#endif
`;

const RELIEF_CODE = `
#ifdef CLIFF_STONE_RELIEF
vec3 stoneReliefBase = normalize(normalW);
vec3 stoneReliefWeights = pow(abs(stoneReliefBase), vec3(4.0));
stoneReliefWeights /= max(dot(stoneReliefWeights, vec3(1.0)), 0.0001);
vec3 stoneReliefPoint = vPositionW / CLIFF_STONE_TILE;
vec2 stoneReliefX = (texture2D(cliffStoneReliefSampler, stoneReliefPoint.zy).xy * 2.0 - 1.0) * CLIFF_STONE_RELIEF_STRENGTH;
vec2 stoneReliefY = (texture2D(cliffStoneReliefSampler, stoneReliefPoint.xz).xy * 2.0 - 1.0) * CLIFF_STONE_RELIEF_STRENGTH;
vec2 stoneReliefZ = (texture2D(cliffStoneReliefSampler, stoneReliefPoint.xy).xy * 2.0 - 1.0) * CLIFF_STONE_RELIEF_STRENGTH;
normalW = normalize(stoneReliefBase
  + vec3(0.0, stoneReliefX.y, stoneReliefX.x) * stoneReliefWeights.x
  + vec3(stoneReliefY.x, 0.0, stoneReliefY.y) * stoneReliefWeights.y
  + vec3(stoneReliefZ.x, stoneReliefZ.y, 0.0) * stoneReliefWeights.z);
#endif
`;

export default class CliffStonePlugin extends MaterialPluginBase {

  constructor(material, setup) {
    super(material, 'CliffStone', 200, {
      CLIFF_STONE_TILE: '1.000',
      CLIFF_STONE_SHADE: '1.000',
      CLIFF_STONE_STRATA: '0.0',
      CLIFF_STONE_MOSS: '0.0',
      CLIFF_STONE_RELIEF: false,
      CLIFF_STONE_TINT: false,
      CLIFF_STONE_RELIEF_STRENGTH: '1.000',
    }, true, true);
    this.tile = setup.tile;
    this.shade = setup.shade;
    this.strataTexture = setup.strata || null;
    this.mossTexture = setup.moss || null;
    this.relief = setup.relief || null;
    this.tint = Boolean(setup.tint);
    this.fallbackTexture = material.diffuseTexture;
  }

  getClassName() {
    return 'CliffStonePlugin';
  }

  prepareDefines(defines) {
    defines.CLIFF_STONE_TILE = this.tile.toFixed(3);
    defines.CLIFF_STONE_SHADE = this.shade.toFixed(3);
    defines.CLIFF_STONE_STRATA = this.strataTexture ? '1.0' : '0.0';
    defines.CLIFF_STONE_MOSS = this.mossTexture ? '1.0' : '0.0';
    defines.CLIFF_STONE_RELIEF = Boolean(this.relief);
    defines.CLIFF_STONE_TINT = this.tint;
    defines.CLIFF_STONE_RELIEF_STRENGTH = (this.relief ? this.relief.strength : 1).toFixed(3);
  }

  getSamplers(samplers) {
    samplers.push('cliffStoneStrataSampler', 'cliffStoneMossSampler', 'cliffStoneReliefSampler');
  }

  bindForSubMesh(ubo) {
    ubo.setTexture('cliffStoneStrataSampler', this.strataTexture || this.fallbackTexture);
    ubo.setTexture('cliffStoneMossSampler', this.mossTexture || this.fallbackTexture);
    ubo.setTexture('cliffStoneReliefSampler', this.relief ? this.relief.texture : this.fallbackTexture);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: DEFINITIONS,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: STONE_CODE,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: RELIEF_CODE,
    };
  }
}
