// Najde souvislé části rostliny i přes švy textury, kde je stejný bod uložen víckrát.
export function plantParts(positions, indices) {
  const count = positions.length / 3;
  const parent = new Uint32Array(count);
  const points = new Map();
  for (let i = 0; i < count; i++) {
    const key = positions[i * 3] + ',' + positions[i * 3 + 1] + ',' + positions[i * 3 + 2];
    if (!points.has(key)) points.set(key, i);
    parent[i] = points.get(key);
  }
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const first = root(indices[i]);
    parent[root(indices[i + 1])] = first;
    parent[root(indices[i + 2])] = first;
  }
  const groups = new Map();
  for (let i = 0; i < count; i++) {
    const first = root(i);
    if (!groups.has(first)) groups.set(first, []);
    groups.get(first).push(i);
  }
  return groups.values();
}
