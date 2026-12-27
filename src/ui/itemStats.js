// Co předmět dělá (jídlo, lék, svitek s kouzlem, zbraň, výbava) jako nadpisy, barevné řádky a poznámky.
// Stejný výpis ukazuje detail v inventáři i okno výroby, aby se popisy nerozcházely.
import { ITEM_TYPES, ITEM_TAG_LABELS, itemFill, itemFood, itemSpell, itemWeapon } from '../data/catalogs/items.js';
import { getSpell, playerSpellSeconds, empowerSpell } from '../data/catalogs/spells.js';
import { DAMAGE_TYPES } from '../data/catalogs/damage.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';
import { EFFECTS, effectSummary } from '../data/catalogs/effects.js';
import { scaleDamage } from '../utils/combatRoll.js';
import { weaponBlows } from '../utils/weaponBlows.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { COMBO_END_ATTACK, SKILLS } from '../data/catalogs/skills.js';

export function decimal(value) {
  return (Number(value) || 0).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
}

function foodSection(food) {
  const lines = [];
  if (food.attribute) lines.push({ label: PLAYER_STAT_INFO[food.attribute].label, value: '+1 natrvalo', tone: 'buff' });
  if (food.heal > 0) {
    lines.push({ label: 'Zdraví', value: `+${decimal(food.heal)}${food.instant ? ' ihned' : ''}`, tone: 'health' });
    if (!food.instant) {
      const perSecond = Number.isFinite(food.perSecond) && food.perSecond > 0 ? food.perSecond : food.heal;
      lines.push({ label: 'Rychlost', value: `${decimal(perSecond)} zdraví / s`, tone: 'health' });
      lines.push({ label: 'Trvá', value: `${decimal(food.heal / perSecond)} s` });
    }
  }
  if (food.hunger > 0) lines.push({ label: 'Sytost', value: `+${decimal(food.hunger)}`, tone: 'hunger' });
  if (food.thirst > 0) lines.push({ label: 'Voda', value: `+${decimal(food.thirst)}`, tone: 'thirst' });
  if (food.poison) lines.push({ label: 'Jed', value: `−${decimal(food.poison.damage)} zdraví za ${decimal(food.poison.seconds)} s`, tone: 'poison' });
  const buff = food.buff ? EFFECTS[food.buff] : null;
  if (buff) {
    lines.push({ label: `${buff.label} na ${decimal(buff.seconds / 60)} min`, value: effectSummary(food.buff), tone: 'buff' });
    lines.push({ note: buff.meal === 'drink'
      ? 'Efekt z pití. Najednou platí jeden z jídla a jeden z pití; další pití s efektem tenhle nahradí.'
      : 'Efekt z jídla. Najednou platí jeden z jídla a jeden z pití; další jídlo s efektem tenhle nahradí.' });
  }
  if (food.medicine) {
    if (food.medicine.curesPoison) lines.push({ label: 'Otrava', value: 'zastaví', tone: 'buff' });
    lines.push({ label: 'Přikládání', value: `${decimal(food.medicine.seconds)} s` });
    lines.push({ note: 'Lék si postava přikládá na místě. Pohyb nebo zásah přikládání přeruší a lék zůstane v batohu. Jde použít i najezený.' });
  }
  if (food.leaves) lines.push({ note: 'Po vypití ti zůstane prázdná láhev a můžeš ji znovu naplnit.' });
  return { heading: 'Efekt', lines };
}

let spellBonus = null;

export function setSpellBonus(bonus) {
  spellBonus = bonus;
}

function spellSection(base, readSeconds) {
  const spell = empowerSpell(base, spellBonus);
  const lines = [];
  if (readSeconds > 0) lines.push({ label: 'Čtení', value: `${decimal(readSeconds)} s` });
  if (spell.armor > 0) lines.push({ label: 'Zbroj', value: `+${decimal(spell.armor)}`, tone: 'buff' });
  if (spell.senseRange > 0) lines.push({ label: 'Dosah', value: `${decimal(spell.senseRange)} m`, tone: 'buff' });
  if (spell.bolt) {
    const { damage, burn, range } = spell.bolt;
    lines.push({ label: 'Poškození ohněm', value: String(damage), tone: 'buff' });
    lines.push({ label: 'Hoření', value: `${burn.damage} za sekundu, ${burn.seconds} s`, tone: 'buff' });
    lines.push({ label: 'Dolet', value: `${range} m` });
    lines.push({ label: 'V ruce vydrží', value: `${spell.holdSeconds} s` });
    lines.push({ note: `${spell.text} Levé kliknutí ji hodí. Čtení přeruší pohyb nebo zásah a svitek pak zůstane v batohu; dočtený se spotřebuje, i když kouli nehodíš.` });
    return { heading: `Kouzlo · ${spell.label}`, lines };
  }
  lines.push({ label: 'Trvá', value: `${decimal(playerSpellSeconds(spell))} s` });
  lines.push({ note: `${spell.text} Čtení přeruší pohyb nebo zásah a svitek pak zůstane v batohu. Dočtený svitek se spotřebuje; další svitek kouzlo obnoví na plný čas.` });
  return { heading: `Kouzlo · ${spell.label}`, lines };
}

function blowLines(blow, scale) {
  return [
    { label: 'Poškození', value: String(scaleDamage(blow.damage, scale)) },
    { label: 'Dosah', value: `${decimal(blow.reach)} m` },
    { label: 'Úhel', value: `${Math.round(blow.arc)}°` },
    { label: 'Prodleva', value: `${decimal(blow.cooldown)} s` },
    ...(blow.cost > 0 ? [{ label: 'Energie', value: String(Math.round(blow.cost)) }] : []),
  ];
}

export function weaponGripLabel(weapon) {
  return weapon.hands === 2 ? 'Obouruční zbraň' : 'Jednoruční zbraň';
}

export function weaponSeriesNote(weapon, level = null) {
  const combos = weapon?.primary?.combos;
  if (!combos) return '';
  const steps = combos[level ?? (combos.length - 1)];
  const count = level === 0 && weapon.primary.noviceSwings ? 1 : steps.length;
  const hits = count === 1 ? '1 rána' : count < 5 ? `${count} rány` : `${count} ran`;
  let text = level == null ? `Podle dovednosti až ${hits} v sérii.`
    : count === 1 ? 'Jednotlivé údery bez série.' : `${hits} v sérii.`;
  if (level > 0 && count > 1) text += ` Závěr série má útok +${COMBO_END_ATTACK}.`;
  const last = steps.at(-1);
  if (Array.isArray(last) && last.every((key) => weapon.swings?.[key]?.knockdown)) {
    const finish = level == null ? 'Bojovník může poslední ranou' : 'Poslední rána může';
    return `${text} ${finish} srazit goblina k zemi.`;
  }
  if (!weapon.finisher) return text;
  const bonus = Math.round((weapon.finisher.damage - 1) * 100);
  const unlock = level >= 1 ? 'Poslední rána' : 'Od stupně Učeň poslední rána';
  return `${text} ${unlock} v sérii způsobí o ${bonus} % víc poškození a nestojí energii.`;
}

export function blowSections(weapon, scale = 1) {
  const { primary } = weaponBlows(weapon);
  const skill = SKILLS[(weapon || PLAYER_BASE.punch || {}).skill];
  const lines = blowLines(primary, scale);
  const series = weaponSeriesNote(weapon);
  if (series) {
    lines.push({ note: series });
  } else if ((weapon || PLAYER_BASE.punch).secondary && skill?.technique) {
    lines.push({ note: `Od stupně Učeň můžeš pravým tlačítkem použít techniku ${skill.technique.label}.` });
  }
  return [{ heading: 'Rána · levé tlačítko', lines }];
}

export function itemStatSections(key, scale = 1) {
  const sections = [];
  const food = itemFood(key);
  if (food) sections.push(foodSection(food));
  if (itemFill(key)) sections.push({ heading: 'Naplnění', lines: [{ note: 'Stoupni si k jezeru, řece nebo kaluži v jeskyni a klikni na láhev. Naplníš všechny prázdné najednou. Mořská voda se pít nedá.' }] });
  const spell = getSpell(itemSpell(key));
  if (spell) sections.push(spellSection(spell, ITEM_TYPES[key].read ? ITEM_TYPES[key].read.seconds : 0));
  const weapon = itemWeapon(key);
  if (weapon) {
    const type = weapon.damageType ? DAMAGE_TYPES[weapon.damageType] : null;
    const lines = [];
    lines.push({ label: 'Úchop', value: weaponGripLabel(weapon) });
    if (type) lines.push({ label: 'Typ poškození', value: type.short });
    if (weapon.armorBypass) lines.push({ label: 'Průraz zbroje', value: `${weapon.armorBypass * 100} %` });
    lines.push({ label: 'Útok', value: `+${Number(weapon.attack) || 0}` });
    if (SKILLS[weapon.skill]) lines.push({ label: 'Dovednost', value: SKILLS[weapon.skill].label });
    sections.push({ heading: ITEM_TAG_LABELS.weapon, lines }, ...blowSections(weapon, scale));
  }
  const def = ITEM_TYPES[key];
  const bonus = Object.entries((def && def.bonus) || {}).filter(([, value]) => Number.isFinite(value) && value !== 0);
  if (bonus.length) {
    sections.push({
      heading: ITEM_TAG_LABELS[def.kind] || 'Výbava',
      lines: bonus.map(([stat, value]) => {
        const info = PLAYER_STAT_INFO[stat];
        return { label: info ? info.label : stat, value: `${value > 0 ? '+' : ''}${value}` };
      }),
    });
  }
  return sections;
}

export function statHeading(text) {
  const heading = document.createElement('div');
  heading.className = 'inv-detail__heading';
  heading.textContent = text;
  return heading;
}

export function statRow(label, value, tone = '') {
  const row = document.createElement('div');
  row.className = tone ? `inv-detail__row inv-detail__row--${tone}` : 'inv-detail__row';
  const left = document.createElement('span');
  left.textContent = label;
  const right = document.createElement('strong');
  right.textContent = value;
  row.append(left, right);
  return row;
}

export function statNote(text) {
  const note = document.createElement('div');
  note.className = 'inv-detail__description';
  note.textContent = text;
  return note;
}

export function appendStatSections(container, sections) {
  for (const section of sections) {
    container.appendChild(statHeading(section.heading));
    for (const line of section.lines) {
      container.appendChild(line.note ? statNote(line.note) : statRow(line.label, line.value, line.tone));
    }
  }
}
