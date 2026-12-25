// Část herní scény: zahazování věcí z batohu do uzlíku na zemi a jejich sebrání zpátky přes okno kořisti.
// Uzlík si nese i opotřebení zahozených kusů, takže sebraná sekera je stejně načatá jako předtím. Úkolové věci zahodit nejde.
// Patří ke GameScene (sdílí její this).
import { ITEM_TYPES, barKeyForItem } from '../data/catalogs/items.js';

const DROP_AHEAD = 0.4;
const DROP_STEP_LIMIT = 0.25;
const BUNDLE_TITLE = 'Uzlík';

export default {
  askDropCount(itemKey, whole = false) {
    const have = this.inventorySystem.count(itemKey);
    const def = ITEM_TYPES[itemKey];
    if (whole || have <= 1 || !def || def.kind === 'quest') {
      this.dropBagItem(itemKey);
      return;
    }
    this.dialog.ask({
      look: 'panel',
      title: 'Kolik zahodit?',
      text: def.displayName,
      item: itemKey,
      count: { max: have, value: have, summary: (amount) => `Zahodíš ${amount} z ${have} ks` },
      confirmLabel: 'Zahodit',
      cancelLabel: 'Zpět',
      onConfirm: (amount) => this.dropBagItem(itemKey, amount),
    });
  },

  dropBagItem(itemKey, wanted = null) {
    if (!this.loaded || this.dying || this.editor.active || this.playerSystem.lying || this.playerSystem.seat || this.playerSystem.climb) return false;
    const def = ITEM_TYPES[itemKey];
    const have = this.inventorySystem.count(itemKey);
    if (!def || have <= 0) return false;
    if (def.kind === 'quest') {
      this.audioSystem.play('denied');
      this.log.add(`${def.displayName} se ti ještě bude hodit, zahodit to nejde.`, 'info');
      return false;
    }
    const spot = this.dropSpot();
    if (!spot) return false;
    const amount = Math.min(have, Number.isFinite(wanted) && wanted >= 1 ? Math.floor(wanted) : have);
    const { bag, held } = this.ownedCounts(itemKey);
    const wear = this.durability.part(itemKey, bag, held, amount);
    if (!this.inventorySystem.remove(itemKey, amount)) return false;
    this.bundleSystem.drop(spot, itemKey, amount, wear);
    if (this.inventorySystem.count(itemKey) === 0 && held === 0) this.forgetBarItem(itemKey);
    this.refreshInventory();
    if (this.lootSource) this.refreshLootWindow();
    this.log.add(`Zahozeno: ${amount > 1 ? `${amount}× ` : ''}${def.displayName}`, 'action');
    this.beginLootPickup(spot.x, spot.z, () => {}, 'bundleDrop');
    return true;
  },

  dropSpot() {
    const player = this.playerSystem;
    const root = player.root;
    if (!root) return null;
    const { x, y, z } = root.position;
    const facing = Number.isFinite(player.facing) ? player.facing : 0;
    const aheadX = x + Math.sin(facing) * DROP_AHEAD;
    const aheadZ = z + Math.cos(facing) * DROP_AHEAD;
    const aheadY = player.groundY(aheadX, aheadZ);
    if (Math.abs(aheadY - y) <= DROP_STEP_LIMIT) return { x: aheadX, y: aheadY, z: aheadZ, level: player.level };
    return { x, y, z, level: player.level };
  },

  forgetBarItem(itemKey) {
    const barKey = barKeyForItem(itemKey);
    if (!barKey) return;
    const index = this.heldItemSystem.bar.indexOf(barKey);
    if (index >= 0) this.heldItemSystem.clear(index);
  },

  bundleTarget(cell) {
    if (!cell || this.editor.active) return null;
    const bundle = this.bundleSystem.near(cell.point, this.playerSystem.level);
    if (!bundle || (this.lootSource && this.lootSource.ref === bundle)) return null;
    return { ref: bundle, detail: `Prohledat ${BUNDLE_TITLE.toLowerCase()}`, inReach: this.inHandReach(bundle) };
  },

  openBundle(bundle) {
    if (this.lootSource && this.lootSource.ref === bundle) return true;
    return this.approachByHand(bundle, this.lootDistance(bundle), () => {
      if (!this.bundleSystem.has(bundle)) return false;
      this.beginLootPickup(bundle.x, bundle.z, () => {
        if (!this.bundleSystem.has(bundle)) return;
        this.showLoot({ kind: 'bundle', ref: bundle, x: bundle.x, z: bundle.z, title: BUNDLE_TITLE });
      }, this.lootSound({ kind: 'bundle' }));
      return true;
    });
  },

  takeBundleItem(bundle, itemKey) {
    const taken = this.bundleSystem.take(bundle, itemKey);
    if (!taken) return null;
    if (taken.wear) this.durability.mend(itemKey, taken.wear);
    return { itemKey, amount: taken.amount };
  },
};
