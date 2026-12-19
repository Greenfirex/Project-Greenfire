// Doplněk materiálu terénu — přimíchá barvu až tří sousedních povrchů podle váhových map.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const SECOND_SLOT = 'TERRAIN_BLEND_SECOND';
const THIRD_SLOT = 'TERRAIN_BLEND_THIRD';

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
    return `
          float ${amount} = blendWeights.${channel};
          #ifdef SCATTER_BLEND${suffix}
            vec3 ${sample} = scatteredColor(blendSampler${suffix}, vPositionW.xz / ${tile}).rgb * vColor.rgb;
          #else
            vec3 ${sample} = texture2D(blendSampler${suffix}, vPositionW.xz / ${tile}).rgb * vColor.rgb;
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
        'float dampEdge = blendWeights.b;',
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
        '#endif',
      ].join('\n'),
    };
  }
}
