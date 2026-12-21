// Log dole vlevo — poslední události ve hře jako chat přímo nad hrou: nejnovější dole, starší jsou bledší a ukážou se kolečkem myši.
// Podklad a záložky se objeví po najetí myší nebo při psaní. Každý řádek má ikonu podle druhu zprávy;
// stejná zpráva hned po sobě se nevypíše znovu, jen dostane počet (×3). Pod záznamem může být šedý řádek s podrobnostmi (výpočet zásahu).
// Záložky nahoře ukážou vše, jen bitvu, nebo jen rozhovory. Enter otevře dole řádek pro psaní; odeslanou zprávu předá scéně (onChat),
// Esc nebo kliknutí jinam psaní zruší. Do hry nijak nezasahuje.
import { CRAFT_FILTER_ICONS, lineIcon } from './craftIcons.js';
import { JOURNAL_KIND_ICONS } from './journalIcons.js';

const MEMORY = 100;
const BOTTOM_SLACK = 4;
const CHAT_LIMIT = 120;
const FRESH_ROWS = 3;
const TALK_ICON = lineIcon('<path d="M4 5h16v11H10l-4 4v-4H4z"/>');
const FILTERS = [
  { key: 'all', label: 'Vše', icon: lineIcon('<path d="M4 6h16M4 12h16M4 18h10"/>'), empty: 'Zatím se nic neděje.' },
  { key: 'combat', label: 'Bitva', icon: CRAFT_FILTER_ICONS.weapon, empty: 'Zatím žádný boj.' },
  { key: 'talk', label: 'Rozhovory', icon: TALK_ICON, empty: 'Zatím jsi s nikým nemluvil.' },
];
const TONE_ICONS = {
  gain: JOURNAL_KIND_ICONS.main,
  warn: lineIcon('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>'),
  hurt: CRAFT_FILTER_ICONS.weapon,
  speech: TALK_ICON,
  chat: TALK_ICON,
};
const DOT_ICON = lineIcon('<circle cx="12" cy="12" r="2.5"/>');

export default class LogPanel {

  constructor() {
    this.root = null;
    this.listEl = null;
    this.entries = [];
    this.filter = FILTERS[0];
    this.filterEls = [];
    this.chatEl = null;
    this.chatting = false;
    this.onChat = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'hud-panel hud-log';
    root.id = 'hud-log';
    root.innerHTML = '<div class="log-tabs"></div><div class="log-list"></div>'
      + '<input class="log-chat" type="text" hidden autocomplete="off" spellcheck="false">';
    this.listEl = root.querySelector('.log-list');
    this.chatEl = root.querySelector('.log-chat');
    this.chatEl.maxLength = CHAT_LIMIT;
    this.chatEl.placeholder = 'Napiš zprávu… (Enter odešle, Esc zruší)';
    this.chatEl.addEventListener('keydown', (evt) => this.chatKey(evt));
    this.chatEl.addEventListener('keyup', (evt) => evt.stopPropagation());
    this.chatEl.addEventListener('blur', () => this.closeChat());
    const tabsEl = root.querySelector('.log-tabs');
    this.filterEls = FILTERS.map((filter) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'log-tab';
      btn.innerHTML = filter.icon;
      btn.append(filter.label);
      btn.tabIndex = -1;
      btn.addEventListener('mousedown', (evt) => evt.preventDefault());
      btn.addEventListener('click', () => this.setFilter(filter));
      tabsEl.appendChild(btn);
      return btn;
    });
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
    this.render();
    return root;
  }

  add(text, tone = 'info', detail = null, topic = null) {
    if (!text) return;
    this.mount();
    const last = this.entries[this.entries.length - 1];
    if (last && !detail && !last.detail && last.text === text && last.tone === tone && last.topic === topic) last.count += 1;
    else this.entries.push({ text, tone, detail, topic, count: 1 });
    if (this.entries.length > MEMORY) this.entries.splice(0, this.entries.length - MEMORY);
    this.render();
  }

  openChat() {
    this.mount();
    if (this.chatting) return;
    this.chatting = true;
    this.root.classList.add('is-chatting');
    this.chatEl.hidden = false;
    this.chatEl.value = '';
    this.chatEl.focus();
  }

  closeChat() {
    if (!this.chatting) return;
    this.chatting = false;
    this.root.classList.remove('is-chatting');
    this.chatEl.hidden = true;
    this.chatEl.blur();
  }

  chatKey(evt) {
    evt.stopPropagation();
    if (evt.key === 'Escape') {
      evt.preventDefault();
      this.closeChat();
      return;
    }
    if (evt.key !== 'Enter') return;
    evt.preventDefault();
    const text = this.chatEl.value.trim();
    this.closeChat();
    if (text && this.onChat) this.onChat(text);
  }

  combat(text, tone = 'info', detail = null) {
    this.add(text, tone, detail, 'combat');
  }

  setFilter(filter) {
    if (filter === this.filter) return;
    this.filter = filter;
    this.render();
    this.listEl.scrollTop = this.listEl.scrollHeight;
  }

  clear() {
    this.entries = [];
    this.render();
  }

  render() {
    if (!this.listEl) return;
    const list = this.listEl;
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight <= BOTTOM_SLACK;
    list.innerHTML = '';
    FILTERS.forEach((filter, index) => this.filterEls[index].classList.toggle('is-active', filter === this.filter));
    const shown = this.filter.key === 'all' ? this.entries : this.entries.filter((entry) => entry.topic === this.filter.key);
    if (!shown.length) {
      const empty = document.createElement('div');
      empty.className = 'log-empty';
      empty.textContent = this.filter.empty;
      list.appendChild(empty);
      return;
    }
    const freshFrom = shown.length - FRESH_ROWS;
    shown.forEach((entry, index) => {
      const old = index < freshFrom ? ' is-old' : '';
      const row = document.createElement('div');
      row.className = `log-row log-row--${entry.tone}${old}`;
      const icon = document.createElement('span');
      icon.className = 'log-row__icon';
      icon.innerHTML = TONE_ICONS[entry.tone] || (entry.topic === 'combat' ? CRAFT_FILTER_ICONS.weapon : DOT_ICON);
      const text = document.createElement('span');
      text.className = 'log-row__text';
      text.textContent = entry.text;
      row.append(icon, text);
      if (entry.count > 1) {
        const count = document.createElement('span');
        count.className = 'log-row__count';
        count.textContent = `×${entry.count}`;
        row.appendChild(count);
      }
      list.appendChild(row);
      if (!entry.detail) return;
      const detail = document.createElement('div');
      detail.className = `log-row log-row--detail${old}`;
      detail.textContent = entry.detail;
      list.appendChild(detail);
    });
    if (atBottom) list.scrollTop = list.scrollHeight;
  }
}
