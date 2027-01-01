// Část herní scény: živé popisky po najetí myší na proužky, úroveň, zkušenosti, hodiny a obě ruce u lišty.
// Ukazují, co se s hodnotou právě děje (jak rychle se hojíš, kdy přijde hlad), a skládají se jen ve chvíli, kdy na ně hráč míří.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { EFFECTS, effectSummary } from '../data/catalogs/effects.js';
import { EQUIP_SLOTS } from '../data/catalogs/items.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';
import { decimal } from '../ui/itemStats.js';
import { emptySlotTipView } from '../ui/itemTipViews.js';
import { clockText } from '../utils/clockText.js';
import { durationText } from '../utils/durationText.js';

const NEED_COMING = { hunger: 'Hlad přijde', thirst: 'Žízeň přijde' };

const amountText = (value, top) => `${Math.ceil(value)} / ${Math.round(top)}`;

export default {
  mountHudTips() {
    const tips = this.titleTips;
    const { nodes } = this.vitalsBar;
    tips.describe(nodes.health, () => this.healthTip());
    tips.describe(nodes.stamina, () => this.staminaTip());
    tips.describe(nodes.hunger, () => this.needTip('hunger'));
    tips.describe(nodes.thirst, () => this.needTip('thirst'));
    tips.describe(nodes.level, () => this.levelTip());
    tips.describe(this.xpBar.mount(), () => this.levelTip());
    tips.describe(this.hud.clockEl, () => this.clockTip());
    this.actionSlots.describe = (part, entry) => this.handTipView(part, entry);
  },

  realTime(seconds) {
    return durationText(seconds / this.simSystem.speed);
  },

  healthTip() {
    const stats = this.playerStats;
    const survival = this.survival;
    const lines = [];
    const poison = stats.ailmentState('poison');
    const bleed = stats.ailmentState('bleed');
    const { drainPerSecond } = survival.mods();
    if (poison) lines.push(`Otrava ještě ubere ${Math.ceil(poison.left)} zdraví a brání hojení.`);
    if (bleed) lines.push(`Krvácení ještě ubere ${Math.ceil(bleed.left)} zdraví.`);
    if (poison || bleed) lines.push('Světlá ryska ukazuje, kam zdraví klesne.');
    if (drainPerSecond > 0) lines.push(`Hlad nebo žízeň ti bere ${decimal(drainPerSecond)} za sekundu.`);
    if (stats.health < stats.maxHealth) {
      const burning = stats.canMend() && survival.overfill() > 0;
      const rate = stats.regenRate() + stats.healRate() + (burning ? survival.overfillRate() : 0);
      const wait = stats.recoveryWait();
      if (rate > 0) lines.push(`Hojíš se o ${decimal(rate)} za sekundu.`);
      if (wait > 0) lines.push(`Po zásahu se tělo začne hojit až za ${Math.ceil(wait)} s.`);
      else if (!(rate > 0) && !lines.length) lines.push('Teď se nehojíš. Najez se nad 100 sytosti, odpočiň si vsedě nebo použij lék.');
    }
    if (!lines.length) lines.push(PLAYER_STAT_INFO.health.text);
    return [`${PLAYER_STAT_INFO.health.label} ${amountText(stats.health, stats.maxHealth)}`, ...lines].join('\n');
  },

  staminaTip() {
    const stats = this.playerStats;
    const { rate, delay, combat } = stats.staminaRecovery();
    return [
      `${PLAYER_STAT_INFO.stamina.label} ${amountText(stats.stamina, stats.maxStamina)}`,
      `Vrací se ${decimal(rate)} za sekundu, začne ${decimal(delay)} s po námaze.${combat ? ' V boji je to pomalejší.' : ''}`,
      PLAYER_STAT_INFO.stamina.text,
    ].join('\n');
  },

  needTip(need) {
    const survival = this.survival;
    const info = PLAYER_STAT_INFO[need];
    const extra = need === 'hunger' ? survival.overfill() : 0;
    const lines = [`${info.label} ${extra > 0 ? `${survival.max} +${Math.ceil(extra)}` : amountText(survival[need], survival.max)}`];
    if (extra > 0) lines.push(`Zásoba nad ${survival.max} vyléčí ještě ${Math.ceil(survival.overfillHealth())} zdraví.`);
    const lack = survival.effects.find((key) => EFFECTS[key].need === need);
    if (lack) lines.push(`${EFFECTS[lack].label}: ${effectSummary(lack)}.`);
    else {
      const value = this.playerStats.canMend() ? Math.min(survival[need], survival.max) : survival[need];
      lines.push(`${NEED_COMING[need]} asi za ${this.realTime(survival.secondsToLack(need, value))}, při běhu dřív.`);
    }
    lines.push(info.text);
    return lines.join('\n');
  },

  levelTip() {
    const stats = this.playerStats;
    const needed = stats.xpNeeded();
    const lines = [
      `Úroveň ${stats.level}`,
      `${PLAYER_STAT_INFO.xp.label} ${Math.floor(stats.xp)} / ${needed}, do další úrovně chybí ${needed - Math.floor(stats.xp)}.`,
    ];
    if (stats.points > 0) lines.push(`Body vlastností k rozdělení: ${stats.points} (okno postavy, C).`);
    if (this.skills.points > 0) lines.push(`Body učení: ${this.skills.points}. Utratíš je u učitelů.`);
    lines.push(PLAYER_STAT_INFO.xp.text);
    return lines.join('\n');
  },

  clockTip() {
    const { dawnTime, duskTime } = this.dayNightSystem.config;
    const time = this.dayNightSystem.getTime();
    const day = time >= dawnTime && time < duskTime;
    const next = day ? duskTime : dawnTime;
    const hours = ((next - time + 1) % 1) * 24;
    const lines = [
      `${this.clockText} · ${this.weatherSystem.name()}`,
      `Slunce ${day ? 'zapadne' : 'vyjde'} v ${clockText(next)}, asi za ${this.realTime(hours * this.hourSeconds())}.`,
    ];
    const awake = `Vzhůru jsi ${Math.floor(this.survival.awake)} h`;
    const tired = this.survival.tiredKey();
    lines.push(tired ? `${awake}. ${EFFECTS[tired].label}: ${effectSummary(tired)}. Pomůže spánek.` : `${awake}, únava přijde po ${EFFECTS.tired.above} h.`);
    return lines.join('\n');
  },

  handTipView(part, entry) {
    const main = part === 'main';
    if (entry?.locked) {
      const view = this.hoverItemView(entry.item, { worn: true });
      return { icon: view.icon, name: entry.label, tag: 'Druhá ruka', description: 'Obouruční zbraň drží obě ruce, nic dalšího do nich nevezmeš.' };
    }
    if (entry?.item) {
      const view = this.hoverItemView(entry.item, { amount: entry.count, worn: true, wear: this.hotbar.wear });
      return { ...view, hint: main ? 'Klávesa X tasí a schová zbraň' : '' };
    }
    if (entry?.spellImage) return this.hoverItemView(this.heldBolt.itemKey, {});
    const slot = EQUIP_SLOTS.find(({ key }) => key === (main ? 'weapon' : 'offhand'));
    return { ...emptySlotTipView(slot, this.characterSheet()), hint: 'Nasadíš v batohu (I)' };
  },
};
