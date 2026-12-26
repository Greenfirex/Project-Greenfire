// Zkouška příběhu (F3, jen při vývoji) — kde hráč začne, když si vybere krok hlavní linky: úkol → cíl kroku → buňka na povrchu [cx, cz].
// Seznam kroků i věci u sebe se berou z úkolů, rozhovorů a nálezů; krok, který tu chybí, začne rovnou u svého cíle.
export const STORY_STARTS = {
  castaway: {
    wayside_ruins: [0, -12],
    inland_valley: [-20, -8],
    hermit: [-14, 3],
  },
  captain_log: {
    log_cabin: [-12, 10],
    pirate_harbor: [-66, 80],
    log_tavern: [-88, 76],
    shipwreck: [-49, -10],
    log_wreck: [-50, -14],
    lighthouse: [31, 27],
    lighthouse_door: [29, 29],
    lighthouse_cave: [36, 43],
    log_lighthouse: [33, 43],
  },
};

export const STORY_TEST_SPEED = 2.5;
