// Šplhání hráče po žebříku nahoru i dolů: postava se přisune k žebříku, leze příčku po příčce, cestou nahoru
// odklopí poklop a vytáhne se na podlahu. Klávesy vpřed a vzad na žebříku otáčejí směr. Dolů se u okraje klidně otočí, couvne a dál hrají tytéž pohyby pozpátku. Kudy žebřík vede, určuje scéna.
// Patří k PlayerSystem (sdílí jeho this).
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { WALK_SPEED } from './playerSystem.js';
import { angleGap } from '../../utils/angles.js';
import { smoothstep } from '../../utils/noise.js';
import { PLAYER_ANIM_RANGES, PLAYER_CLIMB, PLAYER_CLIMB_DOWN } from '../../data/catalogs/modelCatalog.js';

const TURN_DONE = 0.35;
const TURN_FIRST = 0.3;
const STEP_IN = 0.08;
const START_BLEND = 0.06;
const TURN_CALM = 0.55;
const LOWER_BLEND = 1.1;
const JOIN_BLEND = 0.08;
const PUSH_AT = 0.3;
const PUSH_READY = 0.9;
const PUSH_DONE = 0.5;
const PUSH_FADE = 0.3;
const PUSH_ELBOW_OUT = 0.6;
const BRACE_FRAMES = { reach: [24, 40], release: [80, 104] };

function shareOf(group, frame) {
  return (frame - group.from) / (group.to - group.from);
}

export default {
  prepareClimb(key, group) {
    const list = group.targetedAnimations;
    const hips = list.find(({ target, animation }) => target === this.hipsNode && animation.targetProperty === 'position');
    if (!hips) return;
    const range = PLAYER_ANIM_RANGES[key];
    if (range) {
      const fps = hips.animation.framePerSecond;
      const start = group.from;
      group.from = start + range.start * fps;
      group.to = start + range.end * fps;
      for (const item of hips.animation.getKeys()) {
        const share = smoothstep(0, 1, shareOf(group, item.frame));
        item.value.y -= PLAYER_CLIMB.topRise * share;
        item.value.z -= PLAYER_CLIMB.topAhead * share;
      }
      return;
    }
    for (const { animation } of list) {
      const keys = animation.getKeys();
      const first = keys[0].value.clone();
      const last = keys[keys.length - 1].value.clone();
      if (animation.targetProperty === 'position') {
        const drift = last.subtract(first);
        for (const item of keys) item.value = item.value.subtract(drift.scale(shareOf(group, item.frame)));
      } else if (animation.targetProperty === 'rotationQuaternion') {
        const back = Quaternion.Inverse(last).multiply(first);
        for (const item of keys) item.value = item.value.multiply(Quaternion.Slerp(Quaternion.Identity(), back, shareOf(group, item.frame)));
      }
    }
  },

  addClimbDown() {
    for (const [key, { of, pace, from, to }] of Object.entries(PLAYER_CLIMB_DOWN)) {
      const up = this.anims[of];
      if (!up) continue;
      const group = up.clone(`player_${key}`, null, true);
      group.from = up.from + (up.to - up.from) * from;
      group.to = up.from + (up.to - up.from) * to;
      group.speedRatio = up.speedRatio * pace;
      this.anims[key] = group;
    }
  },

  canClimb() {
    return Boolean(this.anims.climbLoop && this.anims.climbTop) && !this.climb && this.canSit();
  },

  startClimb(route, down) {
    if (!this.canClimb()) return false;
    const { x, z } = this.root.position;
    this.autoWalk = null;
    this.talkTimer = 0;
    this.useTimer = 0;
    this.stopEating();
    this.stopDrinking();
    this.climb = { route, down, phase: 'face', start: { x, y: this.root.position.y, z, level: this.level }, turns: 0, last: 0, pushing: false, waiting: false };
    return true;
  },

  updateClimb(dt) {
    const climb = this.climb;
    const { route, down } = climb;
    this.facing = route.facing;
    if (climb.phase === 'face') {
      if (!(down ? this.backToHatch(dt) : this.stepToLadder(route.foot, dt))) return;
      if (down) {
        this.lowerFromEdge();
        return;
      }
      this.nextBlend = START_BLEND;
      this.enterClimbLoop();
      return;
    }
    if (climb.phase === 'loop') this.stepClimbLoop();
    else this.stepClimbTop(dt);
  },

  stepToLadder(place, dt) {
    const { climb } = this;
    const { x, z } = this.root.position;
    const left = Math.hypot(place.x - x, place.z - z);
    if (!climb.stepping && (this.turning() || left < TURN_FIRST) && this.turnInPlace(dt)) return false;
    climb.stepping = true;
    const placed = this.slideTo(place, dt, WALK_SPEED);
    const turned = Math.abs(angleGap(this.bodyFacing, this.facing)) <= TURN_DONE;
    if (placed && turned) return true;
    if (placed) this.play(this.idleAnim());
    else if (left > STEP_IN || this.currentKey === 'walk') this.play('walk');
    return false;
  },

  backToHatch(dt) {
    const { climb } = this;
    if (!climb.stepping) {
      if (this.turnInPlace(dt, TURN_CALM)) return false;
      if (Math.abs(angleGap(this.bodyFacing, this.facing)) > TURN_DONE) {
        this.play(this.idleAnim());
        return false;
      }
      climb.stepping = true;
      this.play('climbStepBack');
    }
    return this.slideTo(climb.route.brink, dt, WALK_SPEED * PLAYER_CLIMB_DOWN.climbStepBack.pace);
  },

  lowerFromEdge() {
    this.climb.brink = this.root.position.clone();
    this.climb.lowered = 0;
    this.climb.phase = 'lower';
    this.play('climbLower', true, false);
    this.motion.blendTime = LOWER_BLEND;
    this.current.blendingSpeed = 0;
  },

  enterClimbLoop() {
    const { climb } = this;
    const loop = this.anims.climbLoop;
    climb.phase = 'loop';
    climb.turns = climb.down ? -1 : 0;
    climb.last = climb.down ? 0 : this.climbOffset();
    loop.speedRatio = Math.abs(loop.speedRatio) * (climb.down ? -1 : 1);
    this.play('climbLoop', true, true);
    if (climb.last > 0 && !climb.down) this.current.goToFrame(loop.from + climb.last * (loop.to - loop.from));
  },

  enterClimbTop() {
    this.climb.phase = 'top';
    this.play(this.climb.down ? 'climbTopDown' : 'climbTop', true, false);
  },

  climbOffset() {
    return (1 - (this.climb.route.cycles % 1)) % 1;
  },

  climbAt(phase) {
    const { down, turns, route } = this.climb;
    return Math.max(0, Math.min(route.cycles, down ? route.cycles - turns - (1 - phase) : turns + phase - this.climbOffset()));
  },

  steerClimb(phase) {
    const { climb } = this;
    const { forward, back } = this.input;
    if (forward === back || back === climb.down) return;
    const at = this.climbAt(phase);
    climb.down = back;
    climb.turns = Math.round(back ? climb.route.cycles - (1 - phase) - at : at - phase + this.climbOffset());
    climb.pushing = false;
    if (climb.waiting) this.current.restart();
    climb.waiting = false;
    this.current.speedRatio *= -1;
  },

  stepClimbLoop() {
    const { climb } = this;
    const { route } = climb;
    const { cycles } = route;
    const phase = shareOf(this.anims.climbLoop, this.current.getCurrentFrame());
    if (climb.down ? phase > climb.last + 0.5 : phase < climb.last - 0.5) climb.turns += 1;
    climb.last = phase;
    this.steerClimb(phase);
    const at = this.climbAt(phase);
    Vector3.LerpToRef(route.foot, route.top, at / cycles, this.root.position);
    this.level = at > cycles - 1 ? route.level.top : route.level.foot;
    const rung = Math.floor(at * 2);
    if (climb.rung !== undefined && climb.rung !== rung) this.onRung?.();
    climb.rung = rung;
    if (climb.down) {
      if (at <= 0) this.endClimb(route.foot, route.level.foot);
      return;
    }
    if (this.waitForHatch(at - (cycles - 1))) return;
    if (at < cycles) return;
    this.nextBlend = JOIN_BLEND;
    this.enterClimbTop();
  },

  waitForHatch(share) {
    const { climb } = this;
    const { gate } = climb.route;
    climb.pushing = share >= PUSH_AT / 2 && gate.share() < PUSH_DONE;
    const wait = climb.pushing && share >= PUSH_AT;
    if (wait && this.pushWeight >= PUSH_READY) gate.push();
    if (wait !== climb.waiting) {
      climb.waiting = wait;
      if (wait) this.current.pause();
      else this.current.restart();
    }
    return wait;
  },

  stepClimbTop(dt) {
    const { climb } = this;
    const { route, down } = climb;
    const group = this.current;
    const frame = group.isStarted ? group.getCurrentFrame() : group.to;
    const share = smoothstep(0, 1, shareOf(this.anims.climbTop, frame));
    Vector3.LerpToRef(route.top, route.exit, share, this.root.position);
    if (climb.phase === 'lower') {
      climb.lowered += dt;
      Vector3.LerpToRef(climb.brink, this.root.position, smoothstep(0, LOWER_BLEND, climb.lowered), this.root.position);
    }
    this.level = route.level.top;
    if (group.isStarted) return;
    if (climb.phase === 'lower') {
      this.nextBlend = JOIN_BLEND;
      this.enterClimbTop();
      return;
    }
    if (!down) {
      this.endClimb(route.exit, route.level.top);
      return;
    }
    this.nextBlend = JOIN_BLEND;
    this.enterClimbLoop();
  },

  endClimb(place, level) {
    this.climb = null;
    this.level = level;
    this.root.position.copyFrom(place);
    this.updateHome();
    this.nextBlend = START_BLEND;
    this.play(this.idleAnim());
  },

  braceClimb(forward) {
    const { climb, armNodes } = this;
    if (climb?.phase !== 'top' || !armNodes || !this.current.isStarted) return;
    const frame = this.current.getCurrentFrame();
    const { reach, release } = BRACE_FRAMES;
    const weight = smoothstep(reach[0], reach[1], frame) * (1 - smoothstep(release[0], release[1], frame));
    if (!weight) return;
    const pole = this.weaponSideOut(forward).subtract(forward.scale(0.6));
    this.reachPoint(armNodes, climb.route.brace, pole, {}, null, weight);
    const hand = this.palmFrame(armNodes);
    if (!hand) return;
    const bend = Vector3.Cross(hand.palm, Vector3.Down());
    if (bend.lengthSquared() < 1e-6) return;
    this.turnBone(armNodes.hand, bend.normalizeToNew(), Math.atan2(bend.length(), -hand.palm.y) * weight);
  },

  poseClimb(dt) {
    const climb = this.climb;
    const stow = Boolean(climb) && climb.phase !== 'face' && !this.hipSwap;
    if (this.toolNode && (stow || this.climbStowed)) this.toolNode.setEnabled(!stow);
    this.climbStowed = stow;
    const push = climb && climb.pushing ? climb.route.gate.point() : null;
    if (push) this.pushPoint = push;
    this.pushWeight = Math.max(0, Math.min(1, this.pushWeight + (push ? dt : -dt) / PUSH_FADE));
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    this.braceClimb(forward);
    if (!this.pushWeight || !this.pushPoint || !this.armNodes) return;
    const pole = Vector3.Down().add(this.weaponSideOut(forward).scale(PUSH_ELBOW_OUT));
    this.reachPoint(this.armNodes, this.pushPoint, pole, {}, null, smoothstep(0, 1, this.pushWeight));
  },
};
