// Přežití — hlad a žízeň hráče. Pomalu ubývají (během rychleji), jídlo a pití je doplní.
// Sytost jde jídlem nad plnou hodnotu (do hungerTop) a tahle zásoba se u zraněného mění na zdraví; voda končí na plné hodnotě.
// Počítá i hodiny vzhůru (z nich je únava), které maže spánek.
// Drží i efekty z posledního jídla a posledního pití (v každé skupině jeden, na čas) a promočení (od 0 do 1; co postavu smáčí a suší, hlásí scéna).
// Z toho všeho skládá efekty a jejich součet úprav; scéně jen hlásí změnu.
import { PLAYER_BASE } from '../../data/catalogs/player.js';
import { EFFECTS, needEffects, combineEffects } from '../../data/catalogs/effects.js';

const LACK_AT = Object.fromEntries(['hunger', 'thirst'].map((need) => [need, Math.max(...Object.values(EFFECTS).filter((def) => def.need === need).map((def) => def.below))]));
const AWAKE_LIMIT = Math.max(...Object.values(EFFECTS).filter((def) => def.need === 'awake').map((def) => def.above));

export default class SurvivalSystem {

  constructor() {
    const config = PLAYER_BASE.survival || {};
    this.max = Number.isFinite(config.max) && config.max > 0 ? config.max : 100;
    this.hungerTop = Number.isFinite(config.hungerOverfill) ? Math.max(this.max, config.hungerOverfill) : this.max;
    this.overfillBurn = Math.max(0, Number(config.overfillBurnPerSecond) || 0);
    this.healthPerHunger = Math.max(0, Number(config.healthPerHunger) || 0);
    this.hungerRate = Math.max(0, Number(config.hungerPerSecond) || 0);
    this.thirstRate = Math.max(0, Number(config.thirstPerSecond) || 0);
    this.sprintFactor = Math.max(1, Number(config.sprintFactor) || 1);
    this.hunger = this.max;
    this.thirst = this.max;
    this.meals = {};
    this.soakConfig = PLAYER_BASE.soak;
    this.wetness = 0;
    this.awake = 0;
    this.effects = [];
    this.onNeeds = null;
    this.onEffects = null;
    this.refreshEffects();
  }

  clamp(value) {
    return Math.max(0, Math.min(this.max, value));
  }

  clampHunger(value) {
    return Math.max(0, Math.min(this.hungerTop, value));
  }

  tick(dt, sprinting) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.pass(dt, sprinting ? this.sprintFactor : 1);
  }

  needsAfter(dt, pace) {
    return {
      hunger: this.clampHunger(this.hunger - this.hungerRate * pace * dt),
      thirst: this.clamp(this.thirst - this.thirstRate * pace * dt),
    };
  }

  rest(dt, pace) {
    if (dt > 0) this.pass(dt, pace);
  }

  pass(dt, pace) {
    Object.assign(this, this.needsAfter(dt, pace));
    for (const [slot, meal] of Object.entries(this.meals)) {
      meal.left -= dt;
      if (meal.left <= 0) delete this.meals[slot];
    }
    this.changed();
  }

  stayAwake(hours) {
    this.awake = Math.max(0, Math.min(AWAKE_LIMIT, this.awake + hours));
    this.refreshEffects();
  }

  awakeAfterSleep(hours) {
    return Math.max(0, this.awake - hours * PLAYER_BASE.sleep.clearsAwakeHours);
  }

  sleepOff(hours) {
    this.awake = this.awakeAfterSleep(hours);
    this.refreshEffects();
  }

  tiredKey(awake = this.awake) {
    return needEffects({ awake })[0] || null;
  }

  awakeShare() {
    return this.awake / AWAKE_LIMIT;
  }

  soak(dt, { water, rain, roof, fire }) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const config = this.soakConfig;
    const gain = water ? 1 / config.waterSeconds : rain / config.rainSeconds;
    const dry = 1 / (fire ? config.fireSeconds : roof ? config.roofSeconds : config.drySeconds);
    this.wetness = Math.max(0, Math.min(1, this.wetness + (gain > 0 ? gain : -dry) * dt));
  }

  wetKey() {
    if (this.wetness >= this.soakConfig.soakedAt) return 'soaked';
    return this.wetness >= this.soakConfig.dampAt ? 'damp' : null;
  }

  feed(hunger, thirst) {
    const food = Number.isFinite(hunger) && hunger > 0 ? hunger : 0;
    const water = Number.isFinite(thirst) && thirst > 0 ? thirst : 0;
    if (!food && !water) return false;
    this.hunger = this.clampHunger(this.hunger + food);
    this.thirst = this.clamp(this.thirst + water);
    this.changed();
    return true;
  }

  overfill() {
    return Math.max(0, this.hunger - this.max);
  }

  overfillShare() {
    return this.hungerTop > this.max ? this.overfill() / (this.hungerTop - this.max) : 0;
  }

  overfillHealth() {
    return this.overfill() * this.healthPerHunger;
  }

  overfillRate() {
    return this.overfillBurn * this.healthPerHunger;
  }

  secondsToLack(need, value) {
    const rate = need === 'hunger' ? this.hungerRate : this.thirstRate;
    return rate > 0 ? Math.max(0, value - LACK_AT[need]) / rate : Infinity;
  }

  burnOverfill(dt) {
    const burnt = Math.min(this.overfill(), this.overfillBurn * dt);
    if (!(burnt > 0)) return 0;
    this.hunger -= burnt;
    this.changed();
    return burnt * this.healthPerHunger;
  }

  giveMeal(key) {
    const def = EFFECTS[key];
    if (!def || !def.meal || !(def.seconds > 0)) return false;
    this.meals[def.meal] = { key, left: def.seconds, total: def.seconds };
    this.changed();
    return true;
  }

  mealStates() {
    return Object.values(this.meals).map((meal) => ({ ...meal }));
  }

  changed() {
    if (this.onNeeds) this.onNeeds(this.hunger, this.thirst, this.max);
    this.refreshEffects();
  }

  refreshEffects() {
    const next = needEffects({ hunger: this.hunger, thirst: this.thirst, awake: this.awake });
    for (const meal of Object.values(this.meals)) next.push(meal.key);
    const wet = this.wetKey();
    if (wet) next.push(wet);
    if (next.length === this.effects.length && next.every((key, index) => key === this.effects[index])) return;
    this.effects = next;
    if (this.onEffects) this.onEffects(this.effects);
  }

  mods() {
    return combineEffects(this.effects);
  }

  readMeals(saved) {
    const meals = {};
    for (const entry of Array.isArray(saved) ? saved : []) {
      const def = entry ? EFFECTS[entry.key] : null;
      if (!def || !def.meal || !(entry.left > 0) || meals[def.meal]) continue;
      meals[def.meal] = { key: entry.key, left: Math.min(entry.left, def.seconds), total: def.seconds };
    }
    return meals;
  }

  serialize() {
    const meals = Object.values(this.meals).map((meal) => ({ key: meal.key, left: meal.left }));
    return { hunger: this.hunger, thirst: this.thirst, meals, wetness: this.wetness, awake: this.awake };
  }

  apply(data) {
    const source = data || {};
    this.hunger = Number.isFinite(source.hunger) ? this.clampHunger(source.hunger) : this.max;
    this.thirst = Number.isFinite(source.thirst) ? this.clamp(source.thirst) : this.max;
    this.meals = this.readMeals(source.meals);
    this.wetness = Number.isFinite(source.wetness) ? Math.max(0, Math.min(1, source.wetness)) : 0;
    this.awake = Number.isFinite(source.awake) ? Math.max(0, Math.min(AWAKE_LIMIT, source.awake)) : 0;
    this.changed();
  }

  defaultState() {
    return { hunger: this.max, thirst: this.max, meals: [], wetness: 0, awake: 0 };
  }
}
