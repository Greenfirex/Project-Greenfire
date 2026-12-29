// Mávání motýlích křídel přímo na grafické kartě — motýl posílá jen úhel, v jakém křídla zrovna drží.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const DEFINITIONS = `
  attribute vec4 butterflyPose;
`;

const POSE_CODE = `
  float butterflyReach = abs(positionUpdated.x) - 0.026;
  bool butterflyFeeler = positionUpdated.z > 0.16 && abs(positionUpdated.x) < 0.1;
  if (butterflyReach > 0.0 && !butterflyFeeler) {
    float butterflySide = positionUpdated.x < 0.0 ? -1.0 : 1.0;
    float butterflyAngle = butterflyPose.x * (positionUpdated.z < 0.0 ? 0.92 : 1.0);
    positionUpdated.x = butterflySide * (0.026 + butterflyReach * cos(butterflyAngle));
    positionUpdated.y += butterflyReach * sin(butterflyAngle);
  }
`;

export default class ButterflyWingsPlugin extends MaterialPluginBase {

  static pose = { attribute: 'butterflyPose', time: null, definitions: DEFINITIONS, code: POSE_CODE };

  constructor(material) {
    super(material, 'ButterflyWings', 210, {}, true, true);
  }

  getClassName() {
    return 'ButterflyWingsPlugin';
  }

  getAttributes(attributes) {
    attributes.push('butterflyPose');
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: DEFINITIONS,
      CUSTOM_VERTEX_UPDATE_POSITION: POSE_CODE,
    };
  }
}
