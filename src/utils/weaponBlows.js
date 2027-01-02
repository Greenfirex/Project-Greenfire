// Rána zbraně (bez zbraně pěsti) — dosah, úhel nebo přímka, prodleva, poškození a kolik z něj dostanou další zasažení.
// Pohyb a účinky patří zbrani; sílu a rychlost útoků přidává naučená dovednost.
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { skillStage } from '../data/catalogs/skills.js';

const ONE_TARGET = [1];

function amount(value, fallback) {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function linksBlows(source, level) {
  return level > 0 || !source.skill;
}

export function weaponShares(weapon) {
  const source = weapon || PLAYER_BASE.punch;
  const all = [source.primary.shares || ONE_TARGET, ...Object.values(source.swings || {}).map((swing) => swing.shares || ONE_TARGET)];
  return all.reduce((widest, shares) => (shares.length > widest.length ? shares : widest));
}

export function weaponBlow(weapon, reload = 1, level = 0, speed = 0) {
  const source = weapon || PLAYER_BASE.punch;
  const data = source.primary;
  const pace = 1 + amount(speed, 0) / 100;
  const { range = 0, bowCharge } = skillStage(source.skill, level);
  const blow = {
    anim: data.anim || null,
    damage: source.damage,
    reach: amount(data.reach, 0) + range,
    arc: amount(data.arc, 0),
    lane: amount(data.lane, 0),
    shares: data.shares || ONE_TARGET,
    cooldown: amount(data.cooldown, 0) * amount(reload, 1) / pace + (data.pause?.[level] ?? 0),
    cost: amount(data.cost, amount(PLAYER_BASE.stamina.attackCost, 0)),
    armorBypass: source.armorBypass || 0,
    keen: source.keen?.chance || 0,
    execute: source.execute || null,
    stun: source.stun || null,
    bleed: source.bleed || null,
    pace,
  };
  if (data.combos) {
    blow.anim = data.combos[level] ?? data.combos[0];
    if (Array.isArray(blow.anim[0])) {
      blow.variants = blow.anim;
      blow.anim = blow.variants.map((step) => step[0]);
    }
  }
  blow.linked = Array.isArray(blow.anim) && blow.anim.length > 1 && linksBlows(source, level);
  if (blow.linked && source.finisher) blow.finisher = source.finisher;
  if (bowCharge) blow.bowCharge = bowCharge;
  return blow;
}
