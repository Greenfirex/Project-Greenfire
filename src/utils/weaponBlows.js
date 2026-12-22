// Rána zbraně (bez zbraně pěsti) a technika na pravé tlačítko — dosah, úhel výseče, prodleva, cena v energii a poškození.
// Pohyb techniky (dosah, úhel, animace) patří zbrani; sílu, cenu a rychlost útoků dává naučená dovednost. Bez ní technika není.
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { skillStage } from '../data/catalogs/skills.js';
import { normalizeRange } from './combatRoll.js';

function amount(value, fallback) {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function blowOf(data, damage, cost, base) {
  const source = data || {};
  return {
    anim: source.anim || (base ? base.anim : null),
    damage,
    reach: amount(source.reach, base ? base.reach : 0),
    arc: amount(source.arc, base ? base.arc : 0),
    cooldown: amount(source.cooldown, base ? base.cooldown : 0),
    cost,
  };
}

export function weaponBlows(weapon, technique = null, reload = 1, level = 0, speed = 0) {
  const source = weapon || PLAYER_BASE.punch || {};
  const [low, high] = normalizeRange(source.damage);
  const attackCost = amount((PLAYER_BASE.stamina || {}).attackCost, 0);
  const primary = blowOf(source.primary, [low, high], amount(source.primary?.cost, attackCost), null);
  primary.armorBypass = source.armorBypass || 0;
  if (level === 0 && source.primary?.noviceSwings) {
    primary.anim = 'noviceSwing';
    primary.noviceSwings = source.primary.noviceSwings;
  } else if (source.primary?.combos) {
    primary.anim = source.primary.combos[level] ?? source.primary.combos[0];
    if (Array.isArray(primary.anim[0])) {
      primary.variants = primary.anim;
      primary.anim = primary.variants.map((step) => step[0]);
    }
    if (source.finisher && level > 0) {
      primary.anim = [...primary.anim.slice(0, -1), source.finisher.anim];
      primary.finisher = source.finisher;
    }
  }
  const pace = 1 + amount(speed, 0) / 100;
  const { range = 0, bowCharge } = skillStage(source.skill, level);
  if (bowCharge) primary.bowCharge = bowCharge;
  const timed = (blow) => ({ ...blow, reach: blow.reach + range, pace, cooldown: blow.cooldown * amount(reload, 1) / pace });
  if (!source.secondary || !technique) return { primary: timed(primary), secondary: null };
  const scale = amount(technique.damage, 1);
  const strong = [Math.round(low * scale), Math.round(high * scale)];
  const secondary = blowOf(source.secondary, strong, amount(technique.cost, 0), primary);
  return { primary: timed(primary), secondary: { ...timed(secondary), armorBypass: primary.armorBypass, label: technique.label } };
}
