// Společný materiál prken (textura s řadou prken vedle sebe) pro lanový most a nábytek z prken.
// Každá scéna ho má jednou.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PLANKS_TEXTURE } from '../data/catalogs/assetPaths.js';

const materials = new WeakMap();

export function plankMaterial(scene) {
  const cached = materials.get(scene);
  if (cached) return cached;
  const material = new StandardMaterial('loosePlankMat', scene);
  const color = new Texture(PLANKS_TEXTURE, scene);
  color.wrapU = Texture.WRAP_ADDRESSMODE;
  color.wrapV = Texture.WRAP_ADDRESSMODE;
  color.anisotropicFilteringLevel = 4;
  material.diffuseTexture = color;
  material.specularColor = new Color3(0.03, 0.03, 0.03);
  materials.set(scene, material);
  return material;
}
