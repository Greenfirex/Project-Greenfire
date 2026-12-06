// Okno nálezu ke čtení — stránka deníku nebo nápis na papíře, odstavec po odstavci, a pod ním, co hráč u nálezu našel.
// Dostane hotový text od scény a jen ho ukáže; zavírá se křížkem nebo Esc.
import WindowFrame from './windowFrame.js';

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
    this.frame = new WindowFrame({
      id: 'hud-reading',
      className: 'reading-window',
      title: 'Nález',
      closeTitle: 'Zavřít (Esc)',
    });
    this.onClose = null;
    this.frame.onClose = () => {
      if (this.onClose) this.onClose();
    };
  }

  get open() {
    return this.frame.open;
  }

  show({ title, text, extra }) {
    this.frame.mount();
    this.frame.setTitle(title);
    const parts = [readingSheet(text)];
    if (extra) {
      const found = document.createElement('p');
      found.className = 'reading-extra';
      found.textContent = extra;
      parts.push(found);
    }
    this.frame.body.replaceChildren(...parts);
    this.frame.body.scrollTop = 0;
    this.frame.show();
  }

  close() {
    this.frame.close();
  }
}
