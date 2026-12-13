// Počasí — vybírá, co přijde po současném počasí, a plynule je prolíná.
// Ostatním hlásí jen čísla (oblačnost, déšť, vítr, mlha, blesky); jak to vypadá, řeší scéna a světla.
// Drží i mokrost země: za deště roste, potom pomalu schne.
import { WEATHER, WEATHER_START, WEATHER_BLEND_HOURS, WEATHER_WET } from '../../data/catalogs/weather.js';

const LOOK_KEYS = ['cloud', 'rain', 'wind', 'fog', 'lightning'];

function inHours(hour, [from, to]) {
  return from <= to ? hour >= from && hour < to : hour >= from || hour < to;
}

export default class WeatherSystem {

  constructor() {
    this.dayLengthSeconds = 0;
    this.from = WEATHER_START;
    this.kind = WEATHER_START;
    this.blend = 1;
    this.left = this.pickDuration(WEATHER_START);
    this.wetness = 0;
    this.mixed = { cloud: 0, rain: 0, wind: 1, fog: 0, lightning: 0 };
    this.refreshMix();
  }

  configure(dayLengthSeconds) {
    this.dayLengthSeconds = Number.isFinite(dayLengthSeconds) && dayLengthSeconds > 0 ? dayLengthSeconds : 0;
  }

  update(deltaSeconds, timeOfDay) {
    if (!this.dayLengthSeconds || !(deltaSeconds > 0)) return false;
    const hours = (deltaSeconds / this.dayLengthSeconds) * 24;
    this.left -= hours;
    if (this.left <= 0) this.change(this.pickNext(timeOfDay * 24));
    this.soak(hours);
    if (this.blend >= 1) return false;
    this.blend = Math.min(1, this.blend + hours / WEATHER_BLEND_HOURS);
    this.refreshMix();
    return true;
  }

  soak(hours) {
    const rain = this.mixed.rain;
    this.wetness = rain > WEATHER_WET.rainFrom
      ? Math.min(1, this.wetness + (rain * hours) / WEATHER_WET.soakHours)
      : Math.max(0, this.wetness - hours / WEATHER_WET.dryHours);
  }

  change(kind, instant = false) {
    if (!WEATHER[kind]) return;
    this.from = instant ? kind : this.current();
    this.kind = kind;
    this.blend = instant ? 1 : 0;
    this.left = this.pickDuration(kind);
    this.refreshMix();
  }

  current() {
    return this.blend >= 0.5 ? this.kind : this.from;
  }

  name() {
    return WEATHER[this.current()].name;
  }

  pickDuration(kind) {
    const [min, max] = WEATHER[kind].duration;
    return min + Math.random() * (max - min);
  }

  pickNext(hour) {
    const options = Object.entries(WEATHER[this.kind].next).map(([kind, weight]) => {
      const def = WEATHER[kind];
      const fits = !def || !def.hours || inHours(hour, def.hours);
      return [kind, def ? weight * (fits ? 1 : def.offHours ?? 1) : 0];
    });
    const total = options.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * total;
    for (const [kind, weight] of options) {
      roll -= weight;
      if (roll <= 0 && weight > 0) return kind;
    }
    return WEATHER_START;
  }

  refreshMix() {
    const a = WEATHER[this.from];
    const b = WEATHER[this.kind];
    const t = this.blend * this.blend * (3 - 2 * this.blend);
    for (const key of LOOK_KEYS) this.mixed[key] = a[key] + (b[key] - a[key]) * t;
  }

  mix() {
    return this.mixed;
  }

  serialize() {
    return { from: this.from, kind: this.kind, blend: this.blend, left: this.left, wetness: this.wetness };
  }

  apply(data) {
    const valid = (kind) => typeof kind === 'string' && Boolean(WEATHER[kind]);
    const kind = data && valid(data.kind) ? data.kind : WEATHER_START;
    this.kind = kind;
    this.from = data && valid(data.from) ? data.from : kind;
    this.blend = data && Number.isFinite(data.blend) ? Math.max(0, Math.min(1, data.blend)) : 1;
    this.left = data && Number.isFinite(data.left) && data.left > 0 ? data.left : this.pickDuration(kind);
    this.wetness = data && Number.isFinite(data.wetness) ? Math.max(0, Math.min(1, data.wetness)) : 0;
    this.refreshMix();
  }

  defaultState() {
    return { from: WEATHER_START, kind: WEATHER_START, blend: 1, left: WEATHER[WEATHER_START].duration[0], wetness: 0 };
  }
}
