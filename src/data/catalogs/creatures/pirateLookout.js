// Pirát Drobek — Třískův věčně hladový parťák z tábora u vraku, chce teplá jídla. Nejde napadnout, rozhovor je `lookout`.
// `work`: jakmile je pláž čistá (`after`), nosí ve dne bedny od vraku (`from`) na hromadu v táboře (`to`, `pile`), dokud jich tam není `limit`; za noc jich `usedPerNight` ubude; průběh řídí `sceneCampLife.js`.
// Dočasný vzhled (`placeholder`): půjčený model Povaleče s jiným odstínem (`tint`). Vlastní model = změnit `model`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1], vyměnit portrét a smazat `placeholder`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { CAMP_ROAD, PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED, PIRATE_FIRE_KEEPING } from './pirateBase.js';

const HEIGHT = 1.84;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.524;

const CRATE_HAUL = {
  kind: 'haul',
  after: 'wreck_devils',
  road: [...CAMP_ROAD, [-101.5, -36.5]],
  hours: [[0.27, 0.48], [0.55, 0.82]],
  chance: 0.35,
  from: { at: [-104.5, -38.6], facing: -2.23 },
  to: { at: [-97.6, -17.5], facing: 0 },
  pile: { at: [-97.6, -16.25], yaw: 0.15 },
  limit: 9,
  usedPerNight: [1, 2],
  mutterChance: 0.6,
  lines: ['Další bedna. A zase žádná svačina.', 'Uf. Tahle šustila. Radši to nechci vědět.', 'Za tohle chci dvojitou večeři.', 'Kdyby v ní byl sýr, nesla by se sama.', 'Záda mi kručí. Ne, to je břicho.'],
};

export const PIRATE_LOOKOUT = {
  ...PIRATE_BASE,
  label: 'Pirát Drobek',
  placeholder: true,
  npc: { dialogue: 'lookout' },
  model: `${ASSET_DIRS.creatures}pirate_lounger/pirate_lounger.glb`,
  rig: createNpcRig({ kind: 'pirate_lookout', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.5, bed: PIRATE_BED, hands: true }),
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.8,
  roamRadius: 2,
  camp: { ...PIRATE_BASE.camp, reach: 8, seat: 0.7, chair: 0, keepFire: PIRATE_FIRE_KEEPING, work: CRATE_HAUL },
  tiers: { adult: { ...PIRATE_BASE.tiers.adult, tint: [0.7, 0.8, 0.78] } },
};
