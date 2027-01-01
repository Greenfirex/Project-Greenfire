// Při načtení modelu najde části listoví, které se mají ve větru ohýbat společně.
// U palem hledá vršek každého kmene, u dalších rostlin místo uchycení listu nebo větvičky.
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { hash01, smoothstep } from './noise.js';
import { plantParts } from './plantParts.js';

export const LEAF_BEND_KIND = 'leafBend';

export function preparePalmFronds(mesh, height) {
  const positions = mesh.getVerticesData('position');
  const parts = plantParts(positions, mesh.getIndices());
  const crowns = [];
  const leaves = [];
  const fragments = [];
  const point = new Vector3();
  for (const vertices of parts) {
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const i of vertices) {
      Vector3.FromArrayToRef(positions, i * 3, point);
      min.minimizeInPlace(point);
      max.maximizeInPlace(point);
    }
    if (min.y < height * 0.04) {
      if (max.y < height * 0.4) continue;
      const crown = new Vector3();
      let count = 0;
      for (const i of vertices) {
        Vector3.FromArrayToRef(positions, i * 3, point);
        if (point.y < max.y - height * 0.02) continue;
        crown.addInPlace(point);
        count++;
      }
      crowns.push(crown.scaleInPlace(1 / count));
    } else if (Vector3.Distance(min, max) > height * 0.14) {
      leaves.push({ vertices, center: Vector3.Center(min, max) });
    } else {
      fragments.push({ vertices, center: Vector3.Center(min, max) });
    }
  }
  if (!crowns.length || !leaves.length) return;
  for (const fragment of fragments) {
    let best = Infinity;
    let nearest;
    for (const leaf of leaves) {
      for (const i of leaf.vertices) {
        Vector3.FromArrayToRef(positions, i * 3, point);
        const distance = Vector3.DistanceSquared(fragment.center, point);
        if (distance >= best) continue;
        best = distance;
        nearest = leaf;
      }
    }
    nearest.vertices.push(...fragment.vertices);
  }
  const pose = new Float32Array(positions.length / 3 * 4);
  for (const { vertices, center } of leaves) {
    const root = crowns.reduce((a, b) => Vector3.DistanceSquared(center, a) < Vector3.DistanceSquared(center, b) ? a : b);
    const seed = hash01(vertices[0], vertices.length);
    for (const i of vertices) {
      Vector3.FromArrayToRef(positions, i * 3, point);
      point.subtractInPlace(root);
      const reach = Math.hypot(point.x, point.z);
      const flex = smoothstep(0.055, 0.32, point.length() / height);
      const tilt = -point.y * flex / Math.max(reach, height * 0.04);
      pose[i * 4] = point.x * tilt;
      pose[i * 4 + 1] = reach * flex;
      pose[i * 4 + 2] = point.z * tilt;
      pose[i * 4 + 3] = seed;
    }
  }
  mesh.setVerticesData(LEAF_BEND_KIND, pose, false, 4);
}

export function preparePandanLeaves(mesh, height, rosettes) {
  const positions = mesh.getVerticesData('position');
  const pose = new Float32Array(positions.length / 3 * 4);
  const point = new Vector3();
  for (const vertices of plantParts(positions, mesh.getIndices())) {
    if (vertices.some(i => positions[i * 3 + 1] < height * 0.38)) continue;
    let best = Infinity;
    let cluster = 0;
    for (const i of vertices) {
      Vector3.FromArrayToRef(positions, i * 3, point);
      for (let k = 0; k < rosettes.length; k++) {
        const distance = Vector3.DistanceSquared(point, rosettes[k]);
        if (distance >= best) continue;
        best = distance;
        cluster = k;
      }
    }
    const root = rosettes[cluster];
    const seed = hash01(vertices[0], vertices.length);
    for (const i of vertices) {
      Vector3.FromArrayToRef(positions, i * 3, point);
      point.subtractInPlace(root);
      const reach = Math.hypot(point.x, point.z);
      const flex = 1.65 * smoothstep(0.018, 0.16, point.length() / height);
      const tilt = -point.y * flex / Math.max(reach, height * 0.025);
      pose[i * 4] = point.x * tilt;
      pose[i * 4 + 1] = reach * flex;
      pose[i * 4 + 2] = point.z * tilt;
      pose[i * 4 + 3] = cluster + seed;
    }
  }
  mesh.setVerticesData(LEAF_BEND_KIND, pose, false, 4);
}

export function prepareLeaves(mesh, height, woody = false) {
  const positions = mesh.getVerticesData('position');
  const indices = mesh.getIndices();
  if (!positions || !indices?.length) return;
  const pose = new Float32Array(positions.length / 3 * 4);
  const point = new Vector3();
  const root = new Vector3();
  const center = new Vector3();
  for (const vertices of plantParts(positions, indices)) {
    let best = Infinity;
    center.setAll(0);
    for (const i of vertices) {
      Vector3.FromArrayToRef(positions, i * 3, point);
      center.addInPlace(point);
      const score = point.x ** 2 + point.z ** 2 + point.y ** 2 * (woody ? 0.06 : 0.6);
      if (score >= best) continue;
      best = score;
      root.copyFrom(point);
    }
    if (woody && root.y < height * 0.12) continue;
    center.scaleInPlace(1 / vertices.length).subtractInPlace(root);
    const length = Math.hypot(center.x, center.z);
    const seed = hash01(vertices[0], vertices.length);
    const x = length > 0.001 ? center.x / length : Math.cos(seed * 6.28);
    const z = length > 0.001 ? center.z / length : Math.sin(seed * 6.28);
    for (const i of vertices) {
      Vector3.FromArrayToRef(positions, i * 3, point);
      const anchor = smoothstep(0, height * 0.18, point.y);
      point.subtractInPlace(root);
      const flex = anchor * (woody ? 0.65 : 0.88) * Math.min(1, height * 0.36 / Math.max(0.001, point.length()));
      pose[i * 4] = -x * point.y * flex;
      pose[i * 4 + 1] = (x * point.x + z * point.z) * flex;
      pose[i * 4 + 2] = -z * point.y * flex;
      pose[i * 4 + 3] = seed;
    }
  }
  mesh.setVerticesData(LEAF_BEND_KIND, pose, false, 4);
}
