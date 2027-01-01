// Proužky stavu postavy — zdraví a energie, pod nimi sytost a voda nad lištou nástrojů, mezi nimi úroveň, a červené bliknutí při zásahu.
// Sytost nad plnou hodnotou ukáže zlatá vrstva přes proužek (jak velká část zásoby nad plnou hodnotou je plná) a číslo „100 +30“.
// Otrava a krvácení na proužku zdraví vyšrafují kus, který ještě uberou, a světlá ryska ukáže, kam zdraví klesne.
// Sám nic nepočítá — dostane hodnoty s maximem, nebo pokyn bliknout.
import { dockArea } from './dock.js';

const VITALS = [
  { key: 'health', title: 'Zdraví', side: 'left' },
  { key: 'stamina', title: 'Energie', side: 'right' },
  { key: 'hunger', title: 'Sytost', side: 'left', need: true },
  { key: 'thirst', title: 'Voda', side: 'right', need: true },
];

export const VITAL_ICONS = {
  health: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.4 3.2 4.8 6.6 4.8c2.2 0 3.6 1.3 5.4 3.3 1.8-2 3.2-3.3 5.4-3.3 3.4 0 5.5 3.6 4.1 6.9C19.5 16.4 12 21 12 21z"/></svg>',
  stamina: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2 4 14h6.5L9 22l11-13h-6.8z"/></svg>',
  hunger: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 2.5c3.3 0 6 2.7 6 6 0 3.6-3.2 6.4-7.2 6.1l-2.6 2.6.6.6a2 2 0 1 1-2.8 2.8l-.4-.4-.4.4a2 2 0 1 1-2.8-2.8l.4-.4-.4-.4a2 2 0 1 1 2.8-2.8l.6.6 2.6-2.6C9.6 5.7 12.2 2.5 15.5 2.5z"/></svg>',
  thirst: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z"/></svg>',
};

const LOSSES = ['bleed', 'poison'];

export default class VitalsBar {

  constructor() {
    this.root = null;
    this.healthFill = null;
    this.healthValue = null;
    this.staminaFill = null;
    this.staminaValue = null;
    this.flashEl = null;
    this.edges = {};
    this.losses = {};
    this.lossMark = null;
    this.lossShown = '';
    this.health = 0;
    this.maxHealth = 1;
    this.levelEl = null;
    this.lastHealthText = '';
    this.lastStaminaText = '';
    this.needs = {};
    this.nodes = {};
  }

  mount() {
    if (this.root) return this.root;
    const layer = document.getElementById('hud-layer') || document.body;
    const root = document.createElement('div');
    root.className = 'hud-vitals';
    root.innerHTML = `<span class="hud-vitals__level"></span>${VITALS.map(({ key, title, side, need }) => `
      <div class="hud-vitals__group${need ? ' hud-vitals__group--need' : ''}${side === 'left' ? ' is-left' : ''}" data-vital="${key}" aria-label="${title}">
        <span class="hud-vitals__icon hud-vitals__icon--${key}">${VITAL_ICONS[key]}</span>
        <div class="hud-vitals__bar"><div class="hud-vitals__fill hud-vitals__fill--${key}"></div></div>
        <span class="hud-vitals__value hud-vitals__value--${key}"></span>
      </div>
    `).join('')}`;
    dockArea('center').prepend(root);
    this.root = root;
    this.healthFill = root.querySelector('.hud-vitals__fill--health');
    this.healthValue = root.querySelector('.hud-vitals__value--health');
    this.staminaFill = root.querySelector('.hud-vitals__fill--stamina');
    this.staminaValue = root.querySelector('.hud-vitals__value--stamina');
    this.levelEl = root.querySelector('.hud-vitals__level');
    this.nodes = { level: this.levelEl };
    for (const group of root.querySelectorAll('[data-vital]')) this.nodes[group.dataset.vital] = group;
    for (const key of ['hunger', 'thirst']) {
      const fill = root.querySelector(`.hud-vitals__fill--${key}`);
      const over = document.createElement('div');
      over.className = 'hud-vitals__over';
      fill.parentElement.appendChild(over);
      this.needs[key] = { fill, over, value: root.querySelector(`.hud-vitals__value--${key}`), text: '' };
    }
    const flash = document.createElement('div');
    flash.className = 'hud-damage-flash';
    layer.appendChild(flash);
    this.flashEl = flash;
    const healthBar = this.healthFill.parentElement;
    for (const kind of LOSSES) {
      const loss = document.createElement('div');
      loss.className = `hud-vitals__loss hud-vitals__loss--${kind}`;
      healthBar.appendChild(loss);
      this.losses[kind] = loss;
      const edge = document.createElement('div');
      edge.className = `hud-ailment-edge hud-ailment-edge--${kind}`;
      layer.appendChild(edge);
      this.edges[kind] = edge;
    }
    this.lossMark = document.createElement('div');
    this.lossMark.className = 'hud-vitals__loss-mark';
    healthBar.appendChild(this.lossMark);
    return root;
  }

  setHealth(health, maxHealth) {
    this.mount();
    const { value, top } = this.measure(health, maxHealth);
    this.health = value;
    this.maxHealth = top;
    this.healthFill.style.width = `${((value / top) * 100).toFixed(1)}%`;
    this.root.classList.toggle('is-low-health', value / top <= 0.34);
    const text = `${Math.ceil(value)} / ${Math.round(top)}`;
    if (text === this.lastHealthText) return;
    this.lastHealthText = text;
    this.healthValue.textContent = text;
  }

  setStamina(stamina, maxStamina) {
    this.mount();
    const { value, top } = this.measure(stamina, maxStamina);
    this.staminaFill.style.width = `${((value / top) * 100).toFixed(1)}%`;
    this.root.classList.toggle('is-empty-stamina', value <= 0);
    const text = `${Math.ceil(value)} / ${Math.round(top)}`;
    if (text === this.lastStaminaText) return;
    this.lastStaminaText = text;
    this.staminaValue.textContent = text;
  }

  setNeeds(hunger, thirst, max, hungerTop = max) {
    this.mount();
    this.setNeed(this.needs.hunger, hunger, max, hungerTop);
    this.setNeed(this.needs.thirst, thirst, max, max);
  }

  setNeed(need, amount, max, overTop) {
    const { value, top } = this.measure(amount, max);
    const extra = Number.isFinite(amount) ? Math.max(0, amount - top) : 0;
    const room = Number.isFinite(overTop) && overTop > top ? overTop - top : 0;
    const over = extra > 0 && room > 0;
    need.fill.style.width = `${((value / top) * 100).toFixed(1)}%`;
    need.fill.classList.toggle('is-over', over);
    need.over.style.width = over ? `${((Math.min(extra, room) / room) * 100).toFixed(1)}%` : '0%';
    need.value.classList.toggle('is-over', over);
    const text = over ? `${Math.round(top)} +${Math.ceil(extra)}` : `${Math.ceil(value)} / ${Math.round(top)}`;
    if (text === need.text) return;
    need.text = text;
    need.value.textContent = text;
  }

  setLevel(level, points) {
    this.mount();
    this.levelEl.textContent = String(level);
    this.levelEl.classList.toggle('has-points', points > 0);
  }

  setVisible(visible) {
    this.mount();
    this.root.classList.toggle('is-hidden', !visible);
  }

  measure(value, max) {
    const top = Number.isFinite(max) && max > 0 ? max : 1;
    const clamped = Number.isFinite(value) ? Math.max(0, Math.min(top, value)) : top;
    return { value: clamped, top };
  }

  setLosses(amounts) {
    this.mount();
    let left = this.health;
    const parts = LOSSES.map((kind) => {
      const amount = Math.min(left, Math.max(0, amounts[kind] || 0));
      left -= amount;
      return { kind, active: amounts[kind] > 0, start: this.percent(left), width: this.percent(amount) };
    });
    const shown = parts.map(({ active, start, width }) => `${active} ${start} ${width}`).join('|');
    if (shown === this.lossShown) return;
    this.lossShown = shown;
    for (const { kind, active, start, width } of parts) {
      this.losses[kind].style.left = start;
      this.losses[kind].style.width = width;
      this.edges[kind].classList.toggle('is-active', active);
    }
    const losing = parts.some(({ active }) => active);
    this.lossMark.style.left = this.percent(left);
    this.lossMark.classList.toggle('is-shown', losing);
    this.root.classList.toggle('is-fading', losing && left <= 0);
  }

  percent(amount) {
    return `${((amount / this.maxHealth) * 100).toFixed(1)}%`;
  }

  flash() {
    this.mount();
    if (typeof this.flashEl.animate !== 'function') return;
    this.flashEl.animate([{ opacity: 0.7 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
  }
}
