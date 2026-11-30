// Goblinka lovkyně — malá goblinka z džungle s foukačkou; všechna její data i rig na jednom místě.
// Chůze, běh, klid, rozhlížení, křik, sezení, zásah, sražení, vstávání a smrt jsou animace z modelu.
// Foukačku nosí na zádech, v boji v ruce a ve spánku ji má vedle sebe; míření s výdechem a máchnutí skládá kód.
import { Quaternion, Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { ASSET_DIRS } from '../assetPaths.js';
import { findBone, nodeOf, approach, worldScale, reachLimb, turnNodeAround, refreshPath } from '../../../utils/proceduralRig.js';
import { extractClips, restPose, blendPose } from '../../../utils/clipSampler.js';

const MODEL = `${ASSET_DIRS.creatures}goblin_huntress/goblin_huntress.glb`;
const BLOWGUN = `${ASSET_DIRS.props}blowgun/blowgun.glb`;
const HEIGHT = 1.2;
const MODEL_HEIGHT = 1.7;
const MODEL_DEPTH = 0.424;
const YAW_OFFSET = Math.PI;
const CLIPS = {
  walk: 'Walking',
  run: 'Running',
  stand: 'Idle_6',
  fidget: 'Idle_4',
  look: 'Alert',
  shout: 'Shouting_Angrily',
  sit: 'Goblin_SIT',
  standUp: 'Stand_Up9',
  hit: 'Hit_Reaction_to_Waist',
  knock: 'Knock_Down',
  dead: 'dying_backwards',
  sleep: 'Sleep_Normally',
};
const BONES = {
  spine: 'Spine02',
  neck: 'neck',
  head: 'Head',
  face: 'headfront',
  grip: 'RightHandMiddle1',
  hand: 'RightHand',
  near: ['RightArm', 'RightForeArm', 'RightHand'],
  far: ['LeftArm', 'LeftForeArm', 'LeftHand'],
};
const WALK_CYCLE = 1.44;
const RUN_CYCLE = 1.55;
const RUN_FROM = 1.2;
const RUN_TO = 1.9;
const SPEED_FOLLOW = 8;
const LOCO_FOLLOW = 7;
const RUN_FOLLOW = 4;
const TURN_SWING = 0.5;
const TURN_CYCLE = 1.2;
const BLEND = 6;
const FAST_BLEND = 12;
const BLOWGUN_LENGTH = 0.72;
const MOUNTS = {
  back: { on: 'spine', from: 'spine', at: { up: 0.05, fwd: -0.085 }, mouth: { up: 1, side: 0.5 }, feathers: 'fwd', gripAt: 0.5 },
  hand: { on: 'hand', from: 'grip', at: {}, mouth: { fwd: -1, up: 0.5 }, feathers: 'up', gripAt: 0.4 },
  ground: { on: 'body', from: 'body', at: { side: 0.42, up: 0.015 }, mouth: { fwd: -1 }, feathers: 'up', gripAt: 0.5 },
};
const LIPS = { up: 0.015, fwd: 0.005 };
const AIM_LIFT = 0.25;
const DRAW = { at: 1.9, reach: 0.35, settle: 0.35, grab: 0.2 };
const AIM_SECONDS = 1.1;
const AIM_FOLLOW = 7;
const AIM_HOLD = 0.35;
const SHOT_RECOVER = 0.8;
const NEAR_GRIP = 0.1;
const FAR_GRIP = 0.22;
const GRIP_DROP = 0.02;
const ELBOW_POLE = { down: 0.35, out: 0.25 };
const PUFF = { neck: 0.18, rise: 0.05, fall: 0.35 };
const SWING_WINDUP = 0.45;
const SWING_RECOVER = 0.55;
const SWING = { raise: { up: 0.17, fwd: -0.02, out: 0.08 }, strike: { up: -0.1, fwd: 0.3, out: -0.02 } };
const SHOUT = { from: 0.4, to: 3.2 };
const HIT = { from: 0.1, seconds: 1, rise: 0.08 };
const KNOCK = { fall: 1.9, fallRate: 1.25, flight: [0.15, 0.95], flightRate: 3.5, rise: 0.2, stand: 2.43, standRate: 1.4, cross: 0.3 };
const KNOCK_FALL_SECONDS = (KNOCK.fall - (KNOCK.flight[1] - KNOCK.flight[0]) * (1 - 1 / KNOCK.flightRate)) / KNOCK.fallRate;
const KNOCK_SECONDS = KNOCK_FALL_SECONDS + KNOCK.stand / KNOCK.standRate;
const SLEEP = { sit: 0.8, lie: 1, wakeRate: 1.6, fade: 0.3 };
const IDLE_ACTIONS = [
  { kind: 'sit', upTo: 0.15, seconds: [14, 26] },
  { kind: 'look', upTo: 0.4 },
  { kind: 'fidget', upTo: 0.7, seconds: [5, 9] },
];
const REST_SECONDS = [2, 5];
const ACTION_FADE = 0.8;

function smoothStep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function between([low, high]) {
  return low + Math.random() * (high - low);
}

function restAction(seconds = between(REST_SECONDS)) {
  return { kind: 'rest', time: 0, duration: seconds };
}

function nextAction(rig, last) {
  const roll = Math.random();
  const pick = IDLE_ACTIONS.find((entry) => roll < entry.upTo);
  if (!pick || pick.kind === last) return restAction();
  if (pick.kind === 'look') return { kind: 'look', time: 0, duration: rig.clips.look ? rig.clips.look.duration : 4 };
  return { kind: pick.kind, time: 0, duration: between(pick.seconds) };
}

function bodyVector(frame, parts) {
  const out = Vector3.Zero();
  for (const [key, amount] of Object.entries(parts || {})) out.addInPlace(frame[key].scale(amount));
  return out;
}

function placeMount(node, grip, mouthDir, xHint, gripAt, length) {
  const yAxis = mouthDir.normalizeToNew();
  const xAxis = xHint.subtract(yAxis.scale(Vector3.Dot(xHint, yAxis))).normalize();
  const zAxis = Vector3.Cross(xAxis, yAxis);
  const rotation = Quaternion.RotationQuaternionFromAxis(xAxis, yAxis, zAxis);
  const tip = grip.add(yAxis.scale(length * (gripAt - 1)));
  const world = Matrix.Compose(new Vector3(length, length, length), rotation, tip);
  refreshPath(node);
  const local = world.multiply(Matrix.Invert(node.getWorldMatrix()));
  const scaling = new Vector3();
  const turn = new Quaternion();
  const position = new Vector3();
  local.decompose(scaling, turn, position);
  return { node, scaling, rotation: turn, position };
}

function putMount(rig, mount) {
  rig.prop.parent = mount.node;
  rig.prop.position.copyFrom(mount.position);
  if (rig.prop.rotationQuaternion) rig.prop.rotationQuaternion.copyFrom(mount.rotation);
  else rig.prop.rotationQuaternion = mount.rotation.clone();
  rig.prop.scaling.copyFrom(mount.scaling);
}

function useMount(rig, name) {
  if (!rig.prop || rig.mounted === name || !rig.mounts[name]) return;
  putMount(rig, rig.mounts[name]);
  rig.mounted = name;
}

function mountWorld(mount) {
  refreshPath(mount.node);
  return Matrix.Compose(mount.scaling, mount.rotation, mount.position).multiply(mount.node.getWorldMatrix());
}

function holdTowardLips(rig, frame) {
  if (!rig.prop || !rig.named.face || !rig.mounts.hand) return;
  refreshPath(rig.named.face);
  const lips = rig.named.face.getAbsolutePosition()
    .add(frame.up.scale(LIPS.up * rig.height))
    .add(frame.fwd.scale(LIPS.fwd * rig.height));
  const atLips = mountWorld(placeMount(rig.base, lips, frame.fwd.scale(-1), frame.up, 0, rig.length));
  const inHand = mountWorld(rig.mounts.hand);
  const share = smoothStep(rig.aim);
  const parts = [atLips, inHand].map((matrix) => {
    const scaling = new Vector3();
    const rotation = new Quaternion();
    const position = new Vector3();
    matrix.decompose(scaling, rotation, position);
    return { scaling, rotation, position };
  });
  const [lipsPart, handPart] = parts;
  const world = Matrix.Compose(
    Vector3.Lerp(handPart.scaling, lipsPart.scaling, share),
    Quaternion.Slerp(handPart.rotation, lipsPart.rotation, share),
    Vector3.Lerp(handPart.position, lipsPart.position, share),
  );
  refreshPath(rig.base);
  const local = world.multiply(Matrix.Invert(rig.base.getWorldMatrix()));
  const scaling = new Vector3();
  const rotation = new Quaternion();
  const position = new Vector3();
  local.decompose(scaling, rotation, position);
  putMount(rig, { node: rig.base, scaling, rotation, position });
  rig.mounted = 'lips';
}

function armOf(bones, names) {
  const [upper, lower, hand] = names.map((name) => nodeOf(findBone(bones, name)));
  return upper && lower && hand ? { upper, lower, hand } : null;
}

function build(mesh, skeleton, animationGroups, held = {}) {
  if (!mesh || !skeleton || !Array.isArray(skeleton.bones)) return null;
  const bones = skeleton.bones;
  const clips = extractClips(animationGroups, CLIPS);
  skeleton.returnToRest();
  const missing = Object.keys(CLIPS).filter((key) => !clips[key]);
  if (missing.length) console.warn(`[goblin_huntress] v modelu chybí animace: ${missing.map((key) => CLIPS[key]).join(', ')}`);
  const node = (name) => nodeOf(findBone(bones, name));
  const nodes = bones.map((bone) => nodeOf(bone)).filter(Boolean);
  const named = Object.fromEntries(['spine', 'neck', 'head', 'face', 'grip', 'hand'].map((key) => [key, node(BONES[key])]));
  const scale = worldScale(mesh);
  const height = MODEL_HEIGHT * scale;
  for (const item of Object.values(named)) if (item) refreshPath(item);
  let body = mesh;
  while (body.parent) body = body.parent;
  refreshPath(body);
  named.body = body;
  const forwardLocal = new Vector3(-Math.sin(YAW_OFFSET), 0, Math.cos(YAW_OFFSET));
  const fwd = Vector3.TransformNormal(forwardLocal, body.getWorldMatrix());
  fwd.y = 0;
  fwd.normalize();
  const up = new Vector3(0, 1, 0);
  const side = Vector3.Cross(up, fwd).normalize();
  const inverseBody = Matrix.Invert(body.getWorldMatrix());
  const rig = {
    body,
    clips,
    scale,
    height,
    named,
    near: armOf(bones, BONES.near),
    far: armOf(bones, BONES.far),
    forwardLocal,
    sideLocal: Vector3.TransformNormal(side, inverseBody).normalize(),
    walkCycle: WALK_CYCLE * scale,
    runCycle: RUN_CYCLE * scale,
    rest: restPose(nodes),
    pose: restPose(nodes),
    prop: held.blowgun || null,
    base: held.blowgun ? held.blowgun.parent : null,
    mounts: {},
    mounted: null,
    length: BLOWGUN_LENGTH * (height / HEIGHT),
    time: Math.random() * 10,
    phase: Math.random(),
    speed: 0,
    loco: 0,
    run: 0,
    lastMode: null,
    action: restAction(Math.random() * REST_SECONDS[1]),
    actionWeight: 0,
    alertTime: 0,
    alertWeight: 0,
    lookWeight: 0,
    hitAge: Infinity,
    knockTime: 0,
    knockWeight: 0,
    sleepTime: 0,
    wakeTime: Infinity,
    deadTime: 0,
    deadWeight: 0,
    aim: 0,
    aimTime: Infinity,
    puffAge: Infinity,
    swing: 0,
    swingTime: Infinity,
    attack: null,
    carried: 'back',
    switching: null,
  };
  if (rig.prop) {
    const drawSide = side.clone();
    if (rig.near && named.spine) {
      refreshPath(rig.near.upper);
      if (Vector3.Dot(rig.near.upper.getAbsolutePosition().subtract(named.spine.getAbsolutePosition()), drawSide) < 0) drawSide.scaleInPlace(-1);
    }
    const frame = { up, fwd, side: drawSide };
    for (const [name, spec] of Object.entries(MOUNTS)) {
      const anchor = named[spec.from];
      const owner = named[spec.on];
      if (!anchor || !owner) continue;
      const grip = anchor.getAbsolutePosition().add(bodyVector(frame, spec.at).scale(height));
      rig.mounts[name] = placeMount(owner, grip, bodyVector(frame, spec.mouth), frame[spec.feathers], spec.gripAt, rig.length);
    }
    useMount(rig, 'back');
  }
  return rig;
}

function applyPose(rig) {
  for (const [node, pose] of rig.pose) {
    if (node.rotationQuaternion) node.rotationQuaternion.copyFrom(pose.rotation);
    else node.rotationQuaternion = pose.rotation.clone();
    node.position.copyFrom(pose.position);
  }
}

function frameNow(rig) {
  refreshPath(rig.body);
  const world = rig.body.getWorldMatrix();
  const fwd = Vector3.TransformNormal(rig.forwardLocal, world);
  fwd.y = 0;
  fwd.normalize();
  const side = Vector3.TransformNormal(rig.sideLocal, world);
  side.y = 0;
  side.normalize();
  return { fwd, side, up: new Vector3(0, 1, 0) };
}

function propPoint(rig, fromMouth) {
  refreshPath(rig.prop);
  const local = new Vector3(0, 1 - fromMouth / rig.length, 0);
  return Vector3.TransformCoordinates(local, rig.prop.getWorldMatrix());
}

function pole(rig, arm, frame) {
  const shoulder = arm.upper.getAbsolutePosition();
  const middle = rig.named.spine.getAbsolutePosition();
  const out = shoulder.subtract(middle);
  out.y = 0;
  if (out.lengthSquared() > 1e-8) out.normalize();
  return shoulder.add(frame.up.scale(-ELBOW_POLE.down * rig.height)).add(out.scale(ELBOW_POLE.out * rig.height));
}

function aimArms(rig, frame) {
  if (!rig.prop || rig.mounted !== 'lips' || rig.aim < 0.01) return;
  const drop = frame.up.scale(-GRIP_DROP * rig.height);
  for (const [arm, along] of [[rig.near, NEAR_GRIP], [rig.far, FAR_GRIP]]) {
    if (!arm) continue;
    reachLimb(arm.upper, arm.lower, arm.hand, propPoint(rig, along * rig.height).add(drop), pole(rig, arm, frame), rig.aim);
  }
}

function swingArm(rig, frame) {
  const arm = rig.near;
  if (!arm || rig.swing < 0.01) return;
  refreshPath(arm.hand);
  const shoulder = arm.upper.getAbsolutePosition();
  const middle = rig.named.spine.getAbsolutePosition();
  const out = shoulder.subtract(middle);
  out.y = 0;
  if (out.lengthSquared() > 1e-8) out.normalize();
  const t = rig.swingTime;
  const strike = t < 0 ? 0 : smoothStep(t / 0.12);
  const raise = t < 0 ? smoothStep((t + SWING_WINDUP) / SWING_WINDUP) : 1 - strike;
  const at = (spot) => frame.up.scale(spot.up).add(frame.fwd.scale(spot.fwd)).add(out.scale(spot.out)).scale(rig.height);
  const target = shoulder.add(at(SWING.raise).scale(raise)).add(at(SWING.strike).scale(strike));
  reachLimb(arm.upper, arm.lower, arm.hand, target, pole(rig, arm, frame), rig.swing);
}

function updateCarry(rig, seconds, want) {
  if (!rig.prop || !rig.mounts.back || !rig.mounts.hand) return;
  if (want === 'ground' || rig.carried === 'ground') {
    rig.carried = want;
    rig.switching = null;
    return;
  }
  if (!rig.switching && want !== rig.carried) rig.switching = { to: want, time: 0 };
  const change = rig.switching;
  if (!change) return;
  change.time += seconds;
  if (change.time >= DRAW.reach) rig.carried = change.to;
  if (change.time >= DRAW.reach + DRAW.settle) rig.switching = null;
}

function drawArm(rig, frame) {
  const change = rig.switching;
  const arm = rig.near;
  const back = rig.mounts.back;
  if (!change || !arm || !back) return;
  const t = change.time;
  const weight = t < DRAW.reach ? smoothStep(t / DRAW.reach) : 1 - smoothStep((t - DRAW.reach) / DRAW.settle);
  refreshPath(back.node);
  const world = Matrix.Compose(back.scaling, back.rotation, back.position).multiply(back.node.getWorldMatrix());
  const grab = Vector3.TransformCoordinates(new Vector3(0, 1 - DRAW.grab, 0), world);
  reachLimb(arm.upper, arm.lower, arm.hand, grab, pole(rig, arm, frame), weight);
}

function puff(rig, frame) {
  const age = rig.puffAge;
  if (!(age < PUFF.rise + PUFF.fall) || !rig.named.neck) return;
  const curve = age < PUFF.rise ? smoothStep(age / PUFF.rise) : 1 - smoothStep((age - PUFF.rise) / PUFF.fall);
  turnNodeAround(rig.named.neck, frame.side, PUFF.neck * curve);
}

function updateAction(rig, seconds, idleOk, leaving) {
  if (idleOk) {
    rig.action.time += seconds;
    if (rig.action.time >= rig.action.duration) rig.action = leaving ? restAction() : nextAction(rig, rig.action.kind);
  } else if (rig.action.kind !== 'rest') {
    rig.action = restAction();
  }
  const fade = rig.action.kind === 'rest' ? 0 : smoothStep(Math.min(rig.action.time, rig.action.duration - rig.action.time) / ACTION_FADE);
  rig.actionWeight = approach(rig.actionWeight, idleOk ? fade : 0, seconds, idleOk ? BLEND : FAST_BLEND);
}

function actionLayers(rig) {
  const { clips, action } = rig;
  const loop = (clip, time) => (clip ? time % clip.duration : 0);
  if (action.kind === 'look') return [{ clip: clips.look, time: action.time, weight: rig.actionWeight, inPlace: true }];
  if (action.kind === 'fidget') return [{ clip: clips.fidget, time: loop(clips.fidget, action.time), weight: rig.actionWeight, inPlace: true }];
  if (action.kind !== 'sit' || !clips.sit) return [];
  const rise = clips.standUp ? clips.standUp.duration : 0;
  const standFrom = action.duration - rise;
  const standing = action.time > standFrom ? smoothStep((action.time - standFrom) / KNOCK.cross) : 0;
  return [
    { clip: clips.sit, time: loop(clips.sit, action.time), weight: rig.actionWeight * (1 - standing), inPlace: true },
    { clip: clips.standUp, time: Math.max(0, action.time - standFrom), weight: rig.actionWeight * standing, inPlace: true },
  ];
}

function knockClipTime(seconds) {
  const [from, to] = KNOCK.flight;
  const clip = seconds * KNOCK.fallRate;
  if (clip <= from) return clip;
  const flown = (clip - from) * KNOCK.flightRate;
  if (flown <= to - from) return from + flown;
  return Math.min(KNOCK.fall, to + (clip - from) - (to - from) / KNOCK.flightRate);
}

function knockLayers(rig) {
  const { clips } = rig;
  const up = smoothStep((rig.knockTime - KNOCK_FALL_SECONDS) / KNOCK.cross);
  return [
    { clip: clips.knock, time: knockClipTime(rig.knockTime), weight: rig.knockWeight * (1 - up), inPlace: true, riseShare: KNOCK.rise },
    { clip: clips.standUp, time: Math.max(0, rig.knockTime - KNOCK_FALL_SECONDS) * KNOCK.standRate, weight: rig.knockWeight * up, inPlace: true },
  ];
}

function wakeLayers(rig) {
  const clip = rig.clips.standUp;
  if (!clip) return [];
  const seconds = clip.duration / SLEEP.wakeRate;
  if (!(rig.wakeTime < seconds)) return [];
  const weight = 1 - smoothStep((rig.wakeTime - (seconds - SLEEP.fade)) / SLEEP.fade);
  return [{ clip, time: rig.wakeTime * SLEEP.wakeRate, weight, inPlace: true }];
}

function pose(rig, dt, info) {
  if (!rig) return { bob: 0 };
  const mode = info && info.mode ? info.mode : 'idle';
  const moving = Boolean(info && info.moving);
  const turning = Boolean(info && info.turning);
  const seconds = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const dead = mode === 'dead';
  const knocked = mode === 'knocked';
  rig.time += seconds;
  if (info && info.attack) rig.attack = info.attack;

  if (mode !== rig.lastMode) {
    if (mode === 'windup' && rig.attack === 'shot') rig.aimTime = -AIM_SECONDS;
    if (mode === 'windup' && rig.attack !== 'shot') rig.swingTime = -SWING_WINDUP;
    if (mode === 'recover' && rig.lastMode === 'windup' && rig.attack === 'shot') rig.puffAge = 0;
    if (mode === 'alert') rig.alertTime = 0;
    if (knocked) rig.knockTime = 0;
    if (rig.lastMode === 'sleep') rig.wakeTime = 0;
    rig.lastMode = mode;
  }
  rig.aimTime += seconds;
  rig.swingTime += seconds;
  rig.puffAge += seconds;
  rig.alertTime += seconds;
  rig.knockTime = knocked ? rig.knockTime + seconds : 0;
  rig.wakeTime += seconds;
  rig.deadTime = dead ? rig.deadTime + seconds : 0;
  if (info && info.hit && !dead && !knocked) rig.hitAge = 0;
  rig.hitAge += seconds;

  const travelled = moving && Number.isFinite(info && info.moved) ? Math.max(0, info.moved) : 0;
  rig.speed = approach(rig.speed, seconds > 0 ? travelled / seconds : 0, seconds, SPEED_FOLLOW);
  const stepping = !dead && !knocked && (moving || turning);
  rig.loco = approach(rig.loco, stepping ? (moving ? 1 : TURN_SWING) : 0, seconds, LOCO_FOLLOW);
  rig.run = approach(rig.run, Math.min(1, Math.max(0, (rig.speed - RUN_FROM) / (RUN_TO - RUN_FROM))), seconds, RUN_FOLLOW);
  const cycle = rig.walkCycle + (rig.runCycle - rig.walkCycle) * rig.run;
  const turnStep = !moving && stepping ? TURN_CYCLE * seconds : 0;
  rig.phase = (rig.phase + (rig.speed * seconds) / Math.max(0.01, cycle) + turnStep) % 1;

  const ready = rig.carried === 'hand' && !rig.switching;
  const shooting = ready && rig.attack === 'shot' && (mode === 'windup' || (mode === 'recover' && rig.puffAge < AIM_HOLD + PUFF.rise));
  const swinging = rig.attack !== 'shot' && (mode === 'windup' || mode === 'recover');
  rig.aim = approach(rig.aim, !dead && !knocked && shooting ? 1 : 0, seconds, AIM_FOLLOW);
  rig.swing = approach(rig.swing, !dead && !knocked && swinging ? 1 : 0, seconds, FAST_BLEND);
  rig.alertWeight = approach(rig.alertWeight, mode === 'alert' ? 1 - smoothStep((rig.alertTime - SHOUT.to + SHOUT.from) / 0.5) : 0, seconds, BLEND);
  rig.lookWeight = approach(rig.lookWeight, mode === 'confused' && !moving ? 1 : 0, seconds, BLEND);
  rig.knockWeight = approach(rig.knockWeight, knocked ? 1 : 0, seconds, FAST_BLEND);
  rig.deadWeight = approach(rig.deadWeight, dead ? 1 : 0, seconds, FAST_BLEND);
  const asleep = mode === 'sleep';
  rig.sleepTime = asleep ? rig.sleepTime + seconds : 0;
  const lying = smoothStep((rig.sleepTime - SLEEP.sit) / SLEEP.lie);
  const sitting = asleep ? smoothStep(rig.sleepTime / SLEEP.sit) * (1 - lying) : 0;

  const idleOk = !dead && !knocked && !moving && !turning && mode === 'idle' && !(info && info.engaged);
  updateAction(rig, seconds, idleOk, Boolean(info && info.leaving));

  const { clips } = rig;
  const loop = (clip, time) => (clip ? time % clip.duration : 0);
  const hitWeight = rig.hitAge < HIT.seconds
    ? smoothStep(rig.hitAge / HIT.rise) * (1 - smoothStep((rig.hitAge - HIT.seconds * 0.5) / (HIT.seconds * 0.5)))
    : 0;
  blendPose(rig.rest, rig.pose, [
    { clip: clips.stand, time: loop(clips.stand, rig.time), weight: 1, inPlace: true },
    ...actionLayers(rig),
    { clip: clips.walk, time: loop(clips.walk, rig.phase * (clips.walk ? clips.walk.duration : 0)), weight: rig.loco },
    { clip: clips.run, time: loop(clips.run, rig.phase * (clips.run ? clips.run.duration : 0)), weight: rig.loco * rig.run },
    { clip: clips.shout, time: SHOUT.from + rig.alertTime, weight: rig.alertWeight, inPlace: true },
    { clip: clips.look, time: loop(clips.look, rig.time), weight: rig.lookWeight, inPlace: true },
    { clip: clips.hit, time: HIT.from + rig.hitAge, weight: hitWeight * (1 - rig.aim), inPlace: true },
    ...knockLayers(rig),
    { clip: clips.sit, time: 0, weight: sitting, inPlace: true },
    { clip: clips.sleep, time: 0, weight: asleep ? lying : 0, inPlace: true },
    ...wakeLayers(rig),
    { clip: clips.dead, time: clips.dead ? Math.min(clips.dead.duration, rig.deadTime) : 0, weight: rig.deadWeight, inPlace: true },
  ]);
  applyPose(rig);

  const calm = !(info && info.engaged) && ['idle', 'roam', 'confused'].includes(mode);
  const stowed = mode === 'alert' ? rig.alertTime < DRAW.at : calm;
  const want = asleep && rig.sleepTime > SLEEP.sit * 0.5 ? 'ground' : stowed || asleep ? 'back' : 'hand';
  updateCarry(rig, seconds, dead || knocked ? rig.carried : want);
  const frame = frameNow(rig);
  if (rig.named.neck) turnNodeAround(rig.named.neck, frame.side, -AIM_LIFT * rig.aim);
  puff(rig, frame);
  if (rig.aim > 0.001 && rig.carried === 'hand' && !rig.switching) holdTowardLips(rig, frame);
  else useMount(rig, rig.carried);
  aimArms(rig, frame);
  swingArm(rig, frame);
  drawArm(rig, frame);
  return { bob: 0 };
}

function muzzle(rig) {
  if (!rig || !rig.prop) return null;
  refreshPath(rig.prop);
  const tip = rig.prop.getAbsolutePosition();
  return { x: tip.x, y: tip.y, z: tip.z };
}

function busy(rig) {
  return Boolean(rig && rig.action && rig.action.kind !== 'rest');
}

function summary(rig) {
  if (!rig) return 'bez kostry';
  return `animací ${Object.keys(rig.clips).length}/${Object.keys(CLIPS).length}, foukačka ${rig.prop ? 'ano' : 'chybí'}, ruce ${rig.near && rig.far ? 'obě' : 'chybí'}`;
}

export const goblinHuntressRig = { build, pose, busy, summary, muzzle };

export const GOBLIN_HUNTRESS = {
  label: 'Goblinka lovkyně',
  model: MODEL,
  held: { blowgun: BLOWGUN },
  rig: goblinHuntressRig,
  sounds: {},
  length: (HEIGHT * MODEL_DEPTH) / MODEL_HEIGHT,
  yawOffset: YAW_OFFSET,
  walkSpeed: 1.5,
  chaseBoost: 1.6,
  turnRate: 7,
  aggroRange: 9,
  loseRange: 12,
  leashRadius: 15,
  sleeps: { from: 0.875, to: 0.23, wakeRange: 2.5 },
  chargeRange: 2,
  alertSeconds: [2.6, 3.2],
  damageType: 'blunt',
  biteRange: 0.9,
  biteArc: 100,
  biteLunge: 0.2,
  biteWindup: SWING_WINDUP,
  biteCooldown: 1.4,
  biteRecover: SWING_RECOVER,
  ranged: {
    range: 11,
    minRange: 2.2,
    keepAway: 4.5,
    holdShare: 0.85,
    windup: AIM_SECONDS,
    recover: SHOT_RECOVER,
    cooldown: 2.2,
    speed: 13,
    spread: 0.03,
    heightLimit: 3,
    damage: [3, 5],
    damageType: 'piercing',
  },
  knockdown: { seconds: KNOCK_SECONDS, push: 0.7 },
  slopeTilt: 0,
  confusedSeconds: 7,
  roamRadius: 3,
  deathRoll: 0,
  respawnDays: 10,
  idleSeconds: [6, 14],
  defaultTier: 'adult',
  bestiary: {
    summary: 'Drobná goblinka s foukačkou z bambusu. Je chytřejší než zvíře a ví, že zblízka by prohrála.',
    habitat: 'Goblinské kempy v džungli a jejich okolí.',
    notes: 'Drží si odstup a střílí šipky, kterým se dá uhnout. Když ji zaženeš do kouta, máchne foukačkou jako holí. Silná rána ji srazí k zemi.',
  },
  tiers: {
    adult: {
      label: 'Dospělá',
      scale: 1,
      tint: [1, 1, 1],
      health: 30,
      xp: 18,
      bite: [2, 4],
      shot: [3, 5],
      attack: 14,
      defense: 9,
      speed: 1,
      aggroRange: 9,
    },
  },
};
