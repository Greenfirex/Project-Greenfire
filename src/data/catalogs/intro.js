// Úvod nové hry — postava se probouzí na pláži, vsedě se chytá za hlavu a rozhlíží, vstane, otočí se k ohni a ukáže na něj; nakonec karta prologu.
// `wake.at` a `sitAt` jsou vteřiny animace vstávání (Stand_Up1: do 1,8 s leží, kolem 3–4 s sedí, od 6,2 s stojí). `look` je natočení hlavy (radiány, kladně doleva).
// `zoom` je přiblížení kamery na začátku; od rozhlížení kamera odjíždí do běžné vzdálenosti. `point.at` je rozhovor postavy, ke které postava ukáže.
export const INTRO = {
  restSeconds: 1.4,
  sitAt: 3.4,
  zoom: 9,
  pullSeconds: 8,
  wake: { at: 1.5, text: 'Au… moje hlava…' },
  sit: {
    rubSeconds: 2.2,
    text: 'Kde to sakra jsem? Kde je loď?',
    look: [
      { until: 0.55, angle: 0 },
      { until: 1.65, angle: 0.82 },
      { until: 3.55, angle: -0.94 },
      { until: 4.25, angle: 0 },
    ],
  },
  search: { steady: 0.65, across: 1.7, notice: 3.05, turn: 3.65 },
  point: { at: 'hermit', speak: 0.65, seconds: 3.6, text: 'Tamhle nad útesem stoupá kouř. Snad tam někdo bude.' },
};
