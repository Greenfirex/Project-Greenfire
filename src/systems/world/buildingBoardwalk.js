// Část staveb: dřevěné lávky a molo na kůlech — plošiny z prken v pevné výšce, schody mezi nimi a na zem,
// uvazovací kůly. Kde je pod okrajem hloubka, stojí zábradlí (dotažené až k místu, kde lávka dosedne na zem)
// a pod okrajem neviditelná zarážka, aby se pod lávku nedalo vlézt. Patří k BuildingSystem (sdílí jeho this).
import { placeAlongX, placeAlongZ } from '../../utils/buildingGeometry.js';
import { smoothstep } from '../../utils/noise.js';

const EDGE_STEP = 0.25;
const EDGE_PROBE = 0.2;
const JOIN_HEIGHT = 0.8;
const SKIRT_DROP = 0.75;
const SKIRT_DEPTH = 2.2;
const SKIRT_GAP = 0.1;
const MIN_RUN = 0.4;

export default {
  buildBoardwalk(plan, walk) {
    const floor = walk.floor;
    const decks = walk.decks.map((deck) => ({ x0: deck.area[0], z0: deck.area[1], x1: deck.area[2], z1: deck.area[3], y: deck.y, rails: deck.rails !== false }));
    for (const deck of decks) this.boardwalkDeck(plan, floor, deck);
    for (const flight of walk.stairs || []) this.boardwalkStairs(plan, walk, flight);
    for (const deck of decks) this.boardwalkEdges(plan, walk, deck);
    for (const [x, z] of walk.bollards || []) this.boardwalkBollard(plan, walk.bollard, x, z);
  },

  boardwalkDeck(plan, floor, deck) {
    const width = deck.x1 - deck.x0;
    const depth = deck.z1 - deck.z0;
    const plankAlongX = width < depth;
    const edgeMoss = (x, z) => 0.15 + 0.35 * (1 - smoothstep(0, 1, Math.min(x - deck.x0, deck.x1 - x, z - deck.z0, deck.z1 - z)));
    this.plankField(plan, deck, plankAlongX, floor, edgeMoss, (x, z) => this.holeGrowth(plan, x, z));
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
    const joined = (x, z) => plan.walk.some((rect) => rect !== deck && Math.abs(rect.y - deck.y) < JOIN_HEIGHT
      && x >= rect.x0 - 0.02 && x <= rect.x1 + 0.02 && z >= rect.z0 - 0.02 && z <= rect.z1 + 0.02);
    for (const edge of edges) {
      const kinds = [];
      for (let a = edge.from + EDGE_STEP / 2; a < edge.to; a += EDGE_STEP) {
        const [x, z] = edge.alongX ? [a, edge.at + edge.out * EDGE_PROBE] : [edge.at + edge.out * EDGE_PROBE, a];
        if (joined(x, z)) {
          kinds.push({ a, kind: null, drop: 0 });
          continue;
        }
        const drop = deck.y - plan.groundAt(x, z);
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
      for (const run of runs) {
        if (!run.kind || run.to - run.from < MIN_RUN) continue;
        this.addBlock(plan, place, run.from, run.to, deck.y - SKIRT_DEPTH, deck.y - SKIRT_GAP, 0.05);
        if (run.kind !== 'rail') continue;
        const inset = edge.out * -0.06;
        this.railedEdge(plan, walk.rail, { alongX: edge.alongX, at: edge.at + inset, from: run.from + 0.05, to: run.to - 0.05 }, deck.y);
      }
    }
  },

  boardwalkBollard(plan, bollard, x, z) {
    const top = plan.walk.reduce((best, rect) => (x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1 ? Math.max(best, rect.y) : best), -Infinity);
    const base = Number.isFinite(top) ? top : plan.groundAt(x, z);
    this.railPost(plan, { post: bollard.radius, lean: bollard.lean }, x, z, plan.groundAt(x, z) - bollard.sink, base + bollard.height);
    plan.blocks.push({ alongX: true, at: z, from: x - bollard.radius, to: x + bollard.radius, bottom: base, top: base + bollard.height, half: bollard.radius });
  },
};
