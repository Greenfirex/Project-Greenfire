// Co leží v kontejneru (truhla, koš, kostlivec): vlastní obsah kusu z mapy (`loot`), jinak výchozí obsah druhu z katalogu.
import { ITEM_TYPES } from '../data/catalogs/items.js';

export function lootOf(entry, def) {
  const custom = Boolean(entry && entry.loot && typeof entry.loot === 'object');
  const source = custom ? entry.loot : (def && def.loot) || {};
  const items = {};
  for (const [itemKey, amount] of Object.entries(source)) {
    if (ITEM_TYPES[itemKey] && Number.isFinite(amount) && amount > 0) items[itemKey] = Math.round(amount);
  }
  return { items, custom };
}
