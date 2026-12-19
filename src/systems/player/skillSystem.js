// Dovednosti hráče — na jakém stupni je každá dovednost a kolik má volných bodů učení.
// Sčítá, co dávají dovednosti těla, a říká, jak zachází se zbraní dané dovednosti; o učitelích ani penězích nic neví.
import { SKILLS, SKILL_KEYS, SKILL_COSTS, SKILL_MAX_LEVEL, SKILL_PROGRESS, skillStage, skillTechnique } from '../../data/catalogs/skills.js';

export default class SkillSystem {

  constructor() {
    this.apply(this.defaultState());
  }

  levelOf(key) {
    return this.levels[key] || 0;
  }

  addPoints(amount) {
    if (Number.isFinite(amount) && amount > 0) this.points += Math.floor(amount);
  }

  nextCost(key) {
    const level = this.levelOf(key);
    return SKILLS[key] && level < SKILL_MAX_LEVEL ? SKILL_COSTS[level] : null;
  }

  learn(key) {
    const cost = this.nextCost(key);
    if (!cost || this.points < cost.points) return false;
    this.points -= cost.points;
    this.levels[key] = this.levelOf(key) + 1;
    return true;
  }

  bodyEffects() {
    const total = {};
    for (const key of SKILL_KEYS) {
      if (SKILLS[key].group !== 'body') continue;
      for (const [effect, value] of Object.entries(skillStage(key, this.levelOf(key)))) {
        total[effect] = (total[effect] || 0) + value;
      }
    }
    return total;
  }

  weaponLevel(key) {
    return this.preview?.key === key ? this.preview.level : this.levelOf(key);
  }

  weapon(key) {
    const level = this.weaponLevel(key);
    const stage = skillStage(key, level);
    return { level, attack: stage.attack || 0, damage: stage.damage || 0, speed: stage.speed || 0, technique: skillTechnique(key, level) };
  }

  serialize() {
    return { points: this.points, levels: { ...this.levels } };
  }

  defaultState() {
    return { points: 0, levels: { ...SKILL_PROGRESS.start } };
  }

  apply(data) {
    this.preview = null;
    const source = data || {};
    const saved = { ...source.levels };
    if (Number.isFinite(saved.spear)) saved.blade = Math.max(Number(saved.blade) || 0, saved.spear);
    this.points = Number.isFinite(source.points) && source.points >= 0 ? Math.floor(source.points) : 0;
    this.levels = {};
    for (const key of SKILL_KEYS) {
      const value = Number.isFinite(saved[key]) ? Math.floor(saved[key]) : SKILL_PROGRESS.start[key] || 0;
      const level = Math.max(0, Math.min(SKILL_MAX_LEVEL, value));
      if (level > 0) this.levels[key] = level;
    }
  }
}
