// Zkouška příběhu (F3, jen při vývoji) — kde hráč začne, když si vybere krok hlavní linky: úkol → cíl kroku → buňka na povrchu [cx, cz].
// Seznam kroků i věci u sebe se berou z úkolů, rozhovorů a nálezů; krok, který tu chybí, začne rovnou u svého cíle.
export const STORY_STARTS = {
  castaway: {
    wayside_ruins: [0, -12],
    inland_valley: [-20, -8],
    hermit: [-14, 3],
  },
  way_home: {
    cabin_key: [-13, 7],
    tobacco: [-12, 10],
    innkeeper: [-90, 77],
    ship_log: [-50, -14],
    lighthouse_door: [29, 29],
    lighthouse_cave: [36, 43],
    lighthouse_page: [33, 43],
    crew_drawing: [33, 43],
    hermit: [-13, 7],
    sea_stone: [-13, 7],
  },
};

export const STORY_TEST_SPEED = 2.5;
