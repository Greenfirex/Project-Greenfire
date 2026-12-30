// Rackové na pobřeží — velikost hejna, kde žijí a na čem sedají. Jsou jen pro ozdobu.
// Model má v jednom souboru stojící i letící tvar, zobákem k +Z; skutečnou velikost dopočítá GullSystem.
import { ASSET_DIRS } from './assetPaths.js';

export const GULL = {
  displayName: 'Racek',
  description: 'Hlídá pláž a každou odloženou svačinu',
  sizeMin: 0.6,
  sizeMax: 0.72,
  model: `${ASSET_DIRS.gull}gull.glb`,
  sandFloor: 'floor_sand',
  perches: [
    'rock_large', 'rock_large_c', 'rock_tall', 'rock_pair', 'rock_jagged', 'wood_log_a', 'wood_log_b', 'wood_log_c',
    'driftwood_palm_a',
  ],
  piers: ['harbor_walks'],
  feathers: ['#f1efe8', '#8f9ba4', '#dcdcd6'],
  flapSpeed: 13,
  flockMin: 2,
  flockMax: 5,
  flockSpacing: 28,
  maxFlocks: 40,
  brushCount: 1,
};
