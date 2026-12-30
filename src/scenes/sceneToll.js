// Část herní scény: postava, která hlídá průchod (`npc.toll` v katalogu tvorů). Hráče bez splněné podmínky dál nepustí neviditelná stěna
// přes celou šířku průchodu, ven pustí vždy. Postava stěnu jen „hraje“: uhýbá za hráčem, okřikne ho v bublině a po splnění podmínky ustoupí stranou (jen s `aside`).
// Průchodů může mít `gate` víc (seznam), postava drží ten nejbližší svému místu. S `menace` při okřiknutí celá stráž průchodu tasí zbraň.
// Patří ke GameScene (sdílí její this).
import { CELL_SIZE } from '../utils/gridMath.js';
import { PLAYER_OVERHEAD_HEIGHT } from './sceneSettings.js';

const INWARD_SLACK = 1e-6;
const SHOUT_REST_MS = 2500;

function tollGate(npc) {
  const gates = [npc.type.npc.toll.gate].flat();
  const gap = (gate) => Math.hypot(gate.x * CELL_SIZE - npc.originX, gate.z * CELL_SIZE - npc.originZ);
  return gates.reduce((best, gate) => (gap(gate) < gap(best) ? gate : best));
}

export default {
  tollKeepers() {
    return this.creatureSystem.npcs.filter((npc) => npc.type.npc.toll && !this.dialogues.passes(npc.type.npc.toll.until));
  },

  tollStops(x, z, level, here) {
    if (level !== 0 || this.editor.active) return false;
    const keeper = this.tollKeepers().find((npc) => {
      const gate = tollGate(npc);
      const past = (gate.x * CELL_SIZE - x) * gate.side;
      const inward = (here.x - x) * gate.side;
      return past > 0 && past - inward <= gate.depth && inward > INWARD_SLACK && Math.abs(z - gate.z * CELL_SIZE) <= gate.half;
    });
    if (!keeper) return false;
    this.tollBumped = keeper;
    return true;
  },

  tollSlide(x, z) {
    const here = this.playerSystem.root.position;
    return this.tollStops(x, z, this.playerSystem.level, here) ? { x: here.x, z } : null;
  },

  tollPost(npc) {
    const { toll } = npc.type.npc;
    if (this.dialogues.passes(toll.until)) return !toll.aside ? null : { x: toll.aside[0] * CELL_SIZE, z: toll.aside[1] * CELL_SIZE };
    const root = this.playerSystem.root;
    if (!root || (this.playerSystem.level || 0) !== 0) return null;
    const { x, z } = root.position;
    const outside = (x - npc.originX) * tollGate(npc).side > 0;
    if (!outside || Math.hypot(x - npc.originX, z - npc.originZ) > toll.watch) return null;
    const side = Math.max(-toll.sway, Math.min(toll.sway, z - npc.originZ));
    return { x: npc.originX, z: npc.originZ + side, face: { x, z } };
  },

  tickToll() {
    const keeper = this.tollBumped;
    this.tollBumped = null;
    if (keeper) this.drawTollWeapons(keeper);
    if (!keeper || this.talk || this.remarksMuted() || performance.now() < (this.tollQuietUntil || 0)) return;
    const { lines } = keeper.type.npc.toll;
    this.tollLine = ((this.tollLine ?? -1) + 1) % lines.length;
    this.npcBubble.say(lines[this.tollLine]);
    this.npcBubbleOwner = keeper;
    this.tollQuietUntil = this.npcBubble.until + SHOUT_REST_MS;
  },

  drawTollWeapons(keeper) {
    const { menace } = keeper.type.npc.toll;
    if (!menace || this.talk) return;
    const gate = tollGate(keeper);
    for (const npc of this.tollKeepers()) if (tollGate(npc) === gate) this.creatureSystem.menace(npc, menace);
  },

  refreshNpcBubble() {
    const npc = this.npcBubbleOwner;
    if (!npc || !this.loaded || this.paused || this.remarksMuted() || !this.npcBubble.speaking() || !this.creatureSystem.npcs.includes(npc)) {
      this.npcBubble.update(null);
      return;
    }
    const { x, y, z } = npc.holder.position;
    const point = this.screenPointOf(x, y + PLAYER_OVERHEAD_HEIGHT, z);
    this.npcBubble.update(point ? { x: point.x, y: point.y } : null);
  },
};
