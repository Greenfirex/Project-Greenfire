// Dva větší sloty po stranách lišty nástrojů — zrcadlo obou rukou z postavy: vlevo zbraň (klávesa X tasí a schová)
// s cenou energie a odpočtem do další rány, vpravo druhá ruka, zčervenalá, když ji tasená obouruční zbraň zamkne. Jen kreslí, co dostane.
import { EQUIP_SLOTS } from '../data/catalogs/items.js';
import { fillIcon, fillItemIcon } from './itemIcons.js';

const HANDS = [
  { side: 'left', slot: 'weapon', part: 'main', key: 'X' },
  { side: 'right', slot: 'offhand', part: 'off', key: '' },
];

const FIST = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11V7.5a1.5 1.5 0 0 1 3 0V10m0-3a1.5 1.5 0 0 1 3 0v3m0-2a1.5 1.5 0 0 1 3 0v3m0-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3a1.5 1.5 0 0 1 2.4-1.8L7 14"/></svg>';

const BOLT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2 4 14h6.5L9 22l11-13h-6.8z"/></svg>';

export default class ActionSlots {

  constructor() {
    this.slots = {};
    this.lastView = '';
    this.share = 0;
  }

  mount(host) {
    if (this.slots.main || !host) return;
    for (const hand of HANDS) {
      const root = document.createElement('div');
      root.className = `hud-action hud-action--${hand.side} is-empty`;
      root.innerHTML = `
        <span class="hud-action__label"></span>
        <div class="hud-action__slot">
          <span class="hud-action__key">${hand.key}</span>
          <span class="hud-action__icon"></span>
          <span class="hud-action__cost"></span>
          <span class="hud-action__cooldown"></span>
          <span class="hud-action__ready"></span>
        </div>
      `;
      root.querySelector('.hud-action__ready').addEventListener('animationend', () => root.classList.remove('is-ready'));
      host.appendChild(root);
      this.slots[hand.part] = {
        root,
        empty: EQUIP_SLOTS.find((slot) => slot.key === hand.slot),
        name: root.querySelector('.hud-action__label'),
        icon: root.querySelector('.hud-action__icon'),
        cost: root.querySelector('.hud-action__cost'),
        cooldown: root.querySelector('.hud-action__cooldown'),
      };
    }
  }

  set(view) {
    if (!this.slots.main) return;
    const key = JSON.stringify(view || null);
    if (key === this.lastView) return;
    this.lastView = key;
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
      else if (entry && entry.fist) slot.icon.innerHTML = FIST;
      else fillIcon(slot.icon, slot.empty.image, slot.empty.icon);
      slot.cost.innerHTML = entry && entry.cost > 0 ? `${BOLT}${Math.round(entry.cost)}` : '';
    }
  }

  setCooldown(share) {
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
  }
}
