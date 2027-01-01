// Déšť — tenké pruhy kapek, které padají jen v okolí kamery a s větrem trochu šikmo.
// Kapka končí tam, kde narazí: na zemi, střeše nebo skále. Výšky zjistí malá mapa kreslená shora,
// do které patří jen to, co scéna dodá (coversOf: terén, stavby, voda; floorOf: výška tam, kde nic není).
// Sílu deště a jas dodá scéna. Ve stavbě s postavou se nekreslí kapky, které by na obrazovce zakryly její vnitřek
// (střecha je schovaná a kamera kouká šikmo, takže vadí i kapky před stavbou).
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Vector4, Matrix } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import { setPassMaterial } from '../../utils/passMaterial.js';

const DROPS = 9000;
const SPAN = 60;
const FALL_HEIGHT = 14;
const FALL_SPEED = 11;
const STREAK = 0.55;
const WIDTH = 0.025;
const SLANT = 0.06;
const WIND_DIRECTION = [0.8, 0.6];
const OPACITY = 0.32;
const COVER_SIZE = 256;
const COVER_MOVE = 6;
const COVER_HALF = SPAN / 2 + COVER_MOVE;
const COVER_REFRESH_SECONDS = 4;
const HEIGHT_MIN = -40;
const HEIGHT_RANGE = 120;
const CAMERA_LIFT = 200;

const COVER_VERTEX = `
precision highp float;
attribute vec3 position;
#include<instancesDeclaration>
uniform mat4 viewProjection;
varying float vHeight;
void main(void) {
#include<instancesVertex>
  vec4 worldPos = finalWorld * vec4(position, 1.0);
  vHeight = worldPos.y;
  gl_Position = viewProjection * worldPos;
}
`;

const COVER_FRAGMENT = `
precision highp float;
varying float vHeight;
void main(void) {
  float h = clamp((vHeight - ${HEIGHT_MIN.toFixed(1)}) / ${HEIGHT_RANGE.toFixed(1)}, 0.0, 1.0) * 255.0;
  gl_FragColor = vec4(floor(h) / 255.0, fract(h), 0.0, 1.0);
}
`;

const RAIN_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec4 drop;
uniform mat4 viewProjection;
uniform mat4 coverViewProjection;
uniform sampler2D coverSampler;
uniform vec3 center;
uniform vec3 eyeRight;
uniform vec2 slant;
uniform float time;
uniform float amount;
uniform float floorHeight;
uniform mat4 shelterInverse;
uniform vec4 shelterRect;
uniform float shelterHeight;
uniform float shelterOn;
uniform vec3 viewDir;
varying float vAlong;

float inRect(vec2 p) {
  return step(shelterRect.x, p.x) * step(p.x, shelterRect.y) * step(shelterRect.z, p.y) * step(p.y, shelterRect.w);
}
varying float vSide;

void main(void) {
  float start = center.x - ${(SPAN / 2).toFixed(1)};
  float startZ = center.z - ${(SPAN / 2).toFixed(1)};
  float x = start + mod(drop.x * ${SPAN.toFixed(1)} - start, ${SPAN.toFixed(1)});
  float z = startZ + mod(drop.y * ${SPAN.toFixed(1)} - startZ, ${SPAN.toFixed(1)});
  vec4 coverClip = coverViewProjection * vec4(x, 0.0, z, 1.0);
  vec2 coverUv = coverClip.xy * 0.5 + 0.5;
  vec4 cover = texture2D(coverSampler, coverUv);
  bool inside = all(greaterThan(coverUv, vec2(0.0))) && all(lessThan(coverUv, vec2(1.0)));
  float ground = inside && cover.a > 0.5
    ? ${HEIGHT_MIN.toFixed(1)} + (cover.r * 255.0 + cover.g) / 255.0 * ${HEIGHT_RANGE.toFixed(1)}
    : floorHeight;
  float fall = fract(time * ${FALL_SPEED.toFixed(1)} / ${FALL_HEIGHT.toFixed(1)} * (0.85 + 0.3 * drop.w) + drop.z);
  float above = (1.0 - fall) * ${FALL_HEIGHT.toFixed(1)};
  float tail = min(${STREAK.toFixed(2)}, above);
  float shown = step(drop.w, amount);
  vec3 head = (shelterInverse * vec4(x - slant.x * above, ground + above, z - slant.y * above, 1.0)).xyz;
  vec3 look = (shelterInverse * vec4(viewDir, 0.0)).xyz;
  float sight = look.y < -0.01 ? 1.0 : 0.0;
  vec2 onFloor = head.xz + look.xz * (head.y / -min(look.y, -0.01));
  vec2 onWalls = head.xz + look.xz * ((head.y - shelterHeight) / -min(look.y, -0.01));
  shown *= 1.0 - shelterOn * sight * max(inRect(onFloor), inRect(onWalls));
  float lift = above + position.y * tail;
  vec3 worldPos = vec3(x - slant.x * above, ground + lift, z - slant.y * above);
  worldPos.xz -= slant * position.y * tail;
  worldPos += eyeRight * position.x * ${WIDTH.toFixed(3)} * shown;
  worldPos.y -= (1.0 - shown) * 1000.0;
  vAlong = position.y;
  vSide = position.x;
  gl_Position = viewProjection * vec4(worldPos, 1.0);
}
`;

const RAIN_FRAGMENT = `
precision highp float;
uniform vec3 rainColor;
uniform float opacity;
varying float vAlong;
varying float vSide;
void main(void) {
  float alpha = opacity * (1.0 - 0.8 * vAlong) * (1.0 - abs(vSide));
  gl_FragColor = vec4(rainColor, alpha);
}
`;

function registerShaders() {
  if (Effect.ShadersStore.rainCoverVertexShader) return;
  Effect.ShadersStore.rainCoverVertexShader = COVER_VERTEX;
  Effect.ShadersStore.rainCoverFragmentShader = COVER_FRAGMENT;
  Effect.ShadersStore.rainDropVertexShader = RAIN_VERTEX;
  Effect.ShadersStore.rainDropFragmentShader = RAIN_FRAGMENT;
}

export default class RainSystem {

  constructor(scene) {
    this.s = scene;
    this.mesh = null;
    this.material = null;
    this.cover = null;
    this.coverMaterial = null;
    this.coverCamera = null;
    this.coverAt = null;
    this.coverClock = 0;
    this.coversOf = null;
    this.floorOf = null;
    this.clock = 0;
    this.floorHeight = 0;
    this.wind = 1;
    this.right = new Vector3();
    this.shelter = null;
    this.shelterRect = new Vector4(0, 0, 0, 0);
    this.viewDir = new Vector3(0, -1, 0);
  }

  setShelter(shelter) {
    this.shelter = shelter && shelter.inverse && shelter.rect ? shelter : null;
  }

  update(dt, amount, center, camera, color) {
    const on = amount > 0.001 && center && camera;
    if (!on) {
      if (this.mesh) this.mesh.setEnabled(false);
      return;
    }
    if (!this.mesh) this.build();
    this.clock = (this.clock + Math.max(0, dt)) % 1000;
    this.refreshCover(dt, center);
    const view = camera.getViewMatrix();
    this.right.set(view.m[0], view.m[4], view.m[8]).normalize();
    this.material.setFloat('time', this.clock);
    this.material.setFloat('amount', Math.min(1, amount));
    this.material.setVector3('center', center);
    this.material.setVector3('eyeRight', this.right);
    this.material.setFloat('floorHeight', this.floorHeight);
    this.material.setVector2('slant', { x: WIND_DIRECTION[0] * SLANT * this.wind, y: WIND_DIRECTION[1] * SLANT * this.wind });
    this.material.setColor3('rainColor', color);
    this.material.setMatrix('coverViewProjection', this.coverCamera.getTransformationMatrix());
    const shelter = this.shelter;
    if (shelter) this.shelterRect.set(shelter.rect[0], shelter.rect[1], shelter.rect[2], shelter.rect[3]);
    this.material.setMatrix('shelterInverse', shelter ? shelter.inverse : Matrix.IdentityReadOnly);
    this.material.setVector4('shelterRect', this.shelterRect);
    this.material.setFloat('shelterOn', shelter ? 1 : 0);
    this.material.setFloat('shelterHeight', shelter ? shelter.height : 0);
    camera.getDirectionToRef(Vector3.Forward(), this.viewDir);
    this.material.setVector3('viewDir', this.viewDir);
    this.mesh.setEnabled(true);
  }

  setWind(scale) {
    this.wind = Math.max(0, Number(scale) || 0);
  }

  refreshCover(dt, center) {
    this.coverClock += Math.max(0, dt);
    const moved = !this.coverAt || Math.hypot(center.x - this.coverAt.x, center.z - this.coverAt.z) > COVER_MOVE;
    if (!moved && this.coverClock < COVER_REFRESH_SECONDS) return;
    this.coverClock = 0;
    this.coverAt = { x: center.x, z: center.z };
    const covers = (this.coversOf ? this.coversOf() : []).filter((mesh) => this.overCover(mesh, center));
    const floor = this.floorOf ? this.floorOf() : null;
    this.floorHeight = Number.isFinite(floor) ? floor : 0;
    this.coverCamera.position.set(center.x, CAMERA_LIFT, center.z);
    this.coverCamera.computeWorldMatrix(true);
    this.cover.renderList = covers;
    for (const mesh of covers) setPassMaterial(this.cover, mesh, this.coverMaterial);
    this.cover.resetRefreshCounter();
  }

  overCover(mesh, center) {
    if (!mesh || mesh.isDisposed() || !mesh.isEnabled()) return false;
    const box = mesh.getBoundingInfo().boundingBox;
    return box.minimumWorld.x < center.x + COVER_HALF && box.maximumWorld.x > center.x - COVER_HALF
      && box.minimumWorld.z < center.z + COVER_HALF && box.maximumWorld.z > center.z - COVER_HALF;
  }

  build() {
    registerShaders();
    const camera = new FreeCamera('rainCoverCamera', new Vector3(0, CAMERA_LIFT, 0), this.s, false);
    camera.rotation.set(Math.PI / 2, 0, 0);
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    camera.orthoLeft = -COVER_HALF;
    camera.orthoRight = COVER_HALF;
    camera.orthoTop = COVER_HALF;
    camera.orthoBottom = -COVER_HALF;
    camera.minZ = 1;
    camera.maxZ = CAMERA_LIFT - HEIGHT_MIN;
    this.coverCamera = camera;

    const cover = new RenderTargetTexture('rainCover', COVER_SIZE, this.s, false, true, Constants.TEXTURETYPE_UNSIGNED_BYTE);
    cover.activeCamera = camera;
    cover.clearColor = new Color4(0, 0, 0, 0);
    cover.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    cover.updateSamplingMode(Constants.TEXTURE_NEAREST_SAMPLINGMODE);
    this.s.customRenderTargets.push(cover);
    this.cover = cover;

    const coverMaterial = new ShaderMaterial('rainCoverMat', this.s, { vertex: 'rainCover', fragment: 'rainCover' }, {
      attributes: ['position'],
      uniforms: ['world', 'viewProjection'],
    });
    coverMaterial.backFaceCulling = false;
    this.coverMaterial = coverMaterial;

    const positions = new Float32Array(DROPS * 4 * 3);
    const drops = new Float32Array(DROPS * 4 * 4);
    const indices = new Uint32Array(DROPS * 6);
    const corners = [[-1, 0], [1, 0], [1, 1], [-1, 1]];
    for (let i = 0; i < DROPS; i += 1) {
      const seed = [Math.random(), Math.random(), Math.random(), Math.random()];
      for (let c = 0; c < 4; c += 1) {
        const v = i * 4 + c;
        positions[v * 3] = corners[c][0];
        positions[v * 3 + 1] = corners[c][1];
        drops.set(seed, v * 4);
      }
      indices.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    }
    const mesh = new Mesh('rain', this.s);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.applyToMesh(mesh, false);
    mesh.setVerticesData('drop', drops, false, 4);
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.isPickable = false;
    mesh.doNotSyncBoundingInfo = true;
    mesh.metadata = { skipShadow: true, noReflection: true };

    const material = new ShaderMaterial('rainMat', this.s, { vertex: 'rainDrop', fragment: 'rainDrop' }, {
      attributes: ['position', 'drop'],
      uniforms: ['viewProjection', 'coverViewProjection', 'center', 'eyeRight', 'slant', 'time', 'amount', 'floorHeight', 'rainColor', 'opacity', 'shelterInverse', 'shelterRect', 'shelterHeight', 'shelterOn', 'viewDir'],
      samplers: ['coverSampler'],
      needAlphaBlending: true,
    });
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    material.alphaMode = Constants.ALPHA_COMBINE;
    material.setTexture('coverSampler', cover);
    material.setFloat('opacity', OPACITY);
    mesh.material = material;
    this.mesh = mesh;
    this.material = material;
  }
}
