// Karta kapitoly — obraz ve zlatém rámu přes ztmavenou hru, pod ním „Prolog · Ztroskotání“. Ukáže se na začátku kapitoly.
// Po chvíli zmizí sama, kliknutím nebo klávesou dřív (v úvodu hry kliknutí nestačí). Do hry nezasahuje; onClose zavolá, jakmile začne mizet.
const SHOW_MS = 6500;
const FADE_MS = 1400;
const LOAD_WAIT_MS = 2500;

export default class ChapterCard {

  constructor() {
    this.root = null;
    this.artEl = null;
    this.labelEl = null;
    this.titleEl = null;
    this.open = false;
    this.closing = false;
    this.timer = 0;
    this.onClose = null;
    this.clickable = true;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'chapter-card';
    root.innerHTML = [
      '<div class="chapter-card__frame"><div class="chapter-card__art"></div></div>',
      '<div class="chapter-card__text">',
      '<div class="chapter-card__label"></div><div class="chapter-card__title"></div><div class="chapter-card__line"></div>',
      '</div>',
    ].join('');
    this.artEl = root.querySelector('.chapter-card__art');
    this.labelEl = root.querySelector('.chapter-card__label');
    this.titleEl = root.querySelector('.chapter-card__title');
    root.addEventListener('mousedown', (evt) => evt.preventDefault());
    root.addEventListener('click', () => {
      if (this.clickable) this.close();
    });
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    return root;
  }

  show({ label, title, image }, onClose, clickable = true) {
    this.mount();
    this.clickable = clickable;
    this.root.classList.toggle('is-clickable', clickable);
    clearTimeout(this.timer);
    this.open = true;
    this.closing = false;
    this.onClose = onClose || null;
    this.labelEl.textContent = label;
    this.titleEl.textContent = title;
    this.root.classList.remove('is-on', 'is-out');
    this.root.classList.add('is-shown');
    const picture = new Image();
    let started = false;
    const start = () => {
      if (started || !this.open || this.closing) return;
      started = true;
      this.artEl.style.backgroundImage = `url('${image}')`;
      this.root.classList.add('is-on');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.close(), SHOW_MS);
    };
    picture.onload = start;
    picture.onerror = start;
    picture.src = image;
    this.timer = setTimeout(start, LOAD_WAIT_MS);
  }

  covering() {
    return this.open && Number(getComputedStyle(this.root).opacity) > 0.95;
  }

  close() {
    if (!this.open || this.closing) return;
    this.closing = true;
    clearTimeout(this.timer);
    this.root.classList.add('is-out');
    const done = this.onClose;
    this.onClose = null;
    if (done) done();
    this.timer = setTimeout(() => {
      this.open = false;
      this.closing = false;
      this.root.classList.remove('is-shown', 'is-on', 'is-out');
    }, FADE_MS);
  }
}
