// Záložka Bestiář v deníku — vlevo seznam tvorů s portrétem a postupem poznání, vpravo stránka tvora
// (obrázek v kruhu poznání, popis, výskyt, kořist, poznámky, statistiky). Dostane hotové záznamy od scény a jen je vykreslí.
// Ve vývojové verzi má přepínač, který odemkne vše a obarví každou fázi odemčení.
import { UNLOCK_STAGES } from '../systems/creatures/bestiarySystem.js';
import { STAT_ICONS } from './statIcons.js';
import { itemIconElement } from './itemIcons.js';
import { ringSvg } from './progressRing.js';

const DEBUG = import.meta.env.DEV;
const STARS = 5;

function killWord(count) {
  return count === 1 ? 'zabití' : 'zabitích';
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function nextText(next, done) {
  return next ? `další zápis po ${next} ${killWord(next)}` : done;
}

export default class BestiaryPages {

  constructor() {
    this.entries = [];
    this.selected = null;
    this.tierIndex = null;
    this.revealAll = false;
    this.onSelect = null;
    this.onSeen = null;
    this.onRevealAll = null;
  }

  select(key) {
    this.selected = key;
    if (this.onSelect) this.onSelect();
  }

  signature() {
    return JSON.stringify([this.entries, this.selected, this.tierIndex, this.revealAll]);
  }

  render(root, listEl, pageEl) {
    const known = this.entries.filter((entry) => entry.known);
    if (!known.some((entry) => entry.key === this.selected)) {
      const first = known.find((entry) => entry.fresh) || known[0];
      this.selected = first ? first.key : null;
    }
    root.classList.toggle('is-debug', this.revealAll);
    const rows = [element('div', 'journal-index__label', 'Tvorové')];
    for (const entry of this.entries) rows.push(this.indexRow(entry));
    if (DEBUG) rows.push(this.debugBox());
    listEl.replaceChildren(...rows);
    const entry = known.find((item) => item.key === this.selected);
    pageEl.replaceChildren(...(entry ? this.page(entry) : [element('div', 'journal-empty', 'Zatím jsi žádného tvora nepotkal. Klikni na nějakého ve světě.')]));
    if (entry && entry.fresh && this.onSeen) queueMicrotask(() => this.onSeen(entry.key));
    return entry ? `bestiary:${entry.key}` : null;
  }

  indexRow(entry) {
    const row = element('div', 'journal-row bestiary-row');
    const pic = element('span', 'journal-row__icon bestiary-row__pic');
    row.appendChild(pic);
    const text = element('div', 'journal-row__text');
    row.appendChild(text);
    if (!entry.known) {
      row.classList.add('is-unknown');
      pic.textContent = '?';
      text.appendChild(element('span', 'journal-row__name', '???'));
      text.appendChild(element('span', 'journal-row__step', 'Zatím neznámý tvor'));
      return row;
    }
    row.classList.toggle('is-selected', entry.key === this.selected);
    this.fillPicture(pic, entry.portrait.value);
    text.appendChild(element('span', 'journal-row__name', entry.title));
    text.appendChild(element('span', 'journal-row__step', `Zabito ${entry.kills} · poznáno ${Math.round(entry.knowledge * 100)} %`));
    const bar = element('div', 'journal-row__bar');
    bar.appendChild(element('i')).style.width = `${Math.round(entry.knowledge * 100)}%`;
    text.appendChild(bar);
    if (entry.fresh) row.appendChild(element('span', 'journal-row__new')).title = 'Nový zápis';
    row.addEventListener('click', () => this.select(entry.key));
    return row;
  }

  fillPicture(holder, src) {
    if (!src) {
      holder.textContent = '?';
      return;
    }
    const image = element('img');
    image.alt = '';
    image.addEventListener('error', () => {
      holder.textContent = '?';
    });
    image.src = src;
    holder.appendChild(image);
  }

  staged(node, stage) {
    node.dataset.stage = String(Math.max(0, UNLOCK_STAGES.indexOf(stage)));
    return node;
  }

  locked(stage) {
    return element('span', 'bestiary-locked', `Odemkne se po ${stage} ${killWord(stage)}`);
  }

  page(entry) {
    const top = element('div', 'bestiary-head');
    const hero = this.staged(element('div', 'pane-hero journal-hero'), entry.portrait.stage);
    hero.innerHTML = ringSvg(entry.knowledge);
    const pic = element('div', 'pane-hero__pic journal-hero__portrait bestiary-hero__pic');
    this.fillPicture(pic, entry.portrait.value);
    hero.appendChild(pic);
    const intro = element('div', 'bestiary-intro');
    top.append(hero, intro);
    const level = Math.floor(entry.knowledge * STARS + 1e-6);
    const stars = element('div', 'bestiary-stars', `${'★'.repeat(level)}${'☆'.repeat(STARS - level)}`);
    stars.title = `Kolik toho o tvorovi víš: ${Math.round(entry.knowledge * 100)} %`;
    intro.append(stars, element('div', 'journal-name', entry.title));
    intro.appendChild(element('div', 'bestiary-kills', `Zabito celkem: ${entry.kills} · ${nextText(entry.next, 'popis je úplný')}`));
    intro.appendChild(this.staged(entry.summary.value ? this.description(entry) : this.locked(entry.summary.stage), entry.summary.stage));
    return [
      top,
      this.notesSection(entry.notes),
      this.lootSection(entry.loot),
      this.stats(entry),
    ];
  }

  description(entry) {
    const text = element('div', 'journal-desc', entry.summary.value);
    const where = entry.habitat.value;
    if (where) text.append(' ', this.staged(element('span', '', `Výskyt: ${where.charAt(0).toLocaleLowerCase('cs')}${where.slice(1)}`), entry.habitat.stage));
    return text;
  }

  section(label, stage) {
    const box = this.staged(element('div', 'pane-section bestiary-section'), stage);
    box.appendChild(element('div', 'pane-label', label));
    return box;
  }

  notesSection(part) {
    const box = this.section('Poznámky lovce', part.stage);
    box.appendChild(part.value ? element('div', 'journal-step__note bestiary-note', part.value) : this.locked(part.stage));
    return box;
  }

  lootSection(part) {
    const box = this.section('Kořist', part.stage);
    if (!part.value) {
      box.appendChild(this.locked(part.stage));
      return box;
    }
    if (!part.value.length) {
      box.appendChild(element('div', 'bestiary-text', 'nic'));
      return box;
    }
    const orbs = element('div', 'pane-parts');
    for (const item of part.value) {
      const piece = element('div', `pane-part${item.rare ? ' is-rare' : ''}`);
      piece.title = item.rare ? `${item.name} (jen občas)` : item.name;
      const orb = element('div', 'pane-part__orb');
      orb.appendChild(itemIconElement(item.key, 'pane-part__icon'));
      if (item.amount) orb.appendChild(element('span', 'journal-orb__count', item.amount));
      piece.append(orb, element('span', 'pane-part__label', item.rare ? `${item.name} · občas` : item.name));
      orbs.appendChild(piece);
    }
    box.appendChild(orbs);
    return box;
  }

  stats(entry) {
    const box = element('div', 'pane-section bestiary-section');
    const tiers = entry.tiers || [];
    if (!tiers.length) return box;
    const index = Number.isInteger(this.tierIndex) && tiers[this.tierIndex] ? this.tierIndex : Math.min(1, tiers.length - 1);
    box.appendChild(element('div', 'pane-label', 'Statistiky'));
    const tabs = element('div', 'bestiary-tiers');
    tiers.forEach((tier, tierIndex) => {
      const tab = element('button', `bestiary-tier${tierIndex === index ? ' is-on' : ''}`, tier.label);
      tab.type = 'button';
      tab.addEventListener('click', () => {
        this.tierIndex = tierIndex;
        if (this.onSelect) this.onSelect();
      });
      tabs.appendChild(tab);
    });
    box.appendChild(tabs);
    const tier = tiers[index];
    box.appendChild(element('div', 'bestiary-tier-kills', `Zabito: ${tier.kills} · ${nextText(tier.next, 'všechny hodnoty známé')}`));
    const grid = element('div', 'bestiary-grid');
    for (const row of tier.rows || []) {
      const line = this.staged(element('div', row.locked ? 'hud-row is-locked' : 'hud-row'), row.stage);
      line.append(element('span', '', row.label), element('strong', '', row.value));
      grid.appendChild(line);
    }
    box.appendChild(grid);
    box.appendChild(this.resistances(tier.resistances));
    return box;
  }

  resistances(part) {
    const box = this.staged(element('div', 'bestiary-resists'), part.stage);
    box.append(element('span', 'bestiary-resists__label', 'Odolnosti'));
    if (!part.value) {
      box.append(this.locked(part.stage));
      return box;
    }
    if (!part.value.length) {
      box.append(element('span', 'bestiary-text', 'žádné zvláštní'));
      return box;
    }
    for (const resist of part.value) {
      const chip = element('span', resist.value > 0 ? 'bestiary-chip is-strong' : 'bestiary-chip is-weak');
      const icon = element('span', 'bestiary-chip__icon');
      icon.innerHTML = STAT_ICONS[resist.key] || '';
      chip.append(icon, `${resist.label} ${resist.value > 0 ? '+' : '−'}${Math.abs(resist.value)} %`);
      chip.title = resist.value > 0 ? 'Tohle poškození mu ubližuje méně' : 'Tohle poškození mu ubližuje víc';
      box.appendChild(chip);
    }
    return box;
  }

  debugBox() {
    const wrap = element('div', 'bestiary-debug');
    const toggle = element('label', 'bestiary-debug__toggle');
    const box = element('input');
    box.type = 'checkbox';
    box.checked = this.revealAll;
    box.addEventListener('change', () => {
      this.revealAll = box.checked;
      if (this.onRevealAll) this.onRevealAll(this.revealAll);
    });
    toggle.append(box, element('span', '', 'Ladění: odemknout vše'));
    wrap.appendChild(toggle);
    if (this.revealAll) {
      const legend = element('div', 'bestiary-debug__legend');
      for (const stage of UNLOCK_STAGES) {
        legend.appendChild(this.staged(element('span', 'bestiary-debug__stage', `${stage} ${killWord(stage)}`), stage));
      }
      wrap.appendChild(legend);
    }
    return wrap;
  }
}
