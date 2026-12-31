// Pirát Skála — statný hlídač u můstku před přístavem. Stojí na hlídce ve dne i v noci (v mapě `guard`, směr pohledu `facing`) a při prvním setkání hráče sám osloví.
// Dokud hráč nezaplatí nebo nedá amulet, drží průchod `toll` (sceneToll.js): `gate` je stěna napříč můstkem (x, z a `aside` v buňkách, ostatní v metrech,
// `side` směr dovnitř po ose x: 1 = k menšímu x), `sway` o kolik uhýbá za hráčem, `aside` kam potom ustoupí.
// Pohyby kromě chůze má převzaté od ostatních pirátů a šavli u boku připevněnou při přípravě modelu (`tools/prepareCreatures.mjs`). Nejde napadnout; rozhovor je `guard`.
import { ASSET_DIRS } from '../assetPaths.js';
import { createNpcRig } from './npcRig.js';
import { PIRATE_BASE, PIRATE_KEEPER_CLIPS, PIRATE_BED } from './pirateBase.js';

const HEIGHT = 1.9;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.452;

export const PIRATE_GUARD = {
  ...PIRATE_BASE,
  label: 'Pirát Skála',
  npc: {
    dialogue: 'guard',
    watchful: true,
    hail: [{ reach: 6, when: { not: 'guard_met' } }],
    toll: {
      until: { has: 'guard_paid' },
      gate: { x: -76.6, z: 80, half: 1.3, depth: 1.6, side: 1 },
      watch: 4,
      sway: 0.45,
      aside: [-76.2, 79],
      lines: [
        'Kam se cpeš?',
        'Nejdřív zaplať, potom choď.',
        'Zkus to ještě jednou a poletíš do vody.',
        'Kolem mě neproklouzne ani krysa.',
      ],
    },
  },
  model: `${ASSET_DIRS.creatures}pirate_guard/pirate_guard.glb`,
  rig: createNpcRig({ kind: 'pirate_guard', clips: PIRATE_KEEPER_CLIPS, walkCycle: 1.5, bed: PIRATE_BED }),
  looseParts: ['saber_hip'],
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.9,
  roamRadius: 0,
  camp: null,
};
