// Část herní scény: kniha postavy — otevírání na záložce (I výbava, C postava, K dovednosti), dvojník postavy jen u výbavy
// a čísla pro záložku Postava (z čeho se skládá útok, obrana, rána a zbroj). Patří ke GameScene (sdílí její this).
import { ITEM_TYPES, barEntry } from '../data/catalogs/items.js';
import { itemTipView } from '../ui/itemTipViews.js';
import { PLAYER_BASE, attributeBonus } from '../data/catalogs/player.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';
import { SKILLS, SKILL_KEYS, SKILL_STAGE_NAMES, skillTechnique } from '../data/catalogs/skills.js';

export default {
  toggleCharacterPanel(tab = 'gear') {
    const panel = this.characterPanel;
    if (panel.open && panel.tab === tab) {
      panel.close();
      return;
    }
    if (panel.open) {
      panel.setTab(tab);
      return;
    }
    this.refreshInventory();
    this.refreshCharacterPanel();
    panel.show(tab);
    this.audioSystem.play('windowOpen');
    this.syncCharacterTab();
  },

  syncCharacterTab() {
    const { open, tab } = this.characterPanel;
    if (open && tab === 'gear') this.portraitSystem.show(this.characterPanel.portraitCanvas);
    else this.portraitSystem.hide();
    if (open && tab === 'skills') this.characterPanel.updateSkills(this.skillsView());
    this.bagButton.setActive(open && tab !== 'skills');
    this.skillsButton.setActive(open && tab === 'skills');
  },

  refreshCharacterPanel() {
    this.characterPanel.updateCharacter(this.characterSheet());
  },

  barTipView(toolKey) {
    const entry = barEntry(toolKey);
    if (!entry) return null;
    const amount = this.inventorySystem.count(entry.item);
    const worn = Object.values(this.equipmentSystem.slots).includes(entry.item);
    const view = this.hoverItemView(entry.item, { amount, worn, wear: this.hotbar.wear });
    if (view && amount === 1 && (entry.food || entry.spell)) view.tag = `${view.tag} · 1 ks`;
    return view;
  },

  hoverItemView(itemKey, context) {
    return itemTipView(itemKey, {
      ...context,
      equipped: this.equipmentSystem.slots,
      data: this.characterSheet(),
      preview: this.previewStats(itemKey),
    });
  },

  characterSheet() {
    const weapon = this.equippedWeapon();
    const tool = weapon ? weapon.tool : null;
    const source = tool ? tool.weapon : PLAYER_BASE.punch;
    const skill = this.playerAttackSystem.skillFor(tool);
    const technique = source.finisher || (source.secondary && skillTechnique(skill.key, Math.max(1, skill.level || 0)));
    return {
      maxHealth: this.playerStats.maxHealth,
      maxStamina: this.playerStats.maxStamina,
      carry: this.playerStats.carryWeight,
      ...this.playerAttackSystem.weaponStats(tool),
      baseDamage: source.damage,
      weaponName: tool ? tool.displayName : null,
      technique: technique ? {
        label: technique.label, damage: technique.damage,
        finisher: Boolean(source.finisher), known: skill.level >= 1,
      } : null,
      attackSources: this.attackSources(tool, skill),
      defense: this.playerStats.defense,
      defenseSources: this.defenseSources(),
      armor: this.playerStats.armor,
      armorSources: this.armorSources(),
      runeAwake: this.runes.places.size > 0,
      level: this.playerStats.level,
      xp: this.playerStats.xp,
      xpNeeded: this.playerStats.xpNeeded(),
      points: this.playerStats.points,
      skillPoints: this.skills.points,
      skills: this.skillSummary(),
      attributes: { ...this.playerStats.attributes },
      resistances: { ...this.playerStats.resistances },
      damageScale: this.playerAttackSystem.damageScale,
      bowReload: this.playerAttackSystem.reload,
    };
  },

  attackSources(tool, skill) {
    const bonus = attributeBonus(this.playerStats.attributes);
    const effects = this.playerStats.combatBonus.attack - (bonus.attack || 0);
    const sources = [
      { label: 'Základ postavy', value: PLAYER_BASE.attack },
      { label: PLAYER_STAT_INFO.agility.label, value: bonus.attack || 0 },
      { label: 'Efekty', value: effects },
    ];
    if (tool) sources.push({ label: tool.displayName, value: Number(tool.weapon.attack) || 0 });
    if (SKILLS[skill.key]) sources.push({ label: `${SKILLS[skill.key].label} · ${SKILL_STAGE_NAMES[skill.level || 0]}`, value: skill.attack });
    return sources;
  },

  defenseSources() {
    const bonus = attributeBonus(this.playerStats.attributes);
    const sources = [
      { label: 'Základ postavy', value: PLAYER_BASE.defense },
      { label: PLAYER_STAT_INFO.agility.label, value: bonus.defense || 0 },
    ];
    for (const itemKey of this.activeGear()) {
      const def = ITEM_TYPES[itemKey];
      const defense = def && def.bonus ? Number(def.bonus.defense) || 0 : 0;
      if (defense) sources.push({ label: def.displayName, value: defense });
    }
    sources.push({ label: 'Efekty', value: this.playerStats.mods.defense || 0 });
    return sources;
  },

  skillSummary() {
    const out = {};
    for (const key of SKILL_KEYS) {
      const level = this.skills.levelOf(key);
      const technique = skillTechnique(key, Math.max(1, level));
      out[key] = {
        label: SKILLS[key].label,
        level,
        stageName: SKILL_STAGE_NAMES[level],
        technique: technique ? { label: technique.label, damage: technique.damage, cost: technique.cost } : null,
      };
    }
    return out;
  },
};
