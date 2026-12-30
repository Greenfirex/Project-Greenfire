// Stavby skládané z dílů na mřížce — rozměr v buňkách, kamenná základna, zarostlé ruiny, lodní trup, chýše z listí nebo prkenná podlaha a stěny z klád s otvory.
// Strany a otvory jsou v neotočené stavbě; otočení z mapy se použije na celek. Plán je v DEV.md, sekce „Stavby".
import { ASSET_DIRS, PLANKS_TEXTURE, PLANKS_TEXTURE_PLANKS, ROPE_TEXTURE, ROPE_TEXTURE_TILE, LOG_TEXTURE, LOG_NORMAL, POLE_TEXTURE, POLE_NORMAL, CLIFF_TEXTURE, CLIFF_NORMAL, RUIN_MODEL } from './assetPaths.js';
import { LOG_END_COLORS, VOODOO_COLORS, POTION_GLOW } from './furniture.js';
import { CELL_SIZE } from '../../utils/gridMath.js';

const GOBLIN_TOTEM = { model: `${ASSET_DIRS.props}goblin_camp/goblin_totem.glb`, sink: 0.15, block: 0.3 };

const TOTEM_RING = 5;

function onRing(degrees) {
  const angle = (degrees * Math.PI) / 180;
  const [x, z] = [Math.cos(angle) * TOTEM_RING, Math.sin(angle) * TOTEM_RING];
  return { at: [x, z], outward: Math.atan2(x, z) };
}

function ringTotem(degrees, scale) {
  const { at, outward } = onRing(degrees);
  return { ...GOBLIN_TOTEM, at, yaw: outward + Math.PI, scale };
}

function ringStone(degrees, size, lean, moss, taper, slant) {
  const { at, outward } = onRing(degrees);
  return { at, yaw: outward, lean, taper, slant, tiers: [[...size, moss]] };
}

const HUT_AGE = {
  moss: [0.32, 0.36, 0.2],
  mossAmount: 0.35,
  mossHeight: 0.6,
  grime: 0.35,
  noiseScale: 1.6,
  bleach: [1, 1, 1],
  bleachAmount: 0,
  bleachScale: 1,
  streak: 0,
  streakScale: 1,
};

const HUT_STICKS = {
  texture: POLE_TEXTURE,
  normal: POLE_NORMAL,
  tile: 0.8,
  tint: [0.62, 0.53, 0.42],
};

const HUT_FRONDS = {
  texture: `${ASSET_DIRS.textures}palm_frond.png`,
  width: 0.4,
  shadeSpread: 0.3,
  colors: [[0.9, 0.69, 0.78], [1, 0.62, 0.78], [0.8, 0.72, 0.78], [0.85, 0.66, 0.7], [1.05, 0.66, 0.7]],
};

const HUT_BED = { spread: [0.2, 0.4], yaw: Math.PI / 2, length: [0.8, 1], fronds: 3 };

const HUT_GREENER = { hue: 84, from: 50, spread: 0.7, saturation: 1.25, lift: 0.95 };

const GOBLIN_HUT = {
  displayName: 'Goblinská chýše',
  mapSite: 'goblin_camp',
  width: 2,
  depth: 2,
  age: HUT_AGE,
  hut: {
    lift: 0,
    model: { src: `${ASSET_DIRS.props}goblin_hut/goblin_hut_a.glb`, width: 2.4, stretch: 1.15, cut: 0.6, sink: 0.1, greener: HUT_GREENER },
    doorWidth: 1.4,
    porch: 0.8,
    sticks: HUT_STICKS,
    fronds: HUT_FRONDS,
    beds: [{ ...HUT_BED, at: [-0.55, -0.5] }, { ...HUT_BED, at: [0.55, -0.5] }],
  },
};

const RUIN_AGE = {
  moss: [0.3, 0.4, 0.22],
  mossAmount: 0.8,
  mossHeight: 1.2,
  grime: 0.5,
  noiseScale: 1.4,
  bleach: [1, 1, 1],
  bleachAmount: 0,
  bleachScale: 1,
  streak: 0.45,
  streakScale: 3.5,
};

const RUIN_STONE = {
  texture: CLIFF_TEXTURE,
  normal: CLIFF_NORMAL,
  tile: 1.6,
  lift: 0,
  stepKey: 'stone',
  tint: [0.98, 0.96, 0.88],
  slabTint: [0.92, 0.9, 0.82],
  shadeSpread: 0.28,
  weather: 1,
  tilt: 0.04,
  block: {
    course: 0.36,
    length: 0.78,
    gap: 0.03,
    sink: 0.35,
  },
  wall: {
    model: RUIN_MODEL,
    scale: 1.45,
    height: [0.85, 1],
    floor: 0.35,
    broken: 0.45,
    rowStep: 0.8,
    overlap: 0.06,
    jut: 0.02,
    shadeSpread: 0.15,
    fallen: 0.2,
  },
  fallen: { out: [0.2, 1.6], size: [0.6, 1], sink: 0.3, tilt: 0.7 },
  arch: { pillar: 0.62, voussoir: 0.38, stone: 0.42, cap: 0.3, capStone: 0.7, capMissing: 0.25 },
  column: { radius: 0.26, drum: 0.55, plinth: 0.34, capital: 0.28 },
  slab: { size: 0.8, thickness: 0.14, gap: 0.035, lift: 0.03, cracked: 0.15, sink: 0.06, tilt: 0.06 },
  step: { rise: 0.22, run: 0.34, piece: 0.75, nose: 0.04, missing: 0.08, cracked: 0.2, sink: 0.05 },
  vines: { chance: 0.22, gap: 0.05, minDrop: 0.9 },
};

const RUIN_GROWTH = {
  nearWall: 1,
  open: 0.08,
  holes: { chance: 0.85, species: ['fern', 'broadleaf', 'cushion'], size: [0.8, 1.4] },
  corner: { count: 2, radius: 0.7, species: ['fern', 'broadleaf'], size: [1, 1.5] },
  top: { chance: 0.18, species: ['fern', 'cushion'], size: [0.6, 1] },
  foot: { step: 0.55, chance: 0.6, out: [0, 0.5], species: ['fern', 'broadleaf', 'cushion'], size: [0.8, 1.5] },
  fallen: { chance: 0.35, species: ['fern', 'cushion'], size: [0.7, 1.2] },
};

const CABIN_LOGS = {
  texture: LOG_TEXTURE,
  normal: LOG_NORMAL,
  tile: 1.2,
  log: 0.28,
  logSpread: 0.18,
  sag: 0.09,
  bow: 0.08,
  taper: 0.2,
  bulge: 0.07,
  lift: 0.05,
  segments: 8,
  logSides: 10,
  shadeSpread: 0.22,
  tint: [0.88, 0.86, 0.62],
  weather: 1,
  ends: LOG_END_COLORS,
};

const CABIN_FLOOR = {
  texture: PLANKS_TEXTURE,
  tile: 2,
  texturePlanks: PLANKS_TEXTURE_PLANKS,
  lift: 0.3,
  tint: [0.5, 0.43, 0.36],
  shadeSpread: 0.3,
  plank: 0.24,
  gap: 0.012,
  thickness: 0.04,
  warp: 0.012,
  tilt: 0.02,
  pieceMin: 1.4,
  pieceMax: 3.4,
  missing: 0.035,
  broken: 0.08,
  rotten: 0.08,
  rotSag: 0.06,
  joist: 0.09,
  joistSpacing: 1.3,
  post: 0.2,
  postSpacing: 2,
  postInset: 0.2,
  postSink: 0.25,
  postLean: 0.12,
  stepKey: 'planks',
};

const HARBOR_AGE = {
  moss: [0.46, 0.5, 0.3],
  mossAmount: 0.3,
  mossHeight: 0.7,
  grime: 0.45,
  noiseScale: 1.3,
  bleach: [1.25, 1.2, 1.05],
  bleachAmount: 0.8,
  bleachScale: 1.1,
  streak: 0.45,
  streakScale: 4.5,
};

export const ROPE_BRIDGE_WOOD = { tint: [0.86, 0.6, 0.38], shadeSpread: 0.4 };
const HARBOR_FLOOR = { ...CABIN_FLOOR, ...ROPE_BRIDGE_WOOD, missing: 0.012, broken: 0.03, rotten: 0.04, rotSag: 0.04 };

const HARBOR_RAIL = { height: 0.95, low: 0.48, radius: 0.05, post: 0.085, lean: 0.07, spacing: 2, missing: 0.06, broken: 0.12, fallTo: 0.6 };

const HARBOR_STAIRS = {
  rise: 0.23, log: 0.075, missing: 0.02, broken: 0.06, brokenDrop: 0.08, postStep: 1.4, postSink: 0.25, rail: HARBOR_RAIL,
  treads: { ...HARBOR_FLOOR, missing: 0, broken: 0.02, rotten: 0.03, thickness: 0.05, pieceMin: 3, pieceMax: 4, moss: 0.3 },
};

const HARBOR_BOARDWALK = {
  floor: HARBOR_FLOOR,
  rail: HARBOR_RAIL,
  railDrop: 1.2,
  railReach: 0.3,
  stairStyle: HARBOR_STAIRS,
  bollard: { radius: 0.14, height: 0.6, sink: 0.4, lean: 0.06 },
};

const BRANCH_RAIL = { ...HARBOR_RAIL, height: 0.88, spacing: 1.65, lean: 0.11, missing: 0, broken: 0, binding: [0.63, 0.54, 0.25] };

export const POLE_WALK = {
  ...HARBOR_BOARDWALK,
  rail: BRANCH_RAIL,
  logs: { ...CABIN_LOGS, tint: [0.83, 0.64, 0.43], segments: 4, logSides: 8, sag: 0.016, lift: 0.012, bow: 0.018, taper: 0.08 },
  floor: { ...CABIN_FLOOR, poles: 0.19, thickness: 0.18 },
  stairStyle: { ...HARBOR_STAIRS, rail: BRANCH_RAIL, treads: null, broken: 0, missing: 0, log: 0.085, fillRun: true },
};

const VILLAGE_BOARDWALK = {
  ...POLE_WALK,
  canoe: [15.4, 0],
  drums: [[3.15, -2.57, 0.39], [2.4, -2.92, 0.28]],
  gate: [6, 9, -16],
};

const CABIN_ROOF = {
  model: `${ASSET_DIRS.props}cabin_roof/cabin_roof.glb`,
  length: 6.8,
  width: 4.7,
  over: [0.55, 0.5],
  pitch: 0.78,
  thatch: 0.35,
  vineStep: 0.55,
  vineChance: 0.5,
};


const HARBOR_ROOF = {
  over: [0.45, 0.5],
  slope: 0.6,
  vineStep: 0.55,
  vineChance: 0.15,
  planks: {
    ...HARBOR_FLOOR, tint: [0.6, 0.51, 0.42], shadeSpread: 0.3, plank: 0.26, gap: 0.018, thickness: 0.035, pieceMin: 1.4, pieceMax: 2.6,
    missing: 0.025, broken: 0.05, sag: 0.03, moss: 0.55, rafter: 0.065, rafterSpacing: 1.1, ridge: 0.11,
  },
};

const PIRATE_DOOR = {
  openHint: 'otevřít Dveře',
  closeHint: 'zavřít Dveře',
  thickness: 0.045,
  plank: 0.17,
  gap: 0.01,
  inset: 0.05,
  gapTop: 0.06,
  ragged: 0.06,
  warp: 0.02,
  battens: [0.22, 0.78],
  batten: 0.11,
  battenThick: 0.03,
  tint: [0.66, 0.57, 0.47],
  shadeSpread: 0.2,
  tile: 1.2,
  swing: 1.75,
  seconds: 0.6,
};

const HARBOR_WALLS = {
  ...CABIN_LOGS,
  door: { ...PIRATE_DOOR, startOpen: true },
  sides: ['north', 'south', 'west', 'east'],
  spacing: 0.84,
  height: 2.3,
  overhang: 0.34,
  endSpread: 0.26,
  brokenTop: 0,
  cutSpread: 0.12,
  ringSeat: 0.84,
  insideCut: 1.1,
  vineStep: 0.9,
  vineChance: 0,
  vineDrape: 0,
  vineGap: 0.04,
};

const HARBOR_OPENINGS = { door: { bottom: 0, top: 2 }, window: { bottom: 0.95, top: 1.7 }, hatch: { bottom: 2.45, top: 3.35 } };

const harborOpenings = (openings) => openings.map(([side, at, width, kind = 'door', extra = {}]) => ({ side, at, width, ...HARBOR_OPENINGS[kind], kind, ...extra }));

const harborWalls = (openings, extra = {}) => ({ ...HARBOR_WALLS, ...extra, openings: harborOpenings(openings) });

const SHACK_AGE = { ...HARBOR_AGE, moss: [0.4, 0.48, 0.24], mossAmount: 0.45, grime: 0.5, bleachAmount: 0.35 };

const WITCH_POTIONS = {
  glow: POTION_GLOW,
  light: { range: 1.65, lift: 0.08, day: 0.08, night: 0.32 },
};

const PIRATE_SHELF = {
  depth: 0.22, board: 0.035, bracket: 0.22, tint: [0.56, 0.47, 0.38],
  colors: { jar: [0.55, 0.6, 0.5], lid: [0.3, 0.22, 0.15], candle: [0.88, 0.82, 0.68], wick: [0.1, 0.08, 0.07], gold: [0.85, 0.66, 0.22], iron: [0.2, 0.18, 0.16], paper: [0.8, 0.72, 0.55], tie: [0.45, 0.12, 0.1] },
};

const PLANK_SHELTER = {
  lift: 0,
  model: { src: `${ASSET_DIRS.props}fishing_shelter/fishing_shelter.glb`, length: 2.7, stretch: 1.25, cut: 1.45, tint: [1.3, 1, 0.72] },
  shape: { back: -0.95, front: 0.95, side: 1.35, floor: 0.21, roofBack: 1.65, roofFront: 2.49, wallTop: 1.47 },
  wall: 0.12,
  fern: {
    texture: `${ASSET_DIRS.textures}fern_frond.png`, frames: [[0, 0.6009, 0.512], [0.6009, 1, 0.34]],
    count: 40, length: 0.85, lift: 0.05, step: 0.002, arch: 0.07, curl: 0.1, bend: 0.3, droop: 0.9, root: 0.75,
  },
  ferns: [[1.55, 1.65, 1.2], [1.75, 1.85, 1.3], [1.4, 1.55, 1.1]],
  dry: [[1.95, 1.8, 1], [2.1, 1.85, 1.05]], dryChance: 0.15,
};

const MAP_SITES = {
  swamp_village: { displayName: 'Osada na kůlech', mapIcon: 'cabin.png', lamplighter: { dayness: [0.35, 0.6], reach: 1 } },
  goblin_camp: { displayName: 'Goblinský tábor', mapIcon: 'goblin_camp.png' },
  totem_circle: { displayName: 'Kruh totemů', mapIcon: 'ruins.png', lamplighter: { dayness: [0.35, 0.6], reach: 1 } },
  fishing_camp: { displayName: 'Rybářský kemp', mapIcon: 'fishing_camp.png' },
  pirate_harbor: { displayName: 'Pirátský přístav', mapIcon: 'cabin.png', lamplighter: { dayness: [0.1, 0.5], reach: 6 }, sound: { place: 'harbor', reach: 8 } },
};

const LIGHTHOUSE_TOWER = {
  outer: 4.7,
  inner: 3.9,
  lean: 0.05,
  floor: 4,
  reach: 6.8,
  stub: 0.9,
  tear: 2.3,
  rim: [[0, 0.7], [50, 0.5], [75, 0], [90, -0.9], [108, -1.2], [125, -0.2], [140, 2.4], [160, 5], [185, 6.1], [205, 5], [225, 3.2], [250, 1.5], [290, 0.9], [330, 0.65], [360, 0.7]],
  stone: {
    tint: [1, 0.97, 0.88], course: 0.38, courseSpread: 0.25, block: 0.82, blockSpread: 0.3, bevel: 0.035, jitter: 0.012, jut: 0.025,
    shadeSpread: 0.3, warmSpread: 0.1, raggedDepth: 0.8, raggedMissing: 0.22,
  },
  lime: { tint: [2.5, 2.42, 2.2], amount: 0.85, from: 0.52, scale: 0.42 },
  wet: { height: 0.55, tint: [0.5, 0.58, 0.46] },
  door: {
    at: 270, width: 1.3, bottom: 0, spring: 1.6, inset: 0.5, battens: [[0.4, 0, 1.18], [0.96, 0.8, 1.35], [1.52, 0, 1.18]],
    style: { openHint: PIRATE_DOOR.openHint, closeHint: PIRATE_DOOR.closeHint, swing: 1.45, seconds: 0.9 },
    bar: { y: 0.75, length: 1.42, slide: 1.28, seconds: 0.7, hint: 'odsunout závoru', note: 'Dveře drží zevnitř závora.', quest: 'lighthouse_door' },
  },
  windows: {
    lower: [{ at: 340, width: 0.5, bottom: 1.6, spring: 2.3 }, { at: 25, width: 0.5, bottom: 1.6, spring: 2.3 }],
    upper: [{ at: 182, width: 0.7, bottom: 2.3, spring: 3.4 }, { at: 226, width: 0.6, bottom: 0.9, spring: 1.8 }],
  },
  stairs: { from: 60, to: 210, count: 20, inner: 2.6 },
  opening: [124, 211],
  hatch: { at: [0, 0], size: 1.1, level: -1, seconds: 1.1, until: 'ship_log', held: 'Ani se nehne. Jako by na tom někdo stál.' },
  rubble: {
    lower: [[20, 3.2, 7, 1.2], [235, 3.3, 5, 0.9]],
    upper: [[0, 3.3, 9, 1.3], [40, 3, 10, 1.5], [75, 1.9, 9, 1.6], [300, 3.4, 6, 1]],
  },
  vines: [[250, 5.2, 0, -1, 3], [285, 4.7, 0, -1, 2.4], [350, 4.6, 1, 0, 2.8], [20, 4.6, 1, 0, 2], [235, 6.4, 0, -1, 3.2]],
  gallery: { radius: 4, inner: 2.5, kept: [[0, 1], [150, 1], [175, 0.2], [225, 0.1], [250, 1], [360, 1]] },
  basket: { radii: [0.95, 1.12, 1.3], heights: [0.35, 1, 1.7], bars: 12, lost: [3, 8], iron: [0.13, 0.12, 0.12], rust: [0.36, 0.19, 0.1] },
  wreck: {
    clear: [[-1.4, 5.2, 2.6, 16], [-12, 9.9, -7.4, 11.9], [-7.6, 10.6, -3.8, 12.6], [-4, 9.8, -1.2, 11.8]],
    trail: { count: 95, spread: 3.2, points: [[-2, 5.8], [-4.5, 9], [-6, 15], [-7, 21], [-9, 28]] },
    heaps: [{ at: [-5, 8.4], radius: 2.8, height: 2, count: 55 }, { at: [-6.5, 13], radius: 2.4, height: 0.9, count: 18 }, { at: [-6.5, 24], radius: 2.6, height: 1.2, count: 20 }],
    beams: [[-2.7, 14.6, 80, 2.8, 0.05], [-9.4, 8.2, 160, 2.8, 0.1], [-4.6, 19.5, 20, 3.6, 0], [-9.5, 20, 95, 2.4, 0.08]],
    pieces: [
      { at: [-6.5, 16], yaw: 104, pitch: -3, lift: 1.2, length: 4.4, radius: 3.9, thick: 0.7, jag: 1.8, arc: [[0, 0.1], [20, 0], [122, 0], [150, 1], [300, 1], [335, 0.4], [360, 0.1]], windows: [{ at: 175, width: 0.7, bottom: 1.4, spring: 2.5 }] },
      { at: [-3.6, 21.5], yaw: 60, pitch: 4, lift: -3.1, length: 2.8, radius: 3.8, thick: 0.65, jag: 1, arc: [[0, 0], [48, 0], [60, 1], [122, 1], [134, 0], [360, 0]] },
      { crown: true, whole: true, sea: true, at: [-9, 29], yaw: 62, pitch: 25, roll: 25, lift: -2.1, length: 5.4, radius: 3.45, thick: 0.6, jag: 2.4, arc: [[0, 1], [360, 1]], windows: [{ at: 60, width: 0.7, bottom: 2.2, spring: 3.2 }] },
    ],
  },
};

export const BUILDINGS = {
  pirate_cabin: {
    displayName: 'Opuštěný pirátský srub',
    mapIcon: 'cabin.png',
    lock: { key: 'cabin_key', note: 'Zamčeno. Možná o klíči bude něco vědět ten, kdo sedí venku u ohně.' },
    width: 4,
    depth: 3,
    shift: [0, 0.25],
    age: {
      moss: [0.46, 0.5, 0.3],
      mossAmount: 0.45,
      mossHeight: 0.9,
      grime: 0.55,
      noiseScale: 1.3,
      bleach: [1.3, 1.24, 1.05],
      bleachAmount: 1,
      bleachScale: 1.1,
      streak: 0.6,
      streakScale: 4.5,
    },
    floor: CABIN_FLOOR,
    walls: {
      ...CABIN_LOGS,
      sides: ['north', 'south', 'west', 'east'],
      spacing: 0.84,
      height: 2.5,
      overhang: 0.34,
      endSpread: 0.26,
      brokenTop: 0.35,
      cutSpread: 0.12,
      ringSeat: 0.84,
      insideCut: 1.1,
      door: PIRATE_DOOR,
      vineStep: 0.9,
      vineChance: 0.7,
      vineDrape: 0.3,
      vineGap: 0.04,
      outline: [[-4, -3], [4, -3], [4, 0.75], [2, 0.75], [2, 3], [-2, 3], [-2, 0.75], [-4, 0.75]],
      posts: { at: [[3.86, 2.86], [-3.86, 2.86]], radius: 0.13, sink: 0.25, lean: 0.06, above: 0.2 },
      openings: [
        { side: 'north', at: 1, width: 1.3, bottom: 0, top: 1.95, kind: 'cave' },
        { side: 'south', at: 0.9, width: 1.1, bottom: 0, top: 1.95, kind: 'door' },
        { side: 'south', at: -3.0, width: 0.9, bottom: 0.95, top: 1.7, kind: 'window' },
        { side: 'west', at: -0.6, width: 0.9, bottom: 0.95, top: 1.7, kind: 'window' },
        { side: 'east', at: -0.6, width: 0.8, bottom: 1.0, top: 1.65, kind: 'window' },
      ],
    },
    upper: {
      room: [-3.7, 2, -2.7, 1],
      height: 2.3,
      sides: ['north', 'south', 'west', 'east'],
      joistOut: 0.25,
      moss: 0.15,
      planks: { missing: 0, broken: 0, rotten: 0.06, rotSag: 0.02, gap: 0.006 },
      subfloor: { missing: 0, broken: 0, rotten: 0, gap: 0.004 },
      openings: [
        { side: 'west', at: -2.1, width: 0.9, bottom: 0, top: 2.0, kind: 'door' },
        { side: 'east', at: 0.4, width: 1.0, bottom: 0, top: 2.0, kind: 'door' },
        { side: 'south', at: -1.2, width: 0.8, bottom: 0.9, top: 1.5, kind: 'window' },
      ],
      rail: { height: 0.95, low: 0.48, radius: 0.05, post: 0.085, lean: 0.1, spacing: 2, missing: 0.2, broken: 0.35, fallTo: 0.7 },
      rails: [
        { alongX: false, at: 4, from: -3, to: 3 },
        { alongX: true, at: -3, from: 2.3, to: 2.7 },
        { alongX: true, at: -3, from: 3.6, to: 4 },
        { alongX: true, at: 3, from: -4, to: 4 },
        { alongX: false, at: -4, from: 1.35, to: 3 },
      ],
      sideSteps: { x: 3.15, width: 0.9, edge: -3, dir: -1, reach: 1.2, rise: 0.18, run: 0.3, log: 0.07, missing: 0.1 },
      stairs: {
        x: -4.85,
        width: 1.0,
        top: -1.9,
        platform: { x0: -5.6, x1: -4.0, z0: 0.95, z1: 2.55, height: 0.7 },
        terrace: { to: -3.0, width: 1.2 },
        run: 0.3,
        groundReach: 1.2,
        landing: -3.0,
        wall: -4.0,
        rise: 0.23,
        log: 0.075,
        missing: 0.08,
        broken: 0.2,
        brokenDrop: 0.12,
        postStep: 1.4,
        postSink: 0.25,
        planks: { missing: 0.05, broken: 0.1, rotten: 0.1 },
        rail: { height: 0.95, low: 0.48, radius: 0.05, post: 0.085, lean: 0.08, spacing: 1.5, missing: 0.15, broken: 0.35, fallTo: 0.6 },
      },
    },
    roof: CABIN_ROOF,
    furniture: {
      models: {
        furniture_table: `${ASSET_DIRS.props}captain/table.glb`,
        furniture_workbench: `${ASSET_DIRS.props}captain/bench.glb`,
        furniture_stash: `${ASSET_DIRS.props}captain/chest.glb`,
      },
      styles: {
        hammock: {
          size: [3, 1, 0.9], hang: 0.95, sag: 0.45, curl: 0.12, width: 0.9, rope: 0.35, ropeRadius: 0.012, post: 0.06,
          ropeTint: [0.62, 0.55, 0.4], blockFrom: 0.3, blockTo: 1.0,
        },
        wheel: { model: `${ASSET_DIRS.props}captain/wheel.glb` },
        shelf: PIRATE_SHELF,
        bookcase: {
          model: `${ASSET_DIRS.props}captain/library.glb`,
          size: [1.7, 2.1, 0.42],
          motion: { seconds: 1.4, openHint: 'zatlačit na knihu', closeHint: 'zatlačit na knihu' },
          book: { name: 'Volavka', depth: 0.055, seconds: 0.18 },
        },
      },
      items: [
        { kind: 'bookcase', at: [1.0, -2.62], slide: 1.7 },
        { kind: 'wheel', at: [3.78, -2.0], lift: 1.45, yaw: -Math.PI / 2 },
        {
          kind: 'shelf', at: [-0.95, -2.75], lift: 1.6, length: 1.4,
          items: [
            { kind: 'bottle', at: -0.55 },
            { kind: 'bottle', at: -0.44, color: [0.3, 0.18, 0.08] },
            { kind: 'jar', at: -0.2 },
            { kind: 'coins', at: 0.08, stacks: [[0, 0, 6], [0.05, 0.03, 3], [-0.04, 0.04, 2]] },
            { kind: 'candle', at: 0.3, height: 0.09 },
            { kind: 'mug', at: 0.52, yaw: 1.2 },
          ],
        },
        {
          kind: 'shelf', at: [-3.75, -2.0], lift: 1.5, yaw: 1.5708, length: 1.2,
          items: [
            { kind: 'box', at: -0.33, size: [0.26, 0.14, 0.16] },
            { kind: 'bottle', at: 0.02 },
            { kind: 'bottle', at: 0.13, color: [0.12, 0.15, 0.3] },
            { kind: 'scroll', at: 0.38, length: 0.26 },
          ],
        },
        {
          kind: 'shelf', at: [1.75, 1.8], lift: 1.45, yaw: -1.5708, length: 1.0,
          items: [
            { kind: 'candle', at: -0.32, height: 0.13 },
            { kind: 'candle', at: -0.26, height: 0.07 },
            { kind: 'bottle', at: -0.05, color: [0.3, 0.18, 0.08] },
            { kind: 'mug', at: 0.18, yaw: -0.4 },
            { kind: 'coins', at: 0.36, stacks: [[0, 0, 4], [0.04, -0.03, 2]] },
          ],
        },
        {
          kind: 'shelf', on: 'upper', at: [-1.6, -2.45], lift: 1.5, length: 1.2,
          items: [
            { kind: 'scroll', at: -0.42, length: 0.24 },
            { kind: 'bottle', at: -0.15, color: [0.1, 0.28, 0.14] },
            { kind: 'candle', at: 0.05, height: 0.1 },
            { kind: 'coins', at: 0.22, stacks: [[0, 0, 5], [0.045, 0.02, 2]] },
            { kind: 'jar', at: 0.42 },
          ],
        },
        { kind: 'hammock', on: 'upper', at: [0, 0.35], span: [-3.56, -0.5], anchorTop: [1.6, 1.55], post: true },
      ],
    },
    growth: {
      holes: { chance: 0.85, species: ['broadleaf', 'coastal', 'fern'], size: [1.2, 1.7] },
      edge: { step: 0.4, out: [-0.35, 0.9], chance: 0.8, species: ['broadleaf', 'fern', 'coastal', 'cushion'], size: [0.9, 1.5] },
    },
    porch: {
      depth: 2.1,
      sideFrom: [2.65, 0.95],
      from: -4,
      to: 4,
      post: 0.09,
      postSink: 0.3,
      lean: 0.12,
      planks: { missing: 0.12, broken: 0.18, rotten: 0.18, rotSag: 0.14, tilt: 0.05, warp: 0.02, pieceMin: 1, pieceMax: 2.1 },
      rail: { height: 0.95, low: 0.48, radius: 0.05, missing: 0.25, broken: 0.35, fallTo: 0.7 },
      steps: { at: 1.4, width: 1.2, rise: 0.2, run: 0.34, log: 0.075, missing: 0.12, broken: 0.3, brokenDrop: 0.15 },
    },
    props: {
      flag: {
        at: [-3.8, 5.0],
        height: 5.2,
        lean: 0.28,
        radius: 0.06,
        size: [1.15, 0.78],
        dir: 1,
        droop: 0.22,
        wave: 0.1,
        colors: { cloth: '#1c1a19', stain: '#5a4a38', bone: '#d8cfba' },
      },
      netColors: { rope: '#8c7a58', float: '#a0703a' },
      nets: [
        { at: -1.0, width: 1.7, height: 1.45, top: 2.15, sag: 0.3, bulge: 0.08 },
        { on: 'upper', wall: 1, at: 0.55, width: 1.4, height: 1.2, top: 1.95, sag: 0.25, bulge: 0.07 },
      ],
    },
  },
  lighthouse: {
    displayName: 'Opuštěný maják',
    mapIcon: 'lighthouse.png',
    width: 5,
    depth: 5,
    age: {
      moss: [0.4, 0.47, 0.27],
      mossAmount: 0.6,
      mossHeight: 0.5,
      grime: 0.45,
      noiseScale: 1.1,
      bleach: [1, 1, 1],
      bleachAmount: 0,
      bleachScale: 1,
      streak: 0.35,
      streakScale: 3,
    },
    base: {
      texture: CLIFF_TEXTURE,
      normal: CLIFF_NORMAL,
      tile: 1.6,
      radius: 4.9,
      lift: 0.45,
      sink: 0.3,
      depth: 0.55,
      course: 0.3,
      courseSpread: 0.25,
      block: 0.9,
      blockSpread: 0.12,
      gap: 0.025,
      jut: 0.04,
      tilt: 0.04,
      tint: [0.92, 0.9, 0.84],
      shadeSpread: 0.22,
      weather: 1,
      core: [0.5, 0.48, 0.44],
      stepKey: 'stone',
      paving: {
        bevel: 0.03,
        center: 0.5,
        ring: 0.65,
        slab: 0.85,
        thickness: 0.12,
        gap: 0.03,
        missing: 0.06,
        cracked: 0.12,
        sink: 0.05,
        moss: 0.25,
        tint: [0.84, 0.82, 0.76],
      },
      steps: { side: [0, -1], width: 1.5, piece: 0.75, rise: 0.22, run: 0.38, tuck: 0.3, overlap: 0.05, cracked: 0.2, sink: 0.04 },
      ruin: {
        spread: 1.1,
        elsewhere: 0.12,
        missing: [0.3, 0.2, 0.1],
        fallen: { chance: 0.7, out: [0.3, 1.8], size: [0.7, 1], sink: 0.25, tilt: 0.6, moss: 0.3 },
      },
    },
    growth: {
      holes: { chance: 0.8, species: ['broadleaf', 'coastal', 'fern'], size: [0.9, 1.4] },
      ring: { step: 0.45, out: [-0.1, 0.8], chance: 0.75, species: ['broadleaf', 'fern', 'coastal', 'cushion'], size: [0.8, 1.4], fallenChance: 0.5 },
    },
    logs: { ...CABIN_LOGS, tint: [0.7, 0.62, 0.5], sag: 0.03, lift: 0.02, bow: 0.03, taper: 0.08 },
    floor: { ...CABIN_FLOOR, tint: [0.66, 0.56, 0.45], shadeSpread: 0.4 },
    tower: LIGHTHOUSE_TOWER,
  },
  jungle_ruins: {
    displayName: 'Zarostlé ruiny',
    mapIcon: 'ruins.png',
    width: 9,
    depth: 10,
    shift: [-3, 0],
    age: RUIN_AGE,
    ruins: {
      ...RUIN_STONE,
      levels: { upper: [-3, 0], lower: [3.5, 0] },
      walls: [
        { from: [-5.4, -8], to: [-5.4, 8.2], height: 2.6, thickness: 0.75, low: [[1.6, 3.6, 0.3]] },
        { from: [-5, 7.6], to: [-4.05, 7.6], height: 2.2, thickness: 0.75 },
        { from: [-1.35, 7.6], to: [0.4, 7.6], height: 1.8, thickness: 0.75, low: [[1.2, 1.8, 0.4]] },
        { from: [-5, -7.6], to: [-3.55, -7.6], height: 1.3, thickness: 0.7 },
        { from: [-0.85, -7.6], to: [0.4, -7.6], height: 0.9, thickness: 0.7 },
        { from: [0.7, -8.5], to: [0.7, -1.4], base: 'upper', height: 0.8, min: 0.35, thickness: 0.7, faces: [1] },
        { from: [0.7, 1.4], to: [0.7, 8.5], base: 'upper', height: 0.9, min: 0.35, thickness: 0.7, faces: [1] },
        { from: [2, 4.2], to: [5.8, 4.2], height: 1.4, thickness: 0.6, low: [[1.2, 2.4, 0.15]] },
        { from: [5.8, 4.2], to: [5.8, 9], height: 2, thickness: 0.6 },
        { from: [1.4, -5.5], to: [2.2, -5.5], height: 0.8, thickness: 0.6 },
        { from: [4.6, -5.5], to: [5.8, -5.5], height: 1.1, thickness: 0.6, low: [[0.6, 1.2, 0.2]] },
        { from: [5.8, -9], to: [5.8, -5.8], height: 0.7, thickness: 0.6, low: [[1.4, 2.4, 0.1]] },
        { from: [6.2, -5.8], to: [10.4, -5.8], height: 1.2, thickness: 0.6, low: [[1.8, 2.6, 0.2]] },
        { from: [10.6, -6.1], to: [10.6, 3.9], height: 0.9, thickness: 0.6, faces: [-1], low: [[3.8, 5.6, 0.05]] },
        { from: [6.2, 4.2], to: [8.6, 4.2], height: 1.6, thickness: 0.6 },
      ],
      arches: [
        { at: [-2.7, 7.6], alongX: true, span: 1.5, spring: 1.7, thickness: 0.75, cap: true },
        { at: [-2.2, -7.6], alongX: true, span: 1.5, spring: 1.5, thickness: 0.7, right: 0.4, keep: [0, 0.35] },
        { at: [3.4, -5.5], alongX: true, span: 1.6, spring: 1.9, thickness: 0.6, cap: true },
      ],
      columns: [
        { at: [-4, 3.6], height: 2.9, capital: true },
        { at: [-1.4, 3.6], height: 1 },
        { at: [-4, -3.6], height: 0.45 },
        { at: [-1.4, -3.6], fallen: 0.6, drums: 4 },
        { at: [4.6, 0.8], height: 1.6 },
        { at: [8.3, -3], height: 2.2, capital: true },
        { at: [8.3, 1.8], height: 0.6 },
        { at: [6.6, -1.6], fallen: 2.2, drums: 3 },
      ],
      paving: [
        { area: [-5, -7.2, 0.3, 7.2], level: 'upper', missing: 0.16 },
        { area: [2.2, 4.6, 5.4, 8.8], level: 'lower', missing: 0.28 },
        { area: [1.3, -9.2, 5.5, 3.9], level: 'lower', missing: 0.15 },
        { area: [5.5, -5.5, 10.3, 3.9], level: 'lower', missing: 0.15, fade: [8.8, 11.5] },
      ],
      stairs: [{ from: 'upper', to: 'lower', start: [0.3, 0], dir: [1, 0], width: 2, landing: 1.1, cheek: { thickness: 0.42, length: 0.7, rise: [0.25, 0.45] } }],
      altars: [{ at: [-2.8, 0.2], yaw: 0, tiers: [[1.4, 0.25, 1, 0.3], [1.1, 0.5, 0.75, 0.2], [1.25, 0.14, 0.9, 0.5]] }],
      rubble: [
        { at: [-5, 2.6], radius: 1.2, count: 7 },
        { at: [2.4, -7.2], radius: 1.1, count: 6 },
        { at: [4.8, 6.5], radius: 0.8, count: 4 },
        { at: [4.9, -3], radius: 0.9, count: 5 },
        { at: [3.2, 2.4], radius: 0.7, count: 3 },
        { at: [11.2, -1.3], radius: 1, count: 6 },
        { at: [9.6, -5], radius: 0.8, count: 4 },
      ],
    },
    growth: RUIN_GROWTH,
  },
  jungle_passage: {
    displayName: 'Zazděný oblouk',
    width: 1,
    depth: 1,
    age: RUIN_AGE,
    ruins: {
      ...RUIN_STONE,
      levels: {},
      walls: [],
      arches: [{ at: [-0.55, 0], alongX: false, span: 1.2, spring: 1.55, thickness: 0.55 }],
      columns: [],
      paving: [],
      stairs: [],
      altars: [],
      rubble: [{ at: [-0.1, 1.5], radius: 0.4, count: 3 }],
      passage: {
        at: [-0.93, 0],
        slab: [0.2, 1.5, 1.55],
        crown: [0.2, 1.15, 0.6],
        sign: { height: 1.3, size: 0.55 },
        sink: 2.3,
        reach: 2.6,
        motion: { seconds: 3.2, openHint: 'prohlédnout zazděný oblouk' },
        bar: { seconds: 0.1, note: 'Kamenná deska se ani nepohne. Něco ji drží z druhé strany.' },
      },
    },
    growth: RUIN_GROWTH,
  },
  gravel_ruins: {
    displayName: 'Pobořená svatyně',
    mapIcon: 'ruins.png',
    width: 10,
    depth: 4,
    mist: { amount: 1.35, reach: 11, fade: 10 },
    age: { ...RUIN_AGE, mossAmount: 0.45, mossHeight: 0.7 },
    ruins: {
      ...RUIN_STONE,
      levels: { floor: [0, 0] },
      walls: [
        { from: [-8, -3.2], to: [-2, -3.2], height: 1.8, thickness: 0.7, low: [[2, 3.6, 0.3]] },
        { from: [-8, -2.8], to: [-8, 1.6], height: 1.4, thickness: 0.7, low: [[1.6, 2.8, 0.2]] },
        { from: [1.4, -3.2], to: [4.6, -3.2], height: 0.9, thickness: 0.65 },
        { from: [7.6, -3], to: [7.6, 2], height: 1.1, thickness: 0.6, low: [[2, 3.4, 0.1]] },
      ],
      arches: [
        { at: [-0.3, -3.2], alongX: true, span: 1.5, spring: 1.6, thickness: 0.7, cap: true },
        { at: [5.2, 2.4], alongX: true, span: 1.4, spring: 1.3, thickness: 0.6, right: 0.4, keep: [0, 0.35] },
      ],
      columns: [
        { at: [-6, 1], height: 2.4, capital: true },
        { at: [-3.5, 1], height: 0.8 },
        { at: [-1, 1], fallen: 0.4, drums: 4 },
        { at: [1.5, 1], height: 1.7 },
        { at: [9, -1.2], fallen: 1.5, drums: 3 },
      ],
      paving: [
        { area: [-7.6, -2.8, 3.5, 2.6], missing: 0.3, fade: [1, 4.5] },
      ],
      fireflies: [[-6.8, -0.6], [2.6, 2.2], [6.4, -1.4]],
      stairs: [],
      altars: [{ at: [-4.6, -1.5], yaw: 0, tiers: [[1.1, 0.22, 0.8, 0.3], [0.8, 0.42, 0.6, 0.2]] }],
      rubble: [
        { at: [-8.6, 2.4], radius: 1, count: 6 },
        { at: [3, -2.4], radius: 0.9, count: 5 },
        { at: [7, 2.8], radius: 0.8, count: 4 },
        { at: [-2.4, 2.6], radius: 0.6, count: 3 },
      ],
    },
    growth: { ...RUIN_GROWTH, nearWall: 0.5, open: 0.03 },
  },
  gravel_crypt: {
    displayName: 'Stará krypta',
    width: 11,
    depth: 9,
    mist: { amount: 1.35, reach: 13, fade: 10 },
    age: { ...RUIN_AGE, mossAmount: 0.45, mossHeight: 0.7 },
    ruins: {
      ...RUIN_STONE,
      lift: 0.12,
      levels: { floor: [0, -6] },
      walls: [
        { from: [-9.4, -8.2], to: [-9.4, 7.4], height: 1.9, thickness: 0.7, low: [[1.2, 2.6, 0.2], [7.4, 9.8, 0.25], [13, 14.2, 0.2]] },
        { from: [9.4, -6.4], to: [9.4, 7.8], height: 1.6, thickness: 0.7, low: [[3.2, 5.4, 0.2], [9, 10.4, 0.25]] },
        { from: [-8.8, -8.4], to: [-2.2, -8.4], height: 1.5, thickness: 0.65, low: [[1.8, 3.4, 0.2]] },
        { from: [2.4, -8.4], to: [6, -8.4], height: 1.1, thickness: 0.65, low: [[2, 3, 0.15]] },
      ],
      arches: [
        { at: [0, -8.4], alongX: true, span: 2.2, spring: 1.9, thickness: 0.75, cap: true },
        { at: [-7.4, -1.6], alongX: true, span: 1.6, spring: 1.6, thickness: 0.6, right: 0.45, keep: [0, 0.4] },
        { at: [7.4, 1.8], alongX: true, span: 1.6, spring: 1.5, thickness: 0.6 },
      ],
      columns: [
        { at: [-3.2, -6.6], height: 2.8, capital: true },
        { at: [3.2, -6.6], height: 1.2 },
        { at: [-3.2, -4.4], height: 2 },
        { at: [3.2, -4.4], height: 2.8, capital: true },
        { at: [6.4, -6.2], fallen: 1.1, drums: 4 },
        { at: [-6.6, -5.6], fallen: 0.3, drums: 3 },
      ],
      paving: [
        { area: [-2.4, -8, 2.4, 0], missing: 0.08 },
        { area: [-8.8, -7.8, -2.4, -1.4], missing: 0.5 },
        { area: [2.4, -7.8, 8.8, -1.4], missing: 0.55 },
      ],
      fireflies: [[-6.2, -5], [5.4, -4.6], [-4.6, 2.6], [5, 3.6], [-6.4, 7]],
      stairs: [],
      altars: [],
      rubble: [
        { at: [-7.6, 3.6], radius: 1, count: 6 },
        { at: [7.6, -2.4], radius: 1.1, count: 7 },
        { at: [7.4, 6.4], radius: 0.9, count: 5 },
        { at: [-7.8, -3.4], radius: 0.8, count: 4 },
        { at: [-4.6, 4.6], radius: 1, count: 6 },
        { at: [4.4, 1.2], radius: 1, count: 6 },
        { at: [4, 6.6], radius: 0.8, count: 4 },
      ],
      crypt: {
        half: 2.45,
        south: 1.3,
        north: 6.4,
        wall: 0.6,
        tops: { north: [2.4, 2.5, 1.7, 2, 1.5], west: [1.1, 1.3, 2, 2.4], east: [1, 0.9, 1.1, 1.5], south: [1.1, 1.5, 1.6, 1.3, 1] },
        block: { course: 0.4, length: 0.95 },
        vines: 0.35,
        door: { half: 0.8, height: 2 },
        debris: [[-1.9, 1.85, 0.7, 0.34, 0.5, 0.4], [-1.75, 5.85, 0.8, 0.4, 0.55, 1.1], [-2.05, 5.1, 0.45, 0.28, 0.4, 2.2], [2, 1.8, 0.5, 0.3, 0.42, 0.9]],
        shaft: { depth: 3.6, end: 7 },
        tomb: {
          half: 0.6, wall: 0.18, from: 3.4, to: 6.1, rim: 0.62, steps: [0.2, 0.41], tread: 0.32, reach: 3.6,
          lid: { size: [1.7, 0.2, 2.85], motion: { seconds: 3.4, openHint: 'odsunout víko sarkofágu' } },
        },
      },
    },
    growth: { ...RUIN_GROWTH, nearWall: 0.5, open: 0.04 },
  },
  meadow_shrine: {
    displayName: 'Zapomenutá kaple',
    mapIcon: 'ruins.png',
    width: 4,
    depth: 3,
    age: { ...RUIN_AGE, mossAmount: 0.6, mossHeight: 0.9 },
    ruins: {
      ...RUIN_STONE,
      levels: { floor: [0, 0] },
      walls: [
        { from: [-3.6, -2.6], to: [0.2, -2.6], height: 1.5, thickness: 0.6, low: [[1.4, 2.6, 0.2]] },
        { from: [-3.6, -2.2], to: [-3.6, 1.2], height: 1.1, thickness: 0.6, low: [[1.2, 2.4, 0.25]] },
        { from: [3.4, -2.4], to: [3.4, -0.8], height: 0.7, thickness: 0.55 },
      ],
      arches: [
        { at: [1.7, -2.6], alongX: true, span: 1.3, spring: 1.4, thickness: 0.6, right: 0.4, keep: [0, 0.35] },
      ],
      columns: [
        { at: [-1.6, 1.8], height: 1.9, capital: true },
        { at: [1.4, 1.8], height: 0.6 },
        { at: [2.4, 0.9], fallen: 1.2, drums: 3 },
      ],
      paving: [
        { area: [-3.2, -2.2, 3, 2.4], missing: 0.4, fade: [1, 3.5] },
      ],
      stairs: [],
      altars: [{ at: [-1.2, -1.4], yaw: 0, tiers: [[0.9, 0.2, 0.7, 0.3], [0.6, 0.38, 0.5, 0.2]] }],
      rubble: [
        { at: [-3.9, 2.1], radius: 0.8, count: 4 },
        { at: [2.9, -1.9], radius: 0.7, count: 4 },
        { at: [0.3, 2.7], radius: 0.6, count: 3 },
      ],
    },
    growth: { ...RUIN_GROWTH, nearWall: 0.6, open: 0.04 },
  },
  goblin_totems: {
    displayName: 'Kruh totemů',
    mapSite: 'totem_circle',
    width: 5,
    depth: 5,
    age: { ...RUIN_AGE, mossAmount: 0.6, mossHeight: 0.9 },
    ruins: {
      ...RUIN_STONE,
      levels: {},
      walls: [],
      arches: [],
      columns: [],
      paving: [{ area: [-2, -0.9, 2, 3.2], missing: 0.3 }],
      stairs: [],
      altars: [
        {
          at: [0, 1.6],
          yaw: 0,
          tiers: [[2, 0.3, 1.5, 0.4], [1.5, 0.5, 1, 0.25], [1.75, 0.16, 1.25, 0.2]],
          socket: { size: 0.42, rim: 0.13, height: 0.13 },
        },
        ringStone(57, [1.06, 2.1, 0.68], 0.05, 0.5, 0.34, 0.5),
        ringStone(123, [1.0, 1.9, 0.65], -0.06, 0.6, 0.28, -0.6),
        ringStone(-8, [1.12, 1.7, 0.68], 0.1, 0.5, 0.4, 0.35),
        ringStone(188, [1.0, 2, 0.61], 0.04, 0.4, 0.3, 0.55),
        ringStone(320, [0.75, 0.5, 1.8], 0.06, 0.8, 0.25, 0.1),
        ringStone(220, [1.06, 1.5, 0.68], -0.16, 0.6, 0.36, -0.45),
        ringStone(292, [1.0, 2.2, 0.68], 0.03, 0.4, 0.32, -0.5),
        ringStone(248, [1.06, 2, 0.68], -0.05, 0.5, 0.3, 0.6),
      ],
      rubble: [
        { at: [3.4, -4.4], radius: 0.8, count: 4 },
        { at: [-5.6, -1.6], radius: 0.7, count: 3 },
      ],
    },
    totems: [ringTotem(90, 1.35), ringTotem(25, 1), ringTotem(155, 1)],
    growth: { ...RUIN_GROWTH, open: 0.12 },
  },
  wayside_ruins: {
    displayName: 'Rozvaliny u cesty',
    mapIcon: 'ruins.png',
    width: 5,
    depth: 5,
    age: { ...RUIN_AGE, mossAmount: 0.55, mossHeight: 0.8 },
    ruins: {
      ...RUIN_STONE,
      levels: { floor: [0, 0] },
      walls: [
        { from: [-4.4, -4.4], to: [-0.4, -4.4], height: 1.6, thickness: 0.6, low: [[1.4, 2.4, 0.25]] },
        { from: [-4.4, -4], to: [-4.4, 2.4], height: 1.3, thickness: 0.6, low: [[3.6, 4.8, 0.15]] },
        { from: [-3.8, 4.4], to: [-1.4, 4.4], height: 0.7, thickness: 0.55 },
        { from: [4.4, -1.6], to: [4.4, 0.6], height: 0.6, thickness: 0.55, low: [[0.8, 1.4, 0.1]] },
      ],
      arches: [
        { at: [1, -4.4], alongX: true, span: 1.4, spring: 1.5, thickness: 0.6, right: 0.4, keep: [0, 0.35] },
      ],
      columns: [
        { at: [-2.8, 2.8], height: 2.2, capital: true },
        { at: [-2.8, -2.8], height: 0.9 },
        { at: [1.6, 3.4], fallen: 0.3, drums: 3 },
      ],
      paving: [
        { area: [-4, -4, 4, -1.1], missing: 0.3, fade: [2.5, 5] },
        { area: [-4, 1.1, 4, 4], missing: 0.35, fade: [2.5, 5] },
        { area: [-4, -1.1, -1.1, 1.1], missing: 0.25 },
        { area: [1.1, -1.1, 4, 1.1], missing: 0.3, fade: [2.5, 5] },
      ],
      stairs: [],
      altars: [{ at: [-3.6, -1.6], yaw: Math.PI / 2, tiers: [[0.9, 0.2, 0.7, 0.3], [0.6, 0.36, 0.5, 0.2]] }],
      rubble: [
        { at: [3.2, -3.6], radius: 0.8, count: 5 },
        { at: [-4.6, 3.6], radius: 0.7, count: 4 },
        { at: [4.8, 2], radius: 0.6, count: 3 },
      ],
    },
    growth: { ...RUIN_GROWTH, nearWall: 0.5, open: 0.03 },
  },
  rune_ruin: {
    displayName: 'Zřícenina s runou',
    mapIcon: 'ruins.png',
    width: 3,
    depth: 3,
    age: { ...RUIN_AGE, mossAmount: 0.6, mossHeight: 0.8 },
    ruins: {
      ...RUIN_STONE,
      levels: { floor: [0, 0] },
      walls: [],
      arches: [],
      columns: [
        { at: [-2.3, -1.5], height: 1.9 },
        { at: [1.5, 2.3], height: 0.9 },
        { at: [-2.4, 1.9], fallen: 0.7, drums: 2 },
      ],
      paving: [{ area: [-2.4, -2.4, 2.4, 2.4], missing: 0.22, fade: [1.6, 3.2] }],
      stairs: [],
      altars: [],
      rubble: [{ at: [2.4, 1.6], radius: 0.5, count: 3 }],
    },
    growth: { ...RUIN_GROWTH, nearWall: 0.4, open: 0.04 },
  },
  swamp_lookout: {
    displayName: 'Zřícená hláska',
    mapIcon: 'ruins.png',
    width: 3,
    depth: 3,
    age: { ...RUIN_AGE, mossAmount: 0.55, mossHeight: 0.9 },
    ruins: {
      ...RUIN_STONE,
      levels: { upper: [0, 0], lower: [-7, 0] },
      walls: [
        { from: [3.05, -0.6], to: [3.05, 3.45], base: 'upper', height: 4.6, min: 2.9, thickness: 0.8, low: [[1.2, 1.9, 1.3]] },
        { from: [-0.8, 3.05], to: [2.65, 3.05], base: 'upper', height: 4.3, min: 2.2, thickness: 0.8, low: [[1.3, 2, 1.2]] },
        { from: [3.05, -3.45], to: [3.05, -0.6], base: 'upper', height: 2, min: 0.8, thickness: 0.8 },
        { from: [-3.45, 3.05], to: [-0.8, 3.05], base: 'upper', height: 2, min: 0.7, thickness: 0.8 },
        { from: [-3.45, -3.05], to: [2.65, -3.05], base: 'upper', height: 1.1, min: 0.4, thickness: 0.8 },
        { from: [-3.05, -2.65], to: [-3.05, -1.1], base: 'upper', height: 0.9, min: 0.4, thickness: 0.8 },
        { from: [-3.05, 1.1], to: [-3.05, 2.65], base: 'upper', height: 1.4, min: 0.6, thickness: 0.8 },
      ],
      arches: [],
      columns: [{ at: [-8.4, 2.6], height: 1.5 }, { at: [-8.4, -2.6], fallen: 2.6, drums: 3 }],
      paving: [
        { area: [-2.6, -2.6, 2.6, 2.6], level: 'upper', missing: 0.14 },
        { area: [-8, -1.6, -6.4, 1.6], missing: 0.35 },
      ],
      stairs: [{ from: 'upper', to: 'lower', start: [-3.3, 0], dir: [-1, 0], width: 1.8, landing: 1.1, sill: 0.14, cheek: { thickness: 0.4, length: 0.7, rise: [0.2, 0.4] } }],
      altars: [],
      rubble: [
        { at: [-4.8, 3.6], radius: 0.9, count: 6 },
        { at: [-5.2, -3.6], radius: 0.9, count: 5 },
        { at: [1.6, -1.8], radius: 0.6, count: 3 },
        { at: [4.6, -2.4], radius: 0.8, count: 5 },
      ],
    },
    growth: RUIN_GROWTH,
  },
  broken_circle: {
    displayName: 'Zlomený kruh',
    mapIcon: 'ruins.png',
    width: 13,
    depth: 11,
    age: { ...RUIN_AGE, mossAmount: 0.55, mossHeight: 0.9 },
    ruins: {
      ...RUIN_STONE,
      split: 9,
      levels: { upper: [0, -7], lower: [0, 20] },
      column: { radius: 0.55, drum: 0.85, plinth: 0.5, capital: 0.5 },
      slab: { ...RUIN_STONE.slab, size: 1.3, thickness: 0.18, gap: 0.05 },
      step: { ...RUIN_STONE.step, rise: 0.25, run: 0.5, piece: 1.1, missing: 0 },
      walls: [
        { from: [-17, 31.8], to: [-7.4, 31.8], height: 2.8, thickness: 0.9, low: [[3.2, 4.8, 0.4]] },
        { from: [7.4, 31.8], to: [16, 31.8], height: 2.4, thickness: 0.9, low: [[4.6, 6.6, 0.3]] },
        { from: [13, 27.6], to: [18.5, 27.6], height: 1.5, thickness: 0.8 },
        { from: [-18, 18], to: [-18, 29.8], height: 3, thickness: 0.9, low: [[5, 6.4, 0.5]] },
        { from: [-18, 7], to: [-18, 12.8], height: 2.4, thickness: 0.9 },
        { from: [18, 9], to: [18, 18.8], height: 2.2, thickness: 0.9, low: [[6, 7.6, 0.3]] },
        { from: [-17.6, -4.7], to: [-6.2, -4.7], base: 'upper', height: 1, min: 0.45, thickness: 0.9, faces: [1] },
        { from: [6.2, -4.7], to: [17.6, -4.7], base: 'upper', height: 1, min: 0.45, thickness: 0.9, faces: [1] },
        { from: [-19.5, -20], to: [-12, -20], height: 1.6, thickness: 0.9 },
        { from: [12, -20], to: [20, -20], height: 2.2, thickness: 0.9, low: [[3, 4.6, 0.3]] },
      ],
      arches: [],
      columns: [
        { at: [-14, 27.8], height: 4.8, capital: true },
        { at: [-14, 21.9], height: 3.1 },
        { at: [-14, 16], height: 1.3 },
        { at: [-14, 10], height: 4.8, capital: true },
        { at: [14, 25.4], fallen: 3.5, drums: 5 },
        { at: [14, 21.9], height: 3.8 },
        { at: [14, 16], height: 1 },
        { at: [14, 10], height: 2.6 },
      ],
      paving: [
        { area: [-13, 5.3, 13, 27], missing: 0.17 },
        { area: [-3.2, 27, 3.2, 37.5], missing: 0.25 },
        { area: [-13, -18.6, 13, -5.9], level: 'upper', missing: 0.17 },
        { area: [-19, -8.6, -13, -6], level: 'upper', missing: 0.35 },
      ],
      stairs: [
        { from: 'upper', to: 'lower', start: [0, -4.7], dir: [0, 1], width: 11, landing: 1.1, sill: 0.14, cheek: { thickness: 0.8, length: 1, rise: [0.3, 0.5] } },
        { from: 'upper', to: 'lower', start: [-20, -4.7], dir: [0, 1], width: 2.4, landing: 1.1, sill: 0.14, cheek: { thickness: 0.45, length: 0.8, rise: [0.25, 0.45] } },
      ],
      altars: [],
      rubble: [
        { at: [-18.5, 15.4], radius: 1.6, count: 6 },
        { at: [-9.5, 30], radius: 1.4, count: 7 },
        { at: [11.5, 29.6], radius: 1.5, count: 7 },
        { at: [16, 14], radius: 1.3, count: 6 },
        { at: [-9, 7], radius: 1.2, count: 5 },
        { at: [9, -14], radius: 1.5, count: 6 },
        { at: [-10.5, -16.5], radius: 1.6, count: 7 },
      ],
      fireflies: [[-12, 23], [10, 13], [-19, 11], [6, -10]],
    },
    growth: { ...RUIN_GROWTH, nearWall: 0.7, open: 0.05 },
  },
  harbor_walks: { displayName: 'Lávky a molo', mapSite: 'pirate_harbor', width: 1, depth: 1, age: HARBOR_AGE, logs: CABIN_LOGS, boardwalk: HARBOR_BOARDWALK },
  boardwalk: { displayName: 'Dřevěné lávky', width: 1, depth: 1, age: HARBOR_AGE, logs: CABIN_LOGS, boardwalk: HARBOR_BOARDWALK },
  lean_to: { displayName: 'Rybářský přístřešek', mapSite: 'fishing_camp', width: 1, depth: 2, age: HARBOR_AGE, leanTo: PLANK_SHELTER },
  sawmill_shelter: { displayName: 'Pila u stěžně', mapIcon: 'cabin.png', width: 1, depth: 2, age: HARBOR_AGE, leanTo: { ...PLANK_SHELTER, dryChance: 0.45 } },
  salvage_shelter: { displayName: 'Tábor u vraku', mapIcon: 'campfire.png', width: 1, depth: 2, age: HARBOR_AGE, leanTo: { ...PLANK_SHELTER, dryChance: 0.55 } },
  captain_shelter: {
    displayName: 'Tábor na ostrůvku', mapIcon: 'campfire.png', width: 1, depth: 2, age: HARBOR_AGE,
    leanTo: { ...PLANK_SHELTER, dryChance: 0.7 },
  },
  voodoo_shack: {
    displayName: 'Dům čarodějnice ve skále', mapIcon: 'cabin.png', width: 2, depth: 2, age: SHACK_AGE,
    logs: { ...POLE_WALK.logs, tint: [0.72, 0.56, 0.42] },
    floor: { ...HARBOR_FLOOR, lift: 0.1, tint: [0.78, 0.6, 0.44] },
    shack: {
      cut: 1.1,
      stone: { texture: CLIFF_TEXTURE, normal: CLIFF_NORMAL, tint: [1.15, 1.1, 1.02] },
      outline: [[-1.6, -1.8], [3, -1.95], [3.5, 1.2], [2.7, 4.3], [-1.9, 4.3], [-2.1, 2.4], [-4.2, 2.4], [-5.6, -2], [-2.2, -3.1]],
      walls: [
        {
          from: [-1.6, -1.8], to: [3, -1.95],
          openings: [{ at: 0.95, width: 0.85, bottom: 1.15, top: 1.95 }, { kind: 'door', at: 2.45, width: 1.2, bottom: 0, top: 2.1 }, { at: 3.85, width: 0.7, bottom: 1.15, top: 1.9 }],
        },
        { from: [3, -1.95], to: [3.5, 1.2], wheel: { at: 1.5, lift: 1.6, radius: 0.55, rim: 0.045, spokes: 8, spoke: 0.028, handle: 0.16, hub: 0.09, peg: 0.1, tint: [1.5, 1.15, 0.8] } },
        { from: [3.5, 1.2], to: [2.7, 4.3], openings: [{ at: 0.9, width: 0.85, bottom: 1.15, top: 1.9 }] },
        {
          from: [-1.9, 4.3], to: [-2.3, 0.6], endPost: true,
          shelf: { at: 2.4, lift: 0.79, inset: 0.26, model: `${ASSET_DIRS.props}witch/shelf.glb`, ...WITCH_POTIONS },
        },
        { kind: 'hull', from: [-4.2, 2.4], to: [-5.6, -2], rail: { broken: [2, 3] } },
        {
          kind: 'hull', from: [-5.6, -2], to: [-2.2, -3.1], rail: { broken: [] },
          openings: [0.68, 1.78, 2.88].map((at) => ({ at, width: 0.78, bottom: 1.1, top: 1.98 })),
        },
        { kind: 'hull', from: [-2.2, -3.1], to: [-1.6, -1.8] },
      ],
      main: {
        board: 0.21, thick: 0.05, tints: [[1.15, 0.93, 0.74], [1, 0.84, 0.68], [1.3, 1.05, 0.82], [0.9, 0.78, 0.66]],
        frame: [1, 0.78, 0.58], curtain: [0.4, 0.12, 0.13],
      },
      stern: {
        center: [-3.6, -0.9], bottom: -1.32, strake: 0.22, thick: 0.05, tuck: 0.24, bands: [6, 10],
        tints: [[0.95, 0.72, 0.55], [0.82, 0.64, 0.5], [1.08, 0.8, 0.6]], accent: [1.7, 1.2, 0.55], post: [0.95, 0.72, 0.52],
      },
      look: { pane: [0.95, 0.56, 0.2], frame: [0.62, 0.46, 0.3], brass: [0.55, 0.42, 0.2] },
      roofs: {
        split: 1.6, step: [-2.4, 4.2],
        west: {
          corners: [[-2.2, -2.45], [1.72, -2.62], [1.72, 4.4], [-2.55, 4.4]], plane: [2.9, 0.02, -0.13], sag: 0.1, course: 1.2, board: 0.27, missing: 0.03,
          tints: [[0.5, 0.42, 0.34], [0.43, 0.37, 0.31], [0.56, 0.46, 0.36], [0.4, 0.38, 0.3]], beam: [0.6, 0.47, 0.36],
          weights: [[0.05, 0.3, 0.6], [0.1, 0.72, 0.4]],
        },
        east: {
          corners: [[1.5, -2.55], [3.68, -2.78], [3.55, 4.35], [1.5, 4.4]], plane: [2.5, 0, -0.09], sag: 0.26, course: 1.1, board: 0.25, missing: 0.05,
          tints: [[0.46, 0.38, 0.3], [0.4, 0.35, 0.29], [0.52, 0.42, 0.33]], beam: [0.55, 0.42, 0.32],
        },
        patch: { u: [0.02, 1.08], v: [0.02, 0.46], skew: 0.12, strakes: 6, tints: [[0.62, 0.43, 0.32], [0.5, 0.37, 0.29], [0.72, 0.5, 0.36]], lift: 0.13, arch: 0.13, ribs: [0.24, 0.72] },
        litter: {
          moss: 34, tufts: 22, leaves: 90, mossColor: [0.24, 0.32, 0.1], grassColor: [0.34, 0.46, 0.14],
          leafColors: [[0.42, 0.26, 0.1], [0.5, 0.36, 0.12], [0.3, 0.2, 0.1], [0.3, 0.34, 0.12]],
        },
        stern: {
          corners: [[-5.85, -2.2], [-2.05, -3.4], [-1.75, 2.7], [-4.35, 2.7]], plane: [2.42, 0.05, -0.05], sag: 0.05, course: 1.3, board: 0.24, missing: 0.02,
          tints: [[0.44, 0.36, 0.3], [0.38, 0.32, 0.28], [0.5, 0.4, 0.32]], beam: [0.5, 0.38, 0.29],
        },
      },
      sill: { over: 0.08, thick: 0.045, off: [-0.24, 0.15], tint: [1.05, 0.82, 0.62] },
      arch: {
        path: [[1.06, -0.15, 0.12], [1.2, 0.6, 0.3], [1.16, 1.35, 0.6], [0.9, 2, 0.92], [0.5, 2.45, 1.12], [0.06, 2.62, 1.18]], radius: 0.1, bone: [1.15, 1.06, 0.86],
        skull: [0, 2.72, 1.22],
        strings: [[[-0.92, 2, 0.9], [0.92, 2, 0.9]], [[-0.52, 2.43, 1.12], [0.52, 2.43, 1.12]]],
        charms: [
          { kind: 'bottle', drop: 0.12, color: [0.1, 0.36, 0.44], at: [-0.72, 2.2, 1.02] }, { kind: 'feathers', drop: 0.2, at: [-0.4, 2.4, 1.1] },
          { kind: 'bottle', drop: 0.14, color: [0.46, 0.16, 0.42], at: [0.42, 2.4, 1.1] }, { kind: 'bones', drop: 0.18, at: [0.76, 2.2, 1.02] },
          { kind: 'bottle', drop: 0.1, color: [0.18, 0.44, 0.16], at: [0.98, 1.85, 0.85] },
        ],
      },
      lines: [
        {
          from: [-1.36, 2, -3.38], to: [-1.3, 2.02, -2.05], tint: [0.7, 0.54, 0.4],
          items: [
            { kind: 'herbs', drop: 0.1, color: [0.34, 0.42, 0.16], at: 0.1 }, { kind: 'fish', drop: 0.12, at: 0.28 }, { kind: 'fish', drop: 0.18, at: 0.44 },
            { kind: 'snake', drop: 0.06, at: 0.62 }, { kind: 'herbs', drop: 0.12, color: [0.5, 0.4, 0.2], at: 0.84 },
          ],
        },
        {
          from: [-1.75, 2.02, 3.3], to: [-0.62, 1.98, 3.42], tint: [0.7, 0.54, 0.4],
          items: [
            { kind: 'herbs', drop: 0.08, color: [0.34, 0.42, 0.16], at: 0.18 }, { kind: 'bones', drop: 0.16, at: 0.42 },
            { kind: 'herbs', drop: 0.14, color: [0.46, 0.28, 0.34], at: 0.62 }, { kind: 'herbs', drop: 0.08, color: [0.5, 0.4, 0.2], at: 0.86 },
          ],
        },
      ],
      counter: {
        at: [-0.95, 0.8], length: 2.4, turn: 0.22, keeper: { along: 1.1, back: 0.6, hands: 0.13 }, depth: 0.46, height: 0.95,
        model: `${ASSET_DIRS.props}witch/workshop.glb`,
        ...WITCH_POTIONS,
      },
      divider: {
        from: [-0.95, -0.5], to: [-1.2, -1.7], spring: 1.45, rise: 0.75, radius: 0.085, tint: [0.95, 0.74, 0.55],
        charms: [{ kind: 'feathers', drop: 0.14, turn: 0.75 }, { kind: 'herbs', drop: 0.05, color: [0.34, 0.42, 0.16], turn: 2.5 }],
      },
      floorWear: {
        plank: [0.19, 0.33], broken: 0.13, gap: [0.1, 0.42], sunk: 0.12, sink: 0.05, stained: 0.2, stain: [0.62, 0.62, 0.6], nail: [0.12, 0.11, 0.1],
        patches: [[1.75, 0.85, 1.35, 0.75, 0.2], [0.1, -0.85, 0.3, 0.6, 0.17], [-3.4, -0.35, 1.2, 0.7, 0.19], [-2.6, 0.2, 0.15, 0.55, 0.16], [2.2, -0.6, 0.2, 0.65, 0.18]],
      },
      fireflies: [[6.2, 4.4], [6.9, 3.5], [7.1, 4.7], [3.9, 8.1], [4.6, 9], [3.2, 9.1], [-6.9, -3.5], [-4.8, -5.6], [-2.9, -6.2], [-1.2, -5.4], [0.8, -6.1], [2.6, -5.5], [4.6, -6]],
      rail: { height: 0.5, spacing: 0.42, tint: [0.62, 0.46, 0.32] },
      lantern: [-5.6, 2.35, -2.05],
      hearth: { at: [0.6, 3.25], radius: 0.95, height: 0.4, bed: 0.28, stone: 0.34, cheek: 1.6 },
      cauldron: { radius: 0.46, span: [0.85, 1.4], iron: [0.13, 0.13, 0.14], brew: [0.3, 0.62, 0.2] },
      chimney: { from: 1.95, to: 3.5, radius: 0.32, stone: 0.24, lean: [0.05, 0.15] },
      charms: [
        { kind: 'feathers', drop: 0.3, at: [-1.3, -2.35] },
        { kind: 'bones', drop: 0.35, at: [2.2, -2.62] },
        { kind: 'skull', drop: 0.25, at: [3.35, -2.62] },
        { kind: 'bottle', drop: 0.25, color: [0.1, 0.3, 0.42], at: [3.65, -1] },
        { kind: 'feathers', drop: 0.35, at: [3.65, 0.4] },
        { kind: 'bones', drop: 0.35, at: [-5.62, -1.2] },
      ],
      colors: VOODOO_COLORS,
    },
    props: {
      flag: {
        at: [2.1, 6.2], height: 6.4, lean: -0.3, radius: 0.08, size: [1.5, 0.95], dir: 1, droop: 0.4, wave: 0.18,
        colors: { cloth: '#1c1a19', stain: '#5a4a38', bone: '#d8cfba' },
      },
    },
    furniture: {
      models: { furniture_toad_cage: `${ASSET_DIRS.props}witch/cage.glb` },
      styles: { shelf: PIRATE_SHELF },
      items: [
        {
          kind: 'shelf', at: [-4.92, -0.2], lift: 1.4, yaw: 1.88, length: 1.2,
          items: [
            { kind: 'jar', at: -0.45 }, { kind: 'jar', at: -0.28 }, { kind: 'bottle', at: -0.1, color: [0.1, 0.3, 0.42] },
            { kind: 'box', at: 0.14, size: [0.26, 0.14, 0.16] }, { kind: 'scroll', at: 0.44, length: 0.24 },
          ],
        },
      ],
    },
  },
  swamp_watch_tree: {
    displayName: 'Strážní strom', mapSite: 'swamp_village', width: 5, depth: 5, age: HARBOR_AGE,
    logs: POLE_WALK.logs, floor: { ...POLE_WALK.floor, lift: 0.12 },
    treeHouse: {
      model: `${ASSET_DIRS.plants}swamp_watch_tree.glb`,
      bark: [[0, 2.6], [1, 2.15], [2, 1.85], [3, 1.62], [4.5, 1.6]],
      hollow: { radius: 1.3, height: 2.4, door: 0.78, spring: 1.5 },
      stairs: { from: 40, to: 250, width: 1, rise: 0.2 },
      lookout: { area: [-4.2, -0.9, -0.8, 2.4], y: 4.5, opening: -2.8 },
    },
  },
  village_walks: { displayName: MAP_SITES.swamp_village.displayName, mapSite: 'swamp_village', width: 1, depth: 1, age: HARBOR_AGE, logs: POLE_WALK.logs, boardwalk: VILLAGE_BOARDWALK },
  swamp_pyramid: { displayName: 'Chrám zatopeného slunce', mapIcon: 'ruins.png', width: 7, depth: 7, age: RUIN_AGE, ruins: { ...RUIN_STONE, pyramid: true, lift: 0.12 } },
  harbor_tavern: {
    displayName: 'Přístavní hospoda', mapSite: 'pirate_harbor', sound: { place: 'tavern' }, width: 6, depth: 4, age: HARBOR_AGE, logs: CABIN_LOGS, floor: { ...HARBOR_FLOOR, lift: 0.1 }, roof: HARBOR_ROOF,
    walls: harborWalls(
      [['south', -1.5, 1.4], ['north', -4, 1], ['south', -4.6, 1, 'window'], ['south', 1.6, 1, 'window'], ['north', -1, 1, 'window'], ['north', 1.8, 1, 'window'], ['west', -2.5, 1, 'window']],
      {
        outline: [[-6, -4], [6, -4], [6, 4], [-3.2, 4], [-3.2, 2.4], [-6, 2.4]],
        posts: { at: [[-5.86, 3.86]], radius: 0.13, sink: 0.25, lean: 0.06, above: 0.2 },
      },
    ),
    upper: {
      room: [-5.7, 3.2, -3.7, 1.6],
      height: 2.3,
      sides: ['north', 'south', 'west', 'east'],
      joistOut: 0.25,
      moss: 0.15,
      planks: { missing: 0, broken: 0.02, rotten: 0.05, rotSag: 0.02, gap: 0.008 },
      subfloor: { missing: 0, broken: 0, rotten: 0, gap: 0.004 },
      openings: harborOpenings([['south', -3, 0.9], ['east', -1, 0.9], ['north', -2, 0.8, 'window'], ['north', 1, 0.8, 'window'], ['west', -1.2, 0.8, 'window']]),
      rail: HARBOR_RAIL,
      rails: [
        { alongX: true, at: 4, from: -6, to: 6 },
        { alongX: false, at: 6, from: -4, to: -0.75 },
        { alongX: false, at: 6, from: 0.75, to: 4 },
        { alongX: true, at: -4, from: 3.2, to: 6 },
        { alongX: false, at: -6, from: 1.6, to: 2.7 },
        { alongX: false, at: -6, from: 3.7, to: 4 },
      ],
      flight: { ...HARBOR_STAIRS, x: -6.55, width: 1, top: 2.7, length: 3.4, landing: 1, wall: -6, padLog: 0.1 },
    },
    props: {
      sign: {
        at: [-4.6, 4], top: 2.36, size: [1.25, 0.5, 0.05], chain: 0.12,
        text: ['U REZAVÉ', 'KOTVY'],
        colors: { paint: '#d9c9a0', shade: '#8a3b24' },
      },
    },
    furniture: {
      styles: { shelf: PIRATE_SHELF },
      items: [
        {
          kind: 'shelf', at: [5.75, -0.6], lift: 1.3, yaw: -1.5708, length: 1.8,
          items: [
            { kind: 'bottle', at: -0.75 },
            { kind: 'bottle', at: -0.64, color: [0.3, 0.18, 0.08] },
            { kind: 'bottle', at: -0.53 },
            { kind: 'mug', at: -0.3, yaw: 0.4 },
            { kind: 'mug', at: -0.18, yaw: -0.8 },
            { kind: 'mug', at: -0.06, yaw: 1.9 },
            { kind: 'jar', at: 0.2 },
            { kind: 'bottle', at: 0.45, color: [0.12, 0.15, 0.3] },
            { kind: 'bottle', at: 0.56, color: [0.3, 0.18, 0.08] },
            { kind: 'candle', at: 0.75, height: 0.08 },
          ],
        },
        {
          kind: 'shelf', at: [5.75, -0.6], lift: 1.75, yaw: -1.5708, length: 1.8,
          items: [
            { kind: 'bottle', at: -0.7, color: [0.3, 0.18, 0.08] },
            { kind: 'bottle', at: -0.58, color: [0.3, 0.18, 0.08] },
            { kind: 'box', at: -0.3, size: [0.26, 0.14, 0.16] },
            { kind: 'coins', at: 0.02, stacks: [[0, 0, 5], [0.05, 0.02, 3]] },
            { kind: 'bottle', at: 0.3 },
            { kind: 'bottle', at: 0.42 },
            { kind: 'bottle', at: 0.54, color: [0.12, 0.15, 0.3] },
            { kind: 'scroll', at: 0.75, length: 0.22 },
          ],
        },
      ],
    },
  },
  harbor_warehouse: {
    displayName: 'Sklad v přístavu', mapSite: 'pirate_harbor', width: 4, depth: 3, age: HARBOR_AGE, logs: CABIN_LOGS, floor: { ...HARBOR_FLOOR, lift: 0.1 }, roof: HARBOR_ROOF,
    walls: harborWalls([['south', 0, 2.2, 'door', { leaves: 2 }],['north', -2, 0.9, 'window'], ['north', 2, 0.9, 'window'], ['east', 0, 0.8, 'window'], ['west', 0, 1, 'hatch']], { height: 3.5 }),
    loft: {
      x0: -4, x1: -1.6, height: 2.3, rail: HARBOR_RAIL, posts: [-1.4, 1.6], post: 0.1,
      planks: { missing: 0.02, broken: 0.05, rotten: 0.05 },
      ladder: { at: 0.35, width: 0.55, reach: 1, lean: 0.05, rung: 0.3, rail: 0.045, rungRadius: 0.025, above: 0.9 },
    },
  },
  harbor_house: {
    displayName: 'Domek nad přístavem', mapSite: 'pirate_harbor', width: 3, depth: 3, age: HARBOR_AGE, logs: CABIN_LOGS, floor: HARBOR_FLOOR, roof: HARBOR_ROOF,
    walls: harborWalls([['south', 0.8, 1.1], ['north', -0.8, 0.9, 'window'], ['west', 0.5, 0.9, 'window']]),
  },
  harbor_lodge: {
    displayName: 'Srub za hospodou', mapSite: 'pirate_harbor', width: 4, depth: 3, age: HARBOR_AGE, logs: CABIN_LOGS, floor: HARBOR_FLOOR, roof: HARBOR_ROOF,
    walls: harborWalls([['south', -1, 1.1], ['south', 2, 0.9, 'window'], ['north', 0.5, 0.9, 'window'], ['west', 0, 0.9, 'window'], ['east', 0.6, 0.9, 'window']]),
  },
  hunter_cabin: {
    displayName: 'Lovcův srub', mapIcon: 'cabin.png', width: 3, depth: 3, age: HARBOR_AGE, logs: CABIN_LOGS, floor: HARBOR_FLOOR, roof: HARBOR_ROOF,
    walls: harborWalls([['south', 0, 1.1], ['west', 0, 0.9, 'window'], ['east', 0.4, 0.9, 'window']]),
  },
  harbor_graveyard: {
    displayName: 'Pirátský hřbitov',
    mapSite: 'pirate_harbor',
    width: 5,
    depth: 3,
    age: { ...RUIN_AGE, mossAmount: 0.55, mossHeight: 0.6 },
    ruins: {
      ...RUIN_STONE,
      levels: { floor: [0, 0] },
      walls: [
        { from: [-4.7, -2.7], to: [-1.45, -2.7], height: 1.05, thickness: 0.5, low: [[0.6, 1.5, 0.25]] },
        { from: [1.45, -2.7], to: [4.7, -2.7], height: 0.95, thickness: 0.5, low: [[2.2, 3.2, 0.1]] },
        { from: [-4.7, -2.4], to: [-4.7, 2.7], height: 1, thickness: 0.5, low: [[2.4, 3.6, 0.3]] },
        { from: [4.7, -2.4], to: [4.7, 2.7], height: 0.9, thickness: 0.5, low: [[0.8, 1.6, 0.2]] },
        { from: [-4.4, 2.7], to: [4.4, 2.7], height: 1.1, thickness: 0.5, low: [[5.2, 6.4, 0.15]] },
      ],
      arches: [{ at: [0, -2.7], alongX: true, span: 1.5, spring: 1.55, thickness: 0.5, cap: true }],
      columns: [],
      paving: [{ area: [-0.7, -2.6, 0.7, 0.4], missing: 0.35 }],
      stairs: [],
      altars: [
        { at: [-3.3, 1.7], yaw: 0.05, lean: -0.12, tiers: [[0.6, 0.75, 0.16, 0.6]] },
        { at: [-3.3, 0.75], yaw: 0, tiers: [[0.75, 0.14, 1.5, 0.5]] },
        { at: [-1.7, 1.75], yaw: -0.08, tiers: [[0.55, 0.45, 0.15, 0.7]] },
        { at: [1.6, 1.7], yaw: 0.1, lean: 0.2, tiers: [[0.6, 0.7, 0.16, 0.5]] },
        { at: [1.6, 0.75], yaw: 0.05, tiers: [[0.75, 0.14, 1.5, 0.6]] },
        { at: [3.3, 1.75], yaw: -0.05, tiers: [[0.5, 0.85, 0.16, 0.4], [0.32, 0.18, 0.12, 0.5]] },
        { at: [-3.2, -1.1], yaw: 0.12, lean: 0.3, tiers: [[0.55, 0.6, 0.15, 0.6]] },
        { at: [-1.9, -1.2], yaw: -0.1, tiers: [[0.5, 0.3, 0.14, 0.8]] },
        { at: [2.1, -1.1], yaw: 0, tiers: [[0.6, 0.7, 0.16, 0.5]] },
        { at: [3.5, -1.2], yaw: 0.2, lean: -0.25, tiers: [[0.5, 0.55, 0.15, 0.6]] },
      ],
      rubble: [
        { at: [-4.2, 3.4], radius: 0.8, count: 4 },
        { at: [2.8, -3.3], radius: 0.7, count: 4 },
        { at: [5.2, 1.2], radius: 0.6, count: 3 },
      ],
    },
    growth: { ...RUIN_GROWTH, nearWall: 0.7, open: 0.05 },
  },
  goblin_hut: GOBLIN_HUT,
  goblin_hut_b: {
    ...GOBLIN_HUT,
    hut: {
      ...GOBLIN_HUT.hut,
      model: { ...GOBLIN_HUT.hut.model, src: `${ASSET_DIRS.props}goblin_hut/goblin_hut_b.glb`, stretch: 1.3, cut: 0.6 },
    },
  },
  goblin_chief_hut: {
    ...GOBLIN_HUT,
    displayName: 'Šamanova chýše',
    width: 3,
    depth: 3,
    hut: {
      ...GOBLIN_HUT.hut,
      model: { src: `${ASSET_DIRS.props}goblin_hut/shaman_hut.glb`, width: 2.9, stretch: 1.25, cut: 0.7, sink: 0.1, greener: HUT_GREENER },
      beds: [{ ...HUT_BED, at: [-0.65, -0.6], fronds: 4 }, { ...HUT_BED, at: [0.65, -0.6], fronds: 4 }],
    },
    totems: [{ ...GOBLIN_TOTEM, at: [1.5, 3] }],
  },
  shipwreck: {
    displayName: 'Vrak lodi',
    mapIcon: 'shipwreck.png',
    width: 12,
    depth: 4,
    age: {
      moss: [0.32, 0.38, 0.24],
      mossAmount: 0.5,
      mossHeight: 0.6,
      grime: 0.4,
      noiseScale: 1.2,
      bleach: [1.35, 1.3, 1.2],
      bleachAmount: 1,
      bleachScale: 0.9,
      streak: 0.5,
      streakScale: 4,
    },
    hull: {
      stepKey: 'planks',
      lift: 0,
      length: 18,
      beam: 3,
      depth: 3.5,
      bulwark: 0.6,
      widest: 0.38,
      transom: 0.74,
      entry: 2,
      bilge: 0.5,
      forefoot: 0.72,
      sheer: [0.7, 1.1],
      sink: 0.3,
      pitch: -0.07,
      insideCut: 0.62,
      roll: 0.1,
      step: 0.45,
      weather: 1,
      wet: { above: 0.35, blend: 0.25, moss: 0.9 },
      rock: { step: 0.4, kStep: 0.05 },
      clear: { ahead: 1, behind: 1, side: 1 },
      break: { at: 0.3, gap: 0.03, ragged: 0.035, splinter: 0.5, splinterOut: 0.4 },
      stern: { drift: 2.2, offset: 0.4, sink: 2.6, pitch: 0.12, roll: 0.2, yaw: 0.3 },
      castles: [
        { from: 0, to: 0.17, rise: 1.5, ramp: 0.03, door: { width: 0.9, height: 1.25 }, stairs: [-1.55, 1.55], hole: { at: 0.04, length: 0.025, center: -0.27, width: 0.3 } },
        { from: 0.87, to: 1, rise: 0.9, ramp: 0.03, door: null, stairs: [-0.95, 0.95] },
      ],
      planks: {
        texture: PLANKS_TEXTURE,
        texturePlanks: PLANKS_TEXTURE_PLANKS,
        tile: 2,
        thickness: 0.07,
        strakes: 13,
        bulwarkStrakes: 4,
        highFrom: 0.85,
        pieceMin: 2.2,
        pieceMax: 4.6,
        missing: 0.03,
        missingHigh: 0.12,
        transomMissing: 0.08,
        sprung: 0.06,
        sprungOut: 0.25,
        tint: [0.56, 0.5, 0.44],
        shadeSpread: 0.3,
      },
      wale: { k: [0.88, 0.96], out: 0.05, thickness: 0.12, tint: [0.3, 0.26, 0.22] },
      ceiling: { thickness: 0.05, missing: 0.3, torn: 1.25, tint: [0.42, 0.37, 0.32] },
      ribs: { spacing: 0.6, width: 0.14, depth: 0.15, broken: 0.15, brokenAt: [1.05, 1.9], tint: [0.5, 0.44, 0.38], shadeSpread: 0.25 },
      keel: { width: 0.26, below: 0.28, above: 0.14, stemAbove: 0.5, tint: [0.45, 0.4, 0.35], shadeSpread: 0.1 },
      rail: { width: 0.14, height: 0.09, pieceMin: 2, pieceMax: 4.5, missing: 0.12, tint: [0.5, 0.44, 0.38], shadeSpread: 0.2 },
      hold: { height: 0.6, plank: 0.26, gap: 0.012, thickness: 0.05, pieceMin: 2, pieceMax: 4, missing: 0.06, beamSpacing: 1.3, beam: 0.16, walk: [0.75, 0.5], tint: [0.52, 0.46, 0.4], shadeSpread: 0.25 },
      deck: {
        plank: 0.24,
        gap: 0.012,
        thickness: 0.05,
        pieceMin: 2,
        pieceMax: 4.5,
        missing: 0.05,
        beamSpacing: 1.1,
        beam: 0.18,
        tint: [0.62, 0.56, 0.48],
        shadeSpread: 0.3,
        hole: { at: 0.6, length: 0.06, center: 0.3, width: 0.4, beamsKept: 0.6 },
      },
      gunDeck: {
        below: 2.1,
        to: 0.55,
        broken: 0.05,
        landing: 0.15,
        barrel: 1,
        plank: 0.24,
        gap: 0.012,
        thickness: 0.05,
        pieceMin: 1.5,
        pieceMax: 3.5,
        missing: 0.05,
        beamSpacing: 1.2,
        beam: 0.16,
        tint: [0.5, 0.44, 0.38],
        shadeSpread: 0.25,
        gunAbove: 0.4,
        bulkhead: {
          board: 0.22,
          thickness: 0.06,
          gap: 0.012,
          missing: 0.18,
          missingLow: 0.04,
          jag: 0.4,
          split: 0.3,
          sag: 0.04,
          hole: { c: -1.05, h: 1.05, rc: 0.55, rh: 0.6 },
          leaning: [{ c: -1.25, yaw: 0.15, foot: 0.55, top: 1.45 }, { c: -0.35, yaw: -0.2, foot: 0.4, top: 1.05 }],
          door: 1.85,
          doorExtra: 0.23,
          post: 0.1,
          tint: [0.46, 0.4, 0.34],
          shadeSpread: 0.25,
        },
        stairs: { c: 0.75, step: 0.26, run: 0.28, missing: [], cracked: 0.35, railMissing: 0.6 },
        cannons: [{ port: 0, side: 1 }, { port: 1, side: 1 }, { port: 0, side: -1 }, { port: 1, side: -1 }],
      },
      castle: {
        plank: 0.24,
        gap: 0.012,
        thickness: 0.06,
        board: 0.22,
        pieceMin: 1.5,
        pieceMax: 3.5,
        missing: 0.08,
        tint: [0.58, 0.52, 0.45],
        shadeSpread: 0.3,
        baluster: { step: 0.32, width: 0.07, height: 0.45, missing: 0.15, railMissing: 0.15 },
        stairs: { width: 0.62, step: 0.3, run: 0.25, overlap: 0.03, tread: 0.05, stringer: [0.06, 0.22], lip: 0.04, rail: 0.8, post: 0.06, railMissing: 0.3, tint: [0.54, 0.47, 0.4], shadeSpread: 0.25 },
      },
      dents: [
        { side: -1, at: 0.68, k: 0.42, length: 0.15, height: 0.75, depth: 0.28 },
        { side: 1, at: 0.86, k: 0.45, length: 0.06, height: 0.35, depth: 0.14 },
        { side: -1, at: 0.12, k: 0.4, length: 0.05, height: 0.3, depth: 0.12 },
      ],
      fouling: {
        line: 0.45,
        salt: 0.09,
        tint: [0.3, 0.31, 0.25],
        mix: 0.55,
        moss: 0.35,
        saltTint: [0.82, 0.8, 0.74],
        saltMix: 0.4,
        barnacles: { density: 1.6, cluster: 5, spread: 0.12, radius: [0.015, 0.035], height: 0.8, taper: 0.55, sides: 6, tint: [0.56, 0.54, 0.48], shadeSpread: 0.3 },
      },
      splinters: { count: 2, chance: 0.65, length: [0.05, 0.28] },
      breach: { side: -1, at: 0.68, length: 0.09, low: -0.15, high: 0.93, passage: 0.046, ragged: 0.25, beamCut: 0.7 },
      gunports: {
        at: [0.35, 0.43, 0.51],
        size: 0.48,
        below: 1.22,
        frame: 0.07,
        out: 0.03,
        depth: 0.08,
        tint: [0.36, 0.3, 0.25],
        lid: 0.05,
        lidSwing: [0.4, 1.4],
        lidMissing: 0.35,
      },
      sternDress: {
        windows: {
          count: 4,
          spread: 0.75,
          width: 0.42,
          height: [0.35, 1.15],
          frame: 0.07,
          depth: 0.08,
          ledge: 0.1,
          bar: 0.04,
          rungs: [0.5],
          tint: [0.42, 0.34, 0.26],
        },
        gallery: {
          depth: 0.85,
          reach: 0.92,
          board: 0.2,
          gap: 0.012,
          floor: 0.06,
          beam: 0.1,
          fascia: 0.16,
          brackets: [-0.85, 0, 0.85],
          bracketDrop: 0.8,
          rail: 0.8,
          railSize: 0.07,
          railGap: [0.35, 1.05],
          baluster: 0.055,
          balusterStep: 0.2,
          balustersMissing: [4, 13, 17],
          post: 0.1,
          posts: [-1, -0.5, 0.5, 1],
          boardsMissing: [2],
          tint: [0.5, 0.43, 0.36],
          roof: { lift: 1.45, over: 0.15, thick: 0.06, slope: 0.12, boardsMissing: [3] },
        },
        quarter: { at: [0.05, 0.11], height: [0.4, 1.1], width: 0.4 },
        lantern: { post: 0.7, size: 0.32, iron: [0.17, 0.16, 0.15], glass: [0.55, 0.5, 0.32] },
        cabin: {
          tint: [0.5, 0.41, 0.33],
          shadeSpread: 0.25,
          table: { at: [0.75, 0.65], yaw: 0.35, loose: 3, snapped: 1 },
          chairs: [{ at: [1.9, 0.1], yaw: 2.6 }, { at: [0.5, -0.55], yaw: 1.1 }],
          bunk: { at: [1.6, 1.72], size: [1.9, 0.4, 0.72], frame: 0.06, board: 0.18, end: 0.45, slats: 5, slat: [0.09, 0.025], slatMissing: 0.35 },
          chest: { at: [0.85, -1.45], yaw: 0.1, wall: 0.04 },
          barrel: { at: [2.45, -1.45], yaw: 0.3, radius: 0.26, length: 0.75, stave: [0.09, 0.025], staves: [[0.5, 0.3, 1.2, 0.45], [0.6, -0.5, 1.1, -0.9], [-0.7, 0.45, -0.1, 0.65]] },
          bottle: [1.1, 1.35],
          debris: { count: 7, area: [[0.3, 2.8], [-1.6, 1.6]], length: [0.4, 1.1], width: [0.12, 0.24], thick: 0.04, leaning: 0.3 },
        },
        wheel: { at: 0.1, lift: 0.95, radius: 0.5, rim: 0.035, spokes: 8, spoke: 0.025, handle: 0.15, hub: 0.08, peg: 0.1, tint: [0.5, 0.4, 0.3] },
      },
      masts: [
        {
          at: 0.45,
          radius: 0.27,
          height: [5, 5.6],
          splinter: 0.5,
          nest: { below: 1.3, radius: 0.85, thick: 0.08, rail: 0.4, post: 0.035, broken: 0.25 },
          shrouds: { count: 3, spacing: 0.55, back: 0.9, below: 1.4, broken: 0.2, ratline: 0.38, ratlineMissing: 0.15 },
          yard: { radius: 0.12, hang: 0.5, reach: 1.4, swing: 0.8, over: 0.3 },
          sail: { from: 0.05, to: 0.8, drop: 2.6, dropEnd: 0.5, wave: 0.12, colors: { cloth: '#cdbf9c', seam: '#9a8b6c', stain: '#5e4f38' } },
        },
        {
          at: 0.9,
          radius: 0.21,
          height: [3, 3.6],
          splinter: 0.4,
          shrouds: { count: 2, spacing: 0.5, back: 0.6, below: 0.6, broken: 0.3, ratline: 0.38, ratlineMissing: 0.2 },
        },
      ],
      holdNet: {
        from: 0.775,
        keep: 0.01,
        edge: 1.3,
        mast: 1.65,
        sag: 0.3,
        gather: 0.2,
        cols: 12,
        rows: 10,
        colors: { rope: '#8c7a58', float: '#a0703a' },
        wood: [0.5, 0.4, 0.3],
        barrels: [
          { at: 0.785, c: -0.3, height: 0.8, radius: 0.22 },
          { at: 0.785, c: 0.25, height: 0.75, radius: 0.21 },
          { at: 0.8, c: 0, height: 0.7, radius: 0.2 },
        ],
        crates: [
          { on: [0.35, 0.3], size: 0.42, tint: [0.62, 0.52, 0.4] },
          { on: [0.65, 0.35], size: 0.36, tint: [0.58, 0.48, 0.37] },
          { on: [0.5, 0.6], size: 0.3, tint: [0.66, 0.55, 0.42] },
        ],
      },
      shot: {
        radius: 0.075,
        tray: 0.1,
        rim: 0.05,
        tint: [0.45, 0.38, 0.3],
        racks: [
          { at: 0.38, c: 0.75, size: [5, 3] },
          { at: 0.47, c: -0.8, size: [4, 3] },
          { at: 0.51, c: 0.8, size: [4, 3], layers: 2 },
          { at: 0.345, c: -0.75, size: [4, 2], layers: 1 },
        ],
        spill: { from: [0.345, -0.75], to: [0.24, -1.7], count: 28, bias: 1.6, spread: 0.9, edge: 0.01 },
      },
      fallenMast: { side: 1, at: 0.84, out: 1.8, yaw: 2.7, length: 6.5, radius: 0.22, sink: 0.25, moss: 0.3 },
      bowsprit: {
        length: 3.6,
        radius: 0.16,
        rise: 0.32,
        inboard: 1.2,
        bobstay: 1,
        figure: { below: 0.55, rise: 0.75, length: 0.85, radius: 0.15, head: 0.22, tint: [0.62, 0.5, 0.32] },
      },
      capstan: { at: 0.37, radius: 0.26, height: 0.7, cap: 0.14, bar: 0.04, bars: 0.85 },
      hatch: { at: 0.78, size: [1.3, 1.1], coaming: 0.14, bar: 0.05, gap: 0.16, tint: [0.5, 0.43, 0.36], shadeSpread: 0.2 },
      cannons: {
        radius: 0.13,
        length: 1.5,
        knob: 0.12,
        sink: 0.3,
        moss: 0.2,
        wheel: 0.11,
        iron: [0.2, 0.19, 0.18],
        wood: [0.45, 0.38, 0.32],
        carriage: [0.5, 0.25, 0.9],
        deck: [{ at: 0.4, side: 1 }, { at: 0.5, side: 1 }, { at: 0.36, side: -1 }, { at: 0.5, side: -1 }],
        sand: [{ side: 1, at: 0.95, out: 2.4, yaw: 0.7 }, { side: 1, at: 0.42, out: 2.2, yaw: 2.1 }],
      },
      beach: {
        moss: 0.15,
        spars: [
          { side: 1, at: 0.66, out: 3.6, yaw: 0.35, length: 6, radius: 0.16, sink: 0.2, taper: 0.3 },
          { side: 1, at: 0.7, out: 3.4, yaw: 1.75, length: 4.2, radius: 0.12, sink: 0.1, taper: 0.4, over: 0.22 },
        ],
        drape: { side: 1, at: 0.69, out: 3.5, yaw: 0.6, size: [3.4, 2.4], lift: 0.03, wrinkle: 0.04, fall: 0.45 },
        ropes: [
          { mast: 0, side: 1, at: 0.58, out: 4.6, sag: 0.9 },
          { mast: 0, side: 1, at: 0.74, out: 5.2, sag: 1.1 },
        ],
      },
      rope: { texture: ROPE_TEXTURE, tile: ROPE_TEXTURE_TILE, color: [0.64, 0.54, 0.38], radius: 0.022, shadeSpread: 0.2 },
      logs: { texture: LOG_TEXTURE, normal: LOG_NORMAL, tile: 1.2, tint: [0.78, 0.74, 0.6], shadeSpread: 0.15 },
    },
  },
};

export function getBuilding(key) {
  return BUILDINGS[key] || null;
}

export function getMapSite(key) {
  return MAP_SITES[key] || null;
}

export function buildingSize(entry) {
  const def = getBuilding(entry && entry.key);
  if (!def) return null;
  const turned = ((((Math.round(entry.rotation || 0)) % 4) + 4) % 4) % 2 === 1;
  return turned ? { width: def.depth, depth: def.width } : { width: def.width, depth: def.depth };
}

export function buildingCellKeys(entries) {
  const keys = new Set();
  for (const entry of entries || []) {
    for (const [cx, cz] of buildingCells(entry)) keys.add(`${cx},${cz}`);
  }
  return keys;
}

export function buildingCells(entry) {
  const size = buildingSize(entry);
  if (!size) return [];
  if (getBuilding(entry.key).boardwalk) return boardwalkCells(entry);
  const cells = [];
  for (let x = 0; x < size.width; x += 1) {
    for (let z = 0; z < size.depth; z += 1) cells.push([entry.cx + x, entry.cz + z]);
  }
  return cells;
}

function boardwalkCells(entry) {
  const half = CELL_SIZE / 2;
  const keys = new Set();
  const cells = [];
  for (const { area: [x0, z0, x1, z1] } of entry.decks || []) {
    for (let dx = Math.floor((x0 - half) / CELL_SIZE) + 1; dx * CELL_SIZE - half < x1; dx += 1) {
      for (let dz = Math.floor((z0 - half) / CELL_SIZE) + 1; dz * CELL_SIZE - half < z1; dz += 1) {
        const key = `${dx},${dz}`;
        if (keys.has(key)) continue;
        keys.add(key);
        cells.push([entry.cx + dx, entry.cz + dz]);
      }
    }
  }
  return cells;
}
