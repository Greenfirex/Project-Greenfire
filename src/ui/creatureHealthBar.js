// Proužky zdraví nad tvory — dostane hotové obrazové pozice a poměr zdraví.
// Sám nic nepočítá a o scéně neví; proužky jen zobrazuje, posouvá a schovává.

export default class CreatureHealthBar {

  constructor() {
    this.layer = null;
    this.bars = new Map();
  }

  mount() {
    if (this.layer) return this.layer;
    this.layer = document.getElementById('hud-layer') || document.body;
    return this.layer;
  }

  update(items) {
    this.mount();
    const seen = new Set();
    for (const item of items || []) {
      if (!item || item.key === undefined || item.key === null) continue;
      if (!Number.isFinite(item.x) || !Number.isFinite(item.y)) continue;
      const key = String(item.key);
      const bar = this.barFor(key);
      seen.add(key);
      this.show(bar);
      bar.root.style.transform = `translate(-50%, -50%) translate(${item.x}px, ${item.y}px)`;
      const ratio = Number.isFinite(item.ratio) ? Math.max(0, Math.min(1, item.ratio)) : 1;
      const percent = ratio > 0 ? Math.max(2, Math.round(ratio * 100)) : 0;
      if (bar.percent !== percent) {
        bar.root.classList.toggle('is-hit', bar.visible && bar.percent > percent);
        bar.percent = percent;
        bar.root.style.setProperty('--health', `${percent}%`);
      }
    }
    for (const [key, bar] of this.bars) {
      if (!seen.has(key)) this.hide(bar);
    }
  }

  barFor(key) {
    const existing = this.bars.get(key);
    if (existing) return existing;
    const root = document.createElement('div');
    root.className = 'hud-creature-health';
    root.innerHTML = '<div class="hud-creature-health__fill"></div>';
    root.style.display = 'none';
    this.layer.appendChild(root);
    const bar = {
      root,
      percent: -1,
      visible: false,
    };
    this.bars.set(key, bar);
    return bar;
  }

  show(bar) {
    if (bar.visible) return;
    bar.visible = true;
    bar.root.style.display = '';
  }

  hide(bar) {
    if (!bar.visible) return;
    bar.visible = false;
    bar.percent = -1;
    bar.root.style.display = 'none';
  }
}
