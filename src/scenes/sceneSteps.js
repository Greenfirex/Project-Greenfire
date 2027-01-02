// Část herní scény: kroky hráče a tvorů — zvuk podle povrchu, šplouchnutí ve vodě, stopy
// rozstřik písku, když se tvor zahrabává nebo vyhrabává, a dopad těžké zbraně na zem.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { worldToCell } from '../utils/gridMath.js';
import { WATER_STEP_DEPTH } from './sceneSettings.js';

const FOOTPRINT_WATER_DEPTH = 0.35;
const STRIKE_SURFACES = { stepWood: 'wood', stepStone: 'stone', stepSand: 'sand', stepGrass: 'earth' };
const STRIKE_LIGHT = { night: 0.25, cave: 0.45 };

function surfaceStepSound(key) {
  const name = String(key || '').toLowerCase();
  if (/wood|plank|bridge|deck|board/.test(name)) return 'stepWood';
  if (/path|stone|rock|cobble|brick|tile|pavement|gravel/.test(name)) return 'stepStone';
  if (/sand/.test(name)) return 'stepSand';
  return 'stepGrass';
}

export default {
  playerStepDepth(x, z) {
    if (this.playerSystem.level !== 0 || this.terrainSystem.bridgeDeckAt(x, z) !== null) return 0;
    const depth = this.waterDepthNowAt(x, z);
    return depth > WATER_STEP_DEPTH && !this.onBuildingDeck(x, z, 0) ? depth : 0;
  },

  onPlayerStep(x, z, sprint) {
    const level = this.playerSystem.level;
    const gain = sprint ? 1.35 : 1;
    if (level < 0) {
      this.lastStepInWater = false;
      const { key, damp, pool, rubble } = this.terrainSystem.caveStepAt(x, z, level);
      if (pool) {
        this.caveDrips.splash(pool, x, this.standHeightAt(x, z, level), z, sprint);
        this.audioSystem.play('stepWater', { gain: gain * 0.8 });
        return;
      }
      const sound = rubble || key === 'floor_clay' ? 'stepStone' : surfaceStepSound(key);
      this.audioSystem.play(sound, { gain });
      if (rubble) this.audioSystem.play('pickStone', { gain: gain * 0.24 });
      if (damp && sound === 'stepStone') this.audioSystem.play('stepWater', { gain: gain * 0.21 });
      return;
    }
    const bridgeStyle = this.terrainSystem && this.playerSystem.level === 0 ? this.terrainSystem.bridgeStyleAt(x, z)
      : this.terrainSystem?.caveBridgeDeckAt(x, z, this.playerSystem.level) != null ? 'rope' : null;
    const inWater = !bridgeStyle && this.playerStepDepth(x, z) > 0;
    const key = bridgeStyle === 'rope' ? 'bridge' : this.groundKeyAt(worldToCell(x), worldToCell(z));
    const wadeIn = inWater && this.lastStepInWater === false;
    this.lastStepInWater = inWater;
    if (inWater) this.waterSystem.splash(x, z, sprint ? 1.25 : 1);
    const sound = wadeIn ? 'waterEnter' : inWater ? 'stepWater' : surfaceStepSound(key);
    this.audioSystem.play(sound, { gain });
  },

  groundKeyAt(cx, cz) {
    const buildingKey = this.buildingSystem.floorKeyAt(cx, cz) || '';
    const pathKey = this.decoSystem.surfaceKeyAt(cx, cz) || '';
    const floorKey = this.terrainSystem.floorKeyAt ? this.terrainSystem.floorKeyAt(cx, cz) : null;
    return buildingKey || pathKey || floorKey || '';
  },

  onCreatureFoot(creature, x, z, mirror = false) {
    if (!creature || !creature.type) return;
    const footprint = creature.type.footprint || {};
    const tierScale = creature.tier && Number.isFinite(creature.tier.scale) ? creature.tier.scale : 1;
    const scale = (Number.isFinite(footprint.scale) ? footprint.scale : 0.85) * tierScale;
    const angle = Number.isFinite(creature.renderFacing) ? creature.renderFacing : (Number.isFinite(creature.facing) ? creature.facing : 0);
    this.footfall(x, z, angle, scale, footprint.kind || 'turtle', 0.45 + scale, mirror, creature.level || 0);
  },

  onCreatureDig(creature) {
    if (!creature || !Number.isFinite(creature.x) || !Number.isFinite(creature.z)) return;
    const tierScale = creature.tier && Number.isFinite(creature.tier.scale) ? creature.tier.scale : 1;
    const y = this.creatureSystem.groundAt(creature.x, creature.z, creature.level, creature.y);
    this.sandBursts.burst(creature.x, y, creature.z, tierScale, creature.emergeSeconds, creature.level || 0);
  },

  onCreatureImpact(creature, { x, z, yaw, scale }) {
    const level = creature.level || 0;
    if (level === 0 && this.waterDepthNowAt(x, z) > WATER_STEP_DEPTH && !this.onBuildingDeck(x, z, 0) && this.terrainSystem.bridgeDeckAt(x, z) === null) {
      this.waterSystem.splash(x, z, 1.5 * scale);
      return;
    }
    const groundAt = (px, pz) => this.creatureSystem.groundAt(px, pz, level, creature.y);
    const sound = level === 0 ? surfaceStepSound(this.groundKeyAt(worldToCell(x), worldToCell(z))) : 'stepStone';
    const light = level === 0 ? STRIKE_LIGHT.night + (1 - STRIKE_LIGHT.night) * this.waterDayness() : STRIKE_LIGHT.cave;
    this.groundStrikes.strike({ x, y: groundAt(x, z), z, yaw, scale, level, light, surface: STRIKE_SURFACES[sound] }, groundAt);
  },

  footfall(x, z, angle, scale, kind, strength = 1, mirror = false, level = 0) {
    if (level !== 0) return;
    this.stepSplash(x, z, strength);
    this.spawnFootprint(x, z, angle, scale, kind, mirror);
  },

  stepSplash(x, z, strength) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (this.terrainSystem && this.terrainSystem.bridgeDeckAt(x, z) !== null) return;
    if (this.onBuildingDeck(x, z, 0)) return;
    if (this.waterDepthNowAt(x, z) <= WATER_STEP_DEPTH) return;
    this.waterSystem.splash(x, z, strength);
  },

  spawnFootprint(x, z, angle, scale, kind = 'human', mirror = false) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (this.terrainSystem && this.terrainSystem.bridgeDeckAt(x, z) !== null) return;
    const cx = worldToCell(x);
    const cz = worldToCell(z);
    const key = this.groundKeyAt(cx, cz);
    if (!/sand/i.test(key)) return;
    const depth = this.waterDepthNowAt(x, z);
    if (depth > FOOTPRINT_WATER_DEPTH) return;
    const y = this.terrainSystem.walkHeightAt(x, z) + 0.025;
    this.footprintSystem.spawn({ x, y, z, angle, scale, kind, mirror, wet: depth > WATER_STEP_DEPTH });
  },
};
