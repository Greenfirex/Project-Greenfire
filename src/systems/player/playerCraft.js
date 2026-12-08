// Práce rukama při výrobě a vaření (a čtení svitku): postava dojde k ponku nebo ohni na dosah rukou, natočí se, dostane se do pozice (u ohně si klekne), pracuje dokola
// a po konci se vrátí do postoje; pochodeň v levé ruce mezitím schová. Pohne-li se hráč, práce končí hned.
// Patří k PlayerSystem (sdílí jeho this); kdy se pracuje, řídí scéna.
const CRAFT_POSES = {
  hand: { in: 'craftIn', work: 'craftWork', out: 'craftOut' },
  bench: { in: 'benchIn', work: 'benchWork', out: 'benchOut', near: 0.85 },
  fire: { work: 'cookWork', settle: 0.025, rise: 0.02, near: 1.1 },
  scroll: { work: 'readScroll' },
};
const APPROACH_SPEED = 1.2;
const APPROACH_SLACK = 0.05;

export default {
  startCraftPose(kind, toward = null) {
    const pose = CRAFT_POSES[kind];
    if (!pose || !this.ready || !this.root || this.dead || this.lying || this.seat || !this.anims[pose.work]) return false;
    this.craftPose = { pose, phase: 'approach', timer: 0, toward };
    this.faceCraft();
    if (!this.craftGap()) this.beginCraft();
    return true;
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
