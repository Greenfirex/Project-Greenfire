// Část herní scény: vybavení — nasazení a sundání předmětů, model na postavě, staty, tasení zbraně a co má postava v ruce.
// Modely věcí, které hráč má, připraví předem na pozadí, aby se hra při prvním nasazení nebo jídle nezasekla.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { RECIPE_INK, warmScrollInk } from '../effects/scrollInk.js';
import { warmSpellFlash } from '../effects/spellFlash.js';
import { ITEM_TYPES, EQUIP_SLOTS, gearBonus, gearBowReload, itemFood, itemLesson, itemSpell, itemTravel, itemWeight, toolForItem, getTool, hotbarTool, itemFill } from '../data/catalogs/items.js';

export default {
  ownedItemKeys() {
    return [...Object.keys(this.inventorySystem.items || {}), ...Object.values(this.equipmentSystem.slots || {})];
  },

  warmOwnedItems() {
    if (!this.playerSystem.ready) return Promise.resolve();
    for (const key of this.ownedItemKeys()) {
      if (!key || this.warmedItems.has(key)) continue;
      this.warmedItems.add(key);
      this.warmQueue.push(key);
    }
    if (!this.warmRunning) this.warmRunning = this.drainWarmQueue().finally(() => { this.warmRunning = null; });
    return this.warmRunning;
  },

  async drainWarmQueue() {
    while (this.warmQueue.length) {
      const key = this.warmQueue.shift();
      try {
        await this.warmItem(key);
      } catch (err) {
        console.warn(`[výbava] Model předmětu „${key}“ se nepodařilo připravit předem.`, err);
      }
    }
  },

  async warmItem(itemKey) {
    const def = ITEM_TYPES[itemKey];
    if (!def) return;
    const tool = toolForItem(itemKey);
    const food = itemFood(itemKey);
    const filled = itemFood(itemFill(itemKey));
    const warm = await this.playerSystem.itemWarmup({
      tools: tool ? [tool] : [],
      wears: def.wear ? [def.wear] : [],
      meals: [food && food.hold, def.read && def.read.hold, filled && def.hold, filled && filled.hold].filter(Boolean),
      models: def.model ? [def.model] : [],
    });
    if (def.spell) warmSpellFlash(this.s, def.spell);
    if (def.spell && def.read) await warmScrollInk(this.s, def.spell);
    if (itemLesson(itemKey)) await warmScrollInk(this.s, RECIPE_INK);
    this.revealSystem.attachPending();
    this.lighting.fitNewMaterials();
    const meshes = warm.meshes.filter((mesh) => mesh.material && !mesh.isDisposed());
    await Promise.all(meshes.map((mesh) => mesh.material.forceCompilationAsync(mesh).catch(() => null)));
    warm.dispose();
  },

  equipItem(itemKey, slot) {
    if (this.playerSystem.climb) return false;
    const def = ITEM_TYPES[itemKey];
    if (slot === 'offhand' && def?.slot !== 'offhand') {
      const key = toolForItem(itemKey);
      if (this.offHandBlocked() || !getTool(key)?.offHand || !this.ownsTool(key) || this.onlyBroken(itemKey)) return false;
      this.heldItemSystem.set(key);
      return true;
    }
    if (!def || def.slot !== slot) return false;
    const weapon = this.equippedWeapon();
    if (slot === 'offhand' && weapon?.tool.weapon.hands === 2) {
      this.log.add(`${def.displayName} nejde nasadit: ${weapon.tool.displayName} vyžaduje obě ruce.`, 'warn');
      this.audioSystem.play('denied');
      return false;
    }
    if (this.onlyBroken(itemKey)) {
      this.log.add(`Rozbité, nejdřív oprav u ponku: ${def.displayName}`, 'warn');
      this.audioSystem.play('denied');
      return false;
    }
    if (!this.inventorySystem.remove(itemKey, 1)) return false;
    const previous = this.equipmentSystem.set(slot, itemKey);
    if (previous) this.inventorySystem.add(previous, 1);
    this.log.add(`Nasazeno: ${def.displayName}`, 'action');
    this.audioSystem.play('equipCloth');
    this.refreshEquipment();
    return true;
  },

  useBagItem(itemKey) {
    const def = ITEM_TYPES[itemKey];
    if (!def) return false;
    if (def.slot) return this.equipItem(itemKey, def.slot);
    if (itemFood(itemKey)) return this.eatItem(itemKey);
    if (itemSpell(itemKey)) return this.readScroll(itemKey);
    if (itemLesson(itemKey)) return this.readRecipe(itemKey);
    if (itemFill(itemKey)) return this.fillAtWater();
    if (itemTravel(itemKey)) return this.openRuneTravel();
    const toolKey = toolForItem(itemKey);
    if (!toolKey || !hotbarTool(toolKey)) return false;
    const bar = this.heldItemSystem.bar;
    const index = bar.indexOf(toolKey);
    if (index >= 0) this.heldItemSystem.clear(index);
    else if (bar.includes(null)) this.heldItemSystem.keep(toolKey);
    else return false;
    this.audioSystem.play('itemDrop');
    return true;
  },

  unequipSlot(slot, index = null) {
    if (this.playerSystem.climb) return false;
    if (slot === 'offhand' && this.heldItemSystem.tool()?.offHand) {
      if (this.offHandBlocked()) return false;
      this.heldItemSystem.set(null);
      return true;
    }
    const itemKey = this.equipmentSystem.set(slot, null);
    if (!itemKey) return false;
    const stacked = this.inventorySystem.count(itemKey) > 0;
    this.inventorySystem.add(itemKey, 1);
    if (!stacked && Number.isInteger(index)) this.inventorySystem.move(this.inventorySystem.slots.indexOf(itemKey), index);
    const def = ITEM_TYPES[itemKey];
    this.log.add(`Sundáno: ${def ? def.displayName : itemKey}`, 'action');
    this.audioSystem.play('itemDrop');
    this.refreshEquipment();
    return true;
  },

  refreshEquipment() {
    this.freeHandForTwoHanded();
    this.playerAttackSystem.setReload(gearBowReload(Object.values(this.equipmentSystem.slots)));
    this.refreshInventory();
    for (const { key } of EQUIP_SLOTS) {
      const itemKey = this.equipmentSystem.get(key);
      const def = itemKey ? ITEM_TYPES[itemKey] : null;
      this.playerSystem.wear(key, def ? def.wear || null : null);
    }
    this.refreshQuiverArrows();
    this.refreshHands('instant');
  },

  freeHandForTwoHanded() {
    const weapon = this.equippedWeapon();
    if (weapon?.tool.weapon.hands !== 2) return;
    const itemKey = this.equipmentSystem.set('offhand', null);
    if (!itemKey) return;
    this.inventorySystem.add(itemKey, 1);
    this.log.add(`Sundáno do batohu: ${ITEM_TYPES[itemKey].displayName}. ${weapon.tool.displayName} vyžaduje obě ruce.`, 'action');
  },

  refreshQuiverArrows() {
    const wear = this.playerSystem.quiverWear();
    this.playerSystem.setQuiverArrows(wear ? this.inventorySystem.count(wear.ammo) : 0);
  },

  equippedWeapon() {
    const itemKey = this.equipmentSystem.get('weapon');
    const toolKey = itemKey ? toolForItem(itemKey) : null;
    const tool = toolKey ? getTool(toolKey) : null;
    return tool && tool.weapon ? { toolKey, tool } : null;
  },

  harvestTool() {
    const weapon = this.equippedWeapon();
    if (weapon && this.playerSystem.weaponDrawn) return weapon.tool;
    return this.heldItemSystem.tool();
  },

  drawWeapon(how = 'hip') {
    if (this.playerSystem.weaponDrawn) return false;
    this.playerSystem.weaponDrawn = true;
    this.weaponSwap = null;
    this.refreshHands(how);
    if (how !== 'instant' && this.equippedWeapon()) this.audioSystem.play('weaponDraw');
    return true;
  },

  sheathWeapon(how = 'hip') {
    if (!this.playerSystem.weaponDrawn) return false;
    this.playerSystem.weaponDrawn = false;
    this.playerAttackSystem.endCombo();
    this.drawStrike = null;
    this.weaponSwap = null;
    this.refreshHands(how);
    if (how !== 'instant' && this.equippedWeapon()) this.audioSystem.play('weaponSheathe');
    return true;
  },

  toggleWeapon() {
    if (this.playerSystem.climb || this.dying || this.editor.active) return;
    if (!this.sheathWeapon()) this.drawWeapon();
  },

  readyWeapon(toolKey) {
    const tool = getTool(toolKey);
    if (!tool || !tool.weapon || this.dying || this.editor.active) return;
    if (this.weaponSwap) {
      this.weaponSwap.item = tool.item;
      return;
    }
    if (this.equipmentSystem.get('weapon') === tool.item) {
      this.toggleWeapon();
      return;
    }
    if (this.playerSystem.weaponDrawn) {
      this.sheathWeapon();
      this.weaponSwap = { item: tool.item };
      return;
    }
    if (this.equipItem(tool.item, 'weapon')) this.drawWeapon();
  },

  updateWeaponSwap() {
    const swap = this.weaponSwap;
    if (!swap || this.playerSystem.hipSwap || this.playerSystem.bowSwapLeft()) return;
    this.weaponSwap = null;
    if (this.equipmentSystem.get('weapon') !== swap.item && !this.equipItem(swap.item, 'weapon')) return;
    this.drawWeapon();
  },

  activeBarKey() {
    const weapon = this.equippedWeapon();
    if (weapon && this.playerSystem.weaponDrawn) return weapon.toolKey;
    return this.heldItemSystem.key;
  },

  offHandBlocked(weapon = this.equippedWeapon()) {
    return this.playerSystem.weaponDrawn && weapon?.tool.weapon.hands === 2;
  },

  shieldOnBack(slots = this.equipmentSystem.slots) {
    return Boolean(slots.offhand) && Boolean(this.heldItemSystem.tool()?.offHand);
  },

  activeGear(slots = this.equipmentSystem.slots) {
    return Object.entries(slots).filter(([slot]) => slot !== 'offhand' || !this.shieldOnBack(slots)).map(([, itemKey]) => itemKey);
  },

  refreshHands(how = null) {
    const weapon = this.equippedWeapon();
    const drawn = Boolean(weapon) && this.playerSystem.weaponDrawn;
    const bow = Boolean(weapon && weapon.tool.bow);
    const blocked = this.offHandBlocked(weapon);
    this.playerSystem.setSheathedTool(weapon && !bow ? weapon.toolKey : null);
    this.playerSystem.setBow(bow ? (drawn ? 'hand' : 'back') : null, bow ? weapon.toolKey : null, how === 'hip');
    const held = this.heldItemSystem.tool();
    const offHand = held?.offHand && !blocked ? this.heldItemSystem.key : null;
    this.playerStats.setGear(gearBonus(this.activeGear()));
    const shield = ITEM_TYPES[this.equipmentSystem.get('offhand')];
    this.playerSystem.setShield(shield?.model, shield?.shield, this.shieldOnBack());
    this.characterPanel.setEquipment({ ...this.equipmentSystem.slots, offhand: held?.offHand ? held.item : this.equipmentSystem.get('offhand') },
      blocked ? weapon.tool.displayName : null, weapon?.tool.weapon.hands === 2);
    const right = drawn ? (bow ? null : weapon.toolKey) : offHand ? null : this.heldItemSystem.key;
    this.playerSystem.setHeldTool(right, how === 'instant', how === 'hip');
    const restore = how === 'hip' && !drawn && weapon?.tool.weapon.hands === 2;
    this.playerSystem.setOffHandTool(offHand, how === 'instant' || blocked || restore);
    this.playerAttackSystem.setWeapon(weapon ? weapon.tool : null);
    this.gatherSystem.setTool(this.harvestTool());
    this.hotbar.setSelected(this.activeBarKey());
    if (this.characterPanel.open) this.refreshCharacterPanel();
  },

  previewStats(itemKey) {
    const def = ITEM_TYPES[itemKey];
    if (!def) return null;
    if (def.slot === 'weapon') {
      if (this.equipmentSystem.get('weapon') === itemKey) return null;
      const toolKey = toolForItem(itemKey);
      return this.playerAttackSystem.weaponStats(toolKey ? getTool(toolKey) : null);
    }
    if (def.slot) {
      if (this.equipmentSystem.get(def.slot) === itemKey) return null;
      const slots = { ...this.equipmentSystem.slots, [def.slot]: itemKey };
      return this.playerStats.gearStats(gearBonus(this.activeGear(slots)));
    }
    return null;
  },

  armorSources() {
    const stats = this.playerStats;
    const sources = [{ label: 'Základ postavy', value: stats.baseArmor }];
    for (const itemKey of this.activeGear()) {
      const def = ITEM_TYPES[itemKey];
      const armor = def && def.bonus ? Number(def.bonus.armor) || 0 : 0;
      if (armor) sources.push({ label: def.displayName, value: armor });
    }
    for (const state of stats.spellStates()) {
      const { spell } = state;
      if (spell.armor) sources.push({ label: spell.label, value: spell.armor, timed: true });
    }
    return sources;
  },

  carriedLoad() {
    let weight = 0;
    for (const entry of this.inventorySystem.layout()) {
      if (entry) weight += itemWeight(entry[0]) * entry[1];
    }
    for (const itemKey of Object.values(this.equipmentSystem.slots)) weight += itemWeight(itemKey);
    return { weight, capacity: this.playerStats.carryWeight };
  },
};
