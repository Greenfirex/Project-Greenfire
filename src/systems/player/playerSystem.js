// Hratelná postava — načtení modelu s vlastní texturou, animace z vedlejších souborů a pohyb po světě.
// Model i animace se stahují najednou; nástroj teprve ve chvíli, kdy ho hráč poprvé vezme do ruky.
import { randomIn } from '../../utils/rng.js';
import '@babylonjs/core/Meshes/transformNode';
import '@babylonjs/core/Animations/animatable';
import '@babylonjs/core/Materials/PBR/pbrMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3, Quaternion, Matrix } from '@babylonjs/core/Maths/math.vector';
import { worldToCellCoords, cellToWorldCoords } from '../../utils/gridMath.js';
import { warnMissingWiring } from '../../utils/missingWiring.js';
import { smoothstep } from '../../utils/noise.js';
import { angleGap } from '../../utils/angles.js';
import { FOOT_PLANT_RATIO, footTrack, trackFoot, releaseFoot } from '../../utils/footContact.js';
import { FINGER_BEND, TOOL_TYPES } from '../../data/catalogs/items.js';
import { PLAYER_BASE } from '../../data/catalogs/player.js';
import {
  toolModelUrl,
  PLAYER_MODEL,
  PLAYER_ANIMS,
  PLAYER_BASE_HEIGHT,
  PLAYER_MODEL_YAW,
  PLAYER_INTRO_YAW,
  PLAYER_HAND_BONES,
  PLAYER_UPPER_ARM_BONES,
  PLAYER_FOREARM_BONES,
  PLAYER_LEFT_UPPER_ARM_BONES,
  PLAYER_LEFT_FOREARM_BONES,
  PLAYER_LEFT_HAND_BONES,
  PLAYER_SPINE_BONES,
  PLAYER_LOWER_SPINE_BONES,
  PLAYER_LEFT_THIGH_BONES,
  PLAYER_RIGHT_THIGH_BONES,
  PLAYER_FINGER_BONES,
  PLAYER_FIST_BONES,
  PLAYER_THUMB_BONES,
  PLAYER_GRIP_LINE_BONES,
  PLAYER_ANIM_SWING_ALONG,
  PLAYER_ANIM_SNAP,
  PLAYER_ANIM_BEATS,
  PLAYER_LEFT_FINGER_BONES,
  PLAYER_LEFT_FIST_BONES,
  PLAYER_LEFT_THUMB_BONES,
  PLAYER_LEFT_GRIP_LINE_BONES,
  PLAYER_HEAD_BONES,
  PLAYER_NECK_BONES,
  PLAYER_FOOT_BONES,
  PLAYER_TOE_BONES,
  PLAYER_ANIM_NAMES,
  PLAYER_ANIM_SPEEDS,
  PLAYER_ANIM_STEPS,
  PLAYER_ANIM_FALLBACKS,
  PLAYER_ANIM_RANGES,
  PLAYER_ANIM_ROOTLESS,
  PLAYER_ANIM_ONE_HANDED,
  PLAYER_ANIM_SEATED,
  PLAYER_ANIM_ENDS_HOME,
  PLAYER_BED_MOTIONS,
  PLAYER_ANIM_PLANTED,
  PLAYER_ANIM_RETURNS,
  PLAYER_ANIM_TRAVEL,
  PLAYER_ANIM_LEFT_HAND,
  PLAYER_ROLL_HEADING,
  PLAYER_DEATH_OVERLAY_SHARE,
} from '../../data/catalogs/modelCatalog.js';
import { loadModel, instantiateModel, loadImported } from '../../utils/assetLoader.js';
import TorchFire from '../../effects/torchFire.js';
import SwingTrail from '../../effects/swingTrail.js';
import playerWear from './playerWear.js';
import playerGestures from './playerGestures.js';
import playerFill from './playerFill.js';
import playerSeat from './playerSeat.js';
import playerBed from './playerBed.js';
import playerClimb from './playerClimb.js';
import playerCraft from './playerCraft.js';
import playerTurns from './playerTurns.js';
import playerMotion from './playerMotion.js';
import playerTerrain from './playerTerrain.js';
import playerCondition from './playerCondition.js';
import playerScroll from './playerScroll.js';
import playerFishing from './playerFishing.js';
import playerBow from './playerBow.js';
import playerQuiver from './playerQuiver.js';
import playerAmulet from './playerAmulet.js';
import playerShield from './playerShield.js';
import playerIntro from './playerIntro.js';

const ANIM_BLEND = 0.1;
const STRIKE_PLAY_SHARE = {
  chop: 0.74,
  mine: 1,
  thrust: 1,
  bowShot: 1,
  throwSpell: 1,
};
const STRIKE_IMPACT_SHARE = {
  chop: 0.35,
  mine: 0.745,
  thrust: 0.86,
  bowShot: 0.9,
  throwSpell: 0.33,
};
const NOVICE_SWING_HALF = 0.075;
const WARRIOR_GUARD = new Vector3(108, -22, -0.29);
const WARRIOR_DRIVE = 0.17;
const WARRIOR_FOLLOW = 0.13;
const SWING_HIT_PAUSE = 0.045;
const SWING_SPEED = [2, 2.2, 2.45];
const STRIKE_HOLD = 0.12;
const WRIST_BLEND = 0.15;
const WRIST_CARRY = 0.14;
const FOREARM_ROLL = 0.6;
const STRIKE_FADE = 0.12;
const BARE_FIST_CURL = 1.1;
const EYES_ASIDE = 0.45;
const EYES_DOWN = 0.6;
const NECK_TWIST = 1.1;
const HEAD_TILT = 0.3;
const NECK_SHARE = 0.45;
const SWING_HOLD_FADE = 0.1;
const SWING_TURN_LIMIT = 1.2;
const LEG_BONE = /(Left|Right)(UpLeg|Leg|Foot|ToeBase|Toe_End)$/;
const IDLE_ARM_IN = 0.12;
const IDLE_ELBOW = 0.3;
const IDLE_FADE = 0.35;
const REACH_BEND = 0.4;
const REACH_AHEAD = 0.3;
const REACH_LIFT = 0.08;
const REACH_FADE = 0.3;
export const AUTO_WALK_DONE = 0.06;
const AUTO_WALK_LIMIT = 2;
const AUTO_WALK_STUCK = 0.2;
const AUTO_WALK_PROGRESS = 0.01;
const LOOK_PAUSE = [4, 9];
const LOOK_HOLD = [1.2, 2.4];
const LOOK_YAW = 0.55;
const LOOK_SPEED = 1.6;
const STRIKE_FALLBACK = 0.5;
const IGNITE_SHARE = { ignite: 0.6, feed: 0.47 };
const IGNITE_FALLBACK = 0.75;
const PICKUP_SHARE = 1;
const DRINK_LEAVE_BLEND = 0.05;
const PICKUP_HOLD = 0.12;
const PICKUP_FALLBACK = 0.75;
const FLINCH_FALLBACK = 0.5;
const DEATH_OVERLAY_FALLBACK = 0.8;
const FOOT_SIDES = ['left', 'right'];
const FOOT_PLANT_SPEED = 0.2;
const FOOT_SOLE_CENTER = 0.55;
const FOOT_TURN_MIN = 0.03;
const FOOT_TURN_MAX = 0.25;
const FOOT_FALLBACK = { walk: 1.25, sprint: 1.0 };
const FOOT_SIDE_OFFSET = 0.1;
const START_LYING = true;
const TOOL_SCALE = 0.95;
const TOOL_POSITION = new Vector3(-0.12, 0.12, 0.04);
const TOOL_ROTATION = new Vector3(0, 0, -0.45);
const HIP_SWAP_TIME = 0.6;
const HIP_SWAP_SHARE = 0.45;
const BACK_SWAP_TIME = 1.2;
const BACK_GRAB = 0.38;
const SIDE_SWAP_TIME = 1;
const SIDE_GRAB = 0.36;
const SIDE_CARRY = { out: 0.3, back: 0.2, lean: 0.4, clear: 0.12, tip: 0.35 };
const HIP_REACH_HOLD = 1.5;
const HIP_STANCE_DELAY = 0.55;
const HIP_HANDOFF_TIME = 0.2;
const HIP_ELBOW_OUT = 0.6;
const HIP_REACH_PASSES = 3;
const HIP_GRIP_TURN = 0.5;
const HIP_ELBOW_UP = 0.25;
const LEFT_CURL_SIGN = 1;
const RIGHT_CURL_SIGN = -1;
const POCKET_TIME = 0.5;
const POCKET_SHARE = 0.45;
const GUARD_FADE = 0.25;
const STANCE_UPRIGHT = -0.13;
const STANCE_FADE = 0.3;
const SIT_UPRIGHT = -0.12;
const SIT_UPRIGHT_FADE = 0.6;
const BODY_RADIUS = 0.3;
const BODY_MARGIN = 0.08;
export const PLAYER_BODY = { radius: BODY_RADIUS, margin: BODY_MARGIN };
const SLIDE_LOOKAHEAD = 1.2;
const SLIDE_MIN = 0.12;
const WALL_SLIDE_ANGLES = [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, Math.PI / 2, -Math.PI / 2];
export const MOVE_SPEED = 4.5;
export const STEP_LIMIT = 0.55;
export const WALK_SPEED = 2.4;
const CROUCH_PACE = 0.55;
const TURN_SPEED = 12;
const STRIDE_TURN_SPEED = 20;
const BODY_TURN_SPEED = 14;
const DODGE_TURN_SPEED = 30;
const ROLL_TRAVEL = [0, 0.035, 0.096, 0.194, 0.293, 0.399, 0.506, 0.632, 0.731, 0.807, 0.855, 0.9, 0.947, 0.977, 1];

function rollTravel(progress) {
  const sample = progress * (ROLL_TRAVEL.length - 1);
  const index = Math.min(Math.floor(sample), ROLL_TRAVEL.length - 2);
  return ROLL_TRAVEL[index] + (ROLL_TRAVEL[index + 1] - ROLL_TRAVEL[index]) * (sample - index);
}
const MODEL_HEIGHT = 2.0;
export const PLAYER_EYE_HEIGHT = MODEL_HEIGHT * 0.92;
export const PLAYER_SCALE = MODEL_HEIGHT / PLAYER_BASE_HEIGHT;
const MODEL_YAW = PLAYER_MODEL_YAW;
const SPAWN = { x: 0, z: 0 };
const MOVE_KEYS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

function refreshChain(node) {
  const chain = [];
  for (let item = node; item; item = item.parent) chain.unshift(item);
  for (const item of chain) item.computeWorldMatrix(true);
}

function rollEdgeToward(rotation, edge, target) {
  if (!edge || !target) return rotation;
  const axis = Vector3.Up().applyRotationQuaternion(rotation);
  const now = Vector3.FromArray(edge).applyRotationQuaternion(rotation);
  now.subtractInPlace(axis.scale(Vector3.Dot(now, axis)));
  const wanted = target.subtract(axis.scale(Vector3.Dot(target, axis)));
  if (now.lengthSquared() < 1e-8 || wanted.lengthSquared() < 1e-8) return rotation;
  now.normalize();
  wanted.normalize();
  const angle = Math.atan2(Vector3.Dot(Vector3.Cross(now, wanted), axis), Vector3.Dot(now, wanted));
  return Quaternion.RotationAxis(axis, angle).multiply(rotation);
}

const PORTRAIT_STILL_SKIP = ['walk', 'run', 'crouchWalk', 'bowWalk', 'bowBack', 'roll', 'turnLeft', 'turnRight', 'dieFall', 'dieShot', 'getUp'];

function isHips(name) {
  return name === 'Hips' || String(name).endsWith(':Hips');
}

function hipsTravel(group) {
  const item = (group.targetedAnimations || []).find((entry) => entry.animation && entry.animation.targetProperty === 'position' && entry.target && isHips(entry.target.name));
  const keys = item ? item.animation.getKeys() : null;
  if (!keys || keys.length < 2 || !keys[0].value) return null;
  const first = keys[0].value;
  const last = keys[keys.length - 1].value;
  return { x: last.x - first.x, z: last.z - first.z };
}

function restRotation(bone) {
  const rotation = Quaternion.Identity();
  bone.getRestPose().decompose(undefined, rotation);
  return rotation;
}

export default class PlayerSystem {

  constructor(scene) {
    this.s = scene;
    this.root = null;
    this.mesh = null;
    this.anims = {};
    this.current = null;
    this.currentKey = null;
    this.input = { forward: false, back: false, left: false, right: false, sprint: false };
    this.facing = 0;
    this.blockedTest = null;
    this.walkable = null;
    this.stepLevel = null;
    this.bodyFree = null;
    this.barredTo = null;
    this.level = 0;
    this.speedScale = null;
    this.wadeAt = null;
    this.bodyFacing = 0;
    this.inCombat = null;
    this.skillLevel = null;
    this.canSprint = null;
    this.loadPace = null;
    this.canRun = null;
    this.staminaShare = null;
    this.healthShare = null;
    this.survivalEffects = null;
    this.rainExposure = 0;
    this.condition = { fatigue: 0, hurt: 0, limp: 0, clutch: 0, brace: 0, dip: 0, weakness: 0, rain: 0, worn: 0 };
    this.sprinting = false;
    this.sprintSpent = false;
    this.decoSystem = null;
    this.groundHeightAt = null;
    this.moveBlocked = null;
    this.spawnCell = null;
    this.walkableCells = null;
    this.ready = false;
    this.lying = false;
    this.waking = false;
    this.wakeTimer = 0;
    this.wakeLength = 0;
    this.wakeHeld = false;
    this.introGoal = null;
    this.introPose = { head: 0, knee: 0, point: 0, look: 0, raise: 0, target: null };
    this.dead = false;
    this.onIntroChange = null;
    this.toolTemplates = {};
    this.toolLoading = {};
    this.heldToolKey = null;
    this.weaponDrawn = false;
    this.sheathedKey = null;
    this.sheathFrame = null;
    this.sheathSlot = null;
    this.sheathNode = null;
    this.handoff = null;
    this.toolNodeKey = null;
    this.hipSwap = null;
    this.offHandKey = null;
    this.offNode = null;
    this.offNodeKey = null;
    this.leftArm = null;
    this.leftSlot = null;
    this.leftSwap = null;
    this.pocketWeight = 0;
    this.keysBound = false;
    this.toolNode = null;
    this.torchFire = null;
    this.onLightSource = null;
    this.swingTrail = null;
    this.trailPaint = null;
    this.handSlot = null;
    this.headSlot = null;
    this.scrollNode = null;
    this.scrollToken = null;
    this.scrollInk = [];
    this.tackle = null;
    this.rodState = null;
    this.waterSurfaceAt = () => 0;
    this.bowState = null;
    this.bowTravel = 0;
    this.bowModel = null;
    this.nockArrow = null;
    this.bowYawValue = null;
    this.bowLoosed = false;
    this.arrowInHand = false;
    this.bowGripAt = null;
    this.bowAim = null;
    this.bowSide = 0;
    this.bowHold = 0;
    this.bowCarry = 0;
    this.bowStance = 0;
    this.bowWalkDrain = 0;
    this.bowStep = Vector3.Zero();
    this.bowPhase = 0;
    this.bowCarrySpec = null;
    this.bowGripSpec = {};
    this.bowModelUrl = null;
    this.arrowModelUrl = null;
    this.quiver = null;
    this.amulet = null;
    this.shieldNode = null;
    this.shieldGear = null;
    this.shieldOnBack = false;
    this.shieldBlockLeft = 0;
    this.quiverArrows = 0;
    this.headTop = 0;
    this.worn = {};
    this.wornNode = null;
    this.bracers = [];
    this.greaves = [];
    this.fittedShown = {};
    this.fittedCache = {};
    this.onWornMesh = null;
    this.toolSwapLeft = 0;
    this.armNodes = null;
    this.boneTurns = new Map();
    this.wristLock = 0;
    this.nextBlend = 0;
    this.kneeling = false;
    this.drinkState = null;
    this.onDrinkSip = null;
    this.onDrinkScoop = null;
    this.onBottleDip = null;
    this.onBottleFull = null;
    this.autoWalk = null;
    this.idleRelax = 0;
    this.guardBlend = 0;
    this.strikeBlend = 0;
    this.fistBlend = 0;
    this.supportBlend = 0;
    this.guardWrist = null;
    this.strikeTotal = 0;
    this.swingHold = 0;
    this.stanceBlend = 0;
    this.apprenticeGuard = 0;
    this.warriorGuard = 0;
    this.swingGuard = WARRIOR_GUARD;
    this.sitBlend = 0;
    this.hipWeight = 0;
    this.reach = 0;
    this.idleNodes = null;
    this.glance = { wait: randomIn(LOOK_PAUSE), hold: 0, target: 0, yaw: 0 };
    this.strikeTimer = 0;
    this.strikeAnim = 'punch';
    this.strikePace = 1;
    this.flinchTimer = 0;
    this.flinchKey = 'flinch';
    this.talkKey = 'talkA';
    this.dodgeTimer = 0;
    this.dodgeWait = 0;
    this.dodgeX = 0;
    this.dodgeZ = 0;
    this.dodgeDistance = 0;
    this.pickupKey = 'pickup';
    this.footBones = { left: null, right: null };
    this.terrainPose = { lean: 0, lift: 0, blend: 0, leftLift: 0, rightLift: 0 };
    this.toeBones = { left: null, right: null };
    this.motion = {
      rest: 0, lean: 0, turn: 0, speed: 0, wade: 0, hipOffset: Vector3.Zero(),
      breath: 0, effort: 0, standing: 0, gestureAt: 7, gesture: null, release: 0, gestureTime: 0, shift: 0,
    };
    this.footTrack = { left: footTrack(), right: footTrack() };
    this.footIdle = { left: 0, right: 0 };
    this.footRoot = null;
    this.footInitialized = false;
    this.footSprint = null;
    this.onFootPlant = null;
    this.igniteTimer = 0;
    this.igniteImpactAt = 0;
    this.igniteKey = 'ignite';
    this.pickupTimer = 0;
    this.riseTimer = 0;
    this.riseKey = null;
    this.seat = null;
    this.bed = null;
    this.craftPose = null;
    this.climb = null;
    this.climbStowed = false;
    this.pushWeight = 0;
    this.pushPoint = null;
    this.onRung = null;
    this.rootMotion = {};
    this.turn = null;
    this.talkTimer = 0;
    this.pickupImpactAt = 0;
    this.eatTimer = 0;
    this.eatClock = 0;
    this.eatBlend = 0;
    this.mealNode = null;
    this.fillHeld = false;
    this.mealToken = null;
    this.mealCurl = null;
    this.mealInPalm = false;
    this.mealThickness = 0;
    this.mealTurn = 0;
    this.mealThumbward = 0;
    this.mealPalmAt = null;
    this.torchHidden = false;
    this.mealStage = null;
    this.mealSwig = false;
    this.mealStowed = false;
    this.useTimer = 0;
    this.useAt = null;
    this.homeX = 0;
    this.homeZ = 0;
    this.pendingState = null;
    this.onStep = null;
    this.onProgress = null;
    this.progressTotal = 1 + PLAYER_ANIMS.length + 1;
  }

  async create() {
    const loaded = await Promise.all([
      loadImported(this.s, PLAYER_MODEL),
      ...PLAYER_ANIMS.map((url) => loadImported(this.s, url)),
    ]);
    this.reportProgress(1);
    const result = loaded[0];
    if (!result) return null;
    const hasSave = Boolean(this.pendingState);
    const root = new TransformNode('playerRoot', this.s);
    for (const mesh of result.meshes || []) {
      if (mesh.setEnabled) mesh.setEnabled(true);
      if (mesh.getTotalVertices && mesh.getTotalVertices() > 0) {
        if (!this.mesh) this.mesh = mesh;
        mesh.isPickable = false;
        mesh.receiveShadows = true;
      }
    }
    if (!this.mesh) return null;
    const rig = this.mesh.parent;
    if (rig) rig.parent = root;
    this.root = root;
    root.scaling = new Vector3(PLAYER_SCALE, PLAYER_SCALE, PLAYER_SCALE);
    root.rotation.y = MODEL_YAW;
    const spawn = this.spawnCell;
    const start = spawn ? cellToWorldCoords(spawn.cx, spawn.cz) : SPAWN;
    this.level = spawn?.level ?? 0;
    this.root.position = this.positionAt(start.x, start.z);
    this.homeX = start.x;
    this.homeZ = start.z;
    if (this.pendingState) {
      const pending = this.pendingState;
      this.pendingState = null;
      this.apply(pending);
      this.homeX = this.root.position.x;
      this.homeZ = this.root.position.z;
    }

    this.loadAnimations(loaded.slice(1));
    this.cacheFootBones();
    this.s.onBeforeAnimationsObservable.add(() => {
      this.restoreHipPosition();
      this.updateStrideBlend();
    });
    this.reportProgress(this.progressTotal);
    await this.attachToolNode();
    this.attachHeadSlot();
    this.refreshWorn();
    this.refreshBracers();
    this.refreshAllFitted();
    this.bindKeys();
    this.ready = true;
    if (hasSave || !START_LYING) this.play(this.idleAnim());
    else this.lieDown();
    return this.root;
  }

  reportProgress(count) {
    if (this.onProgress) this.onProgress(count, this.progressTotal);
  }

  prefetchTool(key) {
    const tool = TOOL_TYPES[key];
    if (!tool || !tool.model) return Promise.resolve(null);
    if (this.toolTemplates[tool.model] !== undefined) return Promise.resolve(this.toolTemplates[tool.model]);
    if (this.toolLoading[tool.model]) return this.toolLoading[tool.model];
    this.toolLoading[tool.model] = loadModel(this.s, toolModelUrl(tool)).then((template) => {
      this.toolTemplates[tool.model] = template;
      this.toolLoading[tool.model] = null;
      if (this.heldToolKey === key) this.refreshToolNode();
      else if (this.offHandKey === key && (!this.leftSwap || this.leftSwap.swapped)) this.refreshOffNode();
      if (this.sheathedKey === key) this.refreshSheathNode();
      return template;
    }).catch(() => {
      this.toolLoading[tool.model] = null;
      return null;
    });
    return this.toolLoading[tool.model];
  }

  async itemWarmup({ tools = [], wears = [], meals = [], models = [] }) {
    const meshes = [];
    const temporary = [];
    const templates = await Promise.all([
      ...tools.map((key) => this.prefetchTool(key)),
      ...meals.map((hold) => this.prefetchMeal(hold)),
      ...models.map((url) => loadModel(this.s, url)),
    ]);
    for (const template of templates) {
      if (template) meshes.push(...template.getChildMeshes());
    }
    for (const wear of wears) {
      if (wear.fitted) {
        const mesh = this.mesh ? await this.fittedMesh(wear.fitted) : null;
        if (mesh) meshes.push(mesh);
        continue;
      }
      const template = wear.model ? await loadModel(this.s, wear.model) : null;
      const node = template ? instantiateModel(this.s, template, 'playerWornWarmup') : null;
      if (!node) continue;
      node.setEnabled(false);
      for (const mesh of node.getChildMeshes()) {
        mesh.receiveShadows = true;
        meshes.push(mesh);
      }
      temporary.push(node);
    }
    return { meshes, dispose: () => temporary.forEach((node) => node.dispose(false, false)) };
  }

  async attachToolNode() {
    const skeleton = this.mesh && this.mesh.skeleton;
    if (!skeleton) return;
    const bone = this.findHandBone(skeleton);
    const hand = bone && bone.getTransformNode();
    if (!hand) return;
    const boneNode = (names) => {
      const found = skeleton.bones.find((item) => names.includes(item.name));
      return found ? found.getTransformNode() : null;
    };
    this.armNodes = {
      upper: boneNode(PLAYER_UPPER_ARM_BONES),
      fore: boneNode(PLAYER_FOREARM_BONES),
      hand,
      handRest: restRotation(bone),
      fingers: PLAYER_FINGER_BONES.map((name) => boneNode([name])).filter(Boolean),
      fingerRest: new Map(skeleton.bones
        .filter((item) => PLAYER_FINGER_BONES.includes(item.name) && item.getTransformNode())
        .map((item) => [item.getTransformNode(), restRotation(item)])),
      curlSign: RIGHT_CURL_SIGN,
      fist: PLAYER_FIST_BONES.map((name) => boneNode([name])).filter(Boolean),
      thumb: boneNode(PLAYER_THUMB_BONES),
      gripFront: boneNode([PLAYER_GRIP_LINE_BONES.front]),
      gripBack: boneNode([PLAYER_GRIP_LINE_BONES.back]),
    };
    this.idleNodes = {
      leftUpper: boneNode(PLAYER_LEFT_UPPER_ARM_BONES),
      leftFore: boneNode(PLAYER_LEFT_FOREARM_BONES),
      leftHand: boneNode(PLAYER_LEFT_HAND_BONES),
      head: boneNode(PLAYER_HEAD_BONES),
      neck: boneNode(PLAYER_NECK_BONES),
      spine: PLAYER_SPINE_BONES.map((name) => boneNode([name])).filter(Boolean),
    };
    const fingerRest = (names) => new Map(skeleton.bones
      .filter((item) => names.includes(item.name) && item.getTransformNode())
      .map((item) => [item.getTransformNode(), restRotation(item)]));
    this.handSlot = this.makeHandSlot('playerHandSlot', hand);
    const leftHand = this.idleNodes.leftHand;
    if (leftHand) {
      this.leftArm = {
        upper: this.idleNodes.leftUpper,
        fore: this.idleNodes.leftFore,
        hand: leftHand,
        handRest: restRotation(skeleton.bones.find(item => item.getTransformNode() === leftHand)),
        fingers: PLAYER_LEFT_FINGER_BONES.map((name) => boneNode([name])).filter(Boolean),
        fingerRest: fingerRest(PLAYER_LEFT_FINGER_BONES),
        fist: PLAYER_LEFT_FIST_BONES.map((name) => boneNode([name])).filter(Boolean),
        thumb: boneNode(PLAYER_LEFT_THUMB_BONES),
        gripFront: boneNode([PLAYER_LEFT_GRIP_LINE_BONES.front]),
        gripBack: boneNode([PLAYER_LEFT_GRIP_LINE_BONES.back]),
        curlSign: LEFT_CURL_SIGN,
      };
      this.leftSlot = this.makeHandSlot('playerLeftHandSlot', leftHand);
    }
    this.torchFireFor();
    this.refreshToolNode();
    this.measureHips(skeleton);
    this.refreshSheathNode();
    this.refreshQuiver(true);
    this.refreshAmulet(true);
  }

  makeHandSlot(name, hand) {
    const slot = new TransformNode(name, this.s);
    slot.parent = hand;
    slot.position = Vector3.Zero();
    slot.rotation = Vector3.Zero();
    slot.scaling = new Vector3(TOOL_SCALE, TOOL_SCALE, TOOL_SCALE);
    return slot;
  }

  setOffHandTool(key, instant = false) {
    const next = key || null;
    if (this.offHandKey === next) return;
    if (this.mealStage) this.stopEating();
    const stow = (TOOL_TYPES[next || this.offNodeKey] || {}).stow || this.leftSwap?.stow;
    this.offHandKey = next;
    if (instant || !stow || !this.ready || this.lying || this.dead || !this.leftArm || !this.sheathFrame) {
      this.leftSwap = null;
      this.refreshOffNode();
      return;
    }
    if (next) this.prefetchTool(next);
    if (this.leftSwap?.shield) {
      this.leftSwap.swapped = !this.leftSwap.swapped;
      return;
    }
    if (this.shieldGear && this.shieldNode && this.leftSlot) {
      this.leftSwap = { shield: true, stow, time: next ? 0 : 1, swapped: false };
      return;
    }
    if (this.leftSwap && !this.leftSwap.swapped) return;
    this.startPocket(stow);
  }

  startPocket(stow, onSwap = null, onDone = null) {
    this.leftSwap = { time: 0, swapped: false, stow, onSwap, onDone };
    return POCKET_TIME;
  }

  offHandStow() {
    if (!this.offNode || !this.leftArm || !this.sheathFrame) return null;
    return (TOOL_TYPES[this.offNodeKey] || {}).stow || null;
  }

  swapPocket(swap) {
    swap.swapped = true;
    if (swap.onSwap) swap.onSwap();
    else this.refreshOffNode();
  }

  finishPocket() {
    const swap = this.leftSwap;
    if (!swap) return;
    this.leftSwap = null;
    if (!swap.swapped) this.swapPocket(swap);
    if (swap.onDone) swap.onDone();
  }

  hipPoint(spot) {
    const { hips, middle, side, up, forward, width } = this.sheathFrame;
    refreshChain(hips);
    const local = middle
      .add(side.scale(width * (spot.side || 0)))
      .add(up.scale(width * (spot.lift || 0)))
      .add(forward.scale(width * (spot.ahead || 0)));
    return Vector3.TransformCoordinates(local, hips.getWorldMatrix());
  }

  dropToolNode() {
    if (this.torchFire) this.torchFire.detach();
    if (this.toolNode) {
      this.toolNode.setEnabled(false);
      this.toolNode.dispose(false, false);
      this.toolNode = null;
    }
    this.toolNodeKey = null;
  }

  refreshOffNode() {
    if (this.torchFire) this.torchFire.detach();
    if (this.offNode) {
      this.offNode.dispose(false, false);
      this.offNode = null;
    }
    this.offNodeKey = null;
    if (this.hipSwap?.back && this.hipSwap.stow) return;
    const tool = TOOL_TYPES[this.offHandKey];
    if (this.leftSlot && tool && tool.model) {
      const template = this.toolTemplates[tool.model];
      if (template === undefined) this.prefetchTool(this.offHandKey);
      else this.offNode = this.placeInSlot(template, tool, this.leftSlot, 'playerOffHand');
      if (this.offNode) this.offNodeKey = this.offHandKey;
    }
    this.refreshTorchFire();
  }

  placeInSlot(template, tool, slot, name) {
    const node = instantiateModel(this.s, template, `${name}_${tool.model}`);
    if (!node) return null;
    const grip = tool.grip || {};
    const scale = TOOL_SCALE * (grip.scale || 1);
    node.parent = slot;
    node.scaling = new Vector3(scale, scale, scale);
    node.position = (grip.position ? Vector3.FromArray(grip.position) : TOOL_POSITION).scale(TOOL_SCALE);
    node.rotation = grip.rotation ? Vector3.FromArray(grip.rotation) : TOOL_ROTATION;
    return node;
  }

  refreshTorchFire() {
    if (this.torchFire) this.torchFire.detach();
    const isTorch = (key) => Boolean(TOOL_TYPES[key]) && TOOL_TYPES[key].model === 'torch';
    if (this.offNode && isTorch(this.offNodeKey)) this.torchFireFor().attach(this.offNode);
    else if (this.toolNode && isTorch(this.toolNodeKey)) this.torchFireFor().attach(this.toolNode);
  }

  measureHips(skeleton) {
    const node = (names) => {
      const found = skeleton.bones.find((item) => names.includes(item.name));
      return found ? found.getTransformNode() : null;
    };
    const hipsBone = skeleton.bones.find((item) => isHips(item.name));
    const hips = hipsBone && hipsBone.getTransformNode();
    const left = node(PLAYER_LEFT_THIGH_BONES);
    const right = node(PLAYER_RIGHT_THIGH_BONES);
    const spine = node(PLAYER_LOWER_SPINE_BONES);
    if (!hips || !left || !right || !spine) return;
    refreshChain(left);
    refreshChain(right);
    refreshChain(spine);
    const toHips = hips.getWorldMatrix().clone().invert();
    const local = (item) => Vector3.TransformCoordinates(item.getAbsolutePosition(), toHips);
    const leftAt = local(left);
    const rightAt = local(right);
    const middle = leftAt.add(rightAt).scale(0.5);
    const across = leftAt.subtract(rightAt);
    const width = across.length();
    const side = across.normalize();
    const rise = local(spine).subtract(middle);
    const up = rise.subtract(side.scale(Vector3.Dot(rise, side))).normalize();
    const forward = Vector3.Cross(side, up).normalize();
    this.sheathFrame = { hips, middle, side, up, forward, width };
    const chest = this.idleNodes?.spine.at(-1);
    if (chest && this.armNodes && this.leftArm) {
      refreshChain(this.armNodes.upper);
      refreshChain(this.leftArm.upper);
      const toChest = chest.getWorldMatrix().clone().invert();
      const acrossChest = this.armNodes.upper.getAbsolutePosition().subtract(this.leftArm.upper.getAbsolutePosition());
      const riseChest = chest.getAbsolutePosition().subtract(hips.getAbsolutePosition());
      this.sheathFrame.back = {
        chest,
        right: Vector3.TransformNormal(acrossChest, toChest).normalize(),
        up: Vector3.TransformNormal(riseChest, toChest).normalize(),
      };
    }
  }

  setSheathedTool(key) {
    const next = key || null;
    if (this.sheathedKey === next) return;
    this.sheathedKey = next;
    this.refreshSheathNode();
  }

  refreshSheathNode() {
    if (this.sheathSlot) {
      this.sheathSlot.dispose(false, false);
      this.sheathSlot = null;
      this.sheathNode = null;
    }
    const frame = this.sheathFrame;
    const tool = TOOL_TYPES[this.sheathedKey];
    if (!frame || !this.handSlot || !tool || !tool.model || !tool.sheath) return;
    const template = this.toolTemplates[tool.model];
    if (template === undefined) {
      this.prefetchTool(this.sheathedKey);
      return;
    }
    const sheath = tool.sheath;
    const { hips, middle, side, up, forward, width } = frame;
    const node = instantiateModel(this.s, template, `playerSheathed_${tool.model}`);
    if (!node) return;
    const slot = new TransformNode('playerSheathSlot', this.s);
    slot.parent = hips;
    const outward = Math.sign(sheath.side || 0);
    const gap = outward * this.wornSum('hipGap');
    slot.position = middle
      .add(side.scale(width * ((sheath.side || 0) + gap)))
      .add(up.scale(width * (sheath.lift || 0)))
      .add(forward.scale(width * (sheath.ahead || 0)));
    const along = up.scale(-1)
      .add(forward.scale(-(sheath.back || 0)))
      .add(side.scale((sheath.out || 0) + outward * this.wornSum('hipTilt')))
      .normalize();
    const grip = tool.grip || {};
    const hang = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), along, hang);
    slot.rotationQuaternion = sheath.edge ? rollEdgeToward(hang, grip.edge, forward.scale(sheath.edge)) : hang;
    hips.computeWorldMatrix(true);
    this.handSlot.computeWorldMatrix(true);
    const handScale = Math.abs(this.handSlot.absoluteScaling.x) || 1;
    const hipsScale = Math.abs(hips.absoluteScaling.x) || 1;
    const scale = handScale * TOOL_SCALE * (grip.scale || 1) * (sheath.scale ?? 1) / hipsScale;
    node.parent = slot;
    node.scaling = new Vector3(scale, scale, scale);
    node.position = new Vector3(0, -(grip.hold || 0) * scale, 0);
    for (const mesh of node.getChildMeshes()) mesh.isPickable = false;
    this.sheathSlot = slot;
    this.sheathNode = node;
    this.showSheathed();
  }

  showSheathed() {
    if (this.sheathNode) this.sheathNode.setEnabled(this.toolNodeKey !== this.sheathedKey);
  }

  sheathPose() {
    const node = this.sheathNode;
    if (!node || node.isDisposed()) return null;
    node.computeWorldMatrix(true);
    return { rotation: node.absoluteRotationQuaternion.clone(), position: node.getAbsolutePosition().clone() };
  }

  refreshToolNode() {
    this.handoff = null;
    this.dropToolNode();
    const tool = TOOL_TYPES[this.heldToolKey];
    if (this.handSlot && tool && tool.model) {
      const template = this.toolTemplates[tool.model];
      if (template === undefined) this.prefetchTool(this.heldToolKey);
      else this.toolNode = this.placeInSlot(template, tool, this.handSlot, 'playerHeld');
      if (this.toolNode) this.toolNodeKey = this.heldToolKey;
    }
    this.showSheathed();
    this.refreshOffNode();
  }

  torchFireFor() {
    if (!this.torchFire) {
      this.torchFire = new TorchFire(this.s);
      if (this.onLightSource) this.onLightSource(this.torchFire.source, true);
    }
    return this.torchFire;
  }

  setHeldTool(key, instant = false, fromHip = false) {
    if (this.heldToolKey === (key || null)) return;
    this.heldToolKey = key || null;
    this.guardWrist = null;
    this.finishHipSwap();
    if (fromHip && !instant && this.ready && !this.lying && !this.dead && this.sheathSlot && this.armNodes) {
      this.strikeTimer = 0;
      const stow = Boolean(this.toolNode) && this.toolNodeKey === this.sheathedKey && key !== this.sheathedKey;
      const sheath = TOOL_TYPES[this.sheathedKey]?.sheath;
      const back = Boolean(sheath?.onBack && !sheath.oneHand);
      const around = Boolean(sheath?.oneHand);
      this.hipSwap = { time: 0, stow, back, around };
      if (back) this.toolSwapLeft = BACK_SWAP_TIME * (stow ? 1 - BACK_GRAB : BACK_GRAB);
      else if (around) this.toolSwapLeft = SIDE_SWAP_TIME * (stow ? 1 - SIDE_GRAB : SIDE_GRAB);
      else this.toolSwapLeft = HIP_SWAP_TIME * HIP_SWAP_SHARE;
      return;
    }
    const moving = this.wantsMove();
    if (instant || !this.ready || this.lying || this.dead || moving || this.strikeTimer > 0) {
      this.toolSwapLeft = 0;
      this.refreshToolNode();
      return;
    }
    this.pickUp();
    this.toolSwapLeft = this.pickupImpactTime();
  }

  updateFire() {
    const frame = this.s.getEngine().getDeltaTime() / 1000;
    const dt = Number.isFinite(frame) && frame > 0 ? Math.min(frame, 0.1) : 0.016;
    if (this.toolSwapLeft > 0) {
      this.toolSwapLeft -= dt;
      if (this.toolSwapLeft <= 0) {
        const from = this.hipSwap && !this.hipSwap.back ? this.sheathPose() : null;
        this.refreshToolNode();
        this.handoff = from ? { ...from, time: 0 } : null;
      }
    }
    this.restoreBones();
    const beats = PLAYER_ANIM_BEATS[this.strikeAnim];
    if (beats && this.strikeTimer > 0 && this.currentKey === this.strikeMotion) this.applyBeats(beats, dt);
    this.relaxIdle(dt);
    this.poseMotion(dt);
    this.poseWading(dt);
    this.fitTerrain(dt);
    this.poseCondition();
    this.idleGesture();
    this.reachDown(dt);
    this.poseIntro(dt);
    this.raiseToBed();
    this.curlInBed();
    this.cupDrinkHands(dt);
    this.standTaller(dt);
    this.leanIntoStrike();
    this.trackStrike(dt);
    this.aimStrike(beats);
    this.keepEyesOnTarget();
    this.standWithBow(dt);
    this.holdGuard(dt);
    this.clenchFists(dt);
    this.placeBackTool();
    this.reachHip(dt);
    this.reachPocket(dt);
    this.reachUse();
    this.poseClimb(dt);
    this.holdInFist(dt);
    this.holdOffHand();
    this.holdShield();
    this.holdSpellArm(dt);
    this.feedMouth(dt);
    this.placeScroll();
    this.placeRod(dt);
    this.placeBow(dt);
    this.updateSwingTrail(dt);
    if (this.torchFire) this.torchFire.update(dt);
  }

  trackStrike(dt) {
    const striking = this.strikeTimer > 0 && this.comboLevel != null && !this.swingProfile;
    this.strikeBlend = Math.max(0, Math.min(1, this.strikeBlend + (striking ? dt : -dt) / STRIKE_FADE));
  }

  aimStrike(beats) {
    this.gazeWeight = 0;
    this.spearWeight = 0;
    if (!this.strikeAim || !beats || !this.beatsClip || this.strikeTimer <= 0 || this.currentKey !== this.strikeMotion) return;
    const weapon = TOOL_TYPES[this.toolNodeKey]?.weapon;
    if (!this.hipsNode?.parent || !this.idleNodes || !this.armNodes || weapon?.skill !== 'blade') return;
    const right = new Vector3(Math.cos(this.bodyFacing), 0, -Math.sin(this.bodyFacing));
    if (!weapon.primary.lane) {
      const low = 1 - smoothstep(0.2, 0.96, this.strikeAim.height);
      if (!low) return;
      const time = (this.strikeTotal - this.strikeTimer) * this.strikePace;
      const impact = beats.windup.seconds + beats.strike.seconds;
      const release = impact + (this.strikeConnected ? beats.pause : 0);
      const fade = 1 - smoothstep(release, this.strikeTotal * this.strikePace, time);
      this.gazeWeight = low * smoothstep(0, beats.windup.seconds, time) * fade * 0.75;
      const swing = PLAYER_ANIM_SWING_ALONG[this.strikeAnim];
      const dip = low * (swing?.dip ?? 1) * smoothstep(0, impact, time) * fade;
      if (!dip) return;
      this.shiftHipsOverFeet(new Vector3(0, -0.105 * dip, 0));
      const { spine } = this.idleNodes;
      for (const node of spine) this.turnBone(node, right, 0.23 * dip / spine.length);
      this.turnBone(this.armNodes.upper, right, 0.2 * dip);
      return;
    }
    const { at } = this.beatNow(beats);
    const weight = smoothstep(0, beats.windup.to, at) * (1 - smoothstep(beats.strike.to, this.beatsClip, at));
    this.spearWeight = weight;
    this.gazeWeight = weight;
    const low = 1 - smoothstep(0.1, 1.2, this.strikeAim.height);
    const high = this.strikeAnim === 'spearJab' || this.strikeAnim === 'spearHigh';
    const reach = high ? low * weight * smoothstep(1.2, 1.8, this.strikeAim.distance) * smoothstep(0, beats.strike.to, at) : 0;
    const shift = this.bodyPitch(0).scale(0.16 * reach);
    shift.y = -0.17 * low * weight - 0.06 * reach;
    this.shiftHipsOverFeet(shift);
    const { spine } = this.idleNodes;
    for (const node of spine) this.turnBone(node, right, (0.33 * low * weight + 0.12 * reach) / spine.length);
    this.turnBone(this.armNodes.upper, right, 0.26 * low * weight);
  }

  chestYaw() {
    const side = this.armNodes.upper.getAbsolutePosition().subtract(this.leftArm.upper.getAbsolutePosition());
    return Math.atan2(side.z, -side.x);
  }

  keepEyesOnTarget() {
    if (!this.strikeBlend || !this.headSlot || !this.armNodes || !this.leftArm || !this.idleNodes?.neck) return;
    const { head } = this.idleNodes;
    refreshChain(head);
    refreshChain(this.armNodes.upper);
    refreshChain(this.leftArm.upper);
    const { ahead } = this.mouthFrame();
    const chest = angleGap(this.bodyFacing, this.chestYaw());
    const aside = angleGap(this.bodyFacing, Math.atan2(ahead.x, ahead.z));
    const wanted = Math.max(-EYES_ASIDE, Math.min(EYES_ASIDE, aside));
    const yaw = this.bodyFacing + chest + Math.max(-NECK_TWIST, Math.min(NECK_TWIST, angleGap(chest, wanted)));
    let pitch = Math.max(-EYES_DOWN, Math.asin(Math.max(-1, Math.min(1, ahead.y))));
    if (this.gazeWeight) {
      const eyes = head.getAbsolutePosition().y - this.root.position.y;
      const gaze = Math.atan2(this.strikeAim.height - eyes, this.strikeAim.distance);
      pitch += (Math.max(-0.9, Math.min(0.45, gaze)) - pitch) * this.gazeWeight;
    }
    const look = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const axis = Vector3.Cross(ahead, look);
    const weight = smoothstep(0, 1, this.strikeBlend);
    const angle = Math.atan2(axis.length(), Vector3.Dot(ahead, look));
    if (axis.lengthSquared() > 1e-8) this.turnHead(axis.normalize(), angle * weight);
    refreshChain(head);
    const turned = this.mouthFrame();
    const level = Vector3.Up().subtract(turned.ahead.scale(turned.ahead.y)).normalize();
    const tilt = Math.atan2(Vector3.Dot(turned.ahead, Vector3.Cross(turned.up, level)), Vector3.Dot(turned.up, level));
    this.turnHead(turned.ahead, Math.sign(tilt) * Math.max(0, Math.abs(tilt) - HEAD_TILT) * weight);
  }

  turnHead(axis, angle) {
    this.turnBone(this.idleNodes.neck, axis, angle * NECK_SHARE);
    this.turnBone(this.idleNodes.head, axis, angle * (1 - NECK_SHARE));
  }

  strikeProgress() {
    if (!this.strikeTotal) return 0;
    let progress = 1 - this.strikeTimer / this.strikeTotal;
    if (!this.swingProfile) return progress;
    const impact = this.swingTiming?.impact ?? this.strikeImpactShare;
    if (this.strikeConnected && progress > impact) {
      const elapsed = progress - impact;
      const pause = SWING_HIT_PAUSE / this.strikeTotal;
      progress -= Math.min(elapsed, pause) * (1 - smoothstep(pause + NOVICE_SWING_HALF, 1 - impact, elapsed));
    }
    if (!this.swingTiming || progress <= this.swingTiming.start) return progress;
    const { start, speed, finish, poseEnd } = this.swingTiming;
    if (progress <= finish) return start + (progress - start) * speed;
    return poseEnd + (1 - poseEnd) * (progress - finish) / (1 - finish);
  }

  updateSwingTrail(dt) {
    const tool = TOOL_TYPES[this.heldToolKey];
    const held = tool && tool.weapon && this.toolNodeKey === this.heldToolKey && this.toolSwapLeft <= 0 ? this.toolNode : null;
    if (!this.root || (!held && !this.swingTrail)) return;
    if (!this.swingTrail) this.swingTrail = new SwingTrail(this.s, this.root);
    const progress = this.strikeProgress();
    const delta = progress - this.strikeImpactShare;
    const beats = PLAYER_ANIM_BEATS[this.strikeAnim];
    const swinging = this.strikeTimer > 0 && (beats ? this.beatNow(beats).swinging : this.swingProfile?.back
      ? (this.swingProfile.spin ? progress >= 0.21 : delta >= -WARRIOR_DRIVE) && delta <= WARRIOR_FOLLOW
      : this.swingProfile ? Math.abs(delta) <= NOVICE_SWING_HALF
      : true);
    this.swingTrail.paint(this.trailPaint);
    this.swingTrail.update(dt, held, swinging);
  }

  clenchFists(dt) {
    const bare = !this.heldToolKey && (this.strikeTimer > 0 || this.currentKey === 'combatStance');
    this.fistBlend = Math.max(0, Math.min(1, this.fistBlend + (bare ? dt : -dt) / STRIKE_FADE));
    if (!this.fistBlend) return;
    for (const arm of [this.armNodes, this.offHandKey ? null : this.leftArm]) {
      if (!arm) continue;
      const loose = arm.fingers.map((node) => node.rotationQuaternion?.clone());
      refreshChain(arm.hand);
      this.closeFist(BARE_FIST_CURL, arm, FINGER_BEND);
      arm.fingers.forEach((node, index) => {
        if (loose[index]) Quaternion.SlerpToRef(loose[index], node.rotationQuaternion, this.fistBlend, node.rotationQuaternion);
      });
    }
  }

  holdInFist(dt) {
    const tool = TOOL_TYPES[this.toolNodeKey];
    const grip = tool && tool.grip;
    if (this.climb || this.fishing() || !grip || !grip.fist || !this.toolNode || !this.handSlot || !this.armNodes) return;
    if (this.toolSwapLeft > 0 && !this.hipSwap) return;
    if (grip.support) {
      this.swingHold = 0;
    } else {
      this.lockWrist((grip.wrist || 0) * (1 - this.guardBlend) * (1 - this.hipWeight), dt);
      this.holdSwingWrist(dt);
      this.alignSwing(grip);
      this.carryWrist(dt);
      if (grip.wristBend && (this.swingHold || this.guardBlend)) this.supportWrist(grip);
    }
    for (const node of [this.armNodes.upper, this.armNodes.fore, this.armNodes.hand, this.handSlot]) {
      if (node) node.computeWorldMatrix(true);
    }
    let fist = this.closeFist(grip.curl || 0, this.armNodes, grip.joints);
    if (!fist) return;
    const swinging = this.strikeTimer > 0 && Boolean(this.swingProfile);
    const support = grip.support && this.weaponDrawn && !this.offHandKey && !this.offNode && !this.hipSwap && !this.handoff && this.leftArm;
    const ready = swinging || ['combatStance', 'walk', 'run', 'crouchWalk', 'crouchIdle', 'turnLeft', 'turnRight'].includes(this.currentKey);
    this.supportBlend = support ? Math.max(0, Math.min(1, this.supportBlend + (ready ? dt : -dt) / GUARD_FADE)) : 0;
    const transfer = this.hipSwap?.back && tool.sheath?.onBack ? this.hipSwap.transfer : null;
    if (transfer != null) this.supportBlend = 1;
    let swingAxis;
    if (this.supportBlend) {
      swingAxis = this.guideSwingGrip(grip, this.supportBlend, swinging, transfer);
      refreshChain(this.handSlot);
      fist = this.fistCenter();
    }
    this.shiftToThumb(fist, this.armNodes, grip);
    const axis = swingAxis || this.gripAxis(grip);
    if (this.hipSwap?.axis) axis.copyFrom(Vector3.Lerp(this.hipSwap.axis, axis, this.hipSwap.free).normalize());
    let wanted = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), axis, wanted);
    const holdPoint = new Vector3(0, grip.hold || 0, 0);
    const palm = grip.offset && this.palmFrame(this.armNodes);
    if (palm) {
      fist = palm.knuckle.add(palm.palm.scale(grip.depth)).subtract(palm.fingers.scale(0.014));
      const { thumb } = this.armNodes;
      if (thumb?.parent) {
        refreshChain(thumb);
        this.aimBone(thumb.parent, thumb, fist.add(axis.scale(0.04)).add(palm.palm.scale(0.03)), 1);
      }
      wanted = rollEdgeToward(wanted, [0, 0, -1], palm.palm);
      holdPoint.x = grip.offset[0];
      holdPoint.z = grip.offset[1];
    } else if (grip.edge) {
      const edge = grip.support && this.supportBlend ? this.swingEdge : null;
      wanted = rollEdgeToward(wanted, grip.edge, edge || Vector3.TransformNormal(Vector3.Up(), this.handSlot.getWorldMatrix()));
    }
    this.setToolPose(wanted);
    const hold = Vector3.TransformNormal(holdPoint, this.toolNode.getWorldMatrix());
    const at = fist.subtract(hold);
    const handoff = this.handoff;
    if (handoff) {
      handoff.time += dt;
      const t = Math.min(1, handoff.time / HIP_HANDOFF_TIME);
      this.blendToolPose(handoff.rotation, handoff.position, wanted, at, smoothstep(0, 1, t));
      if (t >= 1) this.handoff = null;
      return;
    }
    const hip = this.hipSwap?.stow && !this.hipSwap.back && this.toolSwapLeft > 0 ? this.sheathPose() : null;
    if (hip) {
      this.blendToolPose(wanted, at, hip.rotation, hip.position, smoothstep(0, 1, 1 - this.toolSwapLeft / HIP_HANDOFF_TIME));
      return;
    }
    this.toolNode.setAbsolutePosition(at);
  }

  swingPivot(t) {
    const { spin, impact } = this.swingProfile;
    return spin ? smoothstep(0, impact, t) : 0;
  }

  bladeRoll(t, extended) {
    const guard = this.guardRoll ?? 0;
    if (!this.swingProfile || this.strikeTimer <= 0) return guard;
    const { edgeRoll, rising, side, impact, recover, carry } = this.swingProfile;
    const cut = (edgeRoll ?? (rising ? 180 : Math.min(1, Math.abs(side) * 1.5) * 90)) * (Math.sign(side) || 1);
    if (this.guardRoll == null) return cut * extended;
    const entry = this.swingEntryRoll ?? guard;
    const exit = guard + ((carry?.[3] ?? guard) - guard) * this.swingLink;
    return entry + (cut - entry) * smoothstep(0, impact - WARRIOR_DRIVE, t)
      + (exit - cut) * smoothstep(recover, 1, t);
  }

  warriorSwingPose(t) {
    const { back, hit, end, impact, recover, carry } = this.swingProfile;
    const start = impact - WARRIOR_DRIVE;
    const finish = impact + WARRIOR_FOLLOW;
    if (t < start) {
      const entry = this.swingEntryPose || this.swingGuard;
      return Vector3.Lerp(entry, Vector3.FromArray(back), smoothstep(0, start, t));
    }
    if (t < impact) return Vector3.Lerp(Vector3.FromArray(back), Vector3.FromArray(hit), ((t - start) / WARRIOR_DRIVE) ** 2);
    if (t < finish) return Vector3.Lerp(Vector3.FromArray(hit), Vector3.FromArray(end), 1 - ((finish - t) / WARRIOR_FOLLOW) ** 2);
    const ready = carry ? Vector3.Lerp(this.swingGuard, Vector3.FromArray(carry), this.swingLink) : this.swingGuard;
    return Vector3.Lerp(Vector3.FromArray(end), ready, smoothstep(recover, 1, t));
  }

  swingTransition(t) {
    const entry = this.swingEntry * (1 - smoothstep(0, this.strikeImpactShare - NOVICE_SWING_HALF - 0.025, t));
    if (!this.swingProfile.link) return entry;
    return entry + this.swingProfile.link * this.swingLink * smoothstep(this.swingProfile.recover, 1, t);
  }

  guideSwingGrip(grip, weight, swinging, transfer = null) {
    const right = this.armNodes;
    const left = this.leftArm;
    refreshChain(right.hand);
    refreshChain(left.hand);
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const shoulders = () => right.upper.getAbsolutePosition().subtract(left.upper.getAbsolutePosition()).normalize();
    let side = shoulders();
    const t = swinging ? this.strikeProgress() : 0;
    const warrior = grip.support && transfer == null ? this.warriorGuard : 0;
    const trained = grip.support && transfer == null ? this.apprenticeGuard : 0;
    const pose = swinging && this.swingProfile.back ? this.warriorSwingPose(t) : null;
    const transition = swinging && !pose ? this.swingTransition(t) : 0;
    const impact = this.strikeImpactShare;
    const lowAim = swinging && this.strikeAim ? 1 - smoothstep(0.18, 0.96, this.strikeAim.height) : 0;
    const dip = lowAim ? lowAim * smoothstep(impact - 0.23, impact, t) * (1 - smoothstep(impact, impact + 0.19, t)) : 0;
    const maxTilt = grip.slideTo == null ? 31 : 44;
    const tilt = dip ? dip * (maxTilt - 8 * smoothstep(1, 2.2, this.strikeAim.distance)) : 0;
    const aimedPitch = (angle) => angle - Math.min(tilt, Math.max(0, angle + maxTilt));
    const shoulderSide = Vector3.Cross(forward, side).y;
    if (warrior || pose) {
      const facing = Vector3.Cross(Vector3.Up(), side).normalize();
      const yaw = Math.atan2(Vector3.Cross(facing, forward).y, Vector3.Dot(facing, forward));
      const turn = (yaw * 0.85 - (pose || this.swingGuard).x * 0.0078) * (pose ? 1 : warrior);
      const { spine, head } = this.idleNodes;
      for (const node of spine) this.turnBone(node, Vector3.Up(), turn / spine.length);
      this.turnBone(head, Vector3.Up(), -turn * 0.7);
      refreshChain(right.hand);
      refreshChain(left.hand);
      side = shoulders();
    } else if (swinging) {
      const facing = Vector3.Cross(Vector3.Up(), side).normalize();
      const yaw = Math.atan2(Vector3.Cross(facing, forward).y, Vector3.Dot(facing, forward));
      const windup = smoothstep(0, impact - (trained ? 0.13 : 0.2), t) * (1 - smoothstep(impact - 0.11, impact, t));
      const follow = smoothstep(impact - 0.025, impact + NOVICE_SWING_HALF, t) * (1 - smoothstep(this.swingProfile.recover ?? impact + 0.14, 1, t));
      const square = smoothstep(0, impact, t) * (1 - smoothstep(impact, 1, t));
      const direction = Math.sign(shoulderSide) * this.swingProfile.side;
      const { spine, head } = this.idleNodes;
      const turn = yaw * square * 0.85 + direction * (windup * (trained ? 1.23 : 1.06) - follow * 1.14) + Math.sign(shoulderSide) * transition * 0.54;
      for (const node of spine) this.turnBone(node, Vector3.Up(), turn / spine.length);
      this.turnBone(head, Vector3.Up(), -turn * 0.65);
      refreshChain(right.hand);
      refreshChain(left.hand);
      side = shoulders();
    }
    const center = Vector3.Center(right.upper.getAbsolutePosition(), left.upper.getAbsolutePosition());
    const chest = Vector3.Cross(Vector3.Up(), side).normalize();
    const guard = forward.scale(0.7 + 0.18 * trained).add(Vector3.Up().scale(1 - 0.53 * trained))
      .subtract(side.scale(0.32 + 0.31 * trained)).normalize();
    let axis = guard;
    if (grip.support) this.swingEdge = forward.scale(guard.y).subtract(Vector3.Up().scale(Vector3.Dot(guard, forward))).normalize();
    let offset = forward.scale(0.36).add(new Vector3(0, -0.26, 0));
    if (trained) {
      offset.addInPlace(side.scale(0.16 * trained));
      offset.y += 0.14 * trained;
    }
    if (pose || warrior) {
      const { x: sweep, y: angle, z: height } = pose || this.swingGuard;
      const pitch = aimedPitch(angle);
      const blend = pose ? 1 : warrior;
      const extended = pose ? smoothstep(0, 0.2, t) * (1 - smoothstep(0.76, 1, t)) : 0;
      const profile = this.swingProfile;
      const fixedGrip = grip.slideTo == null;
      const extension = pose && fixedGrip
        ? smoothstep(impact - WARRIOR_DRIVE, impact, t) * (1 - smoothstep(impact, profile.recover, t))
        : extended;
      const length = fixedGrip ? 0.36 + 0.09 * extension - 0.06 * smoothstep(0.2, 0.4, height) : 0.37 + 0.21 * extension;
      const wide = fixedGrip ? smoothstep(30, 90, sweep) : 0;
      const reach = chest.scale(length - 0.07 * wide).add(side.scale(sweep / (480 + 880 * wide)));
      reach.y = height;
      offset = Vector3.Lerp(offset, reach, blend);
      axis = Vector3.Lerp(guard, this.bodyPitch(pitch, -sweep), blend).normalize();
      const down = this.bodyPitch(pitch - 90, -sweep);
      const across = this.bodyPitch(0, 90 - sweep);
      this.swingRoll = this.bladeRoll(t, extended);
      const roll = this.swingRoll * Math.PI / 180;
      const edge = down.scale(Math.cos(roll)).add(across.scale(Math.sin(roll)));
      this.swingEdge = Vector3.Lerp(this.swingEdge, edge, blend).normalize();
    } else if (swinging) {
      const { side: direction, lift, pitch, drop } = this.swingProfile;
      const overhead = direction === 0;
      const raised = overhead ? forward.scale(0.19) : chest.scale(0.38).add(side.scale(direction * 0.34));
      raised.y = lift;
      const contact = forward.scale(0.62);
      contact.y = -0.07;
      const finish = chest.scale(0.44).subtract(side.scale(direction * 0.32));
      finish.y = (trained ? -0.04 : -0.13) + drop * 0.005;
      const driveStart = impact - NOVICE_SWING_HALF;
      const followEnd = impact + (overhead ? 0.05 : NOVICE_SWING_HALF);
      const recover = this.swingProfile.recover ?? followEnd + (overhead ? 0.12 : 0.055);
      const swing = (start, back, strike, end) => {
        if (t < driveStart) return Vector3.Lerp(start, back, smoothstep(0, driveStart - (trained ? 0.025 : 0.1), t));
        if (t < impact) return Vector3.Lerp(back, strike, ((t - driveStart) / NOVICE_SWING_HALF) ** 1.35);
        if (t < followEnd) return Vector3.Lerp(strike, end, 1 - ((followEnd - t) / (followEnd - impact)) ** 2);
        return Vector3.Lerp(end, start, smoothstep(recover, 1, t));
      };
      offset = swing(offset, raised, contact, finish);
      const sign = Math.sign(shoulderSide);
      const guardYaw = Math.atan2(Vector3.Cross(forward, guard).y, Vector3.Dot(forward, guard));
      const guardAngles = new Vector3(Math.asin(guard.y), guardYaw, 0).scale(180 / Math.PI);
      const angles = swing(guardAngles, new Vector3(pitch, 154 * direction * sign, 0),
        new Vector3(this.swingProfile.contact ?? -6, 0, 0), new Vector3(drop, -145 * direction * sign, 0));
      if (transition) {
        const weight = Math.abs(transition);
        offset.addInPlace(side.scale(transition * 0.24 - weight * 0.16));
        offset.y += weight * 0.26;
        angles.y += sign * transition * 64 - weight * guardAngles.y;
        angles.x += weight * (42 - guardAngles.x);
      }
      angles.x = aimedPitch(angles.x);
      axis = this.bodyPitch(angles.x, angles.y);
      if (grip.support) {
        const down = this.bodyPitch(angles.x - 90, angles.y);
        const across = this.bodyPitch(0, angles.y - 90 * Math.sign(direction * sign));
        const cut = smoothstep(0, driveStart, t) * (1 - smoothstep(recover, 1, t));
        if (this.swingProfile.edgeRoll != null) {
          const roll = this.swingProfile.edgeRoll * cut * Math.PI / 180;
          this.swingEdge = down.scale(Math.cos(roll)).add(across.scale(Math.sin(roll)));
        } else this.swingEdge = Vector3.Lerp(down, across, Math.abs(direction) * cut).normalize();
      }
    }
    offset.y -= 0.22 * dip;
    const depth = Vector3.Dot(offset, chest);
    const minDepth = 0.32 - 0.2 * smoothstep(0.25, 0.55, offset.y);
    if (depth < minDepth) offset.addInPlace(chest.scale(minDepth - depth));
    if (offset.length() > 0.61) offset.normalize().scaleInPlace(0.61);
    let supportAt = grip.support ?? grip.hold;
    if (grip.support && grip.slideTo != null && swinging) {
      const slide = smoothstep(impact - 0.19, impact, t) * (1 - smoothstep(impact + 0.1, 1, t));
      supportAt += (grip.slideTo - supportAt) * slide;
    }
    const model = transfer != null ? this.sheathNode : this.toolNode;
    const scale = Vector3.TransformNormal(Vector3.Up(), model.computeWorldMatrix(true)).length();
    const spacing = (supportAt - grip.hold) * scale;
    let target = center.add(offset).subtract(axis.scale(spacing / 2));
    let lift = 0;
    if (transfer != null) {
      const slot = this.sheathSlot;
      const back = Vector3.TransformNormal(Vector3.Up(), slot.getWorldMatrix()).normalize();
      const raise = smoothstep(0, 0.45, transfer);
      const lower = smoothstep(0.54, 1, transfer);
      const over = smoothstep(0.23, 0.77, transfer);
      lift = 1 - lower;
      const high = center.add(chest.scale(-0.24 + 0.57 * over));
      high.y += 0.59;
      const behind = slot.getAbsolutePosition().add(back.scale(spacing / 2));
      const middle = Vector3.Lerp(behind, high, raise);
      axis = Vector3.Lerp(Vector3.Lerp(back, side.negate(), raise), axis, lower).normalize();
      target = Vector3.Lerp(middle.add(axis.scale(-spacing / 2)), target, lower);
      const blade = Vector3.Lerp(Vector3.Up(), chest, smoothstep(0, 0.6, transfer)).normalize();
      this.swingEdge = Vector3.Lerp(blade, this.swingEdge, lower).normalize();
    }
    const reachingBack = transfer === 0 && this.hipWeight > 0;
    const raised = [];
    for (const arm of [right, left]) {
      const outward = arm === right ? side : side.negate();
      const pole = outward.scale(1 + 1.6 * lift).add(new Vector3(0, -1.4 + 2.8 * lift, 0));
      if (lift) {
        pole.addInPlace(chest.scale(0.9 * lift));
        const rise = reachingBack ? smoothstep(0, 0.65, this.hipWeight) : lift;
        const shrug = 0.3 + 0.18 * smoothstep(0, 0.45, transfer);
        this.turnBone(arm.upper.parent, Vector3.Cross(outward, Vector3.Up()).normalize(), shrug * rise);
        refreshChain(arm.hand);
        const elbow = arm.upper.getAbsolutePosition().add(outward).add(chest.scale(0.55));
        this.aimBone(arm.upper, arm.fore, elbow, rise);
        refreshChain(arm.hand);
        this.aimBone(arm.fore, arm.hand, arm.fore.getAbsolutePosition().add(Vector3.Up()), rise);
        refreshChain(arm.hand);
        if (reachingBack) {
          for (const bone of [arm.upper, arm.fore, arm.hand]) {
            raised.push([bone, bone.rotationQuaternion?.clone() || Quaternion.FromEulerVector(bone.rotation)]);
          }
        }
      }
      const point = arm === right ? target : this.fistCenter(right);
      if (arm === left) {
        refreshChain(this.handSlot);
        this.shiftToThumb(point, right, grip);
        point.addInPlace(this.gripAxis(grip).scale(spacing));
        const curl = transfer === 0 ? smoothstep(0.7, 1, this.hipWeight) : 1;
        this.closeFist(grip.curl * weight * curl, arm, grip.joints ?? FINGER_BEND);
      }
      if (reachingBack) {
        point.copyFrom(this.sheathSlot.getAbsolutePosition());
        if (arm === left) point.addInPlace(axis.scale(spacing));
      }
      const passes = grip.slideTo == null ? 4 : 2;
      for (let i = 0; i < passes; i++) {
        const fist = this.fistCenter(arm);
        refreshChain(arm.thumb);
        this.shiftToThumb(fist, arm, grip);
        const wrist = point.subtract(fist.subtract(arm.hand.getAbsolutePosition()));
        this.reachArm(arm.upper, arm.fore, arm.hand, wrist, pole, weight);
        if (arm === right) refreshChain(this.handSlot);
        const now = this.gripAxis(arm === right ? grip : {}, arm);
        const turn = Vector3.Cross(now, axis);
        if (turn.lengthSquared() > 1e-8) this.turnBone(arm.hand, turn.normalize(), Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(now, axis)))) * weight);
        const palm = this.fistCenter(arm).subtract(arm.hand.getAbsolutePosition());
        const inward = point.subtract(arm.fore.getAbsolutePosition());
        palm.subtractInPlace(axis.scale(Vector3.Dot(palm, axis)));
        inward.subtractInPlace(axis.scale(Vector3.Dot(inward, axis)));
        const roll = Math.atan2(Vector3.Dot(axis, Vector3.Cross(palm, inward)), Vector3.Dot(palm, inward));
        this.turnBone(arm.hand, axis, roll * weight);
      }
      if (grip.support && arm.handRest && arm.hand.parent === arm.fore) {
        const delta = arm.hand.rotationQuaternion.multiply(arm.handRest.conjugate());
        const local = arm.hand.position.clone().normalize();
        const twist = 2 * Math.atan2(delta.x * local.x + delta.y * local.y + delta.z * local.z, delta.w);
        const along = arm.hand.getAbsolutePosition().subtract(arm.fore.getAbsolutePosition()).normalize();
        this.turnBone(arm.fore, along, twist);
        refreshChain(arm.hand);
        this.turnBone(arm.hand, along, -twist);
      }
      refreshChain(arm.thumb);
    }
    for (const [bone, start] of raised) {
      const blend = smoothstep(0.35, 1, this.hipWeight);
      Quaternion.SlerpToRef(start, bone.rotationQuaternion, blend, bone.rotationQuaternion);
      const turned = this.boneTurns.get(bone);
      if (turned) turned.turned = bone.rotationQuaternion.clone();
    }
    if (pose && this.swingProfile.spin) {
      const angle = Math.PI * 2 * this.swingPivot(t);
      this.turnBone(this.hipsNode, Vector3.Up(), angle);
      refreshChain(right.thumb);
      this.swingEdge = Vector3.TransformNormal(this.swingEdge, Matrix.RotationY(angle));
    }
  }

  blendToolPose(fromRotation, fromPosition, toRotation, toPosition, k) {
    this.setToolPose(Quaternion.Slerp(fromRotation, toRotation, k));
    this.toolNode.setAbsolutePosition(Vector3.Lerp(fromPosition, toPosition, k));
  }

  setToolPose(rotation) {
    const world = Matrix.Identity();
    rotation.toRotationMatrix(world);
    const parent = Matrix.Identity();
    this.handSlot.absoluteRotationQuaternion.toRotationMatrix(parent);
    if (!this.toolNode.rotationQuaternion) this.toolNode.rotationQuaternion = Quaternion.Identity();
    Quaternion.FromRotationMatrixToRef(world.multiply(Matrix.Invert(parent)), this.toolNode.rotationQuaternion);
    this.toolNode.computeWorldMatrix(true);
  }

  alignSwing(grip) {
    const swing = this.swingHold > 0 ? PLAYER_ANIM_SWING_ALONG[this.strikeMotion] ?? PLAYER_ANIM_SWING_ALONG[this.strikeAnim] : null;
    if (!swing || !this.strikeTotal) return;
    const beats = PLAYER_ANIM_BEATS[this.strikeAnim];
    const progress = beats ? (this.strikeTimer > 0 ? this.beatNow(beats).at : this.beatsClip)
      : this.strikeTimer > 0 ? 1 - this.strikeTimer / this.strikeTotal : 1;
    const key = swing.path && this.swingKey(swing.path, progress);
    const ramp = key ? 1 : Math.max(0, Math.min(1, (progress - swing.from) / Math.max(0.01, swing.full - swing.from)));
    const release = swing.release ? Math.max(0, Math.min(1, (swing.release - progress) / (swing.release - swing.full))) : 1;
    const along = (key ? key.share : swing.share * Math.min(1, ramp / (swing.grab || 1)) * release) * this.swingHold;
    if (!along) return;
    const { fore, hand } = this.armNodes;
    refreshChain(this.handSlot);
    const target = key ? this.bodyPitch(key.pitch, key.yaw) : swing.pitch
      ? this.bodyPitch(swing.pitch[0] + (swing.pitch[1] - swing.pitch[0]) * ramp,
        swing.yaw ? swing.yaw[0] + (swing.yaw[1] - swing.yaw[0]) * ramp : 0)
      : hand.getAbsolutePosition().subtract(fore.getAbsolutePosition()).normalize();
    if (this.spearWeight) {
      const fist = this.fistCenter().subtract(this.root.position);
      const scale = Vector3.TransformNormal(Vector3.Up(), this.toolNode.computeWorldMatrix(true)).length();
      const reach = scale * (1 - grip.hold);
      const rise = Math.max(-0.85, Math.min(0.65, (this.strikeAim.height - fist.y) / reach));
      const forward = this.bodyPitch(0);
      const right = new Vector3(forward.z, 0, -forward.x);
      const side = Math.max(-0.35, Math.min(0.35, -Vector3.Dot(fist, right) / reach));
      const aimed = forward.scale(Math.sqrt(1 - rise * rise - side * side)).add(right.scale(side));
      aimed.y = rise;
      Vector3.LerpToRef(target, aimed, this.spearWeight, target);
      target.normalize();
    }
    const now = this.gripAxis(grip);
    const axis = Vector3.Cross(now, target);
    if (axis.lengthSquared() < 1e-8) return;
    const full = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(now, target))));
    const angle = Math.min(swing.limit || SWING_TURN_LIMIT, full * along);
    const parent = Matrix.Identity();
    hand.parent.absoluteRotationQuaternion.toRotationMatrix(parent);
    const local = Matrix.Identity();
    hand.rotationQuaternion.toRotationMatrix(local);
    const world = local.multiply(parent).multiply(Matrix.RotationAxis(axis.normalize(), angle));
    Quaternion.FromRotationMatrixToRef(world.multiply(Matrix.Invert(parent)), hand.rotationQuaternion);
  }

  swingKey(path, at) {
    const next = path.findIndex((key) => key.at > at);
    if (next <= 0) return next ? path.at(-1) : path[0];
    const [from, to] = [path[next - 1], path[next]];
    const share = (at - from.at) / (to.at - from.at);
    const mix = (name) => from[name] + (to[name] - from[name]) * share;
    return { pitch: mix('pitch'), yaw: mix('yaw'), share: mix('share') };
  }

  bodyPitch(degrees, yaw = 0) {
    const pitch = degrees * Math.PI / 180;
    const ahead = Math.cos(pitch);
    const facing = this.bodyFacing + yaw * Math.PI / 180;
    return new Vector3(Math.sin(facing) * ahead, Math.sin(pitch), Math.cos(facing) * ahead);
  }

  easeWrist() {
    this.wristFrom = this.wristLast;
    this.wristCarry = this.wristFrom ? WRIST_CARRY : 0;
  }

  carryWrist(dt) {
    const wrist = this.armNodes.hand.rotationQuaternion;
    if (!wrist) return;
    if (this.wristCarry > 0) {
      this.wristCarry = Math.max(0, this.wristCarry - dt);
      Quaternion.SlerpToRef(wrist, this.wristFrom, smoothstep(0, WRIST_CARRY, this.wristCarry), wrist);
    }
    this.wristLast = wrist.clone();
  }

  supportWrist(grip) {
    const { hand, fore, handRest, fingers } = this.armNodes;
    const weight = Math.min(1, this.swingHold + this.guardBlend);
    const middle = fingers[3];
    if (!middle || !handRest || hand.parent !== fore) return;
    refreshChain(this.handSlot);
    refreshChain(middle);
    const along = hand.getAbsolutePosition().subtract(fore.getAbsolutePosition()).normalize();
    const shaft = this.gripAxis(grip);
    const palm = middle.getAbsolutePosition().subtract(hand.getAbsolutePosition()).normalize();
    const across = palm.subtract(shaft.scale(Vector3.Dot(palm, shaft)));
    const roll = Math.atan2(Vector3.Dot(shaft, Vector3.Cross(across, along)), Vector3.Dot(across, along));
    this.turnBone(hand, shaft, roll * weight);
    refreshChain(middle);
    const bent = middle.getAbsolutePosition().subtract(hand.getAbsolutePosition()).normalize();
    const axis = Vector3.Cross(bent, along);
    const excess = Math.atan2(axis.length(), Vector3.Dot(bent, along)) - grip.wristBend;
    if (excess > 0) {
      const correction = excess * weight;
      this.turnBone(hand, axis.normalize(), correction);
      this.turnBone(fore, axis, -Math.min(0.42, correction * 0.8));
      refreshChain(hand);
      along.copyFrom(hand.getAbsolutePosition()).subtractInPlace(fore.getAbsolutePosition()).normalize();
    }
    const delta = hand.rotationQuaternion.multiply(handRest.conjugate());
    const local = hand.position.normalizeToNew();
    const twist = 2 * Math.atan2(delta.x * local.x + delta.y * local.y + delta.z * local.z, delta.w);
    const share = Math.atan2(Math.sin(twist), Math.cos(twist)) * FOREARM_ROLL * weight;
    this.turnBone(fore, along, share);
    refreshChain(hand);
    this.turnBone(hand, along, -share);
  }

  holdSwingWrist(dt) {
    const step = dt / SWING_HOLD_FADE;
    this.swingHold = Math.max(0, Math.min(1, this.swingHold + (this.strikeTimer > 0 ? step : -step)));
    const own = PLAYER_ANIM_SWING_ALONG[this.strikeAnim]?.ownWrist;
    if (own === true) return;
    const beats = PLAYER_ANIM_BEATS[this.strikeAnim];
    const at = own && beats ? (this.strikeTimer > 0 ? this.beatNow(beats).at : this.beatsClip) : 0;
    const held = this.swingHold * (own ? 1 - smoothstep(own[0], own[1], at) : 1);
    const { hand, handRest } = this.armNodes;
    const target = this.guardWrist || handRest;
    if (!held || !target) return;
    if (!hand.rotationQuaternion) hand.rotationQuaternion = Quaternion.FromEulerVector(hand.rotation);
    Quaternion.SlerpToRef(hand.rotationQuaternion, target, held, hand.rotationQuaternion);
  }

  restoreBones() {
    for (const [node, last] of this.boneTurns) {
      if (node.rotationQuaternion && node.rotationQuaternion.equalsWithEpsilon(last.turned, 1e-6)) {
        node.rotationQuaternion.copyFrom(last.base);
      }
    }
  }

  relaxIdle(dt) {
    if (!this.armNodes || !this.idleNodes || !this.root) return;
    const calm = (this.currentKey === 'idle' || this.currentKey === 'holdTool')
      && this.strikeTimer <= 0 && this.pickupTimer <= 0 && this.igniteTimer <= 0
      && !this.lying && !this.dead && this.toolSwapLeft <= 0;
    this.idleRelax = Math.max(0, Math.min(1, this.idleRelax + (calm ? dt : -dt) / IDLE_FADE));
    this.updateGlance(dt, calm && !this.needsRest() && this.motion.standing < this.motion.gestureAt - 0.6 && this.motion.effort < 0.3);
    if (!this.idleRelax && !this.glance.yaw) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    const arms = [[this.armNodes.upper, this.armNodes.fore, 1]];
    if (!this.offNode) arms.push([this.idleNodes.leftUpper, this.idleNodes.leftFore, -1]);
    for (const [upper, fore, side] of arms) {
      this.turnBone(upper, forward, side * IDLE_ARM_IN * this.idleRelax);
      this.turnBone(fore, right, -IDLE_ELBOW * this.idleRelax);
    }
    this.turnBone(this.idleNodes.head, Vector3.Up(), this.glance.yaw);
  }

  reachDown(dt) {
    if (!this.armNodes || !this.idleNodes || !this.root) return;
    const reaching = this.pickupTimer > 0 && this.pickupKey === 'pickup';
    if (this.pickupPoint) {
      if (reaching || this.currentKey === 'pickupRise') {
        this.reachPickup(reaching);
        return;
      }
      this.pickupPoint = null;
    }
    this.reach = Math.max(0, Math.min(1, this.reach + (reaching ? dt : -dt) / REACH_FADE));
    if (!this.reach) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    for (const node of this.idleNodes.spine) this.turnBone(node, right, REACH_BEND * this.reach);
    const ground = this.root.position.y + REACH_LIFT;
    const arms = [
      [this.idleNodes.leftUpper, this.idleNodes.leftFore, this.idleNodes.leftHand],
      [this.armNodes.upper, this.armNodes.fore, this.armNodes.hand],
    ];
    arms.forEach(([upper, fore, hand]) => {
      if (!upper || !fore || !hand) return;
      refreshChain(hand);
      const shoulder = upper.getAbsolutePosition();
      const target = new Vector3(shoulder.x + forward.x * REACH_AHEAD, ground, shoulder.z + forward.z * REACH_AHEAD);
      this.aimBone(upper, hand, target);
      refreshChain(hand);
      this.aimBone(fore, hand, target);
    });
  }

  reachPickup(reaching) {
    const point = this.pickupPoint;
    const time = reaching ? -this.pickupImpactAt : PICKUP_HOLD + this.pickupRiseLength - this.riseTimer;
    const release = 1 - smoothstep(PICKUP_HOLD, PICKUP_HOLD + 0.24, time);
    if (!release) return;
    const weight = smoothstep(-0.49, -0.035, time) * release;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    const sign = this.pickupLeft ? 1 : -1;
    const arm = this.pickupLeft ? this.leftArm : this.armNodes;
    const balance = this.pickupLeft ? this.armNodes : this.leftArm;
    const { spine, head } = this.idleNodes;
    const delta = point.subtract(this.root.position);
    const bend = Math.max(0.2, Math.min(1, 0.78 - delta.y));
    for (const node of spine) {
      this.turnBone(node, right, bend * weight / spine.length);
      this.turnBone(node, forward, -sign * 0.58 * weight / spine.length);
      this.turnBone(node, Vector3.Up(), -sign * 0.44 * weight / spine.length);
    }
    if (weight && this.hipsNode) {
      refreshChain(arm.upper);
      const gap = point.subtract(arm.upper.getAbsolutePosition());
      const excess = Math.min(0.23, Math.max(0, gap.length() - 0.61));
      const shift = gap.normalize().scale(excess * weight * weight);
      shift.y = Math.max(-0.115, Math.min(0, shift.y));
      this.shiftHipsOverFeet(shift);
    }
    if (head && this.headSlot) {
      const { ahead } = this.mouthFrame();
      const look = point.subtract(head.getAbsolutePosition()).normalize();
      const axis = Vector3.Cross(ahead, look);
      const angle = Math.atan2(axis.length(), Vector3.Dot(ahead, look));
      if (axis.lengthSquared() > 1e-8) this.turnBone(head, axis.normalize(), Math.min(1.35, angle) * smoothstep(-0.6, -0.28, time) * release);
    }
    if (!weight) return;
    if (balance?.upper && balance.fore && balance.hand) {
      refreshChain(balance.hand);
      const out = balance.upper.getAbsolutePosition().add(right.scale(-sign * 0.36)).subtract(forward.scale(0.22));
      out.y -= 0.29;
      this.reachArm(balance.upper, balance.fore, balance.hand, out, right.scale(-sign).subtract(forward), weight * 0.84);
    }
    const curl = smoothstep(-0.105, 0.035, time) * release;
    const target = point.clone();
    target.y += 0.14 * smoothstep(0, PICKUP_HOLD + 0.1, time);
    const pole = right.scale(sign).subtract(forward.scale(0.55));
    this.reachPoint(arm, target, pole, { curl }, null, weight);
  }

  shiftHipsOverFeet(shift, yaw = 0, stride = null, pivot = 0, bowStep = null) {
    if (shift.lengthSquared() < 1e-6) return;
    const legs = [];
    for (const foot of Object.values(this.footBones)) {
      if (!foot?.parent?.parent) continue;
      refreshChain(foot);
      const shin = foot.parent;
      const pole = shin.getAbsolutePosition().subtract(shin.parent.getAbsolutePosition());
      legs.push({ foot, shin, pole, ankle: foot.getAbsolutePosition().clone(), rotation: shin.absoluteRotationQuaternion.clone() });
    }
    const parent = this.hipsNode.parent.computeWorldMatrix(true);
    const offset = Vector3.TransformNormal(shift, Matrix.Invert(parent));
    this.motion.hipOffset.addInPlace(offset);
    this.hipsNode.position.addInPlace(offset);
    this.turnBone(this.hipsNode, Vector3.Up(), yaw);
    for (const { foot, shin, pole, ankle, rotation } of legs) {
      if (stride && foot === this.footBones.left) ankle.addInPlace(stride);
      if (bowStep) {
        const sign = foot === this.footBones.left ? 1 : -1;
        const hips = this.hipsNode.getAbsolutePosition();
        const narrow = Math.min(0.28, bowStep.length() * 2.8);
        ankle.x += sign * bowStep.x + (hips.x - ankle.x) * narrow;
        ankle.z += sign * bowStep.z + (hips.z - ankle.z) * narrow;
        ankle.y += Math.max(0, sign * bowStep.y);
      }
      if (pivot > 0 && pivot < 1) {
        const axis = this.hipsNode.getAbsolutePosition();
        const phase = Math.sin(pivot * Math.PI * 4) * (foot === this.footBones.left ? 1 : -1);
        const lift = Math.max(0, phase);
        const inward = Math.sin(Math.PI * pivot) * (0.48 + 0.21 * lift);
        ankle.x += (axis.x - ankle.x) * inward;
        ankle.z += (axis.z - ankle.z) * inward;
        ankle.y += lift * lift * 0.115;
      }
      this.reachArm(shin.parent, shin, foot, ankle, pole, 1);
      const undo = rotation.multiply(shin.absoluteRotationQuaternion.conjugate()).toAxisAngle();
      this.turnBone(foot, undo.axis, undo.angle);
    }
  }

  placeBackTool() {
    const tool = TOOL_TYPES[this.sheathedKey];
    const back = tool?.sheath;
    const slot = this.sheathSlot;
    const frame = this.sheathFrame?.back;
    if (!back?.onBack || !slot || !frame) return;
    const { chest } = frame;
    refreshChain(chest);
    const right = Vector3.TransformNormal(frame.right, chest.getWorldMatrix()).normalize();
    const up = Vector3.TransformNormal(frame.up, chest.getWorldMatrix()).normalize();
    const forward = Vector3.Cross(up, right).normalize();
    const along = up.scale(-Math.cos(back.tilt)).subtract(right.scale(Math.sin(back.tilt))).normalize();
    const quiver = this.quiverWear();
    const at = chest.getAbsolutePosition().subtract(forward.scale(back.out + (quiver ? 0.07 : 0)))
      .add(right.scale(0.115)).add(up.scale(back.lift));
    const inverse = slot.parent.getWorldMatrix().clone().invert();
    slot.position = Vector3.TransformCoordinates(at, inverse);
    const axis = Vector3.TransformNormal(along, inverse).normalize();
    const hang = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), axis, hang);
    slot.rotationQuaternion = tool.grip.edge ? rollEdgeToward(hang, tool.grip.edge, Vector3.TransformNormal(up, inverse)) : hang;
    slot.computeWorldMatrix(true);
  }

  reachHip(dt) {
    const swap = this.hipSwap;
    this.hipWeight = 0;
    if (!swap) return;
    swap.time += dt;
    const t = swap.time / (swap.back ? BACK_SWAP_TIME : swap.around ? SIDE_SWAP_TIME : HIP_SWAP_TIME);
    if (t >= 1 || !this.armNodes || !this.sheathSlot) {
      this.hipSwap = null;
      if (swap.back && swap.stow && this.offHandKey) this.refreshOffNode();
      return;
    }
    const { upper, fore, hand } = this.armNodes;
    if (!upper || !fore || !hand) return;
    if (swap.back) {
      const phase = swap.stow ? 1 - t : t;
      if (phase >= BACK_GRAB) {
        swap.transfer = (phase - BACK_GRAB) / (1 - BACK_GRAB);
        return;
      }
      this.hipWeight = smoothstep(0, BACK_GRAB, phase);
      if (!this.leftArm || !this.sheathNode) return;
      const grip = TOOL_TYPES[this.sheathedKey].grip;
      this.closeFist(grip.curl * this.hipWeight);
      this.guideSwingGrip(grip, 1, false, 0);
      return;
    }
    if (swap.around) {
      this.carryAroundSide(swap, swap.stow ? 1 - t : t);
      return;
    }
    const weight = swap.stow && t < HIP_SWAP_SHARE
      ? smoothstep(0, 1, t / HIP_SWAP_SHARE)
      : Math.min(1, Math.sin(Math.PI * t) * HIP_REACH_HOLD);
    this.hipWeight = weight;
    refreshChain(this.sheathSlot);
    const slot = this.sheathSlot.getAbsolutePosition().clone();
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const pole = forward.scale(-1).add(this.weaponSideOut(forward).scale(HIP_ELBOW_OUT)).add(Vector3.Up().scale(HIP_ELBOW_UP));
    const tool = TOOL_TYPES[this.sheathedKey];
    const grip = (tool && tool.grip) || {};
    const hangs = Vector3.TransformNormal(Vector3.Up(), this.sheathSlot.getWorldMatrix()).normalize();
    this.reachPoint(this.armNodes, slot, pole, grip, hangs, weight);
  }

  carryAroundSide(swap, phase) {
    refreshChain(this.sheathSlot);
    const slot = this.sheathSlot.getAbsolutePosition().clone();
    const hangs = Vector3.TransformNormal(Vector3.Up(), this.sheathSlot.getWorldMatrix()).normalize();
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const out = this.weaponSideOut(forward);
    const carried = Math.max(0, (phase - SIDE_GRAB) / (1 - SIDE_GRAB));
    const aside = smoothstep(0, 0.45, carried);
    const beside = this.armNodes.upper.getAbsolutePosition().add(out.scale(SIDE_CARRY.out)).subtract(forward.scale(SIDE_CARRY.back));
    beside.y = slot.y;
    const leaning = Vector3.Up().add(out.scale(SIDE_CARRY.lean)).normalize();
    const behind = forward.scale(-Math.sin(Math.PI * aside));
    swap.axis = Vector3.Lerp(hangs, leaning, aside).add(behind.scale(SIDE_CARRY.tip)).normalize();
    swap.free = smoothstep(0.6, 1, carried);
    this.hipWeight = smoothstep(0, SIDE_GRAB, phase) * (1 - smoothstep(0.4, 1, carried));
    const pole = forward.scale(-1).add(out.scale(HIP_ELBOW_OUT)).add(Vector3.Up().scale(HIP_ELBOW_UP));
    this.reachPoint(this.armNodes, Vector3.Lerp(slot, beside, aside).add(behind.scale(SIDE_CARRY.clear)), pole, TOOL_TYPES[this.sheathedKey].grip, swap.axis, this.hipWeight);
  }

  reachPocket(dt) {
    const swap = this.leftSwap;
    this.pocketWeight = 0;
    if (!swap) return;
    if (swap.shield) {
      this.reachShield(swap, dt);
      return;
    }
    swap.time += dt;
    const t = swap.time / POCKET_TIME;
    if (!swap.swapped && t >= POCKET_SHARE) this.swapPocket(swap);
    if (t >= 1 || !this.leftArm || !this.sheathFrame) {
      this.finishPocket();
      return;
    }
    const weight = Math.min(1, Math.sin(Math.PI * t) * HIP_REACH_HOLD);
    this.pocketWeight = weight;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const pole = forward.scale(-1).add(this.weaponSideOut(forward).scale(-HIP_ELBOW_OUT));
    const tool = TOOL_TYPES[this.offHandKey || this.offNodeKey];
    this.reachPoint(this.leftArm, this.hipPoint(swap.stow), pole, (tool && tool.grip) || {}, null, weight);
  }

  reachPoint(arm, point, pole, grip, along, weight) {
    const { upper, fore, hand } = arm;
    if (!upper || !fore || !hand) return;
    const bones = [upper, fore, hand];
    for (const bone of bones) {
      if (!bone.rotationQuaternion) bone.rotationQuaternion = Quaternion.FromEulerVector(bone.rotation);
    }
    const before = bones.map((bone) => bone.rotationQuaternion.clone());
    for (let pass = 0; pass < HIP_REACH_PASSES; pass += 1) {
      refreshChain(hand);
      const fist = this.closeFist(grip.curl || 0, arm, grip.joints) || this.fistCenter(arm);
      const target = point.subtract(fist.subtract(hand.getAbsolutePosition()));
      this.reachArm(upper, fore, hand, target, pole, 1);
      if (along && grip.fist) this.turnGrip(along, grip, HIP_GRIP_TURN);
    }
    bones.forEach((bone, index) => {
      Quaternion.SlerpToRef(before[index], bone.rotationQuaternion, weight, bone.rotationQuaternion);
      const turned = this.boneTurns.get(bone);
      if (turned) turned.turned = bone.rotationQuaternion.clone();
    });
    refreshChain(hand);
  }

  standTaller(dt) {
    const stance = this.currentKey === 'combatStance' && this.strikeTimer <= 0 && this.pickupTimer <= 0;
    const tool = TOOL_TYPES[this.heldToolKey];
    const attacking = this.strikeTimer > 0;
    const striking = attacking && this.swingProfile && this.strikeAnim !== 'mine';
    const guards = tool?.weapon?.swingGuards;
    const level = striking ? this.comboLevel : tool?.grip?.support && this.weaponDrawn ? this.skillLevel?.(tool.weapon.skill) : 0;
    const stancePose = guards && (guards[level] || guards[0]);
    this.swingGuard = stancePose ? Vector3.FromArray(stancePose) : WARRIOR_GUARD;
    this.guardRoll = stancePose?.[3];
    const posed = striking ? this.swingProfile.back : this.weaponDrawn && (guards || level === 2);
    this.stanceBlend = Math.max(0, Math.min(1, this.stanceBlend + (stance || (striking && (posed || level === 1)) ? dt : -dt) / STANCE_FADE));
    const guard = !attacking || striking ? this.stanceBlend : 0;
    this.apprenticeGuard = !posed && level === 1 ? guard : 0;
    this.warriorGuard = posed ? guard : 0;
    const seated = this.currentKey === 'sitIdle';
    this.sitBlend = Math.max(0, Math.min(1, this.sitBlend + (seated ? dt : -dt) / SIT_UPRIGHT_FADE));
    if ((!this.stanceBlend && !this.sitBlend) || !this.idleNodes) return;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const right = new Vector3(forward.z, 0, -forward.x);
    const lean = STANCE_UPRIGHT * this.stanceBlend + SIT_UPRIGHT * this.sitBlend;
    if (this.apprenticeGuard && !attacking && this.hipsNode?.parent) this.shiftHipsOverFeet(new Vector3(0, -0.055 * this.apprenticeGuard, 0));
    if (this.warriorGuard && !attacking && this.hipsNode?.parent) this.shiftHipsOverFeet(new Vector3(0, -0.065 * this.warriorGuard, 0), -0.31 * this.warriorGuard * this.swingGuard.x / WARRIOR_GUARD.x);
    for (const node of this.idleNodes.spine) this.turnBone(node, right, lean);
  }

  leanIntoStrike() {
    if (this.strikeTimer <= 0 || !this.idleNodes || !this.swingProfile || !this.hipsNode?.parent) return;
    const t = this.strikeProgress();
    const impact = this.strikeImpactShare;
    const right = new Vector3(Math.cos(this.bodyFacing), 0, -Math.sin(this.bodyFacing));
    const { spine } = this.idleNodes;
    const overhead = this.swingProfile.side === 0;
    if (this.swingProfile.back) {
      const { recover, knockdown, low, rising } = this.swingProfile;
      const heavy = knockdown || overhead;
      const load = smoothstep(0, impact - WARRIOR_DRIVE, t) * (1 - smoothstep(impact - WARRIOR_DRIVE, impact, t));
      const drive = smoothstep(impact - WARRIOR_DRIVE, impact + 0.04, t) * (1 - smoothstep(recover, 1, t));
      const turn = -this.warriorSwingPose(t).x / WARRIOR_GUARD.x;
      const pivot = this.swingPivot(t);
      const forward = new Vector3(-right.z, 0, right.x);
      const shift = forward.scale((heavy ? 0.18 : 0.09) * drive - 0.04 * load);
      shift.addInPlace(right.scale(turn * 0.07 * (load + drive)));
      shift.y = -0.065 * this.warriorGuard - (low ? 0.13 : rising ? -0.05 : 0.045) * drive
        - (rising ? 0.12 : low ? 0.08 : 0) * load + 0.045 * Math.sin(Math.PI * pivot);
      let stride = null;
      if (heavy) {
        const step = smoothstep(impact - 0.27, impact - 0.04, t) * (1 - smoothstep(recover + 0.04, 1, t));
        stride = forward.scale(0.18 * step);
        stride.y = 0.055 * Math.sin(Math.PI * step);
      }
      this.shiftHipsOverFeet(shift, turn * 0.31, stride, pivot);
      const bend = rising ? 0.32 * load - 0.2 * drive : low ? 0.32 * drive + 0.18 * load
        : heavy ? 0.4 * drive - 0.17 * load : 0.09 * drive - 0.04 * load;
      for (const node of spine) this.turnBone(node, right, bend / spine.length);
      this.turnBone(this.idleNodes.head, right, -bend * 0.8);
      return;
    }
    if (this.apprenticeGuard) {
      const { side, recover } = this.swingProfile;
      const windup = smoothstep(0, impact - 0.16, t) * (1 - smoothstep(impact - 0.16, impact, t));
      const drive = smoothstep(impact - 0.16, impact + 0.035, t) * (1 - smoothstep(recover, 1, t));
      const shift = new Vector3(-right.z, 0, right.x).scale(0.115 * drive - 0.055 * windup);
      shift.addInPlace(right.scale(side * (drive - windup) * 0.085));
      shift.y = -0.055 * this.apprenticeGuard - 0.03 * drive;
      this.shiftHipsOverFeet(shift, side * (0.32 * drive - 0.29 * windup));
      const bend = overhead ? 0.32 * drive - 0.18 * windup : 0.13 * drive - 0.05 * windup;
      for (const node of spine) this.turnBone(node, right, bend / spine.length);
      this.turnBone(this.idleNodes.head, right, -bend * 0.7);
      return;
    }
    const start = impact - (overhead ? 0.1 : 0.12);
    const load = smoothstep(0, start - 0.04, t) * (1 - smoothstep(start, impact, t));
    const { recover = impact + 0.15, overreach = 0 } = this.swingProfile;
    const drive = smoothstep(start, impact + 0.04, t) * (1 - smoothstep(recover, 1, t));
    const excess = overreach * smoothstep(impact, impact + 0.1, t) * (1 - smoothstep(recover, 1, t));
    const forward = new Vector3(-right.z, 0, right.x);
    const shift = forward.scale(0.1 * drive - 0.04 * load + excess * 0.25);
    shift.subtractInPlace(right.scale(this.swingProfile.side * excess * 0.65));
    shift.y = (overhead ? 0 : -0.025) * load - 0.075 * drive;
    const turn = 0.12 * drive - 0.08 * load;
    this.shiftHipsOverFeet(shift, this.swingProfile.side * (turn + excess));
    const bend = overhead ? 0.5 * drive - 0.52 * load : 0.37 * drive - 0.38 * load;
    for (const node of spine) this.turnBone(node, right, (bend + excess) / spine.length);
  }

  holdGuard(dt) {
    const tool = TOOL_TYPES[this.heldToolKey];
    const guard = tool?.guards ? tool.guards[this.skillLevel?.(tool.weapon.skill) ?? 0] : tool?.guard;
    const guarding = this.currentKey === 'combatStance' && this.strikeTimer <= 0;
    const ready = Boolean(guard) && this.weaponDrawn && guarding
      && this.pickupTimer <= 0 && this.toolSwapLeft <= 0
      && this.toolNodeKey === this.heldToolKey;
    const fade = tool?.grip?.wristBend && this.strikeTimer > 0 ? SWING_HOLD_FADE : GUARD_FADE;
    this.guardBlend = Math.max(0, Math.min(1, this.guardBlend + (ready ? dt : -dt) / fade));
    if (!this.guardBlend || !guard || !this.armNodes || !this.idleNodes) return;
    const weight = this.guardBlend;
    const forward = new Vector3(Math.sin(this.bodyFacing), 0, Math.cos(this.bodyFacing));
    const up = Vector3.Up();
    const { upper, fore, hand } = this.armNodes;
    const { leftUpper, leftFore, leftHand } = this.idleNodes;
    if (!upper || !fore || !hand || !leftUpper || !leftFore || !leftHand) return;
    refreshChain(hand);
    refreshChain(leftHand);
    const out = this.weaponSideOut(forward);
    const at = (origin, offset, side) => origin
      .add(out.scale(offset[0] * side))
      .add(up.scale(offset[1]))
      .add(forward.scale(offset[2]));
    const offHand = this.offNode && TOOL_TYPES[this.offNodeKey] ? TOOL_TYPES[this.offNodeKey].offHand : null;
    const arms = [
      [upper, fore, hand, guard.elbow, guard.hand, 1],
      [leftUpper, leftFore, leftHand, offHand ? offHand.elbow : guard.leftElbow, offHand ? offHand.hand : guard.leftHand, -1],
    ];
    for (const [top, middle, tip, elbow, palm, side] of arms) {
      if (!elbow || !palm) continue;
      const shoulder = top.getAbsolutePosition().clone();
      this.aimBone(top, middle, at(shoulder, elbow, side), weight);
      refreshChain(tip);
      this.aimBone(middle, tip, at(shoulder, palm, side), weight);
      refreshChain(tip);
    }
    if (guard.club) this.turnGrip(at(Vector3.Zero(), guard.club, 1).normalize(), tool.grip || {}, weight);
    if (!tool.guards && weight >= 1 && hand.rotationQuaternion) this.guardWrist = hand.rotationQuaternion.clone();
  }

  gripAxis(grip, arm = this.armNodes) {
    const { gripFront, gripBack } = arm;
    refreshChain(gripFront);
    refreshChain(gripBack);
    const through = gripFront.getAbsolutePosition().subtract(gripBack.getAbsolutePosition()).normalize();
    if (!grip.tilt) return through;
    const fingers = Vector3.TransformNormal(Vector3.Up(), this.handSlot.getWorldMatrix()).normalize();
    return through.add(fingers.scale(grip.tilt || 0)).normalize();
  }

  turnGrip(wanted, grip, weight) {
    if (!this.handSlot) return;
    refreshChain(this.handSlot);
    const now = this.gripAxis(grip);
    const axis = Vector3.Cross(now, wanted);
    if (axis.lengthSquared() < 1e-8) return;
    const angle = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(now, wanted))));
    this.turnBone(this.armNodes.hand, axis.normalize(), angle * weight);
  }

  weaponSideOut(forward) {
    const across = this.armNodes.upper.getAbsolutePosition().subtract(this.idleNodes.leftUpper.getAbsolutePosition());
    across.y = 0;
    return across.subtract(forward.scale(Vector3.Dot(across, forward))).normalize();
  }

  reachArm(top, middle, tip, target, pole, weight) {
    refreshChain(tip);
    const shoulder = top.getAbsolutePosition().clone();
    const upperLength = Vector3.Distance(shoulder, middle.getAbsolutePosition());
    const foreLength = Vector3.Distance(middle.getAbsolutePosition(), tip.getAbsolutePosition());
    const toward = target.subtract(shoulder);
    const distance = Math.min(toward.length(), (upperLength + foreLength) * 0.999);
    if (distance < 1e-4) return;
    const along = toward.normalize();
    const reach = (upperLength * upperLength - foreLength * foreLength + distance * distance) / (2 * distance);
    const lift = Math.sqrt(Math.max(0, upperLength * upperLength - reach * reach));
    const bend = pole.subtract(along.scale(Vector3.Dot(pole, along)));
    if (bend.lengthSquared() < 1e-8) return;
    const elbow = shoulder.add(along.scale(reach)).add(bend.normalize().scale(lift));
    this.aimBone(top, middle, elbow, weight);
    refreshChain(tip);
    this.aimBone(middle, tip, target, weight);
    refreshChain(tip);
  }

  finishHipSwap() {
    if (!this.hipSwap) return;
    const restore = this.hipSwap.back && this.hipSwap.stow && this.offHandKey;
    this.hipSwap = null;
    if (restore) this.refreshOffNode();
    if (this.toolSwapLeft > 0) {
      this.toolSwapLeft = 0;
      this.refreshToolNode();
    }
  }

  aimBone(node, tip, target, weight = this.reach) {
    const from = node.getAbsolutePosition();
    const now = tip.getAbsolutePosition().subtract(from).normalize();
    const goal = target.subtract(from).normalize();
    const axis = Vector3.Cross(now, goal);
    if (axis.lengthSquared() < 1e-8) return;
    const angle = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(now, goal))));
    this.turnBone(node, axis.normalize(), angle * weight);
  }

  updateGlance(dt, calm) {
    const glance = this.glance;
    if (!calm) {
      glance.target = 0;
      glance.hold = 0;
    } else if (glance.hold > 0) {
      glance.hold -= dt;
      if (glance.hold <= 0) {
        glance.target = 0;
        glance.wait = randomIn(LOOK_PAUSE);
      }
    } else {
      glance.wait -= dt;
      if (glance.wait <= 0) {
        glance.target = (Math.random() < 0.5 ? -1 : 1) * LOOK_YAW * (0.6 + Math.random() * 0.4);
        glance.hold = randomIn(LOOK_HOLD);
      }
    }
    const step = LOOK_SPEED * dt;
    glance.yaw += Math.max(-step, Math.min(step, glance.target - glance.yaw));
  }

  lockWrist(strength, dt) {
    const { hand, handRest } = this.armNodes;
    if (!strength || !handRest) return;
    const busy = this.strikeTimer > 0 || this.pickupTimer > 0;
    const step = dt / WRIST_BLEND;
    this.wristLock = Math.max(0, Math.min(1, this.wristLock + (busy ? -step : step)));
    if (!this.wristLock) return;
    if (!hand.rotationQuaternion) hand.rotationQuaternion = Quaternion.FromEulerVector(hand.rotation);
    Quaternion.SlerpToRef(hand.rotationQuaternion, handRest, this.wristLock * strength, hand.rotationQuaternion);
  }

  holdOffHand() {
    const tool = TOOL_TYPES[this.offNodeKey];
    const grip = tool && tool.grip;
    if (!grip || !grip.upright || !this.offNode || !this.leftSlot || !this.leftArm || this.torchHidden) return;
    const lift = (1 - this.guardBlend) * (1 - this.pocketWeight);
    if (lift > 0 && this.strikeTimer <= 0 && this.pickupTimer <= 0) {
      const right = new Vector3(Math.cos(this.bodyFacing), 0, -Math.sin(this.bodyFacing));
      this.turnBone(this.leftArm.upper, right, (grip.raise || 0) * lift);
      this.turnBone(this.leftArm.fore, right, (grip.bend || 0) * lift);
    }
    if (tool.offHand?.strike) this.holdAside(tool.offHand.strike);
    this.placeUpright(this.offNode, this.leftSlot, this.leftArm, grip, -1, Math.max(this.guardBlend, this.strikeBlend));
  }

  holdAside([aside, height, ahead]) {
    if (!this.strikeBlend || !this.armNodes) return;
    const { upper, fore, hand } = this.leftArm;
    refreshChain(this.armNodes.upper);
    refreshChain(hand);
    const chest = this.chestYaw();
    const front = new Vector3(Math.sin(chest), 0, Math.cos(chest));
    const out = new Vector3(front.z, 0, -front.x);
    const target = upper.getAbsolutePosition().add(out.scale(aside)).add(front.scale(ahead));
    target.y += height;
    this.reachArm(upper, fore, hand, target, out.scale(0.5).subtract(front).add(Vector3.Down()), smoothstep(0, 1, this.strikeBlend));
  }

  turnFistTo(up, arm, weight) {
    refreshChain(arm.hand);
    const along = arm.hand.getAbsolutePosition().subtract(arm.fore.getAbsolutePosition()).normalize();
    const flat = (vector) => vector.subtract(along.scale(Vector3.Dot(vector, along)));
    const now = flat(this.gripAxis({}, arm));
    const goal = flat(up);
    const roll = Math.atan2(Vector3.Dot(along, Vector3.Cross(now, goal)), Vector3.Dot(now, goal));
    this.turnBone(arm.fore, along, roll * FOREARM_ROLL * weight);
    refreshChain(arm.hand);
    const axis = this.gripAxis({}, arm);
    const turn = Vector3.Cross(axis, up);
    if (turn.lengthSquared() < 1e-8) return;
    const angle = Math.atan2(turn.length(), Vector3.Dot(axis, up));
    this.turnBone(arm.hand, turn.normalize(), angle * weight);
    refreshChain(arm.hand);
  }

  placeUpright(node, slot, arm, grip, side, turnFist = 0) {
    for (const item of [arm && arm.upper, arm && arm.fore, arm && arm.hand, slot]) {
      if (item) item.computeWorldMatrix(true);
    }
    const forwardX = Math.sin(this.bodyFacing);
    const forwardZ = Math.cos(this.bodyFacing);
    const lean = grip.lean || 0;
    const outward = (grip.outward || 0) * side;
    const up = new Vector3(forwardX * lean + forwardZ * outward, 1, forwardZ * lean - forwardX * outward).normalize();
    if (turnFist) this.turnFistTo(up, arm, smoothstep(0, 1, turnFist));
    slot.computeWorldMatrix(true);
    const fist = this.closeFist(grip.curl || 0, arm, grip.joints);
    const wanted = Quaternion.Identity();
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), up, wanted);
    const turn = Quaternion.RotationAxis(Vector3.Up(), this.bodyFacing);
    const world = Matrix.Identity();
    wanted.multiply(turn).toRotationMatrix(world);
    const parent = Matrix.Identity();
    slot.absoluteRotationQuaternion.toRotationMatrix(parent);
    const local = world.multiply(Matrix.Invert(parent));
    if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.Identity();
    Quaternion.FromRotationMatrixToRef(local, node.rotationQuaternion);
    if (fist) {
      this.shiftToThumb(fist, arm, grip);
      node.setAbsolutePosition(fist.add(up.scale(grip.slide || 0)));
      return;
    }
    const fingers = Vector3.TransformNormal(Vector3.Up(), slot.getWorldMatrix()).normalize();
    node.setAbsolutePosition(slot.getAbsolutePosition().add(fingers.scale(grip.palm || 0)));
  }

  shiftToThumb(fist, arm, grip) {
    if (arm.thumb && grip.toThumb) fist.addInPlace(arm.thumb.getAbsolutePosition().subtract(fist).scale(grip.toThumb));
  }

  fistCenter(arm = this.armNodes) {
    const center = Vector3.Zero();
    if (!arm.fist.length) return arm.hand.getAbsolutePosition().clone();
    for (const node of arm.fist) {
      refreshChain(node);
      center.addInPlace(node.getAbsolutePosition());
    }
    return center.scaleInPlace(1 / arm.fist.length);
  }

  closeFist(curl, arm = this.armNodes, joints = null) {
    if (!arm || !curl || !arm.fingers.length || !arm.fist.length) return null;
    const across = joints && arm.gripFront && arm.gripBack;
    const side = across ? this.gripAxis({}, arm) : Vector3.TransformNormal(Vector3.Right(), arm.hand.getWorldMatrix()).normalize();
    for (const [index, node] of arm.fingers.entries()) {
      const rest = arm.fingerRest.get(node);
      if (rest) {
        if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.FromEulerVector(node.rotation);
        node.rotationQuaternion.copyFrom(rest);
      }
      const bend = across ? -joints[index % joints.length] : 1;
      this.turnBone(node, side, curl * bend * (arm.curlSign || 1));
      node.computeWorldMatrix(true);
    }
    return this.fistCenter(arm);
  }

  turnBone(node, axis, angle) {
    if (!node || !angle || !node.parent) return;
    node.parent.computeWorldMatrix(true);
    if (!node.rotationQuaternion) node.rotationQuaternion = Quaternion.FromEulerVector(node.rotation);
    const last = this.boneTurns.get(node);
    const frame = this.s.getFrameId();
    const stacking = Boolean(last) && last.frame === frame;
    const untouched = Boolean(last) && node.rotationQuaternion.equalsWithEpsilon(last.turned, 1e-6);
    const from = !stacking && untouched ? last.base : node.rotationQuaternion.clone();
    const base = stacking ? last.base : from;
    const local = Matrix.Identity();
    from.toRotationMatrix(local);
    const parent = Matrix.Identity();
    node.parent.absoluteRotationQuaternion.toRotationMatrix(parent);
    const world = local.multiply(parent).multiply(Matrix.RotationAxis(axis, angle));
    Quaternion.FromRotationMatrixToRef(world.multiply(Matrix.Invert(parent)), node.rotationQuaternion);
    this.boneTurns.set(node, { base, frame, turned: node.rotationQuaternion.clone() });
  }

  animLength(key, fallback) {
    const group = this.anims[key];
    if (!group) return fallback;
    let length = 0;
    try {
      length = group.getLength(group.from, group.to);
      if (!length) length = (group.to - group.from) / (group.targetedAnimations[0]?.animation.framePerSecond || 0) / (group.speedRatio || 1);
    } catch {
      length = 0;
    }
    return Number.isFinite(length) && length > 0 ? length : fallback;
  }

  strike(animKey, pace = 1, comboLevel = null, strikeAim = null) {
    this.strikeAim = strikeAim;
    this.swingEntryPose = this.strikeTimer > 0 && this.swingProfile?.carry && comboLevel === this.comboLevel
      ? this.warriorSwingPose(this.strikeProgress()) : null;
    this.swingEntryRoll = this.swingEntryPose ? this.swingRoll : null;
    this.swingEntry = this.strikeTimer > 0 && this.swingProfile?.link && comboLevel === this.comboLevel
      ? this.swingTransition(this.strikeProgress()) : 0;
    this.swingLink = 0;
    const chained = this.strikeTimer > 0;
    this.finishHipSwap();
    this.stopEating();
    this.stopDrinking();
    this.flinchTimer = 0;
    if (comboLevel != null && this.comboLevel != null && chained && this.strikeAnim !== animKey && !PLAYER_ANIM_BEATS[animKey]) {
      this.nextBlend = ANIM_BLEND / (1 + 0.35 * comboLevel);
    }
    this.comboLevel = comboLevel;
    this.strikeAnim = (this.offHandKey && PLAYER_ANIM_LEFT_HAND[animKey]) || animKey || this.strikeAnimationForTool();
    this.strikeConnected = false;
    const tool = TOOL_TYPES[this.heldToolKey];
    this.swingProfile = tool?.weapon?.swings?.[this.strikeAnim] ?? null;
    this.swingTiming = null;
    this.strikeImpactShare = this.swingProfile?.impact ?? STRIKE_IMPACT_SHARE[this.strikeAnim] ?? 0.6;
    this.strikeMotion = this.strikeAnim;
    this.strikePace = Number.isFinite(pace) && pace > 0 ? pace : 1;
    if (this.swingProfile) {
      if (this.strikeAnim !== 'mine') {
        const speed = SWING_SPEED[comboLevel] ?? SWING_SPEED[0];
        const drive = this.swingProfile.back ? WARRIOR_DRIVE : NOVICE_SWING_HALF;
        const follow = this.swingProfile.back ? WARRIOR_FOLLOW : NOVICE_SWING_HALF;
        const start = this.strikeImpactShare - drive;
        const impact = start + drive / speed;
        this.swingTiming = { start, speed, impact, finish: impact + follow / speed, poseEnd: this.strikeImpactShare + follow };
      }
      const action = this.strikeAnim === 'mine' ? tool.harvest : tool.weapon.primary;
      this.strikeMotion = 'noviceSwing';
      this.strikeTotal = this.strikeTimer = action.cooldown / this.strikePace;
      const motion = this.anims[this.strikeMotion];
      if (motion) {
        motion.speedRatio = 1;
        motion.speedRatio = this.animLength(this.strikeMotion, this.strikeTotal) / this.strikeTotal;
      }
      this.play(this.strikeMotion, true, false);
      return this.strikeTimer;
    }
    const beats = PLAYER_ANIM_BEATS[this.strikeAnim];
    if (beats && this.anims[this.strikeAnim]) {
      if (chained) this.easeWrist();
      const impact = beats.windup.seconds + beats.strike.seconds;
      const after = (beats.follow?.seconds ?? 0) + beats.recover;
      this.anims[this.strikeAnim].speedRatio = 1;
      this.beatsClip = this.animLength(this.strikeAnim, beats.strike.to + after);
      this.strikeTotal = this.strikeTimer = (impact + after) / this.strikePace;
      this.strikeImpactShare = impact / (impact + after);
      if (this.currentKey === this.strikeMotion) this.anims[this.strikeMotion].stop();
      this.play(this.strikeMotion, true, false);
      this.current.pause();
      return this.strikeTimer;
    }
    const group = this.anims[this.strikeAnim];
    const snap = PLAYER_ANIM_SNAP[this.strikeAnim];
    const rate = (Number(PLAYER_ANIM_SPEEDS[this.strikeAnim]) || 1) * this.strikePace;
    if (group) group.speedRatio = rate;
    let length = this.animLength(this.strikeAnim, STRIKE_FALLBACK);
    if (group && snap) length = Math.min(length * rate, snap.at) / rate + Math.max(0, length * rate - snap.at) / (snap.speed * this.strikePace);
    const playShare = STRIKE_PLAY_SHARE[this.strikeAnim] || STRIKE_IMPACT_SHARE[this.strikeAnim] || 1;
    this.strikeTimer = Math.max(0.15, length * playShare + STRIKE_HOLD);
    this.strikeTotal = this.strikeTimer;
    this.play(this.strikeMotion, true, false);
    return this.strikeTimer;
  }

  beatNow({ windup, strike, follow = { to: strike.to, seconds: 0 }, pause, recover }) {
    const stop = this.strikeConnected ? pause : 0;
    const phases = [windup, strike, { to: strike.to, seconds: stop }, follow, { to: this.beatsClip, seconds: recover - stop }];
    let left = (this.strikeTotal - this.strikeTimer) * this.strikePace;
    let from = 0;
    let index = 0;
    while (index < phases.length - 1 && left >= phases[index].seconds) {
      left -= phases[index].seconds;
      from = phases[index].to;
      index += 1;
    }
    const { to, seconds } = phases[index];
    const t = Math.min(1, left / seconds);
    const curve = phases[index] === strike ? -0.5 : phases[index] === follow ? 0.6 : 0;
    const progress = t + curve * t * (1 - t);
    return { at: Math.min(this.beatsClip, from + (to - from) * progress), swinging: index > 0 && index < phases.length - 1 };
  }

  applyBeats(beats, dt) {
    const group = this.current;
    const { at } = this.beatNow(beats);
    group.blendingSpeed = Math.min(1, dt * this.strikePace / (beats.windup.seconds * 0.6));
    group.goToFrame(group.from + (group.to - group.from) * at / this.beatsClip);
  }

  applySnap() {
    if (this.swingProfile || PLAYER_ANIM_BEATS[this.strikeAnim]) return;
    const snap = PLAYER_ANIM_SNAP[this.strikeAnim];
    const group = this.anims[this.strikeMotion];
    if (!snap || !group) return;
    const pace = this.strikePace || 1;
    const rate = (Number(PLAYER_ANIM_SPEEDS[this.strikeAnim]) || 1) * pace;
    group.speedRatio = this.strikeTotal - this.strikeTimer >= snap.at / rate ? snap.speed * pace : rate;
  }

  strikeAnimationForTool() {
    const tool = TOOL_TYPES[this.heldToolKey];
    if (!tool || !tool.harvest) return 'punch';
    return tool.harvest.kinds.includes('rock') ? 'mine' : 'chop';
  }

  strikeImpactTime() {
    const share = this.swingTiming?.impact ?? this.strikeImpactShare;
    const impact = this.strikeTimer * share;
    return impact > 0 ? impact : STRIKE_FALLBACK * share;
  }

  igniteAt(x, z, key = 'ignite') {
    this.stopEating();
    this.faceTo(x, z);
    this.strikeTimer = 0;
    this.flinchTimer = 0;
    this.igniteKey = key;
    const length = this.animLength(key, IGNITE_FALLBACK);
    this.igniteTimer = length;
    this.igniteImpactAt = length * IGNITE_SHARE[key];
    this.play(key, true);
    return this.igniteTimer;
  }

  pickUp(key = 'pickup', point = null) {
    this.finishHipSwap();
    this.finishPocket();
    this.stopEating();
    this.stopDrinking();
    this.useTimer = 0;
    this.strikeTimer = 0;
    this.flinchTimer = 0;
    this.pickupKey = this.anims[key] ? key : 'pickup';
    this.pickupPoint = point;
    if (point) {
      this.reach = 0;
      this.pickupLeft = Boolean(this.heldToolKey && this.leftArm && !this.offNode && this.bowState !== 'hand');
      this.pickupRiseLength = this.animLength('pickupRise', 0);
    }
    const length = this.animLength(this.pickupKey, PICKUP_FALLBACK);
    this.pickupTimer = Math.max(0.18, length + PICKUP_HOLD);
    this.pickupImpactAt = Math.max(0.12, length * PICKUP_SHARE);
    this.play(this.pickupKey, true, false);
    return this.pickupTimer;
  }

  refreshNode(node) {
    refreshChain(node);
  }

  walkTo(x, z, onArrive, allowLongWalk = false) {
    const pace = this.loadPace?.() ?? 1;
    const distance = allowLongWalk ? Math.hypot(this.root.position.x - x, this.root.position.z - z) : 0;
    const left = (AUTO_WALK_LIMIT + distance / (WALK_SPEED * CROUCH_PACE)) / Math.max(0.1, pace);
    this.autoWalk = { x, z, onArrive, left, best: Infinity, stuck: 0 };
  }

  stepAutoWalk(dt) {
    const walk = this.autoWalk;
    if (this.wantsMove()) {
      this.autoWalk = null;
      return false;
    }
    const pos = this.root.position;
    const dx = walk.x - pos.x;
    const dz = walk.z - pos.z;
    const distance = Math.hypot(dx, dz);
    walk.left -= dt;
    if (distance < walk.best - AUTO_WALK_PROGRESS) {
      walk.best = distance;
      walk.stuck = 0;
    } else {
      walk.stuck += dt;
    }
    const pace = this.loadPace?.() ?? 1;
    const step = Math.min(distance, WALK_SPEED * pace * (this.crouching ? CROUCH_PACE : 1) * dt);
    const dirX = distance > 0 ? dx / distance : 0;
    const dirZ = distance > 0 ? dz / distance : 0;
    const startX = pos.x;
    const startZ = pos.z;
    const arrived = distance < AUTO_WALK_DONE;
    if (arrived || pace <= 0 || walk.left <= 0 || walk.stuck > AUTO_WALK_STUCK
      || !this.tryMove(pos.x + dirX * step, pos.z + dirZ * step, dirX, dirZ, step)) {
      this.autoWalk = null;
      if (walk.onArrive) walk.onArrive(arrived);
      return true;
    }
    this.finishMove(startX, startZ, dirX, dirZ, dt, false);
    return true;
  }

  wantsMove() {
    const input = this.input;
    return input.forward || input.back || input.left || input.right;
  }

  pickupImpactTime() {
    return this.pickupImpactAt;
  }

  cancelIgnite() {
    if (this.igniteTimer <= 0) return false;
    this.igniteTimer = 0;
    this.igniteImpactAt = 0;
    this.play(this.idleAnim());
    return true;
  }

  flinch(crit = false) {
    if (!this.ready || this.dead || this.lying || this.climb) return 0;
    if (this.seat) {
      this.standUp();
      return 0;
    }
    if (this.strikeTimer > 0 || this.pickupTimer > 0 || this.igniteTimer > 0) return 0;
    const key = crit ? 'flinchCrit' : this.bowState === 'hand' && this.anims.bowFlinch ? 'bowFlinch' : 'flinch';
    if (!this.anims[key]) return 0;
    this.stopEating();
    this.flinchKey = key;
    this.flinchTimer = Math.max(0.2, this.animLength(key, FLINCH_FALLBACK));
    this.play(key, true, false);
    return this.flinchTimer;
  }

  faceTo(x, z, maxDistance) {
    if (!this.root || this.root.isDisposed() || this.seat || this.climb) return;
    const dx = x - this.root.position.x;
    const dz = z - this.root.position.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < 0.0001) return;
    if (Number.isFinite(maxDistance) && distSq > maxDistance * maxDistance) return;
    this.facing = Math.atan2(dx, dz);
  }

  snapFacing(facing) {
    this.facing = facing;
    this.bodyFacing = facing;
    if (this.root) this.root.rotation.y = facing + MODEL_YAW;
  }

  turnBody(dt) {
    if (this.turning()) return;
    const speed = this.dodgeTimer > 0 ? DODGE_TURN_SPEED : this.motion.strideTurn ? STRIDE_TURN_SPEED : BODY_TURN_SPEED;
    this.bodyFacing = turnToward(this.bodyFacing, this.facing, speed * dt);
    this.root.rotation.y = this.bodyFacing + MODEL_YAW;
  }

  cacheFootBones() {
    const skeleton = this.mesh && this.mesh.skeleton;
    if (!skeleton || !Array.isArray(skeleton.bones)) return;
    this.cacheBoneSet(skeleton, PLAYER_FOOT_BONES, this.footBones);
    this.cacheBoneSet(skeleton, PLAYER_TOE_BONES, this.toeBones);
  }

  cacheBoneSet(skeleton, catalog, target) {
    for (const [side, names] of Object.entries(catalog)) {
      const wanted = names.map((name) => String(name).toLowerCase());
      const bone = skeleton.bones.find((item) => {
        const name = String(item.name || '').toLowerCase();
        return wanted.includes(name) || wanted.some((candidate) => name.endsWith(':' + candidate));
      });
      target[side] = bone ? bone.getTransformNode() : null;
    }
  }

  footPosition(side) {
    const node = this.footBones[side];
    if (!node || node.isDisposed()) return null;
    return node.getAbsolutePosition();
  }

  toePosition(side) {
    const node = this.toeBones[side];
    if (!node || node.isDisposed()) return null;
    return node.getAbsolutePosition();
  }

  findHandBone(skeleton) {
    if (!skeleton || !Array.isArray(skeleton.bones)) return null;
    const wanted = PLAYER_HAND_BONES.map((name) => String(name).toLowerCase());
    for (const bone of skeleton.bones) {
      const name = String(bone.name || '').toLowerCase();
      if (wanted.includes(name)) return bone;
      if (wanted.some((candidate) => name.endsWith(`:${candidate}`))) return bone;
    }
    return null;
  }

  loadAnimations(sources) {
    const skeleton = this.mesh && this.mesh.skeleton;
    if (!skeleton) return;
    const nodeByName = new Map();
    for (const bone of skeleton.bones) {
      const node = bone.getTransformNode();
      if (node) nodeByName.set(bone.name, node);
    }
    const hips = skeleton.bones.find((bone) => isHips(bone.name));
    this.hipsRest = hips ? hips.getRestPose().getTranslation() : null;
    this.hipsNode = hips ? nodeByName.get(hips.name) || null : null;
    this.seatShift = null;
    this.settledRoots = new WeakSet();
    this.rootMotion = {};

    const all = [];
    for (const result of sources || []) {
      if (result && Array.isArray(result.animationGroups)) all.push(...result.animationGroups);
    }
    const ownNode = (target) => nodeByName.get(target.name) || null;

    const pick = (key) => {
      const name = PLAYER_ANIM_NAMES[key];
      if (name) {
        const direct = all.find((group) => group.name === name);
        if (direct) return direct;
      }
      for (const fallback of PLAYER_ANIM_FALLBACKS[key] || []) {
        const fallbackName = PLAYER_ANIM_NAMES[fallback];
        if (!fallbackName) continue;
        const group = all.find((item) => item.name === fallbackName);
        if (group) return group;
      }
      return null;
    };

    for (const key of Object.keys(PLAYER_ANIM_NAMES)) {
      const source = pick(key);
      if (!source) continue;
      source.stop();
      const ownKeys = Boolean(PLAYER_ANIM_PLANTED[key]) || PLAYER_ANIM_STEPS.includes(key) || PLAYER_ANIM_ONE_HANDED.includes(key)
        || Boolean(PLAYER_ANIM_RETURNS[key]) || Boolean(PLAYER_ANIM_TRAVEL[key]);
      const group = source.clone(`player_${key}`, ownNode, ownKeys, ownKeys);
      if (!group) continue;
      group.weight = 1;
      group.enableBlending = true;
      group.blendingSpeed = ANIM_BLEND;
      const speed = Number(PLAYER_ANIM_SPEEDS[key]);
      group.speedRatio = Number.isFinite(speed) && speed > 0 ? speed : 1;
      this.prepareAnimation(key, group);
      this.anims[key] = group;
    }

    this.addClimbDown();

    const stance = this.anims.combatStance;
    for (const oneHanded of PLAYER_ANIM_ONE_HANDED) {
      if (this.anims[oneHanded] && stance) this.keepInStance(this.anims[oneHanded], stance, (bone) => /Left(Shoulder|Arm|ForeArm|Hand)/.test(bone));
    }
    for (const group of all) group.stop();
  }

  keepInStance(group, stance, holds) {
    for (const { target, animation } of group.targetedAnimations) {
      if (!target || !holds(target.name)) continue;
      const rest = stance.targetedAnimations.find((item) => item.target === target
        && item.animation.targetProperty === animation.targetProperty);
      if (!rest) continue;
      const value = rest.animation.evaluate(stance.from);
      for (const frame of animation.getKeys()) frame.value = value.clone();
    }
  }

  prepareAnimation(key, group) {
    if (!group) return;
    if (key === 'climbLoop' || key === 'climbTop') {
      this.prepareClimb(key, group);
      return;
    }
    if (PLAYER_BED_MOTIONS[key]) this.prepareBed(key, group);
    if (key === 'sitDown') this.seatShift = hipsTravel(group);
    const travel = PLAYER_ANIM_ENDS_HOME.includes(key) ? hipsTravel(group) : null;
    const offset = PLAYER_ANIM_SEATED.includes(key) ? this.seatShift : travel && { x: -travel.x, z: -travel.z };
    if (!PLAYER_BED_MOTIONS[key]) this.settleRoot(group, PLAYER_ANIM_ROOTLESS.includes(key), offset);
    this.takeRootMotion(key, group);
    const range = PLAYER_ANIM_RANGES[key];
    if (range) {
      const first = group.targetedAnimations && group.targetedAnimations[0];
      const fps = first && first.animation && first.animation.framePerSecond
        ? first.animation.framePerSecond
        : 30;
      const from = group.from;
      group.from = from + range.start * fps;
      group.to = from + range.end * fps;
      if (PLAYER_ANIM_PLANTED[key]) this.plantLegs(group, PLAYER_ANIM_PLANTED[key]);
      if (PLAYER_ANIM_TRAVEL[key]) this.shortenTravel(group, PLAYER_ANIM_TRAVEL[key]);
      if (PLAYER_ANIM_RETURNS[key]) this.addWayBack(group, PLAYER_ANIM_RETURNS[key] * fps);
    }
  }

  shortenTravel(group, share) {
    const item = group.targetedAnimations.find(({ target, animation }) => animation.targetProperty === 'position' && isHips(target.name));
    if (!item) return;
    const start = item.animation.evaluate(group.from).clone();
    for (const key of item.animation.getKeys()) {
      key.value = new Vector3(this.hipsRest.x + (key.value.x - start.x) * share, key.value.y, this.hipsRest.z + (key.value.z - start.z) * share);
    }
  }

  addWayBack(group, length) {
    const { to } = group;
    for (const { animation } of group.targetedAnimations) {
      const keys = animation.getKeys();
      const back = keys.filter((key) => key.frame > to - length && key.frame < to).reverse()
        .map((key) => ({ frame: 2 * to - key.frame, value: key.value.clone() }));
      const turn = { frame: to, value: animation.evaluate(to).clone() };
      const end = { frame: to + length, value: animation.evaluate(to - length).clone() };
      animation.setKeys([...keys.filter((key) => key.frame < to), turn, ...back, end]);
    }
    group.to = to + length;
  }

  plantLegs(group, plant) {
    if (this.settledRoots.has(group)) return;
    this.settledRoots.add(group);
    const list = [...(group.targetedAnimations || [])];
    const track = (test, property) => list.find((item) => item && item.target && item.animation
      && item.animation.targetProperty === property && test(String(item.target.name)));
    const hips = track(isHips, 'rotationQuaternion');
    const spine = track((name) => PLAYER_LOWER_SPINE_BONES.includes(name), 'rotationQuaternion');
    if (hips && spine) {
      const start = hips.animation.evaluate(group.from).clone();
      const share = Math.max(0, Math.min(1, plant.hips || 0));
      const pelvis = (frame) => Quaternion.Slerp(start, hips.animation.evaluate(frame), share);
      for (const key of spine.animation.getKeys()) {
        if (!key.value) continue;
        key.value = Quaternion.Inverse(pelvis(key.frame)).multiply(hips.animation.evaluate(key.frame)).multiply(key.value);
      }
      const keys = hips.animation.getKeys();
      const turned = keys.map((key) => pelvis(key.frame));
      keys.forEach((key, index) => { key.value = turned[index]; });
    }
    for (const item of list) {
      const name = item && item.target ? String(item.target.name) : '';
      if (item === hips || (!isHips(name) && !LEG_BONE.test(name))) continue;
      const still = item.animation.evaluate(group.from);
      if (!still || typeof still.clone !== 'function') continue;
      const property = item.animation.targetProperty;
      const legs = Math.max(0, Math.min(1, plant.legs || 0));
      for (const key of item.animation.getKeys()) {
        if (property === 'rotationQuaternion' && key.value) key.value = Quaternion.Slerp(still, key.value, legs);
        else if (property === 'position' && isHips(name) && key.value) key.value = new Vector3(still.x, key.value.y, still.z);
        else key.value = still.clone();
      }
    }
  }

  settleRoot(group, flatten, offset = null) {
    const list = group.targetedAnimations;
    if (!list || !this.hipsRest) return;
    for (const item of list) {
      const target = item && item.target;
      const animation = item && item.animation;
      if (!target || !animation || animation.targetProperty !== 'position' || !isHips(target.name)) continue;
      if (this.settledRoots.has(animation)) continue;
      this.settledRoots.add(animation);
      const keys = animation.getKeys();
      if (!keys || !keys.length || !keys[0].value) continue;
      const shiftX = this.hipsRest.x - keys[0].value.x + (offset ? offset.x : 0);
      const shiftZ = this.hipsRest.z - keys[0].value.z + (offset ? offset.z : 0);
      for (const key of keys) {
        if (!key.value) continue;
        key.value.x = flatten ? this.hipsRest.x : key.value.x + shiftX;
        key.value.z = flatten ? this.hipsRest.z : key.value.z + shiftZ;
      }
    }
  }

  updateHome() {
    if (!this.root || this.root.isDisposed()) return;
    const pos = this.root.position;
    if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return;
    this.homeX = pos.x;
    this.homeZ = pos.z;
  }

  groundY(x, z, level = this.level) {
    if (!this.groundHeightAt) {
      warnMissingWiring('postava: výška země');
      return 0;
    }
    const height = this.groundHeightAt(x, z, level);
    return Number.isFinite(height) ? height : 0;
  }

  positionAt(x, z, level = this.level) {
    return new Vector3(x, this.groundY(x, z, level), z);
  }

  applyGroundHeight() {
    const root = this.root;
    if (!root || root.isDisposed()) return;
    root.position.y = this.groundY(root.position.x, root.position.z);
  }

  keepGrounded() {
    const root = this.root;
    if (!root || root.isDisposed()) return;
    if (!Number.isFinite(root.position.x) || !Number.isFinite(root.position.z) || !Number.isFinite(root.position.y)) {
      root.position = this.positionAt(this.homeX, this.homeZ);
    }
    if (!root.isEnabled(false)) root.setEnabled(true);
    if (!this.climb) this.applyGroundHeight();
    if (!this.mesh || this.mesh.isDisposed()) return;
    if (!this.mesh.isEnabled(false)) this.mesh.setEnabled(true);
  }

  canDodge() {
    if (!this.ready || !this.root || this.dead || this.lying || this.climb) return false;
    if (this.dodgeTimer > 0 || this.dodgeWait > 0 || this.flinchTimer > 0 || this.seat) return false;
    return this.pickupTimer <= 0 && this.igniteTimer <= 0;
  }

  dodge(dirX, dirZ) {
    const length = Math.hypot(dirX, dirZ);
    if (!this.canDodge() || !(length > 0.0001)) return false;
    const data = PLAYER_BASE.dodge;
    const seconds = data.seconds;
    this.finishHipSwap();
    this.stopEating();
    this.stopDrinking();
    if (this.strikeTimer > 0) this.endStrike();
    this.autoWalk = null;
    this.dodgeX = dirX / length;
    this.dodgeZ = dirZ / length;
    this.dodgeDistance = data.distance;
    this.dodgeTimer = seconds;
    this.dodgeWait = Number.isFinite(data.cooldown) ? data.cooldown : 0;
    const roll = this.anims.roll;
    this.facing = Math.atan2(this.dodgeX, this.dodgeZ) - (roll ? PLAYER_ROLL_HEADING : 0);
    if (roll) {
      roll.speedRatio = 1;
      roll.speedRatio = Math.max(0.1, this.animLength('roll', seconds) / seconds);
      this.play('roll', true, false);
    }
    return true;
  }

  stepDodge(dt) {
    const { seconds } = PLAYER_BASE.dodge;
    const start = 1 - this.dodgeTimer / seconds;
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    const end = 1 - this.dodgeTimer / seconds;
    const step = this.dodgeDistance * (this.anims.roll ? rollTravel(end) - rollTravel(start) : end - start);
    if (step > 0) {
      if (this.bodyOverlaps()) this.pushOut();
      const { x, z } = this.root.position;
      if (!this.commit(x + this.dodgeX * step, z + this.dodgeZ * step)) this.dodgeDistance = 0;
      this.updateHome();
    }
    this.play(this.anims.roll ? 'roll' : 'run');
  }

  inputDirection() {
    if (this.moveBlocked && this.moveBlocked()) return null;
    const forward = this.cameraForward(this.s.activeCamera);
    const right = new Vector3(forward.z, 0, -forward.x);
    const move = new Vector3(0, 0, 0);
    if (this.input.forward) move.addInPlace(forward);
    if (this.input.back) move.subtractInPlace(forward);
    if (this.input.right) move.addInPlace(right);
    if (this.input.left) move.subtractInPlace(right);
    if (move.lengthSquared() < 0.0001) return null;
    return move.normalize();
  }

  endStrike() {
    const beats = PLAYER_ANIM_BEATS[this.strikeAnim];
    if (beats) this.easeWrist();
    if (this.comboLevel != null && !beats) this.nextBlend = ANIM_BLEND * 0.6;
    this.comboLevel = null;
    this.strikeTimer = 0;
    this.play(this.idleAnim());
  }

  portraitView() {
    const still = !this.dead && !PORTRAIT_STILL_SKIP.includes(this.currentKey) && this.strikeTimer <= 0 && this.dodgeTimer <= 0;
    const extras = [this.bowModel && this.bowModel.root, this.mealNode, this.scrollNode, this.tackle && this.tackle.root].filter((node) => node && !node.isDisposed() && node.isEnabled());
    const spine = this.idleNodes ? this.idleNodes.spine : [];
    const gesture = this.eatBlend > 0 || this.useTimer > 0;
    const calm = still && !gesture && this.idleRelax >= 1;
    const busy = gesture || (this.currentKey !== 'idle' && this.currentKey !== 'holdTool');
    return { mirror: still && (calm || busy), calm, extras, anchor: spine[spine.length - 1] || null };
  }

  idleAnim() {
    if (this.bowState === 'hand') return this.crouching ? 'crouchIdle' : 'idle';
    const drawing = this.weaponDrawn && this.hipSwap && this.hipSwap.time < HIP_STANCE_DELAY && this.currentKey !== 'combatStance';
    if (!drawing && (this.weaponDrawn || (this.inCombat && this.inCombat())) && this.anims.combatStance) return 'combatStance';
    if (this.crouching && this.anims.crouchIdle) return 'crouchIdle';
    return this.heldToolKey ? 'holdTool' : 'idle';
  }

  play(key, restart = false, loop = true) {
    const group = this.anims[key];
    if (!group) return;
    if (this.currentKey === key) {
      if (restart) group.start(loop, group.speedRatio, group.from, group.to);
      return;
    }
    if (this.current && this.current !== group) this.current.stop();
    for (const [otherKey, other] of Object.entries(this.anims)) {
      if (otherKey === key || other === group) continue;
      other.stop();
    }
    this.motion.strideTurn = false;
    const stop = key === 'idle' && (this.currentKey === 'walk' || this.currentKey === 'run');
    this.motion.blendTime = stop && !this.nextBlend && this.freeToRelax() ? 0.16 : 0;
    this.motion.blendElapsed = 0;
    group.blendingSpeed = this.nextBlend || ANIM_BLEND;
    this.nextBlend = 0;
    group.start(loop, group.speedRatio, group.from, group.to);
    this.current = group;
    this.currentKey = key;
  }

  lieDown() {
    this.lying = true;
    this.waking = false;
    this.wakeTimer = 0;
    this.wakeHeld = false;
    this.releaseKeys();
    const group = this.anims.getUp;
    if (group) {
      this.current = group;
      this.currentKey = 'getUp';
      this.snapFacing(PLAYER_INTRO_YAW);
      group.stop();
      group.start(false, 0.001, group.from, group.to);
    } else {
      console.warn('[player] Chybí animace Stand_Up1 — postava zůstane ve výchozí póze.');
      this.play(this.idleAnim());
    }
    if (this.onIntroChange) this.onIntroChange(true);
  }

  wake() {
    if (!this.lying || this.waking) return false;
    this.waking = true;
    this.wakeHeld = false;
    const group = this.anims.getUp;
    const speed = Number(PLAYER_ANIM_SPEEDS.getUp);
    if (group && Number.isFinite(speed) && speed > 0) group.speedRatio = speed;
    this.wakeLength = Math.max(0.5, this.animLength('getUp', 8.3));
    this.wakeTimer = this.wakeLength;
    if (this.onIntroChange) this.onIntroChange(false);
    this.play('getUp', true, false);
    return true;
  }

  headPoint() {
    const head = this.idleNodes && this.idleNodes.head;
    return head ? head.getAbsolutePosition() : null;
  }

  wakeSeconds() {
    if (!this.waking) return 0;
    const group = this.anims.getUp;
    return (this.wakeLength - this.wakeTimer) * (group ? group.speedRatio : 1);
  }

  holdWake(hold) {
    const group = this.anims.getUp;
    if (!this.waking || this.wakeHeld === hold) return;
    this.wakeHeld = hold;
    if (!group) return;
    if (hold) group.pause();
    else group.restart();
  }

  jumpWake(seconds) {
    const group = this.anims.getUp;
    if (!this.waking || !group) return;
    const fps = group.targetedAnimations[0]?.animation.framePerSecond || 30;
    const frame = Math.min(group.to, group.from + seconds * fps);
    group.goToFrame(frame);
    this.wakeTimer = Math.max(0, this.wakeLength - (frame - group.from) / fps / (group.speedRatio || 1));
  }

  die(fromBehind) {
    if (this.dead || !this.ready) return 0;
    this.dead = true;
    this.autoWalk = null;
    this.drinkState = null;
    this.dodgeTimer = 0;
    this.lying = false;
    this.waking = false;
    this.wakeTimer = 0;
    this.wakeHeld = false;
    this.strikeTimer = 0;
    this.pickupTimer = 0;
    this.riseTimer = 0;
    this.seat = null;
    this.bed = null;
    this.climb = null;
    this.craftPose = null;
    this.talkTimer = 0;
    this.igniteTimer = 0;
    this.flinchTimer = 0;
    this.useTimer = 0;
    this.stopEating();
    this.releaseKeys();
    const wanted = fromBehind ? 'dieShot' : 'dieFall';
    const key = this.anims[wanted] ? wanted : (this.anims.dieFall ? 'dieFall' : (this.anims.dieShot ? 'dieShot' : null));
    if (!key) {
      this.play(this.idleAnim());
      return DEATH_OVERLAY_FALLBACK;
    }
    const group = this.anims[key];
    for (const other of Object.values(this.anims)) {
      if (other !== group) other.stop();
    }
    this.current = group;
    this.currentKey = key;
    group.stop();
    group.start(false, group.speedRatio, group.from, group.to);
    const length = this.animLength(key, DEATH_OVERLAY_FALLBACK);
    const share = Number(PLAYER_DEATH_OVERLAY_SHARE[key]);
    const ratio = Number.isFinite(share) && share > 0 ? share : 1;
    return Math.max(0.4, length * ratio);
  }

  resetActions() {
    this.dead = false;
    this.autoWalk = null;
    this.dodgeTimer = 0;
    this.lying = false;
    this.waking = false;
    this.wakeTimer = 0;
    this.wakeHeld = false;
    this.strikeTimer = 0;
    this.pickupTimer = 0;
    this.riseTimer = 0;
    this.seat = null;
    this.bed = null;
    this.climb = null;
    this.craftPose = null;
    this.talkTimer = 0;
    this.igniteTimer = 0;
    this.igniteImpactAt = 0;
    this.flinchTimer = 0;
    this.useTimer = 0;
    this.stopEating();
    this.releaseKeys();
  }

  ensurePlaying() {
    const group = this.current;
    if (!group || group.isStarted || this.pickupTimer > 0 || this.strikeTimer > 0) return;
    if (this.seat && this.seat.phase !== 'sit') return;
    if (this.craftPose && (this.craftPose.phase !== 'work' || this.craftPose.pose.once)) return;
    if (this.turning()) return;
    group.restart();
  }

  get moveInput() {
    return this.input;
  }

  bindKeys() {
    if (this.keysBound) return;
    this.keysBound = true;
    window.addEventListener('keydown', (evt) => this.setKey(evt, true));
    window.addEventListener('keyup', (evt) => this.setKey(evt, false));
    window.addEventListener('blur', () => this.releaseKeys());
  }

  releaseKeys() {
    this.input.forward = false;
    this.input.back = false;
    this.input.left = false;
    this.input.right = false;
    this.input.sprint = false;
    this.sprinting = false;
    this.sprintSpent = false;
  }

  setKey(evt, down) {
    const action = MOVE_KEYS[evt.code];
    if (!action) return;
    if (evt.target && evt.target.tagName === 'INPUT') return;
    if (this.inputBlocked && this.inputBlocked()) return;
    evt.preventDefault();
    this.input[action] = down;
    if (this.lying) return;
    if (action === 'sprint') this.sprintSpent = false;
  }

  free(x, z, level = this.level) {
    const { cx, cz } = worldToCellCoords(x, z);
    if (this.blockedTest && this.blockedTest(cx, cz)) return false;
    if (!this.bodyFree || !this.root) return !this.walkable || this.walkable(x, z, level);
    const { x: hereX, y: feetY, z: hereZ } = this.root.position;
    return this.bodyFree(x, z, level, { x: hereX, z: hereZ, level: this.level, feetY }, PLAYER_BODY);
  }

  pushOut() {
    if (!this.decoSystem || !this.root) return false;
    for (let i = 0; i < 8; i++) {
      const x = this.root.position.x;
      const z = this.root.position.z;
      if (!Number.isFinite(x) || !Number.isFinite(z)) {
        this.root.position = this.positionAt(this.homeX, this.homeZ);
        return false;
      }
      if (this.blockedTest) {
        const { cx, cz } = worldToCellCoords(x, z);
        if (this.blockedTest(cx, cz)) return false;
      }
      const contact = this.decoSystem.nearestContact(x, z, BODY_RADIUS + BODY_MARGIN, 0, this.level, this.root.position.y);
      if (!contact) return i > 0;
      const nLen = Math.sqrt(contact.nx * contact.nx + contact.nz * contact.nz);
      if (!Number.isFinite(nLen) || nLen < 0.0001) return false;
      const nx = contact.nx / nLen;
      const nz = contact.nz / nLen;
      const push = Math.max(0.02, 0.02 - contact.gap);
      if (!Number.isFinite(push)) return false;
      const nextX = x + nx * push;
      const nextZ = z + nz * push;
      if (!Number.isFinite(nextX) || !Number.isFinite(nextZ)) return false;
      this.root.position = this.positionAt(nextX, nextZ);
    }
    return !this.decoSystem.overlaps(this.root.position.x, this.root.position.z, BODY_RADIUS + BODY_MARGIN, this.level, this.root.position.y);
  }

  levelAt(x, z) {
    if (!this.stepLevel || !this.root) return this.level;
    return this.stepLevel(this.root.position.x, this.root.position.z, this.level, x, z);
  }

  commit(ax, az) {
    const level = this.levelAt(ax, az);
    if (!this.stepAllowed(ax, az, level) || !this.free(ax, az, level)) return false;
    this.level = level;
    this.root.position = this.positionAt(ax, az, level);
    return true;
  }

  bodyOverlaps() {
    return Boolean(this.decoSystem) && this.decoSystem.overlaps(this.root.position.x, this.root.position.z, BODY_RADIUS + BODY_MARGIN, this.level, this.root.position.y);
  }

  tryMove(x, z, dirX, dirZ, step) {
    if (this.bodyOverlaps()) this.pushOut();
    const barred = this.barredTo ? this.barredTo(x, z) : null;
    if (barred) return Math.abs(barred.z - this.root.position.z) + Math.abs(barred.x - this.root.position.x) >= step * SLIDE_MIN && this.commit(barred.x, barred.z);
    if (this.commit(x, z)) return true;
    const startX = this.root.position.x;
    const startZ = this.root.position.z;
    if (this.decoSystem) {
      const contact = this.decoSystem.nearestContact(startX, startZ, BODY_RADIUS, SLIDE_LOOKAHEAD, this.level, this.root.position.y);
      const dot = contact ? dirX * contact.nx + dirZ * contact.nz : 0;
      if (contact && dot < 0) {
        const slideX = dirX - contact.nx * dot;
        const slideZ = dirZ - contact.nz * dot;
        const length = Math.sqrt(slideX * slideX + slideZ * slideZ);
        if (length >= SLIDE_MIN) {
          const sx = slideX / length;
          const sz = slideZ / length;
          for (const scale of [1, 0.8, 0.6, 0.4]) {
            const ax = startX + sx * step * scale;
            const az = startZ + sz * step * scale;
            if (this.commit(ax, az)) return true;
          }
        }
      }
    }
    const heading = Math.atan2(dirX, dirZ);
    for (const offset of WALL_SLIDE_ANGLES) {
      const turn = heading + offset;
      const slideX = Math.sin(turn);
      const slideZ = Math.cos(turn);
      const ax = startX + slideX * step;
      const az = startZ + slideZ * step;
      if (this.commit(ax, az)) return true;
    }
    return false;
  }

  stepAllowed(x, z, level = this.level) {
    if (!this.walkable) return true;
    const from = this.root.position;
    const fromOk = this.walkable(from.x, from.z, this.level);
    const toOk = this.walkable(x, z, level);
    if (fromOk !== toOk) return false;
    return Math.abs(this.groundY(x, z, level) - this.groundY(from.x, from.z, this.level)) <= STEP_LIMIT;
  }

  update(dt) {
    if (!this.ready || !this.root || this.root.isDisposed()) return;
    this.keepGrounded();
    this.turnBody(dt);
    this.advanceRest(dt);
    this.shieldBlockLeft = Math.max(0, this.shieldBlockLeft - dt);
    this.sprinting = false;
    this.bowWalkDrain = 0;
    this.tickBow(dt);
    this.tickGestures(dt);
    if (this.dead) return;
    if (this.lying) {
      if (this.waking && !this.wakeHeld) {
        this.wakeTimer -= dt;
        if (this.wakeTimer <= 0) {
          this.lying = false;
          this.waking = false;
          this.wakeTimer = 0;
          this.play(this.idleAnim());
        }
      }
      return;
    }
    if (this.bed) {
      this.updateBed(dt);
      return;
    }
    if (this.climb) {
      this.updateClimb(dt);
      return;
    }
    if (this.flinchTimer > 0) {
      this.flinchTimer = Math.max(0, this.flinchTimer - dt);
      this.play(this.flinchKey);
      if (this.flinchTimer > 0) return;
    }
    if (this.talkTimer > 0 && this.stepTalk(dt)) return;
    this.ensurePlaying();
    if (this.dodgeWait > 0 && this.dodgeTimer <= 0) this.dodgeWait = Math.max(0, this.dodgeWait - dt);
    if (this.dodgeTimer > 0) {
      this.stepDodge(dt);
      return;
    }
    if (this.strikeTimer > 0) {
      if (this.swingProfile?.link || this.swingProfile?.carry) {
        const change = (this.holdingCombo?.() ? 1 : -1) * dt / 0.16;
        this.swingLink = Math.max(0, Math.min(1, this.swingLink + change));
      }
      const recover = this.comboLevel === 0 && Boolean(PLAYER_ANIM_BEATS[this.strikeAnim]);
      if (!recover && this.strikeTimer <= dt && this.comboLevel != null && this.holdingCombo?.()) return;
      this.strikeTimer -= dt;
      if (this.strikeAnim === 'bowShot' && this.holdingBow?.()) {
        this.strikeTimer = Math.max(this.strikeTimer, this.strikeTotal * (1 - this.strikeImpactShare));
      }
      this.applySnap();
      this.play(this.strikeMotion);
      if (this.strikeAnim === 'bowShot' && this.strikeTimer > 0) this.walkWithBow(dt, WALK_SPEED);
      if (this.strikeTimer > 0) return;
      const done = this.anims[this.strikeMotion];
      if (done) done.pause();
      this.endStrike();
    }
    if (this.pickupTimer > 0) {
      this.pickupImpactAt -= dt;
      const moving = this.wantsMove();
      const filling = this.fillCrouching();
      const stay = (this.kneeling || filling) && !moving;
      const leave = moving && (this.pickupKey === 'lootDown' || (this.pickupPoint && this.pickupImpactAt <= 0));
      this.pickupTimer = leave ? 0 : stay ? Math.max(this.pickupTimer - dt, dt) : this.pickupTimer - dt;
      if (this.pickupTimer > 0) {
        const searching = stay && !filling && this.pickupKey === 'lootDown' && this.pickupImpactAt <= 0 && this.anims.lootSearch;
        this.play(searching ? 'lootSearch' : this.pickupKey);
        return;
      }
      const finished = this.anims[this.pickupKey];
      if (finished) finished.pause();
      this.pickupImpactAt = 0;
      const ended = this.pickupKey;
      this.pickupKey = 'pickup';
      const down = this.currentKey === ended || this.currentKey === 'lootSearch';
      const rise = { pickup: 'pickupRise', lootDown: 'lootUp', drink: 'drinkRise' }[ended];
      if (down && rise && this.anims[rise] && !this.wantsMove()) {
        this.riseKey = rise;
        this.riseTimer = this.animLength(rise, 0);
        this.play(rise, true, false);
      } else if (ended === 'drink') this.nextBlend = DRINK_LEAVE_BLEND;
    }
    if (this.riseTimer > 0) {
      if (this.currentKey !== this.riseKey || this.wantsMove()) this.riseTimer = 0;
      else {
        this.stepRise(dt);
        this.riseTimer -= dt;
        if (this.riseTimer > 0) return;
      }
    }
    if (this.igniteTimer > 0) {
      this.igniteTimer -= dt;
      this.igniteImpactAt -= dt;
      if (this.igniteTimer > 0) {
        this.play(this.igniteKey);
        return;
      }
      const finished = this.anims[this.igniteKey];
      if (finished) finished.pause();
      this.igniteImpactAt = 0;
    }

    if (this.craftPose && this.updateCraftPose(dt)) return;
    if (this.seat && this.updateSeat(dt)) return;
    this.crouching = Boolean(this.crouchAt && this.crouchAt(this.root.position) && this.anims.crouchWalk);
    if (this.autoWalk && this.stepAutoWalk(dt)) return;

    const move = this.inputDirection();
    if (!move) {
      if (this.turnInPlace(dt)) return;
      this.flushFootprints();
      this.footInitialized = false;
      this.play(this.idleAnim());
      return;
    }

    const allowed = !this.canSprint || this.canSprint();
    if (!allowed && this.input.sprint) this.sprintSpent = true;
    const sprint = this.input.sprint && allowed && this.canRun?.() !== false && !this.sprintSpent && !this.eating() && !this.crouching;
    const { x, z } = this.root.position;
    const moved = this.moveAlong(move, sprint ? MOVE_SPEED : WALK_SPEED, dt);
    this.sprinting = sprint && moved;
    this.finishMove(x, z, move.x, move.z, dt, sprint);
  }

  moveAlong(move, speed, dt) {
    const { x, z } = this.root.position;
    const scale = this.speedScale ? this.speedScale(x, z) : 1;
    const pace = (Number.isFinite(scale) ? scale : 1) * (this.loadPace?.() ?? 1) * (this.crouching ? CROUCH_PACE : 1);
    const step = speed * pace * dt;
    return this.tryMove(x + move.x * step, z + move.z * step, move.x, move.z, step);
  }

  finishMove(x, z, dirX, dirZ, dt, sprint) {
    const target = Math.atan2(dirX, dirZ);
    const pos = this.root.position;
    const distance = Math.hypot(pos.x - x, pos.z - z);
    const stride = distance >= 1e-6 && !this.crouching && this.freeToRelax() && !this.inCombat?.();
    if (stride) {
      const gap = Math.abs(angleGap(this.facing, target));
      const step = Math.min(STRIDE_TURN_SPEED * dt, gap * (1 - Math.exp(-24 * dt)));
      this.facing = gap < 0.005 ? target : turnToward(this.facing, target, step);
    } else {
      this.facing = turnToward(this.facing, target, TURN_SPEED * dt);
    }
    if (distance < 1e-6 || dt <= 0) {
      this.flushFootprints();
      this.footInitialized = false;
      this.play(this.idleAnim());
      return;
    }
    this.updateHome();
    const pace = sprint ? MOVE_SPEED : this.crouching ? WALK_SPEED * CROUCH_PACE : WALK_SPEED;
    this.playStride(sprint ? 'run' : this.crouching ? 'crouchWalk' : 'walk', distance / (dt * pace), target, stride);
    this.updateFootprints(dt, sprint);
  }

  updateFootprints(dt, sprint) {
    if (!this.onFootPlant) return;
    const seconds = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
    if (!this.footInitialized || this.footSprint !== sprint) {
      this.footSprint = sprint;
      this.footInitialized = true;
      this.resetFootTracking();
    }
    if (!seconds) return;
    const root = this.root.position;
    const body = this.footRoot ? Math.hypot(root.x - this.footRoot.x, root.z - this.footRoot.z) / seconds : 0;
    this.footRoot = { x: root.x, z: root.z };
    const limit = sprint ? FOOT_FALLBACK.sprint : FOOT_FALLBACK.walk;
    for (const side of FOOT_SIDES) {
      this.footIdle[side] += seconds;
      this.trackFootContact(side, seconds, body);
      if (this.footIdle[side] >= limit) this.plantFoot(side, this.soleSample(side));
    }
  }

  trackFootContact(side, seconds, body) {
    const sample = this.soleSample(side);
    if (!sample) return;
    const print = trackFoot(this.footTrack[side], sample, seconds, Math.max(FOOT_PLANT_SPEED, body * FOOT_PLANT_RATIO));
    if (print) this.plantFoot(side, print);
  }

  flushFootprints() {
    if (!this.footInitialized || !this.onFootPlant) return;
    for (const side of FOOT_SIDES) {
      const print = releaseFoot(this.footTrack[side]);
      if (print) this.plantFoot(side, print);
    }
  }

  soleSample(side) {
    const foot = this.footPosition(side);
    const toe = this.toePosition(side);
    const facing = Number.isFinite(this.bodyFacing) ? this.bodyFacing : this.facing;
    if (foot && toe) {
      const dx = toe.x - foot.x;
      const dz = toe.z - foot.z;
      const turn = Math.hypot(dx, dz) > FOOT_TURN_MIN ? Math.atan2(Math.sin(Math.atan2(dx, dz) - facing), Math.cos(Math.atan2(dx, dz) - facing)) : 0;
      const angle = facing + Math.max(-FOOT_TURN_MAX, Math.min(FOOT_TURN_MAX, turn));
      return { x: foot.x + dx * FOOT_SOLE_CENTER, z: foot.z + dz * FOOT_SOLE_CENTER, angle };
    }
    const spot = toe || foot;
    return spot ? { x: spot.x, z: spot.z, angle: facing } : null;
  }

  plantFoot(side, sample) {
    this.footIdle[side] = 0;
    if (sample) {
      this.onFootPlant(sample.x, sample.z, sample.angle, side);
      return;
    }
    const facing = Number.isFinite(this.bodyFacing) ? this.bodyFacing : this.facing;
    const lateral = side === 'left' ? FOOT_SIDE_OFFSET : -FOOT_SIDE_OFFSET;
    const root = this.root.position;
    this.onFootPlant(root.x + Math.cos(facing) * lateral, root.z - Math.sin(facing) * lateral, facing, side);
  }

  resetFootTracking() {
    this.footRoot = null;
    for (const side of FOOT_SIDES) {
      this.footTrack[side] = footTrack();
      this.footIdle[side] = 0;
    }
  }

  cameraForward(camera) {
    if (!camera) return new Vector3(0, 0, 1);
    const target = camera.getTarget();
    const dir = target.subtract(camera.position);
    dir.y = 0;
    if (dir.lengthSquared() < 0.0001) return new Vector3(0, 0, 1);
    return dir.normalize();
  }

  serialize() {
    const place = this.climb ? this.climb.start : this.root ? this.root.position : null;
    const level = this.climb ? this.climb.start.level : this.level;
    return {
      x: place ? place.x : SPAWN.x,
      y: place ? place.y : null,
      z: place ? place.z : SPAWN.z,
      facing: this.facing,
      level: Number.isFinite(level) ? level : 0,
      weaponDrawn: this.weaponDrawn,
    };
  }

  defaultState() {
    return { x: SPAWN.x, y: null, z: SPAWN.z, facing: 0, level: 0, weaponDrawn: false };
  }

  apply(data) {
    const d = data || {};
    this.dead = false;
    this.climb = null;
    this.weaponDrawn = d.weaponDrawn === true;
    if (!this.root) {
      this.pendingState = d;
      return;
    }
    this.pendingState = null;
    this.level = Number.isFinite(d.level) ? d.level : 0;
    let x = typeof d.x === 'number' ? d.x : SPAWN.x;
    let z = typeof d.z === 'number' ? d.z : SPAWN.z;
    const facing = typeof d.facing === 'number' ? d.facing : 0;
    if (!this.root) return;
    if (!this.standsOnMap(x, z)) {
      const spot = this.nearestWalkable(x, z);
      x = spot.x;
      z = spot.z;
    }
    if (Number.isFinite(d.y)) this.root.position.y = d.y;
    this.root.position = this.positionAt(x, z);
    this.snapFacing(facing);
    if (this.onTeleport) this.onTeleport(x, z);
  }

  standsOnMap(x, z) {
    const cells = typeof this.walkableCells === 'function' ? this.walkableCells() : this.walkableCells;
    if (!cells || !cells.length) return true;
    const { cx, cz } = worldToCellCoords(x, z);
    return cells.some(([ax, az]) => ax === cx && az === cz);
  }

  nearestWalkable(x, z) {
    const cells = typeof this.walkableCells === 'function' ? this.walkableCells() : this.walkableCells;
    if (!cells || !cells.length) return SPAWN;
    const from = worldToCellCoords(x, z);
    let best = cells[0];
    let bestDist = Infinity;
    for (const [cx, cz] of cells) {
      const dist = Math.hypot(cx - from.cx, cz - from.cz);
      if (dist < bestDist) {
        bestDist = dist;
        best = [cx, cz];
      }
    }
    return cellToWorldCoords(best[0], best[1]);
  }
}

function turnToward(current, target, maxDelta) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

Object.assign(PlayerSystem.prototype, playerWear, playerGestures, playerFill, playerSeat, playerBed, playerClimb, playerCraft, playerTurns, playerMotion, playerTerrain, playerCondition, playerScroll, playerFishing, playerBow, playerQuiver, playerAmulet, playerShield, playerIntro);
