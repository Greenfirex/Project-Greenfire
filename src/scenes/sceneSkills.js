// Část herní scény: dovednosti — učení u postav za body učení a zlaťáky, co dovednosti dávají postavě a zbrani a záložka Dovednosti (K) v knize postavy.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { COMBO_END_ATTACK, SKILLS, SKILL_KEYS, SKILL_GROUPS, SKILL_COSTS, SKILL_STAGE_NAMES, SKILL_MAX_LEVEL, skillStage, skillTechnique, skillEffectText, skillTeacherLimit } from '../data/catalogs/skills.js';
import { MONEY_ITEM, TOOL_TYPES } from '../data/catalogs/items.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { getDialogue } from '../data/catalogs/dialogues.js';
import { weaponBlows } from '../utils/weaponBlows.js';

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
  previewWeaponSkill(reset) {
    const key = this.playerAttackSystem.skill?.key;
    if (reset) {
      this.skills.preview = null;
      this.log.add('Test vypnut. Platí naučené dovednosti.', 'info');
    } else {
      if (!SKILLS[key]) return;
      const level = (this.skills.weaponLevel(key) + 1) % SKILL_STAGE_NAMES.length;
      this.skills.preview = { key, level };
      this.log.add(`Test · ${SKILLS[key].label} – ${SKILL_STAGE_NAMES[level]} (Shift+F8 vypne test)`, 'info');
    }
    this.refreshSkills();
  },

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
    this.log.add(`Techniku ${this.techniqueLabel()} ještě neumíš. Nauč se dovednost ${skill.label} u učitele.`, 'info');
  },

  refreshSkills() {
    this.playerStats.setSkillBonus(this.skills.bodyEffects());
    const weapon = this.equippedWeapon();
    this.playerAttackSystem.setWeapon(weapon ? weapon.tool : null);
    this.skillsButton.setBadge(this.skills.points > 0);
    this.refreshSkillsPage();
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
      const lines = this.skillStageLines(key, level + 1);
      offers.push({
        teach: key,
        text: `${SKILLS[key].label}: ${SKILL_STAGE_NAMES[level + 1]} (${skillCostText(cost)})`,
        note: key === 'bow' ? lines.map((line) => `• ${line}`).join('\n') : lines.join(', '),
        off: !this.canAffordSkill(cost),
      });
    }
    return offers;
  },

  skillStageLines(key, level) {
    if (SKILLS[key].series) {
      const weapon = (key === 'blade' ? TOOL_TYPES.club : TOOL_TYPES.stone_pick).weapon;
      const { combos, cost } = weapon.primary;
      const steps = combos[level];
      const hits = counted(steps.length, 'rána', 'rány', 'ran');
      if (key === 'blade' && level === 0) return [`Šavle a sekera – ${hits} v sérii`, 'Kyj – jednotlivé švihy'];
      const lines = [];
      if (key === 'twoHanded') {
        if (level === 0) lines.push(`${counted(steps[0].length, 'druh', 'druhy', 'druhů')} samostatných úderů`);
        if (level === 1) lines.push('Nižší postoj a kratší nápřah');
        if (level > 0) lines.push(`${hits} v sérii · ${counted(steps[0].length, 'kombinace', 'kombinace', 'kombinací')}`);
        if (level === 2) lines.push('Švih s otočkou nebo nízké podseknutí', 'Závěrečný úder s výkrokem může srazit goblina k zemi');
        if (cost) lines.push(steps.length === 1 ? `${cost} energie za ránu` : `${cost} energie za ránu · ${cost * steps.length} za sérii`);
      } else {
        lines.push(`${hits} v sérii se šavlí, sekerou nebo kyjem`);
      }
      if (level > 0) {
        lines.push(`Poslední rána série má útok +${COMBO_END_ATTACK}`);
        const { attack, damage, speed } = skillStage(key, level);
        lines.push(`Útok +${attack} · Poškození +${damage} % · Rychlost útoků +${speed} %`);
      }
      if (weapon.finisher) lines.push(`${weapon.finisher.label} kyjem na konci série přidá ${Math.round((weapon.finisher.damage - 1) * 100)} % poškození a nestojí energii`);
      return lines;
    }
    const stage = skillStage(key, level);
    if (key === 'bow') {
      const { primary } = weaponBlows(TOOL_TYPES.bow.weapon, null, 1, level);
      const lines = [`Dostřel ${primary.reach} m`];
      if (!stage.bowWalkPace) return [...lines, 'Střelba pouze z místa'];
      lines.push(
        `Útok +${stage.attack} · Poškození +${stage.damage} %`,
        `Při míření jdeš ${Math.round(stage.bowWalkPace * 100)} % běžné rychlosti chůze`,
        `Chůze při míření stojí ${stage.bowWalkCost} energie za sekundu`,
      );
      if (stage.bowCharge) {
        const { seconds, bonus } = stage.bowCharge;
        lines.push(`Podržením levého tlačítka po natažení získáš za ${String(seconds).replace('.', ',')} s až +${bonus} % poškození`, 'Puštěním tlačítka vystřelíš');
      }
      return lines;
    }
    const technique = level === 1 && SKILLS[key].technique ? [`odemkne techniku ${SKILLS[key].technique.label}`] : [];
    return [...technique, ...skillEffectText(stage)];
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
    const technique = level === 1 && skill.technique && !skill.series ? `Nová technika: ${skill.technique.label}` : 'Dovednosti (K)';
    this.log.add(`Naučil ses: ${skill.label} – ${SKILL_STAGE_NAMES[level]}`, 'gain');
    this.toasts.push({ caption: skill.label, title: SKILL_STAGE_NAMES[level], detail: technique });
    this.audioSystem.play('levelUp');
    if (cost.gold > 0) this.refreshInventory();
    this.refreshSkills();
    return true;
  },

  skillsView() {
    return {
      level: this.playerStats.level,
      points: this.skills.points,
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
    const series = Boolean(skill.series);
    const technique = series ? null : skillTechnique(key, Math.max(1, level));
    const next = this.skills.nextCost(key);
    const stages = SKILL_COSTS.map((cost, index) => ({
      name: SKILL_STAGE_NAMES[index + 1],
      lines: this.skillStageLines(key, index + 1),
      state: index < level ? 'done' : index === level ? 'next' : 'locked',
      cost: skillCostText({ points: cost.points, gold: 0 }),
    }));
    if (series || key === 'bow') stages.unshift({ name: SKILL_STAGE_NAMES[0], lines: this.skillStageLines(key, 0), state: 'base' });
    return {
      key,
      label: skill.label,
      group: groupLabel,
      lore: skill.lore,
      series,
      level,
      max: SKILL_MAX_LEVEL,
      stageName: SKILL_STAGE_NAMES[level],
      technique: technique ? {
        label: technique.label,
        keyLabel: 'Pravé tl.',
        text: `${technique.text} Rána ×${String(technique.damage).replace('.', ',')} · ${technique.cost} energie`,
        known: level >= 1,
      } : null,
      stages,
      teachers: skill.teachers.filter((teacher) => this.dialogues.talkedWith(teacher.npc)).map((teacher) => ({
        name: (getDialogue(teacher.npc) || {}).speaker || teacher.npc,
        upTo: SKILL_STAGE_NAMES[teacher.upTo],
        enough: teacher.upTo > level,
      })),
      next: next ? { text: skillCostText({ points: next.points, gold: 0 }), affordable: this.skills.points >= next.points } : null,
    };
  },

  refreshSkillsPage() {
    const { open, tab } = this.characterPanel;
    if (open && tab === 'skills') this.characterPanel.updateSkills(this.skillsView());
  },
};
