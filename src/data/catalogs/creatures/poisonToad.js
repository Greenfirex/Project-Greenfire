// Kvakoun — rohatá jedovatá ropucha z džungle; všechna její data i rig na jednom místě.
// Skok, útok, bolest, klid a dřep jsou hotové animace z modelu; smrt je snímek ze skoku přitisknutý na břicho; tlamu (kost `jaw` z tools/bl_toad_jaw.py),
// zvedání hlavy, rozhlížení a kapku jedu, která mu před plivnutím roste u tlamy, přidává kód.
import { randomIn } from '../../../utils/rng.js';
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { ASSET_DIRS } from '../assetPaths.js';
import {
  SIDE_AXIS, UP_AXIS, FORWARD_AXIS,
  findBone, axisEntry, turnEntry, approach, worldScale, probeAxis, calibrateHinge, applyHinge,
} from '../../../utils/proceduralRig.js';
import { extractClips, restPose, blendPose } from '../../../utils/clipSampler.js';
import { spitMaterial } from '../../../effects/poisonSpit.js';

const MODEL = `${ASSET_DIRS.creatures}poison_toad/poison_toad.glb`;
const CLIPS = {
  stand: 'dog_idle',
  squat: 'dog_dog_squat',
  hop: 'leopard_skill_feipu',
  strike: 'leopard_skill_baoyin_start',
  pain: 'leopard_skill_tuntiannadi_end',
};
const BONES = {
  root: 'spine_01',
  neck: 'head_01',
  head: 'head_02',
  jaw: 'jaw',
  feet: ['frontLeg.L_04', 'frontLeg.R_04', 'rearFoot.L_01', 'rearFoot.R_01'],
};
const HOP = { from: 0, to: 0.57, blend: 0.12, length: 1 };
const TOUCH = { up: 0.06, down: 0.015, moving: 0.3 };
const SPLAT = { time: 0.4, copy: [['frontLeg.L_01', 'frontLeg.R_01'], ['frontLeg.L_02', 'frontLeg.R_02'], ['frontLeg.L_03', 'frontLeg.R_03'], ['frontLeg.L_04', 'frontLeg.R_04']], lift: [[0, 0.1], [0.28, 0.01], [0.38, 0.06], [0.5, 0.045]], neck: 0.25 };
const MELEE = { windup: 0.55, recover: 0.6 };
const SPIT = { windup: 1.1, recover: 0.7, cooldown: 3.5 };
const ATTACKS = {
  bite: { from: 0, strike: 0.36, to: 0.67 },
  shot: { from: 0, strike: 0.3, to: 0.67 },
};
const ATTACK_LAND = 0.5;
const ATTACK_SETTLE = 0.8;
const JAW = { bite: 0.44, spit: 0.44, aim: 0.21, alert: 0.12, hit: 0.3, dead: 0.25, follow: 16 };
const CHIN = new Vector3(0, -0.01, 0.19);
const MOUTH = new Vector3(0, 0.05, 0.23);
const GLOB = { size: 0.08, start: 0.25, grow: 0.6 };
const AIM = { neck: 0.25, snap: -0.15 };
const ALERT = { at: 0.08, share: 0.6, pulse: 5 };
const PAIN = { rise: 0.06, to: 0.83, fade: 0.3 };
const PROBE_ANGLE = 0.1;
const mirrored = new Quaternion();
const SPEED_FOLLOW = 8;
const LOCO_FOLLOW = 7;
const TURN_SWING = 0.6;
const TURN_CYCLE = 1.4;
const ATTACK_BLEND = 12;
const ALERT_BLEND = 6;
const DEAD_BLEND = 12;
const CLIP_FADE = 0.6;
const CHANNELS = ['neck', 'yaw', 'head', 'jaw'];
const SEARCH = { neck: 0.15, sway: 0.4, rate: 1.3, follow: 4 };
const IDLE_FOLLOW = 6;
const IDLE_RELEASE = 6;
const REST_SECONDS = [1.5, 3.5];
const IDLE_CHANCES = [
  { kind: 'squat', upTo: 0.2 },
  { kind: 'gulp', upTo: 0.5 },
  { kind: 'look', upTo: 0.8 },
];
const SQUAT = { from: 0, to: 6.3 };

function smoothStep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function track(keys, time) {
  if (!keys) return 0;
  if (time <= keys[0][0]) return keys[0][1];
  for (let index = 1; index < keys.length; index += 1) {
    const [end, value] = keys[index];
    if (time > end) continue;
    const [start, from] = keys[index - 1];
    return from + (value - from) * smoothStep((time - start) / (end - start));
  }
  return keys[keys.length - 1][1];
}

function restAction(seconds = randomIn(REST_SECONDS)) {
  return { kind: 'rest', time: 0, duration: seconds };
}

function keyedAction(kind, steps) {
  const keys = Object.fromEntries(CHANNELS.map((channel) => [channel, [[0, 0]]]));
  let time = 0;
  for (const [seconds, values] of steps) {
    time += seconds;
    for (const channel of CHANNELS) {
      const last = keys[channel][keys[channel].length - 1][1];
      keys[channel].push([time, Number.isFinite(values[channel]) ? values[channel] : last]);
    }
  }
  return { kind, time: 0, duration: time, keys };
}

function lookAction() {
  const side = Math.random() < 0.5 ? -1 : 1;
  return keyedAction('look', [
    [0.35, { yaw: 0.4 * side, neck: 0.08 }],
    [randomIn([0.5, 1.1]), {}],
    [0.45, { yaw: -0.35 * side, head: 0.06 }],
    [randomIn([0.4, 0.9]), {}],
    [0.4, { yaw: 0, neck: 0, head: 0 }],
  ]);
}

function gulpAction() {
  const steps = [[0.3, { neck: 0.1 }]];
  const gulps = Math.random() < 0.5 ? 1 : 2;
  for (let index = 0; index < gulps; index += 1) {
    steps.push([0.12, { jaw: 0.14 }], [0.1, { jaw: 0.14 }], [0.14, { jaw: 0 }], [randomIn([0.25, 0.5]), {}]);
  }
  steps.push([0.35, { neck: 0 }]);
  return keyedAction('gulp', steps);
}

function nextIdleAction(rig, last) {
  const roll = Math.random();
  const pick = IDLE_CHANCES.find((entry) => roll < entry.upTo);
  if (!pick || pick.kind === last) return restAction();
  if (pick.kind === 'look') return lookAction();
  if (pick.kind === 'gulp') return gulpAction();
  if (!rig.clips.squat) return restAction();
  return { kind: 'squat', time: 0, duration: SQUAT.to - SQUAT.from, clip: rig.clips.squat, from: SQUAT.from };
}

function downSign(mesh, bones) {
  const neck = findBone(bones, BONES.neck);
  const jaw = findBone(bones, BONES.jaw);
  const entry = neck ? axisEntry(neck, { pitch: SIDE_AXIS }) : null;
  const probe = entry && jaw ? probeAxis(mesh, neck, entry.keys.pitch, jaw, PROBE_ANGLE) : null;
  return probe && probe.y > 0 ? -1 : 1;
}

function nearJaw(mesh, jawBone, offset) {
  const jaw = jawBone && jawBone.getTransformNode ? jawBone.getTransformNode() : null;
  if (!jaw) return null;
  refreshChain(mesh);
  refreshChain(jaw);
  return jaw.getAbsolutePosition().add(Vector3.TransformNormal(offset, mesh.getWorldMatrix()));
}

function addGlob(mesh, headBone, jawBone) {
  const scene = mesh.getScene ? mesh.getScene() : null;
  const node = headBone && headBone.getTransformNode ? headBone.getTransformNode() : null;
  const target = nearJaw(mesh, jawBone, MOUTH);
  if (!scene || !node || !target) return null;
  refreshChain(node);
  const glob = CreateSphere('poison_toad_glob', { diameter: 1, segments: 8 }, scene);
  glob.position.copyFrom(Vector3.TransformCoordinates(target, Matrix.Invert(node.getWorldMatrix())));
  glob.parent = node;
  glob.isPickable = false;
  glob.receiveShadows = false;
  glob.metadata = { noOutline: true };
  glob.material = spitMaterial(scene);
  glob.setEnabled(false);
  return glob;
}

function build(mesh, skeleton, animationGroups) {
  if (!mesh || !skeleton || !Array.isArray(skeleton.bones)) return null;
  const bones = skeleton.bones;
  const clips = extractClips(animationGroups, CLIPS);
  const missing = Object.keys(CLIPS).filter((key) => !clips[key]);
  if (missing.length) console.warn(`[poison_toad] v modelu chybí animace: ${missing.map((key) => CLIPS[key]).join(', ')}`);
  const axes = { pitch: SIDE_AXIS, yaw: UP_AXIS, roll: FORWARD_AXIS };
  const find = (name) => findBone(bones, name);
  const entry = (name) => (find(name) ? axisEntry(find(name), axes) : null);
  const jawEntry = find(BONES.jaw) ? axisEntry(find(BONES.jaw), { open: SIDE_AXIS }) : null;
  const rig = {
    clips,
    down: downSign(mesh, bones),
    rootNode: find(BONES.root) ? find(BONES.root).getTransformNode() : null,
    neck: entry(BONES.neck),
    head: entry(BONES.head),
    jawEntry,
    feet: BONES.feet.map(find).filter(Boolean).map((bone) => bone.getTransformNode()).filter(Boolean),
    hopCycle: HOP.length * worldScale(mesh),
    time: Math.random() * 10,
    phase: 0,
    speed: 0,
    loco: 0,
    lastMode: null,
    attack: 'bite',
    attackTime: Infinity,
    attackWeight: 0,
    alertWeight: 0,
    alertTime: 0,
    deadWeight: 0,
    deadTime: 0,
    painTime: Infinity,
    search: 0,
    jaw: 0,
    airborne: false,
    landed: false,
    idleAction: restAction(Math.random() * REST_SECONDS[1]),
    idle: Object.fromEntries(CHANNELS.map((channel) => [channel, 0])),
  };
  const entries = [rig.neck, rig.head, rig.jawEntry].filter(Boolean);
  rig.entryOf = new Map(entries.map((item) => [item.node, item]));
  const nodes = bones.map((bone) => bone.getTransformNode()).filter(Boolean);
  rig.rest = restPose(nodes);
  rig.pose = restPose(nodes);
  for (const item of entries) item.base = rig.rest.get(item.node).rotation.clone();
  rig.mesh = mesh;
  rig.chains = rig.feet.map((foot) => {
    const chain = [];
    for (let node = foot; node; node = node.parent) chain.unshift(node);
    return chain;
  });
  for (const [node, rest] of rig.rest) {
    if (node.rotationQuaternion) node.rotationQuaternion.copyFrom(rest.rotation);
    node.position.copyFrom(rest.position);
  }
  rig.ground = lowestFoot(rig);
  const chin = nearJaw(mesh, find(BONES.jaw), CHIN);
  rig.jawHinge = jawEntry && chin ? calibrateHinge(mesh, jawEntry, Vector3.TransformCoordinates(chin, Matrix.Invert(mesh.getWorldMatrix()))) : null;
  rig.glob = addGlob(mesh, find(BONES.head), find(BONES.jaw));
  rig.splatCopy = SPLAT.copy
    .map(([from, to]) => [find(from), find(to)].map((bone) => (bone ? bone.getTransformNode() : null)))
    .filter(([from, to]) => rig.rest.has(from) && rig.rest.has(to));
  return rig;
}

function refreshChain(node) {
  const chain = [];
  for (let at = node; at; at = at.parent) chain.unshift(at);
  for (const at of chain) at.computeWorldMatrix(true);
}

function lowestFoot(rig) {
  refreshChain(rig.mesh);
  const inverse = Matrix.Invert(rig.mesh.getWorldMatrix());
  let lowest = Infinity;
  for (const chain of rig.chains) {
    for (const node of chain) node.computeWorldMatrix(true);
    const foot = Vector3.TransformCoordinates(chain[chain.length - 1].getAbsolutePosition(), inverse);
    lowest = Math.min(lowest, foot.y);
  }
  return lowest;
}

function keepFeetUp(rig, share) {
  if (!rig.rootNode || !rig.chains.length || !(share > 0.001)) return Infinity;
  const sink = rig.ground - lowestFoot(rig);
  if (sink > 0) rig.rootNode.position.y += sink * share;
  return -sink;
}

function watchLanding(rig, lift) {
  if (rig.loco > TOUCH.moving && lift > TOUCH.up) rig.airborne = true;
  else if (rig.airborne && lift < TOUCH.down) {
    rig.airborne = false;
    rig.landed = true;
  }
}

function updateIdle(rig, seconds, idleOk, leaving) {
  if (idleOk) {
    rig.idleAction.time += seconds;
    if (rig.idleAction.time >= rig.idleAction.duration) {
      rig.idleAction = leaving ? restAction() : nextIdleAction(rig, rig.idleAction.kind);
    }
  } else if (rig.idleAction.kind !== 'rest' || rig.idleAction.time > 0) {
    rig.idleAction = restAction();
  }
  const keys = idleOk && rig.idleAction.keys;
  for (const channel of CHANNELS) {
    const goal = keys ? track(keys[channel], rig.idleAction.time) : 0;
    rig.idle[channel] = approach(rig.idle[channel], goal, seconds, idleOk ? IDLE_FOLLOW : IDLE_RELEASE);
  }
}

function windupOf(attack) {
  return attack === 'shot' ? SPIT.windup : MELEE.windup;
}

function recoverOf(attack) {
  return attack === 'shot' ? SPIT.recover : MELEE.recover;
}

function attackClipTime(attack, time) {
  const span = ATTACKS[attack];
  if (time < 0) return span.from + Math.max(0, 1 + time / windupOf(attack)) * (span.strike - span.from);
  return Math.min(span.to, span.strike + (time / (recoverOf(attack) * ATTACK_LAND)) * (span.to - span.strike));
}

function attackSettle(attack, time) {
  return time > 0 ? 1 - smoothStep(time / (recoverOf(attack) * ATTACK_SETTLE)) : 1;
}

function jawKeys(attack) {
  const windup = windupOf(attack);
  if (attack === 'shot') return [[-windup, 0], [-windup * 0.6, JAW.aim], [-0.08, JAW.aim], [0, JAW.spit], [0.2, JAW.spit], [0.45, 0]];
  return [[-windup, 0], [-0.15, JAW.bite], [0.05, JAW.bite], [0.25, 0]];
}

function painCurve(time) {
  if (!(time < PAIN.to)) return 0;
  return smoothStep(time / PAIN.rise) * (1 - smoothStep((time - (PAIN.to - PAIN.fade)) / PAIN.fade));
}

function clipFade(action) {
  if (!action || !action.clip) return 0;
  const left = action.duration - action.time;
  return smoothStep(Math.min(action.time, left) / CLIP_FADE);
}

function applyPose(rig) {
  for (const [node, pose] of rig.pose) {
    const item = rig.entryOf.get(node);
    if (item) item.base.copyFrom(pose.rotation);
    else if (node.rotationQuaternion) node.rotationQuaternion.copyFrom(pose.rotation);
    node.position.copyFrom(pose.position);
  }
}

function pose(rig, dt, info) {
  if (!rig) return { bob: 0 };
  const mode = info && info.mode ? info.mode : 'idle';
  const moving = Boolean(info && info.moving);
  const turning = Boolean(info && info.turning);
  const seconds = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const dead = mode === 'dead';
  rig.time += seconds;

  const travelled = moving && Number.isFinite(info && info.moved) ? Math.max(0, info.moved) : 0;
  rig.speed = approach(rig.speed, seconds > 0 ? travelled / seconds : 0, seconds, SPEED_FOLLOW);
  const stepping = !dead && (moving || turning);
  const landing = !dead && !stepping && rig.phase > 0;
  rig.loco = approach(rig.loco, stepping ? (moving ? 1 : TURN_SWING) : landing ? rig.loco : 0, seconds, LOCO_FOLLOW);
  const hopSeconds = HOP.to - HOP.from;
  const advance = stepping
    ? (rig.speed * seconds) / Math.max(0.01, rig.hopCycle) + (!moving ? TURN_CYCLE * seconds : 0)
    : landing ? seconds / hopSeconds : 0;
  rig.phase += advance;
  if (rig.phase >= 1) rig.phase = stepping ? rig.phase % 1 : 0;

  if (mode !== rig.lastMode) {
    if (mode === 'windup') {
      rig.attack = info && info.attack === 'shot' ? 'shot' : 'bite';
      rig.attackTime = -windupOf(rig.attack);
    }
    if (mode === 'alert') rig.alertTime = 0;
    rig.lastMode = mode;
  }
  rig.attackTime += seconds;
  const attacking = !dead && (mode === 'windup' || mode === 'recover');
  rig.attackWeight = approach(rig.attackWeight, attacking ? 1 : 0, seconds, ATTACK_BLEND);
  rig.alertWeight = approach(rig.alertWeight, !dead && mode === 'alert' ? 1 : 0, seconds, ALERT_BLEND);
  rig.alertTime += seconds;
  rig.deadTime = dead ? rig.deadTime + seconds : 0;
  rig.deadWeight = approach(rig.deadWeight, dead ? 1 : 0, seconds, DEAD_BLEND);
  rig.search = approach(rig.search, !dead && mode === 'confused' ? 1 : 0, seconds, SEARCH.follow);
  if (info && info.hit && !dead) rig.painTime = 0;
  rig.painTime += seconds;

  const idleOk = !dead && !moving && !turning && (mode === 'idle' || mode === 'roam');
  updateIdle(rig, seconds, idleOk, Boolean(info && info.leaving));

  const spitting = attacking && rig.attack === 'shot';
  const charge = spitting && rig.attackTime < 0 ? smoothStep(1 + rig.attackTime / SPIT.windup) : 0;
  const jawGoal = Math.max(
    attacking ? track(jawKeys(rig.attack), rig.attackTime) : 0,
    JAW.alert * rig.alertWeight * (0.6 + 0.4 * Math.sin(rig.alertTime * ALERT.pulse)),
    JAW.hit * painCurve(rig.painTime),
    JAW.dead * rig.deadWeight,
    rig.idle.jaw,
  );
  rig.jaw = approach(rig.jaw, jawGoal, seconds, JAW.follow);
  if (rig.glob) {
    rig.glob.setEnabled(charge > 0.01);
    rig.glob.scaling.setAll(GLOB.size * (GLOB.start + (1 - GLOB.start) * smoothStep(charge / GLOB.grow)));
  }

  const applyBones = () => poseBones(rig, dead, idleOk, spitting, charge);
  if (info?.unseen) return { bob: 0, applyBones };
  applyBones();
  const sound = rig.landed ? 'hop' : null;
  rig.landed = false;
  return { bob: 0, sound };
}

function poseBones(rig, dead, idleOk, spitting, charge) {
  const { clips } = rig;
  const action = rig.idleAction.clip ? rig.idleAction : null;
  const actionWeight = idleOk ? clipFade(action) : 0;
  const attackWeight = rig.attackWeight * attackSettle(rig.attack, rig.attackTime);
  const hopTime = HOP.from + (rig.phase % 1) * (HOP.to - HOP.from);
  const wrap = smoothStep((rig.phase - (1 - HOP.blend)) / HOP.blend);
  const pain = dead ? 0 : painCurve(rig.painTime);
  const actionTime = action ? action.from + action.time : 0;
  const strikeTime = attackClipTime(rig.attack, rig.attackTime);
  const painTime = Math.min(PAIN.to, rig.painTime);
  const layer = (clip, time, weight, raise = 0) => ({ clip, time, weight, inPlace: true, raise });
  blendPose(rig.rest, rig.pose, [
    layer(clips.stand, clips.stand ? rig.time % clips.stand.duration : 0, 1),
    layer(action && action.clip, actionTime, actionWeight),
    layer(clips.strike, ALERT.at, rig.alertWeight * ALERT.share),
    layer(clips.hop, hopTime, rig.loco),
    layer(clips.hop, HOP.from, rig.loco * wrap),
    layer(clips.strike, strikeTime, attackWeight),
    layer(clips.pain, painTime, pain),
    layer(clips.hop, SPLAT.time, rig.deadWeight),
  ]);
  if (rig.deadWeight > 0.001) mirrorLegs(rig);
  applyPose(rig);
  watchLanding(rig, keepFeetUp(rig, 1 - rig.deadWeight));
  if (rig.rootNode && rig.deadWeight > 0.001) {
    const low = rig.rest.get(rig.rootNode).position.y + track(SPLAT.lift, rig.deadTime);
    rig.rootNode.position.y += (low - rig.rootNode.position.y) * rig.deadWeight;
  }

  const down = rig.down;
  const sway = Math.sin(rig.time * SEARCH.rate * Math.PI) * SEARCH.sway * rig.search;
  const aim = spitting ? (rig.attackTime < 0 ? AIM.neck * charge : AIM.snap * (1 - smoothStep(rig.attackTime / SPIT.recover))) : 0;
  turnEntry(rig.neck, {
    pitch: down * (rig.idle.neck + SEARCH.neck * rig.search + aim + SPLAT.neck * rig.deadWeight),
    yaw: rig.idle.yaw + sway,
  });
  turnEntry(rig.head, { pitch: down * rig.idle.head });
  if (rig.jawEntry) applyHinge(rig.jawEntry, rig.jawHinge, rig.jaw);
}

function mirrorLegs(rig) {
  for (const [from, to] of rig.splatCopy) {
    const source = rig.pose.get(from).rotation;
    mirrored.set(source.x, -source.y, -source.z, source.w);
    Quaternion.SlerpToRef(rig.pose.get(to).rotation, mirrored, rig.deadWeight, rig.pose.get(to).rotation);
  }
}

function muzzle(rig) {
  if (!rig || !rig.glob) return null;
  rig.glob.computeWorldMatrix(true);
  const at = rig.glob.getAbsolutePosition();
  return { x: at.x, y: at.y, z: at.z };
}

function summary(rig) {
  if (!rig) return 'bez kostry';
  const jaw = rig.jawHinge ? `čelist (${rig.jawHinge.mode}/${rig.jawHinge.sign > 0 ? '+' : '-'}, dolů o ${rig.jawHinge.drop.toFixed(3)})` : 'bez čelisti';
  return `${jaw}, chodidel ${rig.feet.length}, animací ${Object.keys(rig.clips).length}/${Object.keys(CLIPS).length}`;
}

function busy(rig) {
  return Boolean(rig && rig.idleAction && rig.idleAction.kind !== 'rest');
}

function meshes(rig) {
  return rig && rig.glob ? [rig.glob] : [];
}

export const poisonToadRig = { build, pose, busy, muzzle, meshes, summary };

export const POISON_TOAD = {
  label: 'Kvakoun',
  model: MODEL,
  rig: poisonToadRig,
  outlineSkip: ['mouth_inside'],
  sounds: {
    alert: 'toadAlert',
    charge: 'toadCharge',
    bite: 'turtleBite',
    shoot: 'toadShoot',
    shotHit: 'toadShotHit',
    shotLand: 'toadShotHit',
    hit: 'toadHit',
    idle: 'toadIdle',
    search: 'toadSearch',
    giveUp: 'toadGiveup',
    death: 'toadDeath',
    fall: 'toadBodyfall',
    hop: 'toadHop',
  },
  idleCallSeconds: [10, 22],
  deathRoll: 0,
  length: 0.9,
  yawOffset: Math.PI,
  walkSpeed: 1.5,
  chaseBoost: 1.4,
  turnRate: 5,
  aggroRange: 8,
  loseRange: 12,
  leashRadius: 14,
  chargeRange: 3,
  alertSeconds: [1.5, 2.2],
  damageType: 'piercing',
  resistances: { blunt: 20, slashing: -15, fire: 25, lightning: -50 },
  bestiary: {
    summary: 'Rohatá ropucha velká jako pes, s tyrkysovou kůží a jedovými žlázami za očima.',
    habitat: 'Vlhká džungle, okraje bažin a potoků.',
    notes: 'Drží si odstup a plive kapky jedu. Než plivne, zvedne hlavu a u tlamy mu naroste zelená kapka, takže se dá uhnout. Kdo se k ní dostane blízko, toho kousne. Gumová kůže snese tupé rány, sek jí ublíží víc. Mokrá kůže tlumí oheň, blesk jí ale projede celou.',
  },
  regenPerSecond: 1,
  biteRange: 0.9,
  biteArc: 80,
  biteLunge: 0.3,
  biteWindup: MELEE.windup,
  biteCooldown: 1.6,
  biteRecover: MELEE.recover,
  ranged: {
    range: 9,
    minRange: 1.5,
    keepAway: 1.8,
    holdShare: 1,
    windup: SPIT.windup,
    recover: SPIT.recover,
    cooldown: SPIT.cooldown,
    poison: { damage: 50, seconds: 8 },
    speed: 7,
    gravity: 9,
    aimHeight: 0.3,
    spread: 0.04,
    heightLimit: 3,
    damage: 30,
    damageType: 'blunt',
    projectile: 'spit',
    groundMark: true,
  },
  confusedSeconds: 2.5,
  roamRadius: 3,
  footprint: {
    kind: 'gnaw_rat',
    scale: 0.8,
  },
  respawnDays: 3,
  idleSeconds: [6, 14],
  defaultTier: 'adult',
  tiers: {
    young: {
      label: 'Mládě',
      scale: 0.65,
      tint: [1, 1, 0.92],
      health: 160,
      xp: 9,
      bite: 30,
      shot: 20,
      poisonDamage: 25,
      attack: 11,
      defense: 7,
      speed: 1.1,
      aggroRange: 6,
      loot: { toad_gland: { chance: 0.25 } },
    },
    adult: {
      label: 'Dospělý',
      scale: 1,
      tint: [1, 1, 1],
      health: 330,
      xp: 20,
      bite: 55,
      attack: 15,
      defense: 10,
      speed: 1,
      aggroRange: 8,
      loot: { toad_gland: { chance: 0.5 }, toad_horn: { chance: 0.15 } },
    },
    elder: {
      label: 'Starý kvakoun',
      scale: 1.25,
      tint: [0.9, 0.92, 0.86],
      health: 560,
      xp: 36,
      bite: 90,
      shot: 50,
      poisonDamage: 80,
      attack: 20,
      defense: 13,
      speed: 0.95,
      aggroRange: 9,
      loot: { toad_gland: { chance: 0.75 }, toad_horn: { chance: 0.3 } },
    },
  },
};
