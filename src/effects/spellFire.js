// Útočná kouzla — koule držená nad dlaní, výbuch jisker při zásahu, obláček po vyhasnutí a plameny (u ledu mráz) na zasaženém tvorovi.
// Barvy a rozdíly mezi ohněm, ledem a bleskem jsou ve spellLooks.js; čísla tady patří ohni a platí, kde je živel nemění.
// Koule i zasažený tvor svítí levným světlem bez stínu (`source`, přidělí ho systém světel ohně); hořící tvor mihotavě.
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';
import { spellLook, glowMaterial, createHeldCore, coreHeight, spinAngle } from './spellLooks.js';
import { createSparkBall } from './lightningArc.js';

const CORE_SIZE = 0.11;
const HELD_SPARK = 0.46;
const LIGHT_RANGE = 5;
const LIGHT_POWER = 1.1;
const HELD_FLAMES = { boxHeight: 0.04, capacity: 160, rate: 110, size: [0.06, 0.13], life: [0.2, 0.38], rise: [0.15, 0.35], spread: 0.035, drift: 0.4, gravity: 0.6 };
const HELD_HALO = { boxHeight: 0, capacity: 30, rate: 50, size: [0.26, 0.36], life: [0.07, 0.12], rise: [0, 0.02], spread: 0.005, drift: 0 };
const SPARKS = { boxHeight: 0.1, capacity: 90, rate: 0, size: [0.07, 0.2], life: [0.25, 0.55], rise: [1.2, 3.2], spread: 0.08, drift: 1, gravity: -4 };
const SMOKE = { boxHeight: 0.05, capacity: 24, rate: 0, size: [0.12, 0.24], life: [0.6, 1.1], rise: [0.2, 0.5], spread: 0.05, drift: 0.35, colors: [[0.3, 0.28, 0.26], [0.2, 0.19, 0.18], [0.1, 0.1, 0.1]] };
const BURST_SECONDS = 1.2;
const BURN = { boxHeight: 1, capacity: 320, rate: 110, size: [0.1, 0.24], life: [0.22, 0.45], rise: [0.6, 1.2], spread: 1, drift: 0.35, gravity: 1.4 };
const BURN_RATE_PER_METRE = 140;
const EMBERS = { boxHeight: 1, capacity: 90, rate: 30, size: [0.025, 0.05], life: [0.5, 0.9], rise: [1.2, 2.4], spread: 1, drift: 0.6, gravity: 0.6, lift: 0 };
const BURN_LIGHT = { power: 1.3, range: 5, flicker: [0.22, 0.12], rate: [13, 29] };

const sharedByScene = new WeakMap();

function sharedFor(scene) {
  if (!sharedByScene.has(scene)) sharedByScene.set(scene, { cores: new Map(), texture: fireParticleTexture(scene, 'spellFireTexture') });
  return sharedByScene.get(scene);
}

function coreMaterial(scene, look) {
  const { cores } = sharedFor(scene);
  if (!cores.has(look)) cores.set(look, glowMaterial(scene, 'spellFireCore', look.core));
  return cores.get(look);
}

export function createHeldFire(scene, damageType) {
  const { texture } = sharedFor(scene);
  const look = spellLook(damageType);
  const size = CORE_SIZE * (look.coreSize ?? 1);
  const core = createHeldCore(scene, look, size, () => coreMaterial(scene, look));
  const height = coreHeight(look, size);
  core.isPickable = false;
  core.setEnabled(false);
  const crackle = look.crackle ? createSparkBall(scene, HELD_SPARK, core) : null;
  const flameConfig = { ...HELD_FLAMES, colors: look.colors, ...look.held };
  const flames = fireLayer(scene, 'spellFireFlames', core, texture, flameConfig, new Vector3(0, flameConfig.gravity, 0));
  const halo = fireLayer(scene, 'spellFireHalo', core, texture, { ...HELD_HALO, colors: look.halo }, Vector3.Zero());
  const source = { x: 0, y: 0, z: 0, intensity: 0, color: look.light, range: LIGHT_RANGE, shadow: 'none', level: 0, far: true, farOnly: true };
  let strength = 1;
  return {
    source,
    position: core.position,
    get radius() { return height * strength / 2; },
    place(x, y, z, level) {
      core.position.set(x, y, z);
      source.x = x;
      source.y = y;
      source.z = z;
      source.level = level;
      source.intensity = LIGHT_POWER * strength;
      if (crackle) crackle.update();
      if (look.spin) core.rotation.y = spinAngle(look.spin.held);
      if (core.isEnabled()) return;
      core.setEnabled(true);
      flames.start();
      halo.start();
    },
    setStrength(value) {
      strength = value;
      core.scaling.setAll(value);
      flames.emitRate = flameConfig.rate * value;
      halo.emitRate = HELD_HALO.rate * value;
    },
    dispose() {
      flames.dispose(false);
      halo.dispose(false);
      if (crackle) crackle.dispose();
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

export function createFireImpact(scene, at, damageType) {
  const look = spellLook(damageType);
  const config = { ...SPARKS, colors: look.colors, ...look.impact };
  return burst(scene, at, config, config.capacity, new Vector3(0, config.gravity, 0), ParticleSystem.BLENDMODE_ADD);
}

export function createSmokePuff(scene, at) {
  return burst(scene, at, SMOKE, SMOKE.capacity, new Vector3(0, 0.4, 0), ParticleSystem.BLENDMODE_STANDARD);
}

export function createBurnFlames(scene, radius, height, damageType) {
  const look = spellLook(damageType);
  const node = new TransformNode('spellBurn', scene);
  const texture = sharedFor(scene).texture;
  const share = look.aura?.rate ?? 1;
  const config = { ...BURN, colors: look.colors, ...look.aura, spread: radius * 0.7, boxHeight: height * 0.6, rate: (BURN.rate + BURN_RATE_PER_METRE * radius) * share };
  const flames = fireLayer(scene, 'spellBurnFlames', node, texture, config, new Vector3(0, config.gravity, 0));
  const embersConfig = { ...EMBERS, colors: look.embers, ...look.auraSparks, spread: radius * 0.6 };
  embersConfig.boxHeight = height * (0.5 + embersConfig.lift * 0.5);
  const embers = fireLayer(scene, 'spellBurnEmbers', node, texture, embersConfig, new Vector3(0, embersConfig.gravity, 0));
  flames.start();
  embers.start();
  const source = { x: 0, y: 0, z: 0, intensity: 0, color: look.light, range: BURN_LIGHT.range, shadow: 'none', level: 0, far: true, farOnly: true };
  const power = look.auraLight ?? BURN_LIGHT.power;
  let strength = 1;
  let time = Math.random() * 10;
  return {
    source,
    place(x, y, z, level, seconds) {
      node.position.set(x, y, z);
      time += seconds;
      const [slow, fast] = BURN_LIGHT.flicker;
      const flicker = look.steady ? 1 : 1 - slow * (0.5 + 0.5 * Math.sin(time * BURN_LIGHT.rate[0])) - fast * (0.5 + 0.5 * Math.sin(time * BURN_LIGHT.rate[1]));
      source.x = x;
      source.y = y + height * 0.4;
      source.z = z;
      source.level = level;
      source.intensity = power * strength * flicker;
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
