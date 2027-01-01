// Nosič z přístavu — ve dne nosí bedny z mola do skladu (`work`, průběh řídí `sceneCampLife.js`), v noci spí ve skladu na slamníku. Nemá rozhovor, jen hlášky `porter` (barks.js); nejde napadnout.
// Dočasný vzhled (`placeholder`): půjčený model Ukecance s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1] a smazat `placeholder`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED } from './pirateBase.js';

const HEIGHT = 1.86;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.335;

const PIER_HAUL = {
  kind: 'haul',
  road: [[-173, 156], [-173, 152.6], [-177, 151], [-180, 149.5], [-180, 145], [-180, 138.5]],
  hours: [[0.25, 0.5], [0.54, 0.84]],
  chance: 0.85,
  from: { at: [-178.1, 136.9], facing: 1.5 },
  to: { at: [-174.1, 157.6], facing: -0.1 },
};

export const PIRATE_DOCKHAND = {
  ...PIRATE_BASE,
  label: 'Nosič',
  placeholder: true,
  npc: { bark: 'porter' },
  model: `${ASSET_DIRS.creatures}pirate_deckhand/pirate_deckhand.glb`,
  rig: createNpcRig({ kind: 'pirate_dockhand', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.4, bed: PIRATE_BED, hands: true }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.9,
  roamRadius: 2,
  camp: { ...PIRATE_BASE.camp, reach: 4, seat: 0, chair: 0, work: PIER_HAUL },
  tiers: { adult: { ...PIRATE_BASE.tiers.adult, tint: [0.62, 0.68, 0.84] } },
};
