// Lovec Kaimo z rozvalin u cesty: u ohně sedí do turecka, spí na boku na kůži, udržuje oheň a při prvním setkání a po lovu hráče sám osloví (`hail`).
// Animace z Meshy a půjčené od pirátů a hráče připravuje `tools/prepareCreatures.mjs` (i obě kopie kopí, na zádech a v ruce, `looseParts`; `MODEL_DEPTH` počítá s kopím).
// Na lov (`fight`) běží s kopím v ruce, bodá a máchá s otočkou; ptáci ho koušou, ale nezemře, jen si klekne. Hráče vede, dokud je tak blízko jako při oslovení (`HAIL_REACH`). Napadnout ho nejde, rozhovor je `kaimo`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.8;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.484;

const CLIPS = {
  walk: 'Walking',
  run: 'Running',
  stand: 'Idle_3',
  fidgets: ['Idle_4', 'Idle_7', 'Idle_9'],
  sitDown: 'Sit_Down_Cross_Legged',
  standUp: 'Vstavani_z_tureckeho_sedu',
  sitLoops: ['Sit_Cross_Legged'],
  sleep: 'Sleep_Side',
  lieFloor: 'Lie_Down_Side',
  riseFloor: 'Rise_From_Side',
  talks: ['Talk_with_Hands_Open', 'Talk_with_Right_Hand_Open'],
  feed: 'Adding_to_campfire',
  light: 'Light_campfire',
  draw: 'Spear_Draw',
  stance: 'Combat_Stance',
  attack: 'Spear_Thrust',
  spin: 'Axe_Spin_Attack',
  flinch: 'Hit_Flinch',
  kneel: 'Kneel_Rest',
};

const HAIL_REACH = 7;
const ATTACKS = [
  { clip: 'attack', from: 0, strike: 0.8, to: 1, share: 0.65, along: [0.7, 0.82], call: { sound: 'thrust', at: 0.7 } },
  { clip: 'spin', from: 0.2, strike: 0.95, to: 2, share: 0.35, sweep: true, call: { sound: 'spin', at: 0.35 } },
];

const GROUND_BED = {
  floor: { below: Infinity, settle: [0, 1], slide: 0, slideWindow: [0, 1], fade: 1, riseSlide: 0, riseWindow: [0, 1], dropWindow: [0, 1] },
};

export const NATIVE_HUNTER = {
  ...PIRATE_HERMIT,
  label: 'Kaimo',
  npc: { dialogue: 'kaimo', hail: [
    { reach: HAIL_REACH, when: { not: 'kaimo_met' } },
    { reach: 12, when: { quest: 'kaimo_hunt', stage: 'report' } },
  ], stand: true, errand: { quest: 'kaimo_hunt', pace: 2.2, via: [-9, -8], lead: { stop: 11, go: HAIL_REACH, lost: 40 }, emptyMark: 'kaimo_hunt_empty', empty: 'Koa\'tiki pryč. Dnes lov konec, jdeme zpátky k ohni.' } },
  model: `${ASSET_DIRS.creatures}native_hunter/native_hunter.glb`,
  rig: createNpcRig({ kind: 'native_hunter', clips: CLIPS, walkCycle: 1.04, run: { cycle: 1.78, from: 2.4, full: 3.6 }, bed: GROUND_BED, standUpEnd: 3,
    weapon: { back: 'spear_back', hand: 'spear_hand' } }),
  looseParts: ['spear_hand'],
  sounds: { greet: 'kaimoGreet', bye: 'kaimoBye', laugh: 'kaimoLaugh', idle: 'kaimoIdle', snore: 'kaimoSnore', hit: 'kaimoHit',
    thrust: 'kaimoThrust', spin: 'kaimoSpin', draw: 'kaimoDraw' },
  idleCallSeconds: [70, 160],
  fight: { reach: 2.2, range: 12, pace: 4.5, damage: [90, 120], cooldown: 2.3, attacks: ATTACKS, settle: 0.6, wait: 6, hitSound: 'hitSpear',
    rally: 0.5, downText: 'Kaimo padl na koleno! Kryj ho, než se zvedne.' },
  tiers: { adult: { ...PIRATE_HERMIT.tiers.adult, health: 900, defense: 18 } },
  regenPerSecond: 4,
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 3.5,
  roamRadius: 4,
  groundBed: true,
  camp: { ...PIRATE_HERMIT.camp, reach: 6, seat: 0.6, chair: 0, sitReach: 0, keepFire: PIRATE_FIRE_KEEPING },
};
