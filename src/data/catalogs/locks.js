// Visací zámky na truhlách — jak přesně se u nich musí natočit paklíč a jaký stupeň páčení na ně stačí.
// Kus v mapě dostane zámek v editoru (`lock`). `tolerance` je povolená odchylka paklíče ve stupních, `range` vzdálenost, na které se zámek ještě trochu pootočí,
// a `turn` vteřiny na celé otočení. `LOCK_REMARKS` řekne postava v bublině: neví, co se zámkem, zámek je na ni těžký, nebo nemá paklíč.
export const LOCKPICK_ITEM = 'lockpick';

export const LOCKS = {
  simple: { label: 'Obyčejný zámek', level: 1, tolerance: 4, range: 22, turn: 0.5 },
  heavy: { label: 'Těžký zámek', level: 2, tolerance: 2.5, range: 12, turn: 0.7 },
};

export const LOCK_REMARKS = {
  untrained: [
    'Zamčeno. A já netuším, kterým koncem se do toho šťourá.',
    'Koukám do klíčové dírky a ona kouká na mě. Ani jeden nevíme, co dál.',
    'Zatřásl jsem s tím. To je celé, co o zámcích vím.',
    'Tohle chce někoho, kdo zámkům rozumí. Třeba nějakého tesaře.',
  ],
  tooHeavy: [
    'Takový kus železa. Na tohle jsem ještě krátký.',
    'Tenhle zámek dělal někdo, kdo nikomu nevěřil. Musím se toho naučit víc.',
  ],
  noPicks: [
    'Vím jak, ale nemám čím. Chce to paklíč.',
    'Prstem to neodemknu. Potřebuju paklíč.',
  ],
};

export function getLock(key) {
  return LOCKS[key] || null;
}
