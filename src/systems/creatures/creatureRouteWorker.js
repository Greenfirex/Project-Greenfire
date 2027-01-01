// Hledá cestu mimo hlavní vlákno po už změřených průchodech.
// Pokud narazí na neznámou buňku, předá hledání zpět scéně.
import { findCellPath } from '../../utils/gridPath.js';

const graph = new Map();
const missing = Symbol();

self.onmessage = ({ data }) => {
  if (data.reset) graph.clear();
  for (const [key, edges] of data.cells) graph.set(key, edges);
  if (!data.search) return;
  const { id, search } = data;
  let expanded = 0;
  const neighbours = ({ i, j, level }) => {
    const edges = graph.get(`${i},${j},${level}`);
    if (!edges) throw missing;
    expanded += 1;
    return edges;
  };
  try {
    const path = findCellPath({ ...search, neighbours });
    self.postMessage({ id, path, expanded });
  } catch (error) {
    if (error !== missing) throw error;
    self.postMessage({ id });
  }
};
