// Společný rig goblinů a nemrtvých z Meshy: chůze, klid, varování, zásah, sražení, spánek a zbraň v ruce (nemrtví mají vlastní úchopy v undeadRig.js).
// Každý goblin si sem pošle vlastní animace a zbraň; foukačku (míření, výdech, vytažení ze zad), kopí
// (útoky z animace náhodně střídané, kopí v dlani, vítr za špičkou), hůl s kouzlem a jídlo vsedě skládá kód. Společná data goblinů jsou v GOBLIN_BASE.
import { randomIn } from '../../../utils/rng.js';
import { Quaternion, Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { findBone, nodeOf, approach, worldScale, reachLimb, turnNodeAround, turnNodeToward, refreshPath } from '../../../utils/proceduralRig.js';
import { extractClips, restPose, blendPose } from '../../../utils/clipSampler.js';
import { measureLegs, plantLegs } from './plantedLegs.js';
import { createStaffFlame } from '../../../effects/staffFlame.js';
import { createEyeGlow } from '../../../effects/eyeGlow.js';
import { createLoadedBolt } from '../../../effects/dartShot.js';

const MODEL_HEIGHT = 1.7;
const YAW_OFFSET = Math.PI;
const BONES = {
  spine: 'Spine02',
  neck: 'neck',
  head: 'Head',
  face: 'headfront',
  grip: 'RightHandMiddle1',
  hand: 'RightHand',
  near: ['RightArm', 'RightForeArm', 'RightHand'],
  far: ['LeftArm', 'LeftForeArm', 'LeftHand'],
  feet: ['LeftToeBase', 'RightToeBase'],
};
const FEET_MIRROR = [false, true];
const RUN_FROM = 1.2;
const RUN_TO = 1.9;
const SPEED_FOLLOW = 8;
const LOCO_FOLLOW = 7;
const RUN_FOLLOW = 4;
const TURN_SWING = 0.5;
const TURN_CYCLE = 1.2;
const BLEND = 6;
const FAST_BLEND = 12;
const LIPS = { up: 0.015, fwd: 0.005 };
const AIM_LIFT = 0.25;
const DRAW = { reach: 0.35, settle: 0.35, grab: 0.2 };
const AIM_FOLLOW = 7;
const GUARD_FOLLOW = 4;
const STILL_FOLLOW = 2.5;
const EYE_FOLLOW = 9;
const AIM_HOLD = 0.35;
const NEAR_GRIP = 0.1;
const FAR_GRIP = 0.22;
const GRIP_DROP = 0.02;
const ELBOW_POLE = { down: 0.35, out: 0.25 };
const PUFF = { neck: 0.18, rise: 0.05, fall: 0.35 };
const SWING = { raise: { up: 0.3, fwd: -0.12, out: 0.12 }, strike: { up: -0.16, fwd: 0.42, out: -0.08 }, lean: { back: 0.25, forward: 0.35 }, wrist: { back: 0.6, forward: 0.9 } };
const SPEAR_STAB = { aim: { fwd: 1, up: -0.25 }, strike: 0.1, hand: 0.32, ground: 0.5, sink: 0.04, maxGrip: 0.92, tipPast: 0.05 };
const STYLE_RELEASE = [0.15, 0.4];
const STAFF_HOLD = { carry: { up: 1, fwd: 0.12 }, aim: { fwd: 1, up: -0.05 }, lead: 0.2, follow: 16, chargeFade: 0.3 };
const SPEAR_HOLD = { carry: { fwd: 1, up: 0.35 }, thrust: { fwd: 1, up: -0.05 }, raiseFrom: 0.08, raiseSpan: 0.1, follow: 10, attackFollow: 30 };
const KNOCK = { fall: 1.9, fallRate: 1.25, flight: [0.15, 0.95], flightRate: 3.5, rise: 0.2, cross: 0.3 };
const KNOCK_FALL_SECONDS = (KNOCK.fall - (KNOCK.flight[1] - KNOCK.flight[0]) * (1 - 1 / KNOCK.flightRate)) / KNOCK.fallRate;
const STAND_UP = { length: 2.43, fromSit: 0, rate: 1.4, wakeRate: 1.6 };
const LINGER = 0.9;
const SLEEP = { sit: 1, stretch: 1.1, lie: 1.3, settle: 0.6, rise: 0.6, fade: 0.3, wakeFrom: 0.2 };
const REST_SECONDS = [2, 5];
const SNORE = { first: 1, gap: [3, 4.5] };
const DOZE_AFTER = 0.6;
const LANDING = { knock: 0.93, dead: 1.12 };
const ACTION_FADE = 0.8;
const LOOP_SEAM = 0.8;
const ATTACK_SETTLE = 0.6;
const SWING_EASE = 1.3;
const REVEAL_SECONDS = 10;
const TRAIL_WINDOW = [-0.2, 0.12];
const HIT_DURING_ATTACK = 0.5;
const GRASP = { palm: 0.55, shaft: 0.02, reach: 0.025, passes: 2 };
const GROUND_BLEND = 0.8;
const SET_DOWN = { release: 0.75, blowgunGrip: 0.5 };
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const SNACK = { size: 0.16, lap: { fwd: 0.16, up: -0.02 }, mouth: { fwd: 0.03, up: -0.05 }, munch: { amount: 0.012, rate: 3 }, rest: [2.5, 4.5], lift: 0.6, chew: [0.8, 1.4], show: 0.5 };

export function goblinKnockdown(standUp = {}) {
  const { length, rate, linger } = { ...STAND_UP, ...standUp };
  return { seconds: KNOCK_FALL_SECONDS + (length + (linger ? linger.span * LINGER : 0)) / rate, push: 0.7, cooldown: 2 };
}

function standUpTime({ length, rate, linger }, seconds) {
  const even = Math.max(0, seconds) * rate;
  if (!linger || even <= linger.at) return Math.min(length, even);
  const slowed = linger.span * (1 + LINGER);
  if (even >= linger.at + slowed) return Math.min(length, even - linger.span * LINGER);
  const share = (even - linger.at) / slowed;
  return linger.at + linger.span * (share + (LINGER * Math.sin(Math.PI * 2 * share)) / (Math.PI * 2));
}

export const GOBLIN_BASE = {
  yawOffset: YAW_OFFSET,
  resistances: { ice: -25 },
  knockdown: goblinKnockdown(),
  flinch: { seconds: 0.5, cooldown: 4 },
  sleeps: { from: 0.875, to: 0.23, wakeRange: 2.5, wakeSeconds: 2.5, spread: 0.04 },
  camp: { reach: 14, seat: 0.1, visit: 0.3, seatSeconds: [35, 80] },
  slopeTilt: 0,
  confusedSeconds: 7,
  roamRadius: 3,
  deathRoll: 0,
  respawnDays: 10,
  idleSeconds: [6, 14],
  footprint: { kind: 'human', scale: 0.6 },
  defaultTier: 'adult',
};

export function goblinLength(height, modelDepth, modelHeight = MODEL_HEIGHT) {
  return (height * modelDepth) / modelHeight;
}

export function smoothStep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function restAction(seconds = randomIn(REST_SECONDS)) {
  return { kind: 'rest', time: 0, duration: seconds };
}

function nextAction(rig, last) {
  const roll = Math.random();
  const pick = rig.spec.idleActions.find((entry) => roll < entry.upTo);
  if (!pick || pick.kind === last) return restAction();
  if (pick.kind === 'look') return { kind: 'look', time: 0, duration: rig.clips.look ? rig.clips.look.duration : 4 };
  return { kind: pick.kind, time: 0, duration: randomIn(pick.seconds) };
}

export function bodyVector(frame, parts) {
  const out = Vector3.Zero();
  for (const [key, amount] of Object.entries(parts || {})) out.addInPlace(frame[key].scale(amount));
  return out;
}

export function placeMount(node, grip, axis, xHint, gripAt, length) {
  const yAxis = axis.normalizeToNew();
  const xAxis = xHint.subtract(yAxis.scale(Vector3.Dot(xHint, yAxis))).normalize();
  const zAxis = Vector3.Cross(xAxis, yAxis);
  const rotation = Quaternion.RotationQuaternionFromAxis(xAxis, yAxis, zAxis);
  const origin = grip.add(yAxis.scale(length * (gripAt - 1)));
  const world = Matrix.Compose(new Vector3(length, length, length), rotation, origin);
  refreshPath(node);
  const local = world.multiply(Matrix.Invert(node.getWorldMatrix()));
  const scaling = new Vector3();
  const turn = new Quaternion();
  const position = new Vector3();
  local.decompose(scaling, turn, position);
  return { node, scaling, rotation: turn, position };
}

export function attachTo(item, mount) {
  item.parent = mount.node;
  item.position.copyFrom(mount.position);
  if (item.rotationQuaternion) item.rotationQuaternion.copyFrom(mount.rotation);
  else item.rotationQuaternion = mount.rotation.clone();
  item.scaling.copyFrom(mount.scaling);
}

function putMount(rig, mount) {
  attachTo(rig.prop, mount);
}

export function useMount(rig, name) {
  if (!rig.prop || rig.mounted === name || !rig.mounts[name]) return;
  putMount(rig, rig.mounts[name]);
  rig.mounted = name;
}

export function mountWorld(mount) {
  refreshPath(mount.node);
  return Matrix.Compose(mount.scaling, mount.rotation, mount.position).multiply(mount.node.getWorldMatrix());
}

function splitMatrix(matrix) {
  const scaling = new Vector3();
  const rotation = new Quaternion();
  const position = new Vector3();
  matrix.decompose(scaling, rotation, position);
  return { scaling, rotation, position };
}

export function putWorld(rig, world, name) {
  refreshPath(rig.base);
  const local = splitMatrix(world.multiply(Matrix.Invert(rig.base.getWorldMatrix())));
  putMount(rig, { node: rig.base, ...local });
  rig.mounted = name;
}

function holdTowardLips(rig, frame) {
  if (!rig.prop || !rig.named.face || !rig.mounts.hand) return;
  refreshPath(rig.named.face);
  const lips = rig.named.face.getAbsolutePosition()
    .add(frame.up.scale(LIPS.up * rig.height))
    .add(frame.fwd.scale(LIPS.fwd * rig.height));
  const atLips = splitMatrix(mountWorld(placeMount(rig.base, lips, frame.fwd.scale(-1), frame.up, 0, rig.length)));
  const inHand = splitMatrix(mountWorld(rig.mounts.hand));
  const share = smoothStep(rig.aim);
  putWorld(rig, Matrix.Compose(
    Vector3.Lerp(inHand.scaling, atLips.scaling, share),
    Quaternion.Slerp(inHand.rotation, atLips.rotation, share),
    Vector3.Lerp(inHand.position, atLips.position, share),
  ), 'lips');
}

function staffAim(weight, span, t) {
  if (!span || weight < 0.001) return 0;
  const into = t < 0 ? smoothStep((t + STAFF_HOLD.lead) / STAFF_HOLD.lead) : 1;
  return weight * into * spanSettle(span, t);
}

function staffCharge(rig) {
  const cast = rig.spec.cast;
  if (!cast || rig.castWeight < 0.001) return 0;
  const t = rig.castTime;
  const build = t < 0 ? smoothStep(1 + t / cast.windup) : 1 - smoothStep(t / STAFF_HOLD.chargeFade);
  return rig.castWeight * build;
}

function holdStaff(rig, frame, seconds) {
  const palm = rig.hands.near;
  if (!rig.prop || !palm) return;
  const aim = Math.max(staffAim(rig.attackWeight, rig.chosenAttack, rig.attackTime), staffAim(rig.castWeight, rig.spec.cast, rig.castTime));
  const goal = Vector3.Lerp(bodyVector(frame, STAFF_HOLD.carry).normalize(), bodyVector(frame, STAFF_HOLD.aim).normalize(), aim).normalize();
  rig.heldDir = rig.heldDir ? Vector3.Lerp(rig.heldDir, goal, Math.min(1, seconds * STAFF_HOLD.follow)).normalize() : goal;
  turnNodeToward(palm.hand, palmAcross(palm), rig.heldDir.scale(-1), 1 - rig.groundShare);
  const center = palmCenter(palm).add(palmNormal(palm).scale(GRASP.shaft * rig.height));
  putWorld(rig, mountWorld(placeMount(rig.base, center, rig.heldDir, frame.side, rig.spec.prop.gripAt, rig.length)), 'hand');
}

function holdSpear(rig, frame, seconds) {
  const { hand, grip } = rig.named;
  const arm = rig.near;
  if (!rig.prop || !hand || !grip || !arm) return;
  refreshPath(grip);
  const forearm = hand.getAbsolutePosition().subtract(arm.lower.getAbsolutePosition()).normalize();
  const shoulderY = arm.upper.getAbsolutePosition().y;
  const raised = smoothStep((hand.getAbsolutePosition().y - shoulderY - SPEAR_HOLD.raiseFrom * rig.height) / (SPEAR_HOLD.raiseSpan * rig.height));
  const style = rig.chosenAttack ? rig.chosenAttack.spear : 'level';
  const level = style === 'level' ? rig.attackWeight : 0;
  const ready = Vector3.Lerp(bodyVector(frame, SPEAR_HOLD.carry), bodyVector(frame, SPEAR_HOLD.thrust), level).normalize();
  const held = Vector3.Lerp(ready, forearm, raised * (1 - rig.attackWeight)).normalize();
  const release = rig.attackTime > 0 ? 1 - smoothStep((rig.attackTime - STYLE_RELEASE[0]) / STYLE_RELEASE[1]) : 1;
  const goal = Vector3.Lerp(held, attackSpearDir(rig, frame, style) || held, style === 'level' ? 0 : rig.attackWeight * release).normalize();
  const follow = SPEAR_HOLD.follow + (SPEAR_HOLD.attackFollow - SPEAR_HOLD.follow) * rig.attackWeight;
  rig.heldDir = rig.heldDir ? Vector3.Lerp(rig.heldDir, goal, Math.min(1, seconds * follow)).normalize() : goal;
  const gripAt = spearGrip(rig, frame, style, release);
  const palm = rig.hands.near;
  let center = grip.getAbsolutePosition();
  if (palm) {
    turnNodeToward(palm.hand, palmAcross(palm), rig.heldDir.scale(-1), 1 - rig.groundShare);
    center = palmCenter(palm).add(palmNormal(palm).scale(GRASP.shaft * rig.height));
  }
  putWorld(rig, mountWorld(placeMount(rig.base, center, rig.heldDir, frame.side, gripAt, rig.length)), 'hand');
}

function spearGrip(rig, frame, style, release) {
  const base = rig.spec.prop.gripAt;
  if (style !== 'stab') return base;
  const strike = rig.attackTime < 0 ? 0 : smoothStep(rig.attackTime / SPEAR_STAB.strike);
  const reach = Vector3.Distance(rig.near.hand.getAbsolutePosition(), stabPoint(rig, frame)) / rig.length + SPEAR_STAB.tipPast;
  const stab = base + (Math.min(SPEAR_STAB.maxGrip, Math.max(0.3, reach)) - base) * strike;
  const weight = rig.attackWeight * release;
  return base + (stab - base) * weight;
}

function attackSpearDir(rig, frame, style) {
  if (style === 'hands' && rig.far && rig.near) {
    refreshPath(rig.far.hand);
    const across = rig.near.hand.getAbsolutePosition().subtract(rig.far.hand.getAbsolutePosition());
    return across.lengthSquared() > 1e-6 ? across.normalize() : null;
  }
  if (style === 'stab') {
    const strike = rig.attackTime < 0 ? 0 : smoothStep(rig.attackTime / SPEAR_STAB.strike);
    const down = stabPoint(rig, frame).subtract(rig.near.hand.getAbsolutePosition());
    return Vector3.Lerp(bodyVector(frame, SPEAR_STAB.aim).normalize(), down.normalize(), strike);
  }
  return null;
}

function stabPoint(rig, frame) {
  const feet = rig.body.getAbsolutePosition();
  return feet.add(frame.fwd.scale(SPEAR_STAB.ground * rig.height)).add(frame.up.scale(-SPEAR_STAB.sink * rig.height));
}

function stabArm(rig, frame) {
  const attack = rig.chosenAttack;
  const arm = rig.near;
  if (!arm || !attack || attack.spear !== 'stab' || rig.attackTime < 0) return;
  const weight = rig.attackWeight * spanSettle(attack, rig.attackTime) * smoothStep(rig.attackTime / SPEAR_STAB.strike);
  if (weight < 0.01) return;
  refreshPath(arm.hand);
  const hand = arm.hand.getAbsolutePosition();
  const target = new Vector3(hand.x, rig.body.getAbsolutePosition().y + SPEAR_STAB.hand * rig.height, hand.z);
  reachLimb(arm.upper, arm.lower, arm.hand, target, pole(rig, arm, frame), weight);
}

function graspBall(rig, arm, hand, center, radius, frame, weight) {
  const out = outward(rig, arm);
  const surface = center.add(out.scale(radius));
  let target = surface.add(out.scale(GRASP.reach * rig.height));
  for (let pass = 0; pass < GRASP.passes; pass += 1) {
    reachLimb(arm.upper, arm.lower, arm.hand, target, pole(rig, arm, frame), weight);
    if (!hand) return;
    turnNodeToward(hand.hand, palmNormal(hand), out.scale(-1), weight);
    target = target.add(surface.subtract(palmCenter(hand)).scale(weight));
  }
}

function guideToGround(rig, frame) {
  const share = rig.groundShare;
  const arm = rig.near;
  if (!rig.prop || !arm || rig.dropped || share <= 0 || share >= 1) return;
  const weight = 1 - smoothStep((share - SET_DOWN.release) / (1 - SET_DOWN.release));
  const along = rig.spec.prop.name === 'blowgun' ? SET_DOWN.blowgunGrip : 1 - rig.spec.prop.gripAt;
  refreshPath(rig.prop);
  const world = rig.prop.getWorldMatrix();
  const grip = Vector3.TransformCoordinates(new Vector3(0, along, 0), world);
  reachLimb(arm.upper, arm.lower, arm.hand, grip, pole(rig, arm, frame), weight);
  const palm = rig.hands.near;
  if (!palm) return;
  const shaft = Vector3.TransformNormal(new Vector3(0, 1, 0), world);
  turnNodeToward(palm.hand, palmAcross(palm), shaft.scale(-1), weight);
}

function blendToGround(rig) {
  if (!rig.prop || !rig.mounts.ground || rig.groundShare <= 0) return;
  if (rig.groundShare >= 1) {
    useMount(rig, 'ground');
    return;
  }
  refreshPath(rig.prop);
  const held = splitMatrix(rig.prop.getWorldMatrix().clone());
  const ground = splitMatrix(mountWorld(rig.mounts.ground));
  const share = smoothStep(rig.groundShare);
  putWorld(rig, Matrix.Compose(
    Vector3.Lerp(held.scaling, ground.scaling, share),
    Quaternion.Slerp(held.rotation, ground.rotation, share),
    Vector3.Lerp(held.position, ground.position, share),
  ), 'blend');
}

function handOf(bones, side) {
  const node = (name) => nodeOf(findBone(bones, `${side}${name}`));
  const hand = { hand: node('Hand'), middle: node('HandMiddle1'), pinky: node('HandPinky1'), tip: node('HandMiddle3'), sign: 1 };
  if (!hand.hand || !hand.middle || !hand.pinky) return null;
  const raw = palmNormal(hand);
  refreshPath(hand.tip);
  const wrist = hand.hand.getAbsolutePosition();
  const fingers = hand.middle.getAbsolutePosition().subtract(wrist);
  const curl = hand.tip ? hand.tip.getAbsolutePosition().subtract(hand.middle.getAbsolutePosition()) : new Vector3(0, -1, 0);
  curl.subtractInPlace(fingers.normalizeToNew().scale(Vector3.Dot(curl, fingers.normalizeToNew())));
  const toward = curl.lengthSquared() > 1e-8 ? curl : new Vector3(0, -1, 0);
  hand.sign = Vector3.Dot(raw, toward) < 0 ? -1 : 1;
  return hand;
}

export function palmNormal(hand) {
  refreshPath(hand.pinky);
  refreshPath(hand.middle);
  const wrist = hand.hand.getAbsolutePosition();
  const fingers = hand.middle.getAbsolutePosition().subtract(wrist);
  const across = hand.pinky.getAbsolutePosition().subtract(hand.middle.getAbsolutePosition());
  return Vector3.Cross(fingers, across).normalize().scale(hand.sign || 1);
}

export function palmCenter(hand) {
  refreshPath(hand.middle);
  const wrist = hand.hand.getAbsolutePosition();
  return Vector3.Lerp(wrist, hand.middle.getAbsolutePosition(), GRASP.palm);
}

export function palmAcross(hand) {
  refreshPath(hand.pinky);
  refreshPath(hand.middle);
  return hand.pinky.getAbsolutePosition().subtract(hand.middle.getAbsolutePosition()).normalize();
}

function closeFingers(bones, side, hand, bend) {
  const fist = new Map();
  if (!hand) return fist;
  const normal = palmNormal(hand);
  const axis = Vector3.Cross(hand.middle.getAbsolutePosition().subtract(hand.hand.getAbsolutePosition()), normal).normalize();
  let turn = 0;
  for (const finger of FINGERS) {
    const joints = [1, 2, 3, 4].map((index) => nodeOf(findBone(bones, `${side}Hand${finger}${index}`))).filter(Boolean);
    const tip = joints[joints.length - 1];
    for (let index = 0; index < joints.length - 1; index += 1) {
      const node = joints[index];
      if (!turn) {
        const open = node.rotationQuaternion.clone();
        refreshPath(tip);
        const before = tip.getAbsolutePosition().clone();
        turnNodeAround(node, axis, 0.3);
        refreshPath(tip);
        turn = Vector3.Dot(tip.getAbsolutePosition().subtract(before), normal) < 0 ? -1 : 1;
        node.rotationQuaternion.copyFrom(open);
      }
      refreshPath(node);
      turnNodeAround(node, axis, turn * bend[index]);
      fist.set(node, node.rotationQuaternion.clone());
    }
  }
  return fist;
}

function hipsOf(bones) {
  const left = nodeOf(findBone(bones, 'LeftUpLeg'));
  const right = nodeOf(findBone(bones, 'RightUpLeg'));
  return left && right ? { left, right } : null;
}

function armOf(bones, names) {
  const [upper, lower, hand] = names.map((name) => nodeOf(findBone(bones, name)));
  return upper && lower && hand ? { upper, lower, hand } : null;
}

function faceNode(head, offset) {
  const face = new TransformNode('goblinFace', head.getScene());
  face.parent = head;
  face.position.copyFrom(Vector3.TransformCoordinates(head.getAbsolutePosition().add(offset), Matrix.Invert(head.getWorldMatrix())));
  refreshPath(face);
  return face;
}

function build(spec, mesh, skeleton, animationGroups, held) {
  if (!mesh || !skeleton || !Array.isArray(skeleton.bones)) return null;
  const bones = skeleton.bones;
  const clips = extractClips(animationGroups, spec.clips);
  skeleton.returnToRest();
  const missing = Object.keys(spec.clips).filter((key) => !clips[key]);
  if (missing.length) console.warn(`[${spec.kind}] v modelu chybí animace: ${missing.map((key) => spec.clips[key]).join(', ')}`);
  const node = (name) => nodeOf(findBone(bones, name));
  const nodes = bones.map((bone) => nodeOf(bone)).filter(Boolean);
  const named = Object.fromEntries(['spine', 'neck', 'head', 'face', 'grip', 'hand'].map((key) => [key, node(BONES[key])]));
  const scale = worldScale(mesh);
  const height = (spec.modelHeight || MODEL_HEIGHT) * scale;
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
  if (!named.face && named.head && spec.face) named.face = faceNode(named.head, bodyVector({ up, fwd, side }, spec.face).scale(height));
  const prop = (spec.prop && held[spec.prop.name]) || null;
  const snack = held.snack || null;
  if (snack) {
    const bounds = snack.getHierarchyBoundingVectors(true);
    const span = Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z);
    snack.scaling.scaleInPlace((SNACK.size * (height / spec.height)) / Math.max(span, 1e-6));
    snack.setEnabled(false);
  }
  const rig = {
    spec,
    body,
    clips,
    height,
    named,
    near: armOf(bones, BONES.near),
    far: armOf(bones, BONES.far),
    hands: { near: handOf(bones, 'Right'), far: handOf(bones, 'Left') },
    forwardLocal,
    sideLocal: Vector3.TransformNormal(side, Matrix.Invert(body.getWorldMatrix())).normalize(),
    walkCycle: spec.walkCycle * scale,
    runCycle: (spec.runCycle ?? spec.walkCycle) * scale,
    rest: restPose(nodes),
    pose: restPose(nodes),
    prop,
    base: prop ? prop.parent : null,
    mounts: {},
    mounted: null,
    length: spec.prop ? spec.prop.length * (height / spec.height) : 0,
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
    lookTime: 0,
    lookYaw: null,
    hips: hipsOf(bones),
    feet: BONES.feet.map(node),
    feetMirror: FEET_MIRROR,
    hitAge: Infinity,
    standUp: { ...STAND_UP, ...spec.standUp },
    knockTime: 0,
    knockWeight: 0,
    flipTime: Infinity,
    flipWeight: 0,
    sleepTime: 0,
    wakeTime: Infinity,
    wakeFrom: null,
    deadTime: 0,
    deadWeight: 0,
    aim: 0,
    puffAge: Infinity,
    swing: 0,
    swingTime: Infinity,
    attackTime: Infinity,
    attackWeight: 0,
    castTime: Infinity,
    castWeight: 0,
    attack: null,
    carried: spec.prop?.stow ? 'back' : 'hand',
    switching: null,
    draw: { ...DRAW, ...spec.prop?.draw },
    heldDir: null,
    chosenAttack: spec.attacks ? spec.attacks[0] : null,
    lastCarry: spec.prop?.stow ? 'back' : 'hand',
    groundShare: 0,
    dropped: false,
    grabbing: 0,
    bolt: spec.prop?.loads && prop ? createLoadedBolt(body.getScene()) : null,
    flame: null,
    handFlames: [],
    fist: new Map(),
    boneNode: node,
    shards: body.getChildMeshes().filter((child) => child.name === 'shards'),
    whole: body.getChildMeshes().filter((child) => child.skeleton && child.name !== 'shards'),
    rubble: null,
    standTime: Math.random() * 10,
    still: 1,
    guard: 0,
    eyes: body.getChildMeshes().filter((child) => child.name === 'eyes'),
    eyeGlows: [],
    eyeCharge: 0,
    bladeTip: null,
    stance: null,
    struck: true,
    snack,
    snackOffset: snack ? snackCenterOffset(snack) : null,
    sound: null,
    called: false,
    snoreIn: SNORE.first,
    sitWeight: 0,
    bite: { at: 0, next: randomIn(SNACK.rest), chew: 0 },
  };
  for (const shard of rig.shards) shard.setEnabled(false);
  if (spec.legs) rig.stance = measureLegs(rig, { up, fwd, side });
  if (prop) {
    const drawSide = side.clone();
    if (rig.near && named.spine) {
      refreshPath(rig.near.upper);
      if (Vector3.Dot(rig.near.upper.getAbsolutePosition().subtract(named.spine.getAbsolutePosition()), drawSide) < 0) drawSide.scaleInPlace(-1);
    }
    const frame = { up, fwd, side: drawSide };
    for (const [name, mount] of Object.entries(spec.prop.mounts)) {
      const anchor = named[mount.from];
      const owner = named[mount.on];
      if (!anchor || !owner) continue;
      const grip = anchor.getAbsolutePosition().add(bodyVector(frame, mount.at).scale(height));
      rig.mounts[name] = placeMount(owner, grip, bodyVector(frame, mount.axis), frame[mount.roll], mount.gripAt, rig.length);
    }
    if (rig.mounts[rig.carried]) useMount(rig, rig.carried);
    if (spec.prop.flame) rig.flame = createStaffFlame(prop, spec.prop.muzzleAt);
    if (spec.prop.fist) for (const [side, hand] of [['Right', rig.hands.near], ['Left', rig.hands.far]]) for (const [joint, turn] of closeFingers(bones, side, hand, spec.prop.fist)) rig.fist.set(joint, turn);
  }
  if (spec.eyeGlow) rig.eyeGlows = rig.eyes.map((eyes) => createEyeGlow(eyes, fwd, spec.eyeGlow));
  if (spec.handFlame) rig.handFlames = [rig.hands.near, rig.hands.far].filter(Boolean).map((hand) => createStaffFlame(hand.middle, 0, spec.handFlame));
  return rig;
}

function applyPose(rig) {
  for (const [node, pose] of rig.pose) {
    if (node.rotationQuaternion) node.rotationQuaternion.copyFrom(pose.rotation);
    else node.rotationQuaternion = pose.rotation.clone();
    node.position.copyFrom(pose.position);
  }
  for (const [node, turn] of rig.fist) node.rotationQuaternion.copyFrom(turn);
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
  return Vector3.TransformCoordinates(new Vector3(0, 1 - fromMouth / rig.length, 0), rig.prop.getWorldMatrix());
}

export function outward(rig, arm) {
  const out = arm.upper.getAbsolutePosition().subtract(rig.named.spine.getAbsolutePosition());
  out.y = 0;
  if (out.lengthSquared() > 1e-8) out.normalize();
  return out;
}

export function pole(rig, arm, frame) {
  const shoulder = arm.upper.getAbsolutePosition();
  return shoulder.add(frame.up.scale(-ELBOW_POLE.down * rig.height)).add(outward(rig, arm).scale(ELBOW_POLE.out * rig.height));
}

function aimArms(rig, frame) {
  if (!rig.prop || rig.mounted !== 'lips' || rig.aim < 0.01) return;
  const drop = frame.up.scale(-GRIP_DROP * rig.height);
  for (const [arm, along] of [[rig.near, NEAR_GRIP], [rig.far, FAR_GRIP]]) {
    if (!arm) continue;
    reachLimb(arm.upper, arm.lower, arm.hand, propPoint(rig, along * rig.height).add(drop), pole(rig, arm, frame), rig.aim);
  }
}

function swingPhase(rig, t) {
  const strike = t < 0 ? 0 : smoothStep(t / 0.12);
  const raise = t < 0 ? smoothStep((t + rig.spec.melee.windup) / rig.spec.melee.windup) : 1 - strike;
  return { raise, strike };
}

function swingArm(rig, frame, spots, weight, t) {
  const arm = rig.near;
  if (!arm || weight < 0.01) return;
  refreshPath(arm.hand);
  const shoulder = arm.upper.getAbsolutePosition();
  const out = outward(rig, arm);
  const { raise, strike } = swingPhase(rig, t);
  if (spots.lean && rig.named.spine) turnNodeAround(rig.named.spine, frame.side, weight * (spots.lean.forward * strike - spots.lean.back * raise));
  const at = (spot) => frame.up.scale(spot.up).add(frame.fwd.scale(spot.fwd)).add(out.scale(spot.out)).scale(rig.height);
  const target = shoulder.add(at(spots.raise).scale(raise)).add(at(spots.strike).scale(strike));
  reachLimb(arm.upper, arm.lower, arm.hand, target, pole(rig, arm, frame), weight);
  if (spots.wrist) turnNodeAround(arm.hand, frame.side, weight * (spots.wrist.forward * strike - spots.wrist.back * raise));
}


function updateCarry(rig, seconds, want) {
  if (!rig.prop || !rig.mounts[want] && want !== 'hand') return;
  if (want === 'ground' || rig.carried === 'ground' || !rig.spec.prop?.stow) {
    rig.carried = want;
    rig.switching = null;
    return;
  }
  if (!rig.switching && want !== rig.carried) rig.switching = { to: want, time: 0 };
  const change = rig.switching;
  if (!change) return;
  change.time += seconds;
  if (change.time >= (change.to === 'back' ? rig.draw.settle : rig.draw.reach)) rig.carried = change.to;
  if (change.time >= rig.draw.reach + rig.draw.settle) rig.switching = null;
}

function drawShare(rig) {
  const change = rig.switching;
  if (!change) return 0;
  const [reach, settle] = change.to === 'back' ? [rig.draw.settle, rig.draw.reach] : [rig.draw.reach, rig.draw.settle];
  return change.time < reach ? smoothStep(change.time / reach) : 1 - smoothStep((change.time - reach) / settle);
}

function drawArm(rig, frame) {
  const arm = rig.near;
  const back = rig.mounts.back;
  if (!rig.switching || !arm || !back) return;
  const grab = Vector3.TransformCoordinates(new Vector3(0, 1 - rig.draw.grab, 0), mountWorld(back));
  reachLimb(arm.upper, arm.lower, arm.hand, grab, pole(rig, arm, frame), drawShare(rig));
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

function holdSeat(rig, seated, idleOk) {
  const { action } = rig;
  if (seated && idleOk && rig.clips.sit && action.kind !== 'sit') {
    rig.action = { kind: 'sit', time: 0, duration: Infinity };
    return;
  }
  if (seated || action.kind !== 'sit' || action.duration !== Infinity) return;
  action.duration = action.time + (rig.clips.standUp ? rig.standUp.length - rig.standUp.fromSit : 0);
}

function actionLayers(rig) {
  const { clips, action } = rig;
  rig.sitWeight = 0;
  const loop = (clip, time) => (clip ? time % clip.duration : 0);
  if (action.kind === 'look') return [{ clip: clips.look, time: action.time, weight: rig.actionWeight, inPlace: true }];
  if (action.kind === 'fidget') return [{ clip: clips.fidget, time: loop(clips.fidget, action.time), weight: rig.actionWeight, inPlace: true }];
  if (action.kind !== 'sit' || !clips.sit) return [];
  const { length, fromSit } = rig.standUp;
  const rise = clips.standUp ? length - fromSit : 0;
  const standFrom = action.duration - rise;
  const standing = action.time > standFrom ? smoothStep((action.time - standFrom) / KNOCK.cross) : 0;
  rig.sitWeight = rig.actionWeight * (1 - standing);
  return [
    ...seamlessLoop(clips.sit, action.time, rig.actionWeight * (1 - standing)),
    { clip: clips.standUp, time: fromSit + Math.max(0, action.time - standFrom), weight: rig.actionWeight * standing, inPlace: true },
  ];
}

function seamlessLoop(clip, time, weight) {
  const length = clip.duration;
  const overlap = Math.min(LOOP_SEAM, length / 3);
  if (time < length - overlap) return [{ clip, time, weight, inPlace: true }];
  const cycle = (time - (length - overlap)) % (length - overlap);
  if (cycle >= overlap) return [{ clip, time: cycle, weight, inPlace: true }];
  const share = smoothStep(cycle / overlap);
  return [
    { clip, time: length - overlap + cycle, weight, inPlace: true },
    { clip, time: cycle, weight: weight * share, inPlace: true },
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
    { clip: clips.standUp, time: standUpTime(rig.standUp, rig.knockTime - KNOCK_FALL_SECONDS), weight: rig.knockWeight * up, inPlace: true },
  ];
}

function lieDown(rig, seconds) {
  if (rig.spec.sleepClip) return { settle: smoothStep(seconds / SLEEP.settle), time: seconds, sit: 1 };
  return {
    sit: smoothStep(seconds / SLEEP.sit),
    stretch: smoothStep((seconds - SLEEP.sit) / SLEEP.stretch),
    lie: smoothStep((seconds - SLEEP.sit - SLEEP.stretch) / SLEEP.lie),
  };
}

function sleepLayers(rig, asleep) {
  const { clips } = rig;
  const weights = asleep ? lieDown(rig, rig.sleepTime) : rig.wakeTime < SLEEP.rise ? rig.wakeFrom : null;
  if (!weights) return [];
  if (rig.spec.sleepClip) {
    const clip = clips.sleep;
    const [rampFrom, rampTo] = rig.spec.sleepRaiseRamp;
    const raise = rig.spec.sleepRaise * smoothStep((weights.time - rampFrom) / (rampTo - rampFrom));
    return [{ clip, time: clip ? Math.min(clip.duration, weights.time) : 0, weight: weights.settle, inPlace: true, raise }];
  }
  return [
    { clip: clips.sit, time: 0, weight: weights.sit, inPlace: true, dropShare: weights.sit },
    { clip: clips.standUp, time: 0, weight: weights.stretch, inPlace: true },
    { clip: clips.sleep, time: 0, weight: weights.lie, inPlace: true, raise: rig.spec.sleepRaise },
  ];
}

function sleptDown(rig) {
  return rig.spec.sleepClip ? rig.sleepTime > rig.spec.groundAfter : rig.sleepTime > SLEEP.sit + SLEEP.stretch * 0.5;
}

function wakeLayers(rig) {
  const clip = rig.clips.standUp;
  if (!clip) return [];
  const { length, wakeRate } = rig.standUp;
  const seconds = SLEEP.rise + length / wakeRate;
  if (!(rig.wakeTime < seconds)) return [];
  const weight = smoothStep(rig.wakeTime / SLEEP.rise) * (1 - smoothStep((rig.wakeTime - (seconds - SLEEP.fade)) / SLEEP.fade));
  return [{ clip, time: Math.min(length, Math.max(0, rig.wakeTime - SLEEP.rise) * wakeRate), weight, inPlace: true }];
}

export function swingShare(span, t) {
  return Math.min(1, Math.max(0, 1 + t / span.swing)) ** SWING_EASE;
}

function spanTime(span, t) {
  if (span.raised && t < 0) {
    if (t > -span.swing) return span.raised + swingShare(span, t) * (span.strike - span.raised);
    const left = Math.min(1, (-t - span.swing) / (span.windup - span.swing));
    return span.from + (1 - left * left) * (span.raised - span.from);
  }
  if (t < 0) return span.from + Math.max(0, 1 + t / span.windup) * (span.strike - span.from);
  if (span.lift) return span.strike;
  return Math.min(span.to, span.strike + (t / span.recover) * (span.to - span.strike));
}

export function spanSettle(span, t) {
  const settle = span.lift || span.recover * ATTACK_SETTLE;
  return t > 0 ? 1 - smoothStep((t - span.recover + settle) / settle) : 1;
}

function flipLayers(rig) {
  const flip = rig.spec.flip;
  const clip = rig.clips.flip;
  if (!flip || !clip || rig.flipWeight < 0.001) return [];
  const share = Math.min(1, rig.flipTime / flip.seconds);
  return [{ clip, time: flip.from + share * (flip.to - flip.from), weight: rig.flipWeight, inPlace: true }];
}

function attackLayers(rig) {
  const attack = rig.chosenAttack;
  const clip = attack ? rig.clips[attack.clip] : null;
  if (!clip || rig.attackWeight < 0.001) return [];
  return [{ clip, time: spanTime(attack, rig.attackTime), weight: rig.attackWeight * spanSettle(attack, rig.attackTime), inPlace: true }];
}

function castLayers(rig) {
  const cast = rig.activeCast || rig.spec.cast;
  const clip = cast ? rig.clips[cast.clip] : null;
  if (!clip || rig.castWeight < 0.001) return [];
  return [{ clip, time: spanTime(cast, rig.castTime), weight: rig.castWeight * (cast.amount ?? 1) * spanSettle(cast, rig.castTime), inPlace: true }];
}

function lookLayer(rig) {
  const clip = rig.clips.look;
  const time = !clip ? 0 : (rig.spec.lookSpin ? rig.lookTime : rig.time) % clip.duration;
  return { clip, time, weight: rig.lookWeight, inPlace: true };
}

function hipYaw(rig) {
  const { left, right } = rig.hips;
  refreshPath(left);
  refreshPath(right);
  const across = right.getAbsolutePosition().subtract(left.getAbsolutePosition());
  return Math.atan2(across.x, across.z);
}

function spinTurn(rig, searching, wrapped) {
  if (!rig.spec.lookSpin || !rig.hips) return 0;
  const yaw = hipYaw(rig);
  let turn = 0;
  if (wrapped && rig.lookYaw !== null) {
    turn = rig.lookYaw - yaw;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
  }
  rig.lookYaw = searching ? yaw : null;
  return turn;
}

function pose(rig, dt, info) {
  if (!rig) return { bob: 0 };
  const { spec } = rig;
  const mode = info && info.mode ? info.mode : 'idle';
  const moving = Boolean(info && info.moving);
  const turning = Boolean(info && info.turning);
  const seconds = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const dead = mode === 'dead';
  const knocked = mode === 'knocked';
  const aims = spec.prop?.name === 'blowgun' || Boolean(spec.prop?.aims);
  rig.time += seconds;
  if (info && info.attack) rig.attack = info.attack;

  if (mode !== rig.lastMode) {
    if (mode === 'windup' && rig.attack !== 'shot') {
      if (spec.attacks) rig.chosenAttack = spec.attacks[info && Number.isInteger(info.attackIndex) ? info.attackIndex : 0] || spec.attacks[0];
      const windup = rig.chosenAttack ? rig.chosenAttack.windup : spec.melee.windup;
      rig.swingTime = -windup;
      rig.attackTime = -windup;
      rig.called = false;
      rig.struck = false;
    }
    if (mode === 'windup' && rig.attack === 'shot' && spec.cast) {
      rig.activeCast = info.cast || spec.cast;
      rig.castTime = -rig.activeCast.windup;
    }
    if (mode === 'recover' && rig.lastMode === 'windup' && rig.attack === 'shot') rig.puffAge = 0;
    if (mode === 'alert' || mode === 'ward') rig.alertTime = 0;
    if (knocked) rig.knockTime = 0;
    if (mode === 'flip') rig.flipTime = 0;
    if (rig.lastMode === 'sleep') {
      rig.wakeFrom = lieDown(rig, rig.sleepTime);
      rig.wakeTime = rig.wakeFrom.sit > SLEEP.wakeFrom ? 0 : Infinity;
    }
    rig.lastMode = mode;
  }
  rig.swingTime += seconds;
  rig.attackTime += seconds;
  rig.castTime += seconds;
  rig.puffAge += seconds;
  rig.alertTime += seconds;
  const knockBefore = knockClipTime(rig.knockTime);
  const deadBefore = rig.deadTime;
  rig.knockTime = knocked ? rig.knockTime + seconds : 0;
  rig.wakeTime += seconds;
  rig.flipTime += seconds;
  rig.deadTime = dead ? rig.deadTime + seconds : 0;
  const crumble = rig.shards.length ? spec.crumble : null;
  const landAt = crumble ? crumble.after : LANDING.dead;
  const landed = knocked && knockBefore < LANDING.knock && knockClipTime(rig.knockTime) >= LANDING.knock;
  if (landed || (dead && deadBefore < landAt && rig.deadTime >= landAt)) rig.sound = 'fall';
  if (info && info.hit && !dead && !knocked) {
    rig.hitAge = 0;
    rig.heavyHit = mode === 'flinch' || mode === 'stunned';
  }
  rig.hitAge += seconds;

  const travelled = moving && Number.isFinite(info && info.moved) ? Math.max(0, info.moved) : 0;
  rig.speed = approach(rig.speed, seconds > 0 ? travelled / seconds : 0, seconds, SPEED_FOLLOW);
  const stepping = !dead && !knocked && mode !== 'flip' && (moving || turning);
  rig.loco = approach(rig.loco, stepping ? (moving ? 1 : TURN_SWING) : 0, seconds, LOCO_FOLLOW);
  rig.run = approach(rig.run, Math.min(1, Math.max(0, (rig.speed - RUN_FROM) / (RUN_TO - RUN_FROM))), seconds, RUN_FOLLOW);
  const cycle = rig.walkCycle + (rig.runCycle - rig.walkCycle) * rig.run;
  const turnStep = !moving && stepping ? TURN_CYCLE * seconds : 0;
  rig.phase = (rig.phase + (rig.speed * seconds) / Math.max(0.01, cycle) + turnStep) % 1;

  const melee = rig.attack !== 'shot' && (mode === 'windup' || mode === 'recover');
  const casting = Boolean(spec.cast) && rig.attack === 'shot' && (mode === 'windup' || mode === 'recover');
  const ready = rig.carried === 'hand' && !rig.switching;
  const shooting = aims && ready && rig.attack === 'shot' && (mode === 'windup' || (mode === 'recover' && rig.puffAge < AIM_HOLD + PUFF.rise));
  rig.aim = approach(rig.aim, !dead && !knocked && shooting ? 1 : 0, seconds, AIM_FOLLOW);
  const pickup = spec.prop?.pickup;
  const standing = rig.knockTime - KNOCK_FALL_SECONDS;
  const pickedUp = Boolean(pickup) && knocked && standing >= pickup.at;
  rig.grabbing = pickup && knocked ? smoothStep(1 + (standing - pickup.at) / pickup.reach) : 0;
  rig.guard = approach(rig.guard, !dead && (!knocked || pickedUp) && (mode !== 'alert' || spec.prop?.twoHanded) && info?.engaged ? 1 : 0, seconds, GUARD_FOLLOW);
  rig.swing = approach(rig.swing, !dead && !knocked && melee && !spec.attacks ? 1 : 0, seconds, FAST_BLEND);
  rig.standTime += seconds * (spec.still ? spec.still.rate + (1 - spec.still.rate) * rig.guard : 1);
  rig.attackWeight = approach(rig.attackWeight, !dead && !knocked && melee && spec.attacks ? 1 : 0, seconds, FAST_BLEND);
  rig.castWeight = approach(rig.castWeight, !dead && !knocked && casting ? 1 : 0, seconds, FAST_BLEND);
  rig.alertWeight = approach(rig.alertWeight, mode === 'alert' || mode === 'ward' ? 1 - smoothStep((rig.alertTime - spec.shout.to + spec.shout.from) / 0.5) : 0, seconds, BLEND);
  const searching = mode === 'confused' && !moving;
  rig.lookWeight = approach(rig.lookWeight, searching ? 1 : 0, seconds, BLEND);
  const lookBefore = rig.lookTime;
  rig.lookTime = searching ? rig.lookTime + seconds : 0;
  const lookClip = rig.clips.look;
  const wrapped = Boolean(lookClip) && searching && Math.floor(rig.lookTime / lookClip.duration) > Math.floor(lookBefore / lookClip.duration);
  rig.knockWeight = approach(rig.knockWeight, knocked ? 1 : 0, seconds, FAST_BLEND);
  rig.flipWeight = approach(rig.flipWeight, mode === 'flip' ? 1 : 0, seconds, FAST_BLEND);
  rig.deadWeight = approach(rig.deadWeight, dead ? 1 : 0, seconds, FAST_BLEND);
  const asleep = mode === 'sleep';
  rig.sleepTime = asleep ? rig.sleepTime + seconds : 0;
  if (asleep && sleptDown(rig)) {
    rig.snoreIn -= seconds;
    if (rig.snoreIn <= 0) {
      rig.snoreIn = randomIn(SNORE.gap);
      rig.sound = 'snore';
    }
  } else rig.snoreIn = SNORE.first;
  const call = rig.chosenAttack && rig.chosenAttack.call;
  if (call && !rig.called && mode === 'windup' && rig.attack !== 'shot' && rig.attackTime < 0 && spanTime(rig.chosenAttack, rig.attackTime) >= call.at) {
    rig.called = true;
    rig.sound = call.sound;
  }

  const idleOk = !dead && !knocked && !moving && !turning && mode === 'idle' && !(info && info.engaged);
  rig.still = approach(rig.still, idleOk ? 1 : 0, seconds, STILL_FOLLOW);
  holdSeat(rig, Boolean(info && info.sit), idleOk);
  updateAction(rig, seconds, idleOk, Boolean(info && info.leaving));
  const actions = actionLayers(rig);

  const calm = !(info && info.engaged) && ['idle', 'roam', 'confused'].includes(mode);
  const stowed = spec.prop?.stow && (mode === 'alert' ? rig.alertTime < spec.prop.drawAt : calm);
  const resting = (asleep && sleptDown(rig)) || rig.sitWeight > 0.5;
  const want = resting ? 'ground' : stowed || (asleep && spec.prop?.stow) ? 'back' : 'hand';
  rig.dropped = Boolean(spec.prop?.drops) && (crumble && dead ? rig.deadTime >= crumble.after : (dead || (knocked && !pickedUp)) && rig.lastCarry !== 'back');
  updateCarry(rig, seconds, rig.dropped ? 'ground' : pickedUp ? 'hand' : dead || knocked ? rig.carried : want);
  if (rig.carried !== 'ground') rig.lastCarry = rig.carried;
  rig.groundShare = rig.carried === 'ground' ? Math.min(1, rig.groundShare + seconds / GROUND_BLEND) : Math.max(0, rig.groundShare - seconds / (pickup ? pickup.lift : GROUND_BLEND));
  if (rig.flame) rig.flame.set(staffCharge(rig), !dead);
  for (const flame of rig.handFlames) flame.set(Math.max(staffCharge(rig), rig.alertWeight), !dead);
  if (rig.eyeGlows.length) {
    const charging = melee && rig.attackTime < 0 ? smoothStep(1 + rig.attackTime / rig.chosenAttack.windup) : 0;
    rig.eyeCharge = approach(rig.eyeCharge, charging, seconds, EYE_FOLLOW);
    for (const glow of rig.eyeGlows) glow.set(rig.eyeCharge);
  }
  for (const eye of rig.eyes) eye.setEnabled(!dead || rig.deadTime < landAt);
  const bite = rig.snack ? biteShare(rig, seconds) : 0;
  const applyBones = (elapsed) => crumble && dead && rig.deadTime >= crumble.after ? fallApart(rig, crumble) : poseBones(rig, elapsed, { actions, asleep, ready, searching, wrapped, bite });
  const result = {
    bob: 0,
    trailNode: rig.carried === 'hand' ? rig.prop : null,
    swinging: melee && rig.attackTime > TRAIL_WINDOW[0] && rig.attackTime < TRAIL_WINDOW[1],
    sound: rig.sound,
    turn: 0,
  };
  rig.sound = null;
  const spinning = spec.lookSpin && (searching || rig.lookYaw !== null);
  if (info?.unseen && !melee && !casting && !shooting && !spinning) result.applyBones = () => applyBones(REVEAL_SECONDS);
  else result.turn = applyBones(seconds);
  if (melee && !rig.struck && rig.attackTime >= 0) {
    rig.struck = true;
    if (!result.applyBones && rig.bladeTip && rig.chosenAttack.impact) result.impact = { ...rig.bladeTip, scale: rig.chosenAttack.impact };
  }
  return result;
}

function fallApart(rig, crumble) {
  if (rig.rubble?.done) return 0;
  if (!rig.rubble) {
    rig.rubble = crumble.start(rig, frameNow(rig));
    for (const part of rig.whole) part.setEnabled(false);
    for (const shard of rig.shards) shard.setEnabled(true);
  }
  rig.rubble.done = crumble.move(rig.rubble, rig.deadTime - crumble.after) && rig.groundShare >= 1;
  blendToGround(rig);
  return 0;
}

function poseBones(rig, seconds, { actions, asleep, ready, searching, wrapped, bite }) {
  const { spec, clips } = rig;
  const blowgun = spec.prop?.name === 'blowgun';
  const staff = spec.prop?.name === 'staff';
  const loop = (clip, time) => (clip ? time % clip.duration : 0);
  const hit = spec.hit;
  const stance = spec.still?.stance;
  const hitWeight = rig.hitAge < hit.seconds
    ? smoothStep(rig.hitAge / hit.rise) * (1 - smoothStep((rig.hitAge - hit.seconds * 0.5) / (hit.seconds * 0.5)))
    : 0;
  blendPose(rig.rest, rig.pose, [
    { clip: clips.stand, time: loop(clips.stand, rig.standTime), weight: 1, inPlace: true },
    { clip: clips.stand, time: stance?.time, weight: stance?.weight, inPlace: true },
    ...actions,
    { clip: clips.walk, time: loop(clips.walk, rig.phase * (clips.walk ? clips.walk.duration : 0)), weight: rig.loco },
    { clip: clips.run, time: loop(clips.run, rig.phase * (clips.run ? clips.run.duration : 0)), weight: rig.loco * rig.run },
    { clip: clips.shout, time: spec.shout.from + rig.alertTime, weight: rig.alertWeight * (spec.shout.amount ?? 1), inPlace: true },
    lookLayer(rig),
    ...attackLayers(rig),
    ...castLayers(rig),
    { clip: clips.hit, time: hit.from + rig.hitAge, weight: hitWeight * (rig.heavyHit ? 1 : (hit.amount ?? 1) * (1 - rig.aim) * (1 - HIT_DURING_ATTACK * Math.max(rig.attackWeight, rig.castWeight))), inPlace: true },
    ...knockLayers(rig),
    ...flipLayers(rig),
    ...sleepLayers(rig, asleep),
    ...wakeLayers(rig),
    { clip: clips.dead, time: clips.dead ? Math.min(clips.dead.duration, rig.deadTime) : 0, weight: rig.deadWeight, inPlace: true },
  ]);
  applyPose(rig);
  const turn = spinTurn(rig, searching, wrapped);

  const holding = rig.lastCarry;
  const frame = frameNow(rig);
  if (spec.legs) plantLegs(rig, frame);
  if (spec.still) for (const [name, angle] of Object.entries(spec.still.slump)) if (rig.named[name]) turnNodeAround(rig.named[name], frame.side, angle * rig.still);
  if (blowgun) {
    if (rig.named.neck) turnNodeAround(rig.named.neck, frame.side, -AIM_LIFT * rig.aim);
    puff(rig, frame);
    if (rig.aim > 0.001 && ready) holdTowardLips(rig, frame);
    else if (rig.groundShare < 1) useMount(rig, holding);
    aimArms(rig, frame);
    swingArm(rig, frame, SWING, rig.swing, rig.swingTime);
    drawArm(rig, frame);
  } else if (spec.prop?.hold) {
    if (rig.groundShare < 1) spec.prop.hold(rig, frame, seconds);
  } else if (staff && holding === 'hand' && rig.groundShare < 1) {
    holdStaff(rig, frame, seconds);
  } else if (holding === 'hand' && rig.groundShare < 1) {
    stabArm(rig, frame);
    holdSpear(rig, frame, seconds);
  }
  blendToGround(rig);
  eatSnack(rig, frame, bite);
  if (spec.prop?.grip) spec.prop.grip(rig, frame);
  else guideToGround(rig, frame);
  return turn;
}

function snackCenterOffset(snack) {
  refreshPath(snack);
  const bounds = snack.getHierarchyBoundingVectors(true);
  const center = bounds.min.add(bounds.max).scale(0.5);
  const inverse = Matrix.Invert(snack.parent ? snack.parent.getWorldMatrix() : Matrix.Identity());
  return Vector3.TransformCoordinates(center, inverse).subtract(snack.position);
}

function biteShare(rig, seconds) {
  const bite = rig.bite;
  if (rig.sitWeight < SNACK.show) {
    bite.at = 0;
    return 0;
  }
  bite.at += seconds;
  const lift = smoothStep((bite.at - bite.next) / SNACK.lift);
  if (!bite.chew && lift >= 1) {
    bite.chew = randomIn(SNACK.chew);
    rig.sound = 'eat';
  }
  const drop = bite.chew ? smoothStep((bite.at - bite.next - SNACK.lift - bite.chew) / SNACK.lift) : 0;
  if (drop >= 1) {
    bite.at = 0;
    bite.next = randomIn(SNACK.rest);
    bite.chew = 0;
  }
  return lift * (1 - drop);
}

function eatSnack(rig, frame, share) {
  const { snack } = rig;
  if (!snack) return;
  const weight = rig.mounts.ground ? rig.sitWeight * smoothStep((rig.groundShare - SET_DOWN.release) / (1 - SET_DOWN.release)) : rig.sitWeight;
  snack.setEnabled(weight >= SNACK.show);
  if (weight < SNACK.show || !rig.named.face || !rig.named.spine) return;
  const at = (anchor, parts) => anchor.getAbsolutePosition().add(bodyVector(frame, parts).scale(rig.height));
  refreshPath(rig.named.face);
  const mouth = at(rig.named.face, SNACK.mouth);
  const chew = Math.max(0, share - 0.9) * 10 * Math.sin(rig.time * Math.PI * 2 * SNACK.munch.rate) * SNACK.munch.amount * rig.height;
  const center = Vector3.Lerp(at(rig.named.spine, SNACK.lap), mouth, share).add(frame.up.scale(chew));
  refreshPath(rig.base);
  const local = Vector3.TransformCoordinates(center, Matrix.Invert(rig.base.getWorldMatrix())).subtract(rig.snackOffset);
  snack.parent = rig.base;
  snack.position.copyFrom(local);
  const radius = (SNACK.size * (rig.height / rig.spec.height)) / 2;
  for (const [arm, hand] of [[rig.near, rig.hands.near], [rig.far, rig.hands.far]]) {
    if (arm) graspBall(rig, arm, hand, center, radius, frame, weight);
  }
}

function muzzle(rig) {
  if (rig && rig.handFlames.length) {
    const palm = palmCenter(rig.hands.near);
    return { x: palm.x, y: palm.y, z: palm.z };
  }
  if (!rig || !rig.prop) return null;
  refreshPath(rig.prop);
  const at = rig.spec.prop.muzzleAt;
  const tip = at ? Vector3.TransformCoordinates(new Vector3(0, at, 0), rig.prop.getWorldMatrix()) : rig.prop.getAbsolutePosition();
  return { x: tip.x, y: tip.y, z: tip.z };
}

function dozing(rig) {
  const down = rig.spec.sleepClip ? rig.spec.groundAfter : SLEEP.sit + SLEEP.stretch + SLEEP.lie;
  return rig.sleepTime > down + DOZE_AFTER;
}

function busy(rig) {
  return Boolean(rig && rig.action && rig.action.kind !== 'rest');
}

function sitting(rig) {
  return Boolean(rig && rig.action && rig.action.kind === 'sit');
}

export function createGoblinRig(spec) {
  return {
    build: (mesh, skeleton, animationGroups, held = {}) => build(spec, mesh, skeleton, animationGroups, held),
    pose,
    busy,
    sitting,
    dozing,
    muzzle,
    meshes: (rig) => (rig.bolt ? rig.bolt.bolt.getChildMeshes() : []),
    summary(rig) {
      if (!rig) return 'bez kostry';
      return `animací ${Object.keys(rig.clips).length}/${Object.keys(spec.clips).length}, zbraň ${rig.prop ? 'ano' : spec.prop ? 'chybí' : 'nemá'}, ruce ${rig.near && rig.far ? 'obě' : 'chybí'}`;
    },
  };
}
