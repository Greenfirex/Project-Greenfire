// Hostinský z Rezavé kotvy — stojí za pultem ve dne i v noci (v mapě `guard`, směr pohledu `facing`) a ví o Volavce. Nejde napadnout; rozhovor je `innkeeper`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED } from './pirateBase.js';

const HEIGHT = 1.76;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.474;

export const PIRATE_INNKEEPER = {
  ...PIRATE_BASE,
  label: 'Hostinský',
  npc: { dialogue: 'innkeeper' },
  model: `${ASSET_DIRS.creatures}pirate_innkeeper/pirate_innkeeper.glb`,
  rig: createNpcRig({ kind: 'pirate_innkeeper', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.35, bed: PIRATE_BED }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  roamRadius: 0,
  sleeps: null,
  camp: null,
};
