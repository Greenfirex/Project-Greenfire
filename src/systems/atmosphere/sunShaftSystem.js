// Paprsky slunce mezi korunami — měkké pruhy světla, které padají šikmo po směru slunce.
// Každý pruh se točí kolem své osy čelem ke kameře, takže z žádné strany nevypadá jako placka;
// při pohledu podél paprsku zmizí. Místa paprsků dodá scéna, jas podle šera a denní doby.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

const SHAFT_LENGTH = 8;
const TOP_WIDEN = 1.3;
const SHAFT_COLOR = new Color3(1.0, 0.93, 0.7);
const SHAFT_BRIGHTNESS = 0.25;
const ALONG_HIDE = [0.25, 0.55];
const TEXTURE_SIZE = [32, 64];

function smooth(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export default class SunShaftSystem {

  constructor(scene) {
    this.s = scene;
    this.mesh = null;
    this.material = null;
    this.spots = [];
    this.built = false;
    this.positions = null;
    this.colors = null;
    this.up = new Vector3(0, 1, 0);
    this.toEye = new Vector3();
    this.side = new Vector3();
  }

  setSpots(spots) {
    this.spots = spots || [];
    this.built = false;
  }

  prepare() {
    if (this.mesh) return;
    this.build(1);
    this.built = false;
    this.mesh.setEnabled(false);
  }

  update(strength, sunDirection, eye) {
    const on = strength > 0.001 && this.spots.length > 0 && eye && sunDirection && sunDirection.y < -0.05;
    if (!on) {
      if (this.mesh) this.mesh.setEnabled(false);
      return;
    }
    if (!this.built) this.build();
    this.up.copyFrom(sunDirection).scaleInPlace(-1).normalize();
    this.face(eye);
    this.mesh.setEnabled(true);
    this.material.alpha = strength * SHAFT_BRIGHTNESS;
  }

  build(count = this.spots.length) {
    this.ensureMesh();
    const uvs = [];
    const indices = [];
    for (let index = 0; index < count; index += 1) {
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      const a = index * 4;
      indices.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    this.positions = new Float32Array(count * 12);
    this.colors = new Float32Array(count * 16);
    Object.assign(new VertexData(), { positions: this.positions, uvs, colors: this.colors, indices }).applyToMesh(this.mesh, true);
    this.built = true;
  }

  face(eye) {
    const { positions, colors, up, toEye, side } = this;
    this.spots.forEach((spot, index) => {
      const midX = spot.x + up.x * SHAFT_LENGTH * 0.5;
      const midY = spot.y + up.y * SHAFT_LENGTH * 0.5;
      const midZ = spot.z + up.z * SHAFT_LENGTH * 0.5;
      toEye.set(eye.x - midX, eye.y - midY, eye.z - midZ).normalize();
      Vector3.CrossToRef(up, toEye, side);
      const across = side.length();
      if (across > 0.0001) side.scaleInPlace(1 / across);
      const low = spot.width / 2;
      const high = low * TOP_WIDEN;
      const topX = spot.x + up.x * SHAFT_LENGTH;
      const topY = spot.y + up.y * SHAFT_LENGTH;
      const topZ = spot.z + up.z * SHAFT_LENGTH;
      const corners = [
        [spot.x - side.x * low, spot.y - side.y * low, spot.z - side.z * low],
        [spot.x + side.x * low, spot.y + side.y * low, spot.z + side.z * low],
        [topX + side.x * high, topY + side.y * high, topZ + side.z * high],
        [topX - side.x * high, topY - side.y * high, topZ - side.z * high],
      ];
      const light = spot.light * smooth(ALONG_HIDE[0], ALONG_HIDE[1], across);
      corners.forEach((corner, k) => {
        positions.set(corner, index * 12 + k * 3);
        colors.set([light, light, light, 1], index * 16 + k * 4);
      });
    });
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, positions, false, false);
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, colors, false, false);
    this.mesh.refreshBoundingInfo();
  }

  ensureMesh() {
    if (this.mesh) return;
    const material = new StandardMaterial('sunShaftMat', this.s);
    material.disableLighting = true;
    material.diffuseColor = new Color3(0, 0, 0);
    material.emissiveColor = SHAFT_COLOR;
    material.specularColor = new Color3(0, 0, 0);
    material.diffuseTexture = this.gradientTexture();
    material.diffuseTexture.hasAlpha = true;
    material.useAlphaFromDiffuseTexture = true;
    material.alphaMode = Constants.ALPHA_ADD;
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    this.material = material;
    const mesh = new Mesh('sunShafts', this.s);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    mesh.useVertexColors = true;
    mesh.alwaysSelectAsActiveMesh = true;
    this.mesh = mesh;
  }

  gradientTexture() {
    const [width, height] = TEXTURE_SIZE;
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      const v = (y + 0.5) / height;
      const along = smooth(0, 0.3, v) * (1 - smooth(0.4, 1, v));
      for (let x = 0; x < width; x += 1) {
        const u = (x + 0.5) / width;
        const index = (y * width + x) * 4;
        data[index] = 255;
        data[index + 1] = 255;
        data[index + 2] = 255;
        data[index + 3] = Math.round(255 * along * Math.pow(Math.sin(Math.PI * u), 2));
      }
    }
    const texture = new RawTexture(data, width, height, Constants.TEXTUREFORMAT_RGBA, this.s, false, false, Texture.BILINEAR_SAMPLINGMODE);
    texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    return texture;
  }
}
