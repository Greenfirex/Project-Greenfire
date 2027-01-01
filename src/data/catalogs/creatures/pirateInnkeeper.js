// Hostinský z Rezavé kotvy — stojí za pultem ve dne i v noci (v mapě `guard`, směr pohledu `facing`) a ví o Volavce. Nejde napadnout; rozhovor je `innkeeper`.
// Dočasný vzhled (`placeholder`): půjčený model Bručouna s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1], vyměnit portrét a smazat `placeholder`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED } from './pirateBase.js';

const HEIGHT = 1.76;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.539;

export const PIRATE_INNKEEPER = {
  ...PIRATE_BASE,
  label: 'Hostinský',
  placeholder: true,
  npc: { dialogue: 'innkeeper' },
  model: `${ASSET_DIRS.creatures}pirate_cook/pirate_cook.glb`,
  rig: createNpcRig({ kind: 'pirate_innkeeper', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.3, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  roamRadius: 0,
  sleeps: null,
  camp: null,
  tiers: { adult: { ...PIRATE_BASE.tiers.adult, tint: [0.78, 0.62, 0.6] } },
};
