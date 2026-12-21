// Část herní scény: postup postavy — zkušenosti (za zabité tvory, později i za úkoly), nová úroveň, rozdělování bodů do vlastností
// a body učení, za které učí dovednosti postavy ve světě.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { setSpellBonus } from '../ui/itemStats.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';
import { SKILL_PROGRESS } from '../data/catalogs/skills.js';

export default {
  gainXp(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const gained = this.playerStats.gainXp(amount);
    if (gained) {
      this.skills.addPoints(gained * SKILL_PROGRESS.pointsPerLevel);
      this.log.add(`Nová úroveň ${this.playerStats.level}! Body k rozdělení: ${this.playerStats.points} (okno postavy, C)`, 'gain');
      this.log.add(`Body učení: ${this.skills.points}. Utratíš je u učitelů (dovednosti, K).`, 'gain');
      this.toasts.push({ caption: 'Nová úroveň', title: `Úroveň ${this.playerStats.level}`, detail: `Body k rozdělení: ${this.playerStats.points} · body učení: ${this.skills.points}` });
      this.audioSystem.play('levelUp');
      this.refreshSkills();
    }
    return gained;
  },

  spendAttributePoints(pending) {
    for (const [key, count] of Object.entries(pending || {})) {
      let spent = 0;
      while (spent < count && this.playerStats.spendPoint(key)) spent += 1;
      const info = PLAYER_STAT_INFO[key];
      if (spent) this.log.add(`${info ? info.label : key} zvýšena na ${this.playerStats.attributes[key]}`, 'action');
    }
    this.refreshInventory();
  },

  refreshProgress() {
    const stats = this.playerStats;
    this.playerAttackSystem.setAttributeBonus(stats.combatBonus);
    setSpellBonus(stats.spellBonus);
    this.xpBar.set(stats.level, stats.xp, stats.xpNeeded(), stats.points);
    this.vitalsBar.setLevel(stats.level, stats.points);
    if (this.characterPanel.open) this.refreshCharacterPanel();
  },
};
