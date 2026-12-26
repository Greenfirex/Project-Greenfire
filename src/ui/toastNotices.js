// Zlatá oznámení uprostřed obrazovky — to nejdůležitější, co hráč nemá přehlédnout (nový úkol, nová úroveň, nové recepty).
// Oznámení má malý nadpis (co se stalo), velký název a drobný řádek pod ním, nahoře může být obrázek. Ukazují se po jednom; když čeká další, zmizí dřív.
// Zmizí kliknutím kamkoli (kliknutí přitom normálně projde do hry, tookClick jen řekne, že patřilo oznámení) nebo samy po chvíli. Do hry nezasahují, zvuk pustí scéna přes onShow.
const SHOW_MS = 4200;
const SHOW_QUEUED_MS = 2600;
const FADE_MS = 450;
const CLICK_AFTER_MS = 700;

export default class ToastNotices {

  constructor() {
    this.root = null;
    this.imageEl = null;
    this.captionEl = null;
    this.titleEl = null;
    this.detailEl = null;
    this.queue = [];
    this.busy = false;
    this.held = true;
    this.timer = 0;
    this.shownAt = 0;
    this.tookClick = false;
    this.onShow = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'hud-toast';
    root.title = 'Kliknutím zavřeš';
    root.innerHTML = '<img class="hud-toast__image" alt="" hidden><div class="hud-toast__caption"></div><div class="hud-toast__title"></div><div class="hud-toast__detail"></div>';
    this.imageEl = root.querySelector('.hud-toast__image');
    this.captionEl = root.querySelector('.hud-toast__caption');
    this.titleEl = root.querySelector('.hud-toast__title');
    this.detailEl = root.querySelector('.hud-toast__detail');
    root.addEventListener('mousedown', (evt) => evt.preventDefault());
    window.addEventListener('pointerdown', () => {
      this.tookClick = this.busy;
      if (performance.now() - this.shownAt >= CLICK_AFTER_MS) this.dismiss();
    }, true);
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    return root;
  }

  push({ caption = '', title = '', detail = '', sound, tone = '', image = '' } = {}) {
    if (!title) return;
    this.queue.push({ caption, title, detail, sound, tone, image });
    if (this.busy && this.root.classList.contains('is-on')) this.hurry();
    this.next();
  }

  hold() {
    this.held = true;
  }

  release() {
    this.held = false;
    this.next();
  }

  next() {
    if (this.held || this.busy || !this.queue.length) return;
    this.mount();
    const toast = this.queue.shift();
    this.busy = true;
    this.imageEl.hidden = !toast.image;
    if (toast.image) this.imageEl.src = toast.image;
    this.captionEl.textContent = toast.caption;
    this.captionEl.hidden = !toast.caption;
    this.titleEl.textContent = toast.title;
    this.detailEl.textContent = toast.detail;
    this.detailEl.hidden = !toast.detail;
    this.root.dataset.tone = toast.tone;
    this.root.classList.add('is-on');
    if (this.onShow) this.onShow(toast);
    this.shownAt = performance.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.dismiss(), this.queue.length ? SHOW_QUEUED_MS : SHOW_MS);
  }

  hurry() {
    const left = SHOW_QUEUED_MS - (performance.now() - this.shownAt);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.dismiss(), Math.max(0, left));
  }

  dismiss() {
    if (!this.root || !this.root.classList.contains('is-on')) return;
    clearTimeout(this.timer);
    this.root.classList.remove('is-on');
    this.timer = setTimeout(() => {
      this.busy = false;
      this.next();
    }, FADE_MS);
  }

  clear() {
    clearTimeout(this.timer);
    this.queue = [];
    this.busy = false;
    if (this.root) this.root.classList.remove('is-on');
  }
}
