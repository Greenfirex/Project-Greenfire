// Goblin válečník — shrbený goblin s kopím: jeho animace, kopí a čísla chování.
// Bodá, švihá kopím oběma rukama a skáče s bodnutím do země (střídá náhodně). Odvážnější než goblinka: neustupuje, varuje krátce a pronásleduje daleko od domova (dá se odlákat od tlupy).
import { ASSET_DIRS } from '../assetPaths.js';
import { GOBLIN_BASE, createGoblinRig, goblinLength } from './goblinRig.js';

const HEIGHT = 1.1;
const ATTACKS = [
  { clip: 'thrust', from: 0.2, strike: 0.85, to: 1.2, windup: 0.6, recover: 0.5, spear: 'level', arc: 60, lunge: 0.45 },
  { clip: 'spin', from: 0.2, strike: 0.9, to: 1.35, windup: 0.65, recover: 0.5, spear: 'hands', arc: 150, lunge: 0.2 },
  { clip: 'jump', from: 1.35, strike: 2.58, to: 3.6, windup: 1.05, recover: 0.8, spear: 'stab', lunge: 1.1, lungeSeconds: 0.5, damage: 1.4 },
];

const RIG = createGoblinRig({
  kind: 'goblin_warrior',
  height: HEIGHT,
  clips: {
    walk: 'Spear_Walk',
    run: 'Running',
    stand: 'Idle_02',
    fidget: 'Idle_03',
    look: 'Alert',
    shout: 'Sword_Shout',
    sit: 'Goblin_SIT',
    standUp: 'Stand_Up9',
    hit: 'Face_Punch_Reaction',
    knock: 'Knock_Down',
    dead: 'dying_backwards',
    sleep: 'sleep',
    thrust: 'Thrust_Slash',
    spin: 'Axe_Spin_Attack',
    jump: 'Basic_Jump',
  },
  walkCycle: 1.03,
  runCycle: 1.35,
  shout: { from: 1.3, to: 3.3 },
  hit: { from: 0.38, seconds: 1.1, rise: 0.06, amount: 0.6 },
  attacks: ATTACKS,
  sleepClip: true,
  sleepRaise: -0.33,
  sleepRaiseRamp: [1, 3.5],
  groundAfter: 2,
  idleActions: [
    { kind: 'sit', upTo: 0.12, seconds: [14, 26] },
    { kind: 'look', upTo: 0.35 },
    { kind: 'fidget', upTo: 0.55, seconds: [4.3, 4.3] },
  ],
  prop: {
    name: 'spear',
    length: 1.2,
    gripAt: 0.72,
    stow: false,
    mounts: {
      ground: { on: 'body', from: 'body', at: { side: 0.32, fwd: 0.12, up: -0.04 }, axis: { up: 1, fwd: 0.12 }, roll: 'side', gripAt: 1 },
    },
  },
});

export const GOBLIN_WARRIOR = {
  ...GOBLIN_BASE,
  label: 'Goblin válečník',
  model: `${ASSET_DIRS.creatures}goblin_warrior/goblin_warrior.glb`,
  held: { spear: `${ASSET_DIRS.props}spear/spear.glb`, snack: `${ASSET_DIRS.plants}coconut.glb` },
  rig: RIG,
  sounds: {},
  length: goblinLength(HEIGHT, 0.54),
  walkSpeed: 1.4,
  chaseBoost: 1.8,
  turnRate: 7,
  aggroRange: 9,
  loseRange: 14,
  leashRadius: 30,
  chargeRange: 3,
  alertSeconds: [1.6, 2],
  damageType: 'piercing',
  biteRange: 1.4,
  meleeAttacks: ATTACKS,
  biteArc: ATTACKS[0].arc,
  biteLunge: ATTACKS[0].lunge,
  biteWindup: ATTACKS[0].windup,
  biteCooldown: 1.3,
  biteRecover: ATTACKS[0].recover,
  bestiary: {
    summary: 'Shrbený goblin s kopím, odvážnější a vytrvalejší než ostatní z tlupy.',
    habitat: 'Goblinské kempy v džungli a jejich okolí.',
    notes: 'Bodá, švihá kopím a umí přiskočit s ranou do země; útočí z dálky, na jakou dosáhne, a před ranou se zřetelně napřáhne. Pronásleduje daleko od tábora, takže se dá odlákat od ostatních a porazit o samotě. Silná rána ho srazí k zemi.',
  },
  tiers: {
    adult: {
      label: 'Dospělý',
      scale: 1,
      tint: [1, 1, 1],
      health: 50,
      xp: 25,
      bite: [4, 7],
      attack: 15,
      defense: 11,
      speed: 1,
      aggroRange: 9,
    },
  },
};
