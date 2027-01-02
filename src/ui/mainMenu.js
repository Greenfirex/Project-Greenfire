// Hlavní menu na začátku hry — Pokračovat, Nová hra, Načíst hru a Možnosti nad pohyblivým pozadím, v rohu verze hry
// a tlačítko na vypnutí hudby s odkazem na wiki. Jen zobrazuje a hlásí volbu; co se po ní stane, rozhoduje scéna přes callbacky.
const NO_SAVE_NOTE = 'Zatím žádná uložená hra';
const MUSIC_ON_TITLE = 'Vypnout hudbu';
const MUSIC_OFF_TITLE = 'Zapnout hudbu';
const WIKI_URL = 'wiki/index.html';
const WIKI_ICON = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 6.5C10 5 7 4.5 3 4.5v13.5c4 0 7 .5 9 2 2-1.5 5-2 9-2V4.5c-4 0-7 .5-9 2zM12 6.5V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
const MUSIC_ICON = `
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="6" cy="18" r="3" fill="currentColor"/>
    <circle cx="17" cy="16" r="3" fill="currentColor"/>
    <line class="main-menu__mute-slash" x1="3" y1="3" x2="21" y2="21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;

function versionText() {
  const built = new Date(__BUILD_DATE__);
  return `verze ${__GAME_VERSION__} · ${built.getDate()}. ${built.getMonth() + 1}. ${built.getFullYear()}`;
}

export default class MainMenu {

  constructor() {
    this.root = null;
    this.continueBtn = null;
    this.continueNote = null;
    this.onContinue = null;
    this.onNewGame = null;
    this.onLoad = null;
    this.onOptions = null;
    this.onMusicToggle = null;
    this.muteBtn = null;
  }

  show(backdrop) {
    if (this.root) return;
    const root = document.createElement('div');
    root.className = 'main-menu';
    root.innerHTML = `
      <nav class="main-menu__nav">
        <button type="button" class="main-menu__btn" data-action="continue" disabled>Pokračovat</button>
        <div class="main-menu__note">${NO_SAVE_NOTE}</div>
        <button type="button" class="main-menu__btn" data-action="new">Nová hra</button>
        <button type="button" class="main-menu__btn" data-action="load">Načíst hru…</button>
        <button type="button" class="main-menu__btn" data-action="options">Možnosti</button>
      </nav>
      <button type="button" class="main-menu__mute" data-action="music" title="${MUSIC_ON_TITLE}" aria-label="${MUSIC_ON_TITLE}">${MUSIC_ICON}</button>
      <a class="main-menu__wiki" href="${WIKI_URL}" target="_blank" rel="noopener" title="Otevřít wiki v nové záložce">${WIKI_ICON}Wiki</a>
      <div class="main-menu__version">${versionText()}</div>
    `;
    root.prepend(backdrop.mount());
    this.muteBtn = root.querySelector('[data-action="music"]');
    this.muteBtn.addEventListener('click', () => this.onMusicToggle && this.onMusicToggle());
    this.continueBtn = root.querySelector('[data-action="continue"]');
    this.continueNote = root.querySelector('.main-menu__note');
    root.querySelector('[data-action="continue"]').addEventListener('click', () => this.onContinue && this.onContinue());
    root.querySelector('[data-action="new"]').addEventListener('click', () => this.onNewGame && this.onNewGame());
    root.querySelector('[data-action="load"]').addEventListener('click', () => this.onLoad && this.onLoad());
    root.querySelector('[data-action="options"]').addEventListener('click', () => this.onOptions && this.onOptions());
    document.getElementById('hud-layer').appendChild(root);
    this.root = root;
  }

  setContinue(note) {
    if (!this.root) return;
    this.continueBtn.disabled = !note;
    this.continueNote.textContent = note || NO_SAVE_NOTE;
    const first = note ? this.continueBtn : this.root.querySelector('[data-action="new"]');
    first.focus();
  }

  setMusicMuted(muted) {
    if (!this.muteBtn) return;
    const title = muted ? MUSIC_OFF_TITLE : MUSIC_ON_TITLE;
    this.muteBtn.classList.toggle('is-muted', muted);
    this.muteBtn.title = title;
    this.muteBtn.setAttribute('aria-label', title);
  }

  dispose() {
    if (this.root) this.root.remove();
    this.root = null;
    this.muteBtn = null;
  }
}
