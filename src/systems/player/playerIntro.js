// Pózy úvodu nové hry: ruka na hlavě nebo na koleni, rozhlížení hlavou a ukázání rukou do dálky (dělá je ruka kostry `left`, na modelu vidět jako pravá).
// Co má postava dělat, nastavuje scéna do `introGoal`; tady se to jen plynule přimíchá k animaci. Patří k PlayerSystem (sdílí jeho this).
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';

const POSE_BLEND = 0.5;
const LOOK_SPEED = 1.6;
const LOOK_HEAD_SHARE = 0.65;
const RAISE = { head: 0.45, spine: 0.2 };
const HEAD_HAND = { out: 0.1, ahead: 0.07, up: 0.09 };
const KNEE_HAND = { ahead: 0.04, up: 0.11 };
const POINT_REACH = 0.9;
const POINT_RISE = 0.32;

function approach(value, goal, step) {
  return value + Math.max(-step, Math.min(step, goal - value));
}

export default {
  poseIntro(dt) {
    const pose = this.introPose;
    const goal = this.introGoal || {};
    const step = dt / POSE_BLEND;
    pose.head = approach(pose.head, goal.hand === 'head' ? 1 : 0, step);
    pose.knee = approach(pose.knee, goal.hand === 'knee' ? 1 : 0, step);
    pose.point = approach(pose.point, goal.hand === 'point' && goal.point ? 1 : 0, step);
    pose.look = approach(pose.look, goal.look || 0, LOOK_SPEED * dt);
    pose.raise = approach(pose.raise, goal.look === undefined ? 0 : 1, step);
    if (goal.point) pose.target = goal.point;
    if (!pose.head && !pose.knee && !pose.point && !pose.look && !pose.raise) return;
    if (!this.leftArm || !this.armNodes || !this.idleNodes || !this.root) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const out = this.weaponSideOut(forward).scale(-1);
    const up = Vector3.Up();
    const { head, spine } = this.idleNodes;
    if (pose.raise) {
      for (const node of spine) this.turnBone(node, out, -RAISE.spine * pose.raise / spine.length);
      this.turnBone(head, out, -RAISE.head * pose.raise);
    }
    if (pose.look) {
      for (const node of spine) this.turnBone(node, up, pose.look * (1 - LOOK_HEAD_SHARE) / spine.length);
      this.turnBone(head, up, pose.look * LOOK_HEAD_SHARE);
    }
    const arm = this.leftArm;
    if (pose.head && head) {
      this.refreshNode(head);
      const target = head.getAbsolutePosition().add(out.scale(HEAD_HAND.out)).add(forward.scale(HEAD_HAND.ahead));
      target.y += HEAD_HAND.up;
      this.reachArm(arm.upper, arm.fore, arm.hand, target, out.add(forward).normalize(), pose.head);
    }
    const knee = this.footBones.left && this.footBones.left.parent;
    if (pose.knee && knee) {
      this.refreshNode(knee);
      const target = knee.getAbsolutePosition().add(forward.scale(KNEE_HAND.ahead));
      target.y += KNEE_HAND.up;
      this.reachArm(arm.upper, arm.fore, arm.hand, target, out.subtract(forward.scale(0.4)).normalize(), pose.knee);
    }
    if (pose.point && pose.target) {
      this.refreshNode(arm.upper);
      const shoulder = arm.upper.getAbsolutePosition();
      const toward = new Vector3(pose.target.x - shoulder.x, 0, pose.target.z - shoulder.z);
      if (toward.lengthSquared() > 1e-6) {
        const target = shoulder.add(toward.normalize().scale(POINT_REACH));
        target.y += POINT_RISE;
        this.reachArm(arm.upper, arm.fore, arm.hand, target, out.subtract(up).normalize(), pose.point);
      }
    }
    this.openHand(arm, Math.max(pose.head, pose.knee, pose.point));
  },

  openHand(arm, weight) {
    const { hand, handRest, fingers, fingerRest } = arm;
    if (!weight) return;
    if (handRest) {
      if (!hand.rotationQuaternion) hand.rotationQuaternion = Quaternion.FromEulerVector(hand.rotation);
      Quaternion.SlerpToRef(hand.rotationQuaternion, handRest, weight, hand.rotationQuaternion);
    }
    for (const node of fingers) {
      const rest = fingerRest.get(node);
      if (!rest) continue;
      if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.FromEulerVector(node.rotation);
      Quaternion.SlerpToRef(node.rotationQuaternion, rest, weight, node.rotationQuaternion);
    }
  },
};
