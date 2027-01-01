// Průchodnost mezi sousedními políčky si hra pamatuje pro všechny tvory společně a okolí hráče propočítá dopředu po malých dávkách,
// aby se obraz nezasekl, když si tvor hráče všimne a hledá k němu cestu. Patří k CreatureSystem.
import { CELL_SIZE } from '../../utils/gridMath.js';
import { NEIGHBOURS_8 } from '../../utils/gridPath.js';

export const EDGE_BLOCKED = 0;
export const EDGE_OPEN = 1;
export const EDGE_BY_BUILDING = 2;

const PREPARE_RADIUS = 14;
const PREPARE_MS = 1;
const SEARCH_MS = 2;
const LONG_SEARCH_MS = 6;
const LONG_WAIT_MS = 200;
const WORKER_TIMEOUT_MS = 150;
export const PATH_JOB_EXPIRY = 0.3;
const PREPARE_CELLS = [];
for (let di = -PREPARE_RADIUS; di <= PREPARE_RADIUS; di += 1) {
  for (let dj = -PREPARE_RADIUS; dj <= PREPARE_RADIUS; dj += 1) {
    if (Math.hypot(di, dj) <= PREPARE_RADIUS) PREPARE_CELLS.push([di, dj]);
  }
}
PREPARE_CELLS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

export default {
  clearPathCache() {
    this.pathCells.clear();
    this.pathScan = null;
    this.pathJobs = new WeakMap();
    this.pathQueue.clear();
    this.workerCells = [];
    this.routeWorker?.postMessage({ reset: true, cells: [] });
  },

  stopRouteWorker() {
    this.routeWorker?.terminate();
    this.routeWorker = null;
    this.workerCells = [];
    for (const job of this.pathQueue) job.waiting = false;
  },

  startRouteWorker() {
    try {
      this.routeWorker = new Worker(new URL('./creatureRouteWorker.js', import.meta.url), { type: 'module' });
      this.routeWorker.onerror = () => this.stopRouteWorker();
      this.routeWorker.onmessage = ({ data }) => {
        for (const job of this.pathQueue) {
          if (job.id !== data.id || !job.waiting) continue;
          job.waiting = false;
          job.reply = data;
          break;
        }
      };
    } catch {
      this.stopRouteWorker();
    }
  },

  prepareCell(i, j, level) {
    const cell = this.cellInfo(i, j, level);
    if (cell.prepared || !cell.ok) return;
    cell.prepared = true;
    const edges = [];
    let simple = Boolean(this.routeWorker);
    for (const [di, dj] of NEIGHBOURS_8) {
      const x = i + di;
      const z = j + dj;
      const edge = this.cellEdge(i, j, x, z, level);
      if (edge === EDGE_BY_BUILDING) simple = false;
      if (!simple) continue;
      if ((!di || !dj) && this.levelAcross && this.levelAcross(i * CELL_SIZE, j * CELL_SIZE, level, x * CELL_SIZE, z * CELL_SIZE) !== level) simple = false;
      if (edge !== EDGE_OPEN) continue;
      if (di && dj && (this.cellEdge(i, j, x, j, level) !== EDGE_OPEN || this.cellEdge(i, j, i, z, level) !== EDGE_OPEN)) continue;
      edges.push({ i: x, j: z, level, layer: 0, y: this.cellInfo(x, z, level).y, cost: Math.hypot(di, dj) });
    }
    if (!simple) return;
    cell.shared = true;
    this.workerCells.push([`${i},${j},${level}`, edges]);
  },

  advancePaths() {
    const start = performance.now();
    let until = start + SEARCH_MS;
    let waiting = 0;
    while (waiting < this.pathQueue.size && performance.now() < until) {
      const job = this.pathQueue.values().next().value;
      const { creature } = job;
      if (creature.mode !== job.mode || creature.level !== job.level || this.now - job.used > PATH_JOB_EXPIRY) {
        this.cancelPath(creature);
        continue;
      }
      this.pathQueue.delete(job);
      this.pathQueue.add(job);
      if (job.waiting && performance.now() < job.timeout) {
        waiting += 1;
        continue;
      }
      waiting = 0;
      job.waiting = false;
      if (start - job.created > LONG_WAIT_MS) until = start + LONG_SEARCH_MS;
      this.planningDoors = Boolean(creature.type.npc);
      let step;
      try {
        step = job.search.next(job.reply);
      } finally {
        this.planningDoors = false;
      }
      job.reply = null;
      if (step.done) {
        job.path = step.value;
        this.pathQueue.delete(job);
      } else if (step.value && this.routeWorker) {
        job.waiting = true;
        job.timeout = performance.now() + WORKER_TIMEOUT_MS;
        this.routeWorker.postMessage({ id: job.id, cells: this.workerCells, search: step.value });
        this.workerCells = [];
      }
    }
  },

  cellEdge(fromI, fromJ, toI, toJ, level) {
    const from = this.cellInfo(fromI, fromJ, level);
    const to = this.cellInfo(toI, toJ, level);
    if (!from.ok || !to.ok) return EDGE_BLOCKED;
    const side = (toI - fromI + 1) * 3 + toJ - fromJ + 1;
    if (from.edges[side] === undefined) from.edges[side] = this.measureEdge(from, to, fromI, fromJ, toI, toJ, level);
    return from.edges[side];
  },

  measureEdge(from, to, fromI, fromJ, toI, toJ, level) {
    const fromX = fromI * CELL_SIZE;
    const fromZ = fromJ * CELL_SIZE;
    const toX = toI * CELL_SIZE;
    const toZ = toJ * CELL_SIZE;
    if (this.lineNearBuilding(fromX, fromZ, toX, toZ)) return EDGE_BY_BUILDING;
    if (Math.abs(to.y - from.y) <= this.stepLimit()) return EDGE_OPEN;
    return this.pathClear(fromX, fromZ, toX, toZ, level) ? EDGE_OPEN : EDGE_BLOCKED;
  },

  preparePaths() {
    if (this.routeWorker === undefined) this.startRouteWorker();
    const player = this.playerAt ? this.playerAt() : null;
    if (!player) return;
    const level = this.playerLevel ? this.playerLevel() : 0;
    const { i, j } = this.cellAt(player.x, player.z);
    this.cellInfo(i, j, level);
    if (this.pathQueue.size) this.advancePaths();
    let scan = this.pathScan;
    if (!scan || scan.i !== i || scan.j !== j || scan.level !== level) {
      scan = { i, j, level, next: 0 };
      this.pathScan = scan;
    }
    const until = performance.now() + PREPARE_MS;
    while (scan.next < PREPARE_CELLS.length && performance.now() < until) {
      const [di, dj] = PREPARE_CELLS[scan.next];
      scan.next += 1;
      this.prepareCell(i + di, j + dj, level);
    }
    if (this.workerCells.length && this.routeWorker) {
      this.routeWorker.postMessage({ cells: this.workerCells });
      this.workerCells = [];
    }
  },
};
