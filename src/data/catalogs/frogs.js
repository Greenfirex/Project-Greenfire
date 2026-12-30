// Žáby u vody — velikost, kde žijí, kolik jich je a jaké mají barvy. Jsou jen pro ozdobu.
// Model má v sobě sedící i skákající tvar, čumák k +Z; skutečnou velikost dopočítá FrogSystem.
import { ASSET_DIRS } from './assetPaths.js';

export const FROG = {
  displayName: 'Žába',
  description: 'Sedí na břehu, před kroky skočí do vody',
  sizeMin: 0.18,
  sizeMax: 0.3,
  model: `${ASSET_DIRS.frog}frog.glb`,
  swampFrom: 0.3,
  swampShare: 0.2,
  lakeShare: 0.22,
  riverShare: 0.05,
  brushCount: 1,
  maxCount: 220,
  colors: {
    zones: [
      { part: 'kůže', from: 65, to: 120, value: 0.6 },
    ],
    looks: [
      { name: 'zelená', share: 4, paints: ['#6fa02c'] },
      { name: 'olivová', share: 3, paints: ['#75722f'] },
      { name: 'hnědá', share: 2.5, paints: ['#86623a'] },
      { name: 'světlá', share: 1.5, paints: ['#93b83c'] },
    ],
  },
};
