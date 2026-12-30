// Hranice oblastí v mapě — která buňka povrchu patří do které oblasti.
// Ukládá se úsporně po řádcích: u každé oblasti seznam úseků [z, od x, do x].
import { REGIONS } from '../catalogs/regions.js';

const isRun = (run) => Array.isArray(run) && run.length === 3 && run.every(Number.isInteger) && run[1] <= run[2];

export function regionsOf(stored) {
  const out = {};
  for (const key of Object.keys(REGIONS)) {
    const runs = stored && Array.isArray(stored[key]) ? stored[key].filter(isRun).map((run) => [...run]) : [];
    if (runs.length) out[key] = runs;
  }
  return out;
}

export function regionGrid(regions) {
  const grid = new Map();
  for (const [key, runs] of Object.entries(regions || {})) {
    for (const [cz, from, to] of runs) {
      for (let cx = from; cx <= to; cx += 1) grid.set(`${cx},${cz}`, key);
    }
  }
  return grid;
}

export function regionsFromGrid(grid) {
  const rows = new Map();
  for (const [cell, key] of grid) {
    const [cx, cz] = cell.split(',').map(Number);
    if (!rows.has(cz)) rows.set(cz, []);
    rows.get(cz).push([cx, key]);
  }
  const regions = {};
  for (const cz of [...rows.keys()].sort((a, b) => a - b)) {
    let last = null;
    for (const [cx, key] of rows.get(cz).sort((a, b) => a[0] - b[0])) {
      if (last && last.key === key && last.run[2] === cx - 1) {
        last.run[2] = cx;
        continue;
      }
      last = { key, run: [cz, cx, cx] };
      if (!regions[key]) regions[key] = [];
      regions[key].push(last.run);
    }
  }
  return regionsOf(regions);
}
