// Šipka z foukačky v letu — tenká tyčinka s chomáčkem vlny vzadu a slabou zelenkavou stopou,
// aby se dala za letu zahlédnout a uhnout jí. Po dopadu zůstane chvíli trčet a pak zmizí.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const LENGTH = 0.17;
const SHAFT = 0.008;
const FLUFF = 0.035;
const TRAIL_WIDTH = 0.03;
const TRAIL_LENGTH = 14;
const TRAIL_ALPHA = 0.5;
const SHAFT_COLOR = new Color3(0.32, 0.24, 0.15);
const FLUFF_COLOR = new Color3(0.86, 0.8, 0.62);
const TRAIL_COLOR = new Color3(0.55, 0.85, 0.35);

const materialsByScene = new WeakMap();

function materialsFor(scene) {
  if (materialsByScene.has(scene)) return materialsByScene.get(scene);
  const shaft = new StandardMaterial('dartShaftMaterial', scene);
  shaft.diffuseColor = SHAFT_COLOR;
  shaft.specularColor = Color3.Black();
  const fluff = new StandardMaterial('dartFluffMaterial', scene);
  fluff.diffuseColor = FLUFF_COLOR;
  fluff.specularColor = Color3.Black();
  const trail = new StandardMaterial('dartTrailMaterial', scene);
  trail.disableLighting = true;
  trail.emissiveColor = TRAIL_COLOR;
  trail.diffuseColor = Color3.Black();
  trail.specularColor = Color3.Black();
  trail.alpha = TRAIL_ALPHA;
  trail.backFaceCulling = false;
  const made = { shaft, fluff, trail };
  materialsByScene.set(scene, made);
  return made;
}

export function createDart(scene, x, y, z) {
  const materials = materialsFor(scene);
  const root = new TransformNode('dart', scene);
  root.position.set(x, y, z);
  const shaft = CreateCylinder('dartShaft', { height: LENGTH, diameterTop: SHAFT * 0.4, diameterBottom: SHAFT, tessellation: 5 }, scene);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -LENGTH * 0.3;
  shaft.material = materials.shaft;
  shaft.parent = root;
  shaft.isPickable = false;
  const fluff = CreateSphere('dartFluff', { diameter: FLUFF, segments: 4 }, scene);
  fluff.scaling.z = 1.6;
  fluff.position.z = -LENGTH * 0.8;
  fluff.material = materials.fluff;
  fluff.parent = root;
  fluff.isPickable = false;
  const trail = new TrailMesh('dartTrail', root, scene, TRAIL_WIDTH, TRAIL_LENGTH, true);
  trail.material = materials.trail;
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
