// Co předmět dělá (jídlo, lék, svitek s kouzlem, zbraň, výbava) jako nadpisy, barevné řádky a poznámky.
// Stejný výpis ukazuje detail v inventáři i okno výroby, aby se popisy nerozcházely.
import { ITEM_TYPES, ITEM_TAG_LABELS, RECIPES, RECIPE_STATIONS, itemFill, itemFood, itemLesson, itemSpell, itemWeapon } from '../data/catalogs/items.js';
import { getSpell, playerSpellSeconds, empowerSpell } from '../data/catalogs/spells.js';
import { DAMAGE_TYPES } from '../data/catalogs/damage.js';
import { PLAYER_STAT_INFO, bonusValue } from '../data/catalogs/statInfo.js';
import { EFFECTS, effectSummary } from '../data/catalogs/effects.js';
import { scaleDamage } from '../utils/combatRoll.js';
import { weaponBlow, weaponShares } from '../utils/weaponBlows.js';

export function decimal(value) {
  return (Number(value) || 0).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
}

const BUFF_NOTES = {
  food: 'Efekt z jídla. Najednou platí jeden z jídla a jeden z pití; další jídlo s efektem tenhle nahradí.',
  drink: 'Efekt z pití. Najednou platí jeden z jídla a jeden z pití; další pití s efektem tenhle nahradí.',
  potion: 'Efekt z lektvaru. Platí vedle jídla i pití; další lektvar s efektem tenhle nahradí.',
};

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
    lines.push({ note: BUFF_NOTES[buff.meal] });
  }
  if (food.curesPoison) lines.push({ label: 'Otrava', value: 'zastaví', tone: 'buff' });
  if (food.medicine) {
    if (food.medicine.curesPoison) lines.push({ label: 'Otrava', value: 'zastaví', tone: 'buff' });
    if (food.medicine.stopsBleeding) lines.push({ label: 'Krvácení', value: 'zastaví', tone: 'buff' });
    lines.push({ label: 'Přikládání', value: `${decimal(food.medicine.seconds)} s` });
    lines.push({ note: 'Lék si postava přikládá na místě. Pohyb nebo zásah přikládání přeruší a lék zůstane v batohu. Jde použít i najezený.' });
  }
  if (food.leaves) lines.push({ note: 'Po vypití ti zůstane prázdná láhev a můžeš ji znovu naplnit.' });
  return { heading: 'Efekt', lines };
}

function lessonSection(dish) {
  const { cost, station } = RECIPES[dish];
  const parts = Object.entries(cost).map(([key, count]) => `${count}× ${ITEM_TYPES[key].displayName}`).join(', ');
  return { heading: 'Naučí tě', lines: [{ label: ITEM_TYPES[dish].displayName, value: station ? RECIPE_STATIONS[station].where : 'kdekoli', tone: 'buff' }, { note: `Suroviny: ${parts}.` }] };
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
    const { damage, damageType, burn, chill, chain, range } = spell.bolt;
    lines.push({ label: `Poškození ${DAMAGE_TYPES[damageType].by}`, value: String(damage), tone: 'buff' });
    if (burn) lines.push({ label: 'Hoření', value: `${burn.damage} za sekundu, ${burn.seconds} s`, tone: 'buff' });
    if (chill) lines.push({ label: 'Zpomalení', value: `o ${percent(1 - chill.pace)}, ${chill.seconds} s`, tone: 'buff' });
    if (chain) lines.push({ label: 'Přeskočí', value: `až na ${chain.targets} tvory do ${chain.range} m (${percent(chain.share)} poškození)`, tone: 'buff' });
    lines.push({ label: 'Dolet', value: `${range} m` });
    lines.push({ label: 'Energie', value: String(spell.energy) });
    lines.push({ note: `${spell.text} Po použití svitku hned míříš a levým kliknutím kouzlo sešleš. Pravé tlačítko nebo Esc míření zruší a svitek ti zůstane.` });
    return { heading: `Kouzlo · ${spell.label}`, lines };
  }
  lines.push({ label: 'Trvá', value: `${decimal(playerSpellSeconds(spell))} s` });
  lines.push({ note: `${spell.text} Čtení přeruší pohyb nebo zásah a svitek pak zůstane v batohu. Dočtený svitek se spotřebuje; další svitek kouzlo obnoví na plný čas.` });
  return { heading: `Kouzlo · ${spell.label}`, lines };
}

function percent(share) {
  return `${Math.round(share * 100)} %`;
}

export function weaponTargets(weapon) {
  const count = weaponShares(weapon).length;
  return count === 1 ? '1 tvora' : `až ${count} tvory`;
}

export function weaponTraits(weapon) {
  const { keen, execute, stun, bleed, armorBypass } = weapon;
  return [
    keen && { label: 'Ostrá čepel', value: `kritický zásah +${percent(keen.chance)}` },
    execute && { label: 'Dorážení', value: `rána +${percent(execute.bonus)} pod třetinou života` },
    stun && { label: 'Omráčení', value: `šance ${percent(stun.chance)}, ${decimal(stun.seconds)} s` },
    bleed && { label: 'Krvácení', value: `šance ${percent(bleed.chance)}, ${decimal(bleed.seconds)} s` },
    armorBypass && { label: 'Průraz zbroje', value: percent(armorBypass) },
  ].filter(Boolean);
}

export function weaponGripLabel(weapon) {
  return weapon.hands === 2 ? 'Obouruční zbraň' : 'Jednoruční zbraň';
}

function weaponSection(weapon, scale) {
  const blow = weaponBlow(weapon);
  const type = DAMAGE_TYPES[weapon.damageType];
  return {
    heading: weaponGripLabel(weapon),
    lines: [
      { label: 'Poškození', value: `${scaleDamage(blow.damage, scale)} ${type.short.toLowerCase()}` },
      { label: 'Útok', value: `+${weapon.attack}` },
      { label: 'Dosah', value: `${decimal(blow.reach)} m` },
      { label: 'Zasáhne', value: weaponTargets(weapon) },
      { label: 'Prodleva', value: `${decimal(blow.cooldown)} s` },
      ...weaponTraits(weapon).map((trait) => ({ ...trait, tone: 'buff' })),
    ],
  };
}

export function itemStatSections(key, scale = 1) {
  const sections = [];
  const food = itemFood(key);
  if (food) sections.push(foodSection(food));
  if (itemFill(key)) sections.push({ heading: 'Naplnění', lines: [{ note: 'Stoupni si k jezeru, řece nebo kaluži v jeskyni a klikni na láhev. Naplníš všechny prázdné najednou. Mořská voda se pít nedá.' }] });
  const lesson = itemLesson(key);
  if (lesson) sections.push(lessonSection(lesson), ...itemStatSections(lesson));
  const spell = getSpell(itemSpell(key));
  if (spell) sections.push(spellSection(spell, ITEM_TYPES[key].read ? ITEM_TYPES[key].read.seconds : 0));
  const weapon = itemWeapon(key);
  if (weapon) sections.push(weaponSection(weapon, scale));
  const def = ITEM_TYPES[key];
  const bonus = Object.entries((def && def.bonus) || {}).filter(([, value]) => Number.isFinite(value) && value !== 0);
  if (bonus.length) {
    sections.push({
      heading: ITEM_TAG_LABELS[def.kind] || 'Výbava',
      lines: bonus.map(([stat, value]) => {
        const info = PLAYER_STAT_INFO[stat];
        return { label: info ? info.label : stat, value: bonusValue(stat, value) };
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
