// Vážky u jezer a řek — velikost, na co sedají, kolik jich je a jaké mají barvy. Jsou jen pro ozdobu.
// Model má rozpětí křídel přes 1 m a hlavu k +Z; skutečnou velikost dopočítá DragonflySystem.
import { ASSET_DIRS } from './assetPaths.js';

export const DRAGONFLY = {
  displayName: 'Vážka',
  description: 'Loví nad hladinou jezer a řek',
  sizeMin: 0.18,
  sizeMax: 0.3,
  model: `${ASSET_DIRS.dragonfly}dragonfly.glb`,
  stalks: ['reed_low', 'reed_tall', 'cattail'],
  shoreShare: 0.09,
  swampShare: 0.16,
  brushCount: 2,
  maxCount: 160,
  dayFrom: 0.45,
  rainLimit: 0.1,
  colors: {
    zones: [
      { part: 'tělo', from: 185, to: 235, value: 0.84 },
    ],
    looks: [
      { name: 'modrá', share: 4, paints: ['#2f86d6'] },
      { name: 'zelená', share: 2.5, paints: ['#3aa655'] },
      { name: 'červená', share: 2, paints: ['#c8372c'] },
      { name: 'zlatá', share: 1.5, paints: ['#d99a2b'] },
    ],
  },
};
