// Fotky modelů pro tlačítka editoru — model se na chvíli vyfotí stranou od hry a zůstane jen malý obrázek.
// Má vlastní jednoduché světlo, takže obrázek nezávisí na denní době ani počasí. Fotí se postupně, jeden za druhým.
import '@babylonjs/core/Engines/Extensions/engine.readTexture';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { getDecoration } from '../data/catalogs/decorations.js';
import { grassModelUrls } from '../data/catalogs/grass.js';
import { decorationTemplate } from '../utils/decoTemplate.js';
import { fishTemplate } from '../utils/fishTemplate.js';
import { animalSample } from '../utils/animalTemplate.js';
import { HANGING_MOSS_CUTOUT } from '../utils/treeFactory.js';
import { releaseFrame, resolveModel } from '../utils/assetLoader.js';
import { waterPlantSample } from '../systems/water/swampPlants.js';

const PHOTO_LAYER = 0x40000000;
const SHOT_SIZE = 256;
const PICTURE_SIZE = 112;
const MARGIN = 4;
const READY_TIMEOUT_MS = 6000;
const CAMERA_SIDE = new Vector3(0.75, 0.62, -1).normalize();
const BLEND_CUTOFF = 0.35;

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
#ifdef PHOTO_UV
attribute vec2 uv;
uniform mat4 photoUv;
#endif
#ifdef PHOTO_COLORS
attribute vec4 color;
#endif
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vColor;
void main(void) {
  vNormal = mat3(world) * normal;
  vUv = vec2(0.0);
  vColor = vec3(1.0);
#ifdef PHOTO_UV
  vUv = vec2(photoUv * vec4(uv, 1.0, 0.0));
#endif
#ifdef PHOTO_COLORS
  vColor = color.rgb;
#endif
  gl_Position = viewProjection * world * vec4(position, 1.0);
}
`;

const FRAGMENT = `
precision highp float;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vColor;
uniform vec3 photoTint;
uniform vec3 photoSide;
uniform float photoCutoff;
uniform float photoGamma;
uniform float photoLinear;
uniform vec3 leafTint;
uniform vec3 restTint;
uniform float leafSaturation;
uniform vec3 barkTint;
uniform float barkSaturation;
uniform float barkSkipsLeaves;
#ifdef PHOTO_UV
uniform sampler2D photoMap;
#endif
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);
float leafMask(vec3 c) {
  return clamp((c.g - max(c.r, c.b)) * 12.0, 0.0, 1.0);
}
void main(void) {
  vec4 baseColor = vec4(1.0);
#ifdef PHOTO_UV
  baseColor = texture2D(photoMap, vUv);
  if (baseColor.a < photoCutoff) discard;
#ifdef PHOTO_MOSS
${HANGING_MOSS_CUTOUT}
#endif
#endif
  vec3 c = baseColor.rgb;
  if (photoLinear > 0.5) {
    if (photoGamma > 0.5) c = pow(c, vec3(2.2));
    c = pow(max(c * vColor * photoTint, vec3(0.0)), vec3(1.0 / 2.2));
  } else {
    c *= vColor * photoTint;
  }
  vec3 bark = mix(vec3(dot(c, LUMA)), c, barkSaturation) * barkTint;
  c = mix(bark, c, barkSkipsLeaves * leafMask(c));
  c *= mix(restTint, leafTint, leafMask(c));
  c = mix(vec3(dot(c, LUMA)), c, leafSaturation);
  vec3 n = normalize(vNormal + vec3(0.0, 0.0001, 0.0));
  if (dot(n, photoSide) < 0.0) n = -n;
  float sun = max(dot(n, normalize(vec3(-0.35, 0.8, -0.5))), 0.0);
  c *= 0.62 + 0.28 * (n.y * 0.5 + 0.5) + 0.5 * sun;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

function visibleMeshes(root) {
  const all = root.getTotalVertices ? [root, ...root.getChildMeshes()] : root.getChildMeshes();
  return all.filter((mesh) => mesh.getTotalVertices && mesh.getTotalVertices() > 0 && mesh.isEnabled() && mesh.isVisible);
}

function pluginOf(material, name) {
  return material && material.pluginManager ? material.pluginManager.getPlugin(name) : null;
}

function cutoffOf(material, map) {
  if (material.transparencyMode === Constants.MATERIAL_ALPHATEST) return material.alphaCutOff;
  if (material.transparencyMode) return BLEND_CUTOFF;
  return map.hasAlpha ? material.alphaCutOff : 0;
}

export default class ModelPhotos {

  constructor(scene) {
    this.s = scene;
    this.photos = new Map();
    this.queue = Promise.resolve();
    this.target = null;
  }

  photo(kind, key) {
    const id = `${kind}:${key}`;
    if (!this.photos.has(id)) {
      const taken = this.queue.then(() => this.take(kind, key)).catch((err) => {
        console.warn(`[editor] Obrázek se nepodařilo vyfotit: ${id} — ${err?.message ?? err}`);
        return null;
      });
      this.photos.set(id, taken);
      this.queue = taken.then(releaseFrame);
    }
    return this.photos.get(id);
  }

  async model(kind, key) {
    if (kind === 'fish') return { template: await fishTemplate(this.s, key) };
    if (kind === 'animal') return { template: await animalSample(this.s, key), own: true };
    if (kind === 'water') return { template: waterPlantSample(this.s, key), own: true };
    if (kind === 'grass') return { template: await resolveModel(this.s, grassModelUrls().find((item) => item.species === key).url) };
    return { template: await decorationTemplate(this.s, getDecoration(key)) };
  }

  async take(kind, key) {
    const { template, own } = await this.model(kind, key);
    if (!template) return null;
    const holder = new TransformNode('editorPhoto', this.s);
    const copy = own ? template : template.clone('editorPhoto', null, false);
    copy.parent = holder;
    copy.setEnabled(true);
    const meshes = visibleMeshes(copy);
    const materials = [];
    const maps = [];
    try {
      for (const mesh of meshes) {
        const { material, map } = this.photoMaterial(mesh);
        mesh.material = material;
        mesh.layerMask = PHOTO_LAYER;
        mesh.isPickable = false;
        materials.push(material);
        if (map) maps.push(map);
      }
      if (!meshes.length) return null;
      const target = this.studio();
      this.aim(target.activeCamera, meshes);
      target.renderList = meshes;
      if (!(await this.ready(target, maps))) return null;
      for (const material of materials) material.setFloat('photoGamma', material.metadata.map && material.metadata.map.gammaSpace ? 1 : 0);
      target.render();
      return this.develop(await target.readPixels());
    } finally {
      if (this.target) this.target.renderList = [];
      holder.dispose(false, false);
      for (const material of materials) material.dispose();
    }
  }

  studio() {
    if (this.target) return this.target;
    const camera = new FreeCamera('editorPhotoCamera', Vector3.Zero(), this.s, false);
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    camera.layerMask = PHOTO_LAYER;
    const target = new RenderTargetTexture('editorPhoto', SHOT_SIZE, this.s, false, true, Constants.TEXTURETYPE_UNSIGNED_BYTE);
    target.activeCamera = camera;
    target.clearColor = new Color4(0, 0, 0, 0);
    this.target = target;
    return target;
  }

  aim(camera, meshes) {
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    for (const mesh of meshes) {
      mesh.computeWorldMatrix(true);
      const box = mesh.getBoundingInfo().boundingBox;
      min.minimizeInPlace(box.minimumWorld);
      max.maximizeInPlace(box.maximumWorld);
    }
    const center = min.add(max).scale(0.5);
    const radius = Math.max(0.01, max.subtract(min).length() / 2);
    camera.position.copyFrom(center.add(CAMERA_SIDE.scale(radius * 3)));
    camera.setTarget(center);
    camera.orthoLeft = -radius;
    camera.orthoRight = radius;
    camera.orthoBottom = -radius;
    camera.orthoTop = radius;
    camera.minZ = radius;
    camera.maxZ = radius * 5;
  }

  photoMaterial(mesh) {
    const own = mesh.material;
    const source = own && own.subMaterials ? own.subMaterials[0] : own;
    const linear = Boolean(source && source.getClassName() === 'PBRMaterial');
    const map = source ? (linear ? source.albedoTexture : source.diffuseTexture) || null : null;
    const textured = Boolean(map && mesh.isVerticesDataPresent('uv'));
    const colored = mesh.useVertexColors && mesh.isVerticesDataPresent('color');
    if (!Effect.ShadersStore.editorPhotoVertexShader) {
      Effect.ShadersStore.editorPhotoVertexShader = VERTEX;
      Effect.ShadersStore.editorPhotoFragmentShader = FRAGMENT;
    }
    const material = new ShaderMaterial('editorPhoto', this.s, { vertex: 'editorPhoto', fragment: 'editorPhoto' }, {
      attributes: ['position', 'normal', ...(textured ? ['uv'] : []), ...(colored ? ['color'] : [])],
      uniforms: [
        'world', 'viewProjection', 'photoUv', 'photoTint', 'photoSide', 'photoCutoff', 'photoGamma', 'photoLinear',
        'leafTint', 'restTint', 'leafSaturation', 'barkTint', 'barkSaturation', 'barkSkipsLeaves',
      ],
      samplers: textured ? ['photoMap'] : [],
      defines: [...(textured ? ['#define PHOTO_UV'] : []), ...(colored ? ['#define PHOTO_COLORS'] : []), ...(pluginOf(source, 'HangingMoss') ? ['#define PHOTO_MOSS'] : [])],
      needAlphaBlending: false,
    });
    material.backFaceCulling = false;
    material.metadata = { map: textured ? map : null };
    if (textured) {
      material.setTexture('photoMap', map);
      material.setMatrix('photoUv', map.getTextureMatrix() || Matrix.Identity());
    }
    const flora = pluginOf(source, 'FloraColor');
    const bark = pluginOf(source, 'BarkColor');
    const vector = (values, gain = 1) => new Vector3(values[0] * gain, values[1] * gain, values[2] * gain);
    material.setColor3('photoTint', (source && (linear ? source.albedoColor : source.diffuseColor)) || Color3.White());
    material.setVector3('photoSide', CAMERA_SIDE);
    material.setFloat('photoCutoff', textured ? cutoffOf(source, map) : 0);
    material.setFloat('photoGamma', 0);
    material.setFloat('photoLinear', linear ? 1 : 0);
    material.setVector3('leafTint', vector(flora ? flora.leafTint : [1, 1, 1]));
    material.setVector3('restTint', vector(flora ? flora.barkTint : [1, 1, 1]));
    material.setFloat('leafSaturation', flora ? flora.saturation : 1);
    material.setVector3('barkTint', bark ? vector(bark.tint, bark.gain) : Vector3.One());
    material.setFloat('barkSaturation', bark ? bark.saturation : 1);
    material.setFloat('barkSkipsLeaves', bark && bark.skipLeaves ? 1 : 0);
    return { material, map: textured ? map : null };
  }

  async ready(target, maps) {
    const until = performance.now() + READY_TIMEOUT_MS;
    let loaded = !maps.length;
    if (maps.length) BaseTexture.WhenAllReady(maps, () => { loaded = true; });
    while (!loaded || !target.isReadyForRendering()) {
      if (performance.now() > until) return false;
      await releaseFrame();
    }
    return true;
  }

  develop(pixels) {
    const shot = document.createElement('canvas');
    shot.width = SHOT_SIZE;
    shot.height = SHOT_SIZE;
    const image = new ImageData(SHOT_SIZE, SHOT_SIZE);
    let left = SHOT_SIZE;
    let right = -1;
    let top = SHOT_SIZE;
    let bottom = -1;
    for (let y = 0; y < SHOT_SIZE; y += 1) {
      const from = (SHOT_SIZE - 1 - y) * SHOT_SIZE * 4;
      image.data.set(pixels.subarray(from, from + SHOT_SIZE * 4), y * SHOT_SIZE * 4);
      for (let x = 0; x < SHOT_SIZE; x += 1) {
        if (!pixels[from + x * 4 + 3]) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    if (right < left) return null;
    shot.getContext('2d').putImageData(image, 0, 0);
    const width = right - left + 1;
    const height = bottom - top + 1;
    const scale = (PICTURE_SIZE - MARGIN * 2) / Math.max(width, height);
    const picture = document.createElement('canvas');
    picture.width = PICTURE_SIZE;
    picture.height = PICTURE_SIZE;
    const pen = picture.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(shot, left, top, width, height, (PICTURE_SIZE - width * scale) / 2, (PICTURE_SIZE - height * scale) / 2, width * scale, height * scale);
    return picture.toDataURL('image/webp', 0.9);
  }
}
