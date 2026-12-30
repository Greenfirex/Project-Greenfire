// Tajný průchod z jeskyně do Zarostlých ruin: v oblouku stojí kamenná deska se znakem slunce.
// Poprvé jde otevřít jen zevnitř; pak zajede do země a průchod zůstane volný oběma směry.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { createBuffer } from '../../utils/buildingGeometry.js';
import { emblem } from './buildingCrypt.js';

const BELOW = 0.1;

export function buildSecretPassage(system, plan, passage) {
  const { at: [x, z], slab, crown, sign } = passage;
  const floor = plan.groundAt(x + 1, z);
  const frame = plan.stones;
  const leaf = createBuffer();
  plan.stones = leaf;
  const [thick, wide, tall] = slab;
  system.ruinStone(plan, [0, tall / 2 - BELOW, 0], [thick, tall, wide], 0, plan.stone.slabTint, 0.35, 0);
  system.ruinStone(plan, [0, tall - BELOW + crown[2] / 2, 0], [crown[0], crown[2], crown[1]], 0, plan.stone.slabTint, 0.45, 0);
  plan.stones = frame;
  const mark = createBuffer();
  emblem(mark, { x: thick / 2 - 0.06, y: sign.height, z: 0 }, [1, 0, 0], sign.size);

  const node = new TransformNode(`${plan.name}_slab`, system.s);
  node.parent = plan.root;
  const home = new Vector3(x, floor, z);
  node.position.copyFrom(home);
  const spot = Vector3.TransformCoordinates(home, plan.world);
  const door = {
    id: `${plan.name}:slab`, kind: 'slide', building: plan.key, node, home, axis: new Vector3(0, -1, 0), slide: passage.sink,
    once: true, secret: true, sinks: true, bar: { ...passage.bar, open: 0 }, style: passage.motion, part: 'lower',
    pieces: [{ buffer: leaf, material: 'stone', handle: true }, { buffer: mark, material: 'paint' }],
    reach: passage.reach, mesh: null, open: 0, goal: 0, x: spot.x, y: spot.y, z: spot.z,
  };
  plan.doorList.push(door);
  plan.blocks.push({ alongX: false, at: x, from: z - wide / 2, to: z + wide / 2, half: thick / 2, bottom: floor - 0.5, top: floor + tall + crown[2], door });
}
