// Část vodního systému: jezera a řeky — hladiny mimo moře, každá jen na svých buňkách.
// Jezero má všude stejnou výšku a stojí, řeka po proudu klesá a teče. U ústí se překryjí a hloubka i proud se prolnou.
// Patří k WaterSystem (sdílí jeho this).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector2 } from '@babylonjs/core/Maths/math.vector';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { CELL_SIZE, cellKey } from '../../utils/gridMath.js';
import { createWaterMaterial } from './waterShader.js';
import { swampPlants } from './swampPlants.js';
import { WATER_SINK, DEPTH_STEP, DEPTH_MAX, DEPTH_RANGE, CLIFF_DEPTH_JUMP, LAKE_OPEN_DIST, LAKE_FOAM_DIR } from './waterSettings.js';
import { reachDistance } from '../../utils/heightReach.js';
import { AUTO_CLIFF_STEP } from '../../utils/terrainField.js';
import { smoothstep } from '../../utils/noise.js';

const HALF = CELL_SIZE / 2;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const SMOOTH_PASSES = 2;
const SHORE_SPILL = 0.75;
const FALL_BLEND_LIMIT = 1;
const VALUES = 4;
const STEP_EDGE = 1e-3;
const JOIN_REACH = 6;
const JOIN_BLUR = 3;
const JOIN_FLOW = 0.5;
const JOIN_SHORE = 0.8;
const JOIN_FADE = 0.75;
const JOIN_FADE_GAIN = 1.6;
const JOIN_SAMPLES = [[0, 0, 1], ...[0.5, 1].flatMap((reach) => Array.from({ length: 8 }, (_, k) => {
  const angle = (k + reach) * Math.PI / 4;
  return [Math.cos(angle) * reach, Math.sin(angle) * reach, 1.2 - reach * 0.7];
}))];

function cellOf(x, z) {
  return cellKey(Math.floor((x + HALF) / CELL_SIZE), Math.floor((z + HALF) / CELL_SIZE));
}

export function extendIntoCliffs(raw, out, width, height) {
  for (let j = 0; j < height; j += 1) {
    for (let i = 0; i < width; i += 1) {
      const index = j * width + i;
      if (raw[index] > 0) continue;
      let deep = 0;
      for (const [di, dj] of SIDES) {
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= width || jj >= height) continue;
        const value = raw[jj * width + ii];
        if (value - raw[index] < CLIFF_DEPTH_JUMP) continue;
        if (value > deep) deep = value;
      }
      if (deep > 0) out[index] = deep;
    }
  }
}

function levelAcrossStep(all, x, z, fallback) {
  let best = -Infinity;
  for (const ox of [-STEP_EDGE, STEP_EDGE]) {
    for (const oz of [-STEP_EDGE, STEP_EDGE]) {
      const cell = all.get(cellOf(x + ox, z + oz));
      if (cell) best = Math.max(best, cell[0]);
    }
  }
  return Number.isFinite(best) ? best : fallback;
}

function sameWater(cell, level) {
  return Boolean(cell) && Math.abs(cell.level - level) < AUTO_CLIFF_STEP;
}

function waterCells(surfaces) {
  const water = new Map();
  for (const surface of surfaces) {
    for (const cell of surface.cells) {
      if (Number.isFinite(cell.level)) water.set(cellKey(cell.cx, cell.cz), { ...cell, surface });
    }
  }
  return water;
}

function waterJoins(water) {
  const joins = [];
  for (const { cx, cz, level, surface } of water.values()) {
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const next = water.get(cellKey(cx + dx, cz + dz));
      if (!sameWater(next, level) || next.surface === surface) continue;
      joins.push({ x: cx * CELL_SIZE + dx * HALF, z: cz * CELL_SIZE + dz * HALF });
    }
  }
  return joins;
}

function inflowOf(cell, water) {
  let flowX = 0;
  let flowZ = 0;
  for (const [dx, dz] of SIDES) {
    const next = water.get(cellKey(cell.cx + dx, cell.cz + dz));
    if (!next || next.surface.kind !== 'river' || !sameWater(next, cell.level)) continue;
    flowX += (next.flowX || 0) * JOIN_FLOW;
    flowZ += (next.flowZ || 0) * JOIN_FLOW;
  }
  return [cell.level, flowX, flowZ, 0];
}

function cellValues(cells, heightAt, water, kind) {
  const own = new Map();
  for (const cell of cells) {
    own.set(cellKey(cell.cx, cell.cz), kind === 'river' ? [cell.level, cell.flowX || 0, cell.flowZ || 0, cell.rapids || 0] : inflowOf(cell, water));
  }
  const ring = new Map();
  for (const cell of cells) {
    for (const [dx, dz] of AROUND) {
      const key = cellKey(cell.cx + dx, cell.cz + dz);
      if (own.has(key)) continue;
      const entry = ring.get(key) || { low: Infinity, side: Infinity, from: [] };
      const values = own.get(cellKey(cell.cx, cell.cz));
      entry.low = Math.min(entry.low, values[0]);
      if (dx === 0 || dz === 0) entry.side = Math.min(entry.side, values[0]);
      entry.from.push(values);
      ring.set(key, entry);
    }
  }
  const all = new Map(own);
  for (const [key, entry] of ring) {
    const level = Number.isFinite(entry.side) ? entry.side : entry.low;
    const [cx, cz] = key.split(',').map(Number);
    if (!sameWater(water.get(key), level) && heightAt(cx * CELL_SIZE, cz * CELL_SIZE) <= level - AUTO_CLIFF_STEP) continue;
    const near = entry.from.filter((values) => Math.abs(values[0] - level) < FALL_BLEND_LIMIT);
    const mean = [];
    for (let k = 1; k < VALUES; k += 1) mean.push(near.reduce((total, values) => total + values[k], 0) / near.length);
    all.set(key, [level, ...mean]);
  }
  return { own, all };
}

function smoothValues(values, inReach, width, height) {
  const temp = new Float32Array(values.length);
  for (let pass = 0; pass < SMOOTH_PASSES; pass += 1) {
    for (let j = 0; j < height; j += 1) {
      for (let i = 0; i < width; i += 1) {
        const index = j * width + i;
        if (!inReach[index]) {
          for (let k = 0; k < VALUES; k += 1) temp[index * VALUES + k] = values[index * VALUES + k];
          continue;
        }
        const sum = [0, 0, 0, 0];
        let count = 0;
        for (let dj = -1; dj <= 1; dj += 1) {
          for (let di = -1; di <= 1; di += 1) {
            const ii = i + di;
            const jj = j + dj;
            if (ii < 0 || jj < 0 || ii >= width || jj >= height) continue;
            const next = jj * width + ii;
            if (!inReach[next]) continue;
            if (Math.abs(values[next * VALUES] - values[index * VALUES]) >= FALL_BLEND_LIMIT) continue;
            for (let k = 0; k < VALUES; k += 1) sum[k] += values[next * VALUES + k];
            count += 1;
          }
        }
        for (let k = 0; k < VALUES; k += 1) temp[index * VALUES + k] = sum[k] / count;
      }
    }
    values.set(temp);
  }
}

function spreadValues(values, inReach, width, height) {
  let filled = Uint8Array.from(inReach);
  for (let pass = 0; pass < 2; pass += 1) {
    const next = Uint8Array.from(filled);
    for (let index = 0; index < filled.length; index += 1) {
      if (filled[index]) continue;
      const i = index % width;
      const j = (index - i) / width;
      for (const [di, dj] of AROUND) {
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= width || jj >= height) continue;
        const from = jj * width + ii;
        if (!filled[from]) continue;
        for (let k = 0; k < VALUES; k += 1) values[index * VALUES + k] = values[from * VALUES + k];
        next[index] = 1;
        break;
      }
    }
    filled = next;
  }
  return filled;
}

function connectedSurfaces(bodies) {
  const riverAt = new Map();
  for (const body of bodies) {
    if (body.kind !== 'river') continue;
    for (const cell of body.cells) riverAt.set(cellKey(cell.cx, cell.cz), { body, level: cell.level });
  }
  const surfaces = [];
  const included = new Set();
  for (const body of bodies) {
    if (body.kind !== 'river') {
      surfaces.push(body);
      continue;
    }
    if (included.has(body)) continue;
    included.add(body);
    const cells = [...body.cells];
    for (const { cx, cz, level } of cells) {
      for (const [dx, dz] of SIDES) {
        const next = riverAt.get(cellKey(cx + dx, cz + dz));
        if (!next || included.has(next.body) || Math.abs(next.level - level) >= AUTO_CLIFF_STEP) continue;
        included.add(next.body);
        cells.push(...next.body.cells);
      }
    }
    surfaces.push({ kind: 'river', cells });
  }
  return surfaces;
}

export default {
  buildBodies(bodies, heightAt, step) {
    this.clearBodies();
    const surfaces = connectedSurfaces(bodies || []);
    const water = waterCells(surfaces);
    const joins = waterJoins(water);
    for (const body of surfaces) {
      const built = this.buildBody(body, heightAt, step, this.bodies.length, water, joins);
      if (built) {
        this.bodies.push(built);
        swampPlants(this, built, heightAt);
      }
    }
  },

  refreshPlants() {
    for (const body of this.bodies) {
      if (body.plantMesh) body.plantMesh.dispose(false, false);
      body.plantMesh = null;
      swampPlants(this, body, this.groundAt);
    }
  },

  plantAtCell(cx, cz) {
    const key = cellKey(cx, cz);
    const body = this.bodies.find((item) => item.plants.has(key));
    return body ? body.plants.get(key) : null;
  },

  clearBodies() {
    for (const body of this.bodies) {
      if (body.mesh && !body.mesh.isDisposed()) body.mesh.dispose(false, false);
      body.material.dispose(false, false);
      body.texture.dispose();
    }
    this.bodies = [];
  },

  buildBody(body, heightAt, step, index, water, joins) {
    const cells = body && Array.isArray(body.cells) ? body.cells.filter((cell) => Number.isFinite(cell.level)) : [];
    if (!cells.length) return null;
    const { own, all } = cellValues(cells, heightAt, water, body.kind);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const { cx, cz } of cells) {
      minX = Math.min(minX, cx - 1);
      maxX = Math.max(maxX, cx + 1);
      minZ = Math.min(minZ, cz - 1);
      maxZ = Math.max(maxZ, cz + 1);
    }
    const x0 = minX * CELL_SIZE - HALF;
    const x1 = maxX * CELL_SIZE + HALF;
    const z0 = minZ * CELL_SIZE - HALF;
    const z1 = maxZ * CELL_SIZE + HALF;
    const field = this.bodyField(own, all, heightAt, x0, x1, z0, z1, water, joins);
    if (!field) return null;

    const cols = Math.max(1, Math.ceil((x1 - x0) / step));
    const rows = Math.max(1, Math.ceil((z1 - z0) / step));
    const dx = (x1 - x0) / cols;
    const dz = (z1 - z0) / rows;
    const count = (cols + 1) * (rows + 1);
    const positions = [];
    const flows = new Float32Array(count * 3);
    const onSurface = new Uint8Array(count);
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i <= cols; i += 1) {
        const x = x0 + i * dx;
        const z = z0 + j * dz;
        const vertex = j * (cols + 1) + i;
        let level = this.fieldValue(field, x, z, 0);
        const spread = this.fieldSpread(field, x, z);
        if (spread > FALL_BLEND_LIMIT) level = levelAcrossStep(all, x, z, level);
        onSurface[vertex] = spread >= 0 ? 1 : 0;
        positions.push(x, level - WATER_SINK, z);
        flows[vertex * 3] = this.fieldValue(field, x, z, 1);
        flows[vertex * 3 + 1] = this.fieldValue(field, x, z, 2);
        flows[vertex * 3 + 2] = this.fieldValue(field, x, z, 3);
        this.addPlungeFlow(flows, vertex, x, z, level);
      }
    }
    const indices = [];
    const stepFlows = [];
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        if (!all.has(cellOf(x0 + (i + 0.5) * dx, z0 + (j + 0.5) * dz))) continue;
        const a = j * (cols + 1) + i;
        const b = a + 1;
        const c = a + cols + 2;
        const d = a + cols + 1;
        const corners = [a, b, c, d];
        const heights = corners.map((vertex) => positions[vertex * 3 + 1]);
        const overStep = Math.max(...heights) - Math.min(...heights) > FALL_BLEND_LIMIT;
        if (overStep && corners.every((vertex) => onSurface[vertex])) {
          const low = Math.min(...heights);
          const base = positions.length / 3;
          for (const vertex of corners) {
            positions.push(positions[vertex * 3], low, positions[vertex * 3 + 2]);
            stepFlows.push(flows[vertex * 3], flows[vertex * 3 + 1], flows[vertex * 3 + 2]);
          }
          indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
          continue;
        }
        indices.push(a, c, b, a, d, c);
      }
    }
    if (!indices.length) {
      field.texture.dispose();
      return null;
    }
    const mesh = new Mesh(`waterBody${index}`, this.s);
    const data = new VertexData();
    const total = positions.length / 3;
    const allFlows = new Float32Array(total * 3);
    allFlows.set(flows);
    allFlows.set(stepFlows, count * 3);
    data.positions = positions;
    data.indices = indices;
    data.applyToMesh(mesh);
    mesh.setVerticesData('waveAmp', new Float32Array(total), false, 1);
    mesh.setVerticesData('waveDist', new Float32Array(total).fill(LAKE_OPEN_DIST), false, 1);
    mesh.setVerticesData('waveDir', new Float32Array(total * 2), false, 2);
    mesh.setVerticesData('waveCliff', new Float32Array(total), false, 1);
    mesh.setVerticesData('waveFlow', allFlows, false, 3);
    mesh.isPickable = false;
    mesh.alphaIndex = 2;

    const material = createWaterMaterial(this.s, { ...this.colorOptions(), swellScale: 0 });
    material.setTexture('depthMap', field.texture);
    material.setTexture('reflectionSampler', field.texture);
    material.setFloat('reflectionOn', 0);
    material.setVector2('depthOrigin', new Vector2(x0, z0));
    material.setVector2('depthScale', new Vector2(1 / (x1 - x0), 1 / (z1 - z0)));
    material.setFloat('depthRange', DEPTH_RANGE);
    material.setVector2('foamDir', new Vector2(LAKE_FOAM_DIR[0], LAKE_FOAM_DIR[1]));
    this.setPlungeSpots(material, (fall) => this.fallNearCells(fall, cells));
    material.disableDepthWrite = true;
    mesh.material = material;
    mesh.setEnabled(!this.hidden);
    return { kind: body.kind, cells, mesh, material, ...field };
  },

  bodyField(own, all, heightAt, x0, x1, z0, z1, water, joins) {
    const spanX = x1 - x0;
    const spanZ = z1 - z0;
    const width = Math.max(2, Math.min(DEPTH_MAX, Math.ceil(spanX / DEPTH_STEP) + 1));
    const height = Math.max(2, Math.min(DEPTH_MAX, Math.ceil(spanZ / DEPTH_STEP) + 1));
    const stepX = spanX / (width - 1);
    const stepZ = spanZ / (height - 1);
    const size = width * height;
    const values = new Float32Array(size * VALUES);
    const inReach = new Uint8Array(size);
    const nearOwn = new Uint8Array(size);
    const cellIds = new Array(size);
    for (let j = 0; j < height; j += 1) {
      for (let i = 0; i < width; i += 1) {
        const index = j * width + i;
        const x = x0 + i * stepX;
        const z = z0 + j * stepZ;
        const id = cellOf(x, z);
        cellIds[index] = id;
        const cell = all.get(id);
        if (!cell) continue;
        inReach[index] = 1;
        nearOwn[index] = own.has(id) || this.ownWithin(own, x, z, SHORE_SPILL) ? 1 : 0;
        for (let k = 0; k < VALUES; k += 1) values[index * VALUES + k] = cell[k];
      }
    }
    smoothValues(values, inReach, width, height);
    const filled = spreadValues(values, inReach, width, height);
    const raw = new Float32Array(size);
    for (let j = 0; j < height; j += 1) {
      for (let i = 0; i < width; i += 1) {
        const index = j * width + i;
        const ground = heightAt(x0 + i * stepX, z0 + j * stepZ);
        raw[index] = inReach[index] && Number.isFinite(ground) ? values[index * VALUES] - ground : -1;
      }
    }
    const mask = new Uint8Array(size);
    const stack = [];
    for (let index = 0; index < size; index += 1) {
      if (raw[index] <= 0 || !own.has(cellIds[index])) continue;
      mask[index] = 1;
      stack.push(index);
    }
    if (!stack.length) return null;
    while (stack.length) {
      const index = stack.pop();
      const i = index % width;
      const j = (index - i) / width;
      for (const [di, dj] of SIDES) {
        const ii = i + di;
        const jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= width || jj >= height) continue;
        const next = jj * width + ii;
        if (mask[next] || raw[next] <= 0 || !nearOwn[next]) continue;
        mask[next] = 1;
        stack.push(next);
      }
    }
    const shore = [];
    for (let index = 0; index < size; index += 1) {
      if (mask[index] || !nearOwn[index]) continue;
      const i = index % width;
      const j = (index - i) / width;
      const touches = SIDES.some(([di, dj]) => {
        const ii = i + di;
        const jj = j + dj;
        return ii >= 0 && jj >= 0 && ii < width && jj < height && mask[jj * width + ii] === 1;
      });
      if (touches) shore.push(index);
    }
    for (const index of shore) mask[index] = 1;
    const shown = Float32Array.from(raw);
    extendIntoCliffs(raw, shown, width, height);
    this.blendJoinDepth(raw, shown, { width, height, x0, z0, stepX, stepZ }, heightAt, water, joins);
    const data = new Uint8Array(size * 4);
    for (let index = 0; index < size; index += 1) {
      const normalized = Math.min(1, Math.max(0, 0.5 + shown[index] / (2 * DEPTH_RANGE)));
      data[index * 4] = Math.round(normalized * 255);
      data[index * 4 + 2] = mask[index] ? Math.round(255 * this.joinShare(own, water, x0 + index % width * stepX, z0 + Math.floor(index / width) * stepZ)) : 0;
      const swamp = this.swampAt && mask[index] ? this.swampAt(x0 + index % width * stepX, z0 + Math.floor(index / width) * stepZ) : 0;
      data[index * 4 + 3] = Math.round(255 * (1 - swamp));
    }
    const texture = new RawTexture(data, width, height, Constants.TEXTUREFORMAT_RGBA, this.s, false, false, Texture.BILINEAR_SAMPLINGMODE);
    texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    return { texture, mask, values, filled, width, height, x0, z0, stepX, stepZ };
  },

  blendJoinDepth(raw, shown, { width, height, x0, z0, stepX, stepZ }, heightAt, water, joins) {
    const nearest = new Map();
    for (const join of joins) {
      const i0 = Math.max(0, Math.ceil((join.x - JOIN_REACH - x0) / stepX));
      const i1 = Math.min(width - 1, Math.floor((join.x + JOIN_REACH - x0) / stepX));
      const j0 = Math.max(0, Math.ceil((join.z - JOIN_REACH - z0) / stepZ));
      const j1 = Math.min(height - 1, Math.floor((join.z + JOIN_REACH - z0) / stepZ));
      for (let j = j0; j <= j1; j += 1) {
        for (let i = i0; i <= i1; i += 1) {
          const index = j * width + i;
          if (raw[index] <= 0) continue;
          const distance = Math.hypot(x0 + i * stepX - join.x, z0 + j * stepZ - join.z);
          if (distance < JOIN_REACH && distance < (nearest.get(index) ?? Infinity)) nearest.set(index, distance);
        }
      }
    }
    for (const [index, distance] of nearest) {
      const x = x0 + (index % width) * stepX;
      const z = z0 + Math.floor(index / width) * stepZ;
      const here = water.get(cellOf(x, z));
      if (!here) continue;
      let total = 0;
      let weights = 0;
      for (const [offX, offZ, weight] of JOIN_SAMPLES) {
        const px = x + offX * JOIN_BLUR;
        const pz = z + offZ * JOIN_BLUR;
        const cell = water.get(cellOf(px, pz));
        if (!sameWater(cell, here.level)) continue;
        total += Math.max(0, cell.level - heightAt(px, pz)) * weight;
        weights += weight;
      }
      if (!weights) continue;
      const amount = smoothstep(0, JOIN_REACH, JOIN_REACH - distance) * smoothstep(0, JOIN_SHORE, raw[index]);
      shown[index] = raw[index] + (total / weights - raw[index]) * amount;
    }
  },

  joinShare(own, water, x, z) {
    const cx = Math.floor((x + HALF) / CELL_SIZE);
    const cz = Math.floor((z + HALF) / CELL_SIZE);
    const here = water.get(cellKey(cx, cz));
    if (!here) return 1;
    const mine = own.has(cellKey(cx, cz));
    let distance = JOIN_FADE;
    for (const [dx, dz] of AROUND) {
      const key = cellKey(cx + dx, cz + dz);
      if (own.has(key) === mine || !sameWater(water.get(key), here.level)) continue;
      const gapX = Math.max(0, Math.abs(x - (cx + dx) * CELL_SIZE) - HALF);
      const gapZ = Math.max(0, Math.abs(z - (cz + dz) * CELL_SIZE) - HALF);
      distance = Math.min(distance, Math.hypot(gapX, gapZ));
    }
    const across = 0.5 + (mine ? distance : -distance) / (2 * JOIN_FADE);
    return Math.min(1, across * JOIN_FADE_GAIN);
  },

  ownWithin(own, x, z, reach) {
    const cx = Math.floor((x + HALF) / CELL_SIZE);
    const cz = Math.floor((z + HALF) / CELL_SIZE);
    for (const [dx, dz] of AROUND) {
      if (!own.has(cellKey(cx + dx, cz + dz))) continue;
      const gapX = Math.max(0, Math.abs(x - (cx + dx) * CELL_SIZE) - HALF);
      const gapZ = Math.max(0, Math.abs(z - (cz + dz) * CELL_SIZE) - HALF);
      if (Math.max(gapX, gapZ) <= reach) return true;
    }
    return false;
  },

  fieldSpread(field, x, z) {
    const fx = Math.min(field.width - 1, Math.max(0, (x - field.x0) / field.stepX));
    const fz = Math.min(field.height - 1, Math.max(0, (z - field.z0) / field.stepZ));
    const i0 = Math.floor(fx);
    const j0 = Math.floor(fz);
    const near = [[i0, j0], [Math.min(field.width - 1, i0 + 1), j0], [i0, Math.min(field.height - 1, j0 + 1)],
      [Math.min(field.width - 1, i0 + 1), Math.min(field.height - 1, j0 + 1)]]
      .map(([i, j]) => j * field.width + i)
      .filter((index) => field.filled[index])
      .map((index) => field.values[index * VALUES]);
    return near.length ? Math.max(...near) - Math.min(...near) : -1;
  },

  fieldValue(field, x, z, channel) {
    const fx = Math.min(field.width - 1, Math.max(0, (x - field.x0) / field.stepX));
    const fz = Math.min(field.height - 1, Math.max(0, (z - field.z0) / field.stepZ));
    const i0 = Math.floor(fx);
    const j0 = Math.floor(fz);
    const i1 = Math.min(field.width - 1, i0 + 1);
    const j1 = Math.min(field.height - 1, j0 + 1);
    const tx = fx - i0;
    const tz = fz - j0;
    const at = (i, j) => field.values[(j * field.width + i) * VALUES + channel];
    const top = at(i0, j0) * (1 - tx) + at(i1, j0) * tx;
    const bottom = at(i0, j1) * (1 - tx) + at(i1, j1) * tx;
    return top * (1 - tz) + bottom * tz;
  },

  bodyDistanceAt(kind, x, z, y = null) {
    let best = Infinity;
    for (const body of this.bodies) {
      if (body.kind !== kind) continue;
      for (const { cx, cz, level } of body.cells) {
        const gapX = Math.max(0, Math.abs(x - cx * CELL_SIZE) - HALF);
        const gapZ = Math.max(0, Math.abs(z - cz * CELL_SIZE) - HALF);
        best = Math.min(best, reachDistance(Math.hypot(gapX, gapZ), y, level));
        if (best === 0) return 0;
      }
    }
    return best;
  },

  bodyAt(x, z) {
    for (const body of this.bodies) {
      const i = Math.round((x - body.x0) / body.stepX);
      const j = Math.round((z - body.z0) / body.stepZ);
      if (i < 0 || j < 0 || i >= body.width || j >= body.height) continue;
      if (body.mask[j * body.width + i]) return body;
    }
    return null;
  },

  bodyLevelAt(body, x, z) {
    return this.fieldValue(body, x, z, 0);
  },

  bodySurfaceAt(body, x, z) {
    return this.bodyLevelAt(body, x, z) - WATER_SINK;
  },

  bodyDepthAt(body, x, z) {
    const ground = this.groundAt ? this.groundAt(x, z) : null;
    return Number.isFinite(ground) ? Math.max(0, this.bodySurfaceAt(body, x, z) - ground) : 0;
  },

  surfaceMaterials() {
    const list = this.material ? [this.material] : [];
    for (const body of this.bodies) list.push(body.material);
    return list;
  },
};
