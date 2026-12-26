// Část hratelné postavy: rybaření — prut drží pravá pěst u paty, levá výš na násadě; při nahození levá na chvíli pustí.
// Pohyby jsou z balíku KayKit, směr prutu jede podle stejných čísel (ROD_MOTIONS), aby seděl na tělo i na vlasec.
// Patří k PlayerSystem (sdílí jeho this); kdy se nahazuje a zdolává, řídí scéna.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import FishingTackle from '../../effects/fishingTackle.js';
import { ROD, ROD_MOTIONS, rodAim } from '../../data/catalogs/fishing.js';
import { FINGER_BEND } from '../../data/catalogs/items.js';
import { smoothstep } from '../../utils/noise.js';

const AIM_FOLLOW = 12;
const CAST_FOLLOW = 40;
const HAND_FADE = 0.2;
const TAKE_UP = 0.35;
const SUPPORT_PASSES = 3;
const FIST = { curl: ROD.curl, joints: FINGER_BEND };
const DRAW_IN = { side: 0.12, back: 0.08 };

export default {
  startFishing(toward) {
    if (!this.ready || !this.root || this.dead || this.lying || this.seat || this.climb || !this.anims.fishIdle) return false;
    if (!this.tackle) this.tackle = new FishingTackle(this.s, (x, z) => this.waterSurfaceAt(x, z));
    this.craftPose = { pose: { work: 'fishIdle', fishing: true }, phase: 'work', timer: 0, toward };
    this.rodState = { motion: 'idle', time: 0, held: 0, aim: null };
    if (this.toolNode) this.toolNode.setEnabled(false);
    this.faceCraft();
    this.play('fishIdle');
    return true;
  },

  fishing() {
    return Boolean(this.craftPose && this.craftPose.pose.fishing);
  },

  fishMotion(motion) {
    if (!this.fishing() || (this.rodState.motion === motion && !ROD_MOTIONS[motion].once)) return;
    const { once = false, anim: key } = ROD_MOTIONS[motion];
    this.craftPose.pose = { work: key, once, fishing: true };
    this.rodState.motion = motion;
    this.rodState.time = 0;
    this.play(key, true, !once);
  },

  stopFishing() {
    if (this.fishing()) this.craftPose = null;
    this.rodState = null;
    if (this.toolNode) this.toolNode.setEnabled(true);
    if (!this.tackle) return;
    this.tackle.releaseFish();
    this.tackle.hang();
    this.tackle.setShown(false);
  },

  placeRod(dt) {
    const rod = this.rodState;
    if (!rod) return;
    const arm = this.armNodes;
    if (!this.fishing() || !arm || !arm.hand || !this.leftArm) {
      this.stopFishing();
      return;
    }
    rod.time += dt;
    rod.held += dt;
    const spec = ROD_MOTIONS[rod.motion];
    if (spec.once && rod.time >= this.animLength(spec.anim, 0) - 0.1) this.fishMotion('idle');
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const { ahead, up } = rodAim(rod.motion, rod.time);
    const wanted = forward.scale(ahead).add(Vector3.Up().scale(up));
    const follow = 1 - Math.exp(-(rod.motion === 'cast' ? CAST_FOLLOW : AIM_FOLLOW) * dt);
    rod.aim = rod.aim ? Vector3.Lerp(rod.aim, wanted, follow).normalize() : wanted;
    const both = this.bothHands(rod, spec);
    const side = this.weaponSideOut(forward);
    const near = this.closeFist(FIST.curl, arm, FIST.joints).subtract(side.scale(DRAW_IN.side)).subtract(forward.scale(DRAW_IN.back));
    const elbow = arm.fore.getAbsolutePosition().scale(2).subtract(arm.upper.getAbsolutePosition()).subtract(arm.hand.getAbsolutePosition());
    this.reachPoint(arm, near, elbow, FIST, null, both);
    this.turnGrip(rod.aim, {}, 1);
    const grip = this.fistCenter(arm);
    this.tackle.setShown(true);
    this.tackle.place(grip, rod.aim, forward);
    this.supportRod(rod, both, grip, side);
    this.tackle.update(dt);
  },

  bothHands(rod, spec) {
    const [from, to] = spec.oneHand || [Infinity, Infinity];
    const away = smoothstep(from - HAND_FADE, from, rod.time) * (1 - smoothstep(to, to + HAND_FADE, rod.time));
    return smoothstep(0, TAKE_UP, rod.held) * (1 - (Number.isFinite(from) ? away : 0));
  },

  supportRod(rod, weight, grip, side) {
    if (weight <= 0) return;
    const point = grip.add(rod.aim.scale(ROD.support));
    const pole = Vector3.Down().subtract(side.scale(0.7));
    for (let pass = 0; pass < SUPPORT_PASSES; pass += 1) {
      this.reachPoint(this.leftArm, point, pole, FIST, null, weight);
      this.turnFistToBow(this.leftArm, rod.aim, weight);
    }
    this.closeFist(FIST.curl * weight, this.leftArm, FIST.joints);
  },
};
