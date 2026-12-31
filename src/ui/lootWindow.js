// Okno kořisti — co je v truhle nebo u uloveného tvora a co si z toho hráč vezme.
// Kliknutí na předmět nebo „Vzít vše" jen ohlásí scéně, co hráč chce; obsah i popisek předmětu dodá hra.
import { ITEM_TYPES, isNamedItem } from '../data/catalogs/items.js';
import { itemIconElement } from './itemIcons.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { makeDraggable } from './draggable.js';
import ItemTooltip from './itemTooltip.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export default class LootWindow {

  constructor() {
    this.root = null;
    this.open = false;
    this.preview = false;
    this.onTake = null;
    this.onTakeAll = null;
    this.onClose = null;
    this.describe = null;
    this.tooltip = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = element('div', 'craft-pane loot-window');
    root.id = 'hud-loot';
    root.innerHTML = `
      <button type="button" class="pane-close" title="Zavřít (Esc)">${CRAFT_ICONS.close}</button>
      <div class="loot-head">
        <div class="pane-title"><span class="pane-title__gem"></span><span class="pane-title__text"></span><span class="pane-title__gem"></span></div>
      </div>
      <div class="loot-list"></div>
      <div class="loot-note"></div>
      <button type="button" class="pane-button loot-take-all">Vzít vše (E)</button>
    `;
    this.titleEl = root.querySelector('.pane-title__text');
    this.itemsEl = root.querySelector('.loot-list');
    this.noteEl = root.querySelector('.loot-note');
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    root.querySelector('.loot-take-all').addEventListener('click', () => {
      if (this.onTakeAll) this.onTakeAll();
    });
    (document.getElementById('hud-layer') || document.body).appendChild(root);
    makeDraggable(root, root.querySelector('.loot-head'));
    this.tooltip = new ItemTooltip(document.getElementById('hud-layer') || document.body);
    this.root = root;
    return root;
  }

  show(title, items, previewNote = '') {
    this.mount();
    this.preview = Boolean(previewNote);
    this.noteEl.textContent = previewNote;
    this.root.classList.toggle('is-preview', this.preview);
    this.titleEl.textContent = title;
    this.update(items);
    this.open = true;
    this.root.classList.add('is-open');
  }

  close() {
    if (!this.root) return;
    this.open = false;
    this.root.classList.remove('is-open');
    this.tooltip.hide();
    if (this.onClose) this.onClose();
  }

  update(items) {
    this.mount();
    this.tooltip.hide();
    this.itemsEl.replaceChildren(...(items || []).map(({ itemKey, amount }) => this.row(itemKey, amount)));
  }

  row(itemKey, amount) {
    const def = ITEM_TYPES[itemKey];
    const label = def ? def.displayName : itemKey;
    const row = element('button', 'loot-row');
    row.type = 'button';
    row.addEventListener('pointerenter', () => this.point(row, itemKey, amount));
    row.addEventListener('pointerleave', () => this.tooltip.hide());
    const cell = element('span', `bag-cell is-${def ? def.kind : 'item'}`);
    cell.appendChild(itemIconElement(itemKey, 'bag-cell__icon', amount));
    row.append(cell, element('span', `loot-row__name${isNamedItem(itemKey) ? ' is-named' : ''}`, label), element('span', 'loot-row__count', `× ${amount}`));
    row.addEventListener('click', () => {
      if (this.onTake && !this.preview) this.onTake(itemKey);
    });
    return row;
  }

  point(row, itemKey, amount) {
    const view = this.describe ? this.describe(itemKey, amount) : null;
    if (view && !this.preview) view.hint = amount > 1 ? 'Klik vezme všechny kusy' : 'Klik vezme';
    this.tooltip.show(row, view);
  }
}
