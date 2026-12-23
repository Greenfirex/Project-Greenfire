// Kniha postavy se záložkami: Výbava (I) — postava s výbavou a batoh, Postava (C) — vlastnosti a boj, Dovednosti (K).
// Jen zobrazuje a hlásí callbacky; co hráč nese, má na sobě a umí, drží systémy scény. Popisek předmětu kreslí itemTooltip.js.
import { EQUIP_SLOTS, ITEM_TYPES, BAG_FILTERS, MONEY_ITEM, bagFilterOf, barKeyForItem, toolForItem, getTool } from '../data/catalogs/items.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';
import { damageText, normalizeRange } from '../utils/combatRoll.js';
import { fillIcon, fillItemIcon, itemIconElement } from './itemIcons.js';
import { wearDragType, SLOT_DRAG_TYPE, BAG_DRAG_TYPE, HAND_DRAG_TYPE, BAR_DRAG_TYPE } from './dragTypes.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { PANEL_ICONS } from './panelIcons.js';
import { decimal } from './itemStats.js';
import ItemTooltip from './itemTooltip.js';
import { emptySlotTipView, itemTipView } from './itemTipViews.js';
import { wearSign, wearBar, refreshWearBars } from './itemWear.js';
import CharacterStats from './characterStats.js';
import SkillsPages from './skillsPages.js';
import { slotKey } from './hotbar.js';

const TABS = [
  { key: 'gear', label: 'Výbava', hotkey: 'I', icon: PANEL_ICONS.bag },
  { key: 'stats', label: 'Postava', hotkey: 'C', icon: PANEL_ICONS.character },
  { key: 'skills', label: 'Dovednosti', hotkey: 'K', icon: PANEL_ICONS.skills },
];
const COMPARED_STATS = ['attack', 'defense', 'damage', 'armor'];
const TURN_PER_PIXEL = -0.012;
const SLOT_COLUMNS = { left: ['head', 'amulet', 'chest', 'legs'], right: ['hands', 'ring', 'feet', 'accessory'], bottom: ['weapon', 'offhand'] };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function statScore(value) {
  if (Array.isArray(value)) {
    const [low, high] = normalizeRange(value);
    return (low + high) / 2;
  }
  return Number(value) || 0;
}

function statText(value) {
  if (Array.isArray(value)) return damageText(value);
  return value === undefined || value === null || value === '' ? '—' : decimal(value);
}

function kilos(value) {
  return (Number(value) || 0).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
}

export default class CharacterPanel {

  constructor() {
    this.root = null;
    this.open = false;
    this.tab = 'gear';
    this.bagFilter = 'all';
    this.wear = {};
    this.wearSign = wearSign({}, false);
    this.bagLayout = [];
    this.bar = [];
    this.filterEls = new Map();
    this.slotEls = new Map();
    this.chipEls = new Map();
    this.portraitCanvas = null;
    this.equipped = {};
    this.preview = null;
    this.pointedKey = null;
    this.characterData = null;
    this.lastInventorySignature = '';
    this.onClose = null;
    this.onTab = null;
    this.onEquip = null;
    this.onUse = null;
    this.onUnequip = null;
    this.onMove = null;
    this.onClearBar = null;
    this.onPreview = null;
    this.onGrab = null;
    this.onDrop = null;
    this.dropping = false;
    this.onSpendPoints = null;
    this.onTurn = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = element('div', 'journal-panes character-book');
    root.id = 'hud-character-panel';
    root.innerHTML = `
      <div class="journal-book">
        <div class="journal-tabs"></div>
        <button type="button" class="pane-close" title="Zavřít (Esc)">${CRAFT_ICONS.close}</button>
        <div class="char-tab" data-tab="gear">
          <div class="journal-pane char-pane--doll">
            <div class="pane-title"><span class="pane-title__gem"></span><span>Na sobě</span><span class="pane-title__gem"></span></div>
            <div class="char-doll"></div>
            <div class="char-chips char-chips--4"></div>
          </div>
          <div class="journal-spine"></div>
          <div class="journal-pane char-pane--bag">
            <div class="char-bag-head">
              <div class="pane-title"><span class="pane-title__gem"></span><span>Batoh</span><span class="pane-title__gem"></span></div>
            </div>
            <div class="char-bag-bar">
              <div class="inv-filters"></div>
              <span class="char-gold" title="Zlaťáky"><span class="char-gold__icon"></span><span class="char-gold__value"></span></span>
              <button type="button" class="char-drop" title="Zahodit: přetáhni sem věc, nebo klikni a vyber ji (pravé tlačítko zruší). Se Shiftem celý stoh bez ptaní">${PANEL_ICONS.drop}</button>
            </div>
            <div class="inv-grid"></div>
            <div class="char-load">
              <div class="char-load__row"><span>Nosnost</span><span class="char-load__slots"></span><strong class="char-load__value"></strong></div>
              <div class="char-bar"><span class="char-bar__fill"></span></div>
            </div>
          </div>
        </div>
        <div class="char-tab" data-tab="stats">
          <div class="journal-pane char-pane--sheet"></div>
          <div class="journal-spine"></div>
          <div class="journal-pane char-pane--combat"></div>
        </div>
        <div class="char-tab" data-tab="skills">
          <div class="journal-pane journal-pane--index"></div>
          <div class="journal-spine"></div>
          <div class="journal-pane journal-pane--page"></div>
        </div>
      </div>`;
    const book = root.querySelector('.journal-book');
    this.tabsEl = root.querySelector('.journal-tabs');
    this.tabEls = new Map([...root.querySelectorAll('.char-tab')].map((node) => [node.dataset.tab, node]));
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    this.tooltip = new ItemTooltip(book);
    this.mountDoll(root.querySelector('.char-doll'));
    this.mountChips(root.querySelector('.char-chips--4'));
    this.mountBag(root);
    this.stats = new CharacterStats(root.querySelector('.char-pane--sheet'), root.querySelector('.char-pane--combat'));
    this.stats.onSpendPoints = (pending) => {
      if (this.onSpendPoints) this.onSpendPoints(pending);
    };
    const skillsTab = this.tabEls.get('skills');
    this.skills = new SkillsPages(skillsTab.querySelector('.journal-pane--index'), skillsTab.querySelector('.journal-pane--page'));
    (document.getElementById('hud-layer') || document.body).appendChild(root);
    this.root = root;
    this.mountTabs();
    this.paintTabs();
    return root;
  }

  mountDoll(doll) {
    const portrait = element('div', 'char-portrait');
    this.portraitCanvas = element('canvas', 'char-portrait__canvas');
    portrait.appendChild(this.portraitCanvas);
    portrait.title = 'Tažením otočíš postavu';
    this.watchTurn(portrait);
    doll.appendChild(portrait);
    for (const [side, keys] of Object.entries(SLOT_COLUMNS)) {
      const column = element('div', `char-slots char-slots--${side}`);
      for (const key of keys) column.appendChild(this.slotButton(EQUIP_SLOTS.find((slot) => slot.key === key)));
      doll.appendChild(column);
    }
    this.paintSlots();
  }

  watchTurn(portrait) {
    let lastX = null;
    portrait.addEventListener('pointerdown', (evt) => {
      if (evt.button !== 0) return;
      lastX = evt.clientX;
      portrait.setPointerCapture(evt.pointerId);
      portrait.classList.add('is-turning');
    });
    portrait.addEventListener('pointermove', (evt) => {
      if (lastX === null) return;
      if (this.onTurn) this.onTurn((evt.clientX - lastX) * TURN_PER_PIXEL);
      lastX = evt.clientX;
    });
    const stop = () => {
      lastX = null;
      portrait.classList.remove('is-turning');
    };
    portrait.addEventListener('pointerup', stop);
    portrait.addEventListener('pointercancel', stop);
  }

  slotButton(slot) {
    const btn = element('button', 'equip-slot is-empty');
    btn.type = 'button';
    btn.dataset.slot = slot.key;
    const icon = element('span', 'equip-slot__icon');
    btn.append(icon, element('span', 'equip-slot__name', slot.label));
    this.watchSlot(btn, slot);
    btn.addEventListener('pointerenter', () => {
      const itemKey = this.equipped[slot.key];
      this.pointedKey = itemKey || null;
      const tip = itemKey ? itemTipView(itemKey, this.tipContext(1, true)) : emptySlotTipView(slot, this.characterData);
      if (slot.key === 'offhand' && this.handLock) {
        tip.tag = 'Druhá ruka je obsazená';
        tip.warn = `${this.handLock} vyžaduje obě ruce.`;
        tip.hint = itemKey ? 'Po schování zbraně se předmět vrátí do ruky.' : 'Nejdřív schovej zbraň.';
      } else if (slot.key === 'offhand' && this.twoHanded) {
        tip.tag = 'Volná do tasení';
        tip.hint = 'Při tasení se druhá ruka zamkne a pochodeň se dočasně schová. Štít s obouruční zbraní nasadit nejde.';
      }
      this.tooltip.show(btn, tip);
    });
    btn.addEventListener('pointerleave', () => {
      this.pointedKey = null;
      this.tooltip.hide();
    });
    const takeOff = (evt) => {
      evt.preventDefault();
      if (!btn.disabled && this.equipped[slot.key] && this.onUnequip) this.onUnequip(slot.key);
    };
    btn.addEventListener('contextmenu', takeOff);
    btn.addEventListener('dblclick', takeOff);
    this.slotEls.set(slot.key, { btn, icon, slot });
    return btn;
  }

  mountChips(grid) {
    for (const key of COMPARED_STATS) {
      const chip = element('div', 'char-chip');
      chip.title = PLAYER_STAT_INFO[key].text || '';
      const value = element('strong', '', '—');
      chip.append(element('span', 'char-chip__label', PLAYER_STAT_INFO[key].label), value);
      grid.appendChild(chip);
      this.chipEls.set(key, value);
    }
  }

  mountBag(root) {
    this.goldEl = root.querySelector('.char-gold__value');
    fillItemIcon(root.querySelector('.char-gold__icon'), MONEY_ITEM);
    this.itemsEl = root.querySelector('.inv-grid');
    this.loadSlotsEl = root.querySelector('.char-load__slots');
    this.loadValueEl = root.querySelector('.char-load__value');
    this.loadFill = root.querySelector('.char-load .char-bar__fill');
    const filtersEl = root.querySelector('.inv-filters');
    for (const filter of BAG_FILTERS) {
      const btn = element('button', 'inv-filter', filter.label);
      btn.type = 'button';
      btn.tabIndex = -1;
      btn.classList.toggle('is-active', filter.key === this.bagFilter);
      btn.addEventListener('mousedown', (evt) => evt.preventDefault());
      btn.addEventListener('click', () => this.setBagFilter(filter.key));
      filtersEl.appendChild(btn);
      this.filterEls.set(filter.key, btn);
    }
    this.watchGridDrop(this.itemsEl);
    this.mountDropButton(root.querySelector('.char-drop'));
    root.addEventListener('contextmenu', (evt) => {
      if (!this.dropping) return;
      evt.preventDefault();
      this.setDropping(false);
    });
    this.watchWorldDrop();
  }

  mountDropButton(button) {
    this.dropButton = button;
    button.addEventListener('mousedown', (evt) => evt.preventDefault());
    button.addEventListener('click', () => this.setDropping(!this.dropping));
    button.addEventListener('dragover', (evt) => {
      if (!evt.dataTransfer.types.includes(BAG_DRAG_TYPE)) return;
      evt.preventDefault();
      button.classList.add('is-drop');
    });
    button.addEventListener('dragleave', () => button.classList.remove('is-drop'));
    button.addEventListener('drop', (evt) => {
      button.classList.remove('is-drop');
      evt.preventDefault();
      this.dropDragged(evt);
    });
  }

  watchWorldDrop() {
    const onWorld = (evt) => evt.target instanceof HTMLCanvasElement && evt.dataTransfer.types.includes(BAG_DRAG_TYPE);
    document.addEventListener('dragover', (evt) => {
      if (!this.open || !onWorld(evt)) return;
      evt.preventDefault();
      evt.dataTransfer.dropEffect = 'move';
    });
    document.addEventListener('drop', (evt) => {
      if (!this.open || evt.defaultPrevented || !onWorld(evt)) return;
      evt.preventDefault();
      this.dropDragged(evt);
    });
  }

  dropDragged(evt) {
    const from = evt.dataTransfer.getData(BAG_DRAG_TYPE);
    const entry = from === '' ? null : this.bagLayout[Number(from)];
    if (entry && this.onDrop) this.onDrop(entry[0], evt.shiftKey);
  }

  setDropping(on) {
    this.dropping = Boolean(on);
    if (!this.root) return;
    this.root.classList.toggle('is-dropping', this.dropping);
    this.dropButton.classList.toggle('is-active', this.dropping);
  }

  show(tab = this.tab) {
    this.mount();
    this.open = true;
    this.root.classList.add('is-open');
    this.tab = tab;
    this.paintTabs();
  }

  setTab(tab) {
    if (this.tab === tab) return;
    this.tab = tab;
    this.pointedKey = null;
    this.tooltip.hide();
    this.setDropping(false);
    this.paintTabs();
    if (this.onTab) this.onTab(tab);
  }

  close() {
    if (!this.root || !this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    this.setDropping(false);
    this.pointedKey = null;
    this.tooltip.hide();
    this.setPreview(null);
    this.stats.reset();
    if (this.root.contains(document.activeElement)) document.activeElement.blur();
    if (this.onClose) this.onClose();
  }

  mountTabs() {
    this.tabButtons = new Map();
    for (const tab of TABS) {
      const button = element('button', 'journal-tab');
      button.type = 'button';
      button.title = `${tab.label} (${tab.hotkey})`;
      const icon = element('span', 'journal-tab__icon');
      icon.innerHTML = tab.icon;
      const news = element('span', 'journal-tab__news');
      button.append(icon, element('span', 'journal-tab__label', `${tab.label} · ${tab.hotkey}`), news);
      button.addEventListener('click', () => this.setTab(tab.key));
      this.tabsEl.appendChild(button);
      this.tabButtons.set(tab.key, { button, news });
    }
  }

  paintTabs() {
    if (!this.root) return;
    for (const [key, node] of this.tabEls) node.classList.toggle('is-on', key === this.tab);
    const data = this.characterData || {};
    const fresh = { stats: Number(data.points) > 0, skills: Number(data.skillPoints) > 0 };
    for (const [key, { button, news }] of this.tabButtons) {
      button.classList.toggle('is-on', key === this.tab);
      news.hidden = !fresh[key];
    }
  }

  tipContext(amount, worn) {
    return {
      amount,
      worn,
      equipped: this.equipped,
      data: this.characterData,
      preview: this.preview,
      wear: this.wear,
    };
  }

  watchSlot(btn, slot) {
    const wanted = wearDragType(slot.key);
    btn.addEventListener('dragover', (evt) => {
      if (btn.disabled || !evt.dataTransfer.types.includes(wanted)) return;
      evt.preventDefault();
      btn.classList.add('is-drop');
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('is-drop'));
    btn.addEventListener('drop', (evt) => {
      btn.classList.remove('is-drop');
      const itemKey = evt.dataTransfer.getData(wanted);
      if (btn.disabled || !itemKey) return;
      evt.preventDefault();
      if (this.onEquip) this.onEquip(itemKey, slot.key);
    });
    btn.addEventListener('dragstart', (evt) => {
      if (btn.disabled || !this.equipped[slot.key]) {
        evt.preventDefault();
        return;
      }
      this.tooltip.hide();
      if (this.onGrab) this.onGrab();
      evt.dataTransfer.setData(SLOT_DRAG_TYPE, slot.key);
      const tool = toolForItem(this.equipped[slot.key]);
      if (tool) evt.dataTransfer.setData(HAND_DRAG_TYPE, tool);
      evt.dataTransfer.effectAllowed = 'move';
    });
  }

  setEquipment(slots, handLock = null, twoHanded = false) {
    this.twoHanded = twoHanded;
    this.handLock = handLock;
    this.equipped = { ...(slots || {}) };
    this.paintSlots();
  }

  paintSlots() {
    for (const { btn, icon, slot } of this.slotEls.values()) {
      const itemKey = this.equipped[slot.key];
      btn.classList.toggle('is-empty', !itemKey);
      btn.disabled = slot.key === 'offhand' && Boolean(this.handLock);
      if (slot.key === 'offhand') {
        btn.classList.toggle('is-reserved', this.twoHanded && !btn.disabled);
        const label = btn.disabled ? 'Zamčeno' : this.twoHanded ? 'Do tasení' : slot.label;
        btn.querySelector('.equip-slot__name').textContent = label;
        btn.setAttribute('aria-label', label === slot.label ? label : `${slot.label} · ${label}`);
      }
      btn.draggable = Boolean(itemKey) && !btn.disabled;
      if (itemKey) fillItemIcon(icon, itemKey);
      else fillIcon(icon, slot.image, slot.icon);
      const old = btn.querySelector('.item-wear');
      if (old) old.remove();
      const bar = itemKey ? wearBar(itemKey, this.wear) : null;
      if (bar) btn.appendChild(bar);
    }
  }

  markSlot(slotKey) {
    for (const { btn, slot } of this.slotEls.values()) btn.classList.toggle('is-target', slot.key === slotKey);
  }

  watchGridDrop(target) {
    target.addEventListener('dragover', (evt) => {
      const types = evt.dataTransfer.types;
      if (!types.includes(SLOT_DRAG_TYPE) && !types.includes(BAR_DRAG_TYPE)) return;
      evt.preventDefault();
      target.classList.toggle('is-drop', types.includes(BAR_DRAG_TYPE) || !evt.target.closest('.bag-cell'));
    });
    target.addEventListener('dragleave', () => target.classList.remove('is-drop'));
    target.addEventListener('drop', (evt) => {
      target.classList.remove('is-drop');
      const slot = evt.dataTransfer.getData(SLOT_DRAG_TYPE);
      const bar = evt.dataTransfer.getData(BAR_DRAG_TYPE);
      if (!slot && bar === '') return;
      evt.preventDefault();
      if (slot && this.onUnequip) this.onUnequip(slot);
      if (bar !== '' && this.onClearBar) this.onClearBar(Number(bar));
    });
  }

  watchMoveDrop(cell, index) {
    cell.addEventListener('dragover', (evt) => {
      const types = evt.dataTransfer.types;
      if (!types.includes(BAG_DRAG_TYPE) && !types.includes(SLOT_DRAG_TYPE)) return;
      evt.preventDefault();
      cell.classList.add('is-drop');
    });
    cell.addEventListener('dragleave', () => cell.classList.remove('is-drop'));
    cell.addEventListener('drop', (evt) => {
      cell.classList.remove('is-drop');
      const slot = evt.dataTransfer.getData(SLOT_DRAG_TYPE);
      if (slot) {
        evt.preventDefault();
        evt.stopPropagation();
        this.itemsEl.classList.remove('is-drop');
        if (this.onUnequip) this.onUnequip(slot, index);
        return;
      }
      const from = evt.dataTransfer.getData(BAG_DRAG_TYPE);
      if (from === '') return;
      evt.preventDefault();
      if (this.onMove) this.onMove(Number(from), index);
    });
  }

  hoverItem(cell, key, amount) {
    const def = ITEM_TYPES[key];
    this.pointedKey = key;
    this.markSlot(getTool(toolForItem(key))?.offHand && !this.handLock ? 'offhand' : def?.slot);
    this.setPreview(this.onPreview ? this.onPreview(key) : null);
    this.tooltip.show(cell, itemTipView(key, this.tipContext(amount, false)));
  }

  pointedBarItem() {
    return this.open && this.pointedKey ? { barKey: barKeyForItem(this.pointedKey) } : null;
  }

  leaveItem() {
    this.pointedKey = null;
    this.markSlot(null);
    this.setPreview(null);
    this.tooltip.hide();
  }

  emptyCell(index) {
    const cell = element('div', 'bag-cell is-empty');
    cell.appendChild(element('span', 'bag-cell__icon'));
    cell.dataset.index = String(index);
    this.watchMoveDrop(cell, index);
    return cell;
  }

  itemCell(key, amount, index) {
    const def = ITEM_TYPES[key] || null;
    const cell = element('div', `bag-cell is-${def ? def.kind : 'item'}`);
    cell.draggable = true;
    cell.append(itemIconElement(key, 'bag-cell__icon', amount));
    if (amount > 1) cell.appendChild(element('span', 'bag-cell__count', String(amount)));
    const barKey = barKeyForItem(key);
    const barIndex = barKey ? this.bar.indexOf(barKey) : -1;
    if (barIndex >= 0) cell.appendChild(element('span', 'bag-cell__bar', slotKey(barIndex)));
    const bar = wearBar(key, this.wear, 'bag');
    if (bar) cell.appendChild(bar);
    cell.dataset.index = String(index);
    cell.addEventListener('pointerenter', () => this.hoverItem(cell, key, amount));
    cell.addEventListener('pointerleave', () => this.leaveItem());
    const use = (evt) => {
      evt.preventDefault();
      if (this.dropping) this.setDropping(false);
      else if (this.onUse) this.onUse(key);
    };
    cell.addEventListener('contextmenu', use);
    cell.addEventListener('dblclick', use);
    cell.addEventListener('click', (evt) => {
      if (!this.dropping) return;
      this.setDropping(false);
      if (this.onDrop) this.onDrop(key, evt.shiftKey);
    });
    const slot = getTool(toolForItem(key))?.offHand ? 'offhand' : def?.slot;
    const tool = barKeyForItem(key);
    cell.addEventListener('dragstart', (evt) => {
      this.tooltip.hide();
      if (this.onGrab) this.onGrab();
      evt.dataTransfer.setData(BAG_DRAG_TYPE, String(index));
      if (slot) evt.dataTransfer.setData(wearDragType(slot), key);
      if (tool) evt.dataTransfer.setData(HAND_DRAG_TYPE, tool);
      evt.dataTransfer.effectAllowed = 'move';
    });
    this.watchMoveDrop(cell, index);
    return cell;
  }

  setWear(wear) {
    this.wear = wear || {};
    const sign = wearSign(this.wear, false);
    if (sign === this.wearSign) {
      refreshWearBars(this.root, this.wear);
      return;
    }
    this.wearSign = sign;
    if (this.bagLayout) this.renderBag();
    this.paintSlots();
  }

  setBar(bar) {
    const next = [...(bar || [])];
    if (next.join(',') === this.bar.join(',')) return;
    this.bar = next;
    if (this.root) this.renderBag();
  }

  updateInventory(inventory, load) {
    this.mount();
    const layout = inventory ? inventory.layout() : [];
    const used = layout.filter(Boolean).length;
    const weight = load ? load.weight : 0;
    const capacity = load ? load.capacity : 0;
    const gold = layout.reduce((sum, entry) => sum + (entry && entry[0] === MONEY_ITEM ? entry[1] : 0), 0);
    this.goldEl.textContent = String(gold);
    this.loadSlotsEl.textContent = `${used} / ${layout.length} políček`;
    this.loadValueEl.textContent = `${kilos(weight)} / ${kilos(capacity)} kg`;
    this.loadValueEl.classList.toggle('is-over', capacity > 0 && weight > capacity);
    this.loadFill.style.width = `${capacity > 0 ? Math.min(100, (weight / capacity) * 100) : 0}%`;
    this.loadFill.classList.toggle('is-over', capacity > 0 && weight > capacity);
    const signature = layout.map((entry) => (entry ? entry.join(':') : '')).join(',');
    if (signature === this.lastInventorySignature) return;
    this.lastInventorySignature = signature;
    this.bagLayout = layout;
    this.renderBag();
  }

  setBagFilter(key) {
    if (key === this.bagFilter) return;
    this.bagFilter = key;
    for (const [filterKey, btn] of this.filterEls) btn.classList.toggle('is-active', filterKey === key);
    this.renderBag();
    this.itemsEl.scrollTop = 0;
  }

  renderBag() {
    const layout = this.bagLayout;
    const filter = this.bagFilter;
    const counts = new Map();
    for (const entry of layout) {
      if (!entry) continue;
      const group = bagFilterOf(entry[0]);
      counts.set(group, (counts.get(group) || 0) + 1);
    }
    for (const [filterKey, btn] of this.filterEls) btn.classList.toggle('is-empty', filterKey !== 'all' && !counts.get(filterKey));
    this.leaveItem();
    const cells = [];
    layout.forEach((entry, index) => {
      if (filter !== 'all' && (!entry || bagFilterOf(entry[0]) !== filter)) return;
      cells.push(entry ? this.itemCell(entry[0], entry[1], index) : this.emptyCell(index));
    });
    if (!cells.length) cells.push(element('div', 'inv-empty', 'Nic takového v batohu nemáš.'));
    this.itemsEl.replaceChildren(...cells);
  }

  updateCharacter(data) {
    this.mount();
    this.characterData = data || {};
    this.paintStats();
    this.stats.update(this.characterData);
    this.paintTabs();
  }

  updateSkills(view) {
    this.mount();
    this.skills.update(view);
  }

  setPreview(stats) {
    this.preview = stats || null;
    this.paintStats();
  }

  paintStats() {
    const data = this.characterData || {};
    const preview = this.preview || {};
    for (const key of COMPARED_STATS) {
      const el = this.chipEls.get(key);
      if (!el) continue;
      const now = data[key];
      const next = preview[key];
      const change = next === undefined || now === undefined ? 0 : Math.sign(statScore(next) - statScore(now));
      el.textContent = statText(change ? next : now);
      el.classList.toggle('is-up', change > 0);
      el.classList.toggle('is-down', change < 0);
    }
  }
}
