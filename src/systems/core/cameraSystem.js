// Izometrická kamera — orthografická projekce s pevným úhlem a zoomem.
// Drží cílový bod pohledu a nabízí plynulé přepočty ortho rozsahu při zoomu.
import '@babylonjs/core/Cameras/arcRotateCamera';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { BoundingSphere } from '@babylonjs/core/Culling/boundingSphere';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { shownMeshesOf } from '../../utils/shownMeshes.js';

const ISO_ALPHA = -Math.PI / 4;
const ISO_BETA = Math.PI / 3.4;
const ZOOM_MIN = 8;
const ORTHO_RADIUS_FACTOR = 2.2;
const DEPTH_MARGIN_BASE = 10;
const DEPTH_MARGIN_ZOOM = 0.4;
export const ZOOM_MAX = 60;

export default class CameraSystem {

  constructor(scene) {
    this.s = scene;
    this.zoom = 18;
    this.maxZoom = ZOOM_MAX;
    this.closeness = 1;
    this.closenessGoal = 1;
    this.target = new Vector3(0, 0, 0);
    this.camera = null;
    this.terrainAreas = [];
    this.areaByMesh = new WeakMap();
    this.shakeAmp = 0;
    this.shakeTime = 0;
    this.shakeTotal = 0;
    this.shakeOffset = new Vector3(0, 0, 0);
  }

  indexTerrain(surfaces, size) {
    const areas = new Map();
    this.areaByMesh = new WeakMap();
    for (const mesh of surfaces) {
      if (!mesh.isWorldMatrixFrozen) continue;
      const { centerWorld: center, radiusWorld: radius } = mesh.getBoundingInfo().boundingSphere;
      const key = `${Math.floor(center.x / size)}|${Math.floor(center.z / size)}`;
      let area = areas.get(key);
      if (!area) {
        area = { min: center.clone(), max: center.clone(), visible: true };
        areas.set(key, area);
      }
      area.min.minimizeInPlaceFromFloats(center.x - radius, center.y - radius, center.z - radius);
      area.max.maximizeInPlaceFromFloats(center.x + radius, center.y + radius, center.z + radius);
      this.areaByMesh.set(mesh, area);
    }
    this.terrainAreas = [...areas.values()];
    for (const area of this.terrainAreas) area.bounds = new BoundingSphere(area.min, area.max);
  }

  create() {
    this.camera = new ArcRotateCamera(
      'isoCamera',
      ISO_ALPHA,
      ISO_BETA,
      this.zoom * ORTHO_RADIUS_FACTOR,
      this.target,
      this.s
    );
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.camera.lowerBetaLimit = 0.15;
    this.camera.upperBetaLimit = Math.PI / 2.2;
    this.camera.panningSensibility = 0;
    this.camera.detachControl();
    const allMeshes = this.s.getActiveMeshCandidates;
    const shownMeshes = shownMeshesOf(this.s);
    const candidates = { data: [], length: 0 };
    this.pickOnlyNearby(candidates);
    this.s.getActiveMeshCandidates = () => {
      const planes = this.s.frustumPlanes;
      if (this.s.activeCamera !== this.camera || !planes || this.s.skipFrustumClipping) return allMeshes();
      for (const area of this.terrainAreas) area.visible = area.bounds.isInFrustum(planes);
      let count = 0;
      for (const mesh of shownMeshes()) {
        if (mesh.isWorldMatrixFrozen && !mesh.alwaysSelectAsActiveMesh) {
          if (this.areaByMesh.get(mesh)?.visible === false || !mesh.isInFrustum(planes)) continue;
        }
        candidates.data[count++] = mesh;
      }
      candidates.data.length = count;
      candidates.length = count;
      return candidates;
    };
    this.applyOrtho();
    return this.camera;
  }

  pickOnlyNearby(nearby) {
    const pick = this.s.pick.bind(this.s);
    this.s.pick = (x, y, predicate, ...rest) => {
      if (!predicate || !nearby.length || this.s.activeCamera !== this.camera) return pick(x, y, predicate, ...rest);
      const all = this.s.meshes;
      this.s.meshes = nearby.data;
      try {
        return pick(x, y, (mesh, index) => !mesh.isDisposed() && predicate(mesh, index), ...rest);
      } finally {
        this.s.meshes = all;
      }
    };
  }

  applyOrtho() {
    const engine = this.s.getEngine();
    const aspect = engine.getRenderWidth() / engine.getRenderHeight();
    const halfHeight = this.zoom / 2 * this.closeness;
    const halfWidth = halfHeight * aspect;
    this.camera.orthoTop = halfHeight;
    this.camera.orthoBottom = -halfHeight;
    this.camera.orthoLeft = -halfWidth;
    this.camera.orthoRight = halfWidth;
  }

  setZoom(zoom) {
    this.zoom = Math.min(this.maxZoom, Math.max(ZOOM_MIN, zoom));
    this.camera.radius = this.zoom * ORTHO_RADIUS_FACTOR;
    this.applyOrtho();
  }

  setCloseness(goal) {
    this.closenessGoal = goal;
  }

  easeCloseness(k) {
    if (this.closeness === this.closenessGoal) return;
    const next = this.closeness + (this.closenessGoal - this.closeness) * k * 0.5;
    this.closeness = Math.abs(next - this.closenessGoal) < 0.001 ? this.closenessGoal : next;
    this.applyOrtho();
  }

  viewDepthRange() {
    const radius = this.zoom * ORTHO_RADIUS_FACTOR;
    const spread = (this.zoom / 2) / Math.cos(ISO_BETA);
    const margin = DEPTH_MARGIN_BASE + this.zoom * DEPTH_MARGIN_ZOOM;
    return {
      near: Math.max(1, radius - spread - margin),
      far: radius + spread + margin,
    };
  }

  setMaxZoom(maxZoom) {
    const value = Number.isFinite(maxZoom) ? maxZoom : ZOOM_MAX;
    this.maxZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));
    if (this.zoom > this.maxZoom) this.setZoom(this.maxZoom);
  }

  zoomBy(delta) {
    this.setZoom(this.zoom + delta);
  }

  follow(x, z, y, dt) {
    if (!this.camera) return;
    const k = 1 - Math.pow(0.001, Math.min(0.25, Math.max(0, dt)));
    this.easeCloseness(k);
    const goalY = Number.isFinite(y) ? y : 0;
    this.target.x += (x - this.target.x) * k;
    this.target.z += (z - this.target.z) * k;
    this.target.y += (goalY - this.target.y) * k;
    const offset = this.advanceShake(dt);
    this.camera.setTarget(offset ? this.target.add(offset) : this.target, false, false, true);
  }

  shake(strength = 0.25, seconds = 0.3) {
    this.shakeAmp = Math.max(0, strength);
    this.shakeTime = Math.max(0, seconds);
    this.shakeTotal = this.shakeTime;
  }

  advanceShake(dt) {
    if (this.shakeTime <= 0) return null;
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    const falloff = this.shakeTotal > 0 ? this.shakeTime / this.shakeTotal : 0;
    const amp = this.shakeAmp * falloff * falloff;
    if (amp <= 0) return null;
    this.shakeOffset.set(
      (Math.random() * 2 - 1) * amp,
      (Math.random() * 2 - 1) * amp * 0.4,
      (Math.random() * 2 - 1) * amp,
    );
    return this.shakeOffset;
  }

  snapTo(x, z, y = 0) {
    this.target.set(x, Number.isFinite(y) ? y : 0, z);
    if (this.camera) this.camera.setTarget(this.target, false, false, true);
  }

  onResize() {
    if (!this.camera) return;
    this.applyOrtho();
  }

  viewCenter() {
    return this.target;
  }
}
