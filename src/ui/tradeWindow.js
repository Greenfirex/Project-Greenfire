// Okno obchodu — vlevo zboží obchodníka, vpravo batoh hráče, uprostřed detail vybrané věci s cenou, počtem kusů a tlačítkem.
// Najetí věc ukáže uprostřed, klik ji tam podrží (klik vedle pustí), dvojklik koupí či prodá kus, přetažení mezi stranami se zeptá posuvníkem na počet kusů (onDropStack, scéna se zeptá).
// Obsah i ceny dodá scéna; obchod hlásí přes onTrade.
import { BAG_FILTERS, ITEM_TYPES, MONEY_ITEM, bagFilterOf } from '../data/catalogs/items.js';
import { effectSummary, loadEffect } from '../data/catalogs/effects.js';
import { itemIconElement } from './itemIcons.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { appendStatSections, itemStatSections } from './itemStats.js';
import { ringSvg } from './progressRing.js';
import { TRADE_BAG_DRAG_TYPE, TRADE_SHOP_DRAG_TYPE } from './dragTypes.js';

const SAY_MS = 2600;
const SHOP_SLOTS = 12;

function element(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function goldText(value) {
  return `${value} ${value === 1 ? 'zlaťák' : value >= 2 && value <= 4 ? 'zlaťáky' : 'zlaťáků'}`;
}

function kilos(value) {
  return String(Math.round(value * 10) / 10).replace('.', ',');
}

function itemName(key) {
  return ITEM_TYPES[key] ? ITEM_TYPES[key].displayName : key;
}

function coin(value, short = false) {
  const node = element('span', `trade-coin${short ? ' is-short' : ''}`);
  node.append(itemIconElement(MONEY_ITEM, 'trade-coin__icon'), String(value));
  return node;
}

export default class TradeWindow {

  constructor() {
    this.root = null;
    this.open = false;
    this.view = null;
    this.selected = null;
    this.hovered = null;
    this.qty = 1;
    this.bagFilter = 'all';
    this.sayTimer = null;
    this.onTrade = null;
    this.onDropStack = null;
    this.onClose = null;
    this.onGrab = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = element('div', 'craft-panes trade-panes');
    root.id = 'hud-trade';
    root.innerHTML = `
      <div class="craft-pane trade-pane trade-pane--shop">
        <div class="pane-title"><span class="pane-title__gem"></span><span class="pane-title__text"></span><span class="pane-title__gem"></span></div>
        <div class="inv-grid trade-grid"></div>
        <div class="trade-purse"></div>
        <div class="trade-hint">Klik vybere · dvojklik koupí kus · přetažením do batohu koupíš celý stoh</div>
      </div>
      <div class="craft-pane trade-pane trade-pane--mid">
        <div class="trade-say"></div>
        <div class="craft-detail trade-detail"></div>
      </div>
      <div class="craft-pane trade-pane trade-pane--bag">
        <button type="button" class="pane-close" title="Zavřít (Esc)">${CRAFT_ICONS.close}</button>
        <div class="trade-bag-head">
          <div class="pane-title"><span class="pane-title__gem"></span><span>Batoh</span><span class="pane-title__gem"></span></div>
        </div>
        <div class="inv-filters"></div>
        <div class="inv-grid trade-grid"></div>
        <div class="trade-purse"></div>
        <div class="trade-hint">Klik vybere · dvojklik prodá kus · přetažením k obchodníkovi prodáš celý stoh</div>
      </div>`;
    this.shopPane = root.querySelector('.trade-pane--shop');
    this.bagPane = root.querySelector('.trade-pane--bag');
    this.titleEl = root.querySelector('.trade-pane--shop .pane-title__text');
    this.shopGrid = this.shopPane.querySelector('.trade-grid');
    this.bagGrid = this.bagPane.querySelector('.trade-grid');
    this.shopPurseEl = this.shopPane.querySelector('.trade-purse');
    this.bagPurseEl = this.bagPane.querySelector('.trade-purse');
    this.filtersEl = root.querySelector('.inv-filters');
    this.sayEl = root.querySelector('.trade-say');
    this.detailEl = root.querySelector('.trade-detail');
    for (const grid of [this.shopGrid, this.bagGrid]) grid.addEventListener('pointerleave', () => this.hover(null));
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    root.addEventListener('pointerdown', (evt) => evt.stopPropagation());
    root.addEventListener('click', (evt) => {
      if (!evt.target.closest('.trade-cell, button, .trade-pane--mid')) this.unselect();
    });
    this.mountFilters();
    this.watchDrop(this.bagPane, TRADE_SHOP_DRAG_TYPE, 'buy');
    this.watchDrop(this.shopPane, TRADE_BAG_DRAG_TYPE, 'sell');
    (document.getElementById('hud-layer') || document.body).appendChild(root);
    this.root = root;
    return root;
  }

  mountFilters() {
    this.filterEls = new Map();
    for (const filter of BAG_FILTERS) {
      const button = element('button', 'inv-filter', filter.label);
      button.type = 'button';
      button.addEventListener('click', () => {
        this.bagFilter = filter.key;
        this.renderBag();
        this.bagGrid.scrollTop = 0;
      });
      this.filterEls.set(filter.key, button);
      this.filtersEl.appendChild(button);
    }
  }

  watchDrop(pane, type, side) {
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
      this.selected = { side: side === 'buy' ? 'shop' : 'bag', key };
      this.qty = 1;
      this.renderDetail();
      if (this.onDropStack) this.onDropStack(side, key);
    });
  }

  show(view) {
    this.mount();
    this.selected = null;
    this.hovered = null;
    this.qty = 1;
    this.bagFilter = 'all';
    this.sayEl.classList.remove('is-on');
    this.open = true;
    this.root.classList.add('is-open');
    this.update(view);
    const first = view.shop.find((entry) => entry.amount > 0);
    if (first) this.select('shop', first.key);
  }

  close() {
    if (!this.hide()) return;
    if (this.onClose) this.onClose();
  }

  hide() {
    if (!this.root || !this.open) return false;
    this.open = false;
    this.root.classList.remove('is-open');
    clearTimeout(this.sayTimer);
    return true;
  }

  update(view) {
    if (!this.root) return;
    this.view = view;
    this.hovered = null;
    this.titleEl.textContent = view.name;
    this.renderPurse(this.shopPurseEl, view.merchantGold);
    this.renderPurse(this.bagPurseEl, view.gold);
    if (this.selected && !this.entry(this.selected.side, this.selected.key)) this.selected = null;
    this.renderShop();
    this.renderBag();
    this.renderDetail();
  }

  renderPurse(node, gold) {
    node.title = goldText(gold);
    node.replaceChildren(itemIconElement(MONEY_ITEM, 'trade-purse__icon', gold), String(gold));
  }

  say(text) {
    if (!this.root || !text) return;
    this.sayEl.textContent = `„${text}“`;
    this.sayEl.classList.remove('is-on');
    void this.sayEl.offsetWidth;
    this.sayEl.classList.add('is-on');
    clearTimeout(this.sayTimer);
    this.sayTimer = setTimeout(() => this.sayEl.classList.remove('is-on'), SAY_MS);
  }

  entry(side, key) {
    const list = side === 'shop' ? this.view.shop : this.view.bag;
    return list.find((item) => item && item.key === key) || null;
  }

  select(side, key) {
    if (this.selected && this.selected.side === side && this.selected.key === key) return;
    this.selected = { side, key };
    this.qty = 1;
    this.renderShop();
    this.renderBag();
    this.renderDetail();
    this.detailEl.classList.remove('is-fresh');
    void this.detailEl.offsetWidth;
    this.detailEl.classList.add('is-fresh');
  }

  unselect() {
    if (!this.selected) return;
    this.selected = null;
    this.qty = 1;
    this.renderShop();
    this.renderBag();
    this.renderDetail();
  }

  hover(target) {
    const before = this.shown();
    this.hovered = target;
    const after = this.shown();
    if ((before && before.side) !== (after && after.side) || (before && before.key) !== (after && after.key)) this.renderDetail();
  }

  shown() {
    const hovered = this.hovered;
    return hovered && this.entry(hovered.side, hovered.key) ? hovered : this.selected;
  }

  limit(side, item) {
    if (side === 'bag') return item.price > 0 ? Math.min(item.amount, Math.floor(this.view.merchantGold / item.price)) : 0;
    if (!item.room || item.price <= 0) return 0;
    return Math.min(item.amount, Math.floor(this.view.gold / item.price));
  }

  cell(side, item) {
    const def = ITEM_TYPES[item.key];
    const max = this.limit(side, item);
    const picked = this.selected && this.selected.side === side && this.selected.key === item.key;
    const cell = element('div', `bag-cell trade-cell is-${def ? def.kind : 'item'}${max ? '' : ' is-off'}${picked ? ' is-picked' : ''}`);
    cell.appendChild(itemIconElement(item.key, 'bag-cell__icon'));
    if (item.amount > 1) cell.appendChild(element('span', 'bag-cell__count', String(item.amount)));
    if (side === 'bag' && item.wanted) cell.appendChild(element('span', 'trade-cell__want', '✦'));
    let tag = item.price > 0 ? String(item.price) : '–';
    if (side === 'shop' && !item.amount) tag = 'ráno';
    cell.appendChild(element('span', 'trade-cell__price', tag));
    cell.title = itemName(item.key);
    cell.addEventListener('pointerenter', () => this.hover({ side, key: item.key }));
    cell.addEventListener('pointerleave', () => this.hover(null));
    cell.addEventListener('click', () => this.select(side, item.key));
    cell.addEventListener('dblclick', () => {
      if (max && this.onTrade) this.onTrade(side === 'shop' ? 'buy' : 'sell', item.key, 1);
    });
    if (max) {
      cell.draggable = true;
      cell.addEventListener('dragstart', (evt) => {
        this.hover(null);
        if (this.onGrab) this.onGrab();
        evt.dataTransfer.setData(side === 'shop' ? TRADE_SHOP_DRAG_TYPE : TRADE_BAG_DRAG_TYPE, item.key);
        evt.dataTransfer.effectAllowed = 'move';
      });
    }
    return cell;
  }

  renderShop() {
    const cells = this.view.shop.map((item) => this.cell('shop', item));
    for (let i = cells.length; i < SHOP_SLOTS; i += 1) cells.push(element('div', 'bag-cell is-empty'));
    this.shopGrid.replaceChildren(...cells);
  }

  renderBag() {
    const filter = this.bagFilter;
    const counts = new Map();
    for (const item of this.view.bag) {
      if (item) counts.set(bagFilterOf(item.key), (counts.get(bagFilterOf(item.key)) || 0) + 1);
    }
    for (const [key, button] of this.filterEls) {
      button.classList.toggle('is-active', key === filter);
      button.classList.toggle('is-empty', key !== 'all' && !counts.get(key));
    }
    const cells = [];
    for (const item of this.view.bag) {
      if (filter !== 'all' && (!item || bagFilterOf(item.key) !== filter)) continue;
      cells.push(item ? this.cell('bag', item) : element('div', 'bag-cell is-empty'));
    }
    if (!cells.length) cells.push(element('div', 'inv-empty', 'Nic takového v batohu nemáš.'));
    const scroll = this.bagGrid.scrollTop;
    this.bagGrid.replaceChildren(...cells);
    this.bagGrid.scrollTop = scroll;
  }

  renderDetail() {
    const picked = this.shown();
    const item = picked ? this.entry(picked.side, picked.key) : null;
    if (!item) {
      this.detailEl.replaceChildren(element('div', 'trade-empty', `Vyber si věc vlevo u obchodníka, nebo vpravo ve svém batohu.`));
      return;
    }
    const buying = picked.side === 'shop';
    const max = this.limit(picked.side, item);
    const locked = this.selected && this.selected.side === picked.side && this.selected.key === picked.key;
    const qty = locked ? Math.max(1, Math.min(this.qty, max || 1)) : 1;
    const def = ITEM_TYPES[item.key] || {};
    const detail = document.createDocumentFragment();

    detail.appendChild(element('div', 'trade-side', buying ? `${this.view.name} prodává` : `Prodáváš: ${this.view.name}`));
    const top = element('div', 'craft-top');
    const hero = element('div', 'pane-hero', ringSvg());
    hero.appendChild(itemIconElement(item.key, 'pane-hero__pic'));
    top.appendChild(hero);
    top.appendChild(element('div', 'craft-name')).textContent = itemName(item.key);
    if (def.description) top.appendChild(element('div', 'craft-desc')).textContent = def.description;
    detail.appendChild(top);

    const sections = itemStatSections(item.key, 1);
    if (sections.length) appendStatSections(detail.appendChild(element('div', 'craft-stats')), sections);

    const price = element('div', 'pane-section');
    price.appendChild(element('div', 'pane-label', buying ? 'Cena' : 'Výkupní cena'));
    const row = element('div', 'trade-price');
    const each = element('div');
    each.appendChild(element('b')).appendChild(item.price > 0 ? coin(item.price) : document.createTextNode('–'));
    each.append('za kus');
    const stock = element('div');
    stock.appendChild(element('b')).textContent = String(item.amount);
    stock.append(buying ? 'má na prodej' : 'máš u sebe');
    row.append(each, stock);
    price.appendChild(row);
    if (!buying && item.wanted) price.appendChild(element('div', 'trade-want', '✦ Tohle shání, zaplatí víc'));
    detail.appendChild(price);

    const foot = element('div', 'craft-foot');
    if (max > 1) foot.appendChild(this.qtyRow(qty, max));
    const button = element('button', 'pane-button');
    button.type = 'button';
    button.textContent = `${buying ? 'Koupit' : 'Prodat'}${qty > 1 ? ` ${qty}×` : ''}`;
    button.disabled = !max;
    button.addEventListener('click', () => {
      if (this.onTrade) this.onTrade(buying ? 'buy' : 'sell', item.key, qty);
    });
    foot.appendChild(button);
    foot.appendChild(this.sumLine(item, buying, qty, max));
    if (buying && max) {
      const load = this.view.load;
      const after = load.weight + (def.weight || 0) * qty;
      const stage = loadEffect(after, load.capacity);
      if (stage) {
        foot.appendChild(element('div', 'trade-warn', `Poneseš ${kilos(after)} / ${kilos(load.capacity)} kg: ${effectSummary(stage)}`));
      }
    }
    detail.appendChild(foot);
    this.detailEl.replaceChildren(detail);
  }

  sumLine(item, buying, qty, max) {
    const line = element('div', 'trade-sum');
    const gold = this.view.gold;
    if (!max) {
      line.classList.add('is-bad');
      if (!buying) line.textContent = item.price > 0 ? `${this.view.name} na to nemá. Ráno bude mít zase` : `${this.view.name} tohle nekoupí`;
      else if (!item.amount) line.textContent = 'Došlo. Zásoby doplní zítra ráno';
      else if (!item.room) line.textContent = 'Batoh je plný';
      else line.textContent = `Chybí ti ${goldText(item.price - gold)}`;
      return line;
    }
    const total = item.price * qty;
    if (buying) line.append('Zaplatíš ', coin(total), ` · zbyde ti ${gold - total}`);
    else line.append('Dostaneš ', coin(total), ` · budeš mít ${gold + total}`);
    return line;
  }

  qtyRow(qty, max) {
    const row = element('div', 'craft-qty');
    const step = (delta, icon, off) => {
      const button = element('button', 'craft-qty__step', icon);
      button.type = 'button';
      button.disabled = off;
      button.addEventListener('click', () => {
        this.qty = Math.max(1, Math.min(max, qty + delta));
        this.renderDetail();
      });
      return button;
    };
    row.appendChild(step(-1, CRAFT_ICONS.minus, qty <= 1));
    row.appendChild(element('span', 'craft-qty__value', String(qty)));
    row.appendChild(step(1, CRAFT_ICONS.plus, qty >= max));
    const all = element('button', `craft-qty__all${qty === max ? ' is-on' : ''}`, `Vše (${max})`);
    all.type = 'button';
    all.addEventListener('click', () => {
      this.qty = max;
      this.renderDetail();
    });
    row.appendChild(all);
    return row;
  }
}
