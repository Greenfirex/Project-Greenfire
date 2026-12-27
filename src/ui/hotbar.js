// Hotbar dole uprostřed — sloty pro nástroje, zbraně a jídlo, plní se přetažením z batohu nebo z postavy.
// Kliknutí a přetahování jen hlásí callbacky, popisek nad obsazeným políčkem si bere od scény; sedí uprostřed dolní lišty.
import { barEntry, HOTBAR_SLOTS } from '../data/catalogs/items.js';
import { itemIconElement } from './itemIcons.js';
import { HAND_DRAG_TYPE, BAR_DRAG_TYPE } from './dragTypes.js';
import { dockArea } from './dock.js';
import { wearSign, wearBar, refreshWearBars } from './itemWear.js';
import ItemTooltip from './itemTooltip.js';

export const slotKey = (index) => String((index + 1) % 10);

export default class Hotbar {

  constructor() {
    this.root = null;
    this.slotsEl = null;
    this.slotEls = [];
    this.visibleSlots = HOTBAR_SLOTS;
    this.bar = [];
    this.heldKey = null;
    this.isAvailable = () => true;
    this.onSelect = null;
    this.onAssign = null;
    this.onSwap = null;
    this.onClear = null;
    this.onGrab = null;
    this.describe = null;
    this.tooltip = null;
    this.pointed = null;
    this.wear = {};
    this.wearSign = wearSign({}, true);
    this.rests = new Map();
  }

  mount() {
    if (this.root) return this.root;
    const dock = dockArea('center');
    const root = document.createElement('div');
    root.className = 'hotbar';
    root.innerHTML = '<div class="hotbar__slots"></div>';
    this.slotsEl = root.querySelector('.hotbar__slots');
    for (let index = 0; index < HOTBAR_SLOTS; index += 1) this.slotEls.push(this.createSlot(index));
    this.setVisibleSlots(this.visibleSlots);
    dock.appendChild(root);
    this.root = root;
    this.tooltip = new ItemTooltip(document.getElementById('hud-layer'));
    this.render();
    return root;
  }

  setVisibleSlots(count) {
    this.visibleSlots = count;
    this.slotEls.forEach((slot, index) => slot.classList.toggle('is-hidden', index >= count));
  }

  createSlot(index) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hotbar__slot';
    btn.tabIndex = -1;
    btn.addEventListener('pointerenter', () => this.point(index));
    btn.addEventListener('pointerleave', () => this.point(null));
    btn.addEventListener('dragend', () => btn.blur());
    btn.addEventListener('click', () => {
      btn.blur();
      const key = this.bar[index];
      if (!key || btn.classList.contains('is-locked')) return;
      if (this.onSelect) this.onSelect(key);
    });
    btn.addEventListener('contextmenu', (evt) => {
      evt.preventDefault();
      btn.blur();
      if (this.bar[index] && this.onClear) this.onClear(index);
    });
    btn.addEventListener('dragstart', (evt) => {
      if (!this.bar[index]) {
        evt.preventDefault();
        return;
      }
      this.point(null);
      if (this.onGrab) this.onGrab();
      evt.dataTransfer.setData(BAR_DRAG_TYPE, String(index));
      evt.dataTransfer.effectAllowed = 'move';
    });
    btn.addEventListener('dragover', (evt) => {
      const types = evt.dataTransfer.types;
      if (!types.includes(HAND_DRAG_TYPE) && !types.includes(BAR_DRAG_TYPE)) return;
      evt.preventDefault();
      btn.classList.add('is-drop');
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('is-drop'));
    btn.addEventListener('drop', (evt) => {
      btn.classList.remove('is-drop');
      const toolKey = evt.dataTransfer.getData(HAND_DRAG_TYPE);
      const from = evt.dataTransfer.getData(BAR_DRAG_TYPE);
      if (!toolKey && from === '') return;
      evt.preventDefault();
      if (toolKey && this.onAssign) this.onAssign(index, toolKey);
      else if (from !== '' && this.onSwap) this.onSwap(Number(from), index);
    });
    this.slotsEl.appendChild(btn);
    return btn;
  }

  point(index) {
    this.pointed = index;
    const key = index === null ? null : this.bar[index];
    const view = key && this.describe ? this.describe(key) : null;
    if (!view) {
      this.tooltip.hide();
      return;
    }
    const tool = barEntry(key);
    const action = tool.food ? (tool.food.swig ? 'Klik vypije' : 'Klik sní') : tool.fill ? 'Klik u vody naplní' : tool.travel ? 'Klik použije' : tool.spell ? 'Klik přečte a vyvolá kouzlo' : tool.kind === 'weapon' ? 'Klik nasadí a tasí, další schová' : 'Klik vezme do ruky';
    view.hint = `${action} · pravý klik odebere z lišty`;
    if (!this.isAvailable(key)) view.warn = 'Zatím ji nemáš u sebe.';
    this.tooltip.show(this.slotEls[index], view, true);
  }

  setSlots(bar) {
    this.bar = [...bar];
    this.render();
  }

  setAvailable(isAvailable) {
    this.isAvailable = isAvailable;
    this.render();
  }

  setWear(wear) {
    this.wear = wear || {};
    const sign = wearSign(this.wear, true);
    if (sign === this.wearSign) {
      refreshWearBars(this.root, this.wear);
      return;
    }
    this.wearSign = sign;
    this.render();
  }

  setCooldown(key, share, text = '') {
    const left = Math.round(Math.max(0, Math.min(1, share || 0)) * 200) / 200;
    const old = this.rests.get(key);
    if (left <= 0) {
      if (!old) return;
      this.rests.delete(key);
      this.render();
      const slot = this.slotEls[this.bar.indexOf(key)];
      if (slot) {
        slot.classList.add('is-ready');
        slot.addEventListener('animationend', () => slot.classList.remove('is-ready'), { once: true });
      }
      return;
    }
    if (old && old.left === left && old.text === text) return;
    const node = old ? old.node : document.createElement('span');
    node.className = 'hotbar__rest';
    node.style.setProperty('--left', String(left));
    node.textContent = text;
    this.rests.set(key, { left, text, node });
    if (!old) this.render();
  }

  setSelected(key) {
    this.heldKey = key || null;
    this.render();
  }

  render() {
    if (!this.root) return;
    this.slotEls.forEach((btn, index) => {
      const key = this.bar[index] || null;
      const tool = key ? barEntry(key) : null;
      const locked = Boolean(tool) && !this.isAvailable(key);
      btn.draggable = Boolean(tool);
      btn.classList.toggle('is-empty', !tool);
      btn.classList.toggle('is-locked', locked);
      btn.classList.toggle('is-active', Boolean(tool) && key === this.heldKey);
      const keyLabel = document.createElement('span');
      keyLabel.className = 'hotbar__key';
      keyLabel.textContent = slotKey(index);
      if (!tool) {
        btn.replaceChildren(keyLabel);
        return;
      }
      const icon = itemIconElement(tool.item, 'hotbar__icon');
      const name = document.createElement('span');
      name.className = 'hotbar__name';
      name.textContent = tool.shortName;
      btn.replaceChildren(keyLabel, icon, name);
      const bar = wearBar(tool.item, this.wear);
      if (bar) btn.appendChild(bar);
      const rest = this.rests.get(key);
      if (rest) btn.appendChild(rest.node);
    });
    if (this.pointed !== null) this.point(this.pointed);
  }
}
