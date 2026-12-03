// Barva kůry stromu z modelu — kůra z Meshy bývá vybledlá, šedá nebo skoro černá, tady se jí doladí jas, sytost a odstín.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const LUMA = 'vec3(0.2126, 0.7152, 0.0722)';

const BARK_CODE = `
{
  vec3 barkColor = toGammaSpace(surfaceAlbedo.rgb);
  barkColor = mix(vec3(dot(barkColor, ${LUMA})), barkColor, BARK_SATURATION) * BARK_GAIN * BARK_TINT;
  surfaceAlbedo.rgb = toLinearSpace(clamp(barkColor, 0.0, 1.0));
}
`;

export default class BarkColorPlugin extends MaterialPluginBase {

  constructor(material, setup = {}) {
    super(material, 'BarkColor', 140, { BARK_SATURATION: '1.000', BARK_GAIN: '1.000', BARK_TINT: 'vec3(1.0)' }, true, true);
    this.saturation = setup.saturation ?? 1;
    this.gain = setup.gain ?? 1;
    this.tint = setup.tint || [1, 1, 1];
  }

  getClassName() {
    return 'BarkColorPlugin';
  }

  prepareDefines(defines) {
    defines.BARK_SATURATION = this.saturation.toFixed(3);
    defines.BARK_GAIN = this.gain.toFixed(3);
    defines.BARK_TINT = `vec3(${this.tint.map((value) => value.toFixed(3)).join(', ')})`;
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return { CUSTOM_FRAGMENT_BEFORE_LIGHTS: BARK_CODE };
  }
}
