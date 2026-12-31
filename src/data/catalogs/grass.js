// Druhy travnatého porostu — jak vypadají, jak vysoké rostou a kolik jich roste na buňce.
// Tady je i rozhodnutí, který druh kam patří a co která předvolba štětce zaseje.
import { ASSET_DIRS } from './assetPaths.js';

const PLANT_DIR = ASSET_DIRS.plants;

export const GRASS_TYPES = {
  coastal: {
    spring: 11,
    grass: true,
    label: 'Pobřežní tráva',
    models: ['grass_coastal.glb'],
    height: 0.55,
    perCell: { low: 2, medium: 4, high: 6 },
    tint: [0.39, 0.52, 0.27],
    gain: 1.1,
  },
  dry: {
    spring: 12,
    grass: true,
    label: 'Suchá pobřežní tráva',
    models: ['grass_coastal.glb'],
    height: 0.75,
    perCell: { low: 2, medium: 4, high: 6 },
    tint: [0.92, 0.62, 0.46],
    gain: 1,
  },
  broadleaf: {
    spring: 8,
    grass: true,
    wideLeaves: true,
    label: 'Širokolistý trs',
    models: ['grass_broadleaf.glb'],
    height: 0.5,
    perCell: { low: 2, medium: 4, high: 5 },
    tint: [0.93, 0.89, 0.47],
    gain: 1.2,
  },
  cushion: {
    spring: 10,
    grass: true,
    wideLeaves: true,
    label: 'Nízký polštářek',
    models: ['grass_cushion.glb'],
    height: 0.32,
    perCell: { low: 2, medium: 4, high: 6 },
    tint: [0.33, 0.42, 1],
    gain: 1.1,
    saturation: 0.78,
    variety: 1,
  },
  fern: {
    spring: 7,
    label: 'Kapradina',
    models: ['fern.glb'],
    height: 0.38,
    perCell: { low: 1, medium: 2, high: 3 },
    tint: [4.8, 0.85, 7.0],
    gain: 1.5,
    variety: 1,
  },
  daisy: {
    label: 'Kopretiny',
    models: ['flowers_daisy.glb'],
    height: 0.45,
    perCell: { low: 1, medium: 1, high: 1 },
    tint: [1, 1, 1],
    gain: 1,
  },
  meadow_flowers: {
    label: 'Kopretiny s pryskyřníky',
    models: ['flowers_meadow.glb'],
    height: 0.4,
    perCell: { low: 1, medium: 1, high: 1 },
    tint: [1, 1, 1],
    gain: 1,
  },
  bromeliad: {
    label: 'Bromélie',
    models: ['bromeliad.glb'],
    height: 0.2,
    perCell: { low: 1, medium: 1, high: 1 },
    tint: [0.76, 0.86, 0.63],
    gain: 1,
  },
  heliconia: {
    label: 'Heliconia',
    models: ['heliconia.glb'],
    height: 1.3,
    perCell: { low: 1, medium: 1, high: 1 },
    tint: [0.56, 0.69, 0.31],
    gain: 1,
    sway: 0.35,
  },
};

export const GRASS_CLUMP_SIZE = {
  min: 0.5,
  max: 1.5,
  skew: 1.7,
};

export const GRASS_COVER = {
  height: 0.28,
  perCell: { low: 50, medium: 115, high: 190 },
  tint: [0.52, 0.72, 0.4],
};

export const GRASS_FRINGE = {
  perMeter: { low: 3, medium: 6, high: 9 },
  floors: ['floor_grass', 'floor_jungle'],
  tint: [0.6, 0.68, 0.4],
  shapes: 3,
  blades: 7,
  bladeWidth: 0.03,
  spread: 0.26,
  reach: 0.26,
  hang: 0.34,
  inset: 0.1,
  patchNoise: 1.7,
  sparse: 0.6,
};

export const GRASS_EDGE = {
  band: 0.6,
  bandNoise: 2.3,
  spill: 0.3,
  spillDepth: 0.8,
};

export const GRASS_WILD = {
  floors: ['floor_grass'],
  island: 9,
  ragged: 2.1,
  from: 0.52,
  full: 0.74,
  border: 0.9,
  perCell: { low: 28, medium: 65, high: 110 },
  coverSize: 0.75,
  tufts: { chance: 0.75, most: 4, weights: { coastal: 7, cushion: 2, broadleaf: 1 } },
  flowers: { patch: 7, from: 0.7, chance: 0.4, weights: { daisy: 1, meadow_flowers: 1 } },
};

export const GRASS_GROUND = {
  file: 'Grass001_1K-JPG_Color.jpg',
  tile: 5.5,
  gain: 1.45,
  shade: 0.85,
};

export function grassGroundUrl() {
  return `${ASSET_DIRS.textures}${GRASS_GROUND.file}`;
}

export const GRASS_ORDER = Object.keys(GRASS_TYPES);

export const GRASS_MIXES = {
  auto: { label: 'Automaticky', weights: null },
  coastal: { label: 'Pobřežní', weights: { coastal: 7, cushion: 3 } },
  meadow: { label: 'Louka', weights: { broadleaf: 4, cushion: 5 } },
  ferns: { label: 'Kapradiny', weights: { fern: 6, cushion: 3 } },
  windswept: { label: 'Ošlehaný útes', weights: { dry: 6, coastal: 3 } },
  jungle: { label: 'Džungle', weights: { fern: 1 } },
};

export const GRASS_FLOORS = {
  floor_grass: {
    mix: 'meadow',
    accents: { chance: 0.07, weights: { daisy: 1, meadow_flowers: 1 } },
  },
  floor_jungle: {
    mix: 'jungle',
    edge: 'fern',
    shade: 0.25,
    cover: false,
    accents: { chance: 0.12, weights: { bromeliad: 3, heliconia: 1 } },
    meadowFlowers: false,
  },
};

export function grassFloor(floorKey) {
  return GRASS_FLOORS[floorKey] || GRASS_FLOORS.floor_grass;
}

export function grassModelUrls() {
  return GRASS_ORDER.map((key) => ({ species: key, url: `${PLANT_DIR}${GRASS_TYPES[key].models[0]}` }));
}

export function grassStartupUrls() {
  const list = [];
  for (const key of GRASS_ORDER) {
    const type = GRASS_TYPES[key];
    for (const file of type.models) list.push(`${PLANT_DIR}${file}`);
  }
  return list;
}
