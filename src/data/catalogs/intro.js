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
    look: [0.8, -0.8, 0],
    lookSeconds: 1.4,
  },
  point: { at: 'hermit', seconds: 3.6, text: 'Tamhle nad útesem stoupá kouř. Snad tam někdo bude.' },
};
