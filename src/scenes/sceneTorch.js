// Část herní scény: výdrž pochodně — ubývá jen, když hoří v ruce, venku v dešti rychleji a plamen se mírně ztlumí; ke konci slábne
// a dohořelá pochodeň zmizí z batohu. Načatá je vždy jen jedna a spotřebuje se jako první; její pruh ukáže lišta i batoh.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { WEATHER_FIRE } from '../data/catalogs/weather.js';

const TORCH = 'torch';
const DYING_SHARE = 0.1;
const DYING_STRENGTH = 0.35;

export default {
  updateTorch(dt) {
    const held = this.heldItemSystem;
    if (!this.inventorySystem.count(TORCH)) held.torchLeft = null;
    const fire = this.playerSystem.torchFire;
    const lit = Boolean(fire && fire.visible);
    const full = ITEM_TYPES[TORCH].lightHours;
    if (lit && held.torchLeft === null) held.torchLeft = full;
    this.torchRate = this.torchRainRate();
    const config = this.dayNightSystem.config;
    if (lit && dt > 0 && config && config.dayLengthSeconds > 0) {
      held.torchLeft = Math.max(0, held.torchLeft - (dt / config.dayLengthSeconds) * 24 * this.torchRate);
      if (held.torchLeft <= 0) {
        this.torchBurnedOut();
        return;
      }
    }
    const soak = (this.torchRate - 1) / (WEATHER_FIRE.torchRate - 1);
    if (fire) fire.setStrength(this.torchStrength(full) * (1 - WEATHER_FIRE.shrink * soak));
    const wear = this.torchWear(full);
    this.hotbar.setWear(wear);
    this.characterPanel.setWear(wear);
  },

  torchRainRate() {
    const rain = this.weatherSystem.mix().rain * (this.rainOutside || 0) * (1 - (this.sheltered || 0));
    return 1 + (WEATHER_FIRE.torchRate - 1) * Math.min(1, rain / WEATHER_FIRE.fullRain);
  },

  torchStrength(full) {
    const left = this.heldItemSystem.torchLeft;
    if (left === null) return 1;
    const share = left / full;
    return share >= DYING_SHARE ? 1 : DYING_STRENGTH + (1 - DYING_STRENGTH) * (share / DYING_SHARE);
  },

  torchWear(full) {
    const left = this.heldItemSystem.torchLeft;
    if (left === null) return {};
    const fresh = this.inventorySystem.count(TORCH) - 1;
    const hours = `hoří ještě asi ${Math.ceil(left / this.torchRate)} h`;
    return {
      [TORCH]: {
        share: Math.min(1, left / full),
        wet: this.torchRate > 1.05,
        text: fresh > 0 ? `1 načatá (${hours}), ${fresh} ${fresh === 1 ? 'nová' : fresh < 5 ? 'nové' : 'nových'}` : `načatá, ${hours}`,
      },
    };
  },

  torchBurnedOut() {
    this.heldItemSystem.torchLeft = null;
    this.inventorySystem.remove(TORCH, 1);
    this.heldItemSystem.set(null);
    this.log.add('Pochodeň dohořela', 'warn');
    this.refreshInventory();
  },
};
