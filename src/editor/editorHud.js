// DOM panel editačního režimu — záložky, štětce, voda a uložení; nahoře lišta Zobrazení s nápovědou kláves.
// Nastavení vybraného štětce nebo nástroje se vkládá pod jeho tlačítko (dock).
// Napojený přes callbacky na scene, sám nic generuje ani nemění; rozložení záložek je v hudTabs.js.
import { BRUSHES, getBrush, brushAboveGroundOnly } from '../data/catalogs/brushes.js';
import { HEIGHT_STEP, formatMeters } from '../data/maps/layoutStore.js';
import { makeDraggable } from '../ui/draggable.js';
import { floorGuideToggle, floorName } from './floorPanel.js';
import { HUD_TABS, COMMON_BRUSHES, hudTab, tabForMode, looseBrushes } from './hudTabs.js';
import { addPicture } from './brushPictures.js';
import BrushFinder from './brushFinder.js';
import { BUILDING_VIEWS, CROWN_VIEWS, MINIMAP_VIEWS, BRUSH_MARK_VIEWS } from './editorSettings.js';

const MODE_HINTS = {
  zone: 'Vyber štětec a táhni po mapě. Klik na vybraný štětec ho odloží.',
  height: 'Táhni po buňkách a nastav jim výšku. Klávesy 1–9 volí předvolby.',
  area: 'Táhni obdélník a potvrď ho.',
  floors: 'Na povrchu klikni na útes, v patře táhni výběr a potvrď ho.',
};
const HELP_KEYS = [
  ['Enter', 'použít návrh'],
  ['Esc', 'zahodit návrh, podruhé odložit štětec'],
  ['V', 'vybrat: zkoušet věci jako ve hře'],
  ['X', 'mazání'],
  ['Z', 'zpět'],
  ['R', 'natočit předmět'],
  ['Q / E', 'výška níž / výš'],
  ['H', 'nástroj Výška'],
  ['F', 'hledat štětec'],
  [`Shift+1–${HUD_TABS.length}`, 'záložky'],
  ['WASD', 'posun pohledu'],
  ['B', 'pohled do staveb'],
  ['K', 'koruny stromů'],
  ['M', 'minimapa'],
  ['G', 'zvýraznit věci vybraného štětce'],
  ['N', 'posunout čas'],
  ['Shift+N', 'počasí'],
  ['P', 'pauza'],
  ['Ctrl+S', 'uložit mapu'],
  ['F2', 'zavřít editor'],
];

const SEA_MARKUP = `
  <div class="editor-panel__water">
    <div class="editor-panel__water-top">
      <span class="editor-panel__water-label">Hladina moře</span>
      <button type="button" class="editor-panel__water-toggle" title="Zapnout nebo vypnout vodu pro celou mapu">Vypnuto</button>
    </div>
    <div class="editor-panel__water-level">
      <button type="button" data-water-step="-1" title="Snížit hladinu o ${formatMeters(HEIGHT_STEP)}">−</button>
      <span class="editor-panel__water-value">–</span>
      <button type="button" data-water-step="1" title="Zvýšit hladinu o ${formatMeters(HEIGHT_STEP)}">+</button>
    </div>
  </div>
`;

export default class EditorHud {

  constructor() {
    this.root = null;
    this.view = null;
    this.docked = null;
    this.finder = new BrushFinder();
    this.dirty = false;
    this.onBrush = null;
    this.onBrushOff = null;
    this.onChoice = null;
    this.onSearchFocus = null;
    this.onClose = null;
    this.onMode = null;
    this.onTab = null;
    this.onFloor = null;
    this.onGuides = null;
    this.onBuildingView = null;
    this.onCrowns = null;
    this.onMinimap = null;
    this.onBrushMarks = null;
    this.onSaveMap = null;
    this.onPause = null;
    this.onWaterToggle = null;
    this.onWaterStep = null;
    this.state = { mode: 'zone', tab: HUD_TABS[0].key, brush: null, erasing: false, underground: false };
    this.waterLevel = null;
    this.waterShown = true;
    this.busyEl = null;
    this.busyText = null;
    this.busySkip = null;
    this.onBusySkip = null;
    this.cursorEl = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = document.createElement('div');
    root.className = 'editor-panel';
    root.dataset.mode = this.state.mode;
    root.innerHTML = `
      <div class="editor-panel__tabs"></div>
      <div class="editor-panel__grid"></div>
      <div class="editor-panel__note">–</div>
      <div class="editor-panel__status">
        <span class="editor-panel__readout">–</span>
        <span class="editor-panel__dirty"></span>
      </div>
      <div class="editor-panel__save-row">
        <button type="button" class="editor-panel__save editor-panel__pause" title="Pozastavit nebo pustit hru (P)">Pauza</button>
        <button type="button" class="editor-panel__save editor-panel__save-map" title="Uložit mapu do souboru v projektu (Ctrl+S)">Uložit mapu</button>
      </div>
    `;
    document.body.appendChild(root);
    this.root = root;
    const busy = document.createElement('div');
    busy.className = 'editor-busy';
    busy.innerHTML = '<span class="editor-busy__text"></span><button type="button" class="editor-busy__skip" hidden>Přeskočit</button>';
    document.body.appendChild(busy);
    this.busyEl = busy;
    this.busyText = busy.querySelector('.editor-busy__text');
    this.busySkip = busy.querySelector('.editor-busy__skip');
    this.busySkip.addEventListener('click', () => {
      if (this.onBusySkip) this.onBusySkip();
    });
    const cursor = document.createElement('div');
    cursor.className = 'editor-cursor';
    document.body.appendChild(cursor);
    this.cursorEl = cursor;
    window.addEventListener('pointermove', (evt) => this.placeCursor(evt.clientX, evt.clientY));
    makeDraggable(root);

    this.buildTabs(root.querySelector('.editor-panel__tabs'));
    const grid = root.querySelector('.editor-panel__grid');
    this.mountFinder(grid);
    for (const tab of HUD_TABS) grid.appendChild(this.buildPane(tab));
    const common = document.createElement('div');
    common.className = 'editor-panel__common';
    grid.appendChild(common);
    for (const key of [...COMMON_BRUSHES, ...looseBrushes()]) {
      if (BRUSHES[key]) common.appendChild(this.brushButton(key));
    }

    this.mountView();
    root.querySelector('.editor-panel__save-map').addEventListener('click', () => {
      if (this.onSaveMap) this.onSaveMap();
    });
    root.querySelector('.editor-panel__pause').addEventListener('click', () => {
      if (this.onPause) this.onPause();
    });
    root.querySelector('.editor-panel__water-toggle').addEventListener('click', () => {
      if (this.onWaterToggle) this.onWaterToggle();
    });
    for (const btn of root.querySelectorAll('[data-water-step]')) {
      btn.addEventListener('click', () => {
        if (this.onWaterStep) this.onWaterStep(Number(btn.dataset.waterStep));
      });
    }
    root.querySelector('.editor-panel__close').addEventListener('click', () => {
      if (this.onClose) this.onClose();
    });

    return root;
  }

  mountFinder(grid) {
    const { finder } = this;
    finder.onPick = (entry) => this.onChoice && this.onChoice(entry);
    finder.onHint = (entry) => {
      if (entry && !entry.brushKey) this.showText(entry.note);
      else this.showNote(entry ? entry.brushKey : this.state.brush);
    };
    finder.onFocus = () => this.onSearchFocus && this.onSearchFocus();
    finder.onSearching = (on) => this.root.classList.toggle('is-searching', on);
    finder.mount();
    grid.before(finder.root);
    grid.appendChild(finder.results);
  }

  mountView() {
    const view = document.createElement('div');
    view.className = 'editor-view';
    view.innerHTML = `
      <div class="editor-view__group editor-view__group--floors"><span class="editor-view__label">Patro</span><div class="editor-view__chips" data-view-list="floors"></div></div>
      <div class="editor-view__group"><span class="editor-view__label">Stavby</span><div class="editor-view__chips" data-view-list="buildings"></div></div>
      <div class="editor-view__group"><span class="editor-view__label">Ukázat</span><div class="editor-view__chips" data-view-list="toggles"></div></div>
      <div class="editor-view__help"><div class="editor-view__mode"></div><div class="editor-view__keys"></div></div>
    `;
    document.body.appendChild(view);
    this.view = view;
    makeDraggable(view);
    const chip = (text, title, action) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = text;
      btn.title = title;
      btn.addEventListener('click', action);
      return btn;
    };
    this.viewList('floors').addEventListener('click', (event) => {
      const btn = event.target.closest('[data-floor]');
      if (btn && this.onFloor) this.onFloor(Number(btn.dataset.floor));
    });
    this.buildingChips = BUILDING_VIEWS.map((item) => {
      const btn = chip(item.label, `${item.note} (B)`, () => this.onBuildingView && this.onBuildingView(item.storey));
      btn.classList.toggle('is-active', item.storey === null);
      return btn;
    });
    this.viewList('buildings').append(...this.buildingChips);
    this.crownChip = chip('Koruny', 'Ukázat nebo schovat koruny stromů (K)', () => this.onCrowns && this.onCrowns(this.crownChip.classList.contains('is-active')));
    this.minimapChip = chip('Minimapa', 'Ukázat nebo schovat minimapu (M)', () => this.onMinimap && this.onMinimap(!this.minimapChip.classList.contains('is-active')));
    this.brushMarksChip = chip('Zvýraznit', 'Označit v mapě vše, co už tam je z vybraného štětce (G)', () => this.onBrushMarks && this.onBrushMarks(!this.brushMarksChip.classList.contains('is-active')));
    this.crownChip.classList.add('is-active');
    this.minimapChip.classList.add('is-active');
    this.brushMarksChip.classList.add('is-active');
    this.viewList('toggles').append(this.crownChip, this.minimapChip, this.brushMarksChip);
    const help = chip('?', 'Nápověda kláves', () => {
      const box = view.getBoundingClientRect();
      view.classList.toggle('opens-up', box.top > window.innerHeight / 2);
      help.classList.toggle('is-active', view.classList.toggle('is-helping'));
    });
    view.insertBefore(help, view.querySelector('.editor-view__help'));
    const keys = view.querySelector('.editor-view__keys');
    for (const [key, text] of HELP_KEYS) {
      const name = document.createElement('b');
      name.textContent = key;
      const what = document.createElement('span');
      what.textContent = text;
      keys.append(name, what);
    }
  }

  viewList(name) {
    return this.view.querySelector(`[data-view-list="${name}"]`);
  }

  dock(panel) {
    this.finder.clear();
    const { mode, brush } = this.state;
    const button = this.root.querySelector(mode === 'zone' ? `[data-brush="${brush}"]` : `[data-editor-mode="${mode}"]`);
    if (button) button.after(panel);
    else this.root.querySelector('.editor-panel__pane.is-current').appendChild(panel);
    this.docked = { panel, button };
    this.revealDock();
  }

  revealDock() {
    if (!this.docked || !this.docked.panel.classList.contains('is-open')) return;
    const { panel, button } = this.docked;
    const list = this.root.querySelector('.editor-panel__grid');
    const view = list.getBoundingClientRect();
    const above = (button || panel).getBoundingClientRect().top - view.top;
    const below = panel.getBoundingClientRect().bottom - view.bottom;
    if (above < 0) list.scrollTop += above;
    else if (below > 0) list.scrollTop += Math.min(above, below);
  }

  keepInPlace(button, action) {
    const top = button.getBoundingClientRect().top;
    action();
    this.root.querySelector('.editor-panel__grid').scrollTop += button.getBoundingClientRect().top - top;
    this.revealDock();
  }

  buildTabs(host) {
    const rows = [...new Set(HUD_TABS.map((tab) => tab.row))];
    for (const rowIndex of rows) {
      const row = document.createElement('div');
      row.className = 'editor-panel__tab-row';
      for (const tab of HUD_TABS.filter((item) => item.row === rowIndex)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.tab = tab.key;
        btn.textContent = tab.label;
        btn.title = `${tab.label} (Shift+${HUD_TABS.indexOf(tab) + 1})`;
        btn.addEventListener('click', () => {
          if (this.onTab) this.onTab(tab.key);
        });
        row.appendChild(btn);
      }
      if (rowIndex === rows[0]) {
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'editor-panel__close';
        close.title = 'Zavřít (F2)';
        close.textContent = '×';
        row.appendChild(close);
      }
      host.appendChild(row);
    }
  }

  buildPane(tab) {
    const pane = document.createElement('div');
    pane.className = 'editor-panel__pane';
    pane.dataset.pane = tab.key;
    for (const section of tab.sections) {
      const group = document.createElement('div');
      group.className = 'editor-panel__group';
      if (section.label) {
        const head = document.createElement('div');
        head.className = 'editor-panel__group-head';
        head.textContent = section.label;
        group.appendChild(head);
      }
      if (section.text) {
        const text = document.createElement('div');
        text.className = 'editor-panel__pane-text';
        text.textContent = section.text;
        group.appendChild(text);
      }
      if (section.sea) group.insertAdjacentHTML('beforeend', SEA_MARKUP);
      const buttons = [
        ...(section.tools || []).map((tool) => this.toolButton(tool)),
        ...(section.brushes || []).filter((key) => BRUSHES[key]).map((key) => this.brushButton(key)),
      ];
      if (buttons.length) {
        const row = document.createElement('div');
        row.className = 'editor-panel__group-grid';
        for (const btn of buttons) row.appendChild(btn);
        group.appendChild(row);
      }
      pane.appendChild(group);
    }
    return pane;
  }

  toolButton(tool) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.editorMode = tool.mode;
    btn.className = 'is-tool';
    btn.textContent = tool.label;
    btn.title = tool.note;
    btn.addEventListener('mouseenter', () => this.showText(tool.note));
    btn.addEventListener('mouseleave', () => this.showNote(this.state.brush));
    btn.addEventListener('click', () => {
      if (this.onMode) this.keepInPlace(btn, () => this.onMode(this.state.mode === tool.mode ? 'zone' : tool.mode));
    });
    return btn;
  }

  brushButton(key) {
    const brush = BRUSHES[key];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.brush = key;
    const name = document.createElement('span');
    name.textContent = brush.label;
    btn.appendChild(name);
    addPicture(btn, { brushKey: key });
    btn.title = brush.note || brush.label;
    if (brush.erase) btn.classList.add('is-eraser');
    else if (COMMON_BRUSHES.includes(key)) btn.classList.add('is-special');
    btn.addEventListener('mouseenter', () => this.showNote(key));
    btn.addEventListener('mouseleave', () => this.showNote(this.state.brush));
    btn.addEventListener('click', () => {
      if (this.state.underground && brushAboveGroundOnly(key)) return;
      if (this.state.mode === 'zone' && this.state.brush === key) {
        if (this.onBrushOff) this.onBrushOff();
        return;
      }
      this.keepInPlace(btn, () => {
        this.state.brush = key;
        this.refresh();
        this.showNote(key);
        if (this.onBrush) this.onBrush(key);
      });
    });
    return btn;
  }

  setFloors(floors, selected, guidesShown) {
    if (!this.view) return;
    const list = this.viewList('floors');
    list.textContent = '';
    for (const floor of floors) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.dataset.floor = String(floor.level);
      chip.textContent = floorName(floor.level, floor.name);
      chip.classList.toggle('is-active', floor.level === selected);
      list.appendChild(chip);
    }
    if (selected < 0) list.appendChild(floorGuideToggle(guidesShown, this.onGuides));
  }

  setBuildingView(storey) {
    if (!this.root) return;
    this.buildingChips.forEach((chip, index) => chip.classList.toggle('is-active', BUILDING_VIEWS[index].storey === storey));
    const view = BUILDING_VIEWS.find((item) => item.storey === storey);
    if (view) this.setReadout(`Stavby: ${view.label} — ${view.note}`);
  }

  setCrownsHidden(hidden) {
    if (!this.root) return;
    this.crownChip.classList.toggle('is-active', !hidden);
    const view = CROWN_VIEWS.find((item) => item.hidden === hidden);
    if (view) this.setReadout(`Koruny: ${view.label} — ${view.note}`);
  }

  setMinimapShown(shown) {
    if (!this.root) return;
    this.minimapChip.classList.toggle('is-active', shown);
    const view = MINIMAP_VIEWS.find((item) => item.shown === shown);
    if (view) this.setReadout(`Minimapa: ${view.label} — ${view.note}`);
  }

  setBrushMarksShown(shown) {
    if (!this.root) return;
    this.brushMarksChip.classList.toggle('is-active', shown);
    const view = BRUSH_MARK_VIEWS.find((item) => item.shown === shown);
    if (view) this.setReadout(`Zvýraznění: ${view.label} — ${view.note}`);
  }

  setBusy(text, onSkip = null) {
    if (!this.busyEl) return;
    this.onBusySkip = onSkip;
    this.busySkip.hidden = !onSkip;
    const label = typeof text === 'string' ? text : '';
    if (!label) {
      this.busyEl.classList.remove('is-on');
      this.busyText.textContent = '';
      return;
    }
    if (this.busyText.textContent !== label) this.busyText.textContent = label;
    this.busyEl.classList.add('is-on');
  }

  placeCursor(x, y) {
    if (!this.cursorEl) return;
    this.cursorEl.style.left = `${x + 18}px`;
    this.cursorEl.style.top = `${y + 16}px`;
  }

  setCursorValue(text) {
    if (!this.cursorEl) return;
    const label = typeof text === 'string' ? text : '';
    if (this.cursorEl.textContent !== label) this.cursorEl.textContent = label;
    this.cursorEl.classList.toggle('is-on', Boolean(label));
  }

  setReadout(text) {
    const node = this.root && this.root.querySelector('.editor-panel__readout');
    if (node) node.textContent = text;
  }

  setDirty(on) {
    this.dirty = Boolean(on);
    this.refresh();
  }

  setPaused(on) {
    this.paused = Boolean(on);
    if (!this.root) return;
    const btn = this.root.querySelector('.editor-panel__pause');
    if (!btn) return;
    btn.textContent = this.paused ? 'Pokračovat' : 'Pauza';
    btn.classList.toggle('is-active', this.paused);
  }

  setWater(level, shown = true) {
    this.waterLevel = Number.isFinite(level) ? level : null;
    this.waterShown = shown !== false;
    if (!this.root) return;
    const on = this.waterLevel !== null && this.waterShown;
    this.root.classList.toggle('has-water', on);
    const toggle = this.root.querySelector('.editor-panel__water-toggle');
    if (toggle) {
      toggle.textContent = on ? 'Zapnuto' : 'Vypnuto';
      toggle.classList.toggle('is-active', on);
    }
    const value = this.root.querySelector('.editor-panel__water-value');
    if (value) {
      if (this.waterLevel === null) value.textContent = '–';
      else value.textContent = this.waterShown ? formatMeters(this.waterLevel) : 'skrytá';
    }
  }

  setBrush(key) {
    this.state.brush = key;
    this.refresh();
  }

  setErasing(on) {
    this.state.erasing = Boolean(on);
    this.refresh();
  }

  setMode(mode) {
    this.state.mode = mode === 'height' || mode === 'area' || mode === 'floors' ? mode : 'zone';
    this.state.tab = tabForMode(this.state.mode, this.state.tab);
    this.state.erasing = false;
    if (this.root) this.root.dataset.mode = this.state.mode;
    this.refresh();
  }

  setTab(key) {
    if (!hudTab(key)) return;
    this.state.tab = key;
    this.finder.clear();
    this.refresh();
  }

  get tab() {
    return this.state.tab;
  }

  showNote(key) {
    const brush = key ? getBrush(key) : null;
    const locked = this.state.underground && brushAboveGroundOnly(key);
    this.showText(brush && brush.note ? `${locked ? 'Funguje jen na povrchu. ' : ''}${brush.note}` : '');
  }

  showText(note) {
    const node = this.root && this.root.querySelector('.editor-panel__note');
    if (!node) return;
    node.textContent = note || '–';
    node.classList.toggle('is-empty', !note);
  }

  refresh() {
    if (!this.root) return;
    this.view.dataset.mode = this.state.mode;
    this.view.querySelector('.editor-view__mode').textContent = MODE_HINTS[this.state.mode];
    this.root.querySelector('.editor-panel__dirty').textContent = this.dirty ? '● Neuložené změny' : '';
    this.root.querySelector('.editor-panel__save-map').classList.toggle('is-dirty', this.dirty);
    for (const btn of this.root.querySelectorAll('[data-tab]')) {
      btn.classList.toggle('is-active', btn.dataset.tab === this.state.tab);
    }
    for (const pane of this.root.querySelectorAll('[data-pane]')) {
      pane.classList.toggle('is-current', pane.dataset.pane === this.state.tab);
    }
    for (const btn of this.root.querySelectorAll('[data-editor-mode]')) {
      btn.classList.toggle('is-active', btn.dataset.editorMode === this.state.mode);
    }
    const brushes = this.state.mode === 'zone';
    for (const btn of this.root.querySelectorAll('[data-brush]')) {
      const chosen = brushes && btn.dataset.brush === this.state.brush;
      btn.classList.toggle('is-active', chosen);
      btn.classList.toggle('is-erasing', chosen && this.state.erasing);
      btn.classList.toggle('is-locked', Boolean(this.state.underground) && brushAboveGroundOnly(btn.dataset.brush));
    }
  }

  setUnderground(on) {
    this.state.underground = Boolean(on);
    this.finder.setUnderground(this.state.underground);
    this.refresh();
  }

  show() {
    this.mount();
    this.root.classList.add('is-open');
    this.view.classList.add('is-open');
    this.root.dataset.mode = this.state.mode;
    this.setWater(this.waterLevel, this.waterShown);
    if (this.onBrush && this.state.brush) this.onBrush(this.state.brush);
    this.refresh();
  }

  hide() {
    if (!this.root) return;
    this.finder.clear();
    this.root.classList.remove('is-open');
    this.view.classList.remove('is-open');
  }
}
