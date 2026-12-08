// Část herní scény: dovednosti — učení u postav za body učení a zlaťáky, co dovednosti dávají postavě a zbrani a okno dovedností (K).
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { SKILLS, SKILL_KEYS, SKILL_GROUPS, SKILL_COSTS, SKILL_STAGE_NAMES, SKILL_MAX_LEVEL, skillStage, skillTechnique, skillEffectText, skillTeacherLimit } from '../data/catalogs/skills.js';
import { MONEY_ITEM } from '../data/catalogs/items.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { getDialogue } from '../data/catalogs/dialogues.js';

const NO_TECHNIQUE_NOTICE_MS = 4000;

function counted(value, one, few, many) {
  const word = value === 1 ? one : value >= 2 && value <= 4 ? few : many;
  return `${value} ${word}`;
}

export function skillCostText(cost) {
  const parts = [counted(cost.points, 'bod', 'body', 'bodů')];
  if (cost.gold > 0) parts.push(counted(cost.gold, 'zlaťák', 'zlaťáky', 'zlaťáků'));
  return parts.join(' + ');
}

export default {
  weaponSkill(key) {
    return SKILLS[key] ? this.skills.weapon(key) : null;
  },

  dodgeCost() {
    const base = Number((PLAYER_BASE.dodge || {}).cost) || 0;
    return Math.max(0, base + (this.skills.bodyEffects().dodgeCost || 0));
  },

  techniqueLabel() {
    const skill = SKILLS[this.playerAttackSystem.skill && this.playerAttackSystem.skill.key];
    return skill && skill.technique ? skill.technique.label : 'Technika';
  },

  tellNoTechnique() {
    const now = performance.now();
    if (this.noTechniqueAt && now - this.noTechniqueAt < NO_TECHNIQUE_NOTICE_MS) return;
    this.noTechniqueAt = now;
    const skill = SKILLS[this.playerAttackSystem.skill && this.playerAttackSystem.skill.key];
    if (!skill) return;
    this.log.add(`Techniku ${skill.technique.label} ještě neumíš. Nauč se dovednost ${skill.label} u učitele.`, 'info');
  },

  refreshSkills() {
    this.playerStats.setSkillBonus(this.skills.bodyEffects());
    const weapon = this.equippedWeapon();
    this.playerAttackSystem.setWeapon(weapon ? weapon.tool : null);
    this.skillsButton.setBadge(this.skills.points > 0);
    this.refreshSkillsWindow();
    if (this.characterPanel.open) this.refreshCharacterPanel();
  },

  canAffordSkill(cost) {
    return Boolean(cost) && this.skills.points >= cost.points && this.inventorySystem.count(MONEY_ITEM) >= cost.gold;
  },

  teachOffers(npc) {
    const offers = [];
    for (const key of SKILL_KEYS) {
      const level = this.skills.levelOf(key);
      const cost = this.skills.nextCost(key);
      if (!cost || level >= skillTeacherLimit(key, npc)) continue;
      offers.push({
        teach: key,
        text: `${SKILLS[key].label}: ${SKILL_STAGE_NAMES[level + 1]} (${skillCostText(cost)})`,
        off: !this.canAffordSkill(cost),
      });
    }
    return offers;
  },

  teachSkill(npc, key) {
    const skill = SKILLS[key];
    const cost = this.skills.nextCost(key);
    if (!skill || !cost || this.skills.levelOf(key) >= skillTeacherLimit(key, npc)) return false;
    if (this.skills.points < cost.points) {
      this.log.add(`Na to nemáš dost bodů učení. Potřebuješ ${skillCostText({ points: cost.points, gold: 0 })}, máš ${this.skills.points}.`, 'info');
      return false;
    }
    if (this.inventorySystem.count(MONEY_ITEM) < cost.gold) {
      this.log.add(`Na to nemáš dost zlaťáků. Potřebuješ ${cost.gold}.`, 'info');
      return false;
    }
    if (cost.gold > 0 && !this.inventorySystem.remove(MONEY_ITEM, cost.gold)) return false;
    this.skills.learn(key);
    const level = this.skills.levelOf(key);
    const technique = level === 1 && skill.technique ? `Nová technika na pravé tlačítko: ${skill.technique.label}` : 'Okno dovedností (K)';
    this.log.add(`Naučil ses: ${skill.label} – ${SKILL_STAGE_NAMES[level]}`, 'gain');
    this.toasts.push(`${skill.label}: ${SKILL_STAGE_NAMES[level]}`, technique);
    this.audioSystem.play('levelUp');
    if (cost.gold > 0) this.refreshInventory();
    this.refreshSkills();
    return true;
  },

  skillsView() {
    return {
      level: this.playerStats.level,
      points: this.skills.points,
      gold: this.inventorySystem.count(MONEY_ITEM),
      groups: SKILL_GROUPS.map((group) => ({
        key: group.key,
        label: group.label,
        skills: SKILL_KEYS.filter((key) => SKILLS[key].group === group.key).map((key) => this.skillEntry(key, group.label)),
      })),
    };
  },

  skillEntry(key, groupLabel) {
    const skill = SKILLS[key];
    const level = this.skills.levelOf(key);
    const technique = skillTechnique(key, Math.max(1, level));
    const next = this.skills.nextCost(key);
    return {
      key,
      label: skill.label,
      group: groupLabel,
      lore: skill.lore,
      level,
      max: SKILL_MAX_LEVEL,
      stageName: SKILL_STAGE_NAMES[level],
      technique: technique ? {
        label: technique.label,
        text: `${technique.text} Rána ×${String(technique.damage).replace('.', ',')} · ${technique.cost} energie`,
        known: level >= 1,
      } : null,
      stages: SKILL_COSTS.map((cost, index) => ({
        name: SKILL_STAGE_NAMES[index + 1],
        lines: [
          ...(index === 0 && skill.technique ? [`odemkne techniku ${skill.technique.label}`] : []),
          ...skillEffectText(skillStage(key, index + 1)),
        ],
        state: index < level ? 'done' : index === level ? 'next' : 'locked',
        cost: skillCostText(cost),
      })),
      teachers: skill.teachers.map((teacher) => ({
        name: (getDialogue(teacher.npc) || {}).speaker || teacher.npc,
        upTo: SKILL_STAGE_NAMES[teacher.upTo],
        enough: teacher.upTo > level,
      })),
      next: next ? { text: skillCostText(next), affordable: this.canAffordSkill(next) } : null,
    };
  },

  refreshSkillsWindow() {
    if (this.skillsWindow.open) this.skillsWindow.update(this.skillsView());
    this.skillsButton.setActive(this.skillsWindow.open);
  },

  toggleSkillsWindow() {
    if (this.skillsWindow.open) {
      this.skillsWindow.close();
      return;
    }
    this.skillsWindow.show();
    this.refreshSkillsWindow();
    this.audioSystem.play('windowOpen');
  },
};
