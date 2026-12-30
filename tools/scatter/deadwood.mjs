// Pařezy, padlé kmeny a velké větve ke stromům po celém ostrově, asi jeden kus na osm stromů. Dosadí je jen tam,
// kde jich je v okolí málo, a podle půdy vybírá druh (mech do džungle, suché dřevo na louku). Nikdy nezavře cestu.
import { getDecoration } from '../../src/data/catalogs/decorations.js';
import { CELL_SIZE, cellKey } from '../../src/utils/gridMath.js';
import { openMap, openLand, saveMap, roll, round } from './base.mjs';

const TREES_PER_PIECE = 8.5;
const REACH = 9;
const GAP = 3;
const SAME_GAP = 6;
const TREE_NEAR = 3;
const LEVEL = 0.75;
const LOG_REACH = 1.7;
const OFFSET = 0.5;
const SCALE = [0.85, 1.12];
const OWN = /^(stump_|tree_stump|log_mossy|fallen_)/;
const DEAD_TREE = 'tree_acacia_dead';
const LOGS = new Set(['log_mossy', 'fallen_log_dry', 'fallen_palm', 'fallen_branch']);
const POOLS = {
  floor_jungle: { log_mossy: 2, stump_hollow: 4, fallen_branch: 3, stump_broken: 1 },
  floor_mud: { log_mossy: 3, stump_hollow: 3, fallen_branch: 2, fallen_log_dry: 1 },
  floor_grass: { fallen_log_dry: 5, stump_weathered: 2, stump_broken: 3, fallen_branch: 5, tree_stump: 1 },
  floor_clay: { fallen_log_dry: 3, stump_weathered: 2, stump_broken: 1, fallen_branch: 2 },
  floor_gravel: { fallen_log_dry: 2, stump_weathered: 1, fallen_branch: 1 },
};
const PALM_WEIGHT = 5;
const DESERT = { fallen_log_dry: 2, fallen_branch: 1 };

const { map, mapPath, dryRun, level: sea } = openMap();
const { land, spots } = openLand(map, sea);
const decorations = map.decorations.filter((entry) => !entry.level);

const trees = new Map();
const present = new Map();
const taken = new Set();
const solid = new Set();
const loot = [];
for (const entry of decorations) {
  const key = cellKey(entry.cx, entry.cz);
  const def = getDecoration(entry.key);
  taken.add(key);
  if (/^tree_(?!stump)/.test(entry.key)) trees.set(key, entry.key);
  if (OWN.test(entry.key)) present.set(key, entry.key);
  if (def && (def.blocks || def.stone || def.tree)) solid.add(key);
  else if (def && def.gather) loot.push([entry.cx * CELL_SIZE + (entry.offsetX || 0), entry.cz * CELL_SIZE + (entry.offsetZ || 0)]);
}

const around = (cx, cz, reach, visit) => {
  for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) visit(cellKey(cx + dx, cz + dz), Math.max(Math.abs(dx), Math.abs(dz)));
};

function roomy(floor) {
  let free = true;
  let low = Infinity;
  let high = -Infinity;
  around(floor.cx, floor.cz, 1, (key) => {
    const near = land.get(key);
    if (!near || solid.has(key)) free = false;
    else {
      low = Math.min(low, near.liftY || 0);
      high = Math.max(high, near.liftY || 0);
    }
  });
  return free && high - low <= LEVEL;
}

const hidesLoot = (floor) => loot.some(([x, z]) => Math.hypot(x - floor.cx * CELL_SIZE, z - floor.cz * CELL_SIZE) < LOG_REACH);

function choose(floor, nearTrees, nearOwn) {
  const covered = hidesLoot(floor);
  const palm = nearTrees.some((key) => key.startsWith('tree_palm'));
  const dry = nearTrees.includes(DEAD_TREE);
  const leafy = nearTrees.some((key) => key !== DEAD_TREE && !key.startsWith('tree_palm'));
  const pool = floor.key === 'floor_sand' ? (dry ? { ...DESERT } : {}) : leafy ? { ...POOLS[floor.key] } : {};
  if (palm && !dry) pool.fallen_palm = PALM_WEIGHT;
  const list = Object.entries(pool).filter(([key]) => !nearOwn.includes(key) && !(LOGS.has(key) && covered));
  let pick = roll(floor.cx, floor.cz, 2102) * list.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [key, weight] of list) {
    pick -= weight;
    if (pick <= 0) return key;
  }
  return null;
}

const added = {};
const before = present.size;
const order = [...spots].sort((a, b) => roll(a.cx, a.cz, 2100) - roll(b.cx, b.cz, 2100));
for (const floor of order) {
  const { cx, cz } = floor;
  const here = cellKey(cx, cz);
  if (taken.has(here)) continue;
  let wanted = 0;
  let have = 0;
  let crowded = false;
  const nearTrees = [];
  const nearOwn = [];
  around(cx, cz, REACH, (key, far) => {
    const tree = trees.get(key);
    if (tree) wanted += 1 / TREES_PER_PIECE;
    if (tree && far <= TREE_NEAR) nearTrees.push(tree);
    const own = present.get(key);
    if (!own) return;
    have += 1;
    if (far < GAP) crowded = true;
    if (far < SAME_GAP) nearOwn.push(own);
  });
  if (crowded || !nearTrees.length || have + 0.5 >= wanted || !roomy(floor)) continue;
  const key = choose(floor, nearTrees, nearOwn);
  if (!key) continue;
  const entry = { key, cx, cz, rotation: round(roll(cx, cz, 2103) * 4) };
  const offsetX = round((roll(cx, cz, 2104) - 0.5) * OFFSET);
  const offsetZ = round((roll(cx, cz, 2105) - 0.5) * OFFSET);
  if (offsetX) entry.offsetX = offsetX;
  if (offsetZ) entry.offsetZ = offsetZ;
  entry.scale = round(SCALE[0] + (SCALE[1] - SCALE[0]) * roll(cx, cz, 2106));
  if (floor.liftY) entry.liftY = floor.liftY;
  map.decorations.push(entry);
  present.set(here, key);
  taken.add(here);
  if (!LOGS.has(key)) solid.add(here);
  added[`${floor.key} ${key}`] = (added[`${floor.key} ${key}`] || 0) + 1;
}
console.log(`Mrtvé dřevo: bylo ${before}, přibylo ${present.size - before}`, added);
saveMap(map, mapPath, dryRun);
