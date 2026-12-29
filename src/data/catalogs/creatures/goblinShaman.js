// Goblin šaman — pomalý goblin s holí, který z dálky sesílá ohnivé šípy a zblízka máchne holí.
// Ze země vstává pomaleji než ostatní (delší animace) a když hráče ztratí, otočí se čtyřikrát o čtvrt kola (celý kruh) a pak to vzdá.
// Průběžně si drží Magickou zbroj: v boji ji obnoví krátce po zhasnutí, mimo boj s dlouhou pauzou.
import { ASSET_DIRS } from '../assetPaths.js';
import { GOBLIN_BASE, createGoblinRig, goblinKnockdown, goblinLength } from './goblinRig.js';

const HEIGHT = 1.3;
const MODEL_HEIGHT = 1.9;
const STAND_UP = { length: 4, fromSit: 1.5, rate: 1, wakeRate: 1.1 };
const LOOK = { seconds: 2.8, times: 4, settle: 0.4 };
const CAST = { clip: 'cast', from: 0.05, strike: 0.6, to: 1.7, windup: 0.6, recover: 0.75 };
const WARD = { spell: 'magic_armor', windup: 1.7, recover: 0.9, fightPause: 6, calmPause: 15 };
const SWIPE = { clip: 'cast', from: 0.3, strike: 0.72, to: 1.35, windup: 0.28, recover: 0.3, arc: 120, lunge: 0.2 };

const RIG = createGoblinRig({
  kind: 'goblin_shaman',
  height: HEIGHT,
  modelHeight: MODEL_HEIGHT,
  face: { fwd: 0.09, up: -0.01 },
  clips: {
    walk: 'Walking',
    run: 'Running',
    stand: 'Idle_13',
    fidget: 'Idle_8',
    look: 'Alert_Quick_Turn_Right',
    shout: 'Charged_Spell_Cast',
    sit: 'Goblin_SIT',
    standUp: 'Stand_Up3',
    hit: 'Hit_Reaction',
    knock: 'Knock_Down',
    dead: 'dying_backwards',
    sleep: 'Sleep_Normally',
    cast: 'mage_soell_cast_4',
  },
  walkCycle: 1.5,
  runCycle: 1.61,
  standUp: STAND_UP,
  lookSpin: true,
  shout: { from: 0, to: 2.67 },
  hit: { from: 0.1, seconds: 1, rise: 0.06 },
  attacks: [SWIPE],
  cast: CAST,
  sleepRaise: 0.04,
  idleActions: [
    { kind: 'sit', upTo: 0.05, seconds: [14, 26] },
    { kind: 'look', upTo: 0.35 },
    { kind: 'fidget', upTo: 0.65, seconds: [6, 10] },
  ],
  prop: {
    name: 'staff',
    length: 0.8,
    gripAt: 0.5,
    muzzleAt: 0.82,
    flame: true,
    stow: false,
    mounts: {
      ground: { on: 'body', from: 'body', at: { side: 0.4, up: 0.03 }, axis: { fwd: 1 }, roll: 'side', gripAt: 0.5 },
    },
  },
});

export const GOBLIN_SHAMAN = {
  ...GOBLIN_BASE,
  label: 'Goblin šaman',
  model: `${ASSET_DIRS.creatures}goblin_shaman/goblin_shaman.glb`,
  held: { staff: `${ASSET_DIRS.props}goblin_staff/goblin_staff.glb`, snack: `${ASSET_DIRS.plants}coconut.glb` },
  rig: RIG,
  knockdown: goblinKnockdown(STAND_UP),
  confusedSeconds: LOOK.seconds * LOOK.times + LOOK.settle,
  sounds: {
    alert: 'goblinShamanAlert',
    wake: 'goblinShamanWake',
    charge: 'goblinShamanCharge',
    bite: 'goblinShamanStrike',
    shoot: 'goblinShamanShoot',
    launch: 'goblinShamanLaunch',
    shotHit: 'goblinShamanFireHit',
    hit: 'goblinShamanHit',
    knock: 'goblinShamanKnock',
    death: 'goblinShamanDeath',
    idle: 'goblinShamanIdle',
    search: 'goblinShamanSearch',
    giveUp: 'goblinShamanGiveup',
    snore: 'goblinShamanSnore',
    eat: 'goblinShamanEat',
    fall: 'goblinBodyfall',
    wardCast: 'goblinShamanWardCast',
  },
  idleCallSeconds: [9, 20],
  length: goblinLength(HEIGHT, 0.712, MODEL_HEIGHT),
  walkSpeed: 1.2,
  chaseBoost: 1.4,
  turnRate: 5,
  aggroRange: 10,
  loseRange: 12,
  leashRadius: 12,
  chargeRange: 2,
  alertSeconds: [2.7, 3.2],
  damageType: 'blunt',
  resistances: { ...GOBLIN_BASE.resistances, fire: 50 },
  biteRange: 1.2,
  biteArc: SWIPE.arc,
  biteLunge: SWIPE.lunge,
  biteWindup: SWIPE.windup,
  biteCooldown: 1.8,
  biteRecover: SWIPE.recover,
  ranged: {
    projectile: 'fireBolt',
    closeShare: 0.35,
    range: 10,
    minRange: 2.4,
    keepAway: 4,
    holdShare: 0.85,
    windup: CAST.windup,
    recover: CAST.recover,
    cooldown: 3,
    speed: 14,
    spread: 0.03,
    heightLimit: 3,
    damage: 65,
    damageType: 'fire',
  },
  ward: WARD,
  loot: { herb: { count: [1, 3] }, herb_paste: { chance: 0.4 }, coconut_bowl: { chance: 0.3 }, scroll_magic_armor: { chance: 0.25 }, scroll_fire_arrow: { chance: 0.35 }, scroll_ice_arrow: { chance: 0.15 }, scroll_chain_lightning: { chance: 0.15 }, gold: { count: [3, 8] }, goblin_trinket: { chance: 0.5 }, carved_bone: { chance: 0.3 }, healing_potion_small: { chance: 0.1 } },
  bestiary: {
    summary: 'Starý goblin s holí ozdobenou lebkou a peřím. Není hbitý, ale umí vyvolat oheň.',
    habitat: 'Goblinské kempy v džungli a jejich okolí.',
    notes: 'Z dálky sesílá rychlé ohnivé šípy; letí tam, kde hráč stál při výstřelu, takže se jim dá uhnout. Zblízka máchne holí, ale občas vystřelí i zblízka. Je pomalý a po sražení se dlouho zvedá ze země, to je chvíle na útok. Obaluje se Magickou zbrojí z kroužících světélek, která tlumí rány. Když zhasne, chvíli trvá, než ji obnoví, a kritická rána ho při vyvolávání zastaví. Na oheň je zvyklý, chlad ale nesnáší.',
  },
  tiers: {
    adult: {
      label: 'Dospělý',
      scale: 1,
      tint: [1, 1, 1],
      health: 320,
      xp: 32,
      bite: 30,
      attack: 15,
      defense: 8,
      speed: 1,
      aggroRange: 10,
    },
  },
};
