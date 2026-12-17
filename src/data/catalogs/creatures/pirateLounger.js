// Pirát Povaleč — vytáhlý pirát ve slamáku, žije sám v kempu u zátoky za přístavem. Celý den „drží hlídku“ u ohně, v noci spí na matraci.
// Pohyby kromě chůze má převzaté od starého piráta, přikládání do ohně od Bručouna (`borrow` v `tools/prepareCreatures.mjs`). Nejde napadnout; rozhovor je `lounger`.
// Pít vsedě (s lahví v pravé ruce) začne až po úkolu s rumem (`drinkAfter`); do té doby u ohně jen podřimuje.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.84;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.524;

const RUM_IN_HAND = {
  clip: 'Sit_and_Drink',
  prop: 'bottle',
  bone: 'RightHand',
  at: [0, 0.075, 0.03],
  axis: [0.83, 0, -0.56],
  length: 0.26,
  grip: 0.73,
  inHand: [0.95, 9.3],
};

export const PIRATE_LOUNGER = {
  ...PIRATE_HERMIT,
  label: 'Pirát Povaleč',
  npc: { dialogue: 'lounger', drinkAfter: 'lounger_rum' },
  model: `${ASSET_DIRS.creatures}pirate_lounger/pirate_lounger.glb`,
  held: { bottle: `${ASSET_DIRS.props}pirate/bottle_green.glb` },
  rig: createNpcRig({ kind: 'pirate_lounger', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.5, bed: PIRATE_BED, drink: RUM_IN_HAND }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.7,
  roamRadius: 2,
  camp: { ...PIRATE_HERMIT.camp, reach: 8, seat: 0.75, chair: 0, seatSeconds: [120, 260], keepFire: PIRATE_FIRE_KEEPING },
};
