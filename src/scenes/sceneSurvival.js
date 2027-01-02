// Část herní scény: přežití, účinky jídla a kouzel, odpočinek a pití z přírodních zdrojů.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { EFFECTS, combineEffects, effectSummary, loadEffect } from '../data/catalogs/effects.js';
import { bonusText } from '../data/catalogs/statInfo.js';
import { spellEffect, spellSummary } from '../data/catalogs/spells.js';
import { ITEM_TYPES, itemFill, itemFood } from '../data/catalogs/items.js';
import { WEATHER_WET } from '../data/catalogs/weather.js';
import { durationText } from '../utils/durationText.js';
import { createFrost } from '../effects/iceShards.js';
import { createFireImpact } from '../effects/spellFire.js';
import { AILMENTS } from '../systems/player/playerStatsSystem.js';
import { WATER_STEP_DEPTH, RAIN_UNDER_CANOPY } from './sceneSettings.js';

const DRINK_REACH = 8;
const DRINK_WET_DEPTH = 0.03;
const DRINK_PROBE_STEP = 0.1;
const DRINK_STAND_BACK = 0.15;
const DRINK_HAND_AHEAD = 0.85;
const DRINK_HAND_LIMIT = 1.2;
const DRINK_ARRIVE_SLACK = 0.6;
const DRINK_SPLASH = 0.6;
const DRINK_MAX_DROP = 0.6;
const FILL_SEARCH = { reach: 8, step: 0.4, turns: 24, sides: 16 };
const FILL_WAY = { step: 0.25, climb: 0.4 };
const FILL_EASY_DROP = 0.3;
const FILL_PATH = { points: [[0.3, 0.45], [0.45, 0.25], [0.32, 0.22], [0.5, 0.1], [0.36, 0.08], [0.55, -0.06], [0.7, 0.04], [0.85, 0], [1, -0.13]], side: 0.2, margin: 0.05 };
const NEED_QUEST_SHARE = 0.5;
const DRAIN_NUMBER_SECONDS = 1;
const CHILL_HEIGHT = 1;

export default {
  tickSurvival(dt) {
    if (!this.loaded || this.dying || this.editor.active) return;
    this.soakPlayer(dt);
    this.tickDrainNumbers(dt);
    this.trailBlood(dt);
    this.survival.tick(dt, this.playerSystem.sprinting);
    if (this.playerStats.canMend()) this.playerStats.healNow(this.survival.burnOverfill(dt));
    this.tickAwake(dt);
    const low = this.survival.max * NEED_QUEST_SHARE;
    if (this.survival.hunger <= low) this.questTrigger('food');
    if (this.survival.thirst <= low) this.questTrigger('water');
    const { drainPerSecond } = this.survival.mods();
    if (drainPerSecond > 0) this.playerStats.drain(drainPerSecond * dt);
    if (this.playerStats.health <= 0) this.onPlayerDeath(false);
    else this.tickBodySounds(dt / this.simSystem.speed);
  },

  tickAwake(dt) {
    const before = this.survival.tiredKey();
    this.survival.stayAwake(dt / this.hourSeconds());
    const now = this.survival.tiredKey();
    if (!now || now === before) return;
    this.log.add(`${EFFECTS[now].label}: ${effectSummary(now)}`, 'warn');
    this.remark(now);
  },

  tickBodySounds(dt) {
    const health = this.playerStats.health / this.playerStats.maxHealth;
    if (health <= 0.2) {
      this.stomachWait = 0;
      this.heartbeatWait -= dt;
      if (this.heartbeatWait <= 0) {
        if (!this.beatsLeft) this.beatsLeft = 3;
        this.audioSystem.play('heartbeat');
        this.beatsLeft -= 1;
        this.heartbeatWait = this.beatsLeft ? 0.85 : 5 + health * 25;
      }
      return;
    }
    this.heartbeatWait = 0;
    this.beatsLeft = 0;
    const starving = this.survival.effects.includes('starving');
    if (!starving && !this.survival.effects.includes('hungry')) {
      this.stomachWait = 0;
      return;
    }
    if (!this.stomachWait) this.stomachWait = 8 + Math.random() * 8;
    this.stomachWait -= dt;
    if (this.stomachWait <= 0) {
      this.audioSystem.play('stomachGrowl');
      this.stomachWait = (starving ? 45 : 90) * (1 + Math.random());
    }
  },

  soakPlayer(dt) {
    const root = this.playerSystem.root;
    if (!root || this.editor.active) return;
    const { x, z } = root.position;
    const level = this.playerSystem.level;
    const config = this.survival.soakConfig;
    const onBridge = level === 0 && this.terrainSystem.bridgeDeckAt(x, z) !== null;
    const water = level === 0 && !onBridge && !this.onBuildingDeck(x, z, 0) && this.waterDepthNowAt(x, z) > config.waterDepth;
    const roof = level < 0 || Boolean(this.buildingSystem.shelterAt(root.position));
    const falling = this.weatherSystem.mix().rain;
    const rain = roof || falling < WEATHER_WET.rainFrom ? 0 : falling * (1 - RAIN_UNDER_CANOPY * (this.canopyShade || 0));
    this.playerSystem.rainExposure = rain;
    const near = this.campfireSystem.nearestBurning(x, z, level);
    const fire = Boolean(near) && near.distance <= config.fireReach;
    this.playerStats.atFire = fire;
    this.survival.soak(dt, { water, rain, roof, fire });
  },

  updateSoakLook() {
    const root = this.playerSystem.root;
    if (!root) return;
    const wetness = this.survival.wetness;
    this.playerSystem.setWet(wetness);
    const light = this.playerSystem.level < 0 ? 0.5 : 0.25 + 0.75 * this.waterDayness();
    this.waterDrips.update(root.position, this.editor.active ? 0 : wetness, light);
  },

  applyEffects() {
    const keys = [...this.survival.effects, ...this.timedEffects];
    this.playerStats.setModifiers(combineEffects(keys));
    this.effectsBar.set(keys.map((key) => ({ key, ...(EFFECTS[key] || spellEffect(key)) })));
    this.refreshProgress();
  },

  updateLoad() {
    const { weight, capacity } = this.carriedLoad();
    const stage = loadEffect(weight, capacity);
    const before = this.loadStage;
    this.loadStage = stage;
    if (stage && stage !== before && (!before || EFFECTS[stage].load > EFFECTS[before].load)) {
      this.log.add(`${EFFECTS[stage].label}: ${effectSummary(stage)}`, 'warn');
    }
    const push = stage === 'pinned' && this.playerSystem.wantsMove();
    if (push && !this.pinnedPush) this.refusePinned();
    this.pinnedPush = push;
    return { stage, weight, capacity };
  },

  refusePinned() {
    if (this.loadStage !== 'pinned') return false;
    this.log.add('Neuneseš to. Něco zahoď.', 'warn');
    this.audioSystem.play('denied');
    return true;
  },

  updateTimedEffects() {
    const load = this.updateLoad();
    const seat = this.playerSystem.seat;
    const timed = {
      well_fed: this.survival.overfill() > 0,
      healing: this.playerStats.healState(),
      resting: Boolean(seat && seat.phase === 'sit'),
      poisoned: this.playerStats.ailmentState('poison'),
      bleeding: this.playerStats.ailmentState('bleed'),
      chilled: this.playerStats.chill,
      frozen: this.playerStats.frozen,
      fireside: this.playerStats.atFire && this.playerStats.gear.fireRegen > 0,
    };
    if (load.stage) timed[load.stage] = true;
    const spells = this.playerStats.spellStates();
    const keys = [...Object.keys(timed).filter((key) => timed[key]), ...spells.map((spell) => spell.key)];
    if (keys.join('|') !== this.timedEffects.join('|')) {
      this.timedEffects = keys;
      this.applyEffects();
    }
    const { healing, poisoned, bleeding, chilled } = timed;
    if (timed.frozen) this.effectsBar.setProgress('frozen', timed.frozen.left / timed.frozen.total, `Přimrazení · ještě ${durationText(timed.frozen.left)}`);
    if (timed.well_fed) this.effectsBar.setProgress('well_fed', this.survival.overfillShare(), `Zásoba vyléčí ještě ${Math.ceil(this.survival.overfillHealth())} zdraví.`);
    this.vitalsBar.setLosses(this.dying ? {} : { poison: poisoned?.left, bleed: bleeding?.left });
    if (healing) this.effectsBar.setProgress('healing', healing.left / healing.total, `Doplní ještě ${Math.ceil(healing.left)} zdraví (${Math.ceil(healing.seconds)} s).`);
    if (poisoned) this.effectsBar.setProgress('poisoned', poisoned.left / poisoned.total, `Ubere ještě ${Math.ceil(poisoned.left)} zdraví (${Math.ceil(poisoned.seconds)} s).`);
    if (bleeding) this.effectsBar.setProgress('bleeding', bleeding.left / bleeding.total, `Ubere ještě ${Math.ceil(bleeding.left)} zdraví (${Math.ceil(bleeding.seconds)} s).`);
    if (chilled) this.effectsBar.setProgress('chilled', chilled.left / chilled.total, `${effectSummary('chilled')} · ještě ${durationText(chilled.left)}`);
    for (const meal of this.survival.mealStates()) {
      this.effectsBar.setProgress(meal.key, meal.left / meal.total, `${effectSummary(meal.key)} · ještě ${durationText(meal.left)}`);
    }
    if (timed.fireside) this.effectsBar.setProgress('fireside', 1, bonusText({ fireRegen: this.playerStats.gear.fireRegen }));
    if (load.stage) this.effectsBar.setProgress(load.stage, 1, `${effectSummary(load.stage)} · neseš ${load.weight.toFixed(1).replace('.', ',')} z ${load.capacity} kg`);
    const tired = this.survival.tiredKey();
    if (tired) this.effectsBar.setProgress(tired, this.survival.awakeShare(), `${effectSummary(tired)} · vzhůru ${Math.floor(this.survival.awake)} h`);
    const wet = this.survival.wetKey();
    if (wet) this.effectsBar.setProgress(wet, this.survival.wetness, `${effectSummary(wet)} · promočení ${Math.round(this.survival.wetness * 100)} %`);
    this.updateSoakLook();
    for (const spell of spells) {
      this.effectsBar.setProgress(spell.key, spell.left / spell.total, `${spellSummary(spell.spell)} · ještě ${durationText(spell.left)}`);
    }
  },

  tickDrainNumbers(dt) {
    this.drainWaits ||= Object.fromEntries(AILMENTS.map((key) => [key, 0]));
    for (const key of AILMENTS) {
      this.drainWaits[key] += dt;
      if (this.playerStats.ailmentState(key) && this.drainWaits[key] < DRAIN_NUMBER_SECONDS) continue;
      this.drainWaits[key] = 0;
      const drained = this.playerStats.takeDrained(key);
      if (drained >= 0.5) this.showDrainOverPlayer(key, drained);
    }
  },

  poisonPlayer(poison, message = 'Otrávil tě jed ze střely. Zdraví ti bude chvíli ubývat.') {
    if (this.dying || this.playerStats.health <= 0) return;
    const fresh = !this.playerStats.ailmentState('poison');
    this.playerStats.poisonOverTime(poison.damage, poison.seconds);
    if (!fresh) return;
    if (this.playerStats.ailmentState('poison')) this.log.combat(message, 'hurt');
    else this.showPoisonBlocked();
  },

  chillPlayer(chill, damageType) {
    if (this.dying || this.playerStats.health <= 0) return;
    const fresh = !this.playerStats.chill;
    this.playerStats.chillFor(chill.seconds);
    const { position } = this.playerSystem.root;
    const { level } = this.playerSystem;
    const groundAt = (x, z) => this.creatureGroundAt(x, z, level, position.y);
    this.castFades.push(createFrost(this.s, position, groundAt), createFireImpact(this.s, { x: position.x, y: position.y + CHILL_HEIGHT, z: position.z }, damageType));
    this.showFloatingTextOverPlayer('Zpomalení', [damageType, 'tick']);
    if (fresh) this.log.combat(`Mráz tě zpomalil: ${effectSummary('chilled')} na ${durationText(chill.seconds)}.`, 'hurt');
  },

  emptyBottles() {
    return this.inventorySystem.layout().filter((entry) => entry && itemFill(entry[0]));
  },

  bottleToFill() {
    const [first] = this.emptyBottles();
    if (!first) return null;
    return { empty: ITEM_TYPES[first[0]].hold, full: itemFood(itemFill(first[0])).hold };
  },

  fillBottles() {
    const empty = this.emptyBottles();
    for (const [key, amount] of empty) {
      const full = itemFill(key);
      if (!this.swapContainer(key, full, amount)) continue;
      this.log.add(`Naplněno: ${ITEM_TYPES[full].displayName}${amount > 1 ? ` (${amount}×)` : ''}`, 'gain');
    }
    if (empty.length) this.refreshInventory();
  },

  fillAtWater() {
    if (!this.loaded || this.dying || this.paused || this.editor.active || this.playerSystem.climb) return false;
    if (this.meal || this.drink || this.scrollRead || this.craftJob || this.drawStrike || this.playerAttackSystem.pending) return false;
    if (this.playerSystem.seat) {
      this.playerSystem.standUp();
      return false;
    }
    const { spot, sea, deep } = this.playerSystem.level === 0 ? this.nearestFill() : this.nearestPool();
    if (spot) {
      this.endFishing();
      this.beginDrink(spot, true);
      return true;
    }
    this.log.add(deep ? 'Na vodu odsud nedosáhneš, je moc hluboko pod tebou.'
      : sea ? 'Mořská voda se pít nedá. Láhev naplň u jezera nebo řeky.'
        : 'Tady není kde láhev naplnit. Dojdi k jezeru nebo řece.', 'info');
    this.audioSystem.play('denied');
    return false;
  },

  nearestPool() {
    const { position } = this.playerSystem.root;
    for (let away = FILL_SEARCH.step; away <= FILL_SEARCH.reach; away += FILL_SEARCH.step) {
      for (let turn = 0; turn < FILL_SEARCH.turns; turn++) {
        const angle = this.playerSystem.bodyFacing + turn * Math.PI * 2 / FILL_SEARCH.turns;
        const point = { x: position.x + Math.sin(angle) * away, z: position.z + Math.cos(angle) * away };
        const target = this.drinkTarget({ point });
        const spot = target && this.poolDrinkSpot(target.pool);
        if (spot) return { spot };
      }
    }
    return {};
  },

  nearestFill() {
    const player = this.playerSystem;
    const from = player.root.position;
    const found = { spot: null, sea: false, deep: false };
    let fewest = Infinity;
    for (let away = 0; away <= FILL_SEARCH.reach; away += FILL_SEARCH.step) {
      for (let turn = 0; turn < (away ? FILL_SEARCH.turns : 1); turn++) {
        const angle = player.bodyFacing + turn * Math.PI * 2 / FILL_SEARCH.turns;
        const stand = { x: from.x + Math.sin(angle) * away, z: from.z + Math.cos(angle) * away };
        const spots = this.fillSpots(stand, found);
        if (!spots.length || !this.openWay(from, stand)) continue;
        for (const spot of spots) {
          const blocked = this.fillObstacles(spot);
          if (blocked >= fewest) continue;
          fewest = blocked;
          found.spot = spot;
          if (!blocked) return found;
        }
      }
    }
    return found;
  },

  fillSpots(stand, found) {
    const spots = [];
    if (this.waterDepthAt(stand.x, stand.z) > WATER_STEP_DEPTH) return spots;
    const height = this.standHeightAt(stand.x, stand.z, 0);
    for (let side = 0; side < FILL_SEARCH.sides; side++) {
      const angle = this.playerSystem.bodyFacing + side * Math.PI * 2 / FILL_SEARCH.sides;
      const x = stand.x + Math.sin(angle) * DRINK_HAND_AHEAD;
      const z = stand.z + Math.cos(angle) * DRINK_HAND_AHEAD;
      if (this.waterDepthAt(x, z) <= DRINK_WET_DEPTH) continue;
      if (!this.waterSystem.bodyAt(x, z)) {
        found.sea = true;
        continue;
      }
      const water = new Vector3(x, this.waterSystem.surfaceHeightAt(x, z), z);
      if (height - water.y > DRINK_MAX_DROP) found.deep = true;
      else spots.push({ stand, water });
    }
    return spots;
  },

  openWay(from, stand) {
    const steps = Math.ceil(Math.hypot(stand.x - from.x, stand.z - from.z) / FILL_WAY.step);
    let height = from.y;
    for (let i = 1; i <= steps; i++) {
      const x = from.x + (stand.x - from.x) * i / steps;
      const z = from.z + (stand.z - from.z) * i / steps;
      const next = this.standHeightAt(x, z, 0);
      if (Math.abs(next - height) > FILL_WAY.climb || !this.playerSystem.free(x, z, 0)) return false;
      height = next;
    }
    return true;
  },

  fillObstacles({ stand, water }) {
    const steep = Math.max(0, this.standHeightAt(stand.x, stand.z, 0) - water.y - FILL_EASY_DROP) * 10;
    const away = Math.hypot(water.x - stand.x, water.z - stand.z);
    const dirX = (water.x - stand.x) / away;
    const dirZ = (water.z - stand.z) / away;
    return steep + FILL_PATH.points.filter(([ahead, up]) => {
      const point = new Vector3(
        stand.x + dirX * ahead + dirZ * FILL_PATH.side,
        water.y + up,
        stand.z + dirZ * ahead - dirX * FILL_PATH.side,
      );
      return this.cliffDressSystem.stoneAt(point, FILL_PATH.margin)
        || this.decoSystem.overlaps(point.x, point.z, FILL_PATH.margin, 0, point.y);
    }).length;
  },

  drinkTarget(cell) {
    const root = this.playerSystem.root;
    if (!cell || !cell.point || !root) return null;
    const { x, z } = cell.point;
    const inReach = Math.hypot(root.position.x - x, root.position.z - z) <= DRINK_REACH;
    const level = this.playerSystem.level;
    if (level !== 0) {
      const pool = this.terrainSystem.cavePoolAt(x, z, level, true);
      return pool ? { pool, detail: 'Napít se', inReach } : null;
    }
    if (this.waterDepthAt(x, z) <= DRINK_WET_DEPTH) return null;
    if (!this.waterSystem.bodyAt(x, z)) return { x, z, sea: true, detail: 'Mořská voda', inReach };
    return { x, z, detail: 'Napít se', inReach };
  },

  drinkSpot(x, z) {
    const from = this.playerSystem.root.position;
    const away = Math.hypot(from.x - x, from.z - z);
    if (away < 1e-3) return null;
    const dirX = (from.x - x) / away;
    const dirZ = (from.z - z) / away;
    let shore = null;
    if (this.waterDepthAt(from.x, from.z) > WATER_STEP_DEPTH && this.waterSystem.bodyAt(from.x, from.z)) shore = 0;
    for (let along = DRINK_PROBE_STEP; shore === null && along <= away; along += DRINK_PROBE_STEP) {
      const px = x + dirX * along;
      const pz = z + dirZ * along;
      if (this.waterDepthAt(px, pz) <= WATER_STEP_DEPTH && this.isWalkableAt(px, pz, 0)) shore = along;
    }
    if (shore === null) return null;
    const standAt = shore === 0 ? away : Math.min(away, shore + DRINK_STAND_BACK);
    const stand = { x: x + dirX * standAt, z: z + dirZ * standAt };
    let reach = DRINK_HAND_AHEAD;
    while (reach < DRINK_HAND_LIMIT && this.waterDepthAt(stand.x - dirX * reach, stand.z - dirZ * reach) <= DRINK_WET_DEPTH) reach += DRINK_PROBE_STEP;
    const handX = stand.x - dirX * reach;
    const handZ = stand.z - dirZ * reach;
    const water = new Vector3(handX, this.waterSystem.surfaceHeightAt(handX, handZ), handZ);
    const tooHigh = this.standHeightAt(stand.x, stand.z, 0) - water.y > DRINK_MAX_DROP;
    return { stand, water, tooHigh };
  },

  poolDrinkSpot(pool) {
    const player = this.playerSystem;
    const from = player.root.position;
    const { x, z, dx, dz, level } = pool;
    const water = new Vector3(x, this.standHeightAt(x, z, level), z);
    const clear = (a, b) => {
      const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25);
      for (let i = 1; i <= steps; i++) {
        if (!player.free(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps, level)) return false;
      }
      return true;
    };
    const side = Math.sign((from.z - z) * dx - (from.x - x) * dz) || 1;
    let detour = null;
    for (const turn of [side, -side]) {
      for (const angle of [1.32, 0.85, 0.4, 0]) {
        const along = turn * Math.sin(angle);
        const out = Math.cos(angle);
        const stand = {
          x: x - (dz * along + dx * out) * DRINK_HAND_AHEAD,
          z: z + (dx * along - dz * out) * DRINK_HAND_AHEAD,
        };
        if (!player.free(stand.x, stand.z, level) || Math.abs(this.standHeightAt(stand.x, stand.z, level) - water.y) > DRINK_MAX_DROP) continue;
        if (clear(from, stand)) return { stand, water, pool };
        if (detour) continue;
        for (const offset of [1.6, 2.2, 2.8]) {
          const via = { x: x - dz * turn * offset - dx * 0.45, z: z + dx * turn * offset - dz * 0.45 };
          if (!clear(stand, via)) continue;
          if (clear(from, via)) {
            detour = { stand, water, pool, path: [via] };
            break;
          }
          const across = (from.x - via.x) * dx + (from.z - via.z) * dz;
          const corner = { x: via.x + dx * across, z: via.z + dz * across };
          if (clear(from, corner) && clear(corner, via)) {
            detour = { stand, water, pool, path: [corner, via] };
            break;
          }
        }
      }
    }
    return detour;
  },

  startDrink(target) {
    if (target.sea) {
      this.log.add('Mořská voda se pít nedá. Najdi jezero nebo řeku.', 'info');
      this.audioSystem.play('denied');
      return true;
    }
    if (this.drink || this.meal) return false;
    const spot = target.pool ? this.poolDrinkSpot(target.pool) : this.drinkSpot(target.x, target.z);
    if (target.pool && !spot) {
      this.log.add('Ke kaluži se odsud nedostaneš. Zkus přijít z jiné strany.', 'info');
      return true;
    }
    if (!spot) return false;
    if (spot.tooHigh) {
      this.log.add('Na vodu odsud nedosáhneš, je moc hluboko pod tebou.', 'info');
      this.audioSystem.play('denied');
      return true;
    }
    this.beginDrink(spot, false);
    return true;
  },

  beginDrink(spot, fill) {
    this.sheathWeapon('instant');
    this.drink = { spot, fill, started: false, sipped: false };
    if (spot.pool) this.approachPool(spot);
    else this.playerSystem.walkTo(spot.stand.x, spot.stand.z, () => this.kneelToDrink());
  },

  approachPool(spot) {
    const player = this.playerSystem;
    const next = spot.path?.shift() || spot.stand;
    player.walkTo(next.x, next.z, arrived => {
      if (this.drink?.spot !== spot) return;
      if (!arrived || player.level !== spot.pool.level) {
        this.drink = null;
        return;
      }
      if (next === spot.stand) this.kneelToDrink();
      else this.approachPool(spot);
    }, true);
  },

  kneelToDrink() {
    const drink = this.drink;
    const root = this.playerSystem.root;
    if (!drink || !root) return;
    const { stand, water } = drink.spot;
    const far = Math.hypot(root.position.x - stand.x, root.position.z - stand.z) > DRINK_ARRIVE_SLACK;
    const player = this.playerSystem;
    if (far || !(drink.fill ? player.fillBottle(water, this.bottleToFill()) : player.drink(water))) {
      this.drink = null;
      return;
    }
    drink.started = true;
  },

  splashDrink() {
    const water = this.drink ? this.drink.spot.water : null;
    if (!water) return;
    const pool = this.drink.spot.pool;
    if (pool) pool.ripple = { x: pool.x, z: pool.z, at: performance.now() };
    else this.waterSystem.splash(water.x, water.z, DRINK_SPLASH);
    this.audioSystem.play('stepWater');
  },

  sipWater() {
    if (!this.drink) return false;
    this.drink.sipped = true;
    this.audioSystem.play('drinkGulp');
    this.survival.feed(0, PLAYER_BASE.drink.thirst);
    this.questEvent('drink', 'water');
    return this.survival.thirst < this.survival.max;
  },

  updateDrink() {
    const drink = this.drink;
    if (!drink) return;
    if (!drink.started) {
      if (!this.playerSystem.autoWalk || this.dying) this.drink = null;
      return;
    }
    if (this.playerSystem.drinking()) return;
    if (drink.sipped) this.log.add(this.emptyBottles().length ? 'Napil ses. Prázdnou láhev naplníš kliknutím na ni.' : 'Napil ses', 'action');
    this.drink = null;
  },
};
