// Denní jas obrazu — hotový snímek ve dne jemně zesvětlí, oteplí a přidá mu barvy, jako když se ladí fotka.
// V noci a v jeskyni nedělá nic, za oblačna a pod korunami působí slaběji. Čísla má mapa (dayNight.grade).
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { Effect } from '@babylonjs/core/Materials/effect';

const CAVE_FADE_SECONDS = 1.5;
const FRAGMENT = `
precision highp float;

varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec3 lift;
uniform float saturation;

void main(void) {
  vec4 source = texture2D(textureSampler, vUV);
  vec3 color = 1.0 - pow(1.0 - clamp(source.rgb, 0.0, 1.0), lift);
  float grey = dot(color, vec3(0.3, 0.59, 0.11));
  gl_FragColor = vec4(clamp(mix(vec3(grey), color, saturation), 0.0, 1.0), source.a);
}
`;

export default class DaylightGradeSystem {

  constructor() {
    this.look = null;
    this.pass = null;
    this.strength = 0;
    this.open = 1;
  }

  create(camera, look) {
    this.look = look || null;
    if (!this.look || this.pass) return;
    Effect.ShadersStore.daylightGradeFragmentShader = FRAGMENT;
    this.pass = new PostProcess('daylightGrade', 'daylightGrade', ['lift', 'saturation'], null, 1.0, camera);
    this.pass.onApply = (effect) => {
      const { lift, warmth, saturation } = this.look;
      const at = (channel) => 1 + (lift * warmth[channel] - 1) * this.strength;
      effect.setFloat3('lift', at(0), at(1), at(2));
      effect.setFloat('saturation', 1 + (saturation - 1) * this.strength);
    };
  }

  update(dt, { day, cloud, shade, cave }) {
    if (!this.look) return;
    const step = Math.max(0, dt) / CAVE_FADE_SECONDS;
    this.open = cave ? Math.max(0, this.open - step) : Math.min(1, this.open + step);
    this.strength = day * this.open * (1 - this.look.cloudCut * cloud) * (1 - this.look.shadeCut * shade);
  }
}
