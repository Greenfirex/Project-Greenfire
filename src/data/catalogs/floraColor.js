// Barvy rostlin na jednom místě: společné doladění všech stromů a keřů a korekce modelů z Meshy.
// Korekce modelu srovná jeho listí na společnou žlutozelenou (mezi palmou a banánovníkem);
// barkTint přebarví vše, co není listí: kmeny palem a pandánů míří na společnou šedohnědou, araukárie na hnědou ostatních stromů.
export const FLORA_GRADE = {
  brightness: 1,
  warmth: 0,
  saturation: 1,
};

export const PLANT_VARIETY = { cool: [0.84, 0.92, 1.12], warm: [1.12, 1.05, 0.85] };

const ARAUCARIA = { leafTint: [0.83, 1.04, 0.44], saturation: 1.18, variety: 0.25 };

const MODEL_COLORS = {
  'araucaria_a.glb': ARAUCARIA,
  'araucaria_b.glb': ARAUCARIA,
  'araucaria_young_a.glb': ARAUCARIA,
  'araucaria_young_b.glb': ARAUCARIA,
  'palm_a.glb': { leafTint: [0.73, 1.07, 0.56], barkTint: [1.12, 1.25, 1.27], saturation: 1.2 },
  'palm_curved.glb': { leafTint: [0.75, 1.08, 0.92], barkTint: [0.88, 0.84, 0.73], saturation: 1.2 },
  'palm_cluster.glb': { leafTint: [0.59, 0.92, 0.41], barkTint: [0.95, 0.87, 0.75], saturation: 1.2 },
  'banana_a.glb': { leafTint: [0.77, 0.98, 1.06], saturation: 1.2 },
  'banana_b.glb': { leafTint: [0.64, 0.84, 0.51], saturation: 1.2 },
  'pandan_a.glb': { leafTint: [0.77, 1.11, 0.75], barkTint: [1.02, 0.97, 0.93], saturation: 1.2 },
  'pandan_b.glb': { leafTint: [0.61, 1.37, 0.53], barkTint: [0.93, 0.9, 0.81], saturation: 1.2 },
  'monstera.glb': { leafTint: [0.91, 1.1, 1.54], saturation: 1.2, variety: 0.7 },
  'healing_plant.glb': { leafTint: [0.8, 0.9, 1.74], saturation: 1.2 },
  'fern_meshy.glb': { leafTint: [1.45, 1.44, 0.57], saturation: 1.1, variety: 1 },
  'fern_nest.glb': { leafTint: [0.78, 0.94, 0.52], saturation: 1.2, variety: 1 },
  'elephant_ear_a.glb': { leafTint: [0.54, 0.73, 0.35], saturation: 1.25, variety: 1 },
  'elephant_ear_b.glb': { leafTint: [0.61, 0.86, 0.39], saturation: 1.25, variety: 1 },
  'tree_liana.glb': { leafTint: [0.6, 0.85, 0.4], saturation: 1.45 },
};

export function modelColorsFor(url) {
  if (!url) return null;
  const file = url.slice(url.lastIndexOf('/') + 1);
  return MODEL_COLORS[file] || null;
}
