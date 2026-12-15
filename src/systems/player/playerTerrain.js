// Přizpůsobí nohy a trup hráče svahu. Posouvá jen kostru, poloha hráče na mapě zůstává stejná.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { smoothstep } from '../../utils/noise.js';

const ANKLE_HEIGHT = 0.137;
const TOE_HEIGHT = 0.032;
const FOOT_PITCH = 0.74;
const SOLE_LENGTH = 0.24;
const HALF_WIDTH = 0.07;

function limit(value, range) {
  return Math.max(-range, Math.min(range, value));
}

function footSupport(player, side, forward, idle) {
  const foot = player.footBones[side];
  const toe = player.toeBones[side];
  if (!foot?.parent?.parent || !toe) return null;
  const shin = foot.parent;
  const thigh = shin.parent;
  player.refreshNode(toe);
  const ankle = foot.getAbsolutePosition().clone();
  const tip = toe.getAbsolutePosition();
  const base = player.root.position.y;
  const clearance = Math.min(ankle.y - ANKLE_HEIGHT, tip.y - TOE_HEIGHT) - base;
  if (!idle && clearance > 0.36) return null;
  const along = tip.subtract(ankle);
  along.y = 0;
  const length = along.length();
  const toeOff = 1 - smoothstep(0.03, 0.085, Vector3.Dot(along, forward));
  if (toeOff === 1) along.copyFrom(forward);
  else along.scaleInPlace((1 - toeOff) / length).addInPlace(forward.scale(toeOff)).normalize();
  const across = new Vector3(along.z, 0, -along.x);
  const contact = 1 - smoothstep(0.032, 0.115, clearance);
  const target = ankle.clone();
  const pose = player.terrainPose;
  const anchor = pose[side];
  const motion = player.motion;
  const turn = motion.strideTurn ? Math.min(1, Math.abs(motion.turn) * 2) : 0;
  const progress = motion.blendTime ? motion.blendElapsed / motion.blendTime : 1;
  const blend = 1 - smoothstep(0.5, 1, progress);
  const hold = Math.max(turn, blend);
  let liftFoot = 0;
  if (anchor && contact && hold) {
    const dx = anchor.x - ankle.x;
    const dz = anchor.z - ankle.z;
    const distance = Math.hypot(dx, dz);
    const scale = contact * hold * Math.min(1, 0.12 / Math.max(distance, 0.001));
    target.x += dx * scale;
    target.z += dz * scale;
    liftFoot = turn * contact * smoothstep(0.10, 0.21, distance);
  }
  const sample = (z, x) => player.groundY(target.x + along.x * z + across.x * x, target.z + along.z * z + across.z * x);
  const heel = sample(-HALF_WIDTH, 0);
  if (!idle && !contact && heel < base + clearance + player.terrainPose.lift - 0.07) return null;
  const front = sample(SOLE_LENGTH - HALF_WIDTH, 0);
  const outer = sample(0, HALF_WIDTH);
  const height = heel + (front - heel) * HALF_WIDTH / SOLE_LENGTH;
  if (Math.abs(height - base) > 0.36 || Math.abs(front - heel) > 0.21) return null;
  const obstacle = height - base - player.terrainPose.lift;
  const weight = idle ? 1 : Math.max(contact, smoothstep(-0.06, 0.015, obstacle - clearance));
  if (!weight) return null;
  const slope = limit((front - heel) / SOLE_LENGTH, 0.65);
  const bank = limit((outer - height) / HALF_WIDTH, 0.45);
  const grade = slope * Vector3.Dot(along, forward) + bank * Vector3.Dot(across, forward);
  const pitch = Math.atan2(ankle.y - tip.y, length);
  const planted = contact * (1 - smoothstep(0.18, 0.46, Math.abs(pitch - FOOT_PITCH)));
  const flat = idle ? 1 - blend * (1 - planted) : planted;
  target.y = height + ANKLE_HEIGHT * Math.hypot(1, slope, bank);
  const rolling = ankle.y - base - ANKLE_HEIGHT - clearance;
  target.y += (1 - flat) * rolling;
  if (!idle) target.y += Math.max(0, clearance - 0.032) * contact;
  if (idle && blend) {
    const swing = (motion.phase < 0.5) === (side === 'right');
    const step = swing ? smoothstep(0, 0.56, progress) : smoothstep(0.48, 1, progress);
    const arc = Math.sin(Math.PI * step) * (swing ? 0.07 : 0.045);
    target.y += Math.max(arc, Math.max(0, clearance) * blend);
  }
  const hip = thigh.getAbsolutePosition();
  const knee = shin.getAbsolutePosition();
  const reach = Vector3.Distance(hip, knee) + Vector3.Distance(knee, ankle) - 0.003;
  const vertical = Math.sqrt(Math.max(0, reach ** 2 - (hip.x - target.x) ** 2 - (hip.z - target.z) ** 2));
  const leg = ankle.subtract(hip).normalize();
  const bend = knee.subtract(hip);
  const pole = bend.subtract(leg.scale(Vector3.Dot(bend, leg))).add(forward.scale(0.025));
  return {
    thigh, shin, foot, target, pole, along, across, grade, weight, contact, liftFoot,
    lift: target.y + vertical - hip.y,
    pitch: limit((FOOT_PITCH - pitch) * flat - Math.atan(slope) * (1 - toeOff), 0.55),
    roll: Math.atan(bank) * (1 - toeOff),
  };
}

export default {
  fitTerrain(dt) {
    const pose = this.terrainPose;
    const idle = this.currentKey === 'idle';
    const moving = this.currentKey === 'walk' || this.currentKey === 'run';
    if ((!idle && !moving) || !this.freeToRelax() || !this.groundHeightAt || !this.hipsNode) {
      pose.blend = pose.lean = pose.lift = 0;
      pose.left = pose.right = null;
      pose.leftLift = pose.rightLift = 0;
      return;
    }
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const left = footSupport(this, 'left', forward, idle);
    const right = footSupport(this, 'right', forward, idle);
    pose.leftLift = Math.max(left?.liftFoot || 0, pose.leftLift - dt * 10);
    pose.rightLift = Math.max(right?.liftFoot || 0, pose.rightLift - dt * 10);
    if (left) left.target.y += 0.075 * pose.leftLift;
    if (right) right.target.y += 0.075 * pose.rightLift;
    pose.left = left?.contact ? left.target : null;
    pose.right = right?.contact ? right.target : null;
    const legs = [left, right].filter(Boolean);
    let lift = idle && legs.length === 2 ? 0.022 * this.motion.rest : 0;
    let grade = 0;
    let support = 0;
    for (const leg of legs) {
      lift = Math.min(lift, leg.lift * leg.weight);
      grade += leg.grade * leg.weight;
      support += leg.weight;
    }
    lift -= this.condition.dip;
    pose.blend = Math.min(1, pose.blend + dt * 8);
    const response = 1 - Math.exp(-dt * 18);
    pose.lift += (Math.max(-0.19, lift) - pose.lift) * response;
    const lean = moving && support ? limit(grade / support * 0.4, 0.19) : 0;
    pose.lean += (lean - pose.lean) * (1 - Math.exp(-dt * 7));
    if (Math.abs(pose.lean) > 0.001) {
      const axis = new Vector3(forward.z, 0, -forward.x);
      const { spine, head } = this.idleNodes;
      for (const node of spine) this.turnBone(node, axis, pose.lean / spine.length);
      this.turnBone(head, axis, -pose.lean * 0.65);
    }
    if (Math.abs(pose.lift) > 0.0005) {
      const parent = this.hipsNode.parent.computeWorldMatrix(true);
      const offset = Vector3.TransformNormal(new Vector3(0, pose.lift, 0), Matrix.Invert(parent));
      this.motion.hipOffset.addInPlace(offset);
      this.hipsNode.position.addInPlace(offset);
    }
    for (const leg of legs) {
      const { thigh, shin, foot, target, pole, along, across } = leg;
      const weight = leg.weight * pose.blend;
      const rotation = shin.absoluteRotationQuaternion.clone();
      this.reachArm(thigh, shin, foot, target, pole, weight);
      const undo = rotation.multiply(shin.absoluteRotationQuaternion.conjugate()).toAxisAngle();
      this.turnBone(foot, undo.axis, undo.angle);
      this.turnBone(foot, across, leg.pitch * weight);
      this.turnBone(foot, along, leg.roll * weight);
    }
  },
};
