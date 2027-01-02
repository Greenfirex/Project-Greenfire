// Vzhled útočných kouzel podle druhu poškození (`graveFire` je zelený oheň licha, poškozením pořád oheň) — barvy jádra, světla a částic a co se drží na zasaženém tvorovi.
// Koule v ruce a zásah (spellFire.js) i kouzlo v letu (fireBolt.js) si odsud berou jen to, čím se živly liší.
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { createHeldIce, createIceVolley, HELD_HEIGHT } from './iceShards.js';

export const SPELL_LOOKS = {
  fire: {
    core: new Color3(1, 0.85, 0.45),
    boltCore: new Color3(1, 0.92, 0.6),
    light: new Color3(1, 0.55, 0.2),
    colors: [[1, 0.85, 0.45], [1, 0.45, 0.08], [0.4, 0.08, 0.02]],
    trailColors: [[1, 0.9, 0.5], [1, 0.5, 0.1], [0.4, 0.1, 0.02]],
    halo: [[1, 0.6, 0.2], [0.9, 0.35, 0.08], [0.3, 0.06, 0.01]],
    trailHalo: [[1, 0.75, 0.35], [1, 0.5, 0.12], [0.6, 0.15, 0.02]],
    embers: [[1, 0.9, 0.55], [1, 0.5, 0.1], [0.5, 0.1, 0]],
  },
  graveFire: {
    boltCore: new Color3(0.75, 1, 0.7),
    light: new Color3(0.3, 1, 0.4),
    colors: [[0.75, 1, 0.6], [0.2, 0.9, 0.3], [0.02, 0.3, 0.1]],
    trailColors: [[0.75, 1, 0.6], [0.2, 0.9, 0.3], [0.02, 0.3, 0.1]],
    halo: [[0.35, 1, 0.45], [0.15, 0.7, 0.25], [0.02, 0.25, 0.08]],
    trailHalo: [[0.4, 1, 0.45], [0.15, 0.8, 0.3], [0.03, 0.35, 0.12]],
  },
  ice: {
    crystal: true,
    spin: { held: 1.6, flight: 9 },
    light: new Color3(0.4, 0.75, 1),
    colors: [[0.3, 0.5, 0.62], [0.12, 0.32, 0.5], [0, 0.03, 0.08]],
    trailColors: [[0.3, 0.5, 0.62], [0.12, 0.34, 0.55], [0, 0.04, 0.1]],
    halo: [[0.03, 0.09, 0.14], [0.02, 0.06, 0.12], [0, 0.01, 0.03]],
    trailHalo: [[0.05, 0.13, 0.2], [0.03, 0.09, 0.16], [0, 0.02, 0.05]],
    embers: [[0.95, 1, 1], [0.55, 0.85, 1], [0.05, 0.2, 0.4]],
    held: { rate: 22, size: [0.02, 0.05], life: [0.5, 0.9], rise: [0, 0.08], gravity: -0.5 },
    trail: { rate: 120, size: [0.03, 0.08], life: [0.3, 0.6], gravity: -1 },
    aura: { rate: 0.12, size: [0.1, 0.24], life: [0.6, 1], rise: [0.05, 0.2], gravity: -0.15, colors: [[0.16, 0.36, 0.5], [0.06, 0.22, 0.42], [0, 0.03, 0.08]] },
    auraSparks: { rate: 40, size: [0.025, 0.055], life: [0.6, 1.1], rise: [0.05, 0.3], gravity: -0.8, lift: 0.9 },
    impact: { capacity: 40, size: [0.04, 0.12], life: [0.3, 0.7], gravity: -5 },
    auraLight: 0.6,
    steady: true,
  },
  lightning: {
    crackle: true,
    core: new Color3(0.9, 0.96, 1),
    coreSize: 0.3,
    light: new Color3(0.55, 0.7, 1),
    colors: [[0.85, 0.93, 1], [0.35, 0.55, 1], [0.04, 0.06, 0.4]],
    halo: [[0.14, 0.24, 0.6], [0.08, 0.16, 0.5], [0.01, 0.02, 0.15]],
    held: { rate: 40, size: [0.012, 0.03], life: [0.1, 0.25], rise: [0.4, 1.1], gravity: -1 },
    impact: { capacity: 45, size: [0.02, 0.05], life: [0.3, 0.7], rise: [2, 5], gravity: -11 },
  },
};

export function spellLook(damageType) {
  return SPELL_LOOKS[damageType] || SPELL_LOOKS.fire;
}

export function glowMaterial(scene, name, color) {
  const material = new StandardMaterial(name, scene);
  material.disableLighting = true;
  material.emissiveColor = color;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  return material;
}

export function coreHeight(look, diameter) {
  return look.crystal ? HELD_HEIGHT : diameter;
}

export function createHeldCore(scene, look, diameter, material) {
  if (look.crystal) return createHeldIce(scene);
  const core = CreateSphere('spellFireBall', { diameter, segments: 8 }, scene);
  core.material = material();
  return core;
}

export function createFlyingCore(scene, look, diameter, stretch, material) {
  if (look.crystal) return createIceVolley(scene);
  const core = CreateSphere('fireBoltCore', { diameter, segments: 6 }, scene);
  core.scaling.z = stretch;
  core.material = material();
  return core;
}

export function spinAngle(speed) {
  return (performance.now() / 1000 * speed) % (Math.PI * 2);
}
