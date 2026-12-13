// Část hratelné postavy: toulec na zádech. Visí šikmo přes záda (křížem s lukem) a je v něm vidět
// tolik šípů, kolik jich hráč má, nejvýš kolik se jich do toulce vejde. Drží ho provaz kolem hrudníku přes rameno.
// Patří k PlayerSystem (sdílí jeho this); kolik šípů hráč má, posílá scéna.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { ITEM_TYPES } from '../../data/catalogs/items.js';
import { ROPE_TEXTURE, ROPE_TEXTURE_TILE } from '../../data/catalogs/assetPaths.js';
import { PLAYER_UPPER_ARM_BONES, PLAYER_FOREARM_BONES, PLAYER_LEFT_UPPER_ARM_BONES, PLAYER_LEFT_FOREARM_BONES } from '../../data/catalogs/modelCatalog.js';
import { createArrow, prepareArrowModel, ARROW_LENGTH } from '../../effects/arrowShot.js';
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';
import { modelPoints, averageOf } from '../../utils/modelPoints.js';

const ARROW_OUT = 0.22;
const ARROW_STEP = 0.025;
const ARROW_RING = [0.02, 0.045];
const ARROW_LEAN = 0.07;

const BASE_SHARE = 0.1;
const STRAP_POINTS = 48;
const STRAP_BAND = 0.02;
const STRAP_GAP = 0.004;
const ARM_BONES = [...PLAYER_UPPER_ARM_BONES, ...PLAYER_FOREARM_BONES, ...PLAYER_LEFT_UPPER_ARM_BONES, ...PLAYER_LEFT_FOREARM_BONES];

function dominantJoint(joints, weights, vertex) {
  let best = 0;
  for (let k = 1; k < 4; k++) if (weights[vertex * 4 + k] > weights[vertex * 4 + best]) best = k;
  return joints[vertex * 4 + best];
}

function closeGaps(radii) {
  const count = radii.length;
  if (!radii.some((value) => value > 0)) return radii;
  const filled = radii.slice();
  for (let index = 0; index < count; index++) {
    if (filled[index] > 0) continue;
    let back = 1;
    while (radii[(index - back + count) % count] <= 0) back++;
    let ahead = 1;
    while (radii[(index + ahead) % count] <= 0) ahead++;
    const from = radii[(index - back + count) % count];
    const to = radii[(index + ahead) % count];
    filled[index] = from + (to - from) * (back / (back + ahead));
  }
  return filled.map((value, index) => Math.max(value, (filled[(index + count - 1) % count] + filled[(index + 1) % count]) / 2));
}

function refresh(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
}

function measureQuiver(template) {
  const points = modelPoints(template);
  let low = Infinity;
  let high = -Infinity;
  for (const point of points) {
    low = Math.min(low, point.y);
    high = Math.max(high, point.y);
  }
  const height = high - low;
  const center = averageOf(points.filter((point) => point.y < low + height * BASE_SHARE));
  center.y = low;
  let strap = 0;
  let far = 0;
  for (const point of points) {
    const reach = Math.hypot(point.x - center.x, point.z - center.z);
    if (reach <= far) continue;
    far = reach;
    strap = Math.atan2(point.z - center.z, point.x - center.x);
  }
  return { center, height, strap };
}

export default {
  quiverWear() {
    return Object.values(this.worn).find((wear) => wear && wear.back) || null;
  },

  setQuiverArrows(count) {
    this.quiverArrows = Math.max(0, Math.floor(Number(count) || 0));
    this.showQuiverArrows();
  },

  refreshQuiver(force = false) {
    const wear = this.quiverWear();
    if (this.quiver && this.quiver.wear === wear && !force) return;
    if (this.quiver) this.quiver.slot.dispose(false, false);
    this.quiver = null;
    const chest = this.quiverChest();
    if (!wear || !chest || !this.sheathFrame) return;
    const quiver = { wear, slot: this.quiverSlot(wear.back, chest), node: null, arrows: [], shape: null, arrowUrl: null };
    this.quiver = quiver;
    if (wear.back.strap) this.quiverStrap(wear.back.strap, chest, quiver.slot);
    const arrowUrl = (ITEM_TYPES[wear.ammo] || {}).model || null;
    Promise.all([loadModel(this.s, wear.model), arrowUrl ? prepareArrowModel(this.s, arrowUrl) : null]).then(([template]) => {
      if (this.quiver !== quiver || !template || quiver.slot.isDisposed()) return;
      const shape = measureQuiver(template);
      const turn = new TransformNode('playerQuiverTurn', this.s);
      refresh(chest);
      const scale = 1 / (Math.abs(chest.absoluteScaling.x) || 1);
      turn.parent = quiver.slot;
      turn.scaling = new Vector3(scale, scale, scale);
      turn.rotation = new Vector3(0, shape.strap, 0);
      turn.position = new Vector3(0, -shape.height * (wear.back.hang || 1) * scale, 0);
      const node = instantiateModel(this.s, template, 'playerQuiver');
      if (!node) return;
      node.parent = turn;
      node.scaling = Vector3.One();
      node.position = shape.center.scale(-1);
      for (const mesh of node.getChildMeshes()) {
        mesh.isPickable = false;
        mesh.receiveShadows = true;
      }
      quiver.node = turn;
      quiver.shape = shape;
      quiver.arrowUrl = arrowUrl;
      this.showQuiverArrows();
    });
  },

  quiverChest() {
    const spine = this.idleNodes ? this.idleNodes.spine : [];
    return spine[spine.length - 1] || null;
  },

  quiverSlot(back, chest) {
    const { hips, side, up, forward } = this.sheathFrame;
    refresh(hips);
    refresh(chest);
    const toWorld = (local) => Vector3.TransformNormal(local, hips.getWorldMatrix()).normalize();
    const [right, rise, ahead] = [toWorld(side), toWorld(up), toWorld(forward)];
    const at = chest.getAbsolutePosition()
      .subtract(ahead.scale(back.out || 0))
      .subtract(rise.scale(back.drop || 0))
      .add(right.scale(back.side || 0));
    const tilt = back.tilt || 0;
    const along = rise.scale(Math.cos(tilt)).add(right.scale(Math.sin(tilt))).subtract(ahead.scale(back.lean || 0)).normalize();
    const toChest = chest.getWorldMatrix().clone().invert();
    const toLocal = (world) => Vector3.TransformNormal(world, toChest).normalize();
    const axis = toLocal(along);
    const inward = toLocal(ahead);
    const across = inward.subtract(axis.scale(Vector3.Dot(inward, axis))).normalize();
    const slot = new TransformNode('playerQuiverSlot', this.s);
    slot.parent = chest;
    slot.position = Vector3.TransformCoordinates(at, toChest);
    slot.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(across, axis, Vector3.Cross(across, axis));
    return slot;
  },

  quiverStrap(strap, chest, slot) {
    const { hips, side, up, forward } = this.sheathFrame;
    const toWorld = (local) => Vector3.TransformNormal(local, hips.getWorldMatrix()).normalize();
    const [right, rise, ahead] = [toWorld(side), toWorld(up), toWorld(forward)];
    const tilt = strap.tilt || 0;
    const across = right.scale(Math.cos(tilt)).add(rise.scale(Math.sin(tilt)));
    const center = chest.getAbsolutePosition().subtract(rise.scale(strap.drop || 0));
    slot.computeWorldMatrix(true);
    const toSlot = slot.getWorldMatrix().clone().invert();
    const radii = this.bodyRing(center, across, ahead, strap);
    const path = [];
    for (let index = 0; index <= STRAP_POINTS; index++) {
      const angle = (index / STRAP_POINTS) * Math.PI * 2;
      const reach = radii[index % STRAP_POINTS] + strap.radius + STRAP_GAP;
      const point = center.add(across.scale(reach * Math.cos(angle))).add(ahead.scale(reach * Math.sin(angle)));
      path.push(Vector3.TransformCoordinates(point, toSlot));
    }
    const radius = strap.radius / (Math.abs(slot.absoluteScaling.x) || 1);
    const tube = CreateTube('playerQuiverStrap', { path, radius, tessellation: 6 }, this.s);
    tube.parent = slot;
    tube.material = this.quiverStrapMaterial(Math.PI * (strap.width + strap.depth) / ROPE_TEXTURE_TILE, strap.color);
    tube.isPickable = false;
    tube.receiveShadows = true;
  },

  bodyRing(center, across, ahead, strap) {
    const limit = (angle) => 1 / Math.hypot(Math.cos(angle) / strap.width, Math.sin(angle) / strap.depth);
    const radii = new Array(STRAP_POINTS).fill(0);
    const mesh = this.mesh;
    const skeleton = mesh && mesh.skeleton;
    const positions = skeleton ? (skeleton.prepare(true), mesh.getPositionData(true)) : null;
    if (positions) {
      const joints = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
      const weights = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
      const arms = new Set(skeleton.bones.filter((bone) => ARM_BONES.includes(bone.name)).map((bone) => bone.getIndex()));
      const normal = Vector3.Cross(across, ahead).normalize();
      mesh.computeWorldMatrix(true);
      const world = mesh.getWorldMatrix();
      const point = new Vector3();
      for (let vertex = 0; vertex * 3 < positions.length; vertex++) {
        Vector3.TransformCoordinatesFromFloatsToRef(positions[vertex * 3], positions[vertex * 3 + 1], positions[vertex * 3 + 2], world, point);
        point.subtractInPlace(center);
        if (Math.abs(Vector3.Dot(point, normal)) > STRAP_BAND) continue;
        if (point.y < 0 && joints && weights && arms.has(dominantJoint(joints, weights, vertex))) continue;
        const x = Vector3.Dot(point, across);
        const y = Vector3.Dot(point, ahead);
        const angle = Math.atan2(y, x);
        const reach = Math.hypot(x, y);
        if (reach > limit(angle)) continue;
        const bin = Math.round((angle / (Math.PI * 2) + 1) * STRAP_POINTS) % STRAP_POINTS;
        radii[bin] = Math.max(radii[bin], reach);
      }
    }
    const fitted = closeGaps(radii);
    return fitted.map((value, index) => value || limit((index / STRAP_POINTS) * Math.PI * 2));
  },

  quiverStrapMaterial(repeat, color) {
    if (!this.strapMaterial) {
      const material = new StandardMaterial('playerQuiverStrapMaterial', this.s);
      const texture = new Texture(ROPE_TEXTURE, this.s);
      texture.uScale = repeat;
      material.diffuseTexture = texture;
      if (color) material.diffuseColor = Color3.FromArray(color);
      material.specularColor = Color3.Black();
      this.strapMaterial = material;
    }
    return this.strapMaterial;
  },

  showQuiverArrows() {
    const quiver = this.quiver;
    if (!quiver || !quiver.node) return;
    const stocked = Math.min(this.quiverArrows || 0, quiver.wear.arrows || 0);
    const shown = this.arrowInHand ? Math.max(0, stocked - 1) : stocked;
    while (quiver.arrows.length < stocked) quiver.arrows.push(this.quiverArrow(quiver, quiver.arrows.length));
    quiver.arrows.forEach((arrow, index) => arrow.setEnabled(index < shown));
  },

  quiverArrow(quiver, index) {
    const arrow = createArrow(this.s, { trail: false, model: quiver.arrowUrl });
    const count = quiver.wear.arrows || 1;
    const turn = (index / count) * Math.PI * 2 + index * 0.9;
    const ring = ARROW_RING[index % ARROW_RING.length];
    const out = new Vector3(Math.cos(turn), 0, Math.sin(turn));
    const top = quiver.shape.height + ARROW_OUT - (index % 3) * ARROW_STEP;
    const dir = new Vector3(-out.x * ARROW_LEAN, -1, -out.z * ARROW_LEAN).normalize();
    const tip = out.scale(ring).add(new Vector3(0, top, 0)).add(dir.scale(ARROW_LENGTH));
    arrow.root.parent = quiver.node;
    arrow.root.position = tip;
    const aim = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Forward(), dir, aim);
    arrow.root.rotationQuaternion = aim.multiply(Quaternion.RotationAxis(Vector3.Forward(), turn * 2.3));
    for (const mesh of arrow.root.getChildMeshes()) mesh.isPickable = false;
    return arrow;
  },
};
