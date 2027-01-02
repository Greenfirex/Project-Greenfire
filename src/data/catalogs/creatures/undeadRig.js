// Společné věci nemrtvých (kostlivec s mečem, kostlivec s kuší, lich): data v UNDEAD_BASE a úchopy jejich zbraní.
// Pohyb mají společný s gobliny (goblinRig.js); tady se jen skládá, jak nosí a tasí obouruční meč a jak drží kuši oběma rukama.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { reachLimb, refreshPath, turnNodeToward } from '../../../utils/proceduralRig.js';
import {
  GOBLIN_BASE, bodyVector, mountWorld, outward, palmAcross, palmCenter, palmNormal, placeMount, pole, putWorld, smoothStep, spanSettle, swingPhase, useMount,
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
  sink: 0.02,
  pressSeconds: 0.06,
  plane: { side: 1 },
};
const CROSSBOW = {
  right: 0.34,
  left: 0.66,
  stock: 0.01,
  slant: { back: 0.55, down: 0.85 },
  under: 0.02,
  reach: 0.95,
  calm: { dir: { fwd: 0.6, up: -0.75, out: -0.35 }, palm: { fwd: 0.1, up: -0.27, out: -0.02 } },
  ready: { dir: { fwd: 1, up: -0.25, out: -0.3 }, palm: { fwd: 0.15, up: -0.17, out: -0.04 } },
  aim: { dir: { fwd: 1, up: -0.02 }, palm: { fwd: 0.17, up: -0.005, out: -0.05 } },
  raise: { dir: { fwd: 0.3, up: 1, out: 0.3 }, palm: { fwd: 0.08, up: -0.08, out: 0 } },
  strike: { dir: { fwd: 0.7, up: -0.1, out: -1 }, palm: { fwd: 0.27, up: -0.12, out: -0.06 } },
  kick: { back: 0.03, up: 0.12, seconds: 0.35 },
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

export function holdGreatsword(rig, frame, seconds) {
  const { near, far } = rig;
  const [right, left] = [rig.hands.near, rig.hands.far];
  if (!rig.prop || !near || !far || !right || !left) return;
  if (rig.lastCarry === 'back') {
    useMount(rig, 'back');
    rig.heldDir = null;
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
  const goal = turnBetween(lifted, swung, swing);
  const turned = follow(rig, goal, seconds * (SWORD.follow + (SWORD.attackFollow - SWORD.follow) * Math.max(swing, drawn)));
  const guarded = fromShoulder(rig, frame, out, SWORD.guard.palm);
  const grabbed = Vector3.TransformCoordinates(new Vector3(0, SWORD.right, 0), stowed).add(out.scale(SHAFT * rig.height));
  const path = drawn > 0.001 ? arc(guarded, overHead(rig, frame, out), grabbed, drawn) : guarded;
  gripHand(rig, near, right, path, turned.scale(-1), out.scale(-1), frame, steady, liftedElbow(rig, near, frame, smoothStep(drawn * 2)));
  const dir = aboveGround(rig, palmCenter(right), turned, rig.length * (1 - SWORD.right), pressShare(rig, attack));

  turnNodeToward(right.hand, palmAcross(right), dir.scale(-1), kept);
  const held = palmCenter(right).add(palmNormal(right).scale(SHAFT * rig.height));
  const center = Vector3.Lerp(held, path.subtract(out.scale(SHAFT * rig.height)), smoothStep(drawn * 4));
  const tip = center.add(dir.scale(rig.length * (1 - SWORD.right)));
  rig.bladeTip = { x: tip.x, z: tip.z, yaw: Math.atan2(dir.x, dir.z) };
  const plane = bodyVector(frame, (swing > 0.01 && attack && attack.plane) || SWORD.plane).normalize();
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

export function holdCrossbow(rig, frame, seconds) {
  const { near, far } = rig;
  const [right, left] = [rig.hands.near, rig.hands.far];
  if (!rig.prop || !near || !far || !right || !left) return;
  refreshPath(near.hand);
  refreshPath(far.hand);
  const kept = 1 - rig.groundShare;
  const out = outward(rig, near);
  const body = { ...frame, out };
  const { raise, strike } = swingPhase(rig, rig.swingTime);
  const guard = smoothStep(rig.guard);
  const aim = smoothStep(rig.aim);
  const rest = (1 - aim) * (1 - rig.swing);
  const spot = mixSpot(body, [
    [CROSSBOW.calm, rest * (1 - guard)],
    [CROSSBOW.ready, rest * guard + rig.swing * Math.max(0, 1 - raise - strike)],
    [CROSSBOW.aim, aim * (1 - rig.swing)],
    [CROSSBOW.raise, rig.swing * raise],
    [CROSSBOW.strike, rig.swing * strike],
  ]);
  const kick = rig.puffAge < CROSSBOW.kick.seconds ? 1 - smoothStep(rig.puffAge / CROSSBOW.kick.seconds) : 0;
  const dir = spot.dir.add(frame.up.scale(CROSSBOW.kick.up * kick)).normalize();
  const top = frame.up.subtract(dir.scale(Vector3.Dot(frame.up, dir)));
  if (top.lengthSquared() < 0.05) top.copyFrom(frame.fwd.scale(-1));
  top.normalize();
  const grip = near.upper.getAbsolutePosition().add(spot.palm.scale(rig.height)).subtract(frame.fwd.scale(CROSSBOW.kick.back * kick * rig.height));
  const axis = grip.subtract(top.scale(CROSSBOW.stock * rig.length));
  putWorld(rig, mountWorld(placeMount(rig.base, axis, dir, top, 1 - CROSSBOW.right, rig.length)), 'hand');
  const inner = Vector3.Cross(top, dir).normalize();
  if (Vector3.Dot(inner, out) > 0) inner.scaleInPlace(-1);
  const slant = dir.scale(-CROSSBOW.slant.back).subtract(top.scale(CROSSBOW.slant.down)).normalize();
  gripHand(rig, near, right, grip.subtract(inner.scale(SHAFT * rig.height)), slant, inner, frame, kept);
  const fore = axis.add(dir.scale((CROSSBOW.left - CROSSBOW.right) * rig.length)).subtract(top.scale(CROSSBOW.under * rig.length));
  const wrist = fore.add(inner.scale(Vector3.Distance(left.hand.getAbsolutePosition(), palmCenter(left))));
  const back = slideWithinReach(wrist, dir, far.upper.getAbsolutePosition(), armLength(far) * CROSSBOW.reach);
  gripHand(rig, far, left, fore.subtract(dir.scale(back)), dir.scale(-1), top, frame, kept);
}
