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
  flapSpeed: 21,
  colors: {
    zones: [
      { part: 'tělo', from: -30, to: 24, value: 0.83 },
      { part: 'krovky', from: 24, to: 95, value: 0.95 },
      { part: 'letky', from: 185, to: 260, value: 0.77 },
    ],
    looks: [
      { name: 'červený', share: 4, paints: ['#d3261d', '#f3b91f', '#1d62c4'] },
      { name: 'žlutomodrý', share: 3, paints: ['#efb01c', '#2f8fd6', '#1b5fc0'] },
      { name: 'zelený', share: 3, paints: ['#3fa038', '#e2492a', '#2472c8'] },
      { name: 'modrý', share: 1.5, paints: ['#2f56cf', '#4f86e6', '#1f3aa0'] },
    ],
  },
};
