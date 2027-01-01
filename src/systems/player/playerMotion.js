// Sladí chůzi a běh s došlapem. Postoj, dech a náklony mění jen pózu postavy.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { angleGap } from '../../utils/angles.js';
import { smoothstep } from '../../utils/noise.js';
import { randomIn } from '../../utils/rng.js';
import { PLAYER_ANIM_SPEEDS } from '../../data/catalogs/modelCatalog.js';

const CONTACT = { walk: 0.28, run: 0.30, crouchWalk: 0.25 };
const STRETCH_END = 3.4;
const WIPE_END = 2.2;
const HUNGER_END = 3.1;

function stridePhase(group, key) {
  const progress = (group.getCurrentFrame() - group.from) / (group.to - group.from);
  return (progress + 1 - CONTACT[key]) % 1;
}

export default {
  updateStrideBlend() {
    const motion = this.motion;
    if (!motion.blendTime) return;
    const dt = this.s.getEngine().getDeltaTime() / 1000;
    const before = motion.blendElapsed;
    motion.blendElapsed += dt;
    this.current.blendingSpeed = smoothstep(0, motion.blendTime, motion.blendElapsed)
      - smoothstep(0, motion.blendTime, before);
    if (motion.blendElapsed >= motion.blendTime) motion.blendTime = 0;
  },

  playStride(key, scale, heading, stride) {
    const group = this.anims[key];
    if (!group) return;
    const motion = this.motion;
    const moving = this.currentKey in CONTACT;
    const phase = moving ? stridePhase(this.current, this.currentKey) : null;
    if (moving && motion.phase != null && (phase + 0.5 < motion.phase || (motion.phase < 0.5 && phase >= 0.5))) {
      const { x, z } = this.soleSample(phase < 0.5 ? 'left' : 'right') || this.root.position;
      this.onStep?.(x, z, this.currentKey === 'run');
    }
    const fastest = key === 'run' ? 1 : Math.max(1, this.loadPace?.() ?? 1);
    const speed = PLAYER_ANIM_SPEEDS[key] * Math.min(fastest, scale);
    if (Math.abs(group.speedRatio - speed) > 0.001) group.speedRatio = speed;
    if (this.currentKey !== key) {
      const blend = stride && (this.currentKey === 'idle' || this.currentKey === 'walk' || this.currentKey === 'run');
      this.nextBlend = moving ? 0.22 : 0.16;
      this.play(key);
      if (blend) {
        motion.blendTime = moving ? 0.09 : 0.11;
        group.blendingSpeed = 0;
      }
      if (moving) group.goToFrame(group.from + ((phase + CONTACT[key]) % 1) * (group.to - group.from));
    }
    motion.phase = phase ?? stridePhase(group, key);
    motion.strideTurn = stride;
    motion.heading = heading;
  },

  poseWading(dt) {
    const motion = this.motion;
    const run = this.currentKey === 'run';
    const moving = run || this.currentKey === 'walk';
    if (!this.wadeAt || !this.idleNodes || !this.freeToRelax() || (!moving && this.currentKey !== 'idle')) {
      motion.wade = 0;
      return;
    }
    const { x, z } = this.root.position;
    const depth = moving ? this.wadeAt(x, z) : 0;
    motion.wade += (depth - motion.wade) * (1 - Math.exp(-10 * dt));
    if (motion.wade < 0.001) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    const effort = motion.wade * (run ? 0.72 : 1);
    const { spine, head, leftUpper } = this.idleNodes;
    for (const node of spine) this.turnBone(node, right, 0.19 * effort / spine.length);
    this.turnBone(head, right, -0.13 * effort);
    this.turnBone(this.armNodes?.upper, forward, -0.42 * effort);
    this.turnBone(leftUpper, forward, 0.42 * effort);
    if (!moving) return;
    const phase = stridePhase(this.current, this.currentKey);
    for (const side of ['left', 'right']) {
      const foot = this.footBones[side];
      if (!foot?.parent?.parent) continue;
      const step = side === 'left' ? phase : (phase + 0.5) % 1;
      const lift = smoothstep(run ? 0.25 : 0.46, 0.71, step) * (1 - smoothstep(0.71, 0.98, step));
      const bend = lift * effort * (run ? 0.31 : 0.53);
      this.turnBone(foot.parent.parent, right, -bend);
      this.turnBone(foot.parent, right, bend * 1.8);
      this.turnBone(foot, right, -bend * 0.8);
    }
  },

  restoreHipPosition() {
    const offset = this.motion.hipOffset;
    if (!this.hipsNode || !offset.lengthSquared()) return;
    this.hipsNode.position.subtractInPlace(offset);
    offset.setAll(0);
  },

  freeToRelax() {
    return !this.heldToolKey && !this.offNode && !this.spellFire && this.bowState !== 'hand' && !this.weaponDrawn
      && !this.eatBlend && !this.mealStage && !this.drinkState && this.useTimer <= 0 && this.toolSwapLeft <= 0
      && !this.lying && !this.dead && this.strikeTimer <= 0 && this.pickupTimer <= 0 && this.igniteTimer <= 0
      && !this.craftPose && !this.seat && !this.bed && !this.climb;
  },

  advanceRest(dt) {
    const motion = this.motion;
    if (this.sprinting) {
      const fatigue = 1 - (this.staminaShare?.() ?? 1);
      motion.effort = Math.min(1, motion.effort + dt * (0.18 + 0.16 * fatigue));
    } else if (this.weighedDown()) {
      motion.effort = Math.min(1, motion.effort + dt * 0.8);
    } else {
      motion.effort = Math.max(0, motion.effort - dt * 0.16);
    }
    motion.breath += dt * (1.65 + 3.2 * motion.effort);
    motion.release = Math.max(0, motion.release - dt / 0.22);
    if (this.currentKey !== 'idle' || !this.freeToRelax() || this.needsRest() || motion.effort > 0.25 || this.wantsMove()) {
      if (motion.standing > motion.gestureAt) {
        motion.gestureTime = motion.standing - motion.gestureAt;
        motion.release = 1;
      }
      if (motion.standing > 0) motion.gestureAt = randomIn([7, 13]);
      motion.standing = 0;
      return;
    }
    const waiting = motion.standing <= motion.gestureAt;
    motion.standing += dt;
    if (waiting && motion.standing > motion.gestureAt) motion.gesture = this.chooseIdleGesture();
    const end = motion.gesture === 'stretch' ? STRETCH_END : motion.gesture === 'hunger' ? HUNGER_END : WIPE_END;
    if (motion.standing > motion.gestureAt + end) {
      motion.gestureAt = motion.standing + randomIn([10, 17]);
      this.glance.wait = randomIn([2, 4]);
    }
  },

  chooseIdleGesture() {
    const effects = this.survivalEffects?.() || [];
    const choices = [];
    if (effects.includes('starving')) choices.push('hunger');
    if (effects.includes('dehydrated')) choices.push('thirst');
    if (!choices.length) {
      if (effects.includes('hungry')) choices.push('hunger');
      if (effects.includes('thirsty')) choices.push('thirst');
      if (this.rainExposure > 0) choices.push('rain');
    }
    if (!choices.length) choices.push('wipe', 'stretch');
    return choices[(choices.indexOf(this.motion.gesture) + 1) % choices.length];
  },

  idleGesture() {
    this.stretchShieldAxis = null;
    const { standing, gestureAt, gesture, release, gestureTime } = this.motion;
    if (!release && this.currentKey !== 'idle') return;
    const t = release ? gestureTime : standing - gestureAt;
    const head = this.idleNodes?.head;
    if (t <= 0 || !gesture || !this.armNodes || !this.leftArm || !head || !this.freeToRelax()) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    const weight = (release ? smoothstep(0, 1, release) : 1) * (1 - Math.max(this.condition.brace, this.condition.clutch));
    const up = Vector3.Up();
    if (gesture === 'hunger') {
      const hold = weight * smoothstep(0, 0.75, t) * (1 - smoothstep(2.2, HUNGER_END, t));
      const spine = this.idleNodes.spine[0];
      if (!spine) return;
      this.turnBone(spine, right, 0.18 * hold);
      this.turnBone(head, right, 0.16 * hold);
      this.refreshNode(spine);
      const outside = this.weaponSideOut(forward).scale(-1);
      const belly = spine.getAbsolutePosition().add(forward.scale(0.18)).subtract(up.scale(0.13));
      const wrist = belly.add(outside.scale(0.12 + 0.035 * Math.sin(t * 4)));
      const { upper, fore, hand, gripFront } = this.leftArm;
      this.reachArm(upper, fore, hand, wrist, outside.subtract(forward).subtract(up), hold);
      if (gripFront) this.aimBone(hand, gripFront, wrist.subtract(outside.scale(0.16)), hold);
      return;
    }
    if (gesture === 'stretch') {
      if (this.shieldNode && (!this.shieldOnBack || this.leftSwap?.shield)) {
        this.stretchShieldAxis = this.shieldForearmAxis();
      }
      const lift = weight * smoothstep(0, 1.15, t) * (1 - smoothstep(2.1, STRETCH_END, t));
      const bend = weight * smoothstep(0.25, 1.4, t) * (1 - smoothstep(1.95, 3.05, t));
      for (const [arm, side] of [[this.armNodes, -1], [this.leftArm, 1]]) {
        this.turnBone(arm.upper, forward, side * lift * 1.26);
        this.turnBone(arm.upper, up, side * lift * 0.34);
        this.turnBone(arm.fore, forward, side * bend * 1.42);
        this.turnBone(arm.fore, right, -0.22 * lift);
      }
      this.turnBone(this.idleNodes.spine[0], right, -0.1 * bend);
      this.turnBone(head, right, -0.23 * lift);
      return;
    }
    const lift = weight * smoothstep(0, 0.7, t) * (1 - smoothstep(1.43, WIPE_END, t));
    const sweep = smoothstep(0.65, 1.5, t);
    const { upper, fore, hand, gripFront } = this.armNodes;
    this.turnBone(head, right, (gesture === 'wipe' ? 0.14 : 0.04) * lift);
    head.computeWorldMatrix(true);
    let target = head.getAbsolutePosition().add(up.scale(0.17)).add(forward.scale(0.2));
    if ((gesture === 'thirst' || gesture === 'rain') && this.headSlot) {
      const face = this.mouthFrame();
      const height = gesture === 'rain' ? 0.21 - 0.13 * sweep : 0.08;
      target = face.mouth.add(face.ahead.scale(0.035)).add(up.scale(height));
    }
    const outside = this.weaponSideOut(forward);
    const wrist = target.add(outside.scale((gesture === 'wipe' ? -0.1 : -0.035) + 0.29 * sweep));
    const elbow = outside.add(forward.scale(0.65)).add(up.scale(gesture === 'thirst' ? -1.1 : -0.4));
    this.reachArm(upper, fore, hand, wrist, elbow, lift);
    if (gripFront) this.aimBone(hand, gripFront, wrist.subtract(outside.scale(0.16)), lift);
  },

  relaxWalkingArm(arm, side, forward, weight) {
    if (!arm?.upper || !arm.fore || !arm.hand || !arm.gripFront || !arm.gripBack) return;
    this.turnBone(arm.upper, forward, side * 0.1 * weight);
    this.turnBone(arm.fore, forward, -side * 0.15 * weight);
    const across = this.gripAxis({}, arm);
    const wrist = arm.hand.getAbsolutePosition();
    const axis = wrist.subtract(arm.fore.getAbsolutePosition()).normalize();
    const twist = Vector3.GetAngleBetweenVectorsOnPlane(across, forward, axis);
    this.turnBone(arm.fore, axis, Math.max(-1.15, Math.min(1.15, twist)) * 0.85 * weight);
    const knuckle = arm.fist[0];
    if (knuckle) {
      this.refreshNode(knuckle);
      this.aimBone(arm.hand, knuckle, wrist.add(axis), 0.48 * weight);
    }
    for (const [finger, rest] of arm.fingerRest) {
      const rotation = finger.rotationQuaternion;
      if (rotation) Quaternion.SlerpToRef(rotation, rest, 0.36 * weight, rotation);
    }
  },

  poseMotion(dt) {
    if (!this.idleNodes || !this.hipsNode) return;
    const motion = this.motion;
    const idle = this.currentKey === 'idle';
    const run = this.currentKey === 'run';
    const walking = this.currentKey === 'walk' || run;
    this.updateCondition(dt, idle, walking);
    if (!this.freeToRelax() || (!idle && !walking)) {
      motion.rest = motion.turn = motion.lean = motion.speed = 0;
      motion.release = motion.shift = 0;
      return;
    }
    const speed = run ? 1 : walking ? 0.55 : 0;
    const change = (speed - motion.speed) * (1 - Math.exp(-22 * dt));
    motion.lean += change * 0.23;
    motion.speed += change;
    motion.lean *= Math.exp(-9 * dt);
    const gap = walking ? angleGap(this.bodyFacing, motion.heading ?? this.facing) : 0;
    const bend = Math.max(-1, Math.min(1, gap)) * speed;
    motion.turn += (bend - motion.turn) * (1 - Math.exp(-18 * dt));
    motion.rest += ((idle ? 1 : 0) - motion.rest) * (1 - Math.exp(-12 * dt));
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    if (this.currentKey === 'walk') {
      const weight = (1 - motion.rest) * (1 - motion.release);
      this.relaxWalkingArm(this.armNodes, 1, forward, weight);
      this.relaxWalkingArm(this.leftArm, -1, forward, weight);
    }
    if (Math.abs(motion.turn) < 0.001) motion.turn = 0;
    if (Math.abs(motion.lean) < 0.001) motion.lean = 0;
    const rest = motion.rest < 0.001 ? 0 : motion.rest;
    if (!rest && !motion.lean && !motion.turn) return;
    const breath = Math.sin(motion.breath);
    const effort = smoothstep(0.08, 1, motion.effort);
    const balance = Math.tanh(2.2 * Math.sin(motion.standing * 0.93)) * (1 - effort) * (1 - this.condition.hurt);
    motion.shift += (balance - motion.shift) * (1 - Math.exp(-9 * dt));
    const shift = motion.shift * rest;
    if (rest) {
      const knee = (0.135 - 0.07 * effort) * rest;
      for (const foot of Object.values(this.footBones)) {
        if (!foot?.parent?.parent) continue;
        this.turnBone(foot.parent.parent, right, knee);
        this.turnBone(foot.parent, right, -2 * knee);
        this.turnBone(foot, right, knee);
        this.turnBone(foot.parent.parent, forward, -0.07 * shift);
        this.turnBone(foot, forward, 0.07 * shift);
      }
      const parent = this.hipsNode.parent.computeWorldMatrix(true);
      Vector3.TransformNormalToRef(right.scale(0.058 * shift), Matrix.Invert(parent), motion.hipOffset);
      motion.hipOffset.y += (0.019 - 0.009 * effort) * rest;
      this.hipsNode.position.addInPlace(motion.hipOffset);
    }
    const lean = motion.lean + rest * (-0.105 + 0.36 * effort - (0.029 + 0.073 * effort) * breath);
    const look = idle ? this.glance.yaw * 0.45 : 0;
    const { spine, head } = this.idleNodes;
    for (const node of spine) {
      this.turnBone(node, right, lean / spine.length);
      this.turnBone(node, forward, (shift * 0.074 - motion.turn * 0.21) / spine.length);
      this.turnBone(node, Vector3.Up(), (motion.turn * 0.22 + look + shift * 0.08) / spine.length);
    }
    this.turnBone(head, right, -lean * 0.55 + rest * effort * 0.17);
    this.turnBone(head, forward, -shift * 0.048);
    this.turnBone(head, Vector3.Up(), motion.turn * 0.24);
    const hang = (0.11 - effort * 0.36 + breath * 0.035) * rest;
    this.turnBone(this.armNodes?.upper, right, hang - shift * 0.09);
    this.turnBone(this.idleNodes.leftUpper, right, hang + shift * 0.09);
  },
};
