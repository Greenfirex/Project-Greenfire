// Dva větší sloty po stranách lišty nástrojů — zrcadlo obou rukou z postavy: vlevo zbraň (klávesa X tasí a schová)
// s cenou energie a odpočtem do další rány, vpravo druhá ruka, zčervenalá, když ji tasená obouruční zbraň zamkne
// (u luku místo toho šípy s počtem, u prutu návnada). Jen kreslí, co dostane; popisek po najetí myší si bere od scény.
import { EQUIP_SLOTS } from '../data/catalogs/items.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { fillIcon, fillItemIcon } from './itemIcons.js';
import ItemTooltip from './itemTooltip.js';

const HANDS = [
  { side: 'left', slot: 'weapon', part: 'main', key: 'X' },
  { side: 'right', slot: 'offhand', part: 'off', key: '' },
];

const FIST_IMAGE = `${ASSET_DIRS.itemIcons}fist.png`;

const BOLT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2 4 14h6.5L9 22l11-13h-6.8z"/></svg>';

export default class ActionSlots {

  constructor() {
    this.slots = {};
    this.lastView = '';
    this.view = null;
    this.share = 0;
    this.describe = null;
    this.tooltip = null;
    this.pointed = null;
  }

  mount(host) {
    if (this.slots.main || !host) return;
    this.tooltip = new ItemTooltip(document.getElementById('hud-layer'));
    for (const hand of HANDS) {
      const root = document.createElement('div');
      root.className = `hud-action hud-action--${hand.side} is-empty`;
      root.innerHTML = `
        <span class="hud-action__label"></span>
        <div class="hud-action__slot">
          <span class="hud-action__key">${hand.key}</span>
          <span class="hud-action__icon"></span>
          <span class="hud-action__cost"></span>
          <span class="hud-action__count"></span>
          <span class="hud-action__cooldown"></span>
          <span class="hud-action__timer"></span>
          <span class="hud-action__ready"></span>
        </div>
      `;
      root.querySelector('.hud-action__ready').addEventListener('animationend', () => root.classList.remove('is-ready'));
      const box = root.querySelector('.hud-action__slot');
      box.addEventListener('pointerenter', () => this.point(hand.part));
      box.addEventListener('pointerleave', () => this.point(null));
      host.appendChild(root);
      this.slots[hand.part] = {
        root,
        box,
        empty: EQUIP_SLOTS.find((slot) => slot.key === hand.slot),
        name: root.querySelector('.hud-action__label'),
        icon: root.querySelector('.hud-action__icon'),
        cost: root.querySelector('.hud-action__cost'),
        count: root.querySelector('.hud-action__count'),
        cooldown: root.querySelector('.hud-action__cooldown'),
        timer: root.querySelector('.hud-action__timer'),
      };
    }
  }

  point(part) {
    this.pointed = part;
    const view = part && this.view && this.describe ? this.describe(part, this.view[part]) : null;
    if (view) this.tooltip.show(this.slots[part].box, view, true);
    else this.tooltip.hide();
  }

  set(view) {
    if (!this.slots.main) return;
    const key = JSON.stringify(view || null);
    if (key === this.lastView) return;
    this.lastView = key;
    this.view = view;
    for (const hand of HANDS) {
      const entry = view ? view[hand.part] : null;
      const slot = this.slots[hand.part];
      slot.root.classList.toggle('is-empty', !entry);
      slot.root.classList.toggle('is-drawn', Boolean(entry && entry.drawn));
      slot.root.classList.toggle('is-off', Boolean(entry && entry.off));
      slot.root.classList.toggle('is-locked', Boolean(entry && entry.locked));
      slot.root.classList.toggle('is-spell', Boolean(entry?.spellImage));
      slot.name.textContent = entry ? entry.label : '';
      if (entry?.spellImage) fillIcon(slot.icon, entry.spellImage, '🔥');
      else if (entry && entry.item) fillItemIcon(slot.icon, entry.item);
      else if (entry && entry.fist) fillIcon(slot.icon, FIST_IMAGE, '✊');
      else fillIcon(slot.icon, slot.empty.image, slot.empty.icon);
      slot.cost.innerHTML = entry && entry.cost > 0 ? `${BOLT}${Math.round(entry.cost)}` : '';
      slot.count.textContent = Number.isFinite(entry?.count) ? String(entry.count) : '';
    }
    if (this.pointed) this.point(this.pointed);
  }

  setCooldown(share, seconds = 0) {
    const slot = this.slots.main;
    if (!slot) return;
    const next = Math.round(Math.max(0, Math.min(1, share || 0)) * 100) / 100;
    if (next === this.share) return;
    if (next === 0 && this.share > 0) {
      slot.root.classList.remove('is-ready');
      void slot.root.offsetWidth;
      slot.root.classList.add('is-ready');
    }
    this.share = next;
    slot.cooldown.style.setProperty('--left', String(next));
    const text = next > 0 ? (Math.ceil((seconds || 0) * 10) / 10).toFixed(1).replace('.', ',') : '';
    if (slot.timer.textContent !== text) slot.timer.textContent = text;
  }
}
