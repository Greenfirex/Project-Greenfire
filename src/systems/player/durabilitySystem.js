// Opotřebení nástrojů, zbraní a pochodní — kolik výdrže zbývá načatému kusu a kolik kusů je rozbitých.
// Od každého druhu je načatý nejvýš jeden kus a používá se první; rozbité kusy leží v batohu, dokud je hráč neopraví.
// Drží jen čísla podle klíče předmětu, batoh ani výbavu nezná.
import { itemDurability } from '../../data/catalogs/items.js';

export default class DurabilitySystem {

  constructor() {
    this.queued = {};
    this.apply(this.defaultState());
  }

  leftOf(itemKey) {
    return Number.isFinite(this.started[itemKey]) ? this.started[itemKey] : null;
  }

  brokenOf(itemKey) {
    return this.wrecked[itemKey] || 0;
  }

  repairsOf(itemKey) {
    const durability = itemDurability(itemKey);
    if (!durability || !durability.repair) return 0;
    return this.brokenOf(itemKey) + (this.leftOf(itemKey) !== null ? 1 : 0);
  }

  tracked() {
    return [...new Set([...Object.keys(this.started), ...Object.keys(this.wrecked)])];
  }

  spend(itemKey, amount) {
    const durability = itemDurability(itemKey);
    if (!durability || !(amount > 0)) return false;
    const left = this.leftOf(itemKey);
    const next = (left === null ? durability.max : left) - amount;
    if (next > 0) {
      this.started[itemKey] = next;
      return false;
    }
    delete this.started[itemKey];
    if (durability.repair) this.wrecked[itemKey] = this.brokenOf(itemKey) + 1;
    return true;
  }

  queue(itemKey, amount = 1) {
    if (!itemKey || !itemDurability(itemKey)) return;
    this.queued[itemKey] = (this.queued[itemKey] || 0) + amount;
  }

  settle() {
    const broke = [];
    for (const [itemKey, amount] of Object.entries(this.queued)) {
      if (this.spend(itemKey, amount)) broke.push(itemKey);
    }
    this.queued = {};
    return broke;
  }

  repair(itemKey) {
    const broken = this.brokenOf(itemKey);
    if (broken > 1) this.wrecked[itemKey] = broken - 1;
    else if (broken === 1) delete this.wrecked[itemKey];
    else delete this.started[itemKey];
  }

  part(itemKey, bag, held, amount) {
    const broken = this.brokenOf(itemKey);
    const leaving = Math.max(0, broken - Math.max(0, bag - amount));
    const left = bag + held - amount - (broken - leaving) <= 0 ? this.leftOf(itemKey) : null;
    return leaving > 0 || left !== null ? { broken: leaving, left } : null;
  }

  mend(itemKey, wear) {
    const durability = itemDurability(itemKey);
    if (!durability || !wear) return;
    if (durability.repair && wear.broken >= 1) this.wrecked[itemKey] = this.brokenOf(itemKey) + Math.floor(wear.broken);
    if (!Number.isFinite(wear.left) || wear.left <= 0) return;
    const mine = this.leftOf(itemKey);
    this.started[itemKey] = Math.min(durability.max, mine === null ? wear.left : Math.min(mine, wear.left));
  }

  fit(countOf) {
    for (const itemKey of this.tracked()) {
      const { bag, held } = countOf(itemKey);
      const broken = Math.min(this.brokenOf(itemKey), bag);
      if (broken > 0) this.wrecked[itemKey] = broken;
      else delete this.wrecked[itemKey];
      if (bag + held - broken <= 0) delete this.started[itemKey];
    }
  }

  serialize() {
    return { started: { ...this.started }, broken: { ...this.wrecked } };
  }

  apply(data) {
    this.started = {};
    this.wrecked = {};
    for (const [itemKey, left] of Object.entries((data && data.started) || {})) {
      const durability = itemDurability(itemKey);
      if (durability && Number.isFinite(left) && left > 0) this.started[itemKey] = Math.min(left, durability.max);
    }
    for (const [itemKey, count] of Object.entries((data && data.broken) || {})) {
      const durability = itemDurability(itemKey);
      if (durability && durability.repair && Number.isFinite(count) && count >= 1) this.wrecked[itemKey] = Math.floor(count);
    }
  }

  defaultState() {
    return { started: {}, broken: {} };
  }
}
