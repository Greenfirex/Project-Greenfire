// Divoké prase — zavalitý kanec s kly; všechna jeho data i rig na jednom místě.
// Chůze, běh, bojový krok, varování s hrabáním, dva útoky, smrt, pastva, rytí a spánek jsou hotové animace z modelu;
// rozběh (`rush`, systém tvorů) zamíří hrabáním z varovné animace a běží se sklopenou hlavou;
// rozhlížení, hledání, vrtění ocasem a ucuknutí po ráně se k nim přidávají v kódu přes pojmenované kosti.
import { randomIn } from '../../../utils/rng.js';
import { Quaternion } from '@babylonjs/core/Maths/math.vector';
import { ASSET_DIRS } from '../assetPaths.js';
import {
  SIDE_AXIS, UP_AXIS, FORWARD_AXIS,
  findBone, axisEntry, partEntries, turnEntry, approach, worldScale, probeAxis,
} from '../../../utils/proceduralRig.js';
import { extractClips, restPose, blendPose } from '../../../utils/clipSampler.js';

const MODEL = `${ASSET_DIRS.creatures}wild_boar/wild_boar.glb`;
const CLIPS = {
  stand: 'dog_idle',
  walk: 'dog_walk',
  fight: 'cattle_Fwalk',
  run: 'dog_run',
  alert: 'horse_Idle1',
  graze: 'cattle_idle02',
  root: 'dog_chigouliang',
  ram: 'leopard_skill_baoyin_start',
  toss: 'leopard_skill_tuntiannadi_end',
  dead: 'leopard_dead',
  sleep: 'cat_shuijiao',
};
const BONES = {
  root: 'spine_01',
  spine: [{ bone: 'spine_02', share: 0.4 }, { bone: 'spine_03', share: 0.35 }, { bone: 'spine_04', share: 0.25 }],
  neck: 'head_01',
  head: 'head_02',
  snout: 'head_07',
  tail: [{ bone: 'tail_01', share: 0.6 }, { bone: 'tail_02', share: 0.8 }, { bone: 'tail_03', share: 1 }, { bone: 'tail_04', share: 1 }],
  feet: ['frontLeg.L_05', 'frontLeg.R_05', 'rearFoot.L_01', 'rearFoot.R_01'],
};
const ATTACKS = [
  { clip: 'ram', from: 0, strike: 0.55, to: 0.67, lift: [[0, 0.04], [0.15, 0.008], [0.3, 0.052], [0.47, 0.05], [0.6, 0.087], [0.67, 0.07]] },
  { clip: 'toss', from: 0, strike: 0.42, to: 0.83, lift: [[0, 0.045]] },
];
const ATTACK_WINDUPS = [0.6, 0.5];
const ATTACK_RECOVERS = [0.6, 0.55];
const ATTACK_LAND = 0.4;
const ATTACK_SETTLE = 0.8;
const IDLE_CLIPS = {
  graze: { from: 0, to: 4.1 },
  root: { from: 1, to: 3.5 },
};
const RAISE = { walk: -0.012, fight: 0.012, alert: 0.015 };
const DEAD_LIFT = [[0, 0], [0.3, 0.06], [0.9, 0.07], [1.15, 0.02], [1.5, -0.073]];
const PROBE_ANGLE = 0.1;
const WALK_CYCLE = 0.704;
const FIGHT_CYCLE = 0.552;
const RUN_CYCLE = 2.1;
const RUN_FROM = 1.5;
const RUN_TO = 2.3;
const SPEED_FOLLOW = 8;
const LOCO_FOLLOW = 7;
const RUN_FOLLOW = 4;
const FIGHT_FOLLOW = 5;
const TURN_CYCLE = 1.4;
const TURN_SWING = 0.6;
const ATTACK_BLEND = 12;
const ALERT_BLEND = 6;
const DEAD_BLEND = 12;
const CLIP_FADE = 0.5;
const FALL_AT = 1.1;
const PAW = { scrapes: [0.55, 1.4, 2.18], rushFrom: 0.15, weight: 0.5 };
const SLEEP = { lie: 1.8, rise: 0.8, lift: [[0, 0.27], [0.3, 0.24], [0.45, 0.14], [0.64, 0.02], [0.8, -0.03], [1, 0]] };
const SNORE = { first: 1, gap: [3, 4.5] };
const DOZE_AFTER = 0.6;
const RUSH_HEAD = { neck: 0.3, follow: 6 };
const CHANNELS = ['neck', 'yaw', 'head'];
const SEARCH = { neck: 0.15, sway: 0.4, rate: 1.3, follow: 4 };
const IDLE_FOLLOW = 6;
const IDLE_RELEASE = 6;
const REST_SECONDS = [1.5, 3.5];
const IDLE_CHANCES = [
  { kind: 'root', upTo: 0.25 },
  { kind: 'graze', upTo: 0.5 },
  { kind: 'look', upTo: 0.75 },
];
const NO_REPEAT = new Set(['root', 'graze']);
const HIT_RISE = 0.04;
const HIT_SECONDS = 0.4;
const HIT = { neck: -0.35, head: -0.2, spine: -0.12, yaw: 0.35, twist: 0.18, roll: 0.1, tail: 0.5 };
const TAIL = { idleSpeed: 2.2, idleSway: 0.12, walkSway: 0.25, lag: 0.5, lift: 0.5, clipShare: 0.25 };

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

function hitCurve(time) {
  if (!(time < HIT_RISE + HIT_SECONDS)) return 0;
  if (time < HIT_RISE) return smoothStep(time / HIT_RISE);
  const u = (time - HIT_RISE) / HIT_SECONDS;
  return (1 - u) * (1 - u) * Math.cos(u * Math.PI * 1.5);
}

function restAction(seconds = randomIn(REST_SECONDS)) {
  return { kind: 'rest', time: 0, duration: seconds };
}

function lookAction() {
  const keys = Object.fromEntries(CHANNELS.map((channel) => [channel, [[0, 0]]]));
  let time = 0;
  const put = (seconds, values) => {
    time += seconds;
    for (const channel of CHANNELS) {
      const last = keys[channel][keys[channel].length - 1][1];
      keys[channel].push([time, Number.isFinite(values[channel]) ? values[channel] : last]);
    }
  };
  const side = Math.random() < 0.5 ? -1 : 1;
  put(0.4, { yaw: 0.45 * side, neck: -0.1 });
  put(randomIn([0.5, 1]), {});
  put(0.5, { yaw: -0.4 * side, head: 0.1 });
  put(randomIn([0.4, 0.8]), {});
  put(0.4, { yaw: 0, neck: 0, head: 0 });
  return { kind: 'look', time: 0, duration: time, keys };
}

function clipAction(rig, kind) {
  const clip = rig.clips[kind];
  const span = IDLE_CLIPS[kind];
  if (!clip || !span) return restAction();
  return { kind, time: 0, duration: span.to - span.from, clip, from: span.from };
}

function nextIdleAction(rig, last) {
  const roll = Math.random();
  const pick = IDLE_CHANCES.find((entry) => roll < entry.upTo);
  if (!pick || (pick.kind === last && NO_REPEAT.has(last))) return restAction();
  return pick.kind === 'look' ? lookAction() : clipAction(rig, pick.kind);
}

function downSign(mesh, bones) {
  const neck = findBone(bones, BONES.neck);
  const snout = findBone(bones, BONES.snout);
  const entry = neck ? axisEntry(neck, { pitch: SIDE_AXIS }) : null;
  const probe = entry && snout ? probeAxis(mesh, neck, entry.keys.pitch, snout, PROBE_ANGLE) : null;
  return probe && probe.y > 0 ? -1 : 1;
}

function build(mesh, skeleton, animationGroups) {
  if (!mesh || !skeleton || !Array.isArray(skeleton.bones)) return null;
  const bones = skeleton.bones;
  const scale = worldScale(mesh);
  const clips = extractClips(animationGroups, CLIPS);
  const missing = Object.keys(CLIPS).filter((key) => !clips[key]);
  if (missing.length) console.warn(`[wild_boar] v modelu chybí animace: ${missing.map((key) => CLIPS[key]).join(', ')}`);
  const axes = { pitch: SIDE_AXIS, yaw: UP_AXIS, roll: FORWARD_AXIS };
  const find = (name) => findBone(bones, name);
  const rig = {
    clips,
    down: downSign(mesh, bones),
    root: find(BONES.root) ? axisEntry(find(BONES.root), axes) : null,
    spine: partEntries(bones, BONES.spine, axes),
    neck: find(BONES.neck) ? axisEntry(find(BONES.neck), axes) : null,
    head: find(BONES.head) ? axisEntry(find(BONES.head), axes) : null,
    tail: partEntries(bones, BONES.tail, { sway: UP_AXIS, lift: SIDE_AXIS }),
    feet: BONES.feet.map(find).filter(Boolean).map((bone) => bone.getTransformNode()).filter(Boolean),
    walkCycle: WALK_CYCLE * scale,
    fightCycle: FIGHT_CYCLE * scale,
    runCycle: RUN_CYCLE * scale,
    time: Math.random() * 10,
    phase: Math.random(),
    speed: 0,
    loco: 0,
    run: 0,
    fight: 0,
    lastMode: null,
    attack: ATTACKS[0],
    attackIndex: 0,
    attackTime: Infinity,
    attackWeight: 0,
    alertWeight: 0,
    alertTime: 0,
    deadWeight: 0,
    deadTime: 0,
    fell: false,
    sleepTime: 0,
    wakeTime: 0,
    wakeFrom: 0,
    snoreIn: SNORE.first,
    charge: 0,
    search: 0,
    hitAge: Infinity,
    hitSide: 1,
    idleAction: restAction(Math.random() * REST_SECONDS[1]),
    idle: Object.fromEntries(CHANNELS.map((channel) => [channel, 0])),
  };
  const entries = [rig.root, ...rig.spine, rig.neck, rig.head, ...rig.tail].filter(Boolean);
  rig.entryOf = new Map(entries.map((entry) => [entry.node, entry]));
  const nodes = bones.map((bone) => bone.getTransformNode()).filter(Boolean);
  rig.rest = restPose(nodes);
  rig.pose = restPose(nodes);
  for (const entry of entries) entry.base = rig.rest.get(entry.node).rotation.clone();
  return rig;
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

function pawScraped(rig, seconds) {
  const clip = rig.clips.alert;
  if (!clip || rig.alertWeight < PAW.weight || !(seconds > 0)) return false;
  const from = rig.alertTime % clip.duration;
  const to = from + seconds;
  return PAW.scrapes.some((at) => (at > from && at <= to) || (at + clip.duration > from && at + clip.duration <= to));
}

function sleepWeight(rig, asleep) {
  if (asleep) return smoothStep(rig.sleepTime / SLEEP.lie);
  return rig.wakeFrom * (1 - smoothStep(rig.wakeTime / SLEEP.rise));
}

function attackClipTime(attack, windup, recover, time) {
  if (time < 0) return attack.from + Math.max(0, 1 + time / windup) * (attack.strike - attack.from);
  return Math.min(attack.to, attack.strike + (time / (recover * ATTACK_LAND)) * (attack.to - attack.strike));
}

function attackSettle(recover, time) {
  return time > 0 ? 1 - smoothStep(time / (recover * ATTACK_SETTLE)) : 1;
}

function clipFade(action) {
  if (!action || !action.clip) return 0;
  const left = action.duration - action.time;
  return smoothStep(Math.min(action.time, left) / CLIP_FADE);
}

function applyPose(rig) {
  for (const [node, pose] of rig.pose) {
    const entry = rig.entryOf.get(node);
    if (entry) entry.base.copyFrom(pose.rotation);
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
  rig.loco = approach(rig.loco, stepping ? (moving ? 1 : TURN_SWING) : 0, seconds, LOCO_FOLLOW);
  rig.run = approach(rig.run, smoothStep((rig.speed - RUN_FROM) / (RUN_TO - RUN_FROM)), seconds, RUN_FOLLOW);
  const fighting = !dead && mode === 'chase' && Boolean(info && info.engaged);
  rig.fight = approach(rig.fight, fighting ? 1 : 0, seconds, FIGHT_FOLLOW);
  const stepCycle = rig.walkCycle + (rig.fightCycle - rig.walkCycle) * rig.fight;
  const cycle = stepCycle + (rig.runCycle - stepCycle) * rig.run;
  const turnStep = !moving && stepping ? TURN_CYCLE * seconds : 0;
  rig.phase = (rig.phase + (rig.speed * seconds) / Math.max(0.01, cycle) + turnStep) % 1;

  if (mode !== rig.lastMode) {
    if (mode === 'windup') {
      const index = Number.isInteger(info && info.attackIndex) ? info.attackIndex : 0;
      rig.attackIndex = ATTACKS[index] ? index : 0;
      rig.attack = ATTACKS[rig.attackIndex];
      rig.attackTime = -ATTACK_WINDUPS[rig.attackIndex];
    }
    if (rig.lastMode === 'sleep') {
      rig.wakeFrom = smoothStep(rig.sleepTime / SLEEP.lie);
      rig.wakeTime = 0;
    }
    if (mode === 'alert') rig.alertTime = 0;
    if (mode === 'rushWindup') rig.alertTime = PAW.rushFrom;
    if (mode === 'recover' && rig.lastMode === 'rush') {
      rig.attackIndex = 0;
      rig.attack = ATTACKS[0];
      rig.attackTime = 0;
    }
    rig.lastMode = mode;
  }
  rig.attackTime += seconds;
  rig.wakeTime += seconds;
  const asleep = mode === 'sleep';
  rig.sleepTime = asleep ? rig.sleepTime + seconds : 0;
  const attacking = !dead && (mode === 'windup' || mode === 'recover');
  rig.attackWeight = approach(rig.attackWeight, attacking ? 1 : 0, seconds, ATTACK_BLEND);
  const attackWeight = rig.attackWeight * attackSettle(ATTACK_RECOVERS[rig.attackIndex], rig.attackTime);
  const pawing = !dead && (mode === 'alert' || mode === 'rushWindup');
  rig.alertWeight = approach(rig.alertWeight, pawing ? 1 : 0, seconds, ALERT_BLEND);
  const scraped = pawScraped(rig, seconds);
  rig.alertTime += seconds;
  rig.charge = approach(rig.charge, !dead && mode === 'rush' ? 1 : 0, seconds, RUSH_HEAD.follow);
  rig.deadTime = dead ? rig.deadTime + seconds : 0;
  rig.deadWeight = approach(rig.deadWeight, dead ? 1 : 0, seconds, DEAD_BLEND);
  rig.search = approach(rig.search, !dead && mode === 'confused' ? 1 : 0, seconds, SEARCH.follow);

  if (info && info.hit && !dead) {
    rig.hitAge = 0;
    rig.hitSide = Math.random() < 0.5 ? -1 : 1;
  }
  rig.hitAge += seconds;

  const idleOk = !dead && !moving && !turning && (mode === 'idle' || mode === 'roam');
  updateIdle(rig, seconds, idleOk, Boolean(info && info.leaving));

  let sound = scraped ? 'paw' : null;
  if (asleep && rig.sleepTime > SLEEP.lie) {
    rig.snoreIn -= seconds;
    if (rig.snoreIn <= 0) {
      rig.snoreIn = randomIn(SNORE.gap);
      sound = 'snore';
    }
  } else rig.snoreIn = SNORE.first;
  if (!dead) rig.fell = false;
  else if (!rig.fell && rig.deadTime >= FALL_AT) {
    rig.fell = true;
    sound = 'fall';
  }
  const applyBones = () => poseBones(rig, dead, attackWeight, idleOk, sleepWeight(rig, asleep));
  if (info?.unseen) return { bob: 0, applyBones, sound };
  applyBones();
  return { bob: 0, sound };
}

function poseBones(rig, dead, attackWeight, idleOk, sleep) {
  const { clips } = rig;
  const action = rig.idleAction.clip ? rig.idleAction : null;
  const actionWeight = idleOk ? clipFade(action) : 0;
  const attack = rig.attack;
  const attackClip = clips[attack.clip];
  const attackTime = attackClipTime(attack, ATTACK_WINDUPS[rig.attackIndex], ATTACK_RECOVERS[rig.attackIndex], rig.attackTime);
  const deadTime = clips.dead ? Math.min(clips.dead.duration, rig.deadTime) : 0;
  const loop = (clip, time) => (clip ? time % clip.duration : 0);
  const cycleTime = (clip) => (clip ? rig.phase * clip.duration : 0);
  blendPose(rig.rest, rig.pose, [
    { clip: clips.stand, time: loop(clips.stand, rig.time), weight: 1, inPlace: true },
    { clip: action && action.clip, time: action ? action.from + action.time : 0, weight: actionWeight, inPlace: true },
    { clip: clips.walk, time: cycleTime(clips.walk), weight: rig.loco, inPlace: true, raise: RAISE.walk },
    { clip: clips.fight, time: cycleTime(clips.fight), weight: rig.loco * rig.fight, inPlace: true, raise: RAISE.fight },
    { clip: clips.run, time: cycleTime(clips.run), weight: rig.loco * rig.run, inPlace: true },
    { clip: clips.alert, time: loop(clips.alert, rig.alertTime), weight: rig.alertWeight, inPlace: true, raise: RAISE.alert },
    { clip: clips.sleep, time: 0, weight: sleep, inPlace: true, raise: track(SLEEP.lift, sleep) },
    {
      clip: attackClip,
      time: attackTime,
      weight: attackWeight,
      inPlace: true,
      raise: track(attack.lift, attackTime),
    },
    { clip: clips.dead, time: deadTime, weight: rig.deadWeight, inPlace: true, raise: track(DEAD_LIFT, deadTime) },
  ]);
  for (const entry of rig.tail) {
    const posed = rig.pose.get(entry.node).rotation;
    Quaternion.SlerpToRef(rig.rest.get(entry.node).rotation, posed, TAIL.clipShare, posed);
  }
  applyPose(rig);

  const hit = dead ? 0 : hitCurve(rig.hitAge);
  const down = rig.down;
  const sway = Math.sin(rig.time * SEARCH.rate * Math.PI) * SEARCH.sway * rig.search;
  turnEntry(rig.root, { yaw: -HIT.twist * hit * rig.hitSide, roll: HIT.roll * hit * rig.hitSide });
  for (const entry of rig.spine) turnEntry(entry, { pitch: down * HIT.spine * hit * entry.share });
  turnEntry(rig.neck, {
    pitch: down * (rig.idle.neck + SEARCH.neck * rig.search + RUSH_HEAD.neck * rig.charge + HIT.neck * hit),
    yaw: rig.idle.yaw + sway + HIT.yaw * hit * rig.hitSide,
  });
  turnEntry(rig.head, { pitch: down * (rig.idle.head + HIT.head * hit) });

  const busy = Math.min(1, rig.loco + attackWeight + rig.deadWeight + sleep);
  rig.tail.forEach((entry, index) => {
    const swish = Math.sin(rig.time * TAIL.idleSpeed - index * TAIL.lag) * TAIL.idleSway * (1 - busy)
      + Math.sin(rig.phase * Math.PI * 4 - index * TAIL.lag) * TAIL.walkSway * rig.loco;
    turnEntry(entry, { sway: swish * entry.share, lift: -down * (TAIL.lift * (rig.alertWeight + attackWeight) + HIT.tail * hit) * entry.share });
  });
}

function summary(rig) {
  if (!rig) return 'bez kostry';
  return `páteř ${rig.spine.length}, ocas ${rig.tail.length}, chodidel ${rig.feet.length}, animací ${Object.keys(rig.clips).length}/${Object.keys(CLIPS).length}`;
}

function dozing(rig) {
  return Boolean(rig) && rig.sleepTime > SLEEP.lie + DOZE_AFTER;
}

function busy(rig) {
  return Boolean(rig && rig.idleAction && rig.idleAction.kind !== 'rest');
}

export const wildBoarRig = { build, pose, busy, dozing, summary };

export const WILD_BOAR = {
  label: 'Divoké prase',
  model: MODEL,
  rig: wildBoarRig,
  sounds: {
    alert: 'boarAlert',
    charge: 'boarCharge',
    bite: 'boarBite',
    hit: 'boarHit',
    death: 'boarDeath',
    idle: 'boarIdle',
    search: 'boarSearch',
    giveUp: 'boarGiveup',
    fall: 'boarBodyfall',
    paw: 'boarPaw',
    rush: 'boarRush',
    ram: 'boarRam',
    snore: 'boarSnore',
    wake: 'boarWake',
  },
  idleCallSeconds: [8, 18],
  sleeps: { from: 0.875, to: 0.23, wakeRange: 3, wakeSeconds: 2, spread: 0.04 },
  length: 1.4,
  yawOffset: Math.PI,
  walkSpeed: 1.1,
  chaseBoost: 2.4,
  stalk: { range: 3, speed: 0.6 },
  turnRate: 4,
  aggroRange: 7,
  chargeRange: 2.5,
  alertSeconds: [3.5, 4.5],
  damageType: 'piercing',
  resistances: { slashing: 15, piercing: -15, ice: 25, fire: -25 },
  bestiary: {
    summary: 'Zavalitý kanec s hřbetem porostlým tuhými štětinami a kly, které rozpárají i silnou kůži.',
    habitat: 'Lesy a zarostlé okraje bažin, kde rozrývá zem a hledá kořínky.',
    notes: 'Než zaútočí, hrabe nohou a chrochtá; kdo hned ustoupí, toho většinou nechá být. Rány od klů starého kance krvácejí. Silná kůže odolá sekům, hrot projde snáz. Tuk ho chrání před mrazem, štětiny ale chytnou hned.',
  },
  regenPerSecond: 2,
  biteRange: 1.2,
  biteArc: 80,
  biteWindup: ATTACK_WINDUPS[0],
  biteCooldown: 1.4,
  biteRecover: ATTACK_RECOVERS[0],
  meleeAttacks: [
    { windup: ATTACK_WINDUPS[0], recover: ATTACK_RECOVERS[0], lunge: 0.4, arc: 70 },
    { windup: ATTACK_WINDUPS[1], recover: ATTACK_RECOVERS[1], lunge: 0.15, arc: 110, damage: 0.8 },
  ],
  rush: {
    minRange: 4,
    range: 11,
    windup: 1.3,
    aimLock: 0.35,
    speed: 8,
    overshoot: 2.5,
    width: 1.2,
    brake: 0.6,
    stun: 0.8,
    recover: 0.7,
    cooldown: [5, 8],
    damage: 1.4,
  },
  confusedSeconds: 3,
  roamRadius: 4,
  deathRoll: 0,
  footprint: {
    kind: 'hoof',
    scale: 1,
  },
  respawnDays: 3,
  idleSeconds: [6, 14],
  defaultTier: 'adult',
  tiers: {
    young: {
      label: 'Sele',
      scale: 0.65,
      tint: [1, 0.95, 0.88],
      health: 215,
      xp: 12,
      bite: 55,
      attack: 13,
      defense: 9,
      speed: 1.1,
      aggroRange: 5,
      loot: { meat: 1, leather: { chance: 0.35 } },
    },
    adult: {
      label: 'Dospělé',
      scale: 1,
      tint: [1, 1, 1],
      health: 450,
      xp: 26,
      bite: 105,
      attack: 18,
      defense: 13,
      speed: 1,
      aggroRange: 7,
      loot: { meat: { count: [1, 2] }, boar_tusk: { chance: 0.5 }, leather: { chance: 0.75 } },
    },
    elder: {
      label: 'Starý kanec',
      scale: 1.2,
      tint: [0.88, 0.86, 0.84],
      health: 800,
      xp: 48,
      bite: 170,
      bleed: { chance: 0.25, share: 0.05, seconds: 8 },
      attack: 23,
      defense: 16,
      speed: 0.95,
      aggroRange: 7.5,
      loot: { meat: { count: [2, 3] }, boar_tusk: { count: [1, 2], chance: 0.8 }, leather: { count: [1, 2] } },
    },
  },
};
