// Svítící místa modelu (svítivá houba) — ve dne září slabě, v noci naplno a pomalu „dýchají“.
// Rytmus závisí na místě ve světě, takže sousední kusy nedýchají naráz. `tint` posune záři od barvy textury k `color`.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { nightAmount } from './nightLightPlugin.js';

const GLOW_CODE = `
{
  float glowBreath = 1.0 - GLOW_PULSE * (0.5 + 0.5 * sin(glowTime * GLOW_SPEED + dot(vPositionW.xz, vec2(0.9, 1.3))));
  vec3 glowLit = finalEmissive * mix(GLOW_DAY, GLOW_NIGHT, glowNight) * glowBreath;
  float glowPeak = max(max(glowLit.r, glowLit.g), glowLit.b);
  finalEmissive = mix(glowLit, GLOW_COLOR * glowPeak, GLOW_TINT);
}
`;

function fixed(value, fallback) {
  return (Number.isFinite(value) ? value : fallback).toFixed(3);
}

export default class GlowPlugin extends MaterialPluginBase {

  constructor(material, glow = {}) {
    super(material, 'Glow', 170, {
      GLOW_DAY: '0.000', GLOW_NIGHT: '1.000', GLOW_PULSE: '0.000', GLOW_SPEED: '1.000', GLOW_TINT: '0.000', GLOW_COLOR: 'vec3(1.0)',
    }, true, true);
    this.glow = glow;
  }

  getClassName() {
    return 'GlowPlugin';
  }

  prepareDefines(defines) {
    defines.GLOW_DAY = fixed(this.glow.day, 0);
    defines.GLOW_NIGHT = fixed(this.glow.night, 1);
    defines.GLOW_PULSE = fixed(this.glow.pulse, 0);
    defines.GLOW_SPEED = fixed(this.glow.speed, 1);
    defines.GLOW_TINT = fixed(this.glow.tint, 0);
    const [r, g, b] = this.glow.color || [1, 1, 1];
    defines.GLOW_COLOR = `vec3(${fixed(r, 1)}, ${fixed(g, 1)}, ${fixed(b, 1)})`;
  }

  getUniforms() {
    return {
      ubo: [
        { name: 'glowNight', size: 1, type: 'float' },
        { name: 'glowTime', size: 1, type: 'float' },
      ],
    };
  }

  bindForSubMesh(ubo) {
    ubo.updateFloat('glowNight', nightAmount());
    ubo.updateFloat('glowTime', performance.now() / 1000);
  }

  getCustomCode(shaderType) {
    if (shaderType !== 'fragment') return null;
    return { CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: GLOW_CODE };
  }
}
