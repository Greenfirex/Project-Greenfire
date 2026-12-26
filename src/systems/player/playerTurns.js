// Plynulá otočka postavy na místě: když se stojící postava má natočit jinam, tělo otočí animace otočky
// a postava přešlápne po dráze, kterou animace ušla. Patří k PlayerSystem (sdílí jeho this).
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { angleGap } from '../../utils/angles.js';
import { PLAYER_ANIM_SPEEDS, PLAYER_TURNS, PLAYER_ANIM_STEPS, PLAYER_ANIM_FACE_BACK } from '../../data/catalogs/modelCatalog.js';

const TURN_FROM = 1.2;
const TURN_SWING_MIN = 0.3;
const TURN_BLEND = 0.06;

function sampleMotion(motion, frame) {
  const { frames } = motion;
  let index = 0;
  while (index < frames.length - 2 && frames[index + 1] < frame) index += 1;
  const span = frames[index + 1] - frames[index];
  const share = span > 0 ? Math.max(0, Math.min(1, (frame - frames[index]) / span)) : 0;
  const mix = (list) => list[index] + (list[index + 1] - list[index]) * share;
  return { yaw: mix(motion.yaw), x: mix(motion.x), z: mix(motion.z) };
}

export default {
  takeRootMotion(key, group) {
    const steps = PLAYER_ANIM_STEPS.includes(key);
    if (!(steps || PLAYER_TURNS.includes(key)) || !this.hipsNode || !this.hipsRest) return;
    const list = group.targetedAnimations || [];
    const track = (property) => list.find((item) => item && item.target === this.hipsNode
      && item.animation && item.animation.targetProperty === property);
    const spin = track('rotationQuaternion');
    const shift = track('position');
    if (!spin || !shift) return;
    if (steps) {
      const spots = shift.animation.getKeys().filter((item) => item.value);
      if (spots.length < 2) return;
      this.rootMotion[key] = {
        frames: spots.map((item) => item.frame),
        yaw: spots.map(() => 0),
        x: spots.map((item) => item.value.x),
        z: spots.map((item) => item.value.z),
        fps: shift.animation.framePerSecond || 30,
      };
      this.pinHips(shift.animation);
      return;
    }
    const keys = spin.animation.getKeys().filter((item) => item.value);
    if (keys.length < 2) return;
    const motion = { frames: [], yaw: [], x: [0], z: [0], fps: spin.animation.framePerSecond || 30 };
    let base = null;
    let last = 0;
    let spot = null;
    for (const item of keys) {
      const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(item.value);
      const raw = Math.atan2(ahead.x, ahead.z);
      if (base === null) base = raw;
      const angle = last + angleGap(last, raw - base);
      const at = shift.animation.evaluate(item.frame);
      if (spot) {
        const mid = (last + angle) / 2;
        const dx = at.x - spot.x;
        const dz = at.z - spot.z;
        motion.x.push(motion.x[motion.x.length - 1] + dx * Math.cos(mid) - dz * Math.sin(mid));
        motion.z.push(motion.z[motion.z.length - 1] + dx * Math.sin(mid) + dz * Math.cos(mid));
      }
      spot = { x: at.x, z: at.z };
      motion.frames.push(item.frame);
      motion.yaw.push(angle);
      last = angle;
    }
    const up = Vector3.Up();
    keys.forEach((item, index) => {
      item.value = Quaternion.RotationAxis(up, -motion.yaw[index]).multiply(item.value);
    });
    this.pinHips(shift.animation);
    this.rootMotion[key] = motion;
  },

  pinHips(animation) {
    for (const item of animation.getKeys()) {
      if (!item.value) continue;
      item.value.x = this.hipsRest.x;
      item.value.z = this.hipsRest.z;
    }
  },

  moveWithHips(before, now) {
    const frame = this.hipsFrame();
    if (!frame) return;
    const step = Vector3.TransformNormal(new Vector3(now.x - before.x, 0, now.z - before.z), frame);
    const length = Math.hypot(step.x, step.z);
    if (length <= 1e-5) return;
    const pos = this.root.position;
    this.tryMove(pos.x + step.x, pos.z + step.z, step.x / length, step.z / length, length);
    this.updateHome();
  },

  stepRise(dt) {
    const motion = this.rootMotion[this.riseKey];
    const group = this.anims[this.riseKey];
    if (!motion || !group) return;
    const pace = motion.fps * group.speedRatio;
    const frame = group.to - this.riseTimer * pace;
    this.moveWithHips(sampleMotion(motion, frame), sampleMotion(motion, Math.min(group.to, frame + dt * pace)));
  },

  faceBack(key, group) {
    const plan = PLAYER_ANIM_FACE_BACK[key];
    if (!plan || !this.hipsNode || !this.hipsRestTurn) return;
    const spin = (group.targetedAnimations || []).find((item) => item && item.target === this.hipsNode
      && item.animation && item.animation.targetProperty === 'rotationQuaternion');
    if (!spin || this.settledRoots.has(spin.animation)) return;
    this.settledRoots.add(spin.animation);
    const yaw = (turn) => {
      const ahead = new Vector3(0, 0, 1).applyRotationQuaternion(turn);
      return Math.atan2(ahead.x, ahead.z);
    };
    const rest = yaw(this.hipsRestTurn);
    const up = Vector3.Up();
    const offset = angleGap(rest, yaw(spin.animation.evaluate(group.from))) + (plan.turn || 0) * Math.PI / 180;
    for (const item of spin.animation.getKeys()) {
      if (item.value) item.value = Quaternion.RotationAxis(up, -offset).multiply(item.value);
    }
    const drift = angleGap(rest, yaw(spin.animation.evaluate(group.to)));
    const from = group.from + (group.to - group.from) * plan.from;
    const span = Math.max(1, group.to - from);
    for (const item of spin.animation.getKeys()) {
      if (!item.value || item.frame <= from) continue;
      const share = Math.min(1, (item.frame - from) / span);
      const ease = share * share * (3 - 2 * share);
      item.value = Quaternion.RotationAxis(up, -drift * ease).multiply(item.value);
    }
  },

  hipsFrame() {
    const parent = this.hipsNode && this.hipsNode.parent;
    if (!parent) return null;
    this.refreshNode(parent);
    return parent.getWorldMatrix();
  },

  turning() {
    if (this.turn && this.currentKey !== this.turn.key) this.turn = null;
    return this.turn;
  },

  startTurn(want, pace) {
    const frame = this.hipsFrame();
    if (!frame) return false;
    const sign = frame.determinant() < 0 ? -1 : 1;
    for (const key of PLAYER_TURNS) {
      const group = this.anims[key];
      const motion = this.rootMotion[key];
      if (!group || !motion) continue;
      const start = sampleMotion(motion, group.from);
      const swing = (sampleMotion(motion, group.to).yaw - start.yaw) * sign;
      if (Math.sign(swing) !== Math.sign(want) || Math.abs(swing) < TURN_SWING_MIN) continue;
      this.turn = { key, from: this.bodyFacing, want, swing, sign, start, frame: group.from };
      group.speedRatio = PLAYER_ANIM_SPEEDS[key] * pace;
      this.nextBlend = TURN_BLEND;
      this.play(key, true, false);
      return true;
    }
    return false;
  },

  stepTurn(dt) {
    const turn = this.turn;
    const group = this.anims[turn.key];
    const motion = this.rootMotion[turn.key];
    const before = sampleMotion(motion, turn.frame);
    turn.frame = Math.min(group.to, turn.frame + dt * motion.fps * group.speedRatio);
    const now = sampleMotion(motion, turn.frame);
    this.snapFacing(turn.from + turn.want * ((now.yaw - turn.start.yaw) * turn.sign / turn.swing));
    this.moveWithHips(before, now);
    this.updateFootprints(dt, false);
    if (turn.frame < group.to) return true;
    this.turn = null;
    this.nextBlend = TURN_BLEND;
    return false;
  },

  turnInPlace(dt, pace = 1) {
    if (this.turning()) return this.stepTurn(dt);
    if (this.crouching || this.weaponDrawn || (this.inCombat && this.inCombat())) return false;
    const gap = angleGap(this.bodyFacing, this.facing);
    return Math.abs(gap) > TURN_FROM && this.startTurn(gap, pace);
  },
};
