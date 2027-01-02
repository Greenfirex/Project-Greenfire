// Deklarace typu předmětů (suroviny a produkty).
// Drží jen deklarace a resolve helpery, žádnou herní logiku.
import { ASSET_DIRS } from './assetPaths.js';
import { makeWeapon } from './weapons.js';

export const FINGER_BEND = [0.72, 1.1, 0.8];
const TURTLE_SHIELD_BLOCK = 0.1;
const BACK_ROPE = { width: 0.30, depth: 0.255, drop: -0.24, radius: 0.011, color: [0.45, 0.34, 0.21] };

const POTION_HOLD = { scale: 0.42, thickness: 0.025, twist: -1.78, tilt: [-1.42, 0.08], wrist: [0.11, -0.3, 0], fingers: [0.93, 0.97, 0.88, 0.65], ahead: 0.22, above: 0.19 };
const BOTTLE_HOLD = { ...POTION_HOLD, grip: 0.768, neck: 0.666 };
const BOWL_HOLD = { scale: 0.8, palm: true, curl: -0.8 };
const SKEWER_HOLD = { scale: 0.85, grip: 0.2, thickness: 0.006, sideBite: 0.66, biteDepth: 0.022 };
const POTION = { icon: '🧪', stackSize: 5, kind: 'product' };
const POTION_DRINK = { sound: 'drinkGulp', openSound: 'corkPop', swig: true };
const POTION_FOOD = { ...POTION_DRINK, instant: true };
const SPELL_SCROLL_HOLD = { model: `${ASSET_DIRS.props}scroll/scroll.glb`, scale: 0.85 };

export const EQUIP_SLOTS = [
  { key: 'head', label: 'Hlava', icon: '⛑', image: `${ASSET_DIRS.equipIcons}head.png` },
  { key: 'chest', label: 'Tělo', icon: '🥋', image: `${ASSET_DIRS.equipIcons}chest.png` },
  { key: 'legs', label: 'Nohy', icon: '👖', image: `${ASSET_DIRS.equipIcons}legs.png` },
  { key: 'hands', label: 'Ruce', icon: '🧤', image: `${ASSET_DIRS.equipIcons}hands.png` },
  { key: 'feet', label: 'Boty', icon: '🥾', image: `${ASSET_DIRS.equipIcons}feet.png` },
  { key: 'weapon', label: 'Zbraň', icon: '⚔', image: `${ASSET_DIRS.equipIcons}weapon.png` },
  { key: 'offhand', label: 'Druhá ruka', icon: '🛡', image: `${ASSET_DIRS.equipIcons}offhand.png` },
  { key: 'amulet', label: 'Amulet', icon: '📿', image: `${ASSET_DIRS.equipIcons}amulet.png` },
  { key: 'ring', label: 'Prsten', icon: '💍', image: `${ASSET_DIRS.equipIcons}ring.png` },
  { key: 'accessory', label: 'Doplněk', icon: '👝', image: `${ASSET_DIRS.equipIcons}accessory.png` },
];

export const ITEM_TAG_LABELS = {
  raw: 'Surovina',
  product: 'Produkt',
  tool: 'Nástroj',
  weapon: 'Zbraň',
  wear: 'Oblečení',
  food: 'Jídlo',
  scroll: 'Svitek',
  recipe: 'Recept',
  quest: 'Úkolový předmět',
  money: 'Peníze',
};

export const MONEY_ITEM = 'gold';

export const RARITIES = ['common', 'uncommon', 'rare'];

export function itemRarity(itemKey) {
  const rarity = ITEM_TYPES[itemKey] && ITEM_TYPES[itemKey].rarity;
  return RARITIES.includes(rarity) ? rarity : RARITIES[0];
}

export function isNamedItem(itemKey) {
  return Boolean(ITEM_TYPES[itemKey] && ITEM_TYPES[itemKey].named);
}

export const BAG_FILTERS = [
  { key: 'all', label: 'Vše' },
  { key: 'weapon', label: 'Zbraně' },
  { key: 'wear', label: 'Zbroje' },
  { key: 'tool', label: 'Nástroje' },
  { key: 'food', label: 'Jídlo' },
  { key: 'raw', label: 'Suroviny' },
];

export const ITEM_TYPES = {
  gold: {
    displayName: 'Zlaťák',
    description: 'Stará mince se sluncem, ohlazená tisíci prsty. Učitelé ji berou rádi.',
    icon: '🪙',
    image: `${ASSET_DIRS.itemIcons}gold_one.png`,
    stackImages: [[2, `${ASSET_DIRS.itemIcons}gold_small.png`], [10, `${ASSET_DIRS.itemIcons}gold_medium.png`], [100, `${ASSET_DIRS.itemIcons}gold_large.png`]],
    stackSize: 9999,
    weight: 0,
    kind: 'money',
  },
  cabin_key: {
    displayName: 'Klíč od srubu',
    description: 'Velký železný klíč na kousku provázku. Ležel na kameni u ohně.',
    icon: '🗝',
    stackSize: 1,
    weight: 0.1,
    kind: 'quest',
  },
  rat_grate_key: {
    displayName: 'Klíč od krysí mříže',
    description: 'Na železném klíči je vyrytá krysa. Patří k mříži mezi hnízdem a Hryzokrysím doupětem.',
    icon: '🗝',
    stackSize: 1,
    weight: 0.1,
    kind: 'quest',
  },
  captain_page: {
    displayName: 'Stránka z kapitánova deníku',
    description: 'Popsaný list s ohořelým okrajem. Dole je podpis E. B.',
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}captain_page.png`,
    stackSize: 1,
    weight: 0,
    kind: 'quest',
    reading: 'cabin_page',
  },
  rune_stone: {
    displayName: 'Runový kámen',
    description: 'Hladký kámen s vyrytým znakem, který kapitánovi chlapi vykopali pod srubem.',
    icon: '🪨',
    image: `${ASSET_DIRS.itemIcons}rune_stone.png`,
    stackSize: 1,
    weight: 0.3,
    kind: 'quest',
    travel: true,
  },
  tobacco: {
    displayName: 'Plechovka tabáku',
    description: 'Pravý tabák z pevniny. Do víčka jsou vyrytá písmena E. B.',
    icon: '🥫',
    image: `${ASSET_DIRS.itemIcons}tobacco.png`,
    stackSize: 1,
    weight: 0.2,
    kind: 'quest',
    spentFlag: 'innkeeper_tobacco',
  },
  sea_stone: {
    displayName: 'Kámen slunce a vody',
    description: 'Velký jako pěst, je na něm znak slunce a vody. Pořád hřeje a slabě zeleně svítí.',
    icon: '🟢',
    image: `${ASSET_DIRS.itemIcons}sea_stone.png`,
    stackSize: 1,
    weight: 0.6,
    kind: 'quest',
  },
  captain_box_key: {
    displayName: 'Klíček od truhličky',
    description: 'Malý mosazný klíček, zelený od soli. Je na něm vyryto E. B.',
    icon: '🗝',
    stackSize: 1,
    weight: 0.1,
    kind: 'quest',
    spentFlag: 'captain_box_open',
  },
  crew_drawing: {
    displayName: 'Kresba posádky',
    description: 'Složený papír, na rozích ohmataný od častého otevírání.',
    icon: '🖼',
    image: `${ASSET_DIRS.itemIcons}crew_drawing.png`,
    stackSize: 1,
    weight: 0,
    kind: 'quest',
    reading: 'crew_drawing',
  },
  carpenter_hammer: {
    displayName: 'Třískovo kladivo',
    description: 'Poctivé tesařské kladivo. Je oslizlé a voní po něčem, co radši nechceš znát.',
    icon: '🔨',
    image: `${ASSET_DIRS.itemIcons}carpenter_hammer.png`,
    stackSize: 1,
    weight: 1,
    kind: 'quest',
  },
  lost_quiver: {
    displayName: 'Poštolčin toulec',
    description: 'Ošoupaný toulec s vypáleným dravcem na řemeni. Trochu páchne jeskyní.',
    icon: '🏹',
    image: `${ASSET_DIRS.itemIcons}quiver.png`,
    stackSize: 1,
    weight: 0.4,
    kind: 'quest',
  },
  lockpick: {
    displayName: 'Paklíč',
    description: 'Kousek ohnutého železa. Ve správné ruce je z něj každý klíč na světě.',
    icon: '🪝',
    image: `${ASSET_DIRS.itemIcons}lockpick.png`,
    stackSize: 20,
    weight: 0.05,
    kind: 'product',
    rarity: 'uncommon',
  },
  wood: {
    displayName: 'Dřevo',
    description: 'Ze dřeva se dá postavit skoro všechno. Skoro.',
    icon: '🪵',
    image: `${ASSET_DIRS.itemIcons}wood.png`,
    stackSize: 100,
    weight: 1,
    kind: 'raw',
    burnHours: 8,
  },
  stone: {
    displayName: 'Kámen',
    description: 'Tvrdý, těžký a ve správné ruce i užitečný.',
    icon: '🪨',
    image: `${ASSET_DIRS.itemIcons}stone.png`,
    stackSize: 100,
    weight: 1.5,
    kind: 'raw',
  },
  iron_ore: {
    displayName: 'Železná ruda',
    description: 'Rezavý šutr, co váží víc, než vypadá. Do železa mu ještě kus ohně chybí.',
    icon: '🟤',
    stackSize: 50,
    weight: 2,
    kind: 'raw',
    rarity: 'uncommon',
  },
  iron_bar: {
    displayName: 'Železný ingot',
    description: 'Z rezavého šutru poctivý kus železa. Teď už jen vymyslet, co s ním.',
    icon: '▰',
    stackSize: 50,
    weight: 1.5,
    kind: 'product',
    rarity: 'uncommon',
  },
  shell: {
    displayName: 'Mušle',
    description: 'Na ucho šumí moře. V batohu zabírá místo.',
    icon: '🐚',
    image: `${ASSET_DIRS.itemIcons}shell.png`,
    stackSize: 20,
    weight: 0.1,
    kind: 'raw',
  },
  berries: {
    displayName: 'Bobule',
    description: 'Červené, sladké a trochu trpké. Ptáci je jedí taky, a ti ještě létají.',
    icon: '🍒',
    image: `${ASSET_DIRS.itemIcons}berries.png`,
    stackSize: 100,
    weight: 0.05,
    kind: 'raw',
    food: { hunger: 2, thirst: 3, sound: 'eatMushroom', hold: { model: `${ASSET_DIRS.props}berries/berries.glb`, scale: 0.4, palm: true, curl: -1.2 } },
  },
  mushroom_tan: {
    displayName: 'Hnědá houba',
    description: 'Obyčejná, poctivá houba. Nejbezpečnější věc, co tu roste.',
    icon: '🍄',
    image: `${ASSET_DIRS.itemIcons}mushroom_tan.png`,
    stackSize: 100,
    weight: 0.1,
    kind: 'raw',
    food: { hunger: 4, sound: 'eatMushroom', hold: { decoration: 'mushroom_tan', scale: 0.25, grip: 0.2, thickness: 0.012 } },
  },
  mushroom_red: {
    displayName: 'Červená houba',
    description: 'Krásná, lesklá a jedovatá. Hlad zažene, ale za jakou cenu.',
    icon: '🍄',
    image: `${ASSET_DIRS.itemIcons}mushroom_red.png`,
    stackSize: 100,
    weight: 0.1,
    kind: 'raw',
    food: { hunger: 4, poison: { damage: 120, seconds: 10 }, sound: 'eatMushroom', hold: { decoration: 'mushroom_red', scale: 0.25, grip: 0.2, thickness: 0.012 } },
  },
  mushroom_glow: {
    displayName: 'Svítivá houba',
    description: 'V noci září jako malá lucerna. Prý po ní svítíš i ty. Nikdo to zatím nepotvrdil.',
    icon: '🍄',
    image: `${ASSET_DIRS.itemIcons}mushroom_glow.png`,
    stackSize: 100,
    weight: 0.1,
    kind: 'raw',
    food: { hunger: 4, sound: 'eatMushroom', hold: { decoration: 'mushroom_glow', scale: 0.22, grip: 0.2, thickness: 0.012 } },
  },
  coconut: {
    displayName: 'Kokos',
    description: 'Padá ze stromu jen tehdy, když se díváš jinam.',
    icon: '🥥',
    image: `${ASSET_DIRS.itemIcons}coconut.png`,
    stackSize: 20,
    weight: 0.8,
    kind: 'raw',
    food: { hunger: 5, thirst: 35, sound: 'eatCoconut', hold: { decoration: 'coconut', scale: 0.3, palm: true, curl: -1.2 } },
  },
  palm_leaf: {
    displayName: 'Palmový list',
    description: 'Velký, lehký a překvapivě pevný, když se stočí.',
    icon: '🌿',
    image: `${ASSET_DIRS.itemIcons}palm_leaf.png`,
    stackSize: 20,
    weight: 0.3,
    kind: 'raw',
  },
  twine: {
    displayName: 'Provázek',
    description: 'Stočená vlákna z palmového listu. Drží víc, než by člověk čekal.',
    icon: '🧵',
    image: `${ASSET_DIRS.itemIcons}twine.png`,
    stackSize: 50,
    weight: 0.1,
    kind: 'product',
  },
  rope: {
    displayName: 'Lano',
    description: 'Tři provázky spletené dohromady. Na tohle se už dá spolehnout.',
    icon: '🪢',
    image: `${ASSET_DIRS.itemIcons}rope.png`,
    stackSize: 20,
    weight: 0.4,
    kind: 'product',
    rarity: 'uncommon',
  },
  sharp_stone: {
    displayName: 'Ostrý kámen',
    description: 'Jedna hrana řeže, druhá se drží. Hlavně si je nepoplést.',
    icon: '🔪',
    image: `${ASSET_DIRS.itemIcons}sharp_stone.png`,
    stackSize: 20,
    weight: 0.3,
    kind: 'raw',
  },
  herb: {
    displayName: 'Léčivá bylina',
    description: 'Neptej se, co je v ní. Prostě to vypij.',
    icon: '🌿',
    image: `${ASSET_DIRS.itemIcons}herb.png`,
    stackSize: 10,
    weight: 0.05,
    kind: 'raw',
  },
  bull_root: {
    displayName: 'Býčí květ',
    description: 'Tuhý jako kanec a chutná podobně. Po jednom soustu máš chuť něco zvednout.',
    icon: '🫚',
    image: `${ASSET_DIRS.itemIcons}bull_root.png`,
    stackSize: 10,
    weight: 0.1,
    kind: 'raw',
    food: { attribute: 'strength', sound: 'eatMushroom', hold: { decoration: 'plant_bull_root', scale: 0.2, grip: 0.2, thickness: 0.012 } },
  },
  wind_orchid: {
    displayName: 'Větrná orchidej',
    description: 'Roste tam, kam se nikdo rozumný neškrábe. Nohy po ní samy našlapují lehčeji.',
    icon: '🌸',
    image: `${ASSET_DIRS.itemIcons}wind_orchid.png`,
    stackSize: 10,
    weight: 0.1,
    kind: 'raw',
    food: { attribute: 'agility', sound: 'eatMushroom', hold: { decoration: 'plant_wind_orchid', scale: 0.2, grip: 0.2, thickness: 0.012 } },
  },
  iron_lotus: {
    displayName: 'Železný lotos',
    description: 'Vyrůstá z bahna a přežije všechno. Teď to platí i o tobě o něco víc.',
    icon: '🪷',
    image: `${ASSET_DIRS.itemIcons}iron_lotus.png`,
    stackSize: 10,
    weight: 0.1,
    kind: 'raw',
    food: { attribute: 'endurance', sound: 'eatMushroom', hold: { decoration: 'plant_iron_lotus', scale: 0.2, grip: 0.2, thickness: 0.012 } },
  },
  moon_flower: {
    displayName: 'Měsíční květ',
    description: 'Svítí potmě a v hlavě po něm chvíli zvoní. Myšlenky jsou pak čistší.',
    icon: '🌼',
    image: `${ASSET_DIRS.itemIcons}moon_flower.png`,
    stackSize: 10,
    weight: 0.1,
    kind: 'raw',
    food: { attribute: 'intelligence', sound: 'eatMushroom', hold: { decoration: 'plant_moon_flower', scale: 0.25, grip: 0.2, thickness: 0.012 } },
  },
  plank: {
    displayName: 'Prkno',
    description: 'Kdysi bylo součástí něčeho většího. Ještě může být.',
    icon: '🪵',
    image: `${ASSET_DIRS.itemIcons}plank.png`,
    stackSize: 20,
    weight: 1.2,
    kind: 'raw',
  },
  stick: {
    displayName: 'Klacek',
    description: 'Filozoficky nejstarší zbraň lidstva.',
    icon: '🥢',
    image: `${ASSET_DIRS.itemIcons}stick.png`,
    stackSize: 100,
    weight: 0.6,
    kind: 'product',
    slot: 'weapon',
    burnHours: 2,
    durability: { uses: 40 },
  },
  greatsword: {
    displayName: 'Obouruční meč',
    description: 'Široká čepel s mosaznou záštitou. Jedním sekem zasáhne až tři protivníky.',
    icon: '⚔',
    image: `${ASSET_DIRS.itemIcons}greatsword.svg`,
    stackSize: 1,
    weight: 2.8,
    kind: 'product',
    rarity: 'rare',
    slot: 'weapon',
    durability: { uses: 450, repair: { cost: { iron_bar: 1 }, time: 6 } },
  },
  rusty_saber: {
    displayName: 'Rezavá pirátská šavle',
    description: 'Ostří už pamatuje lepší časy. Rez ale řeže taky.',
    icon: '🗡',
    image: `${ASSET_DIRS.itemIcons}rusty_saber.png`,
    stackSize: 1,
    weight: 1.4,
    kind: 'product',
    rarity: 'rare',
    slot: 'weapon',
    durability: { uses: 300, repair: { cost: { sharp_stone: 1 }, time: 5 } },
  },
  spear: {
    displayName: 'Kopí',
    description: 'Klacek, který se rozhodl být nebezpečnější. Mušle mu v tom pomohla.',
    icon: '🔱',
    image: `${ASSET_DIRS.itemIcons}spear.png`,
    stackSize: 1,
    weight: 1.1,
    kind: 'product',
    rarity: 'uncommon',
    slot: 'weapon',
    durability: { uses: 150, repair: { cost: { shell: 1, twine: 1 }, time: 4 } },
  },
  iron_spear: {
    displayName: 'Železné kopí',
    description: 'Takové nosí Kaimo. Mušle se můžou jít klouzat.',
    icon: '🔱',
    stackSize: 1,
    weight: 1.6,
    kind: 'product',
    rarity: 'rare',
    slot: 'weapon',
    durability: { uses: 350, repair: { cost: { iron_bar: 1 }, time: 6 } },
  },
  bow: {
    displayName: 'Luk',
    description: 'Ohnutá větev, která se pořád chce narovnat. Šíp jí v tom pomůže.',
    icon: '🏹',
    image: `${ASSET_DIRS.itemIcons}bow.png`,
    stackSize: 1,
    weight: 0.9,
    kind: 'product',
    slot: 'weapon',
    durability: { uses: 150, repair: { cost: { twine: 2 }, time: 4 } },
  },
  arrow: {
    displayName: 'Šíp',
    description: 'Rovný klacek s kamenem vpředu. Vrací se, jen když ho dojdeš sebrat.',
    icon: '➶',
    image: `${ASSET_DIRS.itemIcons}arrow.png`,
    model: `${ASSET_DIRS.props}arrow/arrow.glb`,
    stackSize: 50,
    weight: 0.05,
    kind: 'product',
    rarity: 'uncommon',
  },
  stone_axe: {
    displayName: 'Kamenná sekera',
    description: 'Klacek, kámen a trocha provázku. Stromy začínají znervózňovat.',
    icon: '🪓',
    image: `${ASSET_DIRS.itemIcons}stone_axe.png`,
    stackSize: 1,
    weight: 1.3,
    kind: 'product',
    slot: 'weapon',
    durability: { uses: 200, repair: { cost: { sharp_stone: 1, twine: 1 }, time: 4 } },
  },
  stone_pick: {
    displayName: 'Kamenný krumpáč',
    description: 'Balvany si myslely, že mají klid.',
    icon: '⛏',
    image: `${ASSET_DIRS.itemIcons}stone_pick.png`,
    stackSize: 1,
    weight: 1.6,
    kind: 'product',
    slot: 'weapon',
    durability: { uses: 150, repair: { cost: { stone: 2, twine: 1 }, time: 5 } },
  },
  iron_axe: {
    displayName: 'Železná sekera',
    description: 'Stromy už nejsou nervózní. Stromy jsou smířené.',
    icon: '🪓',
    image: `${ASSET_DIRS.itemIcons}iron_axe.png`,
    stackSize: 1,
    weight: 1.8,
    kind: 'product',
    rarity: 'rare',
    slot: 'weapon',
    replaces: 'stone_axe',
    durability: { uses: 450, repair: { cost: { iron_bar: 1 }, time: 6 } },
  },
  iron_pick: {
    displayName: 'Železný krumpáč',
    description: 'Železo, které chodí do skály pro další železo.',
    icon: '⛏',
    image: `${ASSET_DIRS.itemIcons}iron_pick.png`,
    stackSize: 1,
    weight: 2.1,
    kind: 'product',
    rarity: 'rare',
    slot: 'weapon',
    replaces: 'stone_pick',
    durability: { uses: 400, repair: { cost: { iron_bar: 1 }, time: 6 } },
  },
  torch: {
    displayName: 'Pochodeň',
    description: 'Svítí, hřeje a občas zapálí víc, než chceš.',
    icon: '🔥',
    image: `${ASSET_DIRS.itemIcons}torch.png`,
    stackSize: 5,
    weight: 0.7,
    kind: 'tool',
    rarity: 'uncommon',
    durability: { hours: 6 },
  },
  meat: {
    displayName: 'Maso',
    description: 'Syrové. Oheň tomu dodá ten správný lesk.',
    icon: '🥩',
    image: `${ASSET_DIRS.itemIcons}meat.png`,
    stackSize: 20,
    weight: 0.5,
    kind: 'raw',
  },
  raw_fish: {
    displayName: 'Syrová ryba',
    description: 'Ještě se třpytí. Bez ohně se nejí, leda bys byl racek.',
    icon: '🐟',
    image: `${ASSET_DIRS.itemIcons}raw_fish.png`,
    stackSize: 20,
    weight: 0.4,
    kind: 'raw',
  },
  koa_egg: {
    displayName: "Vejce Koa'tiki",
    description: 'Těžké, kropenaté a pořád teplé. Matka o něm ví.',
    icon: '🥚',
    image: `${ASSET_DIRS.itemIcons}koa_egg.png`,
    stackSize: 10,
    weight: 0.4,
    kind: 'raw',
  },
  cooked_meat: {
    displayName: 'Pečené maso',
    description: 'Zvenku křupavé, uvnitř šťavnaté. Konečně něco, co nekouše zpátky.',
    icon: '🍖',
    image: `${ASSET_DIRS.itemIcons}cooked_meat.png`,
    stackSize: 20,
    weight: 0.4,
    kind: 'product',
    food: { hunger: 60, buff: 'meal_strength', sound: 'eatMeat', hold: { model: `${ASSET_DIRS.props}meat/meat_cooked.glb`, scale: 0.11, grip: 0.0, thickness: 0.014 } },
  },
  meat_stew: {
    displayName: 'Bručounův guláš',
    description: 'Maso, houby, byliny a vejce Koa\'tiki povařené v kokosové misce. Hustý, voňavý a ani trochu nesmrdí rybou.',
    icon: '🍲',
    image: `${ASSET_DIRS.itemIcons}meat_stew.png`,
    stackSize: 5,
    weight: 0.5,
    kind: 'product',
    food: { hunger: 100, thirst: 10, buff: 'meal_strength', sound: 'eatEgg', hold: { ...BOWL_HOLD, model: `${ASSET_DIRS.props}meat_stew/meat_stew.glb` } },
  },
  pirate_skewer: {
    displayName: 'Pirátský špíz',
    description: 'Maso, houba, maso, houba, maso. Pořadí se nesmí splést, jinak je to prý smůla na celý týden.',
    icon: '🍢',
    image: `${ASSET_DIRS.itemIcons}pirate_skewer.png`,
    stackSize: 5,
    weight: 0.35,
    kind: 'product',
    food: { hunger: 75, buff: 'meal_fight', sound: 'eatMeat', hold: { ...SKEWER_HOLD, model: `${ASSET_DIRS.props}pirate_skewer/pirate_skewer.glb` } },
  },
  scrambled_eggs: {
    displayName: 'Smaženice',
    description: 'Vejce Koa\'tiki s houbami. Jedno stačí i pro dva, ale kdo by se dělil.',
    icon: '🍳',
    image: `${ASSET_DIRS.itemIcons}scrambled_eggs.png`,
    stackSize: 5,
    weight: 0.5,
    kind: 'product',
    food: { hunger: 75, buff: 'meal_guard', sound: 'eatEgg', hold: { ...BOWL_HOLD, model: `${ASSET_DIRS.props}scrambled_eggs/scrambled_eggs.glb` } },
  },
  fish_soup: {
    displayName: 'Rybí polévka',
    description: 'Ocas kouká ven schválně. Aby bylo vidět, že Bručoun na rybách nešetří.',
    icon: '🐟',
    image: `${ASSET_DIRS.itemIcons}fish_soup.png`,
    stackSize: 5,
    weight: 0.6,
    kind: 'product',
    food: { hunger: 90, thirst: 25, buff: 'meal_endurance', sound: 'eatEgg', hold: { ...BOWL_HOLD, model: `${ASSET_DIRS.props}fish_soup/fish_soup.glb` } },
  },
  berry_meat: {
    displayName: 'Maso na bobulích',
    description: 'Sladké, slané a trochu lepkavé. Bručoun tvrdí, že je to recept od babičky. Babička prý byla taky pirát.',
    icon: '🍖',
    image: `${ASSET_DIRS.itemIcons}berry_meat.png`,
    stackSize: 5,
    weight: 0.7,
    kind: 'product',
    food: { hunger: 90, buff: 'meal_feast', sound: 'eatMeat', hold: { ...BOWL_HOLD, model: `${ASSET_DIRS.props}berry_meat/berry_meat.glb` } },
  },
  berry_pie: {
    displayName: 'Bobulový koláč',
    description: 'Jediná věc na ostrově, kvůli které se piráti přestali hádat. Asi na pět minut.',
    icon: '🥧',
    image: `${ASSET_DIRS.itemIcons}berry_pie.png`,
    stackSize: 5,
    weight: 0.5,
    kind: 'product',
    food: { hunger: 70, thirst: 10, buff: 'meal_sweet', sound: 'eatMushroom', hold: { ...BOWL_HOLD, scale: 1, model: `${ASSET_DIRS.props}berry_pie/berry_pie.glb` } },
  },
  rat_tail_skewer: {
    displayName: 'Krysí ocásky na klacku',
    description: 'Křupou. Radši nepřemýšlej proč.',
    icon: '🐀',
    image: `${ASSET_DIRS.itemIcons}rat_tail_skewer.png`,
    stackSize: 5,
    weight: 0.2,
    kind: 'product',
    food: { hunger: 30, sound: 'eatMeat', hold: { ...SKEWER_HOLD, model: `${ASSET_DIRS.props}rat_tail_skewer/rat_tail_skewer.glb` } },
  },
  glow_soup: {
    displayName: 'Svítící polévka',
    description: 'Kdo ji sní, chvíli svítí. Tak konečně je to potvrzené.',
    icon: '🍲',
    image: `${ASSET_DIRS.itemIcons}glow_soup.png`,
    stackSize: 5,
    weight: 0.6,
    kind: 'product',
    rarity: 'uncommon',
    food: { hunger: 60, thirst: 20, buff: 'meal_glow', sound: 'eatEgg', hold: { ...BOWL_HOLD, model: `${ASSET_DIRS.props}glow_soup/glow_soup.glb` } },
  },
  berry_juice: {
    displayName: 'Bobulová šťáva',
    description: 'Studená, sladká a barví zuby. Zazátkovaná vydrží i cestu přes celý ostrov.',
    icon: '🧃',
    image: `${ASSET_DIRS.itemIcons}berry_juice.png`,
    stackSize: 5,
    weight: 0.85,
    kind: 'product',
    food: { thirst: 60, buff: 'drink_fresh', leaves: 'water_bottle_empty', sound: 'drinkGulp', openSound: 'corkPop', swig: true, hold: { ...BOTTLE_HOLD, model: `${ASSET_DIRS.props}berry_juice/berry_juice.glb` } },
  },
  herb_tea: {
    displayName: 'Bylinkový čaj',
    description: 'Voní jako louka po dešti. Chutná, no, taky jako louka po dešti.',
    icon: '🍵',
    image: `${ASSET_DIRS.itemIcons}herb_tea.png`,
    stackSize: 5,
    weight: 0.85,
    kind: 'product',
    food: { thirst: 50, buff: 'drink_tea', leaves: 'water_bottle_empty', sound: 'drinkGulp', openSound: 'corkPop', swig: true, hold: { ...BOTTLE_HOLD, model: `${ASSET_DIRS.props}herb_tea/herb_tea.glb` } },
  },
  grog: {
    displayName: 'Námořnický grog',
    description: 'Rum, voda a bobule. Rozum zůstane, odvaha taky.',
    icon: '🍹',
    image: `${ASSET_DIRS.itemIcons}grog.png`,
    stackSize: 5,
    weight: 0.85,
    kind: 'product',
    rarity: 'uncommon',
    food: { thirst: 45, buff: 'drink_grog', leaves: 'water_bottle_empty', sound: 'drinkGulp', openSound: 'corkPop', swig: true, hold: { ...BOTTLE_HOLD, model: `${ASSET_DIRS.props}grog/grog.glb` } },
  },
  berry_coconut: {
    displayName: 'Kokos s bobulemi',
    description: 'Kokosové mléko s bobulemi, rovnou ze skořápky. Chybí jen houpací síť.',
    icon: '🥥',
    image: `${ASSET_DIRS.itemIcons}berry_coconut.png`,
    stackSize: 5,
    weight: 0.7,
    kind: 'product',
    food: { thirst: 50, buff: 'drink_coconut', sound: 'eatCoconut', hold: { ...BOWL_HOLD, model: `${ASSET_DIRS.props}berry_coconut/berry_coconut.glb` } },
  },
  giant_fish: {
    displayName: 'Stará Bába',
    description: 'Ryba velká jako… no, jako půl člunu. Kouká na tebe, jako bys jí dlužil peníze. Ukecanec ji musí vidět.',
    icon: '🐟',
    image: `${ASSET_DIRS.fishIcons}fish_green.png`,
    stackSize: 1,
    weight: 14,
    kind: 'quest',
    rarity: 'rare',
  },
  fishing_rod: {
    displayName: 'Rybářský prut',
    description: 'Rovný klacek, provázek a háček z mušle. Vezmi ho do ruky a klikni na hlubší vodu. Ryby si ho budou pamatovat, tedy ty, co utečou.',
    icon: '🎣',
    image: `${ASSET_DIRS.itemIcons}fishing_rod.png`,
    stackSize: 1,
    weight: 0.8,
    kind: 'product',
    slot: 'weapon',
    durability: { uses: 60, repair: { cost: { twine: 2 }, time: 4 } },
  },
  fishing_bait: {
    displayName: 'Návnada',
    description: 'Kroutí se to a voní to po mase. Nahodí se sama, když ji máš u sebe. Ryby berou dřív a větší.',
    icon: '🪱',
    image: `${ASSET_DIRS.itemIcons}fishing_bait.png`,
    stackSize: 30,
    weight: 0.05,
    kind: 'product',
    use: 'tool',
  },
  cooked_fish: {
    displayName: 'Pečená ryba',
    description: 'Upečená na rožni, kůrčička křupe. Kosti si vyber sám.',
    icon: '🐠',
    image: `${ASSET_DIRS.itemIcons}cooked_fish.png`,
    stackSize: 20,
    weight: 0.35,
    kind: 'product',
    food: { hunger: 45, sound: 'eatMeat', hold: { model: `${ASSET_DIRS.props}cooked_fish/cooked_fish.glb`, scale: 0.75, grip: 0.15, thickness: 0.006, sideBite: 0.47, biteDepth: 0.029 } },
  },
  cooked_egg: {
    displayName: 'Pečené vejce',
    description: 'Upečené ve skořápce, v popelu. Matka se to radši nedozví.',
    icon: '🥚',
    image: `${ASSET_DIRS.itemIcons}cooked_egg.png`,
    stackSize: 10,
    weight: 0.35,
    kind: 'product',
    food: { hunger: 35, thirst: 3, buff: 'meal_vigor', sound: 'eatEgg', hold: { model: `${ASSET_DIRS.props}cooked_egg/cooked_egg.glb`, scale: 0.27, palm: true, curl: -1.2, turn: 0.5, thumbward: 0.015, at: 0.72 } },
  },
  roast_mushroom: {
    displayName: 'Opečené houby',
    description: 'Na klacku nad ohněm. Voní líp, než chutnají.',
    icon: '🍢',
    image: `${ASSET_DIRS.itemIcons}roast_mushroom.png`,
    stackSize: 10,
    weight: 0.25,
    kind: 'product',
    food: { hunger: 35, buff: 'meal_mending', sound: 'eatMushroom', hold: { ...SKEWER_HOLD, biteDepth: 0.027, model: `${ASSET_DIRS.props}roast_mushroom/roast_mushroom.glb` } },
  },
  rum: {
    displayName: 'Rum',
    description: 'Zelená láhev, na dně ještě pár loků. Zahřeje a trochu spraví náladu.',
    icon: '🍾',
    image: `${ASSET_DIRS.itemIcons}rum.png`,
    stackSize: 10,
    weight: 0.6,
    kind: 'product',
    rarity: 'uncommon',
    food: { thirst: 5, buff: 'drink_courage', sound: 'drinkGulp', openSound: 'corkPop', swig: true, hold: { model: `${ASSET_DIRS.props}pirate/bottle_green.glb`, scale: 0.42, grip: 0.73, thickness: 0.025, neck: 0.61, twist: -1.78, tilt: [-1.42, 0.08], wrist: [0.11, -0.3, 0], fingers: [0.93, 0.97, 0.88, 0.65], ahead: 0.22, above: 0.19 } },
  },
  coconut_bowl: {
    displayName: 'Kokosová miska',
    description: 'Půlka kokosu bez kokosu. Teď se do ní dá něco dát.',
    icon: '🥥',
    image: `${ASSET_DIRS.itemIcons}coconut_bowl.png`,
    stackSize: 10,
    weight: 0.2,
    kind: 'product',
  },
  herb_paste: {
    displayName: 'Bylinková pasta',
    description: 'Rozmačkané byliny v mušli. Chutná přesně tak, jak vypadá, ale hojí.',
    icon: '🌿',
    image: `${ASSET_DIRS.itemIcons}herb_paste.png`,
    stackSize: 10,
    weight: 0.15,
    kind: 'product',
    rarity: 'uncommon',
    food: { heal: 100, perSecond: 10, hunger: 3, medicine: { seconds: 2.5, curesPoison: true, stopsBleeding: true }, sound: 'eatEgg', hold: { model: `${ASSET_DIRS.props}herb_paste/herb_paste.glb`, scale: 1, palm: true, curl: -0.4 } },
  },
  herb_mash: {
    displayName: 'Léčivá kaše',
    description: 'Byliny povařené v kokosové misce. Zelená, hustá a zázračná.',
    icon: '🥣',
    image: `${ASSET_DIRS.itemIcons}herb_mash.png`,
    stackSize: 5,
    weight: 0.4,
    kind: 'product',
    rarity: 'uncommon',
    food: { heal: 225, perSecond: 12.5, thirst: 5, medicine: { seconds: 3.5, curesPoison: true, stopsBleeding: true }, sound: 'eatEgg', hold: { model: `${ASSET_DIRS.props}herb_mash/herb_mash.glb`, scale: 1, palm: true, curl: -0.8 } },
  },
  water_bottle: {
    displayName: 'Láhev s vodou',
    description: 'Čistá voda na cestu. Na ostrově obklopeném mořem má větší cenu než zlato.',
    icon: '💧',
    image: `${ASSET_DIRS.itemIcons}water_bottle.png`,
    stackSize: 5,
    weight: 0.8,
    kind: 'product',
    rarity: 'uncommon',
    food: { thirst: 45, leaves: 'water_bottle_empty', sound: 'drinkGulp', openSound: 'corkPop', swig: true, hold: { ...BOTTLE_HOLD, model: `${ASSET_DIRS.props}water_bottle/water_bottle.glb` } },
  },
  water_bottle_empty: {
    displayName: 'Prázdná láhev',
    description: 'Poctivé sklo, dobrá zátka a uvnitř nic. To se dá u každého potoka napravit.',
    icon: '🍶',
    image: `${ASSET_DIRS.itemIcons}water_bottle_empty.png`,
    stackSize: 5,
    weight: 0.3,
    kind: 'product',
    rarity: 'uncommon',
    fillsTo: 'water_bottle',
    hold: { ...BOTTLE_HOLD, model: `${ASSET_DIRS.props}water_bottle/water_bottle_empty.glb` },
  },
  healing_potion_small: {
    ...POTION,
    displayName: 'Malý léčivý lektvar',
    description: 'Lahvička na jeden hlt. Třpytí se, jako by v ní někdo utopil hvězdu. Malou.',
    image: `${ASSET_DIRS.itemIcons}healing_potion_small.png`,
    weight: 0.15,
    rarity: 'uncommon',
    food: { ...POTION_FOOD, heal: 150, hold: { ...POTION_HOLD, model: `${ASSET_DIRS.props}potion/potion_red_small.glb`, grip: 0.774, neck: 0.672, thickness: 0.017 } },
  },
  healing_potion: {
    ...POTION,
    displayName: 'Léčivý lektvar',
    description: 'Baculatá lahvička, která sama slabě červeně září. Jeden lok a rány se zatáhnou, než stihneš zaklít.',
    image: `${ASSET_DIRS.itemIcons}healing_potion.png`,
    weight: 0.3,
    rarity: 'rare',
    food: { ...POTION_FOOD, heal: 300, hold: { ...POTION_HOLD, model: `${ASSET_DIRS.props}potion/potion_red.glb`, grip: 0.73, neck: 0.61 } },
  },
  healing_potion_large: {
    ...POTION,
    displayName: 'Velký léčivý lektvar',
    description: 'Široká baňka plná třpytu, který se nikdy neusadí. Postaví na nohy i toho, kdo už si vybíral hrob.',
    image: `${ASSET_DIRS.itemIcons}healing_potion_large.png`,
    weight: 0.6,
    rarity: 'rare',
    food: { ...POTION_FOOD, heal: 600, hold: { ...POTION_HOLD, model: `${ASSET_DIRS.props}potion/potion_red_large.glb`, grip: 0.78, neck: 0.682 } },
  },
  swift_potion: {
    ...POTION,
    displayName: 'Vítr v patách',
    description: 'Modrá, studená a pořád v pohybu. Nohy po ní běží napřed, zbytek těla je dohání.',
    image: `${ASSET_DIRS.itemIcons}swift_potion.png`,
    weight: 0.3,
    rarity: 'rare',
    food: { ...POTION_DRINK, buff: 'potion_swift', hold: { ...POTION_HOLD, model: `${ASSET_DIRS.props}potion/potion_blue.glb`, grip: 0.73, neck: 0.61 } },
  },
  antidote_potion: {
    ...POTION,
    displayName: 'Protijed',
    description: 'Zelený jako Kvakoun a voní ještě hůř. Morgana říká, že na tom je celé to tajemství.',
    image: `${ASSET_DIRS.itemIcons}antidote_potion.png`,
    weight: 0.3,
    rarity: 'rare',
    food: { ...POTION_DRINK, buff: 'potion_antidote', curesPoison: true, hold: { ...POTION_HOLD, model: `${ASSET_DIRS.props}potion/potion_green.glb`, grip: 0.754, neck: 0.647 } },
  },
  rage_potion: {
    ...POTION,
    displayName: 'Lektvar zuřivosti',
    description: 'Fialový lok, po kterém máš chuť praštit i do skály. Skála vyhraje, goblin spíš ne.',
    image: `${ASSET_DIRS.itemIcons}rage_potion.png`,
    weight: 0.3,
    rarity: 'rare',
    food: { ...POTION_DRINK, buff: 'potion_rage', hold: { ...POTION_HOLD, model: `${ASSET_DIRS.props}potion/potion_violet.glb`, grip: 0.754, neck: 0.647 } },
  },
  scroll_magic_armor: {
    displayName: 'Svitek magické zbroje',
    description: 'Ohmataný goblinský svitek plný klikyháků. Stačí je přečíst nahlas a kolem těla se roztočí světélka.',
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}scroll_magic_armor.png`,
    stackSize: 10,
    weight: 0.05,
    kind: 'scroll',
    rarity: 'rare',
    spell: 'magic_armor',
    read: { seconds: 2.5, hold: SPELL_SCROLL_HOLD },
  },
  scroll_magic_light: {
    displayName: 'Svitek světla',
    description: 'Svitek, který ve tmě sám slabě modrá. Kdo ho přečte, nemusí nosit pochodeň.',
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}scroll_magic_light.png`,
    stackSize: 10,
    weight: 0.05,
    kind: 'scroll',
    rarity: 'rare',
    spell: 'magic_light',
    read: { seconds: 2, hold: SPELL_SCROLL_HOLD },
  },
  scroll_sixth_sense: {
    displayName: 'Svitek šestého smyslu',
    description: 'Uprostřed je namalované oko. Zdá se, že tě sleduje, i když se díváš jinam.',
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}scroll_sixth_sense.png`,
    stackSize: 10,
    weight: 0.05,
    kind: 'scroll',
    rarity: 'rare',
    spell: 'sixth_sense',
    read: { seconds: 2, hold: SPELL_SCROLL_HOLD },
  },
  scroll_fire_arrow: {
    displayName: 'Svitek ohnivého šípu',
    description: 'Okraje má ožehlé a ještě hřeje. Goblinský šaman ho zjevně neměl rád u těla.',
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}scroll_fire_arrow.png`,
    stackSize: 10,
    weight: 0.05,
    kind: 'scroll',
    rarity: 'rare',
    spell: 'fire_arrow',
  },
  scroll_ice_arrow: {
    displayName: 'Svitek ledového šípu',
    description: 'Studí do prstů i na poledním slunci. Na okrajích se drží jinovatka.',
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}scroll_ice_arrow.png`,
    stackSize: 10,
    weight: 0.05,
    kind: 'scroll',
    rarity: 'rare',
    spell: 'ice_arrow',
  },
  scroll_chain_lightning: {
    displayName: 'Svitek řetězového blesku',
    description: 'Když ho rozbalíš, vstanou ti vlasy. Číst ho za bouřky by chtěl jen blázen.',
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}scroll_chain_lightning.png`,
    stackSize: 10,
    weight: 0.05,
    kind: 'scroll',
    rarity: 'rare',
    spell: 'chain_lightning',
  },
  turtle_shell: {
    displayName: 'Krunýř',
    description: 'Bývalý majitel už ho nepotřebuje.',
    icon: '🐢',
    image: `${ASSET_DIRS.itemIcons}turtle_shell.png`,
    stackSize: 20,
    weight: 1.2,
    kind: 'raw',
  },
  leather: {
    displayName: 'Kůže',
    description: 'Stažená zvířecí kůže, tuhá a ještě neočištěná. Komu patřila, už se nepozná.',
    icon: '🟫',
    image: `${ASSET_DIRS.itemIcons}leather.png`,
    stackSize: 20,
    weight: 0.6,
    kind: 'raw',
  },
  rat_claw: {
    displayName: 'Krysí drápy',
    description: 'Špinavé a ostré. Neškrábej se jimi v uchu.',
    icon: '🐾',
    image: `${ASSET_DIRS.itemIcons}rat_claw.png`,
    stackSize: 20,
    weight: 0.05,
    kind: 'raw',
  },
  rat_tail: {
    displayName: 'Krysí ocásek',
    description: 'Růžový, holý a pořád trochu cuká. Někdo to prý sbírá.',
    icon: '🐀',
    image: `${ASSET_DIRS.itemIcons}rat_tail.png`,
    stackSize: 20,
    weight: 0.05,
    kind: 'raw',
  },
  koa_feather: {
    displayName: 'Pestré pero',
    description: "Z ocasu Koa'tiki. Pták bez něj vypadal mnohem míň důležitě.",
    icon: '🪶',
    image: `${ASSET_DIRS.itemIcons}koa_feather.png`,
    stackSize: 20,
    weight: 0.02,
    kind: 'raw',
  },
  toad_gland: {
    displayName: 'Jedová žláza',
    description: 'Plná zelené břečky. Hlavně nemačkat.',
    icon: '🟢',
    image: `${ASSET_DIRS.itemIcons}toad_gland.png`,
    stackSize: 20,
    weight: 0.2,
    kind: 'raw',
    rarity: 'uncommon',
  },
  toad_horn: {
    displayName: 'Růžek kvakouna',
    description: 'Vroubkovaný růžek z čela. Mast z něj prý pomáhá na všechno. Říká ten, kdo ji prodává.',
    icon: '📯',
    image: `${ASSET_DIRS.itemIcons}toad_horn.png`,
    stackSize: 20,
    weight: 0.15,
    kind: 'raw',
    rarity: 'rare',
  },
  sand_shell: {
    displayName: 'Kus krunýře běsa',
    description: 'Ostnatý, lehký a tvrdý jako kámen. Písek z něj nevysypeš nikdy.',
    icon: '🐚',
    image: `${ASSET_DIRS.itemIcons}sand_shell.png`,
    stackSize: 20,
    weight: 0.5,
    kind: 'raw',
  },
  black_pearl: {
    displayName: 'Černá perla',
    description: 'Starý běs ji kdysi spolkl i s majitelem. Majitel se nenašel.',
    icon: '⚫',
    image: `${ASSET_DIRS.itemIcons}black_pearl.png`,
    stackSize: 20,
    weight: 0.05,
    kind: 'raw',
    rarity: 'rare',
  },
  boar_tusk: {
    displayName: 'Kančí kel',
    description: 'Zažloutlý a ostrý. Lepší v batohu než ve stehně.',
    icon: '🦷',
    image: `${ASSET_DIRS.itemIcons}boar_tusk.png`,
    stackSize: 20,
    weight: 0.3,
    kind: 'raw',
  },
  goblin_trinket: {
    displayName: 'Goblinská cetka',
    description: 'Zuby, korálky a kost na provázku. U goblinů vrchol elegance.',
    icon: '📿',
    image: `${ASSET_DIRS.itemIcons}goblin_trinket.png`,
    stackSize: 20,
    weight: 0.1,
    kind: 'raw',
    rarity: 'uncommon',
  },
  bamboo_dart: {
    displayName: 'Bambusová šipka',
    description: 'Zelená špička, červený chomáč. Bez foukačky jen velmi nebezpečné párátko.',
    icon: '🎋',
    image: `${ASSET_DIRS.itemIcons}bamboo_dart.png`,
    stackSize: 20,
    weight: 0.02,
    kind: 'raw',
  },
  carved_bone: {
    displayName: 'Popsaná kost',
    description: 'Šamanovy klikyháky rudou barvou. Buď kletba, nebo recept na polévku.',
    icon: '🦴',
    image: `${ASSET_DIRS.itemIcons}carved_bone.png`,
    stackSize: 20,
    weight: 0.4,
    kind: 'raw',
    rarity: 'rare',
  },
  sand_belt: {
    displayName: 'Opasek písečného běsa',
    description: 'Z pleteného opasku visí dva široké pláty krunýře. Každý kryje jedno stehno.',
    icon: '🛡️',
    image: `${ASSET_DIRS.itemIcons}sand_belt.png`,
    stackSize: 1,
    weight: 1.3,
    kind: 'wear',
    slot: 'legs',
    bonus: { armor: 12 },
    wear: {
      fitted: `${ASSET_DIRS.characters}castaway/outfit/sand_belt.glb`, hipGap: 0.035,
      underCoat: { waist: 0.042, plates: 0.085, plateTop: 0.93, buckle: 0.045 },
    },
  },
  sand_chest: {
    displayName: 'Hrudní plát písečného běsa',
    description: 'Ostnatý plát s nárameníky. Na zádech ho drží zkřížené pásy z palmových listů.',
    icon: '🥋',
    image: `${ASSET_DIRS.itemIcons}sand_chest.png`,
    stackSize: 1,
    weight: 2.2,
    kind: 'wear',
    slot: 'chest',
    bonus: { armor: 17 },
    wear: { fitted: `${ASSET_DIRS.characters}castaway/outfit/sand_chest.glb`, backGap: 0.035 },
  },
  sand_helmet: {
    displayName: 'Přilba písečného běsa',
    description: 'Pletený lem drží krunýř nad očima. Ostny míří vzhůru.',
    icon: '⛑',
    image: `${ASSET_DIRS.itemIcons}sand_helmet.png`,
    stackSize: 1,
    weight: 0.7,
    kind: 'wear',
    slot: 'head',
    bonus: { armor: 8 },
    wear: { model: `${ASSET_DIRS.props}sand_helmet/sand_helmet.glb`, width: 0.27, seat: 0.37, forward: -0.02, yaw: 0 },
  },
  sand_greave: {
    displayName: 'Holenní chrániče písečného běsa',
    description: 'Dva pláty krunýře stažené palmovým výpletem. Od kotníků až pod kolena.',
    icon: '🥾',
    image: `${ASSET_DIRS.itemIcons}sand_greave.png`,
    stackSize: 1,
    weight: 1,
    kind: 'wear',
    slot: 'feet',
    bonus: { armor: 8 },
    wear: { model: `${ASSET_DIRS.props}sand_greave/sand_greave.glb`, shins: true },
  },
  sand_bracer: {
    displayName: 'Nátepníky písečného běsa',
    description: 'Ostnaté pláty krunýře drží na předloktí výplet z palmových listů.',
    icon: '🛡️',
    image: `${ASSET_DIRS.itemIcons}sand_bracer.png`,
    stackSize: 1,
    weight: 0.9,
    kind: 'wear',
    slot: 'hands',
    bonus: { armor: 5 },
    wear: { model: `${ASSET_DIRS.props}sand_bracer/sand_bracer.glb`, forearms: true },
  },
  pirate_hat: {
    displayName: 'Pirátský klobouk',
    description: 'Nezaručuje loď, posádku ani poklad.',
    icon: '🎩',
    image: `${ASSET_DIRS.itemIcons}pirate_hat.png`,
    stackSize: 1,
    weight: 0.3,
    kind: 'wear',
    slot: 'head',
    bonus: { armor: 4 },
    wear: { model: `${ASSET_DIRS.props}pirate_hat/pirate_hat.glb`, width: 0.48, seat: 0.62, forward: 0.03, yaw: 0 },
  },
  pirate_coat: {
    displayName: 'Pirátský kabát',
    description: 'Kapitán ho už nepotřebuje. Díry jsou v ceně.',
    icon: '🧥',
    image: `${ASSET_DIRS.itemIcons}pirate_coat.png`,
    stackSize: 1,
    weight: 1.5,
    kind: 'wear',
    slot: 'chest',
    bonus: { armor: 10 },
    wear: {
      fitted: `${ASSET_DIRS.characters}castaway/outfit/pirate_coat.glb`, hipGap: 0.1, hipTilt: 0.05, backGap: 0.025,
      longSleeves: true, coversBelt: true,
    },
  },
  pirate_pants: {
    displayName: 'Pirátské kalhoty',
    description: 'Pruhy prý odhánějí žraloky. Nikdo to neověřil.',
    icon: '👖',
    image: `${ASSET_DIRS.itemIcons}pirate_pants.png`,
    stackSize: 1,
    weight: 0.6,
    kind: 'wear',
    slot: 'legs',
    bonus: { armor: 7 },
    wear: { fitted: `${ASSET_DIRS.characters}castaway/outfit/pirate_pants.glb` },
  },
  pirate_boots: {
    displayName: 'Pirátské boty',
    description: 'Ošoupané, ale pořád lepší než ostré mušle pod bosou nohou.',
    icon: '🥾',
    image: `${ASSET_DIRS.itemIcons}pirate_boots.png`,
    stackSize: 1,
    weight: 1,
    kind: 'wear',
    slot: 'feet',
    bonus: { armor: 4 },
    wear: { fitted: `${ASSET_DIRS.characters}castaway/outfit/pirate_boots.glb` },
  },
  captain_ring: {
    displayName: 'Kapitánův prsten',
    description: 'Zlatý kroužek se zeleným kamenem. Uvnitř je vyryto E. B.',
    icon: '💍',
    image: `${ASSET_DIRS.itemIcons}captain_ring.png`,
    rarity: 'rare',
    stackSize: 1,
    weight: 0.1,
    kind: 'wear',
    slot: 'ring',
    bonus: { stamina: 15 },
  },
  castaway_charm: {
    displayName: 'Trosečníkův talisman',
    description: 'Uzlík provázku a kosti. Kdo ho nosil, seděl u ohně dlouho.',
    icon: '📿',
    image: `${ASSET_DIRS.itemIcons}castaway_charm.png`,
    named: true,
    stackSize: 1,
    weight: 0.1,
    kind: 'wear',
    slot: 'amulet',
    bonus: { fireRegen: 4 },
  },
  toad_amulet: {
    displayName: 'Ropuší amulet',
    description: 'Kvakouni po něm koukají. Jako by jim něco připomínal.',
    icon: '📿',
    image: `${ASSET_DIRS.itemIcons}toad_amulet.png`,
    named: true,
    stackSize: 1,
    weight: 0.2,
    kind: 'wear',
    slot: 'amulet',
    bonus: { poisonGuard: 50 },
  },
  blue_heart_ring: {
    displayName: 'Prsten Modrého srdce',
    description: 'Kámen v něm nikdy nezhasne. Zkoušel to už někdo před tebou.',
    icon: '💍',
    image: `${ASSET_DIRS.itemIcons}blue_heart_ring.png`,
    named: true,
    stackSize: 1,
    weight: 0.1,
    kind: 'wear',
    slot: 'ring',
    bonus: { nightGlow: 9 },
  },
  dead_ring: {
    displayName: 'Umrlčí prsten',
    description: 'Studí, dokud něco nezemře. Pak na chvíli zahřeje.',
    icon: '💍',
    image: `${ASSET_DIRS.itemIcons}dead_ring.png`,
    named: true,
    stackSize: 1,
    weight: 0.1,
    kind: 'wear',
    slot: 'ring',
    bonus: { killHeal: 25 },
  },
  shell_amulet: {
    displayName: 'Amulet z mušlí',
    description: 'Prý chrání před mořem. Moře se k tomu zatím nevyjádřilo.',
    icon: '📿',
    image: `${ASSET_DIRS.itemIcons}shell_amulet.png`,
    stackSize: 5,
    weight: 0.4,
    kind: 'wear',
    slot: 'amulet',
    bonus: { defense: 1 },
    wear: {
      model: `${ASSET_DIRS.shells}shell_fan.glb`,
      neck: {
        width: 0.085, drop: 0.17, curve: 0.9, nape: 0.01, radius: 0.005, color: [0.5, 0.36, 0.2], spread: 0.6, face: 0.15,
        charms: [
          { model: `${ASSET_DIRS.shells}shell_fan.glb`, at: 0, size: 0.075 },
          { model: `${ASSET_DIRS.shells}shell_fan.glb`, at: -24, size: 0.05 },
          { model: `${ASSET_DIRS.shells}shell_fan.glb`, at: 24, size: 0.05 },
          { model: `${ASSET_DIRS.shells}shell_conch.glb`, at: -40, size: 0.05, along: 'x' },
          { model: `${ASSET_DIRS.shells}shell_conch.glb`, at: 40, size: 0.05, along: 'x' },
        ],
        featherImage: `${ASSET_DIRS.itemIcons}koa_feather.png`,
        feathers: [{ at: -8, size: 0.13, lean: -0.45 }, { at: 8, size: 0.13, lean: 0.45 }],
      },
    },
  },
  quiver: {
    displayName: 'Toulec',
    description: 'Pletený z palmových vláken a tenkého bambusu. Šíp je po ruce dřív, než na něj pomyslíš.',
    icon: '🏹',
    image: `${ASSET_DIRS.itemIcons}quiver.png`,
    stackSize: 1,
    weight: 0.4,
    kind: 'wear',
    slot: 'accessory',
    bowReload: 0.8,
    wear: {
      model: `${ASSET_DIRS.props}quiver/quiver.glb`,
      back: { out: 0.16, drop: -0.12, side: 0, tilt: -0.4, lean: 0.07, hang: 0.6, strap: { ...BACK_ROPE, tilt: 0.96 } },
      ammo: 'arrow',
      arrows: 6,
    },
  },
  turtle_shield: {
    displayName: 'Želví štít',
    description: `Krunýř kajmanky s provázkovými řemínky. V ruce má ${TURTLE_SHIELD_BLOCK * 100}% šanci zablokovat zásah zepředu. S pochodní visí na zádech a nechrání. S obouruční zbraní ani lukem ho nasadit nejde.`,
    icon: '🛡',
    image: `${ASSET_DIRS.itemIcons}turtle_shield.png`,
    stackSize: 1,
    weight: 1.4,
    kind: 'wear',
    slot: 'offhand',
    bonus: { armor: 5 },
    model: `${ASSET_DIRS.props}turtle_shield/turtle_shield.glb`,
    shield: {
      blockChance: TURTLE_SHIELD_BLOCK,
      hold: { grip: [0, 0.365, -0.045], cant: 0.12, curl: 1.25, joints: FINGER_BEND },
      back: { anchor: [0, 0.25, -0.1], out: 0.04, drop: -0.165, side: 0.04, tilt: 2.65,
        strap: { ...BACK_ROPE, tilt: -0.96 }, withQuiver: { out: 0.16, side: 0.095 } },
    },
  },
};

export const NAMED_ITEMS = Object.keys(ITEM_TYPES).filter(isNamedItem);

const RECIPE_NOTES = {
  pirate_skewer: 'Mastný papír a na něm tři slova: maso, houba, klacek. Zbytek prý pochopíš.',
  scrambled_eggs: 'Dole je připsáno: Nejdřív rozbít. Potom míchat. Nikdy obráceně.',
  fish_soup: 'Papír je cítit rybou. Jinak by to ani nebylo ono.',
  berry_meat: 'Rohy jsou slepené něčím červeným. Snad to jsou bobule.',
  berry_pie: 'Dvakrát přeškrtnuté a potřetí napsané pečlivě. Tohle se nesmělo zkazit.',
  rat_tail_skewer: 'Nahoře stojí: Jen v nouzi. Pod tím jiným písmem: Nebo v pátek.',
  glow_soup: 'Ve tmě se dá číst i bez světla. Někdo na něj nakapal polévku.',
  berry_juice: 'Jediný recept, který Bručoun dokázal napsat na jeden řádek.',
  herb_tea: 'Mezi přehyby zůstalo pár suchých lístků.',
  grog: 'Podle kulatých fleků ho někdo často používal jako podtácek.',
  berry_coconut: 'Spíš obrázek než recept. Kokos, bobule a šipka.',
};

for (const [dish, description] of Object.entries(RECIPE_NOTES)) {
  ITEM_TYPES[`recipe_${dish}`] = {
    displayName: `Recept: ${ITEM_TYPES[dish].displayName}`,
    description,
    icon: '📜',
    image: `${ASSET_DIRS.itemIcons}recipe_${dish}.png`,
    stackSize: 1,
    weight: 0.05,
    kind: 'recipe',
    teaches: dish,
    read: { seconds: 2, hold: SPELL_SCROLL_HOLD },
  };
}

export const ITEM_PRICES = {
  recipe_pirate_skewer: 15,
  recipe_scrambled_eggs: 20,
  recipe_fish_soup: 30,
  recipe_berry_meat: 40,
  recipe_berry_pie: 40,
  recipe_rat_tail_skewer: 5,
  recipe_glow_soup: 45,
  recipe_berry_juice: 10,
  recipe_herb_tea: 15,
  recipe_grog: 35,
  recipe_berry_coconut: 10,
  pirate_skewer: 8,
  scrambled_eggs: 11,
  fish_soup: 12,
  berry_meat: 14,
  berry_pie: 14,
  rat_tail_skewer: 8,
  glow_soup: 18,
  berry_juice: 13,
  herb_tea: 14,
  grog: 15,
  berry_coconut: 6,
  meat_stew: 16,
  wood: 1,
  stone: 1,
  iron_ore: 4,
  iron_bar: 12,
  lockpick: 6,
  shell: 2,
  berries: 1,
  mushroom_tan: 1,
  mushroom_red: 2,
  mushroom_glow: 4,
  coconut: 2,
  palm_leaf: 1,
  twine: 2,
  rope: 5,
  sharp_stone: 2,
  herb: 3,
  plank: 3,
  stick: 1,
  rusty_saber: 30,
  greatsword: 100,
  spear: 10,
  bow: 25,
  arrow: 1,
  stone_axe: 12,
  stone_pick: 14,
  iron_axe: 40,
  iron_pick: 42,
  iron_spear: 35,
  torch: 3,
  meat: 3,
  raw_fish: 2,
  fishing_rod: 12,
  fishing_bait: 1,
  koa_egg: 5,
  cooked_meat: 6,
  cooked_fish: 5,
  cooked_egg: 8,
  roast_mushroom: 4,
  rum: 12,
  coconut_bowl: 3,
  herb_paste: 6,
  herb_mash: 10,
  water_bottle: 9,
  water_bottle_empty: 8,
  healing_potion_small: 25,
  healing_potion: 60,
  healing_potion_large: 130,
  swift_potion: 30,
  antidote_potion: 35,
  rage_potion: 50,
  scroll_magic_armor: 40,
  scroll_magic_light: 30,
  scroll_sixth_sense: 45,
  scroll_fire_arrow: 50,
  scroll_ice_arrow: 50,
  scroll_chain_lightning: 60,
  turtle_shell: 15,
  leather: 6,
  rat_claw: 6,
  rat_tail: 4,
  koa_feather: 4,
  toad_gland: 12,
  toad_horn: 28,
  sand_shell: 10,
  black_pearl: 80,
  boar_tusk: 14,
  goblin_trinket: 16,
  bamboo_dart: 4,
  carved_bone: 36,
  pirate_hat: 20,
  pirate_coat: 35,
  pirate_pants: 25,
  pirate_boots: 25,
  captain_ring: 60,
  castaway_charm: 45,
  toad_amulet: 75,
  blue_heart_ring: 120,
  dead_ring: 100,
  shell_amulet: 20,
  quiver: 15,
  turtle_shield: 25,
  sand_bracer: 30,
  sand_helmet: 30,
  sand_chest: 65,
  sand_belt: 40,
  sand_greave: 30,
};

export const RECIPES = {
  twine: { cost: { palm_leaf: 2 }, time: 2 },
  rope: { cost: { twine: 3 }, time: 3 },
  sharp_stone: { cost: { stone: 2 }, time: 3 },
  stick: { cost: { wood: 1 }, tools: ['sharp_stone'], amount: 3, time: 3 },
  fishing_rod: { cost: { stick: 2, twine: 3, shell: 1 }, time: 6, taught: true },
  fishing_bait: { cost: { meat: 1 }, amount: 4, time: 2, taught: true },
  spear: { cost: { stick: 1, shell: 2 }, time: 4 },
  stone_axe: { cost: { stick: 1, sharp_stone: 1, twine: 2 }, time: 5 },
  bow: { cost: { stick: 2, rope: 1 }, tools: ['sharp_stone'], station: 'workbench', time: 8 },
  arrow: { cost: { stick: 1, sharp_stone: 1, twine: 1 }, amount: 5, time: 5 },
  quiver: { cost: { palm_leaf: 3, twine: 1 }, station: 'workbench', time: 6 },
  shell_amulet: { cost: { shell: 5, koa_feather: 2, twine: 1 }, time: 6, taught: true },
  turtle_shield: { cost: { turtle_shell: 1, twine: 3 }, station: 'workbench', time: 8 },
  sand_bracer: { cost: { sand_shell: 2, palm_leaf: 4, twine: 2 }, station: 'workbench', time: 8 },
  sand_helmet: { cost: { sand_shell: 2, palm_leaf: 2, twine: 1 }, station: 'workbench', time: 8 },
  sand_chest: { cost: { sand_shell: 5, palm_leaf: 6, twine: 4 }, station: 'workbench', time: 12 },
  sand_belt: { cost: { sand_shell: 3, palm_leaf: 6, twine: 2 }, station: 'workbench', time: 10 },
  sand_greave: { cost: { sand_shell: 2, palm_leaf: 4, twine: 2 }, station: 'workbench', time: 8 },
  torch: { cost: { stick: 1, palm_leaf: 1, twine: 1 }, time: 3 },
  coconut_bowl: { cost: { coconut: 1 }, tools: ['sharp_stone'], time: 3 },
  herb_paste: { cost: { herb: 2, shell: 1 }, time: 3 },
  plank: { cost: { wood: 2 }, tools: ['stone_axe'], amount: 2, station: 'workbench', time: 6 },
  stone_pick: { cost: { stick: 1, stone: 3, rope: 1 }, tools: ['sharp_stone'], station: 'workbench', time: 8 },
  iron_bar: { cost: { iron_ore: 2, wood: 2 }, station: 'furnace', time: 8 },
  iron_pick: { cost: { iron_bar: 2, stick: 1, rope: 1 }, station: 'forge', time: 10 },
  iron_axe: { cost: { iron_bar: 2, stick: 1, rope: 1 }, station: 'forge', time: 10 },
  iron_spear: { cost: { iron_bar: 1, stick: 2, rope: 1 }, station: 'forge', time: 10 },
  greatsword: { cost: { iron_bar: 5, leather: 2 }, station: 'forge', time: 16 },
  cooked_meat: { cost: { meat: 1 }, station: 'fire', time: 6 },
  cooked_egg: { cost: { koa_egg: 1 }, station: 'fire', time: 5 },
  cooked_fish: { cost: { raw_fish: 1 }, station: 'fire', time: 5 },
  herb_mash: { cost: { coconut_bowl: 1, herb: 3 }, station: 'fire', time: 8 },
  roast_mushroom: { cost: { mushroom_tan: 2, stick: 1 }, station: 'fire', time: 4 },
  meat_stew: { cost: { meat: 2, mushroom_tan: 1, herb: 1, koa_egg: 1, coconut_bowl: 1 }, station: 'fire', time: 10, taught: true },
  pirate_skewer: { cost: { meat: 1, mushroom_tan: 1, stick: 1 }, station: 'fire', time: 7, taught: true },
  scrambled_eggs: { cost: { koa_egg: 1, mushroom_tan: 2, coconut_bowl: 1 }, station: 'fire', time: 7, taught: true },
  fish_soup: { cost: { raw_fish: 2, herb: 1, water_bottle: 1, coconut_bowl: 1 }, returns: { water_bottle_empty: 1 }, station: 'fire', time: 9, taught: true },
  berry_meat: { cost: { meat: 2, berries: 5, coconut_bowl: 1 }, station: 'fire', time: 9, taught: true },
  berry_pie: { cost: { koa_egg: 1, coconut: 1, berries: 6 }, station: 'fire', time: 10, taught: true },
  rat_tail_skewer: { cost: { rat_tail: 3, stick: 1 }, station: 'fire', time: 5, taught: true },
  glow_soup: { cost: { mushroom_glow: 3, water_bottle: 1, coconut_bowl: 1 }, returns: { water_bottle_empty: 1 }, station: 'fire', time: 9, taught: true },
  herb_tea: { cost: { water_bottle: 1, herb: 2 }, station: 'fire', time: 5, taught: true },
  grog: { cost: { rum: 1, water_bottle: 1, berries: 4 }, amount: 2, station: 'fire', time: 6, taught: true },
  berry_juice: { cost: { water_bottle: 1, berries: 6 }, time: 4, taught: true },
  berry_coconut: { cost: { coconut: 1, berries: 4 }, time: 4, taught: true },
};

export const RECIPE_SETS = {
  sand: { label: 'Výbava z písečného běsa', icon: 'sand_chest', recipes: ['sand_helmet', 'sand_chest', 'sand_belt', 'sand_greave', 'sand_bracer'] },
};

export const RECIPE_STATIONS = {
  fire: { title: 'Vaření', label: 'Oheň', where: 'u ohně', verb: 'Připravit', done: 'Připraveno', stopped: 'Vaření přerušeno', sound: 'cookSizzle' },
  workbench: { title: 'Ponk', label: 'Ponk', where: 'u ponku', done: 'Vyrobeno', stopped: 'Výroba přerušena' },
  furnace: { title: 'Pec', label: 'Pec', where: 'u pece', verb: 'Tavit', done: 'Vytaveno', stopped: 'Tavení přerušeno', sound: 'cookSizzle' },
  forge: { title: 'Kovárna', label: 'Kovárna', where: 'v kovárně', verb: 'Kovat', done: 'Vykováno', stopped: 'Kování přerušeno', sound: 'mine' },
};

export const REPAIR_STATION = 'workbench';

export const RECIPE_KEYS = Object.keys(RECIPES).filter((key) => ITEM_TYPES[key]);

const INGREDIENTS = new Set(RECIPE_KEYS.flatMap((key) => Object.keys(RECIPES[key].cost)));

export function isIngredient(itemKey) {
  return INGREDIENTS.has(itemKey);
}

export function recipeSetKey(recipeKey) {
  return Object.keys(RECIPE_SETS).find((key) => RECIPE_SETS[key].recipes.includes(recipeKey)) || null;
}

export const FUEL_KEYS = Object.keys(ITEM_TYPES).filter((key) => ITEM_TYPES[key].burnHours > 0)
  .sort((a, b) => ITEM_TYPES[b].burnHours - ITEM_TYPES[a].burnHours);

const BASIC_GUARD = { hand: [0.2, -0.36, 0.38], elbow: [0.2, -0.27, -0.02], club: [0.15, 0.75, 0.8], leftHand: [-0.02, -0.32, 0.28], leftElbow: [0.12, -0.28, 0.02] };
const BLADE_GUARDS = [
  { hand: [0.19, -0.62, 0.13], elbow: [0.12, -0.32, -0.04], club: [0.28, -0.52, 0.85], leftHand: [0.12, -0.51, 0.24], leftElbow: [0.14, -0.31, 0] },
  BASIC_GUARD,
  { hand: [0.31, 0.02, 0.08], elbow: [0.29, -0.15, -0.07], club: [0.15, 0.56, -0.9], leftHand: [0.02, -0.12, 0.62], leftElbow: [0.12, -0.22, 0.24] },
];

const AXE = {
  kind: 'weapon',
  model: 'stone_axe',
  file: `${ASSET_DIRS.props}stone_axe/stone_axe.glb`,
  grip: { scale: 0.6, fist: 1, curl: 1.1, tilt: -0.3, hold: 0.12, wrist: 1, toThumb: 0.4, edge: [-1, 0, 0] },
  sheath: { side: -0.95, lift: 0.5, ahead: 0.1, back: 0.15, out: -0.06, edge: -1 },
  guards: BLADE_GUARDS,
  harvest: { kinds: ['tree'], cooldown: 0.8, power: 1 },
  weapon: makeWeapon('axe'),
};

const PICK = {
  kind: 'weapon',
  model: 'stone_pick',
  grip: { ...AXE.grip, edge: [1, 0, 0], scale: 1.02, hold: 0.13, support: 0.43, slideTo: 0.265 },
  sheath: { onBack: true, tilt: 0.73, out: 0.155, lift: 0.51, scale: 0.92 },
  file: `${ASSET_DIRS.props}stone_pick/stone_pick.glb`,
  harvest: { kinds: ['rock'], cooldown: 1.4, power: 1 },
  weapon: makeWeapon('pick'),
};

const ROD = {
  kind: 'weapon',
  model: 'fishing_rod',
  file: `${ASSET_DIRS.props}fishing_rod/fishing_rod.glb`,
  grip: { scale: 0.917, fist: 1, curl: 1.1, tilt: -0.3, wrist: 1 },
  sheath: { onBack: true, oneHand: true, tilt: 2.75, out: 0.135, lift: -0.42 },
  guard: { ...BASIC_GUARD, club: [0.1, 0.9, 0.45] },
  weapon: makeWeapon('rod'),
};

const SPEAR = {
  kind: 'weapon',
  model: 'spear',
  file: `${ASSET_DIRS.props}spear/spear.glb`,
  grip: { scale: 1.3, fist: 1, curl: 1.1, tilt: -0.3, hold: 0.3, wrist: 1, toThumb: 0.4 },
  sheath: { side: -0.95, lift: 0.5, ahead: -0.3, back: 1.2, out: -0.06 },
  guard: BASIC_GUARD,
  weapon: makeWeapon('spear'),
};

export const TOOL_TYPES = {
  torch: {
    item: 'torch',
    kind: 'tool',
    model: 'torch',
    file: `${ASSET_DIRS.props}torch/torch.glb`,
    grip: { scale: 0.6, upright: true, lean: 0.3, outward: 0.15, palm: 0.08, raise: -0.5, bend: -0.9, curl: 1.1, joints: FINGER_BEND, slide: -0.07, toThumb: 0.3 },
    offHand: { hand: [0.12, -0.2, 0.32], elbow: [0.16, -0.27, 0.02], strike: [0.42, -0.1, -0.12] },
    stow: { side: 0.95, lift: 0.5, ahead: 0.1 },
  },
  club: {
    item: 'stick',
    kind: 'weapon',
    model: 'stick',
    file: `${ASSET_DIRS.props}club/stick.glb`,
    grip: { scale: 1.6, fist: 1, curl: 0.95, joints: FINGER_BEND, tilt: -0.08, hold: 0.09, offset: [-0.013, -0.0035], depth: 0.033, wrist: 1, wristBend: 0.62 },
    sheath: { side: -0.95, lift: 0.5, ahead: 0.1, back: 0.15, out: -0.06 },
    guards: BLADE_GUARDS,
    weapon: makeWeapon('club'),
  },
  greatsword: {
    item: 'greatsword',
    kind: 'weapon',
    model: 'greatsword',
    file: `${ASSET_DIRS.props}greatsword/greatsword.glb`,
    grip: { scale: 0.942, fist: 1, hold: 0, support: 0.17, curl: 1.04, joints: FINGER_BEND, toThumb: 0.4, edge: [1, 0, 0] },
    sheath: { onBack: true, tilt: 0.58, out: 0.18, lift: 0.43 },
    weapon: makeWeapon('greatsword'),
  },
  saber: {
    item: 'rusty_saber',
    kind: 'weapon',
    model: 'saber',
    file: `${ASSET_DIRS.props}saber/saber.glb`,
    grip: { scale: 0.72, fist: 1, curl: 1.1, tilt: -0.3, hold: 0.15, wrist: 1, toThumb: 0.4, edge: [-1, 0, 0] },
    sheath: { side: -0.95, lift: 0.5, ahead: 0.1, back: 0.15, out: -0.06, edge: -1 },
    guards: BLADE_GUARDS,
    weapon: makeWeapon('saber'),
  },
  spear: { ...SPEAR, item: 'spear' },
  fishing_rod: { ...ROD, item: 'fishing_rod' },
  iron_spear: {
    ...SPEAR,
    item: 'iron_spear',
    model: 'iron_spear',
    file: `${ASSET_DIRS.props}kaimo/kaimo_spear.glb`,
    weapon: makeWeapon('spear', 2),
  },
  bow: {
    item: 'bow',
    kind: 'weapon',
    model: 'bow',
    file: `${ASSET_DIRS.props}bow/bow.glb`,
    bow: {
      ammo: 'arrow', speed: 24, keep: 0.6,
      grip: { curl: 1.25, joints: FINGER_BEND, palm: 0.014, thumb: 0.035, slide: 0, twist: 0 },
      carry: { hand: [0.1, -0.42, 0.2], elbowOut: 0.5, hold: 0.9, lean: 0.35, fade: 0.2 },
    },
    weapon: makeWeapon('bow'),
  },
  stone_axe: { ...AXE, item: 'stone_axe' },
  stone_pick: { ...PICK, item: 'stone_pick' },
  iron_axe: {
    ...AXE,
    item: 'iron_axe',
    model: 'iron_axe',
    file: `${ASSET_DIRS.props}iron_axe/iron_axe.glb`,
    harvest: { ...AXE.harvest, power: 2 },
    weapon: makeWeapon('axe', 2),
  },
  iron_pick: {
    ...PICK,
    item: 'iron_pick',
    model: 'iron_pick',
    file: `${ASSET_DIRS.props}iron_pick/iron_pick.glb`,
    harvest: { ...PICK.harvest, power: 2 },
    weapon: makeWeapon('pick', 2),
  },
};

export const HOTBAR_SLOTS = 10;
export const INVENTORY_SLOTS = 30;
export const STASH_SLOTS = 60;
export const STASH_FINDS = ['tobacco', 'captain_page', 'rune_stone'];

export function getTool(toolKey) {
  const tool = TOOL_TYPES[toolKey];
  if (!tool) return null;
  const item = ITEM_TYPES[tool.item] || {};
  return { displayName: item.displayName, shortName: item.displayName, icon: item.icon, ...tool };
}

export function hotbarTool(toolKey) {
  const tool = TOOL_TYPES[toolKey];
  return Boolean(tool) && tool.kind !== 'weapon';
}

export function itemFood(itemKey) {
  const def = ITEM_TYPES[itemKey];
  const food = def ? def.food : null;
  const gives = (value) => Number.isFinite(value) && value > 0;
  return food && (food.attribute || food.buff || gives(food.heal) || gives(food.hunger) || gives(food.thirst)) ? food : null;
}

export function itemSpell(itemKey) {
  const def = ITEM_TYPES[itemKey];
  return def && def.spell ? def.spell : null;
}

export function itemLesson(itemKey) {
  const def = ITEM_TYPES[itemKey];
  return def && RECIPES[def.teaches] ? def.teaches : null;
}

export function itemFill(itemKey) {
  const def = ITEM_TYPES[itemKey];
  return def && ITEM_TYPES[def.fillsTo] ? def.fillsTo : null;
}

export function itemTravel(itemKey) {
  const def = ITEM_TYPES[itemKey];
  return Boolean(def && def.travel);
}

export function barItem(key) {
  return Boolean(TOOL_TYPES[key]) || Boolean(itemFood(key)) || Boolean(itemSpell(key)) || Boolean(itemFill(key)) || itemTravel(key);
}

export function barEntry(key) {
  if (TOOL_TYPES[key]) return getTool(key);
  const food = itemFood(key);
  const spell = itemSpell(key);
  const fill = itemFill(key);
  const travel = itemTravel(key);
  if (!food && !spell && !fill && !travel) return null;
  const def = ITEM_TYPES[key];
  return { item: key, displayName: def.displayName, shortName: def.displayName, icon: def.icon, food, spell, fill, travel };
}

export function toolForItem(itemKey) {
  return Object.keys(TOOL_TYPES).find((key) => TOOL_TYPES[key].item === itemKey) || null;
}

export function barKeyForItem(itemKey) {
  return toolForItem(itemKey) || (barItem(itemKey) ? itemKey : null);
}

export function itemWeapon(itemKey) {
  const toolKey = toolForItem(itemKey);
  const tool = toolKey ? TOOL_TYPES[toolKey] : null;
  return tool && tool.weapon ? tool.weapon : null;
}

export function itemDurability(itemKey) {
  const def = ITEM_TYPES[itemKey];
  const durability = def ? def.durability : null;
  const max = durability ? durability.uses || durability.hours : 0;
  return max > 0 ? { ...durability, max } : null;
}

export function itemWeight(itemKey) {
  const def = ITEM_TYPES[itemKey];
  return def && Number.isFinite(def.weight) && def.weight > 0 ? def.weight : 0;
}

export function gearBonus(itemKeys) {
  const total = {};
  for (const itemKey of itemKeys) {
    const def = ITEM_TYPES[itemKey];
    for (const [stat, value] of Object.entries((def && def.bonus) || {})) {
      if (Number.isFinite(value)) total[stat] = (total[stat] || 0) + value;
    }
  }
  return total;
}

export function gearBowReload(itemKeys) {
  let scale = 1;
  for (const itemKey of itemKeys) {
    const value = (ITEM_TYPES[itemKey] || {}).bowReload;
    if (Number.isFinite(value) && value > 0) scale *= value;
  }
  return scale;
}

export function itemTags(itemKey) {
  const def = ITEM_TYPES[itemKey];
  if (!def) return [];
  const keys = [];
  if (def.kind) keys.push(def.kind);
  const toolKey = toolForItem(itemKey);
  const tool = toolKey ? TOOL_TYPES[toolKey] : null;
  if (tool && tool.kind) keys.push(tool.kind);
  if (def.food) keys.push('food');
  return [...new Set(keys)].map((key) => ({ key, label: ITEM_TAG_LABELS[key] || key }));
}

export function bagFilterOf(itemKey) {
  const def = ITEM_TYPES[itemKey];
  if (!def) return 'raw';
  if (def.slot === 'weapon') return 'weapon';
  if (def.slot) return 'wear';
  if (itemFood(itemKey) || itemFill(itemKey)) return 'food';
  if (toolForItem(itemKey) || itemSpell(itemKey) || itemLesson(itemKey) || itemTravel(itemKey) || def.use === 'tool') return 'tool';
  return 'raw';
}
