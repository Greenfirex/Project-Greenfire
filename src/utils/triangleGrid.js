// Rychlé hledání, jestli paprsek narazí do nehybného objektu (skála, stěna jeskyně).
// Trojúhelníky rozdělí do čtverců podle polohy na mapě a zkouší jen ty, nad kterými paprsek opravdu letí.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const SQUARE = 1;
const EDGE = 0.001;

function worldPoints(mesh) {
  const local = mesh.getVerticesData(VertexBuffer.PositionKind) || [];
  const points = new Float32Array(local.length);
  const matrix = mesh.computeWorldMatrix(true);
  const at = new Vector3();
  for (let i = 0; i < local.length; i += 3) {
    Vector3.TransformCoordinatesFromFloatsToRef(local[i], local[i + 1], local[i + 2], matrix, at);
    points[i] = at.x;
    points[i + 1] = at.y;
    points[i + 2] = at.z;
  }
  return points;
}

export class TriangleGrid {

  constructor(mesh) {
    this.mesh = mesh;
    mesh.computeWorldMatrix(true);
    const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox;
    this.low = minimumWorld.asArray();
    this.high = maximumWorld.asArray();
    this.width = Math.floor((this.high[0] - this.low[0]) / SQUARE) + 1;
    this.depth = Math.floor((this.high[2] - this.low[2]) / SQUARE) + 1;
    this.corners = null;
  }

  build() {
    const points = worldPoints(this.mesh);
    const indices = this.mesh.getIndices() || [];
    this.corners = new Float32Array(indices.length * 3);
    for (let i = 0; i < indices.length; i += 1) {
      for (let axis = 0; axis < 3; axis += 1) this.corners[i * 3 + axis] = points[indices[i] * 3 + axis];
    }
    this.sort();
  }

  sort() {
    const total = this.corners.length / 9;
    this.starts = new Uint32Array(this.width * this.depth + 1);
    this.eachSquare(total, (square) => { this.starts[square + 1] += 1; });
    for (let i = 1; i < this.starts.length; i += 1) this.starts[i] += this.starts[i - 1];
    const next = this.starts.slice();
    this.list = new Uint32Array(this.starts[this.starts.length - 1]);
    this.eachSquare(total, (square, triangle) => { this.list[next[square]++] = triangle; });
  }

  eachSquare(total, visit) {
    const c = this.corners;
    for (let triangle = 0; triangle < total; triangle += 1) {
      const o = triangle * 9;
      const fromX = this.column(Math.min(c[o], c[o + 3], c[o + 6]), 0, this.width);
      const toX = this.column(Math.max(c[o], c[o + 3], c[o + 6]), 0, this.width);
      const fromZ = this.column(Math.min(c[o + 2], c[o + 5], c[o + 8]), 2, this.depth);
      const toZ = this.column(Math.max(c[o + 2], c[o + 5], c[o + 8]), 2, this.depth);
      for (let z = fromZ; z <= toZ; z += 1) {
        for (let x = fromX; x <= toX; x += 1) visit(z * this.width + x, triangle);
      }
    }
  }

  column(value, axis, count) {
    return Math.max(0, Math.min(count - 1, Math.floor((value - this.low[axis]) / SQUARE)));
  }

  hit(ray) {
    const from = [ray.origin.x, ray.origin.y, ray.origin.z];
    const way = [ray.direction.x, ray.direction.y, ray.direction.z];
    let start = 0;
    let end = ray.length;
    for (let axis = 0; axis < 3; axis += 1) {
      const low = this.low[axis] - EDGE;
      const high = this.high[axis] + EDGE;
      if (way[axis] === 0) {
        if (from[axis] < low || from[axis] > high) return false;
        continue;
      }
      const a = (low - from[axis]) / way[axis];
      const b = (high - from[axis]) / way[axis];
      start = Math.max(start, Math.min(a, b));
      end = Math.min(end, Math.max(a, b));
      if (start > end) return false;
    }
    if (!this.corners) this.build();
    const atX = (t) => from[0] + way[0] * t;
    const atZ = (t) => from[2] + way[2] * t;
    const fromX = this.column(Math.min(atX(start), atX(end)) - EDGE, 0, this.width);
    const toX = this.column(Math.max(atX(start), atX(end)) + EDGE, 0, this.width);
    for (let x = fromX; x <= toX; x += 1) {
      let enter = start;
      let leave = end;
      if (way[0] !== 0) {
        const a = (this.low[0] + x * SQUARE - EDGE - from[0]) / way[0];
        const b = (this.low[0] + (x + 1) * SQUARE + EDGE - from[0]) / way[0];
        enter = Math.max(start, Math.min(a, b));
        leave = Math.min(end, Math.max(a, b));
        if (enter > leave) continue;
      }
      const fromZ = this.column(Math.min(atZ(enter), atZ(leave)) - EDGE, 2, this.depth);
      const toZ = this.column(Math.max(atZ(enter), atZ(leave)) + EDGE, 2, this.depth);
      for (let z = fromZ; z <= toZ; z += 1) {
        const square = z * this.width + x;
        for (let i = this.starts[square]; i < this.starts[square + 1]; i += 1) {
          if (this.crosses(this.list[i] * 9, from, way, ray.length, ray.epsilon)) return true;
        }
      }
    }
    return false;
  }

  crosses(o, from, way, length, epsilon) {
    const c = this.corners;
    const x0 = c[o];
    const y0 = c[o + 1];
    const z0 = c[o + 2];
    const ax = c[o + 3] - x0;
    const ay = c[o + 4] - y0;
    const az = c[o + 5] - z0;
    const bx = c[o + 6] - x0;
    const by = c[o + 7] - y0;
    const bz = c[o + 8] - z0;
    const px = way[1] * bz - way[2] * by;
    const py = way[2] * bx - way[0] * bz;
    const pz = way[0] * by - way[1] * bx;
    const det = ax * px + ay * py + az * pz;
    if (det === 0) return false;
    const tx = from[0] - x0;
    const ty = from[1] - y0;
    const tz = from[2] - z0;
    const v = (tx * px + ty * py + tz * pz) / det;
    if (v < -epsilon || v > 1 + epsilon) return false;
    const qx = ty * az - tz * ay;
    const qy = tz * ax - tx * az;
    const qz = tx * ay - ty * ax;
    const w = (way[0] * qx + way[1] * qy + way[2] * qz) / det;
    if (w < -epsilon || v + w > 1 + epsilon) return false;
    const distance = (bx * qx + by * qy + bz * qz) / det;
    return distance >= 0 && distance <= length;
  }
}
