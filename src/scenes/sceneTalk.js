// Část herní scény: postavy, se kterými se dá mluvit — myš nad postavou, začátek a konec rozhovoru, odpovědi v okně
// a dveře, které si postava cestou do stavby nebo ven sama otevře. Postava při oslovení a rozloučení promluví (`greet`, `bye`),
// uzel rozhovoru s `voice` přehraje svůj zvuk postavy. Obchod (sceneTrade.js) běží jako pokračování rozhovoru a končí s ním.
// Postava s `camp.keepFire` dojde k ohni poblíž a zapálí ho či přiloží; scéna jí říká, které ohně to potřebují (`fireChores`),
// a v pravou chvíli animace oheň zapálí (`tendFire`). Zamčenou stavbu (`lock` v katalogu staveb)
// otevře jen hráč s klíčem a její dveře se za procházející postavou samy zavřou, jinak by jimi hráč vešel. Patří ke GameScene (sdílí její this).
import { getBuilding } from '../data/catalogs/buildings.js';
import { QUESTS } from '../data/catalogs/quests.js';
import { BANTERS } from '../data/catalogs/dialogues.js';
import { ITEM_TYPES } from '../data/catalogs/items.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { CELL_SIZE } from '../utils/gridMath.js';

const BRIDGE_COST = Object.entries({ plank: 6, rope: 2 });
const TALK_REACH = 2.6;
const TALK_HEIGHT = 1.2;
const TALK_LEAVE = 4.5;
const HAIL_LEAVE_SLACK = 1.5;
const NPC_DOOR_MARGIN = 1.2;
const LOCKED_DOOR_CLEAR = 3;
const BANTER_HEARD = 14;

export default {
  npcInReach(npc) {
    const root = this.playerSystem.root;
    if (!root || !npc || (npc.level || 0) !== (this.playerSystem.level || 0)) return false;
    const feet = this.creatureSystem.footY(npc);
    return Math.hypot(npc.x - root.position.x, npc.z - root.position.z) <= TALK_REACH && Math.abs(feet - root.position.y) <= TALK_HEIGHT;
  },

  npcName(npc) {
    return this.dialogues.speakerOf(npc.type.npc.dialogue) || npc.type.label;
  },

  npcBusy(npc) {
    if (this.creatureSystem.asleep(npc)) return 'Spí';
    return this.creatureSystem.inBattle(npc) ? 'Bojuje' : null;
  },

  npcHint(npc) {
    return this.npcBusy(npc) || (npc.type.npc.bark ? 'Oslovit' : 'Mluvit');
  },

  hoverNpc(npc) {
    const target = { id: 'npc', ref: npc, detail: this.npcHint(npc), inReach: this.npcInReach(npc) };
    this.pointerAction = target.inReach ? { kind: 'target', left: target.detail } : null;
    this.decoHighlight.setHover(null);
    this.clearSmallAnimalHover();
    this.creatureTooltipOn = true;
    this.tooltipPanel.show(this.npcName(npc), this.npcBusy(npc) || (npc.type.npc.bark ? 'Kliknutím oslovíš' : 'Kliknutím promluvíš'));
    this.setHoverHint(target);
    this.gameCursor.setState('talk');
  },

  talkTo(npc) {
    if (!npc || (this.talk && this.talk.npc === npc)) return true;
    if (this.creatureSystem.asleep(npc)) {
      this.log.add(`${this.npcName(npc)} spí. Teď ho nevzbudíš.`, 'info', null, 'talk');
      return true;
    }
    if (this.creatureSystem.inBattle(npc)) {
      this.log.add(`${this.npcName(npc)} bojuje. Teď s tebou mluvit nebude.`, 'info', null, 'talk');
      return true;
    }
    this.endTalk();
    if (npc.type.npc.bark) return this.barkAt(npc);
    const root = this.playerSystem.root;
    const view = this.dialogues.start(npc.type.npc.dialogue);
    if (!view || !root || !this.creatureSystem.beginTalk(npc, root)) {
      this.dialogues.end();
      return false;
    }
    this.playerSystem.faceTo(npc.x, npc.z);
    this.talk = { npc, view: null, said: '' };
    this.showTalk(view);
    this.audioSystem.play('windowOpen');
    this.creatureSystem.playSound(npc, view.voice || 'greet');
    return true;
  },

  inspectBridge(bank) {
    if (!this.bridgeInReach(bank)) return false;
    this.endTalk();
    this.talk = { bank };
    this.playerSystem.faceTo((bank.cx + bank.brokenBridge) * CELL_SIZE, bank.cz * CELL_SIZE);
    this.showBridgeRepair();
    this.audioSystem.play('windowOpen');
    return true;
  },

  showBridgeRepair() {
    const supplies = BRIDGE_COST.map(([key, need]) => ({
      name: ITEM_TYPES[key].displayName, have: this.inventorySystem.count(key), need,
    }));
    const missing = supplies.some(item => item.have < item.need);
    this.dialogueWindow.show({
      speaker: 'Propadlá lávka',
      text: [
        'Kůly i lana pořád drží, jen podlaha se propadla. Stačí na ně přivázat nová prkna.',
        supplies.map(item => `${item.name}  ${item.have}/${item.need}`).join('   ·   '),
      ],
      choices: [
        { text: 'Opravit lávku', off: missing, note: missing ? 'Chybí materiál' : '' },
        { text: 'Odejít', kind: 'leave' },
      ],
    });
  },

  chooseBridgeRepair(index, bank) {
    if (index !== 0 || !this.bridgeInReach(bank) || !this.terrainSystem.caveBridge?.banks.includes(bank)) {
      this.endTalk();
      return;
    }
    if (BRIDGE_COST.some(([key, n]) => this.inventorySystem.count(key) < n)) {
      this.audioSystem.play('denied');
      return;
    }
    this.endTalk();
    for (const [key, n] of BRIDGE_COST) this.inventorySystem.remove(key, n);
    this.terrainSystem.setCaveBridgeRepaired(true);
    this.playerSystem.useToward((bank.cx + bank.brokenBridge) * CELL_SIZE, bank.cz * CELL_SIZE);
    this.refreshInventory();
    this.log.add('Provazová lávka je opravená.', 'info');
  },

  chooseTalk(index) {
    if (!this.talk) return;
    if (this.talk.bank) return this.chooseBridgeRepair(index, this.talk.bank);
    const choice = this.talk.view && this.talk.view.choices[index];
    const result = this.dialogues.choose(index);
    if (!result) return;
    if (choice && !choice.off) this.log.add(`Ty: „${choice.text}“`, 'chat', null, 'talk');
    this.playerSystem.gesture();
    if (result.trade) {
      this.openTrade(result.trade);
      return;
    }
    if (result.ended) {
      this.creatureSystem.playSound(this.talk.npc, 'bye');
      this.endTalk();
      return;
    }
    this.showTalk(result.view);
    if (result.view.voice) this.creatureSystem.playSound(this.talk.npc, result.view.voice);
  },

  showTalk(view) {
    this.dialogueWindow.show({ ...view, portrait: `${ASSET_DIRS.portraits}${this.talk.npc.kind}.webp` });
    this.talk.view = view;
    const text = (Array.isArray(view.text) ? view.text : [view.text]).filter((line) => line && !line.startsWith('(')).join(' ');
    if (!text || text === this.talk.said) return;
    this.talk.said = text;
    this.log.add(`${view.speaker}: „${text}“`, 'speech', null, 'talk');
  },

  endTalk() {
    const talk = this.talk;
    if (!talk) return;
    this.talk = null;
    if (talk.npc) {
      this.dialogues.end();
      this.creatureSystem.endTalk(talk.npc);
    }
    if (this.dialogueWindow.open) this.dialogueWindow.close();
    this.tradeWindow.hide();
  },

  tickTalk() {
    this.openDoorsForNpcs();
    this.closeLockedDoors();
    const talk = this.talk;
    if (!talk) {
      if (!this.openWaitingChapter()) this.hailPlayer();
      this.tickBanter();
      return;
    }
    if (talk.bank) {
      if (this.editor.active || this.dying || !this.bridgeInReach(talk.bank) || !this.terrainSystem.caveBridge?.banks.includes(talk.bank)) this.endTalk();
      return;
    }
    if (talk.hold && !this.playerSystem.wantsMove()) talk.hold = false;
    const root = this.playerSystem.root;
    const gone = !root || this.editor.active || this.dying || !this.creatureSystem.npcs.includes(talk.npc);
    if (gone || Math.hypot(talk.npc.x - root.position.x, talk.npc.z - root.position.z) > Math.max(TALK_LEAVE, talk.leave || 0)) this.endTalk();
  },

  startBanter(key) {
    this.banter = [...BANTERS[key]];
  },

  tickBanter() {
    const root = this.playerSystem.root;
    if (!this.banter || !root || this.talk || this.remarksMuted() || this.npcBubble.speaking()) return;
    const [who, line] = this.banter.shift();
    const npc = this.creatureSystem.npcs.find((item) => item.type.npc.dialogue === who);
    if (!npc || this.npcBusy(npc) || Math.hypot(npc.x - root.position.x, npc.z - root.position.z) > BANTER_HEARD) {
      this.banter = null;
      return;
    }
    if (!this.banter.length) this.banter = null;
    this.npcBubble.say(line);
    this.npcBubbleOwner = npc;
    this.log.add(`${this.npcName(npc)}: „${line}“`, 'speech', null, 'talk');
  },

  hailPlayer() {
    const root = this.playerSystem.root;
    if (!root || this.hailHush > 0 || this.editor.active || this.dying || this.playerSystem.lying || this.playerSystem.inCombat()) return;
    for (const npc of this.creatureSystem.npcs) {
      if ((npc.level || 0) !== (this.playerSystem.level || 0) || npc.engaged || this.npcBusy(npc)) continue;
      const distance = Math.hypot(npc.x - root.position.x, npc.z - root.position.z);
      const hail = (npc.type.npc.hail || []).find((item) => distance <= item.reach && this.dialogues.passes(item.when));
      if (!hail) continue;
      if (!this.talkTo(npc)) return;
      this.talk.hold = true;
      this.talk.leave = distance + HAIL_LEAVE_SLACK;
      return;
    }
  },

  npcErrand(npc) {
    if (npc.type.npc.toll) return this.tollPost(npc);
    const errand = npc.type.npc.errand;
    const now = errand ? this.quests.currentStep(errand.quest) : null;
    if (!now || now.type === 'talk') return null;
    const step = QUESTS[errand.quest].steps.find((item) => item.type === 'reach');
    const kill = QUESTS[errand.quest].steps.find((item) => item.type === 'kill');
    const root = this.playerSystem.root;
    const follower = root && (this.playerSystem.level || 0) === (npc.level || 0)
      ? { x: root.position.x, z: root.position.z }
      : null;
    const prey = now.type === 'kill' ? now.target : null;
    const via = now.type === 'reach' && errand.via ? { x: errand.via[0] * CELL_SIZE, z: errand.via[1] * CELL_SIZE } : null;
    return step ? { x: step.at[0] * CELL_SIZE, z: step.at[1] * CELL_SIZE, pace: errand.pace, prey, quarry: kill ? kill.target : null, follower, via } : null;
  },

  npcPreyGone(npc) {
    const errand = npc.type.npc.errand;
    const step = errand ? this.quests.currentStep(errand.quest) : null;
    if (!step || step.type !== 'kill') return;
    if (errand.empty) this.log.add(`${this.npcName(npc)}: „${errand.empty}“`, 'speech', null, 'talk');
    if (errand.emptyMark && this.quests.progress(errand.quest) === 0) this.dialogues.remember(errand.emptyMark);
    this.questEvent('kill', step.target, step.count - this.quests.progress(errand.quest));
  },

  fireChores(keeper) {
    const fires = this.campfireSystem;
    const fuelKey = keeper.fuel;
    return fires.fires.filter((item) => item.level === 0).map((item) => ({
      key: `${item.cx}|${item.cz}`,
      x: item.x,
      z: item.z,
      lit: item.lit,
      fuel: item.fuel,
      canLight: !item.lit && !fires.drenched(item.entry),
      canFeed: fires.fits(item, fuelKey),
    }));
  },

  tendFire(key, fuelKey) {
    const fires = this.campfireSystem;
    const item = fires.fires.find((fire) => fire.level === 0 && `${fire.cx}|${fire.cz}` === key);
    if (!item) return;
    if (item.lit) fires.addFuel(item, fuelKey);
    else fires.kindle(item, fuelKey);
  },

  openDoorsForNpcs() {
    const buildings = this.buildingSystem;
    for (const npc of this.creatureSystem.npcs) {
      if (npc.mode !== 'roam' || (npc.level || 0) !== 0) continue;
      if (buildings.insideAt(npc.x, npc.z) === buildings.insideAt(npc.targetX, npc.targetZ)) continue;
      const pace = npc.type.walkSpeed * npc.tier.speed * this.simSystem.speed;
      for (const door of buildings.doors) {
        if (door.kind !== 'hinge' || door.goal > 0 || buildings.barred(door)) continue;
        if (Math.hypot(door.x - npc.x, door.z - npc.z) > pace * door.style.seconds + NPC_DOOR_MARGIN || !buildings.toggleDoor(door)) continue;
        const ear = this.listener();
        this.audioSystem.play('doorOpen', { distance: Math.hypot(door.x - ear.x, door.z - ear.z) });
      }
    }
  },

  doorLock(door) {
    const building = getBuilding(door.building);
    const lock = building && building.lock;
    return lock && this.inventorySystem.count(lock.key) <= 0 ? lock : null;
  },

  doorLocked(door) {
    const lock = this.buildingSystem.barred(door) ? door.bar : this.doorLock(door);
    const root = this.playerSystem.root;
    if (!lock || door.goal > 0 || (door.secret && this.playerSystem.level < 0) || (root && this.buildingSystem.insideAt(root.position.x, root.position.z))) return false;
    this.log.add(lock.note, 'warn');
    this.audioSystem.play('denied');
    if (lock.quest) this.questEvent('try', lock.quest);
    return true;
  },

  closeLockedDoors() {
    const root = this.playerSystem.root;
    if (!root) return;
    const clear = (x, z) => Math.hypot(x - root.position.x, z - root.position.z) > LOCKED_DOOR_CLEAR
      && this.creatureSystem.npcs.every((npc) => Math.hypot(x - npc.x, z - npc.z) > LOCKED_DOOR_CLEAR);
    for (const door of this.buildingSystem.doors) {
      if (door.kind === 'hinge' && door.goal > 0 && this.doorLock(door) && clear(door.x, door.z)) this.buildingSystem.toggleDoor(door);
    }
  },

  playDoorShut(door) {
    const ear = this.listener();
    this.audioSystem.play('doorClose', { distance: Math.hypot(door.x - ear.x, door.z - ear.z) });
  },
};
