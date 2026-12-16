// Lovec Kaimo — domorodec, který v rozvalinách u cesty pátrá po historii svého kmene. U ohně sedí do turecka, spí na boku
// na kůži u ohně a sám si oheň udržuje. Při prvním setkání a po lovu hráče sám osloví (`hail`). Sed a spaní má vlastní z Meshy (nastříhané a narovnané v `tools/prepareCreatures.mjs`, tam má i kopí na zádech; `MODEL_DEPTH` počítá s kopím), klidové pohyby,
// mluvení a práci u ohně převzaté od pirátů. Na lovu (`fight`) tasí kopí ze zad pohybem hráče, kterým bere luk, a bodá jím;
// kopí v ruce je v modelu druhá kopie (`looseParts`), ukazuje se vždy jen jedna. Nejde napadnout; rozhovor je `kaimo`.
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
};

const GROUND_BED = {
  floor: { below: Infinity, settle: [0, 1], slide: 0, slideWindow: [0, 1], fade: 1, riseSlide: 0, riseWindow: [0, 1], dropWindow: [0, 1] },
};

export const NATIVE_HUNTER = {
  ...PIRATE_HERMIT,
  label: 'Kaimo',
  npc: { dialogue: 'kaimo', hail: [
    { reach: 7, when: { not: 'kaimo_met' } },
    { reach: 12, when: { quest: 'kaimo_hunt', stage: 'report' } },
  ], stand: true, errand: { quest: 'kaimo_hunt', pace: 3, empty: 'Koa\'tiki pryč. Dnes lov konec, jdeme zpátky k ohni.' } },
  model: `${ASSET_DIRS.creatures}native_hunter/native_hunter.glb`,
  rig: createNpcRig({ kind: 'native_hunter', clips: CLIPS, walkCycle: 1.5, run: { cycle: 1.9, from: 1.8, full: 2.6 }, bed: GROUND_BED,
    weapon: { back: 'spear_back', hand: 'spear_hand', grab: 0.58 } }),
  looseParts: ['spear_hand'],
  fight: { reach: 2.2, range: 12, pace: 3.2, damage: [170, 230], cooldown: 1.7, hit: 0.8, wait: 15, hitSound: 'hitSpear' },
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 2.2,
  roamRadius: 4,
  groundBed: true,
  camp: { ...PIRATE_HERMIT.camp, reach: 6, seat: 0.6, chair: 0, sitReach: 0, keepFire: PIRATE_FIRE_KEEPING },
};
