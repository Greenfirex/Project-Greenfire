// Slunce u vchodu a poletující prach v jeho paprscích i ve světle pochodně.
// Zrnka kolem pochodně zůstávají v prostoru, plamen je jen postupně osvětluje.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { smoothstep } from '../utils/noise.js';
import { REVEAL_UNIFORMS, REVEAL_UNIFORM_NAMES, REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER } from '../utils/revealGlsl.js';

const LAYERS = 12;
const MOTES = 48;
const TORCH_MOTES = 168;
const VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform mat4 view;
uniform vec4 opening;
uniform vec4 frame;
uniform vec3 sunlight;
uniform float seconds;
uniform float pixel;
uniform vec4 flame;
uniform float strength;
uniform float floorY;
varying vec3 point;
varying vec2 local;
varying vec3 beam;
varying float dust;
float seed(float n) {
  return fract(sin(n * 17.73) * 15731.31);
}
void main() {
  local = position.xy;
  float id = position.z;
  if (id < 0.0) {
    float phase = seconds * (0.25 + seed(id) * 0.36) + id;
    vec3 anchor = vec3(seed(id), seed(id - 211.0), seed(id - 413.0)) * 6.0;
    anchor += vec3(0.17 * sin(phase), 0.06 * sin(phase * 0.7) - seconds * (0.024 + 0.03 * seed(id - 51.0)), 0.13 * cos(phase));
    vec3 offset = mod(anchor - flame.xyz + 3.0, 6.0) - 3.0;
    point = flame.xyz + offset;
    float above = point.y - floorY;
    float falloff = (1.0 - smoothstep(0.45, 2.95, length(offset))) * smoothstep(0.06, 0.44, above) * (1.0 - smoothstep(2.4, 2.95, above));
    dust = -falloff * flame.w * (0.12 + 0.24 * seed(id - 19.0));
    beam = vec3(0.0);
    float radius = clamp(pixel * 1.28, 0.008, 0.025) * (0.72 + seed(id - 32.0) * 0.66);
    point += (vec3(local.x, local.y * 2.0 - 1.0, 0.0) * mat3(view)) * radius;
    gl_Position = dust < -0.003 ? viewProjection * vec4(point, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  if (strength <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 across = vec3(-frame.y, 0.0, frame.x);
  float distanceInLight = 4.5;
  float travel = local.y * distanceInLight;
  float side = local.x;
  float height = id * opening.w;
  dust = 0.0;
  if (id > 1.0) {
    float phase = seconds * (0.32 + seed(id) * 0.38) + id;
    travel = (0.05 + 0.86 * seed(id + 81.0)) * distanceInLight + 0.1 * sin(phase);
    side = seed(id + 52.0) * 1.8 - 0.9 + 0.18 * cos(phase);
    height = opening.w * fract(seed(id + 17.0) - seconds * (0.012 + seed(id) * 0.014)) + 0.045 * sin(phase);
    dust = 0.24 + 0.36 * seed(id + 9.0);
  }
  point = opening.xyz + sunlight * travel + across * (side * frame.z);
  beam = vec3(side, (height - sunlight.y * travel) / opening.w, travel / distanceInLight);
  point.y = opening.y + height;
  if (dust > 0.0) {
    float radius = clamp(pixel * 1.45, 0.009, 0.027) * (0.75 + seed(id + 32.0) * 0.65);
    point += (vec3(local.x, local.y * 2.0 - 1.0, 0.0) * mat3(view)) * radius;
  }
  gl_Position = viewProjection * vec4(point, 1.0);
}`;

const FRAGMENT = `
precision highp float;
uniform vec3 tint;
uniform vec3 flameTint;
uniform float strength;
uniform vec4 opening;
varying vec3 point;
varying vec2 local;
varying vec3 beam;
varying float dust;
${REVEAL_UNIFORMS}
void main() {
  if (dust < 0.0) {
    vec2 p = vec2(local.x, local.y * 2.0 - 1.0);
    float alpha = -dust * (1.0 - smoothstep(0.0, 1.0, dot(p, p)));
    gl_FragColor = vec4(flameTint, alpha * (1.0 - revealSightHidden(point)));
    return;
  }
  float arch = beam.y + 0.12 * beam.x * beam.x;
  float light = (1.0 - smoothstep(0.52, 1.0, abs(beam.x))) * (1.0 - smoothstep(0.76, 1.0, arch));
  light *= smoothstep(0.0, 0.34, point.y - opening.y);
  light *= smoothstep(0.0, 0.1, beam.z) * (1.0 - smoothstep(0.38, 1.0, beam.z));
  if (light <= 0.0) discard;
  float density = (0.012 + 0.007 * sin(beam.x * 8.0 + beam.y * 3.0)) * smoothstep(0.0, 0.65, beam.y);
  if (dust > 0.0) {
    vec2 p = vec2(local.x, local.y * 2.0 - 1.0);
    density = dust * (1.0 - smoothstep(0.0, 1.0, dot(p, p)));
  }
  gl_FragColor = vec4(tint, light * density * strength * (1.0 - revealSightHidden(point)));
}`;

export default class CaveSunlight {
  constructor(scene) {
    this.scene = scene;
    this.seconds = 0;
    this.flame = new Vector4();
  }

  build() {
    const material = new ShaderMaterial('caveSunlight', this.scene, { vertexSource: VERTEX, fragmentSource: FRAGMENT }, {
      attributes: ['position'],
      uniforms: ['viewProjection', 'view', 'opening', 'frame', 'sunlight', 'strength', 'tint', 'seconds', 'pixel', 'flame', 'flameTint', 'floorY', ...REVEAL_UNIFORM_NAMES],
      samplers: [REVEAL_SAMPLER, REVEAL_SIGHT_SAMPLER],
      needAlphaBlending: true,
    });
    material.alphaMode = Constants.ALPHA_ADD;
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    const mesh = new Mesh('caveSunlight', this.scene);
    const data = new VertexData();
    data.positions = [];
    data.indices = [];
    for (let i = 0; i < LAYERS + MOTES + TORCH_MOTES; i++) {
      const id = i < LAYERS ? (i + 0.5) / LAYERS : i < LAYERS + MOTES ? i + 1 : -(i + 1);
      const a = i * 4;
      data.positions.push(-1, 0, id, 1, 0, id, 1, 1, id, -1, 1, id);
      data.indices.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    data.applyToMesh(mesh);
    mesh.material = material;
    mesh.metadata = { skipShadow: true, noReflection: true };
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    this.mesh = mesh;
  }

  update(dt, player, opening, frame, sun, weather, amount, torch) {
    let strength = 0;
    if (player && sun && frame.z && amount > 0) {
      const facing = -sun.direction.x * frame.x - sun.direction.z * frame.y;
      const distance = Math.hypot(player.x - opening.x, player.z - opening.z);
      strength = amount * frame.w * smoothstep(0.22, 0.65, facing) * (1 - smoothstep(8, 13, distance))
        * (1 - smoothstep(0.12, 0.92, weather.cloud)) * (1 - weather.rain) * (1 - 0.65 * weather.fog);
    }
    const glow = player && torch?.visible && torch.source.intensity > 0 ? amount * torch.strength : 0;
    if (strength < 0.001 && glow <= 0) {
      this.mesh?.setEnabled(false);
      return;
    }
    if (!this.mesh) this.build();
    this.mesh.setEnabled(true);
    this.seconds += dt;
    const camera = this.scene.activeCamera;
    const material = this.mesh.material;
    if (glow > 0) {
      const { x, y, z, color } = torch.source;
      this.flame.set(x, y, z, glow);
      material.setColor3('flameTint', color);
      material.setFloat('floorY', player.y);
    } else this.flame.w = 0;
    material.setVector4('flame', this.flame);
    material.setVector4('opening', opening);
    material.setVector4('frame', frame);
    if (sun) {
      material.setVector3('sunlight', sun.direction);
      material.setColor3('tint', sun.diffuse);
    }
    material.setFloat('strength', strength);
    material.setFloat('seconds', this.seconds);
    material.setFloat('pixel', Math.abs(camera.orthoTop - camera.orthoBottom) / this.scene.getEngine().getRenderHeight());
  }
}
