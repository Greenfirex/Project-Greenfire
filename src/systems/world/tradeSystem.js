// Zásoby obchodníků — kolik čeho který obchodník právě má. Co mu hráč prodá, může si zase koupit zpátky;
// každé ráno se zásoby vrátí na výchozí stav z katalogu obchodníků. O ceně ani o okně nic neví.
import { MERCHANTS } from '../../data/catalogs/merchants.js';
import { ITEM_TYPES } from '../../data/catalogs/items.js';

function freshStock() {
  const stock = {};
  for (const [key, merchant] of Object.entries(MERCHANTS)) stock[key] = { ...merchant.stock };
  return stock;
}

export default class TradeSystem {

  constructor() {
    this.apply(null);
  }

  goods(merchantKey) {
    return Object.entries(this.stock[merchantKey] || {}).map(([itemKey, amount]) => ({ itemKey, amount }));
  }

  amount(merchantKey, itemKey) {
    return (this.stock[merchantKey] || {})[itemKey] || 0;
  }

  take(merchantKey, itemKey, amount) {
    const stock = this.stock[merchantKey];
    if (!stock || !(amount > 0) || this.amount(merchantKey, itemKey) < amount) return false;
    stock[itemKey] -= amount;
    return true;
  }

  give(merchantKey, itemKey, amount) {
    const stock = this.stock[merchantKey];
    if (!stock || !(amount > 0)) return;
    stock[itemKey] = this.amount(merchantKey, itemKey) + amount;
  }

  restock() {
    this.stock = freshStock();
  }

  serialize() {
    const stock = {};
    for (const [key, items] of Object.entries(this.stock)) stock[key] = { ...items };
    return { stock };
  }

  apply(data) {
    this.stock = freshStock();
    const saved = data && data.stock && typeof data.stock === 'object' ? data.stock : {};
    for (const [merchantKey, items] of Object.entries(saved)) {
      if (!this.stock[merchantKey] || !items || typeof items !== 'object') continue;
      for (const [itemKey, amount] of Object.entries(items)) {
        if (!ITEM_TYPES[itemKey] || !Number.isFinite(amount) || amount < 0) continue;
        this.stock[merchantKey][itemKey] = Math.floor(amount);
      }
    }
  }

  defaultState() {
    return { stock: freshStock() };
  }
}
