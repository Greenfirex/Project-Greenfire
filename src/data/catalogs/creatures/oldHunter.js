// Poštolka — samotářská lovkyně ze srubu v rokli u vodopádů (klíč `old_hunter` zůstal po původním starém lovci, je v mapě). Učí luk, prodává šípy a vykupuje kůže a trofeje; přes den sedá u ohně, v noci spí ve srubu.
// Nejde napadnout; rozhovor je `hunter`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateBase.js';

const HEIGHT = 1.72;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.37;

export const OLD_HUNTER = {
  ...PIRATE_BASE,
  label: 'Lovkyně Poštolka',
  npc: { dialogue: 'hunter' },
  model: `${ASSET_DIRS.creatures}old_hunter/old_hunter.glb`,
  rig: createNpcRig({ kind: 'old_hunter', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.4, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.8,
  roamRadius: 3,
  camp: { ...PIRATE_BASE.camp, reach: 14, seat: 0.55, chair: 0, keepFire: PIRATE_FIRE_KEEPING },
};
