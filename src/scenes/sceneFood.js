// Část herní scény: jídlo a pití — postava zvedne jídlo k puse (jde to i za chůze) nebo se vestoje napije z láhve
// a ve chvíli kousnutí či loku ho spotřebuje a zažene hlad nebo žízeň; zdraví doplňují jen léky (jídlo hojí přes sytost).
// Od plné sytosti postava jídlo odmítne; léky (medicine) a jídlo, které zažene i žízeň, když má žízeň, sní vždy.
// Lektvar (instant) doplní zdraví hned po loku; s plným zdravím ho postava odmítne, aby nepřišel nazmar.
// Lék si postava chvíli přikládá rukama na místě (medicine.seconds); pohyb nebo zásah přikládání přeruší a lék zůstane v batohu.
// Po nápoji s `leaves` zůstane prázdná nádoba na stejném políčku batohu i lišty.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, itemFood } from '../data/catalogs/items.js';
import { EFFECTS, effectSummary } from '../data/catalogs/effects.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';

export default {
  eatItem(itemKey) {
    if (!this.loaded || this.dying || this.paused || this.editor.active) return false;
    const food = itemFood(itemKey);
    if (this.meal || this.drink || this.scrollRead || !food || this.inventorySystem.count(itemKey) <= 0) return false;
    if (this.drawStrike || this.playerAttackSystem.pending) return false;
    if (this.tooFullFor(food)) {
      this.log.add('Jsi plný, víc už do sebe nedostaneš', 'warn');
      return false;
    }
    if (food.leaves && !food.buff && Math.ceil(this.survival.thirst) >= this.survival.max) {
      this.log.add('Žízeň nemáš, vodu si nech na cestu', 'warn');
      return false;
    }
    if (food.instant && this.playerStats.health >= this.playerStats.maxHealth) {
      this.log.add('Zdraví máš plné, lektvar si nech na horší chvíle', 'warn');
      return false;
    }
    if (this.playerSystem.seat) {
      this.playerSystem.standUp();
      return false;
    }
    this.endFishing();
    if (food.medicine) return this.applyMedicine(itemKey, food.medicine);
    const bite = this.playerSystem.eat(food.hold || null, Boolean(food.swig));
    if (!bite) return false;
    if (food.openSound) this.audioSystem.play(food.openSound);
    this.meal = { itemKey, left: bite };
    return true;
  },

  swapContainer(fromKey, toKey, amount) {
    if (!this.inventorySystem.swap(fromKey, toKey, amount)) return false;
    if (!this.inventorySystem.count(fromKey)) this.heldItemSystem.replace(fromKey, toKey);
    return true;
  },

  applyMedicine(itemKey, medicine) {
    if (this.craftJob) return false;
    if (this.playerSystem.weaponDrawn) this.sheathWeapon();
    if (!this.playerSystem.startCraftPose('hand')) return false;
    this.meal = { itemKey, left: Math.max(0.1, Number(medicine.seconds) || 0), medicine: true };
    this.log.add(`Přikládáš: ${ITEM_TYPES[itemKey].displayName} (pohyb nebo zásah to přeruší)`, 'action');
    return true;
  },

  interruptMedicine(reason) {
    const meal = this.meal;
    if (!meal || !meal.medicine) return;
    this.meal = null;
    this.playerSystem.endCraftPose();
    this.log.add(`${ITEM_TYPES[meal.itemKey].displayName}: ${reason}`, 'warn');
  },

  tooFullFor(food) {
    const survival = this.survival;
    if (food.medicine || !(food.hunger > 0) || survival.hunger < survival.max) return false;
    return !(food.thirst > 0 && survival.thirst < survival.max);
  },

  updateMeal(dt) {
    const meal = this.meal;
    if (!meal) return;
    if (meal.medicine && !this.playerSystem.craftPose && !this.dying) {
      this.interruptMedicine('přikládání přerušeno');
      return;
    }
    if ((!meal.medicine && !this.playerSystem.eating()) || this.dying) {
      this.meal = null;
      return;
    }
    meal.left -= dt;
    if (meal.left > 0) return;
    this.meal = null;
    if (meal.medicine) this.playerSystem.endCraftPose();
    const food = itemFood(meal.itemKey);
    if (!food) return;
    const used = food.leaves ? this.swapContainer(meal.itemKey, food.leaves, 1) : this.inventorySystem.remove(meal.itemKey, 1);
    if (!used) return;
    if (food.sound) this.audioSystem.play(food.sound);
    if (food.instant) this.playerStats.healNow(food.heal);
    else this.playerStats.healOverTime(food.heal, food.perSecond);
    this.showPotionDrunk(food);
    this.survival.feed(food.hunger, food.thirst);
    if (food.hunger > 0) this.questEvent('eat', 'food');
    if (food.thirst > 0) this.questEvent('drink', 'water');
    const def = ITEM_TYPES[meal.itemKey];
    this.log.add(`${meal.medicine ? 'Přiloženo' : food.swig ? 'Vypito' : 'Snědeno'}: ${def.displayName}`, 'action');
    if (food.attribute && this.playerStats.raiseAttribute(food.attribute)) this.log.add(`${PLAYER_STAT_INFO[food.attribute].label} +1 natrvalo`, 'gain');
    if ((food.curesPoison || food.medicine?.curesPoison) && this.playerStats.cureAilment('poison')) this.log.add('Jed z těla zmizel', 'gain');
    if (food.medicine && food.medicine.stopsBleeding && this.playerStats.cureAilment('bleed')) this.log.add('Rána přestala krvácet', 'gain');
    if (food.buff && this.survival.giveMeal(food.buff)) this.log.add(`${EFFECTS[food.buff].label}: ${effectSummary(food.buff)}`, 'gain');
    if (food.poison) this.poisonPlayer(food.poison, `${def.displayName} byla jedovatá — zdraví ti bude chvíli ubývat`);
    this.refreshInventory();
  },
};
