// Část herní scény: skrýš hráče ve srubu — otevření truhly a přesouvání věcí mezi ní a batohem, po kusech i celý stoh.
// Věci si nesou opotřebení s sebou. Úkolové věci uložit nejde, aby se nezasekl příběh. Všechny truhly se skrýší sdílejí jeden obsah.
// Patří ke GameScene (sdílí její this).
import { ITEM_TYPES } from '../data/catalogs/items.js';

const LEAVE_MARGIN = 0.6;

export default {
  openStash(station) {
    if (this.stashSource || this.playerSystem.seat) return;
    this.closeOpenWindows();
    const { x, z } = this.playerSystem.root.position;
    this.stashSource = { x: station.x, z: station.z, leaveAt: Math.hypot(x - station.x, z - station.z) + LEAVE_MARGIN };
    if (this.playerSystem.weaponDrawn) this.sheathWeapon();
    this.audioSystem.play('chestOpen');
    this.stashWindow.show(this.stashView());
  },

  closeStash() {
    if (!this.stashSource) return false;
    this.stashSource = null;
    this.stashWindow.hide();
    this.audioSystem.play('chestClose');
    return true;
  },

  updateStashWindow() {
    const source = this.stashSource;
    if (!source) return;
    const { x, z } = this.playerSystem.root.position;
    const covered = [this.characterPanel, this.craftingWindow, this.cookingWindow, this.journalWindow, this.mapWindow].some((window) => window.open);
    if (covered || this.dying || this.editor.active || this.playerSystem.wantsMove() || Math.hypot(x - source.x, z - source.z) > source.leaveAt) this.closeStash();
  },

  stashCounts(itemKey) {
    return { bag: this.stash.count(itemKey), held: 0 };
  },

  stashView() {
    const wear = {};
    for (const itemKey of this.stashWear.tracked()) wear[itemKey] = this.itemWearState(itemKey, this.stashWear, this.stashCounts(itemKey));
    return {
      stash: { layout: this.stash.layout(), wear },
      bag: { layout: this.inventorySystem.layout(), wear: this.bagWear() },
      load: this.carriedLoad(),
    };
  },

  refreshStash() {
    if (this.stashSource) this.stashWindow.update(this.stashView());
  },

  askStashCount(side, itemKey, whole = false) {
    const storing = side === 'bag';
    const have = (storing ? this.inventorySystem : this.stash).count(itemKey);
    const def = ITEM_TYPES[itemKey];
    if (whole || have <= 1 || !def || def.kind === 'quest') {
      this.moveStashItem(side, itemKey, have);
      return;
    }
    this.dialog.ask({
      look: 'panel',
      title: storing ? 'Kolik uložit?' : 'Kolik vzít?',
      text: def.displayName,
      item: itemKey,
      count: { max: have, value: have, summary: (amount) => `${storing ? 'Uložíš' : 'Vezmeš'} ${amount} z ${have} ks` },
      confirmLabel: storing ? 'Uložit' : 'Vzít',
      cancelLabel: 'Zpět',
      onConfirm: (amount) => this.moveStashItem(side, itemKey, amount),
    });
  },

  moveStashItem(side, itemKey, wanted) {
    const def = ITEM_TYPES[itemKey];
    if (!this.stashSource || !def) return;
    const storing = side === 'bag';
    const from = storing ? this.inventorySystem : this.stash;
    const to = storing ? this.stash : this.inventorySystem;
    const amount = Math.min(from.count(itemKey), Math.floor(wanted));
    if (!(amount > 0)) return;
    let refusal = null;
    if (storing && def.kind === 'quest') refusal = `${def.displayName} se ti ještě bude hodit, nech si to u sebe.`;
    else if (!to.hasRoomFor(itemKey)) refusal = `${storing ? 'Skrýš je plná' : 'Batoh je plný'}. ${def.displayName} se už nevejde.`;
    if (refusal) {
      this.audioSystem.play('denied');
      this.log.add(refusal, 'info');
      return;
    }
    if (storing) this.storeInStash(itemKey, amount);
    else this.takeFromStash(itemKey, amount);
    this.audioSystem.play('itemDrop');
  },

  storeInStash(itemKey, amount) {
    const { bag, held } = this.ownedCounts(itemKey);
    const wear = this.durability.part(itemKey, bag, held, amount);
    this.inventorySystem.remove(itemKey, amount);
    this.stash.add(itemKey, amount);
    this.stashWear.mend(itemKey, wear);
    if (bag === amount && held === 0) this.forgetBarItem(itemKey);
    this.refreshInventory();
    this.log.add(`Uloženo do skrýše: ${amount > 1 ? `${amount}× ` : ''}${ITEM_TYPES[itemKey].displayName}`, 'action');
  },

  takeFromStash(itemKey, amount) {
    const wear = this.stashWear.part(itemKey, this.stash.count(itemKey), 0, amount);
    this.stash.remove(itemKey, amount);
    this.stashWear.fit((key) => this.stashCounts(key));
    this.durability.mend(itemKey, wear);
    this.receiveItems([{ itemKey, amount }]);
  },

  describeStashItem(side, itemKey, amount, wear) {
    const view = this.hoverItemView(itemKey, { amount, wear });
    if (view) view.hint = ITEM_TYPES[itemKey].kind === 'quest' ? 'Úkolová věc, uložit nejde' : `Dvojklik ${side === 'bag' ? 'uloží' : 'vezme'} vše`;
    return view;
  },

  registerStash() {
    this.saveSystem.register('stash', {
      serialize: () => ({ ...this.stash.serialize(), wear: this.stashWear.serialize() }),
      apply: (data) => {
        this.stash.apply(data);
        this.stashWear.apply(data && data.wear);
        this.stashWear.fit((key) => this.stashCounts(key));
      },
      defaults: () => ({ ...this.stash.defaultState(), wear: this.stashWear.defaultState() }),
      order: 6,
    });
  },
};
