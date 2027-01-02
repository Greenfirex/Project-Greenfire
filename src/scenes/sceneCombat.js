// Část herní scény: tvorové a souboj — útok, zásah, čísla poškození, ukazatele zdraví a smrt hráče.
// Patří ke GameScene (sdílí její this); jen ji dělí, aby hlavní soubor zůstal přehledný.
import { screenPointOf } from '../utils/screenPoint.js';
import { nestSpots } from '../utils/nestGuard.js';
import { releaseFrame } from '../utils/assetLoader.js';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PLAYER_EYE_HEIGHT, PLAYER_BODY } from '../systems/player/playerSystem.js';
import { SIGHT_GROUND_LIFT, SIGHT_RISE_START, SIGHT_RISE_FULL, SIGHT_HIGHER_START, SIGHT_HIGHER_FULL, SIGHT_EDGE } from '../utils/revealGlsl.js';
import { smoothstep } from '../utils/noise.js';
import { formatMeters } from '../data/maps/layoutStore.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { CREATURE_TYPES, CREATURE_KEYS, creatureStat, creaturePoison, creatureResistances, lootOverview } from '../data/catalogs/creatures/index.js';
import { DAMAGE_TYPES, DAMAGE_TYPE_KEYS } from '../data/catalogs/damage.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { getSpell } from '../data/catalogs/spells.js';
import { effectSummary } from '../data/catalogs/effects.js';
import { PLAYER_OVERHEAD_HEIGHT } from './sceneSettings.js';
import { getDecoration } from '../data/catalogs/decorations.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { strikeChances, qualityMultiplier } from '../utils/combatRoll.js';
import BiteMarks from '../effects/biteMarks.js';
import ShotMarks from '../effects/shotMarks.js';
import AimMarks from '../effects/aimMarks.js';
import { createSpellCircle } from '../effects/spellCircle.js';
import { createIceBurst, createFrost } from '../effects/iceShards.js';

const PLAYER_FLOAT_HEIGHT = 2.55;
const XP_FLOAT_LIFT = 0.6;
const CREATURE_BREATH_MS = 150;
const CREATURE_BAR_LIFT = 0.08;
const BACK_HIT_DOT = -0.2;
const SHIELD_BLOCK_DOT = Math.cos(60 * Math.PI / 180);
const SIGHT_CLEARANCE = 0.3;
const CREATURE_GONE_FOG = 0.95;
const EDITOR_CREATURE_MARGIN = 8;
const CREATURE_EYE_SHARE = 0.6;
const GRUNT_CHANCE = 0.08;
const AIM_SHOW_RANGE = 6;
const AIM_RING_SCALE = 1.2;
const AIM_RING_MIN = 0.4;
const AIM_END_RADIUS = 0.25;
const CURSOR_HEIGHT = 6;
const CURSOR_STEP = 0.25;
const CURSOR_REFINE = 5;
const FOCUS_LINGER = 3;
const SEAT_FIRE_REACH = 3.5;

export default {
  creatureGroundAt(x, z, level = 0, fromY = null) {
    const ground = this.terrainSystem.walkHeightAt(x, z, level);
    if ((level || 0) !== 0) return ground;
    const deck = this.buildingSystem.walkHeightAt(x, z, Number.isFinite(fromY) ? fromY : ground);
    return deck === null ? ground : Math.max(ground, deck);
  },

  async setupCreatures() {
    const system = this.creatureSystem;
    system.groundHeightAt = (x, z, level, fromY) => this.creatureGroundAt(x, z, level, fromY);
    system.wallGapAt = (x, z, level, y, throughDoors) => ((level || 0) === 0 ? this.buildingSystem.wallGapAt(x, z, Number.isFinite(y) ? y : this.creatureGroundAt(x, z, 0), throughDoors) : Infinity);
    system.nearBuildingAt = (x, z) => this.buildingSystem.nearCell(x, z);
    system.insideBuildingAt = (x, z, level) => (level || 0) === 0 && this.buildingSystem.insideAt(x, z);
    system.buildingExitAt = (x, z, toX, toZ, level) => ((level || 0) === 0 ? this.buildingSystem.exitToward(x, z, toX, toZ) : null);
    system.buildingEntryAt = (x, z, toX, toZ, level) => ((level || 0) === 0 ? this.buildingSystem.entryToward(x, z, toX, toZ) : null);
    system.walkableAt = (x, z, level) => this.isWalkableAt(x, z, level);
    system.bodyFree = (x, z, level, here, body, relaxed) => this.navigation.bodyFree(x, z, level, here, body, relaxed);
    system.terrainFree = (x, z, level, here, body) => this.navigation.terrainFree(x, z, level, here, body);
    system.objectInWay = (x, z, radius, level) => this.navigation.objectInWay(x, z, radius, level);
    system.objectsVersion = () => `${this.decoSystem.blockedVersion}|${this.campPile.length}`;
    system.playerRadius = PLAYER_BODY.radius;
    system.levelAcross = (fromX, fromZ, level, toX, toZ) => this.navigation.stepLevel(fromX, fromZ, level, toX, toZ);
    system.doorsBetween = (fromLevel, toLevel) => this.navigation.doorsBetween(fromLevel, toLevel);
    system.playerLevel = () => this.playerSystem.level;
    system.floorsLinked = (x, z, levelA, levelB) => this.navigation.floorsLinkedNear(x, z, levelA, levelB);
    system.playerAt = () => (this.editor.active || !this.playerSystem.root ? null : this.playerSystem.root.position);
    system.playerHead = () => this.editor.active ? null : this.playerSystem.headPoint();
    system.walkStepLimit = this.walkStepLimit;
    system.seesPlayer = (creature) => this.creatureSeesPlayer(creature);
    system.defenseAt = () => this.playerStats.defense;
    system.dayTimeAt = () => this.dayNightSystem.getTime();
    system.onMeshReady = (mesh) => this.addShadowCaster(mesh);
    system.onMeshGone = (mesh) => this.removeShadowCaster(mesh);
    system.onRosterChange = () => {
      this.refreshShadowCasters();
      this.refreshReflectionExclusions();
    };
    system.onSound = (key, creature, at) => this.playCreatureSound(key, creature, at);
    system.onBite = (creature, damage, crit, damageType, graze, effects) => this.onCreatureBite(creature, damage, crit, damageType, graze, effects);
    system.onBiteMiss = (creature) => this.onCreatureBiteMiss(creature);
    system.onGrave = (creature, at, erupt) => this.showIceGrave(creature, at, erupt);
    system.campSpots = () => this.campSpots();
    system.fireChores = (keeper) => this.fireChores(keeper);
    system.questDone = (key) => this.questStage(key) === 'done';
    system.campWork = (npc) => this.campWork(npc);
    system.npcErrand = (npc) => this.npcErrand(npc);
    system.onNpcStrike = (npc, creature, amount) => this.npcStrike(npc, creature, amount);
    system.onPreyGone = (npc) => this.npcPreyGone(npc);
    system.onNpcWounded = (npc, creature, damage, quality, down) => this.npcWounded(npc, creature, damage, quality, down);
    system.onFireChore = (key, fuelKey) => this.tendFire(key, fuelKey);
    this.playerAttackSystem.onStruck = (struck) => {
      this.focusCreature(struck[0]);
      this.wearWeapon();
    };
    this.playerAttackSystem.surprised = (creature) => this.creatureSystem.asleep(creature);
    this.playerAttackSystem.armorOf = (creature) => this.creatureSystem.armorOf(creature);
    system.setNests(nestSpots(this.mapLayout));
    system.onCreateProgress = (done, total) => this.showCreatureProgress(done, total);
    await system.create(this.mapLayout);
    this.creatureLayoutKey = this.creatureLayoutSignature();
    this.refreshReflectionExclusions();
  },

  async showCreatureProgress(done, total) {
    if (!this.isLoading) return;
    this.loader.floatProgress(done, total);
    const now = performance.now();
    if (now - this.creatureBreathAt < CREATURE_BREATH_MS) return;
    await releaseFrame();
    this.creatureBreathAt = performance.now();
  },

  campSpots() {
    const spots = this.buildingSystem.hutSpots();
    for (const fire of this.campfireSystem.fires) {
      const def = getDecoration(fire.entry.key);
      const seats = def && def.seats;
      if (!seats || fire.level !== 0) continue;
      for (let i = 0; i < seats.count; i += 1) {
        const angle = (i / seats.count) * Math.PI * 2;
        const x = fire.x + Math.sin(angle) * seats.radius;
        const z = fire.z + Math.cos(angle) * seats.radius;
        spots.push({ kind: 'seat', key: `${fire.cx}|${fire.cz}|seat${i}`, x, z, facing: angle + Math.PI, centerX: fire.x, centerZ: fire.z });
      }
    }
    spots.push(...this.furnitureSeats(), ...this.furnitureBeds(), ...this.buildingSystem.counterSpots());
    for (const { type } of this.creatureSystem.npcs) {
      const pier = type.camp && type.camp.fishing;
      if (pier) spots.push({ kind: 'fishing', key: `pier|${pier.at.join('|')}`, x: pier.at[0], z: pier.at[1], facing: pier.facing });
    }
    const player = this.playerSeatKeys();
    return player.size ? spots.filter((spot) => !player.has(spot.key)) : spots;
  },

  furnitureSeats() {
    const spots = [];
    for (const [node, piece] of this.seatPieces) {
      if (node.isDisposed()) {
        this.seatPieces.delete(node);
        continue;
      }
      if (piece.level !== 0) continue;
      node.computeWorldMatrix(true);
      const world = node.getWorldMatrix();
      piece.seating.forEach((seat, index) => {
        const at = Vector3.TransformCoordinates(new Vector3(seat.at[0], 0, seat.at[1]), world);
        const look = Vector3.TransformNormal(new Vector3(Math.sin(seat.face), 0, Math.cos(seat.face)), world);
        const facing = Math.atan2(look.x, look.z);
        const fire = this.campfireSystem.fires.find((item) => item.level === 0 && Math.hypot(item.x - at.x, item.z - at.z) <= SEAT_FIRE_REACH);
        if (fire && Math.cos(facing - Math.atan2(fire.x - at.x, fire.z - at.z)) < 0) return;
        const near = fire ? { centerX: fire.x, centerZ: fire.z } : {};
        spots.push({ kind: fire ? 'seat' : 'chair', key: `${piece.id}|${index}`, x: at.x, y: at.y, z: at.z, facing, sit: true, ...near });
      });
    }
    return spots;
  },

  furnitureBeds() {
    const spots = [];
    for (const [node, piece] of this.bedPieces) {
      if (node.isDisposed()) {
        this.bedPieces.delete(node);
        continue;
      }
      if (piece.level === 0) spots.push(this.bedSpot(node, piece));
    }
    return spots;
  },

  bedSpot(node, piece) {
    node.computeWorldMatrix(true);
    const world = node.getWorldMatrix();
    const { at: [x, z], face, top } = piece.bedding;
    const at = Vector3.TransformCoordinates(new Vector3(x, 0, z), world);
    const look = Vector3.TransformNormal(new Vector3(Math.sin(face), 0, Math.cos(face)), world);
    const mattress = Vector3.TransformCoordinates(new Vector3(x, top, z), world).y - at.y;
    return { kind: 'bed', key: `${piece.id}|bed`, x: at.x, y: at.y, z: at.z, facing: Math.atan2(look.x, look.z), lie: true, top: mattress };
  },

  creatureLayoutSignature() {
    const layout = this.mapLayout || {};
    return JSON.stringify(Array.isArray(layout.creatures) ? layout.creatures : null);
  },

  async refreshCreatures() {
    const key = this.creatureLayoutSignature();
    if (key === this.creatureLayoutKey) return;
    this.creatureLayoutKey = key;
    await this.setupCreatures();
    this.refreshShadowCasters();
    if (this.editor.active) this.editor.refreshCreatureMarks();
  },

  creatureStatusAt(cx, cz, kind, tierKey, level = 0) {
    return this.creatureSystem.statusAt(cx, cz, kind, tierKey, level);
  },

  playCreatureSound(key, creature, at = null) {
    if (!key || !creature) return;
    const ear = this.listener();
    const level = creature.level || 0;
    const x = at ? at.x : creature.renderX;
    const z = at ? at.z : creature.renderZ;
    const acrossFloors = level !== ear.level;
    if (acrossFloors && !this.navigation.sharesDoorway(ear.x, ear.z, x, z, ear.level, level)) return;
    this.audioSystem.play(key, {
      distance: Math.hypot(x - ear.x, z - ear.z),
      gain: acrossFloors ? 0.3 : 1,
      surfaceLife: level === 0,
    });
  },

  pointerGroundPoint() {
    if (this.editor.active) return null;
    const root = this.playerSystem.root;
    if (!root || !this.inputSystem.pointerInside()) return null;
    const camera = this.cameraSystem.camera;
    if (!camera) return null;
    const ray = this.s.createPickingRay(this.s.pointerX, this.s.pointerY, null, camera);
    if (!ray) return null;
    const dy = ray.direction.y;
    if (!Number.isFinite(dy) || Math.abs(dy) < 0.0001) return null;
    const at = (t) => ({ x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t });
    const plane = (height) => (height - ray.origin.y) / dy;
    const t = this.playerSystem.level ? null : this.rayGroundHit(ray, at, plane, root.position.y);
    if (t !== null) return at(t);
    const flat = plane(root.position.y);
    return Number.isFinite(flat) && flat > 0 ? at(flat) : null;
  },

  rayGroundHit(ray, at, plane, feet) {
    const under = (t) => {
      const { x, z } = at(t);
      return ray.origin.y + ray.direction.y * t <= this.creatureGroundAt(x, z, 0, feet);
    };
    let above = Math.max(0, Math.min(plane(feet + CURSOR_HEIGHT), plane(feet - CURSOR_HEIGHT)));
    const end = Math.max(plane(feet + CURSOR_HEIGHT), plane(feet - CURSOR_HEIGHT));
    const step = Math.abs(CURSOR_STEP / ray.direction.y);
    for (let t = above + step; t <= end; t += step) {
      if (!under(t)) {
        above = t;
        continue;
      }
      let below = t;
      for (let index = 0; index < CURSOR_REFINE; index += 1) {
        const middle = (above + below) / 2;
        if (under(middle)) below = middle;
        else above = middle;
      }
      return below;
    }
    return null;
  },

  attackToward(creature = null) {
    if (this.playerSystem.climb) return false;
    this.attackHeld = true;
    if (this.playerSystem.seat) {
      this.playerSystem.standUp();
      return false;
    }
    const attack = this.playerAttackSystem;
    if (this.playerSystem.dodgeTimer > 0 || this.drawStrike || !attack.canSwing()) return false;
    const { cost } = attack.primary;
    if (!this.playerStats.canSpend(cost)) return false;
    if (!this.hasAmmo()) {
      this.attackHeld = false;
      this.tellNoAmmo();
      return false;
    }
    const aim = this.aimPoint(creature);
    if (!aim) return false;
    if (attack.ranged) {
      if (this.playerSystem.craftPose) return false;
      if (this.playerSystem.eating()) this.playerSystem.stopEating();
      if (this.playerSystem.drinking()) this.playerSystem.stopDrinking();
    }
    if (this.drawWeapon() || this.playerSystem.hipSwap?.back || this.playerSystem.bowSwapLeft()) {
      this.playerSystem.faceTo(aim.x, aim.z);
      this.drawStrike = { creature, left: this.playerSystem.toolSwapLeft };
      return true;
    }
    const swung = attack.swingAt(aim.x, aim.z, this.playerSystem, aim.creature || null);
    if (swung) {
      if (!attack.ranged) this.playerStats.markCombat();
      if (this.aimMarks) this.aimMarks.pulse();
      this.playerStats.spendStamina(cost);
      this.audioSystem.play('grunt', { chance: GRUNT_CHANCE });
    }
    return swung;
  },

  tryDodge() {
    if (!this.loaded || this.editor.active || this.dying || this.paused) return false;
    const player = this.playerSystem;
    const root = player.root;
    const dodge = PLAYER_BASE.dodge || {};
    if (!root || this.playerStats.frozen || !player.canDodge() || this.playerAttackSystem.pending) return false;
    if (this.refusePinned()) return false;
    const cost = this.dodgeCost();
    if (!this.playerStats.canSpend(cost)) return false;
    let direction = player.inputDirection();
    if (!direction) {
      const point = this.pointerGroundPoint();
      const away = point ? { x: root.position.x - point.x, z: root.position.z - point.z } : null;
      direction = away && Math.hypot(away.x, away.z) > 0.01
        ? away
        : { x: -Math.sin(player.facing), z: -Math.cos(player.facing) };
    }
    if (!player.dodge(direction.x, direction.z)) return false;
    this.playerAttackSystem.endCombo();
    this.drawStrike = null;
    this.playerStats.spendStamina(cost);
    this.playerStats.protect(dodge.immunity);
    this.audioSystem.play('dodgeRoll');
    return true;
  },

  attackCandidates() {
    const level = this.playerSystem.level || 0;
    return this.creatureSystem.creatures.filter((creature) => creature && !creature.dead && !creature.buried && (creature.level || 0) === level
      && this.playerAttackSystem.levelOk(creature, this.playerSystem));
  },

  pointedCreature(mesh) {
    return this.creatureSystem.hoverAt(mesh) || this.assistCreatureAtPointer() || this.creatureSystem.fighterOverCorpse(mesh);
  },

  aimPoint(creature, range) {
    if (!this.playerSystem.root) return null;
    const target = creature || this.aimedCreature(range);
    if (target) return { x: target.x, z: target.z, creature: target };
    const mark = this.pointedTarget();
    return mark ? { x: mark.x, z: mark.z, target: mark } : this.pointerGroundPoint();
  },

  assistCreatureAtPointer(range = this.playerAttackSystem.reach) {
    const root = this.playerSystem.root;
    if (!root || !this.inputSystem.pointerInside()) return null;
    let best = null;
    let bestDistance = 32;
    const reach = range + 0.35;
    for (const creature of this.creatureSystem.creatures) {
      if (!creature || creature.dead || (creature.level || 0) !== this.creatureSystem.pointerLevel()) continue;
      if (!this.playerAttackSystem.levelOk(creature, this.playerSystem)) continue;
      const worldDistance = Math.hypot(creature.x - root.position.x, creature.z - root.position.z);
      if (worldDistance > reach) continue;
      const holderY = creature.holder && !creature.holder.isDisposed()
        ? creature.holder.position.y
        : root.position.y;
      const point = this.screenPointOf(creature.renderX, holderY + creature.markHeight * 0.5, creature.renderZ);
      if (!point) continue;
      const distance = Math.hypot(point.x - this.s.pointerX, point.y - this.s.pointerY);
      if (distance > bestDistance) continue;
      best = creature;
      bestDistance = distance;
    }
    return best;
  },

  showCreaturePanel(creature) {
    if (!creature) return;
    this.creaturePanel.show(this.creaturePanelView(creature));
  },

  creaturePanelView(creature) {
    const type = creature.type || {};
    const tier = creature.tier || {};
    const kind = creature.kind;
    const total = Number.isFinite(tier.health) ? Math.round(tier.health) : 0;
    const left = Number.isFinite(creature.health) ? Math.max(0, Math.round(creature.health)) : 0;
    const rows = this.creatureStatRows(kind, type, creature.tierKey, `${left} / ${total}`);
    const pick = (...stats) => rows.filter((row) => stats.includes(row.stat));
    return {
      title: type.label || 'Tvor',
      subtitle: tier.label || '',
      left,
      total,
      portrait: `${ASSET_DIRS.bestiary}${kind}.png`,
      health: pick('health')[0],
      sections: [
        { label: 'Boj', rows: pick('attack', 'defense', 'damage', 'armor') },
        { label: 'Schopnosti', rows: pick('abilities') },
        { label: 'Odolnosti', rows: pick('resistances'), grid: true },
        { label: 'Pohyb', rows: pick('sight', 'speed') },
      ],
      hint: `${this.strikeSummary(creature)}\nZabito${tier.label ? ` (${tier.label.toLocaleLowerCase('cs')})` : ''}: ${this.bestiary.killsOf(kind, creature.tierKey)} · Esc nebo × zavře`,
    };
  },

  creatureAbilities(type, tier) {
    const poison = creaturePoison(type, tier);
    const { ranged, rush } = type;
    const ward = type.ward ? getSpell(type.ward.spell) : null;
    const list = [];
    if (poison) list.push({ icon: 'poison', label: 'Jed', value: `${poison.damage} za ${poison.seconds} s` });
    if (tier.bleed) list.push({ icon: 'bleed', label: 'Krvácení', value: `šance ${Math.round(tier.bleed.chance * 100)} %, ${tier.bleed.seconds} s` });
    if (ranged && DAMAGE_TYPES[ranged.damageType]?.group === 'magic') {
      list.push({ icon: ranged.damageType, label: `Střela: ${DAMAGE_TYPES[ranged.damageType].short.toLocaleLowerCase('cs')}`, value: String(tier.shot ?? ranged.damage) });
    }
    if (ranged?.chill) list.push({ icon: 'chill', label: 'Zpomalení', value: `${effectSummary('chilled')}, ${ranged.chill.seconds} s` });
    if (ward) list.push({ icon: 'ward', label: ward.label, value: `zbroj +${ward.armor}` });
    const grave = type.grave;
    if (grave) list.push({ icon: grave.damageType, label: grave.label, value: `${grave.damage}, přimrazení ${String(grave.freeze).replace('.', ',')} s` });
    if (rush) list.push({ icon: 'rush', label: 'Rozběh', value: `rána ×${String(rush.damage).replace('.', ',')}` });
    return list;
  },

  creatureStatRows(kind, type, tierKey, healthText) {
    const tier = (type.tiers && type.tiers[tierKey]) || {};
    const sight = Number.isFinite(tier.aggroRange) ? tier.aggroRange : type.aggroRange;
    const speed = (Number(type.walkSpeed) || 0) * (Number.isFinite(tier.speed) ? tier.speed : 1);
    const row = (stat, label, value) => (this.bestiary.unlocked(kind, stat, tierKey)
      ? { stat, label, value, stage: this.bestiary.needed(stat) }
      : { stat, label, value: '???', locked: true, stage: this.bestiary.needed(stat) });
    const damageType = DAMAGE_TYPES[type.damageType];
    const bite = tier.bite ?? type.bite ?? tier.shot ?? type.ranged?.damage;
    const biteText = bite === undefined ? '—' : `${bite}${damageType ? ` ${damageType.short.toLocaleLowerCase('cs')}` : ''}`;
    const resistances = creatureResistances(type, tier);
    return [
      row('health', 'Životy', healthText),
      row('attack', 'Útok', String(tier.attack ?? '—')),
      row('defense', 'Obrana', String(tier.defense ?? '—')),
      row('damage', 'Poškození', biteText),
      row('armor', 'Zbroj', String(creatureStat(type, tier, 'armor'))),
      ...this.creatureAbilities(type, tier).map(({ icon, label, value }) => ({ ...row('abilities', label, value), icon })),
      ...DAMAGE_TYPE_KEYS.map((key) => ({ ...row('resistances', DAMAGE_TYPES[key].short, `${Math.round(resistances[key])} %`), icon: key })),
      row('sight', 'Dohled', formatMeters(sight)),
      row('speed', 'Rychlost', `${String(Math.round(speed * 10) / 10).replace('.', ',')} m/s`),
    ];
  },

  strikeSummary(creature) {
    if (this.creatureSystem.asleep(creature)) return 'Spící cíl · jistý kritický zásah';
    const defense = creatureStat(creature.type, creature.tier, 'defense');
    const { graze, crit } = strikeChances(this.playerAttackSystem.aimedAttack(), defense, this.playerAttackSystem.currentBlow().keen);
    const percent = (value) => String(Math.round(value * 1000) / 10).replace('.', ',');
    return `Škrábnutí ${percent(graze)} % · Kritický zásah ${percent(crit)} %`;
  },

  hitChanceText(creature) {
    if (!creature) return '';
    const attack = this.playerAttackSystem;
    const root = this.playerSystem.root;
    if (attack.ranged && root) {
      const distance = Math.hypot(creature.x - root.position.x, creature.z - root.position.z);
      const range = `${distance.toFixed(1).replace('.', ',')} / ${attack.reach} m`;
      return distance > attack.reach ? `Mimo dosah · ${range}` : `${this.strikeSummary(creature)} · ${range}`;
    }
    return this.strikeSummary(creature);
  },

  creatureName(creature) {
    const label = creature && creature.type ? creature.type.label : 'Tvor';
    const tier = creature && creature.tier ? creature.tier.label : '';
    if (!tier) return label;
    return `${tier} ${label.charAt(0).toLocaleLowerCase('cs')}${label.slice(1)}`;
  },

  recordKill(creature) {
    const met = this.bestiary.met(creature.kind);
    const entry = this.bestiary.record(creature.kind, creature.tierKey);
    const name = this.creatureName(creature);
    if (!met) this.log.combat(`${name} — nový zápis v bestiáři`, 'gain');
    else if (entry.unlocked.length) this.log.combat(`${name} — doplněný zápis v bestiáři`, 'gain');
    this.refreshJournalWindow();
    this.questKill(creature);
  },

  bestiaryEntries() {
    return CREATURE_KEYS.filter((kind) => !CREATURE_TYPES[kind].npc).map((kind) => {
      const type = CREATURE_TYPES[kind];
      const kills = this.bestiary.killsOf(kind);
      if (!this.bestiary.known(kind)) return { key: kind, known: false };
      const lore = type.bestiary || {};
      const part = (stat, value, tierKey) => ({
        value: this.bestiary.unlocked(kind, stat, tierKey) ? value : null,
        stage: this.bestiary.needed(stat),
      });
      const tierKeys = Object.keys(type.tiers || {});
      const loot = lootOverview(type).map(({ itemKey, min, max, always }) => ({
        key: itemKey,
        name: (ITEM_TYPES[itemKey] && ITEM_TYPES[itemKey].displayName) || itemKey,
        amount: max > 1 ? `×${min === max ? max : `${min}–${max}`}` : '',
        rare: !always,
      }));
      const tiers = tierKeys.map((tierKey) => {
        const tier = type.tiers[tierKey];
        const resistances = creatureResistances(type, tier);
        return {
          label: tier.label || '',
          kills: this.bestiary.killsOf(kind, tierKey),
          next: this.bestiary.nextUnlock(kind, tierKey),
          rows: this.creatureStatRows(kind, type, tierKey, String(tier.health ?? '—')).filter((row) => row.stat !== 'resistances'),
          resistances: part('resistances', DAMAGE_TYPE_KEYS
            .filter((key) => Math.round(resistances[key]) !== 0)
            .map((key) => ({ key, label: DAMAGE_TYPES[key].short, value: Math.round(resistances[key]) })), tierKey),
        };
      });
      return {
        key: kind,
        known: true,
        title: type.label,
        kills,
        knowledge: this.bestiary.knowledge(kind, tierKeys),
        next: this.bestiary.nextUnlock(kind),
        fresh: this.bestiary.fresh(kind),
        portrait: part('portrait', `${ASSET_DIRS.bestiary}${kind}.png`),
        summary: part('summary', lore.summary || ''),
        habitat: part('habitat', lore.habitat || ''),
        loot: part('loot', loot),
        notes: part('notes', lore.notes || ''),
        tiers,
      };
    });
  },

  setBestiaryRevealAll(on) {
    this.bestiary.setRevealAll(on);
    this.refreshJournalWindow();
  },

  markBestiarySeen(kind) {
    if (this.bestiary.markSeen(kind)) this.refreshJournalWindow();
  },

  pinCreatureAtPointer() {
    const creature = this.pointedCreature(this.creatureSystem.visibleMeshAt(this.s.pointerX, this.s.pointerY));
    if (creature) {
      this.pinnedCreature = creature;
      this.creatureSystem.selected = creature;
      this.showCreaturePanel(creature);
      this.spotCreature(creature);
      return;
    }
    if (this.pinnedCreature) this.unpinCreature();
  },

  spotCreature(creature) {
    if (!creature.type || creature.type.npc || !this.bestiary.spot(creature.kind)) return;
    this.log.combat(`${creature.type.label} — nový zápis v bestiáři`, 'gain');
    this.refreshJournalWindow();
  },

  unpinCreature() {
    this.pinnedCreature = null;
    this.creatureSystem.selected = null;
    this.creaturePanel.hide();
    this.focusShown = false;
  },

  dismissCreaturePanel() {
    const shown = Boolean(this.pinnedCreature) || this.focusShown;
    if (this.focusShown) this.mutedFocus = this.combatFocus;
    this.unpinCreature();
    return shown;
  },

  focusCreature(creature) {
    if (!creature) return;
    this.combatFocus = creature;
    this.focusSeenAt = performance.now() / 1000;
  },

  creatureAlive(creature) {
    return Boolean(creature) && !creature.dead && !creature.buried && this.creatureSystem.creatures.includes(creature);
  },

  nearestAttacker() {
    const root = this.playerSystem.root;
    if (!root) return null;
    const level = this.playerSystem.level || 0;
    let best = null;
    let bestDistance = Infinity;
    for (const creature of this.creatureSystem.creatures) {
      if (!this.creatureAlive(creature) || (creature.level || 0) !== level) continue;
      if (creature.mode === 'alert' || !(creature.engaged || this.creatureSystem.isHostile(creature))) continue;
      const distance = Math.hypot(creature.x - root.position.x, creature.z - root.position.z);
      if (distance >= bestDistance) continue;
      best = creature;
      bestDistance = distance;
    }
    return best;
  },

  refreshPinnedCreature() {
    const creature = this.pinnedCreature;
    if (!creature) {
      this.refreshCombatFocus();
      return;
    }
    if (creature.dead || this.editor.active || !this.creatureSystem.creatures.includes(creature)) {
      this.unpinCreature();
      return;
    }
    this.showCreaturePanel(creature);
  },

  refreshCombatFocus() {
    const now = performance.now() / 1000;
    let focus = this.creatureAlive(this.combatFocus) ? this.combatFocus : null;
    const fighting = focus && (focus.engaged || this.creatureSystem.isHostile(focus)) && focus.mode !== 'alert';
    if (!fighting) {
      const attacker = this.nearestAttacker();
      if (attacker) {
        focus = attacker;
        this.combatFocus = attacker;
      }
    }
    if (focus && (focus.engaged || this.creatureSystem.isHostile(focus)) && focus.mode !== 'alert') this.focusSeenAt = now;
    if (this.mutedFocus && this.mutedFocus !== focus) this.mutedFocus = null;
    const show = Boolean(focus) && !this.editor.active && !this.dying && focus !== this.mutedFocus
      && now - (this.focusSeenAt || 0) < FOCUS_LINGER;
    if (!show) {
      if (this.focusShown) this.creaturePanel.hide();
      this.focusShown = false;
      if (!focus || now - (this.focusSeenAt || 0) >= FOCUS_LINGER) this.combatFocus = null;
      return;
    }
    this.focusShown = true;
    this.showCreaturePanel(focus);
  },

  lootCorpse(corpse) {
    if (!corpse) return false;
    if (this.lootSource && this.lootSource.ref === corpse) return true;
    if (!this.creatureSystem.loot(corpse)) return false;
    this.creatureTooltipOn = false;
    this.tooltipPanel.hide();
    this.decoHighlight.setHover(null);
    const title = corpse.type ? corpse.type.label : 'Tvor';
    return this.approachByHand(corpse, this.lootDistance(corpse), () => {
      if (!this.creatureSystem.loot(corpse)) return;
      if (this.lootSource && this.lootSource.ref === corpse) return;
      this.beginLootPickup(corpse.x, corpse.z, () => {
        const contents = this.creatureSystem.loot(corpse);
        if (!contents) return;
        if (!contents.length) {
          this.creatureSystem.finishLoot(corpse);
          this.log.add(`Prohledáno: ${title} — nic u sebe nemá.`, 'info');
          return;
        }
        this.showLoot({ kind: 'corpse', ref: corpse, x: corpse.x, z: corpse.z, title });
      }, this.lootSound({ kind: 'corpse' }));
    });
  },

  updatePlayerAttack(dt) {
    const active = this.loaded && !this.editor.active && !this.dying;
    const pending = this.playerAttackSystem.pending;
    if (active && pending?.ranged && this.skills.weaponLevel('bow') > 0) {
      if (this.playerSystem.holdingBow?.() && this.inputSystem.pointerInside()) {
        pending.aim = this.aimPoint(null, pending.blow.reach) || pending.aim;
      }
      const goal = this.arrowGoal(pending.aim, pending.blow.reach, this.playerSystem.root.position);
      this.playerSystem.aimBowAt(goal.x, goal.z);
    }
    this.creatureSystem.updateHitFlashes(dt, this.options.hitFlash);
    this.playerAttackSystem.update(active ? dt : 0);
    this.updateArrows(active ? dt : 0);
    if (active) {
      this.updateDrawStrike(dt);
      this.updateWeaponSwap();
    }
    this.updateAimView(dt, active);
    this.updateBoltAim(dt, active);
    this.updateBiteMarks(dt, active);
    this.updateShotMarks(dt, active);
    if (!active || !this.inputSystem.leftDown) {
      this.attackHeld = false;
      return;
    }
    if (this.attackHeld) this.attackToward(null);
  },

  updateAimView(dt, active) {
    if (!this.aimMarks) this.aimMarks = new AimMarks(this.s);
    const player = this.playerSystem;
    const root = player.root;
    const ranged = this.playerAttackSystem.ranged;
    const hideRange = ranged && (player.bowSwapLeft() || player.mealStage || player.drinking() || player.craftPose || !this.inputSystem.pointerInside());
    const show = active && root && player.weaponDrawn && !hideRange;
    const attack = this.playerAttackSystem;
    this.gameCursor.setBowCharge(show && ranged && player.holdingBow()
      ? attack.bowChargeShare() : null);
    const guide = ranged ? this.options.projectilePath : this.options.meleeArc;
    if (!show || (!guide && !this.options.targetRings)) {
      this.aimMarks.update(dt, null);
      return;
    }
    this.aimMarks.update(dt, ranged ? this.bowAimView(root) : this.meleeAimView(root));
  },

  meleeAimView(root) {
    const attack = this.playerAttackSystem;
    const player = this.playerSystem;
    const blow = attack.currentBlow();
    if (!this.foeNear(blow)) return null;
    let { facing } = player;
    let aimed = attack.pending?.aim.creature;
    if (!attack.pending && player.strikeTimer <= 0) {
      const aim = this.aimPoint();
      aimed = aim?.creature;
      if (aim) facing = Math.atan2(aim.x - root.position.x, aim.z - root.position.z);
    }
    const { x, y, z } = root.position;
    const groundAt = this.markGround(player.level, y);
    const guide = this.options.meleeArc;
    const marked = this.aimTargets(facing, blow, aimed);
    const view = { x, y, z, facing, reach: blow.reach, arc: blow.arc, groundAt, guide, targets: this.options.targetRings ? marked : [] };
    if (!blow.lane) return view;
    const tip = { x: x + Math.sin(facing) * blow.reach, z: z + Math.cos(facing) * blow.reach };
    return { ...view, end: marked.length ? { ...marked[0] } : { ...tip, y: groundAt(tip.x, tip.z), radius: 0, groundAt } };
  },

  bowAimView(root) {
    const attack = this.playerAttackSystem;
    const blow = attack.pending ? attack.pending.blow : attack.primary;
    const aim = attack.pending?.aim || this.aimPoint(null, blow.reach);
    if (!aim) return null;
    return this.endAimView(root, this.predictArrow(aim, blow), blow.reach);
  },

  endAimView(root, hit, reach = Infinity) {
    const { x, y, z } = root.position;
    const groundAt = this.markGround(this.playerSystem.level, y);
    const end = hit.creature
      ? this.creatureRing(hit.creature)
      : { x: hit.x, y: groundAt(hit.x, hit.z), z: hit.z, radius: AIM_END_RADIUS, groundAt };
    const guide = this.options.projectilePath;
    const ring = hit.creature ? this.options.targetRings : guide;
    return { x, y, z, groundAt, end, reach, guide, targets: ring ? [end] : [] };
  },

  aimedCreature(range) {
    const creature = this.creatureSystem.hovered || this.assistCreatureAtPointer(range);
    return this.creatureAlive(creature) ? creature : null;
  },

  creatureRing(creature) {
    return {
      x: creature.renderX,
      y: this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y),
      z: creature.renderZ,
      radius: Math.max(AIM_RING_MIN, this.playerAttackSystem.bodyRadius(creature) * AIM_RING_SCALE),
      groundAt: this.markGround(creature.level, creature.y),
    };
  },

  markGround(level, fromY) {
    return (x, z) => this.creatureGroundAt(x, z, level || 0, fromY);
  },

  foeNear(blow) {
    const { x, z } = this.playerSystem.root.position;
    return this.attackCandidates().some((creature) => !creature.unseen && Math.hypot(creature.x - x, creature.z - z) <= blow.reach + AIM_SHOW_RANGE);
  },

  aimTargets(facing, blow, aimed) {
    const attack = this.playerAttackSystem;
    return attack.struckAll({ root: this.playerSystem.root, facing }, blow, aimed)
      .filter((creature) => !creature.unseen)
      .map((creature) => this.creatureRing(creature));
  },

  aimMarkMeshes() {
    const marks = [this.aimMarks, this.boltMarks, this.shotMarks, ...(this.biteMarks ? this.biteMarks.values() : [])].filter(Boolean);
    return marks.flatMap((mark) => mark.meshes());
  },

  updateBiteMarks(dt, active) {
    if (!this.biteMarks) this.biteMarks = new Map();
    const level = this.playerSystem.level || 0;
    const shown = new Set();
    const warnings = this.options.enemyWarnings;
    for (const creature of active && warnings !== 'off' ? this.creatureSystem.creatures : []) {
      if (!creature || creature.unseen || (creature.level || 0) !== level) continue;
      const lane = this.creatureSystem.rushView(creature);
      const view = this.creatureSystem.biteView(creature) || (lane && { ...lane, reach: lane.length });
      if (!view) continue;
      if (warnings === 'subtle' && !lane && !view.warn && view.progress < 0.6) continue;
      let mark = this.biteMarks.get(creature);
      if (!mark) {
        mark = new BiteMarks(this.s);
        this.biteMarks.set(creature, mark);
      }
      shown.add(creature);
      const x = lane ? view.x : creature.x;
      const z = lane ? view.z : creature.z;
      const y = this.creatureGroundAt(x, z, creature.level || 0, creature.y);
      mark.update(dt, { ...view, x, y, z, groundAt: this.markGround(creature.level, y) });
    }
    for (const [creature, mark] of this.biteMarks) {
      if (shown.has(creature)) continue;
      mark.dispose();
      this.biteMarks.delete(creature);
    }
  },

  updateShotMarks(dt, active) {
    if (!this.shotMarks) this.shotMarks = new ShotMarks(this.s);
    const level = this.playerSystem.level || 0;
    const marks = active && this.options.enemyWarnings !== 'off' ? this.creatureSystem.shotMarks().filter((mark) => mark.level === level) : [];
    this.shotMarks.update(dt, marks.map((mark) => {
      const y = this.creatureGroundAt(mark.x, mark.z, level, mark.y);
      return { ...mark, y, groundAt: this.markGround(level, y) };
    }));
  },

  updateDrawStrike(dt) {
    const queued = this.drawStrike;
    if (!queued) return;
    queued.left -= dt;
    if (queued.left > 0 || this.playerSystem.hipSwap?.back || this.playerSystem.bowSwapLeft()) return;
    this.drawStrike = null;
    const creature = queued.creature;
    const alive = creature && !creature.dead && this.creatureSystem.creatures.includes(creature);
    this.attackToward(alive ? creature : null);
  },

  damageCreature(creature, amount, crit, graze = false, absorbed = 0, detail = null, { sound = this.playerAttackSystem.hitSound, quiet = false, tick = false, look = null } = {}) {
    if (!creature) return false;
    const from = this.playerSystem.root ? this.playerSystem.root.position : null;
    const blow = from ? { crit, knockdown: detail?.knockdown, interrupt: detail?.interrupt, stun: detail?.stun, fromX: from.x, fromZ: from.z, armor: detail ? detail.armor : 0, quiet } : null;
    const health = creature.health;
    const wasStunned = this.creatureSystem.stunned(creature);
    const killed = this.creatureSystem.damage(creature, amount, this.simSystem.time, blow);
    if (this.options.hitFlash && creature.health < health && !tick && !quiet) this.creatureSystem.flashHit(creature, crit, graze);
    this.questHit(creature.kind);
    if (sound) this.audioSystem.play(sound);
    if (crit) this.audioSystem.play('hitCrit');
    const label = creature.type ? creature.type.label : 'Tvor';
    this.showFloatingDamage(creature, amount, crit, graze, absorbed, look || (detail ? detail.damageType : null), tick);
    if (killed) {
      this.playerStats.finishCombat();
      const xp = creatureStat(creature.type, creature.tier, 'xp');
      const xpText = xp > 0 ? `, +${xp} zkušeností` : '';
      this.log.combat(`Porazil jsi: ${label} (poslední rána ${Math.round(amount)}${xpText})`, 'warn', this.damageDetailText(detail));
      this.recordKill(creature);
      this.gainXp(xp);
      this.showFloatingXp(creature, xp);
      this.healFromKill();
      return true;
    }
    const stuns = !wasStunned && this.creatureSystem.stunned(creature);
    if (stuns) this.showFloatingEffect(creature, 'Omráčení', 'stun');
    if (detail?.bleed) {
      this.bleeding.start(creature, detail.bleed.damage, detail.bleed.seconds);
      this.showFloatingEffect(creature, 'Krvácení', 'bleed');
    }
    const effects = `${stuns ? ', omráčení' : ''}${detail?.bleed ? ', krvácení' : ''}${detail?.execute > 1 ? ', dorážení' : ''}`;
    const left = Math.max(0, Math.round(creature.health));
    const total = creature.tier && Number.isFinite(creature.tier.health) ? Math.round(creature.tier.health) : null;
    const suffix = total === null ? '' : ` (${left} / ${total})`;
    const critText = crit ? ' kriticky' : graze ? ' (škrábnutí)' : '';
    this.log.combat(`${label} — ${Math.round(amount)} poškození${critText}${this.absorbedText(absorbed)}${effects}${suffix}`, 'action', this.damageDetailText(detail));
    return false;
  },

  npcStrike(npc, creature, amount) {
    const blow = { crit: false, fromX: npc.x, fromZ: npc.z, armor: 0, by: npc };
    const killed = this.creatureSystem.damage(creature, amount, this.simSystem.time, blow);
    const sound = npc.type.fight.hitSound;
    if (sound) this.playCreatureSound(sound, creature);
    this.showFloatingDamage(creature, amount, false);
    const who = this.npcName(npc);
    const label = creature.type ? creature.type.label : 'Tvor';
    if (!killed) {
      this.log.combat(`${who} zasáhl: ${label} — ${Math.round(amount)} poškození`, 'action');
      return;
    }
    this.log.combat(`${who} ulovil: ${label}`, 'warn');
    this.questKill(creature);
  },

  npcWounded(npc, creature, damage, quality, down) {
    this.showFloatingDamage(npc, damage, quality === 'crit', quality === 'graze');
    const label = creature.type ? creature.type.label : 'Tvor';
    this.log.combat(`${this.npcName(npc)} — ${Math.round(damage)} poškození (${label})`, 'action');
    if (down && npc.type.fight.downText) this.log.combat(npc.type.fight.downText, 'warn');
  },

  absorbedText(absorbed) {
    if (absorbed >= 1) return ` (odoláno ${Math.round(absorbed)})`;
    if (absorbed <= -1) return ` (slabina +${Math.round(-absorbed)})`;
    return '';
  },

  damageDetailText(detail) {
    if (!this.options.combatDetails || !detail) return null;
    const number = (value) => String(Math.round(value * 10) / 10).replace('.', ',');
    const steps = [];
    if (Number.isFinite(detail.base)) {
      steps.push(`rána ${number(detail.base)}`);
      if (detail.scale > 1) steps.push(`kritický ×${number(detail.scale)} = ${number(detail.base * detail.scale)}`);
      if (detail.scale < 1) steps.push(`škrábnutí ×${number(detail.scale)} = ${number(detail.base * detail.scale)}`);
      if (detail.share < 1) steps.push(`další zasažený ×${number(detail.share)} = ${number(detail.base * detail.scale * detail.share)}`);
      if (detail.execute > 1) steps.push(`dorážení ×${detail.execute.toLocaleString('cs-CZ')} = ${number(detail.damage)}`);
    }
    const type = DAMAGE_TYPES[detail.damageType];
    const typeName = type ? type.short.toLocaleLowerCase('cs') : 'bez typu';
    if (detail.resistance > 0) steps.push(`odolnost na ${typeName} −${detail.resistance} % = ${number(detail.afterResist)}`);
    else if (detail.resistance < 0) steps.push(`slabina na ${typeName} +${-detail.resistance} % = ${number(detail.afterResist)}`);
    else steps.push(`${typeName}, bez odolnosti`);
    if (detail.armor > 0) steps.push(`zbroj −${number(detail.afterResist - detail.afterArmor)} = ${number(detail.afterArmor)}`);
    steps.push(`zaokrouhleno ${detail.dealt}`);
    return steps.join(' · ');
  },

  showFloatingDamage(creature, amount, crit, graze = false, absorbed = 0, damageType = null, tick = false) {
    if (!creature) return;
    const ground = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    const colored = damageType === 'bleed' || DAMAGE_TYPES[damageType]?.group === 'magic' ? damageType : null;
    const kind = crit ? 'crit' : graze ? 'graze' : [colored, tick && 'tick'];
    this.spawnFloatingNumber(amount, creature.renderX, ground + creature.markHeight, creature.renderZ, kind, absorbed);
  },

  showFloatingEffect(creature, text, kind) {
    const ground = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    this.spawnFloatingText(text, creature.renderX, ground + creature.markHeight + XP_FLOAT_LIFT, creature.renderZ, [kind, 'tick']);
  },

  showFloatingXp(creature, xp) {
    if (!creature || !(xp > 0)) return;
    const ground = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    this.spawnFloatingText(`+${xp} XP`, creature.renderX, ground + creature.markHeight + XP_FLOAT_LIFT, creature.renderZ, 'xp');
  },

  showFloatingOverPlayer(amount, crit, absorbed = 0, graze = false) {
    const root = this.playerSystem.root;
    if (!root) return;
    const y = root.position.y + PLAYER_FLOAT_HEIGHT;
    const kind = crit ? 'crit' : graze ? 'graze' : 'hurt';
    this.spawnFloatingNumber(amount, root.position.x, y, root.position.z, kind, absorbed);
  },

  showDrainOverPlayer(kind, amount) {
    const root = this.playerSystem.root;
    if (root) this.spawnFloatingNumber(amount, root.position.x, root.position.y + PLAYER_FLOAT_HEIGHT, root.position.z, [kind, 'tick']);
  },

  spawnFloatingNumber(amount, x, y, z, kind, absorbed = 0) {
    if (!Number.isFinite(amount)) return;
    const note = !Number.isFinite(absorbed) ? null
      : absorbed >= 1 ? `(−${Math.round(absorbed)})`
        : absorbed <= -1 ? `(+${Math.round(-absorbed)})` : null;
    this.spawnFloatingText(Math.round(amount), x, y, z, kind, note);
  },

  spawnFloatingText(text, x, y, z, kind, note = null) {
    if (!this.options.floatingNumbers) return;
    const point = this.screenPointOf(x, y, z);
    if (!point) return;
    this.floatingNumbers.spawn(point, text, kind, note);
  },

  getCanvasRect() {
    if (!this.canvasRect) this.canvasRect = this.canvas.getBoundingClientRect();
    return this.canvasRect;
  },

  screenPointOf(x, y, z) {
    return screenPointOf(this.s, this.cameraSystem.camera, this.getCanvasRect(), x, y, z);
  },

  refreshCreatureSight() {
    const system = this.creatureSystem;
    const root = this.playerSystem.root;
    const sight = this.sightSystem.view();
    const watching = Boolean(root) && !this.editor.active && sight.active;
    const eye = watching ? new Vector3(root.position.x, root.position.y + PLAYER_EYE_HEIGHT, root.position.z) : null;
    const planes = this.editor.active ? Frustum.GetPlanes(this.camera.getTransformationMatrix()) : null;
    const meshes = new Set(system.bodies().flatMap((body) => body.meshes || []));
    for (const creature of [...system.creatures, ...system.npcs]) {
      if (planes) {
        const spot = creature.holder.position;
        system.setSeen(creature, planes.every((plane) => plane.dotCoordinate(spot) >= -EDITOR_CREATURE_MARGIN));
        continue;
      }
      if (!watching || system.inFight(creature)) {
        system.setSeen(creature, true);
        continue;
      }
      const seen = sight.hide >= 0.5
        ? this.seesCreature(eye, creature, creature.level ? sight.range : sight.exitView.w)
        : this.creatureFogAt(eye, root.position.y, creature, sight) < CREATURE_GONE_FOG;
      system.setSeen(creature, seen);
    }
    this.revealSystem.setCreatureMeshes(meshes);
  },

  creatureFogAt(eye, feetY, creature, sight) {
    const ground = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    const distance = Math.hypot(creature.renderX - eye.x, ground + SIGHT_GROUND_LIFT - eye.y, creature.renderZ - eye.z);
    const far = smoothstep(sight.range * SIGHT_EDGE, sight.range, distance);
    const rise = smoothstep(SIGHT_RISE_START, SIGHT_RISE_FULL, ground - eye.y);
    if (Math.max(far, rise) >= CREATURE_GONE_FOG) return Math.max(far, rise);
    const higher = smoothstep(SIGHT_HIGHER_START, SIGHT_HIGHER_FULL, ground - feetY);
    const blocked = higher > 0 && !this.seesCreature(eye, creature, Infinity) ? higher : 0;
    return Math.max(far, rise, blocked);
  },

  creatureSeesPlayer(creature) {
    const root = this.playerSystem.root;
    if (!root || !creature) return false;
    const ground = this.creatureGroundAt(creature.x, creature.z, creature.level || 0, creature.y);
    const eye = new Vector3(creature.x, ground + (creature.markHeight || 0) * CREATURE_EYE_SHARE, creature.z);
    const target = root.position.y + PLAYER_EYE_HEIGHT - SIGHT_GROUND_LIFT;
    if ((creature.level || 0) === 0 && (this.playerSystem.level || 0) === 0) {
      const head = { x: root.position.x, y: root.position.y + PLAYER_EYE_HEIGHT, z: root.position.z };
      if (this.buildingSystem.hidesView(eye, head)) return false;
    }
    return this.seesSpot(eye, root.position.x, target, root.position.z, Infinity);
  },

  seesCreature(eye, creature, range) {
    const ground = this.creatureGroundAt(creature.renderX, creature.renderZ, creature.level || 0, creature.y);
    return this.seesSpot(eye, creature.renderX, ground, creature.renderZ, range);
  },

  seesSpot(eye, x, groundY, z, range) {
    const toward = new Vector3(x, groundY + SIGHT_GROUND_LIFT, z).subtractInPlace(eye);
    const length = toward.length();
    if (length > range) return false;
    if (length <= SIGHT_CLEARANCE) return true;
    const ray = new Ray(eye, toward.scaleInPlace(1 / length), length - SIGHT_CLEARANCE);
    return !this.sightSystem.blocksRay(ray);
  },

  refreshPlayerOverheadBars() {
    const root = this.playerSystem.root;
    const wanted = this.options.playerBars === 'head' || this.options.playerBars === 'both';
    if (!wanted || !root || !this.loaded || this.paused || this.editor.active || this.dying) {
      this.playerOverheadBars.update(null);
      return;
    }
    const point = this.screenPointOf(root.position.x, root.position.y + PLAYER_OVERHEAD_HEIGHT, root.position.z);
    const stats = this.playerStats;
    this.playerOverheadBars.update(point ? {
      x: point.x,
      y: point.y,
      health: stats.maxHealth > 0 ? stats.health / stats.maxHealth : 0,
      stamina: stats.maxStamina > 0 ? stats.stamina / stats.maxStamina : 0,
    } : null);
  },

  refreshCreatureHealthBars() {
    this.creatureSystem.barsShown = this.options.creatureBars && this.loaded && !this.paused && !this.editor.active;
    if (!this.creatureSystem.barsShown) {
      this.creatureHealthBar.update([]);
      return;
    }
    const rect = this.getCanvasRect();
    if (!rect.width || !rect.height) {
      this.creatureHealthBar.update([]);
      return;
    }
    const items = [];
    for (const { creature, ratio } of this.creatureSystem.healthBarTargets()) {
      const position = creature.holder.position;
      const point = screenPointOf(this.s, this.cameraSystem.camera, rect, position.x, position.y + creature.markHeight + CREATURE_BAR_LIFT, position.z);
      if (!point) continue;
      if (point.x < 0 || point.y < 0 || point.x > rect.width || point.y > rect.height) continue;
      items.push({ key: creature.slotKey, x: point.x, y: point.y, ratio });
    }
    this.creatureHealthBar.update(items);
  },

  hurtPlayer(amount, crit = false, fromBehind = false, damageType = null, from = null) {
    if (!this.loaded || this.paused || this.dying || this.runeTrip) return 0;
    const dealt = this.playerStats.hurt(amount, damageType);
    if (!dealt) return 0;
    if (this.playerStats.lastHit && this.playerStats.lastHit.armor > 0) this.wardStruck(from);
    this.playerSystem.stopDrinking();
    this.interruptMedicine('přikládání přerušil zásah');
    this.interruptScroll('čtení přerušil zásah');
    this.interruptRune('soustředění přerušil zásah');
    if (this.endFishing()) this.log.add('Rybaření přerušil zásah', 'warn');
    if (this.endLockpick()) this.log.add('Páčení přerušil zásah', 'warn');
    if (this.craftJob) this.stopCrafting(true);
    this.audioSystem.play(crit ? 'hurtCrit' : 'hurt');
    if (this.playerStats.health > 0) this.audioSystem.play('playerHurt');
    if (this.options.cameraShake && crit) this.cameraSystem.shake(0.28, 0.32);
    if (this.options.damageFlash) this.vitalsBar.flash();
    if (this.playerStats.health <= 0) this.onPlayerDeath(fromBehind);
    else {
      this.playerSystem.flinch(crit);
      this.remarkHurt();
    }
    return dealt;
  },

  attackFacingDot(creature) {
    const root = this.playerSystem.root;
    if (!root || !creature) return 0;
    const dx = creature.x - root.position.x;
    const dz = creature.z - root.position.z;
    const distance = Math.hypot(dx, dz);
    if (!Number.isFinite(distance) || distance < 0.001) return 0;
    const facing = this.playerSystem.facing;
    return (dx * Math.sin(facing) + dz * Math.cos(facing)) / distance;
  },

  showIceGrave(creature, at, erupt) {
    const { grave } = creature.type;
    const groundAt = this.markGround(at.level, at.y);
    const elapsed = (dt) => this.simSystem.halted ? 0 : dt * this.simSystem.speed;
    if (erupt) {
      const burst = createIceBurst(this.s, at, at.y + 0.3, grave);
      this.castFades.push({ ...burst, update: (dt) => burst.update(elapsed(dt)) }, createFrost(this.s, at, groundAt));
      return;
    }
    const circle = createSpellCircle(this.s, at, groundAt, getSpell('ice_arrow').ink.color, grave.radius);
    this.castFades.push({
      update: (dt) => circle.update(elapsed(dt), 1 - creature.timer / grave.windup),
      done: () => creature.mode !== 'windup' || creature.attackKind !== 'grave' || creature.graveTarget !== at
        || !this.creatureAlive(creature) || this.playerSystem.level !== at.level,
      dispose: circle.dispose,
    });
  },

  onCreatureBite(creature, damage, crit, damageType, graze = false, { poison = null, bleed = null, chill = null, freeze = 0 } = {}) {
    if (!this.loaded || this.paused || this.dying) return;
    if (!this.creatureAlive(this.combatFocus)) this.focusCreature(creature);
    if (this.playerStats.immunity > 0) {
      this.onCreatureBiteMiss(creature);
      return;
    }
    const who = freeze ? creature.type.grave.label : creature?.type?.label || 'Útok';
    const critText = crit ? ' kriticky' : graze ? ' (škrábnutí)' : '';
    const facingDot = this.attackFacingDot(creature);
    if (!freeze && facingDot >= SHIELD_BLOCK_DOT && damage > 0 && this.playerSystem.tryShieldBlock()) {
      this.audioSystem.play('shieldBlock');
      this.log.combat(`${who} — zásah zablokován štítem`, 'info');
      this.showFloatingTextOverPlayer('BLOK', 'block');
      return;
    }
    const dealt = this.hurtPlayer(damage, crit, facingDot < BACK_HIT_DOT, damageType, creature);
    if (!dealt) return;
    this.remarkBitten();
    const blocked = Math.round(damage) - dealt;
    const scale = qualityMultiplier(crit ? 'crit' : graze ? 'graze' : 'normal');
    const detail = { ...this.playerStats.lastHit, base: damage / scale, scale };
    this.log.combat(`${who} — ${Math.round(dealt)} poškození${critText}${this.absorbedText(blocked)}`, 'hurt', this.damageDetailText(detail));
    this.showFloatingOverPlayer(dealt, crit, blocked, graze);
    if (poison) {
      const remaining = this.playerStats.ailmentState('poison')?.left || 0;
      const dose = Math.min(poison.damage, PLAYER_BASE.maxPoisonDamage - remaining);
      if (dose > 0) this.poisonPlayer({ ...poison, damage: dose });
    }
    if (bleed) this.bleedPlayer(dealt * bleed.share * bleed.seconds, bleed.seconds);
    if (chill) this.chillPlayer(chill, damageType);
    if (freeze && this.playerStats.health > 0) {
      this.playerStats.frozen = { left: freeze, total: freeze };
      this.playerSystem.dodgeDistance = 0;
      this.showFloatingTextOverPlayer('Přimrazení', [damageType, 'tick']);
      this.updateTimedEffects();
    }
  },

  onCreatureBiteMiss(creature) {
    if (!this.creatureAlive(this.combatFocus)) this.focusCreature(creature);
    const who = creature && creature.type ? creature.type.label : 'Útok';
    this.audioSystem.play('miss');
    this.log.combat(`${who} — uhnul jsi`, 'info');
    this.showFloatingTextOverPlayer('Uhnul', 'miss');
  },

  showFloatingTextOverPlayer(text, kind) {
    const root = this.playerSystem.root;
    if (!root) return;
    this.spawnFloatingText(text, root.position.x, root.position.y + PLAYER_FLOAT_HEIGHT, root.position.z, kind);
  },

  onPlayerDeath(fromBehind) {
    if (this.dying) return;
    this.dying = true;
    this.deathShown = false;
    this.audioSystem.play('playerDeath');
    this.audioSystem.hushMusic(true);
    this.deathTimer = this.playerSystem.die(Boolean(fromBehind));
    this.playerSystem.releaseKeys();
    this.stopCrafting();
    this.closeOpenWindows();
    this.hoverHint.hide();
    this.simSystem.setHalted(true);
  },

  updateDeath(dt) {
    if (!this.dying || this.deathShown) return;
    this.deathTimer -= dt;
    if (this.deathTimer > 0) return;
    this.deathShown = true;
    this.log.combat('Zemřel jsi', 'warn');
    this.audioSystem.play('deathSting');
    this.deathScreen.show(this.hasAnySave());
  },
};
