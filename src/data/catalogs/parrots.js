// Papoušci — velikost hejna, kde hejna žijí a na čem sedají. Jsou jen pro ozdobu.
// Model má v jednom souboru sedící i letící tvar, zobákem k +Z; skutečnou velikost dopočítá ParrotSystem.
import { ASSET_DIRS } from './assetPaths.js';

export const PARROT = {
  displayName: 'Papoušek',
  description: 'Barevný křikloun, který hlídá celé hejno',
  sizeMin: 0.6,
  sizeMax: 0.75,
  model: `${ASSET_DIRS.parrot}parrot.glb`,
  trees: [
    'tree_kapok', 'tree_fig', 'tree_acacia', 'tree_mangrove_dead', 'tree_palm_a', 'tree_palm_b', 'tree_palm_c',
    'tree_palm_curved_a', 'tree_palm_curved_b', 'tree_palm_curved_c', 'tree_palm_cluster',
  ],
  perches: ['rock_large', 'rock_large_c', 'rock_tall', 'rock_pair', 'rock_jagged', 'log_mossy', 'stump_hollow'],
  flockMin: 2,
  flockMax: 5,
  flockSpacing: 26,
  maxFlocks: 60,
  brushCount: 1,
};
