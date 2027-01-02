// Únava, zranění, hlad, žízeň, déšť a neúnosný náklad mění držení těla bez zásahu do ovládání hráče.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { smoothstep } from '../../utils/noise.js';

const WORN_CYCLE = 26;
const WORN_REST_FROM = 18;

function approach(value, target, rate, dt) {
  const next = target + (value - target) * Math.exp(-rate * dt);
  return Math.abs(next - target) < 0.001 ? target : next;
}

export default {
  weighedDown() {
    return Boolean(this.loadPinned?.());
  },

  needsRest() {
    const { fatigue, hurt, brace } = this.condition;
    return fatigue > 0.1 || hurt > 0.1 || brace > 0;
  },

  updateCondition(dt, idle, moving) {
    const pose = this.condition;
    if ((!idle && !moving) || !this.freeToRelax() || this.inCombat?.()) {
      pose.hurt = pose.limp = pose.clutch = pose.brace = pose.fatigue = pose.dip = pose.worn = 0;
      pose.weakness = pose.rain = 0;
      return;
    }
    const health = this.healthShare?.() ?? 1;
    const stamina = this.staminaShare?.() ?? 1;
    const effects = this.survivalEffects?.();
    pose.worn = idle && effects?.includes('worn_out') ? pose.worn + dt : 0;
    const catchesBreath = pose.worn % WORN_CYCLE > WORN_REST_FROM;
    const exhausted = idle && (this.canSprint?.() === false || this.weighedDown() || catchesBreath) && health > 0;
    const critical = effects?.includes('starving') || effects?.includes('dehydrated');
    pose.weakness = approach(pose.weakness, critical ? 1 : 0, 3, dt);
    pose.rain = approach(pose.rain, this.rainExposure, 5, dt);
    pose.fatigue = approach(pose.fatigue, 1 - smoothstep(0, 0.32, stamina), 5, dt);
    pose.hurt = approach(pose.hurt, 1 - smoothstep(0.28, 0.5, health), 6, dt);
    pose.limp = approach(pose.limp, 1 - smoothstep(0.16, 0.3, health), 7, dt);
    pose.clutch = approach(pose.clutch, health < 0.15 ? 1 : 0, 6, dt);
    pose.brace = approach(pose.brace, exhausted && health >= 0.15 ? 1 : 0, moving ? 18 : 5, dt);
    const phase = this.motion.phase ?? 0;
    const load = moving ? Math.max(0, Math.cos((phase - 0.14) * Math.PI * 2)) : 0;
    pose.dip = 0.14 * pose.brace + load * pose.limp * (this.currentKey === 'run' ? 0.045 : 0.085);
  },

  poseCondition() {
    const { hurt, limp, clutch, fatigue, brace, dip, weakness, rain } = this.condition;
    if (!(hurt || limp || clutch || fatigue || brace || weakness || rain) || !this.armNodes || !this.leftArm) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    const { spine, head } = this.idleNodes;
    const still = this.currentKey === 'idle';
    const strain = Math.max(hurt, fatigue, weakness * 0.85);
    const shelter = rain * (1 - Math.max(hurt, fatigue, brace)) * (1 - this.motion.wade);
    const breath = Math.sin(this.motion.breath);
    const slouch = (0.18 + 0.035 * breath) * strain * (1 - this.motion.wade * 0.5);
    const lean = slouch * (1 - brace) + brace * (1.36 - 0.32 * this.motion.effort) + 0.1 * shelter;
    const tilt = 0.12 * clutch + (still ? 0.06 * limp : dip * 1.65) * (1 - brace);
    const lower = 0.6 + 0.23 * brace;
    this.turnBone(spine[0]?.parent, right, lean * lower);
    for (const node of spine) {
      this.turnBone(node, right, lean * (1 - lower) / spine.length);
      this.turnBone(node, forward, -tilt / spine.length);
    }
    this.turnBone(head, right, strain * 0.11 - brace * 0.56 + 0.22 * shelter);
    this.turnBone(head, forward, tilt * 0.55);
    for (const arm of [this.armNodes, this.leftArm]) {
      this.turnBone(arm.upper, right, -slouch * 0.85);
    }
    if (shelter) {
      for (const [arm, side] of [[this.armNodes, 1], [this.leftArm, -1]]) {
        this.turnBone(arm.upper.parent, forward, -side * 0.13 * shelter);
        this.turnBone(arm.upper, forward, side * 0.21 * shelter);
        this.turnBone(arm.fore, right, -0.3 * shelter);
      }
    }
    const outside = this.weaponSideOut(forward);
    if (brace) {
      this.restOnKnee(this.leftArm, this.footBones.left, forward, outside.scale(-1), brace);
      this.restOnKnee(this.armNodes, this.footBones.right, forward, outside, brace);
    }
    if (clutch) {
      const { upper, fore, hand, gripFront } = this.armNodes;
      this.refreshNode(spine[0]);
      const belly = spine[0].getAbsolutePosition().add(forward.scale(0.16)).add(outside.scale(0.065));
      belly.y -= 0.085;
      const wrist = belly.add(outside.scale(0.15)).subtract(forward.scale(0.055));
      const weight = clutch * (1 - brace);
      this.reachArm(upper, fore, hand, wrist, outside.subtract(forward).add(Vector3.Down()), weight);
      if (gripFront) this.aimBone(hand, gripFront, belly, weight);
    }
  },

  restOnKnee(arm, foot, forward, outside, weight) {
    const knee = foot?.parent;
    if (!knee) return;
    this.refreshNode(knee);
    const target = knee.getAbsolutePosition().add(forward.scale(0.085));
    const wrist = target.add(new Vector3(0, 0.125, 0)).add(outside.scale(0.035));
    this.reachArm(arm.upper, arm.fore, arm.hand, wrist, outside.subtract(forward), weight);
    if (arm.gripFront) this.aimBone(arm.hand, arm.gripFront, target, weight);
  },
};
