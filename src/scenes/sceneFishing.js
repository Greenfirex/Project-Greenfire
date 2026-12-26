// Část herní scény: rybaření hráče — klik na dost hlubokou vodu nahodí prut, který má hráč v ruce, klik při záběru rybu zasekne a držením tlačítka se zdolává.
// Pravidla a náhodu drží FishingSystem, postavu a prut PlayerSystem; tady se potkají s vodou, hejny, batohem, úkoly a zvuky.
// Pohyb, zásah, Esc nebo schovaný prut rybaření ukončí. Patří ke GameScene (sdílí její this).
import { ROD, ROD_MOTIONS, FISHING, FISH_SPECIES, ANGLER_RANKS, RANK_EASE } from '../data/catalogs/fishing.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { getFishType } from '../data/catalogs/fish.js';
import { cellToWorldCoords, worldToCellCoords } from '../utils/gridMath.js';

const FAR_SHOWN = 14;
const EDGE_OF_DAY = 0.055;
const GIANT_LAKE = { cx: -41, cz: 58 };
const GIANT_QUEST = 'deckhand_giant';
const FIGHT_CLOSEST = 0.32;
const FIGHT_SWAY = 1.1;
const FIGHT_SHALLOWS = 0.25;
const RUSH_SPLASH = 0.35;
const CALM_SPLASH = 1.3;
const SNAP_WEAR = 6;
const XP = { base: 4, perCm: 0.12, first: 15 };
const REEL_BACK = 0.7;
const WATER_NAMES = { lake: 'jezero', river: 'řeka', sea: 'moře' };
const TIME_NAMES = { night: 'v noci', rain: 'za deště', edge: 'nejvíc za svítání a soumraku', dim: 'za šera, v noci nebo za deště, jen na návnadu' };
const TEXT = {
  cast: 'Nahazuješ…',
  wait: 'Čekej, až splávek zmizí pod hladinou',
  bite: 'Zabírá! Klikni!',
  fight: 'Drž levé tlačítko, a když vlasec zčervená, povol',
  rush: 'Ryba se vzpouzí, povol!',
  land: 'Máš ho!',
  rest: 'Klikni na vodu a nahoď znovu. Pohybem nebo klávesou Esc skončíš.',
};

export default {
  fishingPoint(cell) {
    if (!cell || !cell.point || !this.playerSystem.root || this.playerSystem.level !== 0) return null;
    const camera = this.cameraSystem.camera;
    const ray = this.s.createPickingRay(this.s.pointerX, this.s.pointerY, null, camera);
    if (ray.direction.y > -1e-3) return null;
    let point = cell.point;
    for (let pass = 0; pass < 2; pass += 1) {
      const level = this.waterSystem.levelAt(point.x, point.z);
      if (!Number.isFinite(level)) return null;
      const reach = (level - ray.origin.y) / ray.direction.y;
      point = ray.origin.add(ray.direction.scale(reach));
    }
    return this.waterDepthAt(point.x, point.z) >= FISHING.depth ? { x: point.x, z: point.z } : null;
  },

  rodInHand() {
    return this.playerSystem.weaponDrawn && this.equipmentSystem.get('weapon') === ROD.item;
  },

  fishingReady() {
    return this.rodInHand() && !this.playerSystem.hipSwap && !this.heldBolt && !this.playerSystem.inCombat();
  },

  rodHint(cell) {
    if (this.rodInHand() || this.usableCount(ROD.item) <= 0 || this.playerSystem.inCombat()) return null;
    const point = this.fishingPoint(cell);
    const { x, z } = this.playerSystem.root ? this.playerSystem.root.position : {};
    if (!point || Math.hypot(point.x - x, point.z - z) > FISHING.reach[1]) return null;
    return { detail: 'Na ryby si vezmi do ruky prut', inReach: true, note: true };
  },

  fishingTarget(cell) {
    if (!this.fishingReady()) return null;
    const point = this.fishingPoint(cell);
    if (!point) return null;
    const { x, z } = this.playerSystem.root.position;
    const away = Math.hypot(point.x - x, point.z - z);
    const [near, far] = FISHING.reach;
    if (away < near || away > FAR_SHOWN) return null;
    return { ...point, away, detail: 'Nahodit prut', inReach: away <= far };
  },

  startFishing(target) {
    if (this.scrollRead || this.castGesture || this.meal || this.drink || this.craftJob || this.drawStrike) return false;
    if (!this.playerSystem.fishing() && !this.playerSystem.startFishing(target)) return false;
    this.playerSystem.craftPose.toward = { x: target.x, z: target.z };
    this.fishing.onEvent = (type, data) => this.onFishingEvent(type, data);
    const flight = FISHING.castSeconds.base + FISHING.castSeconds.perMeter * target.away;
    this.fishing.cast(this.fishingPlace(target), ROD_MOTIONS.cast.release + flight);
    this.fishingCast = { x: target.x, z: target.z, flight, left: ROD_MOTIONS.cast.release };
    this.fishSystem.setLure(null);
    this.playerSystem.fishMotion('cast');
    return true;
  },

  fishingPlace({ x, z }) {
    const { cx, cz } = worldToCellCoords(x, z);
    const body = this.waterBodyAtCell(cx, cz);
    const time = this.dayNightSystem.getTime();
    const { dawnTime, duskTime } = this.dayNightSystem.config;
    const night = time < dawnTime - EDGE_OF_DAY || time > duskTime + EDGE_OF_DAY;
    const edge = Math.abs(time - dawnTime) <= EDGE_OF_DAY || Math.abs(time - duskTime) <= EDGE_OF_DAY;
    const rain = this.weatherSystem.mix().rain > 0.2;
    const near = this.fishSystem.schoolNear(x, z, FISHING.schoolRange);
    const bait = this.inventorySystem.count(ROD.bait) > 0;
    const giant = bait && (night || edge || rain) && this.questStage(GIANT_QUEST) === 'active'
      && this.inventorySystem.count(FISH_SPECIES.giant.item) === 0 && this.inGiantLake(x, z);
    return { water: body ? body.kind : 'sea', school: near ? near.kind : null, night, edge, rain, bait, giant };
  },

  inGiantLake(x, z) {
    const lake = cellToWorldCoords(GIANT_LAKE.cx, GIANT_LAKE.cz);
    const body = this.waterSystem.bodyAt(x, z);
    return Boolean(body) && body === this.waterSystem.bodyAt(lake.x, lake.z);
  },

  fishingClick() {
    const { phase } = this.fishing;
    if (this.toasts.tookClick && (phase === 'wait' || phase === 'rest')) return true;
    if (!phase) return this.toasts.tookClick && this.interactionTarget()?.id === 'fish';
    if (phase === 'wait' || phase === 'bite') this.fishing.strike();
    if (phase !== 'rest') return true;
    const target = this.fishingTarget(this.inputSystem.cellAtPointer());
    if (target && target.inReach) {
      this.startFishing(target);
      return true;
    }
    this.endFishing();
    return !this.interactionTarget();
  },

  endFishing() {
    if (!this.fishing.phase) return false;
    this.fishing.stop();
    this.fishingCast = null;
    this.fishSystem.setLure(null);
    this.playerSystem.stopFishing();
    this.fishingPanel.hide();
    return true;
  },

  anglerPractice() {
    const rank = this.fishing.rank();
    const total = this.fishing.total();
    const { from, label } = ANGLER_RANKS[rank];
    const next = ANGLER_RANKS[rank + 1];
    return {
      label,
      total,
      next: next ? { left: next.from - total, share: (total - from) / (next.from - from) } : null,
      perks: rank === 0 ? [] : [
        ['Napínání vlasce', `−${Math.round(RANK_EASE.tighten * rank * 100)} %`],
        ['Čas na zaseknutí', `+${(RANK_EASE.biteWindow * rank).toFixed(2).replace('.', ',')} s`],
        ['Čekání na záběr', `−${Math.round(RANK_EASE.wait * rank * 100)} %`],
      ],
    };
  },

  fishingKnown() {
    return this.recipeBook.learned.has(ROD.item) || this.fishing.total() > 0;
  },

  catchEntries() {
    const { catches } = this.fishing;
    return {
      practice: this.fishingKnown() ? this.anglerPractice() : null,
      entries: Object.entries(FISH_SPECIES).filter(([key]) => catches[key]).map(([key, fish]) => ({
        key,
        label: fish.label,
        note: fish.note,
        image: `${ASSET_DIRS.fishIcons}${fish.kind}.png`,
        count: catches[key].count,
        best: catches[key].best,
        waters: fish.item ? 'jezero u rybářského kempu' : fish.waters.map((water) => WATER_NAMES[water]).join(', '),
        when: TIME_NAMES[fish.only || fish.best] || (fish.item ? TIME_NAMES.dim : 'kdykoli'),
      })),
    };
  },

  updateFishing(dt) {
    if (!this.fishing.phase) return;
    if (!this.playerSystem.fishing() || !this.rodInHand() || this.dying || this.editor.active) {
      this.endFishing();
      return;
    }
    this.throwFishingLine(dt);
    this.fishingShow = Math.max(0, (this.fishingShow || 0) - dt);
    if (this.fishing.phase === 'rest' && this.fishingShow === 0) this.playerSystem.tackle.releaseFish();
    this.fishing.tick(dt, this.inputSystem.leftDown);
    if (this.fishing.phase === 'fight') this.moveHookedFish(dt);
    this.showFishing();
  },

  throwFishingLine(dt) {
    const cast = this.fishingCast;
    if (!cast) return;
    cast.left -= dt;
    if (cast.left > 0) return;
    this.fishingCast = null;
    this.audioSystem.play('bowRelease');
    this.playerSystem.tackle.cast(cast, cast.flight, (at) => {
      this.waterSystem.splash(at.x, at.z, 0.6);
      this.audioSystem.play('stepWater');
      this.fishSystem.setLure(at);
    });
    this.fishingSpot = { x: cast.x, z: cast.z };
  },

  moveHookedFish(dt) {
    const { progress, tension, rush, prize } = this.fishing;
    const { x, z } = this.playerSystem.root.position;
    const spot = this.fishingSpot;
    this.fishingSway = (this.fishingSway || 0) + dt * (rush > 0 ? 2.6 : 1.1);
    const share = 1 - progress * (1 - FIGHT_CLOSEST) + (rush > 0 ? 0.08 : 0);
    const side = Math.sin(this.fishingSway) * FIGHT_SWAY * (0.5 + prize.power);
    const away = Math.hypot(spot.x - x, spot.z - z) || 1;
    const at = {
      x: x + (spot.x - x) * share + (spot.z - z) / away * side,
      z: z + (spot.z - z) * share - (spot.x - x) / away * side,
    };
    if (this.waterDepthAt(at.x, at.z) > FIGHT_SHALLOWS) this.fishAt = at;
    if (!this.fishAt) this.fishAt = { ...spot };
    this.playerSystem.tackle.fight(this.fishAt, Math.min(1, tension * 0.75 + (rush > 0 ? 0.3 : 0)));
    this.playerSystem.craftPose.toward = this.fishAt;
    this.playerSystem.fishMotion(this.inputSystem.leftDown ? 'reel' : 'fight');
    this.fishingSplash = (this.fishingSplash || 0) - dt;
    if (this.fishingSplash > 0) return;
    this.fishingSplash = rush > 0 ? RUSH_SPLASH : CALM_SPLASH;
    this.waterSystem.splash(this.fishAt.x, this.fishAt.z, rush > 0 ? 1 : 0.5);
    if (rush > 0) this.audioSystem.play('stepWater');
  },

  showFishing() {
    const { phase, tension, progress, rush } = this.fishing;
    if (phase !== 'fight') {
      this.fishingPanel.show({ text: TEXT[phase], tone: phase === 'bite' ? 'bite' : '' });
      return;
    }
    const tone = tension > 0.8 ? 'danger' : tension > 0.6 ? 'warn' : '';
    this.fishingPanel.show({ text: rush > 0 ? TEXT.rush : TEXT.fight, tone, tension, progress });
  },

  onFishingEvent(type, { prize } = {}) {
    const player = this.playerSystem;
    const { tackle } = player;
    if (type === 'nibble') {
      tackle.nibble();
      this.waterSystem.splash(this.fishingSpot.x, this.fishingSpot.z, 0.25);
    } else if (type === 'bite') {
      tackle.bite(true);
      player.fishMotion('bite');
      this.waterSystem.splash(this.fishingSpot.x, this.fishingSpot.z, 1);
      this.audioSystem.play('waterEnter');
    } else if (type === 'missed') {
      tackle.bite(false);
      this.log.add(this.useBait() ? 'Pozdě. Ryba sežrala návnadu a je pryč.' : 'Pozdě. Ryba je pryč, ale splávek ještě plave.', 'info');
    } else if (type === 'scared') {
      this.log.add('Škubl jsi moc brzy a rybu vyplašil. Počkej, až splávek zmizí celý.', 'info');
      this.waterSystem.splash(this.fishingSpot.x, this.fishingSpot.z, 0.6);
    } else if (type === 'pulledOut') {
      tackle.land(REEL_BACK);
      player.fishMotion('hook');
      this.fishSystem.setLure(null);
    } else if (type === 'hooked') {
      tackle.bite(false);
      this.useBait();
      this.fishAt = null;
      this.fishSystem.setLure(null);
      player.fishMotion('hook');
      this.audioSystem.play('miss');
    } else if (type === 'landing') this.landPrize(prize);
    else if (type === 'caught') this.takePrize(prize);
    else if (type === 'snapped' || type === 'escaped') this.losePrize(type);
  },

  useBait() {
    return Boolean(this.fishing.place && this.fishing.place.bait) && this.takeBait();
  },

  takeBait() {
    if (!this.inventorySystem.remove(ROD.bait, 1)) return false;
    this.refreshInventory();
    return true;
  },

  landPrize(prize) {
    const { tackle } = this.playerSystem;
    const fish = prize.flotsam ? null : { kind: prize.kind, length: Math.max(prize.size / 100, getFishType(prize.kind).length * 0.6) };
    this.playerSystem.fishMotion('catch');
    this.waterSystem.splash(tackle.end.x, tackle.end.z, 1.4);
    this.audioSystem.play('waterEnter');
    this.fishingShow = FISHING.landSeconds + FISHING.showSeconds;
    tackle.land(FISHING.landSeconds, fish);
  },

  losePrize(type) {
    this.playerSystem.tackle.land(REEL_BACK);
    this.playerSystem.fishMotion('idle');
    this.audioSystem.play('miss');
    if (type === 'escaped') {
      this.log.add('Vlasec byl moc volný a ryba se vyvlékla.', 'warn');
      return;
    }
    this.durability.queue(ROD.item, SNAP_WEAR);
    this.log.add('Prask! Vlasec to nevydržel. Příště povol dřív.', 'warn');
  },

  takePrize(prize) {
    this.durability.queue(ROD.item);
    if (prize.flotsam) {
      const def = ITEM_TYPES[prize.item];
      this.log.add(`Na háčku visí: ${def.displayName.toLocaleLowerCase('cs')}. Taky úlovek.`, 'action');
      this.audioSystem.play('itemGrab');
      this.receiveItems([{ itemKey: prize.item, amount: prize.amount }]);
      return;
    }
    const { label, note } = FISH_SPECIES[prize.species];
    this.log.add(`${label}, ${prize.size} cm!`, 'action');
    this.audioSystem.play('itemGrab');
    this.receiveItems([{ itemKey: prize.item, amount: prize.amount }]);
    this.gainXp(Math.round(XP.base + XP.perCm * prize.size + (prize.first ? XP.first : 0)));
    if (prize.first) this.toasts.push({ caption: 'Nový úlovek', title: label, detail: note, tone: 'done' });
    else if (prize.record) this.toasts.push({ caption: 'Osobní rekord', title: `${label} · ${prize.size} cm`, tone: 'minor' });
    if (prize.rankUp) this.toasts.push({ caption: 'Rybářská praxe', title: ANGLER_RANKS[this.fishing.rank()].label, detail: 'Vlasec ti vydrží víc a na zaseknutí máš víc času.' });
    this.questEvent('catch', 'fish');
    this.refreshJournal();
  },
};
