// Záložka Postava v knize postavy (C): vlevo úroveň, vlastnosti a maxima těla, vpravo boj a odolnosti.
// Body do vlastností se nejdřív jen rozdělí (náhled zeleně) a platí až po Potvrdit; zavření okna je vrátí.
import { PLAYER_ATTRIBUTES, attributeBonus } from '../data/catalogs/player.js';
import { PLAYER_STAT_INFO } from '../data/catalogs/statInfo.js';
import { DAMAGE_TYPES, DAMAGE_TYPE_KEYS, clampResistance, armorReduction, damageBreakdown } from '../data/catalogs/damage.js';
import { scaleDamage, strikeChances } from '../utils/combatRoll.js';
import { decimal } from './itemStats.js';

const EXAMPLE_HITS = [30, 60, 100];
const EXAMPLE_DEFENSES = [6, 10, 15];
const EXAMPLE_ATTACKS = [9, 14, 20];
const COMBAT = [
  { key: 'attack', sub: 'kvalita rány' },
  { key: 'defense', sub: 'odvrácení rány' },
  { key: 'damage', sub: '' },
  { key: 'armor', sub: 'z výbavy' },
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function signed(value, unit = '') {
  return `${value < 0 ? '−' : '+'}${decimal(Math.abs(value))}${unit}`;
}

function chanceRows(label, values, chances) {
  const percentages = (key) => chances.map((chance) => decimal(chance[key] * 100)).join(' / ') + ' %';
  return [
    { label, value: values.join(' / ') },
    { label: 'Škrábnutí', value: percentages('graze') },
    { label: 'Kritický zásah', value: percentages('crit') },
  ];
}

export default class CharacterStats {

  constructor(left, right) {
    this.left = left;
    this.right = right;
    this.data = null;
    this.pending = {};
    this.selected = 'damage';
    this.lastSignature = '';
    this.onSpendPoints = null;
  }

  update(data) {
    this.data = data || {};
    if (this.pendingTotal() > this.points()) this.pending = {};
    this.render();
  }

  reset() {
    if (!this.pendingTotal()) return;
    this.pending = {};
    this.render();
  }

  points() {
    return Number.isFinite(this.data && this.data.points) ? this.data.points : 0;
  }

  pendingTotal() {
    return Object.values(this.pending).reduce((sum, value) => sum + value, 0);
  }

  change(key, step) {
    const now = this.pending[key] || 0;
    const next = now + step;
    if (next < 0 || (step > 0 && this.pendingTotal() >= this.points())) return;
    if (next) this.pending[key] = next;
    else delete this.pending[key];
    this.render();
  }

  confirm() {
    const pending = this.pending;
    this.pending = {};
    if (this.onSpendPoints && Object.keys(pending).length) this.onSpendPoints(pending);
    this.render();
  }

  select(key) {
    this.selected = key;
    this.render();
  }

  preview() {
    const data = this.data;
    const attributes = data.attributes || {};
    const next = { ...attributes };
    for (const [key, value] of Object.entries(this.pending)) next[key] = (next[key] || 0) + value;
    const before = attributeBonus(attributes);
    const after = attributeBonus(next);
    const delta = {};
    for (const key of Object.keys(after)) delta[key] = (after[key] || 0) - (before[key] || 0);
    const scale = (Number(data.damageScale) || 1) + (Number(data.skillDamage) || 0) / 100 + (delta.damage || 0) / 100;
    const resistances = {};
    for (const key of DAMAGE_TYPE_KEYS) {
      const value = Number(data.resistances && data.resistances[key]) || 0;
      resistances[key] = DAMAGE_TYPES[key].group === 'magic' ? clampResistance(value + (delta.magicResist || 0)) : value;
    }
    return {
      delta,
      attack: (Number(data.attack) || 0) + (delta.attack || 0),
      defense: (Number(data.defense) || 0) + (delta.defense || 0),
      damage: data.baseDamage ? scaleDamage(data.baseDamage, scale) : data.damage,
      armor: Number(data.armor) || 0,
      maxHealth: (Number(data.maxHealth) || 0) + (delta.health || 0),
      maxStamina: (Number(data.maxStamina) || 0) + (delta.stamina || 0),
      carry: (Number(data.carry) || 0) + (delta.carry || 0),
      resistances,
    };
  }

  render() {
    if (!this.data) return;
    const signature = JSON.stringify([this.data, this.pending, this.selected]);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    const next = this.preview();
    this.left.replaceChildren(
      this.title('Postava'),
      this.levelBlock(),
      this.label('Vlastnosti'),
      this.attributeList(),
      this.confirmBar(),
      this.label('Tělo'),
      this.bodyChips(next),
    );
    this.right.replaceChildren(
      this.title('Boj'),
      this.combatGrid(next),
      this.breakdown(next),
      this.label('Odolnosti'),
      this.resistGrid(next),
    );
  }

  title(text) {
    const node = element('div', 'pane-title');
    node.append(element('span', 'pane-title__gem'), element('span', '', text), element('span', 'pane-title__gem'));
    return node;
  }

  label(text) {
    return element('div', 'journal-index__label', text);
  }

  levelBlock() {
    const data = this.data;
    const level = Number.isFinite(data.level) ? data.level : 1;
    const xp = Number.isFinite(data.xp) ? Math.floor(data.xp) : 0;
    const needed = Number(data.xpNeeded) || 1;
    const block = element('div', 'char-level');
    const ring = element('span', 'char-level__ring');
    ring.append(element('span', 'char-level__caption', 'Úroveň'), element('strong', '', String(level)));
    const side = element('div', 'char-level__side');
    const head = element('div', 'char-level__row');
    head.append(element('span', '', 'Zkušenosti'), element('strong', '', `${xp} / ${needed}`));
    const bar = element('div', 'char-bar');
    const fill = element('span', 'char-bar__fill');
    fill.style.width = `${Math.max(0, Math.min(100, (xp / needed) * 100))}%`;
    bar.appendChild(fill);
    const points = element('div', 'char-level__points');
    const left = this.points() - this.pendingTotal();
    const skillPoints = Number(data.skillPoints) || 0;
    const part = (text, value) => {
      const span = element('span', '', `${text}: `);
      span.appendChild(element('b', value > 0 ? 'is-fresh' : '', String(value)));
      return span;
    };
    points.append(part('Body vlastností', left), part('Body učení', skillPoints));
    side.append(head, bar, points);
    block.append(ring, side);
    return block;
  }

  attributeList() {
    const list = element('div', 'char-attrs');
    const attributes = this.data.attributes || {};
    const free = this.points() - this.pendingTotal();
    for (const entry of PLAYER_ATTRIBUTES.list) {
      const info = PLAYER_STAT_INFO[entry.key];
      const added = this.pending[entry.key] || 0;
      const row = element('div', `char-attr${added ? ' is-raised' : ''}`);
      row.title = info.text || '';
      const value = element('span', 'char-attr__value', String(attributes[entry.key] ?? entry.start));
      if (added) value.appendChild(element('em', '', ` +${added}`));
      const effects = Object.entries(entry.effects).map(([effect, perPoint]) => {
        const stat = PLAYER_STAT_INFO[effect];
        return `${stat.label.toLowerCase()} ${signed(perPoint, stat.unit)}`;
      });
      row.append(
        element('span', 'char-attr__name', info.label),
        value,
        element('span', 'char-attr__text', `Každý bod: ${effects.join(', ')}`),
      );
      const buttons = element('span', 'char-attr__buttons');
      if (added) buttons.appendChild(this.stepButton('−', `Vrátit bod: ${info.label}`, () => this.change(entry.key, -1)));
      if (free > 0) buttons.appendChild(this.stepButton('+', `Přidat bod: ${info.label}`, () => this.change(entry.key, 1)));
      row.appendChild(buttons);
      list.appendChild(row);
    }
    return list;
  }

  stepButton(text, title, action) {
    const button = element('button', 'char-step', text);
    button.type = 'button';
    button.title = title;
    button.addEventListener('click', action);
    return button;
  }

  confirmBar() {
    const bar = element('div', 'char-confirm');
    const total = this.pendingTotal();
    bar.hidden = total === 0;
    const cancel = element('button', 'pane-button is-stop', 'Zrušit');
    cancel.type = 'button';
    cancel.addEventListener('click', () => this.reset());
    const confirm = element('button', 'pane-button', 'Potvrdit');
    confirm.type = 'button';
    confirm.addEventListener('click', () => this.confirm());
    bar.append(element('span', 'char-confirm__text', `Rozděleno ${total} z ${this.points()}`), cancel, confirm);
    return bar;
  }

  chip(label, now, next, unit = '', title = '') {
    const chip = element('div', 'char-chip');
    if (title) chip.title = title;
    const value = element('strong', '', `${decimal(next)}${unit}`);
    if (next > now) value.className = 'is-up';
    else if (next < now) value.className = 'is-down';
    chip.append(element('span', 'char-chip__label', label), value);
    return chip;
  }

  bodyChips(next) {
    const data = this.data;
    const grid = element('div', 'char-chips char-chips--3');
    grid.append(
      this.chip('Zdraví', Number(data.maxHealth) || 0, next.maxHealth, '', PLAYER_STAT_INFO.health.text),
      this.chip('Energie', Number(data.maxStamina) || 0, next.maxStamina, '', PLAYER_STAT_INFO.stamina.text),
      this.chip('Nosnost', Number(data.carry) || 0, next.carry, ' kg'),
    );
    return grid;
  }

  combatGrid(next) {
    const data = this.data;
    const grid = element('div', 'char-combat');
    for (const entry of COMBAT) {
      const info = PLAYER_STAT_INFO[entry.key];
      const row = element('button', `char-combat__row${entry.key === this.selected ? ' is-on' : ''}`);
      row.type = 'button';
      row.title = info.text || '';
      const text = element('span', 'char-combat__text');
      const now = data[entry.key];
      const after = next[entry.key];
      const value = element('strong', '', decimal(after));
      const changed = after !== now;
      if (changed) value.className = 'is-up';
      text.append(element('span', 'char-combat__label', info.label), value);
      const sub = entry.key === 'damage' ? (data.weaponName || 'pěsti') : entry.sub;
      row.append(text, element('span', 'char-combat__sub', sub));
      row.addEventListener('click', () => this.select(entry.key));
      grid.appendChild(row);
    }
    return grid;
  }

  breakdown(next) {
    const box = element('div', 'char-breakdown');
    const rows = this[`${this.selected}Rows`](next);
    for (const row of rows) {
      const line = element('div', `char-breakdown__row${row.tone ? ` is-${row.tone}` : ''}`);
      line.append(element('span', '', row.label), element('strong', '', row.value));
      box.appendChild(line);
    }
    return box;
  }

  sourceRows(sources) {
    return (sources || []).filter((source) => source.value).map((source) => ({
      label: source.timed ? `${source.label} (na čas)` : source.label,
      value: signed(source.value),
      tone: source.timed ? 'buff' : '',
    }));
  }

  pendingRow(value, unit = '') {
    return value ? [{ label: 'Nové body', value: signed(value, unit), tone: 'up' }] : [];
  }

  attackRows(next) {
    const chances = EXAMPLE_DEFENSES.map((defense) => strikeChances(next.attack, defense, this.data.keen));
    return [
      ...this.sourceRows(this.data.attackSources),
      ...this.pendingRow(next.delta.attack),
      { label: 'Útok', value: decimal(next.attack), tone: 'total' },
      ...chanceRows('Proti obraně', EXAMPLE_DEFENSES, chances),
    ];
  }

  defenseRows(next) {
    const chances = EXAMPLE_ATTACKS.map((attack) => strikeChances(attack, next.defense));
    return [
      ...this.sourceRows(this.data.defenseSources),
      ...this.pendingRow(next.delta.defense),
      { label: 'Obrana', value: decimal(next.defense), tone: 'total' },
      ...chanceRows('Při útoku nepřítele', EXAMPLE_ATTACKS, chances),
    ];
  }

  damageRows(next) {
    const data = this.data;
    const base = data.baseDamage;
    if (!base) return [{ label: 'Rána', value: decimal(data.damage), tone: 'total' }];
    const total = Math.round(((Number(data.damageScale) || 1) - 1) * 100);
    const strength = Math.round(attributeBonus(data.attributes).damage || 0);
    const skill = Math.round(Number(data.skillDamage) || 0);
    const other = total - strength;
    let cumulative = 0;
    const added = (share) => {
      const previous = scaleDamage(base, 1 + cumulative / 100);
      cumulative += share;
      return signed(scaleDamage(base, 1 + cumulative / 100) - previous);
    };
    const rows = [{ label: data.weaponName || 'Pěsti', value: decimal(base) }];
    rows.push({ label: `Síla ${signed(strength, ' %')}`, value: added(strength) });
    if (skill) rows.push({ label: `Dovednost ${signed(skill, ' %')}`, value: added(skill) });
    if (other) rows.push({ label: `Efekty ${signed(other, ' %')}`, value: added(other) });
    if (next.delta.damage) rows.push({ label: `Nové body ${signed(next.delta.damage, ' %')}`, value: added(next.delta.damage), tone: 'up' });
    rows.push({ label: 'Rána', value: decimal(next.damage), tone: 'total' });
    const { finisher } = data;
    if (finisher) {
      const { label, damage, critChance, known } = finisher;
      const end = damage
        ? { label: `${label} · konec série ×${damage.toLocaleString('cs-CZ')}`, value: decimal(scaleDamage(next.damage, damage)) }
        : { label: `${label} · konec série`, value: `kritický zásah +${Math.round(critChance * 100)} %` };
      rows.push(known ? end : { label: `${label} · konec série`, value: 'neumíš', tone: 'off' });
    }
    return rows;
  }

  armorRows(next) {
    const dealt = EXAMPLE_HITS.map((hit) => damageBreakdown(hit, 'blunt', null, next.armor).dealt);
    return [
      ...this.sourceRows(this.data.armorSources),
      { label: 'Zbroj', value: decimal(next.armor), tone: 'total' },
      { label: 'Snížení fyzického poškození', value: `${decimal(armorReduction(next.armor) * 100)} %` },
      { label: `Z rány ${EXAMPLE_HITS.join(' / ')} projde`, value: dealt.join(' / ') },
    ];
  }

  resistGrid(next) {
    const grid = element('div', 'char-chips char-chips--6');
    const data = this.data;
    for (const key of DAMAGE_TYPE_KEYS) {
      const type = DAMAGE_TYPES[key];
      const now = Math.round(Number(data.resistances && data.resistances[key]) || 0);
      const chip = this.chip(type.short, now, Math.round(next.resistances[key]), ' %', type.description);
      chip.classList.toggle('is-magic', type.group === 'magic');
      grid.appendChild(chip);
    }
    return grid;
  }
}
