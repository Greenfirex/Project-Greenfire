// Tvary pro stavby a nábytek skládané z mnoha kusů do jednoho tělesa: křivá kláda (i sud z prken), její čelo,
// prkno, natočený kvádr, trám ohnutý po křivce, válec, obruč, plachta a mechový polštář.
// Každý kus dostane barvu po bodech (stáří, mech), celek se pak vytvoří jako jeden model.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

export function insideOutline(points, x, z) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function rectOutline(x0, z0, x1, z1) {
  return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
}

export function createBuffer() {
  return { positions: [], uvs: [], colors: [], indices: [] };
}

function pushVertex(buffer, x, y, z, u, v, color) {
  buffer.positions.push(x, y, z);
  buffer.uvs.push(u, v);
  buffer.colors.push(color[0], color[1], color[2], 1);
  return buffer.positions.length / 3 - 1;
}

export const placeAlongX = (z) => (along, lift, side) => [along, lift, z + side];
export const placeAlongZ = (x) => (along, lift, side) => [x - side, lift, along];
export const placeUpright = (x, z) => (along, lift, side) => [x - lift, along, z + side];

export function roughLog(rng, shape, from, to, lift, radius, span) {
  const bend = Math.min(1, (to - from) / span);
  return {
    from,
    to,
    radius,
    startLift: lift + (rng() - 0.5) * 2 * shape.lift,
    endLift: lift + (rng() - 0.5) * 2 * shape.lift,
    sag: (rng() - 0.65) * 2 * shape.sag * bend,
    bow: (rng() - 0.5) * 2 * shape.bow * bend,
    taper: shape.taper * (rng() < 0.5 ? 1 : -1) * rng(),
    bulge: shape.bulge * rng(),
    bulgeWaves: 1 + Math.floor(rng() * 3),
    bulgePhase: rng() * Math.PI * 2,
    segments: Math.max(2, Math.round(shape.segments * Math.max(0.3, bend))),
    sides: shape.logSides,
    shiftU: rng(),
    shiftV: rng(),
  };
}

export function pushSheet(buffer, cols, rows, pointAt, paint) {
  const start = buffer.positions.length / 3;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const point = pointAt(c / cols, r / rows);
      pushVertex(buffer, point[0], point[1], point[2], c / cols, 1 - r / rows, paint(point[0], point[1], point[2], 0));
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = start + r * (cols + 1) + c;
      const b = a + cols + 1;
      buffer.indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
}

export function logRings(log) {
  const rings = [];
  for (let i = 0; i <= log.segments; i++) {
    const t = i / log.segments;
    const arch = 4 * t * (1 - t);
    rings.push({
      along: log.from + (log.to - log.from) * t,
      lift: log.startLift + (log.endLift - log.startLift) * t + log.sag * arch,
      side: log.bow * arch,
      radius: log.radius * (1 - log.taper * t) * (1 + log.bulge * Math.sin(t * Math.PI * log.bulgeWaves + log.bulgePhase)),
    });
  }
  return rings;
}

export function pushLog(buffer, log, place, paint, tile) {
  const rings = logRings(log);
  const sides = log.sides;
  const start = buffer.positions.length / 3;
  let travelled = 0;
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    if (i > 0) travelled += Math.abs(ring.along - rings[i - 1].along);
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const up = Math.sin(angle);
      const across = Math.cos(angle);
      const point = place(ring.along, ring.lift + up * ring.radius, ring.side + across * ring.radius);
      const color = paint(point[0], point[1], point[2], up);
      const uv = log.staves
        ? [(k / sides) * log.staves + log.shiftU, travelled / tile + log.shiftV]
        : [travelled / tile + log.shiftU, (angle * ring.radius) / tile + log.shiftV];
      pushVertex(buffer, point[0], point[1], point[2], uv[0], uv[1], color);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = start + i * row + k;
      const b = a + row;
      buffer.indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return rings;
}

export function pushLogEnd(buffer, ring, sides, spin, facing, place, paint) {
  const center = place(ring.along, ring.lift, ring.side);
  const middle = pushVertex(buffer, center[0], center[1], center[2], 0.5, 0.5, paint(center[0], center[1], center[2], 0));
  const first = buffer.positions.length / 3;
  for (let k = 0; k <= sides; k++) {
    const angle = (k / sides) * Math.PI * 2;
    const up = Math.sin(angle);
    const point = place(ring.along, ring.lift + up * ring.radius, ring.side + Math.cos(angle) * ring.radius);
    pushVertex(buffer, point[0], point[1], point[2], 0.5 + 0.5 * Math.cos(angle + spin), 0.5 + 0.5 * Math.sin(angle + spin), paint(point[0], point[1], point[2], up));
  }
  for (let k = 0; k < sides; k++) {
    if (facing > 0) buffer.indices.push(middle, first + k, first + k + 1);
    else buffer.indices.push(middle, first + k + 1, first + k);
  }
}

const BOX_FACES = [
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
];

export function pushBox(buffer, box, paint, tile) {
  const half = [box.size[0] / 2, box.size[1] / 2, box.size[2] / 2];
  const tiltX = box.tiltX || 0;
  const tiltZ = box.tiltZ || 0;
  const yaw = box.yaw || 0;
  const taper = box.taper || 0;
  const slant = box.slant || 0;
  const transform = (x0, y0, z0) => {
    const rise = y0 / box.size[1] + 0.5;
    const x = x0 * (1 - taper * rise);
    const z = z0 * (1 - taper * rise);
    const y = y0 + x0 * slant * rise;
    const y1 = y * Math.cos(tiltX) - z * Math.sin(tiltX);
    const z1 = y * Math.sin(tiltX) + z * Math.cos(tiltX);
    const x2 = x * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
    const y2 = x * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
    const x3 = x2 * Math.cos(yaw) + z1 * Math.sin(yaw);
    const z3 = -x2 * Math.sin(yaw) + z1 * Math.cos(yaw);
    return [box.center[0] + x3, box.center[1] + y2, box.center[2] + z3];
  };
  for (const face of BOX_FACES) {
    const first = buffer.positions.length / 3;
    const spanU = Math.abs(face.u[0]) * box.size[0] + Math.abs(face.u[1]) * box.size[1] + Math.abs(face.u[2]) * box.size[2];
    const spanV = Math.abs(face.v[0]) * box.size[0] + Math.abs(face.v[1]) * box.size[1] + Math.abs(face.v[2]) * box.size[2];
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const local = [0, 1, 2].map((axis) => face.n[axis] * half[axis] + face.u[axis] * su * half[axis] + face.v[axis] * sv * half[axis]);
      const point = transform(local[0], local[1], local[2]);
      const color = paint(point[0], point[1], point[2], face.n[1]);
      const uv = box.uvMap
        ? box.uvMap(((su + 1) / 2) * spanU, ((sv + 1) / 2) * spanV, spanU, spanV)
        : [((su + 1) / 2) * (spanU / tile) + (box.shiftU || 0), ((sv + 1) / 2) * (spanV / tile) + (box.shiftV || 0)];
      pushVertex(buffer, point[0], point[1], point[2], uv[0], uv[1], color);
    }
    buffer.indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }
}

const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const middle = (points) => [0, 1, 2].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length);

function pushQuad(buffer, corners, center, paint, uvs) {
  const normal = cross(sub(corners[2], corners[0]), sub(corners[3], corners[1]));
  const outward = dot(normal, sub(middle(corners), center)) >= 0;
  const length = Math.hypot(...normal) || 1;
  const up = (outward ? normal[1] : -normal[1]) / length;
  const first = buffer.positions.length / 3;
  corners.forEach((point, i) => pushVertex(buffer, point[0], point[1], point[2], uvs[i][0], uvs[i][1], paint(point[0], point[1], point[2], up)));
  if (outward) buffer.indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
  else buffer.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

export function pushSlab(buffer, corners, depth, paint, uv) {
  const back = corners.map((point) => point.map((value, axis) => value + depth[axis]));
  const center = middle([...corners, ...back]);
  const flat = [uv(0, 0), uv(0, 1), uv(1, 1), uv(1, 0)];
  pushQuad(buffer, corners, center, paint, flat);
  pushQuad(buffer, back, center, paint, flat);
  for (let i = 0; i < 4; i += 1) {
    const next = (i + 1) % 4;
    pushQuad(buffer, [corners[i], corners[next], back[next], back[i]], center, paint, [flat[i], flat[next], flat[next], flat[i]]);
  }
}

export function pushSweep(buffer, rings, paint, uvAt, caps = true) {
  if (rings.length < 2) return;
  const centers = rings.map((ring) => middle(ring.points));
  for (let r = 0; r < rings.length - 1; r++) {
    const center = middle([centers[r], centers[r + 1]]);
    const [near, far] = [rings[r], rings[r + 1]];
    for (let f = 0; f < 4; f++) {
      const g = (f + 1) % 4;
      pushQuad(buffer, [near.points[f], near.points[g], far.points[g], far.points[f]], center, paint,
        [uvAt(f, 0, near.along), uvAt(f, 1, near.along), uvAt(f, 1, far.along), uvAt(f, 0, far.along)]);
    }
  }
  if (!caps) return;
  for (const [index, inward] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
    const ring = rings[index];
    const behind = middle([centers[index], centers[inward]]);
    const flat = ring.points.map((_, i) => uvAt(4, i === 1 || i === 2 ? 1 : 0, ring.along + (i >= 2 ? 0.05 : 0)));
    pushQuad(buffer, ring.points, behind, paint, flat);
  }
}

export const flatPaint = (color) => () => color;

export function turnPoint(place, [ox, oy, oz]) {
  const tilt = place.tilt || 0;
  const yaw = place.yaw || 0;
  const y1 = oy * Math.cos(tilt) - oz * Math.sin(tilt);
  const z1 = oy * Math.sin(tilt) + oz * Math.cos(tilt);
  return new Vector3(place.x + ox * Math.cos(yaw) + z1 * Math.sin(yaw), place.y + y1, place.z - ox * Math.sin(yaw) + z1 * Math.cos(yaw));
}

export function pushPiece(buffer, place, offset, size, paint, tile, rng) {
  const center = turnPoint(place, offset);
  pushBox(buffer, {
    center: [center.x, center.y, center.z],
    size,
    tiltX: place.tilt || 0,
    yaw: place.yaw || 0,
    shiftU: rng ? rng() : 0,
    shiftV: rng ? rng() : 0,
  }, paint, tile);
}

export function pushPlacedBox(buffer, place, offset, size, paint, extra = {}, tile = 1) {
  const center = turnPoint(place, offset);
  pushBox(buffer, {
    center: [center.x, center.y, center.z],
    size,
    yaw: (place.yaw || 0) + (extra.yaw || 0),
    tiltX: (place.tilt || 0) + (extra.tiltX || 0),
    tiltZ: extra.tiltZ || 0,
  }, paint, tile);
}

export function pushCylinder(buffer, place, from, to, radius, paint, options = {}) {
  const a = turnPoint(place, from);
  const b = turnPoint(place, to);
  const axis = b.subtract(a);
  const length = axis.length();
  if (length < 1e-5) return;
  const dir = axis.scale(1 / length);
  const ref = Math.abs(dir.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const side = Vector3.Cross(dir, ref).normalize();
  const up = Vector3.Cross(side, dir).normalize();
  const at = (along, lift, across) => [
    a.x + dir.x * along + up.x * lift + side.x * across,
    a.y + dir.y * along + up.y * lift + side.y * across,
    a.z + dir.z * along + up.z * lift + side.z * across,
  ];
  const log = {
    from: 0, to: length, radius, startLift: 0, endLift: 0, sag: 0, bow: 0, taper: options.taper || 0,
    bulge: options.bulge || 0, bulgeWaves: 1, bulgePhase: 0, segments: options.segments || 2, sides: options.sides || 10, shiftU: 0, shiftV: 0,
  };
  const rings = pushLog(buffer, log, at, paint, options.tile || 1);
  if (options.caps === false) return;
  pushLogEnd(buffer, rings[0], log.sides, 0, -1, at, paint);
  pushLogEnd(buffer, rings[rings.length - 1], log.sides, 0, 1, at, paint);
}

export function pushLimb(buffer, points, radii, paint, { sides = 8, tile = 1 } = {}) {
  const spine = points.map((point) => Vector3.FromArray(point));
  const row = sides + 1;
  const start = buffer.positions.length / 3;
  let side = null;
  let travelled = 0;
  spine.forEach((center, i) => {
    const dir = spine[Math.min(i + 1, spine.length - 1)].subtract(spine[Math.max(i - 1, 0)]).normalize();
    if (!side) side = Vector3.Cross(dir, Math.abs(dir.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0));
    side = side.subtract(dir.scale(Vector3.Dot(side, dir))).normalize();
    const up = Vector3.Cross(side, dir);
    if (i > 0) travelled += Vector3.Distance(center, spine[i - 1]);
    for (let k = 0; k <= sides; k += 1) {
      const angle = (k / sides) * Math.PI * 2;
      const at = center.add(up.scale(Math.sin(angle) * radii[i])).add(side.scale(Math.cos(angle) * radii[i]));
      pushVertex(buffer, at.x, at.y, at.z, travelled / tile, (angle * radii[0]) / tile, paint(at.x, at.y, at.z, 0));
      if (i === 0 || k === sides) continue;
      const a = start + (i - 1) * row + k;
      buffer.indices.push(a, a + 1, a + row, a + row, a + 1, a + row + 1);
    }
  });
}

export function pushHoop(buffer, place, center, radius, thickness, plane, paint, count = 14) {
  const point = (k) => {
    const angle = (k / count) * Math.PI * 2;
    const u = Math.cos(angle) * radius;
    const v = Math.sin(angle) * radius;
    if (plane === 'xy') return [center[0] + u, center[1] + v, center[2]];
    if (plane === 'yz') return [center[0], center[1] + v, center[2] + u];
    return [center[0] + u, center[1], center[2] + v];
  };
  for (let k = 0; k < count; k += 1) pushCylinder(buffer, place, point(k), point(k + 1), thickness, paint, { caps: false, sides: 6 });
}

export function pushMossPad(buffer, pad, paint, tile) {
  const { x, y, z, radius, height, sides, rings, sink, outline, bump } = pad;
  const first = buffer.positions.length / 3;
  const top = [x, y + height, z];
  pushVertex(buffer, top[0], top[1], top[2], x / tile, z / tile, paint(top[0], top[1], top[2], 1));
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const lift = r === rings ? -sink : height * (1 - t * t) * bump(angle, t);
      const reach = radius * t * outline(angle, t);
      const px = x + Math.cos(angle) * reach;
      const pz = z + Math.sin(angle) * reach;
      pushVertex(buffer, px, y + lift, pz, px / tile, pz / tile, paint(px, y + lift, pz, 1));
    }
  }
  const ring = (r, k) => first + 1 + (r - 1) * sides + (k % sides);
  for (let k = 0; k < sides; k++) buffer.indices.push(first, ring(1, k), ring(1, k + 1));
  for (let r = 1; r < rings; r++) {
    for (let k = 0; k < sides; k++) {
      buffer.indices.push(ring(r, k), ring(r + 1, k), ring(r + 1, k + 1), ring(r, k), ring(r + 1, k + 1), ring(r, k + 1));
    }
  }
}

export function meshFromBuffer(name, buffer, scene) {
  if (!buffer.indices.length) return null;
  const data = new VertexData();
  data.positions = buffer.positions;
  data.uvs = buffer.uvs;
  data.colors = buffer.colors;
  data.indices = buffer.indices;
  const normals = [];
  VertexData.ComputeNormals(buffer.positions, buffer.indices, normals);
  data.normals = normals;
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  return mesh;
}
