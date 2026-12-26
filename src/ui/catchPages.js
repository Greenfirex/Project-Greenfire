// Stránky deníku s úlovky: vlevo rybářská praxe a pod ní chycené druhy ryb (o nechycených se nikde nepíše; kdo rybařit neumí, uvidí jen náznak), vpravo obrázek, kde a kdy bere, počet a nejdelší kus.
// Okno deníku jim jen propůjčí seznam a stránku; nic nepočítá, dostane hotové záznamy.
const UNTAUGHT = 'Voda se leskne a občas v ní něco plácne. Jak to dostat ven, to zatím netušíš. Třeba se najde někdo, kdo tě to naučí.';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function picture(className, entry) {
  const frame = element('div', className);
  const image = document.createElement('img');
  image.alt = '';
  image.src = entry.image;
  frame.appendChild(image);
  return frame;
}

function fact(label, value) {
  const row = element('div', 'catch-fact');
  row.append(element('span', '', label), element('span', '', value));
  return row;
}

function practiceCard({ label, total, next, perks }) {
  const card = element('div', 'catch-practice');
  const bar = element('div', 'catch-practice__bar');
  const fill = element('span');
  fill.style.width = `${Math.round((next ? next.share : 1) * 100)}%`;
  bar.appendChild(fill);
  card.append(
    element('div', 'pane-label', 'Rybářská praxe'),
    element('div', 'catch-practice__rank', label),
    bar,
    element('div', 'catch-practice__next', next ? `Do dalšího stupně zbývá ryb: ${next.left}` : 'Nejvyšší stupeň'),
    fact('Uloveno celkem', String(total)),
    ...perks.map(([name, value]) => fact(name, value)),
  );
  return card;
}

export default class CatchPages {
  constructor() {
    this.data = { practice: null, entries: [] };
    this.selected = null;
    this.onSelect = null;
  }

  signature() {
    return JSON.stringify([this.data, this.selected]);
  }

  select(key) {
    if (this.selected === key) return;
    this.selected = key;
    if (this.onSelect) this.onSelect();
  }

  render(list, page) {
    const { entries, practice } = this.data;
    if (!entries.some((entry) => entry.key === this.selected)) this.selected = entries[0]?.key ?? null;
    const rows = entries.map((entry) => {
      const row = element('div', 'journal-row');
      row.classList.toggle('is-selected', entry.key === this.selected);
      row.appendChild(picture('catch-thumb', entry));
      const text = element('div', 'journal-row__text');
      text.append(
        element('span', 'journal-row__name', entry.label),
        element('span', 'journal-row__step', `${entry.count}× · nejdelší ${entry.best} cm`),
      );
      row.appendChild(text);
      row.addEventListener('click', () => this.select(entry.key));
      return row;
    });
    list.replaceChildren(...(practice ? [practiceCard(practice)] : []), ...(rows.length ? [element('div', 'journal-index__label', 'Druhy ryb'), ...rows] : []));
    const entry = entries.find((item) => item.key === this.selected);
    if (!entry) {
      page.replaceChildren(element('div', 'journal-empty', practice ? 'Zatím jsi nic nechytil.' : UNTAUGHT));
      return null;
    }
    const top = element('div', 'journal-top');
    top.append(picture('catch-picture', entry), element('div', 'journal-name', entry.label));
    top.appendChild(element('div', 'journal-desc', entry.note));
    const facts = element('div', 'pane-section');
    facts.append(element('div', 'pane-label', 'Kde bere'), fact('Voda', entry.waters), fact('Kdy', entry.when));
    facts.append(fact('Uloveno', `${entry.count}×`), fact('Nejdelší kus', `${entry.best} cm`));
    page.replaceChildren(top, facts);
    return `catch:${entry.key}`;
  }
}
