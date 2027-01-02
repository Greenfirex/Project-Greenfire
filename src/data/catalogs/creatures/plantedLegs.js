// Pevný postoj nemrtvého: obě chodidla stojí celou plochou na zemi a kolena i výška pánve se dopočítají podle toho, co tělo zrovna dělá.
// V klidu stojí nohy u sebe, v boji je jedna vepředu, při švihu s ní tvor krátce vykročí a přikrčí se. Při chůzi se postoj vypne a nohy vede animace.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { reachLimb, refreshPath, turnNodeAround, turnNodeToward } from '../../../utils/proceduralRig.js';
import { bodyVector, smoothStep, spanSettle } from './goblinRig.js';

const SIDES = ['Left', 'Right'];
const CALM = { ahead: 0.012, width: 1.05, bend: 0.012, toes: 0.16 };
const FIGHT = { ahead: 0.115, width: 1.35, bend: 0.045, toes: 0.3 };
const STEP = { early: 0.14, ahead: 0.07, lift: 0.045 };
const LUNGE = 0.055;
const STRAIGHT = 0.985;

const mix = (from, to, share) => from + (to - from) * share;

export function measureLegs(rig, frame) {
  const floor = rig.body.getAbsolutePosition();
  const along = (point, axis) => Vector3.Dot(point.subtract(floor), axis) / rig.height;
  const hips = rig.boneNode('Hips');
  const legs = SIDES.map((name) => {
    const [upper, lower, foot, toe] = ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map((part) => rig.boneNode(`${name}${part}`));
    if (!upper || !lower || !foot || !toe) return null;
    for (const node of [upper, lower, foot, toe]) refreshPath(node);
    const at = foot.getAbsolutePosition();
    const fall = (at.y - toe.getAbsolutePosition().y) / Math.max(1e-6, Vector3.Distance(at, toe.getAbsolutePosition()));
    return {
      front: upper === rig.hips[rig.spec.legs.front],
      upper,
      lower,
      foot,
      toe,
      side: along(upper.getAbsolutePosition(), frame.side),
      ankle: along(at, frame.up),
      fall,
      length: (Vector3.Distance(upper.getAbsolutePosition(), lower.getAbsolutePosition()) + Vector3.Distance(lower.getAbsolutePosition(), at)) / rig.height,
      across: Vector3.TransformNormal(frame.side, Matrix.Invert(foot.getWorldMatrix())),
    };
  });
  refreshPath(hips);
  const at = hips.getAbsolutePosition();
  return { hips, legs: legs.filter(Boolean), height: along(at, frame.up), ahead: along(at, frame.fwd) };
}

function swingStep(attack, time) {
  const from = -attack.swing - STEP.early;
  if (time < from) return { ahead: 0, lift: 0 };
  const share = time < 0 ? Math.min(1, (time - from) / (-from * 0.9)) : spanSettle(attack, time);
  return { ahead: smoothStep(share), lift: Math.sin(Math.PI * share) };
}

export function plantLegs(rig, frame) {
  const stance = rig.stance;
  const weight = smoothStep(1 - rig.loco * 2) * (1 - rig.deadWeight) * (1 - rig.knockWeight);
  if (!stance || weight < 0.001) return;
  const { height } = rig;
  const attack = rig.chosenAttack;
  const fight = smoothStep(Math.max(rig.guard, rig.alertWeight, rig.attackWeight, rig.castWeight));
  const step = attack?.swing && rig.attackWeight > 0.001 ? swingStep(attack, rig.attackTime) : { ahead: 0, lift: 0 };
  const struck = attack?.swing && rig.attackTime > -attack.swing ? rig.attackWeight * (rig.attackTime < 0 ? smoothStep(1 + rig.attackTime / attack.swing) : spanSettle(attack, rig.attackTime)) : 0;
  const floor = rig.body.getAbsolutePosition();
  const middle = floor.add(frame.fwd.scale(stance.ahead * height));
  const ahead = mix(CALM.ahead, FIGHT.ahead, fight);
  const toes = mix(CALM.toes, FIGHT.toes, fight);

  const spots = stance.legs.map((leg) => {
    const outward = Math.sign(leg.side) || 1;
    const way = leg.front ? 1 : -1;
    const fwd = way * ahead + (leg.front ? step.ahead * rig.attackWeight * STEP.ahead : 0);
    const turn = toes * (leg.front ? 0.4 : 1) * outward;
    return {
      leg,
      heading: bodyVector(frame, { fwd: Math.cos(turn), side: Math.sin(turn) }),
      target: middle.add(bodyVector(frame, {
        fwd,
        side: leg.side * mix(CALM.width, FIGHT.width, fight),
        up: leg.ankle + (leg.front ? step.lift * rig.attackWeight * STEP.lift : 0),
      }).scale(height)),
    };
  });

  const { hips } = stance;
  refreshPath(hips);
  const now = hips.getAbsolutePosition().clone();
  const goal = middle.add(frame.fwd.scale(struck * LUNGE * height));
  goal.y = floor.y + stance.height * height * (1 - mix(CALM.bend, FIGHT.bend, fight) - struck * (attack?.squat || 0));
  for (const { leg, target } of spots) {
    refreshPath(leg.upper);
    const joint = leg.upper.getAbsolutePosition().subtract(now).add(goal);
    const flat = Math.hypot(target.x - joint.x, target.z - joint.z);
    const reach = leg.length * height * STRAIGHT;
    goal.y = Math.min(goal.y, target.y + Math.sqrt(Math.max(0, reach * reach - flat * flat)) - (joint.y - goal.y));
  }
  const moved = Vector3.Lerp(now, goal, weight);
  hips.position.copyFrom(Vector3.TransformCoordinates(moved, Matrix.Invert(hips.parent.getWorldMatrix())));

  for (const { leg, target, heading } of spots) {
    const { rotationQuaternion: bent } = leg.toe;
    Quaternion.SlerpToRef(bent, rig.rest.get(leg.toe).rotation, weight, bent);
    refreshPath(leg.toe);
    const knee = leg.upper.getAbsolutePosition().add(heading.scale(height));
    reachLimb(leg.upper, leg.lower, leg.foot, target, knee, weight);
    refreshPath(leg.toe);
    const level = Math.sqrt(1 - leg.fall * leg.fall);
    turnNodeToward(leg.foot, leg.toe.getAbsolutePosition().subtract(leg.foot.getAbsolutePosition()), heading.scale(level).subtract(frame.up.scale(leg.fall)), weight);
    refreshPath(leg.foot);
    turnNodeToward(leg.foot, Vector3.TransformNormal(leg.across, leg.foot.getWorldMatrix()), Vector3.Cross(frame.up, heading).scale(Math.sign(Vector3.Dot(Vector3.Cross(frame.up, frame.fwd), frame.side))), weight);
  }
  if (struck > 0.001 && attack.straighten) turnNodeAround(rig.boneNode('Spine02'), frame.side, -attack.straighten * struck);
}
