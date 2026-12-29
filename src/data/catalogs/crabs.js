// Krabi na pláži — velikost, hustota na písku a cesta k modelu. Jsou jen pro ozdobu.
// Model je připravený klepety k +Z a široký 1 m; skutečnou šířku dopočítá CrabSystem.
import { ASSET_DIRS } from './assetPaths.js';

export const CRAB = {
  displayName: 'Krab',
  description: 'Plachý obyvatel pláže',
  sizeMin: 0.16,
  sizeMax: 0.4,
  model: `${ASSET_DIRS.crab}crab.glb`,
  sandFloor: 'floor_sand',
  beachShare: 0.06,
  beachReach: 4,
  brushCount: 2,
  maxCount: 260,
  colors: {
    zones: [
      { part: 'krunýř', from: -5, to: 48, value: 0.82 },
    ],
    looks: [
      { name: 'oranžový', share: 5, paints: ['#d1682f'] },
      { name: 'tmavě oranžový', share: 3, paints: ['#c6562b'] },
      { name: 'načervenalý', share: 2, paints: ['#bb4529'] },
    ],
  },
};
