// Hráčův útok nablízko — kdy máchne, kdy je dopad a koho rána zasáhne.
// Plnou ránu dostane tvor, na kterého hráč míří, další ve výseči jen část podle zbraně. Kopí bodá rovně a zasáhne prvního v cestě.
// U šípu se síla a typ útoku zachovají až do střetu s cílem.
import { COMBO_END_ATTACK } from '../../data/catalogs/skills.js';
import { PLAYER_BASE } from '../../data/catalogs/player.js';
import { creatureStat, creatureLength, creatureResistances } from '../../data/catalogs/creatures/index.js';
import { damageBreakdown } from '../../data/catalogs/damage.js';
import { rollQuality, qualityMultiplier, scaleDamage } from '../../utils/combatRoll.js';
import { weaponBlow } from '../../utils/weaponBlows.js';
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
    return { key: source.skill || null, attack: 0, damage: 0, speed: 0, ...skill };
  }

  setWeapon(tool) {
    const skill = this.skillFor(tool);
    if (this.tool?.weapon !== tool?.weapon || this.skill?.level !== skill.level) this.endCombo();
    this.tool = tool || null;
    this.ranged = tool && tool.bow ? tool.bow : null;
    const weapon = tool && tool.weapon ? tool.weapon : null;
    const source = weapon || PLAYER_BASE.punch || {};
    this.hitSound = source.hitSound || (PLAYER_BASE.punch || {}).hitSound || null;
    this.skill = skill;
    const { attack, damage } = this.weaponStats(tool);
    this.attack = attack;
    const blow = weaponBlow({ ...source, damage }, this.ranged ? this.reload : 1, skill.level, skill.speed);
    this.primary = { ...blow, attack, damageType: source.damageType, arc: blow.arc * Math.PI / 180 };
    this.reach = this.primary.reach;
  }

  skillScale(skill) {
    return Math.max(0, this.damageScale + (Number(skill && skill.damage) || 0) / 100);
  }

  currentBlow() {
    return this.pending ? this.pending.blow : this.withSwing(this.finishing(this.primary), this.upcomingAnim(this.primary));
  }

  finishing(blow) {
    const bonus = this.comboBonus(blow);
    if (!bonus) return blow;
    const { finisher } = blow;
    const last = { ...blow, attack: blow.attack + bonus };
    if (!finisher) return last;
    const likely = (effect, chance) => effect && { ...effect, chance: chance ?? effect.chance };
    return { ...last, damage: scaleDamage(blow.damage, finisher.damage ?? 1), keen: blow.keen + (finisher.critChance || 0), reach: blow.reach + (finisher.reach || 0), interrupt: finisher.interrupt, knockdown: finisher.knockdown,
      execute: blow.execute && { ...blow.execute, below: finisher.executeBelow ?? blow.execute.below },
      stun: likely(blow.stun, finisher.stunChance), bleed: likely(blow.bleed, finisher.bleedChance) };
  }

  withSwing(blow, anim) {
    const swing = this.tool?.weapon?.swings?.[anim];
    return swing ? { ...blow, shares: swing.shares || blow.shares, knockdown: Boolean(swing.knockdown) } : blow;
  }

  weaponStats(tool) {
    const source = (tool && tool.weapon) || PLAYER_BASE.punch || {};
    const skill = this.skillFor(tool);
    return {
      attack: this.baseAttack + this.number(source.attack) + skill.attack,
      damage: scaleDamage(source.damage, this.skillScale(skill)),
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

  canHit(creature, player, blow = this.primary) {
    if (!creature || !player || !player.root) return false;
    const root = player.root;
    const distance = Math.hypot(creature.x - root.position.x, creature.z - root.position.z);
    if (distance - this.bodyRadius(creature) > blow.reach) return false;
    return this.levelOk(creature, player);
  }

  inPath(creature, player, blow) {
    if (!this.canHit(creature, player, blow)) return false;
    if (!blow.lane) return this.aimGap(creature, player) <= blow.arc / 2;
    const dx = creature.x - player.root.position.x;
    const dz = creature.z - player.root.position.z;
    const body = this.bodyRadius(creature);
    if (Math.hypot(dx, dz) <= body) return true;
    const sin = Math.sin(player.facing);
    const cos = Math.cos(player.facing);
    return dx * sin + dz * cos > 0 && Math.abs(dx * cos - dz * sin) <= body + blow.lane;
  }

  aimGap(creature, player) {
    const dx = creature.x - player.root.position.x;
    const dz = creature.z - player.root.position.z;
    const distance = Math.hypot(dx, dz);
    const body = this.bodyRadius(creature);
    if (distance <= body) return 0;
    return Math.max(0, Math.abs(angleGap(player.facing, Math.atan2(dx, dz))) - Math.asin(body / distance));
  }

  comboBonus(blow) {
    return blow.linked && this.comboIndex === blow.anim.length - 1 ? COMBO_END_ATTACK : 0;
  }

  aimedAttack() {
    return this.pending?.blow.attack ?? (this.attack + this.comboBonus(this.primary));
  }

  canSwing() {
    return this.cooldown <= 0 && !this.pending;
  }

  swingAt(x, z, player, creature = null) {
    if (!this.canSwing() || !player) return false;
    let blow = this.finishing(this.primary);
    if (this.ranged && player.aimBowAt) player.aimBowAt(x, z);
    else if (player.faceTo) player.faceTo(x, z);
    const level = Array.isArray(blow.anim) ? Math.max(blow.linked ? 1 : 0, this.skill.level) : null;
    const anim = this.nextStrike(blow);
    blow = this.withSwing(blow, anim);
    const skill = this.tool?.weapon?.skill;
    const aimedStrike = (skill === 'blade' || skill === 'twoHanded') && Array.isArray(blow.anim);
    const target = aimedStrike ? this.struckAll(player, blow, creature)[0] : null;
    const strikeAim = target?.bodyHeight ? {
      height: (this.footHeightOf?.(target) ?? player.root.position.y) - player.root.position.y + target.bodyHeight * 0.55,
      distance: Math.hypot(target.x - player.root.position.x, target.z - player.root.position.z),
    } : null;
    player.strike(anim, blow.pace, level, strikeAim);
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
    this.comboIndex = 0;
    this.comboTime = 0;
  }

  upcomingAnim(blow) {
    if (!blow.variants) return Array.isArray(blow.anim) ? blow.anim[this.comboIndex] : blow.anim;
    if (this.comboIndex === 0) this.planVariant(blow.variants[0]);
    return blow.variants[this.comboIndex][this.variantIndex];
  }

  planVariant(variants) {
    if (this.variantPlanned && this.strikeVariants === variants) return;
    if (this.strikeVariants !== variants || !this.remainingVariants.length) {
      this.strikeVariants = variants;
      this.remainingVariants = [...variants];
    }
    const pool = this.remainingVariants;
    const choices = pool.length > 1 ? pool.filter((key) => key !== this.lastVariant) : pool;
    this.lastVariant = choices[Math.floor(Math.random() * choices.length)];
    pool.splice(pool.indexOf(this.lastVariant), 1);
    this.variantIndex = variants.indexOf(this.lastVariant);
    this.variantPlanned = true;
  }

  nextStrike(blow) {
    const sequence = blow.anim;
    if (!Array.isArray(sequence)) {
      this.endCombo();
      return sequence;
    }
    const anim = this.upcomingAnim(blow);
    this.variantPlanned = false;
    this.comboIndex = (this.comboIndex + 1) % sequence.length;
    this.comboTime = blow.cooldown + COMBO_GRACE;
    return anim;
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
    const struck = this.struckAll(pending.player, pending.blow, pending.aim.creature);
    if (!struck.length) {
      if (this.onWhiff) this.onWhiff();
      return;
    }
    if (this.onStruck) this.onStruck(struck);
    struck.forEach((creature, index) => this.strikeCreature(creature, pending.blow, pending.blow.shares[index]));
  }

  strikeCreature(creature, blow, share = 1) {
    const defense = creatureStat(creature.type, creature.tier, 'defense');
    const quality = this.surprised && this.surprised(creature) ? 'crit' : rollQuality(blow.attack, defense, blow.keen);
    const scale = qualityMultiplier(quality);
    const execute = blow.execute && creature.health < creature.tier.health * blow.execute.below ? 1 + blow.execute.bonus : 1;
    const raw = blow.damage * scale * share * execute;
    const armor = this.armorOf ? this.armorOf(creature) : creatureStat(creature.type, creature.tier, 'armor');
    const result = damageBreakdown(raw, blow.damageType, creatureResistances(creature.type, creature.tier), armor * (1 - (blow.armorBypass || 0)));
    const absorbed = Math.round(raw) - result.dealt;
    const lands = share === 1 && quality !== 'graze' && result.dealt > 0;
    const rolled = (effect) => (lands && effect && Math.random() < effect.chance ? effect : null);
    const bleed = rolled(blow.bleed);
    const detail = { ...result, base: blow.damage, scale, share, execute, interrupt: blow.interrupt && quality !== 'graze',
      knockdown: blow.knockdown && quality !== 'graze' && result.dealt > 0,
      stun: rolled(blow.stun), bleed: bleed && { damage: blow.damage * bleed.share, seconds: bleed.seconds } };
    if (this.onHit) this.onHit(creature, result.dealt, quality === 'crit', quality === 'graze', absorbed, detail);
  }

  struckAll(player, blow, aimed = null) {
    if (!player || !player.root || !this.candidates) return [];
    const { x, z } = player.root.position;
    const distance = (creature) => Math.hypot(creature.x - x, creature.z - z);
    return this.candidates()
      .filter((creature) => this.inPath(creature, player, blow))
      .map((creature) => ({ creature, distance: distance(creature), gap: blow.lane || creature === aimed ? -1 : this.aimGap(creature, player) }))
      .sort((a, b) => a.gap - b.gap || a.distance - b.distance)
      .slice(0, blow.shares.length)
      .map((entry) => entry.creature);
  }
}
