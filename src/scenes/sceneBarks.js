// Část herní scény: postavy bez rozhovoru (`npc.bark`, věty v catalogs/barks.js) — po oslovení se otočí a prohodí větu v bublině, občas něco utrousí samy
// a při otravování jim dojde trpělivost. Patří sem i cedulka „Chybí model“ nad postavami s `placeholder` (jen při vývoji, Shift+F3 ji schová).
// Patří ke GameScene (sdílí její this).
import { getBarks } from '../data/catalogs/barks.js';
import { randomIn } from '../utils/rng.js';

const PATIENCE = 3;
const CALM_AFTER = 45;
const REPLY_MIN_SECONDS = 0.7;
const SITUATION_CHANCE = 0.7;
const LISTEN_REACH = 4.5;
const ASIDE_REACH = 6;
const ASIDE_FIRST = [3, 10];
const ASIDE_GAP = [60, 140];
const TAG_REACH = 25;
const TAG_OVER_HEAD = 0.45;

export default {
  barkMood(npc) {
    this.barkMoods ??= new WeakMap();
    if (!this.barkMoods.has(npc)) this.barkMoods.set(npc, { asked: 0, askedAt: -Infinity, asideIn: randomIn(ASIDE_FIRST), said: new Set(), last: null });
    return this.barkMoods.get(npc);
  },

  freshLine(mood, lines) {
    if (lines.every((line) => mood.said.has(line))) for (const line of lines) mood.said.delete(line);
    const fresh = lines.filter((line) => !mood.said.has(line) && (line !== mood.last || lines.length === 1));
    const line = fresh[Math.floor(Math.random() * fresh.length)];
    mood.said.add(line);
    mood.last = line;
    return line;
  },

  barkSituations(barks, mood) {
    return barks.situations.filter((item) => (!item.rain || this.isRaining())
      && (!item.night || this.isNight())
      && (!item.armed || this.playerSystem.weaponDrawn)
      && this.dialogues.passes(item.when))
      .flatMap((item) => item.lines)
      .filter((line) => !mood.said.has(line));
  },

  barkReply(barks, mood) {
    const tired = mood.asked - PATIENCE;
    if (tired > barks.pester.length) return barks.done[Math.floor(Math.random() * barks.done.length)];
    if (tired > 0) return barks.pester[tired - 1];
    const situations = this.barkSituations(barks, mood);
    return this.freshLine(mood, situations.length && Math.random() < SITUATION_CHANCE ? situations : barks.lines);
  },

  barkAt(npc) {
    const mood = this.barkMood(npc);
    const now = this.simSystem.time;
    if (now - mood.askedAt < REPLY_MIN_SECONDS) return true;
    if (now - mood.askedAt > CALM_AFTER) mood.asked = 0;
    mood.asked += 1;
    mood.askedAt = now;
    const line = this.barkReply(getBarks(npc.type.npc.bark), mood);
    const root = this.playerSystem.root;
    this.playerSystem.faceTo(npc.x, npc.z);
    if (this.barkTo !== npc) this.endBark();
    if (!npc.seated && this.creatureSystem.beginTalk(npc, root)) this.barkTo = npc;
    this.sayBark(npc, line);
    this.log.add(`${this.npcName(npc)}: „${line}“`, 'speech', null, 'talk');
    return true;
  },

  sayBark(npc, line) {
    this.npcBubble.say(line);
    this.npcBubbleOwner = npc;
    this.barkMood(npc).asideIn = randomIn(ASIDE_GAP);
  },

  endBark() {
    if (this.barkTo) this.creatureSystem.endTalk(this.barkTo);
    this.barkTo = null;
  },

  tickBarks(dt) {
    const root = this.playerSystem.root;
    if (!root) return;
    const gap = (npc) => Math.hypot(npc.x - root.position.x, npc.z - root.position.z);
    const heard = this.barkTo;
    if (heard && (this.npcBubbleOwner !== heard || !this.npcBubble.speaking() || gap(heard) > LISTEN_REACH)) this.endBark();
    const quiet = this.talk || this.remarksMuted() || this.npcBubble.speaking() || this.playerSystem.inCombat();
    for (const npc of this.creatureSystem.npcs) {
      if (!npc.type.npc.bark) continue;
      const mood = this.barkMood(npc);
      mood.asideIn -= dt;
      if (quiet || mood.asideIn > 0 || npc.unseen || this.npcBusy(npc)) continue;
      if ((npc.level || 0) !== (this.playerSystem.level || 0) || gap(npc) > ASIDE_REACH) continue;
      this.sayBark(npc, this.freshLine(mood, getBarks(npc.type.npc.bark).asides));
      return;
    }
  },

  toggleModelTags() {
    this.modelTagsHidden = !this.modelTagsHidden;
    this.log.add(this.modelTagsHidden ? 'Cedulky chybějících modelů jsou schované.' : 'Cedulky chybějících modelů jsou vidět.', 'info');
  },

  refreshModelTags() {
    if (!import.meta.env.DEV) return;
    const root = this.playerSystem.root;
    const items = [];
    if (root && this.loaded && !this.paused && !this.modelTagsHidden && !this.remarksMuted()) {
      for (const npc of this.creatureSystem.npcs) {
        if (!npc.type.placeholder || npc.unseen || (this.npcBubbleOwner === npc && this.npcBubble.speaking())) continue;
        const { x, y, z } = npc.rig.head.getAbsolutePosition();
        if (Math.hypot(x - root.position.x, z - root.position.z) > TAG_REACH) continue;
        const point = this.screenPointOf(x, y + TAG_OVER_HEAD, z);
        if (point) items.push({ key: npc.slotKey, x: point.x, y: point.y });
      }
    }
    this.modelTags.update(items);
  },
};
