// Na klidných místech mezi bahnitými břehy rostou trsy leknínů a ostrůvky okřehku.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CELL_SIZE } from '../../utils/gridMath.js';
import { createRng, seedFor } from '../../utils/rng.js';
import { createBuffer, meshFromBuffer, pushSheet, flatPaint } from '../../utils/buildingGeometry.js';

const TAU = Math.PI * 2;

function flower(buffer, x, y, z) {
  for (let k = 0; k < 10; k++) {
    const a = k * TAU / 10;
    pushSheet(buffer, 2, 2, (u, v) => {
      const length = v * (k % 2 ? 0.13 : 0.08);
      const width = (u - 0.5) * (v === 0.5 ? 0.086 : 0.012);
      return [x + Math.sin(a) * length + Math.cos(a) * width, y + v * v * (k % 2 ? 0.08 : 0.15), z + Math.cos(a) * length - Math.sin(a) * width];
    }, flatPaint(k % 2 ? [1, 0.74, 0.67] : [1, 0.89, 0.58]));
  }
}

export function swampPlants(water, body, groundAt) {
  if (!water.swampAt) return;
  const buffer = createBuffer();
  for (const { cx, cz } of body.cells) {
    const x = cx * CELL_SIZE;
    const z = cz * CELL_SIZE;
    const rng = createRng(seedFor(0, 'lily', cx, cz));
    if (rng() > water.swampAt(x, z) * 0.48) continue;
    const lily = rng() < 0.56;
    const count = lily ? 6 : 32;
    for (let i = 0; i < count; i++) {
      const spin = rng() * TAU;
      const d = Math.sqrt(i / count) * 0.83;
      const px = x + d * Math.sin(spin);
      const pz = z + d * Math.cos(spin);
      const y = water.bodySurfaceAt(body, px, pz) + 0.024 + rng() * 0.015;
      if (y - groundAt(px, pz) < 0.08) continue;
      const radius = lily ? 0.12 + rng() * 0.18 : 0.025 + rng() * 0.055;
      const tint = lily ? [0.19, 0.37 + rng() * 0.2, 0.14] : [0.42, 0.56 + rng() * 0.2, 0.18];
      pushSheet(buffer, lily ? 13 : 5, 1, (u, v) => {
        const a = spin + u * TAU * (lily ? 0.91 : 1);
        return [px + Math.sin(a) * radius * v, y + v * radius * 0.07, pz + Math.cos(a) * radius * v];
      }, flatPaint(tint));
      if (lily && i === 0 && rng() < 0.55) flower(buffer, px, y + 0.02, pz);
    }
  }
  const mesh = meshFromBuffer('swampPlants', buffer, water.s);
  if (!mesh) return;
  const material = new StandardMaterial('swampLeaves', water.s);
  material.specularColor = new Color3(0.08, 0.1, 0.05);
  material.backFaceCulling = false;
  material.twoSidedLighting = true;
  material.metadata = { surfaceSight: true };
  mesh.material = material;
  mesh.parent = body.mesh;
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  mesh.onDisposeObservable.add(() => material.dispose());
}
