// Barva kůry stromu z modelu — kůra z Meshy bývá vybledlá, šedá nebo skoro černá, tady se jí doladí jas, sytost a odstín.
// U liány stromu (`skipLeaves`) se přebarví jen stonek, zelené listí zůstane.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';

const LUMA = 'vec3(0.2126, 0.7152, 0.0722)';

const BARK_CODE = `
{
  vec3 barkSource = toGammaSpace(surfaceAlbedo.rgb);
  vec3 barkColor = mix(vec3(dot(barkSource, ${LUMA})), barkSource, BARK_SATURATION) * BARK_GAIN * BARK_TINT;
  float barkLeaf = BARK_SKIP_LEAVES * clamp((barkSource.g - max(barkSource.r, barkSource.b)) * 12.0, 0.0, 1.0);
  surfaceAlbedo.rgb = toLinearSpace(clamp(mix(barkColor, barkSource, barkLeaf), 0.0, 1.0));
}
`;

export default class BarkColorPlugin extends MaterialPluginBase {

  constructor(material, setup = {}) {
    super(material, 'BarkColor', 140, { BARK_SATURATION: '1.000', BARK_GAIN: '1.000', BARK_TINT: 'vec3(1.0)', BARK_SKIP_LEAVES: '0.0' }, true, true);
    this.saturation = setup.saturation ?? 1;
    this.gain = setup.gain ?? 1;
    this.tint = setup.tint || [1, 1, 1];
    this.skipLeaves = Boolean(setup.skipLeaves);
  }

  getClassName() {
    return 'BarkColorPlugin';
  }

  prepareDefines(defines) {
    defines.BARK_SATURATION = this.saturation.toFixed(3);
    defines.BARK_GAIN = this.gain.toFixed(3);
    defines.BARK_TINT = `vec3(${this.tint.map((value) => value.toFixed(3)).join(', ')})`;
    defines.BARK_SKIP_LEAVES = this.skipLeaves ? '1.0' : '0.0';
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return { CUSTOM_FRAGMENT_BEFORE_LIGHTS: BARK_CODE };
  }
}
