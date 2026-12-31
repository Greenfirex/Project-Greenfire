// Jeden vítr pro celý ostrov. Směr a síla se mění v čase, čelo poryvu putuje po krajině.
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { signedNoise, smoothstep } from './noise.js';

const X = 0.8;
const Z = 0.6;
const WAVE = 0.6;
const CROSS = 0.42;
const CURL = 0.2;
const PERIOD = 2 * Math.PI / CURL;
const MAIN_WAVE = 0.75;
const SIDE_WAVE = 0.32;
const GUST_START = -0.42;
const GUST_PEAK = 0.94;
let elapsed = 0;
export const windFlow = new Vector4(X, Z, 0, 0);
export const windMotion = { time: 0, variation: 0, flutter: 0 };

export function advanceWind(dt, scale) {
  elapsed += dt;
  const storm = smoothstep(1.5, 3.5, scale);
  windMotion.variation = signedNoise(elapsed * 0.79, 12.3);
  const speed = 1 + windMotion.variation * 0.23;
  windMotion.time += dt * (0.86 + scale * 0.14) * speed;
  const turn = 0.45 * signedNoise(elapsed * 0.16, 3.8) + 0.16 * Math.sin(elapsed * 0.49);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const lull = smoothstep(-0.66, 0.18, signedNoise(elapsed * 0.24, 5) + 0.25 * windMotion.variation);
  const gain = scale * (0.12 + 0.88 * lull + storm * (0.45 - 0.6 * lull));
  windMotion.flutter = Math.min(gain, 2.15);
  windFlow.x = (X * cos - Z * sin) * gain;
  windFlow.y = (Z * cos + X * sin) * gain;
  windFlow.z = (windFlow.z + dt * (1.7 + 0.95 * scale) * speed) % PERIOD;
  windFlow.w = (windFlow.w + dt * (4.4 + 0.9 * scale) * speed) % (2 * Math.PI);
}

export function gustCode(point, delay) {
  return `
    float windPhase = dot(${point}, vec2(${X * WAVE}, ${Z * WAVE})) - windFlow.z + ${delay};
    float windRipple = sin(dot(${point}, vec2(${-Z * CROSS}, ${X * CROSS})) - windFlow.z * ${CURL});
    float windGust = smoothstep(${GUST_START}, ${GUST_PEAK}, sin(windPhase + windRipple) * ${MAIN_WAVE} + windRipple * ${SIDE_WAVE});
  `;
}

export function flowerGust(x, z) {
  const phase = (x * X + z * Z) * WAVE - windFlow.z;
  const ripple = Math.sin((z * X - x * Z) * CROSS - windFlow.z * CURL);
  return smoothstep(GUST_START, GUST_PEAK, Math.sin(phase + ripple) * MAIN_WAVE + ripple * SIDE_WAVE);
}
