// Luk v ruce nebo na zádech a jeho tětiva, kterou jde natáhnout k ruce. Model z Meshy nemá tětivu: kde má úchop
// a konce ramen, se změří z jeho bodů, a než se načte, drží postava luk poskládaný v kódu.
// Počátek je v úchopu, ramena míří po ose Y, vypouklá strana po +Z (k cíli) a konce se ohýbají dozadu k tětivě.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { loadModel, instantiateModel } from '../utils/assetLoader.js';
import { modelPoints, averageOf, frameTurn, seatModel } from '../utils/modelPoints.js';

const HALF = 0.65;
const BEND = 0.13;
const LIMB_STEPS = 16;
const LIMB_RADIUS = { grip: 0.02, tip: 0.008 };
const WRAP = { length: 0.15, radius: 0.024 };
const TIP_SHARE = 0.03;
const GRIP_SHARE = 0.03;
const STRING_WIDTH = 0.005;
const WOOD_COLOR = new Color3(0.42, 0.27, 0.14);
const WRAP_COLOR = new Color3(0.56, 0.48, 0.33);
const STRING_COLOR = new Color3(0.86, 0.82, 0.68);

function plain(name, color, scene) {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = color;
  material.specularColor = Color3.Black();
  return material;
}

function stretch(mesh, from, to) {
  const along = to.subtract(from);
  const length = along.length();
  mesh.position.copyFrom(from.add(to).scaleInPlace(0.5));
  mesh.scaling.y = Math.max(length, 0.001);
  if (!mesh.rotationQuaternion) mesh.rotationQuaternion = Quaternion.Identity();
  if (length > 1e-6) Quaternion.FromUnitVectorsToRef(Vector3.Up(), along.scaleInPlace(1 / length), mesh.rotationQuaternion);
}

function owned(mesh, material, root) {
  mesh.material = material;
  mesh.parent = root;
  mesh.isPickable = false;
  return mesh;
}

function buildLimbs(scene, root) {
  const path = [];
  for (let index = 0; index <= LIMB_STEPS; index += 1) {
    const t = (index / LIMB_STEPS) * 2 - 1;
    path.push(new Vector3(0, t * HALF, -BEND * t * t));
  }
  const limbs = CreateTube('bowLimbs', {
    path,
    tessellation: 6,
    cap: 2,
    radiusFunction: (index) => {
      const t = Math.abs((index / LIMB_STEPS) * 2 - 1);
      return LIMB_RADIUS.grip + (LIMB_RADIUS.tip - LIMB_RADIUS.grip) * t;
    },
  }, scene);
  const wrap = CreateCylinder('bowWrap', { height: WRAP.length, diameter: WRAP.radius * 2, tessellation: 8 }, scene);
  return [owned(limbs, plain('bowWoodMaterial', WOOD_COLOR, scene), root), owned(wrap, plain('bowWrapMaterial', WRAP_COLOR, scene), root)];
}

function measureBow(node) {
  const points = modelPoints(node);
  let low = Infinity;
  let high = -Infinity;
  for (const point of points) {
    low = Math.min(low, point.y);
    high = Math.max(high, point.y);
  }
  const span = high - low;
  const middle = (low + high) / 2;
  const top = averageOf(points.filter((point) => point.y > high - span * TIP_SHARE));
  const bottom = averageOf(points.filter((point) => point.y < low + span * TIP_SHARE));
  const wrap = points.filter((point) => Math.abs(point.y - middle) < span * GRIP_SHARE);
  const min = new Vector3(Infinity, middle, Infinity);
  const max = new Vector3(-Infinity, middle, -Infinity);
  for (const point of wrap) {
    min.minimizeInPlace(point);
    max.maximizeInPlace(point);
  }
  const width = Math.max(max.x - min.x, max.z - min.z);
  const fit = width > 0 ? Math.min(1, WRAP.radius * span / (width * HALF)) : 1;
  const grip = width > 0 ? min.add(max).scale(0.5) : averageOf([top, bottom]);
  grip.y = middle;
  for (const point of [top, bottom, grip]) {
    point.x *= fit;
    point.z *= fit;
  }
  const tips = top.add(bottom).scaleInPlace(0.5);
  const belly = new Vector3(grip.x - tips.x, 0, grip.z - tips.z);
  if (belly.lengthSquared() < 1e-8) belly.set(0, 0, 1);
  return { top, bottom, grip, belly: belly.normalize(), up: top.subtract(bottom).normalize(), span, fit };
}

export function createBow(scene, modelUrl = null) {
  const root = new TransformNode('bow', scene);
  root.rotationQuaternion = Quaternion.Identity();
  let stand = buildLimbs(scene, root);
  const tips = [new Vector3(0, HALF, -BEND), new Vector3(0, -HALF, -BEND)];
  const stringMaterial = plain('bowStringMaterial', STRING_COLOR, scene);
  const strings = [0, 1].map(() => owned(CreateCylinder('bowString', { height: 1, diameter: STRING_WIDTH, tessellation: 3 }, scene), stringMaterial, root));
  const nock = new Vector3();
  const toLocal = new Matrix();
  let disposed = false;
  const pull = (worldPoint) => {
    nock.copyFrom(tips[0]).addInPlace(tips[1]).scaleInPlace(0.5);
    if (worldPoint) {
      root.computeWorldMatrix(true);
      root.getWorldMatrix().invertToRef(toLocal);
      Vector3.TransformCoordinatesToRef(worldPoint, toLocal, nock);
    }
    stretch(strings[0], tips[0], nock);
    stretch(strings[1], tips[1], nock);
  };
  if (modelUrl) {
    loadModel(scene, modelUrl).then((template) => {
      if (disposed || !template) return;
      const node = instantiateModel(scene, template, 'bowModel');
      if (!node) return;
      const holder = new TransformNode('bowModelHolder', scene);
      holder.parent = root;
      node.parent = holder;
      node.position.setAll(0);
      node.scaling.setAll(1);
      const shape = measureBow(node);
      node.scaling.set(shape.fit, 1, shape.fit);
      const place = seatModel(holder, frameTurn(shape.up, shape.belly), shape.grip, (HALF * 2) / shape.span);
      tips[0].copyFrom(place(shape.top));
      tips[1].copyFrom(place(shape.bottom));
      for (const mesh of stand) mesh.dispose(false, true);
      stand = [];
      pull(null);
    });
  }
  pull(null);
  return {
    root,
    pull,
    place(position, up, ahead) {
      const side = Vector3.Cross(up, ahead).normalize();
      const front = Vector3.Cross(side, up).normalize();
      root.position.copyFrom(position);
      Quaternion.RotationQuaternionFromAxisToRef(side, up.normalizeToNew(), front, root.rotationQuaternion);
      root.computeWorldMatrix(true);
    },
    setEnabled(on) {
      root.setEnabled(on);
    },
    dispose() {
      disposed = true;
      root.dispose(false, false);
    },
  };
}
