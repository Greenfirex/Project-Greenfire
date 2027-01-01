// Část herní scény: spánek hráče — klik na houpací síť nebo volnou postel, výběr hodin, ulehnutí, zatmění a rychlé uplynutí času.
// Během spánku běžná hra stojí a po malých krocích ubíhá jen den, počasí, ohně, jídlo a voda, zdraví a návrat surovin i tvorů.
// Postel, u které bydlí nějaká postava, je její a hráč ji jen okomentuje. Patří ke GameScene (sdílí její this).
import { EFFECTS, FIRST_SLEEP_EFFECT, effectSummary, sleepEffect } from '../data/catalogs/effects.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { BED_REMARKS } from '../data/catalogs/remarks.js';
import { PLAYER_BODY } from '../systems/player/playerSystem.js';
import { USE_REACH, USE_REACH_HEIGHT } from '../utils/outlineStyle.js';

const REST = PLAYER_BASE.sleep;
const DEFAULT_HOURS = 8;
const BED_REACH = 0.35;
const BED_ARRIVE = 0.45;
const NO_WAY = 'K posteli se odtud nedá dojít.';
const PATH_STEP = 0.3;
const PATH_REACH = 4.5;
const PATH_SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, -1], [-1, 1]];
const FADE_FROM = 0.72;
const FADE_SECONDS = 0.9;
const NIGHT_SECONDS = { base: 4, perHour: 0.35 };
const NIGHT_EASE = 0.6;

const hoursText = (hours) => `${hours} ${hours === 1 ? 'hodinu' : hours < 5 ? 'hodiny' : 'hodin'}`;

const eased = (share) => share - (NIGHT_EASE * Math.sin(share * Math.PI * 2)) / (Math.PI * 2);

export default {
  bedOf(mesh) {
    for (let node = mesh; node; node = node.parent) {
      if (this.bedPieces.has(node)) return node;
    }
    return null;
  },

  bedNear(node, piece) {
    const player = this.playerSystem;
    if (node.isDisposed() || piece.level !== (player.level || 0)) return false;
    const at = node.getAbsolutePosition();
    const from = player.root.position;
    return Math.hypot(at.x - from.x, at.z - from.z) <= USE_REACH && Math.abs(at.y - from.y) <= USE_REACH_HEIGHT
      && !this.creatureSystem.crossesWall(from.x, from.z, at.x, at.z, piece.level, from.y);
  },

  sleepTarget() {
    const player = this.playerSystem;
    if (!player.root || this.editor.active) return null;
    const hammock = (player.level || 0) === 0 ? this.buildingSystem.hammockNear(player.root.position, USE_REACH) : null;
    const beds = new Set();
    for (const [node, piece] of this.bedPieces) if (this.bedNear(node, piece)) beds.add(node);
    if (!hammock && !beds.size) return null;
    const mine = (mesh) => Boolean(hammock) && mesh === hammock.mesh;
    const hit = this.s.pick(this.s.pointerX, this.s.pointerY, (mesh) => mesh.isEnabled() && mesh.isVisible && (mine(mesh) || beds.has(this.bedOf(mesh))));
    if (!hit || !hit.hit) return null;
    if (mine(hit.pickedMesh)) return { ref: hammock, detail: 'Lehnout si', inReach: true };
    const node = this.bedOf(hit.pickedMesh);
    const bed = { node, piece: this.bedPieces.get(node) };
    const refusal = this.bedRefusal(bed);
    if (!refusal) return { ref: null, bed, detail: 'Lehnout si', inReach: true };
    return { ref: null, refusal, detail: refusal === 'spoiled' ? 'Plesnivý slamník' : 'Obsazeno', note: true, inReach: true };
  },

  bedRefusal({ node, piece }) {
    if (piece.bedding.spoiled) return 'spoiled';
    const { key } = this.bedSpot(node, piece);
    if (this.creatureSystem.spotTaken(key)) return 'full';
    const owner = piece.level === 0 ? this.creatureSystem.bedOwners(this.furnitureBeds()).get(key) : null;
    if (!owner) return null;
    const talk = owner.type.npc?.dialogue;
    return BED_REMARKS[talk] && this.dialogues.knowsName(talk) ? talk : 'unknown';
  },

  useBed(target) {
    if (target.ref) this.askSleep(this.hammockSpot(target.ref));
    else if (target.bed) this.askSleep(this.furnitureSpot(target.bed));
    else this.sayAboutBed(target.refusal);
    return true;
  },

  sayAboutBed(refusal) {
    const lines = BED_REMARKS[refusal].filter((text) => text !== this.lastBedRemark);
    this.lastBedRemark = lines[Math.floor(Math.random() * lines.length)];
    this.audioSystem.play('denied');
    this.playerSay(this.lastBedRemark);
  },

  sleepRefusal() {
    const player = this.playerSystem;
    const { effects } = this.survival;
    if (this.creatureSystem.hunterNear(player.root.position, player.level || 0, REST.dangerReach)) return 'Teď neusneš, poblíž je nepřítel.';
    if (this.playerStats.ailmentState('poison')) return 'S otravou v těle neusneš.';
    if (this.playerStats.ailmentState('bleed')) return 'S krvácející ránou neusneš.';
    if (effects.includes('starving')) return 'Hladem neusneš. Nejdřív něco sněz.';
    if (effects.includes('dehydrated')) return 'Žízní neusneš. Nejdřív se napij.';
    const busy = this.craftJob || this.meal || this.drink || this.scrollRead || this.castGesture || this.heldBolt || this.runeCast;
    if (busy || player.autoWalk || !player.canSit()) return 'Nejdřív dokonči, co děláš.';
    return null;
  },

  refuseSleep() {
    const reason = this.sleepRefusal();
    if (!reason) return false;
    this.audioSystem.play('denied');
    this.log.add(reason, 'info');
    return true;
  },

  hourSeconds() {
    return this.dayNightSystem.config.dayLengthSeconds / 24;
  },

  hoursToDawn() {
    const left = (this.dayNightSystem.config.dawnTime - this.dayNightSystem.getTime() + 1) % 1;
    return Math.max(1, Math.ceil(left * 24));
  },

  sleepDay() {
    const { dawnTime, duskTime } = this.dayNightSystem.config;
    return { dawn: dawnTime, dusk: duskTime };
  },

  sleepPreview(hours) {
    const { hunger, thirst, max } = this.survival;
    const { health, maxHealth } = this.playerStats;
    const after = this.survival.needsAfter(hours * this.hourSeconds(), REST.needsPace);
    return [
      { kind: 'health', label: 'Zdraví', from: health, to: Math.min(maxHealth, health + (maxHealth * hours) / REST.fullHealHours), max: maxHealth },
      { kind: 'hunger', label: 'Jídlo', from: hunger, to: after.hunger, max },
      { kind: 'thirst', label: 'Voda', from: thirst, to: after.thirst, max },
    ];
  },

  sleepReward(hours) {
    const key = sleepEffect(hours);
    const kept = this.survival.mealStates().find((state) => EFFECTS[state.key].sleepHours);
    const left = kept ? kept.left - hours * this.hourSeconds() : 0;
    const stays = left > 0 && (!key || EFFECTS[kept.key].sleepHours > EFFECTS[key].sleepHours);
    return stays ? { key: kept.key, seconds: left, stays } : { key, seconds: key ? EFFECTS[key].seconds : 0, stays };
  },

  sleepRewardText(hours) {
    const { key, seconds } = this.sleepReward(hours);
    if (key) return { key, label: `${EFFECTS[key].label} na ${Math.max(1, Math.round(seconds / 60))} min`, text: effectSummary(key) };
    const first = EFFECTS[FIRST_SLEEP_EFFECT];
    return { key: null, label: 'Bez bonusu', text: `Od ${first.sleepHours} hodin spánku budeš ${first.label}.` };
  },

  sleepTiredText(hours) {
    if (!this.survival.tiredKey()) return '';
    const left = this.survival.tiredKey(this.survival.awakeAfterSleep(hours));
    return left ? `Po probuzení budeš pořád ${EFFECTS[left].label.toLowerCase()}.` : 'Únavy se zbavíš.';
  },

  askSleep(bed) {
    if (!bed || this.refuseSleep()) return;
    if (!this.wayToBed(bed)) {
      this.audioSystem.play('denied');
      this.log.add(NO_WAY, 'info');
      return;
    }
    this.sleepScreen.mount();
    this.closeOpenWindows();
    this.playerSystem.releaseKeys();
    this.sleepWindow.ask({
      day: this.sleepDay(),
      now: this.dayNightSystem.getTime(),
      hours: DEFAULT_HOURS,
      maxHours: REST.maxHours,
      dawnHours: this.hoursToDawn(),
      preview: (hours) => this.sleepPreview(hours),
      reward: (hours) => this.sleepRewardText(hours),
      tired: (hours) => this.sleepTiredText(hours),
      onConfirm: (hours) => {
        this.audioSystem.play('confirm');
        this.goToBed(bed, hours);
      },
    });
  },

  hammockSpot(hammock) {
    const bed = this.buildingSystem.hammockBed(hammock);
    return bed && this.playerSystem.hammockStand(bed);
  },

  furnitureSpot({ node, piece }) {
    return node.isDisposed() ? null : this.playerSystem.furnitureStand(this.bedSpot(node, piece));
  },

  wayToBed(stand) {
    const player = this.playerSystem;
    const { x: startX, y: feetY, z: startZ } = player.root.position;
    const { level } = player;
    const free = (from, to) => player.bodyFree(to.x, to.z, level, { x: from.x, z: from.z, level, feetY }, PLAYER_BODY);
    const clear = (from, to) => {
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / (PATH_STEP / 2));
      let last = from;
      for (let index = 1; index <= steps; index += 1) {
        const next = { x: from.x + ((to.x - from.x) * index) / steps, z: from.z + ((to.z - from.z) * index) / steps };
        if (!free(last, next)) return false;
        last = next;
      }
      return true;
    };
    const left = (point) => Math.hypot(stand.x - point.x, stand.z - point.z);
    const open = [{ i: 0, j: 0, x: startX, z: startZ, cost: 0, from: null }];
    const best = new Map([['0,0', 0]]);
    while (open.length) {
      const at = open.reduce((first, second) => (second.cost + left(second) < first.cost + left(first) ? second : first));
      open.splice(open.indexOf(at), 1);
      if (left(at) <= BED_REACH) {
        const way = [];
        for (let point = at; point.from; point = point.from) way.unshift(point);
        const path = [];
        let here = { x: startX, z: startZ };
        way.forEach((point, index) => {
          if (index < way.length - 1 && clear(here, way[index + 1])) return;
          path.push({ x: point.x, z: point.z });
          here = point;
        });
        return path;
      }
      for (const [di, dj] of PATH_SIDES) {
        const next = { i: at.i + di, j: at.j + dj, cost: at.cost + PATH_STEP * Math.hypot(di, dj), from: at };
        next.x = startX + next.i * PATH_STEP;
        next.z = startZ + next.j * PATH_STEP;
        const key = `${next.i},${next.j}`;
        if (Math.hypot(next.x - startX, next.z - startZ) > PATH_REACH || next.cost >= (best.get(key) ?? Infinity) || !clear(at, next)) continue;
        best.set(key, next.cost);
        open.push(next);
      }
    }
    return null;
  },

  goToBed(stand, hours) {
    const player = this.playerSystem;
    const path = this.wayToBed(stand);
    const arrive = () => {
      const { x, z } = player.root.position;
      if (!path || Math.hypot(x - stand.x, z - stand.z) > BED_ARRIVE) this.log.add(NO_WAY, 'info');
      else if (stand.key && this.creatureSystem.spotTaken(stand.key)) this.sayAboutBed('full');
      else this.fallAsleep(hours, stand);
    };
    const follow = () => {
      const next = path?.shift();
      if (next) player.walkTo(next.x, next.z, follow, true);
      else arrive();
    };
    follow();
  },

  fallAsleep(hours, stand) {
    if (this.sleep || this.refuseSleep()) return;
    const total = hours * this.hourSeconds();
    const { key, stays } = this.sleepReward(hours);
    this.closeOpenWindows();
    this.playerSystem.releaseKeys();
    this.sheathWeapon('instant');
    this.heldItemSystem.set(null);
    this.setHoverHint(null);
    this.playerSystem.lieInBed(stand);
    this.sleep = { phase: 'lie', key: stand.key || null, hours, reward: stays ? null : key, total, left: total, fade: FADE_SECONDS, spent: 0, seconds: NIGHT_SECONDS.base + NIGHT_SECONDS.perHour * hours };
    this.simSystem.setHalted(true);
    this.audioSystem.hushMusic(true);
  },

  updateSleep(dt) {
    const { sleep } = this;
    if (!sleep) return;
    if (sleep.phase === 'lie') {
      if (this.playerSystem.bedShare() < FADE_FROM) return;
      sleep.phase = 'fade';
      this.sleepScreen.show(this.sleepDay(), this.dayNightSystem.getTime());
    } else if (sleep.phase === 'fade') {
      sleep.fade -= dt;
      if (sleep.fade <= 0) sleep.phase = 'night';
    } else if (sleep.phase === 'night') {
      sleep.spent = Math.min(sleep.seconds, sleep.spent + dt);
      const left = sleep.spent < sleep.seconds ? sleep.total * (1 - eased(sleep.spent / sleep.seconds)) : 0;
      const step = sleep.left - left;
      sleep.left = left;
      this.passSleepTime(step);
      this.refreshClock();
      this.sleepScreen.setTime(this.dayNightSystem.getTime());
      if (sleep.left <= 0) this.riseFromSleep();
    } else if (!this.playerSystem.bed) this.wakeFromSleep();
  },

  passSleepTime(step) {
    this.simSystem.skip(step);
    this.dayNightSystem.update(step);
    this.updateWeather(step);
    this.campfireSystem.burn(step, this.weatherSystem.mix().rain);
    this.updateHarvestRespawns();
    this.creatureSystem.passTime(step, this.simSystem.time);
    this.tickNewDay();
    this.soakPlayer(step);
    this.survival.rest(step, REST.needsPace);
    this.survival.sleepOff(step / this.hourSeconds());
    this.playerStats.rest(step, REST.fullHealHours * this.hourSeconds());
  },

  riseFromSleep() {
    this.sleep.phase = 'rise';
    this.playerSystem.riseFromBed();
    this.sleepScreen.hide();
    this.audioSystem.hushMusic(false);
    this.audioSystem.play('wakeUp');
  },

  wakeFromSleep() {
    const { hours, reward } = this.sleep;
    this.endSleep();
    this.log.add(`Spal jsi ${hoursText(hours)}.`, 'action');
    if (reward && this.survival.giveMeal(reward)) this.log.add(`${EFFECTS[reward].label}: ${effectSummary(reward)}`, 'gain');
    if (this.canAutosave()) this.autosave();
  },

  endSleep() {
    if (!this.sleep) return;
    this.sleep = null;
    this.sleepScreen.hide();
    this.audioSystem.hushMusic(false);
    this.simSystem.setHalted(this.paused || this.dying);
  },
};
