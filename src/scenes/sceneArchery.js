// Část herní scény: luk a šípy — šíp vyletí ve chvíli puštění tětivy, při zásahu tvora se hází kostkou jako u rány,
// část šípů zůstane v tvorovi (najdou se v kořisti mrtvoly) a zapíchnuté šípy se seberou, když k nim hráč dojde.
// Šíp se zabodne i do slaměného terče; zásah z dostatečné dálky počítá úkol lovkyně Poštolky.
// Dráha začíná v těle postavy ve výšce pěsti, ne v pěsti: natažená paže sahá až do tvora, který stojí těsně u postavy.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import ArrowSystem from '../systems/player/arrowSystem.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { FURNITURE_STYLES } from '../data/catalogs/furniture.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { levelOfEntry } from '../data/maps/areaShape.js';
import { cellToWorldCoords } from '../utils/gridMath.js';
import { decoPlacement } from '../utils/decoPlacement.js';

const AIM_CHEST = 0.45;
const BODY_TOP = 0.85;
const GROUND_AIM = -0.05;
const RELEASE_HEIGHT = 1.4;
const BELOW_FEET = 0.1;
const BODY_REACH = 0.2;
const TARGET_KEY = 'furniture_archery_target';
const SHOOTING_LINE = 8;
const TARGET_POINTER = 45;

export default {
  setupArchery() {
    const arrows = new ArrowSystem(this.s);
    arrows.groundAt = (x, z, level, fromY) => this.creatureGroundAt(x, z, level, fromY);
    arrows.crossesWall = (fromX, fromZ, toX, toZ, level, y) => this.creatureSystem.crossesWall(fromX, fromZ, toX, toZ, level, y);
    arrows.creatureAt = (from, to, level) => this.arrowStruckCreature(from, to, level);
    arrows.targetAt = (from, to, level) => this.arrowStruckTarget(from, to, level);
    arrows.onTarget = (payload, at) => this.targetHit(payload, at);
    arrows.onHit = (creature, payload) => this.arrowHit(creature, payload);
    arrows.onPickup = (payloads) => this.pickUpArrows(payloads);
    arrows.onPlant = (at) => this.arrowLanded(at);
    this.arrowSystem = arrows;
    this.playerAttackSystem.onLoose = (pending) => this.looseArrow(pending);
  },

  hasAmmo() {
    const bow = this.playerAttackSystem.ranged;
    return !bow || this.inventorySystem.count(bow.ammo) > 0;
  },

  tellNoAmmo() {
    const bow = this.playerAttackSystem.ranged;
    const def = bow ? ITEM_TYPES[bow.ammo] : null;
    this.log.add(`Nemáš žádný ${def ? def.displayName.toLocaleLowerCase('cs') : 'šíp'}.`, 'info');
    this.audioSystem.play('denied');
  },

  looseArrow(pending) {
    const bow = pending.ranged;
    const player = this.playerSystem;
    const grip = player.bowRelease();
    const root = player.root;
    if (!root || !this.inventorySystem.remove(bow.ammo, 1)) return;
    this.wearWeapon();
    this.refreshInventory();
    const from = { x: root.position.x, y: grip ? grip.y : root.position.y + RELEASE_HEIGHT, z: root.position.z };
    this.playerStats.markCombat();
    this.arrowSystem.fire({
      ...this.arrowFlight(pending.aim, pending.blow, bow, from),
      model: (ITEM_TYPES[bow.ammo] || {}).model || null,
    });
    this.audioSystem.play('bowRelease');
  },

  arrowFlight(aim, blow, bow, from) {
    const goal = this.arrowGoal(aim, blow.reach, from);
    return {
      x: from.x, y: from.y, z: from.z,
      toX: goal.x, toY: goal.y, toZ: goal.z,
      speed: bow.speed,
      reach: blow.reach,
      level: this.playerSystem.level || 0,
      payload: { blow, keep: bow.keep, ammo: bow.ammo, origin: from },
    };
  },

  predictArrow(aim, blow) {
    const { x, y, z } = this.playerSystem.root.position;
    const from = { x, y: y + RELEASE_HEIGHT, z };
    return this.arrowSystem.predict(this.arrowFlight(aim, blow, this.playerAttackSystem.ranged, from));
  },

  arrowLanded(at) {
    const root = this.playerSystem.root;
    const distance = root ? Math.hypot(at.x - root.position.x, at.z - root.position.z) : 0;
    this.audioSystem.play('arrowGround', { distance });
  },

  arrowGoal(aim, reach, from) {
    const creature = aim.creature;
    if (creature && !creature.dead && this.creatureSystem.creatures.includes(creature)
      && Math.hypot(creature.x - from.x, creature.z - from.z) <= reach) {
      const ground = this.creatureGroundAt(creature.x, creature.z, creature.level || 0, creature.y);
      return { x: creature.x, y: ground + creature.markHeight * BODY_TOP * AIM_CHEST, z: creature.z };
    }
    if (aim.target && Math.hypot(aim.target.x - from.x, aim.target.z - from.z) <= reach) return { x: aim.target.x, y: aim.target.y, z: aim.target.z };
    let { x, z } = aim;
    const distance = Math.hypot(x - from.x, z - from.z);
    if (distance > reach) {
      x = from.x + (x - from.x) * (reach / distance);
      z = from.z + (z - from.z) * (reach / distance);
    }
    return { x, y: this.creatureGroundAt(x, z, this.playerSystem.level || 0, from.y) + GROUND_AIM, z };
  },

  archeryTargets() {
    if (this.archeryTargetsLayout !== this.mapLayout) {
      this.archeryTargetsLayout = this.mapLayout;
      const { center, face, radius } = FURNITURE_STYLES.hunting.target;
      this.archeryTargetList = this.mapLayout.decorations.filter((entry) => entry && entry.key === TARGET_KEY).map((entry) => {
        const place = decoPlacement(getDecoration(entry.key), entry);
        const spot = cellToWorldCoords(entry.cx, entry.cz);
        const depth = face * place.scale;
        return {
          x: spot.x + place.offsetX + Math.sin(place.yaw) * depth,
          y: this.decoSystem.entryHeight(entry) + center * place.scale,
          z: spot.z + place.offsetZ + Math.cos(place.yaw) * depth,
          yaw: place.yaw, radius: radius * place.scale, level: levelOfEntry(entry),
        };
      });
    }
    return this.archeryTargetList;
  },

  pointedTarget() {
    if (!this.playerAttackSystem.ranged || !this.inputSystem.pointerInside()) return null;
    let best = null;
    let nearest = TARGET_POINTER;
    for (const target of this.archeryTargets()) {
      if (target.level !== (this.playerSystem.level || 0)) continue;
      const point = this.screenPointOf(target.x, target.y, target.z);
      const distance = point ? Math.hypot(point.x - this.s.pointerX, point.y - this.s.pointerY) : Infinity;
      if (distance > nearest) continue;
      best = target;
      nearest = distance;
    }
    return best;
  },

  arrowStruckTarget(from, to, level) {
    for (const target of this.archeryTargets()) {
      if (target.level !== level) continue;
      const ahead = (point) => (point.x - target.x) * Math.sin(target.yaw) + (point.z - target.z) * Math.cos(target.yaw);
      const before = ahead(from);
      const after = ahead(to);
      if (before === after || before * after > 0) continue;
      const share = before / (before - after);
      const at = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share };
      if (Math.hypot(at.x - target.x, at.y - target.y, at.z - target.z) <= target.radius) return at;
    }
    return null;
  },

  targetHit({ origin }, at) {
    const wanted = [...this.quests.quests.keys()].some((key) => this.quests.currentStep(key)?.type === 'shoot');
    if (!wanted) return;
    if (Math.hypot(at.x - origin.x, at.z - origin.z) >= SHOOTING_LINE) this.questEvent('shoot', TARGET_KEY);
    else this.playerSay('Takhle zblízka se to nepočítá. Musím dál od terče.');
  },

  arrowStruckCreature(from, to, level) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const span = dx * dx + dz * dz;
    let best = null;
    let bestT = Infinity;
    const { origin, blow } = from.payload;
    for (const creature of this.creatureSystem.creatures) {
      if (!creature || creature.dead || creature.buried || (creature.level || 0) !== level) continue;
      const t = span > 1e-9 ? Math.max(0, Math.min(1, ((creature.x - from.x) * dx + (creature.z - from.z) * dz) / span)) : 0;
      if (Math.hypot(creature.x - origin.x, creature.z - origin.z) > blow.reach) continue;
      const x = from.x + dx * t;
      const z = from.z + dz * t;
      if (t >= bestT || Math.hypot(creature.x - x, creature.z - z) > this.playerAttackSystem.bodyRadius(creature) + BODY_REACH) continue;
      const y = from.y + (to.y - from.y) * t;
      const ground = this.creatureGroundAt(creature.x, creature.z, level, creature.y);
      if (y < ground - BELOW_FEET || y > ground + creature.markHeight * BODY_TOP) continue;
      best = creature;
      bestT = t;
    }
    return best;
  },

  arrowHit(creature, payload) {
    this.playerAttackSystem.strikeCreature(creature, payload.blow);
    if (!creature.dead) this.creatureSystem.rememberAttacker(creature, payload.origin, creature.level);
    this.focusCreature(creature);
    if (Math.random() < payload.keep) this.creatureSystem.lodge(creature, payload.ammo);
  },

  pickUpArrows(payloads) {
    const counts = {};
    for (const payload of payloads) counts[payload.ammo] = (counts[payload.ammo] || 0) + 1;
    this.receiveItems(Object.entries(counts).map(([itemKey, amount]) => ({ itemKey, amount })));
    this.audioSystem.play('pickStick');
    return true;
  },

  updateArrows(dt) {
    const root = this.playerSystem.root;
    const player = root ? { x: root.position.x, y: root.position.y, z: root.position.z, level: this.playerSystem.level || 0 } : null;
    this.arrowSystem.update(dt, player);
  },
};
