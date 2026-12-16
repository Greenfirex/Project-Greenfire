// Okno zápisku ke čtení — stránka deníku nebo nápis na papíře, odstavec po odstavci, a pod ním, co hráč u zápisku našel.
// Dostane hotový text od scény a jen ho ukáže; zavírá se křížkem nebo Esc. Vzhled stejný jako deník a výroba.
import { CRAFT_ICONS } from './craftIcons.js';

const SIGNATURE = /^—\s/;

export function readingSheet(text) {
  const sheet = document.createElement('div');
  sheet.className = 'reading-sheet';
  for (const line of text || []) {
    const row = document.createElement('p');
    row.className = SIGNATURE.test(line) ? 'reading-sheet__line is-signature' : 'reading-sheet__line';
    row.textContent = line;
    sheet.appendChild(row);
  }
  return sheet;
}

export default class ReadingWindow {

  constructor() {
    this.root = null;
    this.titleEl = null;
    this.body = null;
    this.open = false;
    this.onClose = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'reading-window';
    root.id = 'hud-reading';
    root.innerHTML = `
      <button type="button" class="pane-close" title="Zavřít (Esc)">${CRAFT_ICONS.close}</button>
      <div class="pane-title"><span class="pane-title__gem"></span><span class="reading-window__title"></span><span class="pane-title__gem"></span></div>
      <div class="reading-window__body"></div>`;
    this.titleEl = root.querySelector('.reading-window__title');
    this.body = root.querySelector('.reading-window__body');
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    (document.getElementById('hud-layer') || document.body).appendChild(root);
    this.root = root;
    return root;
  }

  show({ title, text, extra }) {
    this.mount();
    this.titleEl.textContent = title || '';
    const parts = [readingSheet(text)];
    if (extra) {
      const found = document.createElement('p');
      found.className = 'reading-extra';
      found.textContent = extra;
      parts.push(found);
    }
    this.body.replaceChildren(...parts);
    this.body.scrollTop = 0;
    this.open = true;
    this.root.classList.add('is-open');
  }

  close() {
    if (!this.root || !this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    if (this.onClose) this.onClose();
  }
}
