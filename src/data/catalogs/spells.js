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
  magic_light: {
    label: 'Světlo',
    text: 'Vedle tebe se vznáší zářivá koule a svítí na cestu.',
    light: true,
    seconds: 180,
    sounds: { up: 'magicArmorUp', fade: 'magicArmorFade' },
    ink: { color: '#6fc8ff', sign: 'M12 8a4 4 0 1 0 .01 0z M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.5 5.5l2 2 M16.5 16.5l2 2 M18.5 5.5l-2 2 M7.5 16.5l-2 2' },
  },
  sixth_sense: {
    label: 'Šestý smysl',
    text: 'Vycítíš věci k sebrání a tvory kolem sebe, i když na ně nevidíš.',
    senseRange: 25,
    seconds: 45,
    sounds: { up: 'magicArmorUp', fade: 'magicArmorFade' },
    ink: { color: '#ffc44d', sign: 'M2.5 12c2.6-4.4 5.8-6.5 9.5-6.5s6.9 2.1 9.5 6.5c-2.6 4.4-5.8 6.5-9.5 6.5S5.1 16.4 2.5 12z M12 9a3 3 0 1 0 .01 0z' },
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
  if (!spell) return '';
  if (spell.armor) return `zbroj +${spell.armor}`;
  if (spell.senseRange) return `cítíš okolí do ${spell.senseRange} m`;
  return spell.light ? 'svítící koule' : '';
}

export function spellEffect(key) {
  const spell = getSpell(key);
  return spell ? { label: spell.label, kind: 'buff', text: spell.text } : {};
}
