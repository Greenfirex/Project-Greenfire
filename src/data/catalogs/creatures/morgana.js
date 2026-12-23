// Morgana — stará čarodějnice z domu ve skále. Přes den se opírá o svůj pult, občas se projde a hlídá oheň pod kotlem, v noci spí ve výklenku.
// Chůzi, postoj s rukou v bok a jedno mluvení má svoje, zbytek pohybů převzatý od pirátů (`borrow` v `tools/prepareCreatures.mjs`). O pult ji opírá rig
// (`lean`: předklon ve stupních, jak daleko od sebe má ruce a zápěstí nad deskou). Nejde napadnout; rozhovor je `morgana`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.72;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.412;

const { lieFloor, riseFloor, ...KEEPER_CLIPS } = PIRATE_KEEPER_CLIPS;
const MORGANA_CLIPS = {
  ...KEEPER_CLIPS,
  fidgets: ['Idle_4', 'Idle_7', 'Hand_on_Hip_Gesture'],
  talks: ['Talk_with_Left_Hand_on_Hip', 'Talk_with_Right_Hand_Open'],
};

export const MORGANA = {
  ...PIRATE_HERMIT,
  label: 'Morgana',
  npc: { dialogue: 'morgana' },
  model: `${ASSET_DIRS.creatures}morgana/morgana.glb`,
  rig: createNpcRig({ kind: 'morgana', clips: MORGANA_CLIPS, walkCycle: 1.2, bed: PIRATE_BED, lean: { tilt: 14, apart: 0.21, wrist: 0.05 } }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.5,
  roamRadius: 1.5,
  camp: { reach: 6, seat: 0, counter: 0.8, counterSeconds: [50, 120], keepFire: { ...PIRATE_FIRE_KEEPING, stand: 1.3 } },
};
