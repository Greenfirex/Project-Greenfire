// Panel vpravo se statistikami tvora, kterého si hráč klikem vybral — ve stylu deníku: portrét v kruhu životů, jméno
// a oddíly Boj, Odolnosti a Pohyb. Sám nic nepočítá: dostane hotový pohled od scény a kliknutí na křížek ohlásí přes onClose.
import { ringSvg, setRingProgress } from './progressRing.js';
import { CRAFT_ICONS } from './craftIcons.js';
import { STAT_ICONS } from './statIcons.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export default class CreaturePanel {

  constructor() {
    this.root = null;
    this.shown = false;
    this.lastBody = null;
    this.onClose = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = element('div', 'creature-pane');
    root.id = 'hud-creature';
    root.innerHTML = `
      <button type="button" class="pane-close" title="Zavřít (Esc)">${CRAFT_ICONS.close}</button>
      <div class="creature-pane__top">
        <div class="pane-hero creature-pane__hero">${ringSvg(1)}<div class="pane-hero__pic creature-pane__pic"></div></div>
        <div class="journal-chapter creature-pane__tier"></div>
        <div class="journal-name creature-pane__name"></div>
        <div class="creature-pane__health"></div>
      </div>
      <div class="creature-pane__body"></div>
      <div class="creature-pane__hint"></div>`;
    this.heroEl = root.querySelector('.creature-pane__hero');
    this.picEl = root.querySelector('.creature-pane__pic');
    this.tierEl = root.querySelector('.creature-pane__tier');
    this.nameEl = root.querySelector('.creature-pane__name');
    this.healthEl = root.querySelector('.creature-pane__health');
    this.bodyEl = root.querySelector('.creature-pane__body');
    this.hintEl = root.querySelector('.creature-pane__hint');
    root.querySelector('.pane-close').addEventListener('click', (evt) => {
      evt.stopPropagation();
      if (this.onClose) this.onClose();
    });
    (document.getElementById('hud-layer') || document.body).appendChild(root);
    this.root = root;
    return root;
  }

  show(view) {
    if (!view) return;
    this.mount();
    const ratio = view.total > 0 ? Math.max(0, Math.min(1, view.left / view.total)) : 0;
    setRingProgress(this.heroEl, ratio);
    this.heroEl.classList.toggle('is-low', ratio <= 0.3);
    this.tierEl.textContent = view.subtitle || '';
    this.nameEl.textContent = view.title || '';
    this.healthEl.replaceChildren();
    if (view.health) {
      this.healthEl.append(element('span', '', 'Životy '), element('strong', view.health.locked ? 'is-locked' : '', view.health.value));
    }
    this.hintEl.textContent = view.hint || '';
    this.renderPortrait(view.portrait || '');
    this.renderBody(view.sections || []);
    if (this.shown) return;
    this.root.classList.add('is-open');
    this.shown = true;
  }

  renderPortrait(src) {
    if (this.picEl.dataset.src === src) return;
    this.picEl.dataset.src = src;
    this.picEl.replaceChildren();
    if (!src) {
      this.picEl.textContent = '?';
      return;
    }
    const image = element('img');
    image.alt = '';
    image.addEventListener('error', () => {
      this.picEl.textContent = '?';
    });
    image.src = src;
    this.picEl.appendChild(image);
  }

  renderBody(sections) {
    const key = JSON.stringify(sections);
    if (key === this.lastBody) return;
    this.lastBody = key;
    this.bodyEl.replaceChildren(...sections.filter((section) => section.rows.length).map((section) => {
      const box = element('div', 'creature-pane__section');
      box.appendChild(element('div', 'pane-label', section.label));
      const list = element('div', section.grid ? 'creature-pane__rows is-grid' : 'creature-pane__rows');
      for (const row of section.rows) {
        const line = element('div', row.locked ? 'hud-row is-locked' : 'hud-row');
        const label = element('span', 'creature-pane__label');
        if (row.icon && STAT_ICONS[row.icon]) {
          const icon = element('span', 'creature-pane__icon');
          icon.innerHTML = STAT_ICONS[row.icon];
          label.appendChild(icon);
        }
        label.append(row.label);
        line.append(label, element('strong', '', row.value));
        list.appendChild(line);
      }
      box.appendChild(list);
      return box;
    }));
  }

  hide() {
    if (!this.shown || !this.root) return;
    this.root.classList.remove('is-open');
    this.shown = false;
  }
}
