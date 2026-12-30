// Skalní kusy na útesech — překrývající se kameny, které rozbijí rovnou stěnu, horní hranu i rohy.
// Skládá se sám ze stran útesů, které zná terén; nic se neukládá a pokaždé to vypadá stejně.
// Stejně obloží i stěny jeskyní, u vchodu přidá mech. Za vodopádem jsou kameny ploché a mokré.
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { Ray } from '@babylonjs/core/Culling/ray';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CELL_SIZE } from '../../utils/gridMath.js';
import { SHORE_ATTRIBUTE, shoreMark } from './cliffShorePlugin.js';
import { rockRoot } from '../../utils/rockFactory.js';
import { caveMossShape } from '../../utils/mossFactory.js';
import { DECORATION_TYPES } from '../../data/catalogs/decorations.js';
import FloraColorPlugin from '../materials/floraColorPlugin.js';
import { rockModelUrl } from '../../data/catalogs/rocks.js';
import { ASSET_DIRS } from '../../data/catalogs/assetPaths.js';
import { loadModel } from '../../utils/assetLoader.js';
import { CLIFF_STONE_MAX_OUT, CHUNK_WORLD, VIEW_MARGIN, VIEW_HYSTERESIS, detailedCave } from './terrainSettings.js';
import { hashValues, between, valueNoise, smoothstep } from '../../utils/noise.js';
import { sameValues } from '../../utils/sameValues.js';
import { shareGeometry } from '../../utils/sharedGeometry.js';

const PIECES = {
  stone: {
    wall: ['cliff_stone_wide', 'cliff_stone_tall', 'cliff_stone_slab', 'cliff_stone_wide_b', 'cliff_stone_tall_b', 'cliff_stone_block', 'cliff_stone_ledge', 'cliff_stone_stack'],
    corner: ['cliff_stone_block', 'cliff_stone_tall', 'cliff_stone_tall_b'],
    crag: ['cliff_stone_crag_a', 'cliff_stone_crag_b', 'cliff_stone_crag_c'],
    scree: ['cliff_stone_block', 'cliff_stone_slab', 'cliff_stone_tall_b'],
    tones: { low: [0.98, 0.98, 1], high: [1.3, 1.28, 1.23], sun: [1.48, 1.45, 1.37], warm: [1.04, 1, 0.95], cool: [0.97, 1, 1.03] },
    tower: ['cliff_stone_crag_a', 'cliff_stone_crag_b'],
    terrace: 'cliff_stone_slab',
    moss: 0.45,
  },
  dirt: {
    wall: ['cliff_clod_round', 'cliff_clod_wide', 'cliff_clod_tall', 'cliff_clod_pair'],
    corner: ['cliff_clod_round', 'cliff_clod_tall'],
    crag: ['cliff_clod_crag_a', 'cliff_clod_crag_b'],
    scree: ['cliff_clod_round', 'cliff_clod_wide'],
    tones: { low: [0.74, 0.7, 0.68], high: [1.22, 1.19, 1.12], sun: [1.22, 1.19, 1.12], warm: [1.08, 0.97, 0.88], cool: [0.96, 1.02, 1.04] },
    terrace: 'cliff_clod_wide',
    moss: 0,
  },
};
PIECES.coastal = PIECES.stone;
PIECES.deep = PIECES.stone;
const TERRACE_MIN_WALL = 2.5;
const TERRACE_CHANCE = 0.3;
const TERRACE_HEIGHT = [0.35, 0.65];
const TERRACE_OUT = [0.4, 0.55];
const TERRACE_WIDE = [0.8, 1.05];
const TERRACE_THICK = 0.6;
const TERRACE_DEEP = [1, 1.25];
const TERRACE_GRASS_SPREAD = 0.4;
const TERRACE_GRASS_EDGE = 0.05;
const CORNER_SCALE = [0.55, 0.72];
const CORNER_OUT = 0.05;
const MIN_WALL = 0.6;
const LOW_WALL = 1.2;
const LOW_WALL_SCALE = 0.7;
const SCALE_RANGE = [0.75, 1];
const END_ALONG = -0.55;
const END_SLACK = 0.15;
const STRETCH_WIDE = [0.85, 1.3];
const STRETCH_TALL = [0.8, 1.25];
const STRETCH_DEEP = [0.85, 1.15];
const TILT = 0.28;
const LINTEL_GAP = 0.08;
const MIN_OUT = 0.1;
const SINK = 0.15;
const LIP_MAX = 0.18;
const ROW_OVERLAP = 0.68;
const ROW_LIMIT = 40;
const COLUMNS_EVEN = [-0.5, 0.5];
const COLUMNS_ODD = [-1, 0];
const ALONG_JITTER = 0.15;
const YAW_JITTER = 0.5;
const DOOR_CLEAR = 0.25;
const STONE_SPAN = 4;
const SOFT_DRESS = /^(roots|mushroom|.*moss)/;
const CRAG = {
  minWall: 1.4, chance: 0.86, tier: [2.4, 3.8], short: [0.68, 1.04], overlap: 0.8,
  width: [1.9, 3.3], along: 0.55, out: [0.2, 0.46], depth: [0.5, 0.75], lip: 0.32, sameTop: 0.4, hides: 0.85, tilt: 0.14, turn: 0.5,
};
const TOWER = { chance: 0.75, patch: 13, thick: [0.42, 0.62], height: [2, 7.5], slim: 0.46, width: [2, 3.3], narrow: 2.1, out: [0.34, 0.56], cornerOut: [0.2, 0.36], cornerWidth: [1.5, 2.5], depth: [0.42, 0.6], lip: [0.05, 0.65], seam: 0.74, tone: 0.65 };
const SUNNY = 0.55;
const CORNER_CRAG = { chance: 0.85, width: [1.2, 1.9], out: [0.1, 0.26] };
const SCREE = { chance: 0.6, most: 4, half: [0.12, 0.34], shrink: 0.78, out: [0.12, 0.5], sunk: 0.35 };
const TONE_PATCH = 16;
const TONE_JITTER = 0.07;
const POKE = { reach: 1.4, slack: 0.02, stride: 6, margin: 0.08, moves: [0.12, 0.24, 0.36], flatten: 0.75 };
const BOULDER = {
  keys: ['boulder_large', 'boulder_large_c', 'boulder_small'],
  patch: 7,
  chance: 0.6,
  most: 3,
  dryFrom: 0.5,
  shade: 1,
  half: [0.55, 1.05],
  shrink: 0.68,
  above: [0.45, 1.1],
  out: 0.35,
  shallowest: 0.7,
  sunk: 2.5,
};
const NEEDLE = {
  key: 'cliff_stone_crag_a', chance: 0.3, away: [4.5, 11], drift: 3, deepest: 1.2, apart: 9, room: 2,
  half: [0.8, 1.5], above: [2.2, 5.4], deep: [0.8, 1], tone: 0.55,
  friends: 2, friendAway: [1.1, 1.7], friendHalf: [0.45, 0.7], friendAbove: [0.18, 0.5],
};
const SHALLOWS = {
  chance: 0.03, patch: 11, thick: [0.4, 0.62], deepest: 1.8, step: 0.65, apart: 9, most: 3, reach: [0.9, 1.5],
  half: [0.6, 1.1], shrink: 0.76, room: 0.35,
};
const PERCH_FLAT = 0.72;
const PERCH_STEP = 0.25;
const PERCH_LIFT = [0.22, 3.2];
const INSIDE_BACK = 0.35;
const INSIDE_TILT = 0.4;
const INSIDE_CEILING_GAP = 0.1;

function caveMushroom(style, detail) {
  if (!detailedCave(style)) return null;
  if (detail.key === 'roots') return 'mushroom_tan';
  return detail.puddle ? 'mushroom_glow' : null;
}

function pieceMatrix(piece) {
  return Matrix.Compose(
    new Vector3(piece.scaleX, piece.scaleY, piece.scaleZ),
    Quaternion.RotationYawPitchRoll(piece.yaw, piece.pitch, piece.roll),
    new Vector3(piece.x, piece.y, piece.z),
  );
}

export default class CliffDressSystem {

  constructor(scene) {
    this.s = scene;
    this.shapes = new Map();
    this.caveBarriers = new Map();
    this.dripTips = new Map();
    this.chunks = [];
    this.hidden = false;
    this.pieces = [];
    this.terraceAnchors = [];
  }

  async loadCaveDetails(floor) {
    const keys = new Set();
    for (const cell of floor) {
      for (const detail of cell.caveDetails || []) {
        keys.add(detail.key);
        const mushroom = caveMushroom(cell.caveSurface, detail);
        if (mushroom) keys.add(mushroom);
      }
    }
    await Promise.all([...keys].map(async key => {
      if (this.shapes.has(key)) return;
      const mushroom = key === 'mushroom_tan' || key === 'mushroom_glow';
      if (!mushroom && !['roots', 'stalactites', 'stalagmites'].includes(key)) return;
      const root = await loadModel(this.s, mushroom ? DECORATION_TYPES[key].model : `${ASSET_DIRS.rocks}cave_${key}.glb`);
      const source = root?.getChildMeshes()[0];
      if (!source) return;
      const box = source.getBoundingInfo().boundingBox;
      let tip = null;
      if (key === 'stalactites') {
        const points = source.getVerticesData('position');
        let lowest = 0;
        for (let i = 3; i < points.length; i += 3) {
          if (points[i + 1] < points[lowest + 1]) lowest = i;
        }
        tip = Vector3.FromArray(points, lowest);
      }
      const material = new StandardMaterial(`terrainCaveDressMat_${key}`, this.s);
      material.diffuseTexture = source.material.albedoTexture;
      material.bumpTexture = source.material.bumpTexture;
      material.invertNormalMapX = source.material.invertNormalMapX;
      material.invertNormalMapY = source.material.invertNormalMapY;
      material.backFaceCulling = false;
      material.specularColor = new Color3(0.08, 0.075, 0.065);
      if (mushroom) {
        const pale = key === 'mushroom_glow';
        new FloraColorPlugin(material, { saturation: pale ? 0.06 : 0.36 });
        material.diffuseColor = pale ? new Color3(0.94, 0.88, 0.78) : new Color3(1, 0.98, 0.94);
        material.specularPower = 36;
      }
      this.shapes.set(key, { source, tip, bottom: box.minimum.y, height: box.maximum.y - box.minimum.y, detailMaterial: material });
    }));
  }

  shapeFor(key) {
    const known = this.shapes.get(key);
    if (known) return known;
    const root = rockRoot(this.s, key);
    const source = root ? root.getChildMeshes()[0] : null;
    if (!source) return null;
    const box = source.getBoundingInfo().boundingBox;
    const shape = {
      key,
      source,
      model: Boolean(rockModelUrl(key)),
      crag: key.includes('_crag_'),
      height: box.maximum.y - box.minimum.y,
      front: Math.max(box.maximum.z, -box.minimum.z),
      side: Math.max(box.maximum.x, -box.minimum.x),
    };
    this.shapes.set(key, shape);
    return shape;
  }

  create(faces, materialFor, groundHeightAt, debris = []) {
    this.caveBarriers.clear();
    this.dripTips.clear();
    this.pieces = [];
    this.terraceAnchors = [];
    const placed = (faces || []).filter((face) => PIECES[face.style] && (face.lintel ? face.top > face.foot : face.top - face.foot >= MIN_WALL));
    const sides = new Set((faces || []).map((face) => `${face.cx},${face.cz}|${face.dx},${face.dz}`));
    const wetSides = new Set((faces || []).filter((face) => face.wet).map((face) => `${face.cx},${face.cz}|${face.dx},${face.dz}`));
    const tops = new Map((faces || []).filter((face) => !face.lintel && !face.wet).map((face) => [`${face.cx},${face.cz}|${face.dx},${face.dz}`, face.top]));
    for (const face of placed) this.dressFace(face, sides, wetSides, tops);
    this.dressCorners(placed);
    for (const face of placed) {
      if (face.inside && !face.lintel) {
        this.addCaveBarrier(face.level, face.x, face.z, face.dx, face.dz, CELL_SIZE / 2, CLIFF_STONE_MAX_OUT);
      }
      for (const detail of face.caveDetails || []) {
        this.dressCaveDetail(face, detail);
        const mushroom = caveMushroom(face.style, detail);
        if (mushroom) this.dressMushrooms(face, detail, mushroom, groundHeightAt);
      }
      if (face.caveRock && !face.doorBefore && !face.doorAfter) this.dressCaveBase(face);
      if (face.style === 'coastal' && face.entranceDistance < 6) this.dressCaveMoss(face);
      if (face.lintel || face.inside || face.wet || face.top - face.foot < TERRACE_MIN_WALL) continue;
      if (hashValues(face.x, face.z, 40) < TERRACE_CHANCE) this.dressTerrace(face);
    }
    for (const face of faces || []) {
      if (face.rim) this.dressRim(face);
    }
    if (debris.length) this.dressDebris(debris);
    if (groundHeightAt) this.pullInside(groundHeightAt);
    this.buildChunks(materialFor);
  }

  createBoulders(faces, level, seaDepthAt, materialFor, shallows) {
    this.pieces = [];
    const boulders = [];
    for (const face of faces) {
      const noise = (salt) => hashValues(face.x, face.z, salt);
      const thick = valueNoise(face.x / BOULDER.patch, face.z / BOULDER.patch);
      if (noise(120) > BOULDER.chance * smoothstep(0.25, 0.6, thick)) continue;
      const count = 1 + Math.floor(noise(121) * BOULDER.most);
      const center = (noise(122) - 0.5) * CELL_SIZE * 0.6;
      const side = noise(123) < 0.5 ? -1 : 1;
      for (let i = 0; i < count; i += 1) {
        const salt = 130 + i * 10;
        const half = between(BOULDER.half, noise(salt)) * Math.pow(BOULDER.shrink, i);
        const along = center + (i ? side * (i % 2 ? 1 : -1) * (0.75 + noise(salt + 1) * 0.6) : 0);
        const out = half * (i ? 1 : 0.55) + noise(salt + 2) * BOULDER.out;
        const x = face.x + face.dx * out + face.dz * along;
        const z = face.z + face.dz * out - face.dx * along;
        const depth = seaDepthAt(x, z);
        if (depth === null || depth < BOULDER.shallowest) continue;
        const boulder = this.addBoulder({ x, z, half, depth, level, style: face.style, seaX: face.dx, seaZ: face.dz }, (index) => noise(salt + index));
        if (boulder) boulders.push(boulder);
      }
    }
    this.addNeedles(faces, level, seaDepthAt, boulders);
    if (shallows) this.addShallowRocks(shallows, level, boulders);
    this.buildChunks(materialFor);
    return boulders;
  }

  addBoulder({ x, z, half, depth, level, style, seaX, seaZ }, noise) {
    const shape = this.shapeFor(BOULDER.keys[Math.floor(noise(3) * BOULDER.keys.length) % BOULDER.keys.length]);
    if (!shape) return null;
    const sunk = Math.min(depth, BOULDER.sunk) + SINK;
    const height = sunk + half * between(BOULDER.above, noise(4));
    const waist = Math.sqrt(Math.max(0.2, 1 - Math.pow(sunk / height * 2 - 1, 2)));
    const halfX = half * between(STRETCH_WIDE, noise(5));
    const halfZ = half * between(STRETCH_DEEP, noise(6));
    const yaw = noise(7) * Math.PI * 2;
    const piece = {
      key: shape.key, style, mossy: false, shore: level - BOULDER.dryFrom, shade: BOULDER.shade,
      x, y: level - sunk, z, yaw,
      pitch: 0, roll: 0,
      scaleX: halfX / waist / shape.side, scaleY: height / shape.height, scaleZ: halfZ / waist / shape.front,
    };
    this.pieces.push(piece);
    return { x, z, yaw, halfX, halfZ, seaX, seaZ, foam: noise(8), piece };
  }

  addShallowRocks({ cells, depthAt, seaDirAt }, level, boulders) {
    const fits = (x, z, half) => {
      const reach = half * STRETCH_WIDE[1] + SHALLOWS.room;
      return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].every(([dx, dz]) => {
        const depth = depthAt(x + dx * reach, z + dz * reach);
        return depth !== null && depth > SHALLOWS.step;
      });
    };
    for (const [cx, cz] of cells) {
      const cellX = cx * CELL_SIZE;
      const cellZ = cz * CELL_SIZE;
      const noise = (salt) => hashValues(cellX, cellZ, 800 + salt);
      const thick = valueNoise(cellX / SHALLOWS.patch + 31, cellZ / SHALLOWS.patch - 17);
      if (noise(0) > SHALLOWS.chance * smoothstep(SHALLOWS.thick[0], SHALLOWS.thick[1], thick)) continue;
      const middle = depthAt(cellX, cellZ);
      if (middle === null || middle < SHALLOWS.step || middle > SHALLOWS.deepest) continue;
      if (boulders.some((other) => Math.hypot(other.x - cellX, other.z - cellZ) < SHALLOWS.apart)) continue;
      const sea = seaDirAt(cellX, cellZ);
      const largest = between(SHALLOWS.half, noise(1));
      const count = 1 + Math.floor(noise(2) * SHALLOWS.most);
      const turn = noise(3) * Math.PI * 2;
      for (let i = 0; i < count; i += 1) {
        const near = (salt) => hashValues(i * 7.31, cellX, cellZ, salt);
        const half = largest * Math.pow(SHALLOWS.shrink, i);
        const reach = i ? largest * between(SHALLOWS.reach, near(1)) + half * 0.5 : 0;
        const x = cellX + Math.cos(turn + i * 2.2) * reach;
        const z = cellZ + Math.sin(turn + i * 2.2) * reach;
        if (!fits(x, z, half)) continue;
        const boulder = this.addBoulder({ x, z, half, depth: depthAt(x, z), level, style: 'stone', seaX: sea.x, seaZ: sea.z }, near);
        if (boulder) boulders.push(boulder);
      }
    }
  }

  perchesOn(boulder, level) {
    if (boulder.perches) return boulder.perches;
    const { source } = this.shapeFor(boulder.piece.key);
    const positions = source.getVerticesData('position');
    const indices = source.getIndices();
    const matrix = pieceMatrix(boulder.piece);
    const corners = [];
    for (let i = 0; i < positions.length; i += 3) corners.push(Vector3.TransformCoordinates(Vector3.FromArray(positions, i), matrix));
    const tops = new Map();
    for (let i = 0; i < indices.length; i += 3) this.markTops(tops, corners[indices[i]], corners[indices[i + 1]], corners[indices[i + 2]]);
    boulder.perches = [...tops.values()]
      .filter(({ y, flat }) => flat && y > level + PERCH_LIFT[0] && y < level + PERCH_LIFT[1])
      .map(({ x, y, z }) => ({ x, y, z }));
    return boulder.perches;
  }

  markTops(tops, a, b, c) {
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(area) < 1e-6) return;
    const normal = Vector3.Cross(b.subtract(a), c.subtract(a));
    const flat = Math.abs(normal.y) >= normal.length() * PERCH_FLAT;
    const last = (axis) => Math.floor(Math.max(a[axis], b[axis], c[axis]) / PERCH_STEP);
    const first = (axis) => Math.ceil(Math.min(a[axis], b[axis], c[axis]) / PERCH_STEP);
    for (let gx = first('x'); gx <= last('x'); gx += 1) {
      for (let gz = first('z'); gz <= last('z'); gz += 1) {
        const x = gx * PERCH_STEP;
        const z = gz * PERCH_STEP;
        const second = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
        const third = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
        if (second < 0 || third < 0 || second + third > 1) continue;
        const y = a.y + (b.y - a.y) * second + (c.y - a.y) * third;
        const key = `${gx}|${gz}`;
        if (!tops.has(key) || tops.get(key).y < y) tops.set(key, { x, y, z, flat });
      }
    }
  }

  addNeedles(faces, level, seaDepthAt, boulders) {
    const shape = this.shapeFor(NEEDLE.key);
    if (!shape) return;
    const placed = [];
    const add = (face, x, z, half, above, noise) => {
      const depth = seaDepthAt(x, z);
      if (depth === null || depth < NEEDLE.deepest) return;
      const sunk = Math.min(depth, BOULDER.sunk) + SINK;
      const yaw = noise(7) * Math.PI * 2;
      const halfZ = half * between(NEEDLE.deep, noise(8));
      const piece = {
        key: shape.key, style: 'stone', mossy: false, shore: level, foot: level, top: level + above, tone: NEEDLE.tone,
        x, y: level - sunk, z, yaw, pitch: 0, roll: (noise(10) - 0.5) * CRAG.tilt,
        scaleX: half / shape.side, scaleY: (sunk + above) / shape.height, scaleZ: halfZ / shape.front,
      };
      this.pieces.push(piece);
      boulders.push({ x, z, yaw, halfX: half, halfZ, seaX: face.dx, seaZ: face.dz, foam: noise(11), piece });
    };
    for (const face of faces) {
      const noise = (salt) => hashValues(face.x, face.z, 600 + salt);
      if (noise(0) > NEEDLE.chance) continue;
      const out = between(NEEDLE.away, noise(1));
      const along = (noise(2) - 0.5) * 2 * NEEDLE.drift;
      const x = face.x + face.dx * out + face.dz * along;
      const z = face.z + face.dz * out - face.dx * along;
      if (placed.some((spot) => Math.hypot(spot.x - x, spot.z - z) < NEEDLE.apart)) continue;
      const open = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => {
        const depth = seaDepthAt(x + dx * NEEDLE.room, z + dz * NEEDLE.room);
        return depth !== null && depth >= NEEDLE.deepest;
      });
      if (!open) continue;
      placed.push({ x, z });
      const half = between(NEEDLE.half, noise(3));
      const above = between(NEEDLE.above, noise(4));
      add(face, x, z, half, above, noise);
      const turn = noise(5) * Math.PI * 2;
      for (let i = 0; i < Math.floor(noise(6) * (NEEDLE.friends + 1)); i += 1) {
        const near = (salt) => noise(20 + i * 20 + salt);
        const angle = turn + i * 2.2;
        const reach = half * between(NEEDLE.friendAway, near(0));
        add(face, x + Math.cos(angle) * reach, z + Math.sin(angle) * reach,
          half * between(NEEDLE.friendHalf, near(1)), above * between(NEEDLE.friendAbove, near(2)), near);
      }
    }
  }

  dressDebris(debris) {
    const key = 'caveChip';
    if (!this.shapes.has(key)) {
      const source = CreatePolyhedron(key, { custom: {
        vertex: [
          [-0.5, -0.3, -0.26], [0.26, -0.3, -0.5], [0.5, -0.3, 0.18], [-0.26, -0.3, 0.5],
          [-0.33, 0.38, -0.18], [0.13, 0.66, -0.24], [0.37, 0.21, 0.12], [-0.18, 0.42, 0.28],
        ],
        face: [
          [0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0],
        ],
      } }, this.s);
      source.setEnabled(false);
      source.isPickable = false;
      this.shapes.set(key, { source });
    }
    for (const stone of debris) this.pieces.push({ ...stone, key, style: 'coastalDebris', mossy: false });
  }

  addCaveBarrier(level, x, z, dx, dz, half, depth) {
    const barrier = { x, z, dx, dz, half, depth };
    const reach = half + depth + CELL_SIZE / 2;
    for (let cx = Math.round((x - reach) / CELL_SIZE); cx <= Math.round((x + reach) / CELL_SIZE); cx++) {
      for (let cz = Math.round((z - reach) / CELL_SIZE); cz <= Math.round((z + reach) / CELL_SIZE); cz++) {
        const key = `${level}|${cx},${cz}`;
        if (!this.caveBarriers.has(key)) this.caveBarriers.set(key, []);
        this.caveBarriers.get(key).push(barrier);
      }
    }
  }

  caveOverlap(x, z, level, radius) {
    const list = this.caveBarriers.get(`${level}|${Math.round(x / CELL_SIZE)},${Math.round(z / CELL_SIZE)}`);
    let overlap = -Infinity;
    if (!list) return overlap;
    for (const b of list) {
      const u = x - b.x;
      const v = z - b.z;
      const along = Math.max(0, Math.abs(u * b.dz - v * b.dx) - b.half);
      const across = u * b.dx + v * b.dz;
      overlap = Math.max(overlap, radius + b.depth - Math.hypot(along, across));
    }
    return overlap;
  }

  dressCaveDetail(face, { key, height, along, out, turn, puddle }) {
    const shape = this.shapes.get(key);
    if (!shape?.detailMaterial) return;
    const size = Math.min(height, face.top - face.foot);
    const scale = size / shape.height;
    const standing = key === 'stalagmites';
    const x = face.x + face.dx * out + face.dz * along;
    const z = face.z + face.dz * out - face.dx * along;
    if (standing) {
      const box = shape.source.getBoundingInfo().boundingBox.extendSize;
      this.addCaveBarrier(face.level, x, z, face.dx, face.dz, 0, Math.min(box.x, box.z) * scale);
    }
    this.pieces.push({
      key, style: face.style, mossy: false, puddle,
      x,
      y: standing ? face.foot + size * 0.39 : face.top - size * 0.52,
      z,
      yaw: Math.atan2(face.dx, face.dz) + turn, pitch: 0, roll: 0,
      scaleX: scale, scaleY: scale, scaleZ: scale,
    });
  }

  dressMushrooms(face, detail, key, groundHeightAt) {
    const shape = this.shapes.get(key);
    if (!shape) return;
    const noise = salt => hashValues(face.x, face.z, face.level, salt);
    const pool = detail.puddle;
    const center = pool ? -Math.sign(detail.along || 1) * 0.66 : detail.along;
    const depth = pool ? pool.out + 0.14 : face.caveRock ? 0.93 : 0.59;
    const count = pool ? 7 + Math.floor(noise(90) * 3) : 3;
    const turn = noise(91) * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const angle = turn + i * 2.4;
      const radius = Math.sqrt(i) * (pool ? 0.1 : 0.115);
      const along = center + Math.cos(angle) * radius;
      const out = depth + Math.sin(angle) * radius;
      const x = face.x + face.dx * out + face.dz * along;
      const z = face.z + face.dz * out - face.dx * along;
      const height = (pool ? 0.162 * (1 - i * 0.065) : 0.18 * (1 - i * 0.12)) * (0.86 + noise(92 + i) * 0.26);
      const scaleY = height / shape.height;
      const width = scaleY * (pool ? 0.91 : 0.61) * (0.9 + noise(98 + i) * 0.2);
      this.pieces.push({
        key, style: face.style, mossy: false, x, z,
        y: groundHeightAt(x, z, face.level) - shape.bottom * scaleY - 0.008,
        yaw: noise(104 + i) * Math.PI * 2, pitch: (noise(110 + i) - 0.5) * 0.32, roll: 0,
        scaleX: width, scaleY, scaleZ: width,
      });
    }
  }

  dressCaveMoss(face) {
    const noise = salt => hashValues(face.x, face.z, face.level, salt);
    const pool = face.caveDetails.find(detail => detail.puddle);
    const side = pool ? Math.sign(pool.along) || 1 : noise(81) < 0.5 ? -1 : 1;
    const center = pool ? side * 0.76 : side * (0.25 + 0.31 * noise(82));
    const count = !pool && face.entranceDistance < 3.5 ? 2 : 1;
    if (!this.shapes.has('caveMoss')) this.shapes.set('caveMoss', caveMossShape(this.s));
    for (let i = 0; i < count; i++) {
      const along = center - i * side * 0.41;
      const out = CLIFF_STONE_MAX_OUT + (face.caveRock ? 0.24 : 0.015) + noise(83 + i) * 0.09;
      const scale = (0.86 + 0.42 * noise(85 + i)) * (i ? 0.55 : 1) * (1 - 0.065 * face.entranceDistance);
      this.pieces.push({
        key: 'caveMoss', style: face.style, mossy: false,
        x: face.x + face.dx * out + face.dz * along,
        y: face.foot - 0.008,
        z: face.z + face.dz * out - face.dx * along,
        yaw: Math.atan2(face.dx, face.dz) + (noise(87 + i) - 0.5) * 0.85 + i * Math.PI,
        pitch: 0, roll: 0, scaleX: scale, scaleY: scale, scaleZ: scale * (0.8 + noise(89 + i) * 0.5),
      });
    }
  }

  dressRim(face) {
    const { x, z, dx, dz, foot, style, bridge } = face;
    for (let i = 0; i < (bridge ? 4 : 7); i++) {
      const noise = salt => hashValues(x, z, i, salt);
      const key = i % 2 ? 'cliff_stone_ledge' : 'cliff_stone_block';
      const shape = this.shapeFor(key);
      if (!shape) continue;
      const along = (noise(1) - 0.5) * 2;
      const width = 0.52 + noise(2) * 1.25;
      const height = (bridge ? 0.18 : 0.33) + noise(3) * (bridge ? 0.34 : 1.04);
      const drop = i < 3 ? 0 : noise(4) * (bridge ? 0.39 : 2.4);
      this.pieces.push({
        key, style, x: x + dz * along, z: z - dx * along, y: foot - height * 0.88 - drop,
        yaw: Math.atan2(dx, dz) + (noise(5) - 0.5) * 0.48,
        pitch: noise(6) * 0.19, roll: noise(7) * 0.23 - 0.11,
        scaleX: width / (2 * shape.side), scaleY: height / shape.height,
        scaleZ: (0.28 + noise(8) * (bridge ? 0.21 : 0.59)) / shape.front,
      });
    }
  }

  dressCaveBase(face) {
    const noise = salt => hashValues(face.x, face.z, face.level, salt);
    const side = noise(52) < 0.5 ? -1 : 1;
    const center = side * (0.16 + noise(53) * 0.22);
    const yaw = Math.atan2(face.dx, face.dz);
    const add = (key, along, out, lift, width, height, depth, turn, roll) => {
      const shape = this.shapeFor(key);
      if (!shape) return;
      const x = face.x + face.dx * out + face.dz * along;
      const z = face.z + face.dz * out - face.dx * along;
      const lowStone = height + lift <= 0.35;
      if (!lowStone) {
        this.addCaveBarrier(face.level, x, z, face.dx, face.dz, Math.max(0, width - depth) / 2, depth / 2);
      }
      this.pieces.push({
        key, style: lowStone && face.style === 'coastal' ? 'coastalDebris' : face.style, mossy: false,
        x,
        y: face.foot + lift,
        z,
        yaw: yaw + turn, pitch: 0, roll,
        scaleX: width / (2 * shape.side), scaleY: height / shape.height, scaleZ: depth / (2 * shape.front),
      });
    };
    if (face.caveRock === 'stack') {
      const height = Math.min(face.top - face.foot - 0.25, 1.65 + noise(54) * 0.95);
      add('cliff_stone_stack', center, 0.04, -0.14, 1.26, height, 0.86, side * 0.19, side * 0.1);
      add('cliff_stone_block', center - side * 0.48, 0.22, -0.17, 0.85, height * 0.42, 0.74, -side * 0.28, -side * 0.12);
    } else if (face.caveRock === 'shelf') {
      const lift = 0.32 + noise(55) * 0.42;
      add('cliff_stone_wide_b', center, 0.03, -0.15, 1.58, lift + 0.34, 0.84, 0.12, side * 0.09);
      add('cliff_stone_ledge', center * 0.5, 0.07, lift, 1.84, 0.44, 0.81, -0.06, side * 0.08);
    }
    const base = face.caveRock === 'scree' ? 0.19 : 0.43;
    for (let i = 0; i < 7; i++) {
      const salt = 60 + i * 5;
      const width = (0.46 + noise(salt) * 0.22) * Math.pow(0.75, i);
      const along = center + (noise(salt + 1) - 0.5) * 1.14;
      const out = base + noise(salt + 2) * 0.29;
      const height = width * (0.35 + noise(salt + 3) * 0.4);
      add(i % 2 ? 'cliff_stone_slab' : 'cliff_stone_block', along, out, -height * 0.31,
        width, height, width * 0.77, noise(salt + 4) * Math.PI, 0.15 * side);
    }
  }

  dressTerrace(face) {
    const shape = this.shapeFor(PIECES[face.style].terrace);
    if (!shape) return;
    const ledge = face.foot + (face.top - face.foot) * between(TERRACE_HEIGHT, hashValues(face.x, face.z, 41));
    const scaleX = between(TERRACE_WIDE, hashValues(face.x, face.z, 42));
    const scaleZ = between(TERRACE_DEEP, hashValues(face.x, face.z, 43));
    const reachOut = between(TERRACE_OUT, hashValues(face.x, face.z, 44));
    const out = reachOut - shape.front * scaleZ;
    const alongX = face.dx !== 0 ? 0 : 1;
    const alongZ = face.dx !== 0 ? 1 : 0;
    const along = (hashValues(face.x, face.z, 45) - 0.5) * 0.4;
    this.pieces.push({
      key: shape.key,
      style: face.style,
      mossy: !face.dry,
      scaleX,
      scaleY: TERRACE_THICK,
      scaleZ,
      yaw: Math.atan2(face.dx, face.dz) + (hashValues(face.x, face.z, 46) - 0.5) * 0.3,
      pitch: 0,
      roll: Math.PI,
      x: face.x + face.dx * out + alongX * along,
      y: ledge,
      z: face.z + face.dz * out + alongZ * along,
    });
    const spread = shape.side * scaleX * TERRACE_GRASS_SPREAD;
    const front = reachOut - TERRACE_GRASS_EDGE;
    for (const step of [-1, 0, 1]) {
      const across = along + step * spread;
      this.terraceAnchors.push({
        cx: face.cx,
        cz: face.cz,
        x: face.x + face.dx * front + alongX * across,
        y: ledge,
        z: face.z + face.dz * front + alongZ * across,
        dirX: face.dx,
        dirZ: face.dz,
        depth: front,
        drop: ledge - face.foot,
      });
    }
  }

  dressCorners(faces) {
    const byCell = new Map();
    for (const face of faces) {
      if (face.lintel || face.wet) continue;
      const id = `${face.cx},${face.cz}`;
      if (!byCell.has(id)) byCell.set(id, []);
      byCell.get(id).push(face);
    }
    for (const list of byCell.values()) {
      for (const first of list) {
        if (first.dx === 0) continue;
        for (const second of list) {
          if (second.dz === 0) continue;
          this.dressCorner({
            style: first.style,
            inside: first.inside,
            calm: first.calm || second.calm,
            bare: first.bare || second.bare,
            dry: first.dry || second.dry,
            shore: first.shore ?? second.shore,
            x: first.x,
            z: second.z,
            dirX: first.dx * Math.SQRT1_2,
            dirZ: second.dz * Math.SQRT1_2,
            top: Math.min(first.top, second.top),
            foot: Math.max(first.foot, second.foot),
          });
        }
      }
    }
  }

  addCrags(spot, { width, sticks, sway, lip, salt, tower = false }) {
    const keys = tower ? PIECES[spot.style].tower : PIECES[spot.style].crag;
    const noise = (index) => hashValues(spot.x, spot.z, salt + index);
    const height = spot.top - spot.foot;
    const crags = [];
    let y = spot.foot - SINK;
    for (let tier = 0; tier < ROW_LIMIT; tier += 1) {
      const step = tier * 10;
      const shape = this.shapeFor(keys[Math.floor(noise(step) * keys.length) % keys.length]);
      if (!shape) return crags;
      const left = spot.top + (tower ? between(TOWER.lip, noise(step + 1)) : lip * noise(step + 1)) - y;
      const single = tower || (tier === 0 && height <= CRAG.tier[1]);
      const tall = tower ? left : single ? left * Math.min(1, between(CRAG.short, noise(step + 2))) : Math.min(left, between(CRAG.tier, noise(step + 2)));
      const along = sway * (noise(step + 3) - 0.5) * 2;
      const half = width * between([0.85, 1.1], noise(step + 4)) / 2;
      const deep = width * between(tower ? TOWER.depth : CRAG.depth, noise(step + 5)) / 2;
      const out = between(sticks, noise(step + 6)) - deep;
      const x = spot.x + spot.dirX * out + spot.dirZ * along;
      const z = spot.z + spot.dirZ * out - spot.dirX * along;
      this.pieces.push({
        key: shape.key, style: spot.style, x, y, z, foot: spot.foot, top: spot.top, shore: spot.shore, tone: tower ? TOWER.tone : undefined,
        mossy: !spot.dry && tall >= left - 0.05 && noise(step + 7) < PIECES[spot.style].moss,
        yaw: Math.atan2(spot.dirX, spot.dirZ) + (noise(step + 8) - 0.5) * CRAG.turn,
        pitch: 0, roll: (noise(step + 9) - 0.5) * CRAG.tilt,
        scaleX: half / shape.side, scaleY: tall / shape.height, scaleZ: deep / shape.front,
      });
      crags.push({ along, half, low: y, high: y + tall, tower });
      y += tall * CRAG.overlap;
      if (single || spot.top - y < CRAG.minWall / 2) return crags;
    }
    return crags;
  }

  dressCrags(face, { openBefore, openAfter }, tops) {
    if (face.inside || face.lintel || face.wet || face.bare || face.doorBefore || face.doorAfter) return [];
    if (face.top - face.foot < CRAG.minWall || hashValues(face.x, face.z, 200) > CRAG.chance) return [];
    const alongX = face.dx !== 0 ? 0 : 1;
    const alongZ = face.dx !== 0 ? 1 : 0;
    const level = (step) => Math.abs((tops.get(`${face.cx + alongX * step},${face.cz + alongZ * step}|${face.dx},${face.dz}`) ?? Infinity) - face.top) < CRAG.sameTop;
    const free = !openBefore && !openAfter && level(-1) && level(1);
    if (this.towerFits(face, 202)) {
      const wide = this.towerWidth(face, [TOWER.width[0], free ? TOWER.width[1] : TOWER.narrow]);
      return this.addCrags({ ...face, dirX: face.dx, dirZ: face.dz }, { width: wide, sticks: TOWER.out, sway: free ? CRAG.along : 0.12, salt: 210, tower: true });
    }
    const width = free ? between(CRAG.width, hashValues(face.x, face.z, 201)) : between([1.4, 1.9], hashValues(face.x, face.z, 201));
    return this.addCrags({ ...face, dirX: face.dx, dirZ: face.dz }, { width, sticks: CRAG.out, sway: free ? CRAG.along : 0.12, lip: face.calm ? LIP_MAX : CRAG.lip, salt: 210 });
  }

  towerFits({ x, z, top, foot, style, calm }, salt) {
    const height = top - foot;
    return !calm && PIECES[style].tower && height >= TOWER.height[0] && height <= TOWER.height[1] 
      && hashValues(x, z, salt) < TOWER.chance * smoothstep(TOWER.thick[0], TOWER.thick[1], valueNoise(x / TOWER.patch, z / TOWER.patch));
  }

  towerWidth({ top, foot }, [least, most]) {
    return Math.max(least, Math.min(most, (top - foot) * TOWER.slim));
  }

  dressScree(face) {
    if (face.inside || face.lintel || face.wet || face.doorBefore || face.doorAfter) return;
    const noise = (salt) => hashValues(face.x, face.z, salt);
    if (face.top - face.foot < LOW_WALL || noise(300) > SCREE.chance) return;
    const keys = PIECES[face.style].scree;
    const count = 1 + Math.floor(noise(301) * SCREE.most);
    const center = (noise(302) - 0.5) * 1.1;
    for (let i = 0; i < count; i += 1) {
      const salt = 310 + i * 10;
      const shape = this.shapeFor(keys[Math.floor(noise(salt) * keys.length) % keys.length]);
      if (!shape) continue;
      const half = between(SCREE.half, noise(salt + 1)) * Math.pow(SCREE.shrink, i);
      const along = Math.max(-0.85, Math.min(0.85, center + (noise(salt + 2) - 0.5) * 1.3));
      const out = between(SCREE.out, noise(salt + 3));
      const height = half * between([0.9, 1.6], noise(salt + 4));
      this.pieces.push({
        key: shape.key, style: face.style, mossy: false, foot: face.foot, top: face.top, shore: face.shore, tone: 0.45,
        x: face.x + face.dx * out + face.dz * along,
        y: face.foot - height * SCREE.sunk,
        z: face.z + face.dz * out - face.dx * along,
        yaw: noise(salt + 5) * Math.PI * 2, pitch: 0, roll: (noise(salt + 6) - 0.5) * 0.5,
        scaleX: half / shape.side, scaleY: height / shape.height, scaleZ: half * 0.85 / shape.front,
      });
    }
  }

  pullInside(groundHeightAt) {
    this.pieces = this.pieces.filter((piece) => {
      if (!piece.inward || !this.pokesOut(piece, groundHeightAt)) return true;
      const { x, z, scaleZ } = piece;
      return POKE.moves.some((move, index) => {
        piece.x = x + piece.inward[0] * move;
        piece.z = z + piece.inward[1] * move;
        piece.scaleZ = scaleZ * Math.pow(POKE.flatten, index + 1);
        return !this.pokesOut(piece, groundHeightAt);
      });
    });
  }

  pokesOut(piece, groundHeightAt) {
    const top = piece.y + this.shapeFor(piece.key).height * piece.scaleY;
    const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
      .some(([dx, dz]) => groundHeightAt(piece.x + dx * POKE.reach, piece.z + dz * POKE.reach, 0) < top);
    if (!near) return false;
    const points = this.shapeFor(piece.key).source.getVerticesData('position');
    const matrix = pieceMatrix(piece);
    for (let i = 0; i < points.length; i += POKE.stride) {
      const point = Vector3.TransformCoordinates(new Vector3(points[i], points[i + 1], points[i + 2]), matrix);
      const covered = [-POKE.margin, POKE.margin].every((dx) => [-POKE.margin, POKE.margin]
        .every((dz) => point.y <= groundHeightAt(point.x + dx, point.z + dz, 0) + POKE.slack));
      if (!covered) return true;
    }
    return false;
  }

  dressCorner(corner) {
    const keys = PIECES[corner.style].corner;
    const yaw = Math.atan2(corner.dirX, corner.dirZ);
    if (!corner.inside && !corner.bare && corner.top - corner.foot >= CRAG.minWall && hashValues(corner.x, corner.z, 400) < CORNER_CRAG.chance) {
      const tower = this.towerFits(corner, 402);
      const width = tower ? this.towerWidth(corner, TOWER.cornerWidth) : between(CORNER_CRAG.width, hashValues(corner.x, corner.z, 401));
      this.addCrags(corner, { width, sticks: tower ? TOWER.cornerOut : CORNER_CRAG.out, sway: 0, lip: corner.calm ? LIP_MAX : CRAG.lip, salt: 410, tower });
    }
    let y = corner.foot - SINK;
    for (let row = 0; row < ROW_LIMIT; row += 1) {
      const shape = this.shapeFor(keys[Math.floor(hashValues(corner.x, corner.z, row, 21) * keys.length) % keys.length]);
      if (!shape) return;
      const look = this.lookOf(corner.x, corner.z, row, between(CORNER_SCALE, hashValues(corner.x, corner.z, row, 7)));
      if (corner.inside) look.scaleZ = Math.min(look.scaleZ, (CORNER_OUT + INSIDE_BACK) / (2 * shape.front));
      look.scaleX = Math.min(look.scaleX, look.scaleZ);
      look.pitch = 0;
      look.roll = 0;
      const reach = shape.height * look.scaleY;
      const capped = y + reach * ROW_OVERLAP >= corner.top;
      const lip = corner.inside ? -INSIDE_CEILING_GAP : hashValues(corner.x, corner.z, row, 9) * LIP_MAX * 0.5;
      const out = CORNER_OUT - shape.front * look.scaleZ;
      this.pieces.push({
        ...look,
        key: shape.key,
        style: corner.style,
        foot: corner.foot,
        top: corner.top,
        shore: corner.shore,
        inward: corner.inside ? [corner.dirX, corner.dirZ] : null,
        mossy: !corner.inside && !corner.dry && capped && hashValues(corner.x, corner.z, row, 31) < PIECES[corner.style].moss,
        yaw: yaw + look.turn,
        x: corner.x + corner.dirX * out,
        y: capped || (corner.inside && y + reach > corner.top + lip) ? corner.top + lip - reach : y,
        z: corner.z + corner.dirZ * out,
      });
      if (capped) return;
      y += reach * ROW_OVERLAP;
    }
  }

  dressFace(face, sides, wetSides, tops) {
    const pieces = PIECES[face.style];
    const low = face.top - face.foot < LOW_WALL ? LOW_WALL_SCALE : 1;
    const yaw = Math.atan2(face.dx, face.dz);
    const alongX = face.dx !== 0 ? 0 : 1;
    const alongZ = face.dx !== 0 ? 1 : 0;
    const openAt = (step) => !sides.has(`${face.cx + alongX * step},${face.cz + alongZ * step}|${face.dx},${face.dz}`)
      && !sides.has(`${face.cx + alongX * step + face.dx},${face.cz + alongZ * step + face.dz}|${-alongX * step},${-alongZ * step}`);
    const wetAt = (step) => wetSides.has(`${face.cx + alongX * step},${face.cz + alongZ * step}|${face.dx},${face.dz}`);
    const openBefore = openAt(-1) || wetAt(-1);
    const openAfter = openAt(1) || wetAt(1);
    const crags = this.dressCrags(face, { openBefore, openAfter }, tops);
    this.dressScree(face);
    let y = face.lintel ? face.foot + LINTEL_GAP : face.foot - SINK;
    for (let row = 0; row < ROW_LIMIT; row += 1) {
      const columns = row % 2 ? COLUMNS_ODD : COLUMNS_EVEN;
      let tallest = 0;
      let finished = false;
      columns.forEach((column, index) => {
        const salt = row * 10 + index;
        const shape = this.shapeFor(pieces.wall[Math.floor(hashValues(face.x, face.z, salt, 1) * pieces.wall.length) % pieces.wall.length]);
        if (!shape) {
          finished = true;
          return;
        }
        const scale = between(SCALE_RANGE, hashValues(face.x, face.z, salt, 2)) * low;
        const lip = face.inside ? -INSIDE_CEILING_GAP : hashValues(face.x, face.z, salt, 3) * LIP_MAX;
        const look = this.lookOf(face.x, face.z, salt, scale);
        if (face.inside) {
          look.pitch *= INSIDE_TILT;
          look.roll *= INSIDE_TILT;
        }
        if (face.lintel) look.scaleY = Math.min(look.scaleY, (face.top + lip - face.foot - LINTEL_GAP) / shape.height);
        const reach = shape.height * look.scaleY;
        const capped = y + reach * ROW_OVERLAP >= face.top;
        if (capped) finished = true;
        const along = (openBefore && column <= -1 ? END_ALONG : column) + (hashValues(face.x, face.z, salt, 4) - 0.5) * ALONG_JITTER * 2;
        tallest = Math.max(tallest, reach);
        if ((face.doorAfter && along > DOOR_CLEAR) || (face.doorBefore && along < -DOOR_CLEAR)) return;
        const place = (face.dz || -face.dx) * along;
        const middle = y + reach / 2;
        if (crags.some((crag) => Math.abs(place - crag.along) < crag.half * CRAG.hides && middle > crag.low && middle < crag.high)) return;
        const towardEnd = (openAfter && along > 0) || (openBefore && along < 0);
        if (towardEnd) look.scaleX = Math.min(look.scaleX, (1 + END_SLACK - Math.abs(along)) / shape.side);
        const stick = towardEnd || face.wet ? MIN_OUT : between([MIN_OUT, CLIFF_STONE_MAX_OUT], hashValues(face.x, face.z, salt, 5));
        if (face.inside) look.scaleZ = Math.min(look.scaleZ, (stick + INSIDE_BACK) / (2 * shape.front));
        const out = stick - shape.front * look.scaleZ;
        this.pieces.push({
          ...look,
          key: shape.key,
          style: face.style,
          foot: face.foot,
          top: face.top,
          shore: face.shore,
          inward: face.inside ? [face.dx, face.dz] : null,
          mossy: !face.inside && !face.wet && !face.dry && capped && hashValues(face.x, face.z, salt, 31) < pieces.moss,
          wet: Boolean(face.wet),
          shade: crags[0]?.tower ? TOWER.seam : 1,
          yaw: yaw + look.turn + (hashValues(face.x, face.z, salt, 6) - 0.5) * YAW_JITTER,
          x: face.x + face.dx * out + alongX * along,
          y: capped || (face.inside && y + reach > face.top + lip) ? face.top + lip - reach : y,
          z: face.z + face.dz * out + alongZ * along,
        });
      });
      if (finished) return;
      y += tallest * ROW_OVERLAP;
    }
  }

  lookOf(x, z, salt, scale) {
    return {
      scaleX: scale * between(STRETCH_WIDE, hashValues(x, z, salt, 11)),
      scaleY: scale * between(STRETCH_TALL, hashValues(x, z, salt, 12)),
      scaleZ: scale * between(STRETCH_DEEP, hashValues(x, z, salt, 13)),
      pitch: (hashValues(x, z, salt, 14) - 0.5) * TILT,
      roll: (hashValues(x, z, salt, 15) - 0.5) * TILT,
      turn: hashValues(x, z, salt, 16) < 0.5 ? 0 : Math.PI,
    };
  }

  toneOf(piece) {
    const tones = PIECES[piece.style]?.tones;
    if (!tones || piece.inward) return [1, 1, 1, 1];
    if (!Number.isFinite(piece.foot)) return [0, 1, 2].map(() => piece.shade ?? 1).concat(1);
    const middle = piece.y + this.shapeFor(piece.key).height * piece.scaleY / 2;
    const rise = piece.tone ?? Math.max(0, Math.min(1, (middle - piece.foot) / Math.max(1, piece.top - piece.foot)));
    const patch = valueNoise(piece.x / TONE_PATCH, piece.z / TONE_PATCH);
    const light = (piece.shade ?? 1) * (1 + (hashValues(piece.x, piece.y, piece.z, 500) - 0.5) * TONE_JITTER);
    const sun = smoothstep(SUNNY, 1, rise);
    return [0, 1, 2].map((i) => between([between([tones.low[i], tones.high[i]], rise), tones.sun[i]], sun) * between([tones.cool[i], tones.warm[i]], patch) * light).concat(1);
  }

  buildChunks(materialFor) {
    const byArea = new Map();
    for (const piece of this.pieces) {
      const areaX = Math.floor(piece.x / CHUNK_WORLD);
      const areaZ = Math.floor(piece.z / CHUNK_WORLD);
      const id = `${piece.key}|${piece.style}|${piece.mossy ? 1 : 0}|${piece.wet ? 1 : 0}|${areaX}|${areaZ}`;
      if (!byArea.has(id)) byArea.set(id, { key: piece.key, style: piece.style, mossy: piece.mossy, wet: piece.wet, areaX, areaZ, matrices: [], tones: [], shores: [] });
      const matrix = pieceMatrix(piece);
      byArea.get(id).matrices.push(matrix);
      byArea.get(id).tones.push(...this.toneOf(piece));
      byArea.get(id).shores.push(shoreMark(piece.shore));
      if (piece.puddle?.drip) {
        const tip = this.shapeFor(piece.key).tip;
        if (tip) this.dripTips.set(piece.puddle, Vector3.TransformCoordinates(tip, matrix));
      }
    }
    const old = new Map(this.chunks.map((chunk) => [chunk.id, chunk]));
    this.chunks = [];
    for (const [id, area] of byArea) {
      const shape = this.shapeFor(area.key);
      const material = shape.detailMaterial || materialFor(area.style, area.mossy, shape.model || shape.crag ? shape.source.material : null, area.wet);
      const buffer = new Float32Array(area.matrices.length * 16);
      area.matrices.forEach((matrix, index) => matrix.copyToArray(buffer, index * 16));
      const tones = new Float32Array(area.tones);
      const shores = new Float32Array(area.shores);
      const kept = old.get(id);
      if (kept) {
        old.delete(id);
        if (!sameValues(buffer, kept.buffer)) {
          kept.mesh.thinInstanceSetBuffer('matrix', buffer, 16, true);
          kept.buffer = buffer;
        }
        if (!sameValues(tones, kept.tones)) {
          kept.mesh.thinInstanceSetBuffer('color', tones, 4, true);
          kept.tones = tones;
        }
        if (!sameValues(shores, kept.shores)) {
          kept.mesh.thinInstanceSetBuffer(SHORE_ATTRIBUTE, shores, 1, true);
          kept.shores = shores;
        }
        kept.mesh.material = material;
        this.chunks.push(kept);
        continue;
      }
      const mesh = shape.source.clone(`cliffDress_${area.key}_${area.mossy ? 'moss_' : ''}${area.wet ? 'wet_' : ''}${area.areaX}_${area.areaZ}`, null, false);
      shareGeometry(shape.source, mesh, this.s);
      mesh.parent = null;
      mesh.material = material;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      mesh.thinInstanceSetBuffer('matrix', buffer, 16, true);
      mesh.thinInstanceSetBuffer('color', tones, 4, true);
      mesh.thinInstanceSetBuffer(SHORE_ATTRIBUTE, shores, 1, true);
      mesh.freezeWorldMatrix();
      mesh.setEnabled(!this.hidden);
      this.chunks.push({ id, mesh, buffer, tones, shores, minX: area.areaX * CHUNK_WORLD, minZ: area.areaZ * CHUNK_WORLD, enabled: true });
    }
    for (const chunk of old.values()) chunk.mesh.dispose(false, false);
  }

  stoneAt(point, margin) {
    for (const { mesh, buffer, minX, minZ } of this.chunks) {
      if (point.x < minX - STONE_SPAN || point.x > minX + CHUNK_WORLD + STONE_SPAN) continue;
      if (point.z < minZ - STONE_SPAN || point.z > minZ + CHUNK_WORLD + STONE_SPAN) continue;
      const { minimum, maximum } = mesh.getRawBoundingInfo().boundingBox;
      for (let i = 0; i < buffer.length; i += 16) {
        if (Math.hypot(point.x - buffer[i + 12], point.y - buffer[i + 13], point.z - buffer[i + 14]) > STONE_SPAN) continue;
        const spot = Vector3.TransformCoordinates(point, Matrix.Invert(Matrix.FromArray(buffer, i)));
        if (['x', 'y', 'z'].every((axis) => spot[axis] > minimum[axis] - margin && spot[axis] < maximum[axis] + margin)) return true;
      }
    }
    return false;
  }

  rockGap(ray) {
    let nearest = Infinity;
    const local = new Ray(new Vector3(), new Vector3());
    const middle = new Vector3();
    for (const { id, mesh, buffer, minX, minZ } of this.chunks) {
      if (SOFT_DRESS.test(id)) continue;
      if (ray.origin.x < minX - STONE_SPAN || ray.origin.x > minX + CHUNK_WORLD + STONE_SPAN) continue;
      if (ray.origin.z < minZ - STONE_SPAN || ray.origin.z > minZ + CHUNK_WORLD + STONE_SPAN) continue;
      const { boundingSphere, boundingBox } = mesh.getRawBoundingInfo();
      for (let i = 0; i < buffer.length; i += 16) {
        const matrix = Matrix.FromArray(buffer, i);
        const widest = Math.max(...[0, 4, 8].map((row) => Math.hypot(buffer[i + row], buffer[i + row + 1], buffer[i + row + 2])));
        Vector3.TransformCoordinatesToRef(boundingSphere.center, matrix, middle);
        if (Vector3.Distance(middle, ray.origin) > boundingSphere.radius * widest + ray.length) continue;
        Ray.TransformToRef(ray, Matrix.Invert(matrix), local);
        if (!local.intersectsBoxMinMax(boundingBox.minimum, boundingBox.maximum)) continue;
        const hit = mesh.intersects(local, false, undefined, false, matrix, true);
        if (hit.hit) nearest = Math.min(nearest, hit.distance);
      }
    }
    return nearest;
  }

  updateView(view) {
    if (!view) return;
    const inner = view.radius + VIEW_MARGIN;
    const outer = inner + VIEW_HYSTERESIS;
    for (const chunk of this.chunks) {
      const dx = Math.max(chunk.minX - view.x, 0, view.x - (chunk.minX + CHUNK_WORLD));
      const dz = Math.max(chunk.minZ - view.z, 0, view.z - (chunk.minZ + CHUNK_WORLD));
      const distance = Math.hypot(dx, dz);
      const enabled = chunk.enabled ? distance <= outer : distance <= inner;
      if (enabled === chunk.enabled) continue;
      chunk.enabled = enabled;
      chunk.mesh.setEnabled(enabled && !this.hidden);
    }
  }

  setHidden(hidden) {
    this.hidden = hidden;
    for (const chunk of this.chunks) chunk.mesh.setEnabled(chunk.enabled && !hidden);
  }
}
