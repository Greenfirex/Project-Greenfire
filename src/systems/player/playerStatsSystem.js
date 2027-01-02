// Stavy postavy — úroveň, zkušenosti, vlastnosti, zdraví (i léčení, otrava, krvácení a prochladnutí na čas), obrana, zbroj (i z kouzla na čas), resistity a energie hráče.
// Čísla bere z katalogu postavy a přičte k nim, co dávají vlastnosti, dovednosti a efekty; scéně jen hlásí změnu zdraví, energie a postupu.
import { PLAYER_BASE, PLAYER_LEVELS, ATTRIBUTE_KEYS, attributeBonus, startAttributes, xpForNextLevel } from '../../data/catalogs/player.js';
import { DAMAGE_TYPES, DAMAGE_TYPE_KEYS, clampResistance, damageBreakdown } from '../../data/catalogs/damage.js';
import { getSpell, playerSpellSeconds, empowerSpell } from '../../data/catalogs/spells.js';

export const AILMENTS = ['poison', 'bleed'];

export default class PlayerStatsSystem {

  constructor() {
    this.attributes = startAttributes();
    this.level = 1;
    this.xp = 0;
    this.invulnerable = false;
    this.points = 0;
    this.gear = {};
    this.skillBonus = {};
    this.maxHealth = 0;
    this.maxStamina = 0;
    this.health = 0;
    this.stamina = 0;
    this.lastHit = null;
    this.immunity = 0;
    this.heals = [];
    this.ailments = { poison: null, bleed: null };
    this.drained = { poison: 0, bleed: 0 };
    this.chill = null;
    this.frozen = null;
    this.spells = {};
    this.mods = { regen: 0, healthRegen: 1, staminaRegen: 1, sprintCost: 1, moveSpeed: 1, run: 1, attack: 0, defense: 0, damage: 0, fireResist: 0, lightningResist: 0, glow: 0, poisonGuard: 0 };
    this.sinceHurt = Infinity;
    this.atFire = false;
    const stamina = PLAYER_BASE.stamina || {};
    this.sprintDrainPerSecond = this.amount(stamina.sprintPerSecond, 0, 0);
    this.gatherCost = this.amount(stamina.gatherCost, 0, 0);
    this.isPursued = null;
    this.combatLeft = 0;
    this.sinceEffort = 0;
    this.sprintLocked = false;
    this.onChange = null;
    this.onStamina = null;
    this.onExhausted = null;
    this.onProgress = null;
    this.applyAttributes();
    this.health = this.maxHealth;
    this.stamina = this.maxStamina;
  }

  amount(value, fallback, min) {
    if (Number.isFinite(value) && value >= min) return value;
    return fallback;
  }

  applyAttributes() {
    const bonus = attributeBonus(this.attributes);
    const stamina = PLAYER_BASE.stamina || {};
    const oldHealth = this.maxHealth;
    const oldStamina = this.maxStamina;
    const { stamina: leftStamina } = this;
    const skill = this.skillBonus;
    this.maxHealth = Math.max(1, this.amount(PLAYER_BASE.maxHealth, 100, 1) + (bonus.health || 0) + (skill.health || 0));
    this.baseStamina = this.amount(stamina.max, 100, 1) + (bonus.stamina || 0) + (skill.stamina || 0);
    this.skillRegen = Math.max(0, 1 + (skill.staminaRegen || 0) / 100);
    this.skillSprint = Math.max(0, 1 - (skill.sprintCost || 0) / 100);
    this.baseDefense = Math.max(0, this.amount(PLAYER_BASE.defense, 0, 0) + (bonus.defense || 0));
    this.baseArmor = this.amount(PLAYER_BASE.armor, 0, 0);
    this.carryWeight = Math.max(0, this.amount(PLAYER_BASE.carryWeight, 0, 0) + (bonus.carry || 0) + (skill.carry || 0));
    this.spellBonus = { spellPower: bonus.spellPower || 0, spellTime: bonus.spellTime || 0 };
    this.magicResist = bonus.magicResist || 0;
    this.refreshResistances();
    this.attributeCombat = { attack: bonus.attack || 0, damage: bonus.damage || 0 };
    this.refreshCombatBonus();
    this.setGear(this.gear);
    if (this.health > 0) this.health = Math.max(1, Math.min(this.maxHealth, this.health + this.maxHealth - oldHealth));
    this.stamina = Math.max(0, Math.min(this.maxStamina, leftStamina + this.maxStamina - oldStamina));
  }

  setSkillBonus(bonus) {
    this.skillBonus = bonus || {};
    this.applyAttributes();
    if (this.onChange) this.onChange(this.health, this.maxHealth);
    this.notifyStamina();
  }

  setModifiers(mods) {
    const source = mods || {};
    const factor = (value) => (Number.isFinite(value) && value >= 0 ? value : 1);
    const extra = (value) => (Number.isFinite(value) ? value : 0);
    this.mods = {
      regen: Math.max(0, extra(source.regen)),
      healthRegen: factor(source.healthRegen),
      staminaRegen: factor(source.staminaRegen),
      sprintCost: factor(source.sprintCost),
      moveSpeed: factor(source.moveSpeed),
      run: factor(source.run),
      attack: extra(source.attack),
      defense: extra(source.defense),
      damage: extra(source.damage),
      fireResist: extra(source.fireResist),
      lightningResist: extra(source.lightningResist),
      glow: extra(source.glow),
      poisonGuard: extra(source.poisonGuard),
    };
    this.refreshResistances();
    this.refreshCombatBonus();
    this.setGear(this.gear);
  }

  refreshCombatBonus() {
    const base = this.attributeCombat || { attack: 0, damage: 0 };
    this.combatBonus = { attack: base.attack + this.mods.attack, damage: base.damage + this.mods.damage };
  }

  xpNeeded() {
    return xpForNextLevel(this.level);
  }

  notifyProgress() {
    if (this.onProgress) this.onProgress();
  }

  gainXp(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    this.xp += amount;
    let gained = 0;
    while (this.xp >= this.xpNeeded()) {
      this.xp -= this.xpNeeded();
      this.level += 1;
      this.points += PLAYER_LEVELS.pointsPerLevel;
      gained += 1;
    }
    this.notifyProgress();
    return gained;
  }

  spendPoint(key) {
    if (this.points <= 0 || !ATTRIBUTE_KEYS.includes(key)) return false;
    this.points -= 1;
    return this.raiseAttribute(key);
  }

  raiseAttribute(key) {
    if (!ATTRIBUTE_KEYS.includes(key)) return false;
    this.attributes[key] += 1;
    this.applyAttributes();
    if (this.onChange) this.onChange(this.health, this.maxHealth);
    this.notifyStamina();
    this.notifyProgress();
    return true;
  }

  gearStats(bonus) {
    const extra = bonus || {};
    return {
      defense: Math.max(0, this.baseDefense + (Number(extra.defense) || 0) + (this.mods.defense || 0)),
      armor: Math.max(0, this.baseArmor + (Number(extra.armor) || 0) + this.spellArmor()),
    };
  }

  setGear(bonus) {
    this.gear = bonus || {};
    const stats = this.gearStats(this.gear);
    this.defense = stats.defense;
    this.armor = stats.armor;
    this.maxStamina = Math.max(1, this.baseStamina + (Number(this.gear.stamina) || 0));
    this.sprintResume = this.maxStamina * Math.min(1, this.amount((PLAYER_BASE.stamina || {}).sprintResumeShare, 0.2, 0));
    this.stamina = Math.min(this.stamina, this.maxStamina);
    this.notifyStamina();
  }

  castSpell(key) {
    const spell = empowerSpell(getSpell(key), this.spellBonus);
    const seconds = playerSpellSeconds(spell);
    if (!(seconds > 0)) return false;
    this.spells[key] = { left: seconds, total: seconds, spell };
    this.setGear(this.gear);
    return true;
  }

  spellStates() {
    return Object.entries(this.spells).map(([key, spell]) => ({ key, ...spell }));
  }

  spellArmor() {
    let armor = 0;
    for (const { spell } of Object.values(this.spells || {})) armor += Number(spell.armor) || 0;
    return armor;
  }

  tickSpells(dt) {
    let ended = false;
    for (const [key, spell] of Object.entries(this.spells)) {
      spell.left -= dt;
      if (spell.left > 0) continue;
      delete this.spells[key];
      ended = true;
    }
    if (ended) this.setGear(this.gear);
  }

  readSpells(saved) {
    const spells = {};
    for (const entry of Array.isArray(saved) ? saved : []) {
      const spell = entry ? empowerSpell(getSpell(entry.key), this.spellBonus) : null;
      const seconds = playerSpellSeconds(spell);
      if (!(seconds > 0) || !(entry.left > 0)) continue;
      spells[entry.key] = { left: Math.min(entry.left, seconds), total: seconds, spell };
    }
    return spells;
  }

  refreshResistances() {
    const out = {};
    for (const key of DAMAGE_TYPE_KEYS) {
      const source = PLAYER_BASE.resistances;
      const value = source && Number.isFinite(source[key]) ? source[key] : 0;
      const extra = DAMAGE_TYPES[key].group === 'magic' ? this.magicResist : 0;
      out[key] = clampResistance(value + extra + (this.mods[`${key}Resist`] || 0));
    }
    this.resistances = out;
  }

  notifyStamina() {
    if (this.onStamina) this.onStamina(this.stamina, this.maxStamina);
  }

  refreshSprintLock() {
    if (this.stamina <= 0) {
      if (!this.sprintLocked && this.onExhausted) this.onExhausted();
      this.sprintLocked = true;
    } else if (this.sprintLocked && this.stamina >= this.sprintResume) this.sprintLocked = false;
  }

  spendStamina(points) {
    if (!Number.isFinite(points) || points <= 0) return false;
    if (this.stamina <= 0 || this.health <= 0) return false;
    this.stamina = Math.max(0, this.stamina - points);
    this.sinceEffort = 0;
    this.refreshSprintLock();
    this.notifyStamina();
    return true;
  }

  protect(seconds) {
    if (Number.isFinite(seconds) && seconds > 0) this.immunity = Math.max(this.immunity, seconds);
  }

  canSpend(points) {
    if (this.health <= 0) return false;
    return !Number.isFinite(points) || points <= 0 || this.stamina >= points;
  }

  spendGather() {
    return this.spendStamina(this.gatherCost);
  }

  canSprint() {
    if (this.health <= 0) return false;
    if (this.sprintLocked) return false;
    return this.stamina > 0;
  }

  drainSprint(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (this.sprintDrainPerSecond <= 0 || this.stamina <= 0) return;
    this.stamina = Math.max(0, this.stamina - this.sprintDrainPerSecond * this.mods.sprintCost * this.skillSprint * dt);
    this.sinceEffort = 0;
    this.refreshSprintLock();
    this.notifyStamina();
  }

  markCombat() {
    this.combatLeft = PLAYER_BASE.stamina.combatLingerSeconds;
  }

  finishCombat() {
    if (!this.isPursued?.()) this.combatLeft = 0;
  }

  staminaRecovery() {
    const stamina = PLAYER_BASE.stamina;
    const combat = this.combatLeft > 0 || Boolean(this.isPursued?.());
    const rate = combat ? stamina.combatRegenPerSecond : stamina.regenPerSecond;
    return {
      combat,
      delay: combat ? stamina.combatRegenDelaySeconds : stamina.regenDelaySeconds,
      rate: rate * this.mods.staminaRegen * this.skillRegen,
    };
  }

  tickStamina(dt, sprinting) {
    if (sprinting) {
      this.drainSprint(dt);
      return;
    }
    if (this.stamina >= this.maxStamina) {
      this.refreshSprintLock();
      return;
    }
    this.sinceEffort += dt;
    const { delay, rate } = this.staminaRecovery();
    const elapsed = Math.min(dt, this.sinceEffort - delay);
    if (elapsed <= 0 || rate <= 0) return;
    const next = Math.min(this.maxStamina, this.stamina + rate * elapsed);
    if (next === this.stamina) return;
    this.stamina = next;
    this.refreshSprintLock();
    this.notifyStamina();
  }

  hurt(points, damageType) {
    if (!Number.isFinite(points) || points <= 0) return 0;
    if (this.invulnerable || this.immunity > 0 || this.health <= 0) return 0;
    this.lastHit = damageBreakdown(points, damageType, this.resistances, this.armor);
    const dealt = this.lastHit.dealt;
    this.health = Math.max(0, this.health - dealt);
    this.sinceEffort = 0;
    this.sinceHurt = 0;
    if (dealt > 0) this.markCombat();
    if (this.onChange) this.onChange(this.health, this.maxHealth);
    return dealt;
  }

  drain(points) {
    if (this.invulnerable || !Number.isFinite(points) || points <= 0 || this.health <= 0) return 0;
    const lost = Math.min(this.health, points);
    this.health -= lost;
    if (this.onChange) this.onChange(this.health, this.maxHealth);
    return lost;
  }

  healNow(points) {
    if (!Number.isFinite(points) || points <= 0 || this.health <= 0) return;
    this.health = Math.min(this.maxHealth, this.health + points);
    if (this.onChange) this.onChange(this.health, this.maxHealth);
  }

  healOverTime(points, perSecond) {
    if (!Number.isFinite(points) || points <= 0 || this.health <= 0) return;
    const rate = Number.isFinite(perSecond) && perSecond > 0 ? perSecond : points;
    this.heals.push({ left: points, total: points, rate });
  }

  healState() {
    if (!this.heals.length) return null;
    let left = 0;
    let total = 0;
    let seconds = 0;
    for (const heal of this.heals) {
      left += heal.left;
      total += heal.total;
      seconds = Math.max(seconds, heal.left / heal.rate);
    }
    return { left, total, seconds };
  }

  tickHeals(dt) {
    if (!this.heals.length) return 0;
    let gain = 0;
    for (const heal of this.heals) {
      const step = Math.min(heal.left, heal.rate * dt);
      heal.left -= step;
      gain += step;
    }
    this.heals = this.heals.filter((heal) => heal.left > 0.0001);
    return gain;
  }

  poisonOverTime(points, seconds) {
    if (!Number.isFinite(points) || points <= 0 || this.health <= 0) return;
    const guard = Math.min(100, (Number(this.gear.poisonGuard) || 0) + this.mods.poisonGuard) / 100;
    if (guard >= 1) return;
    const left = (this.ailments.poison?.left || 0) + points * (1 - guard);
    const time = Number.isFinite(seconds) && seconds > 0 ? seconds : 1;
    this.ailments.poison = { left, total: left, rate: left / time };
  }

  bleedOverTime(points, seconds) {
    if (!(points > 0) || !(seconds > 0) || this.health <= 0) return;
    const left = Math.max(points, this.ailments.bleed?.left || 0);
    this.ailments.bleed = { left, total: left, rate: left / seconds };
  }

  tickFreeze(dt) {
    if (!this.frozen) return;
    this.frozen.left -= dt;
    if (this.frozen.left <= 1e-6) this.frozen = null;
  }

  chillFor(seconds) {
    if (!(seconds > 0) || this.health <= 0) return;
    const left = Math.max(seconds, this.chill?.left || 0);
    this.chill = { left, total: left };
  }

  tickChill(dt) {
    if (!this.chill) return;
    this.chill.left -= dt;
    if (this.chill.left <= 0) this.chill = null;
  }

  readChill(saved) {
    if (!saved || !(saved.left > 0)) return null;
    return { left: saved.left, total: Math.max(saved.left, Number(saved.total) || 0) };
  }

  cureAilment(key) {
    if (!this.ailments[key]) return false;
    this.ailments[key] = null;
    return true;
  }

  ailmentState(key) {
    if (!this.ailments[key]) return null;
    const { left, total, rate } = this.ailments[key];
    return { left, total, seconds: left / rate };
  }

  takeDrained(key) {
    const drained = this.drained[key];
    this.drained[key] = 0;
    return drained;
  }

  tickAilment(key, dt) {
    const ailment = this.ailments[key];
    if (!ailment || this.health <= 0) return;
    const step = Math.min(ailment.left, ailment.rate * dt);
    ailment.left -= step;
    if (ailment.left <= 0.0001) this.ailments[key] = null;
    if (!this.invulnerable) this.drained[key] += this.drain(step);
  }

  tick(dt, sprinting) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (this.immunity > 0) this.immunity = Math.max(0, this.immunity - dt);
    this.sinceHurt += dt;
    this.tickSpells(dt);
    this.tickChill(dt);
    this.tickStamina(dt, sprinting);
    this.combatLeft = Math.max(0, this.combatLeft - dt);
    const healed = this.health > 0 ? this.tickHeals(dt) : 0;
    for (const key of AILMENTS) this.tickAilment(key, dt);
    if (this.health <= 0) {
      this.heals = [];
      this.ailments = this.readAilments(null);
      this.chill = null;
      this.frozen = null;
    }
    if (this.health >= this.maxHealth) return;
    const rate = this.regenRate();
    if (rate <= 0 && healed <= 0) return;
    const next = Math.min(this.maxHealth, this.health + rate * dt + healed);
    if (next === this.health) return;
    this.health = next;
    if (this.onChange) this.onChange(this.health, this.maxHealth);
  }

  rest(dt, fullHealSeconds) {
    if (!(dt > 0) || this.health <= 0) return;
    this.tick(dt, false);
    this.healNow((this.maxHealth * dt) / fullHealSeconds);
  }

  recoveryWait() {
    return Math.max(0, this.amount(PLAYER_BASE.regenPauseAfterHitSeconds, 0, 0) - this.sinceHurt);
  }

  recovering() {
    return this.recoveryWait() === 0 && this.mods.healthRegen > 0;
  }

  healRate() {
    return this.heals.reduce((sum, heal) => sum + heal.rate, 0);
  }

  canMend() {
    return this.health > 0 && this.health < this.maxHealth && this.recovering();
  }

  regenRate() {
    if (!this.recovering()) return 0;
    const fire = this.atFire ? Number(this.gear.fireRegen) || 0 : 0;
    return (this.mods.regen + fire) * this.mods.healthRegen;
  }

  serialize() {
    return {
      health: this.health,
      stamina: this.stamina,
      level: this.level,
      xp: this.xp,
      points: this.points,
      attributes: { ...this.attributes },
      ailments: { ...this.ailments },
      chill: this.chill && { ...this.chill },
      heals: this.heals.map((heal) => ({ ...heal })),
      spells: this.spellStates().map(({ key, left }) => ({ key, left })),
    };
  }

  readAilments(saved) {
    return Object.fromEntries(AILMENTS.map((key) => [key, this.readOverTime(saved && saved[key])]));
  }

  readOverTime(saved) {
    if (!saved || !(saved.left > 0) || !(saved.rate > 0)) return null;
    return { left: saved.left, total: Math.max(saved.left, Number(saved.total) || 0), rate: saved.rate };
  }

  whole(value, fallback, min) {
    return Number.isFinite(value) && value >= min ? Math.floor(value) : fallback;
  }

  applyProgress(data) {
    const source = data || {};
    const start = startAttributes();
    const saved = source.attributes || {};
    this.attributes = Object.fromEntries(ATTRIBUTE_KEYS.map((key) => [key, this.whole(saved[key], start[key], 1)]));
    this.level = this.whole(source.level, 1, 1);
    this.xp = Number.isFinite(source.xp) && source.xp >= 0 ? Math.min(source.xp, this.xpNeeded() - 1) : 0;
    this.points = this.whole(source.points, 0, 0);
    this.applyAttributes();
  }

  apply(data) {
    this.applyProgress(data);
    this.spells = this.readSpells(data && data.spells);
    this.setGear(this.gear);
    const saved = data && Number.isFinite(data.health) ? data.health : this.maxHealth;
    const clamped = Math.max(0, Math.min(this.maxHealth, saved));
    this.health = clamped > 0 ? clamped : this.maxHealth;
    const savedStamina = data && Number.isFinite(data.stamina) ? data.stamina : this.maxStamina;
    this.stamina = Math.max(0, Math.min(this.maxStamina, savedStamina));
    this.sinceEffort = 0;
    this.combatLeft = 0;
    this.immunity = 0;
    this.heals = (Array.isArray(data && data.heals) ? data.heals : []).map((heal) => this.readOverTime(heal)).filter(Boolean);
    this.ailments = this.readAilments(data && (data.ailments || { poison: data.poison }));
    this.chill = this.readChill(data && data.chill);
    this.frozen = null;
    this.sprintLocked = this.stamina <= 0;
    if (this.onChange) this.onChange(this.health, this.maxHealth);
    this.notifyStamina();
    this.notifyProgress();
  }

  defaultState() {
    return { level: 1, xp: 0, points: 0, attributes: startAttributes() };
  }
}
