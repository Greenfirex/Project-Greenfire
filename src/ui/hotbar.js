// Hotbar dole uprostřed — sloty pro nástroje, zbraně a jídlo, plní se přetažením z batohu nebo z postavy.
// Kliknutí a přetahování jen hlásí callbacky; sedí uprostřed dolní lišty pod ukazateli zdraví a energie.
import { barEntry, HOTBAR_SLOTS } from '../data/catalogs/items.js';
import { itemIconElement } from './itemIcons.js';
import { HAND_DRAG_TYPE, BAR_DRAG_TYPE } from './dragTypes.js';
import { dockArea } from './dock.js';
import { wearSign, wearBar, refreshWearBars } from './itemWear.js';

const slotKey = (index) => String((index + 1) % 10);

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
    this.prompt = null;
    this.lastPrompt = '';
    this.wear = {};
    this.wearSign = wearSign({}, true);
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
    this.prompt = document.createElement('div');
    this.prompt.className = 'gather-prompt';
    document.getElementById('hud-layer').appendChild(this.prompt);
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
    btn.addEventListener('focus', () => btn.blur());
    btn.addEventListener('click', () => {
      const key = this.bar[index];
      if (!key || btn.classList.contains('is-locked')) return;
      if (this.onSelect) this.onSelect(key);
    });
    btn.addEventListener('contextmenu', (evt) => {
      evt.preventDefault();
      if (this.bar[index] && this.onClear) this.onClear(index);
    });
    btn.addEventListener('dragstart', (evt) => {
      if (!this.bar[index]) {
        evt.preventDefault();
        return;
      }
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

  setPrompt(text) {
    if (!this.prompt) return;
    const value = text || '';
    if (value === this.lastPrompt) return;
    this.lastPrompt = value;
    if (!value) {
      this.prompt.classList.remove('is-open');
      return;
    }
    this.prompt.textContent = value;
    this.prompt.classList.add('is-open');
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
      if (!tool) {
        btn.title = 'Prázdný slot — přetáhni sem věc z batohu';
        btn.innerHTML = `<span class="hotbar__key">${slotKey(index)}</span><span class="hotbar__icon">·</span><span class="hotbar__name">—</span>`;
        return;
      }
      const action = tool.food ? 'klik sní' : tool.spell ? 'klik přečte a vyvolá kouzlo' : tool.kind === 'weapon' ? 'klik nasadí a tasí, další klik schová' : 'klik vezme do ruky';
      btn.title = locked
        ? `${tool.displayName} — zatím nemáš (pravé tlačítko odebere)`
        : `${tool.displayName} (${slotKey(index)}) — ${action}, pravé tlačítko odebere z lišty`;
      const wear = this.wear[tool.item];
      if (wear) btn.title += ` · ${wear.text}`;
      const keyLabel = document.createElement('span');
      keyLabel.className = 'hotbar__key';
      keyLabel.textContent = slotKey(index);
      const icon = itemIconElement(tool.item, 'hotbar__icon');
      const name = document.createElement('span');
      name.className = 'hotbar__name';
      name.textContent = tool.shortName;
      btn.replaceChildren(keyLabel, icon, name);
      const bar = wearBar(tool.item, this.wear);
      if (bar) btn.appendChild(bar);
    });
  }
}
