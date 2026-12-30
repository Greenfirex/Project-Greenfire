// Společný základ nástrojů, které sázejí drobnosti do souboru mapy.
// Načte mapu, spočítá terén stejným kódem jako hra a hlídá, aby se nástroje nepřekrývaly.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTerrainField } from '../../src/utils/terrainField.js';
import { DECORATION_TYPES, getDecoration } from '../../src/data/catalogs/decorations.js';
import { CELL_SIZE, cellKey } from '../../src/utils/gridMath.js';
import { fillLake } from '../../src/utils/lakeFill.js';

const DEFAULT_MAP = fileURLToPath(new URL('../../src/data/maps/glade/map.json', import.meta.url));

export const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const SHELL_KEYS = ['shore_shells', 'shore_shells_mid'];
export const STARFISH_KEYS = ['starfish'];
export const CORAL_KEYS = ['coral_clump_1', 'coral_clump_2', 'coral_clump_3', 'coral_clump_4', 'coral_clump_5', 'coral_clump_6', 'coral_clump_7', 'coral_clump_8', 'coral_clump_9', 'coral_clump_10'];
export const FLOWER_KEYS = [
  'flower_white', 'flower_yellow', 'flower_pink', 'flower_coral', 'flower_purple', 'flower_red',
];
export const SHELL_VARIANTS = SHELL_KEYS;
export const CORAL_VARIANTS = ['coral_clump_1', 'coral_clump_2', 'coral_clump_3', 'coral_clump_4', 'coral_clump_5', 'coral_clump_6', 'coral_clump_7', 'coral_clump_8', 'coral_clump_9', 'coral_clump_10'];

export function hash(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const top = hash(ix, iz) + (hash(ix + 1, iz) - hash(ix, iz)) * sx;
  const bottom = hash(ix, iz + 1) + (hash(ix + 1, iz + 1) - hash(ix, iz + 1)) * sx;
  return top + (bottom - top) * sz;
}

export function roll(cx, cz, salt) {
  return hash(cx + salt * 74.7, cz - salt * 41.3);
}

export function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function cellEntry(key, cx, cz, lift) {
  const entry = { key, cx, cz, rotation: 0 };
  if (lift) entry.liftY = Math.round(lift * 1000) / 1000;
  const offsetX = round((roll(cx, cz, 53) - 0.5) * 1.1);
  const offsetZ = round((roll(cx, cz, 67) - 0.5) * 1.1);
  if (offsetX) entry.offsetX = offsetX;
  if (offsetZ) entry.offsetZ = offsetZ;
  return entry;
}

export function shellVariant(cx, cz) {
  return roll(cx, cz, 29) < 0.5 ? SHELL_VARIANTS[0] : SHELL_VARIANTS[1];
}

export function coralVariant(seed) {
  const value = hash(seed * 1.7, seed * 0.9);
  return CORAL_VARIANTS[Math.min(CORAL_VARIANTS.length - 1, Math.floor(value * CORAL_VARIANTS.length))];
}

export function sandKeys() {
  return Object.keys(DECORATION_TYPES).filter((key) => {
    const def = getDecoration(key);
    return Boolean(def && def.surface && def.surface.spreads);
  });
}

export function openMap() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry');
  const mapPath = args.find((arg) => !arg.startsWith('--')) || DEFAULT_MAP;
  const map = JSON.parse(readFileSync(mapPath, 'utf8'));
  const level = map.waterLevel;
  if (!Number.isFinite(level)) {
    console.log('Mapa nemá hladinu vody — není kam sázet.');
    process.exit(0);
  }
  const field = createTerrainField(map);
  return { map, mapPath, dryRun, level, field };
}

export function occupiedCells(map, ownKeys) {
  const own = new Set(ownKeys || []);
  const taken = new Set();
  for (const part of ['path', 'clearing', 'decorations']) {
    for (const entry of map[part] || []) {
      if (!entry || own.has(entry.key)) continue;
      if (Number.isFinite(entry.cx) && Number.isFinite(entry.cz)) taken.add(cellKey(entry.cx, entry.cz));
    }
  }
  return taken;
}

export function sandCandidates(map, field, level, taken, limits) {
  const sand = new Set(sandKeys());
  const out = [];
  for (const entry of map.floor || []) {
    if (!entry || !sand.has(entry.key)) continue;
    const { cx, cz } = entry;
    if (!Number.isFinite(cx) || !Number.isFinite(cz)) continue;
    if (taken.has(cellKey(cx, cz))) continue;
    const above = field.heightAt(cx * CELL_SIZE, cz * CELL_SIZE) - level;
    if (above < limits.aboveMin || above > limits.aboveMax) continue;
    const waterNear = SIDES.some(([dx, dz]) => (
      field.heightAt((cx + dx) * CELL_SIZE, (cz + dz) * CELL_SIZE) - level <= limits.neighbourWater
    ));
    if (!waterNear) continue;
    out.push({ cx, cz, above, lift: entry.liftY || 0 });
  }
  return out;
}

export function deepCells(map, field, level, taken, minDepth) {
  const out = [];
  for (const entry of map.floor || []) {
    if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
    if (taken.has(cellKey(entry.cx, entry.cz))) continue;
    const depth = level - field.heightAt(entry.cx * CELL_SIZE, entry.cz * CELL_SIZE);
    if (depth < minDepth) continue;
    out.push({ cx: entry.cx, cz: entry.cz, lift: entry.liftY || 0, depth });
  }
  return out;
}

export function depthBandCells(map, field, level, band) {
  const out = [];
  for (const entry of map.floor || []) {
    if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
    const depth = level - field.heightAt(entry.cx * CELL_SIZE, entry.cz * CELL_SIZE);
    if (depth < band.minDepth || depth > band.maxDepth) continue;
    let clear = true;
    for (let dx = -band.reach; dx <= band.reach && clear; dx += 1) {
      for (let dz = -band.reach; dz <= band.reach; dz += 1) {
        const height = field.heightAt((entry.cx + dx) * CELL_SIZE, (entry.cz + dz) * CELL_SIZE);
        if (level - height < band.clearance) {
          clear = false;
          break;
        }
      }
    }
    if (clear) out.push({ cx: entry.cx, cz: entry.cz });
  }
  return out;
}

export function waterCellCount(map, field, level) {
  let total = 0;
  for (const entry of map.floor || []) {
    if (!entry || !Number.isFinite(entry.cx) || !Number.isFinite(entry.cz)) continue;
    if (level - field.heightAt(entry.cx * CELL_SIZE, entry.cz * CELL_SIZE) > 0) total += 1;
  }
  return total;
}

export function pickFarthest(cells, picked, minGap = 0, skip = null) {
  let best = null;
  let bestGap = -1;
  for (const cell of cells) {
    if (skip && skip.has(cellKey(cell.cx, cell.cz))) continue;
    let gap = 0;
    if (picked.length) {
      gap = Infinity;
      for (const other of picked) {
        const distance = Math.hypot(cell.cx - other.cx, cell.cz - other.cz);
        if (distance < gap) gap = distance;
      }
    }
    if (gap > bestGap) {
      bestGap = gap;
      best = cell;
    }
  }
  if (!best) return null;
  if (picked.length && bestGap < minGap) return null;
  return best;
}

export function wetCells(map) {
  const heights = new Map();
  for (const entry of map.floor || []) {
    if (!Number.isFinite(entry.level) || entry.level === 0) heights.set(cellKey(entry.cx, entry.cz), entry.liftY || 0);
  }
  const rivers = new Set();
  for (const river of map.rivers || []) for (const [cx, cz] of river.cells || []) rivers.add(cellKey(cx, cz));
  const wet = new Set(rivers);
  const cells = [...heights.keys()].map((key) => key.split(',').map(Number));
  const heightOf = (cx, cz) => heights.get(cellKey(cx, cz));
  for (const lake of map.lakes || []) {
    const filled = fillLake(lake.cx, lake.cz, lake.level, cells, heightOf, rivers);
    if (filled.overflow) continue;
    for (const [cx, cz] of filled.cells) wet.add(cellKey(cx, cz));
  }
  return wet;
}

export function blockedGround(map, buildingClear) {
  const blocked = new Set();
  for (const building of map.buildings || []) {
    for (let dx = -buildingClear; dx <= buildingClear; dx++) {
      for (let dz = -buildingClear; dz <= buildingClear; dz++) blocked.add(cellKey(building.cx + dx, building.cz + dz));
    }
  }
  for (const link of map.connectors || []) {
    for (const end of [link.from, link.to]) if (end && !end.level) blocked.add(cellKey(end.cx, end.cz));
  }
  for (const step of map.path || []) if (!step.level) blocked.add(cellKey(step.cx, step.cz));
  for (const key of wetCells(map)) blocked.add(key);
  return blocked;
}

const LAND_MARGIN = 0.2;
const LAND_STEP = 0.8;
const LAND_PATCH = 60;
const LAND_CLEAR = 4;
const BIG_BUILDINGS = {
  swamp_pyramid: 12, harbor_walks: 10, village_walks: 10, boardwalk: 7, shipwreck: 8, jungle_ruins: 8, lighthouse: 6, gravel_ruins: 7, meadow_shrine: 6,
};

export function openLand(map, sea) {
  const floors = new Map();
  for (const entry of map.floor || []) if (!entry.level) floors.set(cellKey(entry.cx, entry.cz), entry);
  const blocked = blockedGround(map, LAND_CLEAR);
  for (const building of map.buildings || []) {
    const clear = BIG_BUILDINGS[building.key] || 0;
    for (let dx = -clear; dx <= clear; dx++) for (let dz = -clear; dz <= clear; dz++) blocked.add(cellKey(building.cx + dx, building.cz + dz));
  }
  const land = new Map();
  for (const [key, floor] of floors) if ((floor.liftY || 0) >= sea + LAND_MARGIN && !blocked.has(key)) land.set(key, floor);

  const near = (floor, other) => other && Math.abs((other.liftY || 0) - (floor.liftY || 0)) <= LAND_STEP;
  const patchSize = new Map();
  for (const start of land.keys()) {
    if (patchSize.has(start)) continue;
    const patch = [start];
    patchSize.set(start, 0);
    for (let i = 0; i < patch.length; i++) {
      const floor = land.get(patch[i]);
      for (const [dx, dz] of SIDES) {
        const key = cellKey(floor.cx + dx, floor.cz + dz);
        if (patchSize.has(key) || !near(floor, land.get(key))) continue;
        patchSize.set(key, 0);
        patch.push(key);
      }
    }
    for (const key of patch) patchSize.set(key, patch.length);
  }
  const spots = [...land.values()].filter((floor) => patchSize.get(cellKey(floor.cx, floor.cz)) >= LAND_PATCH
    && SIDES.every(([dx, dz]) => near(floor, floors.get(cellKey(floor.cx + dx, floor.cz + dz)))));
  return { land, spots };
}

export function replaceOwned(map, keys, added) {
  const own = new Set(keys);
  const kept = (map.decorations || []).filter((entry) => entry && !own.has(entry.key));
  map.decorations = kept.concat(added);
}

export function saveMap(map, mapPath, dryRun) {
  if (dryRun) {
    console.log('Zkušební běh — soubor mapy se nezměnil.');
    return;
  }
  writeFileSync(mapPath, JSON.stringify(map), 'utf8');
  console.log(`Zapsáno do ${mapPath}`);
}