// Část herní scény: výroba a vaření — co jde vyrobit z batohu a vyrobení předmětu (kus po kuse, suroviny se odeberou na konci každého kusu).
// Recept může chtít nástroj (nespotřebuje se) a místo (ponk, hořící oheň); okno vaření se zavře, když hráč od ohně odejde, práce u místa se přeruší.
// Postava při práci pracuje rukama (u ponku vestoje u desky, u ohně v podřepu); když se hráč rozejde, výroba se přeruší.
// U ohně ukazuje palivo a přikládá dřevo nebo klacky; k zapálení vybere z batohu nejlevnější palivo. Před zapálením i přiložením
// hráč dojde k ohni na dosah ruky; palivo ubude a oheň se rozhoří až ve chvíli, kdy ho postava v animaci hodí do ohně.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, RECIPES, RECIPE_KEYS, RECIPE_STATIONS, FUEL_KEYS, bagFilterOf } from '../data/catalogs/items.js';

const BURN_OUT_HEARING = 14;
const FIRE_STAND = 0.8;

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

  igniteFuelKey() {
    for (let i = FUEL_KEYS.length - 1; i >= 0; i -= 1) {
      if (this.inventorySystem.count(FUEL_KEYS[i]) > 0) return FUEL_KEYS[i];
    }
    return null;
  },

  igniteCampfire(entry) {
    if (this.campfireSystem.drenched(entry)) {
      this.log.add('V lijáku oheň bez střechy nezapálíš', 'warn');
      return false;
    }
    const fuelKey = this.igniteFuelKey();
    const fire = this.campfireSystem.fires.find((item) => item.entry === entry);
    if (fuelKey && fire) {
      this.approachLoot(fire.x, fire.z, FIRE_STAND, () => this.campfireSystem.ignite(entry, fuelKey));
      return true;
    }
    this.log.add('Na zapálení potřebuješ dřevo nebo klacek', 'warn');
    return false;
  },

  campfireDistance(item) {
    const root = this.playerSystem.root;
    if (!root || item.level !== this.playerSystem.level) return Infinity;
    return Math.hypot(item.x - root.position.x, item.z - root.position.z);
  },

  campfireHissed(item) {
    this.audioSystem.play('fireHiss', { distance: this.campfireDistance(item) });
  },

  campfireLit(fuelKey) {
    this.inventorySystem.remove(fuelKey, 1);
    this.refreshInventory();
    this.audioSystem.play('ignite');
    this.log.add('Táborák zapálen', 'action');
  },

  campfireBurnedOut(item, cause) {
    const distance = this.campfireDistance(item);
    if (cause === 'rain') this.audioSystem.play('fireHiss', { distance, gain: 3 });
    if (distance > BURN_OUT_HEARING) return;
    this.log.add(cause === 'rain' ? 'Liják uhasil táborák' : 'Táborák vyhasl', 'warn');
  },

  campfireHours(item) {
    return this.campfireSystem.dying(item) ? 'dohořívá' : `hoří ještě asi ${Math.ceil(item.fuel / item.rate)} h`;
  },

  campfireFuelPanel() {
    const fire = this.campfireSystem.burning;
    if (!fire) return null;
    return {
      hours: fire.fuel,
      max: fire.fuelMax,
      left: this.campfireHours(fire),
      rain: fire.rate > 1.05 ? `v dešti hoří ${fire.rate.toFixed(1).replace('.', ',')}× rychleji` : fire.roofed ? 'pod střechou, déšť nevadí' : '',
      wet: fire.rate > 1.05,
      dying: this.campfireSystem.dying(fire),
      options: FUEL_KEYS.map((key) => ({
        key,
        name: ITEM_TYPES[key].displayName,
        hours: ITEM_TYPES[key].burnHours,
        have: this.inventorySystem.count(key),
        fits: this.campfireSystem.fits(fire, key),
      })),
    };
  },

  feedCampfire(fuelKey) {
    const fire = this.campfireSystem.burning;
    if (!fire || this.fireFeed || !this.inventorySystem.count(fuelKey) || !this.campfireSystem.fits(fire, fuelKey)) return;
    const feed = { fire, fuelKey, thrown: false };
    this.fireFeed = feed;
    this.approachLoot(fire.x, fire.z, FIRE_STAND, () => {
      this.playerSystem.igniteAt(fire.x, fire.z, 'feed');
      feed.thrown = true;
    });
  },

  updateFireFeed() {
    const feed = this.fireFeed;
    if (!feed) return;
    const player = this.playerSystem;
    if (!feed.thrown) {
      if (!player.autoWalk) this.fireFeed = null;
      return;
    }
    if (player.igniteImpactAt > 0 && player.igniteTimer > 0) return;
    this.fireFeed = null;
    const { fire, fuelKey } = feed;
    if (!this.inventorySystem.count(fuelKey) || !this.campfireSystem.addFuel(fire, fuelKey)) return;
    this.inventorySystem.remove(fuelKey, 1);
    this.log.add(`Přiloženo: ${ITEM_TYPES[fuelKey].displayName}`, 'action');
    this.refreshInventory();
  },

  updateCrafting(dt) {
    this.updateFireFeed();
    if (this.cookingWindow.open && !this.stationReady('fire')) this.cookingWindow.close();
    if (this.cookingWindow.open) this.cookingWindow.setFuel(this.campfireFuelPanel());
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
    if (this.cookingWindow.open) {
      this.cookingWindow.setRecipes(this.craftingRecipes(true), Boolean(this.craftJob), this.playerAttackSystem.damageScale);
      this.cookingWindow.setFuel(this.campfireFuelPanel());
    }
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
