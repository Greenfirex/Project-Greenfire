// Část herní scény: útočná kouzla — použitím svitku postava zvedne nad dlaň kouli ohně, ledu nebo blesků a hned se míří kurzorem, levé kliknutí kouzlo sešle.
// Svitek i energie se odečtou až při seslání; pravé tlačítko, Esc nebo jiná činnost míření zruší a nic to nestojí. Zbraň schovanou kvůli kouzlu si postava zase vytáhne.
// Oheň tvora zapálí, led ho zpomalí a blesk přeskočí na další tvory poblíž.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import BoltSystem from '../systems/player/boltSystem.js';
import AimMarks from '../effects/aimMarks.js';
import { createHeldFire, createFireImpact, createSmokePuff } from '../effects/spellFire.js';
import { createLightningArc, createScorch } from '../effects/lightningArc.js';
import { createIceBurst, createFrost } from '../effects/iceShards.js';
import { spellLook } from '../effects/spellLooks.js';
import { getSpell, empowerSpell } from '../data/catalogs/spells.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { creatureResistances } from '../data/catalogs/creatures/index.js';
import { damageBreakdown } from '../data/catalogs/damage.js';

const RELEASE_HEIGHT = 1.4;
const BURN_HEIGHT_SHARE = 0.15;
const ARC_HEIGHT_SHARE = 0.45;

export default {
  setupBolt() {
    const bolts = new BoltSystem(this.s);
    bolts.groundAt = (x, z, level, fromY) => this.creatureGroundAt(x, z, level, fromY);
    bolts.crossesWall = (fromX, fromZ, toX, toZ, level, y) => this.creatureSystem.crossesWall(fromX, fromZ, toX, toZ, level, y);
    bolts.creatureAt = (from, to, level) => this.arrowStruckCreature(from, to, level);
    bolts.flameSpot = (creature) => this.flameSpot(creature);
    bolts.onHit = (creature, payload) => this.boltHit(creature, payload);
    bolts.onBurn = (creature, damage, element) => this.spellDamage(creature, damage, element, { sound: null, quiet: true, tick: true });
    bolts.onPace = (creature, pace) => { creature.pace = pace; };
    bolts.onImpact = (at, payload) => this.boltImpact(at, payload);
    bolts.onLight = (source, on) => (on ? this.fireLights.add(source) : this.fireLights.remove(source));
    this.bolts = bolts;
  },

  aimBolt(itemKey, spellKey) {
    const before = this.heldBolt;
    if (this.boltThrow) return false;
    if (before && before.spellKey === spellKey) return this.cancelBolt();
    this.closeOpenWindows();
    const rearm = before ? before.rearm : this.rearmAfterBolt || this.playerSystem.weaponDrawn;
    this.dropBolt();
    this.rearmAfterBolt = false;
    this.sheathWeapon();
    const { bolt, energy } = empowerSpell(getSpell(spellKey), this.playerStats.spellBonus);
    const fire = createHeldFire(this.s, bolt.damageType);
    this.heldBolt = { itemKey, spellKey, bolt, energy, fire, rearm };
    this.fireLights.add(fire.source);
    this.playerSystem.holdFire(fire);
    this.spellSound(spellKey, 'up');
    this.log.add(`Míříš: ${getSpell(spellKey).label}`, 'action');
    return true;
  },

  dropBolt() {
    const held = this.heldBolt;
    if (this.boltThrow) this.fadeCasting(this.boltThrow.circle);
    this.heldBolt = null;
    this.boltThrow = null;
    if (!held) return;
    this.fireLights.remove(held.fire.source);
    this.playerSystem.holdFire(null);
    held.fire.dispose();
  },

  cancelBolt() {
    if (!this.heldBolt) return false;
    const { spellKey, fire, rearm } = this.heldBolt;
    this.castFades.push(createSmokePuff(this.s, fire.position));
    this.spellSound(spellKey, 'fade');
    this.dropBolt();
    this.rearmAfterBolt = rearm;
    return true;
  },

  rearmFromBolt() {
    const player = this.playerSystem;
    if (!this.rearmAfterBolt || player.strikeTimer > 0) return;
    this.rearmAfterBolt = false;
    if (!this.boltLost()) this.drawWeapon();
  },

  boltLost() {
    const player = this.playerSystem;
    const busy = player.craftPose && player.craftPose.phase !== 'out';
    return this.dying || player.weaponDrawn || busy || player.eating() || player.drinking() || Boolean(player.seat);
  },

  updateBolt(dt) {
    this.bolts.update(dt);
    this.bleeding.update(dt);
    if (!this.heldBolt) {
      this.rearmFromBolt();
      return;
    }
    if (this.boltLost()) {
      this.cancelBolt();
      this.rearmAfterBolt = false;
      return;
    }
    if (!this.boltThrow) return;
    this.boltThrow.left -= dt;
    this.boltThrow.circle.update(dt, 1 - this.boltThrow.left / this.boltThrow.total);
    if (this.boltThrow.left <= 0) this.releaseBolt();
  },

  boltAffordable() {
    if (this.playerStats.canSpend(this.heldBolt.energy)) return true;
    this.audioSystem.play('denied');
    this.log.add(`Na kouzlo nemáš dost energie, potřebuješ ${this.heldBolt.energy}.`, 'warn');
    return false;
  },

  throwBolt(creature = null) {
    const player = this.playerSystem;
    if (!this.heldBolt || this.boltThrow || player.strikeTimer > 0 || player.craftPose || player.dodgeTimer > 0) return false;
    const aim = this.aimPoint(creature, this.heldBolt.bolt.range);
    if (!aim || !this.boltAffordable()) return false;
    player.faceTo(aim.x, aim.z);
    player.strike('throwSpell');
    const seconds = player.strikeImpactTime();
    this.boltThrow = { aim, left: seconds, total: seconds, circle: this.spellCircle(getSpell(this.heldBolt.spellKey).ink) };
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
    const { itemKey, spellKey, energy, rearm } = this.heldBolt;
    const { aim } = this.boltThrow;
    if (!this.boltAffordable() || !this.inventorySystem.remove(itemKey, 1)) {
      this.cancelBolt();
      return;
    }
    this.playerStats.spendStamina(energy);
    this.playerStats.markCombat();
    const flight = this.boltFlight(aim, this.playerSystem.root.position.y + RELEASE_HEIGHT);
    const hand = this.playerSystem.handSlot;
    flight.payload.hand = hand ? hand.getAbsolutePosition().clone() : flight.from;
    this.bolts.shoot(flight);
    this.spellSound(spellKey, 'launch');
    this.flashSpellSign(spellKey);
    this.log.add(`Použito: ${ITEM_TYPES[itemKey].displayName}`, 'action');
    this.dropBolt();
    this.rearmAfterBolt = rearm;
    this.refreshInventory();
  },

  updateBoltAim(dt, active) {
    const player = this.playerSystem;
    const shown = active && (this.options.projectilePath || this.options.targetRings) && this.heldBolt && !this.boltThrow && player.root && !player.craftPose && this.inputSystem.pointerInside();
    if (!this.boltMarks) {
      if (!shown) return;
      this.boltMarks = new AimMarks(this.s, spellLook(this.heldBolt.bolt.damageType).light);
    }
    if (shown) this.boltMarks.setColor(spellLook(this.heldBolt.bolt.damageType).light);
    const aim = shown ? this.aimPoint(null, this.heldBolt.bolt.range) : null;
    if (!aim) {
      this.boltMarks.update(dt, null);
      return;
    }
    const hit = this.bolts.predict(this.boltFlight(aim, player.root.position.y + RELEASE_HEIGHT));
    this.boltMarks.update(dt, this.endAimView(player.root, hit));
  },

  flashArc(from, to) {
    const arc = createLightningArc(this.s, from, to);
    this.fireLights.add(arc.source);
    this.castFades.push({ ...arc, dispose: () => {
      this.fireLights.remove(arc.source);
      arc.dispose();
    } });
  },

  boltImpact(at, { spellKey, bolt, hand }) {
    const level = this.playerSystem.level || 0;
    const groundAt = (x, z) => this.creatureGroundAt(x, z, level, at.y);
    const ground = { ...at, y: groundAt(at.x, at.z) };
    if (bolt.chill) this.castFades.push(createIceBurst(this.s, ground, at.y), createFrost(this.s, ground, groundAt));
    if (bolt.strike) {
      this.flashArc(hand, { ...at, level });
      this.castFades.push(createScorch(this.s, ground, groundAt));
    }
    this.castFades.push(createFireImpact(this.s, at, bolt.damageType));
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
    if (bolt.chain) this.chainBolt(creature, payload);
    this.boltStrike(creature, bolt.damage, payload);
    if (creature.dead) return;
    this.focusCreature(creature);
    const { burn, chill } = bolt;
    if (!burn && !chill) return;
    this.bolts.afflict(creature, bolt.damageType, burn || chill, this.playerAttackSystem.bodyRadius(creature), creature.markHeight);
    if (chill) this.showFloatingEffect(creature, 'Zpomalení', bolt.damageType);
  },

  boltStrike(creature, damage, { bolt, origin }) {
    this.spellDamage(creature, damage, bolt.damageType, { sound: null });
    if (!creature.dead) this.creatureSystem.rememberAttacker(creature, origin, creature.level);
  },

  chainBolt(first, payload) {
    const { chain, damage } = payload.bolt;
    const struck = [first];
    while (struck.length <= chain.targets) {
      const from = struck[struck.length - 1];
      const next = this.chainTarget(from, struck, chain.range);
      if (!next) break;
      struck.push(next);
      this.flashArc(this.arcSpot(from), this.arcSpot(next));
    }
    for (const creature of struck.slice(1)) this.boltStrike(creature, damage * chain.share, payload);
  },

  chainTarget(from, struck, range) {
    const system = this.creatureSystem;
    const gap = (creature) => Math.hypot(creature.x - from.x, creature.z - from.z);
    return system.creatures
      .filter((creature) => !struck.includes(creature) && !creature.dead && !creature.buried
        && (creature.level || 0) === (from.level || 0) && gap(creature) <= range
        && !system.crossesWall(from.x, from.z, creature.x, creature.z, from.level || 0, this.arcSpot(from).y))
      .sort((a, b) => gap(a) - gap(b))[0] || null;
  },

  arcSpot(creature) {
    const ground = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    return { x: creature.renderX, y: ground + creature.markHeight * ARC_HEIGHT_SHARE, z: creature.renderZ, level: creature.level || 0 };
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
    this.rearmAfterBolt = false;
    this.bolts.clear();
    if (this.boltMarks) this.boltMarks.update(0, null);
  },
};
