// Ukazatel rybaření nad spodní lištou — co se právě děje a při zdolávání napětí vlasce a kolik rybě ještě chybí ke břehu.
// Sám nic nepočítá, jen kreslí, co mu scéna pošle.
export default class FishingPanel {
  constructor() {
    this.root = null;
    this.shown = null;
  }

  mount() {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'hud-fishing is-hidden';
    root.innerHTML = `
      <div class="hud-fishing__text"></div>
      <div class="hud-fishing__fight">
        <div class="hud-fishing__row"><span>Vlasec</span><div class="hud-fishing__bar is-line"><i></i></div></div>
        <div class="hud-fishing__row"><span>Ryba</span><div class="hud-fishing__bar is-fish"><i></i></div></div>
      </div>
    `;
    document.body.appendChild(root);
    this.root = root;
    this.text = root.querySelector('.hud-fishing__text');
    this.line = root.querySelector('.is-line i');
    this.fish = root.querySelector('.is-fish i');
  }

  show({ text, tone = '', tension = null, progress = null }) {
    this.mount();
    const fight = tension !== null;
    const key = `${text}|${tone}|${fight}`;
    if (key !== this.shown) {
      this.shown = key;
      this.text.textContent = text;
      this.root.className = `hud-fishing${tone ? ` is-${tone}` : ''}${fight ? ' is-fight' : ''}`;
    }
    if (!fight) return;
    this.line.style.width = `${Math.round(tension * 100)}%`;
    this.fish.style.width = `${Math.round(progress * 100)}%`;
  }

  hide() {
    if (!this.root || this.shown === null) return;
    this.shown = null;
    this.root.classList.add('is-hidden');
  }
}
