// Držení prutu lidskou postavou z Meshy — sevře prsty obou rukou kolem násady, natočí pěsti podél prutu a levou opře výš než pravou.
// Pracuje jen s kostmi postavy a vrátí místo, kde prut prochází pravou pěstí. Kam prut míří, určuje pohyb v katalogu rybaření.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ROD } from '../data/catalogs/fishing.js';
import { FINGER_BEND } from '../data/catalogs/items.js';
import { reachLimb, refreshPath, turnNodeToward } from './proceduralRig.js';

const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const DRAW_IN = { side: 0.12, back: 0.08 };
const PASSES = 3;

export function positionOf(node) {
  refreshPath(node);
  return node.getAbsolutePosition().clone();
}

export function between(from, to) {
  return positionOf(to).subtract(positionOf(from));
}

export function closeFist(arm, weight) {
  const [index, middle, , pinky] = arm.fingers;
  const ahead = between(arm.hand, middle[0]).normalize();
  const tube = between(pinky[0], index[0]).normalize();
  const palm = Vector3.Cross(tube, ahead).scaleInPlace(arm.side).normalize();
  for (const chain of arm.fingers) {
    let angle = 0;
    let straight = between(chain[0], chain[1]);
    chain.forEach((joint, step) => {
      const line = chain[step + 1] ? between(joint, chain[step + 1]) : straight;
      angle += ROD.curl * FINGER_BEND[step];
      const bent = ahead.scale(Math.cos(angle)).add(palm.scale(Math.sin(angle)));
      refreshPath(joint);
      turnNodeToward(joint, line, bent, weight);
      straight = bent;
    });
  }
}

export function fistCenter(arm) {
  const joints = arm.fingers.flatMap((chain) => [chain[0], chain[2]]);
  return joints.reduce((sum, joint) => sum.addInPlace(positionOf(joint)), Vector3.Zero()).scaleInPlace(1 / joints.length);
}

function gripAt(arm, point, elbow, aim, weight) {
  for (let pass = 0; pass < PASSES; pass += 1) {
    const tube = between(arm.fingers[3][0], arm.fingers[0][0]);
    refreshPath(arm.hand);
    turnNodeToward(arm.hand, tube, aim, weight);
    const wrist = point.subtract(fistCenter(arm)).addInPlace(positionOf(arm.hand));
    reachLimb(arm.upper, arm.lower, arm.hand, wrist, elbow, weight);
  }
}

export function rodArms(node) {
  const arms = [['Left', -1], ['Right', 1]].map(([name, side]) => ({
    side,
    upper: node(`${name}Arm`),
    lower: node(`${name}ForeArm`),
    hand: node(`${name}Hand`),
    thumb: [1, 2, 3].map((joint) => node(`${name}HandThumb${joint}`)),
    fingers: FINGERS.map((finger) => [1, 2, 3].map((joint) => node(`${name}Hand${finger}${joint}`))),
  }));
  const whole = arms.every((arm) => arm.upper && arm.lower && arm.hand && arm.fingers.flat().every(Boolean));
  return whole ? { left: arms[0], right: arms[1] } : null;
}

export function holdRod({ left, right }, aim, forward, both, weight) {
  const out = between(left.upper, right.upper);
  out.y = 0;
  out.subtractInPlace(forward.scale(Vector3.Dot(out, forward))).normalize();
  closeFist(right, weight);
  const lower = positionOf(right.lower);
  const elbow = lower.scale(3).subtract(positionOf(right.upper)).subtract(positionOf(right.hand));
  const near = fistCenter(right).subtract(out.scale(DRAW_IN.side * both)).subtract(forward.scale(DRAW_IN.back * both));
  gripAt(right, near, elbow, aim, weight);
  const grip = fistCenter(right);
  if (both > 0) {
    closeFist(left, both * weight);
    gripAt(left, grip.add(aim.scale(ROD.support)), positionOf(left.upper).add(Vector3.Down()).subtract(out.scale(0.7)), aim, both * weight);
  }
  return grip;
}
