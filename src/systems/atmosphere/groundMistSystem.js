// Opar u země — nízké chuchvalce mlhy, které se pomalu převalují a dýchají.
// Místa dodá scéna; chuchvalec je vodorovná ploška nasvícená jako okolí, takže v noci nesvítí.
// Na kraji dosahu kolem postavy se ztrácí, aby nové chuchvalce nevyskakovaly.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { cellNoise } from '../../utils/decoPlacement.js';

const MIST_COLOR = new Color3(0.82, 0.88, 0.8);
const MIST_OPACITY = 0.55;
const DRIFT = 0.9;
const DRIFT_SPEED = 0.05;
const TURN_SPEED = 0.015;
const BREATH_SPEED = 0.12;
const TEXTURE_SIZE = 128;
const NOISE_CELLS = 6;

function smooth(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function valueNoise(x, y, period, salt) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(0, 1, x - x0);
  const fy = smooth(0, 1, y - y0);
  const at = (ix, iy) => cellNoise(((ix % period) + period) % period, ((iy % period) + period) % period, salt);
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
  const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
  return top + (bottom - top) * fy;
}

export default class GroundMistSystem {

  constructor(scene) {
    this.s = scene;
    this.mesh = null;
    this.material = null;
    this.patches = [];
    this.built = false;
    this.clock = 0;
    this.reach = 1;
    this.positions = null;
    this.colors = null;
  }

  setPatches(patches, reach) {
    this.patches = patches || [];
    this.reach = reach || 1;
    this.built = false;
  }

  prepare() {
    if (this.mesh) return;
    this.build(1);
    this.built = false;
    this.mesh.setEnabled(false);
  }

  update(dt, strength, center) {
    const on = strength > 0.001 && this.patches.length > 0 && center;
    if (!on) {
      if (this.mesh) this.mesh.setEnabled(false);
      return;
    }
    this.clock += Math.max(0, dt);
    if (!this.built) this.build();
    this.place(center);
    this.mesh.setEnabled(true);
    this.material.alpha = strength * MIST_OPACITY;
  }

  build(count = this.patches.length) {
    this.ensureMesh();
    const uvs = [];
    const normals = [];
    const indices = [];
    for (let index = 0; index < count; index += 1) {
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      const a = index * 4;
      indices.push(a, a + 2, a + 1, a, a + 3, a + 2);
    }
    this.positions = new Float32Array(count * 12);
    this.colors = new Float32Array(count * 16);
    Object.assign(new VertexData(), { positions: this.positions, normals, uvs, colors: this.colors, indices }).applyToMesh(this.mesh, true);
    this.built = true;
  }

  place(center) {
    const { positions, colors, clock } = this;
    this.patches.forEach((patch, index) => {
      const x = patch.x + Math.sin(clock * DRIFT_SPEED + patch.phase) * DRIFT;
      const z = patch.z + Math.cos(clock * DRIFT_SPEED * 0.8 + patch.phase * 1.7) * DRIFT;
      const turn = patch.phase + clock * TURN_SPEED * (patch.phase > Math.PI ? 1 : -1);
      const half = patch.size / 2;
      const ax = Math.cos(turn) * half;
      const az = Math.sin(turn) * half;
      const corners = [[-ax + az, -az - ax], [ax + az, az - ax], [ax - az, az + ax], [-ax - az, -az + ax]];
      const distance = Math.hypot(patch.x - center.x, patch.z - center.z);
      const edge = 1 - smooth(this.reach * 0.65, this.reach, distance);
      const breath = 0.65 + 0.35 * Math.sin(clock * BREATH_SPEED + patch.phase * 2.3);
      const alpha = patch.density * edge * breath;
      corners.forEach(([dx, dz], k) => {
        positions.set([x + dx, patch.y, z + dz], index * 12 + k * 3);
        colors.set([1, 1, 1, alpha], index * 16 + k * 4);
      });
    });
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, positions, false, false);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, colors, false, false);
    this.mesh.refreshBoundingInfo();
  }

  ensureMesh() {
    if (this.mesh) return;
    const material = new StandardMaterial('groundMistMat', this.s);
    material.diffuseColor = MIST_COLOR;
    material.specularColor = new Color3(0, 0, 0);
    material.emissiveColor = new Color3(0, 0, 0);
    material.diffuseTexture = this.mistTexture();
    material.diffuseTexture.hasAlpha = true;
    material.useAlphaFromDiffuseTexture = true;
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    this.material = material;
    const mesh = new Mesh('groundMist', this.s);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.useVertexColors = true;
    mesh.hasVertexAlpha = true;
    mesh.alwaysSelectAsActiveMesh = true;
    this.mesh = mesh;
  }

  mistTexture() {
    const size = TEXTURE_SIZE;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const u = (x + 0.5) / size;
        const v = (y + 0.5) / size;
        const round = 1 - smooth(0.15, 0.5, Math.hypot(u - 0.5, v - 0.5));
        let cloud = 0;
        let weight = 0;
        for (let octave = 0; octave < 3; octave += 1) {
          const scale = NOISE_CELLS * 2 ** octave;
          const amount = 0.5 ** octave;
          cloud += valueNoise(u * scale, v * scale, scale, 31 + octave) * amount;
          weight += amount;
        }
        const index = (y * size + x) * 4;
        data[index] = 255;
        data[index + 1] = 255;
        data[index + 2] = 255;
        data[index + 3] = Math.round(255 * round * smooth(0.3, 0.75, cloud / weight));
      }
    }
    const texture = new RawTexture(data, size, size, Constants.TEXTUREFORMAT_RGBA, this.s, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    return texture;
  }
}
