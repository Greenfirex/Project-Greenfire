// Záložka Dovednosti v knize postavy (K): vlevo dovednosti se stupni a body učení,
// vpravo vybraná dovednost — technika na pravé tlačítko, co dává který stupeň a kdo ji učí. Učí se jen v rozhovoru s učitelem.
import { SKILL_ICONS } from './skillIcons.js';

const STATE_TEXT = { base: 'základ', done: 'naučeno', next: 'k naučení', locked: 'zamčeno' };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconElement(className, svg) {
  const node = element('span', className);
  node.innerHTML = svg || '';
  return node;
}

export default class SkillsPages {

  constructor(left, right) {
    left.innerHTML = `
      <div class="pane-title"><span class="pane-title__gem"></span><span>Dovednosti</span><span class="pane-title__gem"></span></div>
      <div class="skills-summary"></div>
      <div class="journal-index"></div>`;
    right.innerHTML = '<div class="journal-page"></div>';
    this.summaryEl = left.querySelector('.skills-summary');
    this.listEl = left.querySelector('.journal-index');
    this.pageEl = right.querySelector('.journal-page');
    this.view = null;
    this.selected = null;
    this.lastSignature = '';
  }

  update(view) {
    this.view = view;
    this.refresh();
  }

  select(key) {
    if (this.selected === key) return;
    this.selected = key;
    this.refresh();
  }

  refresh() {
    if (!this.view) return;
    const signature = JSON.stringify([this.view, this.selected]);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    const skills = this.view.groups.flatMap((group) => group.skills);
    if (!skills.some((skill) => skill.key === this.selected)) this.selected = skills.length ? skills[0].key : null;
    this.renderSummary();
    this.renderIndex();
    this.renderPage(skills.find((skill) => skill.key === this.selected));
  }

  renderSummary() {
    const { level, points } = this.view;
    const part = (label, value, tone) => {
      const node = element('span', `skills-summary__part${tone ? ` is-${tone}` : ''}`);
      node.append(element('span', 'skills-summary__label', label), element('strong', '', String(value)));
      return node;
    };
    this.summaryEl.replaceChildren(part('Úroveň', level), part('Body učení', points, points > 0 ? 'fresh' : ''));
  }

  renderIndex() {
    const rows = [];
    for (const group of this.view.groups) {
      rows.push(element('div', 'journal-index__label', group.label));
      for (const skill of group.skills) rows.push(this.indexRow(skill));
    }
    this.listEl.replaceChildren(...rows);
  }

  indexRow(skill) {
    const row = element('div', 'journal-row skills-row');
    row.classList.toggle('is-selected', skill.key === this.selected);
    row.classList.toggle('is-untrained', skill.level === 0);
    row.appendChild(iconElement('journal-row__icon', SKILL_ICONS[skill.key]));
    const text = element('div', 'journal-row__text');
    text.appendChild(element('span', 'journal-row__name', skill.label));
    const pips = element('span', 'skills-pips');
    for (let index = 0; index < skill.max; index += 1) pips.appendChild(element('i', index < skill.level ? 'is-on' : ''));
    text.appendChild(pips);
    row.append(text, element('span', 'skills-row__stage', skill.stageName));
    row.addEventListener('click', () => this.select(skill.key));
    return row;
  }

  renderPage(skill) {
    if (!skill) {
      this.pageEl.replaceChildren(element('div', 'journal-empty', 'Zatím nemáš žádné dovednosti.'));
      return;
    }
    const top = element('div', 'journal-top');
    top.append(
      iconElement('skills-hero', SKILL_ICONS[skill.key]),
      element('div', 'journal-chapter', skill.group),
      element('div', 'journal-name', skill.label),
      element('div', 'journal-state', skill.stageName),
      element('div', 'journal-desc', skill.lore),
    );
    const parts = [top];
    if (skill.technique) parts.push(this.techniqueCard(skill.technique));
    parts.push(this.stagesSection(skill), this.teachersSection(skill));
    this.pageEl.replaceChildren(...parts);
  }

  techniqueCard(technique) {
    const card = element('div', `skills-technique${technique.known ? ' is-known' : ''}`);
    const text = element('div', 'skills-technique__text');
    text.append(element('span', 'skills-technique__name', `Technika: ${technique.label}`), element('span', 'skills-technique__desc', technique.text));
    card.append(element('span', 'skills-technique__key', technique.keyLabel), text, element('span', 'skills-technique__state', technique.known ? 'umíš' : 'neumíš'));
    return card;
  }

  stagesSection(skill) {
    const list = element('div', 'skills-stages');
    for (const stage of skill.stages) {
      const row = element('div', `skills-stage is-${stage.state}`);
      const side = element('span', 'skills-stage__side');
      side.append(element('span', 'skills-stage__state', STATE_TEXT[stage.state]));
      if (stage.cost && stage.state !== 'done') side.appendChild(element('span', 'skills-stage__cost', stage.cost));
      const effects = element('div', 'skills-stage__text');
      if (skill.series || skill.key === 'bow') {
        for (const line of stage.lines) effects.appendChild(element('div', '', `• ${line}`));
      } else effects.textContent = stage.lines.join(' · ');
      row.append(element('span', 'skills-stage__name', stage.name), effects, side);
      list.appendChild(row);
    }
    const section = element('div', 'pane-section');
    section.append(element('div', 'pane-label', skill.series ? 'Údery a celkové bonusy podle stupně' : 'Stupně'), list);
    return section;
  }

  teachersSection(skill) {
    const section = element('div', 'pane-section');
    section.appendChild(element('div', 'pane-label', 'Kdo učí'));
    const teachers = skill.teachers.filter((teacher) => teacher.name);
    for (const teacher of teachers) {
      const row = element('div', `skills-teacher${teacher.enough ? '' : ' is-done'}`);
      row.append(element('span', 'skills-teacher__name', teacher.name), element('span', 'skills-teacher__limit', `naučí do stupně ${teacher.upTo}`));
      section.appendChild(row);
    }
    if (!teachers.length) section.appendChild(element('div', 'journal-empty', 'Zatím nevíš o nikom, kdo by tohle učil.'));
    if (skill.next) {
      const next = element('div', `skills-next${skill.next.affordable ? ' is-ready' : ''}`);
      next.append(element('span', '', 'Další stupeň stojí'), element('strong', '', skill.next.text));
      section.appendChild(next);
      section.appendChild(element('div', 'skills-hint', 'Dovednosti se učí v rozhovoru s učitelem.'));
    } else {
      section.appendChild(element('div', 'skills-hint', 'Tuhle dovednost už ovládáš naplno.'));
    }
    return section;
  }
}
