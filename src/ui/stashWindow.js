// Okno skrýše — vlevo obsah truhly, vpravo batoh hráče. Dvojklik nebo pravý klik přesune celý stoh, přetažení na druhou stranu
// se zeptá na počet kusů (se Shiftem bere vše). Samo nic nepočítá: obsah dodá scéna a přesun jí jen ohlásí.
import { BAG_FILTERS, ITEM_TYPES, bagFilterOf } from '../data/catalogs/items.js';
import { itemIconElement } from './itemIcons.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { STASH_DRAG_TYPES } from './dragTypes.js';
import { wearBar } from './itemWear.js';
import ItemTooltip from './itemTooltip.js';

const SIDES = {
  stash: { title: 'Skrýš', empty: 'Nic takového ve skrýši nemáš.' },
  bag: { title: 'Batoh', empty: 'Nic takového v batohu nemáš.' },
};

function element(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function kilos(value) {
  return String(Math.round(value * 10) / 10).replace('.', ',');
}

export default class StashWindow {

  constructor() {
    this.root = null;
    this.open = false;
    this.view = null;
    this.panes = {};
    this.tooltip = null;
    this.onMove = null;
    this.onClose = null;
    this.onGrab = null;
    this.describe = null;
  }

  mount() {
    if (this.root) return;
    const host = document.getElementById('hud-layer') || document.body;
    const root = element('div', 'craft-panes trade-panes');
    root.id = 'hud-stash';
    root.append(this.mountPane('stash', 'bag'), this.mountPane('bag', 'stash'));
    const close = element('button', 'pane-close', CRAFT_ICONS.close);
    close.type = 'button';
    close.title = 'Zavřít (Esc)';
    close.addEventListener('click', () => {
      if (this.onClose) this.onClose();
    });
    this.panes.bag.root.appendChild(close);
    root.addEventListener('pointerdown', (evt) => evt.stopPropagation());
    host.appendChild(root);
    this.tooltip = new ItemTooltip(host);
    this.root = root;
  }

  mountPane(side, other) {
    const root = element('div', `craft-pane stash-pane stash-pane--${side}`, `
      <div class="pane-title"><span class="pane-title__gem"></span><span>${SIDES[side].title}</span><span class="pane-title__gem"></span></div>
      <div class="inv-filters"></div>
      <div class="inv-grid trade-grid"></div>
      <div class="stash-foot"><span></span><strong></strong></div>
      <div class="trade-hint">Dvojklik přesune vše · přetažením vybereš počet</div>`);
    const pane = { root, filter: 'all', filterEls: new Map(), grid: root.querySelector('.inv-grid') };
    [pane.slotsEl, pane.loadEl] = root.querySelector('.stash-foot').children;
    for (const filter of BAG_FILTERS) {
      const button = element('button', 'inv-filter', filter.label);
      button.type = 'button';
      button.addEventListener('click', () => {
        pane.filter = filter.key;
        this.renderSide(side);
        pane.grid.scrollTop = 0;
      });
      pane.filterEls.set(filter.key, button);
      root.querySelector('.inv-filters').appendChild(button);
    }
    this.panes[side] = pane;
    this.watchDrop(root, other);
    return root;
  }

  watchDrop(pane, from) {
    const type = STASH_DRAG_TYPES[from];
    pane.addEventListener('dragover', (evt) => {
      if (!evt.dataTransfer.types.includes(type)) return;
      evt.preventDefault();
      evt.dataTransfer.dropEffect = 'move';
      pane.classList.add('is-drop');
    });
    pane.addEventListener('dragleave', (evt) => {
      if (!pane.contains(evt.relatedTarget)) pane.classList.remove('is-drop');
    });
    pane.addEventListener('drop', (evt) => {
      pane.classList.remove('is-drop');
      const key = evt.dataTransfer.getData(type);
      if (!key) return;
      evt.preventDefault();
      this.move(from, key, evt.shiftKey);
    });
  }

  show(view) {
    this.mount();
    for (const pane of Object.values(this.panes)) pane.filter = 'all';
    this.open = true;
    this.root.classList.add('is-open');
    this.update(view);
  }

  hide() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    this.tooltip.hide();
  }

  update(view) {
    this.view = view;
    this.renderSide('stash');
    this.renderSide('bag');
    const { weight, capacity } = view.load;
    this.panes.bag.loadEl.textContent = `${kilos(weight)} / ${kilos(capacity)} kg`;
    this.panes.bag.loadEl.classList.toggle('is-over', weight > capacity);
  }

  move(side, itemKey, whole) {
    if (this.onMove) this.onMove(side, itemKey, whole);
  }

  renderSide(side) {
    const pane = this.panes[side];
    const { layout, wear } = this.view[side];
    this.tooltip.hide();
    const groups = new Set(layout.filter(Boolean).map(([key]) => bagFilterOf(key)));
    for (const [key, button] of pane.filterEls) {
      button.classList.toggle('is-active', key === pane.filter);
      button.classList.toggle('is-empty', key !== 'all' && !groups.has(key));
    }
    const shown = layout.filter((entry) => pane.filter === 'all' || (entry && bagFilterOf(entry[0]) === pane.filter));
    const cells = shown.map((entry) => (entry ? this.cell(side, entry[0], entry[1], wear) : element('div', 'bag-cell is-empty')));
    if (!cells.length) cells.push(element('div', 'inv-empty', SIDES[side].empty));
    const scroll = pane.grid.scrollTop;
    pane.grid.replaceChildren(...cells);
    pane.grid.scrollTop = scroll;
    pane.slotsEl.textContent = `${layout.filter(Boolean).length} / ${layout.length} políček`;
  }

  cell(side, itemKey, amount, wear) {
    const { kind } = ITEM_TYPES[itemKey];
    const kept = side === 'bag' && kind === 'quest';
    const cell = element('div', `bag-cell is-${kind}${kept ? ' is-kept' : ''}`);
    cell.appendChild(itemIconElement(itemKey, 'bag-cell__icon'));
    if (amount > 1) cell.appendChild(element('span', 'bag-cell__count', String(amount)));
    const bar = wearBar(itemKey, wear, 'bag');
    if (bar) cell.appendChild(bar);
    cell.addEventListener('pointerenter', () => {
      if (this.describe) this.tooltip.show(cell, this.describe(side, itemKey, amount, wear));
    });
    cell.addEventListener('pointerleave', () => this.tooltip.hide());
    cell.addEventListener('dblclick', () => this.move(side, itemKey, true));
    cell.addEventListener('contextmenu', (evt) => {
      evt.preventDefault();
      this.move(side, itemKey, true);
    });
    cell.draggable = !kept;
    cell.addEventListener('dragstart', (evt) => {
      this.tooltip.hide();
      if (this.onGrab) this.onGrab();
      evt.dataTransfer.setData(STASH_DRAG_TYPES[side], itemKey);
      evt.dataTransfer.effectAllowed = 'move';
    });
    return cell;
  }
}
