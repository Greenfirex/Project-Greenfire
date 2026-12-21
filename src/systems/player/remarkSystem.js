// Poznámky postavy — pamatuje si, co už postava řekla, a hlídá pauzu mezi poznámkami, aby jich nebylo moc.
// Sama nic neukazuje: `pick` vrátí poznámku, kterou smí postava právě teď říct, nebo nic. Čas běží jen s logikou hry.
import { REMARKS, REMARK_GAP_SECONDS } from '../../data/catalogs/remarks.js';

export default class RemarkSystem {

  constructor() {
    this.said = new Map();
    this.clock = 0;
    this.lastAt = -Infinity;
  }

  tick(dt) {
    if (Number.isFinite(dt) && dt > 0) this.clock += dt;
  }

  pick(key) {
    const remark = REMARKS[key];
    if (!remark) return null;
    if (this.said.has(key) && !(Number.isFinite(remark.again) && this.clock - this.said.get(key) >= remark.again)) return null;
    if (!remark.urgent && this.clock - this.lastAt < REMARK_GAP_SECONDS) return null;
    this.said.set(key, this.clock);
    this.lastAt = this.clock;
    return remark;
  }

  defaultState() {
    return { said: [] };
  }

  serialize() {
    return { said: [...this.said.keys()] };
  }

  apply(data) {
    this.said = new Map();
    this.clock = 0;
    this.lastAt = -Infinity;
    for (const key of Array.isArray(data && data.said) ? data.said : []) {
      if (REMARKS[key]) this.said.set(key, 0);
    }
  }
}
