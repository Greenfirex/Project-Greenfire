// Pohyb ještěrky přímo na grafické kartě — vlnění těla a ocasu, střídání nohou a pokyvování hlavou.
// Každá ještěrka posílá čtyři čísla: kde je v kroku, jak moc běží, jak zvedá hlavu a vlastní posun.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const DEFINITIONS = `
  attribute vec4 lizardPose;
`;

const BODY_CODE = `
  float lizardZ = positionUpdated.z;
  float lizardSide = positionUpdated.x < 0.0 ? -1.0 : 1.0;
  float lizardLeg = smoothstep(0.055, 0.115, abs(positionUpdated.x));
  float lizardStep = lizardPose.x + (lizardZ > -0.01 ? 0.0 : 3.1416) + lizardSide * 1.5708;
  positionUpdated.z += sin(lizardStep) * 0.055 * lizardLeg * lizardPose.y;
  positionUpdated.y += max(0.0, cos(lizardStep)) * 0.045 * lizardLeg * lizardPose.y;
  float lizardTail = clamp((0.02 - lizardZ) / 0.72, 0.0, 1.0);
  float lizardWave = 0.016 + 0.085 * lizardTail;
  positionUpdated.x += sin(lizardPose.x + lizardZ * 9.0) * lizardWave * lizardPose.y;
  float lizardRest = sin(lizardPose.w) * 0.17 + sin(lizardTime * 0.8 + lizardPose.w * 3.0) * 0.03;
  positionUpdated.x += lizardRest * lizardTail * lizardTail * (1.0 - 0.7 * lizardPose.y);
  positionUpdated.y += smoothstep(-0.12, 0.25, lizardZ) * (1.0 - lizardLeg) * lizardPose.z * 0.05;
`;

export default class LizardBodyPlugin extends MaterialPluginBase {

  static pose = { attribute: 'lizardPose', time: 'lizardTime', definitions: DEFINITIONS, code: BODY_CODE };

  constructor(material) {
    super(material, 'LizardBody', 210, {}, true, true);
  }

  getClassName() {
    return 'LizardBodyPlugin';
  }

  getAttributes(attributes) {
    attributes.push('lizardPose');
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'lizardTime', size: 1, type: 'float' },
      ],
    };
  }

  bindForSubMesh(ubo) {
    ubo.updateFloat('lizardTime', performance.now() / 1000);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'vertex') return null;
    return {
      CUSTOM_VERTEX_DEFINITIONS: DEFINITIONS,
      CUSTOM_VERTEX_UPDATE_POSITION: BODY_CODE,
    };
  }
}
