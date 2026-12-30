// Pohyb ptáka (papoušek, racek) a netopýra přímo na grafické kartě — sedícímu natáčí a sklání hlavu, letícímu mává křídly.
// Model má oba tvary v jednom: sedící má texturu v levé půlce obrázku, letící v pravé, a kreslí se jen jeden.
// Čísla od ptáka: natočení hlavy nebo fáze mávnutí, zda letí, sklon hlavy nebo síla mávání a vlastní posun.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const DEFINITIONS = `
  attribute vec4 birdPose;
`;

const POSE_CODE = `
  bool birdFlies = birdPose.y > 0.5;
  bool birdWinged = uv.x > 0.5;
  if (birdFlies != birdWinged) {
    positionUpdated = vec3(0.0);
  } else if (birdFlies) {
    float birdSide = positionUpdated.x < 0.0 ? -1.0 : 1.0;
    float birdReach = max(0.0, abs(positionUpdated.x) - 0.07);
    if (birdReach > 0.0 && positionUpdated.z > -0.24) {
      float birdInner = min(birdReach, 0.2);
      float birdOuter = birdReach - birdInner;
      float birdArm = 0.1 + sin(birdPose.x) * 0.75 * birdPose.z;
      float birdHand = birdArm + sin(birdPose.x - 1.1) * 0.55 * birdPose.z;
      positionUpdated.x = birdSide * (0.07 + birdInner * cos(birdArm) + birdOuter * cos(birdHand));
      positionUpdated.y += birdInner * sin(birdArm) + birdOuter * sin(birdHand);
    }
  } else {
    float birdNeck = smoothstep(0.38, 0.45, positionUpdated.y) * step(0.0, positionUpdated.z);
    float birdYaw = birdPose.x * birdNeck;
    vec2 birdHead = vec2(positionUpdated.x, positionUpdated.z - 0.165);
    positionUpdated.x = birdHead.x * cos(birdYaw) + birdHead.y * sin(birdYaw);
    positionUpdated.z = 0.165 - birdHead.x * sin(birdYaw) + birdHead.y * cos(birdYaw);
    float birdLean = birdPose.z * smoothstep(0.12, 0.34, positionUpdated.y);
    vec2 birdTrunk = vec2(positionUpdated.z, positionUpdated.y - 0.2);
    positionUpdated.z = birdTrunk.x * cos(birdLean) + birdTrunk.y * sin(birdLean);
    positionUpdated.y = 0.2 - birdTrunk.x * sin(birdLean) + birdTrunk.y * cos(birdLean);
  }
`;

export default class BirdPosePlugin extends MaterialPluginBase {

  static pose = { attribute: 'birdPose', time: null, definitions: DEFINITIONS, code: POSE_CODE };

  constructor(material) {
    super(material, 'BirdPose', 210, {}, true, true);
  }

  getClassName() {
    return 'BirdPosePlugin';
  }

  getAttributes(attributes) {
    attributes.push('birdPose');
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: DEFINITIONS,
      CUSTOM_VERTEX_UPDATE_POSITION: POSE_CODE,
    };
  }
}
