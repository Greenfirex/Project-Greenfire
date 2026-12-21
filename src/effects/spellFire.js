// Ohnivé kouzlo — koule držená nad dlaní, výbuch jisker při zásahu, obláček kouře po vyhasnutí a plameny s jiskrami na hořícím tvorovi.
// Koule i hořící tvor svítí levným světlem bez stínu (`source`, přidělí ho systém světel ohně); tvor mihotavě.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';

const CORE_SIZE = 0.11;
const CORE_COLOR = new Color3(1, 0.85, 0.45);
const LIGHT_COLOR = new Color3(1, 0.55, 0.2);
const LIGHT_RANGE = 5;
const LIGHT_POWER = 1.1;
const FIRE_COLORS = [[1, 0.85, 0.45], [1, 0.45, 0.08], [0.4, 0.08, 0.02]];
const HELD_FLAMES = { boxHeight: 0.04, capacity: 160, rate: 110, size: [0.06, 0.13], life: [0.2, 0.38], rise: [0.15, 0.35], spread: 0.035, drift: 0.4, colors: FIRE_COLORS };
const HELD_HALO = { boxHeight: 0, capacity: 30, rate: 50, size: [0.26, 0.36], life: [0.07, 0.12], rise: [0, 0.02], spread: 0.005, drift: 0, colors: [[1, 0.6, 0.2], [0.9, 0.35, 0.08], [0.3, 0.06, 0.01]] };
const SPARKS = { boxHeight: 0.1, capacity: 90, rate: 0, size: [0.07, 0.2], life: [0.25, 0.55], rise: [1.2, 3.2], spread: 0.08, drift: 1, colors: FIRE_COLORS };
const SMOKE = { boxHeight: 0.05, capacity: 24, rate: 0, size: [0.12, 0.24], life: [0.6, 1.1], rise: [0.2, 0.5], spread: 0.05, drift: 0.35, colors: [[0.3, 0.28, 0.26], [0.2, 0.19, 0.18], [0.1, 0.1, 0.1]] };
const BURST_SECONDS = 1.2;
const BURN = { boxHeight: 1, capacity: 320, rate: 110, size: [0.1, 0.24], life: [0.22, 0.45], rise: [0.6, 1.2], spread: 1, drift: 0.35, colors: FIRE_COLORS };
const BURN_RATE_PER_METRE = 140;
const EMBERS = { boxHeight: 1, capacity: 90, rate: 30, size: [0.025, 0.05], life: [0.5, 0.9], rise: [1.2, 2.4], spread: 1, drift: 0.6, colors: [[1, 0.9, 0.55], [1, 0.5, 0.1], [0.5, 0.1, 0]] };
const BURN_LIGHT = { power: 1.3, range: 5, flicker: [0.22, 0.12], rate: [13, 29] };

const sharedByScene = new WeakMap();

function sharedFor(scene) {
  if (sharedByScene.has(scene)) return sharedByScene.get(scene);
  const core = new StandardMaterial('spellFireCore', scene);
  core.disableLighting = true;
  core.emissiveColor = CORE_COLOR;
  core.diffuseColor = Color3.Black();
  core.specularColor = Color3.Black();
  const made = { core, texture: fireParticleTexture(scene, 'spellFireTexture') };
  sharedByScene.set(scene, made);
  return made;
}

export function createHeldFire(scene) {
  const shared = sharedFor(scene);
  const core = CreateSphere('spellFireBall', { diameter: CORE_SIZE, segments: 8 }, scene);
  core.material = shared.core;
  core.isPickable = false;
  core.setEnabled(false);
  const flames = fireLayer(scene, 'spellFireFlames', core, shared.texture, HELD_FLAMES, new Vector3(0, 0.6, 0));
  const halo = fireLayer(scene, 'spellFireHalo', core, shared.texture, HELD_HALO, Vector3.Zero());
  const source = { x: 0, y: 0, z: 0, intensity: 0, color: LIGHT_COLOR, range: LIGHT_RANGE, shadow: 'none', level: 0, far: true, farOnly: true };
  let strength = 1;
  return {
    source,
    position: core.position,
    get radius() { return CORE_SIZE * strength / 2; },
    place(x, y, z, level) {
      core.position.set(x, y, z);
      source.x = x;
      source.y = y;
      source.z = z;
      source.level = level;
      source.intensity = LIGHT_POWER * strength;
      if (core.isEnabled()) return;
      core.setEnabled(true);
      flames.start();
      halo.start();
    },
    setStrength(value) {
      strength = value;
      core.scaling.setAll(value);
      flames.emitRate = HELD_FLAMES.rate * value;
      halo.emitRate = HELD_HALO.rate * value;
    },
    dispose() {
      flames.dispose(false);
      halo.dispose(false);
      core.dispose(false, false);
    },
  };
}

function burst(scene, at, config, count, gravity, blendMode) {
  const system = fireLayer(scene, 'spellFireBurst', new Vector3(at.x, at.y, at.z), sharedFor(scene).texture, config, gravity);
  system.direction1 = new Vector3(-1, -0.4, -1);
  system.direction2 = new Vector3(1, 1, 1);
  system.blendMode = blendMode;
  system.manualEmitCount = count;
  system.start();
  let age = 0;
  return {
    update(seconds) {
      age += seconds;
    },
    done() {
      return age >= BURST_SECONDS;
    },
    dispose() {
      system.dispose(false);
    },
  };
}

export function createFireImpact(scene, at) {
  return burst(scene, at, SPARKS, SPARKS.capacity, new Vector3(0, -4, 0), ParticleSystem.BLENDMODE_ADD);
}

export function createSmokePuff(scene, at) {
  return burst(scene, at, SMOKE, SMOKE.capacity, new Vector3(0, 0.4, 0), ParticleSystem.BLENDMODE_STANDARD);
}

export function createBurnFlames(scene, radius, height) {
  const node = new TransformNode('spellBurn', scene);
  const texture = sharedFor(scene).texture;
  const config = { ...BURN, spread: radius * 0.7, boxHeight: height * 0.6, rate: BURN.rate + BURN_RATE_PER_METRE * radius };
  const flames = fireLayer(scene, 'spellBurnFlames', node, texture, config, new Vector3(0, 1.4, 0));
  const embersConfig = { ...EMBERS, spread: radius * 0.6, boxHeight: height * 0.5 };
  const embers = fireLayer(scene, 'spellBurnEmbers', node, texture, embersConfig, new Vector3(0, 0.6, 0));
  flames.start();
  embers.start();
  const source = { x: 0, y: 0, z: 0, intensity: 0, color: LIGHT_COLOR, range: BURN_LIGHT.range, shadow: 'none', level: 0, far: true, farOnly: true };
  let strength = 1;
  let time = Math.random() * 10;
  return {
    source,
    place(x, y, z, level, seconds) {
      node.position.set(x, y, z);
      time += seconds;
      const [slow, fast] = BURN_LIGHT.flicker;
      const flicker = 1 - slow * (0.5 + 0.5 * Math.sin(time * BURN_LIGHT.rate[0])) - fast * (0.5 + 0.5 * Math.sin(time * BURN_LIGHT.rate[1]));
      source.x = x;
      source.y = y + height * 0.4;
      source.z = z;
      source.level = level;
      source.intensity = BURN_LIGHT.power * strength * flicker;
    },
    setStrength(value) {
      strength = value;
      flames.emitRate = config.rate * value;
      embers.emitRate = embersConfig.rate * value;
      if (value <= 0) source.intensity = 0;
    },
    dispose() {
      flames.dispose(false);
      embers.dispose(false);
      node.dispose();
    },
  };
}
