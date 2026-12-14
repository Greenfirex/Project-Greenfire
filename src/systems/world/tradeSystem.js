// Zásoby a pokladny obchodníků — kolik čeho a kolik zlaťáků který obchodník právě má. Co mu hráč prodá, může
// si zase koupit zpátky; každé ráno se zásoby i pokladna vrátí na výchozí stav z katalogu obchodníků. O ceně ani o okně nic neví.
import { MERCHANTS } from '../../data/catalogs/merchants.js';
import { ITEM_TYPES } from '../../data/catalogs/items.js';

function freshStock() {
  const stock = {};
  for (const [key, merchant] of Object.entries(MERCHANTS)) stock[key] = { ...merchant.stock };
  return stock;
}

function freshGold() {
  const gold = {};
  for (const [key, merchant] of Object.entries(MERCHANTS)) gold[key] = merchant.gold;
  return gold;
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

  purse(merchantKey) {
    return this.gold[merchantKey] || 0;
  }

  earn(merchantKey, amount) {
    if (merchantKey in this.gold && amount > 0) this.gold[merchantKey] += amount;
  }

  spend(merchantKey, amount) {
    if (!(amount > 0) || this.purse(merchantKey) < amount) return false;
    this.gold[merchantKey] -= amount;
    return true;
  }

  restock() {
    this.stock = freshStock();
    this.gold = freshGold();
  }

  serialize() {
    const stock = {};
    for (const [key, items] of Object.entries(this.stock)) stock[key] = { ...items };
    return { stock, gold: { ...this.gold } };
  }

  apply(data) {
    this.restock();
    const purses = data && data.gold && typeof data.gold === 'object' ? data.gold : {};
    for (const [merchantKey, amount] of Object.entries(purses)) {
      if (merchantKey in this.gold && Number.isFinite(amount) && amount >= 0) this.gold[merchantKey] = Math.floor(amount);
    }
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
    return { stock: freshStock(), gold: freshGold() };
  }
}
