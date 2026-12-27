// Pirát Bázlivec — Třískův parťák z tábora u vraku, bojí se písečných běsů a na pláž nevkročí. Nejde napadnout, rozhovor je `lookout`.
// Dočasný vzhled: půjčený model Povaleče s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1] a vyměnit portrét.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.84;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.524;

export const PIRATE_LOOKOUT = {
  ...PIRATE_HERMIT,
  label: 'Pirát Bázlivec',
  npc: { dialogue: 'lookout' },
  model: `${ASSET_DIRS.creatures}pirate_lounger/pirate_lounger.glb`,
  rig: createNpcRig({ kind: 'pirate_lookout', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.5, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.8,
  roamRadius: 2,
  camp: { ...PIRATE_HERMIT.camp, reach: 8, seat: 0.7, chair: 0, keepFire: PIRATE_FIRE_KEEPING },
  tiers: { adult: { ...PIRATE_HERMIT.tiers.adult, tint: [0.7, 0.8, 0.78] } },
};
