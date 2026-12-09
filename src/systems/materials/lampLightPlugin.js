// Světla luceren v běžných materiálech — každá lucerna venku nasvítí okolí, i když na ni nezbylo žádné ze světel se stínem.
// Výpočet je stejný jako u bodového světla v daném druhu materiálu, takže předání do světla se stínem není vidět.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RegisterMaterialPlugin } from '@babylonjs/core/Materials/materialPluginManager';
import { LAMP_LIGHTS, LAMP_UNIFORM_NAMES, LAMP_UNIFORMS, lampLightLoop } from '../../utils/fireGlsl.js';

const AFTER_LIGHTS = '!aggShadow=aggShadow\\/numLights;';
const STANDARD_CODE = `$0
#ifdef LIGHT0
${lampLightLoop('diffuseBase', 'vPositionW', 'normalW', '0.0')}
#endif
`;
const PBR_CODE = `$0
#ifdef LIGHT0
${lampLightLoop('diffuseBase', 'vPositionW', 'normalW', '0.0', 'computeDistanceLightFalloff(lampRay, lampDist * lampDist, lampPos.w, 1.0 / (lampPos.w * lampPos.w))', '(1.0 / PI)')}
#endif
`;

export const LAMP_STATE = Object.fromEntries(LAMP_UNIFORM_NAMES.map((name) => [name, new Float32Array(LAMP_LIGHTS * 4)]));
export const LAMP_STAMP = { count: 0 };

class LampLightPlugin extends MaterialPluginBase {

  constructor(material) {
    super(material, 'LampLight', 190, {}, true, false);
    this.doNotSerialize = true;
    this.registerForExtraEvents = true;
    this._enable(true);
  }

  getClassName() {
    return 'LampLightPlugin';
  }

  getUniforms() {
    return { externalUniforms: LAMP_UNIFORM_NAMES };
  }

  hardBindForSubMesh(ubo, scene, engine, subMesh) {
    const effect = subMesh.effect;
    if (!effect || effect.lampStamp === LAMP_STAMP.count) return;
    effect.lampStamp = LAMP_STAMP.count;
    for (const name of LAMP_UNIFORM_NAMES) effect.setArray4(name, LAMP_STATE[name]);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: LAMP_UNIFORMS,
      [AFTER_LIGHTS]: this._material.getClassName() === 'PBRMaterial' ? PBR_CODE : STANDARD_CODE,
    };
  }
}

RegisterMaterialPlugin('LampLight', (material) => {
  const kind = material.getClassName();
  return kind === 'StandardMaterial' || kind === 'PBRMaterial' ? new LampLightPlugin(material) : null;
});
