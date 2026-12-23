// Pózy úvodu nové hry: ruka na hlavě nebo na koleni, rozhlížení hlavou a ukázání rukou do dálky (dělá je ruka kostry `left`, na modelu vidět jako pravá).
// Co má postava dělat, nastavuje scéna do `introGoal`; tady se to jen plynule přimíchá k animaci. Patří k PlayerSystem (sdílí jeho this).
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { smoothstep } from '../../utils/noise.js';

const POSE_BLEND = 0.5;
const LOOK_SPEED = 2.45;
const LOOK_HEAD_SHARE = 0.65;
const RAISE = { head: 0.45, spine: 0.2 };
const HEAD_HAND = { out: 0.122, ahead: 0.055, below: 0.085 };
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
    pose.head = approach(pose.head, goal.hand === 'head' ? 1 : 0, step * 0.8);
    pose.knee = approach(pose.knee, goal.hand === 'knee' && pose.head < 0.68 ? 1 : 0, step);
    pose.point = approach(pose.point, goal.hand === 'point' && goal.point ? 1 : 0, step);
    pose.look = approach(pose.look, goal.look || 0, LOOK_SPEED * dt);
    const chest = pose.chest || 0;
    pose.chest = chest + (pose.look - chest) * (1 - Math.exp(-7 * dt));
    if (Math.abs(pose.chest - pose.look) < 0.001) pose.chest = pose.look;
    pose.raise = approach(pose.raise, goal.hand === 'knee' && pose.head < 0.5 ? 1 : 0, step);
    pose.focus = approach(pose.focus || 0, goal.focus ? 1 : 0, step);
    if (goal.point) pose.target = goal.point;
    if (!pose.head && !pose.knee && !pose.point && !pose.look && !pose.chest && !pose.raise && !pose.focus && !goal.sway) return;
    if (!this.leftArm || !this.armNodes || !this.idleNodes || !this.root) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const out = this.weaponSideOut(forward).scale(-1);
    const up = Vector3.Up();
    const { head, spine } = this.idleNodes;
    if (pose.raise) {
      for (const node of spine) this.turnBone(node, out, -RAISE.spine * pose.raise / spine.length);
      this.turnBone(head, out, -RAISE.head * pose.raise);
    }
    const rub = smoothstep(0.28, 0.44, goal.rub || 0) * (1 - smoothstep(0.78, 1, goal.rub || 0));
    const sway = Math.sin((goal.sway || 0) * Math.PI * 2) * (1 - (goal.sway || 0));
    if (pose.look || pose.chest || rub || sway || pose.focus || pose.knee) {
      for (const node of spine) {
        this.turnBone(node, up, pose.chest * (1 - LOOK_HEAD_SHARE) / spine.length);
        this.turnBone(node, forward, (sway * 0.13 + pose.knee * 0.055) / spine.length);
        this.turnBone(node, out, (pose.focus * 0.09 + rub * 0.06) / spine.length);
      }
      this.turnBone(head, up, pose.look * LOOK_HEAD_SHARE);
      this.turnBone(head, out, rub * 0.14 - pose.focus * 0.26);
    }
    const arm = this.leftArm;
    if (pose.head && head) {
      this.refreshNode(head);
      const arc = 1 - smoothstep(0.68, 1, pose.head);
      const stroke = (goal.rub || 0) * Math.PI * 7;
      const center = head.getAbsolutePosition().add(head.getDirection(up).normalize().scale(0.09));
      const target = center.add(out.scale(HEAD_HAND.out + arc * 0.115))
        .add(forward.scale(HEAD_HAND.ahead + arc * 0.1 + rub * 0.014 * Math.cos(stroke)));
      target.y += rub * 0.016 * Math.sin(stroke) - HEAD_HAND.below - arc * 0.1;
      this.reachArm(arm.upper, arm.fore, arm.hand, target, out.add(forward).subtract(up), smoothstep(0, 0.7, pose.head));
    }
    const knee = this.footBones.left && this.footBones.left.parent;
    if (pose.knee && knee) {
      this.refreshNode(knee);
      const target = knee.getAbsolutePosition().add(forward.scale(KNEE_HAND.ahead));
      target.y += KNEE_HAND.up;
      this.reachArm(arm.upper, arm.fore, arm.hand, target, out.subtract(forward.scale(0.4)).normalize(), pose.knee);
    }
    let pointing;
    if (pose.point && pose.target) {
      this.refreshNode(arm.upper);
      const shoulder = arm.upper.getAbsolutePosition();
      const toward = new Vector3(pose.target.x - shoulder.x, 0, pose.target.z - shoulder.z);
      if (toward.lengthSquared() > 1e-6) {
        const target = shoulder.add(toward.normalize().scale(POINT_REACH));
        target.y += POINT_RISE;
        pointing = target.subtract(shoulder).normalize();
        this.reachArm(arm.upper, arm.fore, arm.hand, target, out.subtract(up), smoothstep(0, 1, pose.point));
      }
    }
    this.openHand(arm, Math.max(pose.head, pose.knee, pose.point));
    if (pose.head || pointing) {
      const weight = pointing ? pose.point : smoothstep(0.16, 0.65, pose.head);
      const along = pointing || up.subtract(forward.scale(0.32)).normalize();
      const tip = pointing ? arm.gripFront : arm.fist[0];
      this.refreshNode(tip);
      this.aimBone(arm.hand, tip, arm.hand.getAbsolutePosition().add(along), weight);
      const frame = this.palmFrame(arm);
      if (frame) {
        const inward = pointing ? up.negate() : out.negate();
        const roll = Math.atan2(Vector3.Dot(along, Vector3.Cross(frame.palm, inward)), Vector3.Dot(frame.palm, inward));
        this.turnBone(arm.hand, along, roll * weight);
      }
      if (pointing) {
        this.refreshNode(arm.hand);
        const axis = arm.hand.getDirection(Vector3.Right()).normalize();
        for (const finger of arm.fingers) {
          if (!finger.name.includes('Index')) this.turnBone(finger, axis, arm.curlSign * 0.78 * pose.point);
        }
      }
    }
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
