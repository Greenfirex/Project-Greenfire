// Část herní scény: jídlo a pití — postava zvedne jídlo k puse (jde to i za chůze) nebo se vestoje napije z láhve
// a ve chvíli kousnutí či loku ho spotřebuje, začne se léčit a zažene hlad nebo žízeň.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, itemFood } from '../data/catalogs/items.js';

export default {
  eatItem(itemKey) {
    if (!this.loaded || this.dying || this.paused || this.editor.active) return false;
    const food = itemFood(itemKey);
    if (this.meal || this.drink || !food || this.inventorySystem.count(itemKey) <= 0) return false;
    if (this.drawStrike || this.playerAttackSystem.pending) return false;
    if (this.playerSystem.seat) {
      this.playerSystem.standUp();
      return false;
    }
    const bite = this.playerSystem.eat(food.hold || null, Boolean(food.swig));
    if (!bite) return false;
    this.meal = { itemKey, left: bite };
    return true;
  },

  updateMeal(dt) {
    const meal = this.meal;
    if (!meal) return;
    if (!this.playerSystem.eating() || this.dying) {
      this.meal = null;
      return;
    }
    meal.left -= dt;
    if (meal.left > 0) return;
    this.meal = null;
    const food = itemFood(meal.itemKey);
    if (!food || !this.inventorySystem.remove(meal.itemKey, 1)) return;
    if (food.sound) this.audioSystem.play(food.sound);
    this.playerStats.healOverTime(food.heal, food.perSecond);
    this.survival.feed(food.hunger, food.thirst);
    const def = ITEM_TYPES[meal.itemKey];
    this.log.add(`${food.swig ? 'Vypito' : 'Snědeno'}: ${def.displayName}`, 'action');
    if (food.poison) this.poisonPlayer(food.poison, `${def.displayName} byla jedovatá — zdraví ti bude chvíli ubývat`);
    this.refreshInventory();
  },
};
