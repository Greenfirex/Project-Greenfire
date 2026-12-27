// Pirát Tříska — tesař z tábora u vraku, chce loď rozebrat na prkna. Dává úkol s písečnými běsy; nejde napadnout, rozhovor je `salvager`.
// Dočasný vzhled: půjčený model Ukecance s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1] a vyměnit portrét.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_HERMIT, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateHermit.js';

const HEIGHT = 1.82;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.335;

export const PIRATE_SALVAGER = {
  ...PIRATE_HERMIT,
  label: 'Pirát Tříska',
  npc: { dialogue: 'salvager' },
  model: `${ASSET_DIRS.creatures}pirate_deckhand/pirate_deckhand.glb`,
  rig: createNpcRig({ kind: 'pirate_salvager', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.4, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.9,
  roamRadius: 3,
  camp: { ...PIRATE_HERMIT.camp, reach: 8, seat: 0.55, chair: 0, keepFire: PIRATE_FIRE_KEEPING },
  tiers: { adult: { ...PIRATE_HERMIT.tiers.adult, tint: [0.74, 0.66, 0.58] } },
};
