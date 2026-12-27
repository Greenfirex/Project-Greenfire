// Výběr cíle runového kamene — kulatý pohled na ostrov v kamenném rámu. Prozkoumaná část je vidět v zelené mlze, na ní svítí znaky míst, která kámen zná.
// Klik na znak (nebo jeho číslo na klávesnici) místo vybere, Esc a klik vedle okno zavře. Malbu ostrova, místa i to, co se po výběru stane, dodá scéna.
import { CLIFF_TEXTURE } from '../data/catalogs/assetPaths.js';
import { RUNE_INK } from '../data/catalogs/runes.js';

const VIEW_PX = 1100;
const FIT = 0.6;
const MIN_REACH = 30;
const MIST = { tint: 'rgba(12, 74, 70, 0.45)', center: '#0c2b29', edge: '#030a0a' };
const PATH_BEND = 0.16;
const PATH_GAP = 5;
const SIGN = `<svg viewBox="0 0 24 24"><path d="${RUNE_INK.sign}"/></svg>`;

export default class RuneWindow {

  constructor() {
    this.root = null;
    this.open = false;
    this.options = null;
    this.onToggle = null;
  }

  mount() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'confirm-screen is-panel rune-window';
    root.innerHTML = `
      <div class="rune-window__title">Kam tě má kámen přenést?</div>
      <div class="rune-ring">
        <div class="rune-ring__sign">${SIGN}</div>
        <div class="rune-view">
          <canvas width="${VIEW_PX}" height="${VIEW_PX}"></canvas>
          <svg class="rune-view__way" viewBox="0 0 100 100"><path/></svg>
          <div class="rune-view__places"></div>
        </div>
      </div>
      <div class="rune-window__rest"></div>
      <button type="button" class="confirm-card__btn" data-act="cancel">Zpět</button>`;
    root.style.setProperty('--rune', RUNE_INK.color);
    root.style.setProperty('--rune-stone', `url('${CLIFF_TEXTURE}')`);
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    this.ctx = root.querySelector('canvas').getContext('2d');
    this.wayEl = root.querySelector('.rune-view__way');
    this.placesEl = root.querySelector('.rune-view__places');
    this.restEl = root.querySelector('.rune-window__rest');
    root.addEventListener('click', (evt) => {
      const place = evt.target.closest('[data-place]');
      if (place && !place.disabled) this.pick(place.dataset.place);
      else if (evt.target.closest('[data-act="cancel"]')) this.close();
    });
    root.addEventListener('pointerdown', (evt) => {
      if (evt.target === root) this.close();
    });
    this.placesEl.addEventListener('pointerover', (evt) => this.showWay(evt.target.closest('[data-place]')));
    this.placesEl.addEventListener('pointerleave', () => this.showWay(null));
  }

  ask(options) {
    this.mount();
    this.options = options;
    const { places, player } = options;
    this.fitView([...places, player]);
    this.drawIsland(options.island);
    this.placesEl.replaceChildren(...places.map((place, index) => this.placeButton(place, index)));
    if (!places.some((place) => place.here)) this.placesEl.append(this.playerDot(player));
    this.showWay(null);
    this.restEl.textContent = options.rest;
    this.open = true;
    this.root.classList.add('is-open');
    if (this.onToggle) this.onToggle(true);
  }

  fitView(points) {
    const xs = points.map((point) => point.cx);
    const zs = points.map((point) => point.cz);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const far = Math.max(...points.map((point) => Math.hypot(point.cx - cx, point.cz - cz)));
    this.view = { cx, cz, reach: Math.max(MIN_REACH, far / FIT) };
  }

  spotOf({ cx, cz }) {
    const { view } = this;
    return { x: 50 + ((cx - view.cx) / view.reach) * 50, y: 50 - ((cz - view.cz) / view.reach) * 50 };
  }

  drawIsland({ sheet, bounds }) {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, VIEW_PX, VIEW_PX);
    if (sheet && bounds) {
      const from = this.spotOf({ cx: bounds.minCx - 0.5, cz: bounds.maxCz + 0.5 });
      const to = this.spotOf({ cx: bounds.maxCx + 0.5, cz: bounds.minCz - 0.5 });
      const px = VIEW_PX / 100;
      ctx.drawImage(sheet, from.x * px, from.y * px, (to.x - from.x) * px, (to.y - from.y) * px);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = MIST.tint;
      ctx.fillRect(0, 0, VIEW_PX, VIEW_PX);
    }
    ctx.globalCompositeOperation = 'destination-over';
    const half = VIEW_PX / 2;
    const mist = ctx.createRadialGradient(half, half, 0, half, half, half);
    mist.addColorStop(0, MIST.center);
    mist.addColorStop(1, MIST.edge);
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, VIEW_PX, VIEW_PX);
  }

  placeAt(node, point) {
    const { x, y } = this.spotOf(point);
    node.style.left = `${x}%`;
    node.style.top = `${y}%`;
    return node;
  }

  placeButton(place, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rune-place';
    button.dataset.place = place.key;
    button.disabled = place.here;
    button.style.setProperty('--order', String(index));
    button.innerHTML = `${SIGN}<span class="rune-place__name"></span>`;
    const name = button.querySelector('.rune-place__name');
    name.textContent = place.label;
    const note = document.createElement('i');
    note.textContent = place.here ? 'tady stojíš' : String(index + 1);
    name.append(note);
    return this.placeAt(button, place);
  }

  playerDot(player) {
    const dot = document.createElement('div');
    dot.className = 'rune-you';
    dot.title = 'Tady stojíš';
    return this.placeAt(dot, player);
  }

  showWay(button) {
    const place = button && !button.disabled ? this.options.places.find((item) => item.key === button.dataset.place) : null;
    this.wayEl.classList.toggle('is-shown', Boolean(place));
    if (!place) return;
    const from = this.spotOf(this.options.player);
    const to = this.spotOf(place);
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const length = Math.hypot(dx, dy);
    if (length <= PATH_GAP * 2) {
      this.wayEl.classList.remove('is-shown');
      return;
    }
    const [ux, uy] = [(dx / length) * PATH_GAP, (dy / length) * PATH_GAP];
    const bend = { x: (from.x + to.x) / 2 + dy * PATH_BEND, y: (from.y + to.y) / 2 - dx * PATH_BEND };
    this.wayEl.firstElementChild.setAttribute('d', `M${from.x + ux} ${from.y + uy} Q${bend.x} ${bend.y} ${to.x - ux} ${to.y - uy}`);
  }

  pick(key) {
    const { onPick } = this.options;
    this.close();
    onPick(key);
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    if (this.onToggle) this.onToggle(false);
  }

  handleKey(evt) {
    if (!this.open) return false;
    const place = this.options.places[Number(evt.key) - 1];
    if (evt.key === 'Escape') this.close();
    else if (place && !place.here && !evt.repeat) this.pick(place.key);
    return true;
  }
}
