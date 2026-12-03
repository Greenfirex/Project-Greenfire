// Džungle — klacky a houby po půdě džungle (houby častěji u stromů), spadané palmové listy pod palmami a podrost:
// kapradiny (víc u stromů), sleziníky u paty stromů a sloní uši ve skupinkách (víc u vody).
// Nahradí jen svoje věci na půdě džungle; jinde na ostrově je nechá být.
import { getDecoration } from '../../src/data/catalogs/decorations.js';
import { CELL_SIZE } from '../../src/utils/gridMath.js';
import { openMap, replaceOwned, saveMap, roll, round, wetCells } from './base.mjs';

const JUNGLE = 'floor_jungle';
const STICKS = ['club_a', 'club_b', 'club_c', 'club_d', 'club_e', 'club_f', 'club_g', 'club_h'];
const MUSHROOMS = ['mushroom_red', 'mushroom_tan'];
const FRONDS = ['palm_frond_dry', 'palm_frond_green'];
const FERN = 'fern_meshy';
const NEST = 'fern_nest';
const EARS = ['elephant_ear_a', 'elephant_ear_b'];
const PLANTS = [FERN, NEST, ...EARS];
const OWN_KEYS = [...STICKS, ...MUSHROOMS, ...FRONDS, ...PLANTS];
const STICK_CHANCE = 0.11;
const STICK_GAP = 2;
const MUSHROOM_BY_TREE = 0.2;
const MUSHROOM_ELSEWHERE = 0.04;
const MUSHROOM_GAP = 2;
const RED_SHARE = 0.55;
const FRONDS_PER_PALM = [1, 0.6, 0.25];
const FROND_REACH = [0.7, 1.7];
const DRY_FROND_SHARE = 0.65;
const OFFSET = 1.3;
const SAME_GROUND = 0.6;
const DRY_MARGIN = 0.2;
const BUILDING_CLEAR = 4;
const TREE_NEAR = 1;
const WATER_NEAR = 3;
const UNDERGROWTH = {
  ears: { byWater: 0.22, elsewhere: 0.07, amount: [2, 3], scale: [0.8, 1.2], gap: 2 },
  nest: { byTree: 0.14, elsewhere: 0.02, amount: [1, 1], scale: [0.8, 1.2], gap: 2 },
  fern: { byTree: 0.18, elsewhere: 0.09, amount: [1, 3], scale: [0.8, 1.3], gap: 1 },
};
const CLUMP_SPREAD = 0.6 * CELL_SIZE;

const { map, mapPath, dryRun, level: sea } = openMap();
const at = (cx, cz) => `${cx},${cz}`;
const levelOf = (entry) => (Number.isFinite(entry.level) ? entry.level : 0);

const floors = new Map();
for (const entry of map.floor || []) if (levelOf(entry) === 0) floors.set(at(entry.cx, entry.cz), entry);
const jungleAt = (cx, cz) => {
  const floor = floors.get(at(cx, cz));
  return Boolean(floor) && floor.key === JUNGLE;
};

const blocked = new Set();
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

const usable = (cx, cz) => {
  const floor = floors.get(at(cx, cz));
  return Boolean(floor) && !blocked.has(at(cx, cz)) && (floor.liftY || 0) >= sea + DRY_MARGIN;
};

const kept = (map.decorations || []).filter((entry) => !(OWN_KEYS.includes(entry.key) && levelOf(entry) === 0 && jungleAt(entry.cx, entry.cz)));
const trees = new Set();
const palms = [];
const occupied = new Set();
for (const entry of kept) if (levelOf(entry) === 0) occupied.add(at(entry.cx, entry.cz));
const wet = new Set(wetCells(map));
for (const entry of kept) {
  if (levelOf(entry) !== 0 || !String(entry.key).startsWith('tree_')) continue;
  trees.add(at(entry.cx, entry.cz));
  if (entry.key.startsWith('tree_palm') && jungleAt(entry.cx, entry.cz)) palms.push(entry);
}

const added = [];
const crowded = (keys, cx, cz, gap) => added.some((entry) => keys.includes(entry.key) && Math.abs(entry.cx - cx) < gap && Math.abs(entry.cz - cz) < gap);

function add(key, cx, cz, offsetX, offsetZ, salt, scale) {
  const entry = { key, cx, cz, rotation: Math.floor(roll(cx, cz, 11 + salt) * 4) };
  if (scale) entry.rotation = round(roll(cx, cz, 11 + salt) * 4);
  if (scale) entry.scale = round(scale);
  const lift = floors.get(at(cx, cz)).liftY || 0;
  if (lift) entry.liftY = lift;
  if (round(offsetX)) entry.offsetX = round(offsetX);
  if (round(offsetZ)) entry.offsetZ = round(offsetZ);
  added.push(entry);
}

const randomOffset = (cx, cz, salt) => [(roll(cx, cz, 53 + salt) - 0.5) * OFFSET, (roll(cx, cz, 67 + salt) - 0.5) * OFFSET];

for (const floor of floors.values()) {
  const { cx, cz } = floor;
  if (floor.key !== JUNGLE || !usable(cx, cz)) continue;
  if (roll(cx, cz, 201) < STICK_CHANCE && !crowded(STICKS, cx, cz, STICK_GAP)) {
    const key = STICKS[Math.floor(roll(cx, cz, 203) * STICKS.length)];
    add(key, cx, cz, ...randomOffset(cx, cz, 200), 200);
  }
  const chance = trees.has(at(cx, cz)) ? MUSHROOM_BY_TREE : MUSHROOM_ELSEWHERE;
  if (roll(cx, cz, 301) < chance && !crowded(MUSHROOMS, cx, cz, MUSHROOM_GAP)) {
    const key = roll(cx, cz, 303) < RED_SHARE ? MUSHROOMS[0] : MUSHROOMS[1];
    add(key, cx, cz, ...randomOffset(cx, cz, 300), 300);
  }
}

for (const palm of palms) {
  const baseX = palm.cx * CELL_SIZE + (palm.offsetX || 0);
  const baseZ = palm.cz * CELL_SIZE + (palm.offsetZ || 0);
  const baseLift = floors.get(at(palm.cx, palm.cz)).liftY || 0;
  FRONDS_PER_PALM.forEach((chance, index) => {
    const salt = 400 + index * 10;
    if (roll(palm.cx, palm.cz, salt) >= chance) return;
    const angle = roll(palm.cx, palm.cz, salt + 1) * Math.PI * 2;
    const reach = FROND_REACH[0] + roll(palm.cx, palm.cz, salt + 2) * (FROND_REACH[1] - FROND_REACH[0]);
    const x = baseX + Math.cos(angle) * reach;
    const z = baseZ + Math.sin(angle) * reach;
    const cx = Math.round(x / CELL_SIZE);
    const cz = Math.round(z / CELL_SIZE);
    if (!usable(cx, cz) || Math.abs((floors.get(at(cx, cz)).liftY || 0) - baseLift) > SAME_GROUND) return;
    const key = roll(palm.cx, palm.cz, salt + 3) < DRY_FROND_SHARE ? FRONDS[0] : FRONDS[1];
    add(key, cx, cz, x - cx * CELL_SIZE, z - cz * CELL_SIZE, salt);
  });
}

const near = (set, cx, cz, reach) => {
  for (let dx = -reach; dx <= reach; dx += 1) {
    for (let dz = -reach; dz <= reach; dz += 1) if (set.has(at(cx + dx, cz + dz))) return true;
  }
  return false;
};
const between = ([low, high], t) => low + (high - low) * t;

function plant(keyOf, rule, cx, cz, salt) {
  const amount = Math.round(between(rule.amount, roll(cx, cz, salt + 1)));
  for (let index = 0; index < amount; index += 1) {
    const s = salt + 10 + index * 7;
    const spread = amount > 1 ? CLUMP_SPREAD : CLUMP_SPREAD * 0.5;
    add(keyOf(s), cx, cz, (roll(cx, cz, s) - 0.5) * 2 * spread, (roll(cx, cz, s + 1) - 0.5) * 2 * spread, s, between(rule.scale, roll(cx, cz, s + 2)));
  }
}

for (const floor of floors.values()) {
  const { cx, cz } = floor;
  if (floor.key !== JUNGLE || !usable(cx, cz) || occupied.has(at(cx, cz))) continue;
  const byTree = near(trees, cx, cz, TREE_NEAR);
  const byWater = near(wet, cx, cz, WATER_NEAR);
  const { ears, nest, fern } = UNDERGROWTH;
  if (roll(cx, cz, 501) < (byWater ? ears.byWater : ears.elsewhere) && !crowded(EARS, cx, cz, ears.gap)) {
    plant((s) => EARS[roll(cx, cz, s + 3) < 0.5 ? 0 : 1], ears, cx, cz, 510);
  } else if (roll(cx, cz, 601) < (byTree ? nest.byTree : nest.elsewhere) && !crowded([NEST], cx, cz, nest.gap)) {
    plant(() => NEST, nest, cx, cz, 610);
  } else if (roll(cx, cz, 701) < (byTree ? fern.byTree : fern.elsewhere)) {
    plant(() => FERN, fern, cx, cz, 710);
  }
}

const removed = (map.decorations || []).length - kept.length;
const count = (keys) => added.filter((entry) => keys.includes(entry.key)).length;
console.log(`Džungle: ${count(STICKS)} klacků, ${count(MUSHROOMS)} hub, ${count(FRONDS)} palmových listů pod ${palms.length} palmami (dřív tu bylo ${removed} kusů, ty se nahradí).`);
console.log(`Podrost: ${count([FERN])} kapradin, ${count([NEST])} sleziníků, ${count(EARS)} sloních uší.`);
console.log(`Druhy: ${[...new Set(added.map((entry) => getDecoration(entry.key).displayName))].join(', ')}.`);

map.decorations = kept;
replaceOwned(map, [], added);
saveMap(map, mapPath, dryRun);
