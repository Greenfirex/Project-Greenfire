// Pirát Tříska — bojácný tesař z tábora u vraku, chce loď rozebrat na prkna. Dává úkol s vrakovými běsy a kladivem; nejde napadnout, rozhovor je `salvager`.
// `work`: po splněném úkolu chodí ve dne k vraku a buší kladivem do trupu (`places` jsou místa ve světě se směrem k trupu, `road` cesta z tábora na pláž); průběh řídí `sceneCampLife.js`.
// Dočasný vzhled (`placeholder`): půjčený model Ukecance s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1], vyměnit portrét a smazat `placeholder`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { CAMP_ROAD, PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateBase.js';

const HEIGHT = 1.82;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.335;

const HULL_WORK = {
  kind: 'hammer',
  after: 'wreck_devils',
  road: CAMP_ROAD,
  hours: [[0.27, 0.48], [0.55, 0.82]],
  chance: 0.8,
  seconds: [70, 160],
  places: [
    { at: [-108, -36], facing: -1.01 },
    { at: [-107.27, -33], facing: -1.6 },
  ],
  mutter: [18, 45],
  lines: ['Drž, potvoro. Tedy ty, hřebíku.', 'Jedno prkno pro tábor, jedno pro klid duše.', 'Co to šustilo? Nic. Nic to nebylo.', 'Dobré dřevo. Jen kapitán byl na nic.', 'Kladivo pořád trochu páchne běsem.'],
};

export const PIRATE_SALVAGER = {
  ...PIRATE_BASE,
  label: 'Pirát Tříska',
  placeholder: true,
  npc: { dialogue: 'salvager' },
  model: `${ASSET_DIRS.creatures}pirate_deckhand/pirate_deckhand.glb`,
  rig: createNpcRig({ kind: 'pirate_salvager', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.4, bed: PIRATE_BED, hands: true }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.9,
  roamRadius: 3,
  sounds: { hammer: 'chop' },
  camp: { ...PIRATE_BASE.camp, reach: 8, seat: 0.55, chair: 0, keepFire: PIRATE_FIRE_KEEPING, work: HULL_WORK },
  tiers: { adult: { ...PIRATE_BASE.tiers.adult, tint: [0.74, 0.66, 0.58] } },
};
