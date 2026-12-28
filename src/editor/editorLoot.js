// Část editoru: obsah kontejnerů (truhla, goblinský koš, kostlivec) — který kus je pod myší a co v něm leží.
// Vlastní obsah se ukládá u kusu v mapě (`loot`); bez něj platí výchozí obsah druhu z katalogu dekorací,
// u náhodné truhly losovaný podle kvality kusu (`grade`). Truhla smí mít i zámek (`lock`).
import { getDecoration } from '../data/catalogs/decorations.js';
import { getLootTable } from '../data/catalogs/lootTables.js';
import { getLock } from '../data/catalogs/locks.js';
import { levelOfEntry } from '../data/maps/areaShape.js';
import { cellToWorld } from '../utils/gridMath.js';
import { lootOf } from '../utils/lootContents.js';

const LOOT_PICK_REACH = 1.2;

function sameItems(a, b) {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

export function lootRefOf(entry) {
  return {
    key: entry.key,
    cx: entry.cx,
    cz: entry.cz,
    level: levelOfEntry(entry),
    offsetX: entry.offsetX || 0,
    offsetZ: entry.offsetZ || 0,
  };
}

export default {
  lootBoxes() {
    return ((this.layout && this.layout.decorations) || []).filter((entry) => {
      const def = entry ? getDecoration(entry.key) : null;
      return Boolean(def && def.loot) && levelOfEntry(entry) === this.paintLevel;
    });
  },

  lootBoxAt(spot) {
    if (!spot) return null;
    let best = null;
    let bestDistance = LOOT_PICK_REACH * LOOT_PICK_REACH;
    for (const entry of this.lootBoxes()) {
      const x = cellToWorld(entry.cx) + (entry.offsetX || 0);
      const z = cellToWorld(entry.cz) + (entry.offsetZ || 0);
      const distance = (x - spot.x) ** 2 + (z - spot.z) ** 2;
      if (distance > bestDistance) continue;
      best = entry;
      bestDistance = distance;
    }
    return best;
  },

  findLootEntry(ref) {
    if (!ref) return null;
    return this.lootBoxes().find((entry) => (
      entry.key === ref.key && entry.cx === ref.cx && entry.cz === ref.cz && levelOfEntry(entry) === ref.level
      && (entry.offsetX || 0) === ref.offsetX && (entry.offsetZ || 0) === ref.offsetZ
    )) || null;
  },

  lootContents(entry) {
    return lootOf(entry, getDecoration(entry.key));
  },

  setLootContents(entry, items) {
    if (!this.layout || !entry || !(this.layout.decorations || []).includes(entry)) return false;
    const def = getDecoration(entry.key);
    const wanted = items === null ? null : lootOf({ loot: items }, def).items;
    const fallback = lootOf(null, def).items;
    const next = wanted && !sameItems(wanted, fallback) ? wanted : null;
    const current = this.lootContents(entry);
    if (next === null ? !current.custom : current.custom && sameItems(current.items, next)) return false;
    this.pushHistory([]);
    if (next) entry.loot = next;
    else delete entry.loot;
    this.repaint([]);
    return true;
  },

  setLootGrade(entry, grade) {
    if (!this.layout || !entry || !(this.layout.decorations || []).includes(entry)) return false;
    const def = getDecoration(entry.key);
    const table = def && def.loot ? getLootTable(def.loot.table) : null;
    if (!table || !table.grades[grade]) return false;
    const next = grade === table.defaultGrade ? undefined : grade;
    if (entry.grade === next) return false;
    this.pushHistory([]);
    if (next) entry.grade = next;
    else delete entry.grade;
    this.repaint([]);
    return true;
  },

  setLootLock(entry, lock) {
    if (!this.layout || !entry || !(this.layout.decorations || []).includes(entry)) return false;
    const next = getDecoration(entry.key).lockable && getLock(lock) ? lock : undefined;
    if (entry.lock === next) return false;
    this.pushHistory([]);
    if (next) entry.lock = next;
    else delete entry.lock;
    this.repaint([]);
    return true;
  },
};
