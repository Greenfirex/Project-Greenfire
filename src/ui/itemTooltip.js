// Popisek předmětu u kurzoru — vyskočí hned vedle políčka, na které hráč najel (v batohu i na postavě), u lišty nad ním.
// Ukáže obrázek, jméno, druh, popis, čísla nebo porovnání s tím, co má hráč na sobě, stav opotřebení a co s věcí jde udělat.
import { appendStatSections } from './itemStats.js';

const GAP = 10;
const EDGE = 8;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export default class ItemTooltip {

  constructor(host) {
    this.host = host;
    this.root = element('div', 'item-tip');
    host.appendChild(this.root);
  }

  show(anchor, view, above = false) {
    if (!anchor || !view) {
      this.hide();
      return;
    }
    this.render(view);
    this.root.classList.add('is-shown');
    this.place(anchor, above);
  }

  hide() {
    this.root.classList.remove('is-shown');
  }

  render(view) {
    const head = element('div', 'item-tip__head');
    const orb = element('span', 'item-tip__orb');
    if (view.icon) orb.appendChild(view.icon);
    const titles = element('span', 'item-tip__titles');
    titles.append(element('span', `item-tip__name${view.named ? ' is-named' : ''}`, view.name), element('span', 'item-tip__tag', view.tag));
    head.append(orb, titles);
    const parts = [head];
    if (view.description) parts.push(element('p', 'item-tip__desc', view.description));
    if (view.rows && view.rows.length) {
      if (view.rowsLabel) parts.push(element('div', 'item-tip__label', view.rowsLabel));
      const rows = element('div', 'item-tip__rows');
      for (const row of view.rows) {
        const line = element('div', 'item-tip__row');
        const mark = row.change > 0 ? ' ▲' : row.change < 0 ? ' ▼' : '';
        const value = element('strong', row.change > 0 ? 'is-up' : row.change < 0 ? 'is-down' : '', `${row.now}${mark}`);
        line.append(element('span', '', row.label), element('span', 'item-tip__was', row.was || ''), value);
        rows.appendChild(line);
      }
      parts.push(rows);
    }
    if (view.sections && view.sections.length) {
      const stats = element('div', 'item-tip__stats');
      appendStatSections(stats, view.sections);
      parts.push(stats);
    }
    if (view.condition) {
      const rows = element('div', 'item-tip__rows');
      const line = element('div', 'item-tip__row');
      line.append(element('span', '', 'Stav'), element('span', 'item-tip__was', ''), element('strong', '', view.condition));
      rows.appendChild(line);
      parts.push(rows);
    }
    if (view.ingredient) parts.push(element('div', 'item-tip__note is-craft', view.ingredient));
    if (view.warn) parts.push(element('div', 'item-tip__note is-warn', view.warn));
    if (view.good) parts.push(element('div', 'item-tip__note is-good', view.good));
    if (view.hint || view.weight) {
      const foot = element('div', 'item-tip__foot');
      foot.append(element('span', '', view.hint || ''), element('span', 'item-tip__weight', view.weight || ''));
      parts.push(foot);
    }
    this.root.replaceChildren(...parts);
  }

  place(anchor, above) {
    const host = this.host.getBoundingClientRect();
    const zoom = this.host.offsetWidth ? host.width / this.host.offsetWidth : 1;
    const box = anchor.getBoundingClientRect();
    const width = this.root.offsetWidth;
    const height = this.root.offsetHeight;
    const right = (box.right - host.left) / zoom + GAP;
    const left = (box.left - host.left) / zoom - GAP - width;
    const beside = right + width <= this.host.offsetWidth - EDGE || left < EDGE ? right : left;
    const centered = (box.left + box.width / 2 - host.left) / zoom - width / 2;
    const x = above ? Math.max(EDGE, Math.min(centered, this.host.offsetWidth - width - EDGE)) : beside;
    const top = (box.top - host.top) / zoom - GAP - (above ? height : 0);
    const y = Math.max(EDGE, Math.min(top, this.host.offsetHeight - height - EDGE));
    this.root.style.left = `${Math.round(x)}px`;
    this.root.style.top = `${Math.round(y)}px`;
  }
}
