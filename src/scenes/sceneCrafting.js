// Část herní scény: výroba a vaření — co jde vyrobit z batohu a vyrobení předmětu (kus po kuse, suroviny se odeberou na konci každého kusu).
// Recept může chtít nástroj (nespotřebuje se) a místo (ponk, pec, kovárna, hořící oheň); okno vaření se zavře, když hráč od ohně odejde, práce u místa se přeruší.
// Nové recepty hlásí velkým oznámením, sadu jedním jménem; ikona Výroby ukazuje jejich počet.
// Okno ukáže nejdřív recepty nejbližšího místa. Pec při tavení a výheň při kování hoří; železné nástroje zastoupí v receptech kamenné (`replaces`).
// U ponku jsou mezi recepty i opravy opotřebených a rozbitých nástrojů; běží stejně jako výroba.
// Postava při práci pracuje rukama (u ponku vestoje u desky, u ohně v podřepu); když se hráč rozejde, výroba se přeruší.
// U ohně ukazuje palivo a přikládá dřevo nebo klacky; k zapálení vybere z batohu nejlevnější palivo. Před zapálením i přiložením
// hráč dojde k ohni na dosah ruky; palivo ubude a oheň se rozhoří až ve chvíli, kdy ho postava v animaci hodí do ohně.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES, RECIPES, RECIPE_KEYS, RECIPE_SETS, RECIPE_STATIONS, REPAIR_STATION, FUEL_KEYS, bagFilterOf, itemDurability, recipeSetKey } from '../data/catalogs/items.js';

const BURN_OUT_HEARING = 14;
const FIRE_STAND = 0.8;
const STATION_USE = { workbench: 'crafting', furnace: 'smelting', forge: 'forging' };
const STATION_POSE = { workbench: 'bench', furnace: 'fire', forge: 'bench', fire: 'fire' };

export default {
  stationReady(station) {
    if (!station) return true;
    if (station === 'fire') return Boolean(this.campfireSystem.burning);
    return Boolean(this.craftSpot(station));
  },

  craftSpot(station) {
    const root = this.playerSystem.root;
    if (!root) return null;
    if (station === 'fire') return this.campfireSystem.burning;
    return this.stationSystem.nearestUse(STATION_USE[station], root.position);
  },

  craftPlacesNow() {
    const root = this.playerSystem.root;
    const gap = (station) => {
      const spot = this.craftSpot(station);
      return Math.hypot(spot.x - root.position.x, spot.z - root.position.z);
    };
    return Object.keys(STATION_USE).filter((station) => this.stationReady(station)).sort((a, b) => gap(a) - gap(b));
  },

  isCraftStation(station) {
    return Object.values(STATION_USE).includes(station.use.kind);
  },

  syncWorkFire() {
    const plan = this.craftJob ? this.craftPlan(this.craftJob.key) : null;
    this.stationSystem.setWorkFire(plan && plan.station ? this.craftSpot(plan.station) : null);
  },

  startCraftWork(station) {
    if (this.playerSystem.weaponDrawn) this.sheathWeapon();
    const spot = this.craftSpot(station);
    this.playerSystem.startCraftPose(STATION_POSE[station] || 'hand', spot && spot.work ? spot.work : spot);
  },

  hasCraftTool(itemKey) {
    return this.ownedItemKeys().some((key) => (key === itemKey || ITEM_TYPES[key]?.replaces === itemKey) && this.usableCount(key) > 0);
  },

  craftPlan(key) {
    const recipe = RECIPES[key];
    if (recipe) return { ...recipe, item: key, amount: recipe.amount || 1, tools: recipe.tools || [] };
    const itemKey = this.repairedItem(key);
    const durability = itemKey ? itemDurability(itemKey) : null;
    if (!durability || !durability.repair) return null;
    return { cost: durability.repair.cost, tools: [], station: REPAIR_STATION, time: durability.repair.time, item: itemKey, amount: 1, repair: true };
  },

  canCraftRecipe(key) {
    const plan = this.craftPlan(key);
    return Boolean(plan) && this.stationReady(plan.station)
      && plan.tools.every((tool) => this.hasCraftTool(tool))
      && Object.entries(plan.cost).every(([itemKey, need]) => this.inventorySystem.count(itemKey) >= need)
      && (!plan.repair || this.durability.repairsOf(plan.item) > 0);
  },

  craftLimit(key) {
    if (!this.canCraftRecipe(key)) return 0;
    const plan = this.craftPlan(key);
    const limits = Object.entries(plan.cost).map(([itemKey, need]) => Math.floor(this.inventorySystem.count(itemKey) / need));
    if (plan.repair) limits.push(this.durability.repairsOf(plan.item));
    return Math.min(...limits);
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
    this.syncWorkFire();
    if (this.cookingWindow.open && !this.stationReady('fire')) this.cookingWindow.close();
    if (this.cookingWindow.open) this.cookingWindow.setFuel(this.campfireFuelPanel());
    if (this.craftingWindow.open) {
      if (this.craftPlacesNow().join() !== this.craftPlaces.join()) this.refreshCrafting();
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
    this.announceRecipes(this.recipeBook.notice(itemKeys));
  },

  announceRecipes(keys) {
    if (!keys.length) return;
    this.recipeBook.markUnread(keys);
    this.syncRecipeNews();
    const names = this.recipeNames(keys);
    const caption = names.length === 1 ? 'Nový recept' : 'Nové recepty';
    const title = names.join(', ');
    this.log.add(`${caption}: ${title}`, 'gain');
    this.toasts.push({ caption, title });
    this.audioSystem.play('recipeLearn');
  },

  recipeNames(keys) {
    return [...new Set(keys.map((key) => {
      const set = RECIPE_SETS[recipeSetKey(key)];
      return set ? set.label : ITEM_TYPES[key].displayName;
    }))];
  },

  syncRecipeNews() {
    const unread = [...this.recipeBook.unread].filter((key) => RECIPES[key].station !== 'fire');
    this.craftButton.setCount(this.recipeNames(unread).length);
  },

  readRecipes(keys) {
    this.recipeBook.markRead(keys);
    this.syncRecipeNews();
    this.refreshCrafting();
  },

  craftName(key) {
    const plan = this.craftPlan(key);
    const def = plan ? ITEM_TYPES[plan.item] : null;
    return def ? def.displayName : key;
  },

  craftingRecipes(cooking = false) {
    const job = this.craftJob;
    const itemName = (itemKey) => (ITEM_TYPES[itemKey] ? ITEM_TYPES[itemKey].displayName : itemKey);
    const keys = RECIPE_KEYS.filter((key) => (RECIPES[key].station === 'fire') === cooking && this.recipeBook.knows(key));
    if (!cooking) {
      keys.push(...this.repairKeys());
      const [nearest] = this.craftPlaces;
      if (nearest) keys.sort((a, b) => (RECIPES[b]?.station === nearest) - (RECIPES[a]?.station === nearest));
    }
    return keys.map((key) => {
      const plan = this.craftPlan(key);
      const station = RECIPE_STATIONS[plan.station];
      const tools = plan.tools.map((tool) => ({ key: tool, name: itemName(tool), ok: this.hasCraftTool(tool) }));
      if (station) tools.unshift({ key: plan.station, name: station.label, where: station.where, station: true, ok: this.stationReady(plan.station) });
      const busy = Boolean(job) && job.key === key;
      return {
        key,
        icon: plan.item,
        set: recipeSetKey(key),
        unread: this.recipeBook.unread.has(key),
        verb: plan.repair ? 'Opravit' : (station && station.verb) || null,
        name: plan.repair ? `Oprava: ${itemName(plan.item)}` : itemName(key),
        description: plan.repair ? 'Vrátí plnou výdrž jednomu kusu. Rozbité kusy přijdou na řadu první.' : ITEM_TYPES[key].description || '',
        filter: bagFilterOf(plan.item),
        amount: plan.amount,
        time: plan.time || 0,
        cost: Object.entries(plan.cost).map(([itemKey, need]) => ({ key: itemKey, name: itemName(itemKey), need, have: this.inventorySystem.count(itemKey) })),
        returns: Object.entries(plan.returns || {}).map(([itemKey, count]) => (count > 1 ? `${count}× ` : '') + itemName(itemKey)),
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
      this.craftPlaces = this.craftPlacesNow();
      this.craftingWindow.setTitle(this.craftPlaces.length ? RECIPE_STATIONS[this.craftPlaces[0]].title : 'Výroba');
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
    const plan = this.craftPlan(key);
    const limit = this.craftLimit(key);
    if (this.craftJob || (this.meal && this.meal.medicine) || !plan || !limit) return false;
    this.craftJob = { key, elapsed: 0, total: Math.max(0.1, plan.time || 0), count: Math.max(1, Math.min(limit, Math.floor(count) || 1)), done: 0 };
    const station = RECIPE_STATIONS[plan.station];
    if (station && station.sound) this.audioSystem.play(station.sound);
    this.startCraftWork(plan.station);
    this.refreshCrafting();
    return true;
  },

  finishCrafting() {
    const job = this.craftJob;
    const key = job.key;
    const plan = this.craftPlan(key);
    if (!plan || !(plan.repair ? this.repairItem(plan.item) : this.inventorySystem.craft(key))) {
      this.craftJob = null;
      this.playerSystem.endCraftPose();
      this.refreshCrafting();
      return;
    }
    job.done += 1;
    const station = RECIPE_STATIONS[plan.station];
    const amount = plan.amount;
    if (plan.repair) this.log.add(`Opraveno: ${this.craftName(key)}`, 'action');
    else this.log.add(`${station ? station.done : 'Vyrobeno'}: ${this.craftName(key)}${amount > 1 ? ` ×${amount}` : ''}`, 'action');
    this.audioSystem.play(station ? station.sound || 'craft' : 'handCraft');
    if (job.done < job.count && this.canCraftRecipe(key)) {
      job.elapsed = 0;
    } else {
      this.craftJob = null;
      this.playerSystem.endCraftPose();
    }
    if (!plan.repair) {
      this.discoverRecipes([key]);
      this.questEvent('craft', key);
    }
    this.refreshInventory();
  },

  stopCrafting(tell = false) {
    const job = this.craftJob;
    if (!job) return;
    this.craftJob = null;
    this.playerSystem.endCraftPose();
    if (tell) {
      const plan = this.craftPlan(job.key);
      const station = plan ? RECIPE_STATIONS[plan.station] : null;
      const stopped = plan && plan.repair ? 'Oprava přerušena' : station ? station.stopped : 'Výroba přerušena';
      this.log.add(`${stopped}: ${this.craftName(job.key)}`, 'warn');
    }
    this.refreshCrafting();
  },
};
