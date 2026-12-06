// Okno deníku jako kniha — vlevo hlavní příběh, rozpracované a splněné úkoly a přečtené nálezy, vpravo stránka vybraného úkolu
// s popisem, kroky, zápisky a odměnou, nebo text nálezu. Dostane hotové záznamy od scény a jen je vykreslí. Otevírá se tlačítkem Deník nebo J.
import WindowFrame from './windowFrame.js';
import { readingSheet } from './readingWindow.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export default class JournalWindow {

  constructor() {
    this.frame = new WindowFrame({
      id: 'hud-journal',
      className: 'journal-window',
      title: 'Deník',
      closeTitle: 'Zavřít (J)',
    });
    this.listEl = null;
    this.pageEl = null;
    this.entries = [];
    this.selected = null;
    this.lastSignature = '';
    this.onClose = null;
    this.frame.onClose = () => {
      if (this.onClose) this.onClose();
    };
  }

  get open() {
    return this.frame.open;
  }

  mount() {
    const root = this.frame.mount();
    if (this.listEl) return root;
    const book = element('div', 'journal-book');
    this.listEl = element('div', 'journal-index');
    this.pageEl = element('div', 'journal-page');
    book.append(this.listEl, this.pageEl);
    this.frame.body.appendChild(book);
    return root;
  }

  show() {
    this.mount();
    this.frame.show();
  }

  close() {
    this.frame.close();
  }

  update(entries) {
    this.mount();
    this.entries = Array.isArray(entries) ? entries : [];
    const signature = JSON.stringify([this.entries, this.selected]);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    this.render();
  }

  select(key) {
    if (this.selected === key) return;
    this.selected = key;
    this.update(this.entries);
  }

  render() {
    if (!this.entries.some((entry) => entry.key === this.selected)) {
      const first = this.entries.find((entry) => !entry.done && !entry.find) || this.entries[0];
      this.selected = first ? first.key : null;
    }
    const groups = [
      ['Hlavní příběh', this.entries.filter((entry) => entry.main && !entry.done)],
      ['Úkoly', this.entries.filter((entry) => !entry.main && !entry.done && !entry.find)],
      ['Nálezy', this.entries.filter((entry) => entry.find)],
      ['Splněné', this.entries.filter((entry) => entry.done)],
    ];
    const rows = [];
    for (const [label, list] of groups) {
      if (!list.length) continue;
      rows.push(element('span', 'journal-index__label', label));
      for (const entry of list) rows.push(this.indexRow(entry));
    }
    this.listEl.replaceChildren(...rows);
    const entry = this.entries.find((item) => item.key === this.selected);
    this.pageEl.replaceChildren(...(entry ? this.page(entry) : [element('p', 'journal-page__empty', 'Zatím nemáš žádné úkoly.')]));
  }

  indexRow(entry) {
    const row = element('button', 'journal-index__row');
    row.type = 'button';
    row.classList.toggle('is-active', entry.key === this.selected);
    row.classList.toggle('is-main', entry.main);
    row.classList.toggle('is-done', entry.done);
    row.append(element('span', '', entry.title));
    if (entry.fresh) row.append(element('span', 'journal-index__new', 'nové'));
    row.addEventListener('click', () => this.select(entry.key));
    return row;
  }

  page(entry) {
    const head = element('div', 'journal-page__head');
    if (entry.chapter) head.append(element('span', 'journal-page__chapter', entry.chapter));
    head.append(element('strong', '', entry.title));
    if (entry.done) head.append(element('span', 'journal-page__state', 'Splněno'));
    if (entry.find) {
      return [head, readingSheet(entry.text)];
    }
    const parts = [head, element('p', 'journal-page__text', entry.text)];
    const steps = element('ul', 'journal-steps');
    for (const step of entry.steps) steps.appendChild(this.stepRow(step));
    parts.push(steps);
    for (const step of entry.steps) {
      if (step.note) parts.push(element('blockquote', 'journal-note', step.note));
    }
    if (entry.reward) {
      const reward = element('div', 'journal-reward');
      reward.append(element('span', 'journal-reward__label', 'Odměna'), element('span', '', entry.reward));
      parts.push(reward);
    }
    return parts;
  }

  stepRow(step) {
    const row = element('li', step.done ? 'journal-step is-done' : 'journal-step');
    row.append(element('span', 'journal-step__mark', step.done ? '✓' : '•'), element('span', 'journal-step__text', step.text));
    if (step.count) row.append(element('span', 'journal-step__count', step.count));
    return row;
  }
}
