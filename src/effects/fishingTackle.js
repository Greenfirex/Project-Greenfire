// Prut s vlascem a splávkem — ohýbá se podle tahu, vlasec se prověsí a splávek letí, houpe se na vlnách, ťuká a při záběru zmizí pod hladinou.
// Napnutý vlasec rudne a chvěje se. Zdolávaná ryba plave na jeho konci a umí vyskočit, úlovek na něm visí. Stejné nářadí používá hráč i rybařící postava; kam prut míří, určuje ten, kdo ho drží.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { loadModel, instantiateModel } from '../utils/assetLoader.js';
import { getFishType, fishModelUrl } from '../data/catalogs/fish.js';
import { ROD } from '../data/catalogs/fishing.js';

const LINE_POINTS = 14;
const LINE_RADIUS = 0.011;
const LINE_COLOR = new Color3(0.86, 0.85, 0.78);
const BOBBER_SIZE = 1.6;
const HANG_LENGTH = 0.8;
const HANG_FOLLOW = 9;
const FLEX_FOLLOW = 10;
const FLEX_STEP = 0.004;
const FLEX_DROP = 0.35;
const FLEX_POWER = 2.2;
const FLEX = { hang: 0.03, fly: 0.12, float: 0.05, fight: 0.9, load: 0.3 };
const FLIGHT_ARC = 1.1;
const RETURN_ARC = 1.4;
const SAG = { float: 0.16, fly: 0.05 };
const NIBBLE_TIME = 0.45;
const NIBBLE_DIP = 0.09;
const BITE_DIP = 0.3;
const FIGHT_DIP = 0.12;
const FISH_DIP = 0.2;
const JUMP_HEIGHT = 1;
const HEADING_FOLLOW = 7;
const TIGHT_COLOR = new Color3(0.93, 0.72, 0.36);
const SNAP_COLOR = new Color3(0.92, 0.22, 0.14);
const TIGHT_FROM = 0.55;
const TREMBLE = 0.05;
const DIP_FOLLOW = 14;

function byBody(node) {
  return node.getChildMeshes().filter((mesh) => mesh.getTotalVertices() > 0);
}

export default class FishingTackle {
  constructor(scene, surfaceAt) {
    this.s = scene;
    this.surfaceAt = surfaceAt;
    this.root = new TransformNode('fishingRod', scene);
    this.root.rotationQuaternion = Quaternion.Identity();
    this.rod = null;
    this.rest = null;
    this.bent = null;
    this.bend = 0;
    this.shownBend = null;
    this.load = 0;
    this.bobber = null;
    this.fish = null;
    this.fishToken = null;
    this.mode = 'hang';
    this.time = 0;
    this.length = 1;
    this.end = new Vector3();
    this.from = new Vector3();
    this.target = new Vector3();
    this.tipAt = new Vector3();
    this.dip = 0;
    this.nibbleLeft = 0;
    this.nibbleDip = NIBBLE_DIP;
    this.biting = false;
    this.placed = false;
    this.onSplash = null;
    this.tension = 0;
    this.jump = 0;
    this.heading = new Vector3(1, 0, 0);
    this.path = Array.from({ length: LINE_POINTS }, () => new Vector3());
    this.line = this.makeLine();
    this.ready = this.build();
    this.setShown(false);
  }

  makeLine() {
    for (const [index, point] of this.path.entries()) point.set(0, index * 0.01, 0);
    const line = CreateTube('fishingLine', { path: this.path, radius: LINE_RADIUS, tessellation: 4, updatable: true }, this.s);
    const material = new StandardMaterial('fishingLineMaterial', this.s);
    material.diffuseColor = LINE_COLOR;
    material.emissiveColor = LINE_COLOR.scale(0.12);
    material.specularColor = Color3.Black();
    line.material = material;
    line.isPickable = false;
    line.alwaysSelectAsActiveMesh = true;
    return line;
  }

  async build() {
    const [rod, bobber] = await Promise.all([loadModel(this.s, ROD.model), loadModel(this.s, ROD.bobber)]);
    if (this.disposed) return;
    const pole = rod ? instantiateModel(this.s, rod, 'fishingRodModel') : null;
    if (pole) {
      pole.scaling.setAll(1);
      pole.parent = this.root;
      [this.rod] = byBody(pole);
      this.rod.makeGeometryUnique();
      this.rest = Float32Array.from(this.rod.getVerticesData('position'));
      this.bent = Float32Array.from(this.rest);
      this.rod.setVerticesData('position', this.bent, true);
      this.rod.alwaysSelectAsActiveMesh = true;
    }
    const float = bobber ? instantiateModel(this.s, bobber, 'fishingBobber') : null;
    if (float) {
      float.scaling.setAll(BOBBER_SIZE);
      float.rotationQuaternion = Quaternion.Identity();
      this.bobber = float;
    }
    this.setShown(this.shown);
  }

  setShown(on) {
    this.shown = on;
    this.root.setEnabled(on);
    this.line.setEnabled(on && this.placed);
    if (this.bobber) this.bobber.setEnabled(on && this.placed && !this.fish);
    if (this.fish) this.fish.setEnabled(on && this.placed);
    if (!on) this.placed = false;
  }

  meshes() {
    return [this.line, ...byBody(this.root), ...(this.bobber ? byBody(this.bobber) : []), ...(this.fish ? byBody(this.fish) : [])];
  }

  place(at, axis, forward) {
    const toward = this.mode === 'hang' ? forward : this.end.subtract(at);
    const front = toward.subtract(axis.scale(Vector3.Dot(toward, axis)));
    if (front.lengthSquared() < 1e-6) front.copyFrom(forward);
    front.normalize();
    const side = Vector3.Cross(axis, front).normalize();
    this.root.position.copyFrom(at);
    Quaternion.RotationQuaternionFromAxisToRef(side, axis, Vector3.Cross(side, axis), this.root.rotationQuaternion);
    this.root.computeWorldMatrix(true);
    this.measureTip();
    if (this.placed) return;
    this.placed = true;
    this.end.copyFrom(this.tipAt);
    this.end.y -= HANG_LENGTH;
    this.setShown(this.shown);
  }

  measureTip() {
    const local = new Vector3(0, ROD.tip - FLEX_DROP * this.bend * this.bend, this.bend);
    Vector3.TransformCoordinatesToRef(local, this.root.getWorldMatrix(), this.tipAt);
  }

  flex(dt) {
    const goal = this.mode === 'fight' ? FLEX.float + FLEX.fight * this.load : this.fish ? FLEX.load : FLEX[this.mode] || 0;
    this.bend += (goal - this.bend) * (1 - Math.exp(-FLEX_FOLLOW * dt));
    this.measureTip();
    if (!this.rod || (this.shownBend !== null && Math.abs(this.bend - this.shownBend) < FLEX_STEP)) return;
    this.shownBend = this.bend;
    for (let index = 0; index < this.rest.length; index += 3) {
      const share = Math.max(0, this.rest[index + 1] / ROD.tip);
      const curve = share ** FLEX_POWER;
      this.bent[index + 1] = this.rest[index + 1] - FLEX_DROP * this.bend * this.bend * curve;
      this.bent[index + 2] = this.rest[index + 2] + this.bend * curve;
    }
    this.rod.updateVerticesData('position', this.bent);
  }

  hang() {
    this.setTension(0);
    this.mode = 'hang';
    this.biting = false;
    this.nibbleLeft = 0;
  }

  cast(point, seconds, onSplash = null) {
    this.setTension(0);
    this.releaseFish();
    this.mode = 'fly';
    this.time = 0;
    this.length = seconds;
    this.from.copyFrom(this.end);
    this.target.set(point.x, this.surfaceAt(point.x, point.z), point.z);
    this.onSplash = onSplash;
    this.dip = 0;
    this.biting = false;
    this.nibbleLeft = 0;
  }

  nibble(strength = 1) {
    this.nibbleLeft = NIBBLE_TIME;
    this.nibbleDip = NIBBLE_DIP * strength;
  }

  bite(on) {
    this.biting = on;
  }

  setTension(tension) {
    if (tension === this.tension) return;
    this.tension = tension;
    const { diffuseColor, emissiveColor } = this.line.material;
    if (tension < TIGHT_FROM) Color3.LerpToRef(LINE_COLOR, TIGHT_COLOR, tension / TIGHT_FROM, diffuseColor);
    else Color3.LerpToRef(TIGHT_COLOR, SNAP_COLOR, Math.min(1, (tension - TIGHT_FROM) / 0.3), diffuseColor);
    diffuseColor.scaleToRef(0.12 + 0.5 * tension, emissiveColor);
  }

  fight(point, load, tension = 0, jump = 0) {
    this.mode = 'fight';
    this.load = load;
    this.jump = jump;
    this.setTension(tension);
    this.target.set(point.x, 0, point.z);
  }

  land(seconds, fish = null) {
    this.setTension(0);
    this.jump = 0;
    this.mode = 'return';
    this.time = 0;
    this.length = seconds;
    this.from.copyFrom(this.end);
    this.biting = false;
    this.nibbleLeft = 0;
    if (fish && !this.fishToken) this.hookFish(fish);
  }

  hookFish({ kind, length }) {
    const token = {};
    this.fishToken = token;
    loadModel(this.s, fishModelUrl(kind)).then((template) => {
      if (this.disposed || this.fishToken !== token || !template) return;
      const node = instantiateModel(this.s, template, 'caughtFish');
      if (!node) return;
      node.scaling.setAll(length || getFishType(kind).length);
      node.rotationQuaternion = Quaternion.Identity();
      this.fish = node;
      this.setShown(this.shown);
    });
  }

  releaseFish() {
    this.fishToken = null;
    if (!this.fish) return;
    this.fish.dispose(false, false);
    this.fish = null;
    this.setShown(this.shown);
  }

  update(dt) {
    if (!this.shown || !this.placed) return;
    this.time += dt;
    this.flex(dt);
    if (this.mode === 'fly') this.moveFlying();
    else if (this.mode === 'return') this.moveReturning();
    else if (this.mode === 'float') this.moveFloating(dt);
    else if (this.mode === 'fight') this.moveFighting(dt);
    else this.moveHanging(dt);
    this.drawLine();
    this.drawEnd();
  }

  moveFlying() {
    const t = Math.min(1, this.time / this.length);
    Vector3.LerpToRef(this.from, this.target, t, this.end);
    this.end.y += FLIGHT_ARC * 4 * t * (1 - t);
    if (t < 1) return;
    this.mode = 'float';
    this.dip = 0.5;
    if (this.onSplash) this.onSplash(this.target);
    this.onSplash = null;
  }

  hangPoint() {
    return new Vector3(this.tipAt.x, this.tipAt.y - HANG_LENGTH, this.tipAt.z);
  }

  moveReturning() {
    const t = Math.min(1, this.time / this.length);
    Vector3.LerpToRef(this.from, this.hangPoint(), t, this.end);
    this.end.y += RETURN_ARC * 4 * t * (1 - t);
    if (t >= 1) this.hang();
  }

  moveFloating(dt) {
    this.nibbleLeft = Math.max(0, this.nibbleLeft - dt);
    const nibble = this.nibbleLeft > 0 ? this.nibbleDip * Math.abs(Math.sin((NIBBLE_TIME - this.nibbleLeft) / NIBBLE_TIME * Math.PI * 2)) : 0;
    const goal = this.biting ? BITE_DIP + 0.05 * Math.sin(this.time * 26) : nibble;
    this.dip += (goal - this.dip) * (1 - Math.exp(-DIP_FOLLOW * dt));
    this.end.set(this.target.x, this.surfaceAt(this.target.x, this.target.z) - this.dip, this.target.z);
  }

  moveFighting(dt) {
    const follow = 1 - Math.exp(-6 * dt);
    const before = this.end.clone();
    this.end.x += (this.target.x - this.end.x) * follow;
    this.end.z += (this.target.z - this.end.z) * follow;
    this.end.y = this.surfaceAt(this.end.x, this.end.z) - (this.fish ? FISH_DIP : FIGHT_DIP) + JUMP_HEIGHT * Math.sin(Math.PI * this.jump);
    const moved = this.end.subtract(before);
    if (this.jump <= 0) moved.y = 0;
    if (moved.lengthSquared() < 1e-8) return;
    Vector3.LerpToRef(this.heading, moved.normalize(), 1 - Math.exp(-HEADING_FOLLOW * dt), this.heading);
    if (this.heading.lengthSquared() < 1e-4) this.heading.copyFrom(moved);
    this.heading.normalize();
  }

  moveHanging(dt) {
    this.end.addInPlace(this.hangPoint().subtract(this.end).scaleInPlace(1 - Math.exp(-HANG_FOLLOW * dt)));
  }

  drawLine() {
    const reach = Vector3.Distance(this.tipAt, this.end);
    const sag = this.biting ? 0 : (SAG[this.mode] || 0) * reach;
    const tremble = TREMBLE * Math.max(0, this.tension - TIGHT_FROM) * Math.sin(this.time * 90);
    for (const [index, point] of this.path.entries()) {
      const t = index / (LINE_POINTS - 1);
      Vector3.LerpToRef(this.tipAt, this.end, t, point);
      point.y -= (sag + tremble) * 4 * t * (1 - t);
    }
    CreateTube('fishingLine', { path: this.path, radius: LINE_RADIUS, instance: this.line });
  }

  drawEnd() {
    if (this.bobber) {
      this.bobber.position.copyFrom(this.end);
      const lean = this.mode === 'float' ? 0.12 * Math.sin(this.time * 1.7) + this.dip : 0;
      Quaternion.RotationYawPitchRollToRef(this.time * 0.2, lean, 0, this.bobber.rotationQuaternion);
    }
    if (!this.fish) return;
    if (this.mode === 'fight') {
      this.drawSwimmer();
      return;
    }
    const up = this.tipAt.subtract(this.end).normalize();
    const flap = Math.sin(this.time * 17) * 0.35;
    const side = Vector3.Cross(up, new Vector3(Math.sin(flap), 0.001, Math.cos(flap))).normalize();
    Quaternion.RotationQuaternionFromAxisToRef(up, side, Vector3.Cross(up, side), this.fish.rotationQuaternion);
    const half = this.fish.scaling.x * 0.5;
    this.fish.position.set(this.end.x - up.x * half, this.end.y - up.y * half, this.end.z - up.z * half);
  }

  drawSwimmer() {
    const wag = Math.sin(this.time * 14) * 0.22;
    const nose = this.heading.add(new Vector3(-this.heading.z * wag, 0, this.heading.x * wag)).normalize();
    const side = Vector3.Cross(nose, Vector3.Up()).normalize();
    Quaternion.RotationQuaternionFromAxisToRef(nose, Vector3.Cross(side, nose), side, this.fish.rotationQuaternion);
    const half = this.fish.scaling.x * 0.5;
    this.end.subtractToRef(nose.scaleInPlace(half), this.fish.position);
  }

  dispose() {
    this.disposed = true;
    this.releaseFish();
    if (this.bobber) this.bobber.dispose(false, false);
    this.line.dispose(false, true);
    this.root.dispose(false, false);
  }
}
