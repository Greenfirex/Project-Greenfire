// Cestování runovým kamenem — místa, kde stojí runové kameny (`RUNE_PLACES`), znak, který je na nich i na kameni v batohu, a čísla cesty.
// Znak jsou čáry v mřížce 24 × 24 (y roste dolů); kreslí se podle nich rytina na kameni v krajině i svítící znamení při kouzlu.
// Nové místo = záznam tady a kus nábytku se stejným `use.place` ve furniture.js.
export const RUNE_ITEM = 'rune_stone';

export const RUNE_LINES = [
  [[12, 2], [12, 22]],
  [[12, 5], [17.5, 10], [12, 15], [6.5, 10], [12, 5]],
  [[7, 19], [12, 15], [17, 19]],
];

export const RUNE_INK = {
  color: '#5fe6cf',
  sign: RUNE_LINES.map((line) => line.map(([x, y], index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' ')).join(' '),
};

export const RUNE_SPARKS = [[0.75, 1, 0.94], [0.25, 0.85, 0.74], [0.02, 0.28, 0.26]];

export const RUNE_TRAVEL = {
  castSeconds: 3.5,
  cooldownHours: 12,
  dangerReach: 16,
  arriveAhead: 1.3,
  leaveSeconds: 1.25,
  flightSeconds: 0.9,
  landSeconds: 1.1,
};

export const RUNE_PLACES = {
  cabin: { label: 'Zřícenina za srubem' },
  harbor: { label: 'Cesta k přístavu' },
};
