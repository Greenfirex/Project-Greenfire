// Jediné místo s adresáři assetů ve hře — kategorie modelů a efektů pod public/assets.
export const ASSET_DIRS = {
  plants: 'assets/nature/plants/',
  shells: 'assets/nature/shells/',
  starfish: 'assets/nature/starfish/',
  crab: 'assets/nature/crab/',
  lizard: 'assets/nature/lizard/',
  parrot: 'assets/nature/parrot/',
  butterfly: 'assets/nature/butterfly/',
  gull: 'assets/nature/gull/',
  dragonfly: 'assets/nature/dragonfly/',
  frog: 'assets/nature/frog/',
  bat: 'assets/nature/bat/',
  koaNest: 'assets/nature/koa_nest/',
  rocks: 'assets/nature/rocks/',
  textures: 'assets/nature/textures/',
  props: 'assets/props/',
  characters: 'assets/characters/',
  animations: 'assets/animations/',
  creatures: 'assets/creatures/',
  fish: 'assets/fish/',
  audio: 'assets/audio/',
  itemIcons: 'assets/ui/items/',
  lockpick: 'assets/ui/lockpick/',
  equipIcons: 'assets/ui/equip/',
  bestiary: 'assets/ui/bestiary/',
  portraits: 'assets/ui/portraits/',
  readings: 'assets/ui/readings/',
  fishIcons: 'assets/ui/fish/',
  mapArt: 'assets/ui/map/',
  chapters: 'assets/ui/chapters/',
  sleep: 'assets/ui/sleep/',
  effects: 'assets/effects/',
};

export const PLANKS_TEXTURE = `${ASSET_DIRS.textures}planks_meshy.jpg`;
export const PLANKS_TEXTURE_PLANKS = 12;
export const ROPE_TEXTURE = `${ASSET_DIRS.textures}rope_meshy.jpg`;
export const ROPE_TEXTURE_TILE = 0.13;
export const LOG_TEXTURE = `${ASSET_DIRS.textures}log_meshy.jpg`;
export const LOG_NORMAL = `${ASSET_DIRS.textures}log_meshy_normal.jpg`;
export const POLE_TEXTURE = `${ASSET_DIRS.textures}pole_meshy.jpg`;
export const POLE_NORMAL = `${ASSET_DIRS.textures}pole_meshy_normal.jpg`;
export const RUIN_MODEL = `${ASSET_DIRS.props}ruin_walls/ruins.glb`;
export const CLIFF_TEXTURE = `${ASSET_DIRS.textures}Rock050_1K-JPG_Color.jpg`;
export const CLIFF_STRATA_TEXTURE = `${ASSET_DIRS.textures}Rock023_1K-JPG_Color.jpg`;
export const CLIFF_NORMAL = `${ASSET_DIRS.textures}Rock050_1K-JPG_NormalGL.jpg`;
export const WARD_RING_TEXTURE = `${ASSET_DIRS.effects}ward_ring.jpg`;
export const WARD_RUNES_TEXTURE = `${ASSET_DIRS.effects}ward_runes.jpg`;
export const LIGHTNING_BOLT_TEXTURE = `${ASSET_DIRS.effects}lightning_bolt.png`;
export const LIGHTNING_SPARK_TEXTURE = `${ASSET_DIRS.effects}lightning_spark.png`;
export const SCORCH_TEXTURE = `${ASSET_DIRS.effects}scorch.png`;
export const ICE_TEXTURE = `${ASSET_DIRS.effects}ice_surface.jpg`;
export const FROST_TEXTURE = `${ASSET_DIRS.effects}frost.png`;
export const SPELL_CIRCLE_TEXTURE = `${ASSET_DIRS.effects}spell_circle.png`;

export function spellSignTexture(key) {
  return `${ASSET_DIRS.effects}spell_sign_${key}.png`;
}
