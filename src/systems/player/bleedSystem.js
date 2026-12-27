// Krvácení tvorů po bodnutí: každou vteřinu ubere trochu zdraví, nové bodnutí ho jen obnoví na plný čas.
// Kolik a komu ubrat hlásí scéně; nic z toho se neukládá.
const TICK = 1;

export default class BleedSystem {

  constructor() {
    this.wounds = new Map();
    this.onTick = null;
  }

  start(creature, damage, seconds) {
    const open = this.wounds.get(creature);
    this.wounds.set(creature, {
      damage: Math.max(damage, open ? open.damage : 0),
      ticks: Math.round(seconds / TICK),
      wait: open ? open.wait : TICK,
    });
  }

  update(dt) {
    if (!(dt > 0)) return;
    for (const [creature, wound] of this.wounds) {
      if (creature.dead) {
        this.wounds.delete(creature);
        continue;
      }
      wound.wait -= dt;
      if (wound.wait > 0) continue;
      wound.wait += TICK;
      wound.ticks -= 1;
      if (this.onTick) this.onTick(creature, wound.damage);
      if (wound.ticks <= 0 || creature.dead) this.wounds.delete(creature);
    }
  }

  clear() {
    this.wounds.clear();
  }
}
