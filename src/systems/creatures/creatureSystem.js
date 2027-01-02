// Tvorové ve světě — načte model, rozhoduje v pevném tiku a plynule ho hýbe; umí kousat i střílet
// šipky na dálku. Nedrží žádný jiný systém; výšku terénu, průchodnost, zdi staveb a hráče dostane od scény.
// Postavy (`npc` u druhu) chodí a sedají stejně, ale mají vlastní seznam: boj o nich neví a dá se s nimi mluvit.
import { loadContainer } from '../../utils/assetLoader.js';
import { dropPointCopy, measurePosed } from '../../utils/pointCopy.js';
import { guardedNest } from '../../utils/nestGuard.js';
import '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Materials/PBR/pbrMaterial';
import '@babylonjs/core/Materials/Textures/texture';
import '@babylonjs/core/Rendering/outlineRenderer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { createCreatureMarker, setMarkerIcon } from '../../utils/creatureMarker.js';
import { rollQuality, qualityMultiplier, GRAZE_MULTIPLIER } from '../../utils/combatRoll.js';
import { angleGap } from '../../utils/angles.js';
import {
  getCreatureType,
  getCreatureTier,
  creatureLength,
  creatureBounds,
  creatureStat,
  creaturePoison,
  creatureScale,
  tierTint,
  PACK_CALL_RANGE,
  rollLoot,
} from '../../data/catalogs/creatures/index.js';
import { creatureTypeOf, neverReturns, questFoeOf } from '../../data/catalogs/questFoes.js';
import { getSpell } from '../../data/catalogs/spells.js';
import { cellToWorldCoords, worldToCell, CELL_SIZE } from '../../utils/gridMath.js';
import { DOOR_FRAME_DEPTH } from '../../data/maps/areaShape.js';
import { warnMissingWiring } from '../../utils/missingWiring.js';
import { createDart, createBolt } from '../../effects/dartShot.js';
import { createFireBolt } from '../../effects/fireBolt.js';
import { createPoisonSpit } from '../../effects/poisonSpit.js';
import { createArcaneWard } from '../../effects/arcaneWard.js';
import SwingTrail from '../../effects/swingTrail.js';
import { cellPathSteps, finishSearch, NEIGHBOURS_8 } from '../../utils/gridPath.js';
import { OUTLINE_GOLD, OUTLINE_CALM, OUTLINE_PULSE, OUTLINE_PULSE_SPEED, OUTLINE_FADE_SPEED, PICKUP_REACH } from '../../utils/outlineStyle.js';
import { FOOT_PLANT_RATIO, footTrack, trackFoot, releaseFoot } from '../../utils/footContact.js';
import creatureRush from './creatureRush.js';
import creatureHunt from './creatureHunt.js';
import creaturePathCache, { EDGE_BY_BUILDING, EDGE_OPEN, PATH_JOB_EXPIRY } from './creaturePathCache.js';

const TURN_SPEED = 7;
const PICK_GROUND_SLACK = 0.3;
const HURRY_ARRIVE = 2;
const POST_ARRIVE = 0.08;
const CORPSE_FIGHT_REACH = 3;
const NPC_PICK_SIZE = 1.1;
const NPC_PICK_ABOVE_HIPS = 0.2;
const EMERGE_TURN_SPEED = 18;
const TURN_STEP_GAP = 0.12;
const RENDER_SMOOTHING = 0.001;
const FOOT_BODY_MIN = 0.05;
const FOOT_HIDDEN_MODES = ['buried', 'emerging', 'burying'];
const SPOT_STEP = 0.5;
const SPOT_REACH = 12;
const PATH_SAMPLE = 0.3;
const CHASE_STUCK_SECONDS = 1.2;
const HOME_PATIENCE = 12;
const ATTACK_HEIGHT = 1;
const LUNGE_SECONDS = 0.15;
const SIGHT_HOLD = 0.2;
const CHASE_MEMORY = 1.5;
const CHASE_RANGE = 1.8;
const SEARCH_PATIENCE = 8;
const SEARCH_SHARE = 0.5;
const ARRIVE = 0.12;
const PATH_REPLAN = 0.8;
const PATH_RETRY = 0.15;
const NO_PATH_REST = 2;
const CALM_NO_PATH_REST = 6;
const PATH_REACH = 0.35;
const DOOR_REACH = 0.08;
const DOOR_LINEUP = DOOR_FRAME_DEPTH + 0.25;
const PATH_NODE_LIMIT = 700;
const PATH_ATTEMPTS = 5;
const LOCAL_STEP = CELL_SIZE / 4;
const LOCAL_LIMIT = 48;
const DETOUR_REACH = CELL_SIZE * 5;
const DETOUR_LIMIT = 300;
const DOORWAY_STEP = LOCAL_STEP / 2;
const DOORWAY_LIMIT = 700;
const DETOUR_REPLAN = 4;
const PATH_STALL = 0.35;
const PATH_MARGIN = 16;
const ROUTE_CHECK_SECONDS = 0.5;
const ROUTE_AGGRO_SHARE = 2.5;
const ROUTE_GOAL_RINGS = 1;
const PATH_GOAL_RINGS = 6;
const PATH_LOOKAHEAD = 16;
const SMOOTH_SPAN = 8;
const CELL_KEY_OFFSET = 4096;
const CELL_KEY_SPAN = 8192;
const STUCK_ESCAPE_SECONDS = 0.8;
const ROAM_STUCK_SECONDS = 0.6;
const ROAM_PROBE = 0.4;
const CREATURE_BODY = { radius: 0.22, margin: 0.08 };
const SPACING_SHARE = 0.3;
const APART_SPEED = 6;
const BITE_AIM_LOCK = 0.2;
const BITE_WARN = 0.35;
const PLAYER_APART_REACH = 0.7;
const PLAYER_APART_SPEED = 2.5;
const HIDDEN_MODES = ['buried', 'burying', 'emerging', 'dead'];
const BUILDING_WALL_CLEAR = CREATURE_BODY.radius + CREATURE_BODY.margin;
const BUILDING_WALL_HIT = 0.02;
const WALL_CHECK_STEP = 0.2;
const LAYER_SPLIT = 1;
const GIVE_UP_SECONDS = 3;
const WALLED_GIVE_UP_SECONDS = 12;
const RISE_RATE = 2.2;
const FALL_RATE = 6;
const SLOPE_MAX = 0.6;
const SLOPE_FOLLOW = 8;
const SLIDE_ANGLES = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, Math.PI / 2, -Math.PI / 2];
const OUTLINE_WIDTH = 0.038;
const OUTLINE_COMBAT_SPEED = 8;
const OUTLINE_COMBAT_SCALE = 1.35;
const COMBAT_MARK_SECONDS = 1;
const ALERT_SECONDS = [5, 6];
const ALERT_CALL_SHARE = 0.5;
const PACK_ANGER_SECONDS = 8;
const PACK_ANSWER_MODES = ['idle', 'roam', 'confused', 'buried', 'sleep', 'ward'];
const PACK_GATHER_REACH = 1.2;
const PACK_RALLY_SECONDS = 10;
const PACK_WAIT_SECONDS = 3;
const MARK_HEIGHT = 0.22;
const OUTLINE_SENSED_SCALE = 1.15;
const MARK_BOB = 0.02;
const MARK_ABOVE_BAR = 0.58;
const MARK_PULSE = 0.06;
const MARK_SPEED = 3;
const HIT_FLASH_SECONDS = 0.12;
const HIT_COLOR = new Color3(1, 0.95, 0.85);
const CRIT_COLOR = new Color3(1, 0.68, 0.18);
const COMBAT_COLOR = new Color3(0.92, 0.16, 0.12);
const RUSH_MODES = ['rushWindup', 'rush', 'rushBrake'];
const ATTACK_MODES = ['chase', 'windup', 'recover', 'flinch', 'stunned', 'knocked', 'flip', ...RUSH_MODES];
const STUN_IMMUNE_MODES = ['flip', 'emerging', 'burying'];
const STUN_PAUSE_SECONDS = 4;
const HOSTILE_MODES = ['alert', ...ATTACK_MODES];
const THINK_SLICE_MS = 1.5;
const UNSEEN_PLACE_SECONDS = 0.2;
const FIGHT_MODES = ['windup', 'recover', ...RUSH_MODES];
const RESPAWN_CLEAR = 1.5;
const CORPSE_LIFETIME = 200;
const CORPSE_FALL = 0.5;
const CORPSE_SINK = 2.4;
const CORPSE_LOOT_SINK_DELAY = 1.4;
const CORPSE_TILT = Math.PI / 2;
const CORPSE_GROUND_MARGIN = 0.02;
const CORPSE_GROUND_SAMPLE = 0.35;
const OUTLINE_MEASURE_FRAMES = 3;
const SHOT_AIM_HEIGHT = 1.1;
const TRAIL_SPEED = { from: 2.5, full: 6 };
const SHOT_FROM_SHARE = 0.85;
const SHOT_STEPS = 4;
const SHOT_PLAYER_HEIGHT = 1.75;
const SHOT_STUCK_SECONDS = 5;
const SHOT_GRAVITY = 1.2;
const SHOT_MARK_STEP = 1 / 60;
const HOLD_MARGIN = 0.5;
const SHOT_GROUND_REACH = 0.5;
const PROJECTILES = { dart: createDart, bolt: createBolt, fireBolt: createFireBolt, spit: createPoisonSpit };
const SHOT_RENDER_AHEAD = 0.12;
const RETREAT_TURNS = [0, 0.6, -0.6, 1.2, -1.2];
const RETREAT_STEP = 2;
const CORNERED_SECONDS = 0.5;
const CORNERED_HOLD = 3;
const RETREAT_MARGIN = 1.5;
const KNOCK_PUSH_SECONDS = 0.35;
const LEASH_HOME = 1.5;
const LEASH_REGEN_SHARE = 0.2;
const SLEEP_HOME = 1.5;
const SLEEP_MARK_SHARE = 0.4;
const SLEEP_MARK_RISE = 0.12;
const SLEEP_MARK_SPEED = 0.6;
const SLEEP_MARK_ABOVE_HEAD = 0.25;
const SLEEP_MARK_ALPHA = 0.99;

function bedHeight(spot, standY) {
  return Number.isFinite(spot.y) && Number.isFinite(standY) ? spot.y + spot.top - standY : spot.top;
}
const SLEEP_MARK_SCALE = new Vector3();
const SLEEP_MARK_TURN = new Quaternion();
const SLEEP_MARK_AT = new Vector3();
const SPOT_ARRIVE = 0.3;
const VIA_ARRIVE = 0.4;
const VIA_FROM = 10;
const LIE_ARRIVE = 0.8;
const SPOT_BODY = 0.3;
const SIT_BODY = 0.18;
const TALK_RESUME = [3, 6];
const SEATED_TALK_ANGLE = Math.PI / 4;
const COUNTER_LEAN_ANGLE = Math.PI / 6;
const SPOT_MODES = ['idle', 'roam', 'sleep'];
const NOISE_WAKE_RANGE = 12;
const BAD_SPOT_SECONDS = 120;
const CHORE_TURNS = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI];
const CHORE_REST = [2, 5];
const CHORE_FALLBACK = 2;

function slotKeyOf(kind, tierKey, cx, cz, level = 0) {
  return level ? `${kind}|${tierKey}|${cx}|${cz}|${level}` : `${kind}|${tierKey}|${cx}|${cz}`;
}

function turnToward(current, target, maxDelta) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

function outlineUnit(mesh) {
  const positions = mesh.getVerticesData ? mesh.getVerticesData('position') : null;
  if (!positions || positions.length < 6) return 1;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < positions.length; index += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      const value = positions[index + axis];
      if (value < min[axis]) min[axis] = value;
      if (value > max[axis]) max[axis] = value;
    }
  }
  const raw = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  mesh.computeWorldMatrix(true);
  const before = mesh.getBoundingInfo();
  const keptMin = before.minimum.clone();
  const keptMax = before.maximum.clone();
  measurePosed(mesh);
  const box = mesh.getBoundingInfo().boundingBox;
  const world = Vector3.Distance(box.vectorsWorld[0], box.vectorsWorld[1]);
  mesh.getBoundingInfo().reConstruct(keptMin, keptMax, mesh.getWorldMatrix());
  return raw > 0 && world > 0.001 ? raw / world : null;
}

function postFacingOf(entry) {
  return entry.guard && Number.isFinite(entry.facing) ? entry.facing : null;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

export default class CreatureSystem {

  constructor(scene) {
    this.s = scene;
    this.hitFlashes = new Map();
    this.creatures = [];
    this.npcs = [];
    this.hoveredNpc = null;
    this.corpses = [];
    this.meshes = new Set();
    this.pickOwner = new Map();
    this.slots = new Map();
    this.containers = new Map();
    this.tierMaterials = new Map();
    this.groundHeightAt = null;
    this.groundDistanceAt = null;
    this.walkableAt = null;
    this.wallGapAt = null;
    this.planningDoors = false;
    this.nearBuildingAt = null;
    this.insideBuildingAt = null;
    this.buildingExitAt = null;
    this.buildingEntryAt = null;
    this.bodyFree = null;
    this.terrainFree = null;
    this.objectInWay = null;
    this.objectsVersion = null;
    this.pathCellsVersion = 0;
    this.playerRadius = 0;
    this.doorsBetween = null;
    this.pathCells = new Map();
    this.pathScan = null;
    this.pathJobs = new WeakMap();
    this.pathQueue = new Set();
    this.thinkQueue = [];
    this.thinkSeconds = 0;
    this.playerAt = null;
    this.playerHead = null;
    this.dayTimeAt = null;
    this.onLightSource = null;
    this.defenseAt = null;
    this.onFootPlant = null;
    this.onDig = null;
    this.onImpact = null;
    this.onBite = null;
    this.onGrave = null;
    this.onBiteMiss = null;
    this.onSound = null;
    this.sinceTick = null;
    this.fireChores = null;
    this.questDone = null;
    this.npcErrand = null;
    this.campWork = null;
    this.onNpcStrike = null;
    this.onPreyGone = null;
    this.onNpcWounded = null;
    this.onFireChore = null;
    this.onMeshReady = null;
    this.onMeshGone = null;
    this.onRosterChange = null;
    this.pendingState = null;
    this.hovered = null;
    this.selected = null;
    this.hoveredCorpse = null;
    this.cues = [];
    this.hoverTime = 0;
    this.outlinesShown = true;
    this.barsShown = false;
    this.now = 0;
    this.daySeconds = 0;
    this.nests = [];
    this.nestsVersion = 0;
    this.shots = [];
    this.wardFades = [];
    this.campSpots = null;
    this.noises = [];
  }

  setNests(nests) {
    this.nests = Array.isArray(nests) ? nests : [];
    this.nestsVersion += 1;
  }

  guardOf(creature) {
    if (creature.guardVersion === this.nestsVersion) return creature.guardNest;
    creature.guardNest = guardedNest(this.nests, creature.kind, creature.homeX, creature.homeZ);
    creature.guardVersion = this.nestsVersion;
    return creature.guardNest;
  }

  provoked(creature, player) {
    return Boolean(player) && this.now < (creature.provokedUntil || 0);
  }

  provoke(cx, cz) {
    let count = 0;
    for (const creature of this.creatures) {
      if (!creature || creature.dead || creature.buried) continue;
      const nest = this.guardOf(creature);
      if (!nest || nest.cx !== cx || nest.cz !== cz) continue;
      creature.provokedUntil = this.now + nest.provokeSeconds;
      if (!ATTACK_MODES.includes(creature.mode)) this.beginCharge(creature);
      count += 1;
    }
    return count;
  }

  configure(daySeconds) {
    this.daySeconds = Number.isFinite(daySeconds) && daySeconds > 0 ? daySeconds : 0;
  }

  async create(layout) {
    const saved = this.stateByKey(this.pendingState);
    this.pendingState = null;
    const wanted = new Map();
    for (const entry of this.entriesFor(layout)) {
      const type = creatureTypeOf(entry);
      const tierKey = entry.tier && type.tiers[entry.tier] ? entry.tier : type.defaultTier;
      wanted.set(slotKeyOf(entry.kind, tierKey, entry.cx, entry.cz, entry.level || 0), { entry, type, tierKey });
    }
    for (const slot of [...this.slots.values()]) {
      if (!wanted.has(slot.key)) this.dropSlot(slot);
    }
    let built = 0;
    for (const [key, want] of wanted) {
      built += 1;
      if (this.onCreateProgress) await this.onCreateProgress(built, wanted.size);
      const slot = this.slots.get(key);
      if (slot && slot.entry.quest !== want.entry.quest) {
        const state = this.slotState(slot);
        this.dropSlot(slot);
        await this.fillSlot(key, want, new Map([[key, state]]));
        continue;
      }
      if (slot) {
        slot.entry = { ...want.entry, tier: want.tierKey };
        if (slot.creature) {
          slot.creature.pack = Boolean(want.entry.pack);
          slot.creature.guard = Boolean(want.entry.guard);
          slot.creature.postFacing = postFacingOf(want.entry);
        }
        continue;
      }
      await this.fillSlot(key, want, saved);
    }
    return this.creatures;
  }

  clearAll() {
    this.hitFlashes.clear();
    for (const corpse of [...this.corpses]) this.disposeCorpse(corpse);
    for (const shot of this.shots) this.dropShot(shot);
    this.shots = [];
    for (const fade of this.wardFades) fade.dispose();
    this.wardFades = [];
    this.noises = [];
    for (const slot of this.slots.values()) {
      if (slot.creature) this.despawn(slot.creature);
    }
    this.slots.clear();
    this.creatures = [];
    this.npcs = [];
    this.hoveredNpc = null;
    this.hovered = null;
    this.selected = null;
    this.hoveredCorpse = null;
    this.cues = [];
    if (this.onRosterChange) this.onRosterChange();
  }

  dropSlot(slot) {
    for (const corpse of [...this.corpses]) {
      if (corpse.creature && corpse.creature.slotKey === slot.key) this.disposeCorpse(corpse);
    }
    if (slot.creature) this.despawn(slot.creature);
    this.slots.delete(slot.key);
    if (this.onRosterChange) this.onRosterChange();
  }

  async fillSlot(key, want, saved) {
    const { entry, type, tierKey } = want;
    const tier = getCreatureTier(type, tierKey);
    const slot = {
      key,
      kind: entry.kind,
      tierKey,
      type,
      tier,
      entry: { ...entry, tier: tierKey },
      creature: null,
      deadAt: null,
    };
    this.slots.set(key, slot);
    const record = saved ? saved.get(key) : null;
    if (record) {
      slot.deadAt = record.alive === false
        ? (Number.isFinite(record.deadAt) ? record.deadAt : 0)
        : null;
    }
    const container = await this.containerFor(type.model);
    for (const url of Object.values(type.held || {})) await this.containerFor(url);
    if (Number.isFinite(slot.deadAt) || !container) return;
    const held = this.heldFor(type);
    const creature = this.spawn(type, tierKey, tier, slot.entry, container, held);
    if (!creature) return;
    creature.slotKey = key;
    slot.creature = creature;
    this.rosterOf(type).push(creature);
    if (record) this.applyLive(creature, record);
  }

  entriesFor(layout) {
    const list = layout && Array.isArray(layout.creatures) ? layout.creatures : [];
    return list.filter((entry) => entry
      && getCreatureType(entry.kind)
      && Number.isFinite(entry.cx)
      && Number.isFinite(entry.cz));
  }

  stateByKey(data) {
    const map = new Map();
    const list = data && Array.isArray(data.list) ? data.list : [];
    for (const saved of list) {
      const key = this.savedKey(saved);
      if (key) map.set(key, saved);
    }
    return map;
  }

  savedKey(saved) {
    if (!saved || !Number.isFinite(saved.cx) || !Number.isFinite(saved.cz)) return null;
    const type = getCreatureType(saved.kind);
    if (!type) return null;
    const tierKey = saved.tier && type.tiers[saved.tier] ? saved.tier : type.defaultTier;
    return slotKeyOf(saved.kind, tierKey, saved.cx, saved.cz, saved.slotLevel || 0);
  }

  heldFor(type) {
    const held = {};
    for (const [name, url] of Object.entries(type.held || {})) {
      const container = this.containers.get(url);
      if (container) held[name] = container;
    }
    return held;
  }

  async containerFor(url) {
    if (this.containers.has(url)) return this.containers.get(url);
    let container = null;
    try {
      container = await loadContainer(this.s, url);
    } catch (error) {
      console.error(`[creature] Model se nenačetl: ${url} — ${error && error.message ? error.message : error}`);
      container = null;
    }
    this.containers.set(url, container);
    return container;
  }

  spawn(type, tierKey, tier, entry, container, held = {}) {
    const instance = container.instantiateModelsToScene((name) => name, false);
    const children = [];
    for (const node of instance.rootNodes) {
      if (node.getChildMeshes) children.push(...node.getChildMeshes());
    }
    const solid = children.filter((mesh) => mesh.getTotalVertices && mesh.getTotalVertices() > 0);
    const root = solid.length
      ? instance.rootNodes.find((node) => node.getChildMeshes().length) || instance.rootNodes[0]
      : null;
    if (!root) {
      instance.dispose();
      return null;
    }

    const bounds = creatureBounds(type, root);
    const centerX = (bounds.min.x + bounds.max.x) / 2;
    const centerZ = (bounds.min.z + bounds.max.z) / 2;
    const spanZ = Math.max(0.001, bounds.max.z - bounds.min.z);
    const scale = (creatureLength(type) / spanZ) * creatureScale(type, tier);
    const holder = new TransformNode(`creature_${type.label}_${this.creatures.length}`, this.s);
    root.parent = holder;
    root.scaling.set(scale, scale, scale);
    const groundOffset = Number.isFinite(type.groundOffset) ? type.groundOffset : 0;
    root.position.set(-centerX * scale, -(bounds.min.y + groundOffset) * scale, -centerZ * scale);

    const tint = tierTint(tier);
    const tinted = new Map();
    for (const mesh of solid) {
      mesh.isPickable = true;
      mesh.receiveShadows = true;
      dropPointCopy(mesh);
      const original = mesh.material;
      if (original && (type.outlineSkip || []).includes(original.name)) mesh.metadata = { ...(mesh.metadata || {}), noOutline: true };
      if (original && !tinted.has(original)) tinted.set(original, this.tintMaterial(original, tint));
      const clone = original ? tinted.get(original) : null;
      if (clone) mesh.material = clone;
      this.meshes.add(mesh);
      if (this.onMeshReady) this.onMeshReady(mesh);
    }

    const heldNodes = {};
    const heldMeshes = [];
    for (const [name, heldContainer] of Object.entries(held)) {
      const copy = heldContainer.instantiateModelsToScene((part) => part, false);
      const node = copy.rootNodes[0];
      if (!node) continue;
      node.parent = holder;
      heldNodes[name] = node;
      for (const mesh of node.getChildMeshes()) {
        if (!mesh.getTotalVertices || mesh.getTotalVertices() === 0) continue;
        mesh.isPickable = false;
        mesh.receiveShadows = true;
        dropPointCopy(mesh);
        heldMeshes.push(mesh);
        this.meshes.add(mesh);
        if (this.onMeshReady) this.onMeshReady(mesh);
      }
    }

    const skeleton = instance.skeletons && instance.skeletons[0] ? instance.skeletons[0] : null;
    let rig = null;
    if (type.rig) {
      try {
        rig = type.rig.build(solid[0], skeleton, instance.animationGroups, heldNodes);
      } catch (error) {
        console.warn(`[creature] Procedurální rig selhal pro ${type.label}: ${error && error.message ? error.message : error}`);
      }
    }

    const marker = createCreatureMarker(this.s);
    marker.parent = holder;
    const bodyHeight = (bounds.max.y - bounds.min.y) * scale;
    const markHeight = bodyHeight + MARK_HEIGHT;
    marker.position.set(0, markHeight, 0);
    this.meshes.add(marker);

    const pickSize = Math.max(type.npc ? NPC_PICK_SIZE : 0.9, Math.min(2.4, creatureLength(type) * 1.4));
    const pickProxy = MeshBuilder.CreateSphere(`creaturePick_${type.label}_${this.creatures.length}`, {
      diameter: pickSize,
      segments: 8,
    }, this.s);
    pickProxy.isPickable = true;
    pickProxy.isVisible = true;
    pickProxy.visibility = 0;
    pickProxy.receiveShadows = false;
    pickProxy.metadata = { pickProxy: true };

    const world = Number.isFinite(entry.cx) && Number.isFinite(entry.cz)
      ? cellToWorldCoords(entry.cx, entry.cz)
      : { x: Number(entry.x) || 0, z: Number(entry.z) || 0 };
    const spawnLevel = Number.isFinite(entry.level) ? entry.level : 0;
    const spot = this.nearestSpot(world.x, world.z, spawnLevel, Boolean(type.npc));
    const facing = postFacingOf(entry) ?? Math.random() * Math.PI * 2;

    const boneSummary = type.rig ? type.rig.summary(rig) : 'bez kostry';
    console.info(`[creature] ${type.label} (${tier.label}) na ${spot.x.toFixed(1)}, ${spot.z.toFixed(1)} — ${boneSummary}`);
    const creature = {
      kind: entry.kind,
      quest: questFoeOf(entry) ? entry.quest : null,
      pack: Boolean(entry.pack),
      packCalled: false,
      guard: Boolean(entry.guard),
      postFacing: postFacingOf(entry),
      postX: spot.x,
      postZ: spot.z,
      originX: spot.x,
      originZ: spot.z,
      spot: null,
      seated: false,
      restFacing: null,
      disturbed: 0,
      level: spawnLevel,
      homeLevel: spawnLevel,
      type,
      tierKey,
      tier,
      holder,
      root,
      instance,
      bodyMeshes: solid,
      meshes: [...solid, ...heldMeshes, ...(rig && type.rig.meshes ? type.rig.meshes(rig) : [])],
      rig,
      marker,
      markHeight,
      bodyHeight,
      bodyLength: creatureLength(type) * creatureScale(type, tier),
      renderPitch: 0,
      pickProxy,
      pickHeight: Math.max(0.35, bodyHeight * 0.5),
      markTimer: 0,
      markerIcon: null,
      markerAge: 0,
      engaged: false,
      outlineLevel: 0,
      x: spot.x,
      z: spot.z,
      facing,
      renderX: spot.x,
      renderZ: spot.z,
      renderY: null,
      renderFacing: facing,
      homeX: spot.x,
      homeZ: spot.z,
      targetX: spot.x,
      targetZ: spot.z,
      mode: type.buried ? 'buried' : 'idle',
      buried: Boolean(type.buried),
      emergeProgress: type.buried ? 0 : 1,
      emergeSeconds: Number.isFinite(type.emergeSeconds) ? type.emergeSeconds : 1,
      buriedDepth: Number.isFinite(type.buriedDepth) ? type.buriedDepth : 0.85,
      timer: randomBetween(type.idleSeconds[0], type.idleSeconds[1]),
      cooldown: 0,
      pace: 1,
      walking: false,
      blockedTime: 0,
      footTracks: null,
      footRoot: null,
      path: null,
      pathIndex: 0,
      pathClock: 0,
      pathLost: null,
      poseX: spot.x,
      poseZ: spot.z,
      giveUpUntil: 0,
      health: tier.health,
      hitPulse: false,
      flinchCooldown: 0,
      stunCooldown: 0,
      knockCooldown: 0,
      attackKind: null,
      graveAt: 0,
      graveTarget: null,
      corneredUntil: 0,
      retreatStuck: 0,
      knockLeft: 0,
      knockDir: 0,
      wardUntil: null,
      wardAt: 0,
      wardCast: false,
      wardHit: false,
      wardShown: false,
      wardEffect: null,
    };
    this.placeHolder(creature);
    this.pickOwner.set(pickProxy, creature);
    this.placePickProxy(creature);
    return creature;
  }

  placeHolder(creature, bob = 0, seconds = 0) {
    if (!creature || !creature.holder) return;
    const ground = this.groundAt(creature.renderX, creature.renderZ, creature.level, creature.y);
    const fall = Number.isFinite(creature.renderY) ? creature.renderY : ground;
    const rate = seconds > 0 ? (ground > fall ? RISE_RATE : FALL_RATE) * seconds : Infinity;
    creature.renderY = rate === Infinity ? ground : fall + Math.max(-rate, Math.min(rate, ground - fall));
    const bury = creature.buried
      ? (1 - Math.max(0, Math.min(1, creature.emergeProgress))) * creature.buriedDepth
      : 0;
    const jump = creature.mode === 'emerging' && creature.type.emergeJump
      ? Math.sin(Math.max(0, Math.min(1, creature.emergeProgress)) * Math.PI) * creature.type.emergeJump
      : 0;
    creature.holder.position.set(creature.renderX, creature.renderY + bob - bury + jump, creature.renderZ);
    creature.holder.rotation.y = creature.renderFacing + (creature.type.yawOffset || 0);
    const tilt = Number.isFinite(creature.type.slopeTilt) ? creature.type.slopeTilt : 1;
    if (tilt) this.tiltToSlope(creature, tilt, seconds);
    this.placePickProxy(creature);
  }

  tiltToSlope(creature, tilt, seconds) {
    const half = creature.bodyLength / 2;
    const dx = Math.sin(creature.renderFacing) * half;
    const dz = Math.cos(creature.renderFacing) * half;
    const front = this.groundAt(creature.renderX + dx, creature.renderZ + dz, creature.level, creature.y);
    const back = this.groundAt(creature.renderX - dx, creature.renderZ - dz, creature.level, creature.y);
    const goal = Math.max(-SLOPE_MAX, Math.min(SLOPE_MAX, Math.atan2(front - back, half * 2) * tilt));
    const follow = seconds > 0 ? Math.min(1, SLOPE_FOLLOW * seconds) : 1;
    creature.renderPitch += (goal - creature.renderPitch) * follow;
    const nose = Math.cos(creature.type.yawOffset || 0) < 0 ? 1 : -1;
    creature.holder.rotation.x = nose * creature.renderPitch;
  }

  placePickProxy(creature) {
    const proxy = creature && creature.pickProxy;
    if (!proxy || proxy.isDisposed()) return;
    const holder = creature.holder;
    const baseY = holder && !holder.isDisposed() ? holder.position.y : this.groundAt(creature.renderX, creature.renderZ, creature.level, creature.y);
    const hips = creature.type.npc && creature.rig ? creature.rig.hips : null;
    if (hips && !hips.isDisposed()) {
      const at = hips.getAbsolutePosition();
      proxy.position.set(at.x, at.y + NPC_PICK_ABOVE_HIPS, at.z);
      return;
    }
    proxy.position.set(creature.renderX, baseY + creature.pickHeight, creature.renderZ);
  }

  tintMaterial(material, tint) {
    if (!material || !material.clone) return null;
    let byTint = this.tierMaterials.get(material);
    if (!byTint) {
      byTint = new Map();
      this.tierMaterials.set(material, byTint);
    }
    const key = `${tint.r},${tint.g},${tint.b}`;
    if (byTint.has(key)) return byTint.get(key);
    const clone = material.clone(`${material.name}_tier`);
    if (clone.albedoColor !== undefined) clone.albedoColor = new Color3(tint.r, tint.g, tint.b);
    else if (clone.diffuseColor !== undefined) clone.diffuseColor = new Color3(tint.r, tint.g, tint.b);
    byTint.set(key, clone);
    return clone;
  }

  canStand(x, z, level = 0) {
    if (!this.walkableAt) return true;
    return this.walkableAt(x, z, level);
  }

  groundAt(x, z, level = 0, fromY = null) {
    if (!this.groundHeightAt) {
      warnMissingWiring('tvorové: výška země');
      return 0;
    }
    const height = this.groundHeightAt(x, z, level, fromY);
    return Number.isFinite(height) ? height : 0;
  }

  stepLimit() {
    const limit = Number(this.walkStepLimit);
    return Number.isFinite(limit) && limit > 0 ? limit : Infinity;
  }

  footY(creature) {
    return Number.isFinite(creature.y) ? creature.y : this.groundAt(creature.x, creature.z, creature.level || 0);
  }

  layerOf(x, z, level, y) {
    return y - this.groundAt(x, z, level) > LAYER_SPLIT ? 1 : 0;
  }

  heightGap(creature, player) {
    if (!player || !Number.isFinite(player.y)) return 0;
    return Math.abs(player.y - this.footY(creature));
  }

  inBiteRange(creature, player) {
    if (!player || !creature.type.biteRange) return false;
    const gap = Math.hypot(player.x - creature.x, player.z - creature.z);
    const reach = creature.type.ranged ? creature.type.biteRange + this.playerRadius : creature.type.biteRange;
    if (gap > reach) return false;
    if (this.crossesWall(creature.x, creature.z, player.x, player.z, creature.level || 0, this.footY(creature))) return false;
    return this.atAttackHeight(creature, player);
  }

  atAttackHeight(creature, player) {
    return this.heightGap(creature, player) <= ATTACK_HEIGHT;
  }

  canReachFloor(creature, level) {
    return Boolean(creature.type.entersCaves) || (creature.homeLevel < 0 && level < 0);
  }

  mayChangeFloor(creature, level) {
    return this.canReachFloor(creature, level) && (creature.mode === 'chase' || creature.level !== creature.homeLevel);
  }

  levelAfterStep(creature, x, z) {
    const level = Number.isFinite(creature.level) ? creature.level : 0;
    if (!this.levelAcross) return level;
    const across = this.levelAcross(creature.x, creature.z, level, x, z);
    return across !== level && this.mayChangeFloor(creature, across) ? across : level;
  }

  wallGap(x, z, level, y) {
    return this.wallGapAt ? this.wallGapAt(x, z, level, y, this.planningDoors) : Infinity;
  }

  crossesWall(fromX, fromZ, toX, toZ, level, y) {
    if (!this.wallGapAt) return false;
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / WALL_CHECK_STEP));
    for (let index = 1; index < steps; index += 1) {
      const t = index / steps;
      if (this.wallGap(fromX + (toX - fromX) * t, fromZ + (toZ - fromZ) * t, level, y) < BUILDING_WALL_HIT) return true;
    }
    return false;
  }

  lineNearBuilding(fromX, fromZ, toX, toZ) {
    if (!this.nearBuildingAt) return false;
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / CELL_SIZE));
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps;
      if (this.nearBuildingAt(fromX + (toX - fromX) * t, fromZ + (toZ - fromZ) * t)) return true;
    }
    return false;
  }

  canStep(creature, x, z, relaxed = false) {
    const level = this.levelAfterStep(creature, x, z);
    const fromY = this.footY(creature);
    const here = { x: creature.x, z: creature.z, level: creature.level || 0, feetY: fromY };
    if (this.bodyFree && !this.bodyFree(x, z, level, here, CREATURE_BODY, relaxed)) return false;
    const limit = this.stepLimit();
    return !Number.isFinite(limit) || Math.abs(this.groundAt(x, z, level, fromY) - fromY) <= limit;
  }

  walkLine(fromX, fromZ, fromY, toX, toZ, level = 0, coarse = false) {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    let y = Number.isFinite(fromY) ? fromY : this.groundAt(fromX, fromZ, level);
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-6) return y;
    const samples = Math.max(1, Math.ceil(distance / PATH_SAMPLE));
    const limit = this.stepLimit();
    const here = { x: fromX, z: fromZ, level };
    for (let index = 1; index <= samples; index += 1) {
      const t = index / samples;
      const x = fromX + dx * t;
      const z = fromZ + dz * t;
      if (!this.canStand(x, z, level)) return null;
      if (!coarse && this.terrainFree && !this.terrainFree(x, z, level, here, CREATURE_BODY)) return null;
      const next = this.groundAt(x, z, level, y);
      if (Number.isFinite(limit) && Math.abs(next - y) > limit) return null;
      if (this.wallGap(x, z, level, next) < (coarse ? BUILDING_WALL_HIT : BUILDING_WALL_CLEAR)) return null;
      here.x = x;
      here.z = z;
      y = next;
    }
    return y;
  }

  pathClear(fromX, fromZ, toX, toZ, level = 0, fromY = null) {
    return this.walkLine(fromX, fromZ, fromY, toX, toZ, level) !== null;
  }

  cellAt(x, z) {
    return { i: worldToCell(x), j: worldToCell(z) };
  }

  *standableCellNear(cell, rings, cellData) {
    for (let ring = 0; ring <= rings; ring += 1) {
      for (let di = -ring; di <= ring; di += 1) {
        for (let dj = -ring; dj <= ring; dj += 1) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== ring) continue;
          const result = cellData(cell.i + di, cell.j + dj);
          if (result.ok) return { i: cell.i + di, j: cell.j + dj, y: result.y };
          yield;
        }
      }
    }
    return null;
  }

  cellInfo(i, j, level = 0) {
    const version = this.objectsVersion ? this.objectsVersion() : 0;
    if (version !== this.pathCellsVersion) {
      this.clearPathCache();
      this.pathCellsVersion = version;
    }
    const key = ((i + CELL_KEY_OFFSET) * CELL_KEY_SPAN + (j + CELL_KEY_OFFSET)) * 64 + (level + 32);
    const cached = this.pathCells.get(key);
    if (cached) return cached;
    const x = i * CELL_SIZE;
    const z = j * CELL_SIZE;
    const ok = this.canStand(x, z, level) && !(this.objectInWay && this.objectInWay(x, z, CREATURE_BODY.radius + CREATURE_BODY.margin, level));
    const entry = { ok, y: ok ? this.groundAt(x, z, level) : 0, edges: [], prepared: false };
    this.pathCells.set(key, entry);
    return entry;
  }

  reachY(fromX, fromZ, fromY, toX, toZ, level) {
    const y = this.walkLine(fromX, fromZ, fromY, toX, toZ, level);
    return y !== null && this.lineMissesObjects(fromX, fromZ, toX, toZ, level) ? y : null;
  }

  *buildPath(creature, targetX, targetZ, targetLevel = creature.level, targetY = null) {
    const distance = targetLevel === creature.level ? Math.hypot(targetX - creature.x, targetZ - creature.z) : Infinity;
    const local = distance <= CELL_SIZE * 3;
    if (local && creature.stalled) {
      const detour = yield* this.localPath(creature, targetX, targetZ, targetY);
      if (detour) return detour;
    }
    const cells = yield* this.routeSteps(creature, targetX, targetZ, targetLevel, PATH_GOAL_RINGS, true, targetY);
    if (!cells || cells.length < 2) {
      const doorway = Boolean(creature.waypoint?.hut || this.insideBuildingAt?.(targetX, targetZ, targetLevel)
        || this.insideBuildingAt?.(creature.x, creature.z, creature.level));
      if ((doorway || creature.mode !== 'chase') && distance <= DETOUR_REACH) {
        const points = yield* this.localPath(creature, targetX, targetZ, targetY, doorway ? DOORWAY_LIMIT : DETOUR_LIMIT, doorway ? DOORWAY_STEP : LOCAL_STEP);
        return points && Object.assign(points, { detour: true });
      }
      if (local && !creature.stalled) return yield* this.localPath(creature, targetX, targetZ, targetY);
      return null;
    }
    const points = yield* this.smoothCells(cells.slice(0, PATH_LOOKAHEAD), this.stepLimit());
    const next = points[1];
    if (!next.door && this.directReach(creature, next.x, next.z, creature.level)) points.shift();
    return points;
  }

  *localPath(creature, targetX, targetZ, targetY, limit = LOCAL_LIMIT, grid = LOCAL_STEP) {
    const { x, z, level } = creature;
    const goal = { i: Math.round((targetX - x) / grid), j: Math.round((targetZ - z) / grid), level };
    if (!goal.i && !goal.j) return null;
    const point = (i, j) => i === goal.i && j === goal.j
      ? { x: targetX, z: targetZ } : { x: x + i * grid, z: z + j * grid };
    const neighbours = (from) => {
      const start = point(from.i, from.j);
      const out = [];
      for (const [di, dj] of NEIGHBOURS_8) {
        const i = from.i + di;
        const j = from.j + dj;
        const to = point(i, j);
        const y = this.reachY(start.x, start.z, from.y, to.x, to.z, level);
        if (y === null || this.objectInWay?.(to.x, to.z, BUILDING_WALL_CLEAR, level)) continue;
        if (i === goal.i && j === goal.j && Number.isFinite(targetY) && Math.abs(y - targetY) > ATTACK_HEIGHT) continue;
        out.push({ i, j, level, y, cost: Math.hypot(di, dj) });
      }
      return out;
    };
    const path = yield* cellPathSteps({ start: { i: 0, j: 0, level, y: this.footY(creature) }, goal, neighbours, limit });
    return path ? path.slice(1).map(({ i, j }) => point(i, j)) : null;
  }

  canWalkUpTo(creature, player, level, aggro) {
    if (this.now < (creature.routeCheckAt || 0)) return Boolean(creature.routeOpen);
    creature.routeCheckAt = this.now + ROUTE_CHECK_SECONDS;
    const cells = this.searchRoute(creature, player.x, player.z, level, ROUTE_GOAL_RINGS, false, player.y);
    if (!cells) creature.routeCheckAt = this.now + NO_PATH_REST;
    creature.routeOpen = Boolean(cells) && cells.length * CELL_SIZE <= aggro * ROUTE_AGGRO_SHARE && this.routeInLeash(creature, cells);
    return creature.routeOpen;
  }

  leashLimit(creature) {
    const type = creature.type;
    return type.leashRadius ? type.leashRadius + (type.knockdown ? type.knockdown.push : 0) : Infinity;
  }

  outOfLeash(creature, x, z) {
    return Math.hypot(x - creature.homeX, z - creature.homeZ) > this.leashLimit(creature);
  }

  routeInLeash(creature, cells) {
    return cells.every((cell) => !this.outOfLeash(creature, cell.i * CELL_SIZE, cell.j * CELL_SIZE));
  }

  walledOff(creature, player) {
    return Boolean(player) && this.crossesWall(creature.x, creature.z, player.x, player.z, creature.level || 0, this.footY(creature));
  }

  giveUpConfused(creature) {
    creature.giveUpUntil = this.now + (creature.type.confusedSeconds || 1.4) + WALLED_GIVE_UP_SECONDS;
    this.beginSearch(creature, false);
  }

  canGetTo(creature, player, level, heightGap, aggro) {
    if (!player || this.outOfLeash(creature, player.x, player.z)) return false;
    if (heightGap <= ATTACK_HEIGHT && !this.walledOff(creature, player)) return true;
    return level === creature.level && this.canWalkUpTo(creature, player, level, aggro);
  }

  searchRoute(...args) {
    return finishSearch(this.routeSteps(...args));
  }

  *routeSteps(creature, targetX, targetZ, targetLevel, goalRings, partial, targetY = null) {
    const limit = this.stepLimit();
    const cellData = this.cellInfo.bind(this);
    const node = (i, j, level, y) => ({ i, j, level, y, layer: this.layerOf(i * CELL_SIZE, j * CELL_SIZE, level, y) });
    const reachable = (fromX, fromZ, fromY, level) => (i, j) => {
      if (!cellData(i, j, level).ok) return { ok: false };
      const y = this.reachY(fromX, fromZ, fromY, i * CELL_SIZE, j * CELL_SIZE, level);
      return { ok: y !== null, y };
    };
    const exit = !partial && this.hutExit(creature, targetX, targetZ, targetLevel, true);
    const from = exit || { x: creature.x, z: creature.z };
    const startTest = reachable(from.x, from.z, exit ? null : this.footY(creature), creature.level);
    const goalTest = reachable(targetX, targetZ, targetY, targetLevel);
    const startCell = yield* this.standableCellNear(this.cellAt(from.x, from.z), 2, startTest);
    if (!startCell) return null;
    const goalCell = yield* this.standableCellNear(this.cellAt(targetX, targetZ), goalRings, goalTest);
    if (!goalCell) return null;
    const start = node(startCell.i, startCell.j, creature.level, startCell.y);
    const goal = node(goalCell.i, goalCell.j, targetLevel, goalCell.y);
    const edgeCache = new Map();
    const edgeKey = (from, i, j) => `${from.i},${from.j},${from.level},${from.layer}>${i},${j}`;
    const edgeY = (from, toI, toJ) => {
      const key = edgeKey(from, toI, toJ);
      if (edgeCache.has(key)) return edgeCache.get(key);
      const level = from.level;
      const edge = this.cellEdge(from.i, from.j, toI, toJ, level);
      let y = null;
      if (edge === EDGE_BY_BUILDING) y = this.walkLine(from.i * CELL_SIZE, from.j * CELL_SIZE, from.y, toI * CELL_SIZE, toJ * CELL_SIZE, level, true);
      else if (edge === EDGE_OPEN) y = cellData(toI, toJ, level).y;
      edgeCache.set(key, y);
      return y;
    };
    let remaining = PATH_NODE_LIMIT;
    const neighbours = (current) => {
      remaining -= 1;
      const { i, j, level } = current;
      const out = [];
      for (const [di, dj] of NEIGHBOURS_8) {
        if (this.levelAcross && (di === 0 || dj === 0)) {
          const across = this.levelAcross(i * CELL_SIZE, j * CELL_SIZE, level, (i + di) * CELL_SIZE, (j + dj) * CELL_SIZE);
          if (across !== level && this.mayChangeFloor(creature, across)) {
            const cell = cellData(i + di, j + dj, across);
            if (cell.ok) out.push({ ...node(i + di, j + dj, across, cell.y), cost: 1 });
            continue;
          }
        }
        const y = edgeY(current, i + di, j + dj);
        if (y === null) continue;
        if (di !== 0 && dj !== 0 && (edgeY(current, i + di, j) === null || edgeY(current, i, j + dj) === null)) continue;
        out.push({ ...node(i + di, j + dj, level, y), cost: Math.hypot(di, dj) });
      }
      return out;
    };
    const search = {
      start,
      goal,
      bounds: {
        minI: Math.min(start.i, goal.i) - PATH_MARGIN,
        maxI: Math.max(start.i, goal.i) + PATH_MARGIN,
        minJ: Math.min(start.j, goal.j) - PATH_MARGIN,
        maxJ: Math.max(start.j, goal.j) + PATH_MARGIN,
      },
      partial,
    };
    const checked = new Set();
    for (let attempt = 0; attempt < PATH_ATTEMPTS && remaining > 0; attempt += 1) {
      const cells = yield* cellPathSteps({ ...search, neighbours, limit: remaining });
      if (!cells) return null;
      let blocked = false;
      for (let index = 1; index < cells.length; index += 1) {
        yield;
        const from = cells[index - 1];
        const to = cells[index];
        if (from.level !== to.level) continue;
        const key = edgeKey(from, to.i, to.j);
        if (checked.has(key)) continue;
        if (this.lineOpen(from, to, limit)) checked.add(key);
        else {
          edgeCache.set(key, null);
          blocked = true;
        }
      }
      if (!blocked) return cells;
    }
    return null;
  }

  lineOpen(from, to, limit) {
    const level = from.level;
    const fromX = from.i * CELL_SIZE;
    const fromZ = from.j * CELL_SIZE;
    const toX = to.i * CELL_SIZE;
    const toZ = to.j * CELL_SIZE;
    const y = this.reachY(fromX, fromZ, from.y, toX, toZ, level);
    return y !== null && Math.abs(y - to.y) <= limit;
  }

  *smoothCells(cells, limit) {
    const points = cells.map((cell) => ({ x: cell.i * CELL_SIZE, z: cell.j * CELL_SIZE }));
    if (cells.length <= 2) return points;
    const out = [points[0]];
    let index = 0;
    const sameFloor = (from, to) => cells.slice(from, to + 1).every((cell) => cell.level === cells[from].level && cell.layer === cells[from].layer);
    while (index < cells.length - 1) {
      yield;
      let far = Math.min(index + SMOOTH_SPAN, cells.length - 1);
      while (far > index + 1 && (!sameFloor(index, far) || !this.lineOpen(cells[index], cells[far], limit))) {
        far -= 1;
        yield;
      }
      if (far === index + 1 && cells[far].level !== cells[index].level) out.push(...this.doorLineup(points[index], points[far]));
      else out.push(points[far]);
      index = far;
    }
    return out;
  }

  doorLineup(from, to) {
    const midX = (from.x + to.x) / 2;
    const midZ = (from.z + to.z) / 2;
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const dirX = (to.x - from.x) / length;
    const dirZ = (to.z - from.z) / length;
    return [
      { x: midX - dirX * DOOR_LINEUP, z: midZ - dirZ * DOOR_LINEUP, door: true },
      { x: midX + dirX * DOOR_LINEUP, z: midZ + dirZ * DOOR_LINEUP, door: true },
    ];
  }

  directReach(creature, targetX, targetZ, targetLevel, targetY) {
    if (targetLevel !== creature.level) return false;
    const y = this.walkLine(creature.x, creature.z, this.footY(creature), targetX, targetZ, creature.level);
    if (y === null || (Number.isFinite(targetY) && Math.abs(y - targetY) > ATTACK_HEIGHT)) return false;
    return this.lineMissesObjects(creature.x, creature.z, targetX, targetZ, creature.level);
  }

  lineMissesObjects(fromX, fromZ, toX, toZ, level) {
    if (!this.objectInWay) return true;
    const distance = Math.hypot(toX - fromX, toZ - fromZ);
    const samples = Math.ceil(distance / PATH_SAMPLE);
    let outside = !this.objectInWay(fromX, fromZ, BUILDING_WALL_CLEAR, level);
    let entered = false;
    for (let index = 1; index <= samples; index += 1) {
      const t = index / samples;
      const blocked = this.objectInWay(fromX + (toX - fromX) * t, fromZ + (toZ - fromZ) * t, BUILDING_WALL_CLEAR, level);
      if (blocked && outside) entered = true;
      if (!blocked && entered) return false;
      if (!blocked) outside = true;
    }
    return true;
  }

  cancelPath(creature) {
    const job = this.pathJobs.get(creature);
    if (!job) return;
    this.pathQueue.delete(job);
    this.pathJobs.delete(creature);
  }

  plannedPath(creature, goal) {
    const job = this.pathJobs.get(creature);
    if (job && job.mode === creature.mode && job.level === creature.level && job.goal.level === goal.level
      && this.now - job.used <= PATH_JOB_EXPIRY && Math.hypot(creature.x - job.x, creature.z - job.z) <= ARRIVE
      && Math.hypot(goal.x - job.goal.x, goal.z - job.goal.z) <= (creature.mode === 'chase' ? CELL_SIZE : ARRIVE)
      && Math.abs((goal.y ?? 0) - (job.goal.y ?? 0)) <= ATTACK_HEIGHT) {
      job.used = this.now;
      if (this.pathQueue.has(job)) return undefined;
      this.pathJobs.delete(creature);
      return job.path;
    }
    this.cancelPath(creature);
    const next = {
      creature, mode: creature.mode, level: creature.level,
      x: creature.x, z: creature.z, goal, used: this.now, created: performance.now(),
      search: this.buildPath(creature, goal.x, goal.z, goal.level, goal.y),
    };
    this.pathJobs.set(creature, next);
    this.pathQueue.add(next);
    return undefined;
  }

  moveTo(creature, targetX, targetZ, speed, dt, targetLevel = creature.level, targetY = null) {
    if (targetLevel === creature.level && Math.hypot(targetX - creature.x, targetZ - creature.z) <= ARRIVE) {
      this.cancelPath(creature);
      creature.path = null;
      creature.pathLost = null;
      creature.pathClock = 0;
      creature.stalled = false;
      creature.stuckTime = 0;
      return true;
    }
    creature.pathClock = (creature.pathClock || 0) - dt;
    const lost = creature.pathLost;
    const changed = lost && Math.hypot(targetX - lost.x, targetZ - lost.z) > (creature.mode === 'chase' ? LOCAL_STEP : ARRIVE);
    if (changed || creature.pathLevel !== creature.level || creature.pathMode !== creature.mode || creature.goalLevel !== targetLevel) {
      creature.pathClock = 0;
      creature.stuckTime = 0;
      creature.stalled = false;
    }
    if (creature.pathClock <= 0) {
      creature.pathClock = PATH_REPLAN;
      creature.pathLevel = creature.level;
      creature.pathMode = creature.mode;
      creature.goalLevel = targetLevel;
      creature.waypoint = this.floorWaypoint(creature, targetX, targetZ, targetLevel)
        || this.hutExit(creature, targetX, targetZ, targetLevel)
        || this.hutEntry(creature, targetX, targetZ, targetLevel);
      const goal = creature.waypoint || { x: targetX, z: targetZ, level: targetLevel, y: targetY };
      const direct = !creature.stalled && this.directReach(creature, goal.x, goal.z, goal.level, goal.y);
      if (direct) this.cancelPath(creature);
      const planned = direct ? null : this.plannedPath(creature, goal);
      if (planned === undefined) {
        creature.pathClock = 0;
        return false;
      }
      creature.path = planned;
      if (planned?.detour) creature.pathClock = DETOUR_REPLAN;
      creature.pathLost = !direct && !creature.path ? { x: targetX, z: targetZ } : null;
      if (creature.pathLost) creature.pathClock = creature.mode === 'chase' ? NO_PATH_REST : CALM_NO_PATH_REST;
      creature.pathIndex = 0;
      creature.stalled = false;
    }
    if (creature.pathLost) {
      creature.stuckTime = (creature.stuckTime || 0) + dt;
      return false;
    }
    const path = creature.path;
    if (!path) {
      const goal = creature.waypoint || { x: targetX, z: targetZ };
      this.walkTo(creature, goal.x, goal.z, speed, dt);
    } else {
      while (creature.pathIndex < path.length - 1) {
        const point = path[creature.pathIndex];
        const gap = Math.hypot(point.x - creature.x, point.z - creature.z);
        if (gap > (point.door ? DOOR_REACH : PATH_REACH)) break;
        const next = path[creature.pathIndex + 1];
        if (!point.door && !next.door && gap > ARRIVE && !this.directReach(creature, next.x, next.z, creature.level)) break;
        creature.pathIndex += 1;
      }
      const point = path[Math.min(creature.pathIndex, path.length - 1)];
      if (this.walkTo(creature, point.x, point.z, speed, dt, point.door ? DOOR_REACH : ARRIVE)) creature.pathClock = 0;
    }
    if (creature.stuckTime >= PATH_STALL && creature.stuckTime - dt < PATH_STALL) {
      creature.stalled = true;
      creature.pathClock = 0;
    }
    if (!creature.walking) creature.pathClock = Math.min(creature.pathClock, PATH_RETRY);
    const exit = creature.waypoint && creature.waypoint.hut ? creature.waypoint : null;
    if (exit && Math.hypot(exit.x - creature.x, exit.z - creature.z) <= PATH_REACH) creature.pathClock = 0;
    return false;
  }

  hutPoint(creature, { inside, outside }, preferOutside) {
    const level = creature.level;
    const free = outside && (outside.find((point) => !this.objectInWay?.(point.x, point.z, BUILDING_WALL_CLEAR, level)) || outside[0]);
    const reaches = (point) => Boolean(point) && this.directReach(creature, point.x, point.z, level);
    const point = !(preferOutside && reaches(free)) && reaches(inside) ? inside : free;
    return point ? { x: point.x, z: point.z, level, y: null, hut: true } : null;
  }

  hutExit(creature, targetX, targetZ, targetLevel, outsideOnly = false) {
    if (!this.buildingExitAt || targetLevel !== creature.level) return null;
    const exit = this.buildingExitAt(creature.x, creature.z, targetX, targetZ, creature.level);
    return exit && this.hutPoint(creature, outsideOnly ? { outside: exit.outside } : exit, true);
  }

  hutEntry(creature, targetX, targetZ, targetLevel) {
    if (!this.buildingEntryAt || targetLevel !== creature.level) return null;
    const entry = this.buildingEntryAt(creature.x, creature.z, targetX, targetZ, creature.level);
    if (!entry || this.directReach(creature, targetX, targetZ, creature.level)) return null;
    return this.hutPoint(creature, entry, false);
  }

  floorWaypoint(creature, targetX, targetZ, targetLevel) {
    if (targetLevel === creature.level || !this.doorsBetween) return null;
    let best = null;
    let bestCost = Infinity;
    for (const door of this.doorsBetween(creature.level, targetLevel)) {
      const cost = Math.hypot(door.x - creature.x, door.z - creature.z) + Math.hypot(targetX - door.x, targetZ - door.z);
      if (cost < bestCost) {
        best = door;
        bestCost = cost;
      }
    }
    return best ? { x: best.farX, z: best.farZ, level: targetLevel, y: null } : null;
  }

  nearestSpot(x, z, level = 0, indoors = false) {
    const limit = this.stepLimit();
    const referenceY = this.groundAt(x, z, level);
    const walledIn = (px, pz) => (!indoors && this.insideBuildingAt && this.insideBuildingAt(px, pz, level))
      || this.wallGap(px, pz, level, this.groundAt(px, pz, level)) < BUILDING_WALL_CLEAR;
    const trapped = walledIn(x, z);
    const fits = (px, pz) => {
      if (!this.canStand(px, pz, level) || walledIn(px, pz)) return false;
      if (Number.isFinite(limit) && Math.abs(this.groundAt(px, pz, level) - referenceY) > limit) return false;
      return trapped || this.pathClear(x, z, px, pz, level);
    };
    if (fits(x, z)) return { x, z };
    for (let ring = 1; ring <= SPOT_REACH / SPOT_STEP; ring += 1) {
      const radius = ring * SPOT_STEP;
      for (let step = 0; step < 8; step += 1) {
        const angle = (step / 8) * Math.PI * 2;
        const px = x + Math.cos(angle) * radius;
        const pz = z + Math.sin(angle) * radius;
        if (fits(px, pz)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  roamTarget(creature) {
    const type = creature.type;
    const radius = Number(type.roamRadius);
    if (!Number.isFinite(radius) || radius <= 0) return { x: creature.homeX, z: creature.homeZ };
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const angle = Math.random() * Math.PI * 2;
      const reach = radius * (0.4 + Math.random() * 0.6);
      const x = creature.homeX + Math.cos(angle) * reach;
      const z = creature.homeZ + Math.sin(angle) * reach;
      if (this.pathClear(creature.x, creature.z, x, z, creature.homeLevel) && this.roamLineFree(creature, x, z)) return { x, z };
    }
    return { x: creature.homeX, z: creature.homeZ };
  }

  roamLineFree(creature, toX, toZ) {
    if (!this.objectInWay) return true;
    const radius = CREATURE_BODY.radius + CREATURE_BODY.margin;
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - creature.x, toZ - creature.z) / ROAM_PROBE));
    for (let step = 1; step <= steps; step += 1) {
      const x = creature.x + ((toX - creature.x) * step) / steps;
      const z = creature.z + ((toZ - creature.z) * step) / steps;
      if (this.objectInWay(x, z, radius, creature.homeLevel)) return false;
    }
    return true;
  }

  tick(dt, now) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.advanceThinking(Infinity);
    if (Number.isFinite(now)) this.now = now;
    const player = this.playerAt ? this.playerAt() : null;
    this.thinkSeconds = dt;
    for (const creature of this.creatures) {
      if (creature.engaged || this.isHostile(creature)) this.liveTick(creature, dt, player);
      else this.thinkQueue.push(creature);
    }
    for (const npc of this.npcs) {
      this.thinkNpc(npc, dt);
      this.updateNpcSight(npc, player);
    }
    this.wakeByNoise();
    this.keepApart(dt, player);
    this.respawnDue(this.now, player);
    this.moveShots(dt, player);
  }

  liveTick(creature, dt, player) {
    this.think(creature, dt * creature.pace, this.targetOf(creature, player));
    const fighting = this.isHostile(creature) || creature.engaged || (creature.mode === 'confused' && creature.searching);
    if (creature.leashed || !fighting) this.regenerate(creature, dt);
    this.packWatch(creature, player);
  }

  advanceThinking(budget) {
    if (!this.thinkQueue.length) return;
    const until = performance.now() + budget;
    const player = this.playerAt ? this.playerAt() : null;
    let done = 0;
    while (done < this.thinkQueue.length && performance.now() < until) {
      const creature = this.thinkQueue[done];
      done += 1;
      if (this.creatures.includes(creature)) this.liveTick(creature, this.thinkSeconds, player);
    }
    this.thinkQueue.splice(0, done);
  }

  passTime(dt, now) {
    this.now = now;
    for (const creature of this.creatures) this.regenerate(creature, dt);
    this.respawnDue(now, this.playerAt ? this.playerAt() : null);
  }

  makeNoise(creature) {
    this.noises.push({ x: creature.x, z: creature.z, level: creature.level || 0 });
  }

  wakeByNoise() {
    for (const noise of this.noises) {
      for (const sleeper of this.creatures) {
        if (sleeper.mode !== 'sleep' || (sleeper.level || 0) !== noise.level) continue;
        if (Math.hypot(sleeper.x - noise.x, sleeper.z - noise.z) > NOISE_WAKE_RANGE) continue;
        sleeper.lastSeenX = noise.x;
        sleeper.lastSeenZ = noise.z;
        sleeper.lastSeenLevel = noise.level;
        this.beginSearch(sleeper, true);
      }
    }
    this.noises = [];
  }

  packWatch(creature, player) {
    if (!creature.pack) return;
    if (creature.mode === 'idle' || creature.mode === 'roam') {
      creature.packCalled = false;
      return;
    }
    if (creature.packCalled || !player || !HOSTILE_MODES.includes(creature.mode)) return;
    creature.packCalled = true;
    this.callPack(creature);
  }

  callPack(caller) {
    for (const mate of this.creatures) {
      if (mate === caller || !mate.pack || mate.health <= 0 || mate.level !== caller.level) continue;
      if (!PACK_ANSWER_MODES.includes(mate.mode) || (mate.mode === 'confused' && mate.searching)) continue;
      if (Math.hypot(mate.x - caller.x, mate.z - caller.z) > PACK_CALL_RANGE) continue;
      mate.giveUpUntil = 0;
      mate.rallyLeader = caller;
      mate.foe = caller.foe;
      if (mate.mode === 'buried') {
        mate.mode = 'emerging';
        mate.timer = mate.emergeSeconds;
        this.playSound(mate, 'dig');
        if (this.onDig) this.onDig(mate);
        continue;
      }
      this.beginRally(mate, caller);
    }
  }

  beginRally(mate, leader) {
    mate.engaged = false;
    mate.searching = false;
    mate.mode = 'rally';
    mate.rallyLeader = leader;
    mate.rallyArrived = false;
    mate.timer = PACK_RALLY_SECONDS;
    mate.pathClock = 0;
  }

  rally(creature, dt, player, gap) {
    const leader = creature.rallyLeader;
    if (leader && leader.health <= 0) {
      this.joinAttack(creature, player);
      return;
    }
    if (!leader || !this.creatures.includes(leader) || !['alert', 'emerging', ...ATTACK_MODES].includes(leader.mode) || creature.timer <= 0) {
      this.beginSearch(creature, false);
      return;
    }
    if (ATTACK_MODES.includes(leader.mode) || (player && gap <= creature.type.chargeRange)) {
      this.joinAttack(creature, player);
      return;
    }
    const toLeader = Math.hypot(leader.x - creature.x, leader.z - creature.z);
    if (toLeader > PACK_GATHER_REACH && !creature.rallyArrived) {
      const boost = Number.isFinite(creature.type.chaseBoost) ? creature.type.chaseBoost : 1;
      this.moveTo(creature, leader.x, leader.z, creature.type.walkSpeed * creature.tier.speed * boost, dt, leader.level);
      return;
    }
    if (!creature.rallyArrived) {
      creature.rallyArrived = true;
      this.playSound(creature, 'alert');
    }
    if (player && gap > 0.001) {
      creature.facing = turnToward(creature.facing, Math.atan2(player.x - creature.x, player.z - creature.z), creature.type.turnRate * dt * 0.7);
    }
  }

  rememberAttacker(creature, player, level) {
    if (player) {
      creature.lastSeenX = player.x;
      creature.lastSeenZ = player.z;
      creature.lastSeenLevel = level;
    }
    creature.provokedUntil = Math.max(creature.provokedUntil || 0, this.now + PACK_ANGER_SECONDS);
  }

  joinAttack(creature, player) {
    this.rememberAttacker(creature, player, this.playerLevel ? this.playerLevel() : 0);
    this.beginCharge(creature);
  }

  packGathering(leader) {
    return this.creatures.some((mate) => mate.rallyLeader === leader
      && ((mate.mode === 'rally' && !mate.rallyArrived) || mate.mode === 'emerging'));
  }

  shownMode(creature) {
    return creature.mode === 'rally' && creature.rallyArrived ? 'alert' : creature.mode;
  }

  spacingOf(creature) {
    return creatureLength(creature.type) * creatureScale(creature.type, creature.tier) * SPACING_SHARE;
  }

  keepApart(dt, player) {
    const share = Math.min(1, dt * APART_SPEED);
    const playerShare = Math.min(1, dt * PLAYER_APART_SPEED);
    const bodies = [...this.creatures, ...this.npcs].filter((creature) => !creature.dead && !creature.buried && !HIDDEN_MODES.includes(creature.mode));
    const playerLevel = player && this.playerLevel ? this.playerLevel() : 0;
    const spacing = bodies.map((creature) => this.spacingOf(creature));
    bodies.forEach((first, index) => {
      for (let other = index + 1; other < bodies.length; other += 1) {
        const second = bodies[other];
        if ((first.level || 0) !== (second.level || 0)) continue;
        const away = this.overlapAway(second, first.x, first.z, spacing[index] + spacing[other], index);
        if (!away || Math.abs(this.footY(first) - this.footY(second)) > LAYER_SPLIT) continue;
        this.nudge(first, -away.x * share * 0.5, -away.z * share * 0.5);
        this.nudge(second, away.x * share * 0.5, away.z * share * 0.5);
      }
      if (!player || (first.type.npc && (first.seated || this.idleBusy(first))) || (first.level || 0) !== playerLevel) return;
      const away = this.overlapAway(first, player.x, player.z, (spacing[index] + this.playerRadius) * PLAYER_APART_REACH, index);
      if (away && Math.abs(this.footY(first) - player.y) <= LAYER_SPLIT) this.nudge(first, away.x * playerShare, away.z * playerShare);
    });
  }

  overlapAway(creature, fromX, fromZ, reach, seed) {
    const dx = creature.x - fromX;
    const dz = creature.z - fromZ;
    const distance = Math.hypot(dx, dz);
    if (distance >= reach) return null;
    const overlap = reach - distance;
    if (distance > 1e-4) return { x: (dx / distance) * overlap, z: (dz / distance) * overlap };
    return { x: Math.sin(seed) * overlap, z: Math.cos(seed) * overlap };
  }

  nudge(creature, dx, dz) {
    const x = creature.x + dx;
    const z = creature.z + dz;
    if (this.canStep(creature, x, z)) this.placeAt(creature, x, z);
  }

  placeAt(creature, x, z) {
    const fromY = this.footY(creature);
    creature.level = this.levelAfterStep(creature, x, z);
    creature.y = this.groundAt(x, z, creature.level, fromY);
    creature.x = x;
    creature.z = z;
  }

  regenerate(creature, dt) {
    if (!creature || creature.dead || !(creature.health > 0)) return;
    const total = creature.tier && Number.isFinite(creature.tier.health) ? creature.tier.health : 0;
    if (creature.health >= total) return;
    const own = Number.isFinite(creature.type.regenPerSecond) ? creature.type.regenPerSecond : 0;
    const rate = creature.leashed ? Math.max(own, total * LEASH_REGEN_SHARE) : own;
    if (rate <= 0) return;
    creature.health = Math.min(total, creature.health + rate * dt);
  }

  respawnDue(now, player) {
    if (!(this.daySeconds > 0)) return;
    for (const slot of this.slots.values()) {
      if (slot.creature || !Number.isFinite(slot.deadAt) || neverReturns(slot.entry)) continue;
      const days = Number(slot.type.respawnDays);
      if (!Number.isFinite(days) || days <= 0) continue;
      if (now - slot.deadAt < days * this.daySeconds) continue;
      if (this.playerOnSlot(player, slot)) continue;
      const container = this.containers.get(slot.type.model);
      if (!container) continue;
      const creature = this.spawn(slot.type, slot.tierKey, slot.tier, slot.entry, container, this.heldFor(slot.type));
      if (!creature) continue;
      creature.slotKey = slot.key;
      slot.creature = creature;
      slot.deadAt = null;
      this.rosterOf(slot.type).push(creature);
      if (this.onRosterChange) this.onRosterChange();
    }
  }

  playerOnSlot(player, slot) {
    if (!player) return false;
    const world = cellToWorldCoords(slot.entry.cx, slot.entry.cz);
    return Math.hypot(player.x - world.x, player.z - world.z) < RESPAWN_CLEAR;
  }

  statusAt(cx, cz, kind, tierKey, level = 0) {
    const slot = this.slots.get(slotKeyOf(kind, tierKey, cx, cz, level));
    if (!slot) return null;
    const days = Number(slot.type.respawnDays);
    const returns = !neverReturns(slot.entry);
    const remainingDays = !slot.creature
      && returns
      && Number.isFinite(slot.deadAt)
      && Number.isFinite(days)
      && days > 0
      && this.daySeconds > 0
      ? Math.max(0, (slot.deadAt + days * this.daySeconds - this.now) / this.daySeconds)
      : null;
    const live = slot.creature;
    return {
      alive: Boolean(live),
      waiting: Number.isFinite(slot.deadAt),
      returns,
      remainingDays,
      x: live ? live.renderX : null,
      z: live ? live.renderZ : null,
    };
  }

  think(creature, dt, player) {
    const type = creature.type;
    creature.walking = false;
    creature.cooldown = Math.max(0, creature.cooldown - dt);
    creature.knockCooldown = Math.max(0, creature.knockCooldown - dt);
    creature.flinchCooldown = Math.max(0, creature.flinchCooldown - dt);
    creature.stunCooldown = Math.max(0, creature.stunCooldown - dt);
    creature.timer -= dt;
    if (creature.spot && !SPOT_MODES.includes(creature.mode)) this.leaveSpot(creature);
    this.idleCall(creature, dt);
    const gap = player ? Math.hypot(player.x - creature.x, player.z - creature.z) : Infinity;
    const fightsPlayer = !(player && player.npc);
    const heightGap = this.heightGap(creature, player);
    const baseAggro = Number.isFinite(creature.tier.aggroRange) ? creature.tier.aggroRange : type.aggroRange;
    const aggro = this.provoked(creature, player) ? Math.max(baseAggro, gap + 1) : baseAggro;
    const alertSeconds = Array.isArray(type.alertSeconds) ? type.alertSeconds : ALERT_SECONDS;
    const playerFloor = fightsPlayer ? (this.playerLevel ? this.playerLevel() : 0) : player.npc.level || 0;
    const sameFloor = playerFloor === creature.level;
    const sees = sameFloor || (Boolean(player) && Boolean(this.floorsLinked) && this.canReachFloor(creature, playerFloor) && this.floorsLinked(creature.x, creature.z, creature.level, playerFloor));
    const loseRange = Number.isFinite(type.loseRange) ? Math.max(type.loseRange, aggro) : aggro * CHASE_RANGE;
    const inView = Boolean(player) && sees && gap < loseRange && (!fightsPlayer || this.seesPlayerNow(creature));
    if (inView) {
      creature.lastSeenX = player.x;
      creature.lastSeenZ = player.z;
      creature.lastSeenLevel = playerFloor;
    }
    const gaveUp = this.now < (creature.giveUpUntil || 0)
      && !(player && sameFloor && this.canWalkUpTo(creature, player, playerFloor, aggro));
    const fromHome = Math.hypot(creature.x - creature.homeX, creature.z - creature.homeZ);
    if (creature.leashed && fromHome < LEASH_HOME) creature.leashed = false;
    if (type.leashRadius && !creature.leashed && fromHome > this.leashLimit(creature) && [...HOSTILE_MODES, 'confused'].includes(creature.mode)) {
      this.beginLeash(creature);
    }
    const canAggro = inView && gap < aggro && !gaveUp && !creature.leashed;

    if (creature.mode === 'sleep') {
      this.faceRest(creature, dt);
      const near = inView && gap < type.sleeps.wakeRange;
      creature.disturbed = near ? creature.disturbed + dt : Math.max(0, creature.disturbed - dt);
      if (near && creature.disturbed >= (type.sleeps.wakeSeconds || 0)) {
        creature.disturbed = 0;
        this.beginAlert(creature, alertSeconds, 'wake');
      } else if (!this.sleepingHours(creature)) {
        creature.mode = 'idle';
        creature.restFacing = null;
        creature.timer = randomBetween(type.idleSeconds[0], type.idleSeconds[1]);
      }
      return;
    }

    if (creature.mode === 'buried') {
      const emergeRange = Number.isFinite(type.emergeRange) ? type.emergeRange : aggro;
      if (inView && gap <= emergeRange && !gaveUp) {
        creature.mode = 'emerging';
        creature.timer = creature.emergeSeconds;
        if (gap > 0.001) creature.facing = Math.atan2(player.x - creature.x, player.z - creature.z);
        this.playSound(creature, 'dig');
        if (this.onDig) this.onDig(creature);
      }
      return;
    }

    if (creature.mode === 'emerging') {
      if (player && gap > 0.001) {
        const look = Math.atan2(player.x - creature.x, player.z - creature.z);
        creature.facing = turnToward(creature.facing, look, type.turnRate * dt);
      }
      if (creature.timer <= 0) {
        creature.buried = false;
        creature.emergeProgress = 1;
        if (creature.rallyLeader) this.beginRally(creature, creature.rallyLeader);
        else this.beginAggro(creature, alertSeconds);
      }
      return;
    }

    if (creature.mode === 'rally') {
      this.rally(creature, dt, player, gap);
      return;
    }

    if (creature.mode === 'burying') {
      if (creature.timer <= 0) {
        creature.mode = 'buried';
        creature.emergeProgress = 0;
      }
      return;
    }

    if (creature.mode === 'knocked') {
      if (creature.knockLeft > 0) this.knockBack(creature, dt);
      if (creature.timer <= 0) {
        creature.knockCooldown = type.knockdown.cooldown;
        this.beginCharge(creature);
      }
      return;
    }

    if (creature.mode === 'stunned') {
      if (creature.timer <= 0) {
        creature.stunCooldown = type.poiseSeconds || STUN_PAUSE_SECONDS;
        creature.flinchCooldown = Math.max(creature.flinchCooldown, type.poiseSeconds || 0);
        this.beginCharge(creature);
      }
      return;
    }

    if (creature.mode === 'flip') {
      this.flipStep(creature, dt);
      if (creature.timer <= 0) creature.mode = 'chase';
      return;
    }

    if (creature.mode === 'ward') {
      if (creature.engaged && player && gap > 0.001) {
        creature.facing = turnToward(creature.facing, Math.atan2(player.x - creature.x, player.z - creature.z), type.turnRate * dt);
      }
      if (!creature.wardCast && creature.timer <= type.ward.recover) {
        creature.wardCast = true;
        this.raiseWard(creature);
      }
      if (creature.timer > 0) return;
      if (creature.engaged) {
        creature.mode = 'chase';
        return;
      }
      creature.mode = 'idle';
      creature.timer = randomBetween(type.idleSeconds[0], type.idleSeconds[1]);
      return;
    }

    if (creature.mode === 'rushWindup') {
      this.rushWindupStep(creature, dt, player, inView && sameFloor);
      return;
    }

    if (creature.mode === 'rush') {
      this.rushStep(creature, dt, player);
      return;
    }

    if (creature.mode === 'rushBrake') {
      this.rushBrakeStep(creature, dt);
      return;
    }

    if (creature.mode === 'windup') {
      if (creature.attackKind === 'grave') {
        if (creature.timer <= 1e-6) this.releaseGrave(creature);
        return;
      }
      if (player && gap > 0.001 && creature.timer > BITE_AIM_LOCK) {
        creature.facing = turnToward(creature.facing, Math.atan2(player.x - creature.x, player.z - creature.z), type.turnRate * dt);
      }
      const melee = this.meleeOf(creature);
      if (creature.lungeLeft > 0 && creature.timer < Math.min(melee.windup, melee.lungeSeconds)) this.lunge(creature, player, dt);
      if (creature.attackKind === 'shot' && player) creature.aimAt = { x: player.x, y: player.y, z: player.z };
      if (creature.timer <= 0 && creature.attackKind === 'shot') {
        creature.mode = 'recover';
        creature.timer = type.ranged.recover;
        creature.cooldown = type.ranged.cooldown;
        this.playSound(creature, 'shoot');
        this.playSound(creature, 'launch');
        this.fireShot(creature, player);
        return;
      }
      if (creature.timer <= 0) {
        creature.mode = 'recover';
        creature.timer = melee.recover;
        creature.cooldown = type.biteCooldown;
        this.playSound(creature, 'bite');
        this.resolveBite(creature, player);
      }
      return;
    }

    if (creature.mode === 'recover' || creature.mode === 'flinch') {
      if (creature.timer <= 0) creature.mode = creature.engaged ? 'chase' : 'idle';
      return;
    }

    if (creature.mode === 'confused') {
      if (canAggro) {
        this.beginAggro(creature, alertSeconds, this.canGetTo(creature, player, playerFloor, heightGap, aggro));
        return;
      }
      if (this.calmWardDue(creature)) {
        this.beginWard(creature, null, Infinity);
        return;
      }
      if (creature.searching) {
        const speed = type.walkSpeed * creature.tier.speed;
        const arrived = this.moveTo(creature, creature.searchX, creature.searchZ, speed, dt);
        const stuck = !arrived && (creature.stuckTime || 0) > STUCK_ESCAPE_SECONDS;
        if (arrived || stuck || this.now > creature.searchUntil) {
          creature.searching = false;
          creature.timer = type.confusedSeconds || 1.4;
        }
        return;
      }
      if (creature.timer <= 0) {
        creature.mode = 'roam';
        creature.targetX = creature.homeX;
        creature.targetZ = creature.homeZ;
        creature.timer = randomBetween(4, 8);
        this.playSound(creature, 'giveUp');
      }
      return;
    }

    if (creature.mode === 'alert') {
      if (!canAggro) {
        this.beginSearch(creature, false);
        return;
      }
      if (gap > 0.001) {
        const look = Math.atan2(player.x - creature.x, player.z - creature.z);
        creature.facing = turnToward(creature.facing, look, type.turnRate * dt * 0.7);
      }
      if (creature.wardAt > 0 && this.now >= creature.wardAt) {
        creature.wardAt = 0;
        this.raiseWard(creature);
      }
      if (creature.alertCallAt > 0 && creature.timer <= creature.alertCallAt) {
        creature.alertCallAt = 0;
        this.playSound(creature, 'alert');
      }
      const waiting = creature.timer <= 0 && creature.timer > -PACK_WAIT_SECONDS && this.packGathering(creature);
      const due = creature.timer <= 0 && !waiting;
      if ((gap <= type.chargeRange || due || creature.foe) && this.canGetTo(creature, player, playerFloor, heightGap, aggro)) {
        this.beginCharge(creature);
        return;
      }
      if (due) this.giveUpConfused(creature);
      return;
    }

    if (canAggro) {
      const reachable = this.canGetTo(creature, player, playerFloor, heightGap, aggro);
      if (creature.mode !== 'chase') {
        if (gap <= type.chargeRange && reachable) {
          this.beginCharge(creature);
        } else if (!reachable && this.walledOff(creature, player)) {
          this.giveUpConfused(creature);
          return;
        } else {
          this.beginAggro(creature, alertSeconds, reachable);
          return;
        }
      }
      if (sameFloor && this.wardReady(creature, true)) {
        this.beginWard(creature, player, gap);
        return;
      }
      if (sameFloor && fightsPlayer && this.rushReady(creature, player, gap) && this.beginRush(creature, player)) return;
      if (type.grave && sameFloor && fightsPlayer && creature.cooldown <= 0 && this.now >= creature.graveAt
        && gap <= type.ranged.range && heightGap <= type.ranged.heightLimit
        && !this.crossesWall(creature.x, creature.z, player.x, player.z, creature.level, this.footY(creature))) {
        this.beginGrave(creature, player);
        return;
      }
      if (this.inBiteRange(creature, player) && creature.cooldown <= 0) {
        const closeShot = sameFloor && fightsPlayer && type.ranged && Math.random() < (type.ranged.closeShare || 0);
        if (closeShot && this.beginShot(creature, player, gap, heightGap, true)) return;
        creature.mode = 'windup';
        creature.attackKind = 'bite';
        const list = type.meleeAttacks;
        creature.meleeIndex = Array.isArray(list) && list.length ? Math.floor(Math.random() * list.length) : null;
        const melee = this.meleeOf(creature);
        creature.timer = melee.windup;
        creature.lungeLeft = melee.lunge;
        if (gap > 0.001) creature.facing = Math.atan2(player.x - creature.x, player.z - creature.z);
        return;
      }
      if (sameFloor && fightsPlayer && this.beginShot(creature, player, gap, heightGap)) return;
      creature.mode = 'chase';
    }

    if (creature.mode === 'chase') {
      if (!inView || (sameFloor ? !this.canGetTo(creature, player, playerFloor, heightGap, aggro) : !this.canReachFloor(creature, playerFloor))) {
        if (inView && sameFloor) this.giveUpConfused(creature);
        else this.beginSearch(creature, true, true);
        return;
      }
      const walled = this.crossesWall(creature.x, creature.z, player.x, player.z, creature.level || 0, this.footY(creature)) || heightGap > ATTACK_HEIGHT;
      if (type.flip && sameFloor && !walled && this.beginFlip(creature, player, gap, dt)) return;
      if (type.ranged && fightsPlayer && sameFloor && !walled && this.keepDistance(creature, player, gap, dt, aggro)) return;
      const standoff = walled ? 0 : type.biteRange * 0.85;
      if ((sameFloor && !walled && gap <= standoff) || gap < 0.001) return;
      const dirX = (player.x - creature.x) / gap;
      const dirZ = (player.z - creature.z) / gap;
      const boost = Number.isFinite(type.chaseBoost) ? type.chaseBoost : 1;
      const stalking = type.stalk && creature.cooldown > 0 && gap <= type.stalk.range;
      const speed = stalking ? type.stalk.speed * creature.tier.speed : type.walkSpeed * creature.tier.speed * boost;
      const arrived = this.moveTo(creature, player.x - dirX * standoff, player.z - dirZ * standoff, speed, dt, playerFloor, player.y);
      const blocked = !arrived && !this.pathJobs.has(creature) && (!creature.walking || creature.stuckTime >= PATH_STALL);
      creature.blockedTime = blocked ? creature.blockedTime + dt : 0;
      if (creature.blockedTime > CHASE_STUCK_SECONDS) {
        creature.giveUpUntil = this.now + (type.confusedSeconds || 1.4) + GIVE_UP_SECONDS;
        this.beginSearch(creature, false);
      }
      return;
    }

    if (creature.mode === 'roam') {
      if (this.calmWardDue(creature)) {
        this.beginWard(creature, null, Infinity);
        return;
      }
      const speed = creature.hurry || type.walkSpeed * creature.tier.speed * 0.6;
      const floorY = creature.spot && Number.isFinite(creature.spot.y) ? creature.spot.y : null;
      const via = creature.via && creature.via[0];
      if (via && Math.hypot(via.x - creature.x, via.z - creature.z) <= VIA_ARRIVE) {
        creature.via.shift();
        creature.pathClock = 0;
      }
      const passing = creature.via && creature.via[0];
      const goal = passing || { x: creature.targetX, z: creature.targetZ };
      const arrived = this.moveTo(creature, goal.x, goal.z, speed, dt, creature.homeLevel, passing ? null : floorY) && !passing;
      const headingHome = Math.abs(creature.targetX - creature.homeX) < 0.01
        && Math.abs(creature.targetZ - creature.homeZ) < 0.01;
      const gaveUp = creature.timer <= 0 && (!headingHome || creature.timer < -HOME_PATIENCE);
      const stuck = !headingHome && (creature.stuckTime || 0) > ROAM_STUCK_SECONDS;
      const atBed = Boolean(creature.spot && creature.spot.lie) && Math.hypot(creature.spot.x - creature.x, creature.spot.z - creature.z) <= LIE_ARRIVE;
      if (arrived || atBed || gaveUp || stuck) {
        const nearHome = Math.hypot(creature.x - creature.homeX, creature.z - creature.homeZ) <= 0.6;
        if (type.buried && nearHome) {
          this.beginBury(creature);
          return;
        }
        creature.mode = 'idle';
        creature.timer = randomBetween(type.idleSeconds[0], type.idleSeconds[1]);
        if (creature.spot) this.reachSpot(creature, arrived);
      }
      return;
    }

    if (creature.mode === 'idle') this.faceRest(creature, dt);

    if (creature.mode === 'idle' && creature.chore) {
      this.doChore(creature, dt);
      return;
    }

    if (creature.mode === 'idle' && this.sleepingHours(creature) && !creature.engaged) {
      creature.seated = false;
      if (!this.idleBusy(creature)) this.goToBed(creature);
      return;
    }

    if (creature.mode === 'idle' && this.calmWardDue(creature)) {
      this.beginWard(creature, null, Infinity);
      return;
    }

    const resting = Boolean(creature.spot) && (creature.spot.kind === 'seat' || creature.spot.kind === 'chair');
    const fireCalls = resting && this.firesToTend(creature).length > 0;
    if (creature.timer > 0 && !fireCalls) return;
    if (fireCalls) creature.timer = 0;
    creature.seated = false;
    if (this.idleBusy(creature)) return;
    const rested = resting && !fireCalls;
    const spot = rested ? null : this.pickSpot(creature);
    if (spot && Math.hypot(spot.x - creature.x, spot.z - creature.z) <= SPOT_ARRIVE) {
      creature.spot = spot;
      creature.restFacing = spot.facing;
      creature.timer = randomBetween(type.idleSeconds[0], type.idleSeconds[1]);
      if (spot.sit || spot.kind === 'fire' || spot.kind === 'counter' || spot.kind === 'fishing' || spot.kind === 'work') this.reachSpot(creature, true);
      return;
    }
    if (spot) {
      this.walkToSpot(creature, spot);
      return;
    }
    this.leaveSpot(creature);
    const target = this.roamTarget(creature);
    this.planVia(creature, target);
    creature.targetX = target.x;
    creature.targetZ = target.z;
    creature.mode = 'roam';
    creature.timer = randomBetween(5, 9);
  }

  stunned(creature) {
    return Boolean(creature) && creature.mode === 'stunned';
  }

  beginStun(creature, seconds) {
    if (RUSH_MODES.includes(creature.mode)) this.rushDone(creature);
    this.engage(creature);
    creature.mode = 'stunned';
    creature.attackKind = null;
    creature.lungeLeft = 0;
    creature.walking = false;
    creature.timer = seconds;
  }

  asleep(creature) {
    return Boolean(creature) && creature.mode === 'sleep';
  }

  rosterOf(type) {
    return type && type.npc ? this.npcs : this.creatures;
  }

  followErrand(npc) {
    const asked = this.npcErrand ? this.npcErrand(npc) : null;
    const errand = asked && !asked.prey && this.bedtime(npc) ? null : asked;
    const arrive = npc.type.roamRadius || HURRY_ARRIVE;
    const via = errand && errand.via;
    if (!via) npc.viaPassed = false;
    else if (!npc.viaPassed) {
      npc.viaPassed = Math.hypot(npc.x - via.x, npc.z - via.z) <= arrive || Math.hypot(npc.x - errand.x, npc.z - errand.z) <= arrive;
    }
    const goal = via && !npc.viaPassed ? via : errand || { x: npc.originX, z: npc.originZ };
    npc.prey = errand ? errand.prey || null : null;
    npc.quarry = errand ? errand.quarry || null : null;
    npc.onErrand = Boolean(errand);
    if (npc.hurry && Math.hypot(npc.x - goal.x, npc.z - goal.z) <= arrive) npc.hurry = null;
    if (npc.postX === goal.x && npc.postZ === goal.z) return errand;
    npc.hurry = errand ? errand.pace : null;
    npc.postX = goal.x;
    npc.postZ = goal.z;
    npc.homeX = goal.x;
    npc.homeZ = goal.z;
    this.leaveSpot(npc);
    if (npc.mode === 'idle' || npc.mode === 'roam') {
      npc.mode = 'idle';
      npc.timer = 0;
    }
    return errand;
  }

  laggingFollower(npc, errand) {
    const lead = npc.type.npc.errand && npc.type.npc.errand.lead;
    const follower = errand && errand.follower;
    if (!lead || !follower || !npc.hurry || npc.mode !== 'roam') {
      npc.lagging = false;
      return null;
    }
    const gap = Math.hypot(follower.x - npc.x, follower.z - npc.z);
    npc.lagging = gap <= lead.lost && gap > (npc.lagging ? lead.go : lead.stop);
    return npc.lagging ? follower : null;
  }

  faceToward(npc, point, dt) {
    const dx = point.x - npc.x;
    const dz = point.z - npc.z;
    if (Math.hypot(dx, dz) > 0.001) npc.facing = turnToward(npc.facing, Math.atan2(dx, dz), npc.type.turnRate * dt);
  }

  blockWay(npc, post, dt) {
    npc.walking = false;
    const facing = npc.facing;
    if (Math.hypot(post.x - npc.x, post.z - npc.z) > POST_ARRIVE) this.walkTo(npc, post.x, post.z, npc.type.walkSpeed, dt);
    npc.facing = facing;
    this.faceToward(npc, post.face, dt);
  }

  updateNpcSight(npc, player) {
    if (!player || npc.unseen || npc.mode !== 'idle' || npc.down || npc.engaged
      || npc.level !== this.playerLevel() || Math.hypot(player.x - npc.x, player.z - npc.z) > (npc.type.npc.watchful ? 6 : 5)) {
      npc.watchesPlayer = false;
      return;
    }
    if (this.now < npc.nextLookCheck) return;
    npc.nextLookCheck = this.now + SIGHT_HOLD;
    npc.watchesPlayer = this.seesPlayer(npc);
  }

  thinkNpc(npc, dt) {
    this.regenerate(npc, dt);
    this.menaceStep(npc, dt);
    if (!npc.talkWith) {
      const errand = this.followErrand(npc);
      if (errand && errand.face) {
        this.blockWay(npc, errand, dt);
        return;
      }
      const follower = this.laggingFollower(npc, errand);
      if (follower && !this.huntPrey(npc)) {
        npc.walking = false;
        this.faceToward(npc, follower, dt);
        return;
      }
      if (!this.hunt(npc, dt)) this.think(npc, dt, null);
      return;
    }
    npc.walking = false;
    if (npc.mode === 'roam') {
      npc.mode = 'idle';
      npc.timer = 0;
      if (npc.spot && !npc.seated) this.leaveSpot(npc);
    }
    const listener = npc.talkWith.position;
    if (npc.seated) {
      const dx = listener.x - npc.x;
      const dz = listener.z - npc.z;
      const forward = dx * Math.sin(npc.facing) + dz * Math.cos(npc.facing);
      if (forward >= Math.hypot(dx, dz) * Math.cos(SEATED_TALK_ANGLE)) return;
      this.leaveSpot(npc);
    }
    if (this.idleBusy(npc)) return;
    this.faceToward(npc, listener, dt);
  }

  standingAt(creature, kind) {
    const spot = creature.spot;
    return Boolean(spot) && spot.kind === kind && creature.mode === 'idle' && !creature.walking
      && Math.hypot(spot.x - creature.x, spot.z - creature.z) <= SPOT_ARRIVE;
  }

  leaning(creature) {
    const spot = creature.spot;
    return this.standingAt(creature, 'counter')
      && Math.cos(creature.renderFacing - spot.facing) > Math.cos(COUNTER_LEAN_ANGLE);
  }

  beginTalk(npc, listener) {
    if (!npc || !this.npcs.includes(npc) || npc.mode === 'sleep' || !listener) return false;
    if (npc.chore || (npc.seated && npc.type.npc.stand)) this.leaveSpot(npc);
    npc.talkWith = listener;
    npc.watchesPlayer = this.seesPlayer(npc);
    return true;
  }

  endTalk(npc) {
    if (!npc || !npc.talkWith) return;
    npc.talkWith = null;
    npc.timer = Math.max(npc.timer, randomBetween(TALK_RESUME[0], TALK_RESUME[1]));
  }

  npcAt(mesh) {
    const owner = mesh ? this.pickOwner.get(mesh) || this.npcs.find((npc) => npc.meshes.includes(mesh)) : null;
    this.hoveredNpc = owner && this.npcs.includes(owner) && !owner.unseen ? owner : null;
    return this.hoveredNpc;
  }

  sitPlace(creature, spot) {
    const reach = spot.sit && creature.type.camp ? creature.type.camp.sitReach || 0 : 0;
    if (!reach) return spot;
    return { ...spot, x: spot.x + Math.sin(spot.facing) * reach, z: spot.z + Math.cos(spot.facing) * reach };
  }

  leaveSpot(creature) {
    creature.spot = null;
    creature.via = null;
    creature.chore = null;
    creature.seated = false;
    creature.restFacing = null;
  }

  faceRest(creature, dt) {
    if (!Number.isFinite(creature.restFacing)) return;
    creature.facing = turnToward(creature.facing, creature.restFacing, creature.type.turnRate * dt * 0.5);
  }

  walkToSpot(creature, spot, place = spot) {
    creature.spot = spot;
    creature.seated = false;
    creature.restFacing = null;
    creature.mode = 'roam';
    creature.targetX = place.x;
    creature.targetZ = place.z;
    const length = this.planVia(creature, place);
    const speed = Math.max(0.1, creature.type.walkSpeed * creature.tier.speed * 0.6);
    creature.timer = randomBetween(5, 9) + length / speed;
  }

  planVia(creature, place) {
    creature.pathMode = null;
    const leg = (from, to) => Math.hypot(to.x - from.x, to.z - from.z);
    const work = creature.type.camp && creature.type.camp.work;
    creature.via = null;
    if (!work || leg(creature, place) <= VIA_FROM || this.directReach(creature, place.x, place.z, creature.level)) return leg(creature, place);
    const road = work.road.map(([x, z]) => ({ x, z }));
    const [camp, beach] = [road[0], road[road.length - 1]];
    if (leg(creature, camp) + leg(beach, place) > leg(creature, beach) + leg(camp, place)) road.reverse();
    const from = road.findLastIndex((point) => this.directReach(creature, point.x, point.z, creature.level));
    creature.via = road.slice(Math.max(0, from));
    return [...creature.via, place].reduce((sum, point, index, points) => sum + leg(index ? points[index - 1] : creature, point), 0);
  }

  reachSpot(creature, arrived) {
    const spot = creature.spot;
    if (!arrived && Math.hypot(spot.x - creature.x, spot.z - creature.z) > this.spotArrive(spot)) {
      creature.badSpot = { key: spot.key, until: this.now + BAD_SPOT_SECONDS };
      this.leaveSpot(creature);
      return;
    }
    creature.restFacing = spot.facing;
    if (spot.kind === 'fire') this.beginChore(creature, spot);
    const camp = creature.type.camp;
    if (spot.kind === 'counter') creature.timer = randomBetween(camp.counterSeconds[0], camp.counterSeconds[1]);
    if (spot.kind === 'work') creature.timer = randomBetween(spot.seconds[0], spot.seconds[1]);
    if (spot.kind === 'fishing') creature.timer = randomBetween(camp.fishing.seconds[0], camp.fishing.seconds[1]);
    if (spot.kind !== 'seat' && spot.kind !== 'chair') return;
    creature.seated = true;
    creature.timer = randomBetween(camp.seatSeconds[0], camp.seatSeconds[1]);
  }

  spotArrive(spot) {
    return spot.lie ? LIE_ARRIVE : SPOT_ARRIVE;
  }

  goToBed(creature) {
    const bed = creature.spot && creature.spot.kind === 'bed' ? creature.spot : this.freeSpot(creature, 'bed');
    const place = bed || { x: creature.homeX, z: creature.homeZ };
    if (Math.hypot(creature.x - place.x, creature.z - place.z) > (bed ? this.spotArrive(bed) : SLEEP_HOME)) {
      if (bed) this.walkToSpot(creature, bed);
      else {
        this.walkToSpot(creature, null, place);
        creature.timer = randomBetween(5, 9);
      }
      return;
    }
    if (bed && bed.lie) this.placeAt(creature, bed.x, bed.z);
    creature.mode = 'sleep';
    creature.spot = bed;
    creature.restFacing = bed ? bed.facing : null;
    creature.disturbed = 0;
  }

  leaveBed(creature, leave) {
    const frame = creature.rig && creature.rig.hips ? creature.rig.hips.parent : null;
    if (!frame) return;
    const world = frame.getWorldMatrix();
    const step = Vector3.TransformNormal(new Vector3(leave.x, 0, leave.z), world);
    const front = Vector3.TransformNormal(new Vector3(0, 0, 1), world);
    const look = Vector3.TransformNormal(new Vector3(Math.sin(leave.yaw), 0, Math.cos(leave.yaw)), world);
    const turn = Math.atan2(look.x, look.z) - Math.atan2(front.x, front.z);
    creature.x += step.x;
    creature.z += step.z;
    creature.renderX += step.x;
    creature.renderZ += step.z;
    creature.poseX = creature.renderX;
    creature.poseZ = creature.renderZ;
    creature.facing += turn;
    creature.renderFacing += turn;
    creature.footRoot = null;
    this.leaveSpot(creature);
  }

  pickSpot(creature) {
    if (creature.guard) return this.postSpot(creature);
    const camp = creature.type.camp;
    if (!camp) return null;
    const chore = creature.carrying ? null : this.fireSpot(creature);
    if (chore) return chore;
    const work = this.workSpot(creature);
    if (work || creature.carrying) return work;
    if (camp.fishing && Math.random() < this.fishingChance(camp.fishing)) {
      const pier = this.freeSpot(creature, 'fishing');
      if (pier) return pier;
    }
    if (Math.random() < (camp.counter || 0)) return this.freeSpot(creature, 'counter');
    const roll = Math.random();
    if (roll < camp.seat) return this.freeSpot(creature, 'seat');
    if (roll < camp.seat + (camp.visit || 0)) return this.freeSpot(creature, 'door');
    if (roll < camp.seat + (camp.visit || 0) + (camp.chair || 0)) return this.freeSpot(creature, 'chair');
    return null;
  }

  workSpot(creature) {
    if (!creature.type.camp.work || !this.campWork || creature.homeLevel !== 0) return null;
    const spot = this.campWork(creature);
    if (!spot || (!creature.carrying && creature.badSpot && creature.badSpot.key === spot.key && this.now < creature.badSpot.until)) return null;
    return { kind: 'work', ...spot };
  }

  fishingChance({ hours, chance, otherwise }) {
    const time = this.dayTimeAt ? this.dayTimeAt() : 0;
    return hours.some(([from, to]) => time >= from && time < to) ? chance : otherwise;
  }

  npcDrinks(creature) {
    const after = creature.type.npc && creature.type.npc.drinkAfter;
    return !after || Boolean(this.questDone && this.questDone(after));
  }

  firesToTend(creature) {
    const keeper = creature.type.camp && creature.type.camp.keepFire;
    if (!keeper || !this.fireChores || creature.homeLevel !== 0) return [];
    return this.fireChores(keeper).map((fire) => ({
      ...fire,
      chore: fire.lit ? (fire.fuel < keeper.below && fire.canFeed ? 'feed' : null) : (fire.canLight ? 'light' : null),
      spotKey: `tend|${fire.key}`,
    })).filter((fire) => fire.chore
      && Math.hypot(fire.x - creature.postX, fire.z - creature.postZ) <= keeper.reach
      && !this.spotTaken(fire.spotKey));
  }

  fireSpot(creature) {
    const keeper = creature.type.camp.keepFire;
    for (const fire of this.firesToTend(creature)) {
      const from = Math.atan2(creature.x - fire.x, creature.z - fire.z);
      for (const turn of CHORE_TURNS) {
        const angle = from + turn;
        const x = fire.x + Math.sin(angle) * keeper.stand;
        const z = fire.z + Math.cos(angle) * keeper.stand;
        if (!this.canStand(x, z, 0) || (this.objectInWay && this.objectInWay(x, z, SPOT_BODY, 0))) continue;
        return { kind: 'fire', key: fire.spotKey, x, z, facing: angle + Math.PI, chore: fire.chore, fireKey: fire.key };
      }
    }
    return null;
  }

  beginChore(creature, spot) {
    const rig = creature.type.rig;
    const length = rig && rig.choreLength ? rig.choreLength(creature.rig, spot.chore) : 0;
    creature.chore = { kind: spot.chore, fireKey: spot.fireKey, time: 0, done: false, length: length || CHORE_FALLBACK };
    creature.timer = creature.chore.length;
  }

  doChore(creature, dt) {
    const chore = creature.chore;
    const keeper = creature.type.camp.keepFire;
    chore.time += dt;
    if (!chore.done && chore.time >= chore.length * keeper.hit[chore.kind]) {
      chore.done = true;
      if (this.onFireChore) this.onFireChore(chore.fireKey, keeper.fuel);
    }
    if (chore.time < chore.length) return;
    this.leaveSpot(creature);
    creature.timer = randomBetween(CHORE_REST[0], CHORE_REST[1]);
  }

  postSpot(creature) {
    const key = `post|${creature.slotKey}`;
    if (creature.postFacing !== null) return { kind: 'post', key, x: creature.postX, z: creature.postZ, facing: creature.postFacing };
    let facing = null;
    let nearest = Infinity;
    const reach = creature.type.camp ? creature.type.camp.reach : NOISE_WAKE_RANGE;
    for (const spot of this.campSpots ? this.campSpots() : []) {
      if (!Number.isFinite(spot.centerX)) continue;
      const away = Math.hypot(creature.postX - spot.centerX, creature.postZ - spot.centerZ);
      if (away > reach || away >= nearest || away < 0.01) continue;
      nearest = away;
      facing = Math.atan2(creature.postX - spot.centerX, creature.postZ - spot.centerZ);
    }
    return { kind: 'post', key, x: creature.postX, z: creature.postZ, facing };
  }

  spotTaken(key) {
    return [...this.creatures, ...this.npcs].some((other) => other.spot && other.health > 0 && other.spot.key === key);
  }

  bedOwners(beds) {
    const pairs = [];
    for (const npc of this.npcs) {
      const { camp, sleeps } = npc.type;
      if (!camp || !sleeps || npc.guard || npc.homeLevel !== 0) continue;
      for (const bed of beds) {
        const away = Math.hypot(bed.x - npc.postX, bed.z - npc.postZ);
        if (away <= camp.reach) pairs.push({ npc, key: bed.key, away });
      }
    }
    const owners = new Map();
    const housed = new Set();
    for (const { npc, key } of pairs.sort((first, second) => first.away - second.away)) {
      if (owners.has(key) || housed.has(npc)) continue;
      owners.set(key, npc);
      housed.add(npc);
    }
    return owners;
  }

  freeSpot(creature, kind) {
    const camp = creature.type.camp;
    if (!camp || !this.campSpots || creature.homeLevel !== 0) return null;
    const taken = new Set([...this.creatures, ...this.npcs].filter((other) => other !== creature && other.spot && other.health > 0).map((other) => other.spot.key));
    const bad = creature.badSpot && this.now < creature.badSpot.until ? creature.badSpot.key : null;
    const reach = (spot) => Math.hypot(spot.x - creature.postX, spot.z - creature.postZ);
    const options = this.campSpots().map((spot) => this.sitPlace(creature, spot)).filter((spot) => spot.kind === kind
      && spot.key !== bad
      && !taken.has(spot.key)
      && reach(spot) <= camp.reach
      && this.canStand(spot.x, spot.z, 0)
      && (spot.lie || !(this.objectInWay && this.objectInWay(spot.x, spot.z, spot.sit ? SIT_BODY : SPOT_BODY, 0))));
    if (!options.length) return null;
    if (kind === 'bed') return options.reduce((best, spot) => (reach(spot) < reach(best) ? spot : best));
    return options[Math.floor(Math.random() * options.length)];
  }

  sleepingHours(creature) {
    return !creature.onErrand && !creature.carrying && this.bedtime(creature);
  }

  bedtime(creature) {
    const sleeps = creature.type.sleeps;
    if (!sleeps || creature.guard || !this.dayTimeAt) return false;
    const day = this.dayTimeAt();
    if (!Number.isFinite(day)) return false;
    if (!Number.isFinite(creature.sleepShift)) creature.sleepShift = (Math.random() * 2 - 1) * (sleeps.spread || 0);
    const time = (((day - creature.sleepShift) % 1) + 1) % 1;
    return sleeps.from > sleeps.to ? time >= sleeps.from || time < sleeps.to : time >= sleeps.from && time < sleeps.to;
  }

  beginLeash(creature) {
    creature.leashed = true;
    creature.engaged = false;
    creature.rallyLeader = null;
    creature.attackKind = null;
    creature.searching = false;
    creature.mode = 'roam';
    creature.targetX = creature.homeX;
    creature.targetZ = creature.homeZ;
    creature.timer = randomBetween(4, 8);
    this.playSound(creature, 'giveUp');
  }

  idleBusy(creature) {
    const rig = creature.type.rig;
    return Boolean(rig && rig.busy && creature.rig && rig.busy(creature.rig));
  }

  seesPlayerNow(creature) {
    if (!this.seesPlayer) return true;
    if (this.now < (creature.sightCheckAt || 0)) return Boolean(creature.seesPlayerCached);
    creature.sightCheckAt = this.now + SIGHT_HOLD;
    const sees = Boolean(this.seesPlayer(creature));
    if (sees) creature.sawPlayerAt = this.now;
    creature.seesPlayerCached = sees || (creature.mode === 'chase' && this.now - (creature.sawPlayerAt ?? -Infinity) < CHASE_MEMORY);
    return creature.seesPlayerCached;
  }

  beginSearch(creature, search, full = false) {
    creature.rallyLeader = null;
    creature.engaged = false;
    creature.mode = 'confused';
    creature.timer = creature.type.confusedSeconds || 1.4;
    const known = Boolean(search)
      && Number.isFinite(creature.lastSeenX)
      && Number.isFinite(creature.lastSeenZ)
      && creature.lastSeenLevel === creature.level;
    const share = creature.type.searchShare;
    const shares = Number.isFinite(share) ? [share] : full ? [1] : [SEARCH_SHARE, 1];
    const spot = known ? this.searchSpot(creature, shares) : null;
    creature.searching = Boolean(spot);
    if (spot) {
      creature.searchX = spot.x;
      creature.searchZ = spot.z;
    }
    creature.searchUntil = this.now + SEARCH_PATIENCE * (full ? 2 : 1);
    creature.pathClock = 0;
    this.playSound(creature, 'search');
  }

  searchSpot(creature, shares) {
    for (const share of shares) {
      const x = creature.x + (creature.lastSeenX - creature.x) * share;
      const z = creature.z + (creature.lastSeenZ - creature.z) * share;
      if (this.outOfLeash(creature, x, z)) continue;
      const cells = this.searchRoute(creature, x, z, creature.level, ROUTE_GOAL_RINGS, false);
      if (!cells || !this.routeInLeash(creature, cells)) continue;
      const end = cells[cells.length - 1];
      return { x: end.i * CELL_SIZE, z: end.j * CELL_SIZE };
    }
    return null;
  }

  beginAlert(creature, seconds, call = 'alert') {
    creature.mode = 'alert';
    creature.timer = randomBetween(seconds[0], seconds[1]);
    creature.alertCallAt = creature.timer * ALERT_CALL_SHARE;
    creature.wardAt = this.wardReady(creature, true) ? this.now + creature.type.ward.windup : 0;
    this.playSound(creature, creature.type.sounds && creature.type.sounds[call] ? call : 'alert');
    this.makeNoise(creature);
  }

  wardReady(creature, fighting) {
    const ward = creature.type.ward;
    if (!this.wardSpell(creature)) return false;
    if (creature.wardUntil === null) {
      if (fighting) return true;
      creature.wardUntil = this.now - Math.random() * ward.calmPause;
    }
    return this.now >= creature.wardUntil + (fighting ? ward.fightPause : ward.calmPause);
  }

  calmWardDue(creature) {
    if (creature.engaged || creature.leashed || creature.seated) return false;
    const rig = creature.type.rig;
    if (rig && rig.sitting && creature.rig && rig.sitting(creature.rig)) return false;
    return this.wardReady(creature, false);
  }

  wardSpell(creature) {
    const ward = creature && creature.type.ward;
    return ward ? getSpell(ward.spell) : null;
  }

  wardActive(creature) {
    return Boolean(this.wardSpell(creature)) && creature.wardUntil !== null && this.now < creature.wardUntil;
  }

  armorOf(creature) {
    const base = creatureStat(creature.type, creature.tier, 'armor');
    return this.wardActive(creature) ? base + this.wardSpell(creature).armor : base;
  }

  beginWard(creature, player, gap) {
    creature.mode = 'ward';
    creature.attackKind = null;
    creature.wardCast = false;
    creature.timer = creature.type.ward.windup + creature.type.ward.recover;
    if (player && gap > 0.001) creature.facing = Math.atan2(player.x - creature.x, player.z - creature.z);
    this.playSound(creature, 'wardCast');
  }

  raiseWard(creature) {
    const spell = this.wardSpell(creature);
    creature.wardUntil = this.now + spell.seconds;
    this.spellSound(creature, spell, 'up');
  }

  spellSound(creature, spell, kind) {
    const key = spell && spell.sounds ? spell.sounds[kind] : null;
    if (key && this.onSound) this.onSound(key, creature);
  }

  updateWard(creature, seconds) {
    const spell = this.wardSpell(creature);
    if (!spell) return;
    const on = this.wardActive(creature);
    if (creature.wardShown && !on) this.spellSound(creature, spell, 'fade');
    creature.wardShown = on;
    if (!creature.wardEffect) {
      if (!on) return;
      creature.wardEffect = createArcaneWard(creature.holder, creature.bodyHeight);
    }
    if (creature.wardHit) {
      creature.wardEffect.flash(creature.wardHit);
      this.spellSound(creature, spell, 'hit');
    }
    creature.wardHit = false;
    creature.wardEffect.update(seconds, on);
  }

  updateWardFades(seconds) {
    if (!this.wardFades.length) return;
    this.wardFades = this.wardFades.filter((fade) => {
      fade.update(seconds, false);
      if (!fade.done()) return true;
      fade.dispose();
      return false;
    });
  }

  beginAggro(creature, seconds, reachable = true) {
    const fighting = creature.engaged || Boolean(creature.foe) || (creature.mode === 'confused' && creature.searching);
    if ((creature.type.noWarning || fighting) && reachable) {
      this.beginCharge(creature);
      return;
    }
    this.beginAlert(creature, seconds);
  }

  beginBury(creature) {
    creature.mode = 'burying';
    creature.timer = creature.emergeSeconds;
    creature.buried = true;
    creature.emergeProgress = 1;
    this.playSound(creature, 'dig');
    if (this.onDig) this.onDig(creature);
  }

  beginCharge(creature) {
    this.engage(creature);
    creature.mode = 'chase';
  }

  engage(creature) {
    creature.rallyLeader = null;
    if (creature.engaged) return;
    creature.engaged = true;
    creature.markTimer = COMBAT_MARK_SECONDS;
    this.playSound(creature, 'charge');
    this.makeNoise(creature);
  }

  biteReaches(creature, player) {
    if (!player || this.heightGap(creature, player) > ATTACK_HEIGHT) return false;
    if (this.crossesWall(creature.x, creature.z, player.x, player.z, creature.level || 0, this.footY(creature))) return false;
    const dx = player.x - creature.x;
    const dz = player.z - creature.z;
    const distance = Math.hypot(dx, dz);
    if (distance - this.playerRadius > creature.type.biteRange) return false;
    if (distance <= this.playerRadius) return true;
    const arc = this.meleeOf(creature).arc * Math.PI / 180;
    const turn = Math.abs(angleGap(creature.facing, Math.atan2(dx, dz)));
    return turn <= arc / 2 + Math.asin(Math.min(1, this.playerRadius / distance));
  }

  meleeOf(creature) {
    const type = creature.type;
    const list = type.meleeAttacks;
    const pick = Array.isArray(list) && Number.isInteger(creature.meleeIndex) ? list[creature.meleeIndex] || null : null;
    const own = (key, fallback) => (pick && Number.isFinite(pick[key]) ? pick[key] : fallback);
    return {
      windup: own('windup', type.biteWindup),
      recover: own('recover', type.biteRecover),
      lunge: Math.max(0, own('lunge', Number.isFinite(type.biteLunge) ? type.biteLunge : 0)),
      lungeSeconds: own('lungeSeconds', LUNGE_SECONDS),
      arc: own('arc', Number.isFinite(type.biteArc) ? type.biteArc : 90),
      damage: own('damage', 1),
      venom: Boolean(pick?.venom),
    };
  }

  lunge(creature, player, dt) {
    const type = creature.type;
    const nose = creatureLength(type) * creatureScale(type, creature.tier) / 2;
    const gap = Number.isFinite(type.lungeGap) ? type.lungeGap : 0;
    if (player && Math.hypot(player.x - creature.x, player.z - creature.z) <= nose + this.playerRadius + gap) {
      creature.lungeLeft = 0;
      return;
    }
    const startX = creature.x;
    const startZ = creature.z;
    const facing = creature.facing;
    const melee = this.meleeOf(creature);
    const speed = melee.lunge / Math.min(melee.windup, melee.lungeSeconds);
    this.walkTo(creature, startX + Math.sin(facing) * creature.lungeLeft, startZ + Math.cos(facing) * creature.lungeLeft, speed, dt);
    creature.facing = facing;
    const moved = Math.hypot(creature.x - startX, creature.z - startZ);
    creature.lungeLeft = moved > 0.0001 ? Math.max(0, creature.lungeLeft - moved) : 0;
  }

  beginFlip(creature, player, gap, dt) {
    const flip = creature.type.flip;
    if (gap < 0.001 || gap >= creature.type.ranged.keepAway || this.now < (creature.flipReadyAt || 0)) return false;
    const away = Math.atan2(creature.x - player.x, creature.z - player.z);
    const x = creature.x + Math.sin(away) * flip.distance;
    const z = creature.z + Math.cos(away) * flip.distance;
    const leash = creature.type.leashRadius;
    if (leash && Math.hypot(x - creature.homeX, z - creature.homeZ) > leash) return false;
    if (!this.pathClear(creature.x, creature.z, x, z, creature.level || 0, this.footY(creature))) return false;
    creature.facing = turnToward(creature.facing, away + Math.PI, creature.type.turnRate * dt);
    if (gap >= flip.range) return true;
    creature.mode = 'flip';
    creature.timer = flip.seconds;
    creature.flipDir = away;
    creature.flipDone = 0;
    creature.flipReadyAt = this.now + flip.cooldown;
    this.playSound(creature, 'flip');
    return true;
  }

  flipStep(creature, dt) {
    const flip = creature.type.flip;
    const span = flip.to - flip.from;
    const liftAt = ((flip.air[0] - flip.from) / span) * flip.seconds;
    const landAt = ((flip.air[1] - flip.from) / span) * flip.seconds;
    const share = Math.min(1, Math.max(0, (flip.seconds - creature.timer - liftAt) / (landAt - liftAt)));
    const step = flip.distance * share * share * (3 - 2 * share) - creature.flipDone;
    if (step <= 0.0001 || dt <= 0) return;
    const facing = creature.facing;
    const startX = creature.x;
    const startZ = creature.z;
    const left = flip.distance - creature.flipDone;
    this.walkTo(creature, startX + Math.sin(creature.flipDir) * left, startZ + Math.cos(creature.flipDir) * left, step / dt, dt);
    creature.facing = facing;
    creature.walking = false;
    const moved = Math.hypot(creature.x - startX, creature.z - startZ);
    creature.flipDone = moved > step * 0.3 ? creature.flipDone + step : flip.distance;
  }

  beginGrave(creature, player) {
    const { grave } = creature.type;
    const { x, y, z } = player;
    this.beginCharge(creature);
    creature.mode = 'windup';
    creature.attackKind = 'grave';
    creature.timer = grave.windup;
    creature.graveAt = this.now + grave.cooldown;
    creature.graveTarget = { x, y: this.groundAt(x, z, creature.level, y), z, level: creature.level };
    creature.facing = Math.atan2(x - creature.x, z - creature.z);
    creature.lungeLeft = 0;
    this.playSound(creature, 'graveCast');
    this.onGrave?.(creature, creature.graveTarget, false);
  }

  releaseGrave(creature) {
    const { grave } = creature.type;
    const at = creature.graveTarget;
    creature.mode = 'recover';
    creature.timer = grave.recover;
    creature.cooldown = grave.recover;
    creature.graveTarget = null;
    if ((this.playerLevel?.() ?? 0) !== at.level) return;
    this.onGrave?.(creature, at, true);
    this.playSound(creature, 'shotHit', at);
    const player = this.playerAt?.();
    if (!player || Math.hypot(player.x - at.x, player.z - at.z) > grave.radius
      || Math.abs(player.y - at.y) > ATTACK_HEIGHT
      || this.crossesWall(at.x, at.z, player.x, player.z, at.level, at.y)) return;
    this.onBite?.(creature, grave.damage, false, grave.damageType, false, { freeze: grave.freeze });
  }

  beginShot(creature, player, gap, heightGap, close = false) {
    const ranged = creature.type.ranged;
    if (!ranged || creature.cooldown > 0 || gap > ranged.range || (gap < ranged.minRange && !close)) return false;
    if (heightGap > ranged.heightLimit) return false;
    if (this.crossesWall(creature.x, creature.z, player.x, player.z, creature.level || 0, this.footY(creature))) return false;
    this.beginCharge(creature);
    creature.mode = 'windup';
    creature.attackKind = 'shot';
    creature.timer = ranged.windup;
    creature.lungeLeft = 0;
    creature.facing = Math.atan2(player.x - creature.x, player.z - creature.z);
    return true;
  }

  keepDistance(creature, player, gap, dt, aggro = Infinity) {
    const ranged = creature.type.ranged;
    const reloading = Number.isFinite(ranged.reloadAway) && creature.cooldown > 0 && creature.attackKind === 'shot';
    const ownSpace = ranged.keepAway || 0;
    const keepAway = reloading ? Math.max(ownSpace, ranged.reloadAway) : ownSpace;
    const backing = creature.retreating && gap < keepAway + RETREAT_MARGIN;
    creature.retreating = (gap < keepAway || backing) && this.now >= creature.corneredUntil;
    if (creature.retreating) {
      const away = Math.atan2(creature.x - player.x, creature.z - player.z);
      const speed = creature.type.walkSpeed * creature.tier.speed * (creature.type.chaseBoost || 1);
      const leash = creature.type.leashRadius;
      const turn = RETREAT_TURNS.find((offset) => {
        const x = creature.x + Math.sin(away + offset) * RETREAT_STEP;
        const z = creature.z + Math.cos(away + offset) * RETREAT_STEP;
        if (leash && Math.hypot(x - creature.homeX, z - creature.homeZ) > leash) return false;
        return this.pathClear(creature.x, creature.z, x, z, creature.level || 0, this.footY(creature));
      });
      if (turn !== undefined) {
        const startX = creature.x;
        const startZ = creature.z;
        this.walkTo(creature, startX + Math.sin(away + turn) * RETREAT_STEP, startZ + Math.cos(away + turn) * RETREAT_STEP, speed, dt);
        const moved = Math.hypot(creature.x - startX, creature.z - startZ) > speed * dt * 0.3;
        creature.retreatStuck = moved ? 0 : creature.retreatStuck + dt;
      } else {
        creature.retreatStuck += dt;
      }
      if (creature.retreatStuck > CORNERED_SECONDS) {
        creature.retreatStuck = 0;
        creature.corneredUntil = this.now + CORNERED_HOLD;
      }
      return true;
    }
    const hold = Math.min(ranged.range * (reloading ? 1 : ranged.holdShare), aggro - HOLD_MARGIN);
    if ((gap < (keepAway || ranged.minRange) && !reloading) || gap > hold) return false;
    if (gap > 0.001) creature.facing = turnToward(creature.facing, Math.atan2(player.x - creature.x, player.z - creature.z), creature.type.turnRate * dt);
    return true;
  }

  fireShot(creature, player) {
    if (!player) return;
    const ranged = creature.type.ranged;
    const rig = creature.type.rig;
    const muzzle = rig && rig.muzzle ? rig.muzzle(creature.rig) : null;
    const from = muzzle || { x: creature.x, y: this.footY(creature) + creature.pickHeight * 2 * SHOT_FROM_SHARE, z: creature.z };
    const gravity = Number.isFinite(ranged.gravity) ? ranged.gravity : SHOT_GRAVITY;
    const aimY = (Number.isFinite(player.y) ? player.y : this.footY(creature)) + (Number.isFinite(ranged.aimHeight) ? ranged.aimHeight : SHOT_AIM_HEIGHT);
    const flat = Math.max(0.001, Math.hypot(player.x - from.x, player.z - from.z));
    const flight = flat / ranged.speed;
    const heading = Math.atan2(player.x - from.x, player.z - from.z) + (Math.random() - 0.5) * 2 * ranged.spread;
    const projectile = (PROJECTILES[ranged.projectile] || createDart)(this.s, from.x, from.y, from.z, creature.level || 0, ranged.look);
    if (projectile.source && this.onLightSource) this.onLightSource(projectile.source, true);
    const shot = {
      creature,
      projectile,
      x: from.x,
      y: from.y,
      z: from.z,
      vx: Math.sin(heading) * ranged.speed,
      vy: (aimY - from.y) / flight + 0.5 * gravity * flight,
      gravity,
      vz: Math.cos(heading) * ranged.speed,
      left: (ranged.range * 1.5) / ranged.speed,
      flown: 0,
      stuck: 0,
      since: 0,
      fresh: true,
      level: creature.level || 0,
    };
    if (ranged.groundMark) shot.mark = this.shotLanding(shot, flat);
    this.shots.push(shot);
  }

  shotLanding(shot, reach) {
    let { x, y, z, vy } = shot;
    for (let time = SHOT_MARK_STEP; time <= shot.left; time += SHOT_MARK_STEP) {
      vy -= shot.gravity * SHOT_MARK_STEP;
      const nextX = x + shot.vx * SHOT_MARK_STEP;
      const nextY = y + vy * SHOT_MARK_STEP;
      const nextZ = z + shot.vz * SHOT_MARK_STEP;
      const ground = this.groundAt(nextX, nextZ, shot.level, nextY);
      const arrived = Math.hypot(nextX - shot.x, nextZ - shot.z) >= reach;
      if (arrived || this.crossesWall(x, z, nextX, nextZ, shot.level, y) || (Number.isFinite(ground) && nextY <= ground)) {
        return { x: nextX, y: nextY, z: nextZ, seconds: time };
      }
      x = nextX;
      y = nextY;
      z = nextZ;
    }
    return { x, y, z, seconds: shot.left };
  }

  shotMarks() {
    const marks = [];
    for (const creature of this.creatures) {
      if (creature.dead || creature.unseen || creature.mode !== 'windup' || creature.attackKind !== 'shot' || !creature.aimAt) continue;
      if (!creature.type.ranged || !creature.type.ranged.groundMark) continue;
      marks.push({ ...creature.aimAt, level: creature.level || 0, flying: false, progress: 0 });
    }
    for (const shot of this.shots) {
      if (!shot.mark || shot.stuck > 0) continue;
      marks.push({ x: shot.mark.x, y: shot.mark.y, z: shot.mark.z, level: shot.level, flying: true, progress: Math.min(1, shot.flown / Math.max(0.01, shot.mark.seconds)) });
    }
    return marks;
  }

  shotMeshes() {
    return this.shots.flatMap((shot) => (shot.projectile.meshes ? shot.projectile.meshes() : []));
  }

  dropShot(shot) {
    if (shot.projectile.source && this.onLightSource) this.onLightSource(shot.projectile.source, false);
    shot.projectile.dispose();
  }

  moveShots(dt, player) {
    if (!this.shots.length) return;
    const kept = [];
    for (const shot of this.shots) {
      shot.since = 0;
      if (shot.fresh) {
        shot.fresh = false;
        kept.push(shot);
        continue;
      }
      if (shot.stuck > 0) {
        shot.stuck -= dt;
        if (shot.stuck > 0) kept.push(shot);
        else this.dropShot(shot);
        continue;
      }
      const result = this.flyShot(shot, dt, player);
      const splash = result === 'hit' && shot.projectile.splash;
      if ((result === 'hit' && !splash) || (result === 'flying' && shot.left <= 0)) {
        this.dropShot(shot);
        continue;
      }
      if (result === 'stuck' || splash) {
        shot.stuck = SHOT_STUCK_SECONDS;
        const ground = this.groundAt(shot.x, shot.z, shot.level, shot.y);
        const floorY = Number.isFinite(ground) ? ground : shot.y;
        shot.projectile.stick(shot.x, floorY, shot.z, (x, z) => this.groundAt(x, z, shot.level, floorY + SHOT_GROUND_REACH));
        if (!splash) this.playSound(shot.creature, 'shotLand', { x: shot.x, z: shot.z });
      }
      kept.push(shot);
    }
    this.shots = kept;
  }

  flyShot(shot, dt, player) {
    shot.left -= dt;
    shot.flown += dt;
    const step = dt / SHOT_STEPS;
    for (let index = 0; index < SHOT_STEPS; index += 1) {
      shot.vy -= shot.gravity * step;
      const nextX = shot.x + shot.vx * step;
      const nextY = shot.y + shot.vy * step;
      const nextZ = shot.z + shot.vz * step;
      if (player && this.shotHitsPlayer(nextX, nextY, nextZ, player)) {
        this.resolveShot(shot.creature, { x: nextX, z: nextZ });
        return 'hit';
      }
      const ground = this.groundAt(nextX, nextZ, shot.level, nextY);
      if (this.crossesWall(shot.x, shot.z, nextX, nextZ, shot.level, shot.y) || (Number.isFinite(ground) && nextY <= ground)) return 'stuck';
      shot.x = nextX;
      shot.y = nextY;
      shot.z = nextZ;
    }
    return 'flying';
  }

  shotHitsPlayer(x, y, z, player) {
    const feet = Number.isFinite(player.y) ? player.y : y;
    if (y < feet || y > feet + SHOT_PLAYER_HEIGHT) return false;
    return Math.hypot(player.x - x, player.z - z) <= this.playerRadius;
  }

  resolveShot(creature, at = null) {
    const ranged = creature.type.ranged;
    const attack = creatureStat(creature.type, creature.tier, 'attack');
    const defense = this.defenseAt ? this.defenseAt() : 0;
    const quality = rollQuality(attack, defense);
    const damage = (creature.tier.shot ?? ranged.damage) * qualityMultiplier(quality);
    const poison = creaturePoison(creature.type, creature.tier);
    if (poison && quality === 'graze') poison.damage *= GRAZE_MULTIPLIER;
    this.playSound(creature, 'shotHit', at);
    if (this.onBite) this.onBite(creature, damage, quality === 'crit', ranged.damageType || null, quality === 'graze', { poison, chill: ranged.chill || null });
  }

  updateShots(seconds) {
    for (const shot of this.shots) {
      if (shot.stuck > 0) continue;
      shot.since = Math.min(shot.since + seconds, SHOT_RENDER_AHEAD);
      const speed = Math.hypot(shot.vx, shot.vy, shot.vz) || 1;
      shot.projectile.place(
        shot.x + shot.vx * shot.since, shot.y + shot.vy * shot.since, shot.z + shot.vz * shot.since,
        shot.vx / speed, shot.vy / speed, shot.vz / speed,
      );
    }
  }

  beginKnock(creature, fromX, fromZ) {
    const knock = creature.type.knockdown;
    creature.mode = 'knocked';
    creature.attackKind = null;
    creature.engaged = true;
    creature.timer = knock.seconds;
    creature.knockLeft = knock.push;
    creature.knockDir = Math.atan2(creature.x - fromX, creature.z - fromZ);
    creature.facing = Math.atan2(fromX - creature.x, fromZ - creature.z);
  }

  knockBack(creature, dt) {
    const facing = creature.facing;
    const startX = creature.x;
    const startZ = creature.z;
    const speed = creature.type.knockdown.push / KNOCK_PUSH_SECONDS;
    this.walkTo(creature, startX + Math.sin(creature.knockDir) * creature.knockLeft, startZ + Math.cos(creature.knockDir) * creature.knockLeft, speed, dt);
    creature.facing = facing;
    creature.walking = false;
    const moved = Math.hypot(creature.x - startX, creature.z - startZ);
    creature.knockLeft = moved > 0.0001 ? Math.max(0, creature.knockLeft - moved) : 0;
  }

  biteView(creature) {
    if (!creature || creature.mode !== 'windup' || creature.dead || creature.attackKind === 'shot' || creature.attackKind === 'grave') return null;
    const melee = this.meleeOf(creature);
    const windup = melee.windup > 0 ? melee.windup : 1;
    const arc = melee.arc * Math.PI / 180;
    return { reach: creature.type.biteRange + this.playerRadius + (creature.lungeLeft || 0), arc, facing: creature.facing, progress: Math.max(0, Math.min(1, 1 - creature.timer / windup)), warn: creature.timer <= BITE_WARN };
  }

  resolveBite(creature, player) {
    if (!player) return;
    if (!this.biteReaches(creature, player)) {
      if (!player.npc && this.onBiteMiss) this.onBiteMiss(creature);
      return;
    }
    if (player.npc) {
      const blow = this.biteRoll(creature, creatureStat(player.npc.type, player.npc.tier, 'defense'), this.meleeOf(creature).damage);
      this.woundNpc(player.npc, creature, blow.damage, blow.quality);
      return;
    }
    this.landBlow(creature, this.meleeOf(creature).damage);
  }

  biteRoll(creature, defense, power) {
    const quality = rollQuality(creatureStat(creature.type, creature.tier, 'attack'), defense);
    const bite = creatureStat(creature.type, creature.tier, 'bite');
    return { quality, damage: bite * qualityMultiplier(quality) * power };
  }

  landBlow(creature, power) {
    const { quality, damage } = this.biteRoll(creature, this.defenseAt ? this.defenseAt() : 0, power);
    const damageType = (creature.tier && creature.tier.damageType) || creature.type.damageType || null;
    const wound = creature.tier?.bleed;
    const bleed = wound && quality !== 'graze' && Math.random() < wound.chance ? wound : null;
    const poison = this.meleeOf(creature).venom ? creaturePoison(creature.type, creature.tier) : null;
    if (poison && quality === 'graze') poison.damage *= GRAZE_MULTIPLIER;
    if (this.onBite) this.onBite(creature, damage, quality === 'crit', damageType, quality === 'graze', { bleed, poison });
  }

  idleCall(creature, dt) {
    const range = creature.type.idleCallSeconds;
    if (!Array.isArray(range) || (creature.mode !== 'idle' && creature.mode !== 'roam')) return;
    if (!Number.isFinite(creature.callTimer)) creature.callTimer = randomBetween(range[0], range[1]);
    creature.callTimer -= dt;
    if (creature.callTimer > 0) return;
    creature.callTimer = randomBetween(range[0], range[1]);
    this.playSound(creature, 'idle');
  }

  playSound(creature, kind, at = null) {
    const key = creature && creature.type.sounds ? creature.type.sounds[kind] : null;
    if (!key || !this.onSound) return;
    this.onSound(key, creature, at);
  }

  walkTo(creature, targetX, targetZ, speed, dt, arrive = ARRIVE) {
    const dx = targetX - creature.x;
    const dz = targetZ - creature.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= arrive) return true;
    const dirX = dx / distance;
    const dirZ = dz / distance;
    const step = Math.min(distance, speed * dt);
    const heading = Math.atan2(dirX, dirZ);
    const relaxed = !creature.pathLost && !this.canStand(creature.x, creature.z, creature.level)
      && (creature.stuckTime || 0) > STUCK_ESCAPE_SECONDS;
    let moved = false;
    for (const offset of SLIDE_ANGLES) {
      const turn = heading + offset;
      const tryX = creature.x + Math.sin(turn) * step;
      const tryZ = creature.z + Math.cos(turn) * step;
      if (!this.canStep(creature, tryX, tryZ, relaxed)) continue;
      this.placeAt(creature, tryX, tryZ);
      moved = true;
      break;
    }
    if (!moved) {
      creature.stuckTime = (creature.stuckTime || 0) + dt;
      return false;
    }
    const progress = distance - Math.hypot(targetX - creature.x, targetZ - creature.z);
    creature.stuckTime = progress < step * 0.15 ? (creature.stuckTime || 0) + dt : 0;
    creature.walking = true;
    creature.facing = turnToward(creature.facing, Math.atan2(dirX, dirZ), creature.type.turnRate * dt);
    return false;
  }

  update(dt) {
    if (!this.creatures.length && !this.npcs.length && !this.corpses.length && !this.shots.length) return;
    const seconds = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    const blend = 1 - Math.pow(RENDER_SMOOTHING, seconds);
    const sinceTick = this.sinceTick ? this.sinceTick() : 0;
    this.hoverTime += seconds;
    this.advanceThinking(THINK_SLICE_MS);
    this.preparePaths();
    const head = this.playerHead?.();
    for (const creature of [...this.creatures, ...this.npcs]) {
      creature.renderX += (creature.x - creature.renderX) * blend;
      creature.renderZ += (creature.z - creature.renderZ) * blend;
      const turnSpeed = creature.mode === 'emerging' ? EMERGE_TURN_SPEED : creature.type.npc ? creature.type.turnRate : TURN_SPEED;
      creature.renderFacing = turnToward(creature.renderFacing, creature.facing, turnSpeed * seconds);
      let faceGap = creature.facing - creature.renderFacing;
      while (faceGap > Math.PI) faceGap -= Math.PI * 2;
      while (faceGap < -Math.PI) faceGap += Math.PI * 2;
      const turning = Math.abs(faceGap) > TURN_STEP_GAP;
      const moved = Math.hypot(creature.renderX - creature.poseX, creature.renderZ - creature.poseZ);
      creature.poseX = creature.renderX;
      creature.poseZ = creature.renderZ;
      creature.angling = Boolean(creature.type.camp && creature.type.camp.fishing) && this.standingAt(creature, 'fishing');
      const pose = creature.type.rig
        ? creature.type.rig.pose(creature.rig, seconds * creature.pace, {
          mode: this.shownMode(creature),
          unseen: creature.unseen,
          moving: creature.walking,
          moved,
          buried: creature.buried,
          emergeProgress: creature.emergeProgress,
          turning,
          leaving: creature.mode === 'idle' && creature.timer <= 0,
          sit: creature.seated && creature.mode === 'idle',
          drink: this.npcDrinks(creature),
          bed: creature.spot && creature.spot.lie ? bedHeight(creature.spot, creature.renderY) : (creature.type.groundBed ? 0 : null),
          talking: Boolean(creature.talkWith),
          lookAt: creature.watchesPlayer && !creature.unseen ? head : null,
          watchful: creature.type.npc?.watchful,
          lean: this.leaning(creature) ? creature.spot : null,
          fish: creature.angling ? creature.fishing : null,
          chore: creature.down ? 'kneel' : (creature.chore && creature.mode === 'idle' ? creature.chore.kind : creature.workChore || null),
          hammer: creature.hammering || null,
          carry: creature.carrying || null,
          armed: Boolean(creature.armed),
          draw: creature.draw ? { ...creature.draw, time: Math.min(creature.draw.time + sinceTick, creature.draw.length) } : null,
          strike: creature.strike ? { ...creature.strike.attack, time: Math.min(creature.strike.time + sinceTick, creature.strike.length), settle: creature.type.fight.settle } : null,
          facing: creature.renderFacing,
          x: creature.renderX,
          z: creature.renderZ,
          engaged: Boolean(creature.engaged),
          hit: Boolean(creature.hitPulse),
          attack: creature.attackKind === 'grave' ? 'shot' : creature.attackKind,
          cast: creature.attackKind === 'grave' ? creature.type.grave : null,
          attackIndex: creature.meleeIndex,
        })
        : null;
      creature.pendingPose = pose?.applyBones;
      creature.hitPulse = false;
      if (pose && pose.sound) this.playSound(creature, pose.sound);
      if (pose?.impact && this.onImpact) this.onImpact(creature, pose.impact);
      if (pose && pose.leave) this.leaveBed(creature, pose.leave);
      if (pose && pose.turn) {
        creature.facing = turnToward(creature.facing, creature.facing + pose.turn, Math.abs(pose.turn));
        creature.renderFacing += pose.turn;
      }
      if (pose && pose.trailNode !== undefined) {
        if (!creature.trail) creature.trail = new SwingTrail(this.s, creature.holder, TRAIL_SPEED);
        creature.trail.update(seconds, pose.trailNode, Boolean(pose.swinging));
      }
      if (creature.mode === 'emerging' && creature.emergeSeconds > 0) {
        creature.emergeProgress = Math.min(1, creature.emergeProgress + seconds * creature.pace / creature.emergeSeconds);
      } else if (creature.mode === 'burying' && creature.emergeSeconds > 0) {
        creature.emergeProgress = Math.max(0, creature.emergeProgress - seconds * creature.pace / creature.emergeSeconds);
      }
      const bob = pose && Number.isFinite(pose.bob) ? pose.bob : 0;
      creature.placeWait = (creature.placeWait || 0) + seconds;
      if (!creature.unseen || creature.placeWait >= UNSEEN_PLACE_SECONDS) {
        this.placeHolder(creature, bob, creature.placeWait);
        creature.placeWait = 0;
      }
      this.trackFeet(creature, seconds);
      this.updateWard(creature, seconds);
      this.measureOutline(creature);
      const rising = creature.mode === 'emerging';
      const hidden = creature.buried && !rising;
      const alert = creature.mode === 'alert' || creature.mode === 'rally';
      const combat = rising || ATTACK_MODES.includes(creature.mode) || (creature.mode === 'ward' && creature.engaged);
      const hovered = creature === this.hovered || creature === this.hoveredNpc;
      const talking = Boolean(creature.talkWith);
      const selected = creature === this.selected;
      const calm = !alert && !combat;
      const color = (selected || creature.type.npc) && calm ? OUTLINE_CALM : alert && !combat ? OUTLINE_GOLD : COMBAT_COLOR;
      const sensed = Boolean(this.sensed && this.sensed.has(creature));
      const goal = hidden || !this.outlinesShown ? 0 : alert || combat || hovered || talking || selected || sensed ? 1 : 0;
      const fade = OUTLINE_FADE_SPEED * seconds;
      creature.outlineLevel += Math.max(-fade, Math.min(fade, goal - creature.outlineLevel));
      const faint = sensed && calm && !hovered && !talking && !selected;
      const widthScale = combat ? OUTLINE_COMBAT_SCALE * 0.5 : alert ? 0.5 : faint ? OUTLINE_SENSED_SCALE : 1;
      const pulseSpeed = combat ? OUTLINE_COMBAT_SPEED : OUTLINE_PULSE_SPEED;
      this.applyOutline(creature, color, widthScale, pulseSpeed);
      this.updateMarker(creature, seconds);
    }
    this.updateCorpses(seconds);
    this.updateShots(seconds);
    this.updateWardFades(seconds);
  }

  trackFeet(creature, seconds) {
    const feet = creature.rig && creature.rig.feet;
    if (!this.onFootPlant || !Array.isArray(feet) || !feet.length || !(seconds > 0)) return;
    if (!creature.footTracks) creature.footTracks = feet.map(() => footTrack());
    const last = creature.footRoot;
    creature.footRoot = { x: creature.renderX, z: creature.renderZ };
    const body = last ? Math.hypot(creature.renderX - last.x, creature.renderZ - last.z) / seconds : 0;
    const hidden = creature.buried || creature.unseen || FOOT_HIDDEN_MODES.includes(creature.mode);
    if (hidden || body < FOOT_BODY_MIN) {
      creature.footTracks.forEach((track, index) => {
        const print = releaseFoot(track);
        track.prev = null;
        if (print && !hidden) this.onFootPlant(creature, print.x, print.z, this.footMirror(creature, index));
      });
      return;
    }
    feet.forEach((node, index) => {
      if (!node || node.isDisposed()) return;
      const spot = node.getAbsolutePosition();
      const print = trackFoot(creature.footTracks[index], { x: spot.x, z: spot.z }, seconds, body * FOOT_PLANT_RATIO);
      if (print) this.onFootPlant(creature, print.x, print.z, this.footMirror(creature, index));
    });
  }

  footMirror(creature, index) {
    const mirror = creature.rig && creature.rig.feetMirror;
    return Boolean(mirror && mirror[index]);
  }

  setSeen(creature, seen) {
    if (!creature || !creature.holder || creature.holder.isDisposed()) return;
    const unseen = !seen;
    if (Boolean(creature.unseen) === unseen) return;
    creature.unseen = unseen;
    if (seen && creature.pendingPose) {
      creature.pendingPose();
      creature.pendingPose = null;
    }
    creature.holder.setEnabled(seen);
    if (unseen && this.hovered === creature) this.hovered = null;
  }

  inFight(creature) {
    return Boolean(creature) && (Boolean(creature.engaged) || FIGHT_MODES.includes(creature.mode));
  }

  hasHealthBar(creature) {
    if (!this.barsShown || !creature.slotKey || creature.unseen || creature.buried || !(creature.tier?.health > 0)) return false;
    if (creature.type.npc) return creature.type.fight && (creature.armed || creature.health < creature.tier.health);
    return this.hovered === creature || creature.health < creature.tier.health;
  }

  healthBarTargets() {
    const out = [];
    for (const creature of [...this.creatures, ...this.npcs]) {
      if (this.hasHealthBar(creature)) out.push({ creature, ratio: creature.health / creature.tier.health });
    }
    return out;
  }

  isHostile(creature) {
    return Boolean(creature) && (HOSTILE_MODES.includes(creature.mode) || (creature.mode === 'ward' && creature.engaged));
  }

  hunterNear(player, level, reach) {
    return this.creatures.some((creature) => !creature.dead && !creature.buried && !creature.foe
      && (creature.level || 0) === level && (creature.engaged || ATTACK_MODES.includes(creature.mode))
      && Math.hypot(player.x - creature.x, player.z - creature.z) <= reach);
  }

  isPlayerInCombat(player) {
    if (!player) return false;
    return this.creatures.some((creature) => {
      if (!creature || creature.dead || creature.buried) return false;
      if (creature.foe || (!creature.engaged && !this.isHostile(creature))) return false;
      const bite = creature.type?.biteRange || 1.2;
      const gap = Math.hypot(player.x - creature.x, player.z - creature.z);
      return gap <= bite + 0.8;
    });
  }

  pickableMesh(mesh) {
    if (!this.pickOwner.has(mesh) && !this.meshes.has(mesh)) return false;
    const level = this.pointerLevel ? this.pointerLevel() : null;
    if (level === null) return true;
    const owner = this.pickOwner.get(mesh) || [...this.creatures, ...this.npcs].find((item) => item.meshes.includes(mesh));
    return !owner || (owner.level || 0) === level;
  }

  visibleMeshAt(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (!this.creatures.length && !this.npcs.length && !this.corpses.length) return null;
    const pick = this.s.pick(x, y, (mesh) => this.pickableMesh(mesh));
    if (!pick || !pick.hit) return null;
    const ground = this.groundDistanceAt ? this.groundDistanceAt(x, y) : Infinity;
    return pick.distance <= ground + PICK_GROUND_SLACK ? pick.pickedMesh : null;
  }

  hoverAt(mesh) {
    if (!this.creatures.length) this.hoveredCorpse = null;
    const owner = mesh ? this.pickOwner.get(mesh) : null;
    const creature = owner
      ? (this.creatures.includes(owner) && !owner.buried ? owner : null)
      : mesh ? this.creatures.find((item) => !item.buried && item.meshes.includes(mesh)) : null;
    this.hovered = creature || null;
    return creature || null;
  }

  clearHover() {
    this.hovered = null;
    this.hoveredNpc = null;
    this.hoveredCorpse = null;
  }

  measureOutline(creature) {
    if (creature.outlineUnits || creature.unseen || creature.buried) return;
    creature.outlineFrames = (creature.outlineFrames || 0) + 1;
    if (creature.outlineFrames < OUTLINE_MEASURE_FRAMES) return;
    const units = new Map();
    for (const mesh of creature.meshes || []) {
      const unit = outlineUnit(mesh);
      if (unit === null) return;
      units.set(mesh, unit);
    }
    creature.outlineUnits = units;
  }

  outlineUnitOf(creature, mesh) {
    const unit = creature.outlineUnits ? creature.outlineUnits.get(mesh) : null;
    return Number.isFinite(unit) ? unit : 1;
  }

  flashHit(creature, crit, graze) {
    const alpha = crit ? 0.55 : graze ? 0.14 : 0.32;
    this.hitFlashes.set(creature, { alpha, left: HIT_FLASH_SECONDS });
    for (const mesh of creature.bodyMeshes) {
      mesh.overlayColor = crit ? CRIT_COLOR : HIT_COLOR;
      mesh.overlayAlpha = alpha;
      mesh.renderOverlay = true;
    }
  }

  updateHitFlashes(dt, enabled) {
    for (const [creature, flash] of this.hitFlashes) {
      flash.left = enabled ? Math.max(0, flash.left - dt) : 0;
      for (const mesh of creature.bodyMeshes) {
        if (mesh.isDisposed()) continue;
        mesh.overlayAlpha = flash.alpha * flash.left / HIT_FLASH_SECONDS;
        if (!flash.left) mesh.renderOverlay = false;
      }
      if (!flash.left) this.hitFlashes.delete(creature);
    }
  }

  outlinedMeshes() {
    return this.creatures.flatMap((creature) => creature.meshes)
      .filter((mesh) => !mesh.metadata?.noOutline && !mesh.isAnInstance && mesh.material && mesh.subMeshes?.length);
  }

  applyOutline(creature, color, widthScale, pulseSpeed) {
    if (!creature || !creature.meshes) return;
    const level = creature.outlineLevel;
    const on = level > 0;
    const pulse = 0.5 + 0.5 * Math.sin(this.hoverTime * pulseSpeed);
    for (const mesh of creature.meshes) {
      if (mesh === creature.marker || mesh.metadata?.noOutline) continue;
      mesh.renderOutline = on;
      if (!on) continue;
      mesh.outlineColor = color;
      mesh.outlineWidth = (OUTLINE_WIDTH + OUTLINE_PULSE * pulse * level) * widthScale * this.outlineUnitOf(creature, mesh);
    }
  }

  updateMarker(creature, seconds) {
    const marker = creature.marker;
    if (!marker) return;
    creature.markTimer = Math.max(0, creature.markTimer - seconds);
    const rig = creature.type.rig;
    let icon = null;
    if (creature.mode === 'emerging') icon = creature.rallyLeader ? 'rally' : creature.foe ? null : 'bang';
    else if (!creature.buried) {
      if (this.stunned(creature)) icon = 'stun';
      else if (creature.mode === 'sleep') {
        if (!rig?.dozing || !creature.rig || rig.dozing(creature.rig)) icon = 'sleep';
      } else if (creature.mode === 'confused' || creature.preyWait > 0) icon = 'doubt';
      else if (creature.mode === 'rally') icon = 'rally';
      else if (!creature.foe && creature.mode === 'alert') icon = 'eye';
      else if (!creature.foe && creature.markTimer > 0) icon = 'bang';
    }
    marker.setEnabled(Boolean(icon));
    if (creature.markerIcon !== icon) {
      creature.markerIcon = icon;
      creature.markerAge = 0;
    }
    if (!icon) return;
    creature.markerAge += seconds;
    const age = creature.markerAge;
    setMarkerIcon(marker, this.s, icon, age);
    marker.rotation.z = icon === 'doubt' ? 0.16 * Math.sin(age * 5) : 0;
    if (icon !== 'sleep') marker.material.alpha = 1;
    const aboveBar = this.hasHealthBar(creature);
    if (icon === 'sleep') {
      const drift = (age * SLEEP_MARK_SPEED) % 1;
      marker.material.alpha = Math.min(SLEEP_MARK_ALPHA, drift * 7, (1 - drift) * 4);
      marker.scaling.setAll(0.6 + 0.4 * drift);
      if (aboveBar) {
        marker.position.set(0, creature.markHeight + MARK_ABOVE_BAR + drift * SLEEP_MARK_RISE, 0);
        return;
      }
      const head = rig && rig.sleepHead && creature.rig ? rig.sleepHead(creature.rig) : null;
      if (head && marker.parent) {
        marker.parent.getWorldMatrix().decompose(SLEEP_MARK_SCALE, SLEEP_MARK_TURN, SLEEP_MARK_AT);
        marker.position.set(
          (head.x - SLEEP_MARK_AT.x) / SLEEP_MARK_SCALE.x,
          (head.y - SLEEP_MARK_AT.y + SLEEP_MARK_ABOVE_HEAD + drift * SLEEP_MARK_RISE) / SLEEP_MARK_SCALE.y,
          (head.z - SLEEP_MARK_AT.z) / SLEEP_MARK_SCALE.z,
        );
        return;
      }
      marker.position.x = 0;
      marker.position.z = 0;
      marker.position.y = creature.markHeight * SLEEP_MARK_SHARE + drift * SLEEP_MARK_RISE;
      return;
    }
    const pop = icon === 'bang' ? Math.sin(Math.PI * Math.min(1, age / 0.25)) : 0;
    const pulse = 1 + Math.sin(age * MARK_SPEED) * MARK_PULSE + 0.18 * pop;
    const open = icon === 'eye' ? Math.min(1, 0.15 + age * 5) : 1;
    marker.scaling.set(pulse, pulse * open, pulse);
    const lift = aboveBar ? MARK_ABOVE_BAR : 0.06;
    marker.position.set(0, creature.markHeight + lift + Math.sin(age * MARK_SPEED * 0.7) * MARK_BOB + pop * 0.06, 0);
  }

  damage(creature, amount, now, blow = null) {
    if (!creature || creature.buried || !Number.isFinite(amount) || amount <= 0) return false;
    if (creature.health <= 0) return false;
    creature.health = Math.max(0, creature.health - amount);
    creature.foe = blow && blow.by ? blow.by : null;
    if (creature.foe) creature.provokedUntil = Math.max(creature.provokedUntil || 0, this.now + PACK_ANGER_SECONDS);
    if (blow && blow.quiet) return creature.health > 0 ? false : this.kill(creature, now);
    creature.hitPulse = true;
    if (blow && blow.armor > 0 && this.wardActive(creature)) creature.wardHit = { x: blow.fromX, z: blow.fromZ };
    const knocks = creature.health > 0 && Boolean((blow?.crit || blow?.knockdown) && creature.type.knockdown) && !creature.knockCooldown && creature.mode !== 'knocked' && !creature.leashed;
    this.playSound(creature, knocks && creature.type.sounds && creature.type.sounds.knock ? 'knock' : 'hit');
    if (creature.health > 0) {
      creature.giveUpUntil = 0;
      if (creature.mode === 'knocked' || creature.leashed) return false;
      const flinch = creature.type.flinch;
      if (knocks) this.beginKnock(creature, blow.fromX, blow.fromZ);
      else if (this.stunned(creature)) return false;
      else if (blow?.stun && !creature.stunCooldown && !STUN_IMMUNE_MODES.includes(creature.mode)) this.beginStun(creature, blow.stun.seconds);
      else if (creature.mode === 'flinch') return false;
      else if (blow?.interrupt && flinch && !creature.flinchCooldown && ['chase', 'windup', 'recover', 'alert'].includes(creature.mode)) {
        this.engage(creature);
        creature.mode = 'flinch';
        creature.attackKind = null;
        creature.lungeLeft = 0;
        creature.walking = false;
        creature.timer = flinch.seconds;
        creature.flinchCooldown = creature.type.poiseSeconds || flinch.cooldown;
        creature.stunCooldown = Math.max(creature.stunCooldown, creature.type.poiseSeconds || 0);
      }
      else if (creature.mode === 'ward') this.engage(creature);
      else if (creature.mode !== 'windup' && creature.mode !== 'flip' && !RUSH_MODES.includes(creature.mode)) this.beginCharge(creature);
      return false;
    }
    return this.kill(creature, now);
  }

  lodge(creature, itemKey) {
    if (!creature || !itemKey) return;
    const corpse = this.corpses.find((item) => item.creature === creature);
    const into = corpse ? (corpse.looted ? null : corpse.remaining) : (creature.lodged = creature.lodged || {});
    if (into) into[itemKey] = (into[itemKey] || 0) + 1;
  }

  dropTrail(creature) {
    if (!creature.trail) return;
    creature.trail.dispose();
    creature.trail = null;
  }

  burstWard(creature) {
    if (!creature.wardEffect) return;
    creature.wardEffect.burst();
    this.wardFades.push(creature.wardEffect);
    creature.wardEffect = null;
  }

  kill(creature, now) {
    const slot = creature && creature.slotKey ? this.slots.get(creature.slotKey) : null;
    if (!slot || slot.creature !== creature) return false;
    creature.health = 0;
    this.playSound(creature, 'death');
    this.makeNoise(creature);
    slot.deadAt = Number.isFinite(now) ? now : this.now;
    this.makeCorpse(creature);
    if (this.onRosterChange) this.onRosterChange();
    return true;
  }

  bodies() {
    return [...this.creatures, ...this.npcs, ...this.corpses.map((entry) => entry.creature).filter(Boolean)];
  }

  meshesBelowGround() {
    const meshes = [];
    for (const creature of this.bodies()) {
      if ((creature.level || 0) < 0) meshes.push(...(creature.meshes || []));
    }
    return meshes;
  }

  makeCorpse(creature) {
    if (!creature || creature.dead) return;
    this.dropTrail(creature);
    this.burstWard(creature);
    creature.dead = true;
    creature.mode = 'dead';
    creature.walking = false;
    creature.health = 0;
    if (creature.marker) creature.marker.setEnabled(false);
    for (const mesh of creature.meshes || []) mesh.renderOutline = false;
    this.creatures = this.creatures.filter((item) => item !== creature);
    if (this.hovered === creature) this.hovered = null;
    if (this.selected === creature) this.selected = null;
    if (this.hoveredCorpse === creature) this.hoveredCorpse = null;
    const slot = creature.slotKey ? this.slots.get(creature.slotKey) : null;
    if (slot && slot.creature === creature) slot.creature = null;
    const holder = creature.holder;
    if (!holder || holder.isDisposed()) return;
    if (creature.unseen) {
      creature.unseen = false;
      holder.setEnabled(true);
    }
    const remaining = rollLoot(creature.type, creature.tier);
    for (const [itemKey, amount] of Object.entries(creature.lodged || {})) remaining[itemKey] = (remaining[itemKey] || 0) + amount;
    creature.lodged = null;
    this.corpses.push({
      creature,
      age: 0,
      sinkAt: CORPSE_LIFETIME,
      tilt: 0,
      remaining,
      looted: false,
    });
  }

  updateCorpses(seconds) {
    this.cues = [];
    if (!this.corpses.length) return;
    const player = this.playerAt ? this.playerAt() : null;
    for (const entry of [...this.corpses]) {
      const creature = entry.creature;
      const holder = creature ? creature.holder : null;
      if (!holder || holder.isDisposed()) {
        this.corpses = this.corpses.filter((item) => item !== entry);
        continue;
      }
      entry.age += seconds;
      const fallSeconds = Number.isFinite(creature.type.deathSeconds) ? creature.type.deathSeconds : CORPSE_FALL;
      const roll = Number.isFinite(creature.type.deathRoll) ? creature.type.deathRoll : CORPSE_TILT;
      const backwards = Number.isFinite(creature.type.deathRoll);
      const fall = Math.min(1, entry.age / fallSeconds);
      const ease = fall * fall * (3 - 2 * fall);
      entry.tilt = roll * ease;
      if (backwards) holder.rotation.x = entry.tilt;
      else holder.rotation.z = entry.tilt;
      if (creature.type.rig) {
        const pose = creature.type.rig.pose(creature.rig, seconds, { mode: 'dead', moving: false });
        if (pose && pose.sound) this.playSound(creature, pose.sound);
      }
      holder.computeWorldMatrix(true);
      const bounds = holder.getHierarchyBoundingVectors(true);
      if (bounds) {
        creature.halfWidth = (bounds.max.x - bounds.min.x) / 2;
        creature.halfDepth = (bounds.max.z - bounds.min.z) / 2;
      }
      const ground = this.corpseGroundAt(creature);
      const offset = bounds ? bounds.min.y - holder.position.y : 0;
      const groundY = ground + CORPSE_GROUND_MARGIN - offset;
      const full = !entry.looted && entry.age < entry.sinkAt;
      const near = full && Boolean(player)
        && Math.hypot(player.x - creature.x, player.z - creature.z) <= PICKUP_REACH;
      const pointed = full && this.hoveredCorpse === creature;
      const hovered = this.outlinesShown && (pointed || (full && Boolean(this.sensed && this.sensed.has(creature))));
      const pulse = 0.5 + 0.5 * Math.sin(this.hoverTime * OUTLINE_PULSE_SPEED);
      for (const mesh of creature.meshes || []) {
        if (mesh.metadata?.noOutline) continue;
        mesh.renderOutline = hovered;
        if (!hovered) continue;
        mesh.outlineColor = OUTLINE_GOLD;
        mesh.outlineWidth = (pointed ? OUTLINE_WIDTH + OUTLINE_PULSE * pulse : OUTLINE_WIDTH * OUTLINE_SENSED_SCALE) * this.outlineUnitOf(creature, mesh);
      }
      if (near) {
        this.cues.push({
          x: (bounds.min.x + bounds.max.x) / 2,
          y: ground,
          z: (bounds.min.z + bounds.max.z) / 2,
          width: Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z),
          height: bounds.max.y - bounds.min.y,
        });
      }
      if (entry.age < entry.sinkAt) {
        holder.position.y = groundY;
        this.placePickProxy(creature);
        continue;
      }
      const sink = Math.min(1, (entry.age - entry.sinkAt) / CORPSE_SINK);
      holder.position.y = groundY - 0.7 * sink;
      if (backwards) holder.rotation.x = roll;
      else holder.rotation.z = CORPSE_TILT * (1 + sink * 0.25);
      this.placePickProxy(creature);
      if (sink >= 1) this.disposeCorpse(entry);
    }
  }

  corpseGroundAt(creature) {
    const x = creature.renderX;
    const z = creature.renderZ;
    const reach = CORPSE_GROUND_SAMPLE;
    const level = creature.level;
    const fromY = creature.y;
    return Math.max(
      this.groundAt(x, z, level, fromY),
      this.groundAt(x + reach, z, level, fromY),
      this.groundAt(x - reach, z, level, fromY),
      this.groundAt(x, z + reach, level, fromY),
      this.groundAt(x, z - reach, level, fromY),
    );
  }

  disposeCorpse(entry) {
    if (!entry) return;
    this.corpses = this.corpses.filter((item) => item !== entry);
    const creature = entry.creature;
    if (this.hoveredCorpse === creature) this.hoveredCorpse = null;
    if (creature) this.despawn(creature);
    if (this.onRosterChange) this.onRosterChange();
  }

  clearSense() {
    this.sensed = null;
  }

  senseSpots(center, range) {
    this.sensed = new Set();
    const spot = (creature, kind) => {
      const holder = creature && creature.holder;
      if (!holder || holder.isDisposed()) return null;
      const { x, z } = holder.position;
      if (Math.hypot(x - center.x, z - center.z) > range) return null;
      const size = creature.bodyHeight;
      this.sensed.add(creature);
      return { kind, x, y: creature.y, z, height: kind === 'item' ? size / 2 : size };
    };
    return [
      ...this.creatures.map((creature) => spot(creature, 'creature')),
      ...this.corpses.filter((entry) => !entry.looted).map((entry) => spot(entry.creature, 'item')),
    ].filter(Boolean);
  }

  fallenFoes(quest) {
    let fallen = 0;
    for (const slot of this.slots.values()) {
      if (Number.isFinite(slot.deadAt) && slot.entry.quest === quest && questFoeOf(slot.entry)) fallen += 1;
    }
    return fallen;
  }

  fallenKeeperSpot(quest, tierKey) {
    for (const slot of this.slots.values()) {
      if (Number.isFinite(slot.deadAt) && slot.tierKey === tierKey && slot.entry.quest === quest && questFoeOf(slot.entry)) {
        return { ...cellToWorldCoords(slot.entry.cx, slot.entry.cz), level: slot.entry.level || 0 };
      }
    }
    return null;
  }

  corpseWith(itemKey) {
    const entry = this.corpses.find((item) => !item.looted && item.remaining[itemKey]);
    return entry ? entry.creature : null;
  }

  foeMarkSpots(foes, center, range, level) {
    return foes
      .filter((creature) => !creature.buried && !creature.unseen
        && (creature.level || 0) === level && Math.hypot(creature.renderX - center.x, creature.renderZ - center.z) <= range)
      .map((creature) => ({ x: creature.renderX, y: creature.holder.position.y + creature.markHeight, z: creature.renderZ }));
  }

  corpseCues() {
    return this.corpses.length ? this.cues : [];
  }

  corpseEntryAt(mesh) {
    const owner = mesh ? this.pickOwner.get(mesh) : null;
    return mesh
      ? this.corpses.find((item) => !item.looted && item.creature
        && (item.creature === owner || item.creature.meshes.includes(mesh))) || null
      : null;
  }

  corpseAt(mesh) {
    const entry = this.corpseEntryAt(mesh);
    this.hoveredCorpse = entry ? entry.creature : null;
    return entry ? entry.creature : null;
  }

  fighterOverCorpse(mesh) {
    const entry = this.corpseEntryAt(mesh);
    if (!entry) return null;
    const body = entry.creature;
    let best = null;
    let nearest = CORPSE_FIGHT_REACH;
    for (const creature of this.creatures) {
      if (creature.dead || creature.buried || creature.health <= 0 || (creature.level || 0) !== (body.level || 0) || !this.inFight(creature)) continue;
      const gap = Math.hypot(creature.x - body.x, creature.z - body.z);
      if (gap >= nearest) continue;
      nearest = gap;
      best = creature;
    }
    if (best) this.hovered = best;
    return best;
  }

  loot(corpse) {
    if (!corpse || !corpse.dead) return null;
    const entry = this.corpses.find((item) => item.creature === corpse);
    if (!entry || entry.looted) return null;
    return Object.entries(entry.remaining).map(([itemKey, amount]) => ({ itemKey, amount }));
  }

  takeLoot(corpse, itemKey) {
    const entry = this.corpses.find((item) => item.creature === corpse);
    if (!entry || entry.looted || !entry.remaining || !entry.remaining[itemKey]) return null;
    const taken = { itemKey, amount: entry.remaining[itemKey] };
    delete entry.remaining[itemKey];
    if (!Object.keys(entry.remaining).length) this.finishLoot(corpse);
    return taken;
  }

  finishLoot(corpse) {
    const entry = this.corpses.find((item) => item.creature === corpse);
    if (!entry || entry.looted) return;
    entry.looted = true;
    entry.sinkAt = Math.min(entry.sinkAt, entry.age + CORPSE_LOOT_SINK_DELAY);
    if (this.hoveredCorpse === corpse) this.hoveredCorpse = null;
    for (const mesh of corpse.meshes || []) mesh.renderOutline = false;
  }

  despawn(creature) {
    if (!creature) return;
    const gone = [...(creature.meshes || [])];
    if (creature.marker) gone.push(creature.marker);
    const proxy = creature.pickProxy;
    if (proxy) {
      this.pickOwner.delete(proxy);
      if (!proxy.isDisposed()) proxy.dispose();
    }
    this.creatures = this.creatures.filter((item) => item !== creature);
    this.npcs = this.npcs.filter((item) => item !== creature);
    if (this.hoveredNpc === creature) this.hoveredNpc = null;
    for (const mesh of gone) this.meshes.delete(mesh);
    if (this.hovered === creature) this.hovered = null;
    const slot = creature.slotKey ? this.slots.get(creature.slotKey) : null;
    if (slot && slot.creature === creature) slot.creature = null;
    this.dropTrail(creature);
    if (creature.wardEffect) creature.wardEffect.dispose();
    creature.wardEffect = null;
    const markMaterial = creature.marker ? creature.marker.material : null;
    if (creature.holder && !creature.holder.isDisposed()) creature.holder.dispose();
    if (markMaterial) markMaterial.dispose(false, false);
    if (creature.instance) {
      for (const group of creature.instance.animationGroups || []) group.dispose();
      for (const skeleton of creature.instance.skeletons || []) skeleton.dispose();
    }
    if (this.onMeshGone) {
      for (const mesh of gone) this.onMeshGone(mesh);
    }
  }

  slotState(slot) {
    const base = {
      kind: slot.kind,
      tier: slot.tierKey,
      cx: slot.entry.cx,
      cz: slot.entry.cz,
      slotLevel: slot.entry.level || 0,
    };
    const creature = slot.creature;
    if (creature) {
      return {
        ...base,
        alive: true,
        x: creature.x,
        z: creature.z,
        facing: creature.facing,
        health: creature.health,
        level: Number.isFinite(creature.level) ? creature.level : 0,
        homeLevel: creature.homeLevel,
        y: Number.isFinite(creature.y) ? creature.y : null,
      };
    }
    return Number.isFinite(slot.deadAt) ? { ...base, alive: false, deadAt: slot.deadAt } : { ...base, alive: true };
  }

  serialize() {
    return { list: [...this.slots.values()].map((slot) => this.slotState(slot)) };
  }

  defaultState() {
    return { list: [] };
  }

  apply(data) {
    const records = this.stateByKey(data);
    if (!this.slots.size) {
      this.pendingState = records.size ? data : null;
      return;
    }
    for (const [key, saved] of records) {
      const slot = this.slots.get(key);
      if (!slot) continue;
      if (saved.alive === false) {
        slot.deadAt = Number.isFinite(saved.deadAt) ? saved.deadAt : 0;
        if (slot.creature) this.despawn(slot.creature);
        continue;
      }
      slot.deadAt = null;
      if (slot.creature) this.applyLive(slot.creature, saved);
    }
  }

  savedFootY(x, z, level, y) {
    if (!Number.isFinite(y)) return null;
    const ground = this.groundAt(x, z, level, y);
    const limit = this.stepLimit();
    return Math.abs(ground - y) <= (Number.isFinite(limit) ? limit : ATTACK_HEIGHT) ? ground : null;
  }

  applyLive(creature, saved) {
    if (!creature || !saved) return;
    creature.carrying = null;
    if (Number.isFinite(saved.level)) creature.level = saved.level;
    if (Number.isFinite(saved.homeLevel)) creature.homeLevel = saved.homeLevel;
    if (Number.isFinite(saved.x) && Number.isFinite(saved.z)) {
      const spot = this.nearestSpot(saved.x, saved.z, creature.level, Boolean(creature.type.npc));
      creature.x = spot.x;
      creature.z = spot.z;
      creature.y = this.savedFootY(spot.x, spot.z, creature.level, saved.y);
      creature.renderX = spot.x;
      creature.renderZ = spot.z;
      creature.renderY = null;
    }
    if (Number.isFinite(saved.facing)) {
      creature.facing = saved.facing;
      creature.renderFacing = saved.facing;
    }
    if (Number.isFinite(saved.health)) creature.health = Math.min(saved.health, creature.tier.health);
  }
}

Object.assign(CreatureSystem.prototype, creatureRush, creatureHunt, creaturePathCache);
