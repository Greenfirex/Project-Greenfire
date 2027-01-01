// Část herní scény: pojmenované předměty — jiskření truhly, ve které takový kus leží, oznámení o nálezu, dotaz před prodejem
// a účinky, které potřebují svět (záře prstenu ve tmě, stejně svítí i po svítící polévce, hojení u ohně, zdraví za zabití). Také zkušební výbava (F10 a Shift+F10, jen při vývoji).
// Patří ke GameScene (sdílí její this).
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { ITEM_TYPES, isNamedItem, NAMED_ITEMS } from '../data/catalogs/items.js';
import { bonusText } from '../data/catalogs/statInfo.js';
import { TEST_KIT } from '../data/catalogs/testKit.js';

const GLOW_COLOR = new Color3(0.32, 0.54, 1.15);
const MEAL_GLOW_COLOR = new Color3(0.5, 0.38, 0.2);
const GLOW_STRENGTH = 2.4;
const GLOW_HEIGHT = 3;
const GLOW_FADE_SECONDS = 0.8;
const CHEST_SPARKLE = [0.75, 0.55, 1];
const CHEST_SPARKLE_REACH = 16;

export default {
  namedChestCues() {
    const root = this.playerSystem.root;
    if (!root || this.editor.active) return [];
    const { x, z } = root.position;
    return this.lootSystem.boxes
      .filter((box) => box.level === this.playerSystem.level && Math.hypot(box.x - x, box.z - z) < CHEST_SPARKLE_REACH
        && this.lootSystem.itemKeysIn(box).some(isNamedItem))
      .map((box) => ({ x: box.center.x, y: box.y, z: box.center.z, width: box.halfWidth * 2, height: 0.9, color: CHEST_SPARKLE }));
  },

  announceNamed(itemKeys) {
    for (const itemKey of itemKeys.filter(isNamedItem)) {
      const { displayName, bonus, image } = ITEM_TYPES[itemKey];
      this.toasts.push({ caption: 'Výjimečný nález', title: displayName, detail: bonusText(bonus), tone: 'named', image });
    }
  },

  askNamedSale(itemKey, sell) {
    this.dialog.ask({
      look: 'panel',
      title: 'Opravdu prodat?',
      text: `${ITEM_TYPES[itemKey].displayName} je na ostrově jediný svého druhu. Zpátky ho už nemusíš dostat.`,
      item: itemKey,
      confirmLabel: 'Prodat',
      cancelLabel: 'Nechat si ho',
      onConfirm: sell,
    });
  },

  updateNightGlow(dt) {
    const root = this.playerSystem.root;
    const ring = this.playerStats.gear.nightGlow || 0;
    const { glow } = this.playerStats.mods;
    const range = Math.max(ring, glow);
    if (!this.nightGlow) {
      if (!range) return;
      this.nightGlow = { x: 0, y: 0, z: 0, intensity: 0, color: GLOW_COLOR, range, shadow: 'none', level: null, refresh: 0, dirty: false, own: null };
    }
    const source = this.nightGlow;
    const covered = this.playerSystem.level < 0 || this.sheltered > 0.5;
    const brighter = this.playerSystem.torchFire?.visible || this.lightSpellKey;
    const goal = range && root && !this.dying && !brighter ? GLOW_STRENGTH * (covered ? 1 : 1 - this.waterDayness()) : 0;
    const step = (GLOW_STRENGTH * dt) / GLOW_FADE_SECONDS;
    source.intensity += Math.max(-step, Math.min(step, goal - source.intensity));
    if (range) {
      source.range = range;
      source.color = glow > 0 ? MEAL_GLOW_COLOR : GLOW_COLOR;
    }
    if (root) {
      source.x = root.position.x;
      source.y = root.position.y + GLOW_HEIGHT;
      source.z = root.position.z;
    }
    if (source.intensity > 0) this.fireLights.add(source);
    else this.fireLights.remove(source);
  },

  hideNightGlow() {
    if (!this.nightGlow) return;
    this.nightGlow.intensity = 0;
    this.fireLights.remove(this.nightGlow);
  },

  healFromKill() {
    const { playerStats } = this;
    const before = playerStats.health;
    playerStats.healNow(playerStats.gear.killHeal);
    const gained = Math.round(playerStats.health - before);
    if (gained > 0) this.log.combat(`Zabití ti vrátilo ${gained} zdraví`, 'gain');
  },

  giveTestKit(named) {
    const wanted = named ? Object.fromEntries(NAMED_ITEMS.map((itemKey) => [itemKey, 1])) : TEST_KIT;
    const owned = this.ownedItemKeys();
    let full = false;
    for (const [itemKey, amount] of Object.entries(wanted)) {
      const missing = amount - Math.max(this.inventorySystem.count(itemKey), owned.includes(itemKey) ? 1 : 0);
      if (missing <= 0) continue;
      if (this.inventorySystem.hasRoomFor(itemKey)) this.receiveItems([{ itemKey, amount: missing }]);
      else full = true;
    }
    this.log.add(`Test · ${named ? 'pojmenované předměty' : 'zkušební výbava'} v batohu${full ? ', na část nezbylo místo' : ''}`, full ? 'warn' : 'info');
  },
};
