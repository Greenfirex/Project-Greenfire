// Katalog nábytku (stoly, židle, stoličky, výčepní pult, truhly, sudy, soudky, bedny, pytle, kotva, lano, loďka, lavička, postel, slamník, dělo s koulemi, sušáky, rozcestník, vesla, rožeň),
// drobností na něj a pracovních míst (ponk, hliněná pec, kovárna, pochodeň v zemi). `surface` je výška desky pro drobnosti, `seating` místa k sezení pro postavy (bod a směr pohledu sedícího),
// `bedding` místo u postele, odkud si postava lehá (bod, kde stojí, směr pohledu k posteli a výška matrace `top`),
// `use` dělá z kusu pracovní místo na klik (výroba, rozsvícení lucerny a pochodně). Tvary staví furnitureFactory, lano, sušák a rožeň jsou modely z Meshy (`model`, `scale`).
import { ASSET_DIRS } from './assetPaths.js';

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

export const FURNITURE_STYLES = {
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
    height: 1.45,
    clay: [0.6, 0.4, 0.28], soot: [0.13, 0.11, 0.1], ember: [0.42, 0.12, 0.04], stone: [0.5, 0.49, 0.46],
    sides: 18, body: { radius: 0.47, taper: 0.5, bulge: 0.12 }, rim: 0.045,
    mouth: { y: 0.3, radius: 0.17, front: 0.52 },
    stones: { count: 11, ring: 0.5, size: [0.27, 0.2, 0.2], shade: 0.3 },
    light: { color: [1, 0.55, 0.2], range: 7, day: 0.3, night: 1.6, flicker: 0.2, shadow: 'prefer' },
    halo: { size: 1.3, strength: 0.55, color: [1, 0.62, 0.28] },
    fire: true,
  },
  forge: {
    stone: [0.5, 0.49, 0.46], soot: [0.13, 0.11, 0.1], ember: [0.62, 0.17, 0.04], iron: [0.24, 0.24, 0.26], leather: [0.36, 0.22, 0.13],
    tint: [0.62, 0.53, 0.43], tile: 1.2,
    logTint: [0.72, 0.6, 0.46], logShadeSpread: 0.1, logTile: 1.2, weather: 0.4,
    hearth: { x: -0.2, size: [0.8, 0.6, 0.7], rows: 3, backRows: 5, stone: 0.2, shade: 0.3, coals: 22 },
    stump: { x: 0.68, radius: 0.2, height: 0.5 },
    anvil: { face: [0.4, 0.1, 0.16], waist: [0.18, 0.09, 0.11], foot: [0.28, 0.06, 0.18], horn: 0.18 },
    bellows: { from: -1.03, to: -0.66, y: 0.42, radius: 0.18, board: 0.03, pipe: 0.03 },
    hammer: { x: 0.05, z: 0.26, handle: 0.34, head: [0.07, 0.06, 0.14] },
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
  furniture_grate: { kind: 'grate', displayName: 'Zamčená železná mříž', box: [1.18, 0.16], height: 3.08, seed: 319, barrier: true },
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
  furniture_signpost: { kind: 'signpost', displayName: 'Rozcestník', model: `${ASSET_DIRS.props}pirate/signpost.glb`, box: [0.08, 0.08], height: 1.9, seed: 191 },
  furniture_oars: { kind: 'oars', displayName: 'Vesla', height: 0.08, seed: 193 },
  furniture_anchor: { kind: 'anchor', displayName: 'Kotva', model: `${ASSET_DIRS.props}pirate/anchor.glb`, box: [0.4, 0.18], height: 1.3, seed: 59 },
  furniture_rope: { kind: 'rope', displayName: 'Stočené lano', model: `${ASSET_DIRS.props}rope/rope.glb`, scale: 1.45, box: [0.25, 0.25], height: 0.12, seed: 61 },
  furniture_boat: { kind: 'boat', displayName: 'Převrácená loďka', box: [1.5, 0.6], height: 0.95, seed: 67 },
  furniture_chest_captain: {
    kind: 'chest', displayName: 'Kapitánova truhla', box: [0.5, 0.28], height: 0.58, surface: 0.58, seed: 149,
    use: { kind: 'read', reading: 'log_lighthouse', hint: 'otevřít kapitánovu truhlu' },
  },
  furniture_bench_planks: { kind: 'bench', displayName: 'Lavice z prken', model: `${ASSET_DIRS.props}pirate/bench_planks.glb`, box: [0.63, 0.28], height: 0.45, seed: 75, seating: [-0.35, 0.35].flatMap((x) => [{ at: [x, 0], face: 0 }, { at: [x, 0], face: Math.PI }]) },
  furniture_bench: { kind: 'bench', displayName: 'Lavička z kulatiny', model: `${ASSET_DIRS.props}pirate/bench.glb`, box: [0.67, 0.22], height: 0.45, seed: 71, seating: [-0.4, 0.4].flatMap((x) => [{ at: [x, 0], face: 0 }, { at: [x, 0], face: Math.PI }]) },
  furniture_cot: { kind: 'bed', displayName: 'Postel', model: `${ASSET_DIRS.props}pirate/cot.glb`, box: [0.95, 0.47], height: 0.59, seed: 229, bedding: { at: [0.15, 0.78], face: Math.PI, top: 0.48 } },
  furniture_hide_bed: { kind: 'bed', displayName: 'Kůže na rohoži', model: `${ASSET_DIRS.props}kaimo/hide_bed.glb`, box: [0.58, 0.92], height: 0.1, seed: 241, bedding: { at: [0.03, -1], face: 0.66, top: 0.16 } },
  furniture_mattress: { kind: 'bed', displayName: 'Slamník na zemi', model: `${ASSET_DIRS.props}pirate/mattress.glb`, box: [0.88, 0.52], height: 0.17, seed: 233, bedding: { at: [1.2, 0], face: Math.PI / 2, top: 0.13 } },
  furniture_hide_rack: { kind: 'rack', displayName: 'Sušák na kůže', model: `${ASSET_DIRS.props}goblin_camp/hide_rack.glb`, box: [0.85, 0.45], height: 1.54, seed: 127 },
  furniture_meat_spit: { kind: 'spit', displayName: 'Rožeň s masem', model: `${ASSET_DIRS.props}goblin_camp/meat_spit.glb`, height: 0.9, seed: 131 },
};

export const TRINKET_PIECES = {
  furniture_map: { kind: 'map', displayName: 'Mapa pokladu s dýkou', height: 0.02, seed: 73 },
  furniture_page_cabin: { kind: 'page', displayName: 'Stránka deníku (srub)', height: 0.01, seed: 137, use: { kind: 'read', reading: 'log_cabin', hint: 'přečíst stránku deníku' } },
  furniture_page_tavern: { kind: 'page', displayName: 'Stránka deníku (hospoda)', height: 0.01, seed: 149, use: { kind: 'read', reading: 'log_tavern', hint: 'přečíst stránku deníku' } },
  furniture_page_wreck: { kind: 'page', displayName: 'Stránka deníku (vrak)', height: 0.01, seed: 139, use: { kind: 'read', reading: 'log_wreck', hint: 'přečíst stránku deníku' } },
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
  furniture_workbench: { kind: 'workbench', displayName: 'Ponk', box: [0.95, 0.33], height: 0.88, surface: 0.88, seed: 109, use: { kind: 'crafting', hint: 'pracovat u ponku' } },
  furniture_furnace: { kind: 'furnace', displayName: 'Hliněná pec', box: [0.52, 0.52], height: 1.45, seed: 251, lamp: { light: 1.6, flame: 1.42 }, use: { kind: 'smelting', hint: 'tavit v peci' } },
  furniture_forge: { kind: 'forge', displayName: 'Kovárna', box: [1.05, 0.4], height: 1, seed: 257, lamp: { light: 1, flame: 0.6, at: [-0.2, 0] }, use: { kind: 'forging', hint: 'kovat na kovadlině', at: [0.68, 0] } },
  furniture_torch: { kind: 'torch', displayName: 'Pochodeň v zemi', box: [0.08, 0.08], height: 1.35, seed: 113, use: { kind: 'lamp', onHint: 'zapálit pochodeň', offHint: 'uhasit pochodeň' } },
};
