// Goblinka lovkyně — malá goblinka z džungle s foukačkou: její animace, foukačka a čísla chování.
// Foukačku nosí na zádech, v boji v ruce a ve spánku vedle sebe; pohyby skládá společný rig goblinů.
// Když se k ní hráč přiblíží, uskočí saltem dozadu (FLIP: časy v animaci, dosah, délka skoku a pauza mezi salty).
import { ASSET_DIRS } from '../assetPaths.js';
import { GOBLIN_BASE, createGoblinRig, goblinLength } from './goblinRig.js';

const HEIGHT = 1.2;
const MELEE = { windup: 0.45, recover: 0.55 };
const AIM_SECONDS = 1.1;
const SHOT_RECOVER = 0.8;
const FLIP = { from: 0.2, to: 1.95, seconds: 1.2, air: [0.62, 1.42], range: 2.5, distance: 2.6, cooldown: 9 };

const RIG = createGoblinRig({
  kind: 'goblin_huntress',
  height: HEIGHT,
  clips: {
    walk: 'Walking',
    run: 'Running',
    stand: 'Idle_6',
    fidget: 'Idle_4',
    look: 'Alert',
    shout: 'Shouting_Angrily',
    sit: 'Goblin_SIT',
    standUp: 'Stand_Up9',
    hit: 'Hit_Reaction_to_Waist',
    knock: 'Knock_Down',
    dead: 'dying_backwards',
    sleep: 'Sleep_Normally',
    flip: 'Backflip_inplace',
  },
  walkCycle: 1.44,
  runCycle: 1.55,
  shout: { from: 0.4, to: 3.2 },
  hit: { from: 0.15, seconds: 1, rise: 0.06 },
  melee: MELEE,
  flip: FLIP,
  sleepRaise: 0.14,
  idleActions: [
    { kind: 'sit', upTo: 0.05, seconds: [14, 26] },
    { kind: 'look', upTo: 0.4 },
    { kind: 'fidget', upTo: 0.7, seconds: [5, 9] },
  ],
  prop: {
    name: 'blowgun',
    length: 0.72,
    stow: true,
    drawAt: 1.9,
    mounts: {
      back: { on: 'spine', from: 'spine', at: { up: 0.05, fwd: -0.085 }, axis: { up: 1, side: 0.5 }, roll: 'fwd', gripAt: 0.5 },
      hand: { on: 'hand', from: 'grip', at: {}, axis: { fwd: -1, up: 0.5 }, roll: 'up', gripAt: 0.4 },
      ground: { on: 'body', from: 'body', at: { side: 0.42, up: 0.015 }, axis: { fwd: -1 }, roll: 'up', gripAt: 0.5 },
    },
  },
});

export const GOBLIN_HUNTRESS = {
  ...GOBLIN_BASE,
  label: 'Goblinka lovkyně',
  model: `${ASSET_DIRS.creatures}goblin_huntress/goblin_huntress.glb`,
  held: { blowgun: `${ASSET_DIRS.props}blowgun/blowgun.glb`, snack: `${ASSET_DIRS.plants}coconut.glb` },
  rig: RIG,
  flip: FLIP,
  sounds: {
    alert: 'goblinHuntressAlert',
    wake: 'goblinHuntressWake',
    charge: 'goblinHuntressCharge',
    bite: 'goblinHuntressStrike',
    shoot: 'goblinHuntressShoot',
    shotHit: 'goblinHuntressDartHit',
    hit: 'goblinHuntressHit',
    knock: 'goblinHuntressKnock',
    death: 'goblinHuntressDeath',
    idle: 'goblinHuntressIdle',
    search: 'goblinHuntressSearch',
    giveUp: 'goblinHuntressGiveup',
    snore: 'goblinHuntressSnore',
    eat: 'goblinHuntressEat',
    fall: 'goblinBodyfall',
  },
  length: goblinLength(HEIGHT, 0.424),
  walkSpeed: 1.5,
  chaseBoost: 1.6,
  turnRate: 7,
  aggroRange: 9,
  loseRange: 12,
  leashRadius: 15,
  chargeRange: 2,
  alertSeconds: [2.6, 3.2],
  idleCallSeconds: [9, 20],
  damageType: 'blunt',
  biteRange: 0.9,
  biteArc: 100,
  biteLunge: 0.2,
  biteWindup: MELEE.windup,
  biteCooldown: 1.4,
  biteRecover: MELEE.recover,
  ranged: {
    range: 11,
    minRange: 2.2,
    keepAway: 4.5,
    holdShare: 0.85,
    windup: AIM_SECONDS,
    recover: SHOT_RECOVER,
    cooldown: 3.2,
    reloadAway: 7,
    poison: { damage: 60, seconds: 8 },
    speed: 13,
    spread: 0.03,
    heightLimit: 3,
    damage: [30, 50],
    damageType: 'piercing',
  },
  loot: { coconut: { chance: 0.6 }, twine: { count: [1, 2], chance: 0.5 }, herb: { chance: 0.3 }, bamboo_dart: { count: [1, 3], chance: 0.6 }, gold: { count: [1, 4], chance: 0.6 }, goblin_trinket: { chance: 0.3 } },
  bestiary: {
    summary: 'Drobná goblinka s foukačkou z bambusu. Je chytřejší než zvíře a ví, že zblízka by prohrála.',
    habitat: 'Goblinské kempy v džungli a jejich okolí.',
    notes: 'Drží si odstup a střílí otrávené šipky, kterým se dá uhnout. Mezi výstřely nabíjí a couvá do bezpečné vzdálenosti. Když ji zaženeš do kouta, máchne foukačkou jako holí. Silná rána ji srazí k zemi.',
  },
  tiers: {
    adult: {
      label: 'Dospělá',
      scale: 1,
      tint: [1, 1, 1],
      health: 300,
      xp: 18,
      bite: [20, 40],
      shot: [30, 50],
      attack: 14,
      defense: 9,
      speed: 1,
      aggroRange: 9,
    },
  },
};
