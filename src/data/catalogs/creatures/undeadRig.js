// Společné věci nemrtvých (kostlivec s mečem, kostlivec s kuší, lich): data v UNDEAD_BASE a úchopy jejich zbraní.
// Pohyb mají společný s gobliny (goblinRig.js); tady se jen skládá, jak nosí a tasí obouruční meč a jak drží kuši oběma rukama.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { reachLimb, refreshPath, turnNodeAround, turnNodeToward } from '../../../utils/proceduralRig.js';
import {
  GOBLIN_BASE, attachTo, bodyVector, mountWorld, outward, palmAcross, palmCenter, palmNormal, placeMount, pole, putWorld, smoothStep, spanSettle, swingShare, useMount,
} from './goblinRig.js';

export const UNDEAD_MODEL_HEIGHT = 1.9;
const PASSES = 2;
const SHAFT = 0.012;
const SWORD = {
  right: 0.215,
  left: 0.115,
  back: { angle: 4.6, aside: -0.45 },
  over: { up: 0.25, fwd: 0.05, out: 0.02 },
  reaching: { up: 0.15, fwd: 0.04, out: 0.05 },
  lifted: { fwd: 0.25, up: 0.25, out: 0.3 },
  guard: { angle: 1.05, lean: -0.2, palm: { fwd: 0.2, up: -0.2, out: -0.09 } },
  follow: 14,
  attackFollow: 90,
  raise: { from: 0.05, span: 0.1 },
  reach: 1.05,
  stretch: 0.92,
  sink: 0.02,
  pressSeconds: 0.06,
  plane: { side: 1 },
};
const CROSSBOW = {
  right: 0.38,
  left: 0.66,
  stock: 0.01,
  slant: { back: 0.32, aimed: -0.46, down: 0.95 },
  under: 0.028,
  reach: 0.95,
  elbow: { up: -0.36, fwd: 0.08, out: 0.16 },
  calm: { dir: { fwd: 0.5, up: -0.85, out: -0.05 }, palm: { fwd: 0.07, up: -0.28, out: 0.05 } },
  ready: { dir: { fwd: 1, up: -0.25, out: -0.3 }, palm: { fwd: 0.15, up: -0.17, out: -0.04 } },
  aim: { dir: { fwd: 1 }, palm: { fwd: 0.186, up: 0.025, out: -0.04 } },
  load: { dir: { fwd: 0.82, up: -0.24, out: -0.5 }, palm: { fwd: 0.17, up: -0.155, out: -0.075 } },
  kick: { back: 0.022, up: 0.095, seconds: 0.32 },
};
const PULL = [1.18, 1.8];
const QUIVER = [2.32, 2.42];
const RELOAD = {
  lower: [0.36, 0.92],
  raise: [3.25, 3.82],
  hand: [[0.72, 'grip'], [1.1, 'string'], [PULL[0], 'string'], [PULL[1], 'nut'], [1.9, 'nut'],
    [QUIVER[0], 'quiver'], [QUIVER[1], 'quiver'], [3.08, 'rail'], [3.17, 'rail'], [3.55, 'grip']],
  taken: QUIVER[0],
  laid: 3.12,
  string: 0.752,
  nut: 0.5,
  rail: { from: 0.53, top: 0.098 },
  over: 0.048,
  quiver: { fwd: -0.007, up: -0.212, out: 0.034 },
  tail: 0.08,
};

const HANGING = {
  wrist: { up: -1, fwd: 0.08, out: 0.13 },
  reach: 0.985,
  elbow: { fwd: -1, out: 0.35 },
  palm: { out: -1, fwd: -0.25 },
};

export const UNDEAD_STILL = { rate: 0.06, slump: { spine: 0.12, neck: 0.3 } };

export const UNDEAD_BASE = {
  yawOffset: GOBLIN_BASE.yawOffset,
  resistances: { blunt: -30, slashing: 15, piercing: 40, ice: 50 },
  knockdown: GOBLIN_BASE.knockdown,
  flinch: { seconds: 0.5, cooldown: 6 },
  slopeTilt: 0,
  confusedSeconds: 7,
  roamRadius: 3,
  deathRoll: 0,
  respawnDays: 10,
  idleSeconds: [25, 60],
  footprint: { kind: 'human', scale: 0.8 },
  defaultTier: 'adult',
};

function gripHand(rig, arm, hand, point, across, normal, frame, weight, elbow = pole(rig, arm, frame)) {
  if (weight < 0.01) return;
  let target = point;
  for (let pass = 0; pass < PASSES; pass += 1) {
    reachLimb(arm.upper, arm.lower, arm.hand, target, elbow, weight);
    turnNodeToward(hand.hand, palmAcross(hand), across, weight);
    const facing = normal.subtract(across.scale(Vector3.Dot(normal, across))).normalize();
    const now = palmNormal(hand);
    if (Vector3.Dot(now, facing) < 0) turnNodeToward(hand.hand, now, Vector3.Cross(across, now), weight);
    turnNodeToward(hand.hand, palmNormal(hand), facing, weight);
    target = target.add(point.subtract(palmCenter(hand)).scale(weight));
  }
}

function turnBetween(from, to, share) {
  const turn = Quaternion.FromUnitVectorsToRef(from, to, new Quaternion());
  const part = Quaternion.Slerp(Quaternion.Identity(), turn, share);
  return from.applyRotationQuaternion(part).normalize();
}

function follow(rig, goal, share) {
  rig.heldDir = rig.heldDir ? turnBetween(rig.heldDir, goal, Math.min(1, share)) : goal;
  return rig.heldDir;
}

function pressShare(rig, attack) {
  if (!attack?.impact || rig.attackTime < -SWORD.pressSeconds) return 0;
  return smoothStep(1 + rig.attackTime / SWORD.pressSeconds) * rig.attackWeight * spanSettle(attack, rig.attackTime);
}

function aboveGround(rig, from, dir, blade, pressed) {
  const lowest = (rig.body.getAbsolutePosition().y - SWORD.sink * rig.height - from.y) / blade;
  if (dir.y >= lowest && pressed < 0.001) return dir;
  const up = Math.max(-0.95, Math.min(0, lowest + Math.max(0, dir.y - lowest) * (1 - pressed)));
  const flat = Math.hypot(dir.x, dir.z);
  if (flat < 1e-4) return dir;
  const across = Math.sqrt(1 - up * up) / flat;
  return new Vector3(dir.x * across, up, dir.z * across);
}

function fromShoulder(rig, frame, out, spot) {
  return rig.near.upper.getAbsolutePosition().add(bodyVector({ ...frame, out }, spot).scale(rig.height));
}

function armLength(arm) {
  const elbow = arm.lower.getAbsolutePosition();
  return Vector3.Distance(arm.upper.getAbsolutePosition(), elbow) + Vector3.Distance(elbow, arm.hand.getAbsolutePosition());
}

function drawStage(rig) {
  const change = rig.switching;
  if (!change) return { onBack: 0, grip: 0 };
  const { reach, settle } = rig.draw;
  if (change.to === 'back') {
    return change.time < settle ? { onBack: smoothStep(change.time / settle), grip: 1 } : { onBack: 1, grip: 1 - smoothStep((change.time - settle) / reach) };
  }
  return change.time < reach ? { onBack: 1, grip: smoothStep(change.time / reach) } : { onBack: 1 - smoothStep((change.time - reach) / settle), grip: 1 };
}

function arc(from, middle, to, share) {
  const bend = middle.scale(2).subtract(from.add(to).scale(0.5));
  return Vector3.Lerp(Vector3.Lerp(from, bend, share), Vector3.Lerp(bend, to, share), share);
}

function overHead(rig, frame, out) {
  const between = rig.near.upper.getAbsolutePosition().add(rig.far.upper.getAbsolutePosition()).scale(0.5);
  return between.add(bodyVector({ ...frame, out }, SWORD.over).scale(rig.height));
}

function overShoulder(rig, arm, frame) {
  return arm.upper.getAbsolutePosition().add(bodyVector({ ...frame, out: outward(rig, arm) }, SWORD.reaching).scale(rig.height));
}

function liftedElbow(rig, arm, frame, share) {
  const high = arm.upper.getAbsolutePosition().add(bodyVector({ ...frame, out: outward(rig, arm) }, SWORD.lifted).scale(rig.height));
  return Vector3.Lerp(pole(rig, arm, frame), high, share);
}

function gripStowed(rig, frame, grip) {
  const world = mountWorld(rig.mounts.back);
  const dir = Vector3.TransformNormal(Vector3.Up(), world).normalize();
  for (const [arm, hand, along] of [[rig.near, rig.hands.near, SWORD.right], [rig.far, rig.hands.far, SWORD.left]]) {
    const inner = outward(rig, arm).scale(-1);
    const point = Vector3.TransformCoordinates(new Vector3(0, along, 0), world).subtract(inner.scale(SHAFT * rig.height));
    const way = arc(palmCenter(hand), overShoulder(rig, arm, frame), point, grip);
    gripHand(rig, arm, hand, way, dir.scale(-1), inner, frame, smoothStep(grip * 2.5), liftedElbow(rig, arm, frame, grip));
  }
}

function hangArm(rig, frame, arm, hand, weight) {
  if (weight < 0.001) return;
  refreshPath(arm.hand);
  const body = { ...frame, out: outward(rig, arm) };
  const shoulder = arm.upper.getAbsolutePosition().clone();
  const wrist = shoulder.add(bodyVector(body, HANGING.wrist).normalize().scale(armLength(arm) * HANGING.reach));
  reachLimb(arm.upper, arm.lower, arm.hand, wrist, shoulder.add(bodyVector(body, HANGING.elbow).scale(rig.height)), weight);
  refreshPath(hand.middle);
  const at = hand.hand.getAbsolutePosition();
  turnNodeToward(hand.hand, hand.middle.getAbsolutePosition().subtract(at), at.subtract(arm.lower.getAbsolutePosition()), weight);
  turnNodeToward(hand.hand, palmNormal(hand), bodyVector(body, HANGING.palm), weight);
}

function cutDirection(frame, angle, tilt) {
  const rise = Math.sin(angle);
  return bodyVector(frame, { fwd: Math.cos(angle), up: rise * Math.cos(tilt), side: rise * Math.sin(tilt) });
}

function swingCut(rig, frame, attack, swung) {
  if (!attack?.cut) return { blade: swung, share: 0 };
  const { from, to, tilt } = attack.cut;
  const time = rig.attackTime;
  if (time < -attack.swing) {
    const raised = smoothStep(1 - (-time - attack.swing) / (attack.windup - attack.swing));
    return { blade: turnBetween(swung, cutDirection(frame, from, tilt), raised), share: 0 };
  }
  const share = swingShare(attack, time);
  return { blade: cutDirection(frame, from + (to - from) * share, tilt), share };
}

function keptInCut(frame, attack, dir, weight) {
  if (!attack?.cut || weight < 0.001) return dir;
  const { tilt } = attack.cut;
  const angle = Math.asin(Math.max(-1, Math.min(1, dir.y / Math.cos(tilt))));
  return turnBetween(dir, cutDirection(frame, angle, tilt), weight);
}

function stretchArms(rig, frame, cut, weight) {
  if (weight < 0.001) return;
  const { near, far } = rig;
  const between = near.upper.getAbsolutePosition().add(far.upper.getAbsolutePosition()).scale(0.5);
  const goal = between.add(bodyVector(frame, cut.arms).normalize().scale(armLength(near) * SWORD.stretch));
  const wrist = near.hand.getAbsolutePosition();
  const hold = wrist.subtract(palmCenter(rig.hands.near));
  reachLimb(near.upper, near.lower, near.hand, Vector3.Lerp(wrist, goal.add(hold), weight), pole(rig, near, frame));
}

export function holdGreatsword(rig, frame, seconds) {
  const { near, far } = rig;
  const [right, left] = [rig.hands.near, rig.hands.far];
  if (!rig.prop || !near || !far || !right || !left) return;
  if (rig.lastCarry === 'back') {
    useMount(rig, 'back');
    rig.heldDir = null;
    hangArm(rig, frame, near, right, smoothStep(rig.still));
    hangArm(rig, frame, far, left, smoothStep(rig.still));
    const { grip } = drawStage(rig);
    if (grip > 0.001) gripStowed(rig, frame, grip);
    return;
  }
  refreshPath(near.hand);
  refreshPath(far.hand);
  const kept = 1 - rig.groundShare;
  const attack = rig.chosenAttack;
  const swing = rig.attackWeight * spanSettle(attack, rig.attackTime);
  const guard = smoothStep(rig.guard);
  const out = outward(rig, near);
  const swung = near.hand.getAbsolutePosition().subtract(far.hand.getAbsolutePosition()).normalize();
  const forearm = near.hand.getAbsolutePosition().subtract(near.lower.getAbsolutePosition()).normalize();
  const raised = smoothStep((near.hand.getAbsolutePosition().y - near.upper.getAbsolutePosition().y - SWORD.raise.from * rig.height) / (SWORD.raise.span * rig.height)) * (1 - rig.attackWeight);

  const drawn = drawStage(rig).onBack * (1 - swing);
  const steady = (rig.switching ? 1 : guard) * (1 - swing) * kept;
  const stowed = mountWorld(rig.mounts.back);

  const angle = SWORD.guard.angle + (SWORD.back.angle - SWORD.guard.angle) * drawn;
  const aside = SWORD.guard.lean + (SWORD.back.aside - SWORD.guard.lean) * drawn;
  const carried = frame.fwd.scale(Math.cos(angle)).add(frame.up.scale(Math.sin(angle))).add(out.scale(aside)).normalize();
  const sheathed = turnBetween(carried, Vector3.TransformNormal(Vector3.Up(), stowed).normalize(), drawn ** 4);
  const lifted = turnBetween(sheathed, forearm, raised * (1 - steady));
  const cut = swingCut(rig, frame, attack, swung);
  const goal = turnBetween(lifted, cut.blade, swing);
  const turned = follow(rig, goal, seconds * (SWORD.follow + (SWORD.attackFollow - SWORD.follow) * Math.max(swing, drawn)));
  const guarded = fromShoulder(rig, frame, out, SWORD.guard.palm);
  const grabbed = Vector3.TransformCoordinates(new Vector3(0, SWORD.right, 0), stowed).add(out.scale(SHAFT * rig.height));
  const path = drawn > 0.001 ? arc(guarded, overHead(rig, frame, out), grabbed, drawn) : guarded;
  gripHand(rig, near, right, path, turned.scale(-1), out.scale(-1), frame, steady, liftedElbow(rig, near, frame, smoothStep(drawn * 2)));
  stretchArms(rig, frame, attack?.cut, swing * cut.share);
  const gripped = () => palmCenter(right).add(palmNormal(right).scale(SHAFT * rig.height));
  let dir = turned;
  for (let pass = 0; pass < PASSES; pass += 1) {
    turnNodeToward(right.hand, palmAcross(right), dir.scale(-1), kept);
    const pressed = pressShare(rig, attack);
    dir = aboveGround(rig, gripped(), turned, rig.length * (1 - SWORD.right), pressed);
    if (pressed > 0.001) dir = keptInCut(frame, attack, dir, swing);
  }
  turnNodeToward(right.hand, palmAcross(right), dir.scale(-1), kept);
  const held = gripped();
  const center = Vector3.Lerp(held, path.subtract(out.scale(SHAFT * rig.height)), smoothStep(drawn * 4));
  const tip = center.add(dir.scale(rig.length * (1 - SWORD.right)));
  rig.bladeTip = { x: tip.x, z: tip.z, yaw: Math.atan2(dir.x, dir.z) };
  const plane = bodyVector(frame, SWORD.plane).normalize();
  const edge = Vector3.Lerp(Vector3.Cross(plane, dir), Vector3.TransformNormal(Vector3.Right(), stowed).normalize(), drawn);
  putWorld(rig, mountWorld(placeMount(rig.base, center, dir, edge.lengthSquared() > 0.01 ? edge : out, 1 - SWORD.right, rig.length)), 'hand');

  const hilt = center.subtract(dir.scale(rig.length * (SWORD.right - SWORD.left)));
  const short = Vector3.Distance(hilt, far.upper.getAbsolutePosition()) / (armLength(far) * SWORD.reach);
  const both = Math.max(steady, swing * kept) * (rig.switching ? 1 : 1 - smoothStep((short - 1) / 0.15));
  const inner = outward(rig, far).scale(-1);
  gripHand(rig, far, left, hilt.subtract(inner.scale(SHAFT * rig.height)), dir.scale(-1), inner, frame, both, liftedElbow(rig, far, frame, smoothStep(drawn * 2)));
}

function slideWithinReach(point, dir, shoulder, limit) {
  const from = point.subtract(shoulder);
  const along = Vector3.Dot(from, dir);
  const across = from.lengthSquared() - along * along;
  return Math.max(0, along - Math.sqrt(Math.max(0, limit * limit - across)));
}

function mixSpot(frame, spots) {
  const dir = Vector3.Zero();
  const palm = Vector3.Zero();
  for (const [spot, weight] of spots) {
    dir.addInPlace(bodyVector(frame, spot.dir).normalize().scale(weight));
    palm.addInPlace(bodyVector(frame, spot.palm).scale(weight));
  }
  return { dir: dir.normalize(), palm };
}

export function holdCrossbow(rig, frame) {
  const { near, far } = rig;
  if (!rig.prop || !near || !far) return;
  const { aim, load, calm } = crossbowShares(rig);
  const time = rig.puffAge;
  const pull = between([0.75, PULL[0]], time) - between(PULL, time);
  const kick = 1 - smoothStep(time / CROSSBOW.kick.seconds);
  const lean = 0.09 * aim + 0.13 * load + 0.16 * pull - 0.065 * kick;
  refreshPath(near.upper);
  const twist = 0.32 * aim * Math.sign(Vector3.Dot(outward(rig, near), frame.side));
  turnNodeAround(rig.named.spine, frame.up, twist);
  turnNodeAround(rig.named.spine, frame.side, lean);
  refreshPath(rig.named.neck);
  turnNodeAround(rig.named.neck, frame.up, -twist);
  turnNodeAround(rig.named.neck, frame.side, 0.32 * load - 0.1 * aim);
  refreshPath(near.hand);
  refreshPath(far.hand);
  const body = { ...frame, out: outward(rig, near) };
  const spot = mixSpot(body, [
    [CROSSBOW.calm, calm],
    [CROSSBOW.ready, 1 - aim - load - calm],
    [CROSSBOW.load, load],
    [CROSSBOW.aim, aim],
  ]);
  const dir = spot.dir.add(frame.up.scale(CROSSBOW.kick.up * kick)).normalize();
  const top = frame.up.subtract(dir.scale(Vector3.Dot(frame.up, dir)));
  if (top.lengthSquared() < 0.05) top.copyFrom(frame.fwd.scale(-1));
  top.normalize();
  const grip = near.upper.getAbsolutePosition().add(spot.palm.scale(rig.height)).subtract(frame.fwd.scale(CROSSBOW.kick.back * kick * rig.height));
  const axis = grip.subtract(top.scale(CROSSBOW.stock * rig.length));
  putWorld(rig, mountWorld(placeMount(rig.base, axis, dir, top, 1 - CROSSBOW.right, rig.length)), 'hand');
}

function crossbowShares(rig) {
  const load = between(RELOAD.lower, rig.puffAge) - between(RELOAD.raise, rig.puffAge);
  const aim = smoothStep(rig.aim ** 3) * (1 - load);
  return { aim, load, calm: (1 - aim - load) * (1 - smoothStep(rig.guard)) };
}

function between([from, to], time) {
  return smoothStep((time - from) / (to - from));
}

function keepInHand(rig) {
  const { near } = rig;
  refreshPath(near.hand);
  refreshPath(rig.prop);
  const world = rig.prop.getWorldMatrix().clone();
  const shoulder = near.upper.getAbsolutePosition();
  const away = Vector3.TransformCoordinates(new Vector3(0, CROSSBOW.right, 0), world).subtract(shoulder);
  const palm = Vector3.Distance(near.hand.getAbsolutePosition(), palmCenter(rig.hands.near));
  const over = away.length() - armLength(near) * CROSSBOW.reach - palm;
  if (over <= 0) return;
  world.setTranslation(world.getTranslation().subtract(away.normalize().scale(over)));
  putWorld(rig, world, 'blend');
}

function crossbowNow(rig, frame) {
  refreshPath(rig.prop);
  const world = rig.prop.getWorldMatrix();
  const dir = Vector3.TransformNormal(Vector3.Up(), world).normalize();
  const top = Vector3.TransformNormal(Vector3.Right(), world).normalize();
  const inner = Vector3.Cross(top, dir).normalize();
  if (Vector3.Dot(inner, outward(rig, rig.near)) > 0) inner.scaleInPlace(-1);
  const at = (along, height) => Vector3.TransformCoordinates(new Vector3(height, along, 0), world);
  return { frame, dir, top, inner, at };
}

const HAND_SPOTS = {
  grip(rig, { dir, top, inner, at, aim }) {
    const { back, aimed, down } = CROSSBOW.slant;
    return {
      point: at(CROSSBOW.right, CROSSBOW.stock).subtract(inner.scale(0.055 * rig.length)),
      across: dir.scale((back - aimed) * aim - back).subtract(top.scale(down)).normalize(),
      normal: inner,
    };
  },
  string: (rig, bow) => overStock(bow, RELOAD.string),
  nut: (rig, bow) => overStock(bow, RELOAD.nut),
  rail: (rig, bow) => overStock(bow, RELOAD.rail.from),
  quiver(rig, { frame }) {
    const out = outward(rig, rig.near);
    const across = frame.up.scale(-0.75).subtract(frame.fwd.scale(0.66)).normalize();
    return { point: fromShoulder(rig, frame, out, RELOAD.quiver), across, normal: out.scale(-1) };
  },
};

function overStock({ dir, top, inner, at }, along) {
  return { point: at(along, RELOAD.rail.top + RELOAD.over), across: inner.scale(-1).subtract(dir).normalize(), normal: top.scale(-1) };
}

function reloadSpot(rig, bow) {
  const time = rig.puffAge;
  const next = RELOAD.hand.findIndex(([at]) => at > time);
  if (next < 1) return HAND_SPOTS.grip(rig, bow);
  const [[from, before], [to, after]] = [RELOAD.hand[next - 1], RELOAD.hand[next]];
  const [start, end] = [HAND_SPOTS[before](rig, bow), HAND_SPOTS[after](rig, bow)];
  const share = between([from, to], time);
  const point = Vector3.Lerp(start.point, end.point, share);
  if (before !== after && before !== 'string') {
    const lift = before === 'quiver' ? 0.135 : 0.06;
    const arc = bow.frame.up.scale(lift).add(outward(rig, rig.near).scale(0.055));
    if (before === 'quiver') arc.addInPlace(bow.frame.fwd.scale(0.06));
    point.addInPlace(arc.scale(4 * share * (1 - share) * rig.height));
  }
  const basis = ({ across, normal }) => {
    const forward = Vector3.Cross(across, normal).normalize();
    return Quaternion.RotationQuaternionFromAxis(across, Vector3.Cross(forward, across), forward);
  };
  const turn = Quaternion.Slerp(basis(start), basis(end), share);
  return { point, across: Vector3.Right().applyRotationQuaternion(turn), normal: Vector3.Up().applyRotationQuaternion(turn) };
}

function prepareString(prop) {
  const [mesh] = prop.getChildMeshes();
  mesh.makeGeometryUnique();
  const stockEdge = 0.03;
  const stringEnd = 0.33;
  const rest = Float32Array.from(mesh.getVerticesData('position'));
  const bent = rest.slice();
  const strand = [];
  const moving = new Set();
  for (let i = 0; i < rest.length; i += 3) {
    const across = Math.abs(rest[i + 2]);
    if (across < stockEdge || across > stringEnd || Math.abs(rest[i + 1] - RELOAD.string) > 0.016) continue;
    moving.add(i / 3);
    const weight = (stringEnd - across) / (stringEnd - stockEdge);
    strand.push({ i, weight });
    bent[i + 2] -= Math.sign(rest[i + 2]) * stockEdge * weight;
    bent[i] += weight * (RELOAD.rail.top - 0.08);
  }
  const indices = mesh.getIndices();
  const faces = [];
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = indices.slice(i, i + 3);
    if (triangle.some(index => moving.has(index)) && triangle.some(index => Math.abs(rest[index * 3 + 2]) < stockEdge)) continue;
    faces.push(...triangle);
  }
  mesh.setIndices(faces);
  mesh.setVerticesData('position', bent, true);
  return { mesh, strand, rest, bent };
}

function drawString(rig) {
  rig.bowString ??= prepareString(rig.prop);
  const string = rig.bowString;
  const tension = 1 - between([0, 0.055], rig.puffAge) + between(PULL, rig.puffAge);
  if (tension === string.tension) return;
  string.tension = tension;
  const { mesh, strand, rest, bent } = string;
  for (const { i, weight } of strand) {
    bent[i + 1] = rest[i + 1] + weight * tension * (RELOAD.nut - RELOAD.string);
  }
  mesh.updateVerticesData('position', bent);
}

function placeBolt(rig, { frame, dir, top, at }) {
  if (!rig.bolt) return;
  const { bolt, length } = rig.bolt;
  const size = length * (rig.length / rig.spec.prop.length);
  const time = rig.puffAge;
  const loaded = time >= RELOAD.laid;
  bolt.setEnabled(loaded || (time >= RELOAD.taken && !rig.dropped));
  if (!loaded && time < RELOAD.taken) return;
  const raised = between([QUIVER[1], RELOAD.laid], time);
  const way = loaded ? dir : turnBetween(frame.up.scale(-1), dir, smoothStep(raised * 1.9));
  const rest = at(RELOAD.rail.from, RELOAD.rail.top);
  const tail = loaded ? rest : palmCenter(rig.hands.near).add(palmNormal(rig.hands.near).scale(RELOAD.over * rig.length));
  attachTo(bolt, placeMount(loaded ? rig.prop : rig.base, tail, way, Math.abs(Vector3.Dot(way, top)) < 0.9 ? top : frame.fwd, 1 - RELOAD.tail, size));
}

export function gripCrossbow(rig, frame) {
  const { near, far } = rig;
  const [right, left] = [rig.hands.near, rig.hands.far];
  if (!rig.prop || !near || !far || !right || !left) return;
  if (rig.grabbing > 0 && !rig.dropped) keepInHand(rig);
  const { calm, aim, load } = crossbowShares(rig);
  const bow = crossbowNow(rig, frame);
  bow.aim = aim;
  const { dir, top, inner, at } = bow;
  const kept = 1 - rig.groundShare;
  const lifting = rig.grabbing > 0;
  const spot = reloadSpot(rig, bow);
  const away = outward(rig, near);
  const draw = between([1.86, QUIVER[0]], rig.puffAge) - between([QUIVER[1], 2.98], rig.puffAge);
  const rightElbow = near.upper.getAbsolutePosition().add(bodyVector({ ...frame, out: away }, {
    out: 0.27 + 0.21 * load, up: -0.34 + 0.16 * draw, fwd: -0.22 * aim - 0.15 * load - 0.28 * draw,
  }).scale(rig.height));
  gripHand(rig, near, right, spot.point, spot.across, spot.normal, frame, Math.max(kept, rig.grabbing), rightElbow);
  const free = lifting ? 0 : calm * kept;
  hangArm(rig, frame, far, left, free * smoothStep(rig.still));
  const fore = at(CROSSBOW.left, -CROSSBOW.under);
  const wrist = fore.add(inner.scale(Vector3.Distance(left.hand.getAbsolutePosition(), palmCenter(left))));
  const back = slideWithinReach(wrist, dir, far.upper.getAbsolutePosition(), armLength(far) * CROSSBOW.reach);
  const elbow = far.upper.getAbsolutePosition().add(bodyVector({ ...frame, out: outward(rig, far) }, CROSSBOW.elbow).scale(rig.height));
  gripHand(rig, far, left, fore.subtract(dir.scale(back)), dir.scale(-1), top, frame, lifting ? smoothStep(kept * 2 - 1) : kept - free, elbow);
  drawString(rig);
  placeBolt(rig, bow);
}
