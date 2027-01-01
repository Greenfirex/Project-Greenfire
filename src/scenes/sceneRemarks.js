// Část herní scény: poznámky postavy v bublině nad hlavou — kdy si postava sama něco řekne (kousnutí beze zbraně, málo zdraví,
// první déšť, noc a jeskyně), rada s klávesami pro začátečníky, co hráč napíše do logu (Enter) a kde nad hlavou bublina je.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { REMARKS } from '../data/catalogs/remarks.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { PLAYER_OVERHEAD_HEIGHT } from './sceneSettings.js';

const BUBBLE_OVER_BARS = 22;
const BUBBLE_OVER_HEAD = 0.7;
const LOW_HEALTH_SHARE = 0.25;
const RAIN_REMARK_FROM = 0.3;

export default {
  remark(key) {
    const remark = REMARKS[key];
    if (!remark || !this.loaded || this.remarksMuted()) return false;
    const tip = this.options.tips && remark.tip ? remark.tip : null;
    if (!this.options.remarks && !tip) return false;
    if (!this.remarks.pick(key)) return false;
    this.speechBubble.say(remark.text, tip);
    return true;
  },

  logPlayerSay(text) {
    this.log.add(`Ty: „${text}“`, 'chat', null, 'talk');
  },

  playerSay(text) {
    this.logPlayerSay(text);
    this.speechBubble.say(text);
  },

  remarksMuted() {
    return this.dying || this.editor.active || this.dialogueWindow.open || this.chapterCard.open;
  },

  tickRemarks(dt) {
    this.remarks.tick(dt);
    if (!this.loaded || this.remarksMuted()) return;
    const underground = this.playerSystem.level < 0;
    if (underground) this.remark('first_cave');
    else if (this.isRaining()) this.remark('first_rain');
    if (!underground && this.isNight()) this.remark('first_night');
  },

  isRaining() {
    return this.weatherSystem.mixed.rain > RAIN_REMARK_FROM;
  },

  isNight() {
    const cfg = this.dayNightSystem.config;
    const time = this.dayNightSystem.getTime();
    return Boolean(cfg) && (time > cfg.duskTime || time < cfg.dawnTime);
  },

  remarkBitten() {
    if (this.equipmentSystem.get('weapon')) return;
    this.remark(this.packsWeapon() ? 'bitten_weapon_packed' : 'bitten_unarmed');
  },

  remarkHurt() {
    const stats = this.playerStats;
    if (stats.maxHealth > 0 && stats.health <= stats.maxHealth * LOW_HEALTH_SHARE) this.remark('low_health');
  },

  packsWeapon() {
    return this.inventorySystem.slots.some((key) => key && ITEM_TYPES[key] && ITEM_TYPES[key].slot === 'weapon');
  },

  refreshSpeechBubble() {
    const root = this.playerSystem.root;
    if (!root || !this.loaded || this.paused || this.remarksMuted() || !this.speechBubble.speaking()) {
      this.speechBubble.update(null);
      return;
    }
    const head = this.playerSystem.lying ? this.playerSystem.headPoint() : null;
    const point = head
      ? this.screenPointOf(head.x, Math.min(head.y + BUBBLE_OVER_HEAD, root.position.y + PLAYER_OVERHEAD_HEIGHT), head.z)
      : this.screenPointOf(root.position.x, root.position.y + PLAYER_OVERHEAD_HEIGHT, root.position.z);
    const bars = this.options.playerBars === 'head' || this.options.playerBars === 'both';
    this.speechBubble.update(point ? { x: point.x, y: point.y, lift: bars ? BUBBLE_OVER_BARS : 0 } : null);
  },
};
