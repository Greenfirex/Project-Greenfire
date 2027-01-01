// Cedulky „Chybí model“ nad postavami s půjčeným vzhledem, jen při vývoji. Dostanou hotové obrazové pozice, samy nic nepočítají.
export default class ModelTags {

  constructor() {
    this.tags = new Map();
  }

  update(items) {
    const seen = new Set(items.map((item) => item.key));
    for (const [key, tag] of this.tags) {
      if (seen.has(key)) continue;
      tag.remove();
      this.tags.delete(key);
    }
    for (const { key, x, y } of items) {
      if (!this.tags.has(key)) this.tags.set(key, this.build());
      this.tags.get(key).style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
    }
  }

  build() {
    const tag = document.createElement('div');
    tag.className = 'hud-model-tag';
    tag.textContent = 'Chybí model';
    document.getElementById('hud-layer').appendChild(tag);
    return tag;
  }
}
