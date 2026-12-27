// Ukazatel úkolů pod hodinami — název úkolu a pod ním zlatě, kolik už je hotovo; při změně počtu řádek blikne.
// Tlačítkem nahoře se seznam sbalí. Sám nic nepočítá ani neukládá, scéna mu posílá hotový seznam a jestli je rozbalený.
export default class QuestTracker {

  constructor() {
    this.root = null;
    this.button = null;
    this.list = null;
    this.onToggle = null;
    this.rows = new Map();
    this.shown = '';
  }

  mount() {
    if (this.root) return this.root;
    this.root = document.createElement('div');
    this.root.className = 'quest-tracker is-hidden';
    this.root.id = 'quest-tracker';
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'quest-tracker__toggle';
    this.button.addEventListener('click', () => {
      this.button.blur();
      if (this.onToggle) this.onToggle();
    });
    this.list = document.createElement('div');
    this.list.className = 'quest-tracker__list';
    this.root.append(this.button, this.list);
    (document.getElementById('hud-layer') || document.body).appendChild(this.root);
    return this.root;
  }

  buildRow() {
    const root = document.createElement('div');
    root.className = 'quest-tracker__row';
    const title = document.createElement('div');
    title.className = 'quest-tracker__title';
    const line = document.createElement('div');
    line.className = 'quest-tracker__line';
    root.append(title, line);
    return { root, title, line, text: null };
  }

  update(entries, open) {
    const signature = JSON.stringify([entries, open]);
    if (!this.root || signature === this.shown) return;
    this.shown = signature;
    this.root.classList.toggle('is-hidden', !entries.length);
    this.root.classList.toggle('is-folded', !open);
    this.button.textContent = open ? 'Úkoly ▴' : `Úkoly (${entries.length}) ▾`;
    this.button.title = open ? 'Schovat úkoly' : 'Ukázat úkoly';
    const rows = new Map();
    for (const { key, title, label, count } of entries) {
      const row = this.rows.get(key) || this.buildRow();
      const text = count ? `${label} ${count}` : label;
      row.title.textContent = title;
      if (text !== row.text) {
        row.line.classList.remove('is-changed');
        row.line.textContent = text;
        if (row.text !== null) {
          void row.line.offsetWidth;
          row.line.classList.add('is-changed');
        }
        row.text = text;
      }
      rows.set(key, row);
    }
    this.rows = rows;
    this.list.replaceChildren(...[...rows.values()].map((row) => row.root));
  }
}
