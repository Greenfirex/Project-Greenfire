// Pirát Ukecanec — hubený mladý pirát z rybářského kempu u cesty k přístavu. Víc se toulá než sedí, v noci spí na lehátku.
// Pohyby kromě chůze má převzaté od starého piráta a přikládání do ohně od Bručouna (`borrow` v `tools/prepareCreatures.mjs`). Nejde napadnout; rozhovor je `deckhand`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.82;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.335;

export const PIRATE_DECKHAND = {
  ...PIRATE_HERMIT,
  label: 'Pirát Ukecanec',
  npc: { dialogue: 'deckhand' },
  model: `${ASSET_DIRS.creatures}pirate_deckhand/pirate_deckhand.glb`,
  rig: createNpcRig({ kind: 'pirate_deckhand', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.4, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 2.1,
  roamRadius: 5,
  sounds: { greet: 'pirateDeckhandGreet', bye: 'pirateDeckhandBye', laugh: 'pirateDeckhandLaugh', idle: 'pirateDeckhandWhistle', snore: 'pirateDeckhandSnore' },
  idleCallSeconds: [60, 140],
  camp: { ...PIRATE_HERMIT.camp, reach: 8, seat: 0.55, chair: 0, keepFire: PIRATE_FIRE_KEEPING },
};
