// Okno Zkoušení příběhu (F3, jen při vývoji) — kroky hlavní linky s tlačítkem „Začít tady“ a nahoře pomůcky pro zkoušku.
// Řádky dostane hotové od scény a kliknutí jí hlásí callbacky; samo hru nemění.
import WindowFrame from './windowFrame.js';

export default class StoryTestWindow {

  constructor() {
    this.frame = new WindowFrame({
      id: 'story-test',
      className: 'story-test-window',
      title: 'Zkoušení příběhu',
    });
    this.onStart = null;
    this.onToggle = null;
    this.onFinish = null;
  }

  get open() {
    return this.frame.open;
  }

  show(view) {
    this.mount();
    this.render(view);
    this.frame.show();
    const active = this.frame.body.querySelector('.is-active');
    if (active) active.scrollIntoView({ block: 'nearest' });
  }

  close() {
    this.frame.close();
  }

  mount() {
    if (this.frame.root) return;
    this.frame.mount();
    this.frame.body.addEventListener('click', (evt) => {
      const btn = evt.target.closest('button[data-act]');
      if (!btn || btn.disabled) return;
      btn.blur();
      const { act, value, quest, step } = btn.dataset;
      if (act === 'start' && this.onStart) this.onStart(quest, Number(step));
      if (act === 'toggle' && this.onToggle) this.onToggle(value);
      if (act === 'finish' && this.onFinish) this.onFinish();
    });
  }

  render({ toggles, canFinish, note, groups }) {
    const body = this.frame.body;
    if (!body) return;
    const list = body.querySelector('.story-test__list');
    const scroll = list ? list.scrollTop : 0;
    body.textContent = '';
    const tools = this.element('div', 'story-test__tools');
    for (const { key, label, on } of toggles) {
      const btn = this.button(`${label}: ${on ? 'zapnuto' : 'vypnuto'}`, { act: 'toggle', value: key });
      btn.classList.toggle('is-on', on);
      tools.appendChild(btn);
    }
    const finish = this.button('Splnit tento krok', { act: 'finish' });
    finish.disabled = !canFinish;
    tools.appendChild(finish);
    const steps = this.element('div', 'story-test__list');
    for (const group of groups) {
      steps.appendChild(this.element('div', 'story-test__quest', group.title));
      for (const row of group.steps) steps.appendChild(this.buildRow(row));
    }
    body.append(tools, this.element('div', 'save-slot__detail', note), steps);
    steps.scrollTop = scroll;
  }

  buildRow({ quest, step, number, text, stage }) {
    const el = this.element('div', `save-slot story-test__step is-${stage}`);
    const info = this.element('div', 'save-slot__info');
    info.appendChild(this.element('div', 'save-slot__name', `${number}. ${text}`));
    if (stage !== 'waiting') info.appendChild(this.element('div', 'save-slot__detail', stage === 'done' ? 'Hotovo' : 'Právě běží'));
    const actions = this.element('div', 'save-slot__actions');
    actions.appendChild(this.button('Začít tady', { act: 'start', quest, step }));
    el.append(info, actions);
    return el;
  }

  element(tag, className, text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }

  button(text, data) {
    const btn = this.element('button', 'save-slot__btn', text);
    btn.type = 'button';
    Object.assign(btn.dataset, data);
    return btn;
  }
}
