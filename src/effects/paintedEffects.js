// Malované obrázky kouzel — společný zářivý materiál s průhledností a obrázek položený na zem podle terénu:
// `picture` je cesta k obrázku, nebo funkce, která ho nakreslí. createGroundSheet se dá zvětšovat a otáčet (kouzelný kruh), createGroundPaint je skvrna (ožehnutí, jinovatka), která po čase zmizí.
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';

const GRID = 8;
const LIFT = 0.02;
const GROUND_PULL = -2;
const GROW_SECONDS = 0.12;

const materialsByScene = new WeakMap();

export function paintedMaterial(scene, name, picture, { ground = false, tint = Color3.White() } = {}) {
  if (!materialsByScene.has(scene)) materialsByScene.set(scene, new Map());
  const known = materialsByScene.get(scene);
  if (known.has(name)) return known.get(name);
  const material = new StandardMaterial(name, scene);
  material.diffuseTexture = typeof picture === 'function' ? picture(scene) : new Texture(picture, scene);
  material.diffuseTexture.hasAlpha = true;
  material.useAlphaFromDiffuseTexture = true;
  material.disableLighting = !ground;
  material.emissiveColor = ground ? Color3.Black() : tint;
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  known.set(name, material);
  return material;
}

export function createGroundSheet(scene, name, material, at, groundAt) {
  const mesh = new Mesh(name, scene);
  const positions = new Float32Array((GRID + 1) ** 2 * 3);
  const uvs = [];
  const indices = [];
  for (let row = 0; row <= GRID; row += 1) {
    for (let column = 0; column <= GRID; column += 1) {
      uvs.push(column / GRID, row / GRID);
      if (row === GRID || column === GRID) continue;
      const corner = row * (GRID + 1) + column;
      indices.push(corner, corner + 1, corner + GRID + 1, corner + 1, corner + GRID + 2, corner + GRID + 1);
    }
  }
  const shape = (size, turn) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (let index = 0; index < positions.length / 3; index += 1) {
      const u = uvs[index * 2] - 0.5;
      const v = uvs[index * 2 + 1] - 0.5;
      const x = (u * cos - v * sin) * size;
      const z = (u * sin + v * cos) * size;
      positions.set([x, groundAt(at.x + x, at.z + z) - at.y + LIFT, z], index * 3);
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
  };
  const data = new VertexData();
  Object.assign(data, { positions, uvs, indices, normals: Array.from(positions, (_, index) => (index % 3 === 1 ? 1 : 0)) });
  data.applyToMesh(mesh, true);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.position.set(at.x, at.y, at.z);
  material.zOffset = GROUND_PULL;
  mesh.material = material;
  mesh.isPickable = false;
  return { mesh, shape };
}

export function createGroundPaint(scene, name, picture, at, groundAt, { size, hold, fade, turn = Math.random() * Math.PI * 2 }) {
  const { mesh, shape } = createGroundSheet(scene, name, paintedMaterial(scene, name, picture, { ground: true }), at, groundAt);
  shape(size, turn);
  mesh.visibility = 0;
  let age = 0;
  return {
    update(seconds) {
      age += seconds;
      mesh.visibility = Math.min(1, age / GROW_SECONDS) * Math.max(0, Math.min(1, 1 - (age - hold) / fade));
    },
    done() {
      return age >= hold + fade;
    },
    dispose() {
      mesh.dispose(false, false);
    },
  };
}
