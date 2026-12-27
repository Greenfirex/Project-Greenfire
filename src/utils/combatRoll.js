// Po kontaktu rozhoduje rozdíl útoku a obrany o síle zásahu hráče i tvora.
// Pravidla pro náhled v okně postavy a pro skutečný zásah jsou stejná.

export const CRIT_MULTIPLIER = 1.5;
export const GRAZE_MULTIPLIER = 0.5;

export function scaleDamage(value, scale) {
  return Math.round(value * scale);
}

export function strikeChances(attack, defense, keen = 0) {
  const difference = attack - defense;
  const graze = Math.min(40, Math.max(5, 20 - 2 * difference)) / 100;
  const crit = Math.min(20, Math.max(0, 5 + 1.5 * difference)) / 100 + keen;
  return { graze, normal: 1 - graze - crit, crit };
}

export function rollQuality(attack, defense, keen = 0) {
  const { graze, crit } = strikeChances(attack, defense, keen);
  const roll = Math.random();
  if (roll < graze) return 'graze';
  return roll < graze + crit ? 'crit' : 'normal';
}

export function qualityMultiplier(quality) {
  if (quality === 'graze') return GRAZE_MULTIPLIER;
  return quality === 'crit' ? CRIT_MULTIPLIER : 1;
}
