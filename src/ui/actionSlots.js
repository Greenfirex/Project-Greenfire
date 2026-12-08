// Dva větší sloty po stranách lišty nástrojů — co teď udělá levé a pravé tlačítko myši: obrázek, název, cena energie
// a odpočet do další rány; v rohu pravého slotu věc v levé ruce. Sám nic nepočítá, jen kreslí, co dostane.
import { fillItemIcon } from './itemIcons.js';

const BUTTONS = ['left', 'right'];

const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const GLYPHS = {
  hand: svg('<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-7.5a1.5 1.5 0 0 1 3 0V12m0-6a1.5 1.5 0 0 1 3 0v6m0-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L4.5 14a1.5 1.5 0 0 1 2.6-1.5z"/>'),
  fist: svg('<path d="M7 11V7.5a1.5 1.5 0 0 1 3 0V10m0-3a1.5 1.5 0 0 1 3 0v3m0-2a1.5 1.5 0 0 1 3 0v3m0-1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-3a1.5 1.5 0 0 1 2.4-1.8L7 14"/>'),
  kick: svg('<path d="M8 3v8l-4 7h5l2-4 6 1a3 3 0 0 0 0-6h-5V3"/>'),
};

const MOUSE = {
  left: svg('<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7H6.2" fill="currentColor"/>'),
  right: svg('<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7h5.8" fill="currentColor"/>'),
};

const BOLT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2 4 14h6.5L9 22l11-13h-6.8z"/></svg>';

export default class ActionSlots {

  constructor() {
    this.slots = {};
    this.lastView = '';
  }

  mount(host) {
    if (this.slots.left || !host) return;
    for (const button of BUTTONS) {
      const root = document.createElement('div');
      root.className = `hud-action hud-action--${button} is-empty`;
      root.innerHTML = `
        <span class="hud-action__label"><span class="hud-action__mouse">${MOUSE[button]}</span><span class="hud-action__name"></span></span>
        <div class="hud-action__slot">
          <span class="hud-action__icon"></span>
          <span class="hud-action__cost"></span>
          <span class="hud-action__offhand"></span>
          <span class="hud-action__cooldown"></span>
          <span class="hud-action__ready"></span>
        </div>
      `;
      root.querySelector('.hud-action__ready').addEventListener('animationend', () => root.classList.remove('is-ready'));
      host.appendChild(root);
      this.slots[button] = {
        root,
        name: root.querySelector('.hud-action__name'),
        icon: root.querySelector('.hud-action__icon'),
        cost: root.querySelector('.hud-action__cost'),
        offhand: root.querySelector('.hud-action__offhand'),
        cooldown: root.querySelector('.hud-action__cooldown'),
        share: 0,
      };
    }
  }

  set(view) {
    if (!this.slots.left) return;
    const key = JSON.stringify(view || null);
    if (key === this.lastView) return;
    this.lastView = key;
    for (const button of BUTTONS) {
      const entry = view ? view[button] : null;
      const slot = this.slots[button];
      slot.root.classList.toggle('is-empty', !entry);
      slot.root.classList.toggle('is-off', Boolean(entry && entry.off));
      slot.name.textContent = entry ? entry.label : '';
      if (entry && entry.item) fillItemIcon(slot.icon, entry.item);
      else slot.icon.innerHTML = entry && GLYPHS[entry.glyph] ? GLYPHS[entry.glyph] : '';
      slot.cost.innerHTML = entry && entry.cost > 0 ? `${BOLT}${Math.round(entry.cost)}` : '';
    }
    const offhand = this.slots.right.offhand;
    offhand.classList.toggle('is-hidden', !(view && view.offhand));
    if (view && view.offhand) fillItemIcon(offhand, view.offhand);
    else offhand.replaceChildren();
  }

  setCooldown(button, share) {
    const slot = this.slots[button];
    if (!slot) return;
    const next = Math.round(Math.max(0, Math.min(1, share || 0)) * 100) / 100;
    if (next === slot.share) return;
    if (next === 0 && slot.share > 0) {
      slot.root.classList.remove('is-ready');
      void slot.root.offsetWidth;
      slot.root.classList.add('is-ready');
    }
    slot.share = next;
    slot.cooldown.style.setProperty('--left', String(next));
  }
}
