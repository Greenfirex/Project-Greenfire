// Práce rukou lidské postavy z Meshy, kterou počítá kód místo animace — bušení kladivem do svislé stěny před postavou
// a nesení bedny v náručí. Pracuje jen s kostmi a vrátí, kde a jak má předmět být; samotný předmět vlastní scéna.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { closeFist, fistCenter, positionOf, between } from './rodHold.js';
import { reachLimb, refreshPath, turnNodeToward } from './proceduralRig.js';

const UP = Vector3.Up();
const BLOW = { length: 0.95, raise: 0.5, hit: 0.64, stay: 0.72 };
const BLOWS = [4, 6, 3, 5];
const BREATHER = 2.6;
const HAMMER_AT = {
  rest: { out: 0.1, up: -0.42, ahead: 0.16, aim: [0.75, 0.66] },
  raised: { out: 0.16, up: 0.12, ahead: 0.2, aim: [-0.82, 0.57] },
  struck: { out: -0.03, up: -0.17, ahead: 0.47, aim: [0.32, 0.95] },
};
const BRACE = { out: 0.02, up: 0.02, ahead: 0.42 };
const THUMB_ACROSS = [[0.8, 0.45, 0.4], [0.92, 0.1, 0.35], [0.95, -0.1, -0.1]];
const PASSES = 3;
const FOREARM_TWIST = 0.65;
const CRATE_AT = { ahead: 0.4, up: -0.34 };
const PALM = { ahead: -0.13, up: -0.08, off: 0.035 };

function smoothStep(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

const ROUND = BLOWS.reduce((sum, blows) => sum + blows * BLOW.length + BREATHER, 0);

export function hammerBeat(time) {
  let left = time % ROUND;
  let struck = Math.floor(time / ROUND) * BLOWS.reduce((sum, blows) => sum + blows, 0);
  for (const blows of BLOWS) {
    const busy = blows * BLOW.length;
    if (left < busy) {
      const blow = Math.floor(left / BLOW.length);
      const share = left / BLOW.length - blow;
      return { swing: swingShare(share), first: blow === 0 ? smoothStep(share / BLOW.raise) : 1, struck: struck + blow + (share >= BLOW.hit ? 1 : 0) };
    }
    struck += blows;
    left -= busy;
    if (left < BREATHER) return { swing: 1, first: 1 - smoothStep(left / 0.6), struck };
    left -= BREATHER;
  }
  return { swing: 1, first: 0, struck };
}

function swingShare(share) {
  if (share < BLOW.raise) return 1 - smoothStep(share / BLOW.raise);
  if (share < BLOW.hit) return ((share - BLOW.raise) / (BLOW.hit - BLOW.raise)) ** 2;
  return 1;
}

function sideways(arms, forward) {
  const out = between(arms.left.upper, arms.right.upper);
  out.y = 0;
  return out.subtractInPlace(forward.scale(Vector3.Dot(out, forward))).normalize();
}

function mixPlace(from, to, share) {
  const mix = (a, b) => a + (b - a) * share;
  return { out: mix(from.out, to.out), up: mix(from.up, to.up), ahead: mix(from.ahead, to.ahead), aim: from.aim.map((value, index) => mix(value, to.aim[index])) };
}

function pointFrom(origin, place, out, forward) {
  return origin.add(out.scale(place.out)).addInPlace(UP.scale(place.up)).addInPlace(forward.scale(place.ahead));
}

export function swingHammer(arms, beat, forward, weight, braced, reach) {
  const out = sideways(arms, forward);
  const { left, right } = arms;
  const struck = { ...HAMMER_AT.struck, ahead: HAMMER_AT.struck.ahead + reach };
  const place = mixPlace(HAMMER_AT.rest, mixPlace(HAMMER_AT.raised, struck, beat.swing), beat.first);
  const aim = forward.scale(place.aim[0]).add(UP.scale(place.aim[1])).normalize();
  const shoulder = positionOf(right.upper);
  const elbow = shoulder.add(out.scale(0.5)).addInPlace(UP.scale(-0.6)).subtractInPlace(forward.scale(0.25));
  closeFist(right, weight);
  closeThumb(right, weight);
  const grip = holdHandle(right, pointFrom(shoulder, place, out, forward), elbow, aim, weight);
  if (braced > 0) {
    const from = positionOf(left.upper);
    const pole = from.subtract(out.scale(0.5)).addInPlace(UP.scale(-0.6));
    reachLimb(left.upper, left.lower, left.hand, pointFrom(from, { ...BRACE, ahead: BRACE.ahead + reach }, out, forward), pole, braced);
    layHand(left, UP, out, braced);
  }
  return { grip, aim, forward };
}

function closeThumb(arm, weight) {
  if (!arm.thumb.every(Boolean)) return;
  const [index, middle, , pinky] = arm.fingers;
  const ahead = between(arm.hand, middle[0]).normalize();
  const across = between(pinky[0], index[0]).normalize();
  const palm = Vector3.Cross(across, ahead).scaleInPlace(arm.side).normalize();
  let line = null;
  arm.thumb.forEach((joint, step) => {
    const next = arm.thumb[step + 1];
    if (next) line = between(joint, next);
    const [forth, up, out] = THUMB_ACROSS[step];
    const goal = ahead.scale(forth).add(across.scale(up)).addInPlace(palm.scale(out)).normalize();
    refreshPath(joint);
    turnNodeToward(joint, line, goal, weight);
    line = goal;
  });
}

function holdHandle(arm, point, elbow, aim, weight) {
  for (let pass = 0; pass < PASSES; pass += 1) {
    const wrist = point.subtract(fistCenter(arm)).addInPlace(positionOf(arm.hand));
    reachLimb(arm.upper, arm.lower, arm.hand, wrist, elbow, weight);
    turnNodeToward(arm.hand, between(arm.fingers[3][0], arm.fingers[0][0]), aim, weight);
    const across = (line) => line.subtractInPlace(aim.scale(Vector3.Dot(line, aim)));
    turnNodeToward(arm.hand, across(between(arm.hand, arm.fingers[1][0])), across(between(arm.lower, arm.hand)), weight);
  }
  shareTwist(arm);
  return fistCenter(arm);
}

function shareTwist({ lower, hand, restTurn }) {
  const axis = hand.position.normalizeToNew();
  const bend = hand.rotationQuaternion.multiply(Quaternion.Inverse(restTurn));
  let twist = 2 * Math.atan2(bend.x * axis.x + bend.y * axis.y + bend.z * axis.z, bend.w);
  if (twist > Math.PI) twist -= Math.PI * 2;
  if (twist < -Math.PI) twist += Math.PI * 2;
  lower.rotationQuaternion = lower.rotationQuaternion.multiply(Quaternion.RotationAxis(axis, twist * FOREARM_TWIST));
  hand.rotationQuaternion = Quaternion.RotationAxis(axis, -twist * FOREARM_TWIST).multiply(hand.rotationQuaternion);
  refreshPath(hand);
}

function layHand(arm, reach, across, weight) {
  const [index, middle, , pinky] = arm.fingers;
  refreshPath(arm.hand);
  turnNodeToward(arm.hand, between(arm.hand, middle[0]), reach, weight);
  const knuckles = between(pinky[0], index[0]);
  knuckles.subtractInPlace(reach.scale(Vector3.Dot(knuckles, reach)));
  refreshPath(arm.hand);
  turnNodeToward(arm.hand, knuckles, across, weight);
  for (const chain of arm.fingers) {
    for (let i = 0; i < 2; i += 1) {
      const line = between(chain[i], chain[i + 1]);
      refreshPath(chain[i]);
      turnNodeToward(chain[i], line, reach, weight * 0.85);
    }
  }
  shareTwist(arm);
}

export function carryLoad(arms, size, forward, weight, belly = 0) {
  const out = sideways(arms, forward);
  const middle = positionOf(arms.left.upper).addInPlace(positionOf(arms.right.upper)).scaleInPlace(0.5);
  const center = middle.add(forward.scale(CRATE_AT.ahead + belly)).addInPlace(UP.scale(CRATE_AT.up));
  for (const arm of [arms.left, arms.right]) {
    const side = out.scale(arm.side);
    const wrist = center.add(side.scale(size.width / 2 + PALM.off)).addInPlace(forward.scale(PALM.ahead)).addInPlace(UP.scale(PALM.up));
    const shoulder = positionOf(arm.upper);
    const pole = shoulder.add(side.scale(0.35)).addInPlace(UP.scale(-0.5)).subtractInPlace(forward.scale(0.4));
    reachLimb(arm.upper, arm.lower, arm.hand, wrist, pole, weight);
    layHand(arm, forward, UP, weight);
  }
  return { center, forward };
}

export function placeInFrame(node, frame, position, up, forward, scale) {
  const right = Vector3.Cross(up, forward).normalize();
  const turn = Quaternion.RotationQuaternionFromAxis(right, up, Vector3.Cross(right, up));
  refreshPath(frame);
  const local = Matrix.Compose(new Vector3(scale, scale, scale), turn, position).multiply(Matrix.Invert(frame.getWorldMatrix()));
  node.parent = frame;
  node.rotationQuaternion ??= Quaternion.Identity();
  local.decompose(node.scaling, node.rotationQuaternion, node.position);
}
