// Připraví předměty z Meshy pro hru: natočí je, zmenší na skutečnou velikost v metrech, postaví na zem
// se středem v nule (size: šířka, height: výška) a zmenší texturu na 1024 px WebP. Nástroje do ruky (hold) staví vestoje jako ostatní
// zbraně: rukojeť dole na ose, délka 1. Jména předmětů za příkazem připraví jen ty, bez nich všechny.
// Předmět s `glow` dostane svítící místa: z textury se vyberou jasně oranžové pixely (žhnoucí krystal).
// `triangles` zjednoduší model na tolik trojúhelníků, `tone` zesvětlí tmavou texturu, `lean` model nakloní, `pole` postaví
// na střed sloup (průměr bodů ve spodní části výšky, třeba 0.15) místo středu celého modelu,
// `copies` přidá další kusy téhož modelu (posun a výška v metrech), třeba bednu na bednu nebo hromádku pytlů.
// `stretchBelow` protáhne spodní část modelu (`share` výšky) `times`krát dolů, třeba krátký klacek pod rybou na rukojeť.
// `slimAbove` zúží část modelu nad `share` výšky: šířku na `width` a tloušťku na `depth` násobek, třeba moc širokou čepel.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import { getBounds, prune, simplify, textureCompress, transformMesh, weld } from '@gltf-transform/functions';

const TURNS = {
  side: [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  flat: [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1],
  back: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1],
  nose: [0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  front: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
};
const HANDLE_SPAN = 0.3;

const ITEMS = {
  cooked_egg: {
    source: '_sources/Meshy_AI_Cracked_Speckled_Egg_20261126_texture.glb',
    turn: 'side',
    size: 0.17,
    roughness: 0.85,
    credit: 'Pečené vejce',
  },
  twine: {
    source: '_sources/Meshy_AI_Straw_Wreath_20261126_texture_opraveno.glb',
    size: 0.14,
    roughness: 0.9,
    credit: 'Provázek (textura dobarvená: prosvítající pozadí nahrazeno barvou slámy)',
  },
  rope: {
    source: '_sources/Meshy_AI_Coiled_Hemp_Rope_20261126_texture_opraveno.glb',
    size: 0.34,
    roughness: 0.9,
    credit: 'Lano (textura dobarvená: šedý konec nahrazen barvou lana)',
  },
  herb: {
    source: '_sources/Meshy_AI_Autumn_Leaf_Bouquet_20261126_texture.glb',
    turn: 'side',
    size: 0.26,
    roughness: 0.8,
    credit: 'Svazek léčivé byliny',
  },
  turtle_shell: {
    source: '_sources/Meshy_AI_Ancient_Tortoise_Shell_20261126_texture.glb',
    size: 0.4,
    roughness: 0.7,
    credit: 'Želví krunýř',
  },
  turtle_shield: {
    source: '_sources/Meshy_AI_Remeshed_Turtle_Shield_5k_20261221_texture_remesh_tri.glb',
    height: 0.5,
    triangles: 3000,
    roughness: 0.75,
    credit: 'Želví štít',
  },
  leather: {
    source: '_sources/Meshy_AI_Fur_Bedroll_20261215_texture.glb',
    size: 0.5,
    roughness: 0.9,
    credit: 'Srolovaná kůže',
  },
  sharp_stone: {
    source: '_sources/Meshy_AI_Flint_Arrowhead_20261126_texture.glb',
    turn: 'flat',
    size: 0.1,
    roughness: 0.6,
    credit: 'Ostrý kámen (pazourek)',
  },
  stone_axe: {
    source: '_sources/Meshy_AI_Primitive_Stone_Axe_20261126_texture.glb',
    hold: true,
    roughness: 0.8,
    credit: 'Kamenná sekera',
  },
  stone_pick: {
    source: '_sources/Meshy_AI_Stonebound_Hammer_20261207_texture.glb',
    turn: 'side',
    hold: true,
    triangles: 2000,
    roughness: 0.8,
    credit: 'Kamenný krumpáč',
  },
  iron_axe: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Hand_Axe_with_Rope_Wrap_20270102_texture_remesh_tri.glb',
    hold: true,
    roughness: 0.6,
    credit: 'Železná sekera',
  },
  iron_pick: {
    source: '_sources/Meshy_AI_Medieval_War_Hammer_20270102_texture.glb',
    hold: true,
    roughness: 0.6,
    credit: 'Železný krumpáč (z .blend převedený a zjednodušený v Blenderu)',
  },
  carpenter_hammer: {
    source: '_sources/Meshy_AI_Claw_Hammer_with_Wooden_Handle_20270102_texture.glb',
    turn: 'front',
    hold: true,
    roughness: 0.6,
    credit: 'Třískovo tesařské kladivo (z .blend převedené a zjednodušené v Blenderu, úderná ploška dopředu)',
  },
  roast_mushroom: {
    source: '_sources/Meshy_AI_Mushroom_Skewer_on_Purple_20261207_texture.glb',
    height: 0.34,
    triangles: 2000,
    roughness: 0.7,
    credit: 'Opečené houby na klacku',
  },
  cooked_fish: {
    source: '_sources/Meshy_AI_Spearbitten_Fish_20261215_texture.glb',
    turn: 'side',
    stretchBelow: { share: 0.13, times: 2.8 },
    pole: 0.1,
    height: 0.43,
    triangles: 2000,
    roughness: 0.7,
    credit: 'Pečená ryba na klacku',
  },
  blowgun: {
    source: '_sources/Meshy_AI_Feathered_Spirit_Staff_20261130_texture.glb',
    turn: 'side',
    hold: true,
    roughness: 0.75,
    credit: 'Goblinská foukačka',
  },
  goblin_staff: {
    source: '_sources/Meshy_AI_Ember_Totem_Staff_20261203_texture.glb',
    hold: true,
    roughness: 0.75,
    glow: 7,
    credit: 'Hůl goblinského šamana (krystal svítí: oranžová místa textury jako svítící vrstva)',
  },
  coconut_bowl: {
    source: '_sources/Meshy_AI_Broken_Coconut_Bowl_20261202_texture.glb',
    size: 0.14,
    roughness: 0.85,
    credit: 'Kokosová miska',
  },
  herb_paste: {
    source: '_sources/Meshy_AI_Emerald_Shell_Risotto_20261202_texture.glb',
    size: 0.11,
    roughness: 0.6,
    credit: 'Bylinková pasta v mušli',
  },
  scroll: {
    source: '_sources/Meshy_AI_Ancient_Blank_Scroll_20261208_texture.glb',
    size: 0.22,
    roughness: 0.9,
    credit: 'Svitek (čistý pergamen, kresba kouzla se kreslí ve hře)',
  },
  herb_mash: {
    source: '_sources/Meshy_AI_Coconut_Swamp_Bowl_20261202_texture.glb',
    size: 0.14,
    roughness: 0.7,
    credit: 'Léčivá kaše v kokosové misce',
  },
  plank_a: {
    source: '_sources/Meshy_AI_Weathered_Plank_on_Purple_20261202_texture (1).glb',
    folder: 'plank',
    size: 1,
    roughness: 0.85,
    credit: 'Prkno (užší)',
  },
  plank_b: {
    source: '_sources/Meshy_AI_Weathered_Plank_on_Purple_20261202_texture.glb',
    folder: 'plank',
    size: 1,
    roughness: 0.85,
    credit: 'Prkno (širší)',
  },
  wood_log: {
    source: '_sources/Meshy_AI_Weathered_Timber_20261202_texture_dec.glb',
    size: 1,
    roughness: 0.85,
    credit: 'Kus zvětralé kulatiny (zjednodušený na čtvrtinu v Blenderu, bl_decimate.py)',
  },
  wood_pole: {
    source: '_sources/Meshy_AI_Purple_Wand_20261202_texture_dec.glb',
    folder: 'wood_pole',
    size: 1,
    roughness: 0.9,
    credit: 'Kmínek s kůrou (zjednodušený na pětinu v Blenderu, bl_decimate.py)',
  },
  wood_branch: {
    source: '_sources/Meshy_AI_Broken_Branch_20261202_texture_dec.glb',
    folder: 'wood_pole',
    size: 1,
    roughness: 0.9,
    credit: 'Zlomený kmínek s kůrou (zjednodušený na pětinu v Blenderu, bl_decimate.py)',
  },
  goblin_totem: {
    source: '_sources/Meshy_AI_Goblin_Totem_of_the_Wilds_20261203_texture.glb',
    folder: 'goblin_camp',
    height: 2.7,
    roughness: 0.9,
    credit: 'Totem před šamanovou chýší',
  },
  meat_spit: {
    source: '_sources/Meshy_AI_Roasted_Meat_Spit_20261203_texture.glb',
    folder: 'goblin_camp',
    size: 2,
    roughness: 0.85,
    credit: 'Rožeň s masem nad ohněm',
  },
  hide_rack: {
    source: '_sources/Meshy_AI_Primitive_Hide_Rack_20261203_texture.glb',
    folder: 'goblin_camp',
    size: 1.8,
    roughness: 0.9,
    credit: 'Sušák na kůže',
  },
  campfire_human: {
    source: '_sources/Meshy_AI_Unlit_Campfire_20261203_texture.glb',
    folder: 'campfire',
    size: 1.45,
    roughness: 0.9,
    credit: 'Lidské ohniště',
  },
  campfire_goblin: {
    source: '_sources/Meshy_AI_Forgotten_Campfire_20261203_texture.glb',
    folder: 'campfire',
    size: 1.15,
    roughness: 0.9,
    credit: 'Goblinské ohniště',
  },
  bottle_green: {
    source: '_sources/Meshy_AI_Old_Rum_Bottle_20261207_texture.glb',
    folder: 'pirate',
    height: 0.31,
    roughness: 0.35,
    credit: 'Zelená láhev od rumu',
  },
  bottle_brown: {
    source: '_sources/Meshy_AI_Corked_Amber_Bottle_20261207_texture.glb',
    folder: 'pirate',
    height: 0.28,
    roughness: 0.35,
    tone: 1.5,
    credit: 'Hnědá láhev se zátkou (textura zesvětlená)',
  },
  bottle_broken: {
    source: '_sources/Meshy_AI_Shattered_Captain_s_Grog_20261207_texture.glb',
    folder: 'pirate',
    height: 0.2,
    roughness: 0.35,
    credit: 'Rozbitá láhev s ulomeným hrdlem',
  },
  bottle_wicker: {
    source: '_sources/Meshy_AI_Wickerbound_Potion_Bottle_20261207_texture.glb',
    folder: 'pirate',
    height: 0.28,
    triangles: 2000,
    roughness: 0.8,
    credit: 'Láhev v pletené slámě',
  },
  pitcher: {
    source: '_sources/Meshy_AI_Weathered_Earthenware_Pitcher_20261207_texture.glb',
    folder: 'pirate',
    height: 0.25,
    triangles: 2000,
    roughness: 0.6,
    credit: 'Hliněný džbán',
  },
  spyglass: {
    source: '_sources/Meshy_AI_Weathered_Spyglass_20261207_texture.glb',
    folder: 'pirate',
    size: 0.45,
    triangles: 2000,
    roughness: 0.5,
    credit: 'Dalekohled',
  },
  compass: {
    source: '_sources/Meshy_AI_Antique_Compass_20261207_texture.glb',
    folder: 'pirate',
    size: 0.22,
    triangles: 2000,
    roughness: 0.5,
    credit: 'Kompas s odklopeným víčkem',
  },
  lantern: {
    source: '_sources/Meshy_AI_Rustic_Candle_Lantern_20261207_texture.glb',
    folder: 'pirate',
    height: 0.42,
    roughness: 0.7,
    credit: 'Lucerna se svíčkou',
  },
  cannonballs: {
    source: '_sources/Meshy_AI_Obsidian_Cluster_20261207_texture.glb',
    folder: 'pirate',
    size: 0.49,
    roughness: 0.6,
    tone: 1.6,
    credit: 'Pyramida dělových koulí (textura zesvětlená)',
  },
  cannon: {
    source: '_sources/Meshy_AI_Ironclad_Cannon_20261207_texture.glb',
    folder: 'pirate',
    turn: 'back',
    size: 1.6,
    roughness: 0.75,
    credit: 'Dělo na lafetě',
  },
  bench: {
    source: '_sources/Meshy_AI_Rustic_Log_Bench_20261207_texture.glb',
    folder: 'pirate',
    height: 0.45,
    roughness: 0.85,
    credit: 'Lavička z kulatiny',
  },
  table_round: {
    source: '_sources/Meshy_AI_Rustic_Round_Wooden_Table_20261207_texture.glb',
    folder: 'pirate',
    height: 0.76,
    roughness: 0.8,
    credit: 'Kulatý stůl',
  },
  keg: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Barrel_20261207_texture.glb',
    folder: 'pirate',
    height: 0.55,
    roughness: 0.8,
    credit: 'Soudek na rum',
  },
  keg_lying: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Barrel_20261207_texture.glb',
    folder: 'pirate',
    turn: 'side',
    size: 0.55,
    roughness: 0.8,
    credit: 'Povalený soudek na rum',
  },
  barrel: {
    source: '_sources/Meshy_AI_Ironbound_Wooden_Barrel_20261207_texture.glb',
    folder: 'pirate',
    height: 0.95,
    roughness: 0.8,
    credit: 'Sud',
  },
  barrel_lying: {
    source: '_sources/Meshy_AI_Ironbound_Wooden_Barrel_20261207_texture.glb',
    folder: 'pirate',
    turn: 'side',
    size: 0.95,
    roughness: 0.8,
    credit: 'Povalený sud',
  },
  crate: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Crate_20261207_texture.glb',
    folder: 'pirate',
    size: 0.6,
    roughness: 0.85,
    credit: 'Bedna',
  },
  crate_stack: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Crate_20261207_texture.glb',
    folder: 'pirate',
    size: 0.6,
    roughness: 0.85,
    copies: [{ lift: 0.49, yaw: 0.4, scale: 0.6, at: [0.02, 0] }],
    credit: 'Dvě bedny na sobě',
  },
  crate_open: {
    source: '_sources/Meshy_AI_Open_Wooden_Crate_20261207_texture.glb',
    folder: 'pirate',
    height: 0.5,
    roughness: 0.85,
    credit: 'Otevřená bedna s víkem vedle',
  },
  sack: {
    source: '_sources/Meshy_AI_Tied_Burlap_Sack_20261207_texture.glb',
    folder: 'pirate',
    height: 0.55,
    triangles: 2500,
    roughness: 0.95,
    credit: 'Zavázaný pytel',
  },
  sacks: {
    source: '_sources/Meshy_AI_Tied_Burlap_Sack_20261207_texture.glb',
    folder: 'pirate',
    height: 0.55,
    triangles: 2000,
    roughness: 0.95,
    copies: [{ at: [0.42, 0.08], scale: 0.9, yaw: 1.3 }, { at: [0.2, 0.05], lift: 0.42, scale: 0.85, yaw: 2.6 }],
    credit: 'Hromádka zavázaných pytlů',
  },
  bundle: {
    source: '_sources/Meshy_AI_Traveler_s_Bundle_20261216_texture.glb',
    height: 0.3,
    triangles: 2000,
    roughness: 0.95,
    credit: 'Uzlík se zahozenými věcmi',
  },
  sack_grain: {
    source: '_sources/Meshy_AI_Sack_of_Grain_20261207_texture.glb',
    folder: 'pirate',
    height: 0.5,
    triangles: 3000,
    roughness: 0.95,
    credit: 'Otevřený pytel obilí',
  },
  anchor: {
    source: '_sources/Meshy_AI_Rusty_Anchor_20261207_texture.glb',
    folder: 'pirate',
    lean: -0.25,
    height: 1.3,
    roughness: 0.8,
    credit: 'Rezavá kotva (opřená, nakloněná)',
  },
  stool: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Stool_20261207_texture (1).glb',
    folder: 'pirate',
    height: 0.46,
    roughness: 0.85,
    triangles: 2000,
    credit: 'Stolička',
  },
  stool_tall: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Stool_20261207_texture.glb',
    folder: 'pirate',
    height: 0.72,
    roughness: 0.85,
    triangles: 2000,
    credit: 'Barová stolička',
  },
  chair: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Chair_20261207_texture.glb',
    folder: 'pirate',
    height: 0.95,
    roughness: 0.85,
    triangles: 2500,
    credit: 'Židle',
  },
  chair_tipped: {
    source: '_sources/Meshy_AI_Rustic_Wooden_Chair_20261207_texture.glb',
    folder: 'pirate',
    turn: 'flat',
    size: 0.95,
    roughness: 0.85,
    triangles: 2500,
    credit: 'Převržená židle',
  },
  bench_planks: {
    source: '_sources/Meshy_AI_Rustic_Floating_Bench_20261207_texture.glb',
    folder: 'pirate',
    height: 0.45,
    roughness: 0.85,
    credit: 'Lavice z prken s železným kováním',
  },
  cot: {
    source: '_sources/Meshy_AI_Rustic_Straw_Cot_20261207_texture.glb',
    folder: 'pirate',
    size: 1.95,
    triangles: 3000,
    roughness: 0.9,
    credit: 'Dřevěná postel se slamníkem',
  },
  mattress: {
    source: '_sources/Meshy_AI_Patchwork_Straw_Pallet_20261214_texture.glb',
    folder: 'pirate',
    size: 1.8,
    triangles: 2500,
    roughness: 0.95,
    credit: 'Slamník z plachtoviny na zem',
  },
  hide_bed: {
    source: '_sources/Meshy_AI_Rustic_Hide_on_Woven_Reed_Mat_20261216_texture.glb',
    folder: 'kaimo',
    size: 1.9,
    triangles: 3000,
    roughness: 0.95,
    credit: 'Kůže na rákosové rohoži (Kaimovo lůžko)',
  },
  kaimo_spear: {
    source: '_sources/Meshy_AI_Featherbound_Spear_20261216_texture.glb',
    folder: 'kaimo',
    turn: 'side',
    hold: true,
    roughness: 0.6,
    credit: 'Kaimovo železné kopí',
  },
  bow: {
    source: '_sources/Meshy_AI_Curved_Wooden_Bow_20261208_texture.glb',
    height: 1,
    roughness: 0.8,
    credit: 'Luk (bez tětivy, tu kreslí hra)',
  },
  arrow: {
    source: '_sources/Meshy_AI_Flint_Feather_Arrow_20261208_texture.glb',
    size: 1,
    roughness: 0.75,
    credit: 'Šíp',
  },
  quiver: {
    source: '_sources/Meshy_AI_Woven_Bamboo_Quiver_20261208_texture.glb',
    pole: 0.1,
    height: 0.62,
    roughness: 0.85,
    credit: 'Toulec (prázdný, šípy do něj dává hra podle zásoby)',
  },
  undead_greatsword: {
    source: '_sources/Meshy_AI_Antique_Bronze_Dagger_20270102_texture_remesh_tri.glb',
    folder: 'undead',
    slimAbove: { share: 0.34, width: 0.62, depth: 0.75 },
    hold: true,
    roughness: 0.55,
    credit: 'Obouruční meč kostlivce',
  },
  undead_crossbow: {
    source: '_sources/Meshy_AI_Medieval_Wooden_Crossbow_20270102_texture_remesh_tri.glb',
    folder: 'undead',
    turn: 'nose',
    hold: true,
    roughness: 0.75,
    credit: 'Kuše kostlivce (předek nahoru, vršek do osy x)',
  },
  spider_egg: {
    source: '_sources/Meshy_AI_Marble_Egg_with_Shredded_White_Threads_20270102_texture_remesh_tri.glb',
    folder: 'spider',
    height: 0.5,
    triangles: 2000,
    roughness: 0.5,
    credit: 'Pavoučí vajíčko',
  },
  spider_egg_broken: {
    source: '_sources/Meshy_AI_Cracked_Egg_with_Nesting_Threads_20270102_texture_remesh_tri.glb',
    folder: 'spider',
    height: 0.5,
    triangles: 2000,
    roughness: 0.5,
    credit: 'Prasklé pavoučí vajíčko',
  },
};
const ONLY = process.argv.slice(2);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function addGlow(doc, strength) {
  const extension = doc.createExtension(KHRMaterialsEmissiveStrength);
  for (const material of doc.getRoot().listMaterials()) {
    const base = material.getBaseColorTexture();
    if (!base) continue;
    const { data, info } = await sharp(Buffer.from(base.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const glow = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i += 3) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const share = Math.max(0, Math.min(1, (r - b - 120) / 60)) * Math.max(0, Math.min(1, (r - 170) / 50));
      glow[i] = r * share;
      glow[i + 1] = g * share;
      glow[i + 2] = b * share;
    }
    const png = await sharp(glow, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
    const texture = doc.createTexture('glow').setImage(new Uint8Array(png)).setMimeType('image/png');
    material.setEmissiveTexture(texture).setEmissiveFactor([1, 1, 1]);
    material.setExtension('KHR_materials_emissive_strength', extension.createEmissiveStrength().setEmissiveStrength(strength));
  }
}
const sceneOf = (root) => root.getDefaultScene() || root.listScenes()[0];

function countTriangles(root) {
  let total = 0;
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const indices = prim.getIndices();
    total += (indices ? indices.getCount() : prim.getAttribute('POSITION').getCount()) / 3;
  }
  return total;
}

function addCopies(doc, copies) {
  const scene = sceneOf(doc.getRoot());
  const originals = doc.getRoot().listMeshes();
  for (const { at = [0, 0], lift = 0, yaw = 0, scale = 1 } of copies) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const place = [c * scale, 0, -s * scale, 0, 0, scale, 0, 0, s * scale, 0, c * scale, 0, at[0], lift, at[1], 1];
    for (const mesh of originals) {
      const copy = doc.createMesh('copy');
      for (const prim of mesh.listPrimitives()) {
        const part = prim.clone();
        for (const semantic of prim.listSemantics()) part.setAttribute(semantic, prim.getAttribute(semantic).clone());
        if (prim.getIndices()) part.setIndices(prim.getIndices().clone());
        copy.addPrimitive(part);
      }
      transformMesh(copy, place);
      scene.addChild(doc.createNode('copy').setMesh(copy));
    }
  }
}

function leanMatrix(angle) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

function stretchBelow(root, { share, times }) {
  const bounds = getBounds(sceneOf(root));
  const at = bounds.min[1] + (bounds.max[1] - bounds.min[1]) * share;
  const v = [];
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      if (v[1] < at) pos.setElement(i, [v[0], at - (at - v[1]) * times, v[2]]);
    }
  }
}

function slimAbove(root, { share, width, depth }) {
  const bounds = getBounds(sceneOf(root));
  const at = bounds.min[1] + (bounds.max[1] - bounds.min[1]) * share;
  const [cx, cz] = handleAxis(root, at);
  const v = [];
  const n = [];
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    const normal = prim.getAttribute('NORMAL');
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      if (v[1] < at) continue;
      pos.setElement(i, [cx + (v[0] - cx) * width, v[1], cz + (v[2] - cz) * depth]);
      if (!normal) continue;
      normal.getElement(i, n);
      const turned = [n[0] / width, n[1], n[2] / depth];
      const length = Math.hypot(...turned) || 1;
      normal.setElement(i, turned.map((value) => value / length));
    }
  }
}

function handleAxis(root, below) {
  let x = 0;
  let z = 0;
  let count = 0;
  const v = [];
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION');
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      if (v[1] > below) continue;
      x += v[0];
      z += v[2];
      count++;
    }
  }
  return count ? [x / count, z / count] : [0, 0];
}

for (const [name, item] of Object.entries(ITEMS).filter(([key]) => !ONLY.length || ONLY.includes(key))) {
  const targetDir = path.join('public/assets/props', item.folder || name);
  fs.mkdirSync(targetDir, { recursive: true });
  const doc = await io.read(item.source);
  const root = doc.getRoot();
  if (item.triangles) {
    await MeshoptSimplifier.ready;
    await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, item.triangles / countTriangles(root)), error: 0.01 }));
  }
  if (item.turn) for (const mesh of root.listMeshes()) transformMesh(mesh, TURNS[item.turn]);
  if (item.lean) for (const mesh of root.listMeshes()) transformMesh(mesh, leanMatrix(item.lean));
  if (item.stretchBelow) stretchBelow(root, item.stretchBelow);
  if (item.slimAbove) slimAbove(root, item.slimAbove);
  const bounds = getBounds(sceneOf(root));
  const height = bounds.max[1] - bounds.min[1];
  const span = Math.max(bounds.max[0] - bounds.min[0], bounds.max[2] - bounds.min[2]);
  const scale = item.hold ? 1 / height : item.height ? item.height / height : item.size / span;
  const [cx, cz] = item.hold || item.pole
    ? handleAxis(root, bounds.min[1] + height * (item.hold ? HANDLE_SPAN : item.pole))
    : [(bounds.min[0] + bounds.max[0]) * 0.5, (bounds.min[2] + bounds.max[2]) * 0.5];
  const fit = [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, -cx * scale, -bounds.min[1] * scale, -cz * scale, 1];
  for (const mesh of root.listMeshes()) transformMesh(mesh, fit);
  if (item.copies) addCopies(doc, item.copies);
  for (const material of root.listMaterials()) {
    material.setMetallicFactor(0).setRoughnessFactor(item.roughness).setMetallicRoughnessTexture(null).setNormalTexture(null);
  }
  if (item.glow) await addGlow(doc, item.glow);
  await doc.transform(
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85, resize: [1024, 1024] }),
  );
  if (item.tone) for (const material of root.listMaterials()) {
    const texture = material.getBaseColorTexture();
    if (!texture) continue;
    const image = await sharp(Buffer.from(texture.getImage())).linear(item.tone, 0).webp({ quality: 85 }).toBuffer();
    texture.setImage(new Uint8Array(image));
  }
  const target = path.join(targetDir, `${name}.glb`);
  await io.write(target, doc);
  const check = getBounds(sceneOf((await io.read(target)).getRoot()));
  const size = check.max.map((value, index) => (value - check.min[index]).toFixed(3)).join(' × ');
  console.log(`hotovo: ${target} | ${size} | ${countTriangles(root)} trojúhelníků |${(fs.statSync(target).size / 1024).toFixed(0)} kB`);
  const credits = path.join(targetDir, 'CREDITS.txt');
  const licence = 'Licence: podle licence účtu Meshy, na kterém byl model vytvořen.';
  const others = item.folder && fs.existsSync(credits)
    ? fs.readFileSync(credits, 'utf8').split('\n').filter((line) => line && line !== licence && !line.startsWith(`${item.credit} —`))
    : [];
  const line = `${item.credit} — zdroj: Meshy AI (${item.source}), upraveno pro tento projekt.`;
  fs.writeFileSync(credits, `${[...others, line, licence].join('\n')}\n`);
}
