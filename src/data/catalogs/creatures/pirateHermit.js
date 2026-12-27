// Starý pirát — první postava, se kterou se dá mluvit. Přes den sedí u táboráku před srubem, občas si sedne ke stolu
// ve srubu a v noci spí v posteli (bez postele na zemi doma, domov je buňka v mapě). Nejde napadnout; rozhovor je `hermit`.
// Animace lehnutí se sama neotočí podél postele: `bed.turn` ji v daném úseku (`window`) dotočí a `slide` posune na matraci, `lift` je výška pánve nad matrací (výšku matrace rig bere z postele, dosedne v úseku `settle`); `rise` totéž při vstávání (otočka do místnosti a krok z postele).
// Na posteli nižší než `floor.below` (slamník) si pirát sedne na zem zády ke slamníku a lehne dozadu: `settle` ho zvedne na slamník,
// `slide` posune dozadu na slamník, spánek se prolne za `fade` sekund; vstávání ho `riseSlide` posune ze slamníku a v `dropWindow` sundá z jeho výšky.
// Jména pohybů a postel sdílejí i piráti z rybářského kempu, kteří mají pohyby převzaté od něj. Všichni si sami udržují
// oheň (`keepFire`: do jaké dálky od ohně, čím přikládají a pod kolik hodin paliva přiloží; `stand` jak daleko od středu ohně
// při tom stojí a `hit`, v jaké části animace přiložení či zapálení oheň opravdu přiloží či chytne). Starý pirát se o oheň
// stará až poté, co mu hráč přinese dřevo (`afterQuest`); do té doby jeho oheň z mapy dohoří. Animaci přikládání zatím nemá.
// `CAMP_ROAD` jsou body volné cesty z tábora u vraku na pláž, kudy chodí Tříska s Drobkem (hledání cesty samo zachytává o ohniště, lavičky a sudy).
// `waitsForPlayer`: dokud s ním hráč aspoň jednou nepromluví, nejde spát ani dovnitř ke stolu, aby na něj začátek příběhu nemusel čekat.
import { ASSET_DIRS } from '../assetPaths.js';
import { LOW_BED_TOP } from '../furniture.js';
import { createNpcRig } from './npcRig.js';

const HEIGHT = 1.85;
const MODEL_HEIGHT = 1.9;
const MODEL_DEPTH = 0.365;

const PIRATE_CLIPS = {
  walk: 'Walking',
  stand: 'Idle_3',
  fidgets: ['Idle_4', 'Idle_7', 'Idle_9'],
  sitDown: 'Stand_to_Sit_Transition_M',
  standUp: 'Sit_to_Stand_Transition_M',
  sitLoops: ['Sit_and_Drink', 'Sit_and_Doze_Off'],
  sleep: 'Sleep_Normally',
  cough: 'Cough_While_Sleeping',
  lieDown: 'Lie_down',
  wakeUp: 'Wake_up_from_bed',
  talks: ['Talk_with_Hands_Open', 'Talk_with_Right_Hand_Open'],
};

export const PIRATE_BED = {
  turn: (75 * Math.PI) / 180,
  window: [0.4, 0.75],
  slide: [0.3, 0.4],
  lift: 0.1,
  settle: [0.22, 0.36],
  rise: { turn: Math.PI / 2, window: [0.4, 0.7], slide: [-0.75, 0] },
  floor: {
    below: LOW_BED_TOP,
    settle: [0.18, 0.3],
    slide: 0.75,
    slideWindow: [0.3, 0.55],
    fade: 1.2,
    riseSlide: 0.88,
    riseWindow: [0.29, 0.51],
    dropWindow: [0.49, 0.62],
  },
};

export const PIRATE_KEEPER_CLIPS = { ...PIRATE_CLIPS, feed: 'Adding_to_campfire', light: 'Light_campfire', lieFloor: 'Lie_on_the_ground', riseFloor: 'Standing_up' };

export const PIRATE_FIRE_KEEPING = { reach: 6, fuel: 'wood', below: 6, stand: 0.8, hit: { feed: 0.47, light: 0.6 } };

export const CAMP_ROAD = [[-98.9, -12.2], [-98.85, -14.5], [-98.85, -17.4], [-97, -21.5], [-96, -24.5], [-101, -32]];

const RIG = createNpcRig({ kind: 'pirate_hermit', clips: PIRATE_CLIPS, walkCycle: 1.5, bed: PIRATE_BED });

export const PIRATE_HERMIT = {
  label: 'Starý pirát',
  npc: { dialogue: 'hermit', waitsForPlayer: true },
  model: `${ASSET_DIRS.creatures}pirate_hermit/pirate_hermit.glb`,
  rig: RIG,
  yawOffset: Math.PI,
  slopeTilt: 0,
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  walkSpeed: 2,
  turnRate: 4,
  aggroRange: 0,
  chargeRange: 0,
  biteRange: 0,
  biteWindup: 0,
  biteCooldown: 0,
  biteRecover: 0,
  roamRadius: 3,
  idleSeconds: [8, 16],
  respawnDays: 1,
  sleeps: { from: 0.9, to: 0.22, wakeRange: 0, wakeSeconds: Infinity, spread: 0.02 },
  camp: { reach: 16, seat: 0.75, chair: 0.15, seatSeconds: [60, 150], sitReach: 0.46, keepFire: { ...PIRATE_FIRE_KEEPING, afterQuest: 'hermit_firewood' } },
  footprint: { kind: 'human', scale: 0.9 },
  defaultTier: 'adult',
  tiers: {
    adult: { label: 'Dospělý', scale: 1, tint: [1, 1, 1], health: 1000, xp: 0, attack: 0, defense: 0, bite: [0, 0], speed: 1, aggroRange: 0 },
  },
};
