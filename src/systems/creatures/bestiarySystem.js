// Bestiář — které tvory hráč potkal (označil kliknutím), kolik jich zabil a co se o nich díky tomu ví.
// Popis, výskyt, kořist a poznámky se odemykají celkovým počtem zabití druhu; statistiky zvlášť pro každou úroveň tvora
// (mladá, dospělá…) podle zabití právě té úrovně. Portrét a jméno nemají práh: ukážou se hned po označení.
const LORE_UNLOCKS = { summary: 1, habitat: 3, loot: 3, notes: 5 };
const STAT_UNLOCKS = { health: 1, speed: 1, attack: 3, defense: 3, damage: 3, abilities: 3, sight: 5, armor: 5, resistances: 8 };
const UNLOCKS = { ...LORE_UNLOCKS, ...STAT_UNLOCKS };

function stagesOf(unlocks) {
  return [...new Set(Object.values(unlocks))].sort((a, b) => a - b);
}

export const UNLOCK_STAGES = stagesOf(UNLOCKS);
const LORE_STAGES = stagesOf(LORE_UNLOCKS);
const STAT_STAGES = stagesOf(STAT_UNLOCKS);

function wholeCounts(source) {
  const out = {};
  for (const [key, count] of Object.entries(source && typeof source === 'object' ? source : {})) {
    const value = Number(count);
    if (Number.isFinite(value) && value > 0) out[key] = Math.floor(value);
  }
  return out;
}

function stagesReached(stages, count) {
  return stages.filter((stage) => stage <= count).length;
}

export default class BestiarySystem {

  constructor() {
    this.kills = {};
    this.tierKills = {};
    this.spotted = new Set();
    this.seen = {};
    this.revealAll = false;
  }

  spot(kind) {
    if (!kind || this.spotted.has(kind)) return false;
    this.spotted.add(kind);
    return this.killsOf(kind) === 0;
  }

  record(kind, tier) {
    if (!kind) return { unlocked: [] };
    const count = this.killsOf(kind) + 1;
    this.kills[kind] = count;
    const unlocked = Object.keys(LORE_UNLOCKS).filter((stat) => LORE_UNLOCKS[stat] === count);
    if (tier) {
      const tierCount = this.killsOf(kind, tier) + 1;
      this.tierKills[kind] = { ...this.tierKills[kind], [tier]: tierCount };
      unlocked.push(...Object.keys(STAT_UNLOCKS).filter((stat) => STAT_UNLOCKS[stat] === tierCount));
    }
    return { unlocked };
  }

  killsOf(kind, tier) {
    const count = Number(tier ? (this.tierKills[kind] || {})[tier] : this.kills[kind]);
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  }

  needed(stat) {
    return Number.isFinite(UNLOCKS[stat]) ? UNLOCKS[stat] : 0;
  }

  met(kind) {
    return this.spotted.has(kind) || this.killsOf(kind) > 0;
  }

  known(kind) {
    return this.revealAll || this.met(kind);
  }

  unlocked(kind, stat, tier) {
    if (this.revealAll) return true;
    const count = STAT_UNLOCKS[stat] !== undefined ? this.killsOf(kind, tier) : this.killsOf(kind);
    return count >= this.needed(stat);
  }

  levelOf(kind) {
    if (!this.met(kind)) return 0;
    const tiers = Object.keys(this.tierKills[kind] || {}).reduce((sum, tier) => sum + stagesReached(STAT_STAGES, this.killsOf(kind, tier)), 0);
    return 1 + stagesReached(LORE_STAGES, this.killsOf(kind)) + tiers;
  }

  knowledge(kind, tiers) {
    if (this.revealAll) return 1;
    const lore = stagesReached(LORE_STAGES, this.killsOf(kind));
    const stats = tiers.reduce((sum, tier) => sum + stagesReached(STAT_STAGES, this.killsOf(kind, tier)), 0);
    return (lore + stats) / (LORE_STAGES.length + STAT_STAGES.length * tiers.length);
  }

  nextUnlock(kind, tier) {
    const stages = tier ? STAT_STAGES : LORE_STAGES;
    const count = this.killsOf(kind, tier);
    return stages.find((stage) => stage > count) || 0;
  }

  fresh(kind) {
    return this.levelOf(kind) > (this.seen[kind] || 0);
  }

  hasFresh() {
    return [...this.spotted, ...Object.keys(this.kills)].some((kind) => this.fresh(kind));
  }

  markSeen(kind) {
    if (!this.fresh(kind)) return false;
    this.seen[kind] = this.levelOf(kind);
    return true;
  }

  setRevealAll(on) {
    this.revealAll = Boolean(on);
  }

  defaultState() {
    return { kills: {}, tierKills: {}, spotted: [], seen: {} };
  }

  serialize() {
    const tierKills = Object.fromEntries(Object.entries(this.tierKills).map(([kind, tiers]) => [kind, { ...tiers }]));
    return { kills: { ...this.kills }, tierKills, spotted: [...this.spotted], seen: { ...this.seen } };
  }

  apply(data) {
    this.kills = wholeCounts(data && data.kills);
    const tierKills = data && data.tierKills && typeof data.tierKills === 'object' ? data.tierKills : {};
    this.tierKills = Object.fromEntries(Object.entries(tierKills).map(([kind, tiers]) => [kind, wholeCounts(tiers)]));
    this.spotted = new Set((Array.isArray(data && data.spotted) ? data.spotted : []).filter((kind) => typeof kind === 'string'));
    this.seen = data && data.seen ? wholeCounts(data.seen) : {};
    if (!data || !Array.isArray(data.spotted)) {
      for (const kind of Object.keys(this.kills)) this.seen[kind] = this.levelOf(kind);
    }
  }
}
