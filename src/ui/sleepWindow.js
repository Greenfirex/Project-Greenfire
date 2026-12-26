// Okno „Jak dlouho spát“ — pruh oblohy od teď dál, po kterém se tažením měsíce nebo slunce, kolečkem, šipkami nebo tlačítky
// nastaví probuzení. Pod ním je zdraví, jídlo a voda po spaní a bonus za délku. Všechno počítá scéna; okno jen ukazuje a volá zpět.
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { EFFECT_ICONS } from './effectIcons.js';
import { VITAL_ICONS } from './vitalsBar.js';
import { clockText } from '../utils/clockText.js';
import { lowInSky, skyBody, skyColor, skyLight } from '../utils/skyClock.js';

const KEY_STEPS = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
const SKY_STEPS_PER_HOUR = 4;
const LABEL_EVERY = 3;
const STARS = 60;
const BODY_LOW = 54;
const BODY_RISE = 32;

function changeText(change) {
  if (!change) return '';
  return change > 0 ? `+${change}` : `−${-change}`;
}

function hoursWord(hours) {
  return hours === 1 ? 'hodina' : hours < 5 ? 'hodiny' : 'hodin';
}

export default class SleepWindow {

  constructor() {
    this.root = null;
    this.open = false;
    this.options = null;
    this.hours = 1;
    this.onToggle = null;
  }

  mount() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'confirm-screen is-panel sleep-window';
    root.innerHTML = `
      <div class="confirm-card">
        <div class="confirm-card__title">Jak dlouho spát?</div>
        <div class="sleep-sky">
          <div class="sleep-sky__view">
            <div class="sleep-sky__stars"></div>
            <div class="sleep-sky__land"></div>
            <div class="sleep-sky__later"></div>
            <div class="sleep-sky__line"></div>
            <div class="sleep-sky__body sky-body"></div>
          </div>
          <div class="sleep-sky__track">
            <div class="sleep-sky__marks"></div>
          </div>
        </div>
        <div class="sleep-window__hours">
          <button type="button" class="craft-qty__step" data-act="less">${CRAFT_ICONS.minus}</button>
          <div class="sleep-window__count"></div>
          <button type="button" class="craft-qty__step" data-act="more">${CRAFT_ICONS.plus}</button>
        </div>
        <div class="sleep-window__wake"></div>
        <div class="sleep-window__tired"></div>
        <div class="sleep-window__needs"></div>
        <div class="sleep-reward"></div>
        <div class="confirm-card__actions">
          <button type="button" class="confirm-card__btn" data-act="cancel">Zpět</button>
          <button type="button" class="confirm-card__btn" data-act="dawn">Do rána</button>
          <button type="button" class="confirm-card__btn confirm-card__btn--ok" data-act="sleep">Spát</button>
        </div>
      </div>`;
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    this.skyEl = root.querySelector('.sleep-sky');
    this.viewEl = root.querySelector('.sleep-sky__view');
    this.starsEl = root.querySelector('.sleep-sky__stars');
    this.trackEl = root.querySelector('.sleep-sky__track');
    this.marksEl = root.querySelector('.sleep-sky__marks');
    this.bodyEl = root.querySelector('.sleep-sky__body');
    root.querySelector('.sleep-sky__land').style.maskImage = `url('${ASSET_DIRS.sleep}land.png')`;
    this.countEl = root.querySelector('.sleep-window__count');
    this.rewardEl = root.querySelector('.sleep-reward');
    this.wakeEl = root.querySelector('.sleep-window__wake');
    this.tiredEl = root.querySelector('.sleep-window__tired');
    this.needsEl = root.querySelector('.sleep-window__needs');
    this.dawnBtn = root.querySelector('[data-act="dawn"]');
    const actions = {
      cancel: () => this.close(),
      dawn: () => this.setHours(this.options.dawnHours),
      sleep: () => this.confirm(),
      less: () => this.setHours(this.hours - 1),
      more: () => this.setHours(this.hours + 1),
    };
    root.addEventListener('click', (evt) => {
      const button = evt.target.closest('[data-act]');
      if (button) actions[button.dataset.act]();
    });
    root.addEventListener('pointerdown', (evt) => {
      if (evt.target === root) this.close();
    });
    this.skyEl.addEventListener('pointerdown', (evt) => {
      this.skyEl.setPointerCapture(evt.pointerId);
      this.pickAt(evt);
    });
    this.skyEl.addEventListener('pointermove', (evt) => {
      if (this.skyEl.hasPointerCapture(evt.pointerId)) this.pickAt(evt);
    });
    this.skyEl.addEventListener('wheel', (evt) => {
      evt.preventDefault();
      this.setHours(this.hours + (evt.deltaY < 0 ? 1 : -1));
    }, { passive: false });
  }

  ask(options) {
    this.mount();
    this.options = options;
    this.drawSky();
    const canDawn = options.dawnHours <= options.maxHours;
    this.dawnBtn.hidden = !canDawn;
    this.open = true;
    this.setHours(options.hours);
    this.root.classList.add('is-open');
    if (this.onToggle) this.onToggle(true);
  }

  drawSky() {
    const { now, day, maxHours } = this.options;
    const steps = maxHours * SKY_STEPS_PER_HOUR;
    const colors = Array.from({ length: steps + 1 }, (_, index) => skyColor(now + (index / SKY_STEPS_PER_HOUR) / 24, day));
    this.viewEl.style.backgroundImage = `linear-gradient(to right, ${colors.join(', ')})`;
    this.starsEl.innerHTML = Array.from({ length: STARS }, (_, index) => {
      const across = (index * 0.618) % 1;
      const shown = 1 - skyLight(now + (across * maxHours) / 24, day).dawn;
      return `<i style="left:${(across * 100).toFixed(1)}%;top:${((index * 0.383 + index * index * 0.017) % 1 * 90).toFixed(1)}%;opacity:${(shown * (0.35 + (index % 5) * 0.14)).toFixed(2)}"></i>`;
    }).join('');
    this.marksEl.innerHTML = Array.from({ length: maxHours + 1 }, (_, hour) => {
      const named = hour % LABEL_EVERY === 0;
      return `<i class="${named ? 'is-named' : ''}" style="left:${(hour / maxHours) * 100}%">${named ? `<span>${hour ? `${hour} h` : 'teď'}</span>` : ''}</i>`;
    }).join('');
  }

  pickAt(evt) {
    const box = this.trackEl.getBoundingClientRect();
    this.setHours(((evt.clientX - box.left) / box.width) * this.options.maxHours);
  }

  setHours(raw) {
    const { now, day, maxHours, dawnHours, preview, reward, tired } = this.options;
    const hours = Math.min(maxHours, Math.max(1, Math.round(raw)));
    this.hours = hours;
    const { sun, progress } = skyBody(now + hours / 24, day);
    this.skyEl.style.setProperty('--share', String(hours / maxHours));
    this.bodyEl.classList.toggle('is-sun', sun);
    this.bodyEl.style.top = `${(BODY_LOW - BODY_RISE * Math.sin(Math.PI * progress)).toFixed(1)}px`;
    this.bodyEl.style.setProperty('--low', lowInSky(progress));
    this.countEl.innerHTML = `<b>${hours}</b> ${hoursWord(hours)}`;
    this.wakeEl.textContent = `Vstaneš v ${clockText(now + hours / 24)}`;
    this.tiredEl.textContent = tired(hours);
    this.dawnBtn.classList.toggle('is-on', hours === dawnHours);
    this.root.querySelector('[data-act="less"]').disabled = hours <= 1;
    this.root.querySelector('[data-act="more"]').disabled = hours >= maxHours;
    this.needsEl.innerHTML = preview(hours).map(({ kind, label, from, to, max }) => {
      const part = (value) => `${Math.max(0, Math.min(1, value / max)) * 100}%`;
      return `<div class="sleep-need sleep-need--${kind}">
        <span class="sleep-need__icon" title="${label}">${VITAL_ICONS[kind]}</span>
        <div class="sleep-need__bar"><i style="width:${part(Math.max(from, to))}"></i><b style="width:${part(Math.min(from, to))}"></b></div>
        <span class="sleep-need__value">${Math.ceil(to)}</span>
        <span class="sleep-need__change">${changeText(Math.ceil(to) - Math.ceil(from))}</span>
      </div>`;
    }).join('');
    const { key, label, text } = reward(hours);
    this.rewardEl.classList.toggle('is-empty', !key);
    this.rewardEl.innerHTML = `
      <span class="sleep-reward__icon">${key ? EFFECT_ICONS[key] : ''}</span>
      <div><b>${label}</b><span>${text}</span></div>`;
  }

  confirm() {
    const { onConfirm } = this.options;
    const { hours } = this;
    this.close();
    onConfirm(hours);
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    if (this.onToggle) this.onToggle(false);
  }

  handleKey(evt) {
    if (!this.open) return false;
    if (evt.key === 'Enter') {
      if (!evt.repeat) this.confirm();
    } else if (evt.key === 'Escape') this.close();
    else if (KEY_STEPS[evt.key]) this.setHours(this.hours + KEY_STEPS[evt.key]);
    return true;
  }
}
