// Seznam modelů nutných ke startu hry — postava, animace, nástroj, tvorové a kameny útesů.
// Dekorace mapy se načítají on-demand při stavbě světa (viz loadStageModels).
import { ASSET_DIRS } from './assetPaths.js';
import { TOOL_TYPES } from './items.js';
import { CREATURE_TYPES } from './creatures/index.js';
import { FISH_MODEL_URLS } from './fish.js';
import { CRAB } from './crabs.js';
import { LIZARD } from './lizards.js';
import { PARROT } from './parrots.js';
import { BUTTERFLY } from './butterflies.js';
import { GULL } from './gulls.js';
import { DRAGONFLY } from './dragonflies.js';
import { FROG } from './frogs.js';
import { BAT } from './bats.js';
import { ROCK_MODELS, rockModelUrl } from './rocks.js';
import { grassStartupUrls } from './grass.js';

const CHARACTER_DIR = `${ASSET_DIRS.characters}castaway/`;

const HUMANOID_ANIM_DIR = `${ASSET_DIRS.animations}humanoid/`;

export const HUMANOID_ANIMS = {
  move: `${HUMANOID_ANIM_DIR}move.glb`,
  combat: `${HUMANOID_ANIM_DIR}combat.glb`,
  everyday: `${HUMANOID_ANIM_DIR}everyday.glb`,
  sit: `${HUMANOID_ANIM_DIR}sit.glb`,
  talk: `${HUMANOID_ANIM_DIR}talk.glb`,
  bow: `${HUMANOID_ANIM_DIR}bow.glb`,
  craft: `${HUMANOID_ANIM_DIR}craft.glb`,
  magic: `${HUMANOID_ANIM_DIR}magic.glb`,
  loot: `${HUMANOID_ANIM_DIR}loot.glb`,
  climb: `${HUMANOID_ANIM_DIR}climb.glb`,
  fishing: `${HUMANOID_ANIM_DIR}fishing.glb`,
  sleep: `${HUMANOID_ANIM_DIR}sleep.glb`,
};

export const PLAYER_MODEL = `${CHARACTER_DIR}castaway.glb`;
export const PLAYER_ANIMS = [HUMANOID_ANIMS.move, HUMANOID_ANIMS.combat, HUMANOID_ANIMS.everyday, HUMANOID_ANIMS.sit, HUMANOID_ANIMS.talk, HUMANOID_ANIMS.craft, HUMANOID_ANIMS.magic, HUMANOID_ANIMS.loot, HUMANOID_ANIMS.climb, HUMANOID_ANIMS.bow, HUMANOID_ANIMS.fishing, HUMANOID_ANIMS.sleep];
export const PLAYER_ASSET_URLS = [PLAYER_MODEL, ...PLAYER_ANIMS];

export const PLAYER_BASE_HEIGHT = 1.7;
export const PLAYER_MODEL_YAW = 0;
export const PLAYER_INTRO_YAW = Math.PI * 0.75;
export const PLAYER_FOOT_BONES = {
  left: ['LeftFoot', 'mixamorig:LeftFoot', 'foot_l', 'foot.l'],
  right: ['RightFoot', 'mixamorig:RightFoot', 'foot_r', 'foot.r'],
};

export const PLAYER_TOE_BONES = {
  left: ['LeftToeBase', 'mixamorig:LeftToeBase', 'toe_l', 'toe.l'],
  right: ['RightToeBase', 'mixamorig:RightToeBase', 'toe_r', 'toe.r'],
};

export const PLAYER_HAND_BONES = [
  'RightHand',
  'mixamorig:RightHand',
  'handslot.r',
  'hand_r',
  'hand.r',
];

export const PLAYER_UPPER_ARM_BONES = ['RightArm', 'mixamorig:RightArm'];
export const PLAYER_FOREARM_BONES = ['RightForeArm', 'mixamorig:RightForeArm'];
export const PLAYER_LEFT_UPPER_ARM_BONES = ['LeftArm', 'mixamorig:LeftArm'];
export const PLAYER_LEFT_FOREARM_BONES = ['LeftForeArm', 'mixamorig:LeftForeArm'];
export const PLAYER_LEFT_HAND_BONES = ['LeftHand', 'mixamorig:LeftHand'];
export const PLAYER_SPINE_BONES = ['Spine01', 'Spine02', 'mixamorig:Spine1', 'mixamorig:Spine2'];
export const PLAYER_LOWER_SPINE_BONES = ['Spine', 'mixamorig:Spine'];
export const PLAYER_LEFT_THIGH_BONES = ['LeftUpLeg', 'mixamorig:LeftUpLeg'];
export const PLAYER_RIGHT_THIGH_BONES = ['RightUpLeg', 'mixamorig:RightUpLeg'];
export const PLAYER_FINGER_BONES = [
  'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3',
  'RightHandMiddle1', 'RightHandMiddle2', 'RightHandMiddle3',
  'RightHandRing1', 'RightHandRing2', 'RightHandRing3',
  'RightHandPinky1', 'RightHandPinky2', 'RightHandPinky3',
];
export const PLAYER_FIST_BONES = ['RightHandMiddle1', 'RightHandMiddle3', 'RightHandIndex1', 'RightHandRing1'];
export const PLAYER_THUMB_BONES = ['RightHandThumb2'];
export const PLAYER_GRIP_LINE_BONES = { front: 'RightHandIndex1', back: 'RightHandPinky1' };
export const PLAYER_LEFT_FINGER_BONES = PLAYER_FINGER_BONES.map((name) => name.replace('Right', 'Left'));
export const PLAYER_LEFT_FIST_BONES = PLAYER_FIST_BONES.map((name) => name.replace('Right', 'Left'));
export const PLAYER_LEFT_THUMB_BONES = PLAYER_THUMB_BONES.map((name) => name.replace('Right', 'Left'));
export const PLAYER_LEFT_GRIP_LINE_BONES = { front: PLAYER_GRIP_LINE_BONES.front.replace('Right', 'Left'), back: PLAYER_GRIP_LINE_BONES.back.replace('Right', 'Left') };
export const PLAYER_NECK_BONES = ['neck', 'mixamorig:Neck'];
export const PLAYER_HEAD_BONES = ['Head', 'mixamorig:Head'];
export const PLAYER_HEAD_TOP = ['head_end', 'HeadTop_End', 'mixamorig:HeadTop_End'];
export const PLAYER_HEAD_FRONT = ['headfront'];

const PLAYER_ANIM_LIBRARY = {
  walking: 'Walking',
  running: 'Running',
  attack: 'Attack',
  chargedSlash: 'Charged_Slash',
  boxingPunch: 'Boxing_Guard_Prep_Straight_Punch',
  boxingPunchLeft: 'Boxing_Guard_Left_Straight_Punch',
  collectObject: 'Collect_Object',
  combatStance: 'Combat_Stance',
  facePunch: 'Face_Punch_Reaction',
  hitReaction: 'Hit_Reaction_1',
  hammerSwing: 'Heavy_Hammer_Swing',
  leftSlash: 'Left_Slash',
  idle11: 'Idle_11',
  swordSlash: 'Right_Hand_Sword_Slash',
  tripleCombo: 'Triple_Combo_Attack',
  thrustSlash: 'Thrust_Slash',
  doubleCombo: 'Double_Combo_Attack',
  shotInBack: 'Shot_in_the_Back_and_Fall',
  kick: 'Boxing_Guard_Right_Straight_Kick',
  rollDodge: 'Roll_Dodge_2',
  standUp1: 'Stand_Up1',
  bottleDrink: 'Stand_and_Drink',
  scoopWater: 'Scoop_Water',
  fireFeed: 'Adding_to_campfire',
  fireLight: 'Light_campfire',
  dyingBackwards: 'dying_backwards',
  crouchWalk: 'Cautious_Crouch_Walk_Forward_inplace',
  crouchIdle: 'CrouchLookAroundBow',
  talkHandsOpen: 'Talk_with_Hands_Open',
  talkRightHand: 'Talk_with_Right_Hand_Open',
  sitDown: 'Stand_to_Sit_Transition_M',
  sitIdle: 'Chair_Sit_Idle_M',
  sitUp: 'Sit_to_Stand_Transition_M',
  lieDown: 'Lie_down',
  wakeFromBed: 'Wake_up_from_bed',
  lieOnFloor: 'Lie_on_the_ground',
  riseFromFloor: 'Standing_up',
  idleTurnLeft: 'Idle_Turn_Left',
  idleTurnRight: 'Idle_Turn_Right',
  outdoorCrafting: 'Outdoor_crafting',
  workbench: 'Working_Workbench',
  campfireKneel: 'Cooking_kneel',
  readMagicScroll: 'Read_Magic_Scroll',
  mageSpellCast: 'mage_soell_cast',
  mageSummon: 'mage_summon',
  mageThrow: 'mage_throw',
  lootKneel: 'Loot_Kneel',
  ladderLoop: 'Ladder_Climb_Loop',
  ladderFinish: 'Ladder_Climb_Finish',
  archeryAim: 'Archery_Aim_with_Lateral_Scan',
  archeryShot: 'Archery_Shot_1',
  archeryHit: 'Hit_Reaction_with_Bow',
  archeryWalk: 'Walk_Forward_with_Bow_Aimed',
  archeryBack: 'Walk_Backward_with_Bow_inplace',
  archeryDrawBack: 'Draw_and_Shoot_from_Back',
  archeryDrawBack2: 'Draw_and_Shoot_from_Back_2',
  fishingIdle: 'Fishing_Idle',
  fishingCast: 'Fishing_Cast',
  fishingBite: 'Fishing_Bite',
  fishingTug: 'Fishing_Tug',
  fishingReel: 'Fishing_Reeling',
  fishingFight: 'Fishing_Struggling',
  fishingCatch: 'Fishing_Catch',
};

export const PLAYER_ANIM_NAMES = {
  idle: PLAYER_ANIM_LIBRARY.idle11,
  walk: PLAYER_ANIM_LIBRARY.walking,
  run: PLAYER_ANIM_LIBRARY.running,
  crouchWalk: PLAYER_ANIM_LIBRARY.crouchWalk,
  crouchIdle: PLAYER_ANIM_LIBRARY.crouchIdle,
  jump: null,
  chop: PLAYER_ANIM_LIBRARY.swordSlash,
  mine: PLAYER_ANIM_LIBRARY.hammerSwing,
  punch: PLAYER_ANIM_LIBRARY.boxingPunch,
  punchLeft: PLAYER_ANIM_LIBRARY.boxingPunchLeft,
  kick: PLAYER_ANIM_LIBRARY.kick,
  clubHeavy: PLAYER_ANIM_LIBRARY.attack,
  clubWide: PLAYER_ANIM_LIBRARY.swordSlash,
  clubRight: PLAYER_ANIM_LIBRARY.swordSlash,
  clubLeft: PLAYER_ANIM_LIBRARY.chargedSlash,
  clubCrush: PLAYER_ANIM_LIBRARY.attack,
  clubOpen: PLAYER_ANIM_LIBRARY.chargedSlash,
  clubSlant: PLAYER_ANIM_LIBRARY.doubleCombo,
  clubRise: PLAYER_ANIM_LIBRARY.doubleCombo,
  clubFinish: PLAYER_ANIM_LIBRARY.attack,
  saberWide: PLAYER_ANIM_LIBRARY.leftSlash,
  saberBack: PLAYER_ANIM_LIBRARY.leftSlash,
  saberDown: PLAYER_ANIM_LIBRARY.doubleCombo,
  saberSlant: PLAYER_ANIM_LIBRARY.doubleCombo,
  saberRise: PLAYER_ANIM_LIBRARY.doubleCombo,
  saberLunge: PLAYER_ANIM_LIBRARY.tripleCombo,
  saberRight: PLAYER_ANIM_LIBRARY.swordSlash,
  saberLeft: PLAYER_ANIM_LIBRARY.chargedSlash,
  saberSweep: PLAYER_ANIM_LIBRARY.leftSlash,
  saberWhirl: PLAYER_ANIM_LIBRARY.doubleCombo,
  axeChop: PLAYER_ANIM_LIBRARY.tripleCombo,
  axeHew: PLAYER_ANIM_LIBRARY.swordSlash,
  axeBack: PLAYER_ANIM_LIBRARY.chargedSlash,
  axeCleave: PLAYER_ANIM_LIBRARY.tripleCombo,
  axeRise: PLAYER_ANIM_LIBRARY.doubleCombo,
  axeSplit: PLAYER_ANIM_LIBRARY.attack,
  axeSide: PLAYER_ANIM_LIBRARY.tripleCombo,
  axeWide: PLAYER_ANIM_LIBRARY.swordSlash,
  clubBack: PLAYER_ANIM_LIBRARY.tripleCombo,
  spearStep: PLAYER_ANIM_LIBRARY.thrustSlash,
  noviceSwing: PLAYER_ANIM_LIBRARY.combatStance,
  thrust: PLAYER_ANIM_LIBRARY.thrustSlash,
  spearLow: PLAYER_ANIM_LIBRARY.thrustSlash,
  spearHigh: PLAYER_ANIM_LIBRARY.boxingPunch,
  spearDrive: PLAYER_ANIM_LIBRARY.thrustSlash,
  spearJab: PLAYER_ANIM_LIBRARY.boxingPunch,
  spearLunge: PLAYER_ANIM_LIBRARY.thrustSlash,
  roll: PLAYER_ANIM_LIBRARY.rollDodge,
  holdTool: PLAYER_ANIM_LIBRARY.idle11,
  ignite: PLAYER_ANIM_LIBRARY.fireLight,
  feed: PLAYER_ANIM_LIBRARY.fireFeed,
  pickup: PLAYER_ANIM_LIBRARY.collectObject,
  pickupRise: PLAYER_ANIM_LIBRARY.collectObject,
  drink: PLAYER_ANIM_LIBRARY.scoopWater,
  drinkRise: PLAYER_ANIM_LIBRARY.scoopWater,
  swig: PLAYER_ANIM_LIBRARY.bottleDrink,
  combatStance: PLAYER_ANIM_LIBRARY.combatStance,
  getUp: PLAYER_ANIM_LIBRARY.standUp1,
  flinch: PLAYER_ANIM_LIBRARY.hitReaction,
  flinchCrit: PLAYER_ANIM_LIBRARY.facePunch,
  dieFall: PLAYER_ANIM_LIBRARY.dyingBackwards,
  dieShot: PLAYER_ANIM_LIBRARY.shotInBack,
  sitDown: PLAYER_ANIM_LIBRARY.sitDown,
  sitIdle: PLAYER_ANIM_LIBRARY.sitIdle,
  sitUp: PLAYER_ANIM_LIBRARY.sitUp,
  bedDown: PLAYER_ANIM_LIBRARY.lieDown,
  bedUp: PLAYER_ANIM_LIBRARY.wakeFromBed,
  floorDown: PLAYER_ANIM_LIBRARY.lieOnFloor,
  floorUp: PLAYER_ANIM_LIBRARY.riseFromFloor,
  talkA: PLAYER_ANIM_LIBRARY.talkHandsOpen,
  talkB: PLAYER_ANIM_LIBRARY.talkRightHand,
  turnLeft: PLAYER_ANIM_LIBRARY.idleTurnLeft,
  turnRight: PLAYER_ANIM_LIBRARY.idleTurnRight,
  craftIn: PLAYER_ANIM_LIBRARY.outdoorCrafting,
  craftWork: PLAYER_ANIM_LIBRARY.outdoorCrafting,
  craftOut: PLAYER_ANIM_LIBRARY.outdoorCrafting,
  benchIn: PLAYER_ANIM_LIBRARY.workbench,
  benchWork: PLAYER_ANIM_LIBRARY.workbench,
  benchOut: PLAYER_ANIM_LIBRARY.workbench,
  cookWork: PLAYER_ANIM_LIBRARY.campfireKneel,
  readScroll: PLAYER_ANIM_LIBRARY.readMagicScroll,
  castSpell: PLAYER_ANIM_LIBRARY.mageSpellCast,
  summonSpell: PLAYER_ANIM_LIBRARY.mageSummon,
  throwSpell: PLAYER_ANIM_LIBRARY.mageThrow,
  lootDown: PLAYER_ANIM_LIBRARY.lootKneel,
  lootSearch: PLAYER_ANIM_LIBRARY.lootKneel,
  lootUp: PLAYER_ANIM_LIBRARY.lootKneel,
  climbLoop: PLAYER_ANIM_LIBRARY.ladderLoop,
  climbTop: PLAYER_ANIM_LIBRARY.ladderFinish,
  bowAim: PLAYER_ANIM_LIBRARY.archeryAim,
  bowShot: PLAYER_ANIM_LIBRARY.archeryShot,
  bowFlinch: PLAYER_ANIM_LIBRARY.archeryHit,
  bowWalk: PLAYER_ANIM_LIBRARY.archeryWalk,
  bowBack: PLAYER_ANIM_LIBRARY.archeryBack,
  bowDrawBack: PLAYER_ANIM_LIBRARY.archeryDrawBack,
  bowDrawBack2: PLAYER_ANIM_LIBRARY.archeryDrawBack2,
  fishIdle: PLAYER_ANIM_LIBRARY.fishingIdle,
  fishCast: PLAYER_ANIM_LIBRARY.fishingCast,
  fishBite: PLAYER_ANIM_LIBRARY.fishingBite,
  fishTug: PLAYER_ANIM_LIBRARY.fishingTug,
  fishReel: PLAYER_ANIM_LIBRARY.fishingReel,
  fishFight: PLAYER_ANIM_LIBRARY.fishingFight,
  fishCatch: PLAYER_ANIM_LIBRARY.fishingCatch,
};

export const PLAYER_ANIM_SPEEDS = {
  walk: 1.4,
  run: 0.94,
  crouchWalk: 1,
  chop: 1.35,
  mine: 1.2,
  thrust: 1,
  ignite: 1.3,
  feed: 1.2,
  pickup: 2.0,
  pickupRise: 2.0,
  drink: 1.2,
  drinkRise: 1.5,
  lootDown: 2.0,
  lootUp: 2.0,
  swig: 1.3,
  sitDown: 1.3,
  sitUp: 1.4,
  bedDown: 1.6,
  bedUp: 1.35,
  floorDown: 1.1,
  floorUp: 1.2,
  getUp: 1,
  flinch: 2.2,
  flinchCrit: 1.8,
  turnLeft: 2.5,
  turnRight: 2.5,
  bowShot: 1,
  bowFlinch: 2.2,
  castSpell: 1.25,
  summonSpell: 1.2,
  throwSpell: 1.2,
  climbLoop: 1.5,
  climbTop: 1.5,
};

const CLUB_LEFT_RANGE = { start: 0.86, end: 1.75 };

export const PLAYER_ANIM_RANGES = {
  punch: { start: 1.45, end: 2.35 },
  punchLeft: { start: 0.25, end: 0.75 },
  mine: { start: 0.62, end: 2.0 },
  kick: { start: 0.3, end: 1.2 },
  clubHeavy: { start: 0.35, end: 2.2 },
  clubWide: { start: 0, end: 1.2 },
  clubRight: { start: 0.14, end: 0.84 },
  clubLeft: CLUB_LEFT_RANGE,
  clubCrush: { start: 0.62, end: 2.2 },
  clubOpen: CLUB_LEFT_RANGE,
  clubSlant: { start: 0.02, end: 1.1 },
  clubRise: { start: 1.1, end: 1.6 },
  clubFinish: { start: 0.8, end: 2.2 },
  saberWide: { start: 0.42, end: 0.98 },
  saberBack: { start: 0.98, end: 1.62 },
  saberSlant: { start: 0.06, end: 0.74 },
  saberRise: { start: 1.04, end: 1.4 },
  saberLunge: { start: 1.2, end: 1.6 },
  saberRight: { start: 0.14, end: 0.8 },
  saberLeft: { start: 0.95, end: 1.5 },
  saberSweep: { start: 0.3, end: 0.98 },
  saberWhirl: { start: 0.34, end: 0.73 },
  axeChop: { start: 1.15, end: 1.58 },
  axeHew: { start: 0.14, end: 0.84 },
  axeBack: { start: 0.95, end: 1.5 },
  axeCleave: { start: 1.15, end: 1.62 },
  axeRise: { start: 1.04, end: 1.4 },
  axeSplit: { start: 0.5, end: 2.1 },
  axeSide: { start: 0.3, end: 0.95 },
  axeWide: { start: 0, end: 1.0 },
  saberDown: { start: 0.02, end: 0.77 },
  clubBack: { start: 0.36, end: 0.95 },
  spearStep: { start: 0.35, end: 1 },
  noviceSwing: { start: 0, end: 0.88 },
  thrust: { start: 0.0, end: 1.0 },
  spearLow: { start: 0.35, end: 1.05 },
  spearHigh: { start: 1.35, end: 2.15 },
  spearDrive: { start: 0.35, end: 0.93 },
  spearJab: { start: 1.35, end: 1.97 },
  spearLunge: { start: 0.35, end: 1 },
  roll: { start: 0.4, end: 1.8 },
  pickup: { start: 0, end: 1.2 },
  pickupRise: { start: 3.45, end: 4.6 },
  lootDown: { start: 0, end: 1.3 },
  lootSearch: { start: 1.3, end: 3.5 },
  lootUp: { start: 3.5, end: 5.4 },
  drink: { start: 0, end: 4.2 },
  drinkRise: { start: 4.2, end: 6.0 },
  swig: { start: 1.8, end: 5.8 },
  flinch: { start: 0, end: 0.8 },
  flinchCrit: { start: 0, end: 1.0 },
  sitDown: { start: 1.2, end: 4.2 },
  talkA: { start: 0, end: 2.9 },
  talkB: { start: 0, end: 2.9 },
  sitUp: { start: 1.2, end: 4.0 },
  bedDown: { start: 0.7, end: 6.5 },
  bedUp: { start: 1.2, end: 5.0 },
  floorDown: { start: 0.2, end: 3.6 },
  floorUp: { start: 1.2, end: 4.3 },
  craftIn: { start: 0, end: 0.8 },
  craftWork: { start: 0.8, end: 4.4 },
  craftOut: { start: 5.8, end: 6.97 },
  benchIn: { start: 0, end: 1.07 },
  benchWork: { start: 1.07, end: 4.93 },
  benchOut: { start: 5.0, end: 6.47 },
  cookWork: { start: 0.53, end: 2.07 },
  bowFlinch: { start: 0, end: 1.0 },
  castSpell: { start: 0.2, end: 1.8 },
  summonSpell: { start: 9.5, end: 11 },
  throwSpell: { start: 0.3, end: 1.4 },
  climbTop: { start: 0, end: 3.15 },
};

export const PLAYER_BED = {
  hammock: { away: 0.8, along: 0.15, top: 0.42 },
  high: { down: 'bedDown', up: 'bedUp', curl: 1, towardHead: 0.35 },
  low: { down: 'floorDown', up: 'floorUp', curl: 0 },
  curlFrom: 0.55,
  curl: { back: 0.2, head: 0.12, legs: 0.2 },
};
export const PLAYER_BED_MOTIONS = {
  bedDown: { away: 0.8, rest: -0.33, lying: 'end', side: 1, yaw: 0, turn: (75 * Math.PI) / 180, turnWindow: [3, 5.4], slideWindow: [2.2, 4.4], liftWindow: [2, 3.6] },
  bedUp: { away: 0.8, rest: -0.33, lying: 'start', side: -1, yaw: Math.PI / 2, turn: Math.PI / 2, turnWindow: [2.4, 3.9], slideWindow: [2.6, 4.4], liftWindow: [3.2, 4.5] },
  floorDown: { away: 1.31, rest: 0, lying: 'end', side: -1, yaw: 0, turn: 0, turnWindow: [0, 1], slideWindow: [1.6, 3], liftWindow: [1, 1.6] },
  floorUp: { away: 1.31, rest: 0.05, lying: 'start', side: -1, yaw: 0, turn: 0, turnWindow: [0, 1], slideWindow: [1.6, 2.8], liftWindow: [2.7, 3.4] },
};
export const PLAYER_CLIMB = { rise: 0.585, ahead: 0.155, topRise: 1.425, topAhead: 1.3, grip: 0.53, toes: 0.11, sole: 0.04 };
export const PLAYER_CLIMB_DOWN = {
  climbStepBack: { of: 'walk', pace: 0.5, from: 1, to: 0 },
  climbLower: { of: 'climbTop', pace: 0.09, from: 0.65, to: 0.6 },
  climbTopDown: { of: 'climbTop', pace: 0.42, from: 0.6, to: 0 },
};

export const PLAYER_CAST_PEAKS = { castSpell: 0.8, summonSpell: 10.25 };

const CLUB_LEFT_SWING = { share: 1, from: 0.02, full: 0.48, grab: 0.4, pitch: [35, -24], yaw: [125, -60], release: 0.63, limit: 3 };

export const PLAYER_ANIM_SWING_ALONG = {
  saberWide: { ownWrist: true, share: 0.8, from: 0.1, full: 0.24 },
  saberBack: { ownWrist: true, share: 0.8, from: 0.1, full: 0.24 },
  saberSlant: { dip: 0.72, ownWrist: true, share: 0.8, from: 0.44, full: 0.62 },
  saberRise: { dip: 0.65, ownWrist: true, share: 0.8, from: 0.04, full: 0.17 },
  saberLunge: { ownWrist: true, share: 0.8, from: 0.17, full: 0.34 },
  saberRight: { ownWrist: true, share: 0.8, from: 0.22, full: 0.42 },
  saberLeft: { ownWrist: true, share: 0.8, from: 0.06, full: 0.22 },
  saberSweep: { ownWrist: true, share: 0.8, from: 0.3, full: 0.46 },
  saberWhirl: { dip: 0.65, ownWrist: true, share: 0.8, from: 0.16, full: 0.32 },
  axeChop: { dip: 0.6, ownWrist: [0.05, 0.22], share: 0.8, from: 0.24, full: 0.38, release: 0.6 },
  axeHew: { ownWrist: true, share: 0.8, from: 0.22, full: 0.42 },
  axeBack: { ownWrist: true, share: 0.8, from: 0.06, full: 0.22 },
  axeCleave: { dip: 0.65, ownWrist: [0.05, 0.22], share: 0.8, from: 0.24, full: 0.38 },
  axeRise: { dip: 0.65, ownWrist: true, share: 0.8, from: 0.04, full: 0.17 },
  axeSplit: { dip: 0.25, ownWrist: true, share: 0, from: 0.56, full: 0.7 },
  axeSide: { ownWrist: true, share: 0.8, from: 0.26, full: 0.38 },
  axeWide: { ownWrist: true, share: 0.8, from: 0.4, full: 0.49 },
  saberDown: { dip: 0.3, ownWrist: true, share: 0.8, from: 0.52, full: 0.65 },
  clubBack: { share: 0.8, from: 0.2, full: 0.32 },
  spearStep: { limit: 4, path: [{ at: 0, pitch: 5, yaw: 0, share: 0 }, { at: 0.12, pitch: 4, yaw: 0, share: 1 }, { at: 0.48, pitch: -3, yaw: 0, share: 1 }, { at: 1.2, pitch: 10, yaw: 0, share: 1 }] },
  thrust: { share: 1, from: 0.7, full: 0.82 },
  spearLow: { limit: 4, path: [{ at: 0, pitch: 20, yaw: 0, share: 0 }, { at: 0.12, pitch: 6, yaw: 0, share: 1 }, { at: 0.48, pitch: -2, yaw: 0, share: 1 }, { at: 0.7, pitch: 4, yaw: 0, share: 1 }] },
  spearHigh: { limit: 4, path: [{ at: 0, pitch: 20, yaw: 0, share: 0 }, { at: 0.12, pitch: 4, yaw: 0, share: 1 }, { at: 0.53, pitch: -12, yaw: 0, share: 1 }, { at: 0.8, pitch: 2, yaw: 0, share: 1 }] },
  spearDrive: { limit: 4, path: [{ at: 0, pitch: 5, yaw: 0, share: 0 }, { at: 0.12, pitch: 3, yaw: 0, share: 1 }, { at: 0.48, pitch: -2, yaw: 0, share: 1 }, { at: 0.86, pitch: 5, yaw: 0, share: 1 }] },
  spearJab: { limit: 4, path: [{ at: 0, pitch: 4, yaw: 0, share: 1 }, { at: 0.53, pitch: -12, yaw: 0, share: 1 }, { at: 0.99, pitch: 3, yaw: 0, share: 1 }] },
  spearLunge: { limit: 4, path: [{ at: 0, pitch: 5, yaw: 0, share: 0 }, { at: 0.12, pitch: 4, yaw: 0, share: 1 }, { at: 0.48, pitch: -5, yaw: 0, share: 1 }, { at: 1.2, pitch: 10, yaw: 0, share: 1 }] },
  clubHeavy: { dip: 0, share: 1, from: 0.6, full: 0.85, grab: 0.2, pitch: [225, -27], limit: 4 },
  clubWide: { share: 0.8, from: 0.4, full: 0.49 },
  clubRight: { share: 0.8, from: 0.26, full: 0.35 },
  clubLeft: CLUB_LEFT_SWING,
  clubCrush: { dip: 0, share: 1, from: 0.33, full: 0.58, grab: 0.2, pitch: [225, -27], limit: 4 },
  clubOpen: { dip: 0.8, ...CLUB_LEFT_SWING, grab: 0.07 },
  clubSlant: { dip: 0.4, limit: 4, path: [
    { at: 0.06, pitch: 15, yaw: 0, share: 0 }, { at: 0.2, pitch: 75, yaw: 15, share: 1 }, { at: 0.42, pitch: 155, yaw: 25, share: 1 },
    { at: 0.53, pitch: 165, yaw: 25, share: 1 }, { at: 0.69, pitch: 5, yaw: 12, share: 1 }, { at: 0.78, pitch: -32, yaw: 40, share: 1 },
    { at: 0.92, pitch: -40, yaw: 60, share: 0 },
  ] },
  clubRise: { dip: 0.5, share: 1, from: 0.04, full: 0.34, grab: 0.25, pitch: [-60, 130], limit: 3 },
  clubFinish: { dip: 0, share: 1, from: 0.15, full: 0.4, grab: 0.2, pitch: [225, -27], limit: 4 },
};

export const PLAYER_ANIM_SNAP = { mine: { at: 0.6, speed: 2.6 } };
export const PLAYER_ANIM_BEATS = {
  punchLeft: { windup: { to: 0.02, seconds: 0.28 }, strike: { to: 0.15, seconds: 0.1 }, follow: { to: 0.22, seconds: 0.08 }, pause: 0.06, recover: 0.46 },
  punch: { windup: { to: 0.18, seconds: 0.28 }, strike: { to: 0.43, seconds: 0.1 }, follow: { to: 0.52, seconds: 0.08 }, pause: 0.06, recover: 0.46 },
  kick: { windup: { to: 0.17, seconds: 0.3 }, strike: { to: 0.4, seconds: 0.14 }, follow: { to: 0.48, seconds: 0.1 }, pause: 0.08, recover: 0.46 },
  clubHeavy: { windup: { to: 0.64, seconds: 0.38 }, strike: { to: 0.84, seconds: 0.11 }, pause: 0.1, recover: 0.42 },
  clubWide: { windup: { to: 0.38, seconds: 0.42 }, strike: { to: 0.58, seconds: 0.08 }, follow: { to: 0.7, seconds: 0.07 }, pause: 0.1, recover: 0.35 },
  clubRight: { windup: { to: 0.24, seconds: 0.4 }, strike: { to: 0.44, seconds: 0.09 }, follow: { to: 0.58, seconds: 0.2 }, pause: 0.08, recover: 0.31 },
  clubLeft: { windup: { to: 0.15, seconds: 0.38 }, strike: { to: 0.33, seconds: 0.09 }, follow: { to: 0.5, seconds: 0.2 }, pause: 0.08, recover: 0.33 },
  clubCrush: { windup: { to: 0.37, seconds: 0.38 }, strike: { to: 0.57, seconds: 0.11 }, pause: 0.12, recover: 0.45 },
  clubOpen: { windup: { to: 0.15, seconds: 0.36 }, strike: { to: 0.33, seconds: 0.08 }, follow: { to: 0.5, seconds: 0.18 }, pause: 0.07, recover: 0.38 },
  clubSlant: { windup: { to: 0.53, seconds: 0.34 }, strike: { to: 0.69, seconds: 0.08 }, follow: { to: 0.86, seconds: 0.18 }, pause: 0.07, recover: 0.4 },
  clubRise: { windup: { to: 0.055, seconds: 0.32 }, strike: { to: 0.093, seconds: 0.08 }, follow: { to: 0.25, seconds: 0.2 }, pause: 0.07, recover: 0.4 },
  saberWide: { windup: { to: 0.18, seconds: 0.32 }, strike: { to: 0.32, seconds: 0.08 }, follow: { to: 0.46, seconds: 0.12 }, pause: 0.06, recover: 0.33 },
  saberBack: { windup: { to: 0.14, seconds: 0.32 }, strike: { to: 0.28, seconds: 0.08 }, follow: { to: 0.44, seconds: 0.12 }, pause: 0.06, recover: 0.33 },
  saberSlant: { windup: { to: 0.44, seconds: 0.32 }, strike: { to: 0.6, seconds: 0.08 }, follow: { to: 0.66, seconds: 0.2 }, pause: 0.06, recover: 0.25 },
  saberRise: { windup: { to: 0.04, seconds: 0.28 }, strike: { to: 0.15, seconds: 0.08 }, follow: { to: 0.24, seconds: 0.2 }, pause: 0.06, recover: 0.29 },
  saberLunge: { windup: { to: 0.17, seconds: 0.34 }, strike: { to: 0.32, seconds: 0.09 }, follow: { to: 0.38, seconds: 0.12 }, pause: 0.12, recover: 0.3 },
  saberRight: { windup: { to: 0.24, seconds: 0.3 }, strike: { to: 0.44, seconds: 0.1 }, follow: { to: 0.56, seconds: 0.16 }, pause: 0.06, recover: 0.29 },
  saberLeft: { windup: { to: 0.06, seconds: 0.28 }, strike: { to: 0.2, seconds: 0.08 }, follow: { to: 0.36, seconds: 0.18 }, pause: 0.06, recover: 0.31 },
  saberSweep: { windup: { to: 0.3, seconds: 0.3 }, strike: { to: 0.44, seconds: 0.08 }, follow: { to: 0.58, seconds: 0.17 }, pause: 0.06, recover: 0.3 },
  saberWhirl: { windup: { to: 0.16, seconds: 0.34 }, strike: { to: 0.31, seconds: 0.1 }, follow: { to: 0.37, seconds: 0.12 }, pause: 0.12, recover: 0.29 },
  axeChop: { windup: { to: 0.22, seconds: 0.44 }, strike: { to: 0.37, seconds: 0.1 }, follow: { to: 0.43, seconds: 0.16 }, pause: 0.12, recover: 0.3 },
  axeHew: { windup: { to: 0.24, seconds: 0.36 }, strike: { to: 0.44, seconds: 0.1 }, follow: { to: 0.58, seconds: 0.2 }, pause: 0.08, recover: 0.34 },
  axeBack: { windup: { to: 0.06, seconds: 0.34 }, strike: { to: 0.2, seconds: 0.09 }, follow: { to: 0.36, seconds: 0.2 }, pause: 0.08, recover: 0.37 },
  axeCleave: { windup: { to: 0.22, seconds: 0.42 }, strike: { to: 0.37, seconds: 0.1 }, follow: { to: 0.44, seconds: 0.16 }, pause: 0.08, recover: 0.32 },
  axeRise: { windup: { to: 0.04, seconds: 0.34 }, strike: { to: 0.15, seconds: 0.09 }, follow: { to: 0.24, seconds: 0.22 }, pause: 0.08, recover: 0.35 },
  axeSplit: { windup: { to: 0.49, seconds: 0.42 }, strike: { to: 0.578, seconds: 0.1 }, follow: { to: 0.7, seconds: 0.1 }, pause: 0.14, recover: 0.38 },
  axeSide: { windup: { to: 0.3, seconds: 0.4 }, strike: { to: 0.4, seconds: 0.08 }, follow: { to: 0.52, seconds: 0.08 }, pause: 0.1, recover: 0.44 },
  axeWide: { windup: { to: 0.38, seconds: 0.44 }, strike: { to: 0.58, seconds: 0.09 }, follow: { to: 0.72, seconds: 0.09 }, pause: 0.1, recover: 0.38 },
  saberDown: { windup: { to: 0.5, seconds: 0.36 }, strike: { to: 0.64, seconds: 0.08 }, follow: { to: 0.71, seconds: 0.1 }, pause: 0.06, recover: 0.31 },
  clubBack: { windup: { to: 0.24, seconds: 0.4 }, strike: { to: 0.34, seconds: 0.08 }, follow: { to: 0.46, seconds: 0.08 }, pause: 0.1, recover: 0.44 },
  spearStep: { windup: { to: 0.27, seconds: 0.42 }, strike: { to: 0.5, seconds: 0.12 }, follow: { to: 0.6, seconds: 0.1 }, pause: 0.1, recover: 0.46 },
  spearLow: { windup: { to: 0.27, seconds: 0.38 }, strike: { to: 0.48, seconds: 0.12 }, pause: 0.08, recover: 0.28 },
  spearHigh: { windup: { to: 0.2, seconds: 0.38 }, strike: { to: 0.53, seconds: 0.11 }, pause: 0.08, recover: 0.3 },
  spearDrive: { windup: { to: 0.27, seconds: 0.35 }, strike: { to: 0.48, seconds: 0.1 }, follow: { to: 0.58, seconds: 0.1 }, pause: 0.07, recover: 0.55 },
  spearJab: { windup: { to: 0.2, seconds: 0.35 }, strike: { to: 0.53, seconds: 0.1 }, follow: { to: 0.62, seconds: 0.1 }, pause: 0.07, recover: 0.55 },
  spearLunge: { windup: { to: 0.27, seconds: 0.38 }, strike: { to: 0.5, seconds: 0.11 }, follow: { to: 0.65, seconds: 0.14 }, pause: 0.12, recover: 0.47 },
  clubFinish: { windup: { to: 0.19, seconds: 0.33 }, strike: { to: 0.39, seconds: 0.1 }, pause: 0.14, recover: 0.55 },
};

export const PLAYER_ANIM_ROOTLESS = ['punch', 'punchLeft', 'saberWide', 'saberBack', 'saberSlant', 'saberRise', 'saberLunge', 'saberRight', 'saberLeft', 'saberSweep', 'saberWhirl', 'axeChop', 'axeHew', 'axeBack', 'axeCleave', 'axeRise', 'axeSplit', 'axeSide', 'saberDown', 'clubBack', 'clubHeavy', 'clubLeft', 'clubCrush', 'clubOpen', 'clubSlant', 'clubRise', 'clubFinish', 'spearHigh', 'spearJab', 'roll', 'throwSpell'];
export const PLAYER_ANIM_ONE_HANDED = ['axeSplit', 'clubHeavy', 'clubCrush', 'clubFinish'];
export const PLAYER_ANIM_SEATED = ['sitIdle', 'sitUp'];
export const PLAYER_ANIM_ENDS_HOME = ['getUp'];

export const PLAYER_TURNS = ['turnLeft', 'turnRight'];
export const PLAYER_ANIM_STEPS = ['drinkRise'];

export const PLAYER_ANIM_PLANTED = {
  thrust: { hips: 0.5, legs: 0.5 },
  spearLow: { hips: 0.35, legs: 0 },
  spearDrive: { hips: 0.35, legs: 0 },
};
export const PLAYER_ANIM_RETURNS = { saberLunge: 0.18, saberWhirl: 0.16, axeChop: 0.2, spearDrive: 0.28, spearJab: 0.37, spearLunge: 0.55, spearStep: 0.5 };
export const PLAYER_ANIM_TRAVEL = { spearLunge: 0.6, spearStep: 0.4 };
export const PLAYER_ANIM_LEFT_HAND = { punchLeft: 'punch' };

export const PLAYER_ROLL_HEADING = 0.79;

export const PLAYER_DEATH_OVERLAY_SHARE = {
  dieFall: 0.8,
  dieShot: 0.6,
};

export const PLAYER_ANIM_FALLBACKS = {
  chop: ['chop', 'mine', 'punch', 'kick'],
  mine: ['mine', 'chop', 'punch', 'kick'],
  punch: ['punch', 'kick', 'chop'],
  punchLeft: ['punchLeft', 'punch', 'kick'],
  kick: ['kick', 'punch', 'chop'],
  clubHeavy: ['clubHeavy', 'mine', 'chop'],
  clubWide: ['clubWide', 'chop'],
  clubRight: ['clubRight', 'chop'],
  clubLeft: ['clubLeft', 'chop'],
  clubCrush: ['clubCrush', 'mine', 'chop'],
  clubOpen: ['clubOpen', 'chop'],
  clubSlant: ['clubSlant', 'chop'],
  clubRise: ['clubRise', 'chop'],
  clubFinish: ['clubFinish', 'mine', 'chop'],
  saberWide: ['saberWide', 'chop'],
  saberBack: ['saberBack', 'chop'],
  saberSlant: ['saberSlant', 'chop'],
  saberRise: ['saberRise', 'chop'],
  saberLunge: ['saberLunge', 'chop'],
  saberRight: ['saberRight', 'chop'],
  saberLeft: ['saberLeft', 'chop'],
  saberSweep: ['saberSweep', 'chop'],
  saberWhirl: ['saberWhirl', 'chop'],
  axeChop: ['axeChop', 'mine', 'chop'],
  axeHew: ['axeHew', 'chop'],
  axeBack: ['axeBack', 'chop'],
  axeCleave: ['axeCleave', 'chop'],
  axeRise: ['axeRise', 'chop'],
  axeSplit: ['axeSplit', 'chop'],
  axeSide: ['axeSide', 'chop'],
  axeWide: ['axeWide', 'chop'],
  saberDown: ['saberDown', 'chop'],
  clubBack: ['clubBack', 'chop'],
  spearStep: ['spearStep', 'thrust', 'chop'],
  thrust: ['thrust', 'chop'],
  spearLow: ['spearLow', 'thrust', 'chop'],
  spearHigh: ['spearHigh', 'thrust', 'chop'],
  spearDrive: ['spearDrive', 'thrust', 'chop'],
  spearJab: ['spearJab', 'thrust', 'chop'],
  spearLunge: ['spearLunge', 'thrust', 'chop'],
  holdTool: ['holdTool', 'idle'],
  ignite: ['ignite', 'pickup', 'punch', 'idle'],
  feed: ['feed', 'pickup', 'idle'],
  pickup: ['pickup', 'ignite', 'punch', 'idle'],
  getUp: ['getUp'],
  flinch: ['flinch', 'flinchCrit'],
  flinchCrit: ['flinchCrit', 'flinch'],
  dieFall: ['dieFall', 'dieShot'],
  dieShot: ['dieShot', 'dieFall'],
};

export const CREATURE_MODEL_URLS = Object.values(CREATURE_TYPES)
  .map((type) => (type ? type.model : null))
  .filter(Boolean);

export function toolModelUrl(tool) {
  return tool.file;
}

export function collectStartupUrls(heldTool = null) {
  const urls = new Set();
  const tool = heldTool ? TOOL_TYPES[heldTool] : null;
  if (tool && tool.model) urls.add(toolModelUrl(tool));
  for (const url of CREATURE_MODEL_URLS) urls.add(url);
  for (const url of FISH_MODEL_URLS) urls.add(url);
  urls.add(CRAB.model);
  urls.add(LIZARD.model);
  urls.add(PARROT.model);
  urls.add(BUTTERFLY.model);
  urls.add(GULL.model);
  urls.add(DRAGONFLY.model);
  urls.add(FROG.model);
  urls.add(BAT.model);
  for (const key of ROCK_MODELS) urls.add(rockModelUrl(key));
  urls.add(PLAYER_MODEL);
  for (const url of PLAYER_ANIMS) urls.add(url);
  for (const url of grassStartupUrls()) urls.add(url);
  return [...urls];
}
