// Co ukáže popisek předmětu v knize postavy: u zbraní a oblečení porovnání s tím, co má hráč na sobě,
// u zbraní také délku série nebo techniku, u ostatního jídlo, kouzlo, váhu a co s věcí jde udělat.
import { EQUIP_SLOTS, ITEM_TYPES, TOOL_TYPES, itemFill, itemFood, itemSpell, itemTags, itemTravel, itemWeapon, itemWeight, toolForItem, barKeyForItem } from '../data/catalogs/items.js';
import { DAMAGE_TYPES } from '../data/catalogs/damage.js';
import { PLAYER_BASE } from '../data/catalogs/player.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';
import { RUNE_TRAVEL } from '../data/catalogs/runes.js';
import { damageText, normalizeRange } from '../utils/combatRoll.js';
import { weaponBlows } from '../utils/weaponBlows.js';
import { skillStage } from '../data/catalogs/skills.js';
import { decimal, itemStatSections, weaponGripLabel, weaponSeriesNote } from './itemStats.js';
import { fillIcon, itemIconElement } from './itemIcons.js';
import { STAT_ICONS } from './statIcons.js';

function kilos(value) {
  return (Number(value) || 0).toLocaleString('cs-CZ', { maximumFractionDigits: 2 });
}

function middle(value) {
  const [low, high] = normalizeRange(value);
  return (low + high) / 2;
}

function glyph(svg) {
  const node = document.createElement('span');
  node.className = 'item-tip__glyph';
  node.innerHTML = svg;
  return node;
}

function travelSection() {
  return {
    heading: 'Použití',
    lines: [{ note: `Dotkni se s ním znaku na runovém kameni v krajině a kámen si to místo zapamatuje. Když ho pak použiješ, vybereš si jedno z těch míst a po chvíli soustředění tě tam přenese. Pohyb nebo zásah to přeruší. Po každé cestě ${RUNE_TRAVEL.cooldownHours} herních hodin odpočívá.` }],
  };
}

function usageHint(key, def, data) {
  if (def && def.slot) return 'Pravý klik nasadí';
  if (itemFood(key)) return itemFood(key).swig ? 'Pravý klik vypije' : 'Pravý klik sní';
  if (itemFill(key)) return 'Pravý klik u vody naplní';
  if (itemSpell(key)) return 'Pravý klik přečte';
  if (itemTravel(key)) return data?.runeAwake ? 'Pravý klik použije' : 'Pravý klik prohlédne';
  if (toolForItem(key)) return 'Pravý klik dá na lištu';
  return 'Přetažením přesuneš';
}

function weightText(key, amount) {
  const weight = itemWeight(key);
  if (!weight) return '';
  return amount > 1 ? `${kilos(weight)} kg/ks · ${kilos(weight * amount)} kg` : `${kilos(weight)} kg`;
}

function row(label, now, was, better) {
  if (was === null || was === undefined) return { label, now, was: '', change: 0 };
  const change = Math.sign(better);
  return { label, now, was: change ? was : '', change };
}

function skillNote(weapon, skills) {
  const skill = skills && weapon ? skills[weapon.skill] : null;
  if (!skill) return {};
  const series = weaponSeriesNote(weapon, skill.level);
  if (series) return { good: `${skill.label} · ${skill.stageName} · ${series}` };
  if (!weapon.secondary || !skill.technique) return {};
  const technique = skill.technique;
  if (skill.level < 1) {
    return { warn: `${skill.label}: ${skill.stageName.toLowerCase()}. Techniku ${technique.label} (pravé tlačítko) zatím neumíš, nauč se ji u učitele.` };
  }
  return { good: `${skill.label}: ${skill.stageName}. Pravé tlačítko: ${technique.label}, rána ×${decimal(technique.damage)} za ${technique.cost} energie.` };
}

function weaponRows(skills, weapon, stats, other, otherStats) {
  const primary = (source, reload) => {
    const key = (source || PLAYER_BASE.punch).skill;
    const level = skills?.[key]?.level ?? 0;
    return weaponBlows(source, null, reload, level, skillStage(key, level).speed).primary;
  };
  const blow = primary(weapon, stats.reload);
  const before = other === undefined ? null : primary(other, otherStats.reload);
  if (!before) {
    return [
      row('Rána', damageText(stats.damage)),
      row('Útok', decimal(stats.attack)),
      row('Dosah', `${decimal(blow.reach)} m`),
      row('Úhel rány', `${Math.round(blow.arc)}°`),
      row('Prodleva', `${decimal(blow.cooldown)} s`),
      ...(blow.cost ? [row('Energie za ránu', decimal(blow.cost))] : []),
    ];
  }
  return [
    row('Rána', damageText(stats.damage), damageText(otherStats.damage), middle(stats.damage) - middle(otherStats.damage)),
    row('Útok', decimal(stats.attack), decimal(otherStats.attack), stats.attack - otherStats.attack),
    row('Dosah', `${decimal(blow.reach)} m`, `${decimal(before.reach)} m`, blow.reach - before.reach),
    row('Úhel rány', `${Math.round(blow.arc)}°`, `${Math.round(before.arc)}°`, blow.arc - before.arc),
    row('Prodleva', `${decimal(blow.cooldown)} s`, `${decimal(before.cooldown)} s`, before.cooldown - blow.cooldown),
    ...(blow.cost || before.cost ? [row('Energie za ránu', decimal(blow.cost), decimal(before.cost), before.cost - blow.cost)] : []),
  ];
}

function weaponView(key, ctx) {
  const weapon = itemWeapon(key);
  const type = DAMAGE_TYPES[weapon.damageType];
  const data = ctx.data || {};
  const current = ctx.equipped.weapon;
  const reload = (itemKey) => (itemKey && (TOOL_TYPES[toolForItem(itemKey)] || {}).bow ? Number(data.bowReload) || 1 : 1);
  const view = {
    tag: [weaponGripLabel(weapon), type?.short.toLowerCase(), weapon.armorBypass ? `průraz ${weapon.armorBypass * 100} %` : null].filter(Boolean).join(' · '),
    ...skillNote(weapon, data.skills),
  };
  if (ctx.worn || !ctx.preview) {
    view.rows = weaponRows(data.skills, weapon, { damage: data.damage, attack: data.attack, reload: reload(key) });
    return view;
  }
  const other = current ? itemWeapon(current) : null;
  view.rowsLabel = `Proti: ${current ? ITEM_TYPES[current].displayName : 'pěstem'}`;
  view.rows = weaponRows(data.skills, weapon, { ...ctx.preview, reload: reload(key) }, other, { damage: data.damage, attack: data.attack, reload: reload(current) });
  return view;
}

function reloadShare(def) {
  return Math.round((1 - ((def && def.bowReload) || 1)) * 100);
}

function wearView(def, ctx) {
  const slot = EQUIP_SLOTS.find((entry) => entry.key === def.slot);
  const current = ctx.worn ? null : ctx.equipped[def.slot];
  const otherDef = current ? ITEM_TYPES[current] : null;
  const mine = def.bonus || {};
  const theirs = (otherDef && otherDef.bonus) || {};
  const stats = [...new Set([...Object.keys(mine), ...Object.keys(theirs)])];
  const view = { tag: `Oblečení · ${slot ? slot.label.toLowerCase() : ''}` };
  view.rows = stats.map((stat) => {
    const info = PLAYER_STAT_INFO[stat];
    const now = Number(mine[stat]) || 0;
    const was = Number(theirs[stat]) || 0;
    return row(info ? info.label : stat, `+${decimal(now)}`, ctx.worn ? null : `+${decimal(was)}`, now - was);
  });
  if (def.bowReload || (otherDef && otherDef.bowReload)) {
    const [now, was] = [reloadShare(def), reloadShare(otherDef)];
    view.rows.push(row('Prodleva luku', `−${now} %`, ctx.worn ? null : `−${was} %`, now - was));
  }
  if (!ctx.worn) view.rowsLabel = otherDef ? `Proti: ${otherDef.displayName}` : 'Políčko je prázdné';
  return view;
}

export function itemTipView(key, ctx) {
  const def = ITEM_TYPES[key];
  if (!def) return null;
  const amount = ctx.amount || 1;
  const tags = itemTags(key).map((tag) => tag.label);
  let view;
  if (def.slot === 'weapon' && itemWeapon(key)) view = weaponView(key, ctx);
  else if (def.slot) view = wearView(def, ctx);
  else view = { tag: tags[0] || 'Předmět', sections: itemStatSections(key) };
  if (itemTravel(key) && ctx.data?.runeAwake) view.sections.push(travelSection());
  if (amount > 1) view.tag = `${view.tag} · ${amount} ks`;
  if (ctx.wear && ctx.wear[key] && ctx.wear[key].text) view.condition = ctx.wear[key].text;
  return {
    icon: itemIconElement(key, 'item-tip__icon', amount),
    name: def.displayName,
    description: def.description,
    hint: [ctx.worn ? 'Pravý klik sundá' : usageHint(key, def, ctx.data), barKeyForItem(key) ? 'číslo 1–9, 0 dá na lištu' : '']
      .filter(Boolean).join(' · '),
    weight: weightText(key, amount),
    ...view,
  };
}

export function emptySlotTipView(slot, data) {
  if (slot.key !== 'weapon') {
    const icon = document.createElement('span');
    icon.className = 'item-tip__icon';
    fillIcon(icon, slot.image, slot.icon);
    return { icon, name: slot.label, tag: 'Prázdné políčko', hint: 'Přetáhni sem věc z batohu' };
  }
  const source = data || {};
  return {
    icon: glyph(STAT_ICONS.unarmed),
    name: 'Pěsti',
    tag: 'Bez zbraně',
    description: 'Bez nasazené zbraně se bojuje pěstmi a kopy.',
    rows: weaponRows(source.skills, null, { damage: source.damage || PLAYER_BASE.punch.damage, attack: Number(source.attack) || 0 }),
    ...skillNote(PLAYER_BASE.punch, source.skills),
    hint: 'Přetáhni sem zbraň z batohu',
  };
}
