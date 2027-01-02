// Rozcestníky — kam šipky ukazují (`SIGN_PLACES`) a které šipky má který rozcestník (`SIGNPOSTS`).
// Místo se stavbou bere polohu a značku na mapě od stavby (`building` je klíč stavby nebo skupiny staveb), krajina má buňku `at`.
// `toward` je směr, kudy z rozcestí vede cesta, ne vzdušná čára: stupně po směru hodin, 0 sever, 90 východ. Kus na mapě si rozcestník vybírá polem `signpost`.
export const SIGN_PLACES = {
  cabin: { label: 'Srub', building: 'pirate_cabin' },
  lighthouse: { label: 'Maják', building: 'lighthouse' },
  fishers: { label: 'Rybářský kemp', building: 'fishing_camp' },
  ruins: { label: 'Rozvaliny', building: 'wayside_ruins' },
  wreck: { label: 'Vrak lodi', building: 'shipwreck' },
  beach: { label: 'Pláž', at: [-1, -12] },
  shrine: { label: 'Svatyně', building: 'gravel_ruins' },
  harbor: { label: 'Přístav', building: 'pirate_harbor' },
  hunter: { label: 'Srub lovkyně', building: 'hunter_cabin' },
  chapel: { label: 'Kaple', building: 'meadow_shrine' },
  sawmill: { label: 'Pila', building: 'sawmill_shelter' },
  mountains: { label: 'Hory', at: [-134, 50] },
  tavern: { label: 'Hospoda', building: 'pirate_harbor' },
  witch: { label: 'Dům čarodějnice', building: 'voodoo_shack' },
  swamp: { label: 'Bažina', at: [-76, 146] },
};

export const SIGNPOSTS = {
  above_cabin: [{ to: 'cabin', toward: -90 }, { to: 'lighthouse', toward: 81 }, { to: 'fishers', toward: 12 }, { to: 'ruins', toward: -175 }],
  past_ruins: [{ to: 'cabin', toward: 14 }, { to: 'wreck', toward: -76 }, { to: 'beach', toward: 95 }],
  lake_east: [{ to: 'shrine', toward: 0 }, { to: 'fishers', toward: -87 }, { to: 'lighthouse', toward: 135 }, { to: 'cabin', toward: 172 }],
  lake_west: [{ to: 'fishers', toward: 90 }, { to: 'harbor', toward: -37 }, { to: 'wreck', toward: 180 }],
  harbor_road: [{ to: 'harbor', toward: -56 }, { to: 'hunter', toward: 15 }, { to: 'shrine', toward: 50 }, { to: 'fishers', toward: 168 }],
  hunter_woods: [{ to: 'hunter', toward: -129 }, { to: 'chapel', toward: 100 }, { to: 'shrine', toward: 180 }],
  above_harbor: [{ to: 'harbor', toward: 160 }, { to: 'sawmill', toward: -23 }, { to: 'mountains', toward: -78 }],
  harbor_west: [{ to: 'tavern', toward: 80 }, { to: 'witch', toward: -139 }],
  swamp_edge: [{ to: 'swamp', toward: 14 }, { to: 'sawmill', toward: -126 }, { to: 'hunter', toward: 150 }],
  below_totems: [{ to: 'chapel', toward: 145 }, { to: 'swamp', toward: -112 }, { to: 'hunter', toward: -172 }],
};

export const PLAIN_SIGNPOST = [{ toward: 104 }, { toward: -74 }, { toward: 40 }];
