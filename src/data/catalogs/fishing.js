// Rybaření — prut a jak ho postava při jednotlivých pohybech drží, druhy ryb podle vody a denní doby, co jiného se dá vylovit,
// a čísla minihry: čekání na záběr, zdolávání a praxe podle počtu úlovků. U ryby `run` je doba tahu na jednu stranu v sekundách,
// `rest` šance na pauzu, `sway` rychlost do strany, `jump` šance na výskok, `nibble` rozestup ťukání, `moods` čí chování ryba střídá, jak se unavuje.
import { ASSET_DIRS } from './assetPaths.js';
import { TOOL_TYPES } from './items.js';

export const ROD = {
  item: 'fishing_rod',
  bait: 'fishing_bait',
  model: TOOL_TYPES.fishing_rod.file,
  bobber: `${ASSET_DIRS.props}fishing_rod/bobber.glb`,
  tip: 1.99,
  support: 0.17,
  curl: 1.25,
};

export const ROD_MOTIONS = {
  idle: { anim: 'fishIdle', aim: [[0, 0.6, 0.8]] },
  cast: {
    anim: 'fishCast',
    once: true,
    release: 1.2,
    oneHand: [0.35, 1.65],
    aim: [[0, 0.6, 0.8], [0.24, -0.27, 0.91], [0.48, -0.91, 0.37], [0.72, -0.97, 0.05], [0.97, -0.9, 0.35], [1.21, 0.56, 0.81], [1.45, 0.92, 0.4], [1.93, 0.6, 0.8]],
  },
  bite: { anim: 'fishBite', once: true, aim: [[0, 0.6, 0.8], [0.28, 0.85, 0.5], [0.84, 0.76, 0.64], [2.2, 0.6, 0.8]] },
  hook: { anim: 'fishTug', once: true, aim: [[0, 0.6, 0.8], [0.24, 0.8, 0.6], [0.5, 0.3, 0.95], [1.9, 0.45, 0.89]] },
  reel: { anim: 'fishReel', aim: [[0, 0.45, 0.89], [0.4, 0.52, 0.85], [0.8, 0.45, 0.89], [1.2, 0.52, 0.85], [1.6, 0.45, 0.89]] },
  fight: { anim: 'fishFight', aim: [[0, 0.4, 0.92], [0.6, 0.22, 0.97], [1.3, 0.5, 0.86], [2.1, 0.2, 0.98], [2.8, 0.3, 0.95], [3.43, 0.4, 0.92]] },
  catch: { anim: 'fishCatch', once: true, aim: [[0, 0.45, 0.89], [1.6, 0.4, 0.92], [2, 0.2, 0.98], [3.2, 0.35, 0.94]] },
};

export function rodAim(motion, time) {
  const { aim } = ROD_MOTIONS[motion] || ROD_MOTIONS.idle;
  const at = aim.length > 1 && !ROD_MOTIONS[motion].once ? time % aim[aim.length - 1][0] : time;
  let index = 0;
  while (index < aim.length - 1 && aim[index + 1][0] <= at) index += 1;
  const from = aim[index];
  const to = aim[Math.min(index + 1, aim.length - 1)];
  const share = to === from ? 0 : (at - from[0]) / (to[0] - from[0]);
  const ahead = from[1] + (to[1] - from[1]) * share;
  const up = from[2] + (to[2] - from[2]) * share;
  const length = Math.hypot(ahead, up) || 1;
  return { ahead: ahead / length, up: up / length };
}

export const FISH_SPECIES = {
  green: { label: 'Zelenáč', kind: 'fish_green', waters: ['lake', 'river'], weight: 10, size: [18, 38], power: 0.25, meat: 1, run: [0.8, 1.5], rest: 0.4, sway: 0.85, nibble: [1.6, 3.4], note: 'Bere na všechno a vždycky se tváří překvapeně.' },
  spark: { label: 'Třpytka', kind: 'fish_micro', waters: ['lake', 'river', 'sea'], weight: 6, size: [6, 14], power: 0.05, meat: 1, run: [0.35, 0.7], rest: 0.1, sway: 2, nibble: [0.7, 1.4], note: 'Drobná rybka, co táhne v hejnech. Na jedno sousto.' },
  gold: { label: 'Zlatěnka', kind: 'fish_gold', waters: ['lake'], weight: 5, size: [22, 46], power: 0.45, meat: 1, best: 'edge', run: [0.7, 1.3], rest: 0.2, sway: 1.1, nibble: [2.2, 4], note: 'Nejradši bere za svítání a za soumraku. Přání neplní.' },
  red: { label: 'Ruměnka', kind: 'fish_red', waters: ['sea', 'lake'], weight: 6, size: [20, 42], power: 0.4, meat: 1, run: [0.7, 1.2], rest: 0.3, sway: 1, nibble: [1.4, 2.8], note: 'Červená až za ušima, které nemá.' },
  silver: { label: 'Stříbřenka', kind: 'fish_blue', waters: ['sea'], weight: 9, size: [24, 48], power: 0.35, meat: 1, run: [0.8, 1.4], rest: 0.3, sway: 1, nibble: [1.6, 3], note: 'Mořská klasika. Ukecanec tvrdí, že je to jeho sestřenice.' },
  striped: { label: 'Páskovec', kind: 'fish_striped', waters: ['sea', 'lake'], weight: 5, size: [30, 62], power: 0.6, meat: 2, run: [0.5, 0.9], rest: 0, sway: 1.6, nibble: [1, 2], note: 'Pruhy ho zeštíhlují. Na vlasci to nepomáhá.' },
  midnight: { label: 'Půlnoční kapr', kind: 'fish_red', waters: ['lake'], weight: 4, size: [52, 88], power: 0.78, meat: 3, only: 'night', run: [2.2, 3.4], rest: 0.3, sway: 0.6, nibble: [3, 5], note: 'Připlouvá jen v noci a tahá jako mezek.' },
  storm: { label: 'Bouřňák', kind: 'fish_blue', waters: ['sea', 'river'], weight: 5, size: [64, 112], power: 0.85, meat: 4, only: 'rain', run: [0.9, 1.6], rest: 0.3, sway: 1, jump: 0.55, nibble: [1.2, 4], note: 'Za deště vyplouvá z hlubin. Vlasec si radši zkontroluj.' },
  giant: { label: 'Stará Bába', kind: 'fish_green', waters: [], weight: 0, size: [138, 162], power: 1, meat: 0, item: 'giant_fish', run: [1, 2], rest: 0.3, sway: 0.85, moods: ['midnight', 'striped', 'storm'], nibble: [3, 6], note: 'Obryně z jezera u rybářského kempu. Prý tu byla dřív než ostrov.' },
};

export const FLOTSAM = [
  { item: 'stick', weight: 5 },
  { item: 'shell', weight: 5 },
  { item: 'twine', weight: 4 },
  { item: 'rope', weight: 2 },
  { item: 'gold', weight: 3, amount: [2, 8] },
  { item: 'rum', weight: 1 },
  { item: 'black_pearl', weight: 0.12, waters: ['sea'] },
];

export const FISHING = {
  castSeconds: { base: 0.55, perMeter: 0.045 },
  reach: [2.5, 9],
  depth: 0.6,
  wait: [3.6, 8],
  waitScale: { bait: 0.65, rain: 0.8, edge: 0.8 },
  nibbleWindow: 0.7,
  scaredWait: 4,
  biteWindow: 1.05,
  flotsamChance: 0.12,
  schoolRange: 3,
  schoolCatches: 4,
  schoolRest: 240,
  schoolPull: 4,
  bestPull: 2.5,
  giantChance: 0.45,
  landSeconds: 0.75,
  showSeconds: 2.6,
};

export const FIGHT = {
  tension: 0.3,
  strain: { base: 0.2, power: 0.75, tired: 0.35, led: 0.75, jump: 1 },
  loosen: 0.62,
  tire: { pace: 0.3, loose: 0.4, base: 0.45, power: 3.1, curve: 1.6 },
  recover: 0.05,
  reel: { fresh: 0.05, tired: 0.37, curve: 1.4, base: 0.7, power: 0.6 },
  drift: 0.035,
  farthest: 1.12,
  slackSeconds: 2.2,
  restSeconds: [0.4, 0.8],
  jumpWarning: 0.5,
  jumpSeconds: 0.75,
  sideReach: 1.9,
};

export const LEARNING_FISH = 3;

export const ANGLER_RANKS = [
  { from: 0, label: 'Suchozemec' },
  { from: 5, label: 'Namočený začátečník' },
  { from: 15, label: 'Rybář z mola' },
  { from: 40, label: 'Postrach hejn' },
  { from: 100, label: 'Šeptač ryb' },
];

export const RANK_EASE = { tighten: 0.07, biteWindow: 0.12, wait: 0.05 };

export function anglerRank(total) {
  return ANGLER_RANKS.reduce((best, rank, index) => (total >= rank.from ? index : best), 0);
}
