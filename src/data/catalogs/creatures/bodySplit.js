// Smrt kostlivce střelce: tělo se v pase rozpůlí. Trup sklouzne do strany a dopadne na záda, nohy ještě chvíli stojí a pak se složí dozadu.
// Nohy i ruce při tom vede animace smrti, dráhu trupu počítá kód rovnou z času od rozpůlení. Kusy modelu jsou v bonePieces.js.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { blendPose } from '../../../utils/clipSampler.js';
import { refreshPath } from '../../../utils/proceduralRig.js';
import { randomIn } from '../../../utils/rng.js';
import { outward, smoothStep } from './goblinRig.js';

const GRAVITY = 9.8;
const BOUNCE = 0.18;
const CLIP_FROM = 0.4;
const LEGS = { stand: 0.5, blend: 0.4, rate: 1.25 };
const TRUNK = { blend: 0.35, rate: 1.7 };
const TOPPLE = { angle: 1.75, seconds: 0.55, ease: 1.8 };
const SETTLE = { from: 0.2, seconds: 0.45 };
const SLIP = { from: 0.16, aside: 0.24, seconds: 0.75 };
const LIE = { back: [-0.35, 0.15] };

function takePose(rig) {
  return [...rig.pose.keys()].map((node) => ({ node, position: node.position.clone(), rotation: node.rotationQuaternion.clone() }));
}

function poseFromClip(rig, split, legTime, trunkTime, legShare, trunkShare) {
  const { dead } = rig.clips;
  const layer = (time) => ({ clip: dead, time: Math.min(dead.duration, time), weight: 1, inPlace: true });
  blendPose(rig.rest, rig.pose, [layer(legTime), { ...layer(trunkTime), only: split.trunk }]);
  for (const { node, position, rotation } of split.still) {
    const share = split.trunk.has(node) ? trunkShare : legShare;
    const goal = rig.pose.get(node);
    Vector3.LerpToRef(position, goal.position, share, node.position);
    Quaternion.SlerpToRef(rotation, rig.fist.get(node) || goal.rotation, share, node.rotationQuaternion);
  }
  refreshPath(split.spine);
}

function trunkNodes(rig, spine) {
  return new Set([...rig.pose.keys()].filter((node) => {
    let at = node;
    while (at && at !== spine) at = at.parent;
    return Boolean(at);
  }));
}

export function startSplit(rig, frame) {
  const { spine, neck } = rig.named;
  if (rig.bolt && rig.bolt.bolt.parent !== rig.prop) rig.bolt.bolt.setEnabled(false);
  const split = { rig, spine, trunk: trunkNodes(rig, spine), still: takePose(rig) };
  refreshPath(spine);
  const world = spine.getWorldMatrix().clone();
  const aside = outward(rig, rig.far);

  const { duration } = rig.clips.dead;
  poseFromClip(rig, split, duration, duration, 1, 1);
  refreshPath(neck);
  const lying = spine.getWorldMatrix().clone();
  const along = neck.getAbsolutePosition().subtract(spine.getAbsolutePosition());
  along.y = 0;
  const way = aside.add(frame.fwd.scale(randomIn(LIE.back))).normalize();
  const yaw = Quaternion.FromUnitVectorsToRef(along.normalize(), way, new Quaternion());
  const laid = new Quaternion();
  Matrix.Invert(world).multiply(lying).decompose(undefined, laid);
  const from = world.getTranslation();
  const lies = lying.getTranslation().y;
  poseFromClip(rig, split, 0, 0, 0, 0);

  return {
    ...split,
    world,
    from,
    lies,
    aside,
    laid: yaw.multiply(laid),
    fall: Math.sqrt((2 * Math.max(0, from.y - lies)) / GRAVITY),
    seconds: LEGS.stand + duration / LEGS.rate,
  };
}

function trunkHeight({ from, lies, fall }, time) {
  if (time <= 0) return from.y;
  if (time < fall) return from.y - (GRAVITY * time * time) / 2;
  const since = time - fall;
  return lies + Math.max(0, GRAVITY * fall * BOUNCE * since - (GRAVITY * since * since) / 2);
}

export function moveSplit(split, seconds) {
  const { rig, spine, world, from, aside } = split;
  const time = Math.min(seconds, split.seconds);
  poseFromClip(
    rig, split,
    CLIP_FROM + Math.max(0, time - LEGS.stand) * LEGS.rate, CLIP_FROM + time * TRUNK.rate,
    smoothStep((time - LEGS.stand + LEGS.blend / 2) / LEGS.blend), smoothStep(time / TRUNK.blend),
  );
  const angle = TOPPLE.angle * Math.min(1, time / TOPPLE.seconds) ** TOPPLE.ease;
  const tilted = Vector3.Up().scale(Math.cos(angle)).add(aside.scale(Math.sin(angle)));
  const toppled = Quaternion.FromUnitVectorsToRef(Vector3.Up(), tilted, new Quaternion());
  const turn = Quaternion.Slerp(toppled, split.laid, smoothStep((time - SETTLE.from) / SETTLE.seconds));
  const slid = 1 - (1 - Math.min(1, time / SLIP.seconds)) ** 2;
  const at = from.add(aside.scale(SLIP.aside * rig.height * slid));
  at.y = trunkHeight(split, time - SLIP.from);
  const moved = world
    .multiply(Matrix.Translation(-from.x, -from.y, -from.z))
    .multiply(Matrix.Compose(Vector3.One(), turn, at));
  refreshPath(spine.parent);
  moved.multiply(Matrix.Invert(spine.parent.getWorldMatrix())).decompose(undefined, spine.rotationQuaternion, spine.position);
  refreshPath(spine);
  return seconds >= split.seconds;
}
