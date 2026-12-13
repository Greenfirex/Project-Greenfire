// Plovoucí okénko štětce Dřevěné lávky — přepínač nástroje (lávky, schody, kůly), nápověda, úpravy vybrané lávky
// (výška, zábradlí, smazání) a nastavení nových.
// Sám nic nemění, každé kliknutí jen pošle editoru, co se má stát.
import { makeDraggable } from '../ui/draggable.js';

const HELP = {
  decks: [
    ['Tah myší', 'natáhne novou lávku (rohy po půl metru)'],
    ['Tah z lávky', 'nová naváže ve stejné výšce'],
    ['Klik', 'vybere lávku (modrá)'],
    ['Tah za okraj', 'vybranou roztáhne'],
    ['Tah zevnitř', 'vybranou posune'],
    ['Q / E', 'výška −/+ 5 cm, se Shiftem 25 cm'],
    ['T', 'zábradlí zapnout / vypnout'],
    ['Delete', 'smaže vybranou'],
    ['X', 'mazání klikem'],
    ['Z', 'vrátí poslední úpravu'],
    ['Esc / pravé tl.', 'zruší výběr'],
  ],
  stairs: [
    ['Najetí', 'na okraj lávky ukáže schody (zelené)'],
    ['Klik', 'postaví je k lávce naproti, jinak na zem'],
    ['X', 'mazání: klik na schody'],
    ['Z', 'vrátí poslední úpravu'],
  ],
  bollards: [
    ['Klik', 'postaví kůl na lávku nebo kousek vedle'],
    ['X', 'mazání: klik na kůl'],
    ['Z', 'vrátí poslední úpravu'],
  ],
};
const TOOLS = [['decks', 'Lávky'], ['stairs', 'Schody'], ['bollards', 'Kůly']];

export default class WalkPanel {

  constructor() {
    this.root = null;
    this.tool = null;
    this.onTool = null;
    this.onHeight = null;
    this.onRails = null;
    this.onMatch = null;
    this.onDelete = null;
    this.onNewRails = null;
    this.onNewPoles = null;
    this.onErase = null;
    this.onUndo = null;
    this.onClose = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'area-panel walk-panel';
    root.innerHTML = `
      <div class="area-panel__head">
        <span class="area-panel__title">Dřevěné lávky</span>
        <button type="button" class="area-panel__close" title="Odložit štětec (Esc)">×</button>
      </div>
      <div class="area-panel__tools walk-panel__tools">
        ${TOOLS.map(([key, label]) => `<button type="button" data-walk-tool="${key}">${label}</button>`).join('')}
      </div>
      <div class="walk-panel__deck-tool">
      <div class="walk-panel__label">Vybraná lávka</div>
      <div class="area-panel__count walk-panel__picked"></div>
      <div class="walk-panel__edit">
        <div class="walk-panel__height">
          <button type="button" data-step="-5" title="Níž o 25 cm (Shift+Q)">−−</button>
          <button type="button" data-step="-1" title="Níž o 5 cm (Q)">−</button>
          <span class="walk-panel__value">–</span>
          <button type="button" data-step="1" title="Výš o 5 cm (E)">+</button>
          <button type="button" data-step="5" title="Výš o 25 cm (Shift+E)">++</button>
        </div>
        <label class="brush-panel__option walk-panel__option">
          <input type="checkbox" class="walk-panel__rails">
          <span class="brush-panel__option-label">Zábradlí (T)</span>
        </label>
        <div class="area-panel__actions">
          <button type="button" class="walk-panel__match" title="Nastaví výšku podle lávky, která se této dotýká — spoj pak bude bez schodu">Výška jako soused</button>
          <button type="button" class="walk-panel__delete" title="Smazat vybranou lávku (Delete)">Smazat lávku</button>
        </div>
      </div>
      </div>
      <div class="walk-panel__new">
        <div class="walk-panel__label">Nové lávky a schody</div>
        <label class="brush-panel__option walk-panel__option">
          <input type="checkbox" class="walk-panel__new-poles">
          <span class="brush-panel__option-label">Z kulatin</span>
        </label>
        <label class="brush-panel__option walk-panel__option">
          <input type="checkbox" class="walk-panel__new-rails">
          <span class="brush-panel__option-label">Rovnou se zábradlím</span>
        </label>
      </div>
      <div class="area-panel__tools">
        <button type="button" data-tool="erase" class="walk-panel__erase" title="Mazání klikem (X)">Mazat</button>
        <button type="button" class="walk-panel__undo" title="Vrátit poslední úpravu (Z)">Zpět</button>
      </div>
      <div class="walk-panel__help"></div>
      <small class="area-panel__note">Úpravy platí hned, bez Aplikovat. Zábradlí, kůly pod lávkou a trámy se dopočítají samy. Lávky, které se dotknou nebo je spojí schody, se spojí bez zábradlí.</small>
    `;
    document.body.appendChild(root);
    this.root = root;
    makeDraggable(root);
    this.picked = root.querySelector('.walk-panel__picked');
    this.edit = root.querySelector('.walk-panel__edit');
    this.value = root.querySelector('.walk-panel__value');
    this.rails = root.querySelector('.walk-panel__rails');
    this.match = root.querySelector('.walk-panel__match');
    this.newRails = root.querySelector('.walk-panel__new-rails');
    this.newPoles = root.querySelector('.walk-panel__new-poles');
    this.erase = root.querySelector('.walk-panel__erase');
    this.undo = root.querySelector('.walk-panel__undo');
    this.help = root.querySelector('.walk-panel__help');
    this.deckTool = root.querySelector('.walk-panel__deck-tool');
    this.newBox = root.querySelector('.walk-panel__new');
    this.toolButtons = [...root.querySelectorAll('[data-walk-tool]')];
    const call = (name, ...args) => {
      if (this[name]) this[name](...args);
    };
    root.querySelector('.area-panel__close').addEventListener('click', () => call('onClose'));
    for (const button of this.toolButtons) button.addEventListener('click', () => call('onTool', button.dataset.walkTool));
    root.querySelector('.walk-panel__height').addEventListener('click', (evt) => {
      const button = evt.target.closest('button[data-step]');
      if (button) call('onHeight', Number(button.dataset.step));
    });
    this.rails.addEventListener('change', () => call('onRails'));
    this.match.addEventListener('click', () => call('onMatch'));
    root.querySelector('.walk-panel__delete').addEventListener('click', () => call('onDelete'));
    this.newRails.addEventListener('change', () => call('onNewRails', this.newRails.checked));
    this.newPoles.addEventListener('change', () => call('onNewPoles', this.newPoles.checked));
    this.erase.addEventListener('click', () => call('onErase'));
    this.undo.addEventListener('click', () => call('onUndo'));
    return root;
  }

  show(view) {
    this.mount();
    this.update(view);
    this.root.classList.add('is-open');
  }

  showHelp(tool) {
    if (tool === this.tool) return;
    this.tool = tool;
    this.help.replaceChildren();
    for (const [key, text] of HELP[tool] || HELP.decks) {
      const row = document.createElement('div');
      row.className = 'walk-panel__help-row';
      const name = document.createElement('b');
      name.textContent = key;
      const what = document.createElement('span');
      what.textContent = text;
      row.append(name, what);
      this.help.appendChild(row);
    }
  }

  update({ tool, picked, height, rails, canMatch, newRails, newPoles, erasing, undoEnabled }) {
    if (!this.root) return;
    this.showHelp(tool);
    for (const button of this.toolButtons) button.classList.toggle('is-active', button.dataset.walkTool === tool);
    this.deckTool.classList.toggle('is-hidden', tool !== 'decks');
    this.newBox.classList.toggle('is-hidden', tool === 'bollards');
    this.picked.textContent = picked || 'Klikni na lávku, kterou chceš upravit';
    this.edit.classList.toggle('is-hidden', !picked);
    this.value.textContent = height || '–';
    this.rails.checked = Boolean(rails);
    this.match.disabled = !canMatch;
    this.newRails.checked = Boolean(newRails);
    this.newPoles.checked = Boolean(newPoles);
    this.root.classList.toggle('is-erasing', Boolean(erasing));
    this.erase.classList.toggle('is-active', Boolean(erasing));
    this.undo.disabled = !undoEnabled;
  }

  hide() {
    if (this.root) this.root.classList.remove('is-open');
  }

  get isOpen() {
    return Boolean(this.root && this.root.classList.contains('is-open'));
  }
}
