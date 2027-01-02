// Smrt kostlivce: kosti se uvolní, spadnou na zem, jednou poskočí a zůstanou ležet na hromádce; lebka se kousek odkutálí.
// Poloha se počítá rovnou z času od rozpadu, takže nezáleží na tom, jak rychle hra běží. Kusy jsou v bonePieces.js.
import { Quaternion, Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { refreshPath, turnNodeToward } from '../../../utils/proceduralRig.js';
import { randomIn } from '../../../utils/rng.js';
import { BONE_PIECES } from './bonePieces.js';
import { smoothStep } from './goblinRig.js';

const GRAVITY = 9.8;
const BOUNCE = 0.22;
const TURN_SECONDS = 0.4;
const SLIDE_SECONDS = 0.35;
const ROLL_SECONDS = 1;
const LONGEST = 2;
const SPREAD = { yaw: 0.9, flatYaw: 0.35, roll: 0.5, scatter: [0.6, 1.3] };

const turned = (vector, rotation) => vector.applyRotationQuaternion(rotation);

function flatten(axis, frame, piece) {
  let way = new Vector3(axis.x, 0, axis.z);
  if (piece.flat) way = frame.fwd.scale(Vector3.Dot(way, frame.fwd) < 0 ? -1 : 1);
  else if (way.lengthSquared() < 0.05) way = frame.side.scale(Math.random() < 0.5 ? -1 : 1);
  const yaw = piece.flat ? SPREAD.flatYaw : SPREAD.yaw;
  return turned(way.normalize(), Quaternion.RotationAxis(Vector3.Up(), randomIn([-yaw, yaw])));
}

function startPiece(rig, frame, piece, middle, floor) {
  const node = rig.boneNode(piece.root);
  const tips = piece.tip.map(rig.boneNode);
  if (!node || tips.some((tip) => !tip)) return null;
  refreshPath(node);
  tips.forEach(refreshPath);
  const from = node.getAbsolutePosition().clone();
  const tip = tips.reduce((sum, item) => sum.add(item.getAbsolutePosition()), Vector3.Zero()).scale(1 / tips.length);
  const span = tip.subtract(from);
  const axis = span.normalizeToNew();
  const center = from.add(span.scale(piece.center));
  const level = piece.rolls ? axis : flatten(axis, frame, piece);
  const lay = new Quaternion();
  Quaternion.FromUnitVectorsToRef(axis, level, lay);
  const roll = piece.flat || piece.rolls ? Quaternion.Identity() : Quaternion.RotationAxis(level, randomIn([-SPREAD.roll, SPREAD.roll]));
  const away = new Vector3(center.x - middle.x, 0, center.z - middle.z).scale(1 / rig.height);
  away.addInPlace(new Vector3(randomIn([-0.15, 0.15]), 0, randomIn([-0.15, 0.15])));
  if (away.lengthSquared() < 1e-6) away.copyFrom(frame.fwd);
  away.normalize();
  const lies = floor + piece.lies * rig.height;
  const inverse = Matrix.Invert(node.getWorldMatrix());
  const aside = Vector3.Cross(axis, Math.abs(axis.y) < 0.9 ? Vector3.Up() : frame.fwd).normalize();
  return {
    piece,
    node,
    center,
    axis,
    aside,
    arm: from.subtract(center),
    half: Math.max(0, span.length() * 0.5),
    localAxis: Vector3.TransformNormal(axis, inverse),
    localAside: Vector3.TransformNormal(aside, inverse),
    rest: roll.multiply(lay),
    away,
    slide: piece.scatter * rig.height * randomIn(SPREAD.scatter),
    lies,
    fall: Math.sqrt((2 * Math.max(0, center.y - lies)) / GRAVITY),
    late: piece.late || 0,
  };
}

export function startRubble(rig, frame) {
  const middle = rig.boneNode('Hips').getAbsolutePosition().clone();
  const floor = rig.body.getAbsolutePosition().y;
  const pieces = BONE_PIECES.map((piece) => startPiece(rig, frame, piece, middle, floor)).filter(Boolean);
  const still = [...rig.pose.keys()].map((node) => ({ node, position: node.position.clone(), rotation: node.rotationQuaternion?.clone() }));
  return { pieces, still, lies: floor };
}

function heightAt(part, time, axis, floor) {
  let height = part.center.y - (GRAVITY * time * time) / 2;
  if (time > part.fall) {
    const since = time - part.fall;
    height = part.lies + Math.max(0, GRAVITY * part.fall * BOUNCE * since - (GRAVITY * since * since) / 2);
  }
  return Math.max(height, part.lies, floor + Math.abs(axis.y) * part.half);
}

export function moveRubble(rubble, seconds) {
  const time = Math.min(seconds, LONGEST);
  for (const { node, position, rotation } of rubble.still) {
    node.position.copyFrom(position);
    if (rotation) node.rotationQuaternion.copyFrom(rotation);
  }
  for (const part of rubble.pieces) {
    const { piece, node } = part;
    const since = Math.max(0, time - part.late);
    const slideSeconds = piece.rolls ? part.fall + ROLL_SECONDS : part.fall + SLIDE_SECONDS;
    const share = Math.min(1, since / slideSeconds);
    const slid = part.slide * (1 - (1 - share) ** 2);
    let spin = Quaternion.Slerp(Quaternion.Identity(), part.rest, smoothStep(since / Math.max(part.fall, TURN_SECONDS)));
    if (piece.rolls) spin = Quaternion.RotationAxis(Vector3.Cross(Vector3.Up(), part.away).normalize(), slid / (part.lies - rubble.lies));
    const axis = turned(part.axis, spin);
    const center = part.center.add(part.away.scale(slid));
    center.y = heightAt(part, since, piece.rolls ? Vector3.Zero() : axis, rubble.lies);
    refreshPath(node);
    turnNodeToward(node, Vector3.TransformNormal(part.localAxis, node.getWorldMatrix()), axis);
    refreshPath(node);
    turnNodeToward(node, Vector3.TransformNormal(part.localAside, node.getWorldMatrix()), turned(part.aside, spin));
    const at = center.add(turned(part.arm, spin));
    node.position.copyFrom(Vector3.TransformCoordinates(at, Matrix.Invert(node.parent.getWorldMatrix())));
    refreshPath(node);
  }
  return seconds >= LONGEST;
}
