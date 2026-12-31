// Kniha receptů — které předměty už hráč někdy měl a které recepty tím objevil.
// Recept se objeví, až hráč někdy měl každou z jeho surovin (nemusí je mít naráz); pak už zůstane známý.
// Recept s `taught` se takhle neobjeví: hráč se ho musí naučit (třeba jako odměnu za úkol) a kniha si to pamatuje.
// Nové recepty si pamatuje zvlášť, dokud si je hráč ve výrobě neprohlédne.
import { RECIPES, RECIPE_KEYS } from '../../data/catalogs/items.js';

export default class RecipeBookSystem {

  constructor() {
    this.seen = new Set();
    this.learned = new Set();
    this.unread = new Set();
  }

  knows(recipeKey) {
    const recipe = RECIPES[recipeKey];
    if (!recipe) return false;
    if (recipe.taught) return this.learned.has(recipeKey);
    return Object.keys(recipe.cost).every((key) => this.seen.has(key));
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

  markUnread(recipeKeys) {
    for (const key of recipeKeys) this.unread.add(key);
  }

  markRead(recipeKeys) {
    for (const key of recipeKeys) this.unread.delete(key);
  }

  serialize() {
    return { seen: [...this.seen], learned: [...this.learned], unread: [...this.unread] };
  }

  apply(data) {
    const saved = data && Array.isArray(data.seen) ? data.seen : [];
    this.seen = new Set(saved.filter((key) => typeof key === 'string' && key));
    const learned = data && Array.isArray(data.learned) ? data.learned : [];
    this.learned = new Set(learned.filter((key) => typeof key === 'string' && RECIPES[key]));
    const unread = data && Array.isArray(data.unread) ? data.unread : [];
    this.unread = new Set(unread.filter((key) => typeof key === 'string' && this.knows(key)));
  }

  defaultState() {
    return { seen: [], learned: [], unread: [] };
  }
}
