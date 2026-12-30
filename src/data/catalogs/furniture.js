// Nábytek, drobnosti a pracovní místa. Vzhled určuje model nebo postup skládání v kódu.
// U nábytku se zadává výška desky, místa k sezení a poloha při spánku.
// Pracovní místa určují, kde stojí postava a kde se rozsvítí světlo.
import { ASSET_DIRS } from './assetPaths.js';

export const POTION_GLOW = { day: 0.6, night: 1, pulse: 0.3, speed: 0.8, shimmer: 1 };
export const LOW_BED_TOP = 0.4;

const STRAW_MATTRESS = { kind: 'bed', displayName: 'Slamník na zemi', model: `${ASSET_DIRS.props}pirate/mattress.glb`, box: [0.88, 0.52], height: 0.17, seed: 233, bedding: { at: [1.2, 0], face: Math.PI / 2, top: 0.13 } };

const RUNE_STONE = { kind: 'runeStone', box: [0.42, 0.2], height: 1.75, lamp: { light: 1, flame: 1, at: [0, 0.35] }, use: { kind: 'rune', onHint: 'dotknout se znaku', offHint: 'cestovat runovým kamenem' } };

export const LOG_END_COLORS = { wood: '#9c8468', ring: '#5c4636', crack: '#3a2c22', bark: '#3b3029' };

export const FURNITURE_WEAR = {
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
};

export const VOODOO_COLORS = {
  bone: [0.82, 0.77, 0.63], dark: [0.07, 0.05, 0.05], string: [0.4, 0.32, 0.2],
  beads: [[0.62, 0.12, 0.1], [0.16, 0.42, 0.44], [0.8, 0.6, 0.18], [0.4, 0.16, 0.42]],
  feathers: [[0.12, 0.11, 0.13], [0.55, 0.13, 0.1], [0.78, 0.73, 0.62]],
};

export const FURNITURE_STYLES = {
  brew: { radius: 0.36, color: [0.3, 0.85, 0.2], bubbles: 9, bubble: [0.03, 0.07] },
  skullPost: { pole: 0.05, sink: 0.35, arm: 0.3, skull: 0.27, tint: [0.6, 0.48, 0.38] },
  ghostLamp: { pole: 0.065, sink: 0.35, drop: 0.35, glass: 0.085, tint: [0.75, 0.66, 0.57], brew: [0.4, 0.95, 0.3], cork: [0.45, 0.33, 0.2] },
  herbBed: { half: [1.05, 0.5], log: 0.085, soilRadius: 0.62, sprouts: 7, tint: [0.7, 0.56, 0.43], soil: [0.2, 0.14, 0.1], leaf: [0.3, 0.5, 0.2] },
  clayPots: { clay: [0.5, 0.27, 0.16], band: [0.24, 0.14, 0.1], pots: [[-0.12, 0, 0.17, 0.42], [0.16, 0.06, 0.13, 0.3], [0.08, -0.14, 0.09, 0.18]] },
  herbBasket: { radius: 0.2, height: 0.26, weave: [0.55, 0.42, 0.24], leaf: [0.3, 0.44, 0.15] },
  toadCage: { radius: 0.21, height: 0.5, bars: 12, iron: [0.17, 0.16, 0.15], wood: [0.4, 0.29, 0.19], toad: [0.34, 0.42, 0.14], belly: [0.62, 0.6, 0.34] },
  books: { covers: [[0.34, 0.11, 0.09], [0.13, 0.24, 0.2], [0.3, 0.22, 0.1], [0.2, 0.13, 0.26], [0.36, 0.28, 0.16]], paper: [0.76, 0.69, 0.52], count: 5 },
  candles: { wax: [0.8, 0.72, 0.55], flame: [1, 0.72, 0.3], items: [[0, 0, 0.2, 0.035], [0.09, 0.03, 0.13, 0.03], [-0.07, 0.06, 0.09, 0.035], [0.02, -0.09, 0.06, 0.03]] },
  grate: { iron: [0.24, 0.22, 0.2], rust: [0.39, 0.22, 0.13], brass: [0.58, 0.4, 0.19], bars: 9 },
  table: { size: [1.5, 0.78, 0.85], plank: 0.22, top: 0.05, leg: 0.07, inset: 0.1, rail: 0.18, tint: [0.66, 0.57, 0.47], shadeSpread: 0.15, tile: 1.2 },
  bar: {
    size: [3, 1.05, 0.6], plank: 0.2, top: 0.06, overhang: 0.1, board: 0.03, post: 0.08, shelf: 0.45,
    rail: 0.2, railOut: 0.22, railRadius: 0.032, tint: [0.58, 0.48, 0.38], shadeSpread: 0.12, tile: 1.2,
  },
  chair: { size: [0.44, 0.95, 0.42], seat: 0.45, top: 0.04, leg: 0.045, slat: 0.07, slats: [0.45, 0.85], tint: [0.66, 0.57, 0.47], shadeSpread: 0.25, tile: 1.2 },
  chest: { size: [1.0, 0.58, 0.56], lid: 0.1, bands: [-0.32, 0.32], tint: [0.5, 0.38, 0.28], iron: [0.2, 0.18, 0.16] },
  netRack: {
    height: 1.75, width: 2.3, post: 0.06, bar: 0.04, sag: 0.25, drop: 1.25, sideDrop: 0.25,
    logTint: [0.72, 0.62, 0.46], logShadeSpread: 0.15, logTile: 1.2, weather: 1,
    colors: { rope: '#8c7a58', float: '#a0703a' },
  },
  timber: {
    tint: [0.66, 0.55, 0.42], shadeSpread: 0.2, tile: 1.2, fresh: [1.12, 0.9, 0.64], iron: [0.3, 0.27, 0.25],
    logTint: [1.25, 1, 0.8], logShadeSpread: 0.25, logTile: 1.2, weather: 0.35,
    mast: { length: 9.2, radius: 0.32, bark: 3, tip: 0.17, lift: 0.5, trestles: [-3.7, -1, 1.6, 4], width: 0.8 },
    sawhorse: { length: 2.2, radius: 0.19, lift: 0.62, saw: 1.5 },
    stack: { length: 2.4, layers: 6, boards: 4, board: 0.21, thick: 0.05 },
    pile: { length: 3, radius: 0.23, rows: 3 },
    stump: { radius: 0.36, height: 0.38 },
  },
  hunting: {
    tint: [0.62, 0.5, 0.36], shadeSpread: 0.2, tile: 1.2,
    straw: [0.72, 0.58, 0.32], shaft: [0.55, 0.42, 0.26], feather: [0.78, 0.74, 0.64], leather: [0.34, 0.2, 0.11], yew: [0.42, 0.24, 0.12], string: [0.8, 0.76, 0.66],
    target: {
      radius: 0.52, thick: 0.16, center: 1.05,
      rings: [[0.86, [0.82, 0.77, 0.64]], [0.62, [0.55, 0.12, 0.08]], [0.38, [0.82, 0.77, 0.64]], [0.16, [0.55, 0.12, 0.08]]],
      arrows: [[0.05, 0.07, 0.03], [-0.17, -0.1, -0.05], [0.2, -0.22, 0.04]],
    },
    rack: { width: 1.5, height: 1.3, bow: { height: 1.45, bend: 0.2 }, arrows: 8 },
    tracks: { soil: [0.3, 0.28, 0.21], print: [0.08, 0.075, 0.06], stride: 0.42, spread: 0.15, count: 6 },
  },
  lighthouse: {
    tint: [0.6, 0.53, 0.44], shadeSpread: 0.25, tile: 1.2, soot: [0.2, 0.18, 0.17],
    stone: [1.75, 1.66, 1.48], stoneSpread: 0.3, stoneTile: 1.6, bevel: 0.035, jitter: 0.014, lime: [2.5, 2.42, 2.2], limeAmount: 0.75,
    moss: [1.25, 1.42, 0.8],
    step: { width: 1.6, deep: 0.66, thick: 0.4 },
    chunk: { courses: [[-2, 2], [-2, 1], [-1, 1]], block: 0.66, tall: 0.38, thick: 0.62, tilt: 0.75 },
    beam: { length: 3, thick: 0.22 },
  },
  crypt: {
    stone: [0.92, 0.94, 0.9], dark: [0.68, 0.71, 0.69], hollow: [0.05, 0.05, 0.05], stoneSpread: 0.22, stoneTile: 1.6, bevel: 0.035, jitter: 0.012,
    pillar: { base: 1.05, shaft: 0.72, drum: 0.6, rubble: [[0.75, 0.3, 0.4, 0.5], [-0.6, 0.55, 0.32, 1.1], [0.2, -0.8, 0.46, 2]] },
    coffin: { size: [2.2, 0.75, 0.95], lid: 0.16 },
    bier: { rings: [[2.1, 0.2, 0], [1.55, 0.2, 0.2]], slab: [2.2, 0.2, 1, 0.95] },
  },
  oars: { length: 2.3, radius: 0.028, blade: [0.55, 0.025, 0.15], tint: [0.66, 0.55, 0.42], shadeSpread: 0.15, tile: 1.2 },
  boat: { size: [3.0, 0.95, 1.15], depth: 0.42, trestle: 0.55, tint: [0.6, 0.48, 0.36] },
  map: {
    size: [0.5, 0, 0.36], curl: 0.012, dagger: [0.17, 0.11], daggerTilt: 0.25, steel: [0.55, 0.56, 0.58], grip: [0.25, 0.15, 0.08],
    colors: { paper: '#c9b48a', burn: 'rgba(70,40,15,0.75)', stain: 'rgba(90,60,25,0.18)', land: '#b69a62', ink: '#3b2a1a', mark: '#8e1b12' },
  },
  page: {
    size: [0.21, 0, 0.29], curl: 0.006,
    colors: { paper: '#d6c497', burn: 'rgba(80,50,20,0.6)', stain: 'rgba(90,60,25,0.16)', ink: '#2f2216' },
  },
  plankHeap: { tint: [0.72, 0.66, 0.56], shadeSpread: 0.35, tile: 1.2, count: 11, length: [0.7, 1.35], width: 0.15, thick: 0.035, spread: 0.42 },
  key: { iron: [0.3, 0.28, 0.26], twine: [0.5, 0.4, 0.26], length: 0.15, ring: 0.028, thick: 0.007 },
  seaStone: { ash: [0.2, 0.19, 0.18], glow: [0.3, 1, 0.55], radius: 0.075, mound: 0.17 },
  bottle: { radius: 0.035, heights: [0.17, 0.215, 0.29], cork: [0.45, 0.33, 0.2], colors: [[0.1, 0.28, 0.14]], shards: [[0.12, 0.05, 0.03], [0.18, -0.04, 0.022], [0.08, -0.07, 0.018]] },
  mug: { radius: 0.042, height: 0.1, pewter: [0.48, 0.48, 0.5] },
  workbench: {
    size: [1.9, 0.88, 0.65], top: 0.08, leg: 0.09, inset: 0.08, shelf: 0.22, tint: [0.62, 0.53, 0.43], shadeSpread: 0.15, tile: 1.2,
    tools: [
      { at: [-0.55, 0.05], size: [0.32, 0.1, 0.12], yaw: 0.3 },
      { at: [-0.4, 0.12], size: [0.04, 0.03, 0.34], yaw: 0.3 },
      { at: [0.45, -0.08], size: [0.5, 0.025, 0.2], yaw: -0.15 },
      { at: [0.6, 0.15], size: [0.22, 0.16, 0.18], yaw: 0.5 },
    ],
  },
  furnace: {
    light: { color: [1, 0.55, 0.2], range: 7, day: 0.3, night: 1.6, flicker: 0.2, shadow: 'prefer' },
    halo: { size: 1.3, strength: 0.55, color: [1, 0.62, 0.28] },
    fire: true,
  },
  forge: {
    light: { color: [1, 0.55, 0.2], range: 7, day: 0.3, night: 1.6, flicker: 0.2, shadow: 'prefer' },
    halo: { size: 1.3, strength: 0.55, color: [1, 0.62, 0.28] },
    fire: true,
  },
  lantern: {
    light: { color: [1, 0.68, 0.36], range: 7, day: 0.15, night: 1.4, flicker: 0.12 },
    halo: { size: 0.9, strength: 0.5, color: [1, 0.72, 0.38] },
    candleFlame: {
      boxHeight: 0.005, capacity: 40, rate: 45, size: [0.035, 0.06], life: [0.15, 0.25], rise: [0.12, 0.22], spread: 0.006, drift: 0.05,
      lift: 0.1, colors: [[1, 0.95, 0.7], [1, 0.75, 0.3], [1, 0.4, 0.08]],
    },
  },
  runeStone: {
    size: [0.78, 1.75, 0.34], sink: 0.3, taper: 0.24, slant: 0.3, lean: -0.05,
    stone: [0.8, 0.79, 0.74], stoneSpread: 0.16, stoneTile: 1.6, bevel: 0.07, jitter: 0.012,
    feet: [[-0.42, 0.14, 0.34], [0.4, -0.12, 0.3], [0.3, 0.26, 0.22], [-0.2, -0.28, 0.27]],
    sign: { size: 0.72, y: 0.98, width: 0.036, groove: [0.13, 0.13, 0.12], glow: [0.42, 0.98, 0.86] },
    light: { color: [0.35, 1, 0.85], range: 5.5, day: 0.25, night: 1.2, flicker: 0.06 },
    halo: { size: 1.2, strength: 0.4, color: [0.4, 1, 0.86] },
  },
  torch: {
    height: 1.35, sink: 0.3, pole: 0.032, head: [0.052, 0.2], bands: [0.03, 0.15], band: 0.008,
    logTint: [0.72, 0.56, 0.4], logShadeSpread: 0.15, logTile: 1.2, weather: 1,
    headTint: [0.17, 0.12, 0.08], bandTint: [0.5, 0.4, 0.27],
    light: { color: [1, 0.6, 0.25], range: 9, day: 0.24, night: 1.8, flicker: 0.2, shadow: 'prefer' },
    halo: { size: 1.3, strength: 0.55, color: [1, 0.62, 0.28] },
    fire: true,
  },
};

export const FURNITURE_PIECES = {
  furniture_smuggler_door: { kind: 'smugglerDoor', displayName: 'Dřevěné dveře se závorou', box: [1, 0.16], height: 3, seed: 351, barrier: true, use: { kind: 'barredDoor', blocksSight: true, hint: 'odsunout závoru' } },
  furniture_contraband: { kind: 'contraband', displayName: 'Převázaný balík zboží', box: [0.51, 0.34], height: 0.54, seed: 353 },
  furniture_rat_nest: { kind: 'ratNest', displayName: 'Hnízdo hryzokrys', height: 0.33, seed: 355 },
  furniture_bottle_rack: { kind: 'bottleRack', displayName: 'Regál s pašovaným rumem', box: [0.79, 0.26], height: 1.65, seed: 357 },
  furniture_stone_steps: { kind: 'stoneSteps', displayName: 'Vyšlapané kamenné stupně', height: 0.25, seed: 359 },
  furniture_grate: { kind: 'grate', displayName: 'Zamčená železná mříž', box: [1.18, 0.16], height: 3.08, seed: 319, barrier: true },
  furniture_rat_grate: { kind: 'grate', displayName: 'Mříž u krysího hnízda', box: [1.03, 0.16], height: 3.08, seed: 361, barrier: true,
    use: { kind: 'barredDoor', key: 'rat_grate_key', hint: 'odemknout mříž', locked: 'Zamčeno. Klíč mají pašeráci ve své skrýši.' } },
  furniture_table: { kind: 'table', displayName: 'Stůl', box: [0.75, 0.43], height: 0.78, surface: 0.78, seed: 11 },
  furniture_table_round: { kind: 'roundTable', displayName: 'Kulatý stůl', model: `${ASSET_DIRS.props}pirate/table_round.glb`, box: [0.58, 0.58], height: 0.76, surface: 0.76, seed: 197 },
  furniture_stool: { kind: 'stool', displayName: 'Stolička', model: `${ASSET_DIRS.props}pirate/stool.glb`, box: [0.26, 0.26], height: 0.46, seed: 199 },
  furniture_stool_tall: { kind: 'stool', displayName: 'Barová stolička', model: `${ASSET_DIRS.props}pirate/stool_tall.glb`, box: [0.22, 0.22], height: 0.72, seed: 211 },
  furniture_bar: { kind: 'bar', displayName: 'Výčepní pult', box: [1.5, 0.32], height: 1.05, surface: 1.05, seed: 223 },
  furniture_chair: { kind: 'chair', displayName: 'Židle', model: `${ASSET_DIRS.props}pirate/chair.glb`, box: [0.28, 0.27], height: 0.95, seed: 23, seating: [{ at: [0, 0], face: 0 }] },
  furniture_chair_tipped: { kind: 'chair', displayName: 'Převržená židle', model: `${ASSET_DIRS.props}pirate/chair_tipped.glb`, height: 0.54, seed: 29 },
  furniture_chest: { kind: 'chest', displayName: 'Okovaná truhla', box: [0.5, 0.28], height: 0.58, surface: 0.58, seed: 31 },
  furniture_barrel: { kind: 'barrel', displayName: 'Sud', model: `${ASSET_DIRS.props}pirate/barrel.glb`, box: [0.4, 0.4], height: 0.95, surface: 0.95, seed: 37 },
  furniture_barrel_lying: { kind: 'barrel', displayName: 'Povalený sud', model: `${ASSET_DIRS.props}pirate/barrel_lying.glb`, box: [0.48, 0.4], height: 0.79, seed: 41 },
  furniture_crate: { kind: 'crate', displayName: 'Bedna', model: `${ASSET_DIRS.props}pirate/crate.glb`, box: [0.3, 0.3], height: 0.5, surface: 0.5, seed: 43 },
  furniture_crate_open: { kind: 'crate', displayName: 'Otevřená bedna', model: `${ASSET_DIRS.props}pirate/crate_open.glb`, box: [0.44, 0.32], height: 0.5, seed: 47 },
  furniture_crate_stack: { kind: 'crate', displayName: 'Bedny na sobě', model: `${ASSET_DIRS.props}pirate/crate_stack.glb`, box: [0.3, 0.3], height: 0.79, seed: 53 },
  furniture_keg: { kind: 'keg', displayName: 'Soudek', model: `${ASSET_DIRS.props}pirate/keg.glb`, box: [0.24, 0.24], height: 0.55, surface: 0.55, seed: 151 },
  furniture_keg_lying: { kind: 'keg', displayName: 'Povalený soudek', model: `${ASSET_DIRS.props}pirate/keg_lying.glb`, box: [0.28, 0.24], height: 0.47, seed: 157 },
  furniture_sack: { kind: 'sack', displayName: 'Pytel', model: `${ASSET_DIRS.props}pirate/sack.glb`, box: [0.17, 0.15], height: 0.55, seed: 163 },
  furniture_sack_grain: { kind: 'sack', displayName: 'Otevřený pytel obilí', model: `${ASSET_DIRS.props}pirate/sack_grain.glb`, box: [0.21, 0.18], height: 0.5, seed: 165 },
  furniture_sacks: { kind: 'sack', displayName: 'Hromádka pytlů', model: `${ASSET_DIRS.props}pirate/sacks.glb`, box: [0.36, 0.19], height: 0.89, seed: 167 },
  furniture_cannon: { kind: 'cannon', displayName: 'Dělo', model: `${ASSET_DIRS.props}pirate/cannon.glb`, box: [0.8, 0.47], height: 1.01, seed: 173 },
  furniture_cannonballs: { kind: 'shot', displayName: 'Dělové koule', model: `${ASSET_DIRS.props}pirate/cannonballs.glb`, height: 0.39, seed: 179 },
  furniture_net_rack: { kind: 'netRack', displayName: 'Sušák na sítě', box: [1.2, 0.12], height: 1.75, seed: 181 },
  furniture_signpost: { kind: 'signpost', displayName: 'Rozcestník', model: `${ASSET_DIRS.props}signpost/signpost.glb`, box: [0.08, 0.08], height: 2.05, scale: 1.2, seed: 191 },
  furniture_mast: { kind: 'timber', form: 'mast', displayName: 'Rozdělaný stěžeň', box: [4.65, 0.42], height: 1.14, seed: 401 },
  furniture_sawhorse: { kind: 'timber', form: 'sawhorse', displayName: 'Koza s pilou v kládě', box: [1.1, 0.4], height: 1.25, seed: 409 },
  furniture_plank_stack: { kind: 'timber', form: 'stack', displayName: 'Hranice prken', box: [1.25, 0.45], height: 0.52, seed: 419 },
  furniture_log_pile: { kind: 'timber', form: 'pile', displayName: 'Hromada klád', box: [1.6, 0.75], height: 1.25, seed: 421 },
  furniture_path_step: { kind: 'lighthouse', form: 'pathStep', slabs: [0.42, 0.58], displayName: 'Vyšlapaný stupeň', height: 0.05, seed: 443 },
  furniture_path_step_b: { kind: 'lighthouse', form: 'pathStep', slabs: [0.3, 0.36, 0.34], displayName: 'Popraskaný stupeň', height: 0.05, seed: 449 },
  furniture_path_step_c: { kind: 'lighthouse', form: 'pathStep', slabs: [0.66, 0.26], displayName: 'Ulomený stupeň', height: 0.05, seed: 457 },
  furniture_flat_stone: { kind: 'lighthouse', form: 'flatStone', displayName: 'Plochý kámen', box: [0.3, 0.24], height: 0.28, surface: 0.28, seed: 641 },
  furniture_tower_stones: { kind: 'lighthouse', form: 'stones', stones: [[0, 0, 1.15, 0.2], [0.72, 0.3, 0.8, 0.25], [-0.55, 0.5, 0.65, 0.3], [0.3, -0.62, 0.55, 0.3]], displayName: 'Kameny z věže', box: [0.6, 0.45], height: 0.42, seed: 479 },
  furniture_tower_stones_b: { kind: 'lighthouse', form: 'stones', stones: [[0, 0, 0.9, 0.3], [-0.62, -0.2, 0.6, 0.35]], displayName: 'Zapadlé kameny z věže', height: 0.3, seed: 487 },
  furniture_tower_chunk: { kind: 'lighthouse', form: 'wallChunk', displayName: 'Kus zdi z věže', box: [1.35, 0.65], height: 0.8, seed: 491 },
  furniture_broken_beam: { kind: 'lighthouse', form: 'beam', displayName: 'Zlomený trám', box: [1.4, 0.14], height: 0.3, seed: 499 },
  furniture_crypt_pillar: { kind: 'crypt', form: 'pillar', tall: 2.65, displayName: 'Sloup hrobky', box: [0.5, 0.5], height: 2.85, seed: 541 },
  furniture_crypt_pillar_broken: { kind: 'crypt', form: 'pillar', tall: 1.55, broken: true, displayName: 'Zlomený sloup hrobky', box: [0.5, 0.5], height: 1.55, seed: 547 },
  furniture_crypt_coffin: { kind: 'crypt', form: 'coffin', displayName: 'Kamenná rakev', box: [1.2, 0.58], height: 1.05, seed: 557 },
  furniture_crypt_coffin_open: { kind: 'crypt', form: 'coffin', open: true, displayName: 'Vyloupená kamenná rakev', box: [1.2, 0.7], height: 1.05, seed: 563 },
  furniture_crypt_bier: { kind: 'crypt', form: 'bier', displayName: 'Pohřební stůl', box: [2, 2], height: 1.15, seed: 569 },
  furniture_stump: { kind: 'timber', form: 'stump', displayName: 'Čerstvý pařez', box: [0.36, 0.36], height: 0.38, seed: 431 },
  furniture_stump_axe: { kind: 'timber', form: 'stump', axe: true, displayName: 'Špalek se sekerou', box: [0.36, 0.36], height: 0.8, seed: 433 },
  furniture_archery_target: { kind: 'hunting', form: 'target', displayName: 'Slaměný terč', box: [0.5, 0.3], height: 1.65, seed: 659 },
  furniture_bow_rack: { kind: 'hunting', form: 'rack', displayName: 'Stojan s luky a šípy', box: [0.85, 0.3], height: 1.5, seed: 661 },
  furniture_boar_tracks: {
    kind: 'hunting', form: 'tracks', displayName: 'Stopy kance', height: 0.03, flat: true, seed: 673,
    use: { kind: 'look', only: { quest: 'hunter_boar', stage: 'active' }, hint: 'prohlédnout stopy', say: 'Hluboké a čerstvé. Tenhle kanec nehubne.' },
  },
  furniture_oars: { kind: 'oars', displayName: 'Vesla', height: 0.08, seed: 193 },
  furniture_skull_post: { kind: 'skullPost', displayName: 'Kůl s lebkou', box: [0.06, 0.06], height: 1.75, seed: 271 },
  furniture_skull_post_horned: { kind: 'skullPost', displayName: 'Kůl s rohatou lebkou', box: [0.06, 0.06], height: 2.15, horns: 0.32, seed: 277 },
  furniture_ghost_lamp: { kind: 'ghostLamp', displayName: 'Křivá lucerna s lektvarem', box: [0.1, 0.1], height: 2.2, seed: 281, light: { color: [0.35, 1, 0.25], range: 4.5, lift: 1.5, day: 0.1, night: 0.85 } },
  furniture_herb_bed: { kind: 'herbBed', displayName: 'Záhon bylin', box: [1.15, 0.6], height: 0.3, seed: 283 },
  furniture_clay_pots: { kind: 'clayPots', displayName: 'Hliněné hrnce', box: [0.3, 0.2], height: 0.42, seed: 287 },
  furniture_herb_basket: { kind: 'herbBasket', displayName: 'Koš s bylinami', box: [0.24, 0.24], height: 0.4, seed: 293 },
  furniture_toad_cage: { kind: 'toadCage', displayName: 'Klec s ropuchou', box: [0.24, 0.24], height: 0.62, seed: 307 },
  furniture_books: { kind: 'books', displayName: 'Hromádka knih', box: [0.18, 0.15], height: 0.3, seed: 311 },
  furniture_hide_rug: { kind: 'rug', displayName: 'Kůže na podlahu', model: `${ASSET_DIRS.props}kaimo/hide_bed.glb`, height: 0.1, seed: 313 },
  furniture_anchor: { kind: 'anchor', displayName: 'Kotva', model: `${ASSET_DIRS.props}pirate/anchor.glb`, box: [0.4, 0.18], height: 1.3, seed: 59 },
  furniture_rope: { kind: 'rope', displayName: 'Stočené lano', model: `${ASSET_DIRS.props}rope/rope.glb`, scale: 1.45, box: [0.25, 0.25], height: 0.12, seed: 61 },
  furniture_boat: { kind: 'boat', displayName: 'Převrácená loďka', box: [1.5, 0.6], height: 0.95, seed: 67 },
  furniture_captain_skeleton: {
    kind: 'skeleton', displayName: 'Kostra v majáku', model: `${ASSET_DIRS.props}skeleton/skeleton_captain.glb`, height: 0.9, seed: 601,
    use: { kind: 'look', say: 'Ten šátek… ten znám.', hint: 'prohlédnout kostru' },
  },
  furniture_wreck_heap: {
    kind: 'plankHeap', displayName: 'Vyplavená prkna', height: 0.45, seed: 607,
    use: {
      kind: 'search', hint: 'prohledat vyplavená prkna', only: { not: 'wreck_cleared' }, when: { quest: 'way_home', stage: 'active', at: 'ship_log' },
      early: 'Samé haraburdí.', say: 'Něco mít museli. Podívám se pořádně.', set: 'wreck_cleared', sound: 'timberCreak',
    },
  },
  furniture_bench_planks: { kind: 'bench', displayName: 'Lavice z prken', model: `${ASSET_DIRS.props}pirate/bench_planks.glb`, box: [0.63, 0.28], height: 0.45, seed: 75, seating: [-0.35, 0.35].flatMap((x) => [{ at: [x, 0], face: 0 }, { at: [x, 0], face: Math.PI }]) },
  furniture_bench: { kind: 'bench', displayName: 'Lavička z kulatiny', model: `${ASSET_DIRS.props}pirate/bench.glb`, box: [0.67, 0.22], height: 0.45, seed: 71, seating: [-0.4, 0.4].flatMap((x) => [{ at: [x, 0], face: 0 }, { at: [x, 0], face: Math.PI }]) },
  furniture_cot: { kind: 'bed', displayName: 'Postel', model: `${ASSET_DIRS.props}pirate/cot.glb`, box: [0.95, 0.47], height: 0.59, seed: 229, bedding: { at: [0.15, 0.78], face: Math.PI, top: 0.48 } },
  furniture_hide_bed: { kind: 'bed', displayName: 'Kůže na rohoži', model: `${ASSET_DIRS.props}kaimo/hide_bed.glb`, box: [0.58, 0.92], height: 0.1, seed: 241, bedding: { at: [0.03, -1], face: 0.66, top: 0.16 } },
  furniture_mattress: STRAW_MATTRESS,
  furniture_mattress_moldy: { ...STRAW_MATTRESS, displayName: 'Plesnivý slamník', bedding: { ...STRAW_MATTRESS.bedding, spoiled: true } },
  furniture_hide_rack: { kind: 'rack', displayName: 'Sušák na kůže', model: `${ASSET_DIRS.props}goblin_camp/hide_rack.glb`, box: [0.85, 0.45], height: 1.54, seed: 127 },
  furniture_meat_spit: { kind: 'spit', displayName: 'Rožeň s masem', model: `${ASSET_DIRS.props}goblin_camp/meat_spit.glb`, height: 0.9, seed: 131 },
};

export const TRINKET_PIECES = {
  furniture_candles: { kind: 'candles', displayName: 'Hořící svíčky', height: 0.25, seed: 263, light: { color: [1, 0.6, 0.25], range: 4.8, lift: 0.5, day: 0.2, night: 1.35, flicker: [0.72, 1.08, 0.16] } },
  furniture_brew: { kind: 'brew', displayName: 'Svítící lektvar do kotle', height: 0.05, seed: 269, light: { color: [0.3, 1, 0.2], range: 6, lift: 0.35, day: 0.35, night: 1.5 } },
  furniture_map: { kind: 'map', displayName: 'Mapa pokladu s dýkou', height: 0.02, seed: 73 },
  furniture_page_wreck: { kind: 'page', displayName: 'Lodní deník (vrak)', height: 0.01, seed: 139, use: { kind: 'read', reading: 'ship_log', hint: 'přečíst lodní deník', only: { has: 'wreck_cleared' } } },
  furniture_page_lighthouse: { kind: 'page', displayName: 'Stránka u kostry (maják)', height: 0.01, seed: 149, use: { kind: 'read', reading: 'lighthouse_page', hint: 'přečíst stránku' } },
  furniture_page_islet: { kind: 'page', displayName: 'Vzkaz (ostrůvek)', height: 0.01, seed: 613, use: { kind: 'read', reading: 'islet_note', hint: 'přečíst vzkaz' } },
  furniture_key_cabin: {
    kind: 'key', displayName: 'Klíč od srubu', height: 0.02, seed: 619,
    use: { kind: 'search', hint: 'vzít klíč', only: { not: 'cabin_key_taken', lacks: 'cabin_key' }, when: { has: 'volavka_known' }, early: 'Cizí klíč. Nejdřív se zeptám toho u ohně.', gives: { cabin_key: 1 }, set: 'cabin_key_taken' },
  },
  furniture_lost_quiver: {
    kind: 'quiver', displayName: 'Zapomenutý toulec', model: `${ASSET_DIRS.props}quiver/quiver.glb`, height: 0.62, seed: 677,
    use: { kind: 'search', hint: 'vzít toulec', only: { not: 'lost_quiver_found' }, say: 'Na řemeni je vypálený dravec. Tohle někomu chybí.', gives: { lost_quiver: 1 }, set: 'lost_quiver_found' },
  },
  furniture_fire_stone: {
    kind: 'seaStone', displayName: 'Kámen v popelu', height: 0.16, seed: 631,
    use: { kind: 'search', hint: 'vyhrabat kámen z popela', only: { quest: 'way_home', stage: 'active', at: 'sea_stone' }, gives: { sea_stone: 1 }, set: 'stone_dug', hush: 4, sound: 'fireHiss' },
  },
  furniture_bottle: { kind: 'bottle', displayName: 'Zelená láhev', model: `${ASSET_DIRS.props}pirate/bottle_green.glb`, height: 0.31, seed: 79 },
  furniture_bottle_brown: { kind: 'bottle', displayName: 'Hnědá láhev', model: `${ASSET_DIRS.props}pirate/bottle_brown.glb`, height: 0.28, seed: 83 },
  furniture_bottle_broken: { kind: 'bottle', displayName: 'Rozbitá láhev', model: `${ASSET_DIRS.props}pirate/bottle_broken.glb`, height: 0.2, seed: 89 },
  furniture_bottle_wicker: { kind: 'bottle', displayName: 'Láhev v pletené slámě', model: `${ASSET_DIRS.props}pirate/bottle_wicker.glb`, height: 0.28, seed: 91 },
  furniture_pitcher: { kind: 'pitcher', displayName: 'Hliněný džbán', model: `${ASSET_DIRS.props}pirate/pitcher.glb`, height: 0.25, seed: 93 },
  furniture_mug: { kind: 'mug', displayName: 'Cínový hrnek', height: 0.1, seed: 97 },
  furniture_spyglass: { kind: 'spyglass', displayName: 'Dalekohled', model: `${ASSET_DIRS.props}pirate/spyglass.glb`, height: 0.06, seed: 101 },
  furniture_compass: { kind: 'compass', displayName: 'Kompas', model: `${ASSET_DIRS.props}pirate/compass.glb`, height: 0.05, seed: 103 },
  furniture_lantern: {
    kind: 'lantern', displayName: 'Lucerna', model: `${ASSET_DIRS.props}pirate/lantern.glb`, height: 0.42, seed: 107, lamp: { light: 0.2, flame: 0.145 },
    use: { kind: 'lamp', onHint: 'rozsvítit lucernu', offHint: 'zhasnout lucernu' },
  },
};

export const STATION_PIECES = {
  furniture_stash: { kind: 'chest', displayName: 'Truhla se skrýší', box: [0.5, 0.28], height: 0.58, surface: 0.58, seed: 31, use: { kind: 'stash', hint: 'otevřít truhlu' } },
  furniture_workbench: { kind: 'workbench', displayName: 'Ponk', box: [0.95, 0.33], height: 0.88, surface: 0.88, seed: 109, use: { kind: 'crafting', hint: 'pracovat u ponku' } },
  furniture_furnace: { model: `${ASSET_DIRS.props}iron/furnace.glb`, kind: 'furnace', displayName: 'Hliněná pec', box: [0.52, 0.52], height: 1.45, seed: 251, lamp: { light: 1.6, flame: 1.42 }, use: { kind: 'smelting', hint: 'tavit v peci' } },
  furniture_forge: { model: `${ASSET_DIRS.props}iron/forge-worn.glb`, kind: 'forge', displayName: 'Kovárna', box: [1.05, 0.4], height: 1, seed: 257, lamp: { light: 1, flame: 0.6, at: [-0.2, 0] }, use: { kind: 'forging', hint: 'kovat na kovadlině', at: [0.68, 0] } },
  furniture_rune_cabin: { ...RUNE_STONE, displayName: 'Runový kámen (za srubem)', seed: 521, use: { ...RUNE_STONE.use, place: 'cabin' } },
  furniture_rune_harbor: { ...RUNE_STONE, displayName: 'Runový kámen (u přístavu)', seed: 523, use: { ...RUNE_STONE.use, place: 'harbor' } },
  furniture_torch: { kind: 'torch', displayName: 'Pochodeň v zemi', box: [0.08, 0.08], height: 1.35, seed: 113, use: { kind: 'lamp', onHint: 'zapálit pochodeň', offHint: 'uhasit pochodeň' } },
};
