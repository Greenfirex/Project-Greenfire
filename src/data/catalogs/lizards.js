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
  colors: {
    zones: [
      { part: 'tělo', from: 10, to: 105, value: 0.52 },
      { part: 'ocas', from: 150, to: 215, value: 0.65 },
    ],
    looks: [
      { name: 'bronzová', share: 4, paints: ['#80702f', '#1fa7a0'] },
      { name: 'zelená', share: 3, paints: ['#527d38', '#7f9f42'] },
      { name: 'písková', share: 2.5, paints: ['#a88a5e', '#c98a45'] },
      { name: 'tmavá', share: 2, paints: ['#4a4440', '#2f6fd0'] },
      { name: 'rezavá', share: 2, paints: ['#8c4a2c', '#b8643a'] },
    ],
  },
};
