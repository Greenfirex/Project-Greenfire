// Kusy dřeva ke sběru do hustě zarostlých míst — kde je v okolí buňky nejvíc keřů, houštin a stromů. Na buňku se stromem,
// houštinou nebo kamenem je nedá. Nahradí jen svoje kusy dřeva na povrchu (podzemní patra nechá být).
import { getDecoration } from '../../src/data/catalogs/decorations.js';
import { openMap, replaceOwned, saveMap, roll, round, wetCells } from './base.mjs';

const OWN_KEYS = ['wood_log_a', 'wood_log_b', 'wood_log_c'];
const GROWTH = /^(bush|thicket|tree_|plant_)/;
const NO_SHARE = /^(tree_|thicket|rock|boulder|campfire|furniture|loot_)/;
const REACH = 2;
const DENSE = 14;
const CHANCE = 0.35;
const GAP = 4;
const OFFSET = 1.2;
const DRY_MARGIN = 0.2;
const BUILDING_CLEAR = 4;

const { map, mapPath, dryRun, level: sea } = openMap();
const at = (cx, cz) => `${cx},${cz}`;
const levelOf = (entry) => (Number.isFinite(entry.level) ? entry.level : 0);

const floors = new Map();
for (const entry of map.floor || []) if (levelOf(entry) === 0) floors.set(at(entry.cx, entry.cz), entry);

const kept = (map.decorations || []).filter((entry) => !(OWN_KEYS.includes(entry.key) && levelOf(entry) === 0));
const growth = new Map();
const blocked = new Set();
for (const entry of kept) {
  if (levelOf(entry) !== 0) continue;
  const key = at(entry.cx, entry.cz);
  if (GROWTH.test(entry.key)) growth.set(key, (growth.get(key) || 0) + 1);
  if (NO_SHARE.test(entry.key)) blocked.add(key);
}
for (const building of map.buildings || []) {
  for (let dx = -BUILDING_CLEAR; dx <= BUILDING_CLEAR; dx++) {
    for (let dz = -BUILDING_CLEAR; dz <= BUILDING_CLEAR; dz++) blocked.add(at(building.cx + dx, building.cz + dz));
  }
}
for (const link of map.connectors || []) {
  for (const end of [link.from, link.to]) if (end && !end.level) blocked.add(at(end.cx, end.cz));
}
for (const step of map.path || []) if (!levelOf(step)) blocked.add(at(step.cx, step.cz));
for (const key of wetCells(map)) blocked.add(key);

const density = (cx, cz) => {
  let total = 0;
  for (let dx = -REACH; dx <= REACH; dx++) for (let dz = -REACH; dz <= REACH; dz++) total += growth.get(at(cx + dx, cz + dz)) || 0;
  return total;
};

const candidates = [];
for (const floor of floors.values()) {
  const { cx, cz } = floor;
  if (blocked.has(at(cx, cz)) || (floor.liftY || 0) < sea + DRY_MARGIN) continue;
  const score = density(cx, cz);
  if (score >= DENSE) candidates.push({ cx, cz, score, lift: floor.liftY || 0 });
}
candidates.sort((a, b) => b.score - a.score || roll(a.cx, a.cz, 7) - roll(b.cx, b.cz, 7));

const added = [];
for (const spot of candidates) {
  const { cx, cz } = spot;
  if (roll(cx, cz, 501) >= CHANCE) continue;
  if (added.some((entry) => Math.abs(entry.cx - cx) < GAP && Math.abs(entry.cz - cz) < GAP)) continue;
  const key = OWN_KEYS[Math.floor(roll(cx, cz, 503) * OWN_KEYS.length)];
  const entry = { key, cx, cz, rotation: Math.floor(roll(cx, cz, 505) * 4) };
  if (spot.lift) entry.liftY = spot.lift;
  const offsetX = round((roll(cx, cz, 507) - 0.5) * OFFSET);
  const offsetZ = round((roll(cx, cz, 509) - 0.5) * OFFSET);
  if (offsetX) entry.offsetX = offsetX;
  if (offsetZ) entry.offsetZ = offsetZ;
  added.push(entry);
}

const removed = (map.decorations || []).length - kept.length;
console.log(`Dřevo: ${added.length} kusů v ${candidates.length} hustě zarostlých buňkách (dřív ${removed} kusů, ty se nahradí). Druh: ${getDecoration(OWN_KEYS[0]).displayName}.`);
map.decorations = kept;
replaceOwned(map, [], added);
saveMap(map, mapPath, dryRun);
