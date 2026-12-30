// Věci ke sběru rukama po celém ostrově: klacky, kameny, byliny a houby. Dosadí je jen tam, kde jich je v okolí málo,
// takže nic už položeného nepřesune ani nesmaže. Kolik čeho patří na který druh půdy, je v GROUPS (kusů na 1000 políček).
import { getDecoration } from '../../src/data/catalogs/decorations.js';
import { cellKey } from '../../src/utils/gridMath.js';
import { openMap, openLand, saveMap, roll, round } from './base.mjs';

const REACH = 9;
const OFFSET = 1.1;
const GROUPS = [
  {
    name: 'Klacky', keys: ['club_a', 'club_b', 'club_c', 'club_d', 'club_e', 'club_f', 'club_g', 'club_h'], gap: 3, salt: 1100,
    per: { floor_grass: 14, floor_jungle: 14, floor_clay: 12, floor_mud: 10, floor_gravel: 7, floor_sand: 6 },
  },
  {
    name: 'Kameny', keys: ['loose_stone'], counted: ['loose_stone', 'sharp_stone'], gap: 3, salt: 1200,
    per: { floor_grass: 18, floor_jungle: 14, floor_clay: 18, floor_mud: 10, floor_gravel: 24, floor_sand: 16 },
  },
  {
    name: 'Léčivé byliny', keys: ['plant_healing'], gap: 5, salt: 1300,
    per: { floor_grass: 8, floor_jungle: 7, floor_clay: 6, floor_mud: 5, floor_gravel: 3, floor_sand: 1.5 },
  },
  {
    name: 'Lesní houby', keys: ['mushroom_red', 'mushroom_tan'], gap: 3, salt: 1400, shade: true,
    per: { floor_grass: 10, floor_clay: 6, floor_jungle: 6, floor_mud: 5 },
  },
  {
    name: 'Svítivé houby', keys: ['mushroom_glow'], gap: 2, salt: 1500, shade: true, scale: [0.8, 1.25],
    per: { floor_jungle: 60 },
  },
];

const { map, mapPath, dryRun, level: sea } = openMap();
const at = cellKey;
const levelOf = (entry) => (Number.isFinite(entry.level) ? entry.level : 0);
const { land, spots } = openLand(map, sea);

const taken = new Set();
const shaded = new Set();
for (const entry of map.decorations || []) {
  if (levelOf(entry) !== 0) continue;
  const def = getDecoration(entry.key);
  const reach = def && (def.blocks || def.stone) ? Math.floor(((def.radius || 0) * (entry.scale || 1)) / 2 + 0.5) : 0;
  for (let dx = -reach; dx <= reach; dx++) for (let dz = -reach; dz <= reach; dz++) taken.add(at(entry.cx + dx, entry.cz + dz));
  if (/^(tree_|thicket|bush|stump|log_)/.test(entry.key)) {
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) shaded.add(at(entry.cx + dx, entry.cz + dz));
  }
}

for (const group of GROUPS) {
  const counted = group.counted || group.keys;
  const present = new Map();
  for (const entry of map.decorations) {
    if (levelOf(entry) === 0 && counted.includes(entry.key)) present.set(at(entry.cx, entry.cz), (present.get(at(entry.cx, entry.cz)) || 0) + 1);
  }
  const before = [...present.values()].reduce((sum, count) => sum + count, 0);
  const most = Math.max(...Object.values(group.per));
  const added = {};
  let total = 0;
  const order = spots
    .filter((floor) => group.per[floor.key] && (!group.shade || shaded.has(at(floor.cx, floor.cz))))
    .sort((a, b) => roll(a.cx, a.cz, group.salt) - roll(b.cx, b.cz, group.salt));
  for (const floor of order) {
    const { cx, cz } = floor;
    if (taken.has(at(cx, cz)) || roll(cx, cz, group.salt + 1) > group.per[floor.key] / most) continue;
    let wanted = 0;
    let have = 0;
    let crowded = false;
    for (let dx = -REACH; dx <= REACH; dx++) {
      for (let dz = -REACH; dz <= REACH; dz++) {
        const key = at(cx + dx, cz + dz);
        const near = land.get(key);
        if (near) wanted += (group.per[near.key] || 0) / 1000;
        const count = present.get(key) || 0;
        have += count;
        if (count && Math.abs(dx) < group.gap && Math.abs(dz) < group.gap) crowded = true;
      }
    }
    if (crowded || have + 0.5 >= wanted) continue;
    const key = group.keys[Math.floor(roll(cx, cz, group.salt + 2) * group.keys.length)];
    const entry = { key, cx, cz, rotation: round(roll(cx, cz, group.salt + 3) * 4) };
    const offsetX = round((roll(cx, cz, group.salt + 4) - 0.5) * OFFSET);
    const offsetZ = round((roll(cx, cz, group.salt + 5) - 0.5) * OFFSET);
    if (offsetX) entry.offsetX = offsetX;
    if (offsetZ) entry.offsetZ = offsetZ;
    if (group.scale) entry.scale = round(group.scale[0] + (group.scale[1] - group.scale[0]) * roll(cx, cz, group.salt + 6));
    if (floor.liftY) entry.liftY = floor.liftY;
    map.decorations.push(entry);
    taken.add(at(cx, cz));
    present.set(at(cx, cz), 1);
    added[floor.key] = (added[floor.key] || 0) + 1;
    total += 1;
  }
  console.log(`${group.name}: bylo ${before}, přibylo ${total}`, added);
}

saveMap(map, mapPath, dryRun);
