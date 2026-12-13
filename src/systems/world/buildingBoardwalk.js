// Část staveb: dřevěné lávky a molo na kůlech — plošiny z prken v pevné výšce, schody mezi nimi a na zem,
// uvazovací kůly. Kde je pod okrajem hloubka, stojí zábradlí (dotažené až k místu, kde lávka dosedne na zem)
// a pod okrajem neviditelná zarážka, aby se pod lávku nedalo vlézt. Lanový most (`ropes`) vypadá jako lanový most
// v terénu a visí mezi plošinou a podlahou, na kterou navazuje (i jiné stavby: lávky se staví až po ostatních stavbách);
// zábradlí plošiny v šířce mostu končí a lana mostu se uvážou na jeho krajní sloupky.
// Patří k BuildingSystem (sdílí jeho this).
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { placeAlongX, placeAlongZ, roughLog } from '../../utils/buildingGeometry.js';
import { villageDetails } from './buildingVillage.js';
import { POLE_WALK, getBuilding } from '../../data/catalogs/buildings.js';
import { smoothstep } from '../../utils/noise.js';
import { buildRopeBridge, ropeDeckAt, ropeSag, ROPE_BRIDGE } from '../../utils/ropeBridgeShape.js';
import { plankMaterial } from '../../utils/plankFactory.js';
import { seedFor } from '../../utils/rng.js';
import { ROPE_TEXTURE } from '../../data/catalogs/assetPaths.js';

const EDGE_STEP = 0.25;
const EDGE_PROBE = 0.2;
const JOIN_HEIGHT = 0.8;
const WALL_JOIN = 1.6;
const SKIRT_DROP = 0.75;
const SKIRT_DEPTH = 2.2;
const SKIRT_GAP = 0.1;
const MIN_RUN = 0.4;
const ROPE_END_PROBE = 0.3;
const ROPE_WALK_STEP = 0.25;
const ROPE_BLOCK_BELOW = 0.1;
const RAIL_POST_INSET = 0.05;

export default {
  buildBoardwalk(plan, walk) {
    const style = (piece) => piece.poles === undefined ? walk : piece.poles ? POLE_WALK : getBuilding('boardwalk').boardwalk;
    plan.openings = [];
    const decks = walk.decks.map((deck) => ({ x0: deck.area[0], z0: deck.area[1], x1: deck.area[2], z1: deck.area[3], y: deck.y, rails: deck.rails !== false }));
    const logs = plan.walls;
    decks.forEach((deck, i) => {
      const selected = style(walk.decks[i]);
      plan.walls = selected.logs || logs;
      this.boardwalkDeck(plan, selected.floor, deck);
    });
    for (const flight of walk.stairs || []) {
      const selected = style(flight);
      plan.walls = selected.logs || logs;
      this.boardwalkStairs(plan, selected, flight);
    }
    plan.walls = logs;
    (walk.ropes || []).forEach((rope, index) => this.boardwalkRope(plan, walk, rope, index));
    decks.forEach((deck, i) => this.boardwalkEdges(plan, style(walk.decks[i]), deck));
    for (const [x, z] of walk.bollards || []) this.boardwalkBollard(plan, walk.bollard, x, z);
    if (walk.gate) villageDetails(this, plan, walk);
  },

  boardwalkDeck(plan, floor, deck) {
    const width = deck.x1 - deck.x0;
    const depth = deck.z1 - deck.z0;
    const plankAlongX = width < depth;
    const edgeMoss = (x, z) => 0.15 + 0.35 * (1 - smoothstep(0, 1, Math.min(x - deck.x0, deck.x1 - x, z - deck.z0, deck.z1 - z)));
    if (floor.poles) {
      const [from, to, start, end] = plankAlongX ? [deck.x0, deck.x1, deck.z0, deck.z1] : [deck.z0, deck.z1, deck.x0, deck.x1];
      const count = Math.max(1, Math.round((end - start) / floor.poles));
      const step = (end - start) / count;
      for (let i = 0; i < count; i++) {
        const radius = step * (0.46 + plan.rng() * 0.07);
        const log = roughLog(plan.rng, plan.walls, from - plan.rng() * 0.16, to + plan.rng() * 0.16, deck.y - radius, radius, 4);
        this.addLog(plan, log, (plankAlongX ? placeAlongX : placeAlongZ)(start + step * (i + 0.5)), this.logShade(plan));
      }
    } else this.plankField(plan, deck, plankAlongX, floor, edgeMoss, (x, z) => this.holeGrowth(plan, x, z));
    plan.walk.push({ x0: deck.x0, x1: deck.x1, z0: deck.z0, z1: deck.z1, y: deck.y });

    const over = floor.joist;
    const long = plankAlongX ? depth : width;
    const beams = Math.max(1, Math.round(long / floor.joistSpacing));
    if (plankAlongX) {
      for (const x of [deck.x0, deck.x1]) this.joist(plan, floor, false, x, deck.z0 - over, deck.z1 + over, deck.y);
      for (let i = 0; i <= beams; i++) this.joist(plan, floor, true, deck.z0 + (depth * i) / beams, deck.x0 - over, deck.x1 + over, deck.y - floor.joist * 2);
    } else {
      for (const z of [deck.z0, deck.z1]) this.joist(plan, floor, true, z, deck.x0 - over, deck.x1 + over, deck.y);
      for (let i = 0; i <= beams; i++) this.joist(plan, floor, false, deck.x0 + (width * i) / beams, deck.z0 - over, deck.z1 + over, deck.y - floor.joist * 2);
    }

    if (deck.braced) return;
    const top = deck.y + this.joistTop(floor) - floor.joist * 2;
    const stops = (from, to) => {
      const span = to - from - floor.postInset * 2;
      const count = Math.max(1, Math.round(span / floor.postSpacing));
      return Array.from({ length: count + 1 }, (_, i) => from + floor.postInset + (span * i) / count);
    };
    for (const x of stops(deck.x0, deck.x1)) {
      for (const z of [deck.z0 + floor.postInset, deck.z1 - floor.postInset]) this.stilt(plan, floor, x, z, top);
    }
    for (const z of stops(deck.z0, deck.z1).slice(1, -1)) {
      for (const x of [deck.x0 + floor.postInset, deck.x1 - floor.postInset]) this.stilt(plan, floor, x, z, top);
    }
  },

  boardwalkStairs(plan, walk, flight) {
    const along = flight.alongX ? 0 : 1;
    const groundY = (at) => {
      const [x, z] = flight.alongX ? [at, (flight.across[0] + flight.across[1]) / 2] : [(flight.across[0] + flight.across[1]) / 2, at];
      return plan.groundAt(x, z);
    };
    const startY = flight.from === 'ground' ? groundY(flight.start) : flight.from;
    const endY = flight.to === 'ground' ? groundY(flight.end) : flight.to;
    const rail = flight.rail === undefined ? null : flight.across[flight.rail] + (flight.rail ? 0.05 : -0.05);
    this.stairFlight(plan, walk.stairStyle, { alongX: Boolean(flight.alongX), start: flight.start, end: flight.end, across: flight.across, startY, endY, rail });
    if (along === 0) plan.keepClear.push({ x0: Math.min(flight.start, flight.end) - 0.3, x1: Math.max(flight.start, flight.end) + 0.3, z0: flight.across[0] - 0.3, z1: flight.across[1] + 0.3 });
    else plan.keepClear.push({ x0: flight.across[0] - 0.3, x1: flight.across[1] + 0.3, z0: Math.min(flight.start, flight.end) - 0.3, z1: Math.max(flight.start, flight.end) + 0.3 });
  },

  boardwalkEdges(plan, walk, deck) {
    const edges = [
      { alongX: true, at: deck.z0, out: -1, from: deck.x0, to: deck.x1 },
      { alongX: true, at: deck.z1, out: 1, from: deck.x0, to: deck.x1 },
      { alongX: false, at: deck.x0, out: -1, from: deck.z0, to: deck.z1 },
      { alongX: false, at: deck.x1, out: 1, from: deck.z0, to: deck.z1 },
    ];
    const beside = (x, z) => plan.walk.filter((rect) => rect.y < deck.y + WALL_JOIN
      && x >= rect.x0 - 0.02 && x <= rect.x1 + 0.02 && z >= rect.z0 - 0.02 && z <= rect.z1 + 0.02);
    for (const edge of edges) {
      const kinds = [];
      for (let a = edge.from + EDGE_STEP / 2; a < edge.to; a += EDGE_STEP) {
        const [x, z] = edge.alongX ? [a, edge.at + edge.out * EDGE_PROBE] : [edge.at + edge.out * EDGE_PROBE, a];
        const next = beside(x, z);
        if (next.some((rect) => rect.y > deck.y - JOIN_HEIGHT)) {
          kinds.push({ a, kind: null, drop: 0 });
          continue;
        }
        const below = next.reduce((best, rect) => Math.max(best, rect.y), -Infinity);
        const drop = deck.y - Math.max(plan.groundAt(x, z), below);
        kinds.push({ a, kind: drop > walk.railDrop && deck.rails ? 'rail' : drop > SKIRT_DROP ? 'skirt' : null, drop });
      }
      if (kinds.some((sample) => sample.kind === 'rail')) {
        for (const sample of kinds) if (sample.drop > walk.railReach) sample.kind = 'rail';
      }
      const runs = [];
      for (const sample of kinds) {
        const last = runs[runs.length - 1];
        if (last && last.kind === sample.kind) last.to = sample.a + EDGE_STEP / 2;
        else runs.push({ kind: sample.kind, from: sample.a - EDGE_STEP / 2, to: sample.a + EDGE_STEP / 2 });
      }
      const place = edge.alongX ? placeAlongX(edge.at) : placeAlongZ(edge.at);
      for (const run of this.openedRuns(plan, edge, runs)) {
        if (!run.kind || run.to - run.from < MIN_RUN) continue;
        this.addBlock(plan, place, run.from, run.to, deck.y - SKIRT_DEPTH, deck.y - SKIRT_GAP, 0.05);
        if (run.kind !== 'rail') continue;
        const inset = edge.out * -0.06;
        this.railedEdge(plan, walk.rail, { alongX: edge.alongX, at: edge.at + inset, from: run.from + RAIL_POST_INSET, to: run.to - RAIL_POST_INSET }, deck.y);
      }
    }
  },

  openedRuns(plan, edge, runs) {
    const gaps = plan.openings.filter((gap) => gap.alongX === edge.alongX && Math.abs(gap.at - edge.at) < 0.05);
    let pieces = runs;
    for (const gap of gaps) {
      pieces = pieces.flatMap((run) => {
        if (!run.kind || gap.to <= run.from || gap.from >= run.to) return [run];
        return [{ ...run, to: gap.from }, { ...run, from: gap.to }].filter((piece) => piece.to - piece.from > 0);
      });
    }
    return pieces;
  },

  floorAt(plan, x, z) {
    const own = plan.walk.reduce((best, rect) => (x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1 ? Math.max(best, rect.y) : best), -Infinity);
    if (Number.isFinite(own)) return { y: own, floor: true };
    const point = Vector3.TransformCoordinates(new Vector3(x, 0, z), plan.world);
    const other = this.walkHeightAt(point.x, point.z);
    return other === null ? { y: plan.groundAt(x, z), floor: false } : { y: other, floor: true };
  },

  boardwalkRope(plan, walk, rope, index) {
    const R = ROPE_BRIDGE;
    const u0 = Math.min(rope.from, rope.to);
    const u1 = Math.max(rope.from, rope.to);
    const spot = (u, v) => (rope.alongX ? [u, v] : [v, u]);
    const ends = [this.floorAt(plan, ...spot(u0 - ROPE_END_PROBE, rope.at)), this.floorAt(plan, ...spot(u1 + ROPE_END_PROBE, rope.at))];
    const bridge = {
      axis: rope.alongX ? 'x' : 'z',
      u0,
      u1,
      vc: rope.at,
      hA: ends[0].y,
      hB: ends[1].y,
      ends: ends.map((end) => (end.floor ? { rail: walk.rail.height } : null)),
      groundAt: plan.groundAt,
    };
    for (const u of [u0, u1]) plan.openings.push({ alongX: !rope.alongX, at: u, from: rope.at - R.railSide + RAIL_POST_INSET, to: rope.at + R.railSide - RAIL_POST_INSET });
    bridge.sag = ropeSag(bridge);
    const built = buildRopeBridge(bridge, seedFor(0, plan.key, index, 0));
    plan.sheets.push(
      { suffix: `ropeBridgeWood${index}`, buffer: built.wood, material: plankMaterial(this.s) },
      { suffix: `ropeBridgeRope${index}`, buffer: built.rope, material: this.texturedMaterial('buildingRopeBridgeMat', ROPE_TEXTURE, null) },
    );
    const steps = Math.max(1, Math.ceil((u1 - u0) / ROPE_WALK_STEP));
    for (let k = 0; k < steps; k += 1) {
      const a = u0 + ((u1 - u0) * k) / steps;
      const b = u0 + ((u1 - u0) * (k + 1)) / steps;
      const y = ropeDeckAt(bridge, (a + b) / 2);
      const [v0, v1] = [rope.at - R.walkHalf, rope.at + R.walkHalf];
      plan.walk.push(rope.alongX ? { x0: a, x1: b, z0: v0, z1: v1, y } : { x0: v0, x1: v1, z0: a, z1: b, y });
    }
    const bottom = Math.min(bridge.hA, bridge.hB) - bridge.sag - ROPE_BLOCK_BELOW;
    const top = Math.max(bridge.hA, bridge.hB) + R.railHeight;
    for (const side of [-1, 1]) {
      const v = rope.at + side * R.railSide;
      this.addBlock(plan, rope.alongX ? placeAlongX(v) : placeAlongZ(v), u0, u1, bottom, top, 0.05);
    }
  },

  boardwalkBollard(plan, bollard, x, z) {
    const top = plan.walk.reduce((best, rect) => (x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1 ? Math.max(best, rect.y) : best), -Infinity);
    const base = Number.isFinite(top) ? top : plan.groundAt(x, z);
    this.railPost(plan, { post: bollard.radius, lean: bollard.lean }, x, z, plan.groundAt(x, z) - bollard.sink, base + bollard.height);
    plan.blocks.push({ alongX: true, at: z, from: x - bollard.radius, to: x + bollard.radius, bottom: base, top: base + bollard.height, half: bollard.radius });
  },
};
