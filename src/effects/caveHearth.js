// Popel, očazená zem a studené uhlíky kolem jeskynního ohniště.
// Kopírují sklon podlahy a zmizí společně s táborákem.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { buildMesh, createBuffer, mulberry32, pushVertex } from '../utils/meshBuilder.js';

const SECTORS = 36;
const RINGS = [
  [0.14, 0.34, 1], [0.31, 0.25, 0.95], [0.48, 0.09, 0.92],
  [0.61, 0.12, 0.72], [0.78, 0.19, 0.36], [0.97, 0.22, 0],
];

export function addCaveHearth(anchor, flame, heightAt) {
  const buffer = createBuffer();
  const random = mulberry32(731);
  const up = Vector3.Up();
  const transform = anchor.computeWorldMatrix(true);
  const ground = (x, z) => {
    const world = Vector3.TransformCoordinates(new Vector3(x, 0, z), transform);
    return heightAt(world.x, world.z) - world.y;
  };
  const vertex = (x, y, z, value, alpha) => {
    const color = new Color3(value, value * 0.94, value * 0.87);
    const index = pushVertex(buffer, { x, y, z }, up, color, 0, 0);
    buffer.colors[index * 4 + 3] = alpha;
    return index;
  };
  const center = flame.z || 0;
  vertex(0, ground(0, center) + 0.012, center, 0.18, 1);
  for (const [radius, shade, opacity] of RINGS) {
    const start = buffer.positions.length / 3;
    for (let i = 0; i < SECTORS; i++) {
      const angle = i * Math.PI * 2 / SECTORS;
      const r = radius * (0.92 + 0.16 * random() + 0.06 * Math.sin(angle * 3));
      const x = Math.cos(angle) * r;
      const z = center + Math.sin(angle) * r;
      const a = vertex(x, ground(x, z) + 0.009, z, shade * (0.54 + random()), opacity);
      const b = start + (i + 1) % SECTORS;
      if (start === 1) buffer.indices.push(0, a, b);
      else buffer.indices.push(a - SECTORS, a, b, b, b - SECTORS, a - SECTORS);
    }
  }
  for (let i = 0; i < 54; i++) {
    const angle = random() * Math.PI * 2;
    const r = i < 24 ? 0.36 * random() : 0.56 + 0.46 * random() ** 2;
    const x = r * Math.cos(angle);
    const z = center + r * Math.sin(angle);
    const y = ground(x, z);
    const size = 0.016 + random() ** 2 * 0.06;
    const shade = 0.04 + random() * 0.09;
    const top = vertex(x, y + 0.018 + size * 0.46, z, shade * 1.65, 1);
    const turn = random() * Math.PI;
    for (let k = 0; k < 5; k++) {
      const t = k * Math.PI * 0.4;
      const u = size * Math.cos(t);
      const v = size * Math.sin(t) * (0.33 + random() * 0.36);
      const base = vertex(x + u * Math.cos(turn) - v * Math.sin(turn), y + 0.011,
        z + u * Math.sin(turn) + v * Math.cos(turn), shade * (0.5 + random()), 1);
      buffer.indices.push(top, base, top + 1 + (k + 1) % 5);
    }
  }
  const scene = anchor.getScene();
  const material = new StandardMaterial('terrainCaveAsh', scene);
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  const ash = buildMesh(scene, 'caveHearth', buffer, material);
  ash.hasVertexAlpha = true;
  ash.parent = anchor;
  ash.metadata = { skipShadow: true, noReflection: true };
  ash.onDisposeObservable.addOnce(() => material.dispose());
}
