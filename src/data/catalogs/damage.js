// Fyzické i magické odolnosti upraví zásah jako první. Zbroj pak tlumí jen fyzické rány.
// Záporná odolnost je slabina. Stejná pravidla platí pro hráče i tvory.
const MAX_RESISTANCE = 75;
const MIN_RESISTANCE = -100;
const ARMOR_HALF = 50;

export function armorReduction(armor) {
  return armor > 0 ? armor / (armor + ARMOR_HALF) : 0;
}

export const DAMAGE_TYPES = {
  blunt: {
    label: 'Tupé poškození',
    short: 'Tupé',
    group: 'physical',
    description: 'Snižuje tupé poškození, třeba z klacku nebo pěsti.',
  },
  slashing: {
    label: 'Sečné poškození',
    short: 'Sečné',
    group: 'physical',
    description: 'Snižuje sečné poškození, třeba z drápů a čepelí.',
  },
  piercing: {
    label: 'Bodné poškození',
    short: 'Bodné',
    group: 'physical',
    description: 'Snižuje bodné poškození, třeba z kousnutí a šípů.',
  },
  fire: {
    label: 'Oheň',
    short: 'Oheň',
    by: 'ohněm',
    group: 'magic',
    description: `Snižuje ohnivé poškození. Strop je ${MAX_RESISTANCE} %.`,
  },
  ice: {
    label: 'Led',
    short: 'Led',
    by: 'ledem',
    group: 'magic',
    description: `Snižuje ledové poškození. Strop je ${MAX_RESISTANCE} %.`,
  },
  lightning: {
    label: 'Blesk',
    short: 'Blesk',
    by: 'bleskem',
    group: 'magic',
    description: `Snižuje bleskové poškození. Strop je ${MAX_RESISTANCE} %.`,
  },
};

export const DAMAGE_TYPE_KEYS = Object.keys(DAMAGE_TYPES);

export const DAMAGE_GROUPS = [
  { key: 'physical', label: 'Fyzické' },
  { key: 'magic', label: 'Magické' },
].map((group) => ({
  ...group,
  types: DAMAGE_TYPE_KEYS.filter((key) => DAMAGE_TYPES[key].group === group.key),
}));

export function zeroResistances() {
  return Object.fromEntries(DAMAGE_TYPE_KEYS.map((key) => [key, 0]));
}

export function clampResistance(value) {
  return Number.isFinite(value) ? Math.max(MIN_RESISTANCE, Math.min(MAX_RESISTANCE, value)) : 0;
}

export function damageBreakdown(points, damageType, resistances, armor) {
  const damage = Number(points);
  if (!Number.isFinite(damage) || damage <= 0) return { damage: 0, resistance: 0, afterResist: 0, armor: 0, dealt: 0, damageType };
  const type = DAMAGE_TYPES[damageType] || null;
  const resistance = type && resistances ? clampResistance(resistances[damageType]) : 0;
  const afterResist = damage * (1 - resistance / 100);
  const effectiveArmor = type?.group === 'physical' && Number.isFinite(armor) ? Math.max(0, armor) : 0;
  const reduction = armorReduction(effectiveArmor);
  const afterArmor = afterResist * (1 - reduction);
  const dealt = Math.max(1, Math.round(afterArmor));
  return { damage, resistance, afterResist, armor: effectiveArmor, reduction, afterArmor, dealt, damageType };
}
