// Část herní scény: obchod s postavami — otevření z rozhovoru, nákup a prodej za zlaťáky, reakce obchodníka
// a ranní doplnění zásob a pokladny (když čas dne přejde přes svítání). Okno obchodu jen zobrazuje; ceny a pravidla řeší tady.
// Patří ke GameScene (sdílí její this).
import { ITEM_TYPES, MONEY_ITEM, isNamedItem, itemLesson } from '../data/catalogs/items.js';
import { getMerchant, itemPrice, merchantPays, merchantWants } from '../data/catalogs/merchants.js';

function pick(lines) {
  return lines && lines.length ? lines[Math.floor(Math.random() * lines.length)] : '';
}

function goldText(value) {
  return `${value} ${value === 1 ? 'zlaťák' : value >= 2 && value <= 4 ? 'zlaťáky' : 'zlaťáků'}`;
}

export default {
  openTrade(merchantKey) {
    const talk = this.talk;
    if (!talk || !getMerchant(merchantKey)) {
      this.endTalk();
      return;
    }
    talk.trade = merchantKey;
    this.dialogueWindow.hide();
    if (this.craftingWindow.open) this.craftingWindow.close();
    if (this.cookingWindow.open) this.cookingWindow.close();
    if (this.characterPanel.open) this.characterPanel.close();
    this.tradeWindow.show(this.tradeView(merchantKey));
    this.audioSystem.play('windowOpen');
  },

  tradeView(merchantKey) {
    const inventory = this.inventorySystem;
    const layout = inventory.layout();
    const goods = layout.filter((entry) => !entry || entry[0] !== MONEY_ITEM);
    while (goods.length < layout.length) goods.push(null);
    return {
      merchant: merchantKey,
      name: this.dialogues.speakerOf(merchantKey) || merchantKey,
      gold: inventory.count(MONEY_ITEM),
      merchantGold: this.trade.purse(merchantKey),
      load: this.carriedLoad(),
      shop: this.trade.goods(merchantKey).filter(({ itemKey, amount }) => this.merchantOffers(merchantKey, itemKey, amount)).map(({ itemKey, amount }) => ({
        key: itemKey,
        amount,
        price: itemPrice(itemKey),
        room: inventory.hasRoomFor(itemKey),
      })),
      bag: goods.map((entry) => (entry ? {
        key: entry[0],
        amount: entry[1],
        price: merchantPays(merchantKey, entry[0]),
        wanted: merchantWants(merchantKey, entry[0]),
      } : null)),
    };
  },

  merchantOffers(merchantKey, itemKey, amount) {
    const { after = {} } = getMerchant(merchantKey);
    if (!this.dialogues.passes(after[itemKey])) return false;
    const lesson = itemLesson(itemKey);
    if (!lesson) return true;
    return amount > 0 && !this.recipeBook.knows(lesson) && !this.inventorySystem.count(itemKey) && !this.stash.count(itemKey);
  },

  refreshTrade() {
    const merchantKey = this.talk && this.talk.trade;
    if (merchantKey && this.tradeWindow.open) this.tradeWindow.update(this.tradeView(merchantKey));
  },

  tradeItem(side, itemKey, wanted) {
    const merchantKey = this.talk && this.talk.trade;
    const merchant = getMerchant(merchantKey);
    if (!merchant) return;
    if (side === 'buy') this.buyFromMerchant(merchantKey, merchant, itemKey, wanted);
    else if (isNamedItem(itemKey)) this.askNamedSale(itemKey, () => this.sellToMerchant(merchantKey, merchant, itemKey, wanted));
    else this.sellToMerchant(merchantKey, merchant, itemKey, wanted);
  },

  tradeLimit(side, merchantKey, itemKey) {
    const inventory = this.inventorySystem;
    if (side === 'sell') {
      const pays = merchantPays(merchantKey, itemKey);
      return pays ? Math.min(inventory.count(itemKey), Math.floor(this.trade.purse(merchantKey) / pays)) : 0;
    }
    const price = itemPrice(itemKey);
    if (!price || !inventory.hasRoomFor(itemKey)) return 0;
    return Math.min(this.trade.amount(merchantKey, itemKey), Math.floor(inventory.count(MONEY_ITEM) / price));
  },

  askTradeStack(side, itemKey) {
    const merchantKey = this.talk && this.talk.trade;
    const amount = this.tradeLimit(side, merchantKey, itemKey);
    if (amount <= 1) {
      this.tradeItem(side, itemKey, 1);
      return;
    }
    const buying = side === 'buy';
    const name = ITEM_TYPES[itemKey] ? ITEM_TYPES[itemKey].displayName : itemKey;
    const price = buying ? itemPrice(itemKey) : merchantPays(merchantKey, itemKey);
    this.dialog.ask({
      look: 'panel',
      title: buying ? 'Kolik koupit?' : 'Kolik prodat?',
      text: name,
      item: itemKey,
      count: { max: amount, value: amount, summary: (count) => `${count} ks za ${goldText(count * price)}` },
      confirmLabel: buying ? 'Koupit' : 'Prodat',
      cancelLabel: 'Zpět',
      onConfirm: (count) => this.tradeItem(side, itemKey, count),
    });
  },

  buyFromMerchant(merchantKey, merchant, itemKey, wanted) {
    const inventory = this.inventorySystem;
    const price = itemPrice(itemKey);
    const name = ITEM_TYPES[itemKey] ? ITEM_TYPES[itemKey].displayName : itemKey;
    const amount = Math.min(wanted, this.tradeLimit('buy', merchantKey, itemKey));
    if (!price || !this.trade.amount(merchantKey, itemKey)) return;
    if (!inventory.hasRoomFor(itemKey)) {
      this.log.add(`Batoh je plný. ${name} se do něj nevejde.`, 'info');
      return;
    }
    if (amount <= 0) {
      this.tradeReact(merchant, 'poor');
      this.log.add(`Na ${name.toLowerCase()} nemáš dost zlaťáků. Potřebuješ ${goldText(price)}.`, 'info');
      return;
    }
    const cost = amount * price;
    if (!inventory.remove(MONEY_ITEM, cost) || !this.trade.take(merchantKey, itemKey, amount)) return;
    this.trade.earn(merchantKey, cost);
    this.receiveItems([{ itemKey, amount }]);
    this.log.add(`Zaplatil jsi ${goldText(cost)}.`, 'info');
    this.audioSystem.play('tradeCoins');
    this.tradeReact(merchant, 'buy');
  },

  sellToMerchant(merchantKey, merchant, itemKey, wanted) {
    const inventory = this.inventorySystem;
    const pays = merchantPays(merchantKey, itemKey);
    if (!pays || !inventory.count(itemKey)) return;
    const amount = Math.min(wanted, this.tradeLimit('sell', merchantKey, itemKey));
    if (amount <= 0) {
      this.tradeReact(merchant, 'broke');
      return;
    }
    const earned = pays * amount;
    if (!inventory.remove(itemKey, amount) || !this.trade.spend(merchantKey, earned)) return;
    inventory.add(MONEY_ITEM, earned);
    this.trade.give(merchantKey, itemKey, amount);
    const name = ITEM_TYPES[itemKey] ? ITEM_TYPES[itemKey].displayName : itemKey;
    this.log.add(`Prodal jsi ${amount}× ${name} za ${goldText(earned)}.`, 'gain');
    this.audioSystem.play('tradeCoins');
    this.refreshInventory();
    this.tradeReact(merchant, merchantWants(merchantKey, itemKey) ? 'want' : 'sell');
  },

  tradeReact(merchant, mood) {
    this.tradeWindow.say(pick(merchant.lines[mood]));
  },

  closeTrade() {
    if (this.talk) this.creatureSystem.playSound(this.talk.npc, 'bye');
    this.audioSystem.play('windowClose');
    this.endTalk();
  },

  tickNewDay() {
    const cfg = this.dayNightSystem.config;
    const now = this.dayNightSystem.getTime();
    const last = this.dawnClock;
    this.dawnClock = now;
    if (!cfg || !Number.isFinite(last)) return;
    const span = (now - last + 1) % 1;
    if (span <= 0 || (cfg.dawnTime - last + 1) % 1 >= span) return;
    this.trade.restock();
    this.refreshTrade();
    this.useCampCrates();
  },
};
