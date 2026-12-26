// Pirát Ukecanec — hubený mladý pirát z rybářského kempu u cesty k přístavu. Víc se toulá než sedí, v noci spí na lehátku.
// Pohyby kromě chůze má převzaté od starého piráta a přikládání do ohně od Bručouna (`borrow` v `tools/prepareCreatures.mjs`). Nejde napadnout; rozhovor je `deckhand`.
// `fishing`: místo na konci mola ve světě (`at`), kam chodí hlavně ráno a navečer (`hours` jsou díly dne), a jak tam rybaří; prut a vlasec řídí `sceneAngler.js`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.82;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.335;

const CLIPS = {
  ...PIRATE_KEEPER_CLIPS,
  fishIdle: 'Fishing_Idle',
  fishCast: 'Fishing_Cast',
  fishTug: 'Fishing_Tug',
  fishReel: 'Fishing_Reeling',
  fishCatch: 'Fishing_Catch',
};

const FISHING_ROUTINE = {
  at: [-72, 106.9],
  facing: 0,
  hours: [[0.2, 0.42], [0.62, 0.9]],
  chance: 0.85,
  otherwise: 0.3,
  seconds: [150, 320],
  cast: 4.2,
  rest: [4, 9],
  wait: [22, 55],
  nibble: [5, 12],
  luck: 0.65,
  reels: 3,
  lines: {
    caught: ['Mám ji! Viděls to? Viděls to?!', 'Tahle měla v očích, že mě zná.', 'Jo! Dneska se jí… no, ryba.', 'Pojď k tátovi, šupináči!'],
    missed: ['Utekla. Byla obří. Fakt obří!', 'Zase bota? Ne, ani ta bota.', 'Vlasec, prut, já… vina se rozdělí na třetiny.', 'Nech ji. Potřebovala povzbudit.'],
  },
};

export const PIRATE_DECKHAND = {
  ...PIRATE_HERMIT,
  label: 'Pirát Ukecanec',
  npc: { dialogue: 'deckhand' },
  model: `${ASSET_DIRS.creatures}pirate_deckhand/pirate_deckhand.glb`,
  rig: createNpcRig({ kind: 'pirate_deckhand', clips: CLIPS, walkCycle: 1.4, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 2.1,
  roamRadius: 5,
  sounds: { greet: 'pirateDeckhandGreet', bye: 'pirateDeckhandBye', laugh: 'pirateDeckhandLaugh', idle: 'pirateDeckhandWhistle', snore: 'pirateDeckhandSnore' },
  idleCallSeconds: [60, 140],
  camp: { ...PIRATE_HERMIT.camp, reach: 8, seat: 0.55, chair: 0, keepFire: PIRATE_FIRE_KEEPING, fishing: FISHING_ROUTINE },
};
