// Pravidla minihry na rybaření — nahození, čekání s falešnými ťuky, záběr, zdolávání napnutým vlascem a výsledek.
// Zároveň si pamatuje, co už hráč chytil, kolik kusů a jak velký byl nejdelší. Postavu, vodu ani batoh nezná, jen hlásí, co se stalo.
import { FISH_SPECIES, FLOTSAM, FISHING, FIGHT, RANK_EASE, anglerRank } from '../../data/catalogs/fishing.js';
import { randomIn } from '../../utils/rng.js';

function pickByWeight(list) {
  const total = list.reduce((sum, { weight }) => sum + weight, 0);
  let roll = Math.random() * total;
  return list.find(({ weight }) => (roll -= weight) < 0) || list[list.length - 1] || null;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

export default class FishingSystem {
  constructor() {
    this.phase = null;
    this.onEvent = null;
    this.apply(this.defaultState());
  }

  total() {
    return Object.values(this.catches).reduce((sum, { count }) => sum + count, 0);
  }

  rank() {
    return anglerRank(this.total());
  }

  tell(type, data = {}) {
    if (this.onEvent) this.onEvent(type, data);
  }

  cast(place, seconds) {
    this.place = place;
    this.phase = 'cast';
    this.left = seconds;
    this.nibbled = Infinity;
  }

  stop() {
    this.phase = null;
    this.place = null;
    this.prize = null;
  }

  rest() {
    this.phase = 'rest';
    this.prize = null;
  }

  startWait(extra = 0) {
    const { place } = this;
    const scale = Object.entries(FISHING.waitScale).reduce((sum, [key, value]) => (place[key] ? sum * value : sum), 1);
    this.phase = 'wait';
    this.left = randomIn(FISHING.wait) * scale * (1 - RANK_EASE.wait * this.rank()) + extra;
    this.nibbled = Infinity;
    this.nextNibble = randomIn(FISHING.nibbleGap);
  }

  tick(dt, pulling) {
    if (!this.phase || this.phase === 'rest') return;
    if (this.phase === 'fight') {
      this.fight(dt, pulling);
      return;
    }
    this.left -= dt;
    if (this.phase === 'wait') this.wait(dt);
    if (this.left > 0) return;
    if (this.phase === 'cast') this.startWait();
    else if (this.phase === 'wait') this.bite();
    else if (this.phase === 'bite') this.miss();
    else if (this.phase === 'land') this.finish();
  }

  wait(dt) {
    this.nibbled += dt;
    this.nextNibble -= dt;
    if (this.nextNibble > 0 || this.left < 1.2) return;
    this.nextNibble = randomIn(FISHING.nibbleGap);
    this.nibbled = 0;
    this.tell('nibble');
  }

  bite() {
    this.prize = this.pickPrize();
    this.phase = 'bite';
    this.left = FISHING.biteWindow + RANK_EASE.biteWindow * this.rank();
    this.tell('bite');
  }

  miss() {
    this.prize = null;
    this.tell('missed');
    this.place = { ...this.place, bait: false };
    this.startWait();
  }

  strike() {
    if (this.phase === 'bite') {
      this.hook();
      return;
    }
    if (this.phase !== 'wait') return;
    if (this.nibbled <= FISHING.nibbleWindow) {
      this.tell('scared');
      this.startWait(FISHING.scaredWait);
      return;
    }
    this.tell('pulledOut');
    this.rest();
  }

  hook() {
    if (this.prize.flotsam) {
      this.tell('hooked', { prize: this.prize });
      this.startLanding();
      return;
    }
    this.phase = 'fight';
    this.progress = FIGHT.start.progress;
    this.tension = FIGHT.start.tension;
    this.slack = 0;
    this.rush = 0;
    this.nextRush = randomIn(FIGHT.rushGap);
    this.tell('hooked', { prize: this.prize });
  }

  fight(dt, pulling) {
    const { power } = this.prize;
    if (this.rush > 0) this.rush = Math.max(0, this.rush - dt);
    else {
      this.nextRush -= dt * (0.6 + power);
      if (this.nextRush <= 0) {
        this.rush = randomIn(FIGHT.rushLength) * (0.6 + 0.5 * power);
        this.nextRush = randomIn(FIGHT.rushGap);
        this.tell('rush');
      }
    }
    const rushing = this.rush > 0 ? 1 : 0;
    const ease = 1 - RANK_EASE.tighten * this.rank();
    const { tighten, gain, lose } = FIGHT;
    if (pulling) {
      this.tension += (tighten.base + tighten.power * power + tighten.rush * rushing * power) * ease * dt;
      const firm = this.tension < FIGHT.slackTension ? gain.slack : 1;
      this.progress += (gain.base - gain.power * power) * firm * (rushing ? gain.rush : 1) * dt;
    } else {
      this.tension -= FIGHT.loosen * dt * (rushing ? 0.6 : 1);
      this.progress -= (lose.base + lose.power * power + lose.rush * rushing) * dt;
    }
    this.progress = clamp01(this.progress);
    if (this.tension >= 1) {
      this.lose('snapped');
      return;
    }
    this.tension = clamp01(this.tension);
    this.slack = this.tension <= 0.02 ? this.slack + dt : 0;
    if (this.slack >= FIGHT.slackSeconds) {
      this.lose('escaped');
      return;
    }
    if (this.progress >= 1) this.startLanding();
  }

  lose(type) {
    const { prize } = this;
    this.rest();
    this.tell(type, { prize });
  }

  startLanding() {
    this.phase = 'land';
    this.left = FISHING.landSeconds;
    this.tell('landing', { prize: this.prize });
  }

  finish() {
    const { prize } = this;
    if (!prize.flotsam) {
      const before = this.catches[prize.species] || { count: 0, best: 0 };
      const rank = this.rank();
      prize.first = before.count === 0;
      prize.record = !prize.first && prize.size > before.best;
      this.catches[prize.species] = { count: before.count + 1, best: Math.max(before.best, prize.size) };
      prize.rankUp = this.rank() > rank;
    }
    this.rest();
    this.tell('caught', { prize });
  }

  pickPrize() {
    const { place } = this;
    if (place.giant && Math.random() < FISHING.giantChance) return this.fishPrize('giant');
    if (Math.random() < FISHING.flotsamChance) {
      const found = pickByWeight(FLOTSAM.filter(({ waters }) => !waters || waters.includes(place.water)));
      return { flotsam: true, item: found.item, amount: found.amount ? Math.round(randomIn(found.amount)) : 1 };
    }
    const list = Object.entries(FISH_SPECIES)
      .filter(([, fish]) => fish.waters.includes(place.water) && (!fish.only || place[fish.only]))
      .map(([species, fish]) => ({
        species,
        weight: fish.weight * (fish.kind === place.school ? FISHING.schoolPull : 1) * (fish.best && place[fish.best] ? FISHING.bestPull : 1),
      }));
    return this.fishPrize(pickByWeight(list).species);
  }

  fishPrize(species) {
    const fish = FISH_SPECIES[species];
    const luck = Math.random() ** (this.place.bait ? 1.1 : 1.8);
    const size = Math.round(fish.size[0] + (fish.size[1] - fish.size[0]) * luck);
    return { species, kind: fish.kind, size, power: clamp01(fish.power + 0.12 * (luck - 0.5)), item: fish.item || 'raw_fish', amount: fish.item ? 1 : fish.meat };
  }

  serialize() {
    return { catches: Object.fromEntries(Object.entries(this.catches).map(([key, entry]) => [key, { ...entry }])) };
  }

  apply(data) {
    this.stop();
    this.catches = {};
    for (const [species, entry] of Object.entries((data && data.catches) || {})) {
      if (!FISH_SPECIES[species] || !entry || !(entry.count > 0)) continue;
      this.catches[species] = { count: Math.floor(entry.count), best: Number.isFinite(entry.best) ? entry.best : 0 };
    }
  }

  defaultState() {
    return { catches: {} };
  }
}
