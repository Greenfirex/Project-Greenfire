// Část herní scény: příběhová místa — prohledání věci (klíč na kameni, prkna ve vraku, kámen v popelu), poznámka k věci na zemi,
// poklop, který drží, dokud hráč nepřečte daný nález, a zelený oheň. Patří ke GameScene (sdílí její this).
const FEED_REACH = 12;

export default {
  wireStory() {
    this.stationSystem.allowed = (when) => this.dialogues.passes(when);
    this.hailHush = 0;
  },

  searchSpot({ use }) {
    if (!this.dialogues.passes(use.when)) {
      this.playerSay(use.early);
      return;
    }
    if (use.sound) this.audioSystem.play(use.sound);
    if (use.hush) this.hailHush = use.hush;
    this.dialogues.remember(use.set);
    if (use.say) this.playerSay(use.say);
    if (use.gives) this.receiveItems(Object.entries(use.gives).map(([itemKey, amount]) => ({ itemKey, amount })));
    this.settleQuests();
  },

  syncHeldHatches() {
    for (const { door } of this.buildingSystem.hatches()) {
      if (door.until) this.buildingSystem.holdHatch(door, !this.quests.read.has(door.until));
    }
  },

  hatchHeld({ door }) {
    if (!door.until || this.quests.read.has(door.until)) return false;
    this.audioSystem.play('denied');
    this.playerSay(door.held);
    return true;
  },

  feedNearFire() {
    const { x, z } = this.playerSystem.root.position;
    const near = this.campfireSystem.nearestBurning(x, z, this.playerSystem.level || 0);
    if (near && near.distance <= FEED_REACH) this.campfireSystem.fill(near.item);
  },

  tickStory(dt) {
    this.hailHush = Math.max(0, this.hailHush - dt);
    this.campfireSystem.setHaunted(this.dialogues.passes({ has: 'stone_dug', not: 'fire_calm' }));
  },
};
