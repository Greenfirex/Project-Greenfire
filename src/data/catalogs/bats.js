// Netopýři v jeskyních a u jejich vchodů — velikost, kolik jich visí pohromadě a kdy vylétají. Jsou jen pro ozdobu.
// Model má v sobě visící i letící tvar, hlavu k +Z; skutečnou velikost dopočítá BatSystem.
import { ASSET_DIRS } from './assetPaths.js';

export const BAT = {
  displayName: 'Netopýr',
  description: 'Ve dne visí v jeskyni, v noci loví venku',
  sizeMin: 0.75,
  sizeMax: 1.05,
  model: `${ASSET_DIRS.bat}bat.glb`,
  groupMin: 3,
  groupMax: 6,
  groupSpacing: 5,
  maxGroups: 26,
  leastCeiling: 2.9,
  nightBelow: 0.35,
  rainLimit: 0.3,
  flapSpeed: 24,
};
