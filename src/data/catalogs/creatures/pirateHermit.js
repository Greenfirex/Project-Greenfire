// Starý pirát — kapitán Volavky a duch. Sedí u ohně na útesu ve dne i v noci: nespí, nepije, nepřikládá a dál než pár kroků od ohně neodejde.
// Hráč se to dozví až na konci první kapitoly. Nejde napadnout; rozhovor je `hermit`. Když hráč vyhrabe kámen zpod ohně, pirát ho sám osloví (`hail`).
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_BED, PIRATE_CLIPS } from './pirateBase.js';

const HEIGHT = 1.85;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.365;

export const PIRATE_HERMIT = {
  ...PIRATE_BASE,
  label: 'Starý pirát',
  npc: {
    dialogue: 'hermit',
    hail: [{ reach: 7, when: { quest: 'way_home', stage: 'report', at: 'hermit', has: 'stone_dug', not: 'green_seen' } }],
  },
  model: `${ASSET_DIRS.creatures}pirate_hermit/pirate_hermit.glb`,
  rig: createNpcRig({ kind: 'pirate_hermit', clips: { ...PIRATE_CLIPS, sitLoops: ['Sit_and_Doze_Off'] }, walkCycle: 1.5, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  roamRadius: 1.5,
  sleeps: null,
  camp: { ...PIRATE_BASE.camp, reach: 5, seat: 1, chair: 0 },
};
