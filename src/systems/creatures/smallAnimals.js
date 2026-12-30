// Společný základ drobných zvířat (krabi, ještěrky, ptáci, motýli, vážky, žáby, netopýři) — kreslí je jako kopie jednoho modelu,
// naklání je podle terénu a zvíře pod myší kreslí zvlášť, aby kolem něj šel udělat obrys.
// Kam zvíře jde a čeho se bojí, si řeší každý druh sám.
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Rendering/outlineRenderer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { OUTLINE_CALM, OUTLINE_PULSE, OUTLINE_PULSE_SPEED } from '../../utils/outlineStyle.js';
import { animalPose, animalTemplate } from '../../utils/animalTemplate.js';
import { poseOutline } from '../../utils/posedOutline.js';
import { cellToWorld } from '../../utils/gridMath.js';
import { hash01 } from '../../utils/noise.js';

const POSE_STRIDE = 4;
const OUTLINE_WIDTH = 0.035;
const HOVER_MIN_PIXELS = 14;
const DRY_MARGIN = 0.08;
const UP = new Vector3(0, 1, 0);

export function wrapAngle(angle) {
  let value = angle;
  while (value > Math.PI) value -= Math.PI * 2;
  while (value < -Math.PI) value += Math.PI * 2;
  return value;
}

export default class SmallAnimals {

  constructor(scene, kind) {
    this.s = scene;
    this.kind = kind;
    this.animals = [];
    this.mesh = null;
    this.matrices = null;
    this.poses = null;
    this.level = null;
    this.groundAt = null;
    this.playerAt = null;
    this.onReady = null;
    this.hovered = null;
    this.outline = null;
    this.outlineShown = true;
    this.outlineMatrix = new Float32Array(16);
    this.outlinePose = new Float32Array(POSE_STRIDE);
    this.screen = new Vector3();
    this.probe = new Vector3();
    this.time = 0;
    this.generation = 0;
    this.position = new Vector3();
    this.scaling = new Vector3(1, 1, 1);
    this.normal = new Vector3();
    this.tilt = Quaternion.Identity();
    this.turn = Quaternion.Identity();
    this.rotation = Quaternion.Identity();
    this.matrix = Matrix.Identity();
    scene.onBeforeActiveMeshesEvaluationObservable.add(() => this.drawVisible());
  }

  populate(animals) {
    this.animals = animals;
    if (!animals.length) return;
    const generation = this.generation;
    animalTemplate(this.s, this.kind.key).then((mesh) => {
      if (generation !== this.generation || !mesh || mesh.isDisposed()) return;
      this.attach(mesh);
    });
  }

  spotInCell(cx, cz, salt) {
    const size = cellToWorld(1);
    return {
      x: cellToWorld(cx) + (hash01(cx * 3.1 + salt, cz * 1.7 - salt) - 0.5) * size * 0.8,
      z: cellToWorld(cz) + (hash01(cz * 2.3 - salt, cx * 4.1 + salt) - 0.5) * size * 0.8,
    };
  }

  brushSpots(entries, usualCount) {
    const spots = [];
    for (const entry of entries || []) {
      if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
      const count = Math.max(1, Math.min(8, Math.round(entry.count || usualCount)));
      for (let index = 0; index < count; index += 1) spots.push(this.spotInCell(entry.cx, entry.cz, index));
    }
    return spots;
  }

  nearSea(cx, cz, reach) {
    for (let dz = -reach; dz <= reach; dz += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const ground = this.groundAt(cellToWorld(cx + dx), cellToWorld(cz + dz));
        if (Number.isFinite(ground) && ground < this.level) return true;
      }
    }
    return false;
  }

  isDry(ground) {
    return Number.isFinite(ground) && (this.level === null || ground >= this.level + DRY_MARGIN);
  }

  newAnimal(x, z, index, { sizeMin, sizeMax }) {
    const seed = hash01(x * 0.73 + index, z * 1.19 - index) * 100;
    return {
      x,
      z,
      homeX: x,
      homeZ: z,
      targetX: x,
      targetZ: z,
      ground: 0,
      yaw: hash01(seed, seed * 0.3) * Math.PI * 2,
      scale: sizeMin + (sizeMax - sizeMin) * hash01(seed * 1.7, seed) ** 2,
      phase: 0,
      walk: 0,
      gesture: 0,
      seed,
      roll: 0,
      timer: 0,
      sink: 0,
      normalX: 0,
      normalZ: 0,
    };
  }

  random(animal) {
    animal.roll += 1;
    return hash01(animal.seed * 7.13 + animal.roll * 1.37, animal.seed - animal.roll * 2.11);
  }

  attach(mesh) {
    this.mesh = mesh;
    this.matrices = new Float32Array(this.animals.length * 16);
    this.poses = new Float32Array(this.animals.length * POSE_STRIDE);
    mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false);
    mesh.thinInstanceSetBuffer(this.kind.pose, this.poses, POSE_STRIDE, false);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
    this.makeOutline(mesh);
    this.drawVisible();
    if (this.onReady) this.onReady();
  }

  makeOutline(mesh) {
    if (this.outline && !this.outline.isDisposed() && this.outline.metadata === mesh) return;
    if (this.outline && !this.outline.isDisposed()) this.outline.dispose();
    const outline = new Mesh(`${this.kind.name}Outline`, this.s);
    mesh.geometry.applyToMesh(outline);
    outline.makeGeometryUnique();
    outline.material = mesh.material;
    outline.metadata = mesh;
    outline.sideOrientation = mesh.sideOrientation;
    outline.thinInstanceSetBuffer('matrix', this.outlineMatrix, 16, false);
    outline.thinInstanceSetBuffer(this.kind.pose, this.outlinePose, POSE_STRIDE, false);
    outline.alwaysSelectAsActiveMesh = true;
    outline.isPickable = false;
    outline.renderOutline = this.outlineShown;
    outline.outlineColor = OUTLINE_CALM;
    outline.outlineWidth = OUTLINE_WIDTH;
    outline.setEnabled(false);
    poseOutline(this.s, outline, animalPose(this.kind.key));
    this.outline = outline;
  }

  setOutlineVisible(visible) {
    this.outlineShown = visible !== false;
    if (this.outline && !this.outline.isDisposed()) this.outline.renderOutline = this.outlineShown;
  }

  hoverAt(x, y) {
    const camera = this.s.activeCamera;
    if (!this.mesh || !camera || !Number.isFinite(x) || !Number.isFinite(y)) return this.setHovered(null);
    const engine = this.s.getEngine();
    const scaling = engine.getHardwareScalingLevel();
    const viewport = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const transform = this.s.getTransformMatrix();
    const pointerX = x / scaling;
    const pointerY = y / scaling;
    let best = null;
    let bestGap = Infinity;
    for (const animal of this.animals) {
      if (animal.sink > 0.5) continue;
      const lift = this.kind.height * animal.scale * 0.5;
      this.probe.set(animal.x, animal.ground + lift, animal.z);
      Vector3.ProjectToRef(this.probe, Matrix.IdentityReadOnly, transform, viewport, this.screen);
      if (this.screen.z < 0 || this.screen.z > 1) continue;
      const centerX = this.screen.x;
      const centerY = this.screen.y;
      this.probe.x += animal.scale * 0.5;
      Vector3.ProjectToRef(this.probe, Matrix.IdentityReadOnly, transform, viewport, this.screen);
      const reach = Math.max(HOVER_MIN_PIXELS / scaling, Math.hypot(this.screen.x - centerX, this.screen.y - centerY));
      const gap = Math.hypot(pointerX - centerX, pointerY - centerY);
      if (gap < reach && gap < bestGap) {
        best = animal;
        bestGap = gap;
      }
    }
    return this.setHovered(best);
  }

  clearHover() {
    this.setHovered(null);
  }

  setHovered(animal) {
    if (animal === this.hovered) return animal;
    this.hovered = animal;
    return animal;
  }

  drawVisible() {
    if (!this.mesh || this.mesh.isDisposed()) return;
    const planes = this.s.frustumPlanes;
    let count = 0;
    let outlined = false;
    for (const animal of this.animals) {
      if (animal.sink >= 1 || !this.isShown(animal)) continue;
      this.probe.set(animal.x, animal.ground, animal.z);
      if (planes && planes.some(plane => plane.dotCoordinate(this.probe) < -animal.scale)) continue;
      this.place(animal, count++);
      if (animal === this.hovered) outlined = true;
    }
    this.mesh.thinInstanceCount = count;
    this.mesh.setEnabled(count > 0);
    if (count) {
      this.mesh.thinInstanceBufferUpdated('matrix');
      this.mesh.thinInstanceBufferUpdated(this.kind.pose);
    }
    this.outline.setEnabled(outlined);
    if (!outlined) return;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * OUTLINE_PULSE_SPEED);
    this.outline.outlineWidth = OUTLINE_WIDTH + OUTLINE_PULSE * pulse;
    this.outline.thinInstanceBufferUpdated('matrix');
    this.outline.thinInstanceBufferUpdated(this.kind.pose);
  }

  measureSlope(animal) {
    const reach = this.kind.tiltReach * animal.scale;
    const east = this.groundAt(animal.x + reach, animal.z);
    const west = this.groundAt(animal.x - reach, animal.z);
    const north = this.groundAt(animal.x, animal.z + reach);
    const south = this.groundAt(animal.x, animal.z - reach);
    const usable = [east, west, north, south].every(Number.isFinite);
    animal.normalX = usable ? -(east - west) / (reach * 2) : 0;
    animal.normalZ = usable ? -(north - south) / (reach * 2) : 0;
  }

  turnBy(animal, yaw, most) {
    const turn = wrapAngle(yaw - animal.yaw);
    const applied = Math.max(-most, Math.min(most, turn));
    animal.yaw = wrapAngle(animal.yaw + applied);
    return { applied, left: turn - applied };
  }

  isShown() {
    return true;
  }

  liftOf() {
    return 0;
  }

  shakeOf() {
    return 0;
  }

  pitchOf() {
    return 0;
  }

  rollOf() {
    return 0;
  }

  place(animal, index) {
    const depth = animal.sink * (this.kind.height * animal.scale + 0.02);
    this.position.set(animal.x, animal.ground - depth + this.liftOf(animal), animal.z);
    Quaternion.RotationYawPitchRollToRef(animal.yaw + this.shakeOf(animal), this.pitchOf(animal), this.rollOf(animal), this.turn);
    this.normal.set(animal.normalX, 1, animal.normalZ).normalize();
    Quaternion.FromUnitVectorsToRef(UP, this.normal, this.tilt);
    this.tilt.multiplyToRef(this.turn, this.rotation);
    this.scaling.setAll(animal.scale);
    Matrix.ComposeToRef(this.scaling, this.rotation, this.position, this.matrix);
    const pose = index * POSE_STRIDE;
    this.poses[pose] = animal.phase;
    this.poses[pose + 1] = animal.walk;
    this.poses[pose + 2] = animal.gesture;
    this.poses[pose + 3] = animal.seed;
    if (animal !== this.hovered) {
      this.matrix.copyToArray(this.matrices, index * 16);
      return;
    }
    this.matrix.copyToArray(this.outlineMatrix, 0);
    this.outlinePose.set(this.poses.subarray(pose, pose + POSE_STRIDE));
    Matrix.ScalingToRef(0, 0, 0, this.matrix);
    this.matrix.copyToArray(this.matrices, index * 16);
  }

  clear() {
    this.generation += 1;
    if (this.mesh && !this.mesh.isDisposed()) this.mesh.setEnabled(false);
    if (this.outline && !this.outline.isDisposed()) this.outline.setEnabled(false);
    this.hovered = null;
    this.mesh = null;
    this.matrices = null;
    this.poses = null;
    this.animals = [];
    this.level = null;
    this.groundAt = null;
    this.playerAt = null;
  }
}
