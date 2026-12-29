// Kouzla — co dělají a jak dlouho platí (na hráči playerSeconds, když je zapsané). Stejné kouzlo smí umět tvor i hráč;
// kdo kouzlo umí, jak dlouho ho vyvolává (podle své animace) a jak často ho obnovuje, je zapsané u něj.
// `ink` je kresba na svitku s kouzlem: barva svítícího znaku a znak jako cesta v mřížce 24 × 24 (stejný znak má ikona efektu), `filled` ho vyplní; `sparks` jsou barvy jisker při čtení, bez nich modrofialové.
// `bolt` je kouzlo házené z ruky; vzhled má podle druhu poškození (effects/spellLooks.js). Navíc umí `burn` (hoření), `chill` (zpomalení, `pace` je zbylé tempo) a `chain` (přeskok na další tvory). S `strike` kouzlo neletí, ale udeří hned.
import { ASSET_DIRS } from './assetPaths.js';
import { DAMAGE_TYPES } from './damage.js';

const BOLT_ENERGY = 60;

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
    energy: BOLT_ENERGY,
    bolt: { damage: 150, damageType: 'fire', burn: { damage: 15, seconds: 4 }, range: 18, speed: 18 },
    sounds: { up: 'fireSummon', hold: 'spellBall', launch: 'fireThrow', impact: 'fireImpact', fade: 'fireFizzle' },
    sparks: [[1, 0.8, 0.42], [1, 0.45, 0.1], [0.35, 0.07, 0]],
    ink: { color: '#ff7a2b', sign: 'M12 2.5c.8 3.8 6.5 6 6.5 11.5a6.5 6.5 0 0 1-13 0c0-2.6 1.3-4.4 2.8-5.6 0 1.6.7 2.7 1.9 3.1C9.6 8 10.4 5 12 2.5z M12 13c1.6 1.6 2.5 2.7 2.5 4a2.5 2.5 0 0 1-5 0c0-1.3.9-2.4 2.5-4z' },
  },
  ice_arrow: {
    label: 'Ledový šíp',
    image: `${ASSET_DIRS.itemIcons}ice_arrow.png`,
    text: 'V dlani narostou ledové hroty, které hodíš po tvorovi. Zasažený prochladne, hýbe se a útočí pomaleji.',
    energy: BOLT_ENERGY,
    bolt: { damage: 140, damageType: 'ice', chill: { pace: 0.5, seconds: 8 }, range: 18, speed: 20 },
    sounds: { up: 'magicLightUp', launch: 'fireThrow', impact: 'magicArmorHit', fade: 'magicLightFade' },
    sparks: [[0.85, 0.97, 1], [0.35, 0.75, 1], [0.03, 0.15, 0.4]],
    ink: { color: '#5cc8f5', sign: 'M12 12L12 3 M9.8 4.2L12 6.4L14.2 4.2 M12 12L19.8 7.5 M17.7 6.2L16.8 9.2L19.9 10 M12 12L19.8 16.5 M19.9 14L16.8 14.8L17.7 17.8 M12 12L12 21 M14.2 19.8L12 17.6L9.8 19.8 M12 12L4.2 16.5 M6.3 17.8L7.2 14.8L4.1 14 M12 12L4.2 7.5 M4.1 10L7.2 9.2L6.3 6.2' },
  },
  chain_lightning: {
    label: 'Řetězový blesk',
    image: `${ASSET_DIRS.itemIcons}chain_lightning.png`,
    text: 'V dlani ti zapraskají výboje. Blesk udeří okamžitě a z tvora přeskočí na další poblíž.',
    energy: BOLT_ENERGY,
    bolt: { damage: 130, damageType: 'lightning', chain: { targets: 2, share: 0.6, range: 5 }, range: 18, strike: true },
    sounds: { up: 'magicArmorUp', impact: 'fireImpact', fade: 'magicArmorFade' },
    sparks: [[0.85, 0.93, 1], [0.35, 0.55, 1], [0.04, 0.06, 0.4]],
    ink: { color: '#e8c81e', filled: true, sign: 'M13.5 2.5L5 13.5h6L9.5 21.5 19 9.5h-6.5z' },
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
    const { damage, burn, chill } = spell.bolt;
    out.bolt = { ...spell.bolt, damage: stronger(damage) };
    if (burn) out.bolt.burn = { ...burn, damage: stronger(burn.damage) };
    if (chill) out.bolt.chill = { ...chill, seconds: longer(chill.seconds) };
  }
  return out;
}

export function spellSummary(spell) {
  if (!spell) return '';
  if (spell.bolt) return `poškození ${DAMAGE_TYPES[spell.bolt.damageType].by} ${spell.bolt.damage}`;
  if (spell.armor) return `zbroj +${spell.armor}`;
  if (spell.senseRange) return `cítíš okolí do ${spell.senseRange} m`;
  return spell.light ? 'svítící koule' : '';
}

export function spellEffect(key) {
  const spell = getSpell(key);
  return spell ? { label: spell.label, kind: 'buff', text: spell.text } : {};
}
