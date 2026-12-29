// Rozhovory s postavami — co si postavy pamatují, který uzel rozhovoru právě běží a kam vede vybraná odpověď.
// O okně ani úkolech nic neví: scéna mu řekne, který rozhovor začíná, dostane hotový pohled k zobrazení
// a přes questStage / questAt (cíl právě běžícího kroku) / questSlain (úkoloví tvorové jsou už mrtví) / questCarried (hráč nese vše, co úkol chce) / hasItem (hráč má věc v batohu nebo na sobě) / wearsItem (má ji na sobě) / onGive / onReport se ptá na stav úkolu a hlásí, že postava úkol dala nebo převzala (`report` jako klíč úkolu převezme jen ten jeden);
// `handOver` (klíč úkolu) hlásí přes onHandOver, že hráč postavě předal věci, které úkol chtěl nasbírat;
// `gives` (předmět → počet) hlásí přes onGiveItems, že postava dala hráči věci, `takes` (seznam předmětů) přes onTakeItems, že si je od hráče vzala, `recipes` přes onRecipes, že ho naučila recepty, a `xp` (počet) přes onGiveXp zkušenosti navíc (třeba za pomoc při úkolu).
// `banter` hlásí přes onBanter, že se po rozhovoru mají postavy začít dohadovat.
// Uzel s `teach` nabídne před svými odpověďmi, co postava učí (teachOffers); výběr hlásí onTeach a rozhovor zůstane v uzlu.
// Když hráč vybere nabídku, na kterou nemá, postava místo `text` řekne `teachBroke`.
// Odpověď s `trade` rozhovor ukončí a scéně vrátí `{ trade: klíč rozhovoru }`, aby otevřela obchod.
// Každá odpověď nese `kind` (leave, back, trade, teach, quest, nebo nic u běžné otázky), podle kterého ji okno odliší.
// Otázka k rozdělanému úkolu (`when` se stavem active nebo report) po zodpovězení zmizí do příštího rozhovoru.
import { getDialogue } from '../../data/catalogs/dialogues.js';

function asList(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export default class DialogueSystem {

  constructor() {
    this.flags = new Set();
    this.heard = new Set();
    this.answered = new Set();
    this.current = null;
    this.questStage = null;
    this.questAt = null;
    this.questSlain = null;
    this.questCarried = null;
    this.onGive = null;
    this.onReport = null;
    this.onGiveXp = null;
    this.onHandOver = null;
    this.onGiveItems = null;
    this.hasItem = null;
    this.wearsItem = null;
    this.onTakeItems = null;
    this.onRecipes = null;
    this.onBanter = null;
    this.teachOffers = null;
    this.onTeach = null;
  }

  passes(when) {
    if (!when) return true;
    if (asList(when.has).some((flag) => !this.flags.has(flag))) return false;
    if (asList(when.not).some((flag) => this.flags.has(flag))) return false;
    if (when.owns && !(this.hasItem && this.hasItem(when.owns))) return false;
    if (when.lacks && this.hasItem && this.hasItem(when.lacks)) return false;
    if (when.wears && !(this.wearsItem && this.wearsItem(when.wears))) return false;
    if (when.quest && (this.questStage ? this.questStage(when.quest) : 'new') !== when.stage) return false;
    if (when.at && (this.questAt ? this.questAt(when.quest) : null) !== when.at) return false;
    if (when.slain !== undefined && Boolean(this.questSlain && this.questSlain(when.quest)) !== when.slain) return false;
    if (when.carries && !(this.questCarried && this.questCarried(when.carries))) return false;
    return true;
  }

  act(key, part) {
    if (part.give && this.onGive) this.onGive(part.give);
    if (part.report && this.onReport) this.onReport(key, part.report);
    if (part.xp && this.onGiveXp) this.onGiveXp(part.xp);
    if (part.handOver && this.onHandOver) this.onHandOver(part.handOver);
    if (part.gives && this.onGiveItems) this.onGiveItems(part.gives);
    if (part.takes && this.onTakeItems) this.onTakeItems(part.takes);
    if (part.recipes && this.onRecipes) this.onRecipes(part.recipes);
    if (part.banter && this.onBanter) this.onBanter(part.banter);
  }

  remember(set) {
    for (const flag of asList(set)) this.flags.add(flag);
  }

  start(key) {
    const talk = getDialogue(key);
    if (!talk) return null;
    this.answered.clear();
    const start = talk.starts.find((entry) => this.passes(entry.when));
    return start ? this.enter(key, start.node) : null;
  }

  enter(key, node) {
    const def = getDialogue(key).nodes[node];
    if (!def) {
      this.current = null;
      return null;
    }
    this.current = { key, node, broke: false };
    this.heard.add(`${key}:${node}`);
    this.answered.add(node);
    this.remember(def.set);
    this.act(key, def);
    return this.view();
  }

  usedUp(choice) {
    return Boolean(choice.when) && ['active', 'report'].includes(choice.when.stage) && this.answered.has(choice.next);
  }

  choices() {
    if (!this.current) return [];
    const def = getDialogue(this.current.key).nodes[this.current.node];
    const offers = def.teach && this.teachOffers ? this.teachOffers(this.current.key) : [];
    return [...offers, ...(def.choices || []).filter((choice) => this.passes(choice.when) && !this.usedUp(choice))];
  }

  speakerOf(key) {
    const talk = getDialogue(key);
    if (!talk) return null;
    return talk.stranger && !this.flags.has(talk.stranger.until) ? talk.stranger.name : talk.speaker;
  }

  choiceKind(key, choice) {
    if (choice.back) return 'back';
    if (choice.trade) return 'trade';
    if (choice.bye || (!choice.next && !choice.teach)) return 'leave';
    if (choice.teach || getDialogue(key).nodes[choice.next].teach) return 'teach';
    return choice.give || (choice.when && choice.when.quest) ? 'quest' : null;
  }

  wasHeard(key, choice) {
    if (!choice.next || choice.back) return false;
    const node = getDialogue(key).nodes[choice.next];
    if (!node.questions) return this.heard.has(`${key}:${choice.next}`);
    return node.choices.every((item) => item.back || !this.passes(item.when) || this.wasHeard(key, item));
  }

  view() {
    if (!this.current) return null;
    const { key, node } = this.current;
    const talk = getDialogue(key);
    const def = talk.nodes[node];
    return {
      speaker: this.speakerOf(key),
      text: (this.current.broke ? def.teachBroke : def.text) || [],
      voice: def.voice || null,
      choices: this.choices().map((choice) => ({
        text: choice.text,
        kind: this.choiceKind(key, choice),
        off: Boolean(choice.off),
        note: choice.note || null,
        heard: this.wasHeard(key, choice),
      })),
    };
  }

  choose(index) {
    const choice = this.choices()[index];
    if (!choice) return null;
    if (choice.teach) {
      if (this.onTeach) this.onTeach(this.current.key, choice.teach);
      this.current.broke = Boolean(choice.off);
      return { view: this.view() };
    }
    this.remember(choice.set);
    this.act(this.current.key, choice);
    if (choice.trade) {
      const key = this.current.key;
      this.current = null;
      return { trade: key };
    }
    if (!choice.next) {
      this.current = null;
      return { ended: true };
    }
    const view = this.enter(this.current.key, choice.next);
    return view ? { view } : { ended: true };
  }

  end() {
    this.current = null;
  }

  knowsName(key) {
    const talk = getDialogue(key);
    return Boolean(talk) && this.talkedWith(key) && this.speakerOf(key) === talk.speaker;
  }

  talkedWith(key) {
    const prefix = `${key}:`;
    for (const entry of this.heard) {
      if (entry.startsWith(prefix)) return true;
    }
    return false;
  }

  serialize() {
    return { flags: [...this.flags], heard: [...this.heard] };
  }

  defaultState() {
    return { flags: [], heard: [] };
  }

  apply(data) {
    const strings = (key) => (data && Array.isArray(data[key]) ? data[key].filter((item) => typeof item === 'string') : []);
    this.flags = new Set(strings('flags'));
    this.heard = new Set(strings('heard'));
    this.current = null;
  }
}
