// Část hratelné postavy: amulet na krku. Provázek vede kolem krku a vpředu klesá na hruď, na něm visí mušle a pera.
// Tvar provázku se měří podle těla i oblečení, aby jimi neprocházel; co na něm visí, je v katalogu předmětů (`wear.neck`).
// Patří k PlayerSystem (sdílí jeho this).
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Material } from '@babylonjs/core/Materials/material';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';
import { modelPoints } from '../../utils/modelPoints.js';
import { twistRope, dominantJoint, ARM_BONES } from './playerQuiver.js';

const FRONT = Math.PI / 2;
const CORD_POINTS = 48;
const TOUCH = 0.022;
const CLOTH_TOUCH = 0.045;
const SIDE_SHARE = 0.3;
const CORNER_PASSES = 4;
const BODY_GAP = 2.4;
const REACH = { side: 0.2, up: 0.07, down: 0.35 };

function modelBox(template) {
  const low = new Vector3(Infinity, Infinity, Infinity);
  const high = low.scale(-1);
  for (const point of modelPoints(template)) {
    low.minimizeInPlace(point);
    high.maximizeInPlace(point);
  }
  return { low, high };
}

export default {
  refreshAmulet(force = false) {
    const wear = this.worn.amulet?.neck ? this.worn.amulet : null;
    if (this.amulet && this.amulet.wear === wear && !force) return;
    this.amulet?.slot.dispose(false, false);
    this.amulet = null;
    const chest = this.quiverChest();
    const neckBone = this.idleNodes?.head?.parent;
    if (!wear || !chest || !neckBone?.parent || !this.sheathFrame?.back) return;
    const upper = neckBone.parent;
    const slot = new TransformNode('playerAmuletSlot', this.s);
    slot.parent = upper;
    slot.scaling.setAll(1 / (Math.abs(upper.absoluteScaling.x) || 1));
    const amulet = { wear, slot };
    this.amulet = amulet;
    const spots = this.amuletCord(wear.neck, chest, neckBone, slot);
    for (const feather of wear.neck.feathers) this.amuletFeather(wear.neck, feather, spots(feather.at), slot);
    for (const charm of wear.neck.charms) {
      loadModel(this.s, charm.model).then((template) => {
        if (template && this.amulet === amulet && !slot.isDisposed()) this.amuletCharm(charm, template, spots(charm.at), slot);
      });
    }
  },

  bodySurface(center, left, rise, ahead) {
    const points = [];
    for (const mesh of [this.mesh, this.fittedShown.chest]) {
      if (!mesh?.skeleton) continue;
      mesh.skeleton.prepare(true);
      const positions = mesh.getPositionData(true);
      const joints = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
      const weights = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
      const arms = new Set(mesh.skeleton.bones.filter((bone) => ARM_BONES.includes(bone.name)).map((bone) => bone.getIndex()));
      const world = mesh.computeWorldMatrix(true);
      const point = new Vector3();
      for (let vertex = 0; vertex * 3 < positions.length; vertex++) {
        Vector3.TransformCoordinatesFromFloatsToRef(positions[vertex * 3], positions[vertex * 3 + 1], positions[vertex * 3 + 2], world, point);
        point.subtractInPlace(center);
        const y = Vector3.Dot(point, rise);
        const x = Vector3.Dot(point, left);
        if (y > REACH.up || y < -REACH.down || Math.abs(x) > REACH.side) continue;
        if (joints && weights && arms.has(dominantJoint(joints, weights, vertex))) continue;
        points.push({ x, y, z: Vector3.Dot(point, ahead), cloth: mesh !== this.mesh });
      }
    }
    return points;
  },

  amuletPath(neck, points) {
    const shoulder = (x) => points.reduce((top, point) => (!point.cloth && Math.abs(point.x - x) < TOUCH ? Math.max(top, point.y) : top), -REACH.down);
    const tops = [shoulder(neck.width), shoulder(-neck.width)];
    const row = [];
    for (let index = 0; index < CORD_POINTS; index++) {
      const angle = (index / CORD_POINTS) * Math.PI * 2;
      const x = neck.width * Math.cos(angle);
      const front = Math.sin(angle);
      const top = tops[1] + (tops[0] - tops[1]) * (Math.cos(angle) + 1) / 2;
      const y = top - (front > 0 ? neck.drop * front ** neck.curve : neck.nape * front);
      const side = front >= 0 ? 1 : -1;
      let z = null;
      for (const point of Math.abs(front) < SIDE_SHARE ? [] : points) {
        if (point.cloth && front < 0) continue;
        if (Math.hypot(point.x - x, point.y - y) < (point.cloth ? CLOTH_TOUCH : TOUCH) && (z === null || point.z * side > z * side)) z = point.z;
      }
      row.push({ x, y, z, side });
    }
    const known = (index, step) => {
      for (let move = 0; move < CORD_POINTS; move++) {
        const spot = row[(index + step * move + CORD_POINTS * CORD_POINTS) % CORD_POINTS];
        if (spot.z !== null) return { z: spot.z, move };
      }
      return { z: 0, move: 1 };
    };
    const depth = row.map((spot, index) => {
      if (spot.z !== null) return spot.z;
      const [next, last] = [known(index, 1), known(index, -1)];
      return last.z + (next.z - last.z) * last.move / (last.move + next.move);
    });
    let path = row.map((spot, index) => {
      const near = (depth[(index + 1) % CORD_POINTS] + depth[(index + CORD_POINTS - 1) % CORD_POINTS] + 2 * depth[index]) / 4;
      const rim = Math.abs(spot.x) / neck.width;
      return { x: spot.x, y: spot.y + neck.radius * rim, z: near + spot.side * neck.radius * (BODY_GAP - rim) };
    });
    for (let pass = 0; pass < CORNER_PASSES; pass++) {
      path = path.map((spot, index) => {
        if (Math.abs(spot.x) < neck.width * 0.6) return spot;
        const [last, next] = [path[(index + CORD_POINTS - 1) % CORD_POINTS], path[(index + 1) % CORD_POINTS]];
        return { x: (last.x + 2 * spot.x + next.x) / 4, y: Math.max(spot.y, (last.y + next.y) / 2), z: (last.z + 2 * spot.z + next.z) / 4 };
      });
    }
    return path;
  },

  amuletCord(neck, chest, neckBone, slot) {
    const { left, rise, ahead } = this.backAxes(chest);
    neckBone.computeWorldMatrix(true);
    const center = neckBone.getAbsolutePosition();
    slot.computeWorldMatrix(true);
    const toSlot = slot.getWorldMatrix().clone().invert();
    const path = this.amuletPath(neck, this.bodySurface(center, left, rise, ahead))
      .map(({ x, y, z }) => Vector3.TransformCoordinates(center.add(left.scale(x)).add(rise.scale(y)).add(ahead.scale(z)), toSlot));
    const count = path.length;
    const turn = (axis) => Vector3.TransformNormal(axis, toSlot).normalize();
    const cord = CreateTube('playerAmuletCord', { path: twistRope(path, turn(Vector3.Cross(left, ahead.subtract(rise))), neck.radius), radius: neck.radius * 0.63, tessellation: 6 }, this.s);
    cord.parent = slot;
    cord.material = this.amuletCordMaterial(neck.color);
    cord.isPickable = false;
    cord.receiveShadows = true;
    const [side, up, front] = [turn(left), turn(rise), turn(ahead)];
    return (degrees) => {
      const spot = (FRONT + degrees * Math.PI / 180) / (Math.PI * 2) * count;
      const index = Math.floor(spot);
      const at = Vector3.Lerp(path[index % count], path[(index + 1) % count], spot - index);
      const lean = degrees * Math.PI / 180 * neck.spread;
      const out = front.scale(Math.cos(lean)).subtract(side.scale(Math.sin(lean))).add(up.scale(neck.face)).normalize();
      const hang = up.subtract(out.scale(Vector3.Dot(up, out))).normalize();
      return { at, out, hang };
    };
  },

  amuletCharm(charm, template, { at, out, hang }, slot) {
    const node = instantiateModel(this.s, template, 'playerAmuletCharm');
    if (!node) return;
    const { low, high } = modelBox(template);
    const lengthwise = charm.along === 'x';
    const scale = charm.size / Math.max(lengthwise ? high.x - low.x : high.z - low.z, 0.001);
    const frame = new TransformNode('playerAmuletCharmFrame', this.s);
    frame.parent = slot;
    const drop = hang.scale(-1);
    frame.rotationQuaternion = lengthwise
      ? Quaternion.RotationQuaternionFromAxis(drop, out, Vector3.Cross(drop, out))
      : Quaternion.RotationQuaternionFromAxis(Vector3.Cross(out, drop), out, drop);
    frame.position = at.add(hang.scale(charm.size * 0.1));
    node.parent = frame;
    node.scaling.setAll(scale);
    node.position = new Vector3(lengthwise ? -low.x : -(low.x + high.x) / 2, -low.y, lengthwise ? -(low.z + high.z) / 2 : -low.z).scale(scale);
    for (const mesh of node.getChildMeshes()) {
      mesh.isPickable = false;
      mesh.receiveShadows = true;
    }
  },

  amuletFeather(neck, feather, { at, out, hang }, slot) {
    const plane = CreatePlane('playerAmuletFeather', { size: feather.size, sideOrientation: 2 }, this.s);
    plane.parent = slot;
    const lean = Quaternion.RotationAxis(out, feather.lean);
    const drop = hang.scale(-1).applyRotationQuaternion(lean);
    plane.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(Vector3.Cross(drop, out), drop, out);
    plane.position = at.add(drop.scale(feather.size * 0.45)).add(out.scale(0.003));
    plane.material = this.amuletFeatherMaterial(neck.featherImage);
    plane.isPickable = false;
    plane.receiveShadows = true;
  },

  amuletCordMaterial(color) {
    if (!this.amuletCordLook) {
      const material = new StandardMaterial('playerAmuletCordMaterial', this.s);
      material.diffuseColor = Color3.FromArray(color);
      material.specularColor = Color3.Black();
      this.amuletCordLook = material;
    }
    return this.amuletCordLook;
  },

  amuletFeatherMaterial(image) {
    if (!this.amuletFeatherLook) {
      const material = new StandardMaterial('playerAmuletFeatherMaterial', this.s);
      material.diffuseTexture = new Texture(image, this.s);
      material.diffuseTexture.hasAlpha = true;
      material.useAlphaFromDiffuseTexture = true;
      material.transparencyMode = Material.MATERIAL_ALPHATEST;
      material.alphaCutOff = 0.4;
      material.specularColor = Color3.Black();
      this.amuletFeatherLook = material;
    }
    return this.amuletFeatherLook;
  },
};
