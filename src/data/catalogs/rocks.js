// Kameny pro obklad útesů, rámy jeskyní a ohniště: buď model ze sady (ROCK_MODELS), nebo recept,
// ze kterého se geometrie složí rozkouskováním koule (obklad útesů a jeskyní, hroudy).
import { ASSET_DIRS } from './assetPaths.js';

export const ROCK_MODELS = [
  'boulder_small', 'boulder_large', 'boulder_large_c', 'boulder_tall',
];

export function rockModelUrl(key) {
  return ROCK_MODELS.includes(key) ? `${ASSET_DIRS.rocks}${key}.gltf` : null;
}

const DARK_STONE = { texture: 'Rock050_1K-JPG_Color.jpg', normal: 'Rock050_1K-JPG_NormalGL.jpg' };
const CLAY = { texture: 'Ground071_1K-JPG_Color.jpg', normal: 'Ground071_1K-JPG_NormalGL.jpg' };

const ROCK_RECIPES = {
  cliff_stone_wide: {
    ...DARK_STONE,
    seed: 7301,
    size: [1, 0.72, 0.5],
    detail: 2,
    roughness: 0.3,
    uvScale: 0.4,
    tint: [0.94, 0.93, 0.9],
  },
  cliff_stone_tall: {
    ...DARK_STONE,
    seed: 2719,
    size: [0.72, 1, 0.48],
    detail: 2,
    roughness: 0.34,
    uvScale: 0.42,
    tint: [0.9, 0.89, 0.86],
  },
  cliff_stone_slab: {
    ...DARK_STONE,
    seed: 6143,
    size: [1.1, 0.5, 0.46],
    detail: 2,
    roughness: 0.26,
    uvScale: 0.38,
    tint: [0.98, 0.97, 0.93],
  },
  cliff_stone_wide_b: {
    ...DARK_STONE,
    seed: 9157,
    size: [0.92, 0.62, 0.52],
    detail: 2,
    roughness: 0.38,
    uvScale: 0.44,
    tint: [0.86, 0.86, 0.84],
  },
  cliff_stone_tall_b: {
    ...DARK_STONE,
    seed: 1483,
    size: [0.58, 0.92, 0.44],
    detail: 2,
    roughness: 0.4,
    uvScale: 0.36,
    tint: [1, 0.98, 0.93],
  },
  cliff_stone_block: {
    ...DARK_STONE,
    seed: 8263,
    size: [0.78, 0.78, 0.5],
    detail: 2,
    roughness: 0.22,
    uvScale: 0.46,
    tint: [0.91, 0.9, 0.86],
  },
  cliff_stone_ledge: {
    ...DARK_STONE,
    seed: 3307,
    detail: 2,
    roughness: 0.3,
    uvScale: 0.4,
    tint: [0.95, 0.93, 0.88],
    parts: [
      { seed: 3307, size: [0.85, 0.42, 0.46], offset: [-0.3, 0, 0] },
      { seed: 5519, size: [0.6, 0.5, 0.42], offset: [0.55, 0.22, 0] },
    ],
  },
  cliff_stone_stack: {
    ...DARK_STONE,
    seed: 7741,
    detail: 2,
    roughness: 0.34,
    uvScale: 0.42,
    tint: [0.88, 0.87, 0.84],
    parts: [
      { seed: 7741, size: [0.7, 0.55, 0.46], offset: [0, 0, 0] },
      { seed: 2293, size: [0.5, 0.5, 0.4], offset: [0.18, 0.62, 0] },
    ],
  },
  cliff_stone_crag_a: {
    ...DARK_STONE, seed: 4127, size: [0.8, 1.15, 0.6], detail: 3, roughness: 0.2, cuts: 11, uvScale: 0.4, tint: [1, 1, 1],
  },
  cliff_stone_crag_b: {
    ...DARK_STONE, seed: 9643, detail: 2, roughness: 0.22, cuts: 10, uvScale: 0.4, tint: [1, 1, 1],
    parts: [
      { seed: 9643, size: [0.62, 1.2, 0.56], offset: [-0.24, 0, 0] },
      { seed: 5171, size: [0.5, 0.8, 0.5], offset: [0.46, 0, 0.06] },
    ],
  },
  cliff_stone_crag_c: {
    ...DARK_STONE, seed: 3391, detail: 2, roughness: 0.2, cuts: 12, uvScale: 0.4, tint: [1, 1, 1],
    parts: [
      { seed: 3391, size: [0.92, 0.72, 0.58], offset: [0, 0, 0] },
      { seed: 6229, size: [0.7, 0.66, 0.5], offset: [0.12, 0.72, -0.04] },
    ],
  },
  cliff_clod_crag_a: {
    ...CLAY, seed: 7577, size: [0.84, 1.1, 0.58], detail: 3, roughness: 0.2, cuts: 7, uvScale: 0.42, tint: [1, 1, 1],
  },
  cliff_clod_crag_b: {
    ...CLAY, seed: 2851, detail: 2, roughness: 0.2, cuts: 6, uvScale: 0.42, tint: [1, 1, 1],
    parts: [
      { seed: 2851, size: [0.9, 0.7, 0.56], offset: [0, 0, 0.04] },
      { seed: 6863, size: [0.72, 0.7, 0.5], offset: [-0.14, 0.7, 0] },
    ],
  },
  cliff_clod_round: {
    ...CLAY,
    seed: 6611,
    size: [0.9, 0.7, 0.5],
    detail: 2,
    roughness: 0.16,
    uvScale: 0.45,
    tint: [0.95, 0.92, 0.88],
  },
  cliff_clod_wide: {
    ...CLAY,
    seed: 2087,
    size: [1.05, 0.55, 0.48],
    detail: 2,
    roughness: 0.14,
    uvScale: 0.42,
    tint: [0.9, 0.87, 0.82],
  },
  cliff_clod_tall: {
    ...CLAY,
    seed: 4759,
    size: [0.66, 0.9, 0.46],
    detail: 2,
    roughness: 0.18,
    uvScale: 0.44,
    tint: [1, 0.96, 0.9],
  },
  cliff_clod_pair: {
    ...CLAY,
    seed: 8329,
    detail: 2,
    roughness: 0.15,
    uvScale: 0.44,
    tint: [0.92, 0.89, 0.84],
    parts: [
      { seed: 8329, size: [0.7, 0.5, 0.46], offset: [-0.25, 0, 0] },
      { seed: 1151, size: [0.55, 0.45, 0.42], offset: [0.5, 0.18, 0] },
    ],
  },
};

export function getRockRecipe(key) {
  return ROCK_RECIPES[key] || null;
}
