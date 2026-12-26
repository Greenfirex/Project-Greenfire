// Část hratelné postavy: drobné pohyby rukou nad animací — jídlo k puse (pochodeň mezitím k boku), lok z láhve
// (tělo hraje animace, kód drží láhev za hrdlo a při loku dovede ruku k puse), máchnutí při použití věci a pití z dlaní až na hladinu.
// Patří k PlayerSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { getDecoration } from '../../data/catalogs/decorations.js';
import { FINGER_BEND } from '../../data/catalogs/items.js';
import { FILL_POSE } from './playerFill.js';
import { loadModel, instantiateModel } from '../../utils/assetLoader.js';

const EAT_SECONDS = 1.2;
const EAT_FADE = 0.4;
const EAT_BITE_AT = 0.9;
const MOUTH_UP = 0.25;
const MOUTH_AHEAD = 0.6;
const HAND_AHEAD = 0.45;
const EAT_ELBOW_OUT = 0.7;
const EAT_CURL = -0.6;
const MEAL_UPRIGHT = 0.5;
const MEAL_GRIP = 0.3;
const PALM_AT = 0.5;
const FIST_AT = 0.85;
const WRAP_CURL = -1.4;
const MEAL_THICKNESS = 0.012;
const PALM_DEPTH = 0.02;
const FINGER_JOINTS = FINGER_BEND.length;
const FINGER_PAD = 0.01;
const FINGER_TIP = 0.9;
const FINGER_STEPS = 5;
const USE_SECONDS = 0.6;
const USE_REACH = 0.98;
const USE_DROP = 0.04;
const USE_ELBOW_OUT = 0.5;
const USE_CURL = 0.35;
const DRINK_ENTER_BLEND = 0.025;
const DRINK_SIP_AT = 3.0;
const DRINK_AGAIN_AT = 4.0;
const DRINK_AGAIN_BLEND = 0.04;
const DRINK_SCOOP = [0.1, 0.5, 1.6, 2.2];
const DRINK_SPREAD = 0.06;
const DRINK_ELBOW_OUT = 0.6;
const DRINK_CURL = 0.4;
const DRINK_DIP = 0.03;
const DRINK_LEAN = 0.6;
const SWIG_SIP_AT = 1.9;
const SWIG_LIFT = [0.3, 1.0, 3.0, 3.6];
const SWIG_AHEAD = 0.12;
const SWIG_ABOVE = 0.2;
const TALK_FROM = ['idle', 'holdTool', 'combatStance'];

export const MEAL_HOLD_DEFAULTS = {
  grip: MEAL_GRIP,
  thickness: MEAL_THICKNESS,
  curl: WRAP_CURL,
  spread: 0,
  twist: 0,
  tilt: [0, 0],
  at: PALM_AT,
  turn: 0,
  thumbward: 0,
  ahead: SWIG_AHEAD,
  above: SWIG_ABOVE,
  wrist: [0, 0, 0],
};

function mealModel(hold) {
  if (!hold) return null;
  const grip = Number.isFinite(hold.grip) ? hold.grip : MEAL_GRIP;
  const neck = Number.isFinite(hold.neck) ? hold.neck : null;
  if (hold.model) return { model: hold.model, scale: hold.scale || 1, grip, neck };
  const deco = getDecoration(hold.decoration);
  return deco && deco.model ? { model: deco.model, scale: (deco.scale || 1) * (hold.scale || 1), grip, neck } : null;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export default {
  eat(hold = null, swig = false) {
    if (!this.ready || this.dead || this.lying || this.climb || !this.leftArm) return 0;
    if (this.strikeTimer > 0 || this.pickupTimer > 0 || this.igniteTimer > 0) return 0;
    if (this.dodgeTimer > 0 || this.flinchTimer > 0 || this.mealStage || this.leftSwap) return 0;
    this.takeHold(hold);
    this.mealSwig = swig && Boolean(this.anims.swig);
    const bite = this.mealSwig ? SWIG_SIP_AT / (this.anims.swig.speedRatio || 1) : EAT_BITE_AT;
    if (this.bowTravel > 0) {
      this.mealStage = 'bow';
      this.showMeal(hold);
      return this.bowTravel + bite;
    }
    const stow = this.torchHidden ? null : this.offHandStow();
    this.mealStage = stow ? 'stow' : 'bite';
    this.showMeal(hold);
    if (!stow) {
      this.beginBite();
      return bite;
    }
    return this.startPocket(stow, () => this.stowForMeal(true), () => this.beginBite()) + bite;
  },

  takeHold(hold) {
    this.fillHeld = false;
    this.mealCurl = !hold ? EAT_CURL : Number.isFinite(hold.curl) ? hold.curl : WRAP_CURL;
    this.mealThickness = hold && Number.isFinite(hold.thickness) ? hold.thickness : MEAL_THICKNESS;
    this.mealInPalm = Boolean(hold && hold.palm);
    this.mealSideBite = null;
    this.mealTurn = hold && Number.isFinite(hold.turn) ? hold.turn : 0;
    this.mealPalmAt = hold && Number.isFinite(hold.at) ? hold.at : PALM_AT;
    this.mealThumbward = hold && Number.isFinite(hold.thumbward) ? hold.thumbward : 0;
    this.mealSpread = hold && Number.isFinite(hold.spread) ? hold.spread : 0;
    this.mealFingers = hold && Array.isArray(hold.fingers) ? hold.fingers : null;
    this.mealTwist = hold && Number.isFinite(hold.twist) ? hold.twist : 0;
    this.mealTilt = hold && Array.isArray(hold.tilt) ? hold.tilt : null;
    this.mealAhead = hold && Number.isFinite(hold.ahead) ? hold.ahead : SWIG_AHEAD;
    this.mealAbove = hold && Number.isFinite(hold.above) ? hold.above : SWIG_ABOVE;
    this.mealWrist = hold && Array.isArray(hold.wrist) ? hold.wrist : null;
  },

  beginBite() {
    if (!this.eating()) return;
    this.mealStage = 'bite';
    this.eatClock = 0;
    if (!this.mealSwig) {
      this.eatTimer = EAT_SECONDS;
      return;
    }
    const length = this.animLength('swig', 0);
    this.eatTimer = length;
    this.pickupKey = 'swig';
    this.pickupTimer = length;
    this.pickupImpactAt = 0;
    this.play('swig', true, false);
  },

  eating() {
    return this.mealStage === 'bow' || this.mealStage === 'stow' || this.mealStage === 'bite';
  },

  finishBite() {
    this.eatTimer = 0;
    this.dropMeal();
    this.mealStage = this.mealStowed ? 'draw' : null;
  },

  gesture() {
    if (!this.ready || this.dead || this.lying || this.talkTimer > 0) return 0;
    if (this.strikeTimer > 0 || this.pickupTimer > 0 || this.igniteTimer > 0 || this.flinchTimer > 0 || this.dodgeTimer > 0) return 0;
    if (this.mealStage || this.drinkState || this.useTimer > 0) return 0;
    if (this.seat || this.climb || !TALK_FROM.includes(this.currentKey)) return 0;
    const key = this.talkKey === 'talkA' && this.anims.talkB ? 'talkB' : 'talkA';
    if (!this.anims[key]) return 0;
    this.talkKey = key;
    this.talkTimer = this.animLength(key, 0);
    this.play(key, true, false);
    return this.talkTimer;
  },

  stepTalk(dt) {
    this.talkTimer = Math.max(0, this.talkTimer - dt);
    if (this.talkTimer > 0 && !this.seat && !this.wantsMove() && !this.autoWalk) {
      this.play(this.talkKey);
      return true;
    }
    this.talkTimer = 0;
    return false;
  },

  stopEating() {
    this.eatTimer = 0;
    if (this.pickupKey === 'swig' && this.pickupTimer > 0) this.pickupTimer = Math.min(this.pickupTimer, 1e-4);
    this.dropMeal();
    if (this.leftSwap && this.leftSwap.onSwap) this.leftSwap = null;
    this.mealStage = null;
    if (this.mealStowed) this.stowForMeal(false);
  },

  stowForMeal(away) {
    this.mealStowed = away;
    this.hideTorchForMeal(away);
  },

  drawAfterMeal() {
    const stow = this.offHandStow();
    if (!stow) {
      this.stopEating();
      return;
    }
    this.startPocket(stow, () => this.stowForMeal(false), () => { this.mealStage = null; });
  },

  tickGestures(dt) {
    if (this.useTimer > 0) this.useTimer = Math.max(0, this.useTimer - dt);
    this.tickDrink(dt);
    if (this.mealStage === 'bow' && !this.bowTravel) this.beginBite();
    if (this.eatTimer <= 0) return;
    if (this.mealSwig && this.wantsMove()) {
      this.stopEating();
      return;
    }
    this.eatClock += dt;
    this.eatTimer -= dt;
    if (this.eatTimer <= 0) this.finishBite();
  },

  prefetchMeal(hold) {
    const meal = mealModel(hold);
    if (!meal) return Promise.resolve(null);
    if (!this.mealTemplates) this.mealTemplates = new Map();
    if (this.mealTemplates.has(meal.model)) return Promise.resolve(this.mealTemplates.get(meal.model));
    return loadModel(this.s, meal.model).then((template) => {
      this.mealTemplates.set(meal.model, template);
      return template;
    });
  },

  showMeal(hold) {
    this.dropMeal();
    const meal = mealModel(hold);
    if (!meal) return;
    const factor = meal.scale;
    const token = {};
    this.mealToken = token;
    const build = (template) => {
      if (this.mealToken !== token || !(this.eating() || this.fillHeld)) return;
      const node = instantiateModel(this.s, template, 'playerMeal');
      if (!node) return;
      node.scaling.scaleInPlace(factor);
      const bounds = node.getHierarchyBoundingVectors(true);
      const size = bounds.max.subtract(bounds.min);
      if (Number.isFinite(hold.sideBite)) {
        this.mealSideBite = { reach: (hold.sideBite - meal.grip) * size.y, depth: hold.biteDepth };
      }
      const local = 1 / (node.scaling.x || 1);
      node.metadata = {
        lift: (0.5 - meal.grip) * size.y - ((bounds.min.y + bounds.max.y) * 0.5 - node.getAbsolutePosition().y),
        below: meal.grip * size.y,
        above: (1 - meal.grip) * size.y,
        radius: Math.min(size.x, size.y, size.z) * 0.5,
        neck: meal.neck,
        grip: meal.grip,
        center: bounds.min.add(bounds.max).scale(0.5 * local),
        half: size.scale(0.5 * local),
      };
      node.setEnabled(false);
      this.mealNode = node;
    };
    const ready = this.mealTemplates ? this.mealTemplates.get(meal.model) : undefined;
    if (ready !== undefined) build(ready);
    else this.prefetchMeal(hold).then(build);
  },

  dropMeal() {
    this.mealToken = null;
    if (!this.mealNode) return;
    this.mealNode.dispose(false, false);
    this.mealNode = null;
  },

  hideTorchForMeal(hide) {
    const node = this.offNode;
    if (hide) {
      if (node && node.isEnabled()) {
        node.setEnabled(false);
        if (this.torchFire) this.torchFire.detach();
      }
      this.torchHidden = true;
      return;
    }
    if (!this.torchHidden) return;
    this.torchHidden = false;
    if (node) node.setEnabled(true);
    this.refreshTorchFire();
  },

  mouthFrame() {
    this.refreshNode(this.headSlot);
    const frame = this.headSlot.getWorldMatrix();
    const up = Vector3.TransformNormal(Vector3.Up(), frame);
    const size = up.length() * (this.headTop || 1);
    const ahead = Vector3.TransformNormal(new Vector3(0, 0, 1), frame).normalize();
    up.normalize();
    const mouth = this.headSlot.getAbsolutePosition()
      .add(up.scale(size * MOUTH_UP))
      .add(ahead.scale(size * MOUTH_AHEAD));
    return { mouth, ahead, up, size };
  },

  feedMouth(dt) {
    const eating = this.eatTimer > 0;
    this.eatBlend = clamp01(this.eatBlend + (eating ? dt : -dt) / EAT_FADE);
    this.hideTorchForMeal(this.bowTravel > 0 || this.mealStowed || this.eatBlend > 0 || Boolean(this.fillHeld || this.craftPose || this.climb));
    if (this.mealStage === 'draw' && !this.eatBlend && !this.leftSwap) this.drawAfterMeal();
    if (!this.eatBlend || !this.leftArm || !this.headSlot || !this.idleNodes || !this.armNodes) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const { mouth, ahead, up, size } = this.mouthFrame();
    const pole = Vector3.Down().add(this.weaponSideOut(forward).scale(-EAT_ELBOW_OUT));
    if (this.mealSwig) {
      const lift = this.swigLift() * this.eatBlend;
      this.swigTilt = lift;
      if (lift > 0) {
        const neck = mouth.add(ahead.scale(size * this.mealAhead)).add(up.scale(size * this.mealAbove));
        this.reachPoint(this.leftArm, neck, pole, { curl: this.mealCurl ?? EAT_CURL }, null, lift);
        this.turnWrist(forward, lift);
      }
      this.placeMeal(eating ? mouth : null);
      return;
    }
    if (this.mealSideBite) {
      const lips = mouth.subtract(ahead.scale(size * 0.17));
      this.feedSide(lips, ahead, pole);
      this.placeMeal(eating && this.eatClock < EAT_BITE_AT ? lips : null);
      return;
    }
    const fist = mouth.add(ahead.scale(size * HAND_AHEAD));
    this.reachPoint(this.leftArm, fist, pole, { curl: this.mealCurl ?? EAT_CURL }, null, this.eatBlend);
    this.aimMealFist(mouth, this.eatBlend);
    this.turnWrist(forward, this.eatBlend);
    if (this.mealInPalm && this.mealNode) {
      const hand = this.palmFrame();
      const radius = this.mealNode.metadata?.radius;
      if (hand && radius) {
        const target = mouth.add(ahead.scale(radius * 0.65 - 0.014)).add(up.scale(0.029));
        const offset = this.mealPalmCenter(hand, radius).subtract(hand.wrist);
        const arm = this.leftArm;
        const release = clamp01((EAT_SECONDS - this.eatClock) / (EAT_SECONDS - EAT_BITE_AT));
        this.reachArm(arm.upper, arm.fore, arm.hand, target.subtract(offset), pole, this.eatBlend * release);
      }
    }
    this.placeMeal(eating && this.eatClock < EAT_BITE_AT ? mouth : null);
  },

  feedSide(mouth, ahead, pole) {
    const { reach, depth } = this.mealSideBite;
    const along = Vector3.Cross(ahead, Vector3.Up()).normalize();
    const approach = clamp01((EAT_BITE_AT - this.eatClock) / EAT_FADE);
    const target = mouth.subtract(along.scale(reach)).add(ahead.scale(depth + 0.12 * approach ** 2));
    const arm = this.leftArm;
    const bones = [arm.upper, arm.fore, arm.hand];
    const before = bones.map((bone) => bone.rotationQuaternion.clone());
    this.reachPoint(arm, target, pole, { curl: this.mealCurl * this.eatBlend }, null, 1);
    this.aimMealFist(mouth, 1, along);
    for (let pass = 0; pass < 3; pass++) {
      const hand = this.palmFrame();
      if (!hand) break;
      const offset = this.mealChannel(hand).subtract(hand.wrist);
      this.reachArm(arm.upper, arm.fore, arm.hand, target.subtract(offset), pole, 1);
      this.aimMealFist(mouth, 1, along);
    }
    this.blendBones(bones, before, this.eatBlend ** 2 * (3 - 2 * this.eatBlend));
  },

  blendBones(bones, before, weight) {
    bones.forEach((bone, index) => {
      Quaternion.SlerpToRef(before[index], bone.rotationQuaternion, weight, bone.rotationQuaternion);
      const turned = this.boneTurns.get(bone);
      if (turned) turned.turned = bone.rotationQuaternion.clone();
    });
  },

  swigLift() {
    const [start, full, hold, end] = SWIG_LIFT;
    const group = this.anims.swig;
    const time = this.eatClock * ((group && group.speedRatio) || 1);
    if (this.eatTimer <= 0 || time <= start || time >= end) return 0;
    const ease = (value) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(value));
    if (time < full) return ease((time - start) / (full - start));
    if (time <= hold) return 1;
    return ease((end - time) / (end - hold));
  },

  mealToward(mouth) {
    const fist = this.fistCenter(this.leftArm);
    return mouth.subtract(fist).normalize().add(Vector3.Up().scale(MEAL_UPRIGHT)).normalize();
  },

  mealAxis(mouth) {
    const arm = this.leftArm;
    return arm.gripFront && arm.gripBack ? this.gripAxis({}, arm) : this.mealToward(mouth);
  },

  aimMealFist(mouth, weight, direction = null) {
    const arm = this.leftArm;
    if (!arm.gripFront || !arm.gripBack) return;
    const now = this.mealInPalm ? this.palmFrame()?.palm : this.gripAxis({}, arm);
    if (!now) return;
    const wanted = direction || (this.mealInPalm
      ? new Vector3(-Math.sin(this.bodyFacing), 1, -Math.cos(this.bodyFacing)).normalize()
      : this.mealToward(mouth));
    const axis = Vector3.Cross(now, wanted);
    if (axis.lengthSquared() < 1e-8) return;
    const angle = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(now, wanted))));
    this.turnBone(arm.hand, axis.normalize(), angle * weight);
  },

  turnWrist(forward, weight) {
    const wrist = this.mealWrist;
    const { fore, hand } = this.leftArm;
    if (!wrist || !weight || !fore || !hand) return;
    fore.computeWorldMatrix(true);
    hand.computeWorldMatrix(true);
    const twist = hand.getAbsolutePosition().subtract(fore.getAbsolutePosition()).normalize();
    const right = Vector3.Cross(Vector3.Up(), forward);
    const bend = right.subtract(twist.scale(Vector3.Dot(right, twist))).normalize();
    const side = Vector3.Cross(twist, bend).normalize();
    [twist, bend, side].forEach((axis, index) => this.turnBone(hand, axis, (wrist[index] || 0) * weight));
  },

  placeMeal(mouth) {
    const node = this.mealNode;
    if (!node) return;
    if (!mouth) {
      node.setEnabled(false);
      return;
    }
    const hand = this.palmFrame();
    if (!hand) return;
    if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.Identity();
    if (this.mealInPalm) this.placeInPalm(node, hand);
    else this.placeInFist(node, hand, mouth);
    node.setEnabled(true);
  },

  palmFrame(arm = this.leftArm) {
    const [knuckleNode] = arm.fist;
    if (!knuckleNode || !arm.gripFront || !arm.gripBack) return null;
    this.refreshNode(knuckleNode);
    const wrist = arm.hand.getAbsolutePosition();
    const knuckle = knuckleNode.getAbsolutePosition();
    const fingers = knuckle.subtract(wrist).normalize();
    const across = this.gripAxis({}, arm);
    const palm = Vector3.Cross(across, fingers);
    if (palm.lengthSquared() < 1e-8) return null;
    palm.normalize();
    const thumbward = Vector3.Cross(fingers, palm).normalize();
    if (arm.thumb) {
      const base = arm.thumb.parent || arm.thumb;
      this.refreshNode(base);
      if (Vector3.Dot(base.getAbsolutePosition().subtract(knuckle), palm) < 0) palm.scaleInPlace(-1);
    }
    return { wrist, knuckle, fingers, palm, thumbward };
  },

  mealChannel(hand) {
    return Vector3.Lerp(hand.wrist, hand.knuckle, FIST_AT).add(hand.palm.scale(this.mealThickness + PALM_DEPTH));
  },

  placeInFist(node, hand, mouth) {
    const channel = this.mealChannel(hand);
    const along = this.mealSwig ? mouth.subtract(channel).normalize() : this.mealAxis(mouth);
    this.tiltInFist(along, hand);
    if (this.mealSwig) {
      const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
      const pitch = Math.atan2(Math.max(0, -Vector3.Dot(along, forward)), along.y) * this.swigTilt;
      along.copyFrom(Vector3.Up().scale(Math.cos(pitch)).subtract(forward.scale(Math.sin(pitch))));
    }
    const face = this.mealSwig
      ? new Vector3(Math.cos(this.bodyFacing), 0, -Math.sin(this.bodyFacing))
      : mouth.subtract(channel);
    face.subtractInPlace(along.scale(Vector3.Dot(face, along)));
    if (this.mealTwist) face.rotateByQuaternionToRef(Quaternion.RotationAxis(along, this.mealTwist), face);
    if (face.lengthSquared() < 1e-8) Quaternion.FromUnitVectorsToRef(Vector3.Up(), along, node.rotationQuaternion);
    else {
      face.normalize();
      Quaternion.RotationQuaternionFromAxisToRef(Vector3.Cross(along, face), along, face, node.rotationQuaternion);
    }
    const reach = this.mealThickness + FINGER_PAD;
    const shape = node.metadata || {};
    const thumb = this.leftArm.thumb;
    if (this.mealSideBite && thumb?.parent) {
      this.refreshNode(thumb);
      this.aimBone(thumb.parent, thumb, channel.add(along.scale(0.035)), 0.65 * this.eatBlend);
    }
    if (Number.isFinite(shape.neck) && shape.half) {
      this.seatBottle(node, channel);
      this.wrapFingers(hand, this.bottleTouch(node, shape));
      return;
    }
    node.setAbsolutePosition(channel.add(along.scale(shape.lift || 0)));
    this.wrapFingers(hand, (point) => {
      const offset = point.subtract(channel);
      const height = Vector3.Dot(offset, along);
      if (height < -(shape.below ?? Infinity) || height > (shape.above ?? Infinity)) return false;
      return offset.subtract(along.scale(height)).length() < reach;
    });
  },

  seatBottle(node, channel) {
    const shape = node.metadata;
    node.setAbsolutePosition(channel);
    node.computeWorldMatrix(true);
    const held = new Vector3(shape.center.x, shape.center.y + (shape.grip * 2 - 1) * shape.half.y, shape.center.z);
    node.setAbsolutePosition(channel.scale(2).subtract(Vector3.TransformCoordinates(held, node.getWorldMatrix())));
  },

  tiltInFist(along, hand) {
    const tilt = this.mealTilt;
    if (!tilt) return;
    const palm = hand.palm.normalizeToNew();
    const across = Vector3.Cross(along, palm);
    if (across.lengthSquared() < 1e-8) return;
    along.rotateByQuaternionToRef(Quaternion.RotationAxis(palm, tilt[0] || 0), along);
    along.rotateByQuaternionToRef(Quaternion.RotationAxis(across.normalize(), tilt[1] || 0), along);
    along.normalize();
  },

  bottleTouch(node, shape) {
    node.computeWorldMatrix(true);
    const toLocal = Matrix.Invert(node.getWorldMatrix());
    const unit = 1 / (node.scaling.x || 1);
    const { center, half } = shape;
    const bottom = center.y - half.y;
    const neckFrom = bottom + shape.neck * half.y * 2;
    const body = Math.min(half.x, half.z);
    const neck = this.mealThickness * unit;
    const pad = FINGER_PAD * unit;
    return (point) => {
      const local = Vector3.TransformCoordinates(point, toLocal);
      if (local.y < bottom - pad || local.y > center.y + half.y + pad) return false;
      const radius = local.y < neckFrom ? body : neck;
      return Math.hypot(local.x - center.x, local.z - center.z) < radius + pad;
    };
  },

  palmCenter(hand, radius, at = PALM_AT) {
    return Vector3.Lerp(hand.wrist, hand.knuckle, at).add(hand.palm.scale(radius + PALM_DEPTH));
  },

  mealPalmCenter(hand, radius) {
    return this.palmCenter(hand, radius, this.mealPalmAt ?? PALM_AT)
      .add(hand.thumbward.scale(this.mealThumbward || 0));
  },

  placeInPalm(node, hand) {
    const shape = node.metadata || {};
    const half = shape.half || Vector3.One();
    const [long, mid, short] = ['x', 'y', 'z'].sort((a, b) => half[b] - half[a]);
    const turn = this.mealTurn || 0;
    const lengthwise = hand.fingers.scale(Math.cos(turn)).add(hand.thumbward.scale(Math.sin(turn)));
    const axes = { [long]: lengthwise, [short]: hand.palm, [mid]: Vector3.Cross(hand.palm, lengthwise) };
    if (Vector3.Dot(axes.x, Vector3.Cross(axes.y, axes.z)) < 0) axes[mid] = axes[mid].scale(-1);
    Quaternion.RotationQuaternionFromAxisToRef(axes.x, axes.y, axes.z, node.rotationQuaternion);
    const target = this.mealPalmCenter(hand, shape.radius || 0);
    const thumb = this.leftArm.thumb;
    if (thumb && thumb.parent) {
      this.refreshNode(thumb);
      this.aimBone(thumb.parent, thumb, target.add(hand.thumbward.scale(shape.radius || 0)), 0.65 * this.eatBlend);
    }
    node.setAbsolutePosition(target);
    if (shape.center) {
      node.computeWorldMatrix(true);
      const offset = Vector3.TransformCoordinates(shape.center, node.getWorldMatrix()).subtract(target);
      node.setAbsolutePosition(target.subtract(offset));
    }
    if (!shape.half) return;
    node.computeWorldMatrix(true);
    const toLocal = Matrix.Invert(node.getWorldMatrix());
    const pad = FINGER_PAD / (node.scaling.x || 1);
    this.wrapFingers(hand, (point) => {
      const local = Vector3.TransformCoordinates(point, toLocal).subtract(shape.center);
      return (local.x / (half.x + pad)) ** 2 + (local.y / (half.y + pad)) ** 2 + (local.z / (half.z + pad)) ** 2 < 1;
    });
  },

  wrapFingers(hand, touches, grip = null) {
    const arm = this.leftArm;
    if (arm.fingers.length % FINGER_JOINTS) return;
    const side = Vector3.Cross(hand.fingers, hand.palm).normalize();
    const manual = !grip && this.mealFingers;
    const curl = grip ? -WRAP_CURL : -(this.mealCurl ?? EAT_CURL) * this.eatBlend;
    for (let start = 0; start < arm.fingers.length; start += FINGER_JOINTS) {
      const bones = arm.fingers.slice(start, start + FINGER_JOINTS);
      const bend = manual ? (Number(manual[start / FINGER_JOINTS]) || 0) * this.eatBlend : curl;
      const pose = (share) => {
        for (const [index, bone] of bones.entries()) {
          const rest = arm.fingerRest.get(bone);
          if (rest) bone.rotationQuaternion.copyFrom(rest);
          this.turnBone(bone, side, bend * FINGER_BEND[index] * share);
          bone.computeWorldMatrix(true);
        }
      };
      const blocked = (share) => {
        pose(share);
        const joints = bones.map((bone) => bone.getAbsolutePosition());
        const last = joints[joints.length - 1];
        const tip = last.add(last.subtract(joints[joints.length - 2]).scale(FINGER_TIP));
        return [...joints.slice(1), tip].some(touches);
      };
      if (manual) {
        pose(1);
        continue;
      }
      const startShare = grip ? 0 : -(this.mealSpread || 0);
      let open = startShare;
      let shut = open;
      for (let step = 1; step <= FINGER_STEPS; step++) {
        shut = startShare + (1 - startShare) * step / FINGER_STEPS;
        if (blocked(shut)) break;
        open = shut;
      }
      if (open === 1) continue;
      for (let step = 0; step < FINGER_STEPS; step++) {
        const mid = (open + shut) / 2;
        if (blocked(mid)) shut = mid;
        else open = mid;
      }
      pose(open);
    }
  },

  useToward(x, z) {
    if (!this.ready || this.dead || this.lying || this.climb || !this.armNodes || !this.root) return;
    if (this.strikeTimer > 0 || this.pickupTimer > 0 || this.dodgeTimer > 0) return;
    if (Number.isFinite(x) && Number.isFinite(z) && !this.wantsMove()) this.faceTo(x, z);
    this.useTimer = USE_SECONDS;
    this.useAt = Number.isFinite(x) && Number.isFinite(z) ? { x, z } : null;
  },

  reachUse() {
    if (this.useTimer <= 0 || !this.armNodes || !this.idleNodes) return;
    const { upper, fore, hand } = this.armNodes;
    if (!upper || !fore || !hand) return;
    const weight = Math.sin(Math.PI * (1 - this.useTimer / USE_SECONDS));
    if (weight <= 0) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    this.refreshNode(hand);
    const shoulder = upper.getAbsolutePosition().clone();
    const arm = Vector3.Distance(shoulder, fore.getAbsolutePosition()) + Vector3.Distance(fore.getAbsolutePosition(), hand.getAbsolutePosition());
    let toward = forward;
    if (this.useAt) {
      const flat = new Vector3(this.useAt.x - shoulder.x, 0, this.useAt.z - shoulder.z);
      if (flat.lengthSquared() > 1e-6 && Vector3.Dot(flat.normalize(), forward) > 0.2) toward = flat;
    }
    const point = shoulder.add(toward.scale(arm * USE_REACH)).add(Vector3.Down().scale(arm * USE_DROP));
    const pole = Vector3.Down().add(this.weaponSideOut(forward).scale(USE_ELBOW_OUT));
    this.reachPoint(this.armNodes, point, pole, { curl: USE_CURL }, null, weight);
  },

  drink(water) {
    if (!this.ready || this.dead || this.lying || !this.armNodes || !this.root || !water || !this.anims.drink) return 0;
    if (this.strikeTimer > 0 || this.pickupTimer > 0 || this.igniteTimer > 0) return 0;
    if (this.dodgeTimer > 0 || this.flinchTimer > 0 || this.mealStage) return 0;
    this.finishHipSwap();
    this.finishPocket();
    this.useTimer = 0;
    this.faceTo(water.x, water.z);
    const length = this.animLength('drink', 0);
    if (!length) return 0;
    this.pickupKey = 'drink';
    this.pickupTimer = length;
    this.pickupImpactAt = 0;
    this.nextBlend = DRINK_ENTER_BLEND;
    this.play('drink', true, false);
    this.drinkState = { water: water.clone(), clock: 0, scooped: false, sipped: false, again: false };
    return length;
  },

  drinking() {
    return Boolean(this.drinkState);
  },

  stopDrinking() {
    if (!this.drinkState) return;
    this.drinkState = null;
    if ((this.pickupKey === 'drink' || this.pickupKey === FILL_POSE) && this.pickupTimer > 0) this.pickupTimer = Math.min(this.pickupTimer, 1e-4);
  },

  drinkClip() {
    const group = this.anims.drink;
    return this.drinkState ? this.drinkState.clock * ((group && group.speedRatio) || 1) : 0;
  },

  tickDrink(dt) {
    const state = this.drinkState;
    if (!state) return;
    if (state.fill) {
      this.tickFill(dt);
      return;
    }
    if (this.dead || this.pickupKey !== 'drink' || this.pickupTimer <= 0) {
      this.drinkState = null;
      return;
    }
    if (this.wantsMove()) {
      this.stopDrinking();
      return;
    }
    state.clock += dt;
    if (!state.scooped && this.drinkClip() >= DRINK_SCOOP[1]) {
      state.scooped = true;
      if (this.onDrinkScoop) this.onDrinkScoop();
    }
    if (!state.sipped && this.drinkClip() >= DRINK_SIP_AT) {
      state.sipped = true;
      state.again = Boolean(this.onDrinkSip && this.onDrinkSip());
    }
    if (state.again && this.drinkClip() >= DRINK_AGAIN_AT) this.scoopAgain();
  },

  scoopAgain() {
    const group = this.anims.drink;
    group.stop();
    group.blendingSpeed = DRINK_AGAIN_BLEND;
    this.play('drink', true, false);
    this.pickupTimer = this.animLength('drink', 0);
    Object.assign(this.drinkState, { clock: 0, scooped: false, sipped: false, again: false });
  },

  scoopWeight() {
    const [start, full, hold, end] = DRINK_SCOOP;
    const time = this.drinkClip();
    if (time <= start || time >= end) return 0;
    const ease = (value) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(value));
    if (time < full) return ease((time - start) / (full - start));
    if (time <= hold) return 1;
    return ease((end - time) / (end - hold));
  },

  cupDrinkHands(dt) {
    const state = this.drinkState;
    if (!state?.fill) this.dropFill();
    if (!state || !this.leftArm || !this.armNodes || !this.idleNodes) return;
    if (state.fill) {
      this.poseFill(dt);
      return;
    }
    const weight = this.scoopWeight();
    if (!weight) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = this.weaponSideOut(forward);
    const bendAxis = new Vector3(forward.z, 0, -forward.x);
    for (const node of this.idleNodes.spine) this.turnBone(node, bendAxis, DRINK_LEAN * weight / this.idleNodes.spine.length);
    const water = state.water.add(Vector3.Down().scale(DRINK_DIP));
    for (const [arm, side] of [[this.leftArm, -1], [this.armNodes, 1]]) {
      const pole = Vector3.Down().add(right.scale(side * DRINK_ELBOW_OUT));
      this.reachPoint(arm, water.add(right.scale(side * DRINK_SPREAD)), pole, { curl: side * DRINK_CURL }, null, weight);
    }
  },
};
