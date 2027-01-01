// Barevné podoby drobných zvířat — přebarví části modelu, které poznají podle původního odstínu.
// Zobák, břicho a jiná málo sytá místa zůstanou, stínování a kresba také.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { lookLimits } from '../../utils/animalLooks.js';

const VARYING = 'varying vec2 vAnimalLook;';
const HUE_EDGE = 8;
const SHADE_FROM = 0.86;
const SHADE_SPREAD = 0.24;

const FRAGMENT_DEFINITIONS = `
${VARYING}
float animalZone(float hue, float hueStart, float hueEnd) {
  float middle = (hueStart + hueEnd) * 0.5;
  float gap = abs(mod(hue - middle + 540.0, 360.0) - 180.0);
  float reach = (hueEnd - hueStart) * 0.5;
  return 1.0 - smoothstep(reach - ${HUE_EDGE.toFixed(1)}, reach + ${HUE_EDGE.toFixed(1)}, gap);
}
`;

function vec3(hex) {
  const { r, g, b } = Color3.FromHexString(hex);
  return `vec3(${[r, g, b].map((value) => value.toFixed(4)).join(', ')})`;
}

function choose(values) {
  return values.reduceRight((rest, value, index) => (rest ? `(vAnimalLook.x < ${index}.5 ? ${value} : ${rest})` : value), '');
}

function vertexCode(attribute, looks) {
  const limits = lookLimits(looks).slice(0, -1);
  const steps = limits.map((limit) => `step(${limit.toFixed(5)}, animalPick)`);
  return `
  float animalPick = fract(${attribute}.w);
  vAnimalLook = vec2(${['0.0', ...steps].join(' + ')}, ${SHADE_FROM} + ${SHADE_SPREAD} * fract(${attribute}.w * 7.31));
`;
}

function fragmentCode({ zones, looks }) {
  const paints = zones.map(({ from, to, value }, index) => `
  animalPainted = mix(animalPainted, ${choose(looks.map((look) => vec3(look.paints[index])))} * animalTop / ${value.toFixed(3)},
    animalZone(animalHue, ${from.toFixed(1)}, ${to.toFixed(1)}) * animalVivid);`).join('');
  return `
{
  vec3 animalColor = toGammaSpace(surfaceAlbedo.rgb);
  float animalTop = max(animalColor.r, max(animalColor.g, animalColor.b));
  float animalSpan = animalTop - min(animalColor.r, min(animalColor.g, animalColor.b));
  float animalVivid = smoothstep(0.38, 0.55, animalSpan / max(animalTop, 0.001));
  float animalDivide = max(animalSpan, 0.001);
  float animalHue = 60.0 * (animalTop == animalColor.r ? (animalColor.g - animalColor.b) / animalDivide
    : animalTop == animalColor.g ? 2.0 + (animalColor.b - animalColor.r) / animalDivide
    : 4.0 + (animalColor.r - animalColor.g) / animalDivide);
  vec3 animalPainted = animalColor;${paints}
  surfaceAlbedo.rgb = toLinearSpace(clamp(animalPainted * vAnimalLook.y, 0.0, 1.0));
}
`;
}

export default class AnimalColorsPlugin extends MaterialPluginBase {

  constructor(material, attribute, colors) {
    super(material, 'AnimalColors', 211, {}, true, false);
    this.vertex = {
      CUSTOM_VERTEX_DEFINITIONS: VARYING,
      CUSTOM_VERTEX_MAIN_END: vertexCode(attribute, colors.looks),
    };
    this.fragment = {
      CUSTOM_FRAGMENT_DEFINITIONS: FRAGMENT_DEFINITIONS,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: fragmentCode(colors),
    };
    this._enable(true);
  }

  getClassName() {
    return 'AnimalColorsPlugin';
  }

  getCustomCode(shaderType) {
    if (shaderType === 'vertex') return this.vertex;
    return shaderType === 'fragment' ? this.fragment : null;
  }
}
