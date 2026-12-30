// Pohyb žáby přímo na grafické kartě — vybere sedící nebo skákající tvar, sedící dýchá a nafukuje hrdlo.
// Model má oba tvary v jednom: sedící má texturu v levé půlce obrázku, skákající v pravé.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const DEFINITIONS = `
  attribute vec4 frogPose;
`;

const POSE_CODE = `
  bool frogLeaps = frogPose.y > 0.5;
  bool frogStretched = uv.x > 0.5;
  if (frogLeaps != frogStretched) {
    positionUpdated = vec3(0.0);
  } else if (!frogLeaps) {
    float frogThroat = smoothstep(0.31, 0.2, positionUpdated.y) * smoothstep(0.1, 0.24, positionUpdated.z)
      * smoothstep(0.21, 0.12, abs(positionUpdated.x));
    vec3 frogFrom = positionUpdated - vec3(0.0, 0.26, 0.29);
    positionUpdated += frogFrom * frogThroat * (frogPose.z * 0.9 + 0.08 * sin(frogPose.x));
    positionUpdated.y += smoothstep(0.12, 0.3, positionUpdated.y) * 0.008 * sin(frogPose.x);
  }
`;

export default class FrogBodyPlugin extends MaterialPluginBase {

  static pose = { attribute: 'frogPose', time: null, definitions: DEFINITIONS, code: POSE_CODE };

  constructor(material) {
    super(material, 'FrogBody', 210, {}, true, true);
  }

  getClassName() {
    return 'FrogBodyPlugin';
  }

  getAttributes(attributes) {
    attributes.push('frogPose');
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: DEFINITIONS,
      CUSTOM_VERTEX_UPDATE_POSITION: POSE_CODE,
    };
  }
}
