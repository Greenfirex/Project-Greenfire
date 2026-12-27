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
const BLACK_STONE = { texture: 'Rock063_1K-JPG_Color.jpg', normal: 'Rock063_1K-JPG_NormalGL.jpg' };

const RUST = [1.5, 0.72, 0.38];
const DARK_RUST = [1.05, 0.46, 0.26];

const ROCK_RECIPES = {
  iron_vein_a: {
    ...DARK_STONE,
    detail: 2,
    roughness: 0.3,
    uvScale: 0.42,
    tint: [0.82, 0.8, 0.78],
    parts: [
      { seed: 4201, size: [0.72, 0.62, 0.5], offset: [-0.2, -0.1, -0.1] },
      { seed: 4202, size: [0.55, 0.48, 0.44], offset: [0.48, -0.1, -0.04] },
      { seed: 4203, size: [0.52, 0.46, 0.4], offset: [0.12, 0.58, -0.12] },
      { seed: 4211, size: [0.26, 0.2, 0.17], offset: [-0.42, 0.34, 0.27], tint: RUST, ore: true },
      { seed: 4212, size: [0.2, 0.17, 0.16], offset: [-0.08, 0.12, 0.36], tint: DARK_RUST, ore: true },
      { seed: 4213, size: [0.22, 0.2, 0.17], offset: [0.46, 0.2, 0.35], tint: RUST, ore: true },
      { seed: 4214, size: [0.24, 0.18, 0.16], offset: [0.1, 0.78, 0.22], tint: RUST, ore: true },
      { seed: 4215, size: [0.13, 0.12, 0.12], offset: [0.36, 0.58, 0.2], tint: DARK_RUST, ore: true },
      { seed: 4216, size: [0.14, 0.12, 0.12], offset: [-0.2, 0.62, 0.2], tint: DARK_RUST, ore: true },
    ],
  },
  iron_vein_b: {
    ...DARK_STONE,
    detail: 2,
    roughness: 0.32,
    uvScale: 0.4,
    tint: [0.82, 0.8, 0.78],
    parts: [
      { seed: 5301, size: [0.6, 0.78, 0.48], offset: [0.16, -0.1, -0.1] },
      { seed: 5302, size: [0.5, 0.42, 0.44], offset: [-0.46, -0.1, -0.02] },
      { seed: 5303, size: [0.44, 0.4, 0.36], offset: [-0.2, 0.46, -0.12] },
      { seed: 5311, size: [0.2, 0.28, 0.17], offset: [0.28, 0.36, 0.28], tint: RUST, ore: true },
      { seed: 5312, size: [0.17, 0.2, 0.15], offset: [0.06, 0.74, 0.24], tint: RUST, ore: true },
      { seed: 5313, size: [0.22, 0.18, 0.17], offset: [-0.46, 0.14, 0.34], tint: RUST, ore: true },
      { seed: 5314, size: [0.16, 0.14, 0.14], offset: [0.02, 0.1, 0.32], tint: DARK_RUST, ore: true },
      { seed: 5315, size: [0.15, 0.14, 0.13], offset: [-0.26, 0.64, 0.18], tint: DARK_RUST, ore: true },
    ],
  },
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
  cliff_black_mass: {
    ...BLACK_STONE,
    seed: 7927,
    detail: 2,
    roughness: 0.28,
    uvScale: 0.42,
    tint: [0.3, 0.31, 0.3],
    parts: [
      { seed: 7081, size: [0.8, 0.35, 0.74], offset: [-0.45, 0, -0.4] },
      { seed: 7082, size: [0.66, 0.28, 0.58], offset: [0.44, 0, -0.38] },
      { seed: 7083, size: [0.7, 0.4, 0.62], offset: [-0.34, 0.18, 0.44] },
      { seed: 7084, size: [0.56, 0.32, 0.54], offset: [0.42, 0.2, 0.4] },
      { seed: 7085, size: [0.6, 0.44, 0.62], offset: [0.04, 0.38, -0.04] },
      { seed: 7086, size: [0.5, 0.36, 0.48], offset: [-0.2, 0.62, 0.22] },
      { seed: 7087, size: [0.42, 0.38, 0.4], offset: [0.28, 0.68, -0.14] },
    ],
  },
  cliff_black_pile: {
    ...BLACK_STONE,
    seed: 2749,
    detail: 2,
    roughness: 0.26,
    uvScale: 0.55,
    tint: [0.28, 0.29, 0.28],
    parts: [
      { seed: 7121, size: [0.54, 0.4, 0.5], offset: [-0.3, 0, -0.2] },
      { seed: 7122, size: [0.44, 0.3, 0.4], offset: [0.24, 0, 0.04] },
      { seed: 7123, size: [0.36, 0.28, 0.34], offset: [-0.04, 0.3, 0.3] },
      { seed: 7124, size: [0.28, 0.22, 0.26], offset: [0.36, 0.32, 0.26] },
      { seed: 7125, size: [0.2, 0.2, 0.2], offset: [-0.36, 0.22, 0.32] },
    ],
  },
};

export function getRockRecipe(key) {
  return ROCK_RECIPES[key] || null;
}
