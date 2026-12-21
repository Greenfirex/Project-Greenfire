// Kouzla — co dělají a jak dlouho platí (na hráči playerSeconds, když je zapsané). Stejné kouzlo smí umět tvor i hráč;
// kdo kouzlo umí, jak dlouho ho vyvolává (podle své animace) a jak často ho obnovuje, je zapsané u něj.
// `ink` je kresba na svitku s kouzlem: barva svítícího znaku a znak jako cesta v mřížce 24 × 24 (stejný znak má ikona efektu); `sparks` jsou barvy jisker při čtení, bez nich modrofialové.
import { ASSET_DIRS } from './assetPaths.js';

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
    sounds: { up: 'magicLightUp', fade: 'magicLightFade' },
    ink: { color: '#6fc8ff', sign: 'M12 8a4 4 0 1 0 .01 0z M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.5 5.5l2 2 M16.5 16.5l2 2 M18.5 5.5l-2 2 M7.5 16.5l-2 2' },
  },
  sixth_sense: {
    label: 'Šestý smysl',
    text: 'Vycítíš věci k sebrání a tvory kolem sebe, i když na ně nevidíš.',
    senseRange: 25,
    seconds: 45,
    sounds: { up: 'sixthSenseUp', fade: 'sixthSenseFade' },
    ink: { color: '#ffc44d', sign: 'M2.5 12c2.6-4.4 5.8-6.5 9.5-6.5s6.9 2.1 9.5 6.5c-2.6 4.4-5.8 6.5-9.5 6.5S5.1 16.4 2.5 12z M12 9a3 3 0 1 0 .01 0z' },
  },
  fire_arrow: {
    label: 'Ohnivý šíp',
    image: `${ASSET_DIRS.itemIcons}fire_arrow.png`,
    text: 'V dlani se rozhoří ohnivá koule, kterou hodíš po tvorovi. Zasažený chvíli hoří.',
    gesture: 'summon',
    holdSeconds: 30,
    bolt: { damage: [90, 130], damageType: 'fire', burn: { damage: 10, seconds: 4 }, range: 18, speed: 18 },
    sounds: { up: 'fireSummon', launch: 'fireThrow', impact: 'fireImpact', fade: 'fireFizzle' },
    sparks: [[1, 0.8, 0.42], [1, 0.45, 0.1], [0.35, 0.07, 0]],
    ink: { color: '#ff7a2b', sign: 'M12 2.5c.8 3.8 6.5 6 6.5 11.5a6.5 6.5 0 0 1-13 0c0-2.6 1.3-4.4 2.8-5.6 0 1.6.7 2.7 1.9 3.1C9.6 8 10.4 5 12 2.5z M12 13c1.6 1.6 2.5 2.7 2.5 4a2.5 2.5 0 0 1-5 0c0-1.3.9-2.4 2.5-4z' },
  },
};

export function getSpell(key) {
  return SPELLS[key] || null;
}

export function playerSpellSeconds(spell) {
  return spell && spell.playerSeconds > 0 ? spell.playerSeconds : spell ? spell.seconds : 0;
}

export function empowerSpell(spell, bonus) {
  if (!spell) return spell;
  const power = 1 + ((bonus && bonus.spellPower) || 0) / 100;
  const time = 1 + ((bonus && bonus.spellTime) || 0) / 100;
  const stronger = (value) => Math.round(value * power);
  const longer = (value) => Math.round(value * time);
  const out = { ...spell };
  if (spell.armor) out.armor = stronger(spell.armor);
  if (spell.seconds) out.seconds = longer(spell.seconds);
  if (spell.playerSeconds) out.playerSeconds = longer(spell.playerSeconds);
  if (spell.bolt) {
    const { damage, burn } = spell.bolt;
    out.bolt = { ...spell.bolt, damage: damage.map(stronger), burn: { ...burn, damage: stronger(burn.damage) } };
  }
  return out;
}

export function spellSummary(spell) {
  if (!spell) return '';
  if (spell.bolt) return `ohnivé poškození ${spell.bolt.damage[0]}–${spell.bolt.damage[1]}`;
  if (spell.armor) return `zbroj +${spell.armor}`;
  if (spell.senseRange) return `cítíš okolí do ${spell.senseRange} m`;
  return spell.light ? 'svítící koule' : '';
}

export function spellEffect(key) {
  const spell = getSpell(key);
  return spell ? { label: spell.label, kind: 'buff', text: spell.text } : {};
}
