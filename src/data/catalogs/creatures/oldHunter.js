// Ostříž — starý samotářský lovec ze srubu v rokli u vodopádů. Učí luk, prodává šípy a vykupuje kůže a trofeje; přes den sedá u ohně, v noci spí ve srubu.
// Dočasný vzhled (`placeholder`): půjčený model Povaleče s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1], vyměnit portrét a smazat `placeholder`.
// Nejde napadnout; rozhovor je `hunter`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateBase.js';

const HEIGHT = 1.8;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.524;

export const OLD_HUNTER = {
  ...PIRATE_BASE,
  label: 'Lovec Ostříž',
  placeholder: true,
  npc: { dialogue: 'hunter' },
  model: `${ASSET_DIRS.creatures}pirate_lounger/pirate_lounger.glb`,
  rig: createNpcRig({ kind: 'old_hunter', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.5, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.8,
  roamRadius: 3,
  camp: { ...PIRATE_BASE.camp, reach: 14, seat: 0.55, chair: 0, keepFire: PIRATE_FIRE_KEEPING },
  tiers: { adult: { ...PIRATE_BASE.tiers.adult, tint: [0.62, 0.72, 0.5] } },
};
