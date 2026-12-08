// Rána zbraně (bez zbraně pěsti) a technika na pravé tlačítko — dosah, úhel výseče, prodleva, cena v energii a poškození.
// Pohyb techniky (dosah, úhel, animace) patří zbrani; sílu a cenu dává naučená dovednost. Bez ní technika není.
import { PLAYER_BASE } from '../data/catalogs/player.js';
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

export function weaponBlows(weapon, technique = null) {
  const source = weapon || PLAYER_BASE.punch || {};
  const [low, high] = normalizeRange(source.damage);
  const attackCost = amount((PLAYER_BASE.stamina || {}).attackCost, 0);
  const primary = blowOf(source.primary, [low, high], attackCost, null);
  if (!technique) return { primary, secondary: null };
  const scale = amount(technique.damage, 1);
  const strong = [Math.round(low * scale), Math.round(high * scale)];
  return { primary, secondary: { ...blowOf(source.secondary, strong, amount(technique.cost, 0), primary), label: technique.label } };
}
