// Část herní scény: výroba a vaření — co jde vyrobit z batohu a vyrobení předmětu (kus po kuse, suroviny se odeberou na konci každého kusu).
// Recept může chtít nástroj (nespotřebuje se) a místo (ponk, hořící oheň); okno vaření se zavře, když hráč od ohně odejde, práce u místa se přeruší.
// Postava při práci pracuje rukama (u ponku vestoje u desky, u ohně v podřepu); když se hráč rozejde, výroba se přeruší.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, RECIPES, RECIPE_KEYS, RECIPE_STATIONS, bagFilterOf } from '../data/catalogs/items.js';

export default {
  stationReady(station) {
    if (!station) return true;
    if (station === 'fire') return Boolean(this.campfireSystem.burning);
    if (station === 'workbench') return Boolean(this.craftSpot(station));
    return false;
  },

  craftSpot(station) {
    const root = this.playerSystem.root;
    if (!root) return null;
    if (station === 'fire') return this.campfireSystem.burning;
    if (station === 'workbench') return this.stationSystem.nearestUse('crafting', root.position);
    return null;
  },

  startCraftWork(station) {
    if (this.playerSystem.weaponDrawn) this.sheathWeapon();
    const kind = station === 'workbench' ? 'bench' : station === 'fire' ? 'fire' : 'hand';
    this.playerSystem.startCraftPose(kind, this.craftSpot(station));
  },

  hasCraftTool(itemKey) {
    return this.ownedItemKeys().includes(itemKey);
  },

  canCraftRecipe(key) {
    const recipe = RECIPES[key];
    return Boolean(recipe) && this.stationReady(recipe.station)
      && (recipe.tools || []).every((tool) => this.hasCraftTool(tool))
      && this.inventorySystem.canCraft(key);
  },

  craftLimit(key) {
    if (!this.canCraftRecipe(key)) return 0;
    return Math.min(...Object.entries(RECIPES[key].cost).map(([itemKey, need]) => Math.floor(this.inventorySystem.count(itemKey) / need)));
  },

  updateCrafting(dt) {
    if (this.cookingWindow.open && !this.stationReady('fire')) this.cookingWindow.close();
    if (this.craftingWindow.open) {
      const atBench = this.stationReady('workbench');
      if (atBench !== this.craftAtBench) this.refreshCrafting();
    }
    const job = this.craftJob;
    if (!job) return;
    if (!this.canCraftRecipe(job.key) || this.playerSystem.wantsToLeave()) {
      this.stopCrafting(true);
      return;
    }
    job.elapsed += dt;
    const progress = Math.min(1, job.elapsed / job.total);
    this.craftingWindow.setProgress(job.key, progress, job.done, job.count);
    this.cookingWindow.setProgress(job.key, progress, job.done, job.count);
    if (progress >= 1) this.finishCrafting();
  },

  discoverRecipes(itemKeys) {
    const found = this.recipeBook.notice(itemKeys);
    if (!found.length) return;
    const names = found.map((key) => {
      const station = RECIPE_STATIONS[RECIPES[key].station];
      return station ? `${ITEM_TYPES[key].displayName} (${station.title})` : ITEM_TYPES[key].displayName;
    }).join(', ');
    this.log.add(`${found.length === 1 ? 'Nový recept' : 'Nové recepty'}: ${names}`, 'gain');
    this.toasts.push(found.length === 1 ? 'Nový recept' : 'Nové recepty', names);
    this.audioSystem.play('recipeLearn');
  },

  craftingRecipes(cooking = false) {
    const job = this.craftJob;
    const itemName = (itemKey) => (ITEM_TYPES[itemKey] ? ITEM_TYPES[itemKey].displayName : itemKey);
    return RECIPE_KEYS.filter((key) => (RECIPES[key].station === 'fire') === cooking && this.recipeBook.knows(key)).map((key) => {
      const recipe = RECIPES[key];
      const station = RECIPE_STATIONS[recipe.station];
      const tools = (recipe.tools || []).map((tool) => ({ key: tool, name: itemName(tool), ok: this.hasCraftTool(tool) }));
      if (station) tools.unshift({ key: recipe.station, name: station.label, where: station.where, station: true, ok: this.stationReady(recipe.station) });
      const busy = Boolean(job) && job.key === key;
      return {
        key,
        name: itemName(key),
        description: ITEM_TYPES[key].description || '',
        filter: bagFilterOf(key),
        amount: recipe.amount || 1,
        time: recipe.time || 0,
        cost: Object.entries(recipe.cost).map(([itemKey, need]) => ({ key: itemKey, name: itemName(itemKey), need, have: this.inventorySystem.count(itemKey) })),
        tools,
        max: this.craftLimit(key),
        busy,
        progress: busy ? Math.min(1, job.elapsed / job.total) : 0,
        done: busy ? job.done : 0,
        count: busy ? job.count : 0,
      };
    });
  },

  refreshCrafting() {
    if (this.craftingWindow.open) {
      this.craftAtBench = this.stationReady('workbench');
      this.craftingWindow.setTitle(this.craftAtBench ? RECIPE_STATIONS.workbench.title : 'Výroba');
      this.craftingWindow.setRecipes(this.craftingRecipes(), Boolean(this.craftJob), this.playerAttackSystem.damageScale);
    }
    if (this.cookingWindow.open) this.cookingWindow.setRecipes(this.craftingRecipes(true), Boolean(this.craftJob), this.playerAttackSystem.damageScale);
  },

  openCookingWindow() {
    if (this.cookingWindow.open || !this.stationReady('fire')) return;
    this.cookingWindow.show();
    this.refreshCrafting();
    this.audioSystem.play('windowOpen');
  },

  craftRecipe(key, count = 1) {
    const recipe = RECIPES[key];
    const limit = this.craftLimit(key);
    if (this.craftJob || (this.meal && this.meal.medicine) || !recipe || !limit) return false;
    this.craftJob = { key, elapsed: 0, total: Math.max(0.1, recipe.time || 0), count: Math.max(1, Math.min(limit, Math.floor(count) || 1)), done: 0 };
    const station = RECIPE_STATIONS[recipe.station];
    if (station && station.sound) this.audioSystem.play(station.sound);
    this.startCraftWork(recipe.station);
    this.refreshCrafting();
    return true;
  },

  finishCrafting() {
    const job = this.craftJob;
    const key = job.key;
    if (!this.inventorySystem.craft(key)) {
      this.craftJob = null;
      this.playerSystem.endCraftPose();
      this.refreshCrafting();
      return;
    }
    job.done += 1;
    const recipe = RECIPES[key];
    const station = RECIPE_STATIONS[recipe.station];
    const amount = recipe.amount || 1;
    this.log.add(`${station ? station.done : 'Vyrobeno'}: ${ITEM_TYPES[key].displayName}${amount > 1 ? ` ×${amount}` : ''}`, 'action');
    this.audioSystem.play(station && station.sound ? station.sound : 'craft');
    if (job.done < job.count && this.canCraftRecipe(key)) {
      job.elapsed = 0;
    } else {
      this.craftJob = null;
      this.playerSystem.endCraftPose();
    }
    this.discoverRecipes([key]);
    this.questEvent('craft', key);
    this.refreshInventory();
  },

  stopCrafting(tell = false) {
    const job = this.craftJob;
    if (!job) return;
    this.craftJob = null;
    this.playerSystem.endCraftPose();
    if (tell) {
      const station = RECIPE_STATIONS[RECIPES[job.key].station];
      this.log.add(`${station ? station.stopped : 'Výroba přerušena'}: ${ITEM_TYPES[job.key].displayName}`, 'warn');
    }
    this.refreshCrafting();
  },
};
