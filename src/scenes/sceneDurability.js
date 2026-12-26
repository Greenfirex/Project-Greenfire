// Část herní scény: opotřebení nástrojů a zbraní — úder do stromu či skály, zásah tvora a výstřel z luku ubírají výdrž.
// Rozbitá věc se sundá do batohu a opraví se u ponku; co opravit nejde (klacek), se zlomí a zmizí. Pruhy výdrže ukáže lišta, batoh i výbava.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, itemDurability } from '../data/catalogs/items.js';

const REPAIR = 'repair:';

export default {
  ownedCounts(itemKey) {
    const held = Object.values(this.equipmentSystem.slots).filter((key) => key === itemKey).length;
    return { bag: this.inventorySystem.count(itemKey), held };
  },

  usableCount(itemKey) {
    const { bag, held } = this.ownedCounts(itemKey);
    return bag + held - this.durability.brokenOf(itemKey);
  },

  onlyBroken(itemKey) {
    const broken = this.durability.brokenOf(itemKey);
    return broken > 0 && broken >= this.inventorySystem.count(itemKey);
  },

  wearWeapon() {
    this.durability.queue(this.equipmentSystem.get('weapon'));
  },

  wearHarvestTool(item) {
    const tool = this.harvestTool();
    if (tool && tool.harvest && tool.harvest.kinds.includes(item.def.kind)) this.durability.queue(tool.item);
  },

  updateItemWear() {
    for (const itemKey of this.durability.settle()) this.breakItem(itemKey);
    const wear = this.bagWear();
    this.hotbar.setWear(wear);
    this.characterPanel.setWear(wear);
  },

  bagWear() {
    const wear = {};
    for (const itemKey of this.durability.tracked()) wear[itemKey] = this.itemWearState(itemKey, this.durability, this.ownedCounts(itemKey));
    return Object.assign(wear, this.torchWear());
  },

  itemWearState(itemKey, source, { bag, held }) {
    const durability = itemDurability(itemKey);
    const left = source.leftOf(itemKey);
    const broken = source.brokenOf(itemKey);
    const usable = bag + held - broken;
    const fresh = usable - (left !== null ? 1 : 0);
    const share = left !== null ? left / durability.max : usable > 0 ? null : 0;
    const parts = [];
    if (left !== null) parts.push(`${Math.max(1, Math.round(share * 100))} %`);
    if (broken > 0) parts.push(bag + held > 1 ? `rozbité ${broken}` : 'rozbité, oprava u ponku');
    if (fresh > 0 && parts.length) parts.push(`nové ${fresh}`);
    return {
      share,
      bag: left !== null && held === 0 ? share : broken > 0 ? 0 : null,
      wet: false,
      text: parts.join(', '),
    };
  },

  breakItem(itemKey) {
    const def = ITEM_TYPES[itemKey];
    const repairable = Boolean(itemDurability(itemKey).repair);
    if (def.slot && this.equipmentSystem.get(def.slot) === itemKey) {
      this.equipmentSystem.set(def.slot, null);
      if (repairable) this.inventorySystem.add(itemKey, 1);
      this.sheathWeapon('instant');
    } else if (!repairable) {
      this.inventorySystem.remove(itemKey, 1);
    }
    this.log.add(repairable ? `Rozbito: ${def.displayName} (oprava u ponku)` : `Zlomeno: ${def.displayName}`, 'warn');
    this.refreshEquipment();
  },

  repairKey(itemKey) {
    return `${REPAIR}${itemKey}`;
  },

  repairedItem(key) {
    return typeof key === 'string' && key.startsWith(REPAIR) ? key.slice(REPAIR.length) : null;
  },

  repairKeys() {
    return Object.keys(ITEM_TYPES).filter((itemKey) => this.durability.repairsOf(itemKey) > 0).map((itemKey) => this.repairKey(itemKey));
  },

  repairItem(itemKey) {
    const durability = itemDurability(itemKey);
    if (!durability || !durability.repair || this.durability.repairsOf(itemKey) <= 0) return false;
    const cost = Object.entries(durability.repair.cost);
    if (!cost.every(([key, need]) => this.inventorySystem.count(key) >= need)) return false;
    for (const [key, need] of cost) this.inventorySystem.remove(key, need);
    this.durability.repair(itemKey);
    return true;
  },
};
