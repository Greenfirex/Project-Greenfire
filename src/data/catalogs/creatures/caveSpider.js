// Jeskynní pavouk — osminohý lovec z tmavých jeskyní; všechna jeho data, pohyby těla a nálady na jednom místě.
// Model má jen kostru bez animací. Nohy přešlapují samy (spiderLegs.js), tělo se za nimi pruží; dvě podoby smrti jsou ve spiderDeath.js.
// Útoky má dva: kousnutí kusadly (otráví) a bodnutí oběma předními nohama shora.
import { randomIn } from '../../../utils/rng.js';
import { findBone, nodeOf, worldScale } from '../../../utils/proceduralRig.js';
import { ASSET_DIRS } from '../assetPaths.js';
import {
  around, clamp, createGait, inverse, measureLeg, mix, multiply, quat, rotate, smooth, solveLeg, stepGait, vec, write,
} from './spiderLegs.js';
import { DEATHS, DEATH_SECONDS, deathPose } from './spiderDeath.js';

const MODEL = `${ASSET_DIRS.creatures}cave_spider/cave_spider.glb`;
const X = vec(1, 0, 0);
const Y = vec(0, 1, 0);
const Z = vec(0, 0, 1);

const LEG_ROWS = [
  { left: [45, 44, 43, 42, 41, 40], right: [51, 50, 49, 48, 47, 46], on: 'chest', high: 1.25 },
  { left: [21, 20, 19, 18, 17, 16], right: [27, 26, 25, 24, 23, 22], on: 'core', high: 1 },
  { left: [9, 8, 7, 6, 5, 4], right: [15, 14, 13, 12, 11, 10], on: 'core', high: 1 },
  { left: [33, 32, 31, 30, 29, 28], right: [39, 38, 37, 36, 35, 34], on: 'core', high: 0.9 },
];
const ROW_DELAY = 0.045;
const FANGS = [{ bone: 62, side: -1 }, { bone: 65, side: 1 }];
const PALPS = [{ bone: 55, side: -1 }, { bone: 59, side: 1 }];
const PALP_TIPS = [{ bone: 54, side: -1 }, { bone: 58, side: 1 }];

const BITE = { windup: 0.55, recover: 0.6, lunge: 0.7, lungeSeconds: 0.16, arc: 80, damage: 1, venom: true };
const STAB = { windup: 0.8, recover: 0.8, lunge: 0.35, lungeSeconds: 0.16, arc: 55, damage: 1.3 };
const ATTACKS = [BITE, STAB];
const STRIKE_LEAD = 0.13;

const STAND = { y: 0, z: 0, pitch: 0, belly: 0, fang: 0, palps: 0, sway: 0 };
const MOODS = {
  calm: STAND,
  walk: { ...STAND, y: -0.04, belly: 0.04 },
  chase: { ...STAND, y: -0.17, pitch: 0.07, belly: 0.12, fang: 0.25, palps: -0.2 },
  alert: { ...STAND, y: 0.1, z: -0.2, pitch: -0.34, belly: 0.2, fang: 0.6, sway: 1 },
  confused: { ...STAND, y: 0.13, pitch: -0.07 },
  dazed: { ...STAND, y: -0.3, pitch: 0.1, belly: -0.1, fang: 0.1, sway: 1.6 },
};
const REAR = [
  { y: 0.06, z: -0.42, pitch: -0.3, belly: 0.1, fang: 0.9, palps: -0.4 },
  { y: 0.24, z: -0.34, pitch: -0.5, belly: 0.25, fang: 0.5, palps: -0.3 },
];
const BLOW = [
  { y: -0.2, z: 0.75, pitch: 0.2, belly: 0.3, fang: -0.35, palps: -0.9 },
  { y: -0.24, z: 0.5, pitch: 0.24, belly: 0.35, fang: 0.2, palps: -1 },
];
const FRONT = {
  threat: [1.28, 2.2, 1.5],
  biteReady: [1.05, 1.85, 1.65],
  biteGrab: [0.5, 0.5, 2.15],
  stabReady: [0.72, 2.6, 1.3],
  stabDown: [0.42, 0.08, 2.3],
  groom: [0.13, 0.66, 1.2],
  feel: [1.02, 0.55, 2.15],
};
const SPRING = { calm: 15, strike: 34, damping: 0.62 };
const HOLD_SPEED = { calm: 9, strike: 38 };
const DRIFT_SHARE = 0.3;
const GAIT_BOB = 0.035;
const GAIT_ROLL = 0.035;
const BREATH = { speed: 1.7, belly: 0.025 };
const TURN_LAG = 0.07;
const HIT = { y: -2.6, z: -5.5, pitch: -3.2, roll: 3 };
const ACTIONS = {
  still: [1.6, 4.5],
  look: [1.8, 3.2],
  groom: [2.2, 3.6],
  feel: [1.3, 2.2],
  drum: [0.7, 1.3],
  shuffle: [0.9, 1.3],
};
const DEATH_BLEND = 0.16;
const CHANNELS = ['x', 'y', 'z', 'pitch', 'roll', 'yaw', 'belly', 'bellyYaw', 'look', 'fang', 'palps'];
const PHYSICS_STEP = 1 / 90;

const boneName = (index) => `Bone_${String(index).padStart(3, '0')}`;
const copy = ({ x, y, z, w }) => (w === undefined ? vec(x, y, z) : quat(x, y, z, w));

function jointOf(bones, index) {
  const node = nodeOf(findBone(bones, boneName(index)));
  if (!node || !node.rotationQuaternion) return null;
  return { node, at: copy(node.position), base: copy(node.rotationQuaternion), bent: quat() };
}

function frameOf(joint, parent) {
  const at = rotate(vec(), parent.q, joint.at);
  return { p: vec(parent.p.x + at.x, parent.p.y + at.y, parent.p.z + at.z), q: multiply(quat(), parent.q, joint.base), lean: quat() };
}

function partOf(bones, { bone, side }, parent) {
  const joint = jointOf(bones, bone);
  return joint && { ...joint, side, parent: copy(parent.q) };
}

function turnPart(part, turns) {
  const q = quat();
  const turn = quat();
  for (const [axis, angle] of turns) multiply(q, around(turn, axis, angle), q);
  multiply(q, q, part.parent);
  multiply(q, inverse(turn, part.parent), q);
  write(part, multiply(q, q, part.base));
}

function build(mesh, skeleton) {
  const bones = skeleton?.bones;
  if (!mesh || !Array.isArray(bones)) return null;
  const ground = { p: vec(), q: quat() };
  const core = jointOf(bones, 0);
  const chest = jointOf(bones, 1);
  const waist = jointOf(bones, 3);
  if (!core || !chest || !waist) return null;
  const rest = { core: frameOf(core, ground) };
  rest.chest = frameOf(chest, rest.core);
  const legs = [];
  LEG_ROWS.forEach((spec, row) => {
    for (const side of ['left', 'right']) {
      const joints = spec[side].map((index) => jointOf(bones, index));
      if (joints.some((joint) => !joint)) return;
      const leg = { joints, row, on: spec.on, high: spec.high, hold: 0, spot: vec(), seed: Math.random() };
      measureLeg(leg, rest[spec.on]);
      leg.offset = ((row + (side === 'left' ? 0 : 1)) % 2) * 0.5 - row * ROW_DELAY;
      legs.push(leg);
    }
  });
  if (legs.length !== 8) return null;
  for (let index = 0; index < legs.length; index += 2) {
    const z = (legs[index].home.z + legs[index + 1].home.z) / 2;
    legs[index].home.z = z;
    legs[index + 1].home.z = z;
  }
  const fangBase = PALPS.map((spec) => frameOf(jointOf(bones, spec.bone), rest.chest));
  const rig = {
    core,
    chest,
    waist: { ...waist, parent: copy(rest.core.q) },
    rest,
    frames: { core: { p: vec(), q: quat(), lean: quat() }, chest: { p: vec(), q: quat(), lean: quat() } },
    legs,
    feet: legs.map((leg) => leg.joints[5].node),
    fangs: FANGS.map((spec) => partOf(bones, spec, rest.chest)).filter(Boolean),
    palps: PALPS.map((spec) => partOf(bones, spec, rest.chest)).filter(Boolean),
    palpTips: PALP_TIPS.map((spec, index) => partOf(bones, spec, fangBase[index])).filter(Boolean),
    gait: createGait(legs),
    scale: worldScale(mesh),
    body: { x: 0, z: 0, facing: 0 },
    now: Object.fromEntries(CHANNELS.map((key) => [key, 0])),
    speed: Object.fromEntries(CHANNELS.map((key) => [key, 0])),
    time: Math.random() * 20,
    mode: 'idle',
    modeTime: 0,
    strikeTime: Infinity,
    attack: 0,
    action: { kind: 'still', time: 0, seconds: randomIn(ACTIONS.still), side: 1, angle: 0 },
    palp: 0,
    dead: null,
  };
  return rig;
}

function nextAction(rig) {
  const roll = Math.random();
  const kind = rig.action.kind !== 'still' ? 'still'
    : roll < 0.3 ? 'look' : roll < 0.52 ? 'groom' : roll < 0.7 ? 'feel' : roll < 0.86 ? 'drum' : 'shuffle';
  rig.action = { kind, time: 0, seconds: randomIn(ACTIONS[kind]), side: Math.random() < 0.5 ? -1 : 1, angle: randomIn([0.16, 0.3]) };
}

function moodOf(mode, moving, engaged) {
  if (mode === 'alert' || mode === 'rally') return 'alert';
  if (mode === 'confused') return 'confused';
  if (mode === 'stunned' || mode === 'knocked') return 'dazed';
  if (engaged) return 'chase';
  return moving ? 'walk' : 'calm';
}

function spring(rig, goals, seconds, stiffness) {
  const steps = Math.max(1, Math.ceil(seconds / PHYSICS_STEP));
  const dt = seconds / steps;
  for (let step = 0; step < steps; step += 1) {
    for (const key of CHANNELS) {
      rig.speed[key] += ((goals[key] - rig.now[key]) * stiffness * stiffness - 2 * SPRING.damping * stiffness * rig.speed[key]) * dt;
      rig.now[key] += rig.speed[key] * dt;
    }
  }
}

function holdLeg(leg, spot, share, seconds, speed, shake = 0) {
  const follow = 1 - Math.exp(-speed * seconds);
  if (spot) {
    const goal = { x: leg.side * spot[0], y: spot[1] + shake, z: spot[2] };
    const snap = leg.hold < 0.02 ? 1 : follow;
    leg.spot.x = mix(leg.spot.x, goal.x, snap);
    leg.spot.y = mix(leg.spot.y, goal.y, snap);
    leg.spot.z = mix(leg.spot.z, goal.z, snap);
  }
  leg.hold += ((spot ? share : 0) - leg.hold) * follow;
  if (leg.hold < 0.004) leg.hold = 0;
}

function placeBody(rig, info, seconds) {
  const { body } = rig;
  if (Number.isFinite(info.facing)) body.facing = info.facing;
  if (Number.isFinite(info.x) && Number.isFinite(info.z)) {
    body.x = info.x;
    body.z = info.z;
  } else if (info.moving && info.moved > 0) {
    body.x += Math.sin(body.facing) * info.moved;
    body.z += Math.cos(body.facing) * info.moved;
  }
  stepGait(rig.gait, body, rig.scale, seconds);
}

function live(rig, info, seconds) {
  const { mode, moving, engaged } = info;
  if (mode !== rig.mode) {
    if (mode === 'windup') rig.attack = Number.isInteger(info.attackIndex) && ATTACKS[info.attackIndex] ? info.attackIndex : 0;
    else if (rig.mode === 'windup' && mode !== 'recover') rig.strikeTime = Infinity;
    rig.mode = mode;
    rig.modeTime = 0;
  }
  rig.time += seconds;
  rig.modeTime += seconds;
  const attack = ATTACKS[rig.attack];
  const winding = mode === 'windup';
  if (winding) rig.strikeTime = rig.modeTime - attack.windup + STRIKE_LEAD;
  else rig.strikeTime += seconds;
  const striking = (winding || mode === 'recover') && rig.strikeTime >= 0 && rig.strikeTime < STRIKE_LEAD + 0.14;
  const settling = mode === 'recover' && !striking;

  placeBody(rig, info, seconds);
  const { gait, legs } = rig;
  const lively = mode === 'idle' && !gait.moving;
  if (lively) {
    rig.action.time += seconds;
    if (rig.action.time > rig.action.seconds) nextAction(rig);
  } else if (rig.action.kind !== 'still') rig.action = { kind: 'still', time: 0, seconds: randomIn(ACTIONS.still), side: 1, angle: 0 };
  const act = rig.action;
  const part = act.time / act.seconds;
  const swell = Math.sin(Math.PI * clamp(part, 0, 1));

  const mood = MOODS[moodOf(mode, gait.moving, engaged)];
  const base = striking ? BLOW[rig.attack] : winding ? REAR[rig.attack] : mood;
  const beat = gait.phase * Math.PI * 4;
  const walk = gait.moving ? mix(0.5, 1, gait.pace) : 0;
  const goals = {
    x: gait.drift.x * DRIFT_SHARE + Math.sin(rig.time * 2.1) * 0.06 * (base.sway || 0),
    y: base.y + Math.sin(beat) * GAIT_BOB * walk + Math.sin(rig.time * BREATH.speed) * 0.012,
    z: base.z + gait.drift.z * DRIFT_SHARE,
    pitch: base.pitch + Math.cos(beat) * 0.014 * walk,
    roll: Math.sin(beat / 2) * GAIT_ROLL * walk + Math.sin(rig.time * 2.6) * 0.035 * (base.sway || 0) + clamp(gait.turn * 0.015, -0.06, 0.06),
    yaw: Math.sin(beat / 2 + 0.6) * 0.025 * walk,
    belly: base.belly + Math.sin(rig.time * BREATH.speed + 0.8) * BREATH.belly,
    bellyYaw: clamp(-gait.turn * TURN_LAG, -0.3, 0.3) - Math.sin(beat / 2) * 0.04 * walk,
    look: clamp(gait.turn * 0.05, -0.16, 0.16),
    fang: base.fang,
    palps: base.palps,
  };
  if (mode === 'confused') {
    goals.yaw += Math.sin(rig.time * 1.7) * 0.2;
    goals.look += Math.sin(rig.time * 1.7 + 0.5) * 0.14;
  }
  if (act.kind === 'look') {
    const turn = Math.sin(part * Math.PI * 2) * act.angle * act.side;
    goals.yaw += turn;
    goals.look += turn * 0.5;
    goals.y += 0.09 * swell;
    goals.pitch -= 0.06 * swell;
  } else if (act.kind === 'shuffle') {
    goals.y -= 0.16 * swell;
    goals.belly += Math.sin(act.time * 21) * 0.05 * swell;
    goals.z += Math.sin(part * Math.PI * 2) * 0.1;
  } else if (act.kind === 'groom') {
    goals.pitch += 0.05 * swell;
    goals.roll += act.side * 0.05 * swell;
  }
  if (info.hit) {
    const side = Math.random() < 0.5 ? -1 : 1;
    rig.speed.y += HIT.y;
    rig.speed.z += HIT.z;
    rig.speed.pitch += HIT.pitch;
    rig.speed.roll += HIT.roll * side;
  }
  spring(rig, goals, seconds, striking ? SPRING.strike : SPRING.calm);

  for (const leg of legs) {
    let spot = null;
    let share = 1;
    let shake = 0;
    if (leg.row === 0) {
      if (striking) spot = rig.attack ? FRONT.stabDown : FRONT.biteGrab;
      else if (winding) spot = rig.attack ? FRONT.stabReady : FRONT.biteReady;
      else if (settling && rig.modeTime < 0.3) spot = rig.attack ? FRONT.stabDown : null;
      else if (mode === 'alert') {
        spot = FRONT.threat;
        shake = Math.sin(rig.time * 4.2 + leg.side) * 0.14;
      } else if (act.kind === 'groom' && leg.side === act.side && part < 0.86) {
        spot = FRONT.groom;
        shake = Math.sin(act.time * 8) * 0.1;
      } else if (act.kind === 'feel' && leg.side === act.side && part < 0.85) {
        spot = FRONT.feel;
        shake = Math.sin(act.time * 10) * 0.28;
      }
      if (spot === FRONT.biteGrab) share = 0.8;
    }
    holdLeg(leg, spot, share, seconds, striking ? HOLD_SPEED.strike : HOLD_SPEED.calm, shake);
  }
  const busyPalps = act.kind === 'drum' ? swell : act.kind === 'groom' ? 0.5 * swell : 0;
  const nervous = Math.max(busyPalps, engaged || mode === 'alert' ? 0.45 : 0.08);
  rig.palp += (nervous - rig.palp) * (1 - Math.exp(-7 * seconds));
  rig.palpWave = { amount: rig.palp * 0.5, time: rig.time * (act.kind === 'drum' ? 24 : 13) };
}

function bodyFrames(rig, pose) {
  const { core, chest, rest, frames } = rig;
  const lean = frames.core.lean;
  const turn = quat();
  around(lean, Y, pose.yaw);
  multiply(lean, lean, around(turn, X, pose.pitch));
  multiply(lean, lean, around(turn, Z, pose.roll));
  multiply(frames.core.q, lean, rest.core.q);
  frames.core.p.x = rest.core.p.x + pose.x;
  frames.core.p.y = rest.core.p.y + pose.y;
  frames.core.p.z = rest.core.p.z + pose.z;
  core.node.position.copyFromFloats(frames.core.p.x, frames.core.p.y, frames.core.p.z);
  write(core, frames.core.q);
  const local = quat();
  around(turn, Y, pose.look);
  multiply(local, turn, rest.core.q);
  multiply(local, inverse(turn, rest.core.q), local);
  multiply(local, local, chest.base);
  write(chest, local);
  const at = rotate(vec(), frames.core.q, chest.at);
  frames.chest.p.x = frames.core.p.x + at.x;
  frames.chest.p.y = frames.core.p.y + at.y;
  frames.chest.p.z = frames.core.p.z + at.z;
  multiply(frames.chest.q, frames.core.q, local);
  multiply(frames.chest.lean, frames.chest.q, inverse(turn, rest.chest.q));
}

function attached(rig, spot) {
  const { core } = rig.frames;
  const from = rig.rest.core.p;
  const out = rotate(vec(), core.lean, vec(spot.x - from.x, spot.y - from.y, spot.z - from.z));
  out.x += core.p.x;
  out.y += core.p.y;
  out.z += core.p.z;
  return out;
}

function turnHead(rig, pose, palps) {
  turnPart(rig.waist, [[X, pose.belly], [Y, pose.bellyYaw]]);
  for (const fang of rig.fangs) turnPart(fang, [[X, -pose.fang * 0.5], [Z, fang.side * pose.fang * 0.55]]);
  for (const palp of rig.palps) turnPart(palp, [[X, palps(palp.side) * 0.7], [Y, palp.side * pose.fang * 0.25]]);
  for (const tip of rig.palpTips) turnPart(tip, [[X, palps(tip.side)]]);
}

function applyLive(rig) {
  const pose = rig.now;
  bodyFrames(rig, pose);
  turnHead(rig, pose, (side) => pose.palps + Math.sin((rig.palpWave?.time || 0) + side * 1.5) * (rig.palpWave?.amount || 0));
  const target = vec();
  for (const leg of rig.legs) {
    const held = smooth(leg.hold);
    if (held > 0) {
      const spot = attached(rig, leg.spot);
      target.x = mix(leg.local.x, spot.x, held);
      target.y = Math.max(mix(leg.local.y, spot.y, held), leg.home.y);
      target.z = mix(leg.local.z, spot.z, held);
    } else Object.assign(target, leg.local);
    solveLeg(leg, rig.frames[leg.on], target, { splay: held * 0.25, grip: 1 - held * 0.85 });
    leg.shown = vec(target.x, target.y, target.z);
  }
}

function beginDeath(rig, wanted) {
  rig.dead = {
    kind: DEATHS[wanted] || DEATHS[Math.floor(Math.random() * DEATHS.length)],
    time: 0,
    done: false,
    side: Math.random() < 0.5 ? -1 : 1,
    from: { ...rig.now },
    legs: rig.legs.map((leg) => ({ ...(leg.shown || leg.local) })),
  };
  for (const leg of rig.legs) leg.lift = 0;
}

function applyDeath(rig) {
  const { dead } = rig;
  const { body, spots } = deathPose(dead.kind, dead.time, dead.side, rig.legs);
  const share = smooth(dead.time / DEATH_BLEND);
  const pose = { bellyYaw: 0, look: 0, palps: 0, ...body };
  for (const key of CHANNELS) pose[key] = mix(dead.from[key], pose[key], share);
  bodyFrames(rig, pose);
  turnHead(rig, pose, () => body.palp);
  const target = vec();
  rig.legs.forEach((leg, index) => {
    const spot = spots[index];
    const from = dead.legs[index];
    const held = attached(rig, spot);
    const slide = spot.slide || 0;
    const ground = vec(mix(from.x, spot.groundX ?? from.x, slide), mix(from.y, spot.groundY ?? from.y, slide), mix(from.z, spot.groundZ ?? from.z, slide));
    target.x = mix(ground.x, held.x, spot.hold);
    target.y = Math.max(mix(ground.y, held.y, spot.hold), leg.home.y);
    target.z = mix(ground.z, held.z, spot.hold);
    solveLeg(leg, rig.frames[leg.on], target, spot);
  });
}

function pose(rig, dt, info = {}) {
  if (!rig) return { bob: 0 };
  const seconds = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0;
  if (info.mode === 'dead') {
    if (!rig.dead) beginDeath(rig, info.deathIndex);
    if (rig.dead.done) return { bob: 0 };
    rig.dead.time += seconds;
    rig.dead.done = rig.dead.time >= DEATH_SECONDS;
    applyDeath(rig);
    return { bob: 0 };
  }
  live(rig, { ...info, mode: info.mode || 'idle' }, seconds);
  const result = { bob: 0 };
  if (info.unseen) result.applyBones = () => applyLive(rig);
  else applyLive(rig);
  return result;
}

function summary(rig) {
  return rig ? `${rig.legs.length} nohou, ${rig.fangs.length} kusadla` : 'bez kostry';
}

const caveSpiderRig = { build, pose, summary };

export const CAVE_SPIDER = {
  label: 'Jeskynní pavouk',
  model: MODEL,
  rig: caveSpiderRig,
  deathRoll: 0,
  length: 1.15,
  yawOffset: Math.PI,
  walkSpeed: 1.2,
  chaseBoost: 2,
  stalk: { range: 2.2, speed: 0.8 },
  turnRate: 5,
  aggroRange: 7,
  loseRange: 12,
  leashRadius: 16,
  chargeRange: 2.8,
  alertSeconds: [1.3, 2],
  damageType: 'piercing',
  poison: { damage: 40, seconds: 8 },
  resistances: { blunt: -25, slashing: 10, piercing: 20, fire: -50 },
  bestiary: {
    summary: 'Pavouk velký jako pes, s tmavým krunýřem a párem dlouhých kusadel.',
    habitat: 'Temné jeskyně, hlavně jejich odlehlé konce.',
    notes: 'Když se vztyčí a zvedne přední nohy, varuje tě naposledy. Kousnutí otráví. Když zvedne nohy vysoko nad hlavu, bodne jimi rovně před sebe, stačí tedy uhnout do strany. Krunýř se pod tupou ranou láme a ohně se bojí.',
  },
  regenPerSecond: 1.5,
  biteRange: 1.1,
  biteArc: BITE.arc,
  biteLunge: BITE.lunge,
  biteWindup: BITE.windup,
  biteCooldown: 1.5,
  biteRecover: BITE.recover,
  meleeAttacks: ATTACKS,
  confusedSeconds: 2.8,
  roamRadius: 4,
  footprint: {
    kind: 'sanddevil',
    scale: 0.6,
  },
  respawnDays: 4,
  idleSeconds: [5, 13],
  defaultTier: 'adult',
  tiers: {
    young: {
      label: 'Mladý',
      scale: 0.55,
      tint: [1, 0.93, 0.84],
      health: 130,
      xp: 9,
      bite: 32,
      poisonDamage: 15,
      attack: 11,
      defense: 9,
      speed: 1.1,
      aggroRange: 6,
    },
    adult: {
      label: 'Dospělý',
      scale: 1,
      tint: [1, 1, 1],
      health: 360,
      xp: 22,
      bite: 70,
      attack: 15,
      defense: 11,
      speed: 1,
      aggroRange: 7,
    },
    elder: {
      label: 'Starý',
      scale: 1.25,
      tint: [0.8, 0.72, 0.72],
      health: 950,
      xp: 55,
      bite: 125,
      poisonDamage: 80,
      attack: 20,
      defense: 14,
      speed: 0.85,
      aggroRange: 9,
    },
  },
};
