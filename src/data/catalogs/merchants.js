// Obchodníci — co který prodává, kolik toho a kolik zlaťáků má každé ráno, za kolik vykupuje, co shání a co při obchodu říká.
// Klíč obchodníka je klíč jeho rozhovoru; obchod otevře odpověď rozhovoru s `trade: true`. Ceny předmětů jsou v katalogu předmětů.
import { ITEM_TYPES, ITEM_PRICES } from './items.js';

const NEVER_BOUGHT = ['money', 'quest'];

export const MERCHANTS = {
  cook: {
    stock: { cooked_fish: 6, raw_fish: 8, rum: 2, rope: 3, torch: 4, coconut_bowl: 2, scroll_fire_arrow: 2 },
    gold: 120,
    buyShare: 1 / 3,
    wants: ['meat', 'coconut', 'herb', 'koa_egg', 'mushroom_tan'],
    wantShare: 1 / 2,
    lines: {
      buy: ['Hrmph. Platí.', 'Ber a nešahej mi na rožeň.', 'Lepší rybu na ostrově nenajdeš.', 'Kosti si vyber sám.'],
      sell: ['Hm. Beru.', 'To se hodí. Asi.', 'Víc za to nedám.', 'Hoď to tamhle do koše.'],
      want: ['No vida! Tohle se mi hodí.', 'Konečně něco pořádnýho.'],
      poor: ['Bez zlaťáků nic nebude.', 'Na dluh nedávám. Nikomu.'],
      broke: ['Na to teď nemám. Přijď ráno.', 'Měšec je prázdnej. Zítra.'],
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
