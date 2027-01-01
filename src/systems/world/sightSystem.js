// Dohled postavy — jak daleko postava dohlédne (z vyvýšeného místa dál) a kam v každém směru, než pohled zastaví skála.
// Drží jen tuto mapu a její čísla; kde jsou oči, jak vysoko je zem a která skála překáží, mu řekne scéna.
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { bothSidesMaterial } from '../../utils/bothSidesMaterial.js';
import { setPassMaterial } from '../../utils/passMaterial.js';
import { TriangleGrid } from '../../utils/triangleGrid.js';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { CELL_SIZE } from '../../utils/gridMath.js';
import { sameValues } from '../../utils/sameValues.js';
import { smoothstep } from '../../utils/noise.js';

const MAP_RANGE = 24;
const UNDERGROUND_RANGE = 14;
const EXIT_FADE_DISTANCE = 6;
const OUTDOOR_RANGE = 22;
const SIGHT_NEAR = 0.05;
const MAP_SIZES = { simple: 256, full: 512 };
const REDRAW_STEP = 0.25;
const BLOCKER_STEP = 2;
const NO_MESH_LAYER = 0x10000000;
const UNDERGROUND_FADE_SECONDS = 0.4;
const LOOKOUT_RADIUS = 12;
const LOOKOUT_SAMPLES = 12;
const LOOKOUT_STEP_SECONDS = 0.5;
const LOOKOUT_RANGE_PER_METER = 2;
const LOOKOUT_RANGE_MAX = 10;
const LOOKOUT_CHANGE_PER_SECOND = 6;

export default class SightSystem {

  constructor(scene) {
    this.s = scene;
    this.eye = new Vector3(0, 0, 0);
    this.drawnAt = null;
    this.blockersAt = null;
    this.blockers = [];
    this.doors = [];
    this.terrain = [];
    this.rockGrids = new Map();
    this.active = false;
    this.mapping = false;
    this.underground = 0;
    this.range = OUTDOOR_RANGE;
    this.exitView = new Vector4();
    this.exits = [];
    this.haze = 1;
    this.lookout = 0;
    this.lookoutGoal = 0;
    this.lookoutClock = LOOKOUT_STEP_SECONDS;
    this.groundHeightAt = null;
    this.light = new PointLight('sightEye', new Vector3(0, 0, 0), scene);
    this.light.intensity = 0;
    this.light.diffuse = Color3.Black();
    this.light.specular = Color3.Black();
    this.light.includeOnlyWithLayerMask = NO_MESH_LAYER;
    this.light.shadowMinZ = SIGHT_NEAR;
    this.light.shadowMaxZ = MAP_RANGE;
    this.light.shadowEnabled = false;
    this.generator = new ShadowGenerator(MAP_SIZES.full, this.light);
    this.generator.bias = 0;
    this.map = this.generator.getShadowMap();
    this.map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    this.map.renderList = [];
    this.bothSides = bothSidesMaterial(scene);
  }

  setDetail(level) {
    const size = MAP_SIZES[level] || MAP_SIZES.full;
    if (this.generator.mapSize !== size) {
      this.generator.mapSize = size;
      this.map = this.generator.getShadowMap();
      this.map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
      this.blockersAt = null;
    }
    this.drawnAt = null;
  }

  setHaze(value) {
    this.haze = Math.max(0.1, Math.min(1, Number(value) || 1));
  }

  setBlockers(meshes) {
    this.rockGrids.clear();
    this.terrain = (meshes || []).filter(mesh => mesh?.metadata?.volume || mesh?.metadata?.level < 0);
    this.refreshBlockers();
  }

  setDoors(meshes) {
    if (sameValues(this.doors, meshes)) return;
    this.doors = meshes;
    this.refreshBlockers();
  }

  refreshBlockers() {
    this.blockers = this.terrain.concat(this.doors);
    this.blockersAt = null;
    this.drawnAt = null;
  }

  updateExit(eye, level, outdoor) {
    this.exitView.set(0, 0, 0, this.range);
    if (!eye || level >= 0) return;
    let nearest = EXIT_FADE_DISTANCE;
    for (const door of this.exits) {
      if (door.level !== level || door.sunk) continue;
      const { dx, dz } = door;
      const x = (door.cx + dx / 2) * CELL_SIZE;
      const z = (door.cz + dz / 2) * CELL_SIZE;
      const distance = Math.hypot(eye.x - x, eye.z - z);
      if (distance >= nearest) continue;
      nearest = distance;
      const share = 1 - smoothstep(1.5, EXIT_FADE_DISTANCE, distance);
      this.exitView.set(dx * share, dz * share, (dx * x + dz * z) * share, this.range + (outdoor - this.range) * share);
    }
  }

  update(dt, eye, underground, level) {
    const step = Math.max(0, dt) / UNDERGROUND_FADE_SECONDS;
    const goal = underground ? 1 : 0;
    this.underground = goal > this.underground ? Math.min(goal, this.underground + step) : Math.max(goal, this.underground - step);
    this.active = Boolean(eye);
    this.lookoutClock += Math.max(0, dt);
    if (this.active && this.lookoutClock >= LOOKOUT_STEP_SECONDS) {
      this.lookoutClock = 0;
      this.lookoutGoal = level < 0 ? 0 : this.lookoutAt(eye);
    }
    const change = LOOKOUT_CHANGE_PER_SECOND * Math.max(0, dt);
    this.lookout = this.lookoutGoal > this.lookout ? Math.min(this.lookoutGoal, this.lookout + change) : Math.max(this.lookoutGoal, this.lookout - change);
    const outdoor = (OUTDOOR_RANGE + this.lookout) * this.haze;
    this.range = outdoor + (UNDERGROUND_RANGE - outdoor) * this.underground;
    this.updateExit(eye, level, outdoor);
    const mapping = this.active;
    if (mapping !== this.mapping) {
      this.mapping = mapping;
      this.light.shadowEnabled = mapping;
      this.drawnAt = null;
    }
    if (!this.active) return;
    this.eye.set(eye.x, eye.y, eye.z);
    if (!mapping) return;
    if (!this.blockersAt || Vector3.Distance(this.blockersAt, this.eye) > BLOCKER_STEP) this.fitBlockers();
    if (this.drawnAt && Vector3.Distance(this.drawnAt, this.eye) <= REDRAW_STEP) return;
    this.drawnAt = this.eye.clone();
    this.light.position.copyFrom(this.eye);
    this.map.resetRefreshCounter();
  }

  lookoutAt(eye) {
    if (!this.groundHeightAt) return 0;
    const feet = this.groundHeightAt(eye.x, eye.z);
    if (!Number.isFinite(feet)) return 0;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < LOOKOUT_SAMPLES; i += 1) {
      const angle = (i / LOOKOUT_SAMPLES) * Math.PI * 2;
      const height = this.groundHeightAt(eye.x + Math.cos(angle) * LOOKOUT_RADIUS, eye.z + Math.sin(angle) * LOOKOUT_RADIUS);
      if (!Number.isFinite(height)) continue;
      sum += height;
      count += 1;
    }
    if (!count) return 0;
    const above = feet - sum / count;
    return Math.max(0, Math.min(LOOKOUT_RANGE_MAX, above * LOOKOUT_RANGE_PER_METER));
  }

  blocksRay(ray) {
    const local = this.blockersAt && Vector3.Distance(this.blockersAt, ray.origin) + ray.length <= MAP_RANGE + BLOCKER_STEP;
    const meshes = local ? this.map.renderList : this.blockers;
    for (const mesh of meshes) {
      if (mesh.isDisposed() || !mesh.isEnabled()) continue;
      if (this.doors.includes(mesh) ? ray.intersectsMesh(mesh, true).hit : this.rockGrid(mesh).hit(ray)) return true;
    }
    return false;
  }

  rockGrid(mesh) {
    if (!this.rockGrids.has(mesh)) this.rockGrids.set(mesh, new TriangleGrid(mesh));
    return this.rockGrids.get(mesh);
  }

  fitBlockers() {
    this.blockersAt = this.eye.clone();
    const near = [];
    for (const mesh of this.blockers) {
      if (mesh.isDisposed()) continue;
      mesh.computeWorldMatrix(true);
      const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
      if (Vector3.Distance(centerWorld, this.eye) <= MAP_RANGE + BLOCKER_STEP + radiusWorld) near.push(mesh);
    }
    for (const mesh of near) setPassMaterial(this.map, mesh, this.bothSides);
    this.map.renderList = near;
    this.drawnAt = null;
  }

  view() {
    return {
      active: this.active,
      map: this.map,
      eye: this.drawnAt || this.eye,
      hide: this.underground,
      near: SIGHT_NEAR,
      mapRange: MAP_RANGE,
      range: this.range,
      exitView: this.exitView,
      packed: this.map.textureType === 0,
    };
  }
}
