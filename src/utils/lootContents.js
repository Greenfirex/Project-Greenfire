// Co leží v kontejneru (truhla, koš, kostlivec): vlastní obsah kusu z mapy (`loot`), jinak výchozí obsah druhu z katalogu.
// Druh s náhodnou tabulkou (`loot.table`) si obsah vylosuje podle kvality kusu (`grade`) až při prvním otevření.
import { ITEM_TYPES, MONEY_ITEM, RARITIES, itemRarity } from '../data/catalogs/items.js';
import { getLootTable } from '../data/catalogs/lootTables.js';

function between(range) {
  const [min, max] = Array.isArray(range) ? range : [range, range];
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pickRarity(odds) {
  const total = RARITIES.reduce((sum, rarity) => sum + (odds[rarity] || 0), 0);
  let roll = Math.random() * total;
  for (const rarity of RARITIES) {
    roll -= odds[rarity] || 0;
    if (roll < 0) return rarity;
  }
  return RARITIES[0];
}

function rollTable(table, grade) {
  const items = {};
  const left = Object.keys(table.pool).filter((itemKey) => ITEM_TYPES[itemKey]);
  for (let pick = between(grade.picks); pick > 0 && left.length; pick -= 1) {
    const rarity = pickRarity(grade.odds);
    const choices = left.filter((itemKey) => itemRarity(itemKey) === rarity);
    const from = choices.length ? choices : left;
    const itemKey = from[Math.floor(Math.random() * from.length)];
    left.splice(left.indexOf(itemKey), 1);
    const amount = between(table.pool[itemKey]);
    if (amount > 0) items[itemKey] = amount;
  }
  const gold = between(grade.gold || 0);
  if (gold > 0) items[MONEY_ITEM] = gold;
  return items;
}

export function lootOf(entry, def) {
  const custom = Boolean(entry && entry.loot && typeof entry.loot === 'object');
  const table = !custom && def && def.loot ? getLootTable(def.loot.table) : null;
  const grade = table ? (entry && table.grades[entry.grade] ? entry.grade : table.defaultGrade) : null;
  const source = custom ? entry.loot : (!table && def && def.loot) || {};
  const items = {};
  for (const [itemKey, amount] of Object.entries(source)) {
    if (ITEM_TYPES[itemKey] && Number.isFinite(amount) && amount > 0) items[itemKey] = Math.round(amount);
  }
  return { items, custom, table, grade };
}

export function freshLoot(entry, def) {
  const { items, table, grade } = lootOf(entry, def);
  return table ? rollTable(table, table.grades[grade]) : items;
}
