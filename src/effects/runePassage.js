// Průchod runovým kamenem — svítící kruh se znakem se během soustředění vykreslí na zemi, při odchodu z něj vyšlehne sloup světla
// a rázová vlna; při příchodu sloup naopak zhasíná. Kruh kopíruje terén, všechno jen svítí a po dohasnutí se samo uklidí.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';
import { RUNE_INK, RUNE_SPARKS } from '../data/catalogs/runes.js';

const COLOR = Color3.FromHexString(RUNE_INK.color);
const TEXTURE_SIZE = 1024;
const DISC = { reach: 4.6, circle: 1.75, rows: 22, steps: 56, lift: 0.07, maxStep: 0.9 };
const PILLAR = { height: 11, core: 0.42, mantle: 1.15 };
const LIGHT = { range: 11, charge: 0.7, flash: 3.2, height: 1.4 };
const WAVE_SECONDS = 0.75;
const RISE_SECONDS = 0.28;
const PILLAR_FADE = { from: 0.75, seconds: 0.9 };
const RING_FADE = { from: 0.7, seconds: 1.8 };
const STOP_SECONDS = 0.7;
const SWIRL = {
  boxHeight: 0.1, capacity: 420, rate: 170, size: [0.04, 0.1], life: [0.9, 1.5], rise: [0.7, 1.7], spread: 1.15, drift: 0.05, colors: RUNE_SPARKS,
};
const BURST = {
  boxHeight: 1.6, capacity: 260, rate: 0, size: [0.05, 0.15], life: [0.6, 1.4], rise: [1.4, 4.2], spread: 0.3, drift: 0.9, colors: RUNE_SPARKS,
};
const BURST_COUNT = 220;

const DISC_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vSpot;
varying float vShown;
void main() {
  vSpot = uv;
  vShown = color.a;
  gl_Position = viewProjection * world * vec4(position, 1.0);
}
`;

const DISC_FRAGMENT = `
precision highp float;
uniform sampler2D signs;
uniform vec3 tint;
uniform float circle;
uniform float draw;
uniform float glow;
uniform float heat;
uniform float spin;
uniform float wave;
uniform float reach;
varying vec2 vSpot;
varying float vShown;
vec2 turned(vec2 p, float a) {
  float s = sin(a);
  float c = cos(a);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}
float inked(vec2 p, bool outer) {
  vec4 ink = texture2D(signs, p / (circle * 2.0) + 0.5);
  return outer ? ink.r : ink.g;
}
void main() {
  float far = length(vSpot);
  float inside = 1.0 - smoothstep(circle * 0.97, circle, far);
  float turn = atan(vSpot.y, vSpot.x) / 6.2831853 + 0.5;
  float edge = draw * 1.08;
  float shownOuter = 1.0 - smoothstep(edge - 0.06, edge, turn);
  float tip = exp(-pow((turn - edge + 0.03) / 0.03, 2.0)) * step(draw, 0.995);
  float bloom = smoothstep(0.3, 1.0, draw) * circle * 0.75;
  float shownInner = 1.0 - smoothstep(bloom - 0.12, bloom, far);
  float outer = inked(turned(vSpot, spin), true) * shownOuter * (1.0 + tip * 3.0);
  float inner = inked(vSpot, false) * shownInner;
  float line = (outer + inner) * inside;
  float haze = exp(-far * far / (circle * circle * 0.55)) * (0.1 + 0.55 * heat) * draw;
  float ring = wave < 1.0 ? exp(-pow((far - wave * reach) / (0.12 + 0.3 * wave), 2.0)) * pow(1.0 - wave, 1.4) : 0.0;
  vec3 lit = mix(tint, vec3(1.0), clamp(line * line * 0.35 + heat * 0.5, 0.0, 0.9)) * line * (0.9 + heat);
  gl_FragColor = vec4((lit + tint * haze) * glow + mix(tint, vec3(1.0), 0.35) * ring * 0.9, 1.0) * vShown;
}
`;

const PILLAR_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
varying vec2 vUV;
varying float vFacing;
void main() {
  vUV = uv;
  vec3 toward = normalize((view * world * vec4(normal, 0.0)).xyz);
  vFacing = abs(toward.z) / max(0.001, length(toward));
  gl_Position = viewProjection * world * vec4(position, 1.0);
}
`;

const PILLAR_FRAGMENT = `
precision highp float;
uniform vec3 tint;
uniform float strength;
uniform float white;
uniform float time;
varying vec2 vUV;
varying float vFacing;
float strand(float turns, float speed, float shift) {
  float wave = sin(vUV.x * 6.2831853 * turns + sin(vUV.y * 5.0 - time * speed + shift) * 0.9 + shift);
  return pow(0.5 + 0.5 * wave, 5.0) * (0.55 + 0.45 * sin(vUV.y * 16.0 - time * speed * 3.0 + shift * 4.0));
}
void main() {
  float tall = pow(clamp(1.0 - vUV.y, 0.0, 1.0), 1.5) * smoothstep(0.0, 0.015, vUV.y + 0.008);
  float body = pow(vFacing, 1.7);
  float streaks = strand(5.0, 5.0, 0.0) + strand(9.0, 8.0, 1.7);
  float light = (body * (0.3 + 0.6 * white) + streaks * 0.4 * smoothstep(0.0, 0.5, vFacing)) * tall * strength;
  gl_FragColor = vec4(mix(tint, vec3(1.0), white) * light, 1.0);
}
`;

const sharedByScene = new WeakMap();

function strokeSign(ctx, sign, x, y, size, turn, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size / 24, size / 24);
  ctx.translate(-12, -12);
  ctx.lineWidth = width;
  ctx.stroke(sign);
  ctx.restore();
}

function signsTexture(scene) {
  const texture = new DynamicTexture('runePassageSigns', TEXTURE_SIZE, scene, true);
  const ctx = texture.getContext();
  const middle = TEXTURE_SIZE / 2;
  const sign = new window.Path2D(RUNE_INK.sign);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const circle = (radius, width) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(middle, middle, radius, 0, Math.PI * 2);
    ctx.stroke();
  };
  for (const [blur, strength] of [[26, 200], [0, 255]]) {
    ctx.shadowBlur = blur;
    ctx.strokeStyle = `rgb(${strength}, 0, 0)`;
    ctx.shadowColor = '#f00';
    circle(middle * 0.93, 7);
    circle(middle * 0.72, 4);
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const reach = middle * 0.825;
      strokeSign(ctx, sign, middle + Math.cos(angle) * reach, middle + Math.sin(angle) * reach, middle * 0.17, angle + Math.PI / 2, 2);
      for (const share of [-0.25, 0, 0.25]) {
        const mark = angle + Math.PI / 8 + share * 0.35;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(middle + Math.cos(mark) * middle * 0.79, middle + Math.sin(mark) * middle * 0.79);
        ctx.lineTo(middle + Math.cos(mark) * middle * 0.86, middle + Math.sin(mark) * middle * 0.86);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = `rgb(0, ${strength}, 0)`;
    ctx.shadowColor = '#0f0';
    strokeSign(ctx, sign, middle, middle, middle * 1.05, Math.PI, 0.8);
  }
  texture.update();
  return texture;
}

function sharedFor(scene) {
  if (sharedByScene.has(scene)) return sharedByScene.get(scene);
  Effect.ShadersStore.runeDiscVertexShader = DISC_VERTEX;
  Effect.ShadersStore.runeDiscFragmentShader = DISC_FRAGMENT;
  Effect.ShadersStore.runePillarVertexShader = PILLAR_VERTEX;
  Effect.ShadersStore.runePillarFragmentShader = PILLAR_FRAGMENT;
  const made = { signs: signsTexture(scene), sparks: fireParticleTexture(scene, 'runePassageSparks') };
  sharedByScene.set(scene, made);
  return made;
}

function glowing(scene, name, attributes, uniforms, samplers = []) {
  const material = new ShaderMaterial(name, scene, { vertex: name, fragment: name }, {
    attributes, uniforms: ['world', 'viewProjection', ...uniforms], samplers, needAlphaBlending: true,
  });
  material.alphaMode = Constants.ALPHA_ADD;
  material.disableDepthWrite = true;
  material.backFaceCulling = false;
  material.setColor3('tint', COLOR);
  return material;
}

function discMesh(scene, origin, groundAt) {
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  for (let row = 0; row <= DISC.rows; row += 1) {
    const reach = (row / DISC.rows) * DISC.reach;
    for (let step = 0; step <= DISC.steps; step += 1) {
      const angle = (step / DISC.steps) * Math.PI * 2;
      const x = Math.cos(angle) * reach;
      const z = Math.sin(angle) * reach;
      const height = groundAt(origin.x + x, origin.z + z) - origin.y;
      const level = Number.isFinite(height) && Math.abs(height) <= DISC.maxStep;
      positions.push(x, (level ? height : 0) + DISC.lift, z);
      uvs.push(x, z);
      colors.push(1, 1, 1, level ? 1 : 0);
      if (row === DISC.rows || step === DISC.steps) continue;
      const a = row * (DISC.steps + 1) + step;
      const b = a + DISC.steps + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const mesh = new Mesh('runePassageDisc', scene);
  const data = new VertexData();
  Object.assign(data, { positions, uvs, colors, indices });
  data.applyToMesh(mesh);
  mesh.hasVertexAlpha = true;
  return mesh;
}

function eased(share) {
  const t = Math.max(0, Math.min(1, share));
  return t * t * (3 - 2 * t);
}

export function createRunePassage(scene, origin, { groundAt, level = 0, dayness = 0, arriving = false, onLight }) {
  const shared = sharedFor(scene);
  const root = new TransformNode('runePassage', scene);
  root.position.set(origin.x, origin.y, origin.z);
  const disc = discMesh(scene, origin, groundAt);
  disc.material = glowing(scene, 'runeDisc', ['position', 'uv', 'color'], ['tint', 'circle', 'draw', 'glow', 'heat', 'spin', 'wave', 'reach'], ['signs']);
  disc.material.zOffset = -2;
  disc.material.setTexture('signs', shared.signs);
  disc.material.setFloat('circle', DISC.circle);
  disc.material.setFloat('reach', DISC.reach);
  const pillars = [PILLAR.mantle, PILLAR.core].map((radius, index) => {
    const mesh = CreateCylinder('runePassagePillar', { height: PILLAR.height, diameter: radius * 2, tessellation: 40, cap: Mesh.NO_CAP }, scene);
    mesh.position.y = PILLAR.height / 2;
    mesh.material = glowing(scene, 'runePillar', ['position', 'normal', 'uv'], ['view', 'tint', 'strength', 'white', 'time']);
    mesh.material.setFloat('white', index ? 0.8 : 0.15);
    return mesh;
  });
  for (const mesh of [disc, ...pillars]) {
    mesh.parent = root;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
  }
  const swirl = fireLayer(scene, 'runePassageSwirl', root, shared.sparks, SWIRL, new Vector3(0, 0.8, 0));
  const burst = fireLayer(scene, 'runePassageBurst', root, shared.sparks, BURST, new Vector3(0, -1.2, 0));
  const source = { x: origin.x, y: origin.y + LIGHT.height, z: origin.z, intensity: 0, color: COLOR, range: LIGHT.range, shadow: 'none', lead: true, level };
  const dim = 1 - 0.65 * dayness;
  let time = 0;
  let draw = arriving ? 1 : 0;
  let glow = arriving ? 1 : 0;
  let struck = -1;
  let stopped = false;
  let gone = false;

  const strike = () => {
    if (struck >= 0) return;
    struck = 0;
    draw = 1;
    glow = 1;
    swirl.stop();
    burst.manualEmitCount = BURST_COUNT;
    burst.start();
  };

  const place = () => {
    const rise = struck < 0 ? 0 : arriving ? 1 : eased(struck / RISE_SECONDS);
    const pillar = rise * (1 - eased((struck - PILLAR_FADE.from) / PILLAR_FADE.seconds));
    const flash = struck < 0 ? 0 : Math.exp(-struck * 2.6);
    const shown = glow * (struck < 0 ? 1 : 1 - eased((struck - RING_FADE.from) / RING_FADE.seconds));
    disc.material.setFloat('draw', draw);
    disc.material.setFloat('glow', shown);
    disc.material.setFloat('heat', struck < 0 ? draw ** 4 * 0.35 : flash);
    disc.material.setFloat('spin', time * (0.25 + draw * 0.35));
    disc.material.setFloat('wave', struck < 0 ? 1 : Math.min(1, struck / WAVE_SECONDS));
    for (const mesh of pillars) {
      const width = 0.35 + 0.65 * pillar + flash * 0.15;
      mesh.scaling.set(width, 1, width);
      mesh.material.setFloat('strength', pillar);
      mesh.material.setFloat('time', time);
    }
    source.intensity = (LIGHT.charge * draw * shown + LIGHT.flash * pillar) * dim;
    if (stopped && glow <= 0) gone = true;
    if (struck >= RING_FADE.from + RING_FADE.seconds) gone = true;
  };

  onLight(source, true);
  if (arriving) strike();
  else swirl.start();
  place();

  return {
    strike,
    update(seconds, progress) {
      time += seconds;
      if (struck >= 0) struck += seconds;
      else if (stopped) glow = Math.max(0, glow - seconds / STOP_SECONDS);
      else {
        draw = Math.max(draw, Math.min(1, progress / 0.85));
        glow = Math.min(1, glow + seconds / 0.4);
        swirl.emitRate = SWIRL.rate * draw;
      }
      place();
    },
    stop() {
      stopped = true;
      swirl.stop();
    },
    done() {
      return gone;
    },
    dispose() {
      onLight(source, false);
      swirl.dispose(false);
      burst.dispose(false);
      for (const mesh of [disc, ...pillars]) {
        mesh.material.dispose();
        mesh.dispose(false, false);
      }
      root.dispose();
    },
  };
}
