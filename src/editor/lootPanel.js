// Plovoucí okénko s obsahem jednoho kontejneru (truhla, koš, kostlivec) — počty předmětů, přidání, návrat k výchozímu obsahu
// a u náhodné truhly její kvalita.
// Sám nic nemění, každou úpravu pošle editoru jako celý nový obsah.
import { ITEM_TYPES, BAG_FILTERS, bagFilterOf } from '../data/catalogs/items.js';
import { makeDraggable } from '../ui/draggable.js';

const MAX_AMOUNT = 99;

function itemName(itemKey) {
  const def = ITEM_TYPES[itemKey];
  return def && def.displayName ? def.displayName : itemKey;
}

export default class LootPanel {

  constructor() {
    this.root = null;
    this.items = {};
    this.onChange = null;
    this.onReset = null;
    this.onGrade = null;
    this.onLock = null;
    this.onUndo = null;
    this.onClose = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'area-panel loot-panel';
    root.innerHTML = `
      <div class="area-panel__head">
        <span class="area-panel__title">–</span>
        <button type="button" class="area-panel__close" title="Zavřít okénko">×</button>
      </div>
      <div class="area-panel__count loot-panel__where"></div>
      <select class="loot-panel__grade" title="Kvalita určuje, kolik věcí se vylosuje a jak vzácné budou"></select>
      <select class="loot-panel__lock" title="Zamčenou truhlu otevře jen hráč, který umí páčit zámky a má paklíč"></select>
      <div class="loot-panel__list"></div>
      <select class="loot-panel__add"></select>
      <div class="area-panel__actions">
        <button type="button" class="loot-panel__reset" title="Zahodit úpravy a vrátit obsah, který má tenhle druh v katalogu">Výchozí obsah</button>
        <button type="button" class="loot-panel__undo" title="Vrátit poslední úpravu (Z)">Zpět</button>
      </div>
      <small class="area-panel__note">Úpravy platí hned a uloží se s mapou. Hráč, který už kontejner otevřel, si nechá to, co v něm zbylo.</small>
    `;
    document.body.appendChild(root);
    this.root = root;
    makeDraggable(root);
    this.title = root.querySelector('.area-panel__title');
    this.where = root.querySelector('.loot-panel__where');
    this.list = root.querySelector('.loot-panel__list');
    this.add = root.querySelector('.loot-panel__add');
    this.reset = root.querySelector('.loot-panel__reset');
    this.grade = root.querySelector('.loot-panel__grade');
    this.grade.addEventListener('change', () => {
      if (this.onGrade) this.onGrade(this.grade.value);
    });
    this.lock = root.querySelector('.loot-panel__lock');
    this.lock.addEventListener('change', () => {
      if (this.onLock) this.onLock(this.lock.value);
    });
    root.querySelector('.area-panel__close').addEventListener('click', () => {
      if (this.onClose) this.onClose();
    });
    this.reset.addEventListener('click', () => {
      if (this.onReset) this.onReset();
    });
    root.querySelector('.loot-panel__undo').addEventListener('click', () => {
      if (this.onUndo) this.onUndo();
    });
    this.add.addEventListener('change', () => {
      const itemKey = this.add.value;
      this.add.value = '';
      if (itemKey) this.change(itemKey, (this.items[itemKey] || 0) + 1);
    });
    this.list.addEventListener('click', (evt) => {
      const button = evt.target.closest('button[data-item]');
      if (!button) return;
      const itemKey = button.dataset.item;
      const step = Number(button.dataset.step);
      this.change(itemKey, step ? (this.items[itemKey] || 0) + step : 0);
    });
    return root;
  }

  change(itemKey, amount) {
    const next = { ...this.items };
    if (amount > 0) next[itemKey] = Math.min(MAX_AMOUNT, amount);
    else delete next[itemKey];
    if (this.onChange) this.onChange(next);
  }

  show({ title, where, items, custom, grades, grade, locks, lock }) {
    this.mount();
    this.items = { ...items };
    this.random = Boolean(grades);
    this.title.textContent = title;
    this.where.textContent = `${where} · ${custom ? 'vlastní obsah' : this.random ? 'náhodný obsah' : 'výchozí obsah'}`;
    this.reset.disabled = !custom;
    this.buildGrades(grades, grade);
    this.buildLocks(locks, lock);
    this.buildList();
    this.buildAdd();
    this.root.classList.add('is-open');
  }

  buildList() {
    this.list.innerHTML = '';
    const keys = Object.keys(this.items);
    if (!keys.length) {
      const empty = document.createElement('div');
      empty.className = 'loot-panel__empty';
      empty.textContent = this.random ? 'Vylosuje se při prvním otevření — přidáním předmětu nastavíš pevný obsah' : 'Prázdné — hráč nic nenajde';
      this.list.appendChild(empty);
      return;
    }
    for (const itemKey of keys) {
      const def = ITEM_TYPES[itemKey] || {};
      const row = document.createElement('div');
      row.className = 'loot-panel__row';
      const icon = document.createElement('span');
      icon.className = 'loot-panel__icon';
      if (def.image) {
        const img = document.createElement('img');
        img.src = def.image;
        img.alt = '';
        img.draggable = false;
        icon.appendChild(img);
      } else {
        icon.textContent = def.icon || '';
      }
      const name = document.createElement('span');
      name.className = 'loot-panel__name';
      name.textContent = itemName(itemKey);
      const amount = document.createElement('span');
      amount.className = 'loot-panel__amount';
      amount.textContent = String(this.items[itemKey]);
      row.append(icon, name, this.button(itemKey, -1, '−', 'Ubrat kus'), amount, this.button(itemKey, 1, '+', 'Přidat kus'), this.button(itemKey, 0, '×', 'Odebrat úplně'));
      this.list.appendChild(row);
    }
  }

  buildGrades(grades, current) {
    this.grade.innerHTML = '';
    this.grade.hidden = !grades;
    for (const { key, label } of grades || []) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = `Kvalita: ${label}`;
      this.grade.appendChild(option);
    }
    if (grades) this.grade.value = current;
  }

  buildLocks(locks, current) {
    this.lock.hidden = !locks;
    if (!locks) return;
    this.lock.replaceChildren(...[{ key: '', label: 'Bez zámku' }, ...locks].map(({ key, label }) => new Option(label, key)));
    this.lock.value = current;
  }

  button(itemKey, step, text, title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.item = itemKey;
    button.dataset.step = String(step);
    button.textContent = text;
    button.title = title;
    return button;
  }

  buildAdd() {
    this.add.innerHTML = '';
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Přidat předmět…';
    this.add.appendChild(placeholder);
    for (const filter of BAG_FILTERS) {
      if (filter.key === 'all') continue;
      const keys = Object.keys(ITEM_TYPES).filter((itemKey) => bagFilterOf(itemKey) === filter.key && !this.items[itemKey]);
      if (!keys.length) continue;
      const group = document.createElement('optgroup');
      group.label = filter.label;
      for (const itemKey of keys.sort((a, b) => itemName(a).localeCompare(itemName(b), 'cs'))) {
        const option = document.createElement('option');
        option.value = itemKey;
        option.textContent = itemName(itemKey);
        group.appendChild(option);
      }
      this.add.appendChild(group);
    }
    this.add.value = '';
  }

  hide() {
    if (this.root) this.root.classList.remove('is-open');
  }

  get isOpen() {
    return Boolean(this.root && this.root.classList.contains('is-open'));
  }
}
