// Šablony drobných zvířat z modelů — model se načte jednou, všechna zvířata z něj kreslí jen kopie.
// Modely jsou připravené hlavou k +Z, velké 1 m a postavené nohama na nulu.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { loadModel } from './assetLoader.js';
import { CRAB } from '../data/catalogs/crabs.js';
import { LIZARD } from '../data/catalogs/lizards.js';
import { PARROT } from '../data/catalogs/parrots.js';
import { BUTTERFLY } from '../data/catalogs/butterflies.js';
import { GULL } from '../data/catalogs/gulls.js';
import { DRAGONFLY } from '../data/catalogs/dragonflies.js';
import { FROG } from '../data/catalogs/frogs.js';
import { BAT } from '../data/catalogs/bats.js';
import CrabLegsPlugin from '../systems/materials/crabLegsPlugin.js';
import LizardBodyPlugin from '../systems/materials/lizardBodyPlugin.js';
import BirdPosePlugin from '../systems/materials/birdPosePlugin.js';
import ButterflyWingsPlugin from '../systems/materials/butterflyWingsPlugin.js';
import DragonflyWingsPlugin from '../systems/materials/dragonflyWingsPlugin.js';
import FrogBodyPlugin from '../systems/materials/frogBodyPlugin.js';
import AnimalColorsPlugin from '../systems/materials/animalColorsPlugin.js';

const ANIMALS = {
  crabs: { name: 'crab', model: CRAB.model, colors: CRAB.colors, Plugin: CrabLegsPlugin },
  lizards: { name: 'lizard', model: LIZARD.model, colors: LIZARD.colors, Plugin: LizardBodyPlugin },
  parrots: { name: 'parrot', model: PARROT.model, colors: PARROT.colors, Plugin: BirdPosePlugin, restHalf: true },
  butterflies: { name: 'butterfly', model: BUTTERFLY.model, colors: BUTTERFLY.colors, Plugin: ButterflyWingsPlugin },
  gulls: { name: 'gull', model: GULL.model, Plugin: BirdPosePlugin, restHalf: true },
  dragonflies: { name: 'dragonfly', model: DRAGONFLY.model, colors: DRAGONFLY.colors, Plugin: DragonflyWingsPlugin },
  frogs: { name: 'frog', model: FROG.model, colors: FROG.colors, Plugin: FrogBodyPlugin, restHalf: true },
  bats: { name: 'bat', model: BAT.model, Plugin: BirdPosePlugin, restHalf: true },
  caveBats: { name: 'caveBat', model: BAT.model, Plugin: BirdPosePlugin, restHalf: true },
};

const templates = new WeakMap();

export function animalTemplate(scene, key) {
  if (!templates.has(scene)) templates.set(scene, new Map());
  const cached = templates.get(scene);
  if (!cached.has(key)) cached.set(key, loadModel(scene, ANIMALS[key].model).then((root) => buildAnimal(root, ANIMALS[key])));
  return cached.get(key);
}

export function animalPose(key) {
  return ANIMALS[key].Plugin.pose;
}

export async function animalSample(scene, key) {
  const template = await animalTemplate(scene, key);
  if (!template) return null;
  const sample = template.clone('animalSample', null, true);
  if (!ANIMALS[key].restHalf) return sample;
  sample.makeGeometryUnique();
  const positions = sample.getVerticesData(VertexBuffer.PositionKind).slice();
  const uvs = sample.getVerticesData(VertexBuffer.UVKind);
  for (let vertex = 0; vertex < uvs.length / 2; vertex += 1) {
    if (uvs[vertex * 2] > 0.5) positions.fill(0, vertex * 3, vertex * 3 + 3);
  }
  sample.setVerticesData(VertexBuffer.PositionKind, positions);
  sample.refreshBoundingInfo();
  return sample;
}

function buildAnimal(root, { name, model, colors, Plugin }) {
  if (!root) return null;
  const sources = root.getChildMeshes().filter((mesh) => mesh.getTotalVertices && mesh.getTotalVertices() > 0);
  if (!sources.length) {
    console.error(`[${name}] Model nemá žádnou geometrii: ${model}`);
    return null;
  }
  const mesh = sources.length === 1
    ? sources[0].clone(`${name}Body`, null, true)
    : Mesh.MergeMeshes(sources.map((source, index) => source.clone(`${name}Part_${index}`, null, true)), true, true, undefined, false, true);
  if (!mesh) return null;
  mesh.parent = null;
  mesh.makeGeometryUnique();
  mesh.bakeCurrentTransformIntoVertices();
  mesh.refreshBoundingInfo();
  mesh.isPickable = false;
  mesh.receiveShadows = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  const material = mesh.material ? mesh.material.clone(`${name}Mat`) : null;
  if (material) {
    material.backFaceCulling = false;
    mesh.material = material;
    if (material.getClassName && material.getClassName() === 'PBRMaterial') {
      new Plugin(material);
      if (colors) new AnimalColorsPlugin(material, Plugin.pose.attribute, colors);
    }
  }
  return mesh;
}
