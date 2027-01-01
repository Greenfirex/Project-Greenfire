// Náhodný obsah kontejnerů — co v nich může být a kolik kusů, a kvality od obyčejné po poklad.
// Kvalita říká, kolik věcí se vylosuje, jakou mají šanci na vzácnost (ta je u předmětu) a kolik zlaťáků přibude navrch.
// Kvalitu dostane kus v mapě v editoru (`grade`); bez ní platí výchozí kvalita tabulky.

export const LOOT_TABLES = {
  chest: {
    pool: {
      wood: [2, 5],
      stone: [2, 4],
      shell: [1, 3],
      stick: [2, 4],
      twine: [1, 3],
      leather: [1, 2],
      torch: [1, 2],
      arrow: [4, 8],
      rope: 1,
      lockpick: [1, 2],
      rum: 1,
      water_bottle_empty: 1,
      herb_paste: [1, 2],
      herb_mash: 1,
      healing_potion_small: 1,
      healing_potion: 1,
      swift_potion: 1,
      antidote_potion: 1,
      spear: 1,
      rusty_saber: 1,
      scroll_magic_light: 1,
      scroll_magic_armor: 1,
      scroll_sixth_sense: 1,
      scroll_fire_arrow: 1,
      scroll_ice_arrow: 1,
      scroll_chain_lightning: 1,
    },
    defaultGrade: 'plain',
    grades: {
      plain: { label: 'Obyčejná', picks: [2, 3], odds: { common: 80, uncommon: 18, rare: 2 }, gold: [2, 8] },
      guarded: { label: 'Střežená', picks: [3, 5], odds: { common: 45, uncommon: 40, rare: 15 }, gold: [10, 25] },
      treasure: { label: 'Poklad', picks: [4, 6], odds: { common: 15, uncommon: 45, rare: 40 }, gold: [30, 60] },
    },
  },
  skeleton: {
    pool: {
      twine: [1, 2],
      shell: [1, 2],
      stick: [1, 2],
      arrow: [2, 5],
      torch: 1,
      lockpick: 1,
      rum: 1,
      water_bottle_empty: 1,
    },
    defaultGrade: 'plain',
    grades: {
      plain: { label: 'Obyčejná', picks: [1, 2], odds: { common: 60, uncommon: 40 }, gold: [1, 6] },
    },
  },
};

export function getLootTable(key) {
  return LOOT_TABLES[key] || null;
}
