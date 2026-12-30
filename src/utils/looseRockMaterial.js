// Volné kameny a balvany — tvar a jemný reliéf mají z modelu, barvu a texturu ale berou z útesu,
// aby všechen kámen na ostrově vypadal jako jedna skála.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import CliffStonePlugin from '../systems/terrain/cliffStonePlugin.js';
import { WALL_TILE } from '../systems/terrain/terrainSettings.js';
import { CLIFF_TEXTURE, CLIFF_STRATA_TEXTURE } from '../data/catalogs/assetPaths.js';

const SHADE = 0.8;
const materials = new WeakMap();

function repeating(scene, url) {
  const texture = new Texture(url, scene);
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}

function looseRockMaterial(source) {
  if (materials.has(source)) return materials.get(source);
  const scene = source.getScene();
  const material = new StandardMaterial(`looseRockMat_${source.name}`, scene);
  material.diffuseTexture = repeating(scene, CLIFF_TEXTURE);
  material.diffuseColor = new Color3(1.02, 1.01, 0.98);
  material.specularColor = new Color3(0.05, 0.05, 0.05);
  material.bumpTexture = source.bumpTexture;
  material.invertNormalMapX = source.invertNormalMapX;
  material.invertNormalMapY = source.invertNormalMapY;
  material.sideOrientation = source.sideOrientation;
  material.backFaceCulling = source.backFaceCulling;
  new CliffStonePlugin(material, { tile: WALL_TILE, shade: SHADE, strata: repeating(scene, CLIFF_STRATA_TEXTURE) });
  materials.set(source, material);
  materials.set(material, material);
  return material;
}

export function dressAsCliff(template) {
  for (const mesh of template.getChildMeshes()) {
    if (mesh.material) mesh.material = looseRockMaterial(mesh.material);
  }
}
