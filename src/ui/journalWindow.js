// Okno deníku jako rozevřená kniha uprostřed obrazovky se záložkami nahoře: Úkoly (J), Zápisky, Úlovky a Bestiář (B).
// Úkoly: vlevo seznam (hlavní příběh, úkoly, splněné) s filtrem, vpravo stránka úkolu s obrázkem cíle, kroky a odměnou.
// Zápisky: vlevo přečtené stránky a nápisy, vpravo jejich text.
// Postup se ukazuje jen u kroku, kde se něco počítá, aby deník neprozradil, kolik kroků úkol ještě má. Bestiář kreslí bestiaryPages.js, úlovky catchPages.js.
import { itemIconElement } from './itemIcons.js';
import { readingSheet } from './readingWindow.js';
import { ringSvg } from './progressRing.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { PANEL_ICONS } from './panelIcons.js';
import { JOURNAL_GOAL_ICONS, JOURNAL_KIND_ICONS } from './journalIcons.js';
import BestiaryPages from './bestiaryPages.js';
import CatchPages from './catchPages.js';

const TABS = [
  { key: 'quests', label: 'Úkoly', title: 'Deník', hotkey: 'J', icon: PANEL_ICONS.journal },
  { key: 'notes', label: 'Zápisky', title: 'Zápisky', icon: JOURNAL_KIND_ICONS.find },
  { key: 'catches', label: 'Úlovky', title: 'Úlovky', icon: JOURNAL_KIND_ICONS.catch },
  { key: 'bestiary', label: 'Bestiář', title: 'Bestiář', hotkey: 'B', icon: PANEL_ICONS.bestiary },
];

const GROUPS = [
  { key: 'main', label: 'Hlavní příběh' },
  { key: 'quest', label: 'Úkoly' },
  { key: 'done', label: 'Splněné' },
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconElement(className, svg) {
  const node = element('span', className);
  node.innerHTML = svg;
  return node;
}

function kindOf(entry) {
  if (entry.done) return 'done';
  return entry.main ? 'main' : 'quest';
}

export default class JournalWindow {

  constructor() {
    this.root = null;
    this.tab = 'quests';
    this.news = { quests: false, notes: false, bestiary: false };
    this.entries = [];
    this.selected = null;
    this.notes = [];
    this.selectedNote = null;
    this.filter = 'all';
    this.bestiary = new BestiaryPages();
    this.bestiary.onSelect = () => this.refresh();
    this.catches = new CatchPages();
    this.catches.onSelect = () => this.refresh();
    this.shownKey = null;
    this.lastSignature = '';
    this.open = false;
    this.onClose = null;
    this.onTab = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = element('div', 'journal-panes');
    root.id = 'hud-journal';
    root.innerHTML = `
      <div class="journal-book">
        <div class="journal-tabs"></div>
        <div class="journal-pane journal-pane--index">
          <div class="pane-title"><span class="pane-title__gem"></span><span class="journal-title"></span><span class="pane-title__gem"></span></div>
          <div class="journal-filters"></div>
          <div class="journal-index"></div>
        </div>
        <div class="journal-spine"></div>
        <div class="journal-pane journal-pane--page">
          <button type="button" class="pane-close" title="Zavřít (Esc)">${CRAFT_ICONS.close}</button>
          <div class="journal-page"></div>
        </div>
      </div>`;
    this.tabsEl = root.querySelector('.journal-tabs');
    this.titleEl = root.querySelector('.journal-title');
    this.filtersEl = root.querySelector('.journal-filters');
    this.listEl = root.querySelector('.journal-index');
    this.pageEl = root.querySelector('.journal-page');
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    const layer = document.getElementById('hud-layer') || document.body;
    layer.appendChild(root);
    this.root = root;
    return root;
  }

  show(tab = this.tab) {
    this.mount();
    this.tab = tab;
    this.open = true;
    this.root.classList.add('is-open');
  }

  setTab(tab) {
    if (this.tab === tab) return;
    this.tab = tab;
    if (this.onTab) this.onTab(tab);
    this.refresh();
  }

  setNews(news) {
    this.news = { quests: Boolean(news.quests), notes: Boolean(news.notes), bestiary: Boolean(news.bestiary) };
    if (this.root) this.refresh();
  }

  close() {
    if (!this.root || !this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    if (this.root.contains(document.activeElement)) document.activeElement.blur();
    if (this.onClose) this.onClose();
  }

  update(entries) {
    this.entries = Array.isArray(entries) ? entries : [];
    this.refresh();
  }

  updateNotes(entries) {
    this.notes = Array.isArray(entries) ? entries : [];
    this.refresh();
  }

  updateBestiary(entries) {
    this.bestiary.entries = Array.isArray(entries) ? entries : [];
    this.refresh();
  }

  updateCatches(data) {
    this.catches.data = data;
    this.refresh();
  }

  refresh() {
    this.mount();
    let content;
    if (this.tab === 'bestiary') content = this.bestiary.signature();
    else if (this.tab === 'catches') content = this.catches.signature();
    else if (this.tab === 'notes') content = JSON.stringify([this.notes, this.selectedNote]);
    else content = JSON.stringify([this.entries, this.selected, this.filter]);
    const signature = JSON.stringify([this.tab, this.news, content]);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    this.render();
  }

  select(key) {
    if (this.selected === key) return;
    this.selected = key;
    this.refresh();
  }

  setFilter(key) {
    if (this.filter === key) return;
    this.filter = key;
    this.refresh();
  }

  render() {
    const tab = TABS.find((item) => item.key === this.tab) || TABS[0];
    this.renderTabs();
    this.titleEl.textContent = tab.title;
    this.root.classList.toggle('is-bestiary', tab.key === 'bestiary');
    let shownKey;
    if (tab.key === 'bestiary') {
      this.filtersEl.replaceChildren();
      shownKey = this.bestiary.render(this.root, this.listEl, this.pageEl);
    } else if (tab.key === 'catches') {
      this.root.classList.remove('is-debug');
      this.filtersEl.replaceChildren();
      shownKey = this.catches.render(this.listEl, this.pageEl);
    } else {
      this.root.classList.remove('is-debug');
      shownKey = tab.key === 'notes' ? this.renderNotes() : this.renderQuests();
    }
    if (this.shownKey !== shownKey) {
      this.shownKey = shownKey;
      this.pageEl.scrollTop = 0;
      this.pageEl.classList.remove('is-fresh');
      void this.pageEl.offsetWidth;
      this.pageEl.classList.add('is-fresh');
    }
  }

  renderTabs() {
    this.tabsEl.replaceChildren(...TABS.map((tab) => {
      const button = element('button', `journal-tab${tab.key === this.tab ? ' is-on' : ''}`);
      button.type = 'button';
      button.title = tab.hotkey ? `${tab.label} (${tab.hotkey})` : tab.label;
      button.appendChild(iconElement('journal-tab__icon', tab.icon));
      button.appendChild(element('span', 'journal-tab__label', tab.label));
      if (this.news[tab.key]) button.appendChild(element('span', 'journal-tab__news'));
      button.addEventListener('click', () => this.setTab(tab.key));
      return button;
    }));
  }

  renderQuests() {
    const kinds = GROUPS.filter((group) => this.entries.some((entry) => kindOf(entry) === group.key));
    if (!kinds.some((group) => group.key === this.filter)) this.filter = 'all';
    const shown = this.entries.filter((entry) => this.filter === 'all' || kindOf(entry) === this.filter);
    if (!shown.some((entry) => entry.key === this.selected)) {
      const first = shown.find((entry) => !entry.done) || shown[0];
      this.selected = first ? first.key : null;
    }
    this.renderFilters(kinds);
    this.renderIndex(shown);
    return this.renderPage();
  }

  renderFilters(kinds) {
    this.filtersEl.replaceChildren();
    if (kinds.length < 2) return;
    for (const { key, label } of [{ key: 'all', label: 'Vše' }, ...kinds]) {
      const button = iconElement(`pane-chip${this.filter === key ? ' is-on' : ''}`, JOURNAL_KIND_ICONS[key]);
      button.title = label;
      button.addEventListener('click', () => this.setFilter(key));
      this.filtersEl.appendChild(button);
    }
  }

  renderIndex(shown) {
    const rows = [];
    for (const group of GROUPS) {
      const list = shown.filter((entry) => kindOf(entry) === group.key);
      if (!list.length) continue;
      rows.push(element('div', 'journal-index__label', group.label));
      for (const entry of list) rows.push(this.indexRow(entry));
    }
    if (!rows.length) rows.push(element('div', 'journal-empty', 'Zatím nemáš žádné úkoly.'));
    this.listEl.replaceChildren(...rows);
  }

  indexRow(entry) {
    const row = element('div', 'journal-row');
    row.classList.toggle('is-selected', entry.key === this.selected);
    row.classList.toggle('is-main', entry.main);
    row.classList.toggle('is-done', entry.done);
    row.appendChild(iconElement('journal-row__icon', JOURNAL_KIND_ICONS[kindOf(entry)]));
    const text = element('div', 'journal-row__text');
    text.appendChild(element('span', 'journal-row__name', entry.title));
    const now = !entry.done ? entry.steps.find((step) => !step.done) : null;
    if (now) {
      text.appendChild(element('span', 'journal-row__step', now.count ? `${now.text} · ${now.count}` : now.text));
      if (entry.progress !== null) {
        const bar = element('div', 'journal-row__bar');
        bar.appendChild(element('i')).style.width = `${Math.round(entry.progress * 100)}%`;
        text.appendChild(bar);
      }
    }
    row.appendChild(text);
    if (entry.fresh) row.appendChild(element('span', 'journal-row__new')).title = 'Nové';
    row.addEventListener('click', () => this.select(entry.key));
    return row;
  }

  renderPage() {
    const entry = this.entries.find((item) => item.key === this.selected);
    if (!entry) {
      this.pageEl.replaceChildren(element('div', 'journal-empty', 'Zatím nemáš žádné úkoly.'));
      return null;
    }
    this.pageEl.replaceChildren(...this.questPage(entry));
    return entry.key;
  }

  renderNotes() {
    this.filtersEl.replaceChildren();
    if (!this.notes.some((entry) => entry.key === this.selectedNote)) this.selectedNote = this.notes.length ? this.notes[0].key : null;
    const rows = this.notes.map((entry) => {
      const row = element('div', 'journal-row');
      row.classList.toggle('is-selected', entry.key === this.selectedNote);
      row.appendChild(iconElement('journal-row__icon', JOURNAL_KIND_ICONS.find));
      const text = element('div', 'journal-row__text');
      text.appendChild(element('span', 'journal-row__name', entry.title));
      row.appendChild(text);
      if (entry.fresh) row.appendChild(element('span', 'journal-row__new')).title = 'Nové';
      row.addEventListener('click', () => {
        if (this.selectedNote === entry.key) return;
        this.selectedNote = entry.key;
        this.refresh();
      });
      return row;
    });
    if (!rows.length) rows.push(element('div', 'journal-empty', 'Zatím nemáš žádné zápisky.'));
    this.listEl.replaceChildren(...rows);
    const entry = this.notes.find((item) => item.key === this.selectedNote);
    if (!entry) {
      this.pageEl.replaceChildren(element('div', 'journal-empty', 'Zatím nemáš žádné zápisky.'));
      return null;
    }
    const top = element('div', 'journal-top');
    top.appendChild(element('div', 'journal-name', entry.title));
    this.pageEl.replaceChildren(top, readingSheet(entry.text, entry.image));
    return entry.key;
  }

  questPage(entry) {
    const top = element('div', 'journal-top');
    const hero = element('div', 'pane-hero journal-hero');
    hero.innerHTML = ringSvg(entry.done ? 1 : entry.progress || 0);
    hero.appendChild(this.goalPicture(entry));
    top.appendChild(hero);
    if (entry.chapter) top.appendChild(element('div', 'journal-chapter', entry.chapter));
    top.appendChild(element('div', 'journal-name', entry.title));
    if (entry.done) top.appendChild(element('div', 'journal-state', 'Splněno'));
    top.appendChild(element('div', 'journal-desc', entry.text));
    const parts = [top];

    const steps = element('ul', 'journal-steps');
    for (const step of entry.steps) {
      const row = element('li', `journal-step ${step.done ? 'is-done' : 'is-now'}`);
      row.append(element('span', 'journal-step__mark'), element('span', 'journal-step__text', step.text), element('span', 'journal-step__count', step.count));
      if (step.tip) row.appendChild(element('div', 'journal-step__tip', step.tip));
      if (step.note) row.appendChild(element('div', 'journal-step__note', step.note));
      steps.appendChild(row);
    }
    const stepsSection = element('div', 'pane-section');
    stepsSection.append(element('div', 'pane-label', 'Postup'), steps);
    parts.push(stepsSection);

    const reward = entry.reward;
    if (reward && (reward.xp > 0 || reward.items.length)) {
      const section = element('div', 'pane-section');
      section.appendChild(element('div', 'pane-label', entry.done ? 'Získaná odměna' : 'Odměna'));
      const orbs = element('div', `pane-parts${entry.done ? ' is-taken' : ''}`);
      if (reward.xp > 0) orbs.appendChild(this.rewardPart(element('div', 'pane-part__orb journal-xp', String(reward.xp)), 'zkušeností'));
      for (const item of reward.items) {
        const orb = element('div', 'pane-part__orb');
        orb.appendChild(itemIconElement(item.key, 'pane-part__icon', item.amount));
        if (item.amount > 1) orb.appendChild(element('span', 'journal-orb__count', `×${item.amount}`));
        orbs.appendChild(this.rewardPart(orb, item.name));
      }
      section.appendChild(orbs);
      parts.push(section);
    }
    return parts;
  }

  rewardPart(orb, label) {
    const part = element('div', 'pane-part');
    part.title = label;
    part.append(orb, element('span', 'pane-part__label', label));
    return part;
  }

  goalPicture(entry) {
    const goal = entry.goal;
    if (entry.done || !goal) return iconElement('pane-hero__pic journal-hero__line is-done', entry.done ? JOURNAL_KIND_ICONS.done : JOURNAL_GOAL_ICONS.quest);
    if (goal.item) return itemIconElement(goal.item, 'pane-hero__pic');
    const lineIcon = JOURNAL_GOAL_ICONS[goal.icon] || JOURNAL_GOAL_ICONS.quest;
    if (!goal.src) return iconElement('pane-hero__pic journal-hero__line', lineIcon);
    const pic = element('div', `pane-hero__pic${goal.portrait ? ' journal-hero__portrait' : ''}`);
    const image = document.createElement('img');
    image.alt = '';
    image.addEventListener('error', () => pic.replaceWith(iconElement('pane-hero__pic journal-hero__line', lineIcon)));
    image.src = goal.src;
    pic.appendChild(image);
    return pic;
  }
}
