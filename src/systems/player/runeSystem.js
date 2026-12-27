// Paměť runového kamene — která místa už zná a kdy ho půjde znovu použít (v čase hry, takže odpočinek ubíhá i ve spánku).
import { RUNE_PLACES } from '../../data/catalogs/runes.js';

export default class RuneSystem {

  constructor() {
    this.places = new Set();
    this.readyAt = 0;
  }

  knows(place) {
    return this.places.has(place);
  }

  attune(place) {
    if (!RUNE_PLACES[place] || this.places.has(place)) return false;
    this.places.add(place);
    return true;
  }

  spend(now, seconds) {
    this.readyAt = now + seconds;
  }

  waitLeft(now) {
    return Math.max(0, this.readyAt - now);
  }

  wake(now) {
    if (!this.readyAt || now < this.readyAt) return false;
    this.readyAt = 0;
    return true;
  }

  serialize() {
    return { places: [...this.places], readyAt: this.readyAt };
  }

  defaultState() {
    return { places: [], readyAt: 0 };
  }

  apply(data) {
    const places = data && Array.isArray(data.places) ? data.places : [];
    this.places = new Set(places.filter((place) => typeof place === 'string' && RUNE_PLACES[place]));
    this.readyAt = data && Number.isFinite(data.readyAt) && data.readyAt > 0 ? data.readyAt : 0;
  }
}
