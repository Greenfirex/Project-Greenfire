// Vodní hladina — vlastní program pro orthografickou kameru.
// Drží se jen na buňkách mapy, kraj uzavírá vodní stěna a dno prosvítá podle hloubky.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector2, Vector3, Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { BoundingBox } from '@babylonjs/core/Culling/boundingBox';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Constants } from '@babylonjs/core/Engines/constants';
import { CELL_SIZE } from '../../utils/gridMath.js';
import { swellAt, shoalWithCliff, waveAmpFor, WAVE_TIME_WRAP, CLIFF_RISE_MIN, WATER_MAX_DEPTH, SEA_DISTANCE_REACH, SHORE_ARRIVAL_REACH } from '../../utils/waterWaves.js';
import { createWaterMaterial, createWaterSideMaterial, tickWater } from './waterShader.js';
import { WATER_SINK, DEPTH_STEP, DEPTH_MAX, DEPTH_RANGE, LAKE_SHORE_CELLS, CLIFF_DEPTH_JUMP } from './waterSettings.js';
import { reachDistance } from '../../utils/heightReach.js';
import waterBodiesParts, { extendIntoCliffs } from './waterBodies.js';
import waterFallsParts from './waterFalls.js';
import waterBouldersParts from './waterBoulders.js';
import { signedNoise } from '../../utils/noise.js';
import { HEIGHT_STEP, MIN_HEIGHT } from '../../data/maps/layoutStore.js';

const DRY_LAND_RISE = 0.05;
const FOAM_COLOR = new Color3(0.82, 0.92, 0.94);
const ROCK_RISE = 2;
const ROCK_REACH = 0.45;

const WATER_STEPS = { high: 0.5, medium: 1, low: 2 };
const SHORE_EDGE = 0.02;
const NEIGHBORS_4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ISLAND_MIN_TEXELS = 24;
const SHORE_BLUR_PASSES = 3;
const SHORE_BLUR_RADIUS = 2;
const SHORE_NOISE_LARGE = 0.55;
const SHORE_NOISE_MID = 0.3;
const SHORE_NOISE_SMALL = 0.15;
const SHORE_NOISE_NEAR_LARGE = 0.22;
const SHORE_NOISE_NEAR_SMALL = 0.1;
const SHORE_NOISE_REACH = 3;
const CLIFF_REACH_TEXELS = 3;
const REFLECTION_SCALES = { high: 0.6, medium: 0.45, low: 0.35 };
const REFLECTION_REFRESH_FRAMES = { high: 2, medium: 3, low: 4 };
const REFLECTION_TILE = 16;
const REFLECTION_TILE_RISE = 2;
const REFLECTION_IDLE_SECONDS = 0.4;
const REFLECTION_RIPPLE = 0.1;
const DRY_KEEP = 1.5;
const ARRIVAL_DROP = -0.04;
const ARRIVAL_SPREAD = 3;
const FALLBACK_RGB = [0.06, 0.16, 0.19];
const FALLBACK_SKY = new Color3(0.5, 0.65, 0.8);

function cliffField(raw, width, height) {
  const size = width * height;
  const rock = new Uint8Array(size);
  for (let index = 0; index < size; index += 1) rock[index] = -raw[index] >= CLIFF_RISE_MIN ? 1 : 0;
  const reach = CLIFF_REACH_TEXELS;
  const spread = new Uint8Array(size);
  for (let j = 0; j < height; j += 1) {
    for (let i = 0; i < width; i += 1) {
      let hit = 0;
      for (let dj = -reach; dj <= reach && !hit; dj += 1) {
        const jj = j + dj;
        if (jj < 0 || jj >= height) continue;
        for (let di = -reach; di <= reach; di += 1) {
          const ii = i + di;
          if (ii < 0 || ii >= width) continue;
          if (!rock[jj * width + ii]) continue;
          hit = 1;
          break;
        }
      }
      spread[j * width + i] = hit;
    }
  }
  const out = new Float32Array(size);
  for (let j = 0; j < height; j += 1) {
    for (let i = 0; i < width; i += 1) {
      let sum = 0;
      for (let dj = -1; dj <= 1; dj += 1) {
        const jj = Math.min(height - 1, Math.max(0, j + dj));
        for (let di = -1; di <= 1; di += 1) {
          const ii = Math.min(width - 1, Math.max(0, i + di));
          sum += spread[jj * width + ii];
        }
      }
      out[j * width + i] = sum / 9;
    }
  }
  return out;
}

function distanceField(land, width, height) {
  const size = width * height;
  const far = 1e6;
  const dist = new Float32Array(size);
  for (let index = 0; index < size; index += 1) dist[index] = land[index] ? 0 : far;
  const straight = 1;
  const diagonal = Math.SQRT2;
  for (let j = 0; j < height; j += 1) {
    const row = j * width;
    for (let i = 0; i < width; i += 1) {
      const index = row + i;
      let best = dist[index];
      if (i > 0) best = Math.min(best, dist[index - 1] + straight);
      if (j > 0) {
        best = Math.min(best, dist[index - width] + straight);
        if (i > 0) best = Math.min(best, dist[index - width - 1] + diagonal);
        if (i < width - 1) best = Math.min(best, dist[index - width + 1] + diagonal);
      }
      dist[index] = best;
    }
  }
  for (let j = height - 1; j >= 0; j -= 1) {
    const row = j * width;
    for (let i = width - 1; i >= 0; i -= 1) {
      const index = row + i;
      let best = dist[index];
      if (i < width - 1) best = Math.min(best, dist[index + 1] + straight);
      if (j < height - 1) {
        best = Math.min(best, dist[index + width] + straight);
        if (i < width - 1) best = Math.min(best, dist[index + width + 1] + diagonal);
        if (i > 0) best = Math.min(best, dist[index + width - 1] + diagonal);
      }
      dist[index] = best;
    }
  }
  return dist;
}

const RIPPLE_COUNT = 12;
const RIPPLE_SECONDS = 0.7;
const RIPPLE_GROW = 0.9;
const RIPPLE_SEGMENTS = 24;
const RIPPLE_INNER = 0.78;

function rippleShape() {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i < RIPPLE_SEGMENTS; i += 1) {
    const a0 = (i / RIPPLE_SEGMENTS) * Math.PI * 2;
    const a1 = ((i + 1) / RIPPLE_SEGMENTS) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const base = positions.length / 3;
    positions.push(
      c0 * RIPPLE_INNER, 0, s0 * RIPPLE_INNER,
      c0, 0, s0,
      c1, 0, s1,
      c1 * RIPPLE_INNER, 0, s1 * RIPPLE_INNER,
    );
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { positions, normals, indices };
}

function screenArea(view, x, y, z, halfX, halfY, halfZ) {
  return {
    x: x * view[0] + y * view[4] + z * view[8] + view[12],
    y: x * view[1] + y * view[5] + z * view[9] + view[13],
    halfX: halfX * Math.abs(view[0]) + halfY * Math.abs(view[4]) + halfZ * Math.abs(view[8]),
    halfY: halfX * Math.abs(view[1]) + halfY * Math.abs(view[5]) + halfZ * Math.abs(view[9]),
  };
}

export default class WaterSystem {

  constructor(scene) {
    this.depthArgs = null;
    this.rocks = [];
    this.rockEdges = [];
    this.s = scene;
    this.mesh = null;
    this.sideMesh = null;
    this.material = null;
    this.sideMaterial = null;
    this.sunLight = null;
    this.dayness = 1;
    this.rain = 0;
    this.skyTint = null;
    this.time = 0;
    this.quality = 'high';
    this.waterRgb = null;
    this.reflection = null;
    this.reflectionExclusions = new Set();
    this.reflectionsOn = true;
    this.reflectionMeshes = [];
    this.reflectionScale = 0;
    this.wetTiles = [];
    this.frustumPlanes = null;
    this.lastReflectionCamera = Matrix.Zero();
    this.stillSeconds = 0;
    this.reducedReflections = false;
    this.surfaceY = 0;
    this.plane = new Plane(0, 1, 0, 0);
    this.mirror = new Matrix();
    this.reflectionView = new Matrix();
    this.reflectionViewProjection = new Matrix();
    this.mirrorEye = new Vector3();
    this.savedView = new Matrix();
    this.depthMap = null;
    this.depthOrigin = new Vector2(0, 0);
    this.clipPlane = new Plane(0, -1, 0, 0);
    this.savedClipPlane = null;
    this.depthScale = new Vector2(1, 1);
    this.waveDistData = null;
    this.waveDistWidth = 0;
    this.waveDistHeight = 0;
    this.waveDistTexel = 1;
    this.cliffData = null;
    this.cliffWidth = 0;
    this.cliffHeight = 0;
    this.level = null;
    this.heightAt = null;
    this.dryMap = null;
    this.dryData = null;
    this.isDryLand = null;
    this.dryArea = new Vector4(0, 0, 1, 1);
    this.shoreCells = [];
    this.maxDepth = WATER_MAX_DEPTH;
    this.ripples = [];
    this.hidden = false;
    this.bodies = [];
    this.falls = [];
    this.mistTexture = null;
    this.groundAt = null;
    this.rocksMark = '';
    this.boulders = [];
    this.boulderFoam = null;
    this.foamColor = FOAM_COLOR;
  }

  setSun(light) {
    this.sunLight = light || null;
  }

  setDayness(value) {
    this.dayness = Math.max(0, Math.min(1, Number(value) || 0));
    this.applyColors();
  }

  setRain(amount) {
    const rain = Math.max(0, Math.min(1, Number(amount) || 0));
    if (rain === this.rain) return;
    this.rain = rain;
    for (const material of this.surfaceMaterials()) material.setFloat('rainRipples', rain);
  }

  setSkyTint(color) {
    this.skyTint = color ? color.clone() : null;
    this.applyColors();
    if (this.reflection) this.reflection.clearColor = this.skyClearColor();
  }

  setReflectionExclusions(meshes) {
    this.reflectionExclusions.clear();
    for (const mesh of meshes || []) {
      if (mesh && !mesh.isDisposed()) this.reflectionExclusions.add(mesh);
    }
  }

  setVisible(visible) {
    this.hidden = visible === false;
    if (this.mesh && !this.mesh.isDisposed()) this.mesh.setEnabled(!this.hidden);
    if (this.sideMesh && !this.sideMesh.isDisposed()) this.sideMesh.setEnabled(!this.hidden);
    for (const body of this.bodies) body.mesh.setEnabled(!this.hidden);
    this.showFalls(!this.hidden);
    if (this.boulderFoam) this.boulderFoam.setEnabled(!this.hidden);
    if (!this.hidden) return;
    for (const ripple of this.ripples) {
      ripple.life = 0;
      ripple.material.alpha = 0;
      ripple.mesh.setEnabled(false);
    }
  }

  clear() {
    this.reflectionMeshes.length = 0;
    if (this.mesh && !this.mesh.isDisposed()) this.mesh.dispose(false, false);
    if (this.sideMesh && !this.sideMesh.isDisposed()) this.sideMesh.dispose(false, false);
    if (this.sideMaterial) this.sideMaterial.dispose(false, false);
    this.mesh = null;
    this.sideMesh = null;
    this.sideMaterial = null;
    this.level = null;
    this.heightAt = null;
    this.groundAt = null;
    this.clearBodies();
    this.clearFalls();
    this.clearBoulders();
    this.shoreCells = [];
    for (const ripple of this.ripples) {
      ripple.life = 0;
      ripple.material.alpha = 0;
      ripple.mesh.setEnabled(false);
    }
    if (this.depthMap) {
      this.depthMap.dispose();
      this.depthMap = null;
    }
    this.depthArgs = null;
    this.waveDistData = null;
    this.cliffData = null;
    this.wetTiles = [];
  }

  levelAt(x, z) {
    const body = this.bodyAt(x, z);
    if (body) return this.bodyLevelAt(body, x, z);
    return Number.isFinite(this.level) ? this.level : null;
  }

  depthAt(x, z) {
    const body = this.bodyAt(x, z);
    if (body) return this.bodyDepthAt(body, x, z);
    if (!this.heightAt || !Number.isFinite(this.level)) return 0;
    const ground = this.heightAt(x, z);
    if (!Number.isFinite(ground)) return 0;
    return Math.max(0, this.surfaceY - ground);
  }

  surfaceHeightAt(x, z, ground = null) {
    const body = this.bodyAt(x, z);
    if (body) return this.bodySurfaceAt(body, x, z);
    if (!Number.isFinite(this.level)) return 0;
    const height = Number.isFinite(ground) ? ground : (this.heightAt ? this.heightAt(x, z) : null);
    const deep = !Number.isFinite(height);
    const depth = deep ? WATER_MAX_DEPTH : Math.max(0, this.level - height);
    const amp = waveAmpFor(depth, WATER_MAX_DEPTH);
    const dist = this.waveDistAt(x, z);
    const time = this.time % WAVE_TIME_WRAP;
    const shoal = shoalWithCliff(dist, this.cliffAt(x, z));
    return this.surfaceY + swellAt(dist, x, z, time) * shoal * amp;
  }

  waveDirAt(x, z, out = { x: 0, z: -1 }) {
    const step = this.waveDistTexel;
    const scale = 0.5 / step;
    out.x = (this.waveDistAt(x + step, z) - this.waveDistAt(x - step, z)) * scale;
    out.z = (this.waveDistAt(x, z + step) - this.waveDistAt(x, z - step)) * scale;
    return out;
  }

  waveDepthAt(x, z) {
    const body = this.bodyAt(x, z);
    if (body) return this.bodyDepthAt(body, x, z);
    if (!this.heightAt || !Number.isFinite(this.level)) return 0;
    const ground = this.heightAt(x, z);
    if (!Number.isFinite(ground)) return 0;
    return Math.max(0, this.surfaceHeightAt(x, z) - ground);
  }

  waterDistancesAt(x, z, y = null) {
    return {
      sea: this.shoreDistanceAt(x, z, y),
      river: this.bodyDistanceAt('river', x, z, y),
      lake: this.bodyDistanceAt('lake', x, z, y),
      waterfall: this.fallHeardAt(x, z, y),
    };
  }

  shoreDistanceAt(x, z, y = null) {
    if (!this.shoreCells.length || !Number.isFinite(this.level)) return Infinity;
    let best = Infinity;
    for (const [cx, cz] of this.shoreCells) {
      const dx = Math.abs(x - cx * CELL_SIZE) - CELL_SIZE * 0.5;
      const dz = Math.abs(z - cz * CELL_SIZE) - CELL_SIZE * 0.5;
      const distance = reachDistance(Math.hypot(Math.max(dx, 0), Math.max(dz, 0)), y, this.level);
      if (distance < best) best = distance;
      if (best === 0) return 0;
    }
    return best;
  }

  splash(x, z, strength = 1) {
    if (this.hidden) return;
    const depth = this.waveDepthAt(x, z);
    if (depth <= 0.02) return;
    const pool = this.ripplePool();
    let ripple = pool.find((item) => item.life <= 0);
    if (!ripple) ripple = pool.reduce((a, b) => (a.time / a.life > b.time / b.life ? a : b));
    ripple.time = 0;
    const jitter = 0.9 + Math.random() * 0.2;
    ripple.life = RIPPLE_SECONDS * jitter;
    const scale = (0.18 + Math.min(depth, 0.6) * 0.35) * strength * jitter;
    ripple.mesh.position.set(x, this.surfaceHeightAt(x, z) + 0.015, z);
    ripple.mesh.scaling.set(scale, 1, scale);
    ripple.mesh.setEnabled(true);
    ripple.material.alpha = 0.4;
  }

  ripplePool() {
    if (this.ripples.length) return this.ripples;
    const shape = rippleShape();
    for (let i = 0; i < RIPPLE_COUNT; i += 1) {
      const mesh = new Mesh(`waterSplash${i}`, this.s);
      const data = new VertexData();
      data.positions = shape.positions;
      data.normals = shape.normals;
      data.indices = shape.indices;
      data.applyToMesh(mesh);
      const material = new StandardMaterial(`waterSplashMat${i}`, this.s);
      material.disableLighting = true;
      material.emissiveColor = new Color3(0.78, 0.9, 0.94);
      material.diffuseColor = Color3.Black();
      material.specularColor = Color3.Black();
      material.alpha = 0;
      material.backFaceCulling = false;
      mesh.material = material;
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      mesh.setEnabled(false);
      mesh.alphaIndex = 3;
      material.disableDepthWrite = true;
      this.ripples.push({ mesh, material, time: 0, life: 0 });
    }
    return this.ripples;
  }

  updateRipples(dt) {
    for (const ripple of this.ripples) {
      if (ripple.life <= 0) continue;
      ripple.time += dt;
      const t = Math.min(1, ripple.time / ripple.life);
      ripple.mesh.position.y = this.surfaceHeightAt(ripple.mesh.position.x, ripple.mesh.position.z) + 0.015;
      const scale = ripple.mesh.scaling.x + dt * RIPPLE_GROW;
      ripple.mesh.scaling.set(scale, 1, scale);
      ripple.material.alpha = 0.4 * (1 - t);
      if (t >= 1) {
        ripple.life = 0;
        ripple.material.alpha = 0;
        ripple.mesh.setEnabled(false);
      }
    }
  }

  skyClearColor() {
    const tint = this.skyTint || FALLBACK_SKY;
    return new Color4(tint.r, tint.g, tint.b, 1);
  }

  reflectionSize(scale) {
    const engine = this.s.getEngine();
    return {
      width: Math.max(64, Math.floor(engine.getRenderWidth() * scale)),
      height: Math.max(64, Math.floor(engine.getRenderHeight() * scale)),
    };
  }

  depthMapFor(level, groundAt, x0, x1, z0, z1) {
    this.depthArgs = [level, groundAt, x0, x1, z0, z1];
    const rock = this.rockCells(this.rocks);
    const dry = this.rockCells(this.rocks.filter((point) => point[2]));
    const heightAt = (x, z) => {
      const ground = groundAt(x, z);
      return rock.has(this.rockKey(x, z)) ? Math.max(ground, level + ROCK_RISE) : ground;
    };
    const spanX = Math.max(1e-6, x1 - x0);
    const spanZ = Math.max(1e-6, z1 - z0);
    const width = Math.max(2, Math.min(DEPTH_MAX, Math.ceil(spanX / DEPTH_STEP) + 1));
    const height = Math.max(2, Math.min(DEPTH_MAX, Math.ceil(spanZ / DEPTH_STEP) + 1));
    const raw = new Float32Array(width * height);
    const solid = new Uint8Array(width * height);
    for (let j = 0; j < height; j += 1) {
      const z = z0 + (j / (height - 1)) * spanZ;
      for (let i = 0; i < width; i += 1) {
        const x = x0 + (i / (width - 1)) * spanX;
        raw[j * width + i] = level - heightAt(x, z);
        if (rock.has(this.rockKey(x, z))) solid[j * width + i] = 1;
      }
    }
    const smooth = new Float32Array(raw.length);
    for (let j = 0; j < height; j += 1) {
      for (let i = 0; i < width; i += 1) {
        const index = j * width + i;
        const center = raw[index];
        let sum = 0;
        let count = 0;
        for (let dj = -1; dj <= 1; dj += 1) {
          const jj = Math.min(height - 1, Math.max(0, j + dj));
          for (let di = -1; di <= 1; di += 1) {
            const ii = Math.min(width - 1, Math.max(0, i + di));
            const value = raw[jj * width + ii];
            if (Math.abs(value - center) >= CLIFF_DEPTH_JUMP) continue;
            sum += value;
            count += 1;
          }
        }
        smooth[index] = count ? sum / count : center;
      }
    }
    extendIntoCliffs(raw, smooth, width, height);
    const data = new Uint8Array(width * height * 4);
    const cliff = cliffField(raw, width, height);
    if (this.isDryLand) {
      for (let j = 0; j < height; j += 1) {
        const z = z0 + (j / (height - 1)) * spanZ;
        for (let i = 0; i < width; i += 1) {
          if (this.isDryLand(x0 + (i / (width - 1)) * spanX, z)) cliff[j * width + i] = 0;
        }
      }
    }
    for (let index = 0; index < smooth.length; index += 1) {
      const normalized = Math.min(1, Math.max(0, 0.5 + smooth[index] / (2 * DEPTH_RANGE)));
      const x = x0 + ((index % width) / (width - 1)) * spanX;
      const z = z0 + (Math.floor(index / width) / (height - 1)) * spanZ;
      data[index * 4] = Math.round(normalized * 255);
      data[index * 4 + 1] = Math.round(Math.min(1, Math.max(0, cliff[index])) * 255);
      data[index * 4 + 2] = dry.has(this.rockKey(x, z)) ? 0 : 255;
      data[index * 4 + 3] = 255;
    }
    this.cliffData = cliff;
    this.cliffWidth = width;
    this.cliffHeight = height;
    const size = this.depthMap && this.depthMap.getSize();
    if (size && size.width === width && size.height === height) this.depthMap.update(data);
    else {
      if (this.depthMap) this.depthMap.dispose();
      this.depthMap = new RawTexture(data, width, height, Constants.TEXTUREFORMAT_RGBA, this.s, false, false, Texture.BILINEAR_SAMPLINGMODE);
      this.depthMap.wrapU = Texture.CLAMP_ADDRESSMODE;
      this.depthMap.wrapV = Texture.CLAMP_ADDRESSMODE;
    }
    this.depthOrigin.set(x0, z0);
    this.depthScale.set(1 / spanX, 1 / spanZ);
    this.waveFieldFor(smooth, width, height, spanX, spanZ, solid);
    this.markShoreArrival(smooth, width, height);
    return this.depthMap;
  }

  markShoreArrival(depths, width, height) {
    if (!this.dryMap || !this.dryData) return;
    const { x: minX, y: minZ, z: cols, w: rows } = this.dryArea;
    const sums = new Float32Array(cols * rows);
    const counts = new Float32Array(cols * rows);
    const stepX = 1 / this.depthScale.x / (width - 1);
    const stepZ = 1 / this.depthScale.y / (height - 1);
    const addCrossing = (i, j, di, dj) => {
      const from = j * width + i;
      const to = (j + dj) * width + i + di;
      if ((depths[from] > ARRIVAL_DROP) === (depths[to] > ARRIVAL_DROP)) return;
      const share = (ARRIVAL_DROP - depths[from]) / (depths[to] - depths[from]);
      const cx = Math.round((this.depthOrigin.x + (i + di * share) * stepX) / CELL_SIZE) - minX;
      const cz = Math.round((this.depthOrigin.y + (j + dj * share) * stepZ) / CELL_SIZE) - minZ;
      if (cx < 0 || cz < 0 || cx >= cols || cz >= rows) return;
      sums[cz * cols + cx] += Math.max(this.waveDistData[from], this.waveDistData[to]);
      counts[cz * cols + cx] += 1;
    };
    for (let j = 0; j < height; j += 1) {
      for (let i = 0; i < width; i += 1) {
        if (i < width - 1) addCrossing(i, j, 1, 0);
        if (j < height - 1) addCrossing(i, j, 0, 1);
      }
    }
    for (let cz = 0; cz < rows; cz += 1) {
      for (let cx = 0; cx < cols; cx += 1) {
        let sum = 0;
        let weight = 0;
        for (let dz = -ARRIVAL_SPREAD; dz <= ARRIVAL_SPREAD; dz += 1) {
          for (let dx = -ARRIVAL_SPREAD; dx <= ARRIVAL_SPREAD; dx += 1) {
            const nx = cx + dx;
            const nz = cz + dz;
            if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue;
            const near = 1 / (0.3 + dx * dx + dz * dz);
            sum += sums[nz * cols + nx] * near;
            weight += counts[nz * cols + nx] * near;
          }
        }
        const dist = weight ? sum / weight : 0;
        this.dryData[(cz * cols + cx) * 4 + 3] = Math.round(Math.min(1, dist / SHORE_ARRIVAL_REACH) * 255);
      }
    }
    this.dryMap.update(this.dryData);
  }

  rockKey(x, z) {
    return `${Math.round(x / DEPTH_STEP)},${Math.round(z / DEPTH_STEP)}`;
  }

  rockCells(points) {
    const rock = new Set();
    const reach = Math.ceil(ROCK_REACH / DEPTH_STEP);
    for (const [x, z] of points) {
      const ci = Math.round(x / DEPTH_STEP);
      const cj = Math.round(z / DEPTH_STEP);
      for (let dj = -reach; dj <= reach; dj += 1) {
        for (let di = -reach; di <= reach; di += 1) {
          if (Math.hypot((ci + di) * DEPTH_STEP - x, (cj + dj) * DEPTH_STEP - z) <= ROCK_REACH) rock.add(`${ci + di},${cj + dj}`);
        }
      }
    }
    return rock;
  }

  setRocks(points, edges) {
    const mark = JSON.stringify([points || [], edges || []]);
    if (mark === this.rocksMark) return;
    this.rocksMark = mark;
    this.rocks = points || [];
    this.rockEdges = edges || [];
    if (!this.depthArgs || !this.mesh) return;
    this.depthMapFor(...this.depthArgs);
    const positions = this.mesh.getVerticesData('position');
    const count = positions.length / 3;
    const dists = new Float32Array(count);
    const dirs = new Float32Array(count * 2);
    const cliffs = new Float32Array(count);
    const dir = { x: 0, z: -1 };
    for (let index = 0; index < count; index += 1) {
      const x = positions[index * 3];
      const z = positions[index * 3 + 2];
      dists[index] = this.waveDistAt(x, z);
      this.waveDirAt(x, z, dir);
      dirs[index * 2] = dir.x;
      dirs[index * 2 + 1] = dir.z;
      cliffs[index] = this.cliffAt(x, z);
    }
    this.mesh.setVerticesData('waveDist', dists, false, 1);
    this.mesh.setVerticesData('waveDir', dirs, false, 2);
    this.mesh.setVerticesData('waveCliff', cliffs, false, 1);
    if (!this.sideMesh) return;
    const sides = this.sideMesh.getVerticesData('position');
    const sideDists = new Float32Array(sides.length / 3);
    for (let index = 0; index < sideDists.length; index += 1) sideDists[index] = this.waveDistAt(sides[index * 3], sides[index * 3 + 2]);
    this.sideMesh.setVerticesData('waveDist', sideDists, false, 1);
  }

  waveFieldFor(depths, width, height, spanX, spanZ, solid) {
    const size = width * height;
    const land = new Uint8Array(size);
    for (let index = 0; index < size; index += 1) land[index] = depths[index] <= SHORE_EDGE ? 1 : 0;
    this.dropTinyIslands(land, width, height);
    for (let index = 0; index < size; index += 1) land[index] |= solid[index];
    const texel = ((spanX / (width - 1)) + (spanZ / (height - 1))) * 0.5;
    const texels = distanceField(land, width, height);
    const distance = new Float32Array(size);
    for (let index = 0; index < size; index += 1) distance[index] = texels[index] * texel;
    this.blurField(distance, width, height, land);
    for (let j = 0; j < height; j += 1) {
      const row = j * width;
      const z = j * texel;
      for (let i = 0; i < width; i += 1) {
        const index = row + i;
        const x = i * texel;
        const ramp = Math.min(1, Math.max(0, distance[index] / SHORE_NOISE_REACH));
        const fade = ramp * ramp * (3 - 2 * ramp);
        const near = signedNoise(x / 4.5, z / 4.5) * SHORE_NOISE_NEAR_LARGE
          + signedNoise(x / 1.8, z / 1.8) * SHORE_NOISE_NEAR_SMALL;
        let wobble = near;
        if (fade > 0) {
          wobble += (signedNoise(x / 30, z / 30) * SHORE_NOISE_LARGE
            + signedNoise(x / 13, z / 13) * SHORE_NOISE_MID
            + signedNoise(x / 5.5, z / 5.5) * SHORE_NOISE_SMALL) * fade;
        }
        distance[index] = Math.max(0, distance[index] + wobble);
      }
    }
    this.waveDistData = distance;
    this.waveDistWidth = width;
    this.waveDistHeight = height;
    this.waveDistTexel = texel;
  }

  dropTinyIslands(land, width, height) {
    const size = width * height;
    const seen = new Uint8Array(size);
    const stack = [];
    const blob = [];
    for (let start = 0; start < size; start += 1) {
      if (!land[start] || seen[start]) continue;
      blob.length = 0;
      stack.length = 0;
      stack.push(start);
      seen[start] = 1;
      while (stack.length) {
        const index = stack.pop();
        blob.push(index);
        const i = index % width;
        const j = (index - i) / width;
        if (i > 0 && land[index - 1] && !seen[index - 1]) {
          seen[index - 1] = 1;
          stack.push(index - 1);
        }
        if (i < width - 1 && land[index + 1] && !seen[index + 1]) {
          seen[index + 1] = 1;
          stack.push(index + 1);
        }
        if (j > 0 && land[index - width] && !seen[index - width]) {
          seen[index - width] = 1;
          stack.push(index - width);
        }
        if (j < height - 1 && land[index + width] && !seen[index + width]) {
          seen[index + width] = 1;
          stack.push(index + width);
        }
      }
      if (blob.length >= ISLAND_MIN_TEXELS) continue;
      for (const index of blob) land[index] = 0;
    }
  }

  blurField(field, width, height, land) {
    const temp = new Float32Array(field.length);
    const isLand = (index) => Boolean(land && land[index]);
    for (let pass = 0; pass < SHORE_BLUR_PASSES; pass += 1) {
      for (let j = 0; j < height; j += 1) {
        const row = j * width;
        for (let i = 0; i < width; i += 1) {
          if (isLand(row + i)) {
            temp[row + i] = field[row + i];
            continue;
          }
          let sum = 0;
          let count = 0;
          for (let k = -SHORE_BLUR_RADIUS; k <= SHORE_BLUR_RADIUS; k += 1) {
            const ii = i + k;
            if (ii < 0 || ii >= width) continue;
            if (isLand(row + ii)) continue;
            sum += field[row + ii];
            count += 1;
          }
          temp[row + i] = count ? sum / count : field[row + i];
        }
      }
      for (let j = 0; j < height; j += 1) {
        for (let i = 0; i < width; i += 1) {
          if (isLand(j * width + i)) {
            field[j * width + i] = temp[j * width + i];
            continue;
          }
          let sum = 0;
          let count = 0;
          for (let k = -SHORE_BLUR_RADIUS; k <= SHORE_BLUR_RADIUS; k += 1) {
            const jj = j + k;
            if (jj < 0 || jj >= height) continue;
            if (isLand(jj * width + i)) continue;
            sum += temp[jj * width + i];
            count += 1;
          }
          field[j * width + i] = count ? sum / count : temp[j * width + i];
        }
      }
    }
  }

  sampleField(data, width, height, x, z) {
    const u = (x - this.depthOrigin.x) * this.depthScale.x;
    const v = (z - this.depthOrigin.y) * this.depthScale.y;
    const fx = Math.min(width - 1, Math.max(0, u * (width - 1)));
    const fz = Math.min(height - 1, Math.max(0, v * (height - 1)));
    const i0 = Math.floor(fx);
    const j0 = Math.floor(fz);
    const i1 = Math.min(width - 1, i0 + 1);
    const j1 = Math.min(height - 1, j0 + 1);
    const tx = fx - i0;
    const tz = fz - j0;
    const top = data[j0 * width + i0] * (1 - tx) + data[j0 * width + i1] * tx;
    const bottom = data[j1 * width + i0] * (1 - tx) + data[j1 * width + i1] * tx;
    return top * (1 - tz) + bottom * tz;
  }

  waveDistAt(x, z) {
    if (!this.waveDistData) return 0;
    return this.sampleField(this.waveDistData, this.waveDistWidth, this.waveDistHeight, x, z);
  }

  cliffAt(x, z) {
    if (!this.cliffData) return 0;
    return this.sampleField(this.cliffData, this.cliffWidth, this.cliffHeight, x, z);
  }

  setReflections(on) {
    this.reflectionsOn = on !== false;
    if (this.material) this.material.setFloat('reflectionOn', this.reflectionsOn ? 1 : 0);
    this.applyReflectionRate();
  }

  applyReflectionRate() {
    if (!this.reflection) return;
    const base = REFLECTION_REFRESH_FRAMES[this.quality] || REFLECTION_REFRESH_FRAMES.medium;
    const rate = this.reflectionsOn ? base + Number(this.stillSeconds >= REFLECTION_IDLE_SECONDS) + Number(this.reducedReflections) : 0;
    if (this.reflection.refreshRate !== rate) this.reflection.refreshRate = rate;
  }

  reflectionFor(quality, surfaceY) {
    const scale = REFLECTION_SCALES[quality] || REFLECTION_SCALES.medium;
    if (!this.reflection) {
      const rtt = new RenderTargetTexture('waterReflection', this.reflectionSize(scale), this.s, false, true);
      rtt.renderList = null;
      rtt.forceLayerMaskCheck = true;
      rtt.getCustomRenderList = (_, meshes, count) => this.selectReflectionMeshes(meshes, count);
      rtt.wrapU = Texture.CLAMP_ADDRESSMODE;
      rtt.wrapV = Texture.CLAMP_ADDRESSMODE;
      rtt.clearColor = this.skyClearColor();
      rtt.onBeforeRenderObservable.add(() => this.beginReflection());
      rtt.onAfterRenderObservable.add(() => this.endReflection());
      this.s.customRenderTargets.push(rtt);
      this.reflection = rtt;
      this.reflectionScale = scale;
    } else if (this.reflectionScale !== scale) {
      this.reflection.resize(this.reflectionSize(scale));
      this.reflectionScale = scale;
    }
    this.applyReflectionRate();
    this.surfaceY = surfaceY;
    this.plane.d = -surfaceY;
    if (this.material) this.material.setTexture('reflectionSampler', this.reflection);
    return this.reflection;
  }

  beginReflection() {
    const camera = this.s.activeCamera;
    if (!camera) return;
    const view = camera.getViewMatrix(true);
    this.savedView.copyFrom(view);
    this.plane.d = -this.surfaceY;
    Matrix.ReflectionToRef(this.plane, this.mirror);
    this.mirror.multiplyToRef(view, this.reflectionView);
    const projection = camera.getProjectionMatrix();
    this.reflectionView.multiplyToRef(projection, this.reflectionViewProjection);
    this.s.setTransformMatrix(this.reflectionView, projection);
    Vector3.TransformCoordinatesToRef(camera.globalPosition, this.mirror, this.mirrorEye);
    this.s._mirroredCameraPosition = this.mirrorEye;
    this.savedClipPlane = this.s.clipPlane;
    this.clipPlane.normal.set(0, -1, 0);
    this.clipPlane.d = this.surfaceY;
    this.s.clipPlane = this.clipPlane;
    this.s._forcedViewPosition = this.mirrorEye;
  }

  endReflection() {
    const camera = this.s.activeCamera;
    this.s._mirroredCameraPosition = null;
    this.s.clipPlane = this.savedClipPlane;
    this.savedClipPlane = null;
    this.s._forcedViewPosition = null;
    if (camera) this.s.setTransformMatrix(this.savedView, camera.getProjectionMatrix());
    if (this.material) this.material.setMatrix('reflectionViewProjection', this.reflectionViewProjection);
  }

  selectReflectionMeshes(meshes, count) {
    const planes = this.s.frustumPlanes;
    const view = this.s.getTransformMatrix().m;
    const waters = this.waterOnScreen(view);
    let used = 0;
    for (let i = 0; i < count; i++) {
      const mesh = meshes[i];
      if (!mesh || !this.reflects(mesh)) continue;
      if (mesh.isWorldMatrixFrozen && !mesh.alwaysSelectAsActiveMesh && planes
        && (!mesh.isInFrustum(planes) || !this.landsOnWater(mesh, view, waters))) continue;
      this.reflectionMeshes[used++] = mesh;
    }
    this.reflectionMeshes.length = used;
    return this.reflectionMeshes;
  }

  waterOnScreen(view) {
    const waters = [];
    for (const { center, extendSize } of this.wetTiles) {
      const area = screenArea(view, center.x, center.y, center.z, extendSize.x, extendSize.y, extendSize.z);
      area.halfX += REFLECTION_RIPPLE;
      area.halfY += REFLECTION_RIPPLE;
      if (Math.abs(area.x) <= 1 + area.halfX && Math.abs(area.y) <= 1 + area.halfY) waters.push(area);
    }
    return waters;
  }

  landsOnWater(mesh, view, waters) {
    const { minimumWorld: min, maximumWorld: max } = mesh.getBoundingInfo().boundingBox;
    if (max.y < this.surfaceY) return false;
    const low = Math.max(min.y, this.surfaceY);
    const area = screenArea(view, (min.x + max.x) / 2, (low + max.y) / 2, (min.z + max.z) / 2, (max.x - min.x) / 2, (max.y - low) / 2, (max.z - min.z) / 2);
    return waters.some((water) => Math.abs(area.x - water.x) <= area.halfX + water.halfX && Math.abs(area.y - water.y) <= area.halfY + water.halfY);
  }

  reflects(mesh) {
    return !this.reflectionExclusions.has(mesh) && !mesh.metadata?.noReflection && mesh.getClassName() !== 'LinesMesh';
  }

  pendingReflections(meshes, waitingOf) {
    if (!this.reflection || !this.reflectionsOn) return [];
    const engine = this.s.getEngine();
    const pass = engine.currentRenderPassId;
    this.beginReflection();
    engine.currentRenderPassId = this.reflection.renderPassId;
    try {
      return waitingOf(meshes.filter((mesh) => this.reflects(mesh)));
    } finally {
      engine.currentRenderPassId = pass;
      this.endReflection();
    }
  }

  updateReflectionUse(dt) {
    const rtt = this.reflection;
    if (!rtt) return;
    const needed = this.reflectionsOn && this.wetWaterInView();
    if (needed) {
      const transform = this.s.getTransformMatrix();
      if (this.lastReflectionCamera.equals(transform)) this.stillSeconds += dt;
      else {
        this.lastReflectionCamera.copyFrom(transform);
        this.stillSeconds = 0;
      }
      this.applyReflectionRate();
    } else this.stillSeconds = 0;
    const targets = this.s.customRenderTargets;
    const index = targets.indexOf(rtt);
    if (needed && index < 0) {
      targets.push(rtt);
      rtt.resetRefreshCounter();
    } else if (!needed && index >= 0) {
      targets.splice(index, 1);
    }
  }

  wetWaterInView() {
    if (!this.mesh || this.hidden || !this.wetTiles.length) return false;
    const transform = this.s.getTransformMatrix();
    if (!this.frustumPlanes) this.frustumPlanes = Frustum.GetPlanes(transform);
    else Frustum.GetPlanesToRef(transform, this.frustumPlanes);
    return this.wetTiles.some((box) => box.isInFrustum(this.frustumPlanes));
  }

  setWetTiles(keys, tilesWide, x0, z0, x1, z1, surfaceY) {
    this.wetTiles = [...keys].map((key) => {
      const tx = key % tilesWide;
      const tz = Math.floor(key / tilesWide);
      const minX = x0 + tx * REFLECTION_TILE;
      const minZ = z0 + tz * REFLECTION_TILE;
      return new BoundingBox(
        new Vector3(minX, surfaceY - REFLECTION_TILE_RISE, minZ),
        new Vector3(Math.min(x1, minX + REFLECTION_TILE), surfaceY + REFLECTION_TILE_RISE, Math.min(z1, minZ + REFLECTION_TILE)),
      );
    });
  }

  syncReflection() {
    const rtt = this.reflection;
    if (!rtt) return;
    const size = this.reflectionSize(this.reflectionScale);
    if (rtt.getRenderWidth() !== size.width || rtt.getRenderHeight() !== size.height) rtt.resize(size);
    rtt.clearColor = this.skyClearColor();
  }

  colorOptions() {
    const base = this.waterRgb || FALLBACK_RGB;
    return {
      shallowColor: this.shallowColor(base),
      deepColor: this.deepColor(base),
      foamColor: FOAM_COLOR.clone(),
      sunColor: new Color3(1, 0.95, 0.86),
      skyColor: FALLBACK_SKY.clone(),
      maxDepth: WATER_MAX_DEPTH,
    };
  }

  materialFor() {
    if (!this.material) this.material = createWaterMaterial(this.s, this.colorOptions());
    this.applyColors();
    return this.material;
  }

  shallowColor(base) {
    return new Color3(
      Math.min(base[0] * 2.2 + 0.03, 0.34),
      Math.min(base[1] * 1.9 + 0.06, 0.46),
      Math.min(base[2] * 1.8 + 0.05, 0.44),
    );
  }

  deepColor(base) {
    return new Color3(base[0], base[1], base[2]);
  }

  sideColor(base, scale, lift) {
    return new Color3(
      Math.min(base[0] * scale + lift, 0.6),
      Math.min(base[1] * scale + lift, 0.75),
      Math.min(base[2] * scale + lift, 0.75),
    );
  }

  applyColors(rgb) {
    this.waterRgb = rgb || this.waterRgb;
    const base = this.waterRgb || FALLBACK_RGB;
    for (const material of this.surfaceMaterials()) {
      material.setColor3('shallowColor', this.shallowColor(base));
      material.setColor3('deepColor', this.deepColor(base));
      material.setColor3('foamColor', FOAM_COLOR);
      material.setFloat('dayness', this.dayness);
      material.setFloat('rainRipples', this.rain);
      if (this.skyTint) material.setColor3('skyColor', this.skyTint);
    }
    if (this.material && this.reflection) this.reflection.clearColor = this.skyClearColor();
    if (this.sideMaterial) {
      this.sideMaterial.setColor3('surfaceColor', this.sideColor(base, 1.9, 0.05));
      this.sideMaterial.setColor3('deepColor', this.sideColor(base, 0.45, 0));
      this.sideMaterial.setFloat('dayness', this.dayness);
    }
  }

  limitToOcean(cells, { minX, maxX, minZ, maxZ }, level, heightAt, bodies, step) {
    const width = maxX - minX + 1;
    const height = maxZ - minZ + 1;
    const total = width * height;
    const exists = new Uint8Array(total);
    const below = new Uint8Array(total);
    const ocean = new Uint8Array(total);
    const indexOf = (cx, cz) => (cz - minZ) * width + (cx - minX);
    const inside = (cx, cz) => cx >= minX && cx <= maxX && cz >= minZ && cz <= maxZ;
    for (const [cx, cz] of cells) {
      const index = indexOf(cx, cz);
      exists[index] = 1;
      below[index] = heightAt(cx * CELL_SIZE, cz * CELL_SIZE) < level ? 1 : 0;
    }
    for (const body of bodies) {
      for (const cell of body.cells) {
        if (inside(cell.cx, cell.cz) && cell.level > level) below[indexOf(cell.cx, cell.cz)] = 0;
      }
    }
    const frontier = [];
    for (const [cx, cz] of cells) {
      const index = indexOf(cx, cz);
      if (!below[index]) continue;
      const onEdge = NEIGHBORS_4.some(([dx, dz]) => !inside(cx + dx, cz + dz) || !exists[indexOf(cx + dx, cz + dz)]);
      if (!onEdge) continue;
      ocean[index] = 1;
      frontier.push(cx, cz);
    }
    while (frontier.length) {
      const cz = frontier.pop();
      const cx = frontier.pop();
      for (const [dx, dz] of NEIGHBORS_4) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (!inside(nx, nz)) continue;
        const index = indexOf(nx, nz);
        if (ocean[index] || !below[index]) continue;
        ocean[index] = 1;
        frontier.push(nx, nz);
      }
    }
    const isOcean = (cx, cz) => inside(cx, cz) && ocean[indexOf(cx, cz)] === 1;
    const inland = bodies.map((body) => ({ ...body, cells: body.cells.filter((cell) => !isOcean(cell.cx, cell.cz)) }));
    this.buildBodies(inland, heightAt, step);
    const dry = new Uint8Array(total);
    const pits = new Uint8Array(total * 4);
    for (const [cx, cz] of cells) {
      let touchesOcean = false;
      for (let dz = -1; dz <= 1 && !touchesOcean; dz += 1) {
        for (let dx = -1; dx <= 1 && !touchesOcean; dx += 1) {
          if (inside(cx + dx, cz + dz) && ocean[indexOf(cx + dx, cz + dz)]) touchesOcean = true;
        }
      }
      if (touchesOcean) continue;
      const index = indexOf(cx, cz);
      dry[index] = 1;
      if (below[index]) {
        pits[index * 4] = 255;
      }
    }
    const water = Uint8Array.from(ocean);
    this.markBodyLevels(pits, water, indexOf, inside);
    const fromWater = distanceField(water, width, height);
    for (let index = 0; index < total; index += 1) {
      pits[index * 4 + 1] = Math.round(Math.min(1, (fromWater[index] * CELL_SIZE) / SEA_DISTANCE_REACH) * 255);
    }
    this.buildDryMap(pits, width, height, minX, minZ);
    const half = CELL_SIZE / 2;
    const isDry = (x, z) => {
      const cx = Math.floor((x + half) / CELL_SIZE);
      const cz = Math.floor((z + half) / CELL_SIZE);
      return inside(cx, cz) && dry[indexOf(cx, cz)] === 1;
    };
    this.isDryLand = isDry;
    return (x, z) => {
      const ground = heightAt(x, z);
      if (!Number.isFinite(ground) || ground >= level) return ground;
      return isDry(x, z) ? level + DRY_LAND_RISE : ground;
    };
  }

  markBodyLevels(pits, water, indexOf, inside) {
    const codeOf = (level) => Math.min(255, Math.max(1, Math.round(level / HEIGHT_STEP) - MIN_HEIGHT + 1));
    for (const body of this.bodies) {
      for (const { cx, cz, level } of body.cells) {
        if (!inside(cx, cz)) continue;
        const index = indexOf(cx, cz);
        water[index] = 1;
        pits[index * 4 + 2] = codeOf(level);
      }
    }
    const reach = LAKE_SHORE_CELLS;
    for (const body of this.bodies) {
      for (const { cx, cz, level } of body.cells) {
        const code = codeOf(level);
        for (let dz = -reach; dz <= reach; dz += 1) {
          for (let dx = -reach; dx <= reach; dx += 1) {
            if (!inside(cx + dx, cz + dz)) continue;
            const index = indexOf(cx + dx, cz + dz);
            if (!pits[index * 4 + 2] && !water[index]) pits[index * 4 + 2] = code;
          }
        }
      }
    }
  }

  buildDryMap(data, width, height, minX, minZ) {
    this.dryData = data;
    this.dryMap = new RawTexture(data, width, height, Constants.TEXTUREFORMAT_RGBA, this.s, false, false, Texture.NEAREST_SAMPLINGMODE);
    this.dryMap.wrapU = Texture.CLAMP_ADDRESSMODE;
    this.dryMap.wrapV = Texture.CLAMP_ADDRESSMODE;
    this.dryArea.set(minX, minZ, width, height);
  }

  releaseDryMap() {
    if (this.dryMap) this.dryMap.dispose();
    this.dryMap = null;
    this.dryData = null;
  }

  create(cells, level, heightAt = null, waterRgb = null, quality = 'high', bodies = [], falls = []) {
    this.clear();
    this.releaseDryMap();
    if (this.reflection) this.reflection.refreshRate = 0;
    this.quality = quality;
    this.waterRgb = waterRgb || this.waterRgb;
    const step = WATER_STEPS[quality] || WATER_STEPS.medium;
    if (typeof heightAt !== 'function' || !cells || !cells.length) return null;
    this.groundAt = heightAt;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [cx, cz] of cells) {
      minX = Math.min(minX, cx);
      maxX = Math.max(maxX, cx);
      minZ = Math.min(minZ, cz);
      maxZ = Math.max(maxZ, cz);
    }
    this.buildFalls(falls);
    const seaLevel = Number.isFinite(level) ? level : -Infinity;
    const seaHeightAt = this.limitToOcean(cells, { minX, maxX, minZ, maxZ }, seaLevel, heightAt, bodies || [], step);
    if (!Number.isFinite(level)) {
      this.applyColors();
      this.update(0);
      return null;
    }
    this.level = level;
    heightAt = seaHeightAt;
    this.heightAt = heightAt;
    const shoreCells = [];
    for (const [cx, cz] of cells) {
      if (heightAt(cx * CELL_SIZE, cz * CELL_SIZE) >= level) continue;
      shoreCells.push([cx, cz]);
    }
    this.shoreCells = shoreCells;
    const half = CELL_SIZE / 2;
    const x0 = minX * CELL_SIZE - half;
    const x1 = maxX * CELL_SIZE + half;
    const z0 = minZ * CELL_SIZE - half;
    const z1 = maxZ * CELL_SIZE + half;
    const cols = Math.max(1, Math.ceil((x1 - x0) / step));
    const rows = Math.max(1, Math.ceil((z1 - z0) / step));
    const dx = (x1 - x0) / cols;
    const dz = (z1 - z0) / rows;
    const cellsWide = maxX - minX + 1;
    const present = new Uint8Array(cellsWide * (maxZ - minZ + 1));
    for (const [cx, cz] of cells) present[(cz - minZ) * cellsWide + (cx - minX)] = 1;
    const inside = (i, j) => {
      if (i < 0 || j < 0 || i >= cols || j >= rows) return false;
      const cx = Math.floor((x0 + (i + 0.5) * dx + half) / CELL_SIZE);
      const cz = Math.floor((z0 + (j + 0.5) * dz + half) / CELL_SIZE);
      return cx >= minX && cx <= maxX && cz >= minZ && cz <= maxZ && present[(cz - minZ) * cellsWide + (cx - minX)] === 1;
    };
    const surfaceY = level - WATER_SINK;
    this.surfaceY = surfaceY;
    this.depthMapFor(level, heightAt, x0, x1, z0, z1);
    const vertexCount = (rows + 1) * (cols + 1);
    const positions = new Float32Array(vertexCount * 3);
    const depths = new Float32Array(vertexCount);
    const waveDists = new Float32Array(vertexCount);
    const waveDirs = new Float32Array(vertexCount * 2);
    const waveCliffs = new Float32Array(vertexCount);
    const dir = { x: 0, z: -1 };
    let flowX = 0;
    let flowZ = 0;
    for (let j = 0; j <= rows; j += 1) {
      const z = z0 + j * dz;
      for (let i = 0; i <= cols; i += 1) {
        const x = x0 + i * dx;
        const v = j * (cols + 1) + i;
        const drop = level - heightAt(x, z);
        const depth = Math.max(0, drop);
        positions[v * 3] = x;
        positions[v * 3 + 1] = surfaceY;
        positions[v * 3 + 2] = z;
        depths[v] = depth;
        const dist = this.waveDistAt(x, z);
        waveDists[v] = dist;
        this.waveDirAt(x, z, dir);
        waveDirs[v * 2] = dir.x;
        waveDirs[v * 2 + 1] = dir.z;
        waveCliffs[v] = this.cliffAt(x, z);
        if (depth > 0.2 && dist > 0.5) {
          flowX -= dir.x;
          flowZ -= dir.z;
        }
      }
    }
    const flowLength = Math.hypot(flowX, flowZ);
    this.foamDir = flowLength > 1e-4
      ? { x: flowX / flowLength, z: flowZ / flowLength }
      : { x: 0, z: -1 };
    const included = new Uint8Array(rows * cols);
    const isIncluded = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && included[j * cols + i] === 1;
    let quadCount = 0;
    const tilesWide = Math.ceil((x1 - x0) / REFLECTION_TILE);
    const wetKeys = new Set();
    const wetQuads = new Uint8Array(rows * cols);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        if (!inside(i, j)) continue;
        const a = j * (cols + 1) + i;
        if (depths[a] > 0.005 || depths[a + 1] > 0.005 || depths[a + cols + 2] > 0.005 || depths[a + cols + 1] > 0.005) wetQuads[j * cols + i] = 1;
      }
    }
    const keepX = Math.ceil(DRY_KEEP / dx);
    const keepZ = Math.ceil(DRY_KEEP / dz);
    const nearWet = (i, j) => {
      for (let y = Math.max(0, j - keepZ); y <= Math.min(rows - 1, j + keepZ); y += 1) {
        for (let x = Math.max(0, i - keepX); x <= Math.min(cols - 1, i + keepX); x += 1) {
          if (wetQuads[y * cols + x]) return true;
        }
      }
      return false;
    };
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        if (!inside(i, j) || !nearWet(i, j)) continue;
        included[j * cols + i] = 1;
        quadCount++;
        if (wetQuads[j * cols + i]) {
          wetKeys.add(Math.floor((j * dz) / REFLECTION_TILE) * tilesWide + Math.floor((i * dx) / REFLECTION_TILE));
        }
      }
    }
    if (!wetKeys.size) return null;
    this.setWetTiles(wetKeys, tilesWide, x0, z0, x1, z1, surfaceY);

    const indices = vertexCount > 65535 ? new Uint32Array(quadCount * 6) : new Uint16Array(quadCount * 6);
    const tiles = [];
    const width = Math.max(1, Math.round(REFLECTION_TILE / dx));
    const height = Math.max(1, Math.round(REFLECTION_TILE / dz));
    let cursor = 0;
    for (let row = 0; row < rows; row += height) {
      for (let col = 0; col < cols; col += width) {
        const start = cursor;
        const endX = Math.min(cols, col + width);
        const endZ = Math.min(rows, row + height);
        for (let j = row; j < endZ; j++) {
          for (let i = col; i < endX; i++) {
            if (!included[j * cols + i]) continue;
            const a = j * (cols + 1) + i;
            indices[cursor++] = a;
            indices[cursor++] = a + cols + 2;
            indices[cursor++] = a + 1;
            indices[cursor++] = a;
            indices[cursor++] = a + cols + 1;
            indices[cursor++] = a + cols + 2;
          }
        }
        if (cursor > start) tiles.push({ start, count: cursor - start, col, row, endX, endZ });
      }
    }
    const mesh = new Mesh('waterSurface', this.s);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.applyToMesh(mesh);
    mesh.setVerticesData('waveAmp', depths.map((depth) => waveAmpFor(depth, WATER_MAX_DEPTH)), false, 1);
    mesh.setVerticesData('waveDist', waveDists, false, 1);
    mesh.setVerticesData('waveDir', waveDirs, false, 2);
    mesh.setVerticesData('waveCliff', waveCliffs, false, 1);
    mesh.setVerticesData('waveFlow', new Float32Array(waveCliffs.length * 3), false, 3);
    if (tiles.length > 1) {
      mesh.releaseSubMeshes();
      for (const tile of tiles) {
        const first = tile.row * (cols + 1) + tile.col;
        const last = tile.endZ * (cols + 1) + tile.endX;
        const part = new SubMesh(0, first, last - first + 1, tile.start, tile.count, mesh, mesh, false);
        part.setBoundingInfo(new BoundingInfo(
          new Vector3(x0 + tile.col * dx, surfaceY - REFLECTION_TILE_RISE, z0 + tile.row * dz),
          new Vector3(x0 + tile.endX * dx, surfaceY + REFLECTION_TILE_RISE, z0 + tile.endZ * dz),
        ));
      }
    }
    mesh.isPickable = false;
    mesh.alphaIndex = 2;
    const material = this.materialFor();
    this.setPlungeSpots(material, (fall) => Math.abs(fall.level - level) < HEIGHT_STEP);
    material.setTexture('depthMap', this.depthMap);
    material.setFloat('reflectionOn', this.reflectionsOn ? 1 : 0);
    material.setVector2('depthOrigin', this.depthOrigin);
    material.setVector2('depthScale', this.depthScale);
    material.setFloat('depthRange', DEPTH_RANGE);
    const flow = this.foamDir || { x: 0, z: -1 };
    material.setVector2('foamDir', new Vector2(flow.x, flow.z));
    this.reflectionFor(quality, surfaceY);
    mesh.material = material;
    this.mesh = mesh;
    material.disableDepthWrite = true;

    const sidePositions = [];
    const sideUvs = [];
    const sideIndices = [];
    const sideAmps = [];
    const sideDists = [];
    const vertex = (i, j) => {
      const index = j * (cols + 1) + i;
      return {
        x: positions[index * 3],
        z: positions[index * 3 + 2],
        depth: depths[index],
        dist: waveDists[index],
      };
    };
    const addSide = (i1, j1, i2, j2) => {
      const a = vertex(i1, j1);
      const b = vertex(i2, j2);
      if (a.depth <= 0.005 && b.depth <= 0.005) return;
      const aBottom = Math.min(surfaceY, level - a.depth);
      const bBottom = Math.min(surfaceY, level - b.depth);
      const start = sidePositions.length / 3;
      sidePositions.push(
        a.x, surfaceY, a.z,
        a.x, aBottom, a.z,
        b.x, surfaceY, b.z,
        b.x, bBottom, b.z,
      );
      sideUvs.push(a.depth, 0, a.depth, 1, b.depth, 0, b.depth, 1);
      sideAmps.push(waveAmpFor(a.depth, WATER_MAX_DEPTH), 0, waveAmpFor(b.depth, WATER_MAX_DEPTH), 0);
      sideDists.push(a.dist, a.dist, b.dist, b.dist);
      sideIndices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    };
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        if (!isIncluded(i, j)) continue;
        if (!isIncluded(i - 1, j)) addSide(i, j, i, j + 1);
        if (!isIncluded(i + 1, j)) addSide(i + 1, j, i + 1, j + 1);
        if (!isIncluded(i, j - 1)) addSide(i, j, i + 1, j);
        if (!isIncluded(i, j + 1)) addSide(i, j + 1, i + 1, j + 1);
      }
    }
    if (sidePositions.length) {
      const sides = new Mesh('waterSides', this.s);
      const sideData = new VertexData();
      sideData.positions = sidePositions;
      sideData.indices = sideIndices;
      sideData.uvs = sideUvs;
      sideData.applyToMesh(sides);
      sides.setVerticesData('waveAmp', new Float32Array(sideAmps), false, 1);
      sides.setVerticesData('waveDist', new Float32Array(sideDists), false, 1);
      sides.isPickable = false;
      sides.alphaIndex = 1;
      const base = this.waterRgb || FALLBACK_RGB;
      sides.material = createWaterSideMaterial(this.s, {
        shallowColor: this.sideColor(base, 1.9, 0.05),
        deepColor: this.sideColor(base, 0.45, 0),
        foamColor: new Color3(0.62, 0.72, 0.73),
      });
      sides.material.disableDepthWrite = true;
      this.sideMesh = sides;
      this.sideMaterial = sides.material;
    }

    for (const part of [this.mesh, this.sideMesh, ...this.bodies.map(body => body.mesh), ...this.fallMeshes()]) {
      if (part) part.metadata = { ...part.metadata, noReflection: true };
    }
    this.applyColors();
    this.update(0);
    return mesh;
  }

  update(dt) {
    this.time += dt;
    this.updateRipples(dt);
    this.updateFalls();
    if (this.boulderFoam) {
      tickWater(this.boulderFoam.material, this.time);
      this.boulderFoam.material.setFloat('dayness', this.dayness);
    }
    const materials = this.surfaceMaterials();
    if (!materials.length) return;
    if (this.sideMaterial) tickWater(this.sideMaterial, this.time);
    if (this.material) this.syncReflection();
    this.updateReflectionUse(dt);
    const sun = this.sunLight;
    let sunDir = null;
    if (sun) {
      const direction = sun.direction;
      sunDir = new Vector3(-direction.x, -direction.y, -direction.z);
      if (sunDir.lengthSquared() > 0) sunDir.normalize();
    }
    const camera = this.s.activeCamera;
    let cameraDir = null;
    if (camera && typeof camera.getForwardRay === 'function') {
      const toward = camera.getForwardRay().direction.scale(-1);
      if (toward.lengthSquared() > 0) cameraDir = toward.normalize();
    }
    let detailPixel = null;
    if (camera && Number.isFinite(camera.orthoTop) && Number.isFinite(camera.orthoBottom)) {
      const pixels = Math.max(1, this.s.getEngine().getRenderHeight());
      detailPixel = (camera.orthoTop - camera.orthoBottom) / pixels;
    }
    for (const material of materials) {
      tickWater(material, this.time);
      if (sun) {
        material.setVector3('sunDir', sunDir);
        material.setColor3('sunColor', sun.diffuse);
        material.setFloat('sunIntensity', sun.intensity);
      }
      if (this.skyTint) material.setColor3('skyColor', this.skyTint);
      if (cameraDir) material.setVector3('cameraDir', cameraDir);
      if (detailPixel !== null) material.setFloat('detailPixel', detailPixel);
      material.setFloat('dayness', this.dayness);
    }
  }
}

Object.assign(WaterSystem.prototype, waterBodiesParts, waterFallsParts, waterBouldersParts);
