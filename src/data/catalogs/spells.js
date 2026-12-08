// Kouzla — co dělají a jak dlouho platí (na hráči playerSeconds, když je zapsané). Stejné kouzlo smí umět tvor i hráč;
// kdo kouzlo umí, jak dlouho ho vyvolává (podle své animace) a jak často ho obnovuje, je zapsané u něj.
// `ink` je kresba na svitku s kouzlem: barva svítícího znaku a znak jako cesta v mřížce 24 × 24 (stejný znak má ikona efektu).
export const SPELLS = {
  magic_armor: {
    label: 'Magická zbroj',
    text: 'Kolem těla krouží světélka, která tlumí fyzické rány.',
    armor: 20,
    seconds: 15,
    playerSeconds: 60,
    sounds: { up: 'magicArmorUp', hit: 'magicArmorHit', fade: 'magicArmorFade' },
    ink: { color: '#8f72ff', sign: 'M12 3.5l7 2.5v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z M12 8l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z' },
  },
};

export function getSpell(key) {
  return SPELLS[key] || null;
}

export function playerSpellSeconds(spell) {
  return spell && spell.playerSeconds > 0 ? spell.playerSeconds : spell ? spell.seconds : 0;
}

export function spellSummary(key) {
  const spell = getSpell(key);
  return spell && spell.armor ? `zbroj +${spell.armor}` : '';
}

export function spellEffect(key) {
  const spell = getSpell(key);
  return spell ? { label: spell.label, kind: 'buff', text: spell.text } : {};
}
