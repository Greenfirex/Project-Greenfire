// Lich — nemrtvý čaroděj v roztrhaném rouchu, silný soupeř na konec hrobky. Kouzlí z holých rukou, ve kterých mu plane mrazivé světlo; jeho ledový šíp hráče zpomalí.
// Pohyby kouzel má od gobliního šamana; při varování si vyvolá Magickou zbroj a v boji ji obnovuje.
import { ASSET_DIRS } from '../assetPaths.js';
import { SPELL_LOOKS } from '../../../effects/spellLooks.js';
import { createGoblinRig, goblinLength } from './goblinRig.js';
import { UNDEAD_BASE, UNDEAD_MODEL_HEIGHT, UNDEAD_STILL } from './undeadRig.js';

const HEIGHT = 1.95;
const FROST = 'ice';
const LOOK = { seconds: 2.8, times: 4, settle: 0.4 };
const CAST = { clip: 'cast', from: 0.16, strike: 0.64, to: 0.88, amount: 0.68, windup: 0.75, recover: 0.75 };
const WARD = { spell: 'magic_armor', windup: 1.7, recover: 0.9, fightPause: 9, calmPause: 20 };
const GRAVE = {
  label: 'Ledový hrob', radius: 1.4, damage: 80, damageType: FROST, freeze: 1.5, cooldown: 12,
  clip: 'shout', from: 0.12, strike: 1.05, to: 1.65, amount: 0.82, windup: 1.5, recover: 0.65,
};
const SWIPE = { clip: 'cast', from: 0.3, strike: 0.6, to: 1.35, windup: 0.45, recover: 0.45, arc: 120, lunge: 0.3 };

const RIG = createGoblinRig({
  kind: 'lich',
  height: HEIGHT,
  modelHeight: UNDEAD_MODEL_HEIGHT,
  clips: {
    walk: 'Walking',
    stand: 'Idle_13',
    look: 'Alert_Quick_Turn_Right',
    shout: 'Charged_Spell_Cast',
    hit: 'Hit_Reaction',
    dead: 'dying_backwards',
    cast: 'mage_soell_cast_4',
  },
  walkCycle: 1.65,
  lookSpin: true,
  shout: { from: 0, to: 2.67, amount: 0.68 },
  hit: { from: 0.1, seconds: 1, rise: 0.06, amount: 0.6 },
  attacks: [SWIPE],
  cast: CAST,
  handFlame: SPELL_LOOKS[FROST],
  idleActions: [],
  still: { ...UNDEAD_STILL, rate: 0.3, stance: { time: 8.2, weight: 0.84 } },
  legs: { front: 'left' },
});

export const LICH = {
  ...UNDEAD_BASE,
  label: 'Lich',
  model: `${ASSET_DIRS.creatures}lich/lich.glb`,
  rig: RIG,
  knockdown: null,
  confusedSeconds: LOOK.seconds * LOOK.times + LOOK.settle,
  sounds: {
    alert: 'boneRattle',
    launch: 'fireThrow',
    shotHit: 'magicArmorHit',
    graveCast: 'magicLightUp',
    death: 'boneRattle',
  },
  length: goblinLength(HEIGHT, 0.35, UNDEAD_MODEL_HEIGHT),
  walkSpeed: 1,
  chaseBoost: 1.5,
  turnRate: 5,
  aggroRange: 12,
  loseRange: 18,
  leashRadius: 14,
  chargeRange: 2,
  alertSeconds: [2.7, 3],
  damageType: 'slashing',
  resistances: { ...UNDEAD_BASE.resistances, fire: 50 },
  biteRange: 1.3,
  biteArc: SWIPE.arc,
  biteLunge: SWIPE.lunge,
  biteWindup: SWIPE.windup,
  biteCooldown: 1.6,
  biteRecover: SWIPE.recover,
  ranged: {
    projectile: 'fireBolt',
    look: FROST,
    closeShare: 0.4,
    range: 13,
    minRange: 2.4,
    holdShare: 0.85,
    windup: CAST.windup,
    recover: CAST.recover,
    cooldown: 2.2,
    speed: 15,
    spread: 0.02,
    heightLimit: 3,
    damage: 125,
    damageType: FROST,
    chill: { seconds: 3 },
  },
  ward: WARD,
  grave: GRAVE,
  loot: { gold: { count: [30, 60] }, scroll_fire_arrow: { chance: 0.6 }, scroll_chain_lightning: { chance: 0.5 }, scroll_magic_armor: { chance: 0.4 }, carved_bone: { chance: 0.6 } },
  bestiary: {
    summary: 'Čaroděj, který odmítl zemřít. Z roucha zbyly cáry, v holých rukou mu plane mrazivé světlo.',
    habitat: 'Nejhlubší části hrobek.',
    notes: 'Vrhá mrazivé šípy, které tě zpomalí, a zblízka sekne kostěnou rukou. Jakmile se ti pod nohama rozzáří modré runy, opusť kruh. Ze země vyrazí ledové hroty a přimrazí tě na místě. Boj začíná Magickou zbrojí. Zkus ho při jejím vyvolávání přerušit, nebo počkej, až zhasne. K zemi ho nic nesrazí. Oheň a chlad mu skoro nevadí, kyj a blesk ano.',
  },
  tiers: {
    adult: {
      label: 'Prastarý',
      scale: 1,
      tint: [1, 1, 1],
      health: 1300,
      xp: 130,
      bite: 95,
      attack: 24,
      defense: 14,
      speed: 1,
      aggroRange: 12,
    },
  },
};
