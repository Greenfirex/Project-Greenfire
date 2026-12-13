// Pirát Bručoun — zavalitý pirát z rybářského kempu u cesty k přístavu. Přes den sedí u ohně, v noci spí na lehátku.
// Pohyby kromě chůze má převzaté od starého piráta a přikládání do ohně od Bručouna (`borrow` v `tools/prepareCreatures.mjs`). Nejde napadnout; rozhovor je `cook`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.78;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.539;

export const PIRATE_COOK = {
  ...PIRATE_HERMIT,
  label: 'Pirát Bručoun',
  npc: { dialogue: 'cook' },
  model: `${ASSET_DIRS.creatures}pirate_cook/pirate_cook.glb`,
  rig: createNpcRig({ kind: 'pirate_cook', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.3, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.8,
  sounds: { greet: 'pirateCookGreet', bye: 'pirateCookBye', laugh: 'pirateCookLaugh', idle: 'pirateCookHum', cough: 'pirateCookCough', snore: 'pirateCookSnore' },
  idleCallSeconds: [70, 160],
  camp: { ...PIRATE_HERMIT.camp, reach: 8, seat: 0.85, chair: 0, keepFire: PIRATE_FIRE_KEEPING },
};
