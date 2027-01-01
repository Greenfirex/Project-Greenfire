// Lovec z osady — ve dvojicích stojí ve dne i v noci u západní a u jihovýchodní lávky (v mapě `guard`, směr pohledu `facing`) a do konce první kapitoly do bažinné osady nikoho nepustí.
// Průchod drží `toll` (sceneToll.js) jako u Skály: `gate` je seznam stěn a každý lovec drží tu nejbližší, `side` −1 = dovnitř k většímu x, 1 k menšímu.
// Při okřiknutí tasí oštěp a drží ho `menace` sekund. Bez `aside` zůstanou stát i po otevření.
// Dočasný vzhled (`placeholder`): půjčený model Kaima s jiným odstínem (`tint`). Vlastní model = změnit `model`, `rig`, míry `HEIGHT` až `MODEL_DEPTH`, vrátit `tint` na [1, 1, 1], vyměnit portrét a smazat `placeholder`.
// Nejde napadnout; rozhovor je `sentry`.
import { NATIVE_HUNTER } from './nativeHunter.js';
import { PIRATE_BASE } from './pirateBase.js';

const HEIGHT = 1.8;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.484;
const CHAPTER_DONE = { quest: 'way_home', stage: 'done' };

export const NATIVE_SENTRY = {
  ...PIRATE_BASE,
  label: 'Lovec z osady',
  placeholder: true,
  npc: {
    dialogue: 'sentry',
    watchful: true,
    hail: [
      { reach: 6, when: { not: 'sentry_met' } },
      { reach: 6, when: { ...CHAPTER_DONE, not: 'sentry_open' } },
    ],
    toll: {
      until: CHAPTER_DONE,
      gate: [
        { x: -96.4, z: 159, half: 1.2, depth: 1.6, side: -1 },
        { x: -74.6, z: 155, half: 1.2, depth: 1.6, side: 1 },
      ],
      watch: 6,
      sway: 0.2,
      menace: 6,
      lines: [
        'Stát. Dál ne.',
        'Cesta naše. Cizí nechodit.',
        'Oštěp dlouhý. Ty blízko.',
        'Ty jít zpátky. My se dívat.',
      ],
    },
  },
  model: NATIVE_HUNTER.model,
  rig: NATIVE_HUNTER.rig,
  looseParts: NATIVE_HUNTER.looseParts,
  sounds: { draw: NATIVE_HUNTER.sounds.draw },
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 1.9,
  roamRadius: 0,
  camp: null,
  tiers: { adult: { ...PIRATE_BASE.tiers.adult, tint: [0.84, 0.8, 0.78] } },
};
