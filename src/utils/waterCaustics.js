// Kaustika — světelná síť od vln; kreslí se na dno pod vodou.
export function causticGlsl() {
  return `
float causticHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float causticNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = causticHash(i);
  float b = causticHash(i + vec2(1.0, 0.0));
  float c = causticHash(i + vec2(0.0, 1.0));
  float d = causticHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float causticPattern(vec2 p, float time) {
  vec2 warp = vec2(causticNoise(p * 0.21), causticNoise(p * 0.21 + 31.7)) * 1.6;
  vec2 q = mod((p + warp) * 1.15, 6.2831853) - 250.0;
  vec2 i = q;
  float sum = 1.0;
  for (int n = 0; n < 4; n++) {
    float t = time * 0.7 * (1.0 - 3.5 / float(n + 1));
    i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    sum += 1.0 / length(vec2(q.x / (sin(i.x + t) * 200.0), q.y / (cos(i.y + t) * 200.0)));
  }
  float net = abs(1.17 - pow(sum / 4.0, 1.4));
  return min(pow(net, 8.0), 1.5);
}
`;
}
