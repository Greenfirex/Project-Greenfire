// Rozběh tvora (divoké prase): zahrabe a zamíří, pak vyrazí v přímce přes místo, kde stojí hráč.
// Kdo uskočí z pruhu, toho mine; tvor proběhne, zabrzdí a chvíli stojí. Patří k CreatureSystem (sdílí jeho this);
// kdy rozběh začne, rozhoduje jeho think, čísla jsou u tvora v poli `rush`.
import { angleGap } from '../../utils/angles.js';
import { creatureLength, creatureScale } from '../../data/catalogs/creatures/index.js';

const RUSH_TURN = 6;
const RUSH_HIT_BEHIND = 0.2;
const RUSH_SHORTER = [1, 0.5, 0];

export default {
  rushReady(creature, player, gap) {
    const rush = creature.type.rush;
    return Boolean(rush) && this.now >= (creature.rushReadyAt || 0)
      && gap >= rush.minRange && gap <= rush.range && this.atAttackHeight(creature, player);
  },

  rushLane(creature, player) {
    const rush = creature.type.rush;
    const dx = player.x - creature.x;
    const dz = player.z - creature.z;
    const gap = Math.hypot(dx, dz);
    if (gap < 0.001) return null;
    const fromY = this.footY(creature);
    for (const share of RUSH_SHORTER) {
      const length = gap + rush.overshoot * share;
      const x = creature.x + (dx / gap) * length;
      const z = creature.z + (dz / gap) * length;
      if (this.pathClear(creature.x, creature.z, x, z, creature.level || 0, fromY)) {
        return { fromX: creature.x, fromZ: creature.z, length, facing: Math.atan2(dx, dz) };
      }
    }
    return null;
  },

  beginRush(creature, player) {
    const lane = this.rushLane(creature, player);
    if (!lane) return false;
    creature.mode = 'rushWindup';
    creature.attackKind = 'rush';
    creature.timer = creature.type.rush.windup;
    creature.rushLane = lane;
    return true;
  },

  rushWindupStep(creature, dt, player, inView) {
    const rush = creature.type.rush;
    if (!player || !inView) {
      this.endRush(creature);
      return;
    }
    if (creature.timer > rush.aimLock) {
      const lane = this.rushLane(creature, player);
      if (!lane) {
        this.endRush(creature);
        return;
      }
      creature.rushLane = lane;
    }
    const turn = angleGap(creature.facing, creature.rushLane.facing);
    const step = RUSH_TURN * dt;
    creature.facing += Math.max(-step, Math.min(step, turn));
    if (creature.timer > 0) return;
    creature.facing = creature.rushLane.facing;
    creature.mode = 'rush';
    creature.rushLeft = creature.rushLane.length;
    this.playSound(creature, 'rush');
  },

  rushStep(creature, dt, player) {
    const rush = creature.type.rush;
    const step = Math.min(creature.rushLeft, rush.speed * creature.tier.speed * dt);
    const reach = this.rushReach(creature, player);
    if (reach !== null && reach <= step) {
      if (reach > 0.001) this.rushMove(creature, reach);
      this.rushStrike(creature);
      return;
    }
    if (!this.rushMove(creature, step)) {
      this.beginRushBrake(creature, 0);
      return;
    }
    creature.rushLeft -= step;
    if (creature.rushLeft <= 0.001) this.beginRushBrake(creature, rush.brake);
  },

  rushMove(creature, step) {
    const x = creature.x + Math.sin(creature.facing) * step;
    const z = creature.z + Math.cos(creature.facing) * step;
    if (!this.canStep(creature, x, z)) return false;
    this.placeAt(creature, x, z);
    creature.walking = true;
    return true;
  },

  rushReach(creature, player) {
    if (!player || !this.atAttackHeight(creature, player)) return null;
    const type = creature.type;
    const dx = player.x - creature.x;
    const dz = player.z - creature.z;
    const sin = Math.sin(creature.facing);
    const cos = Math.cos(creature.facing);
    const ahead = dx * sin + dz * cos;
    const side = Math.abs(dx * cos - dz * sin);
    const nose = (creatureLength(type) * creatureScale(type, creature.tier)) / 2;
    if (ahead < -RUSH_HIT_BEHIND || side > type.rush.width / 2 + this.playerRadius) return null;
    return Math.max(0, ahead - nose - this.playerRadius);
  },

  rushStrike(creature) {
    const rush = creature.type.rush;
    this.rushDone(creature);
    creature.mode = 'recover';
    creature.timer = rush.recover;
    creature.cooldown = creature.type.biteCooldown;
    this.playSound(creature, 'ram');
    this.landBlow(creature, rush.damage);
  },

  beginRushBrake(creature, brake) {
    const rush = creature.type.rush;
    creature.mode = 'rushBrake';
    creature.rushBrake = brake;
    creature.rushSpeed = rush.speed * creature.tier.speed;
    creature.timer = brake + rush.stun;
    if (this.onBiteMiss) this.onBiteMiss(creature, true);
  },

  rushBrakeStep(creature, dt) {
    const rush = creature.type.rush;
    const braking = creature.timer - rush.stun;
    if (braking > 0 && creature.rushBrake > 0) {
      const speed = creature.rushSpeed * (braking / creature.rushBrake);
      if (!this.rushMove(creature, speed * dt)) creature.timer = Math.min(creature.timer, rush.stun);
    }
    if (creature.timer <= 0) this.endRush(creature);
  },

  rushDone(creature) {
    const [from, to] = creature.type.rush.cooldown;
    creature.rushLane = null;
    creature.attackKind = null;
    creature.rushReadyAt = this.now + from + Math.random() * (to - from);
  },

  endRush(creature) {
    this.rushDone(creature);
    creature.mode = 'chase';
  },

  rushView(creature) {
    if (!creature || creature.dead || !creature.rushLane) return null;
    if (creature.mode !== 'rushWindup' && creature.mode !== 'rush') return null;
    const rush = creature.type.rush;
    const lane = creature.rushLane;
    const fromX = creature.mode === 'rush' ? lane.fromX : creature.x;
    const fromZ = creature.mode === 'rush' ? lane.fromZ : creature.z;
    const progress = creature.mode === 'rush' ? 1 : Math.max(0, Math.min(1, 1 - creature.timer / rush.windup));
    const warn = creature.mode === 'rush' || creature.timer <= rush.aimLock;
    return { x: fromX, z: fromZ, facing: lane.facing, length: lane.length, width: rush.width, progress, warn };
  },
};
