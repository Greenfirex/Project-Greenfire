// Políčko Hledat a řádek naposledy použitých štětců v hlavním panelu editoru.
// Naposledy použité si pamatuje prohlížeč, do mapy ani do uložené hry nepatří.
import { BRUSHES, brushAboveGroundOnly } from '../data/catalogs/brushes.js';
import { readJSON, writeJSON } from '../utils/storage.js';
import { addPicture } from './brushPictures.js';
import { COMMON_BRUSHES } from './hudTabs.js';
import { findEntries, choiceDetail } from './brushIndex.js';

const RECENT_KEY = 'greenfire.editorRecent';
const RECENT_LIMIT = 5;

function sameChoice(a, b) {
  return a.brushKey === b.brushKey && a.style === b.style && a.species === b.species;
}

function validChoice(item) {
  const brush = item && BRUSHES[item.brushKey];
  if (!brush || COMMON_BRUSHES.includes(item.brushKey)) return false;
  const styles = brush.styles || Object.keys(brush.poolByStyle || {});
  if (item.style ? !styles.includes(item.style) : styles.length) return false;
  if (!item.species) return true;
  const pool = brush.poolByStyle ? brush.poolByStyle[item.style] : brush.pool;
  return Boolean(pool && pool.includes(item.species));
}

function loadRecent() {
  const saved = readJSON(RECENT_KEY);
  return Array.isArray(saved) ? saved.filter(validChoice).slice(0, RECENT_LIMIT) : [];
}

export default class BrushFinder {

  constructor() {
    this.root = null;
    this.results = null;
    this.input = null;
    this.recentRow = null;
    this.recent = loadRecent();
    this.underground = false;
    this.onPick = null;
    this.onHint = null;
    this.onFocus = null;
    this.onSearching = null;
  }

  mount() {
    const root = document.createElement('div');
    root.className = 'editor-finder';
    root.innerHTML = `
      <div class="editor-finder__field">
        <input type="text" placeholder="Hledat štětec, rostlinu, předmět… (F)" spellcheck="false" autocomplete="off">
        <button type="button" title="Smazat hledání (Esc)">×</button>
      </div>
      <div class="editor-finder__recent"></div>
    `;
    this.root = root;
    this.input = root.querySelector('input');
    this.recentRow = root.querySelector('.editor-finder__recent');
    this.results = document.createElement('div');
    this.results.className = 'editor-finder__results';
    this.input.addEventListener('input', () => this.showResults());
    this.input.addEventListener('focus', () => this.onFocus && this.onFocus());
    this.input.addEventListener('keydown', (evt) => this.fieldKey(evt));
    root.querySelector('button').addEventListener('click', () => this.clear());
    this.showRecent();
  }

  fieldKey(evt) {
    if (evt.key !== 'Escape' && evt.key !== 'Enter') return;
    evt.preventDefault();
    evt.stopPropagation();
    if (evt.key === 'Escape') {
      this.clear();
      return;
    }
    const first = findEntries(this.input.value).find((entry) => !this.locked(entry));
    if (first) this.pick(first);
  }

  focus() {
    this.input.focus();
    this.input.select();
  }

  clear() {
    if (!this.root) return;
    this.input.value = '';
    this.input.blur();
    this.showResults();
  }

  pick(entry) {
    if (this.locked(entry)) return;
    this.clear();
    if (this.onPick) this.onPick(entry);
  }

  locked(entry) {
    return this.underground && Boolean(entry.brushKey) && brushAboveGroundOnly(entry.brushKey);
  }

  setUnderground(on) {
    if (this.underground === on) return;
    this.underground = on;
    this.showRecent();
    this.showResults();
  }

  remember(choice) {
    if (!validChoice(choice) || (this.recent[0] && sameChoice(this.recent[0], choice))) return;
    this.recent = [choice, ...this.recent.filter((item) => !sameChoice(item, choice))].slice(0, RECENT_LIMIT);
    writeJSON(RECENT_KEY, this.recent);
    this.showRecent();
  }

  button(entry, title, detail) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = detail ? `${title} – ${detail}` : title;
    const text = document.createElement('div');
    const name = document.createElement('span');
    name.textContent = title;
    text.appendChild(name);
    btn.appendChild(text);
    if (entry.brushKey) addPicture(btn, entry);
    if (detail) {
      const small = document.createElement('small');
      small.textContent = detail;
      text.appendChild(small);
    }
    btn.classList.toggle('is-locked', this.locked(entry));
    btn.addEventListener('mouseenter', () => this.onHint && this.onHint(entry));
    btn.addEventListener('mouseleave', () => this.onHint && this.onHint(null));
    btn.addEventListener('click', () => this.pick(entry));
    return btn;
  }

  showRecent() {
    if (!this.root) return;
    this.recentRow.replaceChildren(...this.recent.map((item) => {
      const label = BRUSHES[item.brushKey].label;
      const detail = choiceDetail(item);
      return detail ? this.button(item, detail, label) : this.button(item, label, '');
    }));
  }

  showResults() {
    if (!this.root) return;
    const searching = Boolean(this.input.value.trim());
    this.root.classList.toggle('is-searching', searching);
    this.results.replaceChildren(...findEntries(this.input.value).map((entry) => this.button(entry, entry.label, entry.place)));
    if (searching && !this.results.children.length) this.results.textContent = 'Nic takového tu není. Zkus kratší slovo.';
    if (this.onSearching) this.onSearching(searching);
  }
}
