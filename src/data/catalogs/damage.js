// Typy poškození a odolností — jediné místo, které zná jejich klíče, názvy a skupiny.
// Výchozí odolnost je nula; strop (MAX_RESISTANCE) a odečtení zbroje platí stejně pro hráče i tvory.
// Záporná odolnost je slabina: rána se zvětší, nejvýš na dvojnásobek (MIN_RESISTANCE).
// Zbroj nesmí ránu spolknout celou: vždy projde aspoň ARMOR_FLOOR (podíl) z toho, co zbylo po odolnosti.
const MAX_RESISTANCE = 75;
const MIN_RESISTANCE = -100;
export const ARMOR_FLOOR = 0.15;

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
    group: 'magic',
    description: `Snižuje ohnivé poškození. Strop je ${MAX_RESISTANCE} %.`,
  },
  ice: {
    label: 'Led',
    short: 'Led',
    group: 'magic',
    description: `Snižuje ledové poškození. Strop je ${MAX_RESISTANCE} %.`,
  },
  lightning: {
    label: 'Blesk',
    short: 'Blesk',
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
  const flat = type && type.group === 'physical' && Number.isFinite(armor) && armor > 0 ? armor : 0;
  const floor = afterResist * ARMOR_FLOOR;
  const floored = flat > 0 && afterResist - flat < floor;
  const dealt = Math.max(1, Math.round(floored ? floor : afterResist - flat));
  return { damage, resistance, afterResist, armor: flat, floored, dealt, damageType };
}
