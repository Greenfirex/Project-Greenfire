// Část herní scény: rybaření hráče — klik k hejnu nahodí prut, který má hráč v ruce, klik při záběru rybu zasekne. Zdolává se držením tlačítka a vedením myši proti rybě.
// Hejno, ke kterému jde dohodit, prozradí kruhy na hladině. Nápovědu dole vidí jen ten, kdo chytil málo ryb.
// Pravidla a náhodu drží FishingSystem, postavu a prut PlayerSystem; tady se potkají s vodou, hejny, batohem, úkoly a zvuky.
// Pohyb, zásah, Esc nebo schovaný prut rybaření ukončí. Patří ke GameScene (sdílí její this).
import { ROD, ROD_MOTIONS, FISHING, FISH_SPECIES, ANGLER_RANKS, RANK_EASE, FIGHT, LEARNING_FISH } from '../data/catalogs/fishing.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { getFishType } from '../data/catalogs/fish.js';
import { randomIn } from '../utils/rng.js';
import { cellToWorldCoords, worldToCellCoords } from '../utils/gridMath.js';

const FAR_SHOWN = 14;
const EDGE_OF_DAY = 0.055;
const GIANT_LAKE = { cx: -41, cz: 58 };
const GIANT_QUEST = 'deckhand_giant';
const FIGHT_CLOSEST = 0.2;
const FIGHT_SHALLOWS = 0.25;
const LEAD_PIXELS = 130;
const FIGHT_CLOSENESS = 0.86;
const WAKE_SECONDS = 0.16;
const SIGN_RANGE = 14;
const SIGN_SECONDS = [0.12, 0.35];
const SIGN_SPREAD = 1.4;
const SIGN_SPLASH = [0.35, 0.7];
const SIGN_LEAP = 0.08;
const FLOAT_HEIGHT = 2.1;
const SNAP_WEAR = 6;
const XP = { base: 4, perCm: 0.12, first: 15 };
const REEL_BACK = 0.7;
const WATER_NAMES = { lake: 'jezero', river: 'řeka', sea: 'moře' };
const TIME_NAMES = { night: 'v noci', rain: 'za deště', edge: 'nejvíc za svítání a soumraku', dim: 'za šera, v noci nebo za deště, jen na návnadu' };
const HINT = {
  good: 'Tady je hejno. Klikni a <b>nahoď</b>',
  empty: 'Tady nic nebere. Kruhy na hladině prozradí <b>hejno</b>',
  far: 'Tam nedohodíš. Přejdi blíž',
  jump: '<b>Skáče!</b> Povol, dokud je nad vodou',
  tight: '<b>Povol!</b> Vlasec to nevydrží',
  slack: '<b>Přitáhni!</b> Volný vlasec rybu pustí',
  lead: 'Drž levé tlačítko a jeď myší <b>po směru šipek</b>, rybu to unaví',
  tired: 'Je unavená, <b>přitahuj!</b>',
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

  fishingLearned() {
    return this.fishing.total() >= LEARNING_FISH;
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
    const [closest] = this.fishSystem.schoolsNear(point.x, point.z, FISHING.schoolRange);
    const spot = away > far ? 'far' : closest ? 'good' : 'empty';
    return { ...point, away, spot, detail: this.fishingLearned() ? '' : 'Nahodit prut', inReach: spot === 'good' };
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
    const [near] = this.fishSystem.schoolsNear(x, z, FISHING.schoolRange);
    this.fishingSchool = near ? near.school : null;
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
    if (target) {
      this.audioSystem.play('denied');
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
    this.cameraSystem.setCloseness(1);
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
    this.showSchools(dt);
    if (this.fishing.phase && (!this.playerSystem.fishing() || !this.rodInHand() || this.dying || this.editor.active)) this.endFishing();
    const { phase } = this.fishing;
    if (!phase) {
      this.showFishing();
      return;
    }
    this.throwFishingLine(dt);
    this.fishingShow = Math.max(0, (this.fishingShow || 0) - dt);
    if (phase === 'rest' && this.fishingShow === 0) this.playerSystem.tackle.releaseFish();
    this.fishing.tick(dt, this.inputSystem.leftDown, phase === 'fight' ? this.fishingLead() : 0);
    if (this.fishing.phase === 'fight') this.moveHookedFish(dt);
    this.cameraSystem.setCloseness(['fight', 'land'].includes(this.fishing.phase) ? FIGHT_CLOSENESS : 1);
    this.showFishing();
  },

  showSchools(dt) {
    const { root } = this.playerSystem;
    if (!root || !this.fishingReady() || this.fishing.phase === 'fight' || this.playerSystem.level !== 0) return;
    this.schoolSign = (this.schoolSign || 0) - dt;
    if (this.schoolSign > 0) return;
    this.schoolSign = randomIn(SIGN_SECONDS);
    const near = this.fishSystem.schoolsNear(root.position.x, root.position.z, SIGN_RANGE);
    if (!near.length) return;
    const { school } = near[Math.floor(Math.random() * near.length)];
    const angle = Math.random() * Math.PI * 2;
    const out = Math.sqrt(Math.random()) * SIGN_SPREAD;
    this.waterSystem.splash(school.centerX + Math.cos(angle) * out, school.centerZ + Math.sin(angle) * out, Math.random() < SIGN_LEAP ? 1.1 : randomIn(SIGN_SPLASH));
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

  fishingSides() {
    const { x, z } = this.playerSystem.root.position;
    const { fishingSpot: spot } = this;
    const away = Math.hypot(spot.x - x, spot.z - z) || 1;
    return { x: (spot.z - z) / away, z: -(spot.x - x) / away };
  },

  hookedOnScreen() {
    const { end } = this.playerSystem.tackle;
    const side = this.fishingSides();
    const at = this.screenPointOf(end.x, end.y, end.z);
    const beside = this.screenPointOf(end.x + side.x, end.y, end.z + side.z);
    if (!at || !beside) return null;
    const length = Math.hypot(beside.x - at.x, beside.y - at.y) || 1;
    return { ...at, sideX: (beside.x - at.x) / length, sideY: (beside.y - at.y) / length };
  },

  fishingLead() {
    const at = this.hookedOnScreen();
    if (!at) return 0;
    const lead = ((this.s.pointerX - at.x) * at.sideX + (this.s.pointerY - at.y) * at.sideY) / LEAD_PIXELS;
    return Math.max(-1, Math.min(1, lead));
  },

  moveHookedFish(dt) {
    const { far, tension, side, pull, jump, prize } = this.fishing;
    const { x, z } = this.playerSystem.root.position;
    const { fishingSpot: spot } = this;
    const sides = this.fishingSides();
    const share = FIGHT_CLOSEST + (1 - FIGHT_CLOSEST) * far;
    const reach = side * FIGHT.sideReach * (0.45 + 0.55 * Math.min(1, far));
    const at = { x: x + (spot.x - x) * share + sides.x * reach, z: z + (spot.z - z) * share + sides.z * reach };
    if (this.waterDepthAt(at.x, at.z) > FIGHT_SHALLOWS) this.fishAt = at;
    else this.fishing.turnBack();
    if (!this.fishAt) this.fishAt = { ...spot };
    const { tackle } = this.playerSystem;
    tackle.fight(this.fishAt, Math.min(1, tension * 0.8 + (pull ? 0.2 * prize.power : 0)), tension, jump > 0 ? 1 - jump / FIGHT.jumpSeconds : 0);
    this.playerSystem.craftPose.toward = this.fishAt;
    this.playerSystem.fishMotion(this.inputSystem.leftDown ? 'reel' : 'fight');
    this.fishingWake = (this.fishingWake || 0) - dt;
    if (this.fishingWake > 0 || jump > 0) return;
    this.fishingWake = pull ? WAKE_SECONDS : WAKE_SECONDS * 4;
    this.waterSystem.splash(tackle.end.x, tackle.end.z, 0.3 + 0.4 * prize.power);
  },

  aimedWater() {
    const { phase } = this.fishing;
    if (!this.loaded || this.paused || this.editor.active || this.dying || (phase && phase !== 'rest') || !this.fishingReady()) return null;
    if (this.pointerAction && this.pointerAction.id !== 'fish') return null;
    return this.inputSystem.pointerInside() ? this.fishingTarget(this.inputSystem.cellAtPointer()) : null;
  },

  showFishing() {
    const { phase } = this.fishing;
    const target = this.aimedWater();
    const spot = this.fishingSpot;
    const at = phase === 'fight' ? this.hookedOnScreen() : null;
    this.fishingPanel.update({
      aim: target ? { x: this.s.pointerX, y: this.s.pointerY, spot: target.spot } : null,
      bite: phase === 'bite' ? this.screenPointOf(spot.x, this.waterSystem.levelAt(spot.x, spot.z), spot.z) : null,
      fight: at ? this.fightMarks(at) : null,
      hint: this.fishingLearned() ? null : at ? this.fightHint() : target ? HINT[target.spot] : null,
    });
  },

  fightMarks(at) {
    const { tension, stamina, pull, led, jump, warning } = this.fishing;
    const calm = pull !== 0 && jump <= 0 && warning <= 0;
    return { x: at.x, y: at.y, tension, stamina, led: led > 0.3, arrows: calm ? Math.atan2(-pull * at.sideY, -pull * at.sideX) : null };
  },

  fightHint() {
    const { tension, stamina, slack, pull, led, jump, warning } = this.fishing;
    if (jump > 0 || warning > 0) return HINT.jump;
    if (tension > 0.78) return HINT.tight;
    if (slack > 0.7) return HINT.slack;
    if (pull && led < 0.3) return HINT.lead;
    return stamina < 0.25 ? HINT.tired : null;
  },

  onFishingEvent(type, { prize } = {}) {
    const player = this.playerSystem;
    const { tackle } = player;
    if (type === 'nibble') {
      const { prize: { power = 0 } } = this.fishing;
      tackle.nibble(0.6 + power);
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
      if (!prize.flotsam) tackle.hookFish(this.hookedModel(prize));
    } else if (type === 'turned') this.waterSystem.splash(tackle.end.x, tackle.end.z, 0.9);
    else if (type === 'jumped' || type === 'fellBack') {
      this.waterSystem.splash(tackle.end.x, tackle.end.z, 1.5);
      this.audioSystem.play('stepWater');
    } else if (type === 'landing') this.landPrize(prize);
    else if (type === 'caught') this.takePrize(prize);
    else if (type === 'snapped' || type === 'escaped') this.losePrize(type);
  },

  hookedModel(prize) {
    return { kind: prize.kind, length: Math.max(prize.size / 100, getFishType(prize.kind).length * 0.6) };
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
    this.playerSystem.fishMotion('catch');
    this.waterSystem.splash(tackle.end.x, tackle.end.z, 1.4);
    this.audioSystem.play('waterEnter');
    this.fishingShow = FISHING.landSeconds + FISHING.showSeconds;
    tackle.land(FISHING.landSeconds);
  },

  floatFishText(text, kind) {
    const { x, y, z } = this.playerSystem.root.position;
    this.spawnFloatingText(text, x, y + FLOAT_HEIGHT, z, kind);
  },

  losePrize(type) {
    this.playerSystem.tackle.releaseFish();
    this.playerSystem.tackle.land(REEL_BACK);
    this.playerSystem.fishMotion('idle');
    this.audioSystem.play('miss');
    this.floatFishText(type === 'escaped' ? 'Vyvlékla se' : 'Vlasec praskl', 'hurt');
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
    const image = `${ASSET_DIRS.fishIcons}${prize.kind}.png`;
    if (prize.first) this.toasts.push({ caption: 'Nový úlovek', title: label, detail: `${prize.size} cm · ${note}`, tone: 'done', image });
    else if (prize.record) this.toasts.push({ caption: 'Osobní rekord', title: label, detail: `${prize.size} cm · dřív ${prize.before} cm`, tone: 'minor', image });
    else this.floatFishText(`${label} · ${prize.size} cm`, 'catch');
    if (this.fishingSchool && this.fishSystem.takeFrom(this.fishingSchool, FISHING.schoolCatches, FISHING.schoolRest)) {
      this.log.add('Hejno se rozplašilo. Za chvíli se vrátí, zatím to zkus jinde.', 'info');
    }
    if (prize.rankUp) this.toasts.push({ caption: 'Rybářská praxe', title: ANGLER_RANKS[this.fishing.rank()].label, detail: 'Vlasec ti vydrží víc a na zaseknutí máš víc času.' });
    this.questEvent('catch', 'fish');
    this.refreshJournal();
  },
};
