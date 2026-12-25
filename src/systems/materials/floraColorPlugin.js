// Doplněk materiálu rostliny — srovná barvu listí a přidá společné doladění všech rostlin.
// Listí pozná podle toho, že je zelenější než okolí; zbytek (kůra, plody) dostane vlastní korekci kůry.
// S „variety“ dostane každá rostlina podle svého místa trochu teplejší nebo chladnější zelenou.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { FLORA_GRADE, PLANT_VARIETY } from '../../data/catalogs/floraColor.js';

const LEAF_MASK_GAIN = '12.0';
const LUMA = 'vec3(0.2126, 0.7152, 0.0722)';

const gradeCode = (read, write) => `
{
  vec3 floraColor = ${read};
  float floraLeaf = clamp((floraColor.g - max(floraColor.r, floraColor.b)) * ${LEAF_MASK_GAIN}, 0.0, 1.0);
  floraColor *= mix(FLORA_BARK_TINT, FLORA_LEAF_TINT, floraLeaf);
  floraColor = mix(vec3(dot(floraColor, ${LUMA})), floraColor, FLORA_SATURATION);
#ifdef FLORA_VARIED
  floraColor *= mix(vec3(1.0), mix(${vec3(PLANT_VARIETY.cool)}, ${vec3(PLANT_VARIETY.warm)}, vFloraMood), floraLeaf * FLORA_VARIETY);
#endif
  floraColor *= FLORA_GRADE_GAIN;
  floraColor = mix(vec3(dot(floraColor, ${LUMA})), floraColor, FLORA_GRADE_SATURATION);
  ${write}(clamp(floraColor, 0.0, 1.0));
}
`;

const VERTEX_CODE = {
  CUSTOM_VERTEX_DEFINITIONS: `#ifdef FLORA_VARIED
varying float vFloraMood;
#endif`,
  CUSTOM_VERTEX_MAIN_END: `#ifdef FLORA_VARIED
#ifdef INSTANCES
vec2 floraSpot = finalWorld[3].xz;
#else
vec2 floraSpot = world[3].xz;
#endif
vFloraMood = fract(sin(dot(floor(floraSpot * 8.0), vec2(12.9898, 78.233))) * 43758.5453);
#endif`,
};
const FRAGMENT_DEFINITIONS = `#ifdef FLORA_VARIED
varying float vFloraMood;
#endif`;

function vec3(values) {
  return `vec3(${values.map((value) => value.toFixed(3)).join(', ')})`;
}

export default class FloraColorPlugin extends MaterialPluginBase {

  constructor(material, setup = {}) {
    super(material, 'FloraColor', 150, {
      FLORA_LEAF_TINT: 'vec3(1.0)',
      FLORA_BARK_TINT: 'vec3(1.0)',
      FLORA_SATURATION: '1.000',
      FLORA_VARIED: false,
      FLORA_VARIETY: '0.000',
      FLORA_GRADE_GAIN: 'vec3(1.0)',
      FLORA_GRADE_SATURATION: '1.000',
    }, true, true);
    this.leafTint = setup.leafTint || [1, 1, 1];
    this.barkTint = setup.barkTint || [1, 1, 1];
    this.saturation = Number.isFinite(setup.saturation) ? setup.saturation : 1;
    this.variety = setup.variety || 0;
    this.pbr = material.getClassName() === 'PBRMaterial';
  }

  getClassName() {
    return 'FloraColorPlugin';
  }

  prepareDefines(defines) {
    const { brightness, warmth, saturation } = FLORA_GRADE;
    defines.FLORA_LEAF_TINT = vec3(this.leafTint);
    defines.FLORA_BARK_TINT = vec3(this.barkTint);
    defines.FLORA_SATURATION = this.saturation.toFixed(3);
    defines.FLORA_VARIED = this.variety > 0;
    defines.FLORA_VARIETY = this.variety.toFixed(3);
    defines.FLORA_GRADE_GAIN = vec3([brightness * (1 + warmth * 0.5), brightness, brightness * (1 - warmth)]);
    defines.FLORA_GRADE_SATURATION = saturation.toFixed(3);
  }

  getCustomCode(shaderType) {
    if (shaderType === 'vertex') return VERTEX_CODE;
    if (shaderType !== 'fragment') return null;
    if (this.pbr) {
      return { CUSTOM_FRAGMENT_DEFINITIONS: FRAGMENT_DEFINITIONS, CUSTOM_FRAGMENT_BEFORE_LIGHTS: gradeCode('toGammaSpace(surfaceAlbedo.rgb)', 'surfaceAlbedo.rgb = toLinearSpace') };
    }
    return { CUSTOM_FRAGMENT_DEFINITIONS: FRAGMENT_DEFINITIONS, CUSTOM_FRAGMENT_UPDATE_DIFFUSE: gradeCode('baseColor.rgb', 'baseColor.rgb = ') };
  }
}
