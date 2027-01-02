// Kostlivec strážce — pomalý nemrtvý s obouručním mečem: jeho animace, meč a čísla chování.
// V klidu nosí meč na zádech, při varování ho vytáhne a drží oběma rukama. Má dva údery shora: dlouho se napřahuje, samotný švih je rychlý.
import { ASSET_DIRS } from '../assetPaths.js';
import { moveRubble, startRubble } from './boneRubble.js';
import { SPELL_LOOKS } from '../../../effects/spellLooks.js';
import { createGoblinRig, goblinLength } from './goblinRig.js';
import { UNDEAD_BASE, UNDEAD_MODEL_HEIGHT, UNDEAD_STILL, holdGreatsword } from './undeadRig.js';

const HEIGHT = 1.85;
const ATTACKS = [
  { clip: 'chop', from: 0.15, raised: 0.9, strike: 1.09, windup: 1.1, swing: 0.13, recover: 0.7, lift: 0.22, squat: 0.17, straighten: -0.4, arc: 50, damage: 1.4, impact: 1, cut: { from: 2.5, to: -0.5, tilt: 0.6, arms: { fwd: 0.57, up: -0.65, side: -0.5 } } },
  { clip: 'slam', from: 0.3, raised: 1.15, strike: 1.66, windup: 1.35, swing: 0.15, recover: 0.85, lift: 0.25, squat: 0.17, straighten: 0.45, arc: 50, damage: 1.6, impact: 1.2, cut: { from: 2.6, to: -0.5, tilt: -0.38, arms: { fwd: 0.66, up: -0.68, side: -0.3 } } },
];

const RIG = createGoblinRig({
  kind: 'skeleton_warrior',
  height: HEIGHT,
  modelHeight: UNDEAD_MODEL_HEIGHT,
  clips: {
    walk: 'Walking',
    stand: 'Idle_02',
    look: 'Alert',
    shout: 'Sword_Shout',
    hit: 'Face_Punch_Reaction',
    dead: 'dying_backwards',
    chop: 'Attack',
    slam: 'Heavy_Hammer_Swing',
  },
  walkCycle: 1.72,
  shout: { from: 1.3, to: 5.3, amount: 0.3 },
  hit: { from: 0.38, seconds: 1.1, rise: 0.06, amount: 0.2 },
  attacks: ATTACKS,
  idleActions: [],
  still: UNDEAD_STILL,
  legs: { front: 'right' },
  eyeGlow: SPELL_LOOKS.graveFire,
  crumble: { after: 0.3, start: startRubble, move: moveRubble },
  prop: {
    name: 'greatsword',
    length: 1.45,
    fist: [1.1, 1.3, 0.8],
    hold: holdGreatsword,
    drops: true,
    stow: true,
    drawAt: 0.15,
    twoHanded: true,
    draw: { reach: 0.6, settle: 0.8 },
    mounts: {
      back: { on: 'spine', from: 'spine', at: { side: 0.09, up: 0.1, fwd: -0.1 }, axis: { up: -1, side: -0.45, fwd: -0.08 }, roll: 'side', gripAt: 0.69 },
      ground: { on: 'body', from: 'body', at: { side: 0.5, fwd: 0.05, up: 0.025 }, axis: { fwd: 1, side: 0.2 }, roll: 'side', gripAt: 0.6 },
    },
  },
});

export const SKELETON_WARRIOR = {
  ...UNDEAD_BASE,
  label: 'Kostlivec strážce',
  model: `${ASSET_DIRS.creatures}skeleton_warrior/skeleton_warrior.glb`,
  held: { greatsword: `${ASSET_DIRS.props}undead/undead_greatsword.glb` },
  rig: RIG,
  knockdown: null,
  poiseSeconds: 16,
  sounds: {
    alert: 'boneRattle',
    fall: 'boneRattle',
  },
  length: goblinLength(HEIGHT, 0.363, UNDEAD_MODEL_HEIGHT),
  walkSpeed: 1.1,
  chaseBoost: 1.9,
  turnRate: 4,
  aggroRange: 9,
  loseRange: 14,
  leashRadius: 20,
  chargeRange: 3,
  alertSeconds: [2.8, 3.4],
  damageType: 'slashing',
  biteRange: 1.9,
  meleeAttacks: ATTACKS,
  biteArc: ATTACKS[0].arc,
  biteWindup: ATTACKS[0].windup,
  biteCooldown: 1.9,
  biteRecover: ATTACKS[0].recover,
  loot: { iron_bar: { chance: 0.35 }, leather: { chance: 0.25 }, gold: { count: [4, 12], chance: 0.8 }, carved_bone: { chance: 0.3 } },
  bestiary: {
    summary: 'Kostra v kusech staré zbroje. Obouruční meč nosí na zádech, dokud nemá do koho tnout.',
    habitat: 'Hrobky a krypty pod ruinami.',
    notes: 'Seká shora. Když se napřahuje, rozžhaví se mu oči, pak meč dopadne rychle a bolí jako máloco. Po ráně chvíli stojí skloněný, to je chvíle na protiútok. K zemi ho nic nesrazí a zarazit se nechá jen málokdy, tak raději uhni. Kyj mu láme kosti, zato bodnutí a šípy mu projdou mezi žebry. Chlad necítí.',
  },
  tiers: {
    adult: {
      label: 'Nemrtvý',
      scale: 1,
      tint: [1, 1, 1],
      health: 620,
      xp: 42,
      bite: 145,
      attack: 20,
      defense: 13,
      speed: 1,
      aggroRange: 9,
    },
  },
};
