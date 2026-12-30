// Rentgen v materiálech — přidá běžným materiálům mizení a ztmavení z revealGlsl.js.
// Terén nad podlahou patra zmizí stejně ve hře i v editoru, venku zůstane jen osvětlené okolí vchodu; modely mizí, pokud nepatří hráči nebo tvorům v jeho patře.
// Kdo leze po žebříku skrz strop jeskyně, a žebřík, u kterého hráč stojí, se řezem nad podlahou neuříznou a skála je nezakryje (`revealThrough`).
// Slunce a obloha se v jeskyni tlumí od vchodu dovnitř — u terénu jeskyně vždy, u modelů, když jsou v podzemí.
// Průhled ke kameře vyřezává terén, rámy vchodů a modely kromě tvorů; dno řezu je vidět jen skrz díru.
// Propast a láva pod nohama se posuzují z výšky očí, jinak by je zakryl okraj, na kterém hráč stojí; stěny viděné zezadu zůstanou ve tmě.
// Materiály označené jako koruna stromu (`markCanopy`) se kolem postavy rozpustí.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { Material } from '@babylonjs/core/Materials/material';
import { REVEAL_UNIFORMS, REVEAL_UNIFORM_NAMES, REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER, revealBlock, sightRiseByHeight, sightPointOf } from '../../utils/revealGlsl.js';
import { CELL_SIZE } from '../../utils/gridMath.js';

const REVEAL_RULES = { above: 'REVEAL_ABOVE', hide: 'REVEAL_HIDE', keep: 'REVEAL_KEEP', inside: 'REVEAL_INSIDE', restore: 'REVEAL_RESTORE', column: 'REVEAL_COLUMN', far: 'REVEAL_FAR', sight: 'REVEAL_SIGHT', sightHide: 'REVEAL_SIGHT_HIDE', rise: 'REVEAL_RISE', point: 'REVEAL_POINT', cameraCut: 'REVEAL_CAMERA_CUT', peek: 'REVEAL_PEEK', peekOnly: 'REVEAL_PEEK_ONLY', canopy: 'REVEAL_CANOPY', reach: 'REVEAL_REACH' };
const REVEAL_CODE_STANDARD = revealBlock('color', 'vPositionW', REVEAL_RULES, 'normalW');
const REVEAL_CODE_PBR = revealBlock('finalColor', 'vPositionW', REVEAL_RULES);
const KEEP_UNIFORM = 'revealKeep';
const CREATURE_UNIFORM = 'revealCreature';
const UNDER_UNIFORM = 'revealUnder';
const THROUGH_UNIFORM = 'revealThrough';
const WALL_CUT = 'revealCavePlayer(vPositionW, vEyePosition.xyz, vec2(1.35, 2.0))';
const wallCut = editorCut => `(revealSightDepth.w > 0.5 ? ${WALL_CUT} : ${editorCut})`;
const BASE_VARYING = 'vRevealBase';
const CANOPY_CUT = `revealCanopyAt(vPositionW, ${BASE_VARYING})`;
const RISE_BY_HEIGHT = sightRiseByHeight('vPositionW');
const POINT_BY_HEIGHT = sightPointOf('vPositionW');
const DAYLIGHT_THROUGH_DOOR = `
float revealDaylightOpen = 1.0;
float revealSkyOpen = 1.0;
if (REVEAL_INSIDE > 0.5 || revealUnder > 0.5) {
  vec4 revealDaylightOwn;
  vec4 revealDaylightSample = revealSampleAt(vPositionW, revealDaylightOwn);
  revealDaylightOpen = revealDoorGlow(revealDaylightOwn, revealDaylightSample.y);
  revealSkyOpen = revealDaylightOpen;
  #ifdef COASTAL_TILE
  if (revealDaylightOwn.a > 0.5) revealSkyOpen = revealDaylightSample.z * revealParams.x;
  #endif
}
`;
const DAYLIGHT_POINT = '!#define CUSTOM_LIGHT(((((\\d+)))))_COLOR';
const DAYLIGHT_GATE = `#if defined(DIRLIGHT$1)
diffuse$2.rgb *= revealDirectSun(vPositionW, -light$3.vLightData.xyz, revealDaylightOpen);
#elif defined(HEMILIGHT$4)
diffuse$5.rgb *= revealSkyOpen;
#endif
`;
const DIRECT_SUN = `
uniform vec4 revealSunOpening;
uniform vec4 revealSunFrame;
float revealDirectSun(vec3 point, vec3 sun, float lightThroughDoor) {
  if (revealSunFrame.z <= 0.0 || revealSunFrame.w <= 0.0 || lightThroughDoor <= 0.0 || lightThroughDoor >= 1.0) return lightThroughDoor;
  vec3 offset = point - revealSunOpening.xyz;
  float depth = -dot(offset.xz, revealSunFrame.xy);
  float facing = dot(sun.xz, revealSunFrame.xy);
  if (depth <= 0.0 || facing <= 0.0) return lightThroughDoor;
  vec3 hit = offset + sun * (depth / max(facing, 0.001));
  float side = abs(dot(hit.xz, vec2(-revealSunFrame.y, revealSunFrame.x)));
  float edge = min(revealSunFrame.z - side, min(hit.y, revealSunOpening.w - hit.y));
  float through = smoothstep(-0.15, 0.12, edge) * smoothstep(0.0, 0.3, facing);
  return lightThroughDoor + 0.8 * lightThroughDoor * (1.0 - lightThroughDoor) * through * revealSunFrame.w;
}
`;
const DEFAULT_DEFINES = { REVEAL_ABOVE: '0.0', REVEAL_HIDE: '0.0', REVEAL_KEEP: '1.0', REVEAL_INSIDE: '0.0', REVEAL_RESTORE: '0.0', REVEAL_COLUMN: '0.0', REVEAL_FAR: '0.0', REVEAL_SIGHT: '1.0', REVEAL_SIGHT_HIDE: '0.0', REVEAL_RISE: '0.0',REVEAL_POINT: 'vPositionW', REVEAL_CAMERA_CUT: '0.0', REVEAL_PEEK: '0.0', REVEAL_PEEK_ONLY: '0.0', REVEAL_CANOPY: '0.0', REVEAL_REACH: '1.0' };
const DEFINE_FALLBACKS = Object.entries(DEFAULT_DEFINES).map(([name, value]) => `#ifndef ${name}\n#define ${name} ${value}\n#endif`).join('\n');
const CHASM_PLUGINS = ['DeepCave', 'Lava'];
const seenIntoChasm = belowEyes => `(vPositionW.y < revealSightEye.y - ${belowEyes} && revealChasmBack(vPositionW, vEyePosition.xyz) < 0.5)`;
const overChasmEdge = point => `(${seenIntoChasm('0.5')} ? vec3(vPositionW.x, revealSightEye.y, vPositionW.z) : ${point})`;
const CHASM_BACK = `
float revealChasmBack(vec3 point, vec3 eye) {
  vec2 back = normalize(eye.xz - point.xz);
  for (int index = 0; index < 4; index += 1) {
    vec2 grid = (point.xz + back * (0.75 + float(index))) / ${CELL_SIZE.toFixed(1)} - revealMapMin.xy;
    if (texture2D(${REVEAL_SAMPLER}, (floor(grid + 0.5) + 0.5) / revealMapMin.zw).a > 0.5) return 1.0;
  }
  return 0.0;
}
`;
const KIND_DEFINES = {
  caveCut: { above: '(localCeiling ? 1.0 : step(revealParams.y + 0.9, vPositionW.y))', hide: '0.0', keep: '1.0', inside: '1.0', restore: '0.0', far: '1.0', cameraCut: 'revealCavePlayer(vPositionW, vEyePosition.xyz, vec2(0.43, 0.88))', point: 'mix(vPositionW, revealSightEye.xyz, min(1.0, 2.4 / max(0.01, distance(vPositionW.xz, revealSightEye.xz))))' },
  cave: { above: '1.0', hide: '0.0', keep: '1.0', inside: '1.0', restore: '0.0', far: '1.0', cameraCut: `(step(revealCenter.y + 1.8, vPositionW.y) * ${WALL_CUT})` },
  caveWall: { above: '1.0', hide: '0.0', keep: '1.0', inside: '1.0', restore: '0.0', far: '1.0', cameraCut: wallCut('(gl_FrontFacing ? 1.0 : 0.0)') },
  caveRing: { above: '1.0', hide: '0.0', keep: '1.0', inside: '1.0', restore: '0.0', far: '1.0', cameraCut: wallCut('revealCaveAhead(vPositionW, vEyePosition.xyz)') },
  caveDress: { above: '1.0', hide: '0.0', keep: '1.0', inside: '1.0', restore: '0.0', far: '1.0', cameraCut: wallCut(`revealRockBehind(${BASE_VARYING}, vEyePosition.xyz)`),
    point: `mix(${POINT_BY_HEIGHT}, revealSightEye.xyz, min(1.0, 0.45 / max(0.01, distance(vPositionW.xz, revealSightEye.xz))))` },
  ceiling: { above: '1.0', hide: '1.0', keep: '1.0', inside: '0.0', restore: '0.0' },
  terrain: { above: '0.0', hide: KEEP_UNIFORM, keep: '0.0', inside: '0.0', restore: '0.0', column: '1.0', peek: '1.0' },
  backdrop: { above: '0.0', hide: '0.0', keep: '1.0', inside: '0.0', restore: '0.0', sight: '0.0' },
  frame: { above: 'step(cutY + 0.9, vPositionW.y)', hide: '0.0', keep: '0.55', inside: '0.0', restore: '0.0', peek: '1.0' },
  peekCap: { above: '0.0', hide: '0.0', keep: '1.0', inside: '0.0', restore: '0.0', peekOnly: '1.0' },
  overlay: { above: 'step(revealParams.y, vPositionW.y)', hide: '0.0', keep: '1.0', inside: '0.0', restore: '0.0', sight: '0.0' },
  model: { above: `(1.0 - ${THROUGH_UNIFORM})`, hide: `(1.0 - ${KEEP_UNIFORM})`, keep: KEEP_UNIFORM, inside: '0.0', restore: '1.0', sight: `(1.0 - ${THROUGH_UNIFORM})`, sightHide: `mix(${CREATURE_UNIFORM}, 1.0, revealSightDepth.w)`, rise: `(${sightRiseByHeight(BASE_VARYING, '1.0')} * revealSightBlocked(vPositionW))`, point: sightPointOf(BASE_VARYING, '1.0'), peek: `(1.0 - ${CREATURE_UNIFORM})` },
};
KIND_DEFINES.caveBat = { ...KIND_DEFINES.model, cameraCut: WALL_CUT };

export function markCanopy(material) {
  if (!material || isCanopy(material)) return;
  material.metadata = { ...(material.metadata || {}), canopy: true };
  material.markAsDirty(Material.AllDirtyFlag);
}

function isCanopy(material) {
  return Boolean(material.metadata && material.metadata.canopy);
}

export default class RevealPlugin extends MaterialPluginBase {

  constructor(material, state, kind) {
    super(material, 'Reveal', 950, { ...DEFAULT_DEFINES, REVEAL_SET: 'none' }, true, false);
    this.doNotSerialize = true;
    this.registerForExtraEvents = true;
    this.state = state;
    this.kind = kind;
    this._enable(true);
  }

  getClassName() {
    return 'RevealPlugin';
  }

  prepareDefines(defines) {
    const kind = KIND_DEFINES[this.kind];
    defines.REVEAL_ABOVE = kind.above;
    defines.REVEAL_HIDE = kind.hide;
    defines.REVEAL_KEEP = kind.keep;
    defines.REVEAL_INSIDE = kind.inside;
    defines.REVEAL_RESTORE = kind.restore;
    defines.REVEAL_COLUMN = kind.column || '0.0';
    defines.REVEAL_FAR = kind.far || '0.0';
    defines.REVEAL_SIGHT = kind.sight || '1.0';
    defines.REVEAL_SIGHT_HIDE = kind.sightHide || '0.0';
    const surfaceSight = this._material.metadata?.surfaceSight;
    defines.REVEAL_RISE = surfaceSight ? '0.0' : kind.rise || RISE_BY_HEIGHT;
    defines.REVEAL_POINT = surfaceSight ? POINT_BY_HEIGHT : kind.point || POINT_BY_HEIGHT;
    const chasm = CHASM_PLUGINS.some((name) => this._material.pluginManager.getPlugin(name));
    if (chasm) defines.REVEAL_POINT = overChasmEdge(defines.REVEAL_POINT);
    defines.REVEAL_REACH = chasm ? `(${seenIntoChasm('2.5')} ? 1.6 : 1.0)` : '1.0';
    defines.REVEAL_CAMERA_CUT = kind.cameraCut || '0.0';
    defines.REVEAL_PEEK = kind.peek || '0.0';
    defines.REVEAL_PEEK_ONLY = kind.peekOnly || '0.0';
    defines.REVEAL_CANOPY = this.kind === 'model' && isCanopy(this._material) ? CANOPY_CUT : '0.0';
    defines.REVEAL_SET = this._material.pluginManager._plugins.map((plugin) => plugin.name).join('_');
  }

  getSamplers(samplers) {
    samplers.push(REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER);
  }

  getUniforms() {
    return { externalUniforms: [...REVEAL_UNIFORM_NAMES, KEEP_UNIFORM, CREATURE_UNIFORM, UNDER_UNIFORM, THROUGH_UNIFORM, 'revealSunOpening', 'revealSunFrame'] };
  }

  hardBindForSubMesh(ubo, scene, engine, subMesh) {
    const effect = subMesh.effect;
    if (!effect) return;
    const { center, amount, cut, sightFade, floor, kept, map, mapMin, sightMap, sightEye, sightDepth, sightFog, peek, peekEye } = this.state;
    effect.setVector3('revealCenter', center);
    effect.setFloat4('revealParams', amount, cut, sightFade, floor);
    effect.setTexture(REVEAL_SAMPLER, map);
    effect.setVector4('revealMapMin', mapMin);
    effect.setVector4('revealSunOpening', this.state.sunOpening);
    effect.setVector4('revealSunFrame', this.state.sunFrame);
    effect.setTexture(REVEAL_SIGHT_SAMPLER, sightMap);
    effect.setVector4('revealSightEye', sightEye);
    effect.setVector4('revealSightDepth', sightDepth);
    effect.setVector4('revealExitView', this.state.exitView);
    effect.setColor3('revealSightFog', sightFog);
    effect.setVector4('revealPeek', peek);
    effect.setVector4('revealPeekEye', peekEye);
    effect.setVector4('revealCanopy', this.state.canopy);
    effect.setFloat('revealCanopyAll', this.state.canopyAll);
    effect.setFloat(KEEP_UNIFORM, kept.has(subMesh.getMesh()) ? 1 : 0);
    effect.setFloat(CREATURE_UNIFORM, this.state.creatures.has(subMesh.getMesh()) ? 1 : 0);
    effect.setFloat(THROUGH_UNIFORM, this.state.through.has(subMesh.getMesh()) ? this.state.throughShare : 0);
    effect.setFloat(UNDER_UNIFORM, this.state.underground.has(subMesh.getMesh()) ? 1 : 0);
  }

  getCustomCode(shaderType) {
    if (shaderType === 'vertex') {
      return {
        CUSTOM_VERTEX_DEFINITIONS: `varying vec3 ${BASE_VARYING};`,
        CUSTOM_VERTEX_MAIN_END: `#ifdef INSTANCES
${BASE_VARYING} = (finalWorld * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#else
${BASE_VARYING} = (world * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
#endif`,
      };
    }
    if (shaderType !== 'fragment') return null;
    const definitions = `${DEFINE_FALLBACKS}\n${REVEAL_UNIFORMS}\n${CHASM_BACK}\n${DIRECT_SUN}\nuniform float ${KEEP_UNIFORM};
uniform float ${CREATURE_UNIFORM};
uniform float ${UNDER_UNIFORM};
uniform float ${THROUGH_UNIFORM};
varying vec3 ${BASE_VARYING};`;
    if (this._material.getClassName() !== 'StandardMaterial') {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: definitions,
        CUSTOM_FRAGMENT_BEFORE_LIGHTS: DAYLIGHT_THROUGH_DOOR,
        [DAYLIGHT_POINT]: DAYLIGHT_GATE,
        CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: REVEAL_CODE_PBR,
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: definitions,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: DAYLIGHT_THROUGH_DOOR,
      [DAYLIGHT_POINT]: DAYLIGHT_GATE,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: REVEAL_CODE_STANDARD,
    };
  }
}
