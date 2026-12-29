// Táboráky ve světě — kde stojí, jestli hoří, kolik mají paliva a co udělá zapálení nebo přiložení.
// Drží jen seznam ohňů; kdo klikne a kde stojí hráč, mu hlásí scéna. Zdroj světla každého ohně ohlásí scéně.
// Palivo se počítá v herních hodinách a ubývá všem hořícím ohňům; poslední hodinu oheň slábne, pak zhasne.
// Ohni bez střechy déšť ubírá palivo rychleji a občas zasyčí, liják ho uhasí; střechu nad ohněm zjistí scéna.
// Oheň zapálí a přiloží i postava, která se o něj stará (`kindle`, `addFuel`); kdy, rozhoduje scéna.
// Oheň s `undying` v mapě (oheň starého piráta) nikdy nezhasne: bez dřeva jen skomírá a déšť ho neuhasí; umí i zezelenat (`setHaunted`).
// Oheň se `startLit` v mapě hoří od začátku nové hry s plným palivem; uložená hra ho pak řídí jako každý jiný.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { cellKey } from '../../utils/gridMath.js';
import CampfireFire from '../../effects/campfireFire.js';
import { levelOfEntry } from '../../data/maps/areaShape.js';
import { PLAYER_BASE } from '../../data/catalogs/player.js';
import { ITEM_TYPES } from '../../data/catalogs/items.js';
import { WEATHER_WET, WEATHER_FIRE } from '../../data/catalogs/weather.js';

const REACH = 3.2;
const REACH_HEIGHT = PLAYER_BASE.handReach.heightLimit;
const MOVE_CANCEL = 0.16;
const DYING_HOURS = 1;
const DYING_STRENGTH = 0.35;
const UNDYING_FUEL = 0.4;
const HISS_EVERY = [1.2, 3.5];

function sameEntry(item, entry) {
  return item.entry === entry || (item.cx === entry.cx && item.cz === entry.cz && item.level === levelOfEntry(entry)
    && item.offsetX === (entry.offsetX || 0) && item.offsetZ === (entry.offsetZ || 0));
}

function burnHoursOf(itemKey) {
  const def = ITEM_TYPES[itemKey];
  return def && def.burnHours > 0 ? def.burnHours : 0;
}

function fireKey(item) {
  return `${cellKey(item.cx, item.cz)}|${item.level}`;
}

export default class CampfireSystem {

  constructor(scene) {
    this.s = scene;
    this.fires = [];
    this.dayness = 1;
    this.hoursPerSecond = 0;
    this.keptFuel = new Map();
    this.started = new Set();
    this.rain = 0;
    this.shelterAt = null;
    this.onHiss = null;
    this.nearest = null;
    this.burning = null;
    this.onIgnite = null;
    this.onBurnOut = null;
    this.pending = null;
    this.pendingSparks = false;
    this.onIgniteStart = null;
    this.igniteBusy = null;
    this.onLightSource = null;
  }

  configure(dayLengthSeconds) {
    this.hoursPerSecond = Number.isFinite(dayLengthSeconds) && dayLengthSeconds > 0 ? 24 / dayLengthSeconds : 0;
  }

  add(entry, def, anchor) {
    const cfg = def && def.flame;
    if (!cfg || !anchor) return;
    anchor.computeWorldMatrix(true);
    const { x, z } = Vector3.TransformCoordinates(new Vector3(cfg.x || 0, 0, cfg.z || 0), anchor.getWorldMatrix());
    const surfaceY = anchor.position.y;
    const fuelMax = def.burnMaxHours > 0 ? def.burnMaxHours : 0;
    const existing = this.fires.find((item) => sameEntry(item, entry));
    if (existing) {
      existing.entry = entry;
      existing.lift = cfg.y;
      existing.fuelMax = fuelMax;
      existing.x = x;
      existing.y = surfaceY;
      existing.z = z;
      existing.fire.setScale(cfg.size);
      existing.fire.place(x, surfaceY + cfg.y, z);
      return;
    }
    const fire = new CampfireFire(this.s);
    fire.setScale(cfg.size);
    fire.place(x, surfaceY + cfg.y, z);
    const level = levelOfEntry(entry);
    fire.source.level = level;
    fire.emitter.metadata = { particleLevel: level, staysInPlace: true };
    if (this.onLightSource) this.onLightSource(fire.source, true);
    fire.setDayness(level < 0 ? 0 : this.dayness);
    const item = { entry, cx: entry.cx, cz: entry.cz, offsetX: entry.offsetX || 0, offsetZ: entry.offsetZ || 0, level, x, y: surfaceY, z, fire, lift: cfg.y, lit: false, fuel: 0, fuelMax, wet: 0, rate: 1, roofed: false, hissIn: 0 };
    item.fuel = Math.max(0, Math.min(fuelMax, this.keptFuel.get(fireKey(item)) || 0));
    this.fires.push(item);
    if (!entry.startLit || this.started.has(fireKey(item))) return;
    this.started.add(fireKey(item));
    item.fuel = fuelMax;
    this.light(item);
    item.fire.heat = 1;
  }

  reseatHeights(heightForEntry, entries) {
    if (typeof heightForEntry !== 'function') return;
    const list = Array.isArray(entries) ? entries : null;
    for (const item of this.fires) {
      const fresh = list ? list.find((entry) => entry && sameEntry(item, entry)) : null;
      if (fresh) item.entry = fresh;
      const base = heightForEntry(item.entry);
      if (!Number.isFinite(base)) continue;
      item.y = base;
      item.fire.place(item.x, base + (item.lift || 0), item.z);
    }
  }

  sync(entries) {
    const alive = this.fires.filter((item) => entries.some((entry) => sameEntry(item, entry)));
    for (const item of this.fires) {
      if (alive.includes(item)) continue;
      this.dropFire(item);
    }
    this.fires = alive;
    for (const item of alive) {
      if (item.lit) continue;
      if (!entries.some((entry) => sameEntry(item, entry) && entry.lit)) continue;
      this.light(item);
    }
    this.nearest = null;
    this.burning = null;
  }

  nearestInReach(from, level, lit) {
    let best = null;
    let bestDist = REACH;
    for (const item of this.fires) {
      if (item.lit !== lit || item.level !== level) continue;
      if (Math.abs(item.y - from.y) > REACH_HEIGHT) continue;
      const dist = Math.hypot(item.x - from.x, item.z - from.z);
      if (dist > bestDist) continue;
      best = item;
      bestDist = dist;
    }
    return best;
  }

  ignite(entry, fuelKey) {
    const item = this.fires.find((fire) => sameEntry(fire, entry));
    if (!item || item.lit || !burnHoursOf(fuelKey)) return false;
    if (this.pending) return false;
    this.pending = { item, fuelKey, anchorX: null, anchorZ: null };
    this.pendingSparks = false;
    if (this.onIgniteStart) this.onIgniteStart(item);
    return true;
  }

  cancel() {
    if (!this.pending) return false;
    this.pending = null;
    this.pendingSparks = false;
    return true;
  }

  light(item) {
    item.lit = true;
    item.entry.lit = true;
    this.keptFuel.set(fireKey(item), item.fuel);
    item.fire.ignite();
    this.refreshStrength(item);
  }

  kindle(item, fuelKey) {
    if (!item || item.lit || this.pending || !burnHoursOf(fuelKey) || this.wetnessOf(item) >= WEATHER_FIRE.douseFrom) return false;
    item.fuel = Math.min(item.fuelMax, burnHoursOf(fuelKey));
    this.light(item);
    return true;
  }

  fill(item) {
    item.fuel = item.fuelMax;
    this.keptFuel.set(fireKey(item), item.fuel);
    this.refreshStrength(item);
  }

  setHaunted(on) {
    for (const item of this.fires) if (item.entry.undying) item.fire.setHaunted(on);
  }

  douse(item) {
    item.lit = false;
    item.fuel = 0;
    delete item.entry.lit;
    this.keptFuel.delete(fireKey(item));
    item.fire.shutdown();
  }

  fits(item, fuelKey) {
    const hours = burnHoursOf(fuelKey);
    return Boolean(item) && item.lit && hours > 0 && item.fuel + hours <= item.fuelMax + 1e-6;
  }

  addFuel(item, fuelKey) {
    if (!this.fits(item, fuelKey)) return false;
    item.fuel += burnHoursOf(fuelKey);
    this.keptFuel.set(fireKey(item), item.fuel);
    this.refreshStrength(item);
    return true;
  }

  dying(item) {
    return Boolean(item) && item.lit && item.fuel < DYING_HOURS;
  }

  refreshStrength(item) {
    const soak = Math.min(1, item.wet / WEATHER_FIRE.fullRain);
    const fuel = DYING_STRENGTH + (1 - DYING_STRENGTH) * Math.min(1, item.fuel / DYING_HOURS);
    item.fire.setStrength(fuel * (1 - WEATHER_FIRE.shrink * soak));
    item.fire.setWet(soak);
  }

  roofed(item) {
    return item.level < 0 || (Boolean(this.shelterAt) && this.shelterAt(item));
  }

  wetnessOf(item) {
    if (this.rain < WEATHER_WET.rainFrom || this.roofed(item)) return 0;
    return this.rain;
  }

  drenched(entry) {
    const item = this.fires.find((fire) => sameEntry(fire, entry));
    return Boolean(item) && this.wetnessOf(item) >= WEATHER_FIRE.douseFrom;
  }

  burn(dt, rain = 0) {
    this.rain = rain;
    const hours = dt * this.hoursPerSecond;
    if (!(hours > 0)) return;
    for (const item of this.fires) {
      if (!item.lit) continue;
      item.wet = this.wetnessOf(item);
      item.roofed = this.rain >= WEATHER_WET.rainFrom && item.wet === 0;
      item.rate = 1 + (WEATHER_FIRE.burnRate - 1) * Math.min(1, item.wet / WEATHER_FIRE.fullRain);
      if (item.wet >= WEATHER_FIRE.douseFrom && !item.entry.undying) {
        this.putOut(item, 'rain');
        continue;
      }
      item.fuel = Math.max(item.entry.undying ? UNDYING_FUEL : 0, item.fuel - hours * item.rate);
      this.keptFuel.set(fireKey(item), item.fuel);
      this.refreshStrength(item);
      if (item.fuel <= 0) this.putOut(item, 'fuel');
    }
  }

  putOut(item, cause) {
    this.douse(item);
    item.wet = 0;
    item.rate = 1;
    this.refreshStrength(item);
    if (cause === 'rain') item.fire.puff();
    if (this.burning === item) this.burning = null;
    if (this.onBurnOut) this.onBurnOut(item, cause);
  }

  hiss(item, dt) {
    if (!item.lit || item.wet <= 0) return;
    item.hissIn -= dt;
    if (item.hissIn > 0) return;
    const soak = Math.min(1, item.wet / WEATHER_FIRE.fullRain);
    item.hissIn = (HISS_EVERY[0] + Math.random() * (HISS_EVERY[1] - HISS_EVERY[0])) / Math.max(0.3, soak);
    if (this.onHiss) this.onHiss(item);
  }

  setDayness(value) {
    this.dayness = Math.max(0, Math.min(1, value));
    for (const item of this.fires) item.fire.setDayness(item.level < 0 ? 0 : this.dayness);
  }

  update(dt, root, level = 0) {
    this.nearest = root && !this.pending ? this.nearestInReach(root.position, level, false) : null;
    this.burning = root ? this.nearestInReach(root.position, level, true) : null;
    this.updatePending(root);
    for (const item of this.fires) {
      this.hiss(item, dt);
      item.fire.update(dt);
    }
  }

  updatePending(root) {
    const order = this.pending;
    if (!order) return;
    if (!root) {
      this.cancel();
      return;
    }
    if (order.anchorX === null) {
      order.anchorX = root.position.x;
      order.anchorZ = root.position.z;
      return;
    }
    if (Math.hypot(root.position.x - order.anchorX, root.position.z - order.anchorZ) > MOVE_CANCEL) {
      this.cancel();
      return;
    }
    if ((this.igniteBusy && this.igniteBusy()) || order.item.lit) return;
    if (!this.pendingSparks) {
      this.pendingSparks = true;
      order.item.fire.ignite();
      return;
    }
    this.pending = null;
    this.pendingSparks = false;
    order.item.fuel = Math.min(order.item.fuelMax, burnHoursOf(order.fuelKey));
    this.light(order.item);
    if (this.onIgnite) this.onIgnite(order.fuelKey);
  }

  nearestBurning(x, z, level = 0) {
    let best = null;
    let bestDist = Infinity;
    for (const item of this.fires) {
      if (!item.lit || item.level !== level) continue;
      const dist = Math.hypot(item.x - x, item.z - z);
      if (dist >= bestDist) continue;
      best = item;
      bestDist = dist;
    }
    return best ? { item: best, distance: bestDist } : null;
  }

  serialize() {
    const lit = this.fires.filter((item) => item.lit);
    return { lit: lit.map(fireKey), fuel: Object.fromEntries(lit.map((item) => [fireKey(item), item.fuel])) };
  }

  defaultState() {
    return { lit: [], fuel: {} };
  }

  apply(data) {
    const list = data && Array.isArray(data.lit) ? data.lit.filter((key) => typeof key === 'string') : [];
    const fuel = data && data.fuel && typeof data.fuel === 'object' ? data.fuel : {};
    for (const item of this.fires) {
      const key = fireKey(item);
      if (!list.includes(key) && !item.entry.undying) {
        if (item.lit) this.douse(item);
        continue;
      }
      const saved = Number(fuel[key]);
      item.fuel = Number.isFinite(saved) && saved > 0 ? Math.min(item.fuelMax, saved) : item.entry.undying ? UNDYING_FUEL : item.fuelMax;
      this.light(item);
      item.fire.heat = 1;
    }
  }

  extinguishAll() {
    this.cancel();
    for (const item of this.fires) this.douse(item);
  }

  dropFire(item) {
    if (this.onLightSource) this.onLightSource(item.fire.source, false);
    item.fire.dispose();
  }

  dispose() {
    for (const item of this.fires) this.dropFire(item);
    this.fires = [];
    this.keptFuel.clear();
    this.started.clear();
    this.nearest = null;
    this.burning = null;
    this.pending = null;
    this.pendingSparks = false;
  }
}
