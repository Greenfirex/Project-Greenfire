// Pirát Skála — statný hlídač u můstku před přístavem. Stojí na hlídce ve dne i v noci (v mapě `guard`, směr pohledu `facing`) a při prvním setkání hráče sám osloví.
// Pohyby kromě chůze má převzaté od ostatních pirátů a šavli u boku připevněnou při přípravě modelu (`tools/prepareCreatures.mjs`). Nejde napadnout; rozhovor je `guard`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED } from './pirateHermit.js';

const HEIGHT = 1.9;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.452;

export const PIRATE_GUARD = {
  ...PIRATE_HERMIT,
  label: 'Pirát Skála',
  npc: { dialogue: 'guard', hail: [{ reach: 6, when: { not: 'guard_met' } }] },
  model: `${ASSET_DIRS.creatures}pirate_guard/pirate_guard.glb`,
  rig: createNpcRig({ kind: 'pirate_guard', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.5, bed: PIRATE_BED }),
  looseParts: ['saber_hip'],
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.9,
  roamRadius: 0,
  camp: null,
};
