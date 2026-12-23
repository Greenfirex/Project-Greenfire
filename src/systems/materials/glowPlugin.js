// Svítící místa modelu (svítivá houba) — ve dne září slabě, v noci naplno a pomalu „dýchají“.
// Rytmus závisí na místě ve světě, takže sousední kusy nedýchají naráz. `tint` posune záři od barvy textury k `color`.
// `shimmer` přidá dovnitř plynoucí víry a blýskající třpytky (tekutina v lektvaru); drží se jen míst, která sama září.
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { nightAmount } from './nightLightPlugin.js';

const SHIMMER_FUNCTIONS = `
#ifdef GLOW_SHIMMERS
float glowHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float glowSparks(vec3 p) {
  vec3 cell = floor(p);
  float seed = glowHash(cell);
  vec3 middle = 0.3 + 0.4 * vec3(glowHash(cell + 7.0), glowHash(cell + 19.0), glowHash(cell + 31.0));
  float spot = smoothstep(0.42, 0.05, length(fract(p) - middle));
  float blink = pow(0.5 + 0.5 * sin(glowTime * (1.5 + 2.5 * seed) + seed * 40.0), 6.0);
  return spot * blink * step(0.35, seed);
}
#endif
`;

const GLOW_CODE = `
{
  float glowBreath = 1.0 - GLOW_PULSE * (0.5 + 0.5 * sin(glowTime * GLOW_SPEED + dot(vPositionW.xz, vec2(0.9, 1.3))));
  vec3 glowLit = finalEmissive * mix(GLOW_DAY, GLOW_NIGHT, glowNight) * glowBreath;
  float glowPeak = max(max(glowLit.r, glowLit.g), glowLit.b);
  finalEmissive = mix(glowLit, GLOW_COLOR * glowPeak, GLOW_TINT);
#ifdef GLOW_SHIMMERS
  float liquid = smoothstep(0.01, 0.06, glowPeak);
  vec3 inward = normalize(vPositionW - vEyePosition.xyz);
  vec3 deep = vPositionW + inward * 0.05;
  float flow = sin(deep.y * 38.0 - glowTime * 0.9 + 2.2 * sin(deep.x * 27.0 + glowTime * 0.6) + 1.8 * sin(deep.z * 31.0 - glowTime * 0.5));
  finalEmissive *= 1.0 + 0.45 * flow * liquid;
  float sparks = glowSparks((vPositionW + inward * 0.02) * 34.0 - vec3(0.0, glowTime * 0.35, 0.0))
    + 0.7 * glowSparks(deep * 52.0 + vec3(glowTime * 0.2, -glowTime * 0.5, 0.0));
  finalEmissive += vec3(1.0, 0.62, 0.32) * sparks * liquid * GLOW_SHIMMER;
#endif
}
`;

function fixed(value, fallback) {
  return (Number.isFinite(value) ? value : fallback).toFixed(3);
}

export default class GlowPlugin extends MaterialPluginBase {

  constructor(material, glow = {}) {
    super(material, 'Glow', 170, {
      GLOW_DAY: '0.000', GLOW_NIGHT: '1.000', GLOW_PULSE: '0.000', GLOW_SPEED: '1.000', GLOW_TINT: '0.000', GLOW_COLOR: 'vec3(1.0)',
      GLOW_SHIMMERS: false, GLOW_SHIMMER: '0.000',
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
    defines.GLOW_SHIMMERS = this.glow.shimmer > 0;
    defines.GLOW_SHIMMER = fixed(this.glow.shimmer, 0);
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
    return { CUSTOM_FRAGMENT_DEFINITIONS: SHIMMER_FUNCTIONS, CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: GLOW_CODE };
  }
}
