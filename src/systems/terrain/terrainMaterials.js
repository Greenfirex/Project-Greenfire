// Část terénu: materiály — textury povrchů, skal a hlíny, prolínání, reliéf, kaustika a mokrý okraj.
// Patří k TerrainSystem (sdílí jeho this); jen ho dělí, aby hlavní soubor zůstal přehledný.
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Constants } from '@babylonjs/core/Engines/constants';
import { getDecoration, surfaceEntries, DEFAULT_FLOOR } from '../../data/catalogs/decorations.js';
import { ASSET_DIRS, CLIFF_TEXTURE, CLIFF_STRATA_TEXTURE, CLIFF_NORMAL } from '../../data/catalogs/assetPaths.js';
import TerrainBlendPlugin from './terrainBlendPlugin.js';
import { DeepCavePlugin } from './deepCave.js';
import TerrainReliefPlugin from './terrainReliefPlugin.js';
import TerrainCausticPlugin from './terrainCausticPlugin.js';
import TerrainWetPlugin from './terrainWetPlugin.js';
import CliffSurfacePlugin from './cliffSurfacePlugin.js';
import CliffStonePlugin, { CoastalRockPlugin } from './cliffStonePlugin.js';
import CliffMossPlugin from './cliffMossPlugin.js';
import CliffShorePlugin from './cliffShorePlugin.js';
import { SURFACE_VERTEX_TINT, WALL_TILE, color3 } from './terrainSettings.js';

const CLIFF_MOSS_TEXTURE = `${ASSET_DIRS.textures}Rock063_1K-JPG_Color.jpg`;
const CLAY_CLIFF_TEXTURE = `${ASSET_DIRS.textures}Ground071_1K-JPG_Color.jpg`;
const CLAY_CLIFF_NORMAL = `${ASSET_DIRS.textures}Ground071_1K-JPG_NormalGL.jpg`;
const DRESS_MOSS_TEXTURE = `${ASSET_DIRS.textures}Grass001_1K-JPG_Color.jpg`;
const RELIEF_SIZE = 1024;
const DEFAULT_SURFACE_SHINE = 0.02;
const DEFAULT_SURFACE_WET = 0.4;
const DRESS_STONE_SHADE = 0.8;
const WET_STONE_SHADE = 0.55;
const WET_STONE_SHINE = 0.45;
const WET_STONE_GLOSS = 48;
const FRAME_STONE_SHADE = 0.85;

export default {
  cliffMaterialFor(style) {
    if (!this.cliffMaterials) this.cliffMaterials = {};
    const key = style === 'dirt' ? 'dirt' : 'stone';
    if (!this.cliffMaterials[key]) {
      this.cliffMaterials[key] = key === 'dirt' ? this.dirtCliffMaterial() : this.stoneCliffMaterial();
    }
    return this.cliffMaterials[key];
  },

  coastalRockMaterial(name, deep = false) {
    if (!this.cliffMaterials) this.cliffMaterials = {};
    const id = deep ? `deep_${name}` : name;
    if (this.cliffMaterials[id]) return this.cliffMaterials[id];
    if (!this.coastalTextures) {
      const load = map => this.cliffBlendTexture(`${ASSET_DIRS.textures}rock_face_03_${map}_1k.jpg`);
      this.coastalTextures = {
        color: load('diff'), normal: load('nor_gl'), surface: load('arm'),
        dark: this.cliffMaterialFor('stone').diffuseTexture,
      };
      this.coastalTextures.normal.gammaSpace = false;
      this.coastalTextures.surface.gammaSpace = false;
    }
    const material = new StandardMaterial(name, this.s);
    material.diffuseTexture = this.coastalTextures.color;
    material.backFaceCulling = false;
    material.twoSidedLighting = !name.startsWith('terrainCaveDressMat_') && name !== 'terrainCaveDebrisMat';
    material.specularPower = 36;
    if (name === 'terrainCaveCutMat') material.emissiveColor = new Color3(0.085, 0.076, 0.068);
    new CoastalRockPlugin(material, this.coastalTextures, WALL_TILE, this.cavePools, this.coastalEntrance);
    if (deep) new DeepCavePlugin(material, this.crystals, this.lava);
    this.cliffMaterials[id] = material;
    return material;
  },

  caveDressMaterial(style, source = null) {
    if (style === 'deep') return this.coastalRockMaterial('terrainCaveDressMat_deep', true);
    if (style === 'coastalDebris') return this.coastalRockMaterial('terrainCaveDebrisMat');
    if (style === 'coastal') return this.coastalRockMaterial('terrainCaveDressMat_coastal');
    if (!this.cliffMaterials) this.cliffMaterials = {};
    const key = `caveDress_${style}${source ? `_${source.name}` : ''}`;
    if (!this.cliffMaterials[key] && source) this.cliffMaterials[key] = this.dressStoneMaterial(`terrainCaveDressMat_${style}_${source.name}`, style, source);
    if (!this.cliffMaterials[key]) {
      const cliff = this.cliffMaterialFor(style);
      const material = new StandardMaterial(`terrainCaveDressMat_${style}`, this.s);
      material.diffuseTexture = cliff.diffuseTexture;
      material.bumpTexture = cliff.bumpTexture;
      material.diffuseColor = cliff.diffuseColor.clone();
      material.specularColor = cliff.specularColor.clone();
      material.backFaceCulling = false;
      this.cliffMaterials[key] = material;
    }
    return this.cliffMaterials[key];
  },

  caveFrameMaterial(style, source) {
    if (style === 'coastal') return this.coastalRockMaterial('caveFrameMat_coastal');
    if (!this.cliffMaterials) this.cliffMaterials = {};
    const key = `frame_${style}_${source.name}`;
    if (!this.cliffMaterials[key]) this.cliffMaterials[key] = this.dressStoneMaterial(`caveFrameMat_${style}_${source.name}`, style, source, { shade: FRAME_STONE_SHADE, relief: true });
    return this.cliffMaterials[key];
  },

  cliffDressMaterial(style, mossy = false, source = null, wet = false) {
    if (!this.cliffMaterials) this.cliffMaterials = {};
    const suffix = `${mossy ? '_moss' : ''}${wet ? '_wet' : ''}`;
    const key = `dress_${style}${suffix}${source ? `_${source.name}` : ''}`;
    if (!this.cliffMaterials[key] && source) {
      this.cliffMaterials[key] = this.dressStoneMaterial(`terrainCliffDressMat_${style}_${source.name}${suffix}`, style, source, {
        mossy, relief: source.name.startsWith('rockMat_'), tint: true, shade: wet ? DRESS_STONE_SHADE * WET_STONE_SHADE : DRESS_STONE_SHADE,
      });
    }
    if (!this.cliffMaterials[key]) {
      const cliff = this.cliffMaterialFor(style);
      const material = new StandardMaterial(`terrainCliffDressMat_${style}${suffix}`, this.s);
      material.diffuseTexture = cliff.diffuseTexture;
      material.bumpTexture = cliff.bumpTexture;
      material.diffuseColor = cliff.diffuseColor.scale(wet ? WET_STONE_SHADE : 1);
      material.specularColor = cliff.specularColor.clone();
      material.backFaceCulling = false;
      if (mossy) new CliffMossPlugin(material, this.cliffBlendTexture(DRESS_MOSS_TEXTURE));
      new CliffShorePlugin(material);
      this.cliffMaterials[key] = material;
    }
    if (wet) {
      this.cliffMaterials[key].specularColor = new Color3(WET_STONE_SHINE, WET_STONE_SHINE, WET_STONE_SHINE);
      this.cliffMaterials[key].specularPower = WET_STONE_GLOSS;
    }
    return this.cliffMaterials[key];
  },

  dressStoneMaterial(name, style, source, { mossy = false, shade = DRESS_STONE_SHADE, relief = false, tint = false } = {}) {
    const cliff = this.cliffMaterialFor(style);
    const wallBump = relief ? cliff.bumpTexture : null;
    const material = new StandardMaterial(name, this.s);
    material.diffuseTexture = cliff.diffuseTexture;
    material.diffuseColor = cliff.diffuseColor.clone();
    material.specularColor = cliff.specularColor.clone();
    material.bumpTexture = source.bumpTexture;
    material.invertNormalMapX = source.invertNormalMapX;
    material.invertNormalMapY = source.invertNormalMapY;
    material.sideOrientation = source.sideOrientation;
    material.backFaceCulling = source.backFaceCulling;
    new CliffStonePlugin(material, {
      tile: WALL_TILE,
      shade,
      strata: style === 'stone' ? this.cliffBlendTexture(CLIFF_STRATA_TEXTURE) : null,
      moss: mossy ? this.cliffBlendTexture(DRESS_MOSS_TEXTURE) : null,
      tint,
      relief: wallBump ? { texture: wallBump, strength: wallBump.level } : null,
    });
    if (tint) new CliffShorePlugin(material);
    return material;
  },

  caveRockMaterial(ceiling) {
    if (!this.cliffMaterials) this.cliffMaterials = {};
    const key = ceiling ? 'caveCeiling' : 'caveWall';
    if (!this.cliffMaterials[key]) {
      const material = ceiling ? this.stoneCliffMaterial(false) : this.dirtCliffMaterial(false);
      material.name = ceiling ? 'terrainCaveCeilingMat' : 'terrainCaveWallMat';
      material.backFaceCulling = ceiling;
      material.twoSidedLighting = !ceiling;
      this.cliffMaterials[key] = material;
    }
    return this.cliffMaterials[key];
  },

  caveRingMaterial(cutRock, pillar) {
    if (!this.cliffMaterials) this.cliffMaterials = {};
    const key = pillar ? 'cavePillar' : cutRock ? 'caveCut' : 'caveRing';
    if (!this.cliffMaterials[key]) {
      const material = pillar ? this.stoneCliffMaterial(false) : this.dirtCliffMaterial(false);
      material.name = cutRock ? 'terrainCaveCutMat' : 'terrainCaveRingMat';
      if (cutRock) material.emissiveColor = new Color3(0.085, 0.076, 0.068);
      material.backFaceCulling = false;
      material.twoSidedLighting = true;
      this.cliffMaterials[key] = material;
    }
    return this.cliffMaterials[key];
  },

  stoneCliffMaterial(nearWater = true) {
    const material = new StandardMaterial('terrainCliffStoneMat', this.s);
    const texture = new Texture(CLIFF_TEXTURE, this.s);
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 4;
    material.diffuseTexture = texture;
    material.diffuseColor = new Color3(1.02, 1.01, 0.98);
    material.specularColor = new Color3(0.05, 0.05, 0.05);
    material.backFaceCulling = false;
    const bump = new Texture(CLIFF_NORMAL, this.s);
    bump.wrapU = Texture.WRAP_ADDRESSMODE;
    bump.wrapV = Texture.WRAP_ADDRESSMODE;
    bump.gammaSpace = false;
    material.twoSidedLighting = true;
    bump.level = 1.4;
    material.bumpTexture = bump;
    const strata = this.cliffBlendTexture(CLIFF_STRATA_TEXTURE);
    const moss = this.cliffBlendTexture(CLIFF_MOSS_TEXTURE);
    new CliffSurfacePlugin(material, { strata, moss });
    if (nearWater) this.addCliffWaterPlugins(material, 0.5);
    if (nearWater) new CliffShorePlugin(material);
    return material;
  },

  cliffBlendTexture(url) {
    const texture = new Texture(url, this.s);
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 4;
    this.cliffBlendTextures.push(texture);
    return texture;
  },

  addCliffWaterPlugins(material, wet) {
    this.causticPlugins.push(new TerrainCausticPlugin(material, this.seaDry));
    this.wetPlugins.push(new TerrainWetPlugin(material, wet));
  },

  dirtCliffMaterial(nearWater = true) {
    const material = new StandardMaterial('terrainCliffDirtMat', this.s);
    const texture = new Texture(CLAY_CLIFF_TEXTURE, this.s);
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    material.diffuseTexture = texture;
    material.diffuseColor = new Color3(0.88, 0.82, 0.72);
    material.specularColor = new Color3(0.02, 0.02, 0.02);
    material.backFaceCulling = false;
    material.twoSidedLighting = true;
    const bump = new Texture(CLAY_CLIFF_NORMAL, this.s);
    bump.wrapU = Texture.WRAP_ADDRESSMODE;
    bump.wrapV = Texture.WRAP_ADDRESSMODE;
    bump.gammaSpace = false;
    bump.anisotropicFilteringLevel = 4;
    bump.level = 1.2;
    material.bumpTexture = bump;
    if (nearWater) this.addCliffWaterPlugins(material, 0.55);
    if (nearWater) new CliffShorePlugin(material);
    return material;
  },

  surfaceConfig(key) {
    const def = getDecoration(key);
    if (def && def.surface && def.surface.texture) return def.surface;
    const fallback = getDecoration(DEFAULT_FLOOR);
    return fallback && fallback.surface && fallback.surface.texture ? fallback.surface : null;
  },

  blendSetupFor(blend) {
    const blends = blend.partners.map((partner) => ({
      texture: this.blendTextureFor(partner.key),
      tile: partner.tile,
      color: partner.color,
      shine: this.surfaceConfig(partner.key).shine ?? DEFAULT_SURFACE_SHINE,
      wet: this.surfaceConfig(partner.key).wet ?? DEFAULT_SURFACE_WET,
      scatter: this.surfaceConfig(partner.key).scatterTexture,
    }));
    return { blends, weights: blend.weights, coastal: blend.coastal };
  },

  bandMaterialFor(key, map) {
    const cacheKey = 'band|' + key;
    const cached = this.materials.get(cacheKey);
    if (cached) return cached;
    const cfg = this.surfaceConfig(key) || {};
    const material = new StandardMaterial('terrainBandMat_' + key, this.s);
    const colorTexture = new Texture(CLAY_CLIFF_TEXTURE, this.s);
    colorTexture.wrapU = Texture.WRAP_ADDRESSMODE;
    colorTexture.wrapV = Texture.WRAP_ADDRESSMODE;
    colorTexture.anisotropicFilteringLevel = 4;
    material.diffuseTexture = colorTexture;
    const bumpTexture = new Texture(CLAY_CLIFF_NORMAL, this.s);
    bumpTexture.wrapU = Texture.WRAP_ADDRESSMODE;
    bumpTexture.wrapV = Texture.WRAP_ADDRESSMODE;
    bumpTexture.gammaSpace = false;
    bumpTexture.anisotropicFilteringLevel = 4;
    material.bumpTexture = bumpTexture;
    material.diffuseColor = color3(cfg.mapTint ? this.tintOf(map) : (cfg.color || [1, 1, 1]));
    material.specularColor = new Color3(0.02, 0.02, 0.02);
    material.ambientColor = color3(cfg.ambient || [0.08, 0.08, 0.07]);
    material.useVertexColor = true;
    material.backFaceCulling = false;
    material.twoSidedLighting = true;
    this.materials.set(cacheKey, material);
    return material;
  },

  materialFor(key, map, blend = null, level = 0, deep = false) {
    const underground = level < 0;
    const baseKey = blend ? `${key}|${blend.partners.map((partner) => partner.key).join('+')}` : key;
    const cavePrefix = deep ? `CaveDeep${level}` : blend?.coastal ? `CaveCoastal${level}` : blend ? `Cave${level}` : 'Cave';
    const cacheKey = underground ? `${cavePrefix}|${baseKey}` : baseKey;
    let material = this.materials.get(cacheKey);
    if (!material) {
      const cfg = this.surfaceConfig(key);
      material = new StandardMaterial(`terrainSurfaceMat_${cacheKey}`, this.s);
      if (deep) new DeepCavePlugin(material, this.crystals, this.lava);
      material.diffuseTexture = new Texture(cfg.texture, this.s);
      const shine = cfg.shine ?? DEFAULT_SURFACE_SHINE;
      material.specularColor = new Color3(shine, shine, shine);
      material.ambientColor = color3(cfg.ambient || [0.08, 0.08, 0.07]);
      material.useVertexColor = true;
      material.backFaceCulling = false;
      material.twoSidedLighting = true;
      material.diffuseColor = this.surfaceDiffuse(cfg, map);
      this.materials.set(cacheKey, material);
      const relief = this.reliefSetupFor(key);
      if (relief) {
        const surfaces = [relief, ...(blend?.partners || []).map((partner) => this.reliefSetupFor(partner.key) || relief)];
        new TerrainReliefPlugin(material, surfaces, this.reliefLayers.texture);
      }
      if (!underground) {
        this.causticPlugins.push(new TerrainCausticPlugin(material, this.seaDry));
        this.wetPlugins.push(new TerrainWetPlugin(material, cfg.wet ?? DEFAULT_SURFACE_WET));
      }
      if (blend) {
        this.blendPlugins.set(cacheKey, new TerrainBlendPlugin(material, this.blendSetupFor(blend)));
      }
      return material;
    }
    const plugin = this.blendPlugins.get(cacheKey);
    if (plugin && blend) plugin.setBlendSetup(this.blendSetupFor(blend));
    return material;
  },

  reliefSetupFor(key) {
    const cfg = this.surfaceConfig(key);
    if (!cfg || !cfg.relief || !cfg.relief.map) return null;
    const relief = cfg.relief;
    return {
      scatter: cfg.scatterTexture,
      primary: this.reliefMapFor(relief.map, cfg.tile),
      detail: relief.detail ? this.reliefMapFor(relief.detail) : null,
      strength: relief.strength === undefined ? 1 : relief.strength,
      maskTile: relief.maskTile || 7,
      macro: relief.macro || 0,
      macroTile: relief.macroTile || 19,
      cavity: relief.cavity || 0,
      tone: cfg.tone,
    };
  },

  reliefMapFor(map, tile = 1) {
    return {
      layer: this.reliefLayer(map.texture),
      tile: map.tile || tile,
      angle: map.angle || 0,
      mix: map.mix === undefined ? 1 : map.mix,
    };
  },


  reliefLayer(url) {
    if (!this.reliefLayers) this.reliefLayers = this.createReliefLayers();
    return Math.max(0, this.reliefLayers.urls.indexOf(url));
  },

  createReliefLayers() {
    const urls = [];
    for (const surface of surfaceEntries()) {
      const relief = surface.relief;
      if (!relief || !relief.map) continue;
      for (const map of [relief.map, relief.detail]) {
        if (map && !urls.includes(map.texture)) urls.push(map.texture);
      }
    }
    const layerBytes = RELIEF_SIZE * RELIEF_SIZE * 4;
    const data = new Uint8Array(layerBytes * Math.max(1, urls.length));
    for (let p = 0; p < data.length; p += 4) {
      data[p] = 128;
      data[p + 1] = 128;
      data[p + 2] = 255;
      data[p + 3] = 255;
    }
    const texture = new RawTexture2DArray(data, RELIEF_SIZE, RELIEF_SIZE, Math.max(1, urls.length), Constants.TEXTUREFORMAT_RGBA, this.s, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.gammaSpace = false;
    texture.anisotropicFilteringLevel = 8;
    const layers = { urls, texture };
    Promise.all(urls.map((url) => readReliefPixels(url))).then((images) => {
      if (this.reliefLayers !== layers) return;
      images.forEach((pixels, index) => {
        const offset = index * layerBytes;
        const row = RELIEF_SIZE * 4;
        for (let y = 0; y < RELIEF_SIZE; y += 1) {
          data.set(pixels.subarray((RELIEF_SIZE - 1 - y) * row, (RELIEF_SIZE - y) * row), offset + y * row);
        }
      });
      texture.update(data);
      const engine = this.s.getEngine();
      if (engine.isWebGPU) {
        const array = texture.getInternalTexture()._hardwareTexture.underlyingResource;
        for (let layer = 1; layer < array.depthOrArrayLayers; layer += 1) {
          engine._textureHelper.generateMipmaps(array, array.mipLevelCount, layer, engine._uploadEncoder);
        }
      }
    }).catch((error) => console.warn('Reliéf země se nenačetl', error));
    return layers;
  },

  surfaceColor(key, map) {
    const cfg = this.surfaceConfig(key);
    if (!cfg) return new Color3(1, 1, 1);
    return this.surfaceDiffuse(cfg, map);
  },

  surfaceDiffuse(cfg, map) {
    const tint = cfg.mapTint ? this.tintOf(map) : (cfg.color || [1, 1, 1]);
    if (!cfg.shade) return color3(tint);
    return color3(tint.map((value, index) => value * cfg.shade / SURFACE_VERTEX_TINT[index]));
  },

  blendTextureFor(key) {
    let texture = this.blendTextures.get(key);
    if (!texture) {
      const cfg = this.surfaceConfig(key);
      texture = new Texture(cfg.texture, this.s);
      this.blendTextures.set(key, texture);
    }
    return texture;
  },

  grassShade(map) {
    const tone = (map && map.colors && map.colors.surfaceTint) || [0.5, 0.62, 0.45];
    return [
      tone[0] * 2 * SURFACE_VERTEX_TINT[0],
      tone[1] * 2 * SURFACE_VERTEX_TINT[1],
      tone[2] * 2 * SURFACE_VERTEX_TINT[2],
    ];
  },

  updateCaustics(time, level, color, strength, maxDepth) {
    for (const plugin of this.causticPlugins) {
      plugin.setCaustics(time, level, color, strength, maxDepth);
    }
  },

  setSeaDry(texture, area) {
    this.seaDry.texture = texture;
    this.seaDry.area.copyFrom(area);
  },

  updateWetLevel(level) {
    for (const plugin of this.wetPlugins) plugin.setWet(level);
  },

  disposeMaterials() {
    for (const material of this.materials.values()) {
      if (material) material.dispose(false, true);
    }
    this.materials.clear();
    this.blendPlugins.clear();
    this.causticPlugins.length = 0;
    this.wetPlugins.length = 0;
    if (this.reliefLayers) this.reliefLayers.texture.dispose();
    this.reliefLayers = null;
    for (const texture of this.blendTextures.values()) {
      if (texture) texture.dispose();
    }
    this.blendTextures.clear();
    if (this.cliffMaterials) {
      for (const material of Object.values(this.cliffMaterials)) {
        if (material) material.dispose(false, true);
      }
      this.cliffMaterials = null;
    }
    for (const texture of this.cliffBlendTextures) {
      if (texture) texture.dispose();
    }
    this.cliffBlendTextures.length = 0;
    this.coastalTextures = null;
  },

  tintOf(map) {
    const tone = map.colors.surfaceTint || [0.5, 0.62, 0.45];
    return [tone[0] * 2, tone[1] * 2, tone[2] * 2];
  },
};

async function readReliefPixels(url) {
  const response = await fetch(url);
  const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = RELIEF_SIZE;
  canvas.height = RELIEF_SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, RELIEF_SIZE, RELIEF_SIZE);
  bitmap.close();
  return new Uint8Array(context.getImageData(0, 0, RELIEF_SIZE, RELIEF_SIZE).data.buffer);
}
