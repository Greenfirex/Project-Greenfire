// Úkoly hráče — které úkoly má rozpracované a hotové, na kterém kroku je a co v deníku ještě neviděl.
// Kroky jdou po sobě. Zabití, výrobu a rozhovor počítá z událostí; „měj u sebe“, „navštiv“ a „přečti“ se ptá scény (stateOf), jak to zrovna je.
// U kroku s `foe` platí vyšší z počtu mrtvých úkolových tvorů a uloženého počtu, aby rozdělaný úkol ze starší hry o nic nepřišel.
// Krok s `keep` musí platit až do konce úkolu (suroviny pro postavu): když hráč věci ztratí, úkol se k němu vrátí.
// Kroky se `skippable` se přeskočí, když hráč rovnou splní některý další krok (událostí jen první bez toho označení; třeba došel k cíli jinudy, nebo už hledané věci nese).
// Pamatuje si i přečtené nálezy (read). Vrací seznam změn (start, progress, step, done); odměny, oznámení a okno deníku řeší scéna.
import { QUESTS, QUEST_KEYS, questStepNeed, questStepTarget } from '../../data/catalogs/quests.js';
import { READINGS } from '../../data/catalogs/readings.js';

export default class QuestSystem {

  constructor() {
    this.stateOf = null;
    this.quests = new Map();
    this.unseen = new Set();
    this.read = new Map();
    this.order = 0;
    this.fresh = [];
    this.unlock(this.fresh);
  }

  markRead(key) {
    if (this.read.has(key)) return false;
    this.order += 1;
    this.read.set(key, this.order);
    this.unseen.add(`read:${key}`);
    return true;
  }

  currentStep(key) {
    const quest = this.quests.get(key);
    if (!quest || quest.status !== 'active') return null;
    return QUESTS[key].steps[quest.step] || null;
  }

  progress(key) {
    const step = this.currentStep(key);
    if (!step) return 0;
    const live = this.stateOf ? this.stateOf(step, key) : null;
    const { count } = this.quests.get(key);
    if (!Number.isFinite(live)) return count;
    return step.foe ? Math.max(live, count) : live;
  }

  record(type, target, amount = 1, only = null) {
    const changes = [];
    if (!Number.isFinite(amount) || amount <= 0) return changes;
    for (const [key, quest] of this.quests) {
      if (only && key !== only) continue;
      let step = this.currentStep(key);
      if (step && (step.type !== type || questStepTarget(key, step) !== target)) step = this.skipAhead(key, type, target, changes);
      if (!step) continue;
      const need = questStepNeed(step);
      quest.count = Math.min(need, quest.count + amount);
      const count = this.progress(key);
      if (count < need) changes.push({ key, kind: 'progress', step: quest.step, count, need });
    }
    return this.settle(changes);
  }

  skipAhead(key, type, target, changes) {
    const quest = this.quests.get(key);
    const steps = QUESTS[key].steps;
    let index = quest.step;
    while (index < steps.length && steps[index].skippable) index += 1;
    const step = steps[index];
    if (index === quest.step || !step || step.type !== type || questStepTarget(key, step) !== target) return null;
    this.skipTo(key, index, changes);
    return step;
  }

  skipTo(key, index, changes) {
    const quest = this.quests.get(key);
    for (; quest.step < index; quest.step += 1) {
      quest.skipped.push(quest.step);
      changes.push({ key, kind: 'step', step: quest.step, skipped: true });
    }
    quest.count = 0;
  }

  settle(changes = []) {
    let moved = true;
    while (moved) {
      moved = false;
      for (const key of [...this.quests.keys()]) {
        if (this.advance(key, changes)) moved = true;
      }
      if (this.unlock(changes)) moved = true;
    }
    return changes;
  }

  stepBack(key, changes) {
    const quest = this.quests.get(key);
    if (!quest || quest.status !== 'active' || !this.stateOf) return false;
    const steps = QUESTS[key].steps;
    for (let index = 0; index < quest.step; index += 1) {
      const step = steps[index];
      if (!step.keep || this.stateOf(step, key) >= questStepNeed(step)) continue;
      quest.step = index;
      quest.count = 0;
      quest.skipped = quest.skipped.filter((item) => item < index);
      this.unseen.add(key);
      changes.push({ key, kind: 'back', step: index });
      return true;
    }
    return false;
  }

  skipReady(key, changes) {
    const quest = this.quests.get(key);
    if (!this.stateOf || !this.currentStep(key)) return false;
    const steps = QUESTS[key].steps;
    for (let index = quest.step + 1; index < steps.length && steps[index - 1].skippable; index += 1) {
      const live = this.stateOf(steps[index], key);
      if (!Number.isFinite(live) || live < questStepNeed(steps[index])) continue;
      this.skipTo(key, index, changes);
      return true;
    }
    return false;
  }

  advance(key, changes) {
    if (this.stepBack(key, changes)) return true;
    if (this.skipReady(key, changes)) return true;
    const step = this.currentStep(key);
    if (!step || this.progress(key) < questStepNeed(step)) return false;
    const quest = this.quests.get(key);
    changes.push({ key, kind: 'step', step: quest.step });
    quest.step += 1;
    quest.count = 0;
    this.unseen.add(key);
    if (quest.step >= QUESTS[key].steps.length) {
      quest.status = 'done';
      changes.push({ key, kind: 'done' });
    }
    return true;
  }

  unlock(changes) {
    let started = false;
    for (const key of QUEST_KEYS) {
      if (this.quests.has(key) || QUESTS[key].giver || QUESTS[key].trigger) continue;
      const after = QUESTS[key].after || [];
      if (!after.every((need) => this.isDone(need))) continue;
      this.begin(key, changes);
      started = true;
    }
    return started;
  }

  give(key) {
    const changes = [];
    if (!QUESTS[key]) return changes;
    if (this.quests.has(key)) return this.settle(changes);
    this.begin(key, changes);
    return this.settle(changes);
  }

  begin(key, changes) {
    this.order += 1;
    this.quests.set(key, { status: 'active', step: 0, count: 0, at: this.order, skipped: [] });
    this.unseen.add(key);
    changes.push({ key, kind: 'start' });
  }

  isDone(key) {
    const quest = this.quests.get(key);
    return Boolean(quest) && quest.status === 'done';
  }

  takeFresh() {
    const list = this.fresh;
    this.fresh = [];
    return list;
  }

  markSeen(notes = false) {
    for (const key of this.unseen) {
      if (key.startsWith('read:') === notes) this.unseen.delete(key);
    }
  }

  hasUnseen(notes = false) {
    for (const key of this.unseen) {
      if (key.startsWith('read:') === notes) return true;
    }
    return false;
  }

  defaultState() {
    return { quests: {}, unseen: [], read: {}, order: 0 };
  }

  serialize() {
    const quests = {};
    for (const [key, quest] of this.quests) quests[key] = { ...quest };
    return { quests, unseen: [...this.unseen], read: Object.fromEntries(this.read), order: this.order };
  }

  apply(data) {
    this.quests = new Map();
    this.unseen = new Set();
    this.read = new Map();
    this.fresh = [];
    const saved = data && data.quests && typeof data.quests === 'object' ? data.quests : {};
    let order = data && Number.isFinite(data.order) ? Math.floor(data.order) : 0;
    for (const [key, entry] of Object.entries(saved)) {
      const def = QUESTS[key];
      if (!def || !entry || typeof entry !== 'object') continue;
      const done = entry.status === 'done';
      const step = done ? def.steps.length : Math.min(Math.max(0, Math.floor(Number(entry.step) || 0)), def.steps.length - 1);
      const count = Math.max(0, Math.floor(Number(entry.count) || 0));
      const at = Number.isFinite(entry.at) ? entry.at : 0;
      order = Math.max(order, at);
      const skipped = (Array.isArray(entry.skipped) ? entry.skipped : []).filter((index) => Number.isInteger(index) && index < step);
      this.quests.set(key, { status: done ? 'done' : 'active', step, count: done ? 0 : count, at, skipped });
    }
    const read = data && data.read && typeof data.read === 'object' ? data.read : {};
    for (const [key, at] of Object.entries(read)) {
      if (!READINGS[key]) continue;
      const when = Number.isFinite(at) ? at : 0;
      order = Math.max(order, when);
      this.read.set(key, when);
    }
    this.order = order;
    for (const key of Array.isArray(data && data.unseen) ? data.unseen : []) {
      if (this.quests.has(key) || (typeof key === 'string' && this.read.has(key.replace(/^read:/, '')))) this.unseen.add(key);
    }
    this.unlock(this.fresh);
  }
}
