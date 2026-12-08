// Kouzla — co dělají a jak dlouho platí. Stejné kouzlo smí umět tvor i hráč;
// kdo kouzlo umí, jak dlouho ho vyvolává (podle své animace) a jak často ho obnovuje, je zapsané u něj.
export const SPELLS = {
  magic_armor: {
    label: 'Magická zbroj',
    text: 'Kolem těla krouží světélka, která tlumí fyzické rány.',
    armor: 20,
    seconds: 15,
    sounds: { up: 'magicArmorUp', hit: 'magicArmorHit', fade: 'magicArmorFade' },
  },
};

export function getSpell(key) {
  return SPELLS[key] || null;
}
