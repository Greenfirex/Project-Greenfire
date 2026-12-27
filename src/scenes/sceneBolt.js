// Část herní scény: ohnivá koule — po seslání ji postava drží nad dlaní, míří se kurzorem a levé kliknutí ji hodí.
// Zásah zraní tvora ohněm a zapálí ho. O kouli přijde tasením, pitím, jídlem, prací nebo dalším čtením; sama po čase vyhasne.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import BoltSystem from '../systems/player/boltSystem.js';
import AimMarks from '../effects/aimMarks.js';
import { createHeldFire, createFireImpact, createSmokePuff } from '../effects/spellFire.js';
import { getSpell, empowerSpell } from '../data/catalogs/spells.js';
import { creatureResistances } from '../data/catalogs/creatures/index.js';
import { damageBreakdown } from '../data/catalogs/damage.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const AIM_COLOR = new Color3(1, 0.5, 0.15);
const RELEASE_HEIGHT = 1.4;
const ENDING_SECONDS = 5;
const ENDING_BLINK = 14;
const BURN_HEIGHT_SHARE = 0.15;

export default {
  setupBolt() {
    const bolts = new BoltSystem(this.s);
    bolts.groundAt = (x, z, level, fromY) => this.creatureGroundAt(x, z, level, fromY);
    bolts.crossesWall = (fromX, fromZ, toX, toZ, level, y) => this.creatureSystem.crossesWall(fromX, fromZ, toX, toZ, level, y);
    bolts.creatureAt = (from, to, level) => this.arrowStruckCreature(from, to, level);
    bolts.flameSpot = (creature) => this.flameSpot(creature);
    bolts.onHit = (creature, payload) => this.boltHit(creature, payload);
    bolts.onBurn = (creature, damage) => this.spellDamage(creature, damage, 'fire', { sound: null, quiet: true, tick: true });
    bolts.onImpact = (at, payload) => this.boltImpact(at, payload);
    bolts.onLight = (source, on) => (on ? this.fireLights.add(source) : this.fireLights.remove(source));
    this.bolts = bolts;
  },

  holdBolt(spellKey) {
    this.dropBolt();
    const spell = empowerSpell(getSpell(spellKey), this.playerStats.spellBonus);
    const seconds = spell.holdSeconds;
    const fire = createHeldFire(this.s);
    this.heldBolt = { spellKey, bolt: spell.bolt, left: seconds, total: seconds, fire };
    this.fireLights.add(fire.source);
    this.playerSystem.holdFire(fire);
    this.log.add('Držíš ohnivou kouli — levým kliknutím ji hodíš.', 'action');
  },

  dropBolt() {
    const held = this.heldBolt;
    this.heldBolt = null;
    this.boltThrow = null;
    if (!held) return;
    this.fireLights.remove(held.fire.source);
    this.playerSystem.holdFire(null);
    held.fire.dispose();
  },

  fizzleBolt() {
    const { spellKey, fire } = this.heldBolt;
    this.castFades.push(createSmokePuff(this.s, fire.position));
    this.spellSound(spellKey, 'fade');
    this.log.add(`${getSpell(spellKey).label}: koule vyhasla.`, 'warn');
    this.dropBolt();
  },

  boltLost() {
    const player = this.playerSystem;
    const busy = player.craftPose && player.craftPose.phase !== 'out';
    return this.dying || player.weaponDrawn || busy || player.eating() || player.drinking() || Boolean(player.seat);
  },

  updateBolt(dt) {
    this.bolts.update(dt);
    this.bleeding.update(dt);
    const held = this.heldBolt;
    if (!held) return;
    if (this.boltLost()) {
      this.fizzleBolt();
      return;
    }
    if (this.boltThrow) {
      this.boltThrow.left -= dt;
      if (this.boltThrow.left <= 0) this.releaseBolt();
      return;
    }
    held.left -= dt;
    if (held.left <= 0) {
      this.fizzleBolt();
      return;
    }
    const share = Math.min(1, held.left / ENDING_SECONDS);
    held.fire.setStrength(share < 1 ? (0.4 + 0.6 * share) * (0.85 + 0.15 * Math.cos(held.left * ENDING_BLINK)) : 1);
  },

  throwBolt(creature = null) {
    const player = this.playerSystem;
    if (!this.heldBolt || this.boltThrow || player.strikeTimer > 0 || player.craftPose || player.dodgeTimer > 0) return false;
    const aim = this.aimPoint(creature, getSpell(this.heldBolt.spellKey).bolt.range);
    if (!aim) return false;
    player.faceTo(aim.x, aim.z);
    player.strike('throwSpell');
    this.boltThrow = { aim, left: player.strikeImpactTime() };
    return true;
  },

  boltFlight(aim, height) {
    const { spellKey, bolt } = this.heldBolt;
    const { range, speed } = bolt;
    const root = this.playerSystem.root.position;
    const from = { x: root.x, y: height, z: root.z };
    return {
      from,
      to: this.arrowGoal(aim, range, from),
      speed,
      range,
      level: this.playerSystem.level || 0,
      payload: { spellKey, bolt, origin: from, blow: { reach: range } },
    };
  },

  releaseBolt() {
    const { spellKey } = this.heldBolt;
    const { aim } = this.boltThrow;
    this.playerStats.markCombat();
    this.bolts.shoot(this.boltFlight(aim, this.playerSystem.root.position.y + RELEASE_HEIGHT));
    this.spellSound(spellKey, 'launch');
    this.dropBolt();
  },

  updateBoltAim(dt, active) {
    const player = this.playerSystem;
    const shown = active && (this.options.projectilePath || this.options.targetRings) && this.heldBolt && !this.boltThrow && player.root && !player.craftPose && this.inputSystem.pointerInside();
    if (!this.boltMarks) {
      if (!shown) return;
      this.boltMarks = new AimMarks(this.s, AIM_COLOR);
    }
    const aim = shown ? this.aimPoint(null, this.heldBolt.bolt.range) : null;
    if (!aim) {
      this.boltMarks.update(dt, null);
      return;
    }
    const hit = this.bolts.predict(this.boltFlight(aim, player.root.position.y + RELEASE_HEIGHT));
    this.boltMarks.update(dt, this.endAimView(player.root, hit));
  },

  boltImpact(at, { spellKey }) {
    this.castFades.push(createFireImpact(this.s, at));
    const root = this.playerSystem.root;
    const distance = root ? Math.hypot(at.x - root.position.x, at.z - root.position.z) : 0;
    this.audioSystem.play(getSpell(spellKey).sounds.impact, { distance });
  },

  spellDamage(creature, points, damageType, options) {
    const result = damageBreakdown(points, damageType, creatureResistances(creature.type, creature.tier), 0);
    const detail = { ...result, base: points, scale: 1, share: 1 };
    this.damageCreature(creature, result.dealt, false, false, Math.round(points) - result.dealt, detail, options);
  },

  boltHit(creature, payload) {
    const { bolt } = payload;
    this.spellDamage(creature, bolt.damage, bolt.damageType, { sound: null });
    if (creature.dead) return;
    this.creatureSystem.rememberAttacker(creature, payload.origin, creature.level);
    this.focusCreature(creature);
    this.bolts.ignite(creature, bolt.burn, this.playerAttackSystem.bodyRadius(creature), creature.markHeight);
  },

  flameSpot(creature) {
    if (!this.creatureSystem.creatures.includes(creature)) return null;
    const ground = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    return {
      x: creature.renderX,
      y: ground + creature.markHeight * BURN_HEIGHT_SHARE,
      z: creature.renderZ,
      level: creature.level || 0,
      shown: !creature.unseen && !creature.buried,
    };
  },

  clearBolts() {
    this.dropBolt();
    this.bolts.clear();
    if (this.boltMarks) this.boltMarks.update(0, null);
  },
};
