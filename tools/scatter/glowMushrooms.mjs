// Svítivé houby jen na půdu džungle — rostou v koloniích (místa vybírá šum), u stromů hustěji, sem tam i osamělý shluk.
// Na buňku jeden až dva shluky s náhodným posunem, natočením a velikostí. Nahradí jen svoje houby; ostatního se nedotkne.
import { CELL_SIZE } from '../../src/utils/gridMath.js';
import { openMap, saveMap, roll, round, valueNoise, blockedGround } from './base.mjs';

const KEY = 'mushroom_glow';
const JUNGLE = 'floor_jungle';
const COLONY_SIZE = 6;
const COLONY_EDGE = 0.6;
const IN_COLONY = 0.3;
const BY_TREE_BONUS = 0.15;
const LONE = 0.012;
const AMOUNT = [1, 2];
const SCALE = [0.8, 1.25];
const SPREAD = 0.55 * CELL_SIZE;
const DRY_MARGIN = 0.2;
const BUILDING_CLEAR = 4;

const { map, mapPath, dryRun, level: sea } = openMap();
const at = (cx, cz) => `${cx},${cz}`;
const levelOf = (entry) => (Number.isFinite(entry.level) ? entry.level : 0);
const blocked = blockedGround(map, BUILDING_CLEAR);

const kept = (map.decorations || []).filter((entry) => entry.key !== KEY);
const trees = new Set();
const taken = new Set();
for (const entry of kept) {
  if (levelOf(entry) !== 0) continue;
  if (String(entry.key).startsWith('tree_')) trees.add(at(entry.cx, entry.cz));
  else taken.add(at(entry.cx, entry.cz));
}

const added = [];
let jungleCells = 0;
for (const floor of map.floor || []) {
  if (levelOf(floor) !== 0 || floor.key !== JUNGLE) continue;
  const { cx, cz } = floor;
  if (blocked.has(at(cx, cz)) || taken.has(at(cx, cz)) || (floor.liftY || 0) < sea + DRY_MARGIN) continue;
  jungleCells += 1;
  const colony = valueNoise(cx / COLONY_SIZE + 31.7, cz / COLONY_SIZE - 12.3) > COLONY_EDGE;
  const chance = (colony ? IN_COLONY : LONE) + (colony && trees.has(at(cx, cz)) ? BY_TREE_BONUS : 0);
  if (roll(cx, cz, 801) >= chance) continue;
  const amount = Math.round(AMOUNT[0] + (AMOUNT[1] - AMOUNT[0]) * roll(cx, cz, 803));
  for (let index = 0; index < amount; index += 1) {
    const salt = 810 + index * 7;
    const entry = { key: KEY, cx, cz, rotation: round(roll(cx, cz, salt) * 4) };
    const offsetX = round((roll(cx, cz, salt + 1) - 0.5) * 2 * SPREAD);
    const offsetZ = round((roll(cx, cz, salt + 2) - 0.5) * 2 * SPREAD);
    if (offsetX) entry.offsetX = offsetX;
    if (offsetZ) entry.offsetZ = offsetZ;
    entry.scale = round(SCALE[0] + (SCALE[1] - SCALE[0]) * roll(cx, cz, salt + 3));
    if (floor.liftY) entry.liftY = floor.liftY;
    added.push(entry);
  }
}

const removed = (map.decorations || []).length - kept.length;
const cells = new Set(added.map((entry) => at(entry.cx, entry.cz))).size;
console.log(`Svítivé houby: ${added.length} shluků na ${cells} buňkách z ${jungleCells} volných buněk džungle (dřív ${removed}, ty se nahradí).`);

map.decorations = kept.concat(added);
saveMap(map, mapPath, dryRun);
