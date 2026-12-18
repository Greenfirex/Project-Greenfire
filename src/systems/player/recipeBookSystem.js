// Kniha receptů — které předměty už hráč někdy měl a které recepty tím objevil.
// Recept se objeví, jakmile hráč poprvé získá kteroukoli z jeho surovin (s `clue` jen tu jednu); pak už zůstane známý.
// Recept s `taught` se takhle neobjeví: hráč se ho musí naučit (třeba jako odměnu za úkol) a kniha si to pamatuje.
import { RECIPES, RECIPE_KEYS } from '../../data/catalogs/items.js';

export default class RecipeBookSystem {

  constructor() {
    this.seen = new Set();
    this.learned = new Set();
  }

  knows(recipeKey) {
    const recipe = RECIPES[recipeKey];
    if (!recipe) return false;
    if (recipe.taught) return this.learned.has(recipeKey);
    const clues = recipe.clue ? [recipe.clue] : Object.keys(recipe.cost);
    return clues.some((key) => this.seen.has(key));
  }

  learn(recipeKey) {
    if (!RECIPES[recipeKey] || this.learned.has(recipeKey)) return false;
    this.learned.add(recipeKey);
    return true;
  }

  notice(itemKeys) {
    const fresh = itemKeys.filter((key) => typeof key === 'string' && key && !this.seen.has(key));
    if (!fresh.length) return [];
    const known = new Set(RECIPE_KEYS.filter((key) => this.knows(key)));
    for (const key of fresh) this.seen.add(key);
    return RECIPE_KEYS.filter((key) => !known.has(key) && this.knows(key));
  }

  serialize() {
    return { seen: [...this.seen], learned: [...this.learned] };
  }

  apply(data) {
    const saved = data && Array.isArray(data.seen) ? data.seen : [];
    this.seen = new Set(saved.filter((key) => typeof key === 'string' && key));
    const learned = data && Array.isArray(data.learned) ? data.learned : [];
    this.learned = new Set(learned.filter((key) => typeof key === 'string' && RECIPES[key]));
  }

  defaultState() {
    return { seen: [], learned: [] };
  }
}
