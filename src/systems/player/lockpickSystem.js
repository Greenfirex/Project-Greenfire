// Páčení visacího zámku — pravidla minihry: kde je správné místo, jak daleko se zámek otočí a kdy se paklíč ohne nebo zlomí.
// Kousek od správného místa se zámek pootočí, jinde se skoro nehne. Každý nepovedený pokus paklíč ohne: rychle puštěný málo, protlačený o celý dílek.
// Ohnutí se nenarovná, zůstává i po odchodu od zámku a ukládá se.
// O postavě, truhle ani okně nic neví; co se stalo, hlásí přes onEvent (slip, break, open).
import { randomIn } from '../../utils/rng.js';

const MAX_ANGLE = 85;
const SWEET = [-78, 78];
const FOLLOW = 30;
const BACK_SPEED = 3.2;
const STRAIN_SECONDS = 0.4;
const RELAX_SPEED = 4;
const LEAST_WEAR = 0.3;
const LEAST_TURN = 0.05;
const MOST_WRONG_TURN = 0.94;
const BREAK_REST = 0.8;

export default class LockpickSystem {

  constructor() {
    this.onEvent = null;
    this.apply(null);
  }

  begin(lock, { mistakes, ease }) {
    this.reset();
    this.lock = lock;
    this.mistakes = mistakes;
    this.tolerance = lock.tolerance * (1 + ease / 100);
    this.sweet = randomIn(SWEET);
  }

  end() {
    this.release();
    this.lock = null;
  }

  reset() {
    this.lock = null;
    this.mistakes = 0;
    this.tolerance = 0;
    this.sweet = 0;
    this.target = 0;
    this.angle = 0;
    this.turn = 0;
    this.strain = 0;
    this.pushing = false;
    this.rest = 0;
    this.open = false;
  }

  aim(angle) {
    this.target = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));
  }

  press() {
    if (this.lock && !this.open && this.rest <= 0) this.pushing = true;
  }

  release() {
    if (!this.pushing) return;
    this.pushing = false;
    this.bend += LEAST_WEAR + (1 - LEAST_WEAR) * Math.min(1, this.strain);
    if (this.bend < this.mistakes) {
      if (this.strain >= 1) this.tell('slip');
      return;
    }
    this.bend = 0;
    this.rest = BREAK_REST;
    this.tell('break');
  }

  limit() {
    const off = Math.abs(this.angle - this.sweet) - this.tolerance;
    return off <= 0 ? 1 : Math.max(LEAST_TURN, MOST_WRONG_TURN - off / this.lock.range);
  }

  tell(type) {
    if (this.onEvent) this.onEvent(type);
  }

  update(dt) {
    if (!this.lock || this.open) return;
    this.rest = Math.max(0, this.rest - dt);
    if (!this.pushing) {
      this.turn = Math.max(0, this.turn - BACK_SPEED * dt);
      this.strain = Math.max(0, this.strain - RELAX_SPEED * dt);
      this.angle += (this.target - this.angle) * Math.min(1, FOLLOW * dt);
      return;
    }
    const limit = this.limit();
    this.turn = Math.min(limit, this.turn + dt / this.lock.turn);
    if (this.turn >= 1) {
      this.open = true;
      this.pushing = false;
      this.strain = 0;
      this.tell('open');
    } else if (this.turn >= limit) {
      this.strain += dt / STRAIN_SECONDS;
      if (this.strain >= 1) this.release();
    }
  }

  view() {
    const { angle, turn, strain, bend, mistakes, open } = this;
    return { angle, turn, strain, bend, mistakes, open, broken: this.rest > 0 };
  }

  serialize() {
    return { bend: this.bend };
  }

  defaultState() {
    return { bend: 0 };
  }

  apply(data) {
    this.reset();
    this.bend = data && Number.isFinite(data.bend) && data.bend > 0 ? data.bend : 0;
  }
}
