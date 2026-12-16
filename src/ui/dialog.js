// Okno nad hrou — potvrzení ano/ne, prostá hláška s tlačítkem OK, otázka na text nebo volba počtu kusů posuvníkem
// (s ikonou předmětu vedle nadpisu).
// Drží jen otevřený stav; co se má stát po potvrzení, dostane callbackem.
import { CRAFT_ICONS } from './craftIcons.js';
import { fillItemIcon } from './itemIcons.js';

export default class Dialog {

  constructor() {
    this.root = null;
    this.titleEl = null;
    this.textEl = null;
    this.okBtn = null;
    this.cancelBtn = null;
    this.onConfirm = null;
    this.countSummary = null;
    this.onConfirmed = null;
    this.open = false;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'confirm-screen';
    root.innerHTML = `
      <div class="confirm-card">
        <div class="confirm-card__head">
          <span class="item-tip__orb confirm-card__orb" hidden><span class="item-tip__icon"></span></span>
          <div class="confirm-card__titles">
            <div class="confirm-card__title"></div>
            <div class="confirm-card__text"></div>
          </div>
        </div>
        <input class="confirm-card__input" type="text" hidden>
        <div class="confirm-card__count" hidden>
          <div class="craft-qty confirm-card__qty">
            <button type="button" class="craft-qty__step" data-step="-1">${CRAFT_ICONS.minus}</button>
            <span class="craft-qty__value"></span>
            <button type="button" class="craft-qty__step" data-step="1">${CRAFT_ICONS.plus}</button>
            <button type="button" class="craft-qty__all"></button>
          </div>
          <input class="confirm-card__range" type="range" min="1" step="1">
          <div class="confirm-card__sum"></div>
        </div>
        <div class="confirm-card__actions">
          <button type="button" class="confirm-card__btn confirm-card__btn--extra" hidden></button>
          <button type="button" class="confirm-card__btn confirm-card__btn--cancel"></button>
          <button type="button" class="confirm-card__btn confirm-card__btn--ok"></button>
        </div>
      </div>
    `;
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    this.titleEl = root.querySelector('.confirm-card__title');
    this.textEl = root.querySelector('.confirm-card__text');
    this.orbEl = root.querySelector('.confirm-card__orb');
    this.inputEl = root.querySelector('.confirm-card__input');
    this.countEl = root.querySelector('.confirm-card__count');
    this.rangeEl = root.querySelector('.confirm-card__range');
    this.valueEl = root.querySelector('.craft-qty__value');
    this.sumEl = root.querySelector('.confirm-card__sum');
    this.lessBtn = root.querySelector('.craft-qty__step[data-step="-1"]');
    this.moreBtn = root.querySelector('.craft-qty__step[data-step="1"]');
    this.allBtn = root.querySelector('.craft-qty__all');
    this.rangeEl.addEventListener('input', () => this.setCount(this.rangeEl.value));
    this.lessBtn.addEventListener('click', () => this.setCount(Number(this.rangeEl.value) - 1));
    this.moreBtn.addEventListener('click', () => this.setCount(Number(this.rangeEl.value) + 1));
    this.allBtn.addEventListener('click', () => this.setCount(this.rangeEl.max));
    this.countEl.addEventListener('wheel', (evt) => {
      evt.preventDefault();
      this.setCount(Number(this.rangeEl.value) + (evt.deltaY < 0 ? 1 : -1));
    }, { passive: false });
    this.okBtn = root.querySelector('.confirm-card__btn--ok');
    this.cancelBtn = root.querySelector('.confirm-card__btn--cancel');
    this.extraBtn = root.querySelector('.confirm-card__btn--extra');
    this.extraBtn.addEventListener('click', () => this.chooseExtra());
    this.okBtn.addEventListener('click', () => this.confirm());
    this.cancelBtn.addEventListener('click', () => this.close());
    root.addEventListener('pointerdown', (evt) => {
      if (evt.target === root) this.close();
    });
    return root;
  }

  ask(options = {}) {
    this.show(options, true);
  }

  tell(options = {}) {
    this.show(options, false);
  }

  show(options, withCancel) {
    this.mount();
    this.titleEl.textContent = options.title || (withCancel ? 'Potvrdit?' : 'Hlášení');
    this.textEl.textContent = options.text || '';
    this.showItem(options.item || null);
    this.okBtn.textContent = options.confirmLabel || (withCancel ? 'Potvrdit' : 'OK');
    this.cancelBtn.textContent = options.cancelLabel || 'Zrušit';
    this.cancelBtn.hidden = !withCancel;
    this.onConfirm = options.onConfirm || null;
    this.onExtra = options.onExtra || null;
    this.extraBtn.hidden = !options.extraLabel;
    this.extraBtn.textContent = options.extraLabel || '';
    this.open = true;
    this.root.classList.toggle('is-panel', options.look === 'panel');
    this.root.classList.add('is-open');
    const count = options.count || null;
    this.countEl.hidden = !count;
    this.countSummary = count && count.summary ? count.summary : null;
    if (count) {
      const max = Math.max(1, Math.floor(count.max) || 1);
      this.rangeEl.max = String(max);
      this.rangeEl.hidden = max < 3;
      this.allBtn.textContent = `Vše (${max})`;
      this.valueEl.style.minWidth = `${String(max).length + 1}ch`;
      this.setCount(count.value ?? max);
    }
    const input = options.input || null;
    this.inputEl.hidden = !input;
    if (count) {
      this.rangeEl.focus();
      return;
    }
    if (!input) {
      this.okBtn.focus();
      return;
    }
    this.inputEl.value = input.value || '';
    this.inputEl.placeholder = input.placeholder || '';
    this.inputEl.maxLength = input.maxLength || 40;
    this.inputEl.focus();
    this.inputEl.select();
  }

  showItem(itemKey) {
    this.orbEl.hidden = !itemKey;
    if (itemKey) fillItemIcon(this.orbEl.firstElementChild, itemKey);
  }

  setCount(raw) {
    const max = Number(this.rangeEl.max) || 1;
    const value = Math.min(max, Math.max(1, Math.round(Number(raw)) || 1));
    this.rangeEl.value = String(value);
    this.rangeEl.style.setProperty('--fill', `${max > 1 ? ((value - 1) / (max - 1)) * 100 : 100}%`);
    this.valueEl.textContent = String(value);
    this.lessBtn.disabled = value <= 1;
    this.moreBtn.disabled = value >= max;
    this.allBtn.classList.toggle('is-on', value === max);
    this.sumEl.textContent = this.countSummary ? this.countSummary(value) : '';
  }

  close() {
    this.open = false;
    this.onConfirm = null;
    this.countSummary = null;
    this.onExtra = null;
    if (this.okBtn) this.okBtn.blur();
    if (this.inputEl) this.inputEl.blur();
    if (this.root) this.root.classList.remove('is-open');
  }

  confirm() {
    const action = this.onConfirm;
    const value = this.countEl.hidden ? this.inputEl.value : Number(this.rangeEl.value);
    this.close();
    if (this.onConfirmed) this.onConfirmed();
    if (action) action(value);
  }

  chooseExtra() {
    const action = this.onExtra;
    this.close();
    if (action) action();
  }

  handleKey(evt) {
    if (!this.open) return false;
    if (evt.key === 'Enter') {
      this.confirm();
      return true;
    }
    if (evt.key === 'Escape') {
      this.close();
      return true;
    }
    return false;
  }
}
