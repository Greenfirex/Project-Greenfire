// Část herní scény: dovednosti — učení u postav za body učení a zlaťáky, co dovednosti dávají postavě a zbrani a záložka Dovednosti (K) v knize postavy.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { COMBO_END_ATTACK, SKILLS, SKILL_KEYS, SKILL_GROUPS, SKILL_MAX_LEVEL, SKILL_STAGE_NAMES, skillCosts, skillStage, skillStageName, skillEffectText, skillTeacherLimit } from '../data/catalogs/skills.js';
import { ITEM_TYPES, MONEY_ITEM, TOOL_TYPES } from '../data/catalogs/items.js';
import { WEAPON_TYPES } from '../data/catalogs/weapons.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { weaponBlow } from '../utils/weaponBlows.js';

function counted(value, one, few, many) {
  const word = value === 1 ? one : value >= 2 && value <= 4 ? few : many;
  return `${value} ${word}`;
}

export function skillCostText(cost) {
  const parts = [counted(cost.points, 'bod', 'body', 'bodů')];
  if (cost.gold > 0) parts.push(counted(cost.gold, 'zlaťák', 'zlaťáky', 'zlaťáků'));
  return parts.join(' + ');
}

function giftLines(key, level) {
  return Object.entries(SKILLS[key].gifts?.[level - 1] || {}).map(([itemKey, amount]) => `K tomu dostaneš: ${ITEM_TYPES[itemKey].displayName} ×${amount}`);
}

function seriesLines(key, level) {
  const types = Object.values(WEAPON_TYPES).filter((type) => type.skill === key && type.primary.combos);
  if (!types.length) return [];
  const counts = types.map(type => type.primary.combos[level].length);
  const same = counts.every(count => count === counts[0]);
  const series = hits => hits === 1 ? 'jednotlivé údery' : `${counted(hits, 'rána', 'rány', 'ran')} v sérii`;
  const lines = same ? [series(counts[0])] : types.map(({ label }, i) => `${label}: ${series(counts[i])}`);
  if (level > 0 && counts.some(count => count > 1)) lines.push(`poslední rána série má útok +${COMBO_END_ATTACK}`);
  for (const { label, primary: { combos }, finisher, swings } of types) {
    if (level === 1 && finisher) lines.push(`${label}: ${finisher.label} na konci série`);
    const last = combos[level].at(-1);
    if ([last].flat().every(swing => swings?.[swing]?.knockdown)) lines.push(`${label}: konec série srazí goblina`);
  }
  return lines;
}

function bowLines(level) {
  const { bowWalkPace, bowWalkCost, bowCharge } = skillStage('bow', level);
  const lines = [`dostřel ${weaponBlow(TOOL_TYPES.bow.weapon, 1, level).reach} m`];
  lines.push(bowWalkPace ? `chůze při míření za ${bowWalkCost} energie/s` : 'střelba jen z místa');
  if (bowCharge) lines.push(`podržením až +${bowCharge.bonus} % poškození`);
  return lines;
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
      const lines = [...this.skillStageLines(key, level + 1), ...giftLines(key, level + 1)];
      offers.push({
        teach: key,
        text: `${SKILLS[key].label}: ${skillStageName(key, level + 1)} (${skillCostText(cost)})`,
        note: lines.join('\n'),
        off: !this.canAffordSkill(cost),
      });
    }
    return offers;
  },

  skillStageLines(key, level) {
    const moves = key === 'bow' ? bowLines(level) : seriesLines(key, level);
    return [...moves, skillEffectText(skillStage(key, level)).join(' · ')].filter(Boolean).map((line) => line.charAt(0).toUpperCase() + line.slice(1));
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
    const stageName = skillStageName(key, level);
    this.log.add(`Naučil ses: ${skill.label} – ${stageName}`, 'gain');
    this.toasts.push({ caption: skill.label, title: stageName, detail: 'Dovednosti (K)' });
    this.audioSystem.play('levelUp');
    const gifts = Object.entries(skill.gifts?.[level - 1] || {}).map(([itemKey, amount]) => ({ itemKey, amount }));
    if (gifts.length) this.receiveItems(gifts);
    else if (cost.gold > 0) this.refreshInventory();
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
    const next = this.skills.nextCost(key);
    const stages = skillCosts(key).map((cost, index) => ({
      name: skillStageName(key, index + 1),
      lines: this.skillStageLines(key, index + 1),
      state: index < level ? 'done' : index === level ? 'next' : 'locked',
      cost: skillCostText({ points: cost.points, gold: 0 }),
    }));
    const base = this.skillStageLines(key, 0);
    if (base.length) stages.unshift({ name: skillStageName(key, 0), lines: base, state: 'base' });
    return {
      key,
      label: skill.label,
      group: groupLabel,
      lore: skill.lore,
      level,
      max: SKILL_MAX_LEVEL,
      stageName: skillStageName(key, level),
      stages,
      teachers: skill.teachers.filter((teacher) => this.dialogues.talkedWith(teacher.npc)).map((teacher) => ({
        name: this.dialogues.speakerOf(teacher.npc) || teacher.npc,
        upTo: skillStageName(key, teacher.upTo),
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
