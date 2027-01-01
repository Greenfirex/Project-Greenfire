// Opilec z Rezavé kotvy — celé dny i noci vysedává v hospodě u stolu, pije rum nebo podřimuje. Nemá rozhovor, jen hlášky `drunkard` (barks.js); nejde napadnout.
// Dočasný vzhled (`placeholder`): půjčený model Povaleče s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, láhev v ruce (`drink`), vrátit `tint` na [1, 1, 1] a smazat `placeholder`.
// Dosah `reach` je schválně malý: sedá jen na svou židli, která je v mapě natočená od stolu. K ostatním se kvůli stolům nedá dojít.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED } from './pirateBase.js';
import { RUM_IN_HAND } from './pirateLounger.js';

const HEIGHT = 1.8;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.524;

export const PIRATE_DRUNKARD = {
  ...PIRATE_BASE,
  label: 'Opilec',
  placeholder: true,
  npc: { bark: 'drunkard' },
  model: `${ASSET_DIRS.creatures}pirate_lounger/pirate_lounger.glb`,
  held: { bottle: `${ASSET_DIRS.props}pirate/bottle_green.glb` },
  rig: createNpcRig({ kind: 'pirate_drunkard', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.5, bed: PIRATE_BED, drink: RUM_IN_HAND }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.4,
  roamRadius: 1.5,
  idleSeconds: [3, 7],
  sleeps: null,
  camp: { ...PIRATE_BASE.camp, reach: 1.6, seat: 0, chair: 1, seatSeconds: [240, 480] },
  tiers: { adult: { ...PIRATE_BASE.tiers.adult, tint: [0.86, 0.62, 0.66] } },
};
