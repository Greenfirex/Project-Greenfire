// Část herní scény: zkoušení příběhu (F3, jen při vývoji) — začne čistou hru u vybraného kroku hlavní linky, jako by hráč vše před ním už splnil.
// Umí i nesmrtelnost, rychlý běh a splnění právě běžícího kroku. Od prvního použití do načtení uložené hry se hra sama neukládá.
// Patří ke GameScene (sdílí její this).
import { QUESTS, QUEST_KEYS, questStepNeed, questStepTarget } from '../data/catalogs/quests.js';
import { READINGS } from '../data/catalogs/readings.js';
import { getDialogue } from '../data/catalogs/dialogues.js';
import { STORY_STARTS, STORY_TEST_SPEED } from '../data/catalogs/storyTest.js';
import { cellToWorld } from '../utils/gridMath.js';
import { MAP_FOUND_XP } from './sceneSettings.js';

const MAIN_QUESTS = QUEST_KEYS.filter((key) => QUESTS[key].kind === 'main');

function itemList(items) {
  return Object.entries(items || {}).map(([itemKey, amount]) => ({ itemKey, amount }));
}

export default {
  wireStoryTest() {
    this.storyTestWindow.onStart = (quest, step) => this.askStoryStart(quest, step);
    this.storyTestWindow.onToggle = (key) => this.toggleStoryAid(key);
    this.storyTestWindow.onFinish = () => this.finishStoryStep();
    this.storyTestWindow.frame.onClose = () => this.audioSystem.play('windowClose');
  },

  toggleStoryTest() {
    if (this.storyTestWindow.open) {
      this.storyTestWindow.close();
      return;
    }
    this.playerSystem.releaseKeys();
    this.storyTestWindow.show(this.storyTestView());
    this.audioSystem.play('windowOpen');
  },

  refreshStoryTest() {
    if (this.storyTestWindow.open) this.storyTestWindow.render(this.storyTestView());
  },

  storyTestView() {
    let number = 0;
    return {
      toggles: [
        { key: 'immortal', label: 'Nesmrtelnost', on: this.playerStats.invulnerable },
        { key: 'fast', label: 'Rychlý běh', on: this.storyTest.speed > 1 },
      ],
      canFinish: Boolean(this.activeStoryQuest()),
      note: this.storyTest.active
        ? 'Zkouška běží: hra se sama neukládá, dokud nenačteš uloženou hru.'
        : 'Začít tady spustí čistou hru od vybraného kroku. Uložené hry zůstanou.',
      groups: MAIN_QUESTS.map((quest) => ({
        title: QUESTS[quest].title,
        steps: QUESTS[quest].steps.map((step, index) => {
          number += 1;
          return { quest, step: index, number, text: step.text, stage: this.storyStage(quest, index) };
        }),
      })),
    };
  },

  storyStage(quest, index) {
    const state = this.quests.quests.get(quest);
    if (!state) return 'waiting';
    if (state.status === 'done' || index < state.step) return 'done';
    return index === state.step ? 'active' : 'waiting';
  },

  activeStoryQuest() {
    return MAIN_QUESTS.find((key) => this.quests.currentStep(key)) || null;
  },

  toggleStoryAid(key) {
    this.storyTest.active = true;
    if (key === 'immortal') this.playerStats.invulnerable = !this.playerStats.invulnerable;
    if (key === 'fast') this.storyTest.speed = this.storyTest.speed > 1 ? 1 : STORY_TEST_SPEED;
    this.refreshStoryTest();
  },

  endStoryTest() {
    this.storyTest.active = false;
    this.storyTest.speed = 1;
    this.playerStats.invulnerable = false;
  },

  askStoryStart(quest, index) {
    if (!this.canLoadInPlace()) {
      this.dialog.tell({ title: 'Teď to nejde', text: 'V mapě jsou neuložené úpravy z editoru. Nejdřív je ulož.' });
      return;
    }
    if (this.storyTest.active) {
      this.startStoryStep(quest, index);
      return;
    }
    this.dialog.ask({
      title: 'Začít zkoušku příběhu?',
      text: 'Rozehraná hra skončí a co jsi neuložil, se ztratí. Uložené hry zůstanou.',
      confirmLabel: 'Začít',
      cancelLabel: 'Zpět',
      onConfirm: () => this.startStoryStep(quest, index),
    });
  },

  async startStoryStep(quest, index) {
    if (this.reloadingSave) return;
    this.reloadingSave = true;
    this.storyTest.active = true;
    const past = this.storyPast(quest, index);
    const state = this.storyState(quest, index, past);
    try {
      await this.withBusy('Připravuji zkoušku příběhu…', () => this.applyInPlace(() => {
        this.saveSystem.applyState(state);
        this.grantStoryPast(past);
      }));
    } catch (err) {
      console.error('[příběh] Zkoušku se nepodařilo připravit.', err);
      this.dialog.tell({ title: 'Zkouška se nepovedla', text: 'Obnov stránku a zkus to znovu.' });
      return;
    } finally {
      this.reloadingSave = false;
    }
    this.mapRevealedAt = null;
    this.toasts.clear();
    this.settleQuests();
    this.log.add(`Zkouška příběhu: ${QUESTS[quest].steps[index].text}`, 'info');
  },

  storyPast(quest, index) {
    const quests = MAIN_QUESTS.slice(0, MAIN_QUESTS.indexOf(quest));
    const steps = quests.flatMap((key) => QUESTS[key].steps.map((step) => ({ key, step })));
    for (const step of QUESTS[quest].steps.slice(0, index)) steps.push({ key: quest, step });
    return { quests, steps };
  },

  storyState(quest, index, past) {
    const quests = {};
    past.quests.forEach((key, order) => { quests[key] = { status: 'done', at: order + 1 }; });
    if (index > 0) quests[quest] = { status: 'active', step: index, count: 0, at: past.quests.length + 1 };
    const read = {};
    const found = [];
    const flags = [];
    for (const { key, step } of past.steps) {
      if (step.type === 'read') read[step.target] = Object.keys(read).length + 1;
      if (step.type === 'visit') {
        const site = this.questSite(step.target);
        if (site) found.push(site.id);
      }
      if (step.type === 'talk') flags.push(...[this.storyTalkNode(key, step)?.set || []].flat());
    }
    return {
      player: this.storyStart(quest, QUESTS[quest].steps[index]),
      quests: { quests, read },
      exploration: { found },
      dialogues: { flags },
    };
  },

  storyStart(quest, step) {
    const goal = this.questPlace(step);
    const spot = STORY_STARTS[quest]?.[step.target];
    const [cx, cz] = spot || (goal ? [Math.round(goal.cx), Math.round(goal.cz)] : [this.mapLayout.spawn.cx, this.mapLayout.spawn.cz]);
    const facing = goal ? Math.atan2(goal.cx - cx, goal.cz - cz) : 0;
    return { x: cellToWorld(cx), z: cellToWorld(cz), facing, level: 0 };
  },

  storyTalkNode(quest, step) {
    const talk = getDialogue(step.target);
    const start = talk?.starts.find(({ when }) => when && when.quest === quest && when.stage === 'report');
    return start ? talk.nodes[start.node] : null;
  },

  grantStoryPast({ quests, steps }) {
    for (const { key, step } of steps) {
      if (step.type === 'visit') this.gainXp(MAP_FOUND_XP);
      if (step.type === 'talk') this.receiveItems(itemList(this.storyTalkNode(key, step)?.gives));
      if (step.type !== 'read') continue;
      const { needs, takes, gives } = READINGS[step.target];
      if (needs && takes) this.inventorySystem.remove(needs, 1);
      this.receiveItems(itemList(gives));
    }
    for (const key of quests) this.grantQuestReward(QUESTS[key]);
  },

  finishStoryStep() {
    const quest = this.activeStoryQuest();
    if (!quest) return;
    this.storyTest.active = true;
    const step = this.quests.currentStep(quest);
    if (step.type === 'visit') {
      const site = this.questSite(step.target);
      if (site && this.exploration.discover(site.id)) this.announceFound(site.label);
      this.settleQuests();
    } else if (step.type === 'read') {
      const { needs } = READINGS[step.target];
      if (needs && this.inventorySystem.count(needs) < 1) this.receiveItems([{ itemKey: needs, amount: 1 }]);
      this.readFind(step.target);
      this.settleQuests();
    } else {
      const node = step.type === 'talk' ? this.storyTalkNode(quest, step) : null;
      if (node) {
        this.dialogues.remember(node.set);
        this.dialogues.act(step.target, node);
      } else this.questEvent(step.type, questStepTarget(quest, step), questStepNeed(step));
    }
    this.refreshStoryTest();
  },
};
