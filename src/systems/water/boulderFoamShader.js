// Program pro krajku pěny kolem balvanů u paty útesů — s nárazem vlny vyskočí, pak se roztrhá a do další vlny skoro zmizí.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { hitForceGlsl, hitPhaseGlsl } from '../../utils/waterWaves.js';
import { REVEAL_UNIFORMS, REVEAL_UNIFORM_NAMES, REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, revealBlock } from '../../utils/revealGlsl.js';
import { FIRE_LIGHTS, FIRE_UNIFORM_NAMES, FIRE_SAMPLERS } from '../../utils/fireGlsl.js';
import { REVEAL_WATER, WAVE, foamTextureSet } from './waterShader.js';

const VERTEX = `
precision highp float;

attribute vec3 position;
attribute vec2 uv;
attribute vec2 foamAxes;
attribute vec3 foamTraits;
attribute float waveDist;
attribute float waveAmp;
attribute float waveCliff;

uniform mat4 viewProjection;
uniform float waterTime;
${WAVE}
varying vec2 vLocal;
varying vec2 vAxes;
varying vec2 vSea;
varying vec3 vPosition;
varying float vAge;
varying float vForce;

void main(void) {
  float d = max(waveDist, 0.0);
  float swell = swellAt(d, position.xz, waterTime);
  float rise = swell * waveAmp * shoalWithCliff(d, clamp(waveCliff, 0.0, 1.0));
  vPosition = vec3(position.x, position.y + rise, position.z);
  vLocal = uv;
  vAxes = foamAxes;
  vSea = foamTraits.xy;
  float beat = ${hitPhaseGlsl('d', 'waterTime')};
  vAge = fract(beat);
  vForce = ${hitForceGlsl('floor(beat)', 'foamTraits.z')};
  gl_Position = viewProjection * vec4(vPosition, 1.0);
}
`;

const FRAGMENT = `
precision highp float;

uniform float waterTime;
uniform float dayness;
uniform vec3 foamColor;
uniform sampler2D foamFineOpacity;
uniform sampler2D foamCoarseOpacity;
${REVEAL_UNIFORMS}
${FIRE_LIGHTS}
${WAVE}
varying vec2 vLocal;
varying vec2 vAxes;
varying vec2 vSea;
varying vec3 vPosition;
varying float vAge;
varying float vForce;

void main(void) {
  float r = length(vLocal / vAxes);
  float away = length(vLocal) * (1.0 - 1.0 / max(r, 0.001));
  vec2 p = vPosition.xz;
  float ragged = (noise(p * 1.7 + vec2(waterTime * 0.12, -waterTime * 0.09)) - 0.5) * 0.5
    + (noise(p * 4.3 - waterTime * 0.15) - 0.5) * 0.2;
  float seaward = dot(vLocal, vSea) / max(length(vLocal), 0.001);
  float side = mix(0.35, 1.0, smoothstep(-0.7, 0.4, seaward));
  float burst = smoothstep(0.0, 0.12, vAge) * pow(1.0 - smoothstep(0.12, 0.85, vAge), 1.4);
  float reach = 0.24 + 0.36 * smoothstep(0.0, 0.5, vAge);
  float band = 1.0 - smoothstep(0.0, reach, away + ragged * reach);
  float scraps = (1.0 - smoothstep(0.1, 0.8, away + ragged))
    * smoothstep(0.5, 0.75, noise(p * 1.3 + vec2(-waterTime * 0.05, waterTime * 0.07)));
  float cover = max(band * burst * vForce * side * 0.78, scraps * side * 0.3 * min(vForce * 2.0, 1.0));
  float fine = texture2D(foamFineOpacity, p * 0.42 + waterTime * 0.006).r;
  float coarse = texture2D(foamCoarseOpacity, p * 0.17 - waterTime * 0.004).r;
  float lace = smoothstep(1.0 - cover, 1.45 - cover, (fine * 0.7 + coarse * 0.55) * 1.5 + 0.18);
  float alpha = lace * smoothstep(0.02, 0.3, cover) * 0.58;
  vec3 color = foamColor * (0.2 + 0.68 * dayness) * mix(vec3(0.85, 1.15, 1.45), vec3(1.0), dayness);
  color += foamColor * fireLightAt(vPosition, vec3(0.0, 1.0, 0.0), 1.0);
  ${revealBlock('color', 'vPosition', REVEAL_WATER)}
  gl_FragColor = vec4(color, alpha);
}
`;

export function createBoulderFoamMaterial(scene, foamColor) {
  Effect.ShadersStore.boulderFoamVertexShader = VERTEX;
  Effect.ShadersStore.boulderFoamFragmentShader = FRAGMENT;
  const material = new ShaderMaterial('boulderFoamMat', scene, { vertex: 'boulderFoam', fragment: 'boulderFoam' }, {
    attributes: ['position', 'uv', 'foamAxes', 'foamTraits', 'waveDist', 'waveAmp', 'waveCliff'],
    samplers: [REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, ...FIRE_SAMPLERS],
    uniforms: ['viewProjection', 'waterTime', 'dayness', 'foamColor', ...REVEAL_UNIFORM_NAMES, ...FIRE_UNIFORM_NAMES],
  });
  const foam = foamTextureSet(scene);
  material.backFaceCulling = false;
  material.alpha = 0.999;
  material.disableDepthWrite = true;
  material.setFloat('waterTime', 0);
  material.setFloat('dayness', 1);
  material.setColor3('foamColor', foamColor);
  material.setTexture('foamFineOpacity', foam.fineOpacity);
  material.setTexture('foamCoarseOpacity', foam.coarseOpacity);
  return material;
}
