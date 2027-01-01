// Druhy zbraní: společné vlastnosti všech šavlí, seker, kyjů, kopí… — dovednost, dosah, série, koho rána zasáhne a zvláštní účinek.
// Číslo v `damage` patří vnitřnímu stupni zbraně (první, druhý…), hráč stupeň nevidí. Konkrétní zbraň v katalogu předmětů má jen druh, stupeň a vzhled.

const SABER_COMBOS = [
  ['saberWide', 'saberBack', 'saberDown'],
  ['saberSlant', 'saberRise', 'saberLunge'],
  ['saberRight', 'saberLeft', 'saberSweep', 'saberWhirl'],
];

const AXE_COMBOS = [
  ['axeChop', 'axeSide', 'axeWide'],
  ['axeHew', 'axeBack', 'axeSplit'],
  ['axeCleave', 'axeRise', 'axeHew', 'axeSplit'],
];

const CLUB_COMBOS = [
  ['clubHeavy', 'clubWide', 'clubBack'],
  ['clubRight', 'clubLeft', 'clubCrush'],
  ['clubOpen', 'clubSlant', 'clubRise', 'clubFinish'],
];

const SPEAR_COMBOS = [
  ['spearLow', 'spearHigh', 'spearStep'],
  ['spearDrive', 'spearJab', 'spearLunge'],
  ['spearJab', 'spearDrive', 'spearJab', 'spearLunge'],
];

const PICK_SLANT = [1, 0.4];
const PICK_SWEEP = [1, 0.4, 0.2];

const GREATSWORD = {
  label: 'obouruční meč',
  hands: 2, skill: 'twoHanded', damage: [120], attack: 1, damageType: 'slashing', hitSound: 'hitBlade',
  primary: { reach: 2.2, arc: 105, cooldown: 1.02, shares: [1, 0.55, 0.3], combos: [
    ['greatHew', 'greatChop'],
    ['greatCross', 'greatReturn', 'greatSplit'],
    ['greatSlash', 'greatSweep', 'greatRise', 'greatFinish'],
  ] },
  swingGuards: [[-14, 48, -0.24], [24, 25, -0.2], [41, 9, -0.24, -45]],
  swings: {
    greatHew: { side: 0.38, impact: 0.51, recover: 0.68,
      back: [73, 58, 0.23], hit: [0, -6, -0.09], end: [-66, -28, -0.29] },
    greatChop: { side: 0, impact: 0.56, recover: 0.74, knockdown: true,
      back: [0, 112, 0.48], hit: [0, -7, -0.08], end: [0, -34, -0.26] },
    greatCross: { side: 0.48, impact: 0.42, recover: 0.56, carry: [-65, -12, -0.24],
      back: [78, 42, 0.18], hit: [0, -5, -0.1], end: [-76, -21, -0.25] },
    greatReturn: { side: -0.67, impact: 0.38, recover: 0.52, carry: [48, 48, 0.12],
      back: [-92, -7, -0.19], hit: [0, 0, -0.14], end: [76, 19, -0.04] },
    greatSplit: { side: 0.19, impact: 0.48, recover: 0.67, knockdown: true,
      back: [34, 84, 0.34], hit: [0, -8, -0.08], end: [-21, -33, -0.3] },
    greatSlash: { side: 0.54, impact: 0.37, recover: 0.51, edgeRoll: -107, carry: [-71, -15, -0.21, -98],
      back: [87, 30, 0.1], hit: [0, -4, -0.12], end: [-81, -20, -0.23] },
    greatSweep: { side: -0.72, impact: 0.35, recover: 0.49, low: true, carry: [52, -13, -0.15, -74],
      back: [-80, -11, -0.18], hit: [0, -16, -0.14], end: [65, -9, -0.13] },
    greatRise: { side: 0.36, impact: 0.37, recover: 0.51, rising: true, edgeRoll: -58, carry: [-22, 72, 0.3, -18],
      back: [60, -21, -0.14], hit: [0, -7, -0.09], end: [-53, 49, 0.24] },
    greatFinish: { side: 0, impact: 0.43, recover: 0.64,
      back: [0, 98, 0.36], hit: [0, -9, -0.1], end: [0, -34, -0.29] },
  },
};

export const WEAPON_TYPES = {
  saber: {
    label: 'šavle',
    skill: 'blade', damage: [50], attack: 1, damageType: 'slashing', hitSound: 'hitBlade',
    keen: { chance: 0.1 },
    primary: { reach: 1.8, arc: 80, cooldown: 0.85, shares: [1, 0.4, 0.2], combos: SABER_COMBOS },
    finisher: { label: 'Rozsek', critChance: 0.25 },
  },
  axe: {
    label: 'sekera',
    skill: 'blade', damage: [56, 72], attack: 1, damageType: 'slashing', hitSound: 'hitBlade',
    execute: { below: 1 / 3, bonus: 0.25 },
    primary: { reach: 1.7, arc: 70, cooldown: 1.0, shares: [1, 0.3], combos: AXE_COMBOS },
    finisher: { label: 'Rozštípnutí', damage: 1.25, executeBelow: 0.5 },
  },
  club: {
    label: 'kyj',
    skill: 'blade', damage: [46], attack: 1, damageType: 'blunt', hitSound: 'hitClub',
    stun: { chance: 0.15, seconds: 1.2 },
    primary: {
      reach: 1.7, arc: 70, cooldown: 1.0, shares: [1, 0.4], combos: CLUB_COMBOS,
    },
    finisher: { label: 'Drtivá rána', damage: 1.25, interrupt: true, stunChance: 0.5 },
  },
  spear: {
    label: 'kopí',
    skill: 'blade', damage: [55, 72], attack: 1, damageType: 'piercing', hitSound: 'hitSpear',
    bleed: { chance: 0.25, share: 0.1, seconds: 5 },
    primary: { reach: 2.4, lane: 0.3, cooldown: 1.1, combos: SPEAR_COMBOS },
    finisher: { label: 'Průbod', damage: 1.25, reach: 0.5, bleedChance: 0.5 },
  },
  pick: {
    label: 'krumpáč',
    hands: 2, skill: 'twoHanded', damage: [75, 95], attack: 1, damageType: 'piercing', hitSound: 'hitSpear',
    armorBypass: 0.3,
    primary: { reach: 2.15, arc: 80, cooldown: 1.45, combos: [
      [['wildChop', 'wildRight', 'wildLeft']],
      [['apprenticeRight', 'apprenticeLeft'], ['apprenticeChop', 'apprenticeReturn']],
      [['waistSweep', 'heavyDiagonal'], ['turningSweep', 'lowSweep'], ['heavyChop', 'risingBlow']],
    ] },
    swings: {
      wildChop: { side: 0, lift: 0.56, pitch: 149, drop: -48, impact: 0.62, recover: 0.8, overreach: 0.14 },
      wildRight: { shares: PICK_SLANT, side: 0.69, lift: 0.46, pitch: 79, drop: -38, impact: 0.56, recover: 0.73, overreach: 0.1 },
      wildLeft: { shares: PICK_SWEEP, side: -0.84, lift: 0.19, pitch: 31, drop: -23, impact: 0.52, recover: 0.76, overreach: 0.08 },
      apprenticeRight: { shares: PICK_SWEEP, side: 0.59, lift: 0.13, pitch: 29, drop: -12, impact: 0.46, recover: 0.55, link: -0.8 },
      apprenticeChop: { side: 0, lift: 0.38, pitch: 104, drop: -31, impact: 0.51, recover: 0.67 },
      apprenticeLeft: { shares: PICK_SWEEP, side: -0.56, lift: -0.15, pitch: -14, drop: 23, edgeRoll: 106, impact: 0.43, recover: 0.52, link: 0.9 },
      apprenticeReturn: { shares: PICK_SLANT, side: 0.5, lift: 0.29, pitch: 51, drop: -27, impact: 0.47, recover: 0.63 },
      waistSweep: { shares: PICK_SWEEP, side: 0.77, impact: 0.39, recover: 0.56, carry: [-68, 11, -0.07],
        back: [135, -5, -0.22], hit: [0, -4, -0.2], end: [-107, 3, -0.15] },
      turningSweep: { shares: PICK_SWEEP, side: 0.5, impact: 0.7, recover: 0.83, carry: [-46, 60, 0.23], spin: true,
        back: [62, 12, -0.08], hit: [0, 0, -0.08], end: [-84, 25, 0.09] },
      heavyChop: { side: 0, impact: 0.54, recover: 0.73, knockdown: true,
        back: [0, 134, 0.49], hit: [0, -8, -0.09], end: [0, -41, -0.32] },
      heavyDiagonal: { shares: PICK_SLANT, side: 0.57, impact: 0.42, recover: 0.57, carry: [-111, -21, -0.24],
        back: [92, 56, 0.29], hit: [0, -9, -0.1], end: [-89, -29, -0.28] },
      lowSweep: { shares: PICK_SWEEP, side: -0.7, impact: 0.43, recover: 0.59, carry: [75, -27, -0.3], low: true,
        back: [-116, -24, -0.28], hit: [0, -32, -0.37], end: [99, -22, -0.28] },
      risingBlow: { shares: PICK_SLANT, side: 0.31, impact: 0.46, recover: 0.68, knockdown: true, rising: true,
        back: [55, -34, -0.32], hit: [0, -12, -0.18], end: [-38, 61, 0.34] },
      mine: { side: 0, lift: 0.48, pitch: 133, drop: -40, impact: 0.6, contact: -32 },
    },
  },
  greatsword: GREATSWORD,
  rod: {
    label: 'prut',
    hands: 2, skill: 'blade', damage: [9], attack: 1, damageType: 'blunt', hitSound: 'hitClub',
    primary: { reach: 1.7, arc: 40, cooldown: 1.1, anim: 'thrust' },
  },
  bow: {
    label: 'luk',
    hands: 2, skill: 'bow', damage: [42], attack: 1, damageType: 'piercing', hitSound: 'hitArrow',
    primary: { reach: 14, arc: 4, cooldown: 1.7, anim: 'bowShot' },
  },
};

export function makeWeapon(type, tier = 1) {
  const { damage, ...shared } = WEAPON_TYPES[type];
  return { ...shared, type, tier, damage: damage[tier - 1] };
}
