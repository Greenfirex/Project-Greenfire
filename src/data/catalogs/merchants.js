// Obchodníci — co který prodává, kolik toho a kolik zlaťáků má každé ráno, za kolik vykupuje, co shání a co při obchodu říká.
// `after` říká, po čem obchodník věc teprve vytáhne (stejná podmínka jako `when` v rozhovorech); recept zmizí z nabídky, když ho hráč umí nebo už má.
// Klíč obchodníka je klíč jeho rozhovoru; obchod otevře odpověď rozhovoru s `trade: true`. Ceny předmětů jsou v katalogu předmětů.
import { ITEM_TYPES, ITEM_PRICES } from './items.js';

const NEVER_BOUGHT = ['money', 'quest'];
const STEW_DONE = { quest: 'cook_stew', stage: 'done' };
const BREW_DONE = { quest: 'morgana_brew', stage: 'done' };
const TOADS_DONE = { quest: 'morgana_toads', stage: 'done' };

export const MERCHANTS = {
  cook: {
    stock: { cooked_fish: 6, raw_fish: 8, fishing_bait: 10, rum: 2, water_bottle_empty: 2, rope: 3, torch: 4, coconut_bowl: 2,
      recipe_pirate_skewer: 1, recipe_berry_juice: 1, recipe_herb_tea: 1, recipe_berry_coconut: 1, recipe_rat_tail_skewer: 1,
      recipe_scrambled_eggs: 1, recipe_fish_soup: 1, recipe_berry_meat: 1, recipe_berry_pie: 1, recipe_glow_soup: 1, recipe_grog: 1 },
    after: {
      recipe_scrambled_eggs: STEW_DONE,
      recipe_fish_soup: STEW_DONE,
      recipe_berry_meat: STEW_DONE,
      recipe_berry_pie: STEW_DONE,
      recipe_glow_soup: STEW_DONE,
      recipe_grog: STEW_DONE,
    },
    gold: 120,
    buyShare: 1 / 3,
    wants: ['raw_fish', 'meat', 'coconut', 'herb', 'koa_egg', 'mushroom_tan'],
    wantShare: 1 / 2,
    lines: {
      buy: ['Hrmph. Platí.', 'Ber a nešahej mi na rožeň.', 'Lepší rybu na ostrově nenajdeš.', 'Kosti si vyber sám.'],
      sell: ['Hm. Beru.', 'To se hodí. Asi.', 'Víc za to nedám.', 'Hoď to tamhle do koše.'],
      want: ['No vida! Tohle se mi hodí.', 'Konečně něco pořádnýho.'],
      poor: ['Bez zlaťáků nic nebude.', 'Na dluh nedávám. Nikomu.'],
      broke: ['Na to teď nemám. Přijď ráno.', 'Měšec je prázdnej. Zítra.'],
    },
  },
  morgana: {
    stock: { scroll_fire_arrow: 2, scroll_ice_arrow: 2, scroll_chain_lightning: 2, scroll_magic_armor: 2, scroll_magic_light: 2, scroll_sixth_sense: 1, herb_paste: 4, herb_mash: 2,
      healing_potion_small: 3, healing_potion: 2, swift_potion: 2, antidote_potion: 2, healing_potion_large: 1, rage_potion: 1 },
    after: {
      healing_potion: BREW_DONE,
      swift_potion: BREW_DONE,
      antidote_potion: BREW_DONE,
      healing_potion_large: TOADS_DONE,
      rage_potion: TOADS_DONE,
    },
    gold: 150,
    buyShare: 1 / 3,
    wants: ['herb', 'mushroom_glow', 'mushroom_red', 'turtle_shell', 'koa_egg', 'toad_gland', 'toad_horn', 'carved_bone'],
    wantShare: 2 / 3,
    lines: {
      buy: ['Dobrá volba. Kosti to říkaly.', 'Čti nahlas a nemiř tím na mě.', 'Peníze nevracím. Obočí taky ne.', 'Ber, než si to rozmyslím.'],
      sell: ['Hm. Něco s tím provedu.', 'Polož to na pult. Ne vedle lebky.', 'Do kotle to nedám, ale vezmu si to.'],
      want: ['To je ono! Rovnou do kotle.', 'Čerstvý. Umíš vybírat.', 'Tohohle mi nos, co uneseš.'],
      poor: ['Lehkej měšec, těžká hlava. Přijď, až to bude naopak.', 'Na dluh čaruju jen jednou. A nikdo to nechtěl podruhé.'],
      broke: ['Víc zlata dneska nemám. Zkus to ráno.', 'Vybral jsi mě do mrtě. Zítra.'],
    },
  },
  hunter: {
    stock: { arrow: 30, bow: 1, quiver: 1, cooked_meat: 3, twine: 4 },
    gold: 130,
    buyShare: 1 / 3,
    wants: ['leather', 'koa_feather', 'boar_tusk', 'rat_claw', 'rat_tail', 'meat'],
    wantShare: 2 / 3,
    lines: {
      buy: ['Rovný šíp, rovná rána. Víc v tom není.', 'Tětivu nenechávej na dešti.', 'Šípy si po sobě sbírej. Já to dělám taky.'],
      sell: ['Dobrá. Něco za to dám.', 'Polož to ke dveřím.', 'V lese bych to nenašla, ale budiž.'],
      want: ['Čistá práce. Tohle beru rád.', 'Hezký kus. Kolik šípů tě stál?', 'Z tohohle ještě něco bude.'],
      poor: ['Bez zlaťáků ne. Les ti dá na dluh spíš než já.', 'Přines kůži a domluvíme se.'],
      broke: ['Víc zlata tu nemám. Přijď ráno.', 'Měšec je prázdný. Zítra.'],
    },
  },
  salvager: {
    stock: { lockpick: 4 },
    gold: 60,
    buyShare: 1 / 3,
    wants: ['plank', 'wood', 'rope', 'iron_bar'],
    wantShare: 1 / 2,
    lines: {
      buy: ['Ohnul jsem ho sám. Skoro se mi u toho neklepaly ruce.', 'Netlač na něj. Nemá rád nátlak. Já taky ne.', 'Kdyby se někdo ptal, je to háček na ryby.'],
      sell: ['No… dobře. Polož to daleko od písku.', 'To se bude hodit. Snad.', 'Víc nedám. Večeři ještě dlužím.'],
      want: ['Dobrej materiál! A nemusel jsem pro něj k vraku!', 'Z tohohle něco bude.'],
      poor: ['Na dluh nedávám. Sám vím, jak to pak dopadá.', 'Bez zlaťáků to nepůjde.'],
      broke: ['Už nemám ani vindru. Zkus to ráno.', 'Kapsa je prázdná. Zítra.'],
    },
  },
};

export function getMerchant(key) {
  return MERCHANTS[key] || null;
}

export function itemPrice(itemKey) {
  const price = ITEM_PRICES[itemKey];
  return Number.isFinite(price) && price > 0 ? price : 0;
}

export function merchantWants(merchantKey, itemKey) {
  const merchant = getMerchant(merchantKey);
  return Boolean(merchant) && merchant.wants.includes(itemKey);
}

export function merchantPays(merchantKey, itemKey) {
  const merchant = getMerchant(merchantKey);
  const def = ITEM_TYPES[itemKey];
  const price = itemPrice(itemKey);
  if (!merchant || !def || !price || NEVER_BOUGHT.includes(def.kind)) return 0;
  const share = merchantWants(merchantKey, itemKey) ? merchant.wantShare : merchant.buyShare;
  return Math.max(1, Math.floor(price * share));
}
