// Lov postavy (Kaimo): po přijetí úkolu tasí zbraň ze zad a nese ji až do konce výpravy. Když má úkol kořist, doběhne k nejbližšímu tvoru
// u stanoviště a bodá nebo se otočí s máchnutím (zásah dostane scéna přes `onNpcStrike`). Když kořist není déle než `wait` s, ohlásí to scéně (`onPreyGone`).
// Kořist ji se zbraní v ruce bere jako hráče a vrhne se na ni bez varování (`targetOf`); místo smrti si klekne a vstane. Patří k CreatureSystem; čísla jsou v poli `fight`.
// Stráž průchodu umí zbraní jen pohrozit (`menace`): tasí ji, chvíli drží a zase schová.
import { angleGap } from '../../utils/angles.js';

const AIM_GAP = 0.35;
const REACH_SLACK = 0.6;
const MOVE_FALLBACK = 1;
const FOE_SWITCH = 3;

export default {
  huntPrey(npc) {
    const fight = npc.type.fight;
    if (!fight || !(npc.prey || npc.quarry)) return null;
    let best = null;
    let nearest = Infinity;
    for (const creature of this.creatures) {
      if (creature.health <= 0 || creature.buried || creature.level !== npc.level) continue;
      const hunted = creature.kind === npc.prey && Math.hypot(creature.x - npc.postX, creature.z - npc.postZ) <= fight.range;
      const attacker = creature.foe === npc && Math.hypot(creature.x - npc.x, creature.z - npc.z) <= fight.range;
      if (!hunted && !attacker) continue;
      const gap = Math.hypot(creature.x - npc.x, creature.z - npc.z);
      if (gap >= nearest) continue;
      nearest = gap;
      best = creature;
    }
    return best;
  },

  inBattle(npc) {
    return Boolean(npc && (npc.hunting || npc.draw || npc.strike || npc.down));
  },

  fighting(npc, creature) {
    return npc.health > 0 && !npc.down && Boolean(npc.armed || npc.draw) && Boolean(npc.quarry) && creature.kind === npc.quarry
      && this.npcs.includes(npc) && (npc.level || 0) === creature.level;
  },

  armedNear(creature, player) {
    const aggro = Number.isFinite(creature.tier.aggroRange) ? creature.tier.aggroRange : creature.type.aggroRange;
    const playerGap = player ? Math.hypot(player.x - creature.x, player.z - creature.z) : Infinity;
    let best = null;
    let nearest = Math.min(aggro, playerGap);
    for (const npc of this.npcs) {
      if (!npc.type.fight || !this.fighting(npc, creature)) continue;
      const gap = Math.hypot(npc.x - creature.x, npc.z - creature.z);
      if (gap >= nearest) continue;
      nearest = gap;
      best = npc;
    }
    return best;
  },

  targetOf(creature, player) {
    if (!creature.foe) creature.foe = this.armedNear(creature, player);
    const foe = creature.foe;
    if (!foe) return player;
    const fighting = this.fighting(foe, creature);
    const gap = Math.hypot(foe.x - creature.x, foe.z - creature.z);
    if (!fighting || (player && Math.hypot(player.x - creature.x, player.z - creature.z) + FOE_SWITCH < gap)) {
      creature.foe = null;
      return player;
    }
    return { x: foe.x, z: foe.z, y: this.footY(foe), npc: foe };
  },

  woundNpc(npc, creature, damage, quality) {
    if (npc.down || npc.health <= 0) return;
    npc.health -= damage;
    npc.hitPulse = true;
    this.playSound(npc, 'hit');
    const down = npc.health <= 0;
    if (down) {
      npc.health = 1;
      npc.strike = null;
      npc.draw = null;
      npc.down = { time: 0, length: this.moveLength(npc, 'kneel') };
    }
    if (this.onNpcWounded) this.onNpcWounded(npc, creature, damage, quality, down);
  },

  downStep(npc, dt) {
    const down = npc.down;
    npc.walking = false;
    down.time += dt;
    if (down.time < down.length) return true;
    npc.down = null;
    npc.health = Math.max(npc.health, npc.tier.health * npc.type.fight.rally);
    return true;
  },

  hunt(npc, dt) {
    const fight = npc.type.fight;
    if (!fight) return false;
    if (npc.down) return this.downStep(npc, dt);
    npc.strikeWait = Math.max(0, (npc.strikeWait || 0) - dt);
    if (npc.draw) return this.drawStep(npc, dt);
    if (npc.strike) return this.strikeStep(npc, dt);
    const prey = this.huntPrey(npc);
    npc.hunting = prey;
    const rig = npc.type.rig;
    if (!prey) {
      this.waitForPrey(npc, dt);
      const keep = Boolean(npc.onErrand);
      if (npc.armed !== keep && !(keep && rig && rig.busy(npc.rig))) this.beginDraw(npc, !keep);
      return Boolean(npc.draw);
    }
    npc.preyWait = 0;
    npc.walking = false;
    if (npc.mode !== 'idle' || npc.spot || npc.seated) {
      this.leaveSpot(npc);
      npc.mode = 'idle';
    }
    if (rig && rig.busy(npc.rig)) return true;
    if (!npc.armed) {
      this.beginDraw(npc, false);
      return true;
    }
    if (Math.hypot(prey.x - npc.x, prey.z - npc.z) > fight.reach) {
      this.moveTo(npc, prey.x, prey.z, fight.pace, dt, prey.level);
      return true;
    }
    npc.path = null;
    const aim = Math.atan2(prey.x - npc.x, prey.z - npc.z);
    this.aimAt(npc, aim, dt);
    if (npc.strikeWait <= 0 && Math.abs(angleGap(npc.facing, aim)) < AIM_GAP) this.beginStrike(npc, prey);
    return true;
  },

  waitForPrey(npc, dt) {
    const fight = npc.type.fight;
    const there = Boolean(npc.prey) && Math.hypot(npc.x - npc.postX, npc.z - npc.postZ) <= fight.range;
    npc.preyWait = there ? (npc.preyWait || 0) + dt : 0;
    if (npc.preyWait < fight.wait) return;
    npc.preyWait = 0;
    if (this.onPreyGone) this.onPreyGone(npc);
  },

  moveLength(npc, kind) {
    const rig = npc.type.rig;
    return (rig && rig.choreLength ? rig.choreLength(npc.rig, kind) : 0) || MOVE_FALLBACK;
  },

  beginDraw(npc, back) {
    npc.draw = { back, time: 0, length: this.moveLength(npc, 'draw') };
    npc.armed = !back;
    if (!back) this.playSound(npc, 'draw');
  },

  menace(npc, seconds) {
    npc.menaceLeft = seconds;
  },

  menaceStep(npc, dt) {
    if (npc.menaceLeft === undefined) return;
    npc.menaceLeft = Math.max(0, npc.menaceLeft - dt);
    const wanted = npc.menaceLeft > 0;
    if (npc.draw) this.drawStep(npc, dt);
    else if (Boolean(npc.armed) !== wanted) this.beginDraw(npc, !wanted);
    else if (!wanted) npc.menaceLeft = undefined;
  },

  drawStep(npc, dt) {
    const draw = npc.draw;
    npc.walking = false;
    draw.time += dt;
    if (draw.time < draw.length) return true;
    npc.draw = null;
    if (draw.back) npc.timer = 0;
    return true;
  },

  preyInReach(npc) {
    const reach = npc.type.fight.reach + REACH_SLACK;
    return this.creatures.filter((creature) => creature.kind === npc.quarry && creature.health > 0 && !creature.buried
      && creature.level === npc.level && Math.hypot(creature.x - npc.x, creature.z - npc.z) <= reach);
  },

  pickAttack(npc) {
    const attacks = npc.type.fight.attacks;
    const sweep = attacks.find((attack) => attack.sweep);
    if (sweep && this.preyInReach(npc).length > 1) return sweep;
    let roll = Math.random() * attacks.reduce((sum, attack) => sum + attack.share, 0);
    for (const attack of attacks) {
      roll -= attack.share;
      if (roll < 0) return attack;
    }
    return attacks[0];
  },

  beginStrike(npc, prey) {
    const fight = npc.type.fight;
    const attack = this.pickAttack(npc);
    npc.strike = { prey, attack, time: 0, length: attack.to - attack.from + fight.settle, done: false, called: !attack.call };
    npc.strikeWait = fight.cooldown;
  },

  strikeStep(npc, dt) {
    const strike = npc.strike;
    const fight = npc.type.fight;
    const { prey, attack } = strike;
    npc.walking = false;
    strike.time += dt;
    const alive = prey.health > 0 && this.creatures.includes(prey);
    if (!strike.done && alive) this.aimAt(npc, Math.atan2(prey.x - npc.x, prey.z - npc.z), dt);
    if (!strike.called && strike.time >= attack.call.at - attack.from) {
      strike.called = true;
      this.playSound(npc, attack.call.sound);
    }
    if (!strike.done && strike.time >= attack.strike - attack.from) {
      strike.done = true;
      const reaches = Math.hypot(prey.x - npc.x, prey.z - npc.z) <= fight.reach + REACH_SLACK;
      const hit = attack.sweep ? this.preyInReach(npc) : (alive && reaches ? [prey] : []);
      if (this.onNpcStrike) for (const target of hit) this.onNpcStrike(npc, target, fight.damage);
    }
    if (strike.time >= strike.length) npc.strike = null;
    return true;
  },

  aimAt(npc, aim, dt) {
    const step = npc.type.turnRate * dt;
    npc.facing += Math.max(-step, Math.min(step, angleGap(npc.facing, aim)));
  },
};
