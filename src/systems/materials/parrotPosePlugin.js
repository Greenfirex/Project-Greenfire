// Pohyb papouška přímo na grafické kartě — sedícímu natáčí a sklání hlavu, letícímu mává křídly.
// Model má oba tvary v jednom: sedící má texturu v levé půlce obrázku, letící v pravé, a kreslí se jen jeden.
// Čísla od papouška: natočení hlavy nebo fáze mávnutí, zda letí, sklon hlavy nebo síla mávání a vlastní posun.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const DEFINITIONS = `
  attribute vec4 parrotPose;
`;

const POSE_CODE = `
  bool parrotFlies = parrotPose.y > 0.5;
  bool parrotWinged = uv.x > 0.5;
  if (parrotFlies != parrotWinged) {
    positionUpdated = vec3(0.0);
  } else if (parrotFlies) {
    float parrotSide = positionUpdated.x < 0.0 ? -1.0 : 1.0;
    float parrotReach = max(0.0, abs(positionUpdated.x) - 0.07);
    if (parrotReach > 0.0 && positionUpdated.z > -0.24) {
      float parrotInner = min(parrotReach, 0.2);
      float parrotOuter = parrotReach - parrotInner;
      float parrotArm = 0.1 + sin(parrotPose.x) * 0.75 * parrotPose.z;
      float parrotHand = parrotArm + sin(parrotPose.x - 1.1) * 0.55 * parrotPose.z;
      positionUpdated.x = parrotSide * (0.07 + parrotInner * cos(parrotArm) + parrotOuter * cos(parrotHand));
      positionUpdated.y += parrotInner * sin(parrotArm) + parrotOuter * sin(parrotHand);
    }
  } else {
    float parrotNeck = smoothstep(0.38, 0.45, positionUpdated.y) * step(0.0, positionUpdated.z);
    float parrotYaw = parrotPose.x * parrotNeck;
    vec2 parrotHead = vec2(positionUpdated.x, positionUpdated.z - 0.165);
    positionUpdated.x = parrotHead.x * cos(parrotYaw) + parrotHead.y * sin(parrotYaw);
    positionUpdated.z = 0.165 - parrotHead.x * sin(parrotYaw) + parrotHead.y * cos(parrotYaw);
    float parrotLean = parrotPose.z * smoothstep(0.12, 0.34, positionUpdated.y);
    vec2 parrotTrunk = vec2(positionUpdated.z, positionUpdated.y - 0.2);
    positionUpdated.z = parrotTrunk.x * cos(parrotLean) + parrotTrunk.y * sin(parrotLean);
    positionUpdated.y = 0.2 - parrotTrunk.x * sin(parrotLean) + parrotTrunk.y * cos(parrotLean);
  }
`;

export default class ParrotPosePlugin extends MaterialPluginBase {

  static pose = { attribute: 'parrotPose', time: null, definitions: DEFINITIONS, code: POSE_CODE };

  constructor(material) {
    super(material, 'ParrotPose', 210, {}, true, true);
  }

  getClassName() {
    return 'ParrotPosePlugin';
  }

  getAttributes(attributes) {
    attributes.push('parrotPose');
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: DEFINITIONS,
      CUSTOM_VERTEX_UPDATE_POSITION: POSE_CODE,
    };
  }
}
