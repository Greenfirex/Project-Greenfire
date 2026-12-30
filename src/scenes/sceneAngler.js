// Část herní scény: postava, která rybaří na mole (`camp.fishing` v katalogu tvorů). Nahodí, čeká, občas zabere a vytáhne rybu, nebo nic;
// když je hráč poblízku, okomentuje to v bublině. Při rozhovoru vlasec stáhne a prut drží dál. Patří ke GameScene (sdílí její this).
import FishingTackle from '../effects/fishingTackle.js';
import { FISH_SPECIES, FISHING, ROD_MOTIONS } from '../data/catalogs/fishing.js';
import { randomIn } from '../utils/rng.js';

const FACING_SLACK = 0.25;
const HEARD_FROM = 10;
const FLOAT_SIDE = 0.8;
const REEL_CLOSEST = 0.45;
const REEL_LOAD = 0.45;

const NEXT = { rest: 'cast', cast: 'wait', wait: 'bite', bite: 'hook', hook: 'reel', reel: 'land', land: 'rest' };
const MOTIONS = { cast: 'cast', hook: 'hook', reel: 'reel', land: 'catch' };

export default {
  updateAnglers(dt) {
    this.anglers ??= new Map();
    const { npcs } = this.creatureSystem;
    for (const [npc, angler] of this.anglers) {
      if (npcs.includes(npc) && this.creatureSystem.standingAt(npc, 'fishing')) continue;
      angler.tackle.dispose();
      npc.fishing = null;
      this.anglers.delete(npc);
    }
    for (const npc of npcs) {
      if (!this.creatureSystem.standingAt(npc, 'fishing')) continue;
      if (!this.anglers.has(npc)) this.anglers.set(npc, this.newAngler());
      this.fishAsAngler(npc, this.anglers.get(npc), dt);
    }
  },

  newAngler() {
    const tackle = new FishingTackle(this.s, (x, z) => this.waterSystem.surfaceHeightAt(x, z));
    return { tackle, phase: 'rest', time: 0, length: randomIn([1.5, 4]), nibbleIn: 0, thrown: false, spot: null, fish: null };
  },

  fishAsAngler(npc, angler, dt) {
    const { tackle } = angler;
    const plan = npc.type.camp.fishing;
    const settled = !npc.talkWith && Math.cos(npc.renderFacing - npc.spot.facing) > Math.cos(FACING_SLACK);
    if (!settled) {
      if (angler.phase !== 'rest') tackle.hang();
      this.anglerPhase(npc, angler, 'rest', plan);
    } else {
      angler.time += dt;
      if (angler.time >= angler.length) this.anglerPhase(npc, angler, NEXT[angler.phase], plan);
      this.anglerWork(npc, angler, dt, plan);
    }
    const motion = MOTIONS[angler.phase] || 'idle';
    npc.fishing = { motion, time: angler.time, length: angler.length };
    if (angler.phase !== 'wait' && angler.phase !== 'rest') npc.timer = Math.max(npc.timer, 1);
    const rod = npc.rig && npc.rig.rod;
    tackle.setShown(Boolean(rod && rod.grip) && !npc.unseen);
    if (!tackle.shown) return;
    tackle.place(rod.grip, rod.aim, rod.forward);
    tackle.update(dt);
  },

  anglerPhase(npc, angler, phase, plan) {
    const { tackle } = angler;
    const clipLength = (motion) => npc.type.rig.choreLength(npc.rig, ROD_MOTIONS[motion].anim) || 1;
    angler.phase = phase;
    angler.time = 0;
    if (phase === 'rest') {
      angler.length = randomIn(plan.rest);
      tackle.releaseFish();
    } else if (phase === 'cast') {
      angler.length = clipLength('cast');
      angler.thrown = false;
      const { x, z, facing } = npc.spot;
      const side = (Math.random() * 2 - 1) * FLOAT_SIDE;
      angler.spot = {
        x: x + Math.sin(facing) * plan.cast + Math.cos(facing) * side,
        z: z + Math.cos(facing) * plan.cast - Math.sin(facing) * side,
      };
    } else if (phase === 'wait') {
      angler.length = randomIn(plan.wait);
      angler.nibbleIn = randomIn(plan.nibble);
    } else if (phase === 'bite') {
      angler.length = FISHING.biteWindow;
      tackle.bite(true);
    } else if (phase === 'hook') {
      angler.length = clipLength('hook');
      tackle.bite(false);
      angler.fish = Math.random() < plan.luck ? this.anglerFish() : null;
      this.waterSystem.splash(angler.spot.x, angler.spot.z, 0.6);
    } else if (phase === 'reel') {
      angler.length = clipLength('reel') * plan.reels;
    } else if (phase === 'land') {
      angler.length = clipLength('catch');
      tackle.land(FISHING.landSeconds, angler.fish);
      this.npcMutters(npc, angler.fish ? plan.lines.caught : plan.lines.missed);
    }
  },

  anglerWork(npc, angler, dt, plan) {
    const { tackle, phase, spot } = angler;
    if (phase === 'cast' && !angler.thrown && angler.time >= ROD_MOTIONS.cast.release) {
      angler.thrown = true;
      const { base, perMeter } = FISHING.castSeconds;
      tackle.cast(spot, base + perMeter * plan.cast, (at) => this.waterSystem.splash(at.x, at.z, 0.5));
    } else if (phase === 'wait') {
      angler.nibbleIn -= dt;
      if (angler.nibbleIn > 0) return;
      angler.nibbleIn = randomIn(plan.nibble);
      tackle.nibble();
    } else if (phase === 'reel') {
      const share = 1 - (1 - REEL_CLOSEST) * (angler.time / angler.length);
      tackle.fight({ x: npc.x + (spot.x - npc.x) * share, z: npc.z + (spot.z - npc.z) * share }, angler.fish ? REEL_LOAD : 0);
    }
  },

  anglerFish() {
    const kinds = Object.values(FISH_SPECIES).filter((fish) => fish.waters.includes('lake') && !fish.only);
    const fish = kinds[Math.floor(Math.random() * kinds.length)];
    return { kind: fish.kind, length: randomIn(fish.size) / 100 };
  },

  npcMutters(npc, lines) {
    const root = this.playerSystem.root;
    if (!root || npc.unseen || this.talk || this.remarksMuted() || this.npcBubble.speaking()) return;
    if (Math.hypot(root.position.x - npc.x, root.position.z - npc.z) > HEARD_FROM) return;
    this.npcBubble.say(lines[Math.floor(Math.random() * lines.length)]);
    this.npcBubbleOwner = npc;
  },
};
