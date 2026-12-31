// Vlastní program pro trávu — textura z modelu, ohýbání ve větru, ztmavení u země a světlo ohně.
// Stébla jednoho trsu se ohýbají podle výšky, každý trs má nepatrně jiný odstín; pod korunami (džungle) trs ztmavne.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PLANT_VARIETY } from '../../data/catalogs/floraColor.js';
import { gustCode, windFlow } from '../../utils/plantWind.js';
import { REVEAL_UNIFORMS, REVEAL_UNIFORM_NAMES, REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, revealBlock } from '../../utils/revealGlsl.js';
import { FIRE_LIGHTS, FIRE_UNIFORM_NAMES, FIRE_SAMPLERS } from '../../utils/fireGlsl.js';

const VERTEX = `
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec2 uv2;
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
attribute vec4 grassBend;

uniform mat4 viewProjection;
uniform mat4 view;
uniform vec3 lightDir;
uniform float grass;
uniform vec4 windFlow;
uniform float clumpHeight;
uniform float sway;
uniform float groundMode;

varying vec2 vUV;
varying vec3 vNormal;
varying vec3 vRoot;
varying vec3 vWorld;
varying float vHeight;
varying float vFloorShade;
varying vec3 vMeadow;
#ifdef WIDE_LEAVES
varying float vLeaf;
#endif

void main(void) {
  mat4 finalWorld = mat4(vec4(world0.xyz, 0.0), vec4(world1.xyz, 0.0), world2, world3);
  vFloorShade = world0.w;
  vec3 rootPos = world3.xyz;
  vec3 local = position;
  float seed = fract(dot(rootPos.xz, vec2(5.31, 7.79)) + (groundMode > 1.5 ? uv.x * 0.618 : 0.0));
  if (groundMode > 1.5) {
    float spread = 0.7 + 0.85 * seed;
    local.xz *= spread;
    local.y *= 1.17 - 0.34 * seed;
    local.y -= smoothstep(0.88, 1.0, seed) * uv.y * uv.y * clumpHeight * 0.31;
  }
  vec3 worldPos = (finalWorld * vec4(local, 1.0)).xyz;

  float h = groundMode > 0.5 ? uv.y : clamp(position.y / max(clumpHeight, 0.001), 0.0, 1.0);
  float flex = h * h;
  float scaleY = length(world1.xyz);
  vec3 bend = vec3(grassBend.x, -grassBend.z, grassBend.y) * mix(0.38, 1.0, grass);
  float leafPhase = 0.0;
#ifdef WIDE_LEAVES
  vec2 leaf = world0.xz * uv2.x + world2.xz * uv2.y;
  vec2 fan = leaf * inversesqrt(dot(leaf, leaf) + 0.004);
  leafPhase = dot(fan, vec2(3.1, -2.7));
  vLeaf = sin(leafPhase + seed * 6.28);
  vec2 away = (grassBend.xy + leaf * grassBend.z) * sign(grassBend.w) / max(abs(grassBend.w), 0.0001);
  float dist2 = dot(away, away);
  float press = grassBend.z * (1.0 - smoothstep(0.035, 1.0, dist2));
  vec2 spread = away * inversesqrt(dist2 + 0.045);
  bend.xz = (spread * 0.58 + fan * 0.26) * press;
  bend.y = -press * (1.15 - 0.38 * min(dist2, 1.0));
  flex *= 1.0 + 0.25 * vLeaf;
#else
  if (groundMode < 0.5 && grass > 0.5) {
    vec2 fan = (world0.xz * uv2.x + world2.xz * uv2.y) / max(scaleY, 0.001);
    leafPhase = dot(fan, vec2(2.4, -1.7));
    float edge = dot(fan, fan);
    float shelter = max(0.0, dot(fan, grassBend.xy));
    bend.xz = mix(bend.xz, fan * grassBend.z * 0.72, 0.4 + 0.35 * edge);
    bend.y *= 0.88 - 0.3 * edge - 0.25 * shelter;
    bend.xz *= 1.0 - 0.4 * shelter;
  }
#endif
  ${gustCode('rootPos.xz', '0.0')}
  float flutter = sin(windFlow.w + seed * 6.28 + leafPhase);
  float stiffness = groundMode > 1.5 ? 0.75 + seed * 0.45 : 1.0;
  float strength = sway * stiffness * (0.035 + 0.23 * windGust);
  vec2 drift = windFlow.xy + vec2(-windFlow.y, windFlow.x) * (windRipple * 0.23 + flutter * h * 0.22);
  vec3 push = vec3(drift.x, 0.0, drift.y) * strength;
  push.y = -dot(push.xz, push.xz) * 0.42;
#ifdef WIDE_LEAVES
  push.y += flutter * strength * (windFlow.x + windFlow.y) * 0.22;
#endif
  bend.y = min(0.0, bend.y);
  push *= 1.0 + bend.y * 0.85;
  worldPos += push * flex * clumpHeight * scaleY;
  worldPos += bend * vec3(0.84, 0.72, 0.84) * max(local.y, 0.0) * scaleY * smoothstep(0.0, 0.7, h);
  push.xz += bend.xz;

  vec3 bladeNormal = mat3(finalWorld) * normal;
  vNormal = normalize(bladeNormal + vec3(push.x, 1.0, push.z) * 1.4);

  vUV = uv;
  vRoot = rootPos;
  vWorld = worldPos;
  vHeight = h;
  float backlight = smoothstep(0.05, 0.95, (mat3(view) * lightDir).z);
  vMeadow = vec3(world1.w, grass, backlight * (1.0 - smoothstep(0.3, 0.95, lightDir.y)));
  gl_Position = viewProjection * vec4(worldPos, 1.0);
}
`;

const varietyColor = (values) => `vec3(${values.map((value) => value.toFixed(3)).join(', ')})`;

const FRAGMENT = `
precision highp float;

uniform sampler2D diffuseSampler;
uniform vec3 baseTint;
uniform float saturation;
uniform float variety;
uniform vec3 lightDir;
uniform float dayness;
uniform float canopyShade;
uniform float uvFlip;
uniform float uvScale;
uniform float patchPick;
uniform float groundMode;
uniform float groundTile;
${REVEAL_UNIFORMS}
${FIRE_LIGHTS}

varying vec2 vUV;
varying vec3 vNormal;
varying vec3 vRoot;
varying vec3 vWorld;
varying float vHeight;
varying float vFloorShade;
varying vec3 vMeadow;
#ifdef WIDE_LEAVES
varying float vLeaf;
#endif

void main(void) {
  vec3 color;
  if (groundMode > 0.5) {
    color = texture2D(diffuseSampler, vRoot.xz / groundTile).rgb * baseTint;
  } else {
    vec2 uv = vUV * uvScale;
    if (patchPick > 0.5) {
      vec2 cell = floor(vRoot.xz * 24.0);
      float pick1 = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      float pick2 = fract(sin(dot(cell + 7.13, vec2(39.346, 11.135))) * 24634.6345);
      uv += vec2(pick1, pick2);
    }
    if (uvFlip > 0.5) uv.y = 1.0 - uv.y;
    color = texture2D(diffuseSampler, uv).rgb * baseTint;
    if (vMeadow.y > 0.5) color = max(color, baseTint * vec3(0.24, 0.35, 0.12));
  }

  float blade = fract(sin(dot(floor(vRoot.xz * 24.0), vec2(12.9898, 78.233))) * 43758.5453);
  color *= 0.9 + blade * 0.2;
  color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, saturation);
  float mood = fract(blade * 37.0);
  color *= mix(vec3(1.0), mix(${varietyColor(PLANT_VARIETY.cool)}, ${varietyColor(PLANT_VARIETY.warm)}, mood), variety);
  color *= mix(0.55, 1.0, smoothstep(0.0, 0.22, vHeight));
  color *= mix(1.0, 1.18, smoothstep(0.5, 1.0, vHeight));
  float tip = smoothstep(0.24, 1.0, vHeight);
#ifdef WIDE_LEAVES
  color *= mix(vec3(0.55, 0.72, 0.82), vec3(0.94, 1.0, 0.92), tip);
  color *= 0.95 + 0.12 * vLeaf;
#endif
  vec3 patchTint = mix(vec3(0.89, 1.09, 1.12), vec3(1.38, 1.04, 0.82), vMeadow.x);
  color *= mix(vec3(1.0), patchTint, vMeadow.y * (0.55 + 0.45 * tip));
  vec3 albedo = color;

  float daylight = 0.24 + 0.76 * dayness;
  color *= daylight;

  vec3 n = normalize(vNormal);
  float wrap = clamp(dot(n, lightDir) * 0.5 + 0.5, 0.0, 1.0);
  color *= 0.62 + wrap * 0.62 * dayness;
  float transmission = vMeadow.y * dayness * tip * (0.15 + 0.67 * vMeadow.z);
  color += albedo * vec3(1.5, 1.04, 0.48) * transmission;
  color *= 1.0 - max(canopyShade, vFloorShade);
  color += albedo * fireLightAt(vWorld, n, 0.0);

  ${revealBlock('color', 'vRoot', { above: '1.0', hide: '1.0', keep: '0.0', inside: '0.0', restore: '1.0' })}
  gl_FragColor = vec4(color, 1.0);
}
`;

let registered = false;

function registerShaders() {
  if (registered) return;
  registered = true;
  Effect.ShadersStore.grassVertexShader = VERTEX;
  Effect.ShadersStore.grassFragmentShader = FRAGMENT;
}

export function createGrassMaterial(scene, options) {
  registerShaders();
  const material = new ShaderMaterial(options.name || 'wildGrassMat', scene, { vertex: 'grass', fragment: 'grass' }, {
    defines: options.wideLeaves ? ['#define WIDE_LEAVES'] : [],
    attributes: ['position', 'normal', 'uv', 'uv2', 'world0', 'world1', 'world2', 'world3', 'grassBend'],
    uniforms: ['viewProjection', 'view', 'grass', 'windFlow', 'clumpHeight', 'sway', 'baseTint', 'saturation', 'variety', 'lightDir', 'dayness', 'canopyShade', 'uvFlip', 'uvScale', 'patchPick', 'groundMode', 'groundTile', ...REVEAL_UNIFORM_NAMES, ...FIRE_UNIFORM_NAMES],
    samplers: ['diffuseSampler', REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, ...FIRE_SAMPLERS],
  });
  const tint = options.tint || [1, 1, 1];
  const uvScale = Number(options.uvScale) || 1;
  material.backFaceCulling = false;
  material.setVector4('windFlow', windFlow);
  material.setFloat('clumpHeight', options.height || 0.5);
  material.setFloat('sway', Number.isFinite(options.sway) ? options.sway : 1);
  material.setColor3('baseTint', new Color3(tint[0], tint[1], tint[2]));
  material.setFloat('saturation', Number.isFinite(options.saturation) ? options.saturation : 1);
  material.setFloat('variety', options.variety || 0);
  material.setVector3('lightDir', options.lightDir);
  material.setFloat('dayness', 1);
  material.setFloat('canopyShade', 0);
  material.setFloat('uvFlip', options.texture && options.texture.invertY ? 1 : 0);
  material.setFloat('uvScale', uvScale);
  material.setFloat('patchPick', options.patchPick ? 1 : 0);
  material.setFloat('grass', options.grass ? 1 : 0);
  material.setFloat('groundMode', options.cover ? 2 : options.groundTile ? 1 : 0);
  material.setFloat('groundTile', options.groundTile || 1);
  if (options.texture) material.setTexture('diffuseSampler', options.texture);
  return material;
}
