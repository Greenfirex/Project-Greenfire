// Blesky za bouřky — kdy udeří, jak záblesk zabliká a kdy po něm zahřmí (blízký hned, vzdálený se zpožděním).
// Hlásí jen sílu záblesku a hromy, které právě dorazily; světla a zvuk podle toho nastaví scéna.
import { WEATHER_LIGHTNING } from '../../data/catalogs/weather.js';
import { randomIn } from '../../utils/rng.js';

export default class LightningSystem {

  constructor() {
    this.wait = randomIn(WEATHER_LIGHTNING.every);
    this.age = Infinity;
    this.pulses = [];
    this.thunders = [];
    this.heard = [];
    this.flash = 0;
  }

  update(dt, amount) {
    const cfg = WEATHER_LIGHTNING;
    this.heard.length = 0;
    if (amount > 0) {
      this.wait -= dt * amount;
      if (this.wait <= 0) {
        this.strike();
        this.wait = randomIn(cfg.every);
      }
    }
    for (const thunder of this.thunders) thunder.left -= dt;
    for (const thunder of this.thunders) if (thunder.left <= 0) this.heard.push(thunder.kind);
    if (this.heard.length) this.thunders = this.thunders.filter((thunder) => thunder.left > 0);
    this.age += dt;
    let flash = 0;
    for (const [at, strength] of this.pulses) {
      const since = this.age - at;
      if (since >= 0) flash = Math.max(flash, strength * Math.exp(-since / cfg.fadeSeconds));
    }
    this.flash = flash < 0.01 ? 0 : flash;
    return this.flash;
  }

  strike() {
    const cfg = WEATHER_LIGHTNING;
    const kind = Math.random() < cfg.nearShare ? 'near' : 'far';
    const strength = randomIn(cfg[kind].flash);
    const count = 1 + Math.floor(Math.random() * cfg.pulses.length);
    this.pulses = cfg.pulses.slice(0, count).map(([at, share]) => [at, strength * share]);
    this.age = 0;
    this.thunders.push({ kind, left: randomIn(cfg[kind].delay) });
  }
}
