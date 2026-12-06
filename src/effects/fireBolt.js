// Ohnivý šíp goblinského šamana v letu — žhnoucí jádro s měkkou září a plameny, které za ním zůstávají jako stopa,
// aby byl dobře vidět a dalo se mu uhnout. Po dopadu jádro zhasne a plameny dohoří.
// V letu nasvěcuje okolí levným světlem bez stínu (`source`, přidělí ho systém světel ohně).
import '@babylonjs/core/Particles/webgl2ParticleSystem';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { fireParticleTexture, fireLayer } from './fireParticles.js';

const CORE_SIZE = 0.15;
const CORE_STRETCH = 1.8;
const CORE_COLOR = new Color3(1, 0.92, 0.6);
const FLAME_GRAVITY = new Vector3(0, 0.6, 0);
const FLAME = {
  boxHeight: 0.02,
  capacity: 400,
  rate: 320,
  size: [0.1, 0.2],
  life: [0.22, 0.4],
  rise: [0.1, 0.3],
  spread: 0.03,
  drift: 0.5,
  colors: [[1, 0.9, 0.5], [1, 0.5, 0.1], [0.4, 0.1, 0.02]],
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
  colors: [[1, 0.75, 0.35], [1, 0.5, 0.12], [0.6, 0.15, 0.02]],
};

const LIGHT_COLOR = new Color3(1, 0.55, 0.2);
const LIGHT_RANGE = 6;
const LIGHT_FLYING = 1.6;
const LIGHT_STUCK = 0.6;

const sharedByScene = new WeakMap();

function sharedFor(scene) {
  if (sharedByScene.has(scene)) return sharedByScene.get(scene);
  const core = new StandardMaterial('fireBoltCoreMaterial', scene);
  core.disableLighting = true;
  core.emissiveColor = CORE_COLOR;
  core.diffuseColor = Color3.Black();
  core.specularColor = Color3.Black();
  const made = { core, texture: fireParticleTexture(scene, 'fireBoltTexture') };
  sharedByScene.set(scene, made);
  return made;
}

export function createFireBolt(scene, x, y, z, level = 0) {
  const shared = sharedFor(scene);
  const root = new TransformNode('fireBolt', scene);
  root.position.set(x, y, z);
  const core = CreateSphere('fireBoltCore', { diameter: CORE_SIZE, segments: 6 }, scene);
  core.scaling.z = CORE_STRETCH;
  core.material = shared.core;
  core.parent = root;
  core.isPickable = false;
  const flames = fireLayer(scene, 'fireBoltFlames', root, shared.texture, FLAME, FLAME_GRAVITY);
  flames.start();
  const halo = fireLayer(scene, 'fireBoltHalo', root, shared.texture, HALO, Vector3.Zero());
  halo.start();
  const look = new Vector3();
  const source = {
    x, y, z, intensity: LIGHT_FLYING, color: LIGHT_COLOR, range: LIGHT_RANGE, shadow: 'none', level, far: true, farOnly: true,
  };
  return {
    source,
    place(px, py, pz, dirX, dirY, dirZ) {
      root.position.set(px, py, pz);
      source.x = px;
      source.y = py;
      source.z = pz;
      look.set(px + dirX, py + dirY, pz + dirZ);
      root.lookAt(look);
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
