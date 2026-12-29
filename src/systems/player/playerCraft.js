// Práce rukama při výrobě a vaření (a čtení svitku): postava dojde k ponku nebo ohni na dosah rukou, natočí se, dostane se do pozice (u ohně si klekne), pracuje dokola
// a po konci se vrátí do postoje; pochodeň v levé ruce mezitím schová. Pohne-li se hráč, práce končí hned.
// Stejně běží i jednorázové gesto seslání kouzla po přečtení svitku. Kouli útočného kouzla drží při míření zvednutá pravá ruka i za chůze, ale až po schování zbraně.
// Patří k PlayerSystem (sdílí jeho this); kdy se pracuje, řídí scéna.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PLAYER_ANIM_RANGES, PLAYER_ANIM_SPEEDS, PLAYER_CAST_PEAKS } from '../../data/catalogs/modelCatalog.js';

const CRAFT_POSES = {
  hand: { in: 'craftIn', work: 'craftWork', out: 'craftOut' },
  bench: { in: 'benchIn', work: 'benchWork', out: 'benchOut', near: 0.85 },
  fire: { work: 'cookWork', settle: 0.025, rise: 0.02, near: 1.1 },
  scroll: { work: 'readScroll' },
  cast: { out: 'castSpell' },
  summon: { out: 'summonSpell' },
};
const FIRE_ARM = { fade: 0.25, ahead: 0.36, drop: 0.21, out: 0.09, at: 0.7 };
const APPROACH_SPEED = 1.2;
const APPROACH_SLACK = 0.05;

export default {
  startCraftPose(kind, toward = null) {
    const pose = CRAFT_POSES[kind];
    if (!pose || !this.ready || !this.root || this.dead || this.lying || this.seat || this.climb || !this.anims[pose.work]) return false;
    this.craftPose = { pose, phase: 'approach', timer: 0, toward };
    this.faceCraft();
    if (!this.craftGap()) this.beginCraft();
    return true;
  },

  playCastGesture(kind = 'cast') {
    const pose = CRAFT_POSES[kind];
    if (!this.anims[pose.out] || !this.root || this.dead || this.lying || this.seat || this.climb) return 0;
    this.craftPose = { pose, phase: 'work', timer: 0, toward: null };
    this.enterCraftPhase('out');
    return (PLAYER_CAST_PEAKS[pose.out] - PLAYER_ANIM_RANGES[pose.out].start) / PLAYER_ANIM_SPEEDS[pose.out];
  },

  holdFire(fire) {
    this.spellFire = fire;
  },

  holdSpellArm(dt) {
    const arm = this.armNodes;
    const raised = this.spellFire && !this.dead && !this.climb && !this.craftPose && this.strikeTimer <= 0 && this.pickupTimer <= 0
      && !this.hipSwap && !this.bowSwapLeft();
    this.spellArm = Math.max(0, Math.min(1, (this.spellArm || 0) + (raised ? dt : -dt) / FIRE_ARM.fade));
    if (!arm?.fore || !arm.hand || !arm.upper || !this.leftArm?.upper) return;
    if (this.spellArm > 0 && this.strikeTimer <= 0) {
      const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
      const up = Vector3.Up();
      this.refreshNode(arm.upper);
      this.refreshNode(this.leftArm.upper);
      const out = this.weaponSideOut(forward);
      const wrist = arm.upper.getAbsolutePosition().add(forward.scale(FIRE_ARM.ahead))
        .add(out.scale(FIRE_ARM.out)).subtract(up.scale(FIRE_ARM.drop));
      this.reachArm(arm.upper, arm.fore, arm.hand, wrist, out.scale(0.35).subtract(up), this.spellArm);
      const hand = this.palmFrame(arm);
      if (hand) {
        const axis = hand.wrist.subtract(arm.fore.getAbsolutePosition()).normalize();
        const roll = Math.atan2(Vector3.Dot(axis, Vector3.Cross(hand.palm, up)),
          Vector3.Dot(hand.palm, up) - Vector3.Dot(hand.palm, axis) * axis.y);
        this.turnBone(arm.fore, axis, roll * this.spellArm);
        const palm = this.palmFrame(arm).palm;
        const bend = Vector3.Cross(palm, up);
        this.turnBone(arm.hand, bend.normalizeToNew(), Math.atan2(bend.length(), palm.y) * this.spellArm);
      }
    }
    if (!this.spellFire) return;
    const hand = this.palmFrame(arm);
    if (!hand) return;
    const at = this.palmCenter(hand, this.spellFire.radius, FIRE_ARM.at);
    this.spellFire.place(at.x, at.y, at.z, this.level);
  },

  beginCraft() {
    const pose = this.craftPose.pose;
    this.enterCraftPhase(pose.in && this.anims[pose.in] ? 'in' : 'work');
  },

  craftGap() {
    const craft = this.craftPose;
    if (!craft.toward || !craft.pose.near) return 0;
    const gap = Math.hypot(craft.toward.x - this.root.position.x, craft.toward.z - this.root.position.z) - craft.pose.near;
    return gap > APPROACH_SLACK ? gap : 0;
  },

  approachCraft(dt) {
    const gap = this.craftGap();
    const step = Math.min(gap, APPROACH_SPEED * dt);
    const dirX = Math.sin(this.facing);
    const dirZ = Math.cos(this.facing);
    const pos = this.root.position;
    if (!gap || !this.tryMove(pos.x + dirX * step, pos.z + dirZ * step, dirX, dirZ, step)) {
      this.beginCraft();
      return;
    }
    this.updateHome();
    this.play('walk');
  },

  faceCraft() {
    const toward = this.craftPose.toward;
    if (!toward) return;
    const dx = toward.x - this.root.position.x;
    const dz = toward.z - this.root.position.z;
    if (Math.hypot(dx, dz) > 1e-3) this.facing = Math.atan2(dx, dz);
  },

  enterCraftPhase(phase) {
    const craft = this.craftPose;
    const key = craft.pose[phase];
    craft.phase = phase;
    craft.timer = phase === 'work' ? 0 : this.animLength(key, 0);
    if (phase === 'work' && craft.pose.settle) this.nextBlend = craft.pose.settle;
    this.play(key, true, phase === 'work');
  },

  endCraftPose() {
    const craft = this.craftPose;
    if (!craft || craft.phase === 'out') return;
    if (craft.phase === 'approach') {
      this.craftPose = null;
      return;
    }
    if (craft.pose.out && this.anims[craft.pose.out]) {
      this.enterCraftPhase('out');
      return;
    }
    if (craft.pose.rise) this.nextBlend = craft.pose.rise;
    this.craftPose = null;
  },

  wantsToLeave() {
    return Boolean(this.wantsMove() || this.autoWalk);
  },

  updateCraftPose(dt) {
    const craft = this.craftPose;
    if (!craft) return false;
    if (this.wantsToLeave()) {
      this.craftPose = null;
      return false;
    }
    this.faceCraft();
    if (craft.phase === 'approach') {
      this.approachCraft(dt);
      return true;
    }
    if (craft.phase === 'work') {
      this.play(craft.pose.work);
      return true;
    }
    craft.timer -= dt;
    if (craft.timer > 0) return true;
    if (craft.phase === 'in') {
      this.enterCraftPhase('work');
      return true;
    }
    this.craftPose = null;
    return false;
  },
};
