// Motýli u květin — velikost, u čeho žijí, kolik jich je a jaké mají barvy. Jsou jen pro ozdobu.
// Model má rozpětí křídel 1 m a hlavu k +Z; skutečnou velikost dopočítá ButterflySystem.
import { ASSET_DIRS } from './assetPaths.js';
import { FLOWER_KEYS } from './flowers.js';

export const BUTTERFLY = {
  displayName: 'Motýl',
  description: 'Poletuje od květu ke květu',
  sizeMin: 0.22,
  sizeMax: 0.34,
  model: `${ASSET_DIRS.butterfly}butterfly.glb`,
  blooms: [...FLOWER_KEYS, 'bush'],
  bloomShare: 0.35,
  brushCount: 2,
  maxCount: 320,
  dayFrom: 0.45,
  rainLimit: 0.1,
  colors: {
    zones: [
      { part: 'křídla', from: 5, to: 50, value: 0.88 },
      { part: 'skvrny', from: 190, to: 245, value: 0.77 },
    ],
    looks: [
      { name: 'oranžový', share: 3, paints: ['#d97420', '#2f6fc4'] },
      { name: 'modrý', share: 2.5, paints: ['#2f7fd8', '#9fd4f2'] },
      { name: 'žlutý', share: 3, paints: ['#ecc93a', '#d9702a'] },
      { name: 'bílý', share: 2.5, paints: ['#ece6d6', '#8fa3b5'] },
      { name: 'růžový', share: 1.5, paints: ['#cf5f8c', '#f0d9a0'] },
    ],
  },
};
