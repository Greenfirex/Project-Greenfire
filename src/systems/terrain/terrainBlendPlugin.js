// Doplněk materiálu terénu — přimíchá barvu až tří sousedních povrchů podle váhových map.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { scatteredColor } from './terrainReliefPlugin.js';

const SECOND_SLOT = 'TERRAIN_BLEND_SECOND';
const THIRD_SLOT = 'TERRAIN_BLEND_THIRD';
const RIPPLE_MS = 1000;

export default class TerrainBlendPlugin extends MaterialPluginBase {

  constructor(material, setup) {
    super(material, 'TerrainBlend', 200, {
      [SECOND_SLOT]: false,
      [THIRD_SLOT]: false,
      SCATTER_BLEND: false,
      SCATTER_BLEND2: false,
      SCATTER_BLEND3: false,
      COASTAL_FLOOR: Boolean(setup.coastal),
    }, true, true);
    this.blends = setup.blends || [];
    this.weights = setup.weights;
  }

  getClassName() {
    return 'TerrainBlendPlugin';
  }

  setBlendSetup(setup) {
    const next = setup.blends || [];
    if (Boolean(next[1]) !== Boolean(this.blends[1])) this.markAllDefinesAsDirty();
    if (Boolean(next[2]) !== Boolean(this.blends[2])) this.markAllDefinesAsDirty();
    this.blends = next;
    this.weights = setup.weights;
  }

  prepareDefines(defines) {
    defines[SECOND_SLOT] = Boolean(this.blends[1]);
    defines[THIRD_SLOT] = Boolean(this.blends[2]);
    defines.SCATTER_BLEND = Boolean(this.blends[0]?.scatter);
    defines.SCATTER_BLEND2 = Boolean(this.blends[1]?.scatter);
    defines.SCATTER_BLEND3 = Boolean(this.blends[2]?.scatter);
  }

  getSamplers(samplers) {
    samplers.push('blendSampler', 'blendWeightSampler');
    if (this.blends[1]) samplers.push('blendSampler2');
    if (this.blends[2]) samplers.push('blendSampler3');
  }

  getUniforms() {
    return { ubo: [
      { name: 'blendOrigin', size: 2, type: 'vec2' },
      { name: 'blendScale', size: 2, type: 'vec2' },
      ...(this.weights.puddles ? ['poolRipple', 'dropWaveA', 'dropWaveB'].map(name => ({ name, size: 3, type: 'vec3' })) : []),
      { name: 'blendShine', size: 3, type: 'vec3' },
      { name: 'blendWet', size: 3, type: 'vec3' },
      { name: 'blendTile', size: 1, type: 'float' },
      { name: 'blendColor', size: 3, type: 'vec3' },
      { name: 'blendTile2', size: 1, type: 'float' },
      { name: 'blendColor2', size: 3, type: 'vec3' },
      { name: 'blendTile3', size: 1, type: 'float' },
      { name: 'blendColor3', size: 3, type: 'vec3' },
    ] };
  }

  bindSlot(ubo, slot, suffix) {
    ubo.updateFloat(`blendTile${suffix}`, slot.tile);
    ubo.updateColor3(`blendColor${suffix}`, slot.color);
    ubo.setTexture(`blendSampler${suffix}`, slot.texture);
  }

  bindForSubMesh(ubo) {
    const weights = this.weights;
    const wet = this._material.pluginManager?.getPlugin('TerrainWet');
    const shine = (slot) => (slot ? (wet ? wet.wetShine(slot.shine) : slot.shine) : 0);
    ubo.updateFloat3('blendShine', shine(this.blends[0]), shine(this.blends[1]), shine(this.blends[2]));
    ubo.updateFloat3('blendWet', this.blends[0].wet, this.blends[1]?.wet ?? 0, this.blends[2]?.wet ?? 0);
    ubo.updateFloat2('blendOrigin', weights.origin.x, weights.origin.y);
    ubo.updateFloat2('blendScale', weights.scale.x, weights.scale.y);
    if (weights.puddles) {
      const now = performance.now();
      let ripple = null;
      for (const pool of weights.puddles) {
        if (pool.ripple && now - pool.ripple.at < RIPPLE_MS && (!ripple || pool.ripple.at > ripple.at)) ripple = pool.ripple;
      }
      ubo.updateFloat3('poolRipple', ripple?.x ?? 0, ripple?.z ?? 0, ripple ? 1 - (now - ripple.at) / RIPPLE_MS : 0);
      let waves = 0;
      for (const p of weights.puddles) {
        if (!p.wave) continue;
        ubo.updateFloat3(waves ? 'dropWaveB' : 'dropWaveA', p.tip.x, p.tip.z, p.wave);
        if (++waves === 2) break;
      }
      if (!waves) ubo.updateFloat3('dropWaveA', 0, 0, 0);
      if (waves < 2) ubo.updateFloat3('dropWaveB', 0, 0, 0);
    }
    ubo.setTexture('blendWeightSampler', weights.texture);
    if (this.blends[0]) this.bindSlot(ubo, this.blends[0], '');
    if (this.blends[1]) this.bindSlot(ubo, this.blends[1], '2');
    if (this.blends[2]) this.bindSlot(ubo, this.blends[2], '3');
  }

  sampleCode(suffix, channel) {
    const amount = suffix === '' ? 'blendAmount' : `blendAmount${suffix}`;
    const sample = suffix === '' ? 'blendSample' : `blendSample${suffix}`;
    const tile = suffix === '' ? 'blendTile' : `blendTile${suffix}`;
    const color = suffix === '' ? 'blendColor' : `blendColor${suffix}`;
    const surface = `RELIEF_${suffix || 1}_`;
    return `
          float ${amount} = blendWeights.${channel};
          #ifdef SCATTER_BLEND${suffix}
            vec4 patchColor${suffix};
            ${scatteredColor(`blendSampler${suffix}`, `vPositionW.xz / ${tile}`, `patchColor${suffix}`)}
            vec3 ${sample} = patchColor${suffix}.rgb * vColor.rgb;
          #else
            vec3 ${sample} = texture2D(blendSampler${suffix}, vPositionW.xz / ${tile}).rgb * vColor.rgb;
          #endif
          #ifdef ${surface}TONE
            if (${amount} > 0.0) ${sample} = groundTone(${sample} / max(vColor.rgb, vec3(0.001)), vPositionW.xz, ${surface}TONE_LIGHT, ${surface}TONE_DARK, ${surface}TONE_CLEAN, ${surface}TONE_TILE) * vColor.rgb;
          #endif
          baseColor.rgb += ${sample} * ${amount};
          diffuseColor += ${color} * ${amount};
          surfaceShine += blendShine.${channel} * ${amount};
    `;
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
        uniform sampler2D blendSampler;
        uniform sampler2D blendWeightSampler;
        #ifdef COASTAL_FLOOR
          vec2 rippleSlope(vec2 point, vec3 wave, float speed) {
            if (wave.z <= 0.0) return vec2(0.0);
            vec2 delta = point - wave.xy;
            float radius = length(delta);
            float phase = radius - (1.0 - wave.z) * speed;
            float slope = sin(phase * 53.0) * exp(-phase * phase * 70.0) * wave.z;
            return delta / max(radius, 0.02) * slope;
          }
        #endif
        #ifdef ${SECOND_SLOT}
          uniform sampler2D blendSampler2;
        #endif
        #ifdef ${THIRD_SLOT}
          uniform sampler2D blendSampler3;
        #endif
      `,
      '!vec3 specularColor=vSpecularColor\\.rgb;': 'vec3 specularColor = vec3(surfaceShine);',
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: [
        'vec4 blendWeights = texture2D(blendWeightSampler, clamp((vPositionW.xz - blendOrigin) * blendScale, vec2(0.0), vec2(1.0)));',
        '#ifdef COASTAL_FLOOR',
        'float dampEdge = min(1.0, blendWeights.b * 2.0);',
        'float poolMask = blendWeights.b;',
        'blendWeights.b = 0.0;',
        '#endif',
        'float blendSum = dot(blendWeights, vec4(1.0));',
        'blendWeights = blendSum > 0.0 ? blendWeights / blendSum : vec4(0.0, 0.0, 0.0, 1.0);',
        'float surfaceShine = vSpecularColor.r * blendWeights.a;',
        'baseColor.rgb *= blendWeights.a;',
        'diffuseColor *= blendWeights.a;',
        this.sampleCode('', 'r'),
        `#ifdef ${SECOND_SLOT}`,
        this.sampleCode('2', 'g'),
        '#endif',
        `#ifdef ${THIRD_SLOT}`,
        this.sampleCode('3', 'b'),
        '#endif',
        '#ifdef COASTAL_FLOOR',
        'float dampPatch = reliefNoise(vPositionW.xz * 4.1 + 8.3);',
        'float damp = smoothstep(0.16, 0.86, dampEdge + (dampPatch - 0.5) * 0.24);',
        'baseColor.rgb *= mix(vec3(1.0), vec3(0.49, 0.55, 0.61), damp);',
        'surfaceShine = mix(surfaceShine, 0.24, damp * damp);',
        'float poolEdge = poolMask + (dampPatch - 0.5) * 0.20;',
        'float poolWater = smoothstep(0.64, 0.73, poolEdge);',
        'float poolDepth = smoothstep(0.68, 1.0, poolMask);',
        'float grazing = 1.0 - clamp(viewDirectionW.y, 0.0, 1.0);',
        'baseColor.rgb *= mix(vec3(1.0), vec3(0.61, 0.73, 0.78), poolDepth);',
        'baseColor.rgb += vec3(0.12, 0.16, 0.18) * poolWater * (0.32 + grazing * grazing);',
        'surfaceShine = mix(surfaceShine, 0.86, poolWater);',
        '#endif',
      ].join('\n'),
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
        #ifdef COASTAL_FLOOR
          normalW = normalize(mix(normalW, vec3(0.0, 1.0, 0.0), poolWater * 0.98));
          if (poolWater > 0.0) {
            vec2 slope = rippleSlope(vPositionW.xz, poolRipple, 0.67) * 0.24;
            slope += rippleSlope(vPositionW.xz, dropWaveA, 0.51) * 0.16;
            slope += rippleSlope(vPositionW.xz, dropWaveB, 0.51) * 0.16;
            float glint = max(0.0, dot(slope, vec2(0.48, 0.64) - viewDirectionW.xz * 0.44));
            baseColor.rgb += vec3(0.48, 0.61, 0.68) * poolWater * (glint + 0.34 * length(slope));
            normalW.xz += slope * poolWater;
            normalW = normalize(normalW);
          }
        #endif
      `,
    };
  }
}
