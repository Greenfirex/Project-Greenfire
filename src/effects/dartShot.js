// Šipka z foukačky a z kuše v letu (a šipka, kterou si střelec vkládá do kuše) — tyčinka s chomáčkem vlny nebo peří vzadu a slabou stopou (otrávená zelenkavou),
// aby se dala za letu zahlédnout a uhnout jí. Po dopadu zůstane chvíli trčet a pak zmizí.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const DART = {
  length: 0.17, shaft: 0.008, fluff: 0.035, trail: 0.03,
  shaftColor: new Color3(0.32, 0.24, 0.15), fluffColor: new Color3(0.86, 0.8, 0.62), trailColor: new Color3(0.55, 0.85, 0.35),
};
const BOLT = {
  length: 0.36, shaft: 0.018, fluff: 0.045, trail: 0.04,
  shaftColor: new Color3(0.24, 0.17, 0.11), fluffColor: new Color3(0.35, 0.33, 0.31), trailColor: new Color3(0.75, 0.75, 0.7),
};
const TAIL = 0.8;
const TRAIL_LENGTH = 14;
const TRAIL_ALPHA = 0.5;

const materialsByScene = new WeakMap();

function materialsFor(scene, kind) {
  if (!materialsByScene.has(scene)) materialsByScene.set(scene, new Map());
  const known = materialsByScene.get(scene);
  if (known.has(kind)) return known.get(kind);
  const shaft = new StandardMaterial('dartShaftMaterial', scene);
  shaft.diffuseColor = kind.shaftColor;
  shaft.specularColor = Color3.Black();
  const fluff = new StandardMaterial('dartFluffMaterial', scene);
  fluff.diffuseColor = kind.fluffColor;
  fluff.specularColor = Color3.Black();
  const trail = new StandardMaterial('dartTrailMaterial', scene);
  trail.disableLighting = true;
  trail.emissiveColor = kind.trailColor;
  trail.diffuseColor = Color3.Black();
  trail.specularColor = Color3.Black();
  trail.alpha = TRAIL_ALPHA;
  trail.backFaceCulling = false;
  const made = { shaft, fluff, trail };
  known.set(kind, made);
  return made;
}

export function createDart(scene, x, y, z) {
  return createMissile(scene, x, y, z, DART);
}

export function createBolt(scene, x, y, z) {
  return createMissile(scene, x, y, z, BOLT);
}

export function createLoadedBolt(scene) {
  const bolt = new TransformNode('loadedBolt', scene);
  const body = missileBody(scene, BOLT);
  body.parent = bolt;
  body.rotation.x = -Math.PI / 2;
  body.scaling.setAll(1 / BOLT.length);
  body.position.y = TAIL;
  return { bolt, length: BOLT.length };
}

function missileBody(scene, kind) {
  const materials = materialsFor(scene, kind);
  const root = new TransformNode('dart', scene);
  const shaft = CreateCylinder('dartShaft', { height: kind.length, diameterTop: kind.shaft * 0.4, diameterBottom: kind.shaft, tessellation: 5 }, scene);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = kind.length * (0.5 - TAIL);
  shaft.material = materials.shaft;
  shaft.parent = root;
  shaft.isPickable = false;
  const fluff = CreateSphere('dartFluff', { diameter: kind.fluff, segments: 4 }, scene);
  fluff.scaling.z = 1.6;
  fluff.position.z = -kind.length * TAIL;
  fluff.material = materials.fluff;
  fluff.parent = root;
  fluff.isPickable = false;
  return root;
}

function createMissile(scene, x, y, z, kind) {
  const root = missileBody(scene, kind);
  root.position.set(x, y, z);
  const trail = new TrailMesh('dartTrail', root, scene, kind.trail, TRAIL_LENGTH, true);
  trail.material = materialsFor(scene, kind).trail;
  trail.isPickable = false;
  const look = new Vector3();
  return {
    place(px, py, pz, dirX, dirY, dirZ) {
      root.position.set(px, py, pz);
      look.set(px + dirX, py + dirY, pz + dirZ);
      root.lookAt(look);
    },
    stick() {
      trail.stop();
      trail.setEnabled(false);
    },
    dispose() {
      trail.dispose();
      root.dispose(false, false);
    },
  };
}
