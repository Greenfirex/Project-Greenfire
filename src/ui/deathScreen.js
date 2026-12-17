// Okno smrti — ztmaví hru, napíše Zemřel jsi a nabídne načtení uložené hry.
// Když žádné uložení není, nabídne místo toho návrat do hlavního menu. Co se pak stane, řídí scéna.
export default class DeathScreen {

  constructor() {
    this.root = null;
    this.button = null;
    this.textEl = null;
    this.onLoad = null;
    this.onMenu = null;
    this.canLoad = true;
    this.open = false;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'death-screen';
    root.innerHTML = `
      <div class="death-card">
        <div class="death-card__title">Zemřel jsi</div>
        <div class="death-card__text"></div>
        <button type="button" class="death-card__btn"></button>
      </div>
    `;
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    this.textEl = root.querySelector('.death-card__text');
    this.button = root.querySelector('.death-card__btn');
    this.button.addEventListener('click', () => {
      const action = this.canLoad ? this.onLoad : this.onMenu;
      if (action) action();
    });
    return root;
  }

  show(canLoad) {
    this.mount();
    this.canLoad = canLoad !== false;
    this.textEl.textContent = this.canLoad
      ? 'Vrať se k poslední uložené hře.'
      : 'Nemáš žádnou uloženou hru.';
    this.button.textContent = this.canLoad ? 'Načíst hru' : 'Do hlavního menu';
    this.open = true;
    this.root.classList.add('is-open');
    this.button.focus();
  }

  hide() {
    this.open = false;
    if (this.button) this.button.blur();
    if (this.root) this.root.classList.remove('is-open');
  }
}
