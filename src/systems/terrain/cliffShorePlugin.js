// Doplněk skály a hlíny — těsně nad hladinou kámen ztmavne a leskne se, jako by byl mokrý od vody.
// Výšku hladiny si nese každý kámen i kus stěny s sebou; kde voda není, zůstane suchý.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

export const SHORE_ATTRIBUTE = 'cliffShore';
const LEVEL_SHIFT = 1000;

export function shoreMark(level) {
  return Number.isFinite(level) ? level + LEVEL_SHIFT : 0;
}

export default class CliffShorePlugin extends MaterialPluginBase {

  constructor(material) {
    super(material, 'CliffShore', 205, {}, true, true);
  }

  getClassName() {
    return 'CliffShorePlugin';
  }

  getAttributes(attributes) {
    attributes.push(SHORE_ATTRIBUTE);
  }

  getCustomCode(shaderType) {
    if (shaderType === 'vertex') {
      return {
        CUSTOM_VERTEX_DEFINITIONS: `attribute float ${SHORE_ATTRIBUTE};\nvarying float vCliffShore;`,
        CUSTOM_VERTEX_MAIN_END: `vCliffShore = ${SHORE_ATTRIBUTE};`,
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `varying float vCliffShore;
float shoreRagged(vec2 p) {
  return 0.5 + 0.25 * sin(p.x * 1.7 + sin(p.y * 1.3) * 1.2) + 0.25 * sin(p.x * 4.1 + p.y * 2.3);
}`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
float shoreWet = 0.0;
if (vCliffShore > 0.5) {
  float shoreAbove = vPositionW.y - (vCliffShore - ${LEVEL_SHIFT.toFixed(1)});
  shoreWet = 1.0 - smoothstep(0.55, 0.95, shoreAbove - shoreRagged(vec2(vPositionW.x + vPositionW.z, vPositionW.y)) * 0.35);
  baseColor.rgb *= mix(vec3(1.0), vec3(0.46, 0.49, 0.52), shoreWet);
}
`,
      '!vec3 specularColor=vSpecularColor\\.rgb;': 'vec3 specularColor = vSpecularColor.rgb + vec3(0.22, 0.24, 0.26) * shoreWet;',
    };
  }
}
