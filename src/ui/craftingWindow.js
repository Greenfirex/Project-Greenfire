// Okno výroby a vaření — vlevo seznam receptů s filtrem a hledáním (oddíly podle toho, co jde vyrobit; sady jako jeden rozbalovací řádek), vpravo detail vybraného receptu
// (suroviny, potřebné nástroje a místo, počet kusů, tlačítko a kruh postupu). Oba panely se k postavě rozplývají do hry.
// Stejné okno slouží pro Výrobu (klávesa V, u ponku s nadpisem Ponk) i pro Vaření u ohně; co se vyrobí, řeší scéna přes onCraft.
// U vaření je pod nadpisem pruh paliva ohně s tlačítky na přiložení; co se přiloží, řeší scéna přes onFuel.
import { BAG_FILTERS, ITEM_TYPES, RECIPE_SETS } from '../data/catalogs/items.js';
import { itemIconElement } from './itemIcons.js';
import { CRAFT_FILTER_ICONS, CRAFT_ICONS, CRAFT_STATION_ICONS } from './craftIcons.js';
import { appendStatSections, itemStatSections } from './itemStats.js';
import { ringSvg, setRingProgress } from './progressRing.js';

function element(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

const FOLDED_AT_START = ['missing'];

function recipeGroup(recipe) {
  if (recipe.busy || recipe.max > 0) return 'ready';
  return recipe.cost.every((part) => part.have >= part.need) ? 'place' : 'missing';
}

function plainText(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export default class CraftingWindow {

  constructor({ id = 'hud-crafting', title = 'Výroba', closeTitle = 'Zavřít (V)', verb = 'Vyrobit' } = {}) {
    this.id = id;
    this.title = title;
    this.closeTitle = closeTitle;
    this.verb = verb;
    this.recipes = [];
    this.working = false;
    this.damageScale = 1;
    this.selected = null;
    this.filter = 'all';
    this.onlyReady = false;
    this.query = '';
    this.qty = 1;
    this.folded = new Set(FOLDED_AT_START);
    this.openSets = new Set();
    this.shownKey = null;
    this.open = false;
    this.root = null;
    this.onClose = null;
    this.onCraft = null;
    this.onStop = null;
    this.onRead = null;
    this.onFuel = null;
    this.fuelSign = null;
  }

  mount() {
    if (this.root) return this.root;
    const root = element('div', 'craft-panes');
    root.id = this.id;
    root.innerHTML = `
      <div class="craft-pane craft-pane--list">
        <div class="pane-title"><span class="pane-title__gem"></span><span class="pane-title__text"></span><span class="pane-title__gem"></span></div>
        <div class="craft-fuel" hidden></div>
        <div class="craft-filters"></div>
        <label class="craft-search">${CRAFT_ICONS.search}<input type="text" placeholder="Hledat recept…" spellcheck="false"></label>
        <div class="craft-list"></div>
      </div>
      <div class="craft-pane craft-pane--detail">
        <button type="button" class="pane-close" title="${this.closeTitle}">${CRAFT_ICONS.close}</button>
        <div class="craft-detail"></div>
      </div>`;
    this.titleEl = root.querySelector('.pane-title__text');
    this.titleEl.textContent = this.title;
    this.fuelEl = root.querySelector('.craft-fuel');
    this.filtersEl = root.querySelector('.craft-filters');
    this.listEl = root.querySelector('.craft-list');
    this.detailEl = root.querySelector('.craft-detail');
    this.searchEl = root.querySelector('.craft-search input');
    this.searchEl.addEventListener('input', () => {
      this.query = this.searchEl.value;
      this.renderList();
    });
    root.querySelector('.pane-close').addEventListener('click', () => this.close());
    const layer = document.getElementById('hud-layer') || document.body;
    layer.appendChild(root);
    this.root = root;
    return root;
  }

  setTitle(title) {
    this.title = title;
    if (this.titleEl) this.titleEl.textContent = title;
  }

  show() {
    this.mount();
    this.selected = null;
    this.shownKey = null;
    this.qty = 1;
    this.query = '';
    this.searchEl.value = '';
    this.recipes = [];
    this.folded = new Set(FOLDED_AT_START);
    this.openSets.clear();
    this.open = true;
    this.root.classList.add('is-open');
  }

  close() {
    if (!this.root || !this.open) return;
    this.open = false;
    this.root.classList.remove('is-open');
    if (this.root.contains(document.activeElement)) document.activeElement.blur();
    if (this.onClose) this.onClose();
  }

  setRecipes(recipes, working = false, damageScale = 1) {
    this.recipes = recipes || [];
    this.working = working;
    this.damageScale = damageScale;
    if (this.open) this.render();
  }

  setProgress(key, progress, done = 0, count = 1) {
    if (!this.open) return;
    const all = Math.min(1, (done + progress) / Math.max(1, count));
    const bar = this.listEl.querySelector(`[data-key="${key}"] .craft-row__busy i`);
    if (bar) bar.style.width = `${Math.round(all * 100)}%`;
    if (this.selected !== key) return;
    setRingProgress(this.detailEl, progress);
  }

  setFuel(state) {
    if (!this.root) return;
    if (!state) {
      this.fuelEl.hidden = true;
      this.fuelSign = null;
      return;
    }
    this.fuelEl.hidden = false;
    const sign = JSON.stringify([state.left, state.rain, state.wet, state.dying, state.options]);
    if (sign !== this.fuelSign) {
      this.fuelSign = sign;
      this.renderFuel(state);
    }
    const share = state.max > 0 ? Math.min(1, state.hours / state.max) : 0;
    this.fuelBar.style.width = `${(share * 100).toFixed(1)}%`;
  }

  renderFuel(state) {
    const head = element('div', 'craft-fuel__head');
    head.appendChild(element('span', 'craft-fuel__name', `${CRAFT_STATION_ICONS.fire}<span>Palivo</span>`));
    head.appendChild(element('span', `craft-fuel__left${state.dying ? ' is-dying' : ''}`)).textContent = state.left;
    const track = element('div', `craft-fuel__track${state.dying ? ' is-dying' : state.wet ? ' is-wet' : ''}`);
    this.fuelBar = track.appendChild(element('i'));
    const parts = [head, track];
    if (state.rain) {
      const rain = element('div', `craft-fuel__rain${state.wet ? ' is-wet' : ''}`, CRAFT_ICONS.rain);
      rain.appendChild(element('span')).textContent = state.rain;
      parts.push(rain);
    }
    const buttons = element('div', 'craft-fuel__buttons');
    for (const option of state.options) {
      const button = element('button', 'craft-fuel__add');
      button.type = 'button';
      button.disabled = !option.have || !option.fits;
      button.title = !option.have ? `Nemáš ${option.name.toLowerCase()}` : !option.fits ? 'Víc se do ohně nevejde' : `Přiložit ${option.name.toLowerCase()}`;
      button.appendChild(itemIconElement(option.key, 'craft-fuel__icon'));
      button.appendChild(element('span', 'craft-fuel__label', `Přiložit <b>+${option.hours} h</b>`));
      button.appendChild(element('span', 'craft-fuel__have', `×${option.have}`));
      button.addEventListener('click', () => {
        if (this.onFuel) this.onFuel(option.key);
      });
      buttons.appendChild(button);
    }
    this.fuelEl.replaceChildren(...parts, buttons);
  }

  render() {
    if (!this.root) return;
    const visible = this.recipes;
    if (!visible.some((recipe) => recipe.key === this.selected)) {
      const pick = visible.find((recipe) => recipe.busy) || visible.find((recipe) => recipe.max > 0) || visible.find((recipe) => recipeGroup(recipe) === 'place') || visible[0];
      this.selected = pick ? pick.key : null;
      this.qty = 1;
    }
    this.renderFilters();
    this.renderList();
    this.renderDetail();
  }

  renderFilters() {
    const kinds = BAG_FILTERS.filter((filter) => filter.key === 'all' || this.recipes.some((recipe) => recipe.filter === filter.key));
    if (!kinds.some((filter) => filter.key === this.filter)) this.filter = 'all';
    this.filtersEl.replaceChildren();
    if (kinds.length > 2) {
      for (const filter of kinds) {
        const button = element('button', `pane-chip${this.filter === filter.key ? ' is-on' : ''}`, CRAFT_FILTER_ICONS[filter.key] || filter.label);
        button.type = 'button';
        button.title = filter.label;
        button.addEventListener('click', () => {
          this.filter = filter.key;
          this.render();
        });
        this.filtersEl.appendChild(button);
      }
    }
    const ready = element('button', `pane-chip pane-chip--ready${this.onlyReady ? ' is-on' : ''}`, CRAFT_ICONS.ok);
    ready.type = 'button';
    ready.title = 'Jen co jde vyrobit';
    ready.addEventListener('click', () => {
      this.onlyReady = !this.onlyReady;
      this.render();
    });
    this.filtersEl.appendChild(ready);
  }

  passes(recipe) {
    if (this.filter !== 'all' && recipe.filter !== this.filter) return false;
    if (this.onlyReady && !recipe.max && !recipe.busy) return false;
    if (!this.query) return true;
    const names = [recipe.name, recipe.set ? RECIPE_SETS[recipe.set].label : ''];
    return names.some((name) => plainText(name).includes(plainText(this.query)));
  }

  renderList() {
    if (!this.recipes.length) {
      this.listEl.replaceChildren(element('div', 'craft-empty', 'Zatím neznáš žádný recept. Objeví se, až najdeš všechny jeho suroviny.'));
      return;
    }
    const shown = this.recipes.filter((recipe) => this.passes(recipe));
    if (!shown.length) {
      this.listEl.replaceChildren(element('div', 'craft-empty', 'Nic tomu neodpovídá.'));
      return;
    }
    const labels = { ready: `Můžeš ${this.verb.toLowerCase()}`, place: 'Chybí místo nebo nástroj', missing: 'Chybí suroviny' };
    const groups = Object.keys(labels)
      .map((key) => ({ key, label: labels[key], entries: [] }));
    for (const entry of this.listEntries(shown)) {
      const best = groups.find((group) => entry.recipes.some((recipe) => recipeGroup(recipe) === group.key));
      best.entries.push(entry);
    }
    const filled = groups.filter((group) => group.entries.length);
    this.listEl.replaceChildren(...filled.flatMap((group) => this.groupRows(group, filled.length === 1 || Boolean(this.query))));
  }

  listEntries(recipes) {
    const entries = [];
    for (const recipe of recipes) {
      const known = recipe.set && entries.find((entry) => entry.set === recipe.set);
      if (known) known.recipes.push(recipe);
      else entries.push({ set: recipe.set, recipes: [recipe] });
    }
    return entries;
  }

  groupRows(group, forced) {
    const open = forced || !this.folded.has(group.key);
    const head = element('button', `craft-group${open ? ' is-open' : ''}`, `${CRAFT_ICONS.fold}<span>${group.label}</span><span class="craft-group__count">${group.entries.length}</span>`);
    head.type = 'button';
    head.disabled = forced;
    if (!open && group.entries.some((entry) => entry.recipes.some((recipe) => recipe.unread))) head.appendChild(this.newMark());
    head.addEventListener('click', () => {
      if (open) this.folded.add(group.key);
      else this.folded.delete(group.key);
      this.renderList();
    });
    if (!open) return [head];
    return [head, ...group.entries.flatMap((entry) => (entry.set ? this.setRows(entry) : entry.recipes.map((recipe) => this.recipeRow(recipe))))];
  }

  setRows({ set, recipes }) {
    const { label, icon } = RECIPE_SETS[set];
    const open = this.openSets.has(set) || Boolean(this.query) || recipes.some((recipe) => recipe.busy);
    const row = element('div', `craft-row craft-row--set${open ? ' is-open' : ''}`);
    row.title = recipes.map((recipe) => ITEM_TYPES[recipe.icon].displayName).join(', ');
    if (!open && recipes.some((recipe) => recipe.key === this.selected)) row.classList.add('is-selected');
    if (!recipes.some((recipe) => recipeGroup(recipe) === 'ready')) row.classList.add('is-off');
    row.appendChild(itemIconElement(icon, 'craft-row__icon'));
    row.appendChild(element('span', 'craft-row__name', label));
    if (recipes.some((recipe) => recipe.unread)) row.appendChild(this.newMark());
    row.appendChild(element('span', 'craft-row__fold', CRAFT_ICONS.fold));
    row.addEventListener('click', () => {
      if (open) this.openSets.delete(set);
      else this.openSets.add(set);
      this.renderList();
      this.read(recipes);
    });
    if (!open) return [row];
    return [row, ...recipes.map((recipe) => {
      const piece = this.recipeRow(recipe);
      piece.classList.add('is-piece');
      return piece;
    })];
  }

  newMark() {
    const mark = element('span', 'craft-row__new');
    mark.title = 'Nový recept';
    return mark;
  }

  read(recipes) {
    const keys = recipes.filter((recipe) => recipe.unread).map((recipe) => recipe.key);
    if (keys.length && this.onRead) this.onRead(keys);
  }

  recipeRow(recipe) {
    const row = element('div', 'craft-row');
    row.dataset.key = recipe.key;
    if (recipe.key === this.selected) row.classList.add('is-selected');
    if (!recipe.max && !recipe.busy) row.classList.add('is-off');
    const icon = itemIconElement(recipe.icon, 'craft-row__icon');
    if (recipe.amount > 1) icon.appendChild(element('span', 'craft-row__amount', String(recipe.amount)));
    row.appendChild(icon);
    row.appendChild(element('span', 'craft-row__name', recipe.name));
    if (recipe.unread && !recipe.set) row.appendChild(this.newMark());
    if (recipe.busy) {
      const all = Math.min(1, (recipe.done + recipe.progress) / Math.max(1, recipe.count));
      row.appendChild(element('div', 'craft-row__busy', `<i style="width:${Math.round(all * 100)}%"></i>`));
    }
    row.addEventListener('click', () => {
      if (this.selected !== recipe.key) {
        this.selected = recipe.key;
        this.qty = 1;
        this.render();
      }
      this.read([recipe]);
    });
    return row;
  }

  renderDetail() {
    const recipe = this.recipes.find((entry) => entry.key === this.selected);
    if (!recipe) {
      this.detailEl.replaceChildren();
      return;
    }
    const free = !this.working;
    const qty = recipe.busy ? recipe.count - recipe.done : Math.max(1, Math.min(this.qty, recipe.max || 1));
    const detail = document.createDocumentFragment();

    const top = element('div', 'craft-top');
    const hero = element('div', `pane-hero${recipe.busy ? ' is-busy' : ''}`, ringSvg());
    hero.appendChild(itemIconElement(recipe.icon, 'pane-hero__pic'));
    if (recipe.amount > 1) hero.appendChild(element('span', 'pane-hero__amount', `×${recipe.amount}`));
    top.appendChild(hero);
    top.appendChild(element('div', 'craft-name', recipe.name));
    if (recipe.description) top.appendChild(element('div', 'craft-desc')).textContent = recipe.description;
    const total = qty > 1 ? ` · celkem ${recipe.time * qty} s` : '';
    top.appendChild(element('div', 'craft-meta', `${CRAFT_ICONS.clock}<span>${recipe.time} s${total}</span>`));
    detail.appendChild(top);

    const sections = itemStatSections(recipe.icon, this.damageScale);
    if (sections.length) appendStatSections(detail.appendChild(element('div', 'craft-stats')), sections);

    const costs = element('div', 'pane-section');
    costs.appendChild(element('div', 'pane-label', `Potřebné suroviny${qty > 1 ? ` <span>na ${qty} ks</span>` : ''}`));
    const costParts = element('div', 'pane-parts');
    for (const part of recipe.cost) costParts.appendChild(this.costPart(part, part.need * qty));
    costs.appendChild(costParts);
    if (recipe.returns.length) costs.appendChild(element('div', 'craft-returns')).textContent = `Zpátky dostaneš: ${recipe.returns.join(', ')}${qty > 1 ? ' z každého kusu' : ''}`;
    detail.appendChild(costs);

    if (recipe.tools.length) {
      const tools = element('div', 'pane-section');
      tools.appendChild(element('div', 'pane-label', 'Potřebné nástroje'));
      const toolParts = element('div', 'pane-parts');
      for (const tool of recipe.tools) toolParts.appendChild(this.toolPart(tool));
      tools.appendChild(toolParts);
      detail.appendChild(tools);
    }

    const foot = element('div', 'craft-foot');
    if (recipe.busy) {
      foot.appendChild(element('div', 'craft-qty', `<span class="craft-qty__done">${recipe.done + 1}. z ${recipe.count}</span>`));
    } else if (free && recipe.max > 1) {
      foot.appendChild(this.qtyRow(recipe, qty));
    }
    const button = element('button', `pane-button${recipe.busy ? ' is-stop' : ''}`);
    button.type = 'button';
    button.textContent = recipe.busy ? 'Přestat' : `${recipe.verb || this.verb}${qty > 1 ? ` ${qty}×` : ''}`;
    button.disabled = !recipe.busy && (!free || !recipe.max);
    button.addEventListener('click', () => {
      if (recipe.busy) {
        if (this.onStop) this.onStop();
      } else if (this.onCraft) {
        this.onCraft(recipe.key, qty);
        this.read([recipe]);
      }
    });
    foot.appendChild(button);
    foot.appendChild(element('div', 'craft-why')).textContent = recipe.busy ? '' : free ? this.problems(recipe).join(' · ') : 'Už něco vyrábíš';
    detail.appendChild(foot);

    this.detailEl.replaceChildren(detail);
    if (this.shownKey !== recipe.key) {
      this.shownKey = recipe.key;
      this.detailEl.classList.remove('is-fresh');
      void this.detailEl.offsetWidth;
      this.detailEl.classList.add('is-fresh');
    }
    if (recipe.busy) this.setProgress(recipe.key, recipe.progress, recipe.done, recipe.count);
  }

  costPart(part, need) {
    const node = element('div', `pane-part${part.have >= need ? '' : ' is-missing'}`);
    node.title = part.name;
    const orb = element('div', 'pane-part__orb');
    orb.appendChild(itemIconElement(part.key, 'pane-part__icon'));
    node.appendChild(orb);
    node.appendChild(element('span', 'pane-part__count', `${part.have}/${need}`));
    node.appendChild(element('span', 'pane-part__label')).textContent = part.name;
    return node;
  }

  toolPart(tool) {
    const node = element('div', `pane-part pane-part--tool${tool.station ? ' pane-part--station' : ''}${tool.ok ? '' : ' is-missing'}`);
    node.title = tool.name;
    const orb = element('div', 'pane-part__orb');
    if (tool.station) orb.appendChild(element('span', 'pane-part__icon', CRAFT_STATION_ICONS[tool.key] || ''));
    else orb.appendChild(itemIconElement(tool.key, 'pane-part__icon'));
    orb.appendChild(element('span', `pane-part__mark ${tool.ok ? 'is-ok' : 'is-no'}`, tool.ok ? CRAFT_ICONS.ok : CRAFT_ICONS.no));
    node.appendChild(orb);
    node.appendChild(element('span', 'pane-part__label')).textContent = tool.name;
    return node;
  }

  qtyRow(recipe, qty) {
    const row = element('div', 'craft-qty');
    const step = (delta, icon, off) => {
      const button = element('button', 'craft-qty__step', icon);
      button.type = 'button';
      button.disabled = off;
      button.addEventListener('click', () => {
        this.qty = Math.max(1, Math.min(recipe.max, qty + delta));
        this.renderDetail();
      });
      return button;
    };
    row.appendChild(step(-1, CRAFT_ICONS.minus, qty <= 1));
    row.appendChild(element('span', 'craft-qty__value', String(qty)));
    row.appendChild(step(1, CRAFT_ICONS.plus, qty >= recipe.max));
    const all = element('button', `craft-qty__all${qty === recipe.max ? ' is-on' : ''}`, `Vše (${recipe.max})`);
    all.type = 'button';
    all.addEventListener('click', () => {
      this.qty = recipe.max;
      this.renderDetail();
    });
    row.appendChild(all);
    return row;
  }

  problems(recipe) {
    const out = [];
    for (const tool of recipe.tools) {
      if (!tool.ok && tool.station) out.push(`Jen ${tool.where}`);
    }
    const tools = recipe.tools.filter((tool) => !tool.ok && !tool.station).map((tool) => tool.name);
    if (tools.length) out.push(`Chybí nástroj ${tools.join(', ')}`);
    const missing = recipe.cost.filter((part) => part.have < part.need).map((part) => `${part.need - part.have}× ${part.name}`);
    if (missing.length) out.push(`Chybí ${missing.join(', ')}`);
    return out;
  }
}
