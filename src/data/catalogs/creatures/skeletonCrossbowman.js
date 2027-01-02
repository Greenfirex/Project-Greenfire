// Kostlivec střelec — nemrtvý s kuší: jeho animace, kuše a čísla chování.
// Dlouho míří od ramene, jeho šipka ale letí rychle a silně zraňuje; po každé ráně kuši znovu nabije. Zblízka nebije, střílí na jakoukoli dálku a neustupuje.
import { ASSET_DIRS } from '../assetPaths.js';
import { moveSplit, startSplit } from './bodySplit.js';
import { createGoblinRig, goblinKnockdown, goblinLength } from './goblinRig.js';
import { UNDEAD_BASE, UNDEAD_MODEL_HEIGHT, UNDEAD_STILL, gripCrossbow, holdCrossbow } from './undeadRig.js';

const HEIGHT = 1.78;
const STAND_UP = { linger: { at: 1.2, span: 0.4 } };
const AIM_SECONDS = 1.3;
const SHOT_RECOVER = 0.9;

const RIG = createGoblinRig({
  kind: 'skeleton_crossbowman',
  height: HEIGHT,
  modelHeight: UNDEAD_MODEL_HEIGHT,
  clips: {
    walk: 'Walking',
    stand: 'Idle_02',
    look: 'Alert',
    shout: 'Alert',
    standUp: 'Stand_Up9',
    hit: 'Face_Punch_Reaction',
    knock: 'Knock_Down',
    dead: 'dying_backwards',
  },
  walkCycle: 1.55,
  shout: { from: 0, to: 4 },
  hit: { from: 0.38, seconds: 1.1, rise: 0.06, amount: 0.6 },
  standUp: STAND_UP,
  idleActions: [],
  still: UNDEAD_STILL,
  legs: { front: 'left' },
  crumble: { after: 0.12, start: startSplit, move: moveSplit },
  prop: {
    name: 'crossbow',
    length: 0.8,
    fist: [0.7, 0.9, 0.5],
    hold: holdCrossbow,
    grip: gripCrossbow,
    aims: true,
    loads: true,
    drops: true,
    pickup: { at: 1.17, reach: 0.4, lift: 0.7 },
    muzzleAt: 1,
    mounts: {
      ground: { on: 'body', from: 'body', at: { side: 0.235, fwd: -0.265, up: 0.03 }, axis: { fwd: 1, side: 0.5 }, roll: 'up', gripAt: 0.66 },
    },
  },
});

export const SKELETON_CROSSBOWMAN = {
  ...UNDEAD_BASE,
  label: 'Kostlivec střelec',
  model: `${ASSET_DIRS.creatures}skeleton_crossbowman/skeleton_crossbowman.glb`,
  held: { crossbow: `${ASSET_DIRS.props}undead/undead_crossbow.glb` },
  rig: RIG,
  knockdown: goblinKnockdown(STAND_UP),
  sounds: {
    alert: 'boneRattle',
    shotHit: 'goblinHuntressDartHit',
    knock: 'boneRattle',
    death: 'boneRattle',
  },
  length: goblinLength(HEIGHT, 0.355, UNDEAD_MODEL_HEIGHT),
  walkSpeed: 1.2,
  chaseBoost: 1.5,
  turnRate: 5,
  aggroRange: 12,
  loseRange: 15,
  leashRadius: 14,
  chargeRange: 2.5,
  alertSeconds: [1.6, 2.2],
  damageType: 'piercing',
  biteRange: 0,
  ranged: {
    projectile: 'bolt',
    range: 13,
    minRange: 0,
    holdShare: 0.85,
    windup: AIM_SECONDS,
    recover: SHOT_RECOVER,
    cooldown: 4,
    speed: 19,
    spread: 0.02,
    heightLimit: 3,
    damage: 105,
    damageType: 'piercing',
  },
  loot: { arrow: { count: [2, 5], chance: 0.6 }, twine: { chance: 0.4 }, leather: { chance: 0.25 }, gold: { count: [3, 9], chance: 0.7 }, carved_bone: { chance: 0.3 } },
  bestiary: {
    summary: 'Kostra v kápi, která nezapomněla mířit. Kuši drží stejně pevně jako zaživa.',
    habitat: 'Hrobky a krypty pod ruinami.',
    notes: 'Míří dlouho, ale šipka z kuše letí rychleji než goblinská a dává větší ránu. Uhni ve chvíli, kdy vystřelí; pak dlouho natahuje tětivu a vkládá novou šipku. Nikdy neustoupí a zblízka se nebrání, vystřelí ale i na krok. Kyj mu láme kosti, bodnutí a šípy mu projdou mezi žebry. Chlad necítí.',
  },
  tiers: {
    adult: {
      label: 'Nemrtvý',
      scale: 1,
      tint: [1, 1, 1],
      health: 380,
      xp: 34,
      attack: 18,
      defense: 10,
      speed: 1,
      aggroRange: 12,
    },
  },
};
