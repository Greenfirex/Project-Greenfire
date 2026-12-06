// Převody mezi světovými souřadnicemi a buňkami mřížky.
// Jediné místo, které zná velikost buňky — zbytek kódu se ptá tady.
export const CELL_SIZE = 2;

function cellIndex(value) {
  return Math.floor(value / CELL_SIZE);
}

export function worldToCell(value) {
  return Math.round(value / CELL_SIZE);
}

export function cellToWorld(cell) {
  return cell * CELL_SIZE;
}

export function worldToCellCoords(x, z) {
  return { cx: worldToCell(x), cz: worldToCell(z) };
}

export function indexToCellCoords(x, z) {
  return { cx: cellIndex(x), cz: cellIndex(z) };
}

export function cellToWorldCoords(cx, cz) {
  return { x: cellToWorld(cx), z: cellToWorld(cz) };
}

export function cellKey(cx, cz) {
  return `${cx},${cz}`;
}

export function cellSetOf(cells) {
  if (cells instanceof Set) return cells;
  const set = new Set();
  for (const [cx, cz] of cells || []) set.add(cellKey(cx, cz));
  return set;
}
