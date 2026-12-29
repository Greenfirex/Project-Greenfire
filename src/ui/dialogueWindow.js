// Okno rozhovoru dole uprostřed — postava vystupující z rámu, její jméno a věty (vypisují se postupně, klik kamkoli nebo mezerník je dopíše)
// a očíslované odpovědi (klik nebo klávesy 1–9). Co odpověď udělá, rozhodne scéna přes onChoose; zavření hlásí onClose.
import { CRAFT_ICONS, lineIcon } from './craftIcons.js';
import { JOURNAL_KIND_ICONS } from './journalIcons.js';
import { PANEL_ICONS } from './panelIcons.js';

const KIND_ICONS = {
  teach: PANEL_ICONS.journal,
  quest: JOURNAL_KIND_ICONS.main,
  trade: lineIcon('<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>'),
  back: lineIcon('<path d="M10 6l-6 6 6 6"/><path d="M4 12h16"/>'),
  leave: lineIcon('<path d="M13 4H5v16h8"/><path d="M10 12h10M16 8l4 4-4 4"/>'),
};

const LETTERS_PER_SECOND = 60;
const MAX_KEYS = 9;

export default class DialogueWindow {

  constructor() {
    this.root = null;
    this.open = false;
    this.onChoose = null;
    this.onClose = null;
    this.lines = [];
    this.total = 0;
    this.shown = 0;
    this.typing = false;
    this.frame = null;
    this.startedAt = 0;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'talk-window';
    root.innerHTML = `
      <div class="talk-window__portrait"></div>
      <div class="talk-window__main">
        <div class="talk-window__name"></div>
        <div class="talk-window__text"></div>
        <ol class="talk-window__choices"></ol>
      </div>
      <button type="button" class="talk-window__close" title="Odejít (Esc)">${CRAFT_ICONS.close}</button>
    `;
    this.portraitEl = root.querySelector('.talk-window__portrait');
    this.nameEl = root.querySelector('.talk-window__name');
    this.textEl = root.querySelector('.talk-window__text');
    this.choicesEl = root.querySelector('.talk-window__choices');
    root.querySelector('.talk-window__close').addEventListener('click', () => this.close());
    root.addEventListener('click', (evt) => {
      if (!evt.target.closest('.talk-window__close')) this.finishTyping();
    });
    root.addEventListener('pointerdown', (evt) => evt.stopPropagation());
    window.addEventListener('pointerdown', (evt) => {
      if (!this.open || !this.typing || root.contains(evt.target)) return;
      evt.preventDefault();
      evt.stopPropagation();
      this.finishTyping();
    }, true);
    (document.getElementById('hud-layer') || document.body).appendChild(root);
    this.root = root;
    return root;
  }

  show(view) {
    this.mount();
    this.nameEl.textContent = view.speaker || '';
    this.root.classList.toggle('has-portrait', Boolean(view.portrait));
    this.portraitEl.style.backgroundImage = view.portrait ? `url('${view.portrait}')` : '';
    this.lines = (view.text || []).map((line) => {
      const row = document.createElement('p');
      row.classList.toggle('is-aside', line.startsWith('('));
      const said = document.createElement('span');
      const rest = document.createElement('span');
      rest.className = 'is-unsaid';
      rest.textContent = line;
      row.append(said, rest);
      return { line, said, rest };
    });
    this.textEl.replaceChildren(...this.lines.map((entry) => entry.said.parentElement));
    this.total = this.lines.reduce((sum, entry) => sum + entry.line.length, 0);
    this.renderChoices(view.choices || []);
    this.shown = 0;
    this.typing = true;
    this.root.classList.add('is-typing');
    this.startedAt = performance.now();
    if (!this.open) {
      this.open = true;
      this.root.classList.add('is-open');
      requestAnimationFrame(() => {
        if (this.open) this.root.classList.add('is-shown');
      });
    }
    this.tick();
  }

  renderChoices(choices) {
    const rows = choices.map((choice, index) => {
      const heard = !choice.kind && choice.heard;
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `talk-choice${choice.kind ? ` is-${choice.kind}` : ''}${heard ? ' is-heard' : ''}${choice.off ? ' is-off' : ''}`;
      const key = document.createElement('span');
      key.className = 'talk-choice__key';
      key.textContent = index < MAX_KEYS ? String(index + 1) : '';
      const text = document.createElement('span');
      text.className = 'talk-choice__text';
      text.textContent = choice.text;
      if (choice.note) {
        const note = document.createElement('span');
        note.className = 'talk-choice__note';
        note.textContent = choice.note;
        text.appendChild(note);
      }
      button.append(key, text);
      const mark = heard ? CRAFT_ICONS.ok : !choice.note && KIND_ICONS[choice.kind];
      if (mark) {
        const icon = document.createElement('span');
        icon.className = 'talk-choice__icon';
        icon.innerHTML = mark;
        button.appendChild(icon);
      }
      button.addEventListener('click', () => this.choose(index));
      item.appendChild(button);
      return item;
    });
    this.choicesEl.replaceChildren(...rows);
    this.choicesEl.scrollTop = 0;
  }

  tick() {
    cancelAnimationFrame(this.frame);
    if (!this.typing) return;
    const goal = Math.min(this.total, Math.floor(((performance.now() - this.startedAt) / 1000) * LETTERS_PER_SECOND));
    this.reveal(goal);
    if (goal >= this.total) {
      this.finishTyping();
      return;
    }
    this.frame = requestAnimationFrame(() => this.tick());
  }

  reveal(count) {
    if (count === this.shown) return;
    this.shown = count;
    let left = count;
    for (const entry of this.lines) {
      const take = Math.max(0, Math.min(entry.line.length, left));
      entry.said.textContent = entry.line.slice(0, take);
      entry.rest.textContent = entry.line.slice(take);
      left -= entry.line.length;
    }
  }

  finishTyping() {
    if (!this.typing) return false;
    cancelAnimationFrame(this.frame);
    this.reveal(this.total);
    this.typing = false;
    this.root.classList.remove('is-typing');
    return true;
  }

  choose(index) {
    if (this.finishTyping()) return;
    if (!this.choicesEl.children[index]) return;
    if (this.onChoose) this.onChoose(index);
  }

  handleKey(evt) {
    if (!this.open) return false;
    if (evt.key === 'Escape') {
      this.close();
      return true;
    }
    if (evt.code === 'Space' || evt.key === 'Enter') {
      if (!evt.repeat) this.finishTyping();
      return true;
    }
    if (/^[1-9]$/.test(evt.key)) {
      if (!evt.repeat) this.choose(Number(evt.key) - 1);
      return true;
    }
    return false;
  }

  close() {
    if (!this.hide()) return;
    if (this.onClose) this.onClose();
  }

  hide() {
    if (!this.open) return false;
    this.open = false;
    this.typing = false;
    cancelAnimationFrame(this.frame);
    this.root.classList.remove('is-open', 'is-shown', 'is-typing');
    return true;
  }
}
