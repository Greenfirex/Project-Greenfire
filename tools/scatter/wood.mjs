// Dřevo ke sběru: suché kmínky s kůrou do hustě zarostlých míst (kde je v okolí nejvíc keřů, houštin a stromů)
// a vybledlé vyplavené dřevo na pláž. Na buňku se stromem, houštinou nebo kamenem je nedá.
// Nahradí jen svoje kusy dřeva na povrchu (podzemní patra nechá být).
import { openMap, replaceOwned, saveMap, roll, round, wetCells, sandKeys } from './base.mjs';

const FOREST_KEYS = ['wood_pole_a', 'wood_pole_b', 'wood_branch_a', 'wood_branch_b'];
const BEACH_KEYS = ['wood_log_a', 'wood_log_b', 'wood_log_c'];
const OWN_KEYS = [...FOREST_KEYS, ...BEACH_KEYS];
const BEACH_CHANCE = 0.05;
const BEACH_GAP = 6;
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
function place(keys, spot, gap, salt) {
  const { cx, cz } = spot;
  if (added.some((entry) => Math.abs(entry.cx - cx) < gap && Math.abs(entry.cz - cz) < gap)) return;
  const key = keys[Math.floor(roll(cx, cz, salt + 3) * keys.length)];
  const entry = { key, cx, cz, rotation: Math.floor(roll(cx, cz, salt + 5) * 4) };
  if (spot.lift) entry.liftY = spot.lift;
  const offsetX = round((roll(cx, cz, salt + 7) - 0.5) * OFFSET);
  const offsetZ = round((roll(cx, cz, salt + 9) - 0.5) * OFFSET);
  if (offsetX) entry.offsetX = offsetX;
  if (offsetZ) entry.offsetZ = offsetZ;
  added.push(entry);
}

for (const spot of candidates) if (roll(spot.cx, spot.cz, 501) < CHANCE) place(FOREST_KEYS, spot, GAP, 500);
const forest = added.length;

const sand = new Set(sandKeys());
const beach = [...floors.values()].filter((floor) => sand.has(floor.key) && !blocked.has(at(floor.cx, floor.cz))
  && (floor.liftY || 0) >= sea + DRY_MARGIN);
for (const floor of beach) {
  if (roll(floor.cx, floor.cz, 601) < BEACH_CHANCE) place(BEACH_KEYS, { cx: floor.cx, cz: floor.cz, lift: floor.liftY || 0 }, BEACH_GAP, 600);
}

const removed = (map.decorations || []).length - kept.length;
console.log(`Dřevo: ${forest} kmínků v ${candidates.length} hustě zarostlých buňkách, ${added.length - forest} kusů vyplaveného dřeva na ${beach.length} buňkách pláže (dřív ${removed} kusů, ty se nahradí).`);
map.decorations = kept;
replaceOwned(map, [], added);
saveMap(map, mapPath, dryRun);
