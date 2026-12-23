// Šíp hráče — dřík s kamenným hrotem a třemi pírky, v letu se slabou světlou stopou, aby šel zahlédnout.
// Počátek je ve špičce hrotu a dřík míří dozadu, takže zapíchnutý šíp jde zasunout hrotem do země.
// Bez stopy slouží i jako šíp nasazený na tětivě. S modelem z Meshy (nejdelší osa X) se hrot najde jako užší konec;
// než se model načte, je šíp poskládaný v kódu.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TrailMesh } from '@babylonjs/core/Meshes/trailMesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { loadModel, instantiateModel } from '../utils/assetLoader.js';
import { modelPoints, averageOf, frameTurn, seatModel } from '../utils/modelPoints.js';

export const ARROW_LENGTH = 0.8;
const SHAFT = 0.014;
const HEAD_LENGTH = 0.07;
const HEAD_WIDTH = 0.03;
const FEATHER = { length: 0.13, height: 0.035, thick: 0.003, from: 0.04 };
const TRAIL_WIDTH = 0.04;
const TRAIL_LENGTH = 16;
const TRAIL_ALPHA = 0.55;
const SHAFT_COLOR = new Color3(0.5, 0.36, 0.2);
const HEAD_COLOR = new Color3(0.2, 0.19, 0.18);
const FEATHER_COLOR = new Color3(0.82, 0.8, 0.74);
const TRAIL_COLOR = new Color3(0.9, 0.88, 0.8);
const END_SHARE = 0.12;

const materialsByScene = new WeakMap();
const arrowShapes = new Map();

function plain(name, color, scene) {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = color;
  material.specularColor = Color3.Black();
  return material;
}

function materialsFor(scene) {
  if (materialsByScene.has(scene)) return materialsByScene.get(scene);
  const trail = new StandardMaterial('arrowTrailMaterial', scene);
  trail.disableLighting = true;
  trail.emissiveColor = TRAIL_COLOR;
  trail.diffuseColor = Color3.Black();
  trail.specularColor = Color3.Black();
  trail.alpha = TRAIL_ALPHA;
  trail.backFaceCulling = false;
  const made = {
    shaft: plain('arrowShaftMaterial', SHAFT_COLOR, scene),
    head: plain('arrowHeadMaterial', HEAD_COLOR, scene),
    feather: plain('arrowFeatherMaterial', FEATHER_COLOR, scene),
    trail,
  };
  materialsByScene.set(scene, made);
  return made;
}

function part(mesh, material, root) {
  mesh.material = material;
  mesh.parent = root;
  mesh.isPickable = false;
  return mesh;
}

function buildStandIn(scene, root) {
  const materials = materialsFor(scene);
  const shaft = part(CreateCylinder('arrowShaft', { height: ARROW_LENGTH - HEAD_LENGTH, diameter: SHAFT, tessellation: 5 }, scene), materials.shaft, root);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -HEAD_LENGTH - (ARROW_LENGTH - HEAD_LENGTH) / 2;
  const head = part(CreateCylinder('arrowHead', { height: HEAD_LENGTH, diameterTop: 0, diameterBottom: HEAD_WIDTH, tessellation: 4 }, scene), materials.head, root);
  head.rotation.x = Math.PI / 2;
  head.position.z = -HEAD_LENGTH / 2;
  head.scaling.x = 0.35;
  for (let index = 0; index < 3; index += 1) {
    const feather = part(CreateBox('arrowFeather', { width: FEATHER.thick, height: FEATHER.height, depth: FEATHER.length }, scene), materials.feather, root);
    const turn = (index / 3) * Math.PI * 2;
    const out = SHAFT / 2 + FEATHER.height / 2;
    feather.rotation.z = turn;
    feather.position.set(-Math.sin(turn) * out, Math.cos(turn) * out, -ARROW_LENGTH + FEATHER.from + FEATHER.length / 2);
  }
}

function extent(points) {
  let low = Infinity;
  let high = -Infinity;
  for (const point of points) {
    low = Math.min(low, point.y);
    high = Math.max(high, point.y);
  }
  return high - low;
}

function measureArrow(template) {
  const points = modelPoints(template);
  let low = Infinity;
  let high = -Infinity;
  for (const point of points) {
    low = Math.min(low, point.x);
    high = Math.max(high, point.x);
  }
  const length = high - low;
  const front = points.filter((point) => point.x < low + length * END_SHARE);
  const back = points.filter((point) => point.x > high - length * END_SHARE);
  const tipLow = extent(front) < extent(back);
  const tip = averageOf(tipLow ? front : back);
  tip.x = tipLow ? low : high;
  return { template, turn: frameTurn(Vector3.Up(), new Vector3(tipLow ? -1 : 1, 0, 0)), origin: tip, scale: ARROW_LENGTH / length };
}

export function prepareArrowModel(scene, url) {
  if (!arrowShapes.has(url)) {
    arrowShapes.set(url, loadModel(scene, url).then((template) => {
      const shape = template ? measureArrow(template) : null;
      arrowShapes.set(url, shape);
      return shape;
    }));
  }
  return arrowShapes.get(url);
}

function seatArrowModel(scene, shape, root) {
  const node = instantiateModel(scene, shape.template, 'arrowModel');
  if (!node) return false;
  const holder = new TransformNode('arrowModelHolder', scene);
  holder.parent = root;
  node.parent = holder;
  node.position.setAll(0);
  node.scaling.setAll(1);
  seatModel(holder, shape.turn, shape.origin, shape.scale);
  return true;
}

export function createArrow(scene, { trail: withTrail = true, x = 0, y = 0, z = 0, model = null } = {}) {
  const root = new TransformNode('arrow', scene);
  root.position.set(x, y, z);
  const shape = model ? arrowShapes.get(model) : null;
  if (!(shape && shape.template && seatArrowModel(scene, shape, root))) {
    if (model) prepareArrowModel(scene, model);
    buildStandIn(scene, root);
  }
  const materials = materialsFor(scene);
  const trail = withTrail ? new TrailMesh('arrowTrail', root, scene, TRAIL_WIDTH, TRAIL_LENGTH, true) : null;
  if (trail) {
    trail.material = materials.trail;
    trail.isPickable = false;
  }
  const look = new Vector3();
  return {
    root,
    meshes() {
      const meshes = root.getChildMeshes();
      if (trail?.isEnabled()) meshes.push(trail);
      return meshes;
    },
    place(x, y, z, dirX, dirY, dirZ) {
      root.position.set(x, y, z);
      look.set(x + dirX, y + dirY, z + dirZ);
      root.lookAt(look);
    },
    stick() {
      if (!trail) return;
      trail.stop();
      trail.setEnabled(false);
    },
    setEnabled(on) {
      root.setEnabled(on);
    },
    dispose() {
      if (trail) trail.dispose();
      root.dispose(false, false);
    },
  };
}
