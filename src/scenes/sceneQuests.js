// Část herní scény: deník úkolů — hlásí systému úkolů zabití a výrobu, otevírá zápisky ke čtení, rozdává odměny, ohlašuje novinky (na začátku kapitoly kartou kapitoly),
// bere hráči věci, které úkol chtěl nasbírat, když je v rozhovoru předá (`handOver`), plní okno deníku (záložky Úkoly, Zápisky a Bestiář, tečky novinek), hledá, kam úkol vede (značka na mapě a kompasu), a plní ukazatel pod hodinami a značky nad úkolovými tvory.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { QUESTS, questStepItems, questStepNeed } from '../data/catalogs/quests.js';
import { questFoe, questFoes } from '../data/catalogs/questFoes.js';
import { createQuestMarks } from '../effects/questMarks.js';
import { CHAPTERS } from '../data/catalogs/chapters.js';
import { ITEM_TYPES, RECIPES } from '../data/catalogs/items.js';
import { READINGS } from '../data/catalogs/readings.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { getBuilding, getMapSite } from '../data/catalogs/buildings.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { CELL_SIZE } from '../utils/gridMath.js';

const TRACKER_SECONDS = 0.25;
const TRACKER_MAX = 3;
const FOE_MARK_RANGE = 60;
const FOE_AREA_EDGE = 2;

export default {
  questWords(part) {
    return part.renamed && this.dialogues.passes(part.renamed.when) ? { ...part, ...part.renamed } : part;
  },

  questEvent(type, target, amount = 1) {
    if (!target) return;
    this.handleQuestChanges(this.quests.record(type, target, amount));
  },

  questKill(creature) {
    this.questEvent('kill', creature.kind);
    this.questEvent('kill', creature.quest);
    const foe = questFoe(creature.quest);
    if (!foe) return;
    if (foe.keepsake && foe.keepsake.tier === creature.tierKey && this.keepsakeLost(foe)) this.creatureSystem.lodge(creature, foe.keepsake.item);
    this.refreshJournal();
  },

  keepsakeLost({ quest, keepsake }) {
    return this.questStage(quest) !== 'done' && !this.dialogues.flags.has(`${quest}_keepsake`)
      && this.inventorySystem.count(keepsake.item) < 1 && !this.creatureSystem.corpseWith(keepsake.item);
  },

  recoverKeepsakes() {
    for (const foe of questFoes()) {
      if (!foe.keepsake) continue;
      if (this.inventorySystem.count(foe.keepsake.item) > 0) this.dialogues.remember(`${foe.quest}_keepsake`);
      const spot = this.keepsakeLost(foe) ? this.creatureSystem.fallenKeeperSpot(foe.quest, foe.keepsake.tier) : null;
      if (!spot) continue;
      this.bundleSystem.drop({ ...spot, y: this.terrainSystem.walkHeightAt(spot.x, spot.z, spot.level) }, foe.keepsake.item, 1);
      this.dialogues.remember(`${foe.quest}_keepsake`);
      this.refreshJournal();
    }
  },

  keepsakePlace(itemKey) {
    const at = this.creatureSystem.corpseWith(itemKey) || this.bundleSystem.bundles.find((bundle) => bundle.items[itemKey]);
    return at ? { cx: at.x / CELL_SIZE, cz: at.z / CELL_SIZE } : null;
  },

  questSlain(key) {
    const foe = questFoe(key);
    return Boolean(foe) && this.creatureSystem.fallenFoes(key) >= foe.need;
  },

  foeWanted(creature) {
    const step = creature.quest ? this.quests.currentStep(creature.quest) : null;
    if (!step) return false;
    return Boolean(step.foe || (step.keeper && questFoe(creature.quest).keepsake.tier === creature.tierKey));
  },

  wantedFoes() {
    return this.creatureSystem.creatures.filter((creature) => this.foeWanted(creature));
  },

  wantedFoeGroups() {
    const groups = new Map();
    for (const creature of this.wantedFoes()) groups.set(creature.quest, [...(groups.get(creature.quest) || []), creature]);
    return groups;
  },

  foeAreas() {
    const areas = [];
    for (const [key, foes] of this.wantedFoeGroups()) {
      const cells = foes.map((creature) => [creature.originX / CELL_SIZE, creature.originZ / CELL_SIZE]);
      const cx = cells.reduce((sum, cell) => sum + cell[0], 0) / cells.length;
      const cz = cells.reduce((sum, cell) => sum + cell[1], 0) / cells.length;
      const reach = Math.max(...cells.map(([x, z]) => Math.hypot(x - cx, z - cz))) + FOE_AREA_EDGE;
      areas.push({ cx, cz, reach, label: `${this.questWords(QUESTS[key]).title}: ${this.questWords(this.quests.currentStep(key)).text}` });
    }
    return areas;
  },

  nearestFoes(position) {
    const spots = [];
    for (const foes of this.wantedFoeGroups().values()) {
      let nearest = null;
      for (const creature of foes) {
        const dx = creature.renderX - position.x;
        const dz = creature.renderZ - position.z;
        const distance = Math.hypot(dx, dz);
        if (!nearest || distance < nearest.distance) nearest = { dx, dz, distance };
      }
      spots.push(nearest);
    }
    return spots;
  },

  updateQuestSigns(dt) {
    const root = this.playerSystem.root;
    const on = Boolean(root) && this.loaded && !this.editor.active;
    const wanted = on && !this.film ? this.wantedFoes() : [];
    if (wanted.length && !this.questMarks) this.questMarks = createQuestMarks(this.s);
    if (this.questMarks) {
      const spots = wanted.length ? this.creatureSystem.foeMarkSpots(wanted, root.position, FOE_MARK_RANGE, this.playerSystem.level || 0) : [];
      this.questMarks.update(dt, spots);
    }
    this.trackerClock = (this.trackerClock || 0) + dt;
    if (this.trackerClock < TRACKER_SECONDS) return;
    this.trackerClock = 0;
    if (on && !this.reloadingSave) this.recoverKeepsakes();
    this.refreshQuestTracker();
  },

  refreshQuestTracker() {
    this.questTracker.update(this.loaded && !this.editor.active ? this.trackerEntries() : [], this.options.questTracker);
  },

  toggleQuestTracker() {
    this.storeOptions({ ...this.options, questTracker: !this.options.questTracker });
    this.optionsPanel.values = { ...this.options };
    this.refreshQuestTracker();
  },

  trackerEntries() {
    const entries = [];
    for (const [key, state] of this.quests.quests) {
      const step = this.quests.currentStep(key);
      if (!step) continue;
      const { title, steps } = this.questWords(QUESTS[key]);
      const need = questStepNeed(step);
      const counted = need > 1;
      const returning = (step.type === 'talk' || step.keeper) && steps.slice(0, state.step).some((item) => questStepNeed(item) > 1);
      if (!counted && !returning) continue;
      entries.push({
        key,
        at: state.at,
        title,
        label: counted ? this.trackerLabel(step) : this.questWords(step).text,
        count: counted ? `${Math.min(need, this.quests.progress(key))}/${need}` : '',
      });
    }
    return entries.sort((a, b) => b.at - a.at).slice(0, TRACKER_MAX);
  },

  trackerLabel(step) {
    if (step.foe) return step.foe.name;
    if (step.label) return step.label;
    if ((step.type === 'have' || step.type === 'craft') && ITEM_TYPES[step.target]) return ITEM_TYPES[step.target].displayName;
    return step.text;
  },

  questTrigger(kind) {
    const fresh = Object.keys(QUESTS).filter((key) => QUESTS[key].trigger === kind && !this.quests.quests.has(key));
    for (const key of fresh) this.handleQuestChanges(this.quests.give(key));
    return fresh.length > 0;
  },

  reachQuestSpots(cx, cz) {
    for (const key of [...this.quests.quests.keys()]) {
      const step = this.quests.currentStep(key);
      if (!step || step.type !== 'reach' || Math.hypot(step.at[0] - cx, step.at[1] - cz) > step.reach) continue;
      this.questEvent('reach', step.target);
    }
  },

  questHit(kind) {
    for (const [key, state] of this.quests.quests) {
      if (state.status !== 'active') continue;
      const steps = QUESTS[key].steps;
      let index = state.step;
      while (steps[index] && steps[index].skippable && steps[index].type !== 'kill') index += 1;
      const step = steps[index];
      if (step && step.type === 'kill' && step.target === kind && step.helped) this.dialogues.remember(step.helped);
    }
  },

  handOver(key) {
    const quest = QUESTS[key];
    if (!quest) return;
    if (quest.feedsFire) this.feedNearFire();
    const given = [];
    for (const step of quest.steps) {
      if (step.type !== 'have') continue;
      let left = questStepNeed(step);
      for (const itemKey of questStepItems(step)) {
        const amount = Math.min(left, this.inventorySystem.count(itemKey));
        if (amount <= 0) continue;
        this.inventorySystem.remove(itemKey, amount);
        left -= amount;
        given.push(`${amount > 1 ? `${amount}× ` : ''}${ITEM_TYPES[itemKey].displayName}`);
      }
    }
    if (!given.length) return;
    this.log.add(`Předáno: ${given.join(', ')}`, 'info');
    this.refreshInventory();
  },

  hasOrWears(itemKey) {
    return this.inventorySystem.count(itemKey) > 0 || this.dialogues.wearsItem(itemKey);
  },

  takeItems(items) {
    for (const itemKey of items) {
      if (!this.hasOrWears(itemKey)) continue;
      this.log.add(`Předáno: ${ITEM_TYPES[itemKey].displayName}`, 'info');
      if (this.inventorySystem.count(itemKey) > 0) this.inventorySystem.remove(itemKey, 1);
      else this.equipmentSystem.set(this.equipmentSystem.slotOf(itemKey), null);
    }
    this.refreshEquipment();
  },

  settleQuests() {
    if (!this.loaded || this.reloadingSave) return;
    const changes = [...this.quests.takeFresh(), ...this.quests.settle()];
    if (changes.length) this.handleQuestChanges(changes);
    else if (this.journalWindow.open) this.refreshJournal();
  },

  questStepState(step, key) {
    if (step.foe) return this.creatureSystem.fallenFoes(key);
    if (step.type === 'have') {
      if (step.worn) return this.usableCount(step.target);
      const other = step.instead;
      return other && this.dialogues.passes(other.when) && this.hasOrWears(other.item) ? questStepNeed(step) : this.stepItemCount(step);
    }
    if (step.type === 'visit') return this.placeVisited(step.target) ? 1 : 0;
    if (step.type === 'read') return this.quests.read.has(step.target) ? 1 : 0;
    if (step.type === 'attune') return this.runes.knows(step.target) ? 1 : 0;
    return null;
  },

  questStage(key) {
    const state = this.quests.quests.get(key);
    if (!state) return 'new';
    if (state.status === 'done') return 'done';
    const step = this.quests.currentStep(key);
    return step && step.type === 'talk' ? 'report' : 'active';
  },

  stepItemCount(step) {
    return questStepItems(step).reduce((sum, itemKey) => sum + this.inventorySystem.count(itemKey), 0);
  },

  questCarried(key) {
    const wanted = QUESTS[key] ? QUESTS[key].steps.filter((step) => step.type === 'have') : [];
    return wanted.length > 0 && wanted.every((step) => this.stepItemCount(step) >= questStepNeed(step));
  },

  readFind(key) {
    const reading = READINGS[key];
    if (!reading) return false;
    const first = !this.quests.read.has(key);
    let extra = '';
    if (first) {
      this.quests.markRead(key);
      this.refreshJournalWindow();
      const gifts = Object.entries(reading.gives || {})
        .filter(([itemKey, amount]) => ITEM_TYPES[itemKey] && Number.isFinite(amount) && amount > 0)
        .map(([itemKey, amount]) => ({ itemKey, amount: Math.floor(amount) }));
      if (gifts.length) extra = `Našel jsi: ${gifts.map(({ itemKey, amount }) => (amount > 1 ? `${amount}× ` : '') + ITEM_TYPES[itemKey].displayName).join(', ')}.`;
      this.log.add(`Nový zápisek v deníku: ${reading.title}`, 'gain');
      this.toasts.push({ caption: 'Nový zápisek', title: reading.title, tone: 'minor' });
      if (gifts.length) this.receiveItems(gifts);
      else this.refreshInventory();
    }
    if (reading.trigger) this.questTrigger(reading.trigger);
    this.readingWindow.show({ title: reading.title, text: reading.text, extra, image: reading.image });
    if (first) this.syncHeldHatches();
    this.audioSystem.play('windowOpen');
    return true;
  },

  questPlace(step) {
    if (step.keeper) return this.keepsakePlace(step.target);
    if (step.type === 'visit') {
      const site = this.questSite(step.target);
      return site ? { cx: (site.minCx + site.maxCx) / 2, cz: (site.minCz + site.maxCz) / 2 } : null;
    }
    if (step.type === 'read' || step.place) {
      const entry = ((this.mapLayout && this.mapLayout.decorations) || []).find((item) => {
        if (step.place) return Boolean(item) && item.key === step.place;
        const def = item ? getDecoration(item.key) : null;
        return Boolean(def && def.use && def.use.reading === step.target);
      });
      return entry ? { cx: entry.cx + (entry.offsetX || 0) / CELL_SIZE, cz: entry.cz + (entry.offsetZ || 0) / CELL_SIZE } : null;
    }
    if (step.type === 'attune') {
      const spot = this.runeSpot(step.target);
      return spot ? { cx: spot.x / CELL_SIZE, cz: spot.z / CELL_SIZE } : null;
    }
    if (step.type === 'try') {
      const door = this.buildingSystem.doors.find((item) => item.bar && item.bar.quest === step.target);
      return door ? { cx: door.x / CELL_SIZE, cz: door.z / CELL_SIZE } : null;
    }
    if (step.type === 'reach') return { cx: step.at[0], cz: step.at[1] };
    if (step.type === 'talk') {
      const npc = this.creatureSystem.npcs.find((item) => item.type.npc.dialogue === step.target);
      return npc ? { cx: npc.originX / CELL_SIZE, cz: npc.originZ / CELL_SIZE } : null;
    }
    return null;
  },

  questGoal() {
    if (!this.questGoalDirty && this.questGoalLayout === this.mapLayout) return this.questGoalCache;
    this.questGoalDirty = false;
    this.questGoalLayout = this.mapLayout;
    let best = null;
    for (const [key, state] of this.quests.quests) {
      const step = this.quests.currentStep(key);
      const place = step ? this.questPlace(step) : null;
      if (!place) continue;
      const main = QUESTS[key].kind === 'main';
      if (best && ((best.main && !main) || (best.main === main && best.at > state.at))) continue;
      best = { ...place, main, at: state.at, label: `${this.questWords(QUESTS[key]).title}: ${this.questWords(step).text}` };
    }
    this.questGoalCache = best;
    return best;
  },

  questSiteList() {
    if (!this.questSites || this.questSitesLayout !== this.mapLayout) {
      this.questSitesLayout = this.mapLayout;
      this.questSites = this.mapSites().buildings;
    }
    return this.questSites;
  },

  questSite(place) {
    return this.questSiteList().find((site) => (site.group || site.key) === place) || null;
  },

  placeVisited(place) {
    return this.questSiteList().some((site) => (site.group || site.key) === place && this.exploration.discovered(site.id));
  },

  handleQuestChanges(changes) {
    if (!changes.length) return;
    const finished = new Set(changes.filter((change) => change.kind === 'step').map((change) => change.key));
    const quiet = new Set(changes.filter((change) => change.kind === 'start' || change.kind === 'done').map((change) => change.key));
    for (const change of changes) {
      const quest = this.questWords(QUESTS[change.key]);
      if (change.kind === 'start') {
        this.log.add(`Nový úkol: ${quest.title}`, 'gain');
        const chapter = this.chapterOpening(change.key);
        if (chapter) this.queueChapter(chapter);
        else this.toasts.push({ caption: this.questCaption(quest), title: quest.title, sound: 'questStart', tone: quest.kind === 'main' ? 'main' : '' });
      } else if (change.kind === 'progress' && !finished.has(change.key)) {
        this.log.add(`${quest.title}: ${this.questWords(quest.steps[change.step]).text} ${change.count}/${change.need}`, 'action');
      } else if (change.kind === 'step') {
        const step = this.questWords(quest.steps[change.step]);
        if (change.step < quest.steps.length - 1) this.log.add(`${quest.title}: splněno — ${step.text}`, 'gain');
        this.dialogues.remember(step.set);
        if (step.say && !change.skipped) this.playerSay(step.say);
        if (step.note && !change.skipped && !quiet.has(change.key)) this.toasts.push({ caption: 'Nový zápis v deníku', title: quest.title, tone: 'minor' });
      } else if (change.kind === 'back') {
        this.log.add(`${quest.title}: zase ti něco chybí — ${this.questWords(quest.steps[change.step]).text}`, 'warn');
      } else if (change.kind === 'done') {
        const reward = this.questRewardText(quest);
        this.log.add(`Úkol splněn: ${quest.title}${reward ? ` (${reward})` : ''}`, 'gain');
        this.toasts.push({ caption: 'Úkol splněn', title: quest.title, detail: reward, sound: 'questComplete', tone: 'done' });
        this.grantQuestReward(quest);
      }
    }
    this.refreshJournal();
  },

  questCaption(quest) {
    if (quest.kind !== 'main') return 'Nový úkol';
    return this.chapterLabel(quest) || 'Hlavní příběh';
  },

  chapterLabel(quest) {
    return CHAPTERS[quest.chapter] ? CHAPTERS[quest.chapter].label : '';
  },

  chapterOpening(key) {
    const chapter = QUESTS[key].chapter;
    if (!CHAPTERS[chapter] || !CHAPTERS[chapter].image) return null;
    for (const other of this.quests.quests.keys()) {
      if (other !== key && QUESTS[other].chapter === chapter) return null;
    }
    return chapter;
  },

  queueChapter(key) {
    if (!this.introHoldsChapter(key)) this.chapterWaiting = key;
  },

  openWaitingChapter() {
    if (!this.chapterWaiting || this.talk || this.dying || this.editor.active) return false;
    const key = this.chapterWaiting;
    this.chapterWaiting = null;
    this.showChapter(key);
    return true;
  },

  showChapter(key) {
    this.toasts.hold();
    this.simSystem.setHalted(true);
    this.playerSystem.releaseKeys();
    this.audioSystem.hushMusic(true);
    this.audioSystem.play('chapterStart');
    this.chapterCard.show(CHAPTERS[key], () => this.closeChapter(), !this.intro);
  },

  closeChapter() {
    this.simSystem.setHalted(this.paused || this.dying);
    this.audioSystem.hushMusic(false);
    this.introCardClosed();
    this.toasts.release();
  },

  questRewardItems(quest) {
    return Object.entries((quest.reward && quest.reward.items) || {})
      .filter(([itemKey, amount]) => ITEM_TYPES[itemKey] && Number.isFinite(amount) && amount > 0)
      .map(([itemKey, amount]) => ({ itemKey, amount: Math.floor(amount) }));
  },

  questRewardText(quest) {
    const xp = quest.reward && Number.isFinite(quest.reward.xp) ? quest.reward.xp : 0;
    const parts = xp > 0 ? [`+${xp} zkušeností`] : [];
    for (const { itemKey, amount } of this.questRewardItems(quest)) parts.push(`${amount}× ${ITEM_TYPES[itemKey].displayName}`);
    for (const key of this.questRewardRecipes(quest)) parts.push(`recept ${ITEM_TYPES[key].displayName}`);
    return parts.join(', ');
  },

  questRewardRecipes(quest) {
    return ((quest.reward && quest.reward.recipes) || []).filter((key) => RECIPES[key] && ITEM_TYPES[key]);
  },

  grantQuestReward(quest) {
    const items = this.questRewardItems(quest);
    if (items.length) this.receiveItems(items);
    if (quest.reward && Number.isFinite(quest.reward.xp)) this.gainXp(quest.reward.xp);
    this.learnRecipes(this.questRewardRecipes(quest));
  },

  learnRecipes(keys) {
    const learned = keys.filter((key) => this.recipeBook.learn(key));
    if (!learned.length) return;
    const names = learned.map((key) => ITEM_TYPES[key].displayName).join(', ');
    this.log.add(`${learned.length === 1 ? 'Nový recept' : 'Nové recepty'}: ${names}`, 'gain');
    this.toasts.push({ caption: learned.length === 1 ? 'Nový recept' : 'Nové recepty', title: names });
    this.audioSystem.play('recipeLearn');
    this.refreshCrafting();
    this.refreshJournal();
  },

  questStepTip(step) {
    return (step.advice && this.dialogues.passes(step.advice.when) ? step.advice.text : step.tip) || '';
  },

  questEntries() {
    const entries = [];
    for (const [key, state] of this.quests.quests) {
      const quest = this.questWords(QUESTS[key]);
      const done = state.status === 'done';
      let progress = null;
      const steps = quest.steps.slice(0, done ? quest.steps.length : state.step + 1).map((part, index) => {
        const step = this.questWords(part);
        const current = !done && index === state.step;
        const need = questStepNeed(step);
        const have = current ? Math.min(need, this.quests.progress(key)) : need;
        if (current && need > 1) progress = have / need;
        return {
          text: step.text,
          done: !current,
          count: need > 1 ? `${have}/${need}` : '',
          note: !current && step.note && !state.skipped.includes(index) ? step.note : '',
          tip: current ? this.questStepTip(step) : '',
        };
      });
      const currentStep = done ? null : quest.steps[state.step];
      const xp = quest.reward && Number.isFinite(quest.reward.xp) ? quest.reward.xp : 0;
      entries.push({
        key,
        main: quest.kind === 'main',
        chapter: this.chapterLabel(quest),
        title: quest.title,
        text: quest.text,
        done,
        fresh: this.quests.unseen.has(key),
        steps,
        progress,
        goal: currentStep ? this.questGoalPicture(currentStep) : null,
        reward: {
          xp,
          items: [
            ...this.questRewardItems(quest).map(({ itemKey, amount }) => ({ key: itemKey, amount, name: ITEM_TYPES[itemKey].displayName })),
            ...this.questRewardRecipes(quest).map((key) => ({ key, amount: 1, name: `Recept: ${ITEM_TYPES[key].displayName}` })),
          ],
        },
        at: state.at,
      });
    }
    return entries.sort((a, b) => Number(b.main) - Number(a.main) || b.at - a.at);
  },

  noteEntries() {
    const entries = [];
    for (const [key, at] of this.quests.read) {
      const reading = READINGS[key];
      if (!reading) continue;
      entries.push({
        key: `read:${key}`,
        title: reading.title,
        text: reading.text,
        image: reading.image,
        fresh: this.quests.unseen.has(`read:${key}`),
        at,
      });
    }
    return entries.sort((a, b) => b.at - a.at);
  },

  questGoalPicture(step) {
    if ((step.type === 'have' || step.type === 'craft') && ITEM_TYPES[step.target]) return { item: step.target };
    if (step.type === 'kill') return { src: `${ASSET_DIRS.bestiary}${step.target}.png`, portrait: true, icon: 'kill' };
    if (step.type === 'visit') {
      const place = getMapSite(step.target) || getBuilding(step.target);
      if (place && place.mapIcon) return { src: `${ASSET_DIRS.mapArt}${place.mapIcon}`, icon: 'visit' };
    }
    if (step.type === 'catch') return { item: 'raw_fish' };
    if (step.type === 'shoot') return { item: 'arrow' };
    if (step.type === 'reach' || step.type === 'try' || step.type === 'attune') return { icon: 'visit' };
    return { icon: step.type };
  },

  refreshJournal() {
    this.questGoalDirty = true;
    this.mapFogVersion = -1;
    this.refreshJournalWindow();
    this.refreshStoryTest();
  },

  refreshJournalWindow() {
    const { open, tab } = this.journalWindow;
    if (open && tab === 'bestiary') this.journalWindow.updateBestiary(this.bestiaryEntries());
    else if (open && tab === 'catches') this.journalWindow.updateCatches(this.catchEntries());
    else if (open && tab === 'notes') {
      this.journalWindow.updateNotes(this.noteEntries());
      this.quests.markSeen(true);
    } else if (open) {
      this.journalWindow.update(this.questEntries());
      this.quests.markSeen(false);
    }
    const news = { quests: this.quests.hasUnseen(false), notes: this.quests.hasUnseen(true), bestiary: this.bestiary.hasFresh() };
    this.journalWindow.setNews(news);
    this.journalButton.setBadge(news.quests || news.notes);
    this.bestiaryButton.setBadge(news.bestiary);
    this.journalButton.setActive(open && tab !== 'bestiary');
    this.bestiaryButton.setActive(open && tab === 'bestiary');
  },

  toggleJournalWindow(tab = 'quests') {
    if (this.journalWindow.open && this.journalWindow.tab === tab) {
      this.journalWindow.close();
      return;
    }
    if (this.journalWindow.open) {
      this.journalWindow.setTab(tab);
      return;
    }
    this.journalWindow.show(tab);
    this.refreshJournal();
    this.audioSystem.play('windowOpen');
  },
};
