// Část herní scény: počasí — posouvá ho s herním časem (v bažině a mlžných ruinách přidá mlhu, její míru měří sceneCanopy) a jeho čísla rozdá obloze, světlu, větru, dohledu,
// dešti, kroužkům na vodě, mokré zemi a zvukům. Pod korunami prší méně, v jeskyni a v editoru vůbec.
// Záblesk blesku rozsvítí oblohu, světlo i trávu; hrom pustí, až k postavě dorazí. Ve stavbě s postavou neprší přes schovanou střechu.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { WEATHER, WEATHER_LOOK } from '../data/catalogs/weather.js';
import { setWindScale } from '../systems/flora/treeWindPlugin.js';
import { setRainWet } from '../systems/terrain/terrainWetPlugin.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { RAIN_UNDER_CANOPY } from './sceneSettings.js';

const RAIN_BRIGHTNESS = 0.7;
const RAIN_NIGHT = 0.2;
const RAIN_FADE_SECONDS = 1;

export default {
  updateWeather(dt) {
    if (this.weatherSystem.update(dt, this.dayNightSystem.getTime())) this.applyWeather();
  },

  applyWeather() {
    const mix = this.weatherSystem.mix();
    const fog = Math.max(mix.fog, (this.mistShare || 0) * WEATHER_LOOK.swampFog);
    this.dayNightSystem.setWeather(mix.cloud, fog, WEATHER_LOOK);
    this.skySystem.setWeather(mix.cloud, WEATHER_LOOK);
    this.waterSystem.setSkyTint(this.skySystem.tint());
    this.sightSystem.setHaze(1 - fog * (1 - WEATHER_LOOK.fogSight));
    setWindScale(mix.wind);
    this.floraSystem.setWind(mix.wind);
    this.rainSystem.setWind(mix.wind);
  },

  updateDaylightGrade(dt) {
    this.daylightGrade.update(dt, {
      day: this.waterDayness(),
      cloud: this.weatherSystem.mix().cloud,
      shade: this.editor.active ? 0 : this.canopyShade || 0,
      cave: this.editor.active ? this.editor.mode.undergroundView : this.playerSystem.level < 0,
    });
  },

  setupRain() {
    this.rainColor = new Color3();
    this.rainSystem.coversOf = () => [...this.terrainSystem.liveSurfaces(), ...this.buildingSystem.meshes, this.waterSystem.mesh];
    this.rainSystem.floorOf = () => (this.mapLayout && Number.isFinite(this.mapLayout.waterLevel) ? this.mapLayout.waterLevel : null);
  },

  updateRain(dt) {
    const root = this.playerSystem ? this.playerSystem.root : null;
    const outside = Boolean(root) && !this.editor.active && this.playerSystem.level >= 0 ? 1 : 0;
    const step = Math.max(0, dt) / RAIN_FADE_SECONDS;
    const now = this.rainOutside || 0;
    this.rainOutside = outside > now ? Math.min(outside, now + step) : Math.max(outside, now - step);
    const open = this.rainOutside * (1 - RAIN_UNDER_CANOPY * (this.canopyShade || 0));
    this.rainSystem.setShelter(outside ? this.buildingSystem.roofRectAt(root.position) : null);
    const light = RAIN_BRIGHTNESS * (RAIN_NIGHT + (1 - RAIN_NIGHT) * this.waterDayness());
    this.rainColor.set(light, light, light);
    this.rainSystem.update(dt, this.weatherSystem.mix().rain * open, this.cameraSystem.target, this.camera, this.rainColor);
    this.waterSystem.setRain(this.weatherSystem.mix().rain * this.rainOutside);
    const audible = root && !this.editor.active;
    this.audioSystem.setWeather(audible ? this.weatherSystem.mix().rain : 0, this.weatherSystem.mix().wind);
    setRainWet(this.weatherSystem.wetness);
    this.updateLightning(dt, audible ? this.weatherSystem.mix().lightning : 0);
  },

  updateLightning(dt, amount) {
    const flash = this.lightningSystem.update(dt, amount) * this.rainOutside;
    for (const kind of this.lightningSystem.heard) this.audioSystem.thunder(kind);
    if (flash === (this.lightningFlash || 0)) return;
    this.lightningFlash = flash;
    this.dayNightSystem.setFlash(flash);
    this.skySystem.setFlash(flash);
    const day = this.dayNightSystem.config ? this.dayNightSystem.dayness(this.dayNightSystem.getTime()) : 1;
    this.floraSystem.setDayness(day + (1 - day) * flash * WEATHER_LOOK.flashGrass);
  },

  nextWeather() {
    const kinds = Object.keys(WEATHER);
    const kind = kinds[(kinds.indexOf(this.weatherSystem.current()) + 1) % kinds.length];
    this.weatherSystem.change(kind, true);
    this.applyWeather();
    this.hud.flashClock(`Počasí: ${this.weatherSystem.name()}`);
  },
};
