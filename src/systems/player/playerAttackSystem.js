// Hráčův útok nablízko — kdy máchne, kdy je dopad a koho rána zasáhne.
// Rána míří do výseče: dopadne na všechny tvory v ní a poškození se mezi ně rozdělí.
// Dovednost přidává útok a sílu, u některých zbraní odemyká také techniku.
// Kostka u každého tvora rozhodne, jestli rána sedla, škrábla, nebo minula.
// Luk nemá výseč: ve chvíli dopadu jen pustí šíp (onLoose) a kostku hodí scéna, až šíp do tvora narazí.
import { PLAYER_BASE } from '../../data/catalogs/player.js';
import { creatureStat, creatureLength, creatureResistances } from '../../data/catalogs/creatures/index.js';
import { damageBreakdown } from '../../data/catalogs/damage.js';
import { rollQuality, rollDamage, scaleDamage, CRIT_MULTIPLIER, GRAZE_MULTIPLIER } from '../../utils/combatRoll.js';
import { weaponBlows } from '../../utils/weaponBlows.js';
import { angleGap } from '../../utils/angles.js';

const BODY_SHARE = 0.3;
const COMBO_GRACE = 0.5;

export default class PlayerAttackSystem {

  constructor() {
    const punch = PLAYER_BASE.punch || {};
    this.baseAttack = this.number(PLAYER_BASE.attack);
    this.attack = this.baseAttack;
    this.damageScale = 1;
    this.skillOf = null;
    this.tool = null;
    this.reload = 1;
    this.heightLimit = this.number(punch.heightLimit);
    this.endCombo();
    this.setWeapon(null);
    this.cooldown = 0;
    this.cooldownTotal = 0;
    this.pending = null;
    this.impactTimer = 0;
    this.impactDelay = 0;
    this.footHeightOf = null;
    this.candidates = null;
    this.onHit = null;
    this.onWhiff = null;
    this.onMiss = null;
    this.onStruck = null;
    this.onLoose = null;
    this.surprised = null;
    this.armorOf = null;
  }

  number(value) {
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }

  reset() {
    this.endCombo();
    this.cooldown = 0;
    this.pending = null;
    this.impactTimer = 0;
    this.impactDelay = 0;
  }

  setAttributeBonus(bonus) {
    const source = bonus || {};
    this.baseAttack = Math.max(0, this.number(PLAYER_BASE.attack) + (Number(source.attack) || 0));
    this.damageScale = Math.max(0, 1 + (Number(source.damage) || 0) / 100);
    this.setWeapon(this.tool);
  }

  setReload(scale) {
    this.reload = Number.isFinite(scale) && scale > 0 ? scale : 1;
    this.setWeapon(this.tool);
  }

  skillFor(tool) {
    const source = (tool && tool.weapon) || PLAYER_BASE.punch || {};
    const skill = this.skillOf && source.skill ? this.skillOf(source.skill) : null;
    return { key: source.skill || null, attack: 0, damage: 0, speed: 0, technique: null, ...skill };
  }

  setWeapon(tool) {
    const skill = this.skillFor(tool);
    if (this.tool?.weapon !== tool?.weapon || this.skill?.level !== skill.level) this.endCombo();
    this.tool = tool || null;
    this.ranged = tool && tool.bow ? tool.bow : null;
    const weapon = tool && tool.weapon ? tool.weapon : null;
    const source = weapon || PLAYER_BASE.punch || {};
    this.hasSecondary = Boolean(source.secondary);
    this.hitSound = source.hitSound || (PLAYER_BASE.punch || {}).hitSound || null;
    this.damageType = source.damageType || null;
    this.skill = skill;
    this.attack = this.weaponStats(tool).attack;
    const scale = this.skillScale(this.skill);
    const blows = weaponBlows(weapon, this.skill.technique, this.ranged ? this.reload : 1, skill.level, skill.speed);
    const inRadians = (blow) => (blow ? { ...blow, damage: scaleDamage(blow.damage, scale), arc: blow.arc * Math.PI / 180 } : null);
    this.blows = { primary: inRadians(blows.primary), secondary: inRadians(blows.secondary) };
    this.reach = this.blows.primary.reach;
  }

  skillScale(skill) {
    return Math.max(0, this.damageScale + (Number(skill && skill.damage) || 0) / 100);
  }

  blow(kind) {
    return this.blows[kind] || null;
  }

  weaponStats(tool) {
    const weapon = tool && tool.weapon ? tool.weapon : null;
    const punch = PLAYER_BASE.punch || {};
    const skill = this.skillFor(tool);
    return {
      attack: this.baseAttack + this.number(weapon ? weapon.attack : 0) + skill.attack,
      damage: scaleDamage(weapon ? weapon.damage : punch.damage, this.skillScale(skill)),
      skillDamage: skill.damage,
    };
  }

  bodyRadius(creature) {
    return creatureLength(creature && creature.type) * BODY_SHARE;
  }

  levelOk(creature, player) {
    const root = player.root;
    const ground = this.footHeightOf ? this.footHeightOf(creature) : root.position.y;
    return Math.abs(root.position.y - ground) <= this.heightLimit;
  }

  canHit(creature, player, blow = this.blows.primary) {
    if (!creature || !player || !player.root) return false;
    const root = player.root;
    const distance = Math.hypot(creature.x - root.position.x, creature.z - root.position.z);
    if (distance - this.bodyRadius(creature) > blow.reach) return false;
    return this.levelOk(creature, player);
  }

  inArc(creature, player, blow) {
    if (!this.canHit(creature, player, blow)) return false;
    const root = player.root;
    const dx = creature.x - root.position.x;
    const dz = creature.z - root.position.z;
    const distance = Math.hypot(dx, dz);
    const body = this.bodyRadius(creature);
    if (distance <= body) return true;
    const turn = Math.abs(angleGap(player.facing, Math.atan2(dx, dz)));
    return turn <= blow.arc / 2 + Math.asin(Math.min(1, body / distance));
  }

  canSwing() {
    return this.cooldown <= 0 && !this.pending;
  }

  swingAt(x, z, player, kind = 'primary', creature = null) {
    if (!this.canSwing() || !player) return false;
    let blow = this.blow(kind);
    if (!blow) return false;
    if (blow.finisher && this.comboIndex === blow.anim.length - 1) {
      blow = { ...blow, damage: scaleDamage(blow.damage, blow.finisher.damage), pace: blow.pace * blow.finisher.pace, interrupt: blow.finisher.interrupt };
    }
    if (this.ranged && player.aimBowAt) player.aimBowAt(x, z);
    else if (player.faceTo) player.faceTo(x, z);
    const level = Array.isArray(blow.anim) || blow.noviceSwings ? this.skill.level : null;
    const anim = this.nextStrike(blow);
    if (this.tool?.weapon?.swings?.[anim]?.knockdown) blow = { ...blow, knockdown: true };
    player.strike(anim, blow.pace, level, blow.noviceSwings ? this.lastSwing : null);
    this.pending = { player, blow, ranged: this.ranged, aim: { x, z, creature } };
    this.impactTimer = 0;
    this.impactDelay = player.strikeImpactTime();
    this.cooldown = blow.cooldown;
    this.cooldownTotal = blow.cooldown;
    return true;
  }

  cooldownShare() {
    return this.cooldownTotal > 0 ? Math.max(0, this.cooldown) / this.cooldownTotal : 0;
  }

  cooldownLeft() {
    return Math.max(0, this.cooldown);
  }

  endCombo() {
    this.lastSwing = null;
    this.previousSwing = null;
    this.unusedSwings = [];
    this.comboIndex = 0;
    this.comboTime = 0;
  }

  nextStrike(blow) {
    const sequence = blow.anim;
    if (blow.noviceSwings) {
      if (!this.unusedSwings.length) this.unusedSwings = [...blow.noviceSwings];
      const fresh = this.unusedSwings.filter((swing) => swing !== this.lastSwing && swing !== this.previousSwing);
      const options = fresh.filter((swing) => swing.side * (this.lastSwing?.side ?? 0) <= 0);
      const choices = options.length ? options : fresh;
      this.previousSwing = this.lastSwing;
      this.lastSwing = choices[Math.floor(Math.random() * choices.length)];
      this.unusedSwings.splice(this.unusedSwings.indexOf(this.lastSwing), 1);
      this.comboTime = blow.cooldown + COMBO_GRACE;
      return sequence;
    }
    if (!Array.isArray(sequence)) {
      this.endCombo();
      return sequence;
    }
    const step = this.comboIndex;
    this.comboIndex = (this.comboIndex + 1) % sequence.length;
    this.comboTime = blow.cooldown + COMBO_GRACE;
    if (!blow.variants) return sequence[step];
    if (step === 0) {
      const variants = blow.variants[0];
      if (this.strikeVariants !== variants || !this.remainingVariants.length) {
        this.strikeVariants = variants;
        this.remainingVariants = [...variants];
      }
      const pool = this.remainingVariants;
      const choices = pool.length > 1 ? pool.filter((key) => key !== this.lastVariant) : pool;
      this.lastVariant = choices[Math.floor(Math.random() * choices.length)];
      pool.splice(pool.indexOf(this.lastVariant), 1);
      this.variantIndex = variants.indexOf(this.lastVariant);
    }
    return blow.variants[step][this.variantIndex];
  }

  bowChargeShare() {
    const charge = this.pending?.blow.bowCharge;
    if (!charge) return 0;
    const held = Math.max(0, this.impactTimer - this.impactDelay);
    return Math.min(1, held / charge.seconds);
  }

  bowChargeBonus() {
    return Math.floor((this.pending?.blow.bowCharge?.bonus || 0) * this.bowChargeShare());
  }

  update(dt) {
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (this.comboTime > 0) {
      this.comboTime -= step;
      if (this.comboTime <= 0) this.endCombo();
    }
    const pending = this.pending;
    const holding = pending?.blow.bowCharge && pending.player.holdingBow?.();
    const elapsed = holding ? Math.min(step, Math.max(0, this.impactDelay - this.impactTimer)) : step;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - elapsed);
    if (!pending) return;
    if (pending.ranged && (pending.player.dead || pending.player.bowState !== 'hand')) {
      this.pending = null;
      return;
    }
    const bonus = this.bowChargeBonus();
    this.impactTimer += step;
    if (this.impactTimer < this.impactDelay || holding) return;
    this.pending = null;
    if (pending.ranged) {
      if (bonus) pending.blow = { ...pending.blow, damage: scaleDamage(pending.blow.damage, 1 + bonus / 100) };
      if (this.onLoose) this.onLoose(pending);
      return;
    }
    const struck = this.struckAll(pending.player, pending.blow);
    if (!struck.length) {
      if (this.onWhiff) this.onWhiff();
      return;
    }
    if (this.onStruck) this.onStruck(struck);
    const share = 1 / struck.length;
    for (const creature of struck) this.strikeCreature(creature, pending.blow, share);
  }

  strikeCreature(creature, blow, share = 1) {
    const defense = creatureStat(creature.type, creature.tier, 'defense');
    const quality = this.surprised && this.surprised(creature) ? 'crit' : rollQuality(this.attack, defense);
    if (quality === 'miss') {
      if (this.onMiss) this.onMiss(creature);
      return quality;
    }
    const scale = quality === 'crit' ? CRIT_MULTIPLIER : quality === 'graze' ? GRAZE_MULTIPLIER : 1;
    const roll = rollDamage(blow.damage);
    const raw = roll * scale * share;
    const armor = this.armorOf ? this.armorOf(creature) : creatureStat(creature.type, creature.tier, 'armor');
    const result = damageBreakdown(raw, this.damageType, creatureResistances(creature.type, creature.tier), armor * (1 - (blow.armorBypass || 0)));
    const absorbed = Math.round(raw) - result.dealt;
    const detail = { ...result, roll, scale, share, interrupt: blow.interrupt && quality !== 'graze',
      knockdown: blow.knockdown && quality !== 'graze' && result.dealt > 0 };
    if (this.onHit) this.onHit(creature, result.dealt, quality === 'crit', quality === 'graze', absorbed, detail);
    return quality;
  }

  struckAll(player, blow) {
    if (!player || !player.root || !this.candidates) return [];
    const { x, z } = player.root.position;
    const distance = (creature) => Math.hypot(creature.x - x, creature.z - z);
    return this.candidates()
      .filter((creature) => this.inArc(creature, player, blow))
      .sort((a, b) => distance(a) - distance(b));
  }
}
