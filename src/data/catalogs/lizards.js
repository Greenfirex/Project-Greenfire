// Ještěrky na souši — velikost, kde se objeví a pod čím se schovají. Jsou jen pro ozdobu.
// Model je připravený čumákem k +Z a dlouhý 1 m i s ocasem; skutečnou délku dopočítá LizardSystem.
import { ASSET_DIRS } from './assetPaths.js';

export const LIZARD = {
  displayName: 'Ještěrka',
  description: 'Vyhřívá se na slunci, před kroky mizí pod listy',
  sizeMin: 0.42,
  sizeMax: 0.7,
  model: `${ASSET_DIRS.lizard}lizard.glb`,
  floors: ['floor_grass', 'floor_jungle', 'floor_gravel', 'floor_clay'],
  covers: [
    'bush', 'bush_round', 'bush_small', 'bush_bramble', 'bush_monstera', 'bush_monstera_small', 'bush_monstera_large',
    'elephant_ear_a', 'elephant_ear_b', 'fern_meshy', 'thicket_a', 'thicket_b', 'log_mossy', 'stump_hollow',
    'rock_small', 'rock_tall', 'rock_large', 'rock_large_c', 'rock_pair', 'rock_jagged',
  ],
  coverShare: 0.12,
  brushCount: 1,
  maxCount: 500,
  dayFrom: 0.35,
  rainLimit: 0.15,
};
