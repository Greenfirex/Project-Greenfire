// Luční květiny — seznam druhů a jejich modely. Rostou v trávě i na poličkách útesů a sedají na ně motýli.
// Tvar a barvy má na starosti tools/bl_flowers.py.
import { ASSET_DIRS } from './assetPaths.js';

export const FLOWER_KEYS = ['flower_white', 'flower_yellow', 'flower_pink', 'flower_coral'];

export function flowerModelUrl(key) {
  return `${ASSET_DIRS.plants}${key}.glb`;
}
