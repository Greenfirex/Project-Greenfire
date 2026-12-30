// Kmitání vážčích křídel přímo na grafické kartě — přední a zadní pár drží každý svůj úhel.
// Křídla se kreslí jen v každém druhém bodě obrazovky, takže vypadají průsvitně.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const DEFINITIONS = `
  attribute vec4 dragonflyPose;
`;

const VARYING = 'varying float vDragonflyGlass;';

const POSE_CODE = `
  float dragonflyReach = abs(positionUpdated.x) - 0.03;
  if (dragonflyReach > 0.0 && positionUpdated.y > 0.032 && positionUpdated.z > 0.0 && positionUpdated.z < 0.285) {
    float dragonflySide = positionUpdated.x < 0.0 ? -1.0 : 1.0;
    float dragonflyAngle = positionUpdated.z > 0.1665 ? dragonflyPose.x : dragonflyPose.y;
    positionUpdated.x = dragonflySide * (0.03 + dragonflyReach * cos(dragonflyAngle));
    positionUpdated.y += dragonflyReach * sin(dragonflyAngle);
  }
`;

const GLASS_CODE = `
  vDragonflyGlass = step(0.06, abs(position.x)) * step(0.03, position.y) * step(position.z, 0.285);
`;

const GLASS_CUT = `
  if (vDragonflyGlass > 0.5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;
`;

export default class DragonflyWingsPlugin extends MaterialPluginBase {

  static pose = { attribute: 'dragonflyPose', time: null, definitions: DEFINITIONS, code: POSE_CODE };

  constructor(material) {
    super(material, 'DragonflyWings', 210, {}, true, true);
  }

  getClassName() {
    return 'DragonflyWingsPlugin';
  }

  getAttributes(attributes) {
    attributes.push('dragonflyPose');
  }

  getCustomCode(shaderType) {
    if (shaderType === 'fragment') {
      return { CUSTOM_FRAGMENT_DEFINITIONS: VARYING, CUSTOM_FRAGMENT_MAIN_BEGIN: GLASS_CUT };
    }
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: `${DEFINITIONS}\n${VARYING}`,
      CUSTOM_VERTEX_UPDATE_POSITION: POSE_CODE,
      CUSTOM_VERTEX_MAIN_END: GLASS_CODE,
    };
  }
}
