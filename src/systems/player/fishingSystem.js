// Pravidla minihry na rybaření — nahození, čekání s falešnými ťuky, záběr, zdolávání a výsledek. Ryba táhne do stran,
// vedením na opačnou stranu (`lead`) se unavuje a unavená jde přitáhnout; při výskoku a při přetažení praská vlasec.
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
    this.prize = this.pickPrize();
    this.nextNibble = this.nibbleGap();
  }

  nibbleGap() {
    return this.prize.flotsam ? Infinity : randomIn(FISH_SPECIES[this.prize.species].nibble);
  }

  tick(dt, pulling, lead) {
    if (!this.phase || this.phase === 'rest') return;
    if (this.phase === 'fight') {
      this.fight(dt, pulling, lead);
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
    this.nextNibble = this.nibbleGap();
    this.nibbled = 0;
    this.tell('nibble');
  }

  bite() {
    this.phase = 'bite';
    this.left = FISHING.biteWindow + RANK_EASE.biteWindow * this.rank();
    this.tell('bite');
  }

  miss() {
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
    this.tension = FIGHT.tension;
    this.stamina = 1;
    this.far = 1;
    this.side = 0;
    this.led = 0;
    this.slack = 0;
    this.warning = 0;
    this.jump = 0;
    this.pull = Math.random() < 0.5 ? -1 : 1;
    this.runLeft = randomIn(this.mood().run);
    this.tell('hooked', { prize: this.prize });
  }

  mood() {
    const fish = FISH_SPECIES[this.prize.species];
    if (!fish.moods) return fish;
    const index = Math.min(fish.moods.length - 1, Math.floor((1 - this.stamina) * fish.moods.length));
    return FISH_SPECIES[fish.moods[index]];
  }

  swim(dt) {
    const mood = this.mood();
    if (this.jump > 0) {
      this.jump = Math.max(0, this.jump - dt);
      if (this.jump === 0) this.tell('fellBack');
    } else if (this.warning > 0) {
      this.warning = Math.max(0, this.warning - dt);
      if (this.warning === 0) {
        this.jump = FIGHT.jumpSeconds;
        this.tell('jumped');
      }
    } else {
      this.runLeft -= dt;
      if (this.runLeft <= 0) this.changePull(mood);
    }
    if (Math.abs(this.side) > 1) this.turnBack();
    this.side += this.pull * mood.sway * (0.35 + 0.5 * this.stamina) * dt;
  }

  changePull(mood) {
    if (mood.jump && Math.random() < mood.jump) this.warning = FIGHT.jumpWarning;
    if (this.pull && Math.random() < mood.rest) this.pull = 0;
    else this.pull = this.pull ? -this.pull : Math.random() < 0.5 ? -1 : 1;
    this.runLeft = randomIn(this.pull ? mood.run : FIGHT.restSeconds);
    if (this.pull) this.tell('turned');
  }

  turnBack() {
    if (this.pull && Math.sign(this.side)) this.pull = -Math.sign(this.side);
  }

  fight(dt, pulling, lead) {
    const { power } = this.prize;
    const { strain, tire, reel } = FIGHT;
    this.swim(dt);
    const jumping = this.jump > 0;
    this.led = this.pull ? -lead * this.pull : 0;
    if (pulling) {
      const weight = strain.base + strain.power * power * (strain.tired + (1 - strain.tired) * this.stamina);
      const ease = 1 - RANK_EASE.tighten * this.rank();
      this.tension += (weight * (1 - strain.led * this.led) + (jumping ? strain.jump : 0)) * ease * dt;
    } else this.tension -= FIGHT.loosen * dt;
    if (this.led > 0) this.stamina -= tire.pace * this.led * (pulling ? 1 : tire.loose) / (tire.base + tire.power * power ** tire.curve) * dt;
    else this.stamina -= FIGHT.recover * this.led * dt;
    this.stamina = clamp01(this.stamina);
    if (!pulling) this.far = Math.min(FIGHT.farthest, this.far + FIGHT.drift * power * this.stamina * dt);
    else if (!jumping) this.far -= (reel.fresh + reel.tired * (1 - this.stamina) ** reel.curve) / (reel.base + reel.power * power) * dt;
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
    if (this.far <= 0) this.startLanding();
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
      prize.before = before.best;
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
