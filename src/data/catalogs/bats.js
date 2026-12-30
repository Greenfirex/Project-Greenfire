// Netopýři v jeskyních a u jejich vchodů — velikost, kolik jich žije pohromadě a kdy vylétají. Jsou jen pro ozdobu.
// Model má v sobě visící i letící tvar, hlavu k +Z; skutečnou velikost dopočítají jejich systémy.
import { ASSET_DIRS } from './assetPaths.js';

export const BAT = {
  displayName: 'Netopýr',
  description: 'Ve dne visí v jeskyni, v noci loví venku',
  sizeMin: 0.36,
  sizeMax: 0.53,
  model: `${ASSET_DIRS.bat}bat.glb`,
  groupMin: 3,
  groupMax: 6,
  groupSpacing: 5,
  maxGroups: 26,
  leastCeiling: 2.9,
  huntersMin: 2,
  huntersMax: 3,
  nightBelow: 0.35,
  rainLimit: 0.3,
  flapSpeed: 34,
};
