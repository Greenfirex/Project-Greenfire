// Okno deníku jako rozevřená kniha uprostřed obrazovky — vlevo seznam (hlavní příběh, úkoly, nálezy, splněné) s filtrem,
// vpravo stránka vybraného úkolu: obrázek cíle, kroky se zápisky a odměna, nebo text nálezu. Vzhledem patří k oknu výroby.
// Postup se ukazuje jen u kroku, kde se něco počítá, aby deník neprozradil, kolik kroků úkol ještě má. Otevírá se tlačítkem Deník nebo J.
import { itemIconElement } from './itemIcons.js';
import { readingSheet } from './readingWindow.js';
import { ringSvg } from './progressRing.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { JOURNAL_GOAL_ICONS, JOURNAL_KIND_ICONS } from './journalIcons.js';

const GROUPS = [
  { key: 'main', label: 'Hlavní příběh' },
  { key: 'quest', label: 'Úkoly' },
  { key: 'find', label: 'Nálezy' },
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
  if (entry.find) return 'find';
  if (entry.done) return 'done';
  return entry.main ? 'main' : 'quest';
}

export default class JournalWindow {

  constructor() {
    this.root = null;
    this.entries = [];
    this.selected = null;
    this.filter = 'all';
    this.shownKey = null;
    this.lastSignature = '';
    this.open = false;
    this.onClose = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = element('div', 'journal-panes');
    root.id = 'hud-journal';
    root.innerHTML = `
      <div class="journal-book">
        <div class="journal-pane journal-pane--index">
          <div class="pane-title"><span class="pane-title__gem"></span><span>Deník</span><span class="pane-title__gem"></span></div>
          <div class="journal-filters"></div>
          <div class="journal-index"></div>
        </div>
        <div class="journal-spine"></div>
        <div class="journal-pane journal-pane--page">
          <button type="button" class="pane-close" title="Zavřít (J)">${CRAFT_ICONS.close}</button>
          <div class="journal-page"></div>
        </div>
      </div>`;
    this.filtersEl = root.querySelector('.journal-filters');
    this.listEl = root.querySelector('.journal-index');
    this.pageEl = root.querySelector('.journal-page');
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    const layer = document.getElementById('hud-layer') || document.body;
    layer.appendChild(root);
    this.root = root;
    return root;
  }

  show() {
    this.mount();
    this.open = true;
    this.root.classList.add('is-open');
  }

  close() {
    if (!this.root || !this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    if (this.root.contains(document.activeElement)) document.activeElement.blur();
    if (this.onClose) this.onClose();
  }

  update(entries) {
    this.mount();
    this.entries = Array.isArray(entries) ? entries : [];
    const signature = JSON.stringify([this.entries, this.selected, this.filter]);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    this.render();
  }

  select(key) {
    if (this.selected === key) return;
    this.selected = key;
    this.update(this.entries);
  }

  setFilter(key) {
    if (this.filter === key) return;
    this.filter = key;
    this.update(this.entries);
  }

  render() {
    const kinds = GROUPS.filter((group) => this.entries.some((entry) => kindOf(entry) === group.key));
    if (!kinds.some((group) => group.key === this.filter)) this.filter = 'all';
    const shown = this.entries.filter((entry) => this.filter === 'all' || kindOf(entry) === this.filter);
    if (!shown.some((entry) => entry.key === this.selected)) {
      const first = shown.find((entry) => !entry.done && !entry.find) || shown[0];
      this.selected = first ? first.key : null;
    }
    this.renderFilters(kinds);
    this.renderIndex(shown);
    this.renderPage();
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
    const now = !entry.done && !entry.find ? entry.steps.find((step) => !step.done) : null;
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
      return;
    }
    this.pageEl.replaceChildren(...(entry.find ? this.findPage(entry) : this.questPage(entry)));
    if (this.shownKey !== entry.key) {
      this.shownKey = entry.key;
      this.pageEl.scrollTop = 0;
      this.pageEl.classList.remove('is-fresh');
      void this.pageEl.offsetWidth;
      this.pageEl.classList.add('is-fresh');
    }
  }

  findPage(entry) {
    const top = element('div', 'journal-top');
    top.append(element('div', 'journal-chapter', entry.chapter), element('div', 'journal-name', entry.title));
    return [top, readingSheet(entry.text)];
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
        orb.appendChild(itemIconElement(item.key, 'pane-part__icon'));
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
