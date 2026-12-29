// Útočné kouzlo v letu (ohnivý šíp šamana i oheň a led hráče; blesk neletí, udeří hned) — žhnoucí jádro s měkkou září a plameny, které za ním zůstávají jako stopa,
// aby byl dobře vidět a dalo se mu uhnout. Po dopadu jádro zhasne a plameny dohoří.
// V letu nasvěcuje okolí levným světlem bez stínu (`source`, přidělí ho systém světel ohně).
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';
import { spellLook, glowMaterial, createFlyingCore, spinAngle } from './spellLooks.js';

const CORE_SIZE = 0.15;
const CORE_STRETCH = 1.8;
const FLAME_GRAVITY = 0.6;
const FLAME = {
  boxHeight: 0.02,
  capacity: 400,
  rate: 320,
  size: [0.1, 0.2],
  life: [0.22, 0.4],
  rise: [0.1, 0.3],
  spread: 0.03,
  drift: 0.5,
};

const HALO = {
  boxHeight: 0,
  capacity: 60,
  rate: 120,
  size: [0.4, 0.6],
  life: [0.05, 0.09],
  rise: [0, 0.02],
  spread: 0.005,
  drift: 0,
};

const LIGHT_RANGE = 6;
const LIGHT_FLYING = 1.6;
const LIGHT_STUCK = 0.6;

const sharedByScene = new WeakMap();

function sharedFor(scene) {
  if (!sharedByScene.has(scene)) sharedByScene.set(scene, { cores: new Map(), texture: fireParticleTexture(scene, 'fireBoltTexture') });
  return sharedByScene.get(scene);
}

function coreMaterial(scene, look) {
  const { cores } = sharedFor(scene);
  if (!cores.has(look)) cores.set(look, glowMaterial(scene, 'fireBoltCoreMaterial', look.boltCore));
  return cores.get(look);
}

export function createFireBolt(scene, x, y, z, level = 0, damageType = 'fire') {
  const { texture } = sharedFor(scene);
  const look = spellLook(damageType);
  const root = new TransformNode('fireBolt', scene);
  root.position.set(x, y, z);
  const core = createFlyingCore(scene, look, CORE_SIZE, CORE_STRETCH, () => coreMaterial(scene, look));
  core.parent = root;
  core.isPickable = false;
  const trail = { ...FLAME, colors: look.trailColors, ...look.trail };
  const flames = fireLayer(scene, 'fireBoltFlames', root, texture, trail, new Vector3(0, trail.gravity ?? FLAME_GRAVITY, 0));
  flames.start();
  const halo = fireLayer(scene, 'fireBoltHalo', root, texture, { ...HALO, colors: look.trailHalo }, Vector3.Zero());
  halo.start();
  const ahead = new Vector3();
  const source = {
    x, y, z, intensity: LIGHT_FLYING, color: look.light, range: LIGHT_RANGE, shadow: 'none', level, far: true, farOnly: true,
  };
  return {
    source,
    place(px, py, pz, dirX, dirY, dirZ) {
      root.position.set(px, py, pz);
      source.x = px;
      source.y = py;
      source.z = pz;
      ahead.set(px + dirX, py + dirY, pz + dirZ);
      root.lookAt(ahead);
      if (look.spin) core.rotation.z = spinAngle(look.spin.flight);
    },
    stick() {
      flames.stop();
      halo.stop();
      core.setEnabled(false);
      source.intensity = LIGHT_STUCK;
    },
    dispose() {
      flames.dispose(false);
      halo.dispose(false);
      root.dispose(false, false);
    },
  };
}
