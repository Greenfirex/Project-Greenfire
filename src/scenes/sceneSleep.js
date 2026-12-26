// Část herní scény: spánek hráče — klik na houpací síť, výběr hodin, ulehnutí, zatmění a rychlé uplynutí času.
// Během spánku běžná hra stojí a po malých krocích ubíhá jen den, počasí, ohně, jídlo a voda, zdraví a návrat surovin i tvorů.
// Postele ostatních jsou vždy obsazené. Patří ke GameScene (sdílí její this).
import { EFFECTS, FIRST_SLEEP_EFFECT, effectSummary, sleepEffect } from '../data/catalogs/effects.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { USE_REACH, USE_REACH_HEIGHT } from '../utils/outlineStyle.js';

const REST = PLAYER_BASE.sleep;
const DEFAULT_HOURS = 8;
const BED_ARRIVE = 0.35;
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
    return { ref: null, detail: 'Obsazeno', note: true, inReach: true };
  },

  useBed(target) {
    if (target.ref) {
      this.askSleep(target.ref);
      return true;
    }
    this.audioSystem.play('denied');
    this.log.add('Tahle postel patří někomu jinému.', 'info');
    return true;
  },

  sleepRefusal() {
    const player = this.playerSystem;
    const { effects } = this.survival;
    if (this.creatureSystem.hunterNear(player.root.position, player.level || 0, REST.dangerReach)) return 'Teď neusneš, poblíž je nepřítel.';
    if (this.playerStats.poisonState()) return 'S otravou v těle neusneš.';
    if (effects.includes('starving')) return 'Hladem neusneš. Nejdřív něco sněz.';
    if (effects.includes('dehydrated')) return 'Žízní neusneš. Nejdřív se napij.';
    const busy = this.craftJob || this.meal || this.drink || this.scrollRead || this.castGesture || this.heldBolt;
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

  askSleep(hammock) {
    if (this.refuseSleep()) return;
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
      onConfirm: (hours) => {
        this.audioSystem.play('confirm');
        this.goToBed(hammock, hours);
      },
    });
  },

  goToBed(hammock, hours) {
    const bed = this.buildingSystem.hammockBed(hammock);
    if (!bed) return;
    const player = this.playerSystem;
    const stand = player.bedStand(bed);
    player.walkTo(stand.x, stand.z, () => {
      const { x, z } = player.root.position;
      if (Math.hypot(x - stand.x, z - stand.z) > BED_ARRIVE) this.log.add('K síti se odtud nedá dojít.', 'info');
      else this.fallAsleep(hours, stand);
    });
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
    this.sleep = { phase: 'lie', hours, reward: stays ? null : key, total, left: total, fade: FADE_SECONDS, spent: 0, seconds: NIGHT_SECONDS.base + NIGHT_SECONDS.perHour * hours };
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
    this.tickTrade();
    this.soakPlayer(step);
    this.survival.rest(step, REST.needsPace);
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
