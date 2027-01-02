// Vytvoří wiki (index.html): čísla a názvy vezme z dat hry, popisy z popisy.mjs, vzhled ze styl.css a chování z ovladani.js.
// Spuštění: node tools/wiki/build.mjs. Herní soubory jen čte.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import * as hra from './gameData.mjs';
import * as popisy from './popisy.mjs';

const zde = (file) => new URL(file, import.meta.url);
const text = (file) => readFileSync(zde(file), 'utf8');
const PUBLIC = '../../public/';
const mapa = JSON.parse(text('../../src/data/maps/glade/map.json'));
const ostrov = JSON.parse(text('ostrov.json'));

const { CREATURE_TYPES, lootRules, creatureResistances, creatureStat, creaturePoison } = hra.creatures;
const { QUESTS, questStepNeed, questStepItems } = hra.quests;
const { ITEM_TYPES, ITEM_PRICES } = hra.items;
const { DAMAGE_TYPES, DAMAGE_TYPE_KEYS } = hra.damage;
const { MERCHANTS } = hra.merchants;
const { SKILLS, SKILL_COSTS, SKILL_STAGE_NAMES, skillCosts, skillStageName } = hra.skills;
const { DIALOGUES } = hra.dialogues;
const { getBuilding, getMapSite } = hra.buildings;

const varovani = [];
const hodnoty = {
  amuletXp: DIALOGUES.guard.nodes.amulet_gift.xp,
  lovPomoc: DIALOGUES.kaimo.nodes.hunt_done.xp,
  lovPrazdny: DIALOGUES.kaimo.nodes.hunt_empty.xp,
  beden: CREATURE_TYPES.pirate_lookout.camp.work.limit,
};
const POSTAVY = popisy.postavy(hodnoty);
const UKOLY = popisy.ukoly(hodnoty);

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cislo = (value) => String(Math.round(value * 10) / 10).replace('.', ',');
const hodina = (part) => `${Math.floor(part * 24)}:${String(Math.round((part * 24 % 1) * 60 / 5) * 5 % 60).padStart(2, '0')}`;
const seznam = (list) => `<ul>${list.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
const odstavce = (list) => list.map((item) => `<p>${esc(item)}</p>`).join('');
const obrazek = (path) => `${PUBLIC}${path}`;
const mnozstvi = (min, max) => (min === max ? (max > 1 ? `${max}×` : '') : `${min}–${max}×`);

const npcKeys = Object.keys(CREATURE_TYPES).filter((key) => CREATURE_TYPES[key].npc?.dialogue);
const tvorKeys = Object.keys(CREATURE_TYPES).filter((key) => !CREATURE_TYPES[key].npc);
const npcOfDialogue = Object.fromEntries(npcKeys.map((key) => [CREATURE_TYPES[key].npc.dialogue, key]));
const PORTRETY = { native_hunter: 'native_hunter' };
const portret = (key) => obrazek(`assets/ui/portraits/${PORTRETY[key] || key}.webp`);
const bestiar = (key) => obrazek(`assets/ui/bestiary/${key}.png`);

const odkaz = (id, label, className = '') => `<a href="#${id}"${className ? ` class="${className}"` : ''}>${esc(label)}</a>`;
const odkazPostava = (dialogue) => {
  const key = npcOfDialogue[dialogue];
  return key ? odkaz(`postava-${key}`, CREATURE_TYPES[key].label) : esc(dialogue);
};
const odkazUkol = (key) => odkaz(`ukol-${key}`, QUESTS[key].title);

function vec(key, note = '') {
  const def = ITEM_TYPES[key];
  if (!def) {
    varovani.push(`neznámý předmět ${key}`);
    return '';
  }
  const pic = def.image ? `<img src="${obrazek(def.image)}" alt="" loading="lazy">` : `<span class="vec-znak">${def.icon || '?'}</span>`;
  return `<a class="vec" href="#predmet-${key}" title="${esc(def.description || '')}">${pic}<span><b>${esc(def.displayName)}</b>${note ? `<small>${esc(note)}</small>` : ''}</span></a>`;
}

const veci = (entries) => `<div class="veci">${entries.map(([key, note]) => vec(key, note)).join('')}</div>`;

const { minCx, maxCx, minCz, maxCz } = ostrov.bounds;
const naMape = (cx, cz) => ({
  x: ((cx - minCx + 0.5) / (maxCx - minCx + 1)) * 100,
  y: ((maxCz - cz + 0.5) / (maxCz - minCz + 1)) * 100,
});

function vyrez(points, className = 'tecka', span = 44) {
  if (!points.length) return '';
  const xs = points.map((p) => p.cx);
  const zs = points.map((p) => p.cz);
  const wide = maxCx - minCx + 1;
  const tall = maxCz - minCz + 1;
  const size = Math.min(Math.min(wide, tall), Math.max(span, Math.max(...xs) - Math.min(...xs) + 16, Math.max(...zs) - Math.min(...zs) + 16));
  const left = Math.min(wide - size, Math.max(0, (Math.min(...xs) + Math.max(...xs)) / 2 - minCx + 0.5 - size / 2));
  const top = Math.min(tall - size, Math.max(0, maxCz + 0.5 - (Math.min(...zs) + Math.max(...zs)) / 2 - size / 2));
  const dots = points.map(({ cx, cz }) => `<i class="${className}" style="left:${(((cx - minCx + 0.5 - left) / size) * 100).toFixed(2)}%;top:${(((maxCz - cz + 0.5 - top) / size) * 100).toFixed(2)}%"></i>`).join('');
  return `<div class="vyrez"><img src="ostrov.webp" alt="" loading="lazy" style="width:${((wide / size) * 100).toFixed(2)}%;left:${((-left / size) * 100).toFixed(2)}%;top:${((-top / size) * 100).toFixed(2)}%">${dots}</div>`;
}

const kde = (kind, quest = null) => mapa.creatures.filter((entry) => entry.kind === kind && (entry.quest || null) === quest && !(entry.level < 0));
const vsude = (kind, quest = null) => mapa.creatures.filter((entry) => entry.kind === kind && (entry.quest || null) === quest);

const prozradit = (label, body) => `<details class="prozrazeni"><summary>${esc(label)}</summary><div>${body}</div></details>`;
const oddil = (title, body) => (body ? `<section><h2>${esc(title)}</h2>${body}</section>` : '');
const radky = (rows) => `<dl>${rows.filter(([, value]) => value).map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
const stranka = (id, title, body, extra = '') => `<article data-id="${id}" data-title="${esc(title)}" hidden ${extra}>${body}</article>`;

const spi = (type, entry) => {
  if (entry && entry.guard) return 'nikdy, drží hlídku';
  return type.sleeps ? `asi ${hodina(type.sleeps.from)}–${hodina(type.sleeps.to)}` : '';
};

const ukolyOd = (dialogue) => Object.keys(QUESTS).filter((key) => QUESTS[key].giver === dialogue);

function dovednosti(dialogue) {
  const rows = Object.entries(SKILLS).flatMap(([key, skill]) => {
    const teacher = skill.teachers.find((item) => item.npc === dialogue);
    if (!teacher) return [];
    const stages = skillCosts(key).slice(0, teacher.upTo).map(({ points, gold }, index) => `${skillStageName(key, index + 1)}: ${points} ${points === 1 ? 'bod' : points < 5 ? 'body' : 'bodů'} učení${gold ? ` a ${gold} zlaťáků` : ''}`);
    return [`<a class="karta-radek" href="#dovednost-${key}"><b>${esc(skill.label)}</b><p>${esc(skill.lore)}</p><small>${esc(stages.join(' · '))}</small></a>`];
  });
  return rows.join('');
}

const ukolPred = (merchant, key) => merchant.after?.[key]?.quest;

function obchod(dialogue) {
  const merchant = MERCHANTS[dialogue];
  if (!merchant) return '';
  const stock = Object.entries(merchant.stock).map(([key, count]) => [key, `${ITEM_PRICES[key] ?? '?'} zl. · ${ITEM_TYPES[key].teaches ? 'jednou' : `denně ${count}`}${ukolPred(merchant, key) ? ' · až po úkolu' : ''}`]);
  const wants = merchant.wants.map((key) => [key, `dá ${hra.merchants.merchantPays(dialogue, key)} zl.`]);
  return `<h3>Prodává</h3>${veci(stock)}<h3>Shání a zaplatí víc</h3>${veci(wants)}<p class="tlumene">Na výkup má každé ráno ${merchant.gold} zlaťáků.</p>`;
}

function strankaPostavy(key) {
  const type = CREATURE_TYPES[key];
  const info = POSTAVY[key];
  if (!info) {
    varovani.push(`postava ${type.label} nemá popis v popisy.mjs`);
    return stranka(`postava-${key}`, type.label, `<h1>${esc(type.label)}</h1><p>Popis zatím chybí.</p>`);
  }
  const { dialogue } = type.npc;
  const spots = kde(key);
  const quests = ukolyOd(dialogue);
  const teach = dovednosti(dialogue);
  const trade = obchod(dialogue);
  const stranger = DIALOGUES[dialogue].stranger;
  return stranka(`postava-${key}`, type.label, `
    <aside class="tabulka">
      <div class="podobizna"><img src="${portret(key)}" alt="${esc(type.label)}"></div>
      ${radky([
        ['Místo', spots.map(mistoU).filter(Boolean).map(odkazMista).join(', ')],
        ['Spí', spi(type, spots[0])],
        ['Obchoduje', trade ? 'ano' : ''],
        ['Učí', teach ? Object.keys(SKILLS).filter((skill) => SKILLS[skill].teachers.some((item) => item.npc === dialogue)).map((skill) => odkaz(`dovednost-${skill}`, SKILLS[skill].label)).join(', ') : ''],
        ['Než se představí', stranger ? esc(stranger.name) : ''],
      ])}
      ${vyrez(spots)}
      <p class="popisek">${esc(info.kde)}</p>
    </aside>
    <p class="drobek">${odkaz('postavy', 'Postavy')}</p>
    <h1>${esc(type.label)}</h1>
    <p class="uvod">${esc(info.role)}</p>
    ${odstavce(info.o)}
    ${oddil('Dobré vědět', seznam(info.tipy))}
    ${oddil('Úkoly', quests.map(kartaUkolu).join(''))}
    ${oddil('Co tě naučí', teach)}
    ${oddil('Obchod', trade)}
    ${info.tajemstvi ? prozradit('Co skrývá', odstavce(info.tajemstvi)) : ''}`);
}

function odmeny({ xp, items = {}, recipes = [] } = {}) {
  const list = Object.entries(items).map(([key, count]) => [key, `${count}×`]).concat(recipes.map((key) => [key, 'recept']));
  return `<div class="odmena">${xp ? `<span class="xp"><b>${xp}</b> zkušeností</span>` : ''}${list.length ? veci(list) : ''}</div>`;
}

const druhUkolu = (quest) => (quest.kind === 'main' ? hra.chapters.CHAPTERS[quest.chapter].label : quest.giver ? CREATURE_TYPES[npcOfDialogue[quest.giver]].label : 'Bez zadavatele');

function kartaUkolu(key) {
  const quest = QUESTS[key];
  return `<a class="karta-radek" href="#ukol-${key}"><b>${esc(quest.title)}</b><p>${esc(quest.text)}</p></a>`;
}

function popisKroku(step) {
  const need = questStepNeed(step);
  if (step.type === 'kill') {
    const name = step.foe ? step.foe.name : CREATURE_TYPES[step.target].label;
    return `<a class="cil" href="#tvor-${step.target}"><img src="${bestiar(step.target)}" alt=""><span><b>${esc(name)}</b><small>${need}×</small></span></a>`;
  }
  if (step.type === 'have') return veci(questStepItems(step).map((item) => [item, step.anyOf ? 'počítá se' : `${need}×`]));
  return '';
}

function strankaUkolu(key) {
  const quest = QUESTS[key];
  const info = UKOLY[key];
  if (!info) varovani.push(`úkol ${quest.title} nemá rady v popisy.mjs`);
  const { jak = '', rady = [], prozrazeni = [], cteni = [] } = info || {};
  const giver = quest.giver ? npcOfDialogue[quest.giver] : null;
  const steps = quest.steps.map((step) => `<li>
      <b>${esc(step.text)}</b>${step.skippable ? '<small class="stitek">jde přeskočit</small>' : ''}
      ${step.tip ? `<p>${esc(step.tip)}</p>` : ''}
      ${popisKroku(step)}
    </li>`).join('');
  const notes = quest.steps.filter((step) => step.note).map((step) => `<p><b>${esc(step.text)}.</b> ${esc(step.note)}</p>`).join('');
  const pages = cteni.map((id) => hra.readings.READINGS[id]).map((page) => prozradit(page.title, `<div class="dopis">${odstavce(page.text)}</div>`)).join('');
  const cells = quest.steps.flatMap((step) => {
    if (step.at) return [{ cx: step.at[0], cz: step.at[1] }];
    if (step.foe) return vsude(step.target, key);
    return [];
  });
  const places = cells.length ? cells : giver ? kde(giver) : [];
  return stranka(`ukol-${key}`, quest.title, `
    <aside class="tabulka">
      ${giver ? `<a class="podobizna" href="#postava-${giver}"><img src="${portret(giver)}" alt=""></a>` : quest.chapter ? `<div class="podobizna je-siroka"><img src="${obrazek(hra.chapters.CHAPTERS[quest.chapter].image)}" alt=""></div>` : ''}
      ${radky([
        ['Druh', quest.kind === 'main' ? 'hlavní příběh' : 'vedlejší'],
        ['Kapitola', quest.chapter ? esc(`${hra.chapters.CHAPTERS[quest.chapter].label}: ${hra.chapters.CHAPTERS[quest.chapter].title}`) : ''],
        ['Zadává', quest.giver ? odkazPostava(quest.giver) : ''],
        ['Navazuje na', (quest.after || []).map(odkazUkol).join(', ')],
      ])}
      ${vyrez(places)}
      ${places.length ? `<p class="popisek">${cells.length ? 'Místa z úkolu' : 'Kde najdeš zadavatele'}</p>` : ''}
    </aside>
    <p class="drobek">${odkaz('ukoly', 'Úkoly')}</p>
    <h1>${esc(quest.title)}</h1>
    <p class="uvod">${esc(quest.text)}</p>
    ${oddil('Jak ho získat', jak ? `<p>${esc(jak)}</p>` : '')}
    ${oddil('Postup', `<ol class="kroky">${steps}</ol>`)}
    ${oddil('Dobré vědět', rady.length ? seznam(rady) : '')}
    ${oddil('Odměna', odmeny(quest.reward))}
    ${prozrazeni.length ? prozradit('Jak to dopadne a jiné cesty', odstavce(prozrazeni)) : ''}
    ${notes ? prozradit('Zápisky z deníku', notes) : ''}
    ${pages}`);
}

const PRISPUSOBENI = { tvrdy: 'odolává', slaby: 'slabina' };

function odolnosti(type) {
  const values = creatureResistances(type, null);
  const list = DAMAGE_TYPE_KEYS.filter((key) => values[key]).map((key) => {
    const value = values[key];
    return `<span class="odolnost ${value < 0 ? 'je-slabina' : ''}"><b>${esc(DAMAGE_TYPES[key].short)}</b> ${value < 0 ? `${PRISPUSOBENI.slaby}, o ${-value} % větší rána` : `${PRISPUSOBENI.tvrdy}, o ${value} % menší rána`}</span>`;
  });
  return list.length ? `<div class="odolnosti">${list.join('')}</div>` : '<p>Žádnou zvláštní slabinu ani odolnost nemá.</p>';
}

function tabulkaTvora(type) {
  const tiers = Object.values(type.tiers);
  const metry = (value) => `${cislo(value)} m`;
  const rows = [
    ['Životy', (tier) => tier.health],
    ['Poškození', (tier) => tier.bite ?? '—'],
    ['Poškození na dálku', (tier) => (type.ranged ? tier.shot ?? type.ranged.damage : null)],
    ['Jed', (tier) => {
      const poison = creaturePoison(type, tier);
      return poison ? `${poison.damage} za ${poison.seconds} s` : null;
    }],
    ['Krvácení', ({ bleed }) => {
      return bleed ? `šance ${Math.round(bleed.chance * 100)} %, ${bleed.seconds} s` : tiers.some((tier) => tier.bleed) ? '—' : null;
    }],
    ['Útok', (tier) => tier.attack ?? '—'],
    ['Obrana', (tier) => tier.defense ?? '—'],
    ['Zbroj', (tier) => creatureStat(type, tier, 'armor')],
    ['Všimne si tě na', (tier) => metry(tier.aggroRange ?? type.aggroRange)],
    ['Zkušenosti', (tier) => tier.xp],
  ].map(([label, read]) => [label, tiers.map(read)]).filter(([, values]) => values.some((value) => value !== null));
  return `<div class="posuvne"><table><thead><tr><th></th>${tiers.map((tier) => `<th>${esc(tier.label)}</th>`).join('')}</tr></thead><tbody>${rows.map(([label, values]) => `<tr><th>${esc(label)}</th>${values.map((value) => `<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function korist(type) {
  const tiers = Object.values(type.tiers);
  const same = Boolean(type.loot) && !tiers.some((tier) => tier.loot);
  return (same ? tiers.slice(0, 1) : tiers).map((tier) => {
    const list = lootRules(type, tier).map((rule) => [rule.itemKey, [mnozstvi(rule.min, rule.max), rule.chance >= 1 ? 'vždy' : `šance ${Math.round(rule.chance * 100)} %`].filter(Boolean).join(' · ')]);
    return `${tiers.length > 1 && !same ? `<h3>${esc(tier.label)}</h3>` : ''}${veci(list)}`;
  }).join('');
}

const ukoloveVerze = (kind) => Object.entries(QUESTS).flatMap(([key, quest]) => quest.steps.filter((step) => step.foe && step.target === kind).map((step) => ({ key, step })));

function kdeZije(kind) {
  const spots = vsude(kind).map((entry) => (jeskyneU(entry) ? odkaz(idJeskyne(jeskyneU(entry)), jeskyneU(entry)) : mistoU(entry) ? odkazMista(mistoU(entry)) : null)).filter(Boolean);
  return spots.length ? `<ul>${pocty(spots, (link) => link).sort((one, two) => two[1] - one[1]).map(([link, count]) => `<li>${link}, ${count}×</li>`).join('')}</ul>` : '';
}

function strankaTvora(key) {
  const type = CREATURE_TYPES[key];
  const lore = type.bestiary || {};
  const tips = popisy.tvorove[key];
  if (!tips) varovani.push(`tvor ${type.label} nemá tipy v popisy.mjs`);
  const all = vsude(key);
  const quests = ukoloveVerze(key).map(({ key: quest, step }) => `<a class="karta-radek" href="#ukol-${quest}"><b>${esc(step.foe.name)}</b><p>Úkolová verze s jiným odstínem a zlatou značkou, na ostrově jich je ${vsude(key, quest).length}. Po smrti se nevrací. Patří k úkolu ${esc(QUESTS[quest].title)}.</p></a>`).join('');
  const needed = Object.keys(QUESTS).filter((quest) => QUESTS[quest].steps.some((step) => step.type === 'kill' && step.target === key && !step.foe));
  return stranka(`tvor-${key}`, type.label, `
    <aside class="tabulka">
      <div class="podobizna je-tvor"><img src="${bestiar(key)}" alt="${esc(type.label)}"></div>
      ${radky([
        ['Na ostrově', !all.length ? 'zatím nikde' : `${all.length}${all.some((entry) => entry.level < 0) ? `, z toho ${all.filter((entry) => entry.level < 0).length} v jeskyních` : ''}`],
        ['Zraňuje', type.damageType ? esc(DAMAGE_TYPES[type.damageType].label.toLocaleLowerCase('cs')) : ''],
        ['Vrací se', type.respawnDays ? `po ${type.respawnDays} dnech` : ''],
        ['Spí', spi(type)],
      ])}
      ${vyrez(kde(key), 'tecka je-tvor', 60)}
      <p class="popisek">${esc(lore.habitat || '')}</p>
    </aside>
    <p class="drobek">${odkaz('tvorove', 'Tvorové')}</p>
    <h1>${esc(type.label)}</h1>
    <p class="uvod">${esc(lore.summary || '')}</p>
    <p>${esc(lore.notes || '')}</p>
    ${oddil('Jak se ubránit', tips ? seznam(tips) : '')}
    ${oddil('Kde ho potkáš', kdeZije(key))}
    ${oddil('Slabiny a odolnosti', odolnosti(type))}
    ${oddil('Hodnoty', tabulkaTvora(type))}
    ${oddil('Kořist', korist(type))}
    ${oddil('V úkolech', quests + needed.map(kartaUkolu).join(''))}`);
}

const MEZERA_MISTA = 6;
const OKOLI_MISTA = 8;
const mista = [];
for (const entry of mapa.buildings) {
  const def = getBuilding(entry.key);
  const cells = hra.buildings.buildingCells(entry);
  if (!cells.length || !def || !(def.mapSite || def.mapIcon)) continue;
  const xs = cells.map((cell) => cell[0]);
  const zs = cells.map((cell) => cell[1]);
  const box = { minCx: Math.min(...xs), maxCx: Math.max(...xs), minCz: Math.min(...zs), maxCz: Math.max(...zs) };
  const gap = (site) => Math.max(site.minCx - box.maxCx, box.minCx - site.maxCx, site.minCz - box.maxCz, box.minCz - site.maxCz);
  const near = def.mapSite && mista.find((site) => site.group === def.mapSite && gap(site) <= MEZERA_MISTA);
  if (near) {
    for (const side of ['minCx', 'minCz']) near[side] = Math.min(near[side], box[side]);
    for (const side of ['maxCx', 'maxCz']) near[side] = Math.max(near[side], box[side]);
    continue;
  }
  const shown = def.mapSite ? getMapSite(def.mapSite) : def;
  const base = def.mapSite || entry.key;
  const same = mista.filter((site) => site.base === base).length;
  mista.push({ base, id: same ? `${base}_${same + 1}` : base, group: def.mapSite, herni: shown.displayName, icon: shown.mapIcon, ...box });
}
for (const site of mista) {
  site.info = popisy.mista[site.id];
  if (!site.info) varovani.push(`místo ${site.herni} (${site.id}) nemá popis v popisy.mjs`);
  site.label = site.info?.nazev || site.herni;
  site.cx = (site.minCx + site.maxCx) / 2;
  site.cz = (site.minCz + site.maxCz) / 2;
}
for (const id of Object.keys(popisy.mista)) if (!mista.some((site) => site.id === id)) varovani.push(`popis místa ${id} nemá místo na mapě`);
const poradiMist = Object.keys(popisy.mista);
mista.sort((one, two) => poradiMist.indexOf(one.id) - poradiMist.indexOf(two.id));

function mistoU({ cx, cz, level }) {
  if (level < 0) return null;
  const far = (site) => Math.hypot(Math.max(site.minCx - cx, 0, cx - site.maxCx), Math.max(site.minCz - cz, 0, cz - site.maxCz));
  const best = mista.reduce((one, two) => (far(two) < far(one) ? two : one));
  return far(best) <= OKOLI_MISTA ? best : null;
}

const jmenaJeskyni = hra.caveNames.caveNameIndex(mapa);
const jeskyneU = ({ cx, cz, level }) => (level < 0 ? hra.caveNames.caveNameAt(jmenaJeskyni, level, cx, cz)?.name || null : null);
const idJeskyne = (name) => `jeskyne-${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-')}`;
const seznamJeskyni = Object.keys(popisy.jeskyne);
for (const { name } of hra.caveNames.caveNamesOf(mapa.caveNames)) if (!popisy.jeskyne[name]) varovani.push(`jeskyně ${name} nemá popis v popisy.mjs`);
for (const name of seznamJeskyni) if (![...jmenaJeskyni.values()].some((cave) => cave.name === name)) varovani.push(`popis jeskyně ${name} nemá jeskyni na mapě`);
const odkazMista = (site) => odkaz(`misto-${site.id}`, site.label);

function pocty(list, read) {
  const counts = new Map();
  for (const item of list) counts.set(read(item), (counts.get(read(item)) || 0) + 1);
  return [...counts];
}

function vypisObsahu(inside) {
  const things = mapa.decorations.filter(inside);
  const living = mapa.creatures.filter(inside);
  const kinds = (kind) => things.filter((entry) => getDecoration(entry.key)?.kind === kind);
  const people = living.filter((entry) => npcKeys.includes(entry.kind));
  const wild = pocty(living.filter((entry) => tvorKeys.includes(entry.kind) && !entry.quest), (entry) => entry.kind);
  const foes = pocty(living.filter((entry) => entry.quest), (entry) => entry.quest);
  const foeName = (quest) => QUESTS[quest].steps.find((step) => step.foe).foe.name;
  const loots = things.filter((entry) => entry.key.startsWith('loot_'));
  const inChest = loots.flatMap((entry) => {
    const { items, table } = hra.loot.lootOf(entry, getDecoration(entry.key));
    return table || (entry.key !== 'loot_chest' && !entry.loot) ? [] : Object.entries(items).map(([item, count]) => [item, `${count}×`]);
  });
  const lootName = (entry) => {
    const def = getDecoration(entry.key);
    if (entry.key !== 'loot_chest') return def.displayName;
    return hra.loot.lootOf(entry, def).table ? `Truhla (${STUPNE[entry.grade || 'plain'].toLocaleLowerCase('cs')})` : 'Truhla s pevným obsahem';
  };
  const shops = DILNY.filter((dilna) => dilna.spots.some(inside)).map((dilna) => dilna.name);
  const rare = pocty(things.filter((entry) => getDecoration(entry.key)?.once).flatMap((entry) => Object.keys(getDecoration(entry.key).gather || {})).filter((item) => item !== 'iron_ore'), (item) => item);
  const pages = things.map((entry) => getDecoration(entry.key)?.use || getDecoration(entry.key)?.furniture?.use).filter((use) => use && use.kind === 'read').map((use) => hra.readings.READINGS[use.reading].title);
  const ore = kinds('rock').filter((entry) => getDecoration(entry.key).gather?.iron_ore).length;
  const mushrooms = things.filter((entry) => getDecoration(entry.key)?.gather?.mushroom_glow).length;
  return {
    people,
    zije: wild.length || foes.length ? `<div class="veci">${wild.map(([kind, count]) => `<a class="cil" href="#tvor-${kind}"><img src="${bestiar(kind)}" alt=""><span><b>${esc(CREATURE_TYPES[kind].label)}</b><small>${count}×</small></span></a>`).join('')}${foes.map(([quest, count]) => `<a class="cil" href="#ukol-${quest}"><img src="${bestiar(living.find((entry) => entry.quest === quest).kind)}" alt=""><span><b>${esc(foeName(quest))}</b><small>${count}× · z úkolu</small></span></a>`).join('')}</div>` : '',
    najdes: [
      ['Dílny', shops.map(esc).join(', ')],
      ['K prohledání', pocty(loots, lootName).map(([name, count]) => `${esc(name)}${count > 1 ? ` ${count}×` : ''}`).join('<br>')],
      ['Ke čtení', [...new Set(pages)].map(esc).join('<br>')],
      ['Vzácné rostliny', rare.map(([item, count]) => `${odkaz(`predmet-${item}`, ITEM_TYPES[item].displayName)}${count > 1 ? ` ${count}×` : ''}`).join('<br>')],
      ['Železná ruda', ore ? krat(ore, 'ložisko', 'ložiska', 'ložisek') : ''],
      ['Svítivé houby', mushrooms ? krat(mushrooms, 'kus', 'kusy', 'kusů') : ''],
    ],
    vTruhlach: inChest.length ? `<h3>Pevný obsah</h3>${veci(inChest)}` : '',
  };
}

const najdes = (obsah) => (obsah.najdes.some(([, value]) => value) ? `<div class="je-obsah-mista">${radky(obsah.najdes)}</div>${obsah.vTruhlach}` : '');

function strankaMista(site) {
  const { uvod = '', o = [], tipy = [], ukoly = [], jeskyne: caves = [], tajemstvi } = site.info || {};
  const obsah = vypisObsahu((entry) => mistoU(entry) === site);
  return stranka(`misto-${site.id}`, site.label, `
    <aside class="tabulka">
      ${vyrez([site], 'tecka', Math.max(44, site.maxCx - site.minCx + 24))}
      <p class="popisek">Kde to je</p>
      ${radky([['Na mapě hry', site.label === site.herni ? '' : esc(site.herni)], ['Lidé', obsah.people.map((entry) => odkaz(`postava-${entry.kind}`, CREATURE_TYPES[entry.kind].label)).join(', ')]])}
    </aside>
    <p class="drobek">${odkaz('mista', 'Místa')}</p>
    <h1>${esc(site.label)}</h1>
    <p class="uvod">${esc(uvod)}</p>
    ${odstavce(o)}
    ${oddil('Dobré vědět', tipy.length ? seznam(tipy) : '')}
    ${oddil('Co tu najdeš', najdes(obsah))}
    ${oddil('Kdo žije v okolí', obsah.zije)}
    ${oddil('Jeskyně poblíž', caves.map(kartaJeskyne).join(''))}
    ${oddil('Úkoly, které sem vedou', ukoly.map(kartaUkolu).join(''))}
    ${tajemstvi ? prozradit('Co místo skrývá', odstavce(tajemstvi)) : ''}`);
}

function strankaJeskyne(name) {
  const { uvod, tipy = [], tajemstvi } = popisy.jeskyne[name];
  const obsah = vypisObsahu((entry) => jeskyneU(entry) === name);
  const mouths = ostrov.mouths.filter((mouth) => mouth.name === name && !mouth.indoor).map(({ cell }) => ({ cx: cell[0], cz: cell[1] }));
  const near = mista.filter((site) => site.info?.jeskyne?.includes(name));
  return stranka(idJeskyne(name), name, `
    <aside class="tabulka">
      ${mouths.length ? `${vyrez(mouths)}<p class="popisek">${mouths.length > 1 ? 'Vchody' : 'Vchod'}</p>` : ''}
      ${radky([['Vchodů zvenku', String(mouths.length || 'žádný')], ['Poblíž', near.map(odkazMista).join(', ')]])}
    </aside>
    <p class="drobek">${odkaz('jeskyne', 'Jeskyně')}</p>
    <h1>${esc(name)}</h1>
    <p class="uvod">${esc(uvod)}</p>
    ${oddil('Dobré vědět', seznam(tipy))}
    ${oddil('Co tu najdeš', najdes(obsah))}
    ${oddil('Kdo tu žije', obsah.zije)}
    ${tajemstvi ? prozradit('Kudy dovnitř a kam vede', odstavce(tajemstvi)) : ''}`);
}

const kartaMista = (site) => `<a class="karta-mista" href="#misto-${site.id}"><img src="${obrazek(`assets/ui/map/${site.icon}`)}" alt=""><span><b>${esc(site.label)}</b>${esc(site.info?.uvod || '')}</span></a>`;
const kartaJeskyne = (name) => `<a class="karta-mista" href="#${idJeskyne(name)}"><img src="${obrazek('assets/ui/map/cave.png')}" alt=""><span><b>${esc(name)}</b>${esc(popisy.jeskyne[name].uvod)}</span></a>`;

function strankaMapy() {
  const pin = (layer, cx, cz, label, inner = '', href = '', styl = '') => {
    const { x, y } = naMape(cx, cz);
    const tag = href ? 'a' : 'span';
    return `<${tag} class="znacka je-${layer}" data-vrstva="${layer}"${href ? ` href="${href}"` : ''} style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%${styl}" aria-label="${esc(label)}">${inner}<em>${esc(label)}</em></${tag}>`;
  };
  const lide = npcKeys.flatMap((key) => kde(key).map((entry) => ({ key, ...entry })));
  const uhyb = (one) => {
    const near = lide.filter((other) => Math.hypot(other.cx - one.cx, other.cz - one.cz) < 6);
    return near.length > 1 ? `;--uhyb:${Math.round((near.indexOf(one) - (near.length - 1) / 2) * 34)}px` : '';
  };
  const pins = [
    ...tvorKeys.flatMap((key) => kde(key).map((entry) => pin(`t-${key}`, entry.cx, entry.cz, CREATURE_TYPES[key].label, '', `#tvor-${key}`))),
    ...tvorKeys.flatMap((key) => ukoloveVerze(key).flatMap(({ key: quest, step }) => vsude(key, quest).map((entry) => pin('ukolovi', entry.cx, entry.cz, step.foe.name, '', `#ukol-${quest}`)))),
    ...ostrov.mouths.filter((mouth) => !mouth.indoor).map((mouth) => pin('jeskyne', mouth.cell[0], mouth.cell[1], popisy.jeskyne[mouth.name] ? `Vchod: ${mouth.name}` : 'Průchod skálou', `<img src="${obrazek('assets/ui/map/cave.png')}" alt="">`, popisy.jeskyne[mouth.name] ? `#${idJeskyne(mouth.name)}` : '')),
    ...DILNY.flatMap((dilna) => dilna.spots.filter((spot) => !(spot.level < 0)).map((spot) => pin('dilny', spot.cx, spot.cz, dilna.name))),
    ...truhlyNaMape.map((entry) => pin('truhly', entry.cx, entry.cz, `Truhla (${STUPNE[entry.grade || 'plain'].toLocaleLowerCase('cs')})`)),
    ...mapa.fish.map((school) => pin('hejna', school.cx, school.cz, `Hejno: ${hra.fish.getFishType(school.kind).label.toLocaleLowerCase('cs')}`, '', '#rybareni')),
    ...mista.map((site) => pin('mista', site.cx, site.cz, site.label, `<img src="${obrazek(`assets/ui/map/${site.icon}`)}" alt="">`, `#misto-${site.id}`)),
    ...lide.map((one) => pin('postavy', one.cx, one.cz, CREATURE_TYPES[one.key].label, `<img src="${portret(one.key)}" alt="">`, `#postava-${one.key}`, uhyb(one))),
  ].join('');
  const layer = (id, label, on, note = '') => `<label><input type="checkbox" data-vrstva="${id}"${on ? ' checked' : ''}><span class="puntik je-${id}"></span>${esc(label)}${note ? ` <small>${note}</small>` : ''}</label>`;
  return stranka('mapa', 'Mapa ostrova', `
    <h1>Mapa ostrova</h1>
    <p class="uvod">Kolečkem přiblížíš, tažením posuneš. Kliknutím na místo, jeskyni, postavu nebo tvora otevřeš jejich stránku.</p>
    <div class="mapa-okno" tabindex="0" aria-label="Mapa ostrova"><div class="mapa-list"><img class="mapa-obraz" src="ostrov.webp" alt="Mapa ostrova" draggable="false">${pins}</div>
      <div class="mapa-tlacitka"><button type="button" data-zoom="1.4" aria-label="Přiblížit">+</button><button type="button" data-zoom="0.714" aria-label="Oddálit">−</button></div></div>
    <div class="vrstvy">
      ${layer('mista', 'Místa', true)}${layer('postavy', 'Postavy', true)}${layer('jeskyne', 'Vchody do jeskyní', false)}${layer('dilny', 'Dílny', false)}${layer('truhly', 'Truhly', false, String(truhlyNaMape.length))}${layer('hejna', 'Hejna ryb', false, String(mapa.fish.length))}${layer('ukolovi', 'Úkoloví tvorové', false)}
      ${tvorKeys.map((key) => layer(`t-${key}`, CREATURE_TYPES[key].label, false, String(kde(key).length))).join('')}
    </div>`);
}

const dlazdicePostavy = (key) => `<a class="dlazdice" href="#postava-${key}"><span class="dlazdice-obraz"><img src="${portret(key)}" alt="" loading="lazy"></span><b>${esc(CREATURE_TYPES[key].label)}</b><small>${esc(POSTAVY[key] ? POSTAVY[key].role : '')}</small></a>`;
const dlazdiceTvora = (key) => `<a class="dlazdice je-tvor" href="#tvor-${key}"><span class="dlazdice-obraz"><img src="${bestiar(key)}" alt="" loading="lazy"></span><b>${esc(CREATURE_TYPES[key].label)}</b><small>${esc(CREATURE_TYPES[key].bestiary?.habitat || '')}</small></a>`;

const { RECIPES, RECIPE_STATIONS, RECIPE_KEYS, itemRarity, bagFilterOf, itemDurability } = hra.items;
const { getDecoration } = hra.decorations;
const VZACNOST = { common: 'běžná', uncommon: 'méně častá', rare: 'vzácná' };
const TRUHLY = hra.lootTables.getLootTable('chest');
const STUPNE = Object.fromEntries(Object.entries(TRUHLY.grades).map(([key, grade]) => [key, grade.label]));
const DRUHY = [['weapon', 'Zbraně a nástroje'], ['wear', 'Výbava'], ['food', 'Jídlo a léky'], ['tool', 'Pomůcky a svitky'], ['raw', 'Suroviny'], ['quest', 'Úkolové věci']];
const druhPredmetu = (key) => (ITEM_TYPES[key].kind === 'quest' ? 'quest' : bagFilterOf(key));
const predmetKeys = Object.keys(ITEM_TYPES);
const penize = (count) => `${count} ${count === 1 ? 'zlaťák' : count < 5 ? 'zlaťáky' : 'zlaťáků'}`;
const krat = (count, one, few, many) => `${count} ${count === 1 ? one : count < 5 ? few : many}`;
const velke = (value) => value.charAt(0).toLocaleUpperCase('cs') + value.slice(1);

const stanice = (kind) => {
  const spots = mapa.decorations.filter((entry) => {
    const def = getDecoration(entry.key);
    if (!def) return false;
    const use = def.use || (def.furniture && def.furniture.use);
    if (kind === 'fire') return def.kind === 'campfire';
    return use && use.kind === { workbench: 'crafting', furnace: 'smelting', forge: 'forging' }[kind];
  });
  return { kind, spots, name: RECIPE_STATIONS[kind].label, where: RECIPE_STATIONS[kind].where };
};
const DILNY = Object.keys(RECIPE_STATIONS).map(stanice);
const truhlyNaMape = mapa.decorations.filter((entry) => entry.key === 'loot_chest' && !(entry.level < 0));

const SANCE = Object.fromEntries(Object.keys(TRUHLY.grades).map((grade) => {
  const tries = 20000;
  const hits = {};
  for (let i = 0; i < tries; i += 1) for (const key of Object.keys(hra.loot.freshLoot({ grade }, getDecoration('loot_chest')))) hits[key] = (hits[key] || 0) + 1;
  return [grade, Object.fromEntries(Object.entries(hits).map(([key, count]) => [key, Math.round((count / tries) * 100)]))];
}));

const sber = {};
const nadoby = {};
for (const entry of mapa.decorations) {
  const def = getDecoration(entry.key);
  if (!def) continue;
  for (const [item, count] of Object.entries(def.gather || {})) {
    const how = def.byHand || !['tree', 'rock'].includes(def.kind) ? 'ruka' : def.kind;
    const place = ((sber[item] ??= {})[how] ??= { spots: [], counts: [], once: false, hand: Boolean(def.byHand) });
    place.spots.push(entry);
    place.counts.push(count);
    if (def.once) place.once = true;
  }
  if (!def.loot && !entry.loot) continue;
  const { items, custom, table } = hra.loot.lootOf(entry, def);
  if (table) continue;
  for (const [item, count] of Object.entries(items)) (nadoby[item] ??= []).push({ entry, def, count, custom });
}

const SBER_TEXT = {
  ruka: (place) => `Leží volně, posbíráš rukama. Na ostrově je ${krat(place.spots.length, 'místo', 'místa', 'míst')}`,
  tree: () => 'Z pokácených stromů, potřebuješ sekeru',
  rock: (place) => `Vytěžíš krumpáčem. Na ostrově je ${krat(place.spots.length, 'místo', 'místa', 'míst')}`,
};

const jeskyne = (caves, total) => (!caves ? '' : caves < total ? `, z toho ${caves} v jeskyních` : total > 1 ? ', všechna v jeskyních' : ', v jeskyni');

function zdroje(key) {
  const out = [];
  const add = (label, body) => out.push([label, body]);
  for (const [how, place] of Object.entries(sber[key] || {})) {
    const low = Math.min(...place.counts);
    const high = Math.max(...place.counts);
    const caves = place.spots.filter((spot) => spot.level < 0).length;
    const back = place.once ? ' Znovu nedoroste.' : place.hand ? ' Po několika dnech se tu objeví znovu.' : '';
    add({ ruka: 'Sběr', tree: 'Kácení', rock: 'Těžba' }[how], `${SBER_TEXT[how](place)}${how !== 'tree' ? jeskyne(caves, place.spots.length) : ''}${high > 1 ? `, dá ${low === high ? high : `${low}–${high}`} ks` : ''}.${back}`);
  }
  for (const kind of tvorKeys) {
    const type = CREATURE_TYPES[kind];
    const parts = Object.values(type.tiers).flatMap((tier) => lootRules(type, tier).filter((rule) => rule.itemKey === key).map((rule) => ({ label: tier.label, rule })));
    if (!parts.length) continue;
    const text = parts.map(({ label, rule }) => `${Object.keys(type.tiers).length > 1 ? `${label.toLocaleLowerCase('cs')} ` : ''}${rule.chance >= 1 ? 'vždy' : `${Math.round(rule.chance * 100)} %`}`).join(', ');
    add('Kořist', `${odkaz(`tvor-${kind}`, type.label)} (${esc(text)})`);
  }
  for (const [quest, { steps, reward = {} }] of Object.entries(QUESTS)) {
    if (reward.items && reward.items[key]) add('Odměna', `${odkazUkol(quest)}, ${reward.items[key]}×`);
    if (steps.some((step) => step.foe && step.foe.keepsake && step.foe.keepsake.item === key)) add('Úkol', `Má ho u sebe tvor z úkolu ${odkazUkol(quest)}.`);
  }
  for (const [dialogue, { nodes }] of Object.entries(DIALOGUES)) {
    if (Object.values(nodes).some((node) => node.gives && node.gives[key])) add('Od postavy', `Dá ti ho ${odkazPostava(dialogue)}.`);
  }
  for (const page of Object.values(hra.readings.READINGS)) if (page.gives && page.gives[key]) add('Nález', esc(page.title));
  for (const { key: piece } of mapa.decorations) {
    const def = getDecoration(piece);
    const use = def?.use || def?.furniture?.use;
    if (use?.gives?.[key]) add('Nález', `${esc(def.displayName)} na mapě.`);
  }
  if (hra.items.STASH_FINDS.includes(key)) add('Nález', 'V truhle v patře kapitánova srubu.');
  for (const [dialogue, merchant] of Object.entries(MERCHANTS)) if (merchant.stock[key]) add('Koupě', `${odkazPostava(dialogue)}, ${penize(ITEM_PRICES[key] || 0)} ${ITEM_TYPES[key].teaches ? '' : ` za kus, denně ${merchant.stock[key]}`}${ukolPred(merchant, key) ? `, až splníš úkol ${odkazUkol(ukolPred(merchant, key))}` : ''}`);
  const chests = Object.keys(TRUHLY.grades).filter((grade) => SANCE[grade][key] && key !== hra.items.MONEY_ITEM);
  if (chests.length) add('Truhly', `Náhodně: ${chests.map((grade) => `${STUPNE[grade].toLocaleLowerCase('cs')} ${SANCE[grade][key]} %`).join(', ')}`);
  if (key === hra.items.MONEY_ITEM) add('Truhly', `V každé náhodné truhle: ${Object.values(TRUHLY.grades).map((grade) => `${grade.label.toLocaleLowerCase('cs')} ${grade.gold.join('–')}`).join(', ')}`);
  const boxes = {};
  for (const { def, count, entry } of nadoby[key] || []) {
    const box = (boxes[def.displayName] ??= { counts: [], caves: 0 });
    box.counts.push(count);
    if (entry.level < 0) box.caves += 1;
  }
  for (const [label, { counts, caves }] of Object.entries(boxes)) add('Prohledávání', `${esc(label)}: ${krat(counts.length, 'místo', 'místa', 'míst')}${jeskyne(caves, counts.length)}`);
  if (key === 'raw_fish') add('Rybaření', `Chytíš ji na prut. Jak na to, je na stránce ${odkaz('rybareni', 'Rybaření')}.`);
  if (hra.fishing.FISH_SPECIES.giant.item === key) add('Rybaření', `Jen v rámci úkolu ${odkazUkol('deckhand_giant')}.`);
  const flotsam = hra.fishing.FLOTSAM.find((one) => one.item === key);
  if (flotsam) add('Rybaření', `Občas se zachytí na háček místo ryby${flotsam.waters ? ', jen v moři' : ''}.`);
  const empty = Object.keys(ITEM_TYPES).find((other) => ITEM_TYPES[other].fillsTo === key);
  if (empty) add('Naplnění', `Naplň ${odkaz(`predmet-${empty}`, ITEM_TYPES[empty].displayName)} u sladké vody.`);
  return out;
}

const ucitele = (key) => [
  ...Object.keys(QUESTS).filter((quest) => (QUESTS[quest].reward?.recipes || []).includes(key)).map((quest) => `odměna za úkol ${odkazUkol(quest)}`),
  ...Object.keys(DIALOGUES).filter((id) => Object.values(DIALOGUES[id].nodes).some((node) => (node.recipes || []).includes(key))).map((id) => `naučí tě ${odkazPostava(id)}`),
  ...predmetKeys.filter((note) => ITEM_TYPES[note].teaches === key).map((note) => `z papíru ${odkaz(`predmet-${note}`, ITEM_TYPES[note].displayName)}`),
];

function jakObjevit(key) {
  const recipe = RECIPES[key];
  if (recipe.taught) return `Recept se musíš naučit: ${ucitele(key).join(', ') || 'zatím neznámo od koho'}.`;
  const parts = Object.keys(recipe.cost);
  return parts.length > 1
    ? 'Recept se objeví, až budeš mít v ruce každou z jeho surovin aspoň jednou. Nemusíš je mít naráz.'
    : `Recept se objeví, jakmile poprvé získáš ${odkaz(`predmet-${parts[0]}`, ITEM_TYPES[parts[0]].displayName)}.`;
}

function recept(key) {
  const recipe = RECIPES[key];
  const tools = (recipe.tools || []).map((tool) => [tool, 'stačí mít u sebe']);
  const cost = Object.entries(recipe.cost).map(([item, count]) => [item, `${count}×`]);
  return `<div class="recept"><div class="recept-suroviny">${[...cost, ...tools].map(([item, note]) => vec(item, note)).join('')}</div><span class="recept-sipka" aria-hidden="true">→</span>${vec(key, `${recipe.amount || 1}× za ${cislo(recipe.time)} s`)}</div>`;
}

const pocetKusu = (key) => (nadoby[key] || []).map(({ entry }) => entry);

function vlastnosti(key) {
  return hra.itemStats.itemStatSections(key).map(({ heading, lines }) => `<h3>${esc(heading)}</h3>${radky(lines.filter((line) => !line.note).map((line) => [line.label, esc(line.value)]))}${lines.filter((line) => line.note).map((line) => `<p class="tlumene">${esc(line.note)}</p>`).join('')}`).join('');
}

function strankaVeci(key) {
  const def = ITEM_TYPES[key];
  const quest = def.kind === 'quest';
  const sources = zdroje(key);
  if (!sources.length && !RECIPES[key]) varovani.push(`${def.displayName} se ve hře nedá nijak získat`);
  const spots = [...Object.values(sber[key] || {}).flatMap((place) => place.spots), ...pocetKusu(key)].filter((spot) => !(spot.level < 0));
  const used = RECIPE_KEYS.filter((other) => RECIPES[other].cost[key] || (RECIPES[other].tools || []).includes(key));
  const wanted = Object.keys(QUESTS).filter((id) => QUESTS[id].steps.some((step) => step.type === 'have' && (questStepItems(step).includes(key) || step.instead?.item === key)));
  const buyers = Object.keys(MERCHANTS).map((id) => [id, hra.merchants.merchantPays(id, key)]).filter(([, pays]) => pays > 0);
  const repairs = predmetKeys.filter((other) => ITEM_TYPES[other].durability?.repair?.cost[key]);
  const durability = itemDurability(key);
  const uses = [
    def.burnHours ? `<li>Palivo do ohně, vydrží hořet ${krat(def.burnHours, 'hodinu', 'hodiny', 'hodin')}.</li>` : '',
    repairs.length ? `<li>Oprava: ${repairs.map((other) => odkaz(`predmet-${other}`, ITEM_TYPES[other].displayName)).join(', ')}.</li>` : '',
    wanted.length ? `<li>Potřebuješ ${wanted.length > 1 ? 'do úkolů' : 'do úkolu'} ${wanted.map(odkazUkol).join(', ')}.</li>` : '',
  ].join('');
  const list = `<dl class="zdroje">${[...new Set(sources.map(([label]) => label))].map((label) => `<div><dt>${label}</dt><dd>${sources.filter(([other]) => other === label).map(([, body]) => body).join('<br>')}</dd></div>`).join('')}</dl>`;
  const stats = vlastnosti(key);
  return stranka(`predmet-${key}`, def.displayName, `
    <aside class="tabulka">
      <div class="podobizna je-vec">${def.image ? `<img src="${obrazek(def.image)}" alt="${esc(def.displayName)}">` : `<span>${def.icon || '?'}</span>`}</div>
      ${radky([
        ['Druh', esc(hra.items.itemTags(key).map((tag) => tag.label).join(', '))],
        ['Vzácnost', quest ? '' : VZACNOST[itemRarity(key)]],
        ['Hmotnost', def.weight ? `${String(def.weight).replace('.', ',')} kg` : ''],
        ['Cena', ITEM_PRICES[key] ? penize(ITEM_PRICES[key]) : ''],
        ['Výdrž', durability ? (durability.hours ? krat(durability.hours, 'hodina', 'hodiny', 'hodin') : `${durability.uses} použití`) : ''],
        ['Oprava', durability?.repair ? Object.entries(durability.repair.cost).map(([item, count]) => `${count}× ${odkaz(`predmet-${item}`, ITEM_TYPES[item].displayName)}`).join(', ') : ''],
      ])}
      ${spots.length && !quest ? `${vyrez(spots, 'tecka je-tvor', 60)}<p class="popisek">Kde se dá najít${Object.keys(sber[key] || {}).includes('tree') ? ', včetně stromů' : ''}</p>` : ''}
    </aside>
    <p class="drobek">${odkaz(`predmety-${druhPredmetu(key)}`, DRUHY.find(([id]) => id === druhPredmetu(key))[1])}</p>
    <h1>${esc(def.displayName)}</h1>
    <p class="uvod">${esc(def.description || '')}</p>
    ${popisy.predmety[key] ? seznam(popisy.predmety[key]) : ''}
    ${RECIPES[key] ? oddil('Jak se vyrábí', `${recept(key)}<p>${RECIPES[key].station ? `Vyrábí se ${esc(RECIPE_STATIONS[RECIPES[key].station].where)}.` : 'Vyrobit se dá kdekoli.'} ${jakObjevit(key)}</p>`) : ''}
    ${sources.length ? (quest ? prozradit('Kde to najít', list) : oddil('Kde vzít', list)) : RECIPES[key] ? '' : oddil('Kde vzít', '<p>Zatím se ve hře nedá získat.</p>')}
    ${oddil('Co to umí', stats)}
    ${oddil('K čemu se hodí', `${uses ? `<ul>${uses}</ul>` : ''}${used.length ? `<h3>Vyrobíš z toho</h3>${veci(used.map((other) => [other, RECIPES[other].cost[key] ? `chce ${RECIPES[other].cost[key]}×` : 'jen jako nástroj']))}` : ''}`)}
    ${oddil('Výkup', buyers.length ? `<ul>${buyers.map(([id, pays]) => `<li>${odkazPostava(id)} dá ${penize(pays)}${hra.merchants.merchantWants(id, key) ? ', shání to' : ''}.</li>`).join('')}</ul>` : '')}`);
}

const mrizka = (id) => `<div class="veci je-mrizka">${predmetKeys.filter((key) => druhPredmetu(key) === id).map((key) => vec(key, ITEM_PRICES[key] ? penize(ITEM_PRICES[key]) : '')).join('')}</div>`;

function strankaPredmetu() {
  return [
    stranka('predmety', 'Předměty', `<h1>Předměty</h1><p class="uvod">Kliknutím na věc zjistíš, kde ji vzít, co umí a kdo ji vykoupí.</p>${DRUHY.map(([id, label]) => `<section><h2>${odkaz(`predmety-${id}`, label)}</h2>${mrizka(id)}</section>`).join('')}`, 'class="je-siroke"'),
    ...DRUHY.map(([id, label]) => stranka(`predmety-${id}`, label, `<p class="drobek">${odkaz('predmety', 'Předměty')}</p><h1>${label}</h1>${mrizka(id)}`, 'class="je-siroke"')),
  ].join('\n');
}

function strankaReceptu() {
  const groups = [[null, 'Kdekoli', '<p>Na tyhle věci nepotřebuješ žádnou dílnu.</p>'], ...DILNY.map(({ kind, name, spots }) => [kind, name, `<p>${kind === 'fire' ? `Stačí hořící oheň. Hotových ohnišť je na ostrově ${spots.length}.` : `Na ostrově: ${krat(spots.length, 'místo', 'místa', 'míst')}. Najdeš na ${odkaz('mapa', 'mapě')} ve vrstvě Dílny.`}</p>`])];
  return stranka('recepty', 'Recepty', `<h1>Recepty</h1><p class="uvod">Většina receptů se objeví sama, jakmile poprvé držíš v ruce některou ze surovin.</p>
    ${groups.map(([kind, label, intro]) => `<section><h2>${esc(label)}</h2>${intro}${RECIPE_KEYS.filter((key) => (RECIPES[key].station || null) === kind).map((key) => `<div class="recept-radek">${recept(key)}${RECIPES[key].taught ? `<p class="tlumene">${jakObjevit(key)}</p>` : ''}</div>`).join('')}</section>`).join('')}`, 'class="je-siroke"');
}

const zeScenyRybareni = text('../../src/scenes/sceneFishing.js');
const cislaZeSceny = (name) => {
  const found = zeScenyRybareni.match(new RegExp(`const ${name} = ([^;]+);`));
  if (!found) throw new Error(`v sceneFishing.js chybí ${name}`);
  return Function(`return (${found[1]})`)();
};
const RYBA_XP = cislaZeSceny('XP');
const JEZERO_BABY = cislaZeSceny('GIANT_LAKE');
const PRETRZENI = cislaZeSceny('SNAP_WEAR');
const KRAJ_DNE = cislaZeSceny('EDGE_OF_DAY');
const VODY = cislaZeSceny('WATER_NAMES');
const { ROD, FISH_SPECIES, FLOTSAM, FISHING, ANGLER_RANKS, RANK_EASE } = hra.fishing;
const { dawnTime, duskTime } = hra.maps.getMap(mapa.mapKey).dayNight;
const procent = (share) => (share <= 0 ? '—' : share < 0.01 ? 'pod 1 %' : `${Math.round(share * 100)} %`);

function sanceRyb(water, when) {
  const list = Object.entries(FISH_SPECIES).filter(([, fish]) => fish.waters.includes(water) && (!fish.only || when.includes(fish.only)))
    .map(([key, fish]) => [key, fish.weight * (fish.best && when.includes(fish.best) ? FISHING.bestPull : 1)]);
  const total = list.reduce((sum, [, weight]) => sum + weight, 0);
  return Object.fromEntries(list.map(([key, weight]) => [key, weight / total]));
}

const silaRyby = (power) => (power < 0.3 ? 'slabá' : power < 0.6 ? 'střední' : power < 0.85 ? 'silná' : 'velmi silná');

function kartaRyby(key) {
  const fish = FISH_SPECIES[key];
  const tip = popisy.rybareni.ryby[key];
  if (!tip) varovani.push(`ryba ${fish.label} nemá popis v popisy.mjs`);
  const when = fish.item ? 'za šera, v noci nebo za deště' : { night: 'jen v noci', rain: 'jen za deště', edge: 'kdykoli, nejvíc za svítání a soumraku' }[fish.only || fish.best] || 'kdykoli';
  const xp = (size) => Math.round(RYBA_XP.base + RYBA_XP.perCm * size);
  return `<section class="ryba"><div class="ryba-obraz"><img src="${obrazek(`assets/ui/fish/${fish.kind}.png`)}" alt="" loading="lazy"></div><div>
    <h3>${esc(fish.label)}</h3><p class="tlumene">${esc(fish.note)}</p><p>${esc(tip || '')}</p>
    ${radky([['Voda', fish.item ? 'jezero u rybářského kempu' : fish.waters.map((water) => VODY[water]).join(', ')], ['Bere', when], ['Délka', `${fish.size.join('–')} cm`], ['Síla', silaRyby(fish.power)], ['Dostaneš', fish.item ? odkaz(`predmet-${fish.item}`, ITEM_TYPES[fish.item].displayName) : `${fish.meat}× ${odkaz('predmet-raw_fish', ITEM_TYPES.raw_fish.displayName)}`], ['Zkušenosti', `${xp(fish.size[0])}–${xp(fish.size[1])}`]])}</div></section>`;
}

function tabulkaSanci(water) {
  const chvile = [['Ve dne', []], ['Svítání a soumrak', ['edge']], ['V noci', ['night']], ['Ve dne za deště', ['rain']], ['V noci za deště', ['night', 'rain']]];
  const shares = chvile.map(([, when]) => sanceRyb(water, when));
  const keys = Object.keys(FISH_SPECIES).filter((key) => shares.some((share) => share[key]));
  return `<h3>${esc(velke(VODY[water]))}</h3><div class="posuvne"><table class="srovnani"><thead><tr><th>Ryba</th>${chvile.map(([label]) => `<th>${label}</th>`).join('')}</tr></thead><tbody>${keys.map((key) => `<tr><th>${esc(FISH_SPECIES[key].label)}</th>${shares.map((share) => `<td>${procent(share[key] || 0)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function strankaRybareni() {
  const { postup, rady } = popisy.rybareni;
  const flotsam = FLOTSAM.filter((one) => !one.waters);
  const total = flotsam.reduce((sum, { weight }) => sum + weight, 0);
  const minus = (value) => `o ${Math.round(value * 100)} % kratší`;
  const usual = (key) => `${ITEM_TYPES[key].displayName}`;
  const camp = mista.find((site) => site.id === 'fishing_camp');
  return stranka('rybareni', 'Rybaření', `
    <aside class="tabulka">
      ${vyrez(mapa.fish, 'tecka je-tvor', 60)}
      <p class="popisek">Hejna na ostrově. Podrobněji na ${odkaz('mapa', 'mapě')} ve vrstvě Hejna ryb.</p>
      ${radky([['Učí', odkazPostava('deckhand')], ['Kde začít', camp ? odkazMista(camp) : ''], ['Dohoz', `${cislo(FISHING.reach[0])}–${FISHING.reach[1]} m`], ['Hejno vydrží', krat(FISHING.schoolCatches, 'rybu', 'ryby', 'ryb')], ['Vrátí se', `za ${krat(Math.round(FISHING.schoolRest / 60), 'minutu', 'minuty', 'minut')}`], ['Svítání', `${hodina(dawnTime - KRAJ_DNE)}–${hodina(dawnTime + KRAJ_DNE)}`], ['Soumrak', `${hodina(duskTime - KRAJ_DNE)}–${hodina(duskTime + KRAJ_DNE)}`]])}
    </aside>
    <h1>Rybaření</h1>
    <p class="uvod">Stálé jídlo i příjem, když víš, kdy škubnout a kdy povolit.</p>
    ${oddil('Co potřebuješ', `${recept(ROD.item)}<p>${jakObjevit(ROD.item)}</p>${recept(ROD.bait)}<p>${jakObjevit(ROD.bait)}</p>`)}
    ${oddil('Jak chytat', `<ol class="kroky">${postup.map(([title, body]) => `<li><b>${esc(title)}</b><p>${esc(body)}</p></li>`).join('')}</ol>`)}
    ${oddil('Dobré vědět', seznam(rady))}
    ${oddil('Co zrychlí záběr', `<ul><li>Bez pomoci čekáš ${FISHING.wait.map(cislo).join('–')} s.</li><li>${odkaz(`predmet-${ROD.bait}`, usual(ROD.bait))}: čekání ${minus(1 - FISHING.waitScale.bait)} a větší kusy. Spotřebuje se při každém záběru, i když zaspíš.</li><li>Déšť: čekání ${minus(1 - FISHING.waitScale.rain)}.</li><li>Svítání a soumrak: čekání ${minus(1 - FISHING.waitScale.edge)}.</li></ul>`)}
    ${oddil('Ryby', Object.keys(FISH_SPECIES).filter((key) => !FISH_SPECIES[key].item).map(kartaRyby).join(''))}
    ${oddil('Obří ryba', `${kartaRyby('giant')}<p>Připluje jen s úkolem ${odkazUkol('deckhand_giant')} a na návnadu. Když sedí všechno, má každý záběr šanci ${Math.round(FISHING.giantChance * 100)} %, že je to ona.</p><div class="maly-vyrez">${vyrez([JEZERO_BABY])}<p class="popisek">Její jezero</p></div>`)}
    ${oddil('Co kde bere', `<p>Hejno, do kterého nahodíš, poznáš podle ryb ve vodě. Jeho vlastní druhy mají ${FISHING.schoolPull}× větší šanci, než ukazuje tabulka.</p>${Object.keys(VODY).map(tabulkaSanci).join('')}`)}
    ${oddil('Místo ryby', `<p>V ${Math.round(FISHING.flotsamChance * 100)} % případů visí na háčku něco jiného.</p>${veci(flotsam.map(({ item, weight, amount }) => [item, `${amount ? `${amount.join('–')}×, ` : ''}${Math.round((weight / total) * 100)} % nálezů`]))}${FLOTSAM.filter((one) => one.waters).map((one) => `<p>${odkaz(`predmet-${one.item}`, ITEM_TYPES[one.item].displayName)} se dá vzácně vylovit jen v moři.</p>`).join('')}`)}
    ${oddil('Rybářská praxe', `<p>Roste sama s každou chycenou rybou.</p><div class="posuvne"><table><thead><tr><th>Stupeň</th><th>Od</th><th>Vlasec se napíná</th><th>Čas na zaseknutí</th><th>Čekání</th></tr></thead><tbody>${ANGLER_RANKS.map(({ from, label }, rank) => `<tr><th>${esc(label)}</th><td>${from ? krat(from, 'ryby', 'ryb', 'ryb') : 'začátku'}</td><td>${rank ? `o ${Math.round(RANK_EASE.tighten * rank * 100)} % pomaleji` : 'běžně'}</td><td>${(FISHING.biteWindow + RANK_EASE.biteWindow * rank).toFixed(2).replace('.', ',')} s</td><td>${rank ? minus(RANK_EASE.wait * rank) : 'běžné'}</td></tr>`).join('')}</tbody></table></div>`)}
    ${oddil('Zkušenosti a prut', `<ul><li>Za nový druh dostaneš ${RYBA_XP.first} zkušeností navíc. Jinak rozhoduje délka ryby.</li><li>Prut se každým úlovkem trochu opotřebí. Prasklý vlasec ho poškodí ${PRETRZENI}× víc.</li></ul>`)}
    ${oddil('Úkoly', ['deckhand_rod', 'deckhand_giant'].map(kartaUkolu).join(''))}`);
}

const { SKILL_GROUPS, SKILL_PROGRESS } = hra.skills;
const skillKeys = Object.keys(SKILLS);
const cenaStupne = ({ points, gold }) => hra.sceneSkills.skillCostText({ points, gold });
const ikonaDovednosti = (key) => `<span class="dovednost-ikona">${hra.skillIcons.SKILL_ICONS[key] || ''}</span>`;
const nejvyssiStupen = (key) => Math.max(0, ...SKILLS[key].teachers.map((teacher) => teacher.upTo));

function strankaDovednosti(key) {
  const skill = SKILLS[key];
  const tips = popisy.dovednosti[key];
  if (!tips) varovani.push(`dovednost ${skill.label} nemá rady v popisy.mjs`);
  const reach = nejvyssiStupen(key);
  const weapons = Object.entries(hra.items.TOOL_TYPES).filter(([tool, def]) => def.weapon?.skill === key && tool !== ROD.item).map(([tool, def]) => def.item || tool);
  const levels = [...(hra.sceneSkills.default.skillStageLines(key, 0).length ? [0] : []), ...skillCosts(key).map((cost, index) => index + 1)];
  const teachers = skill.teachers.map(({ npc, upTo }) => `<li>${odkazPostava(npc)}, naučí do stupně ${esc(skillStageName(key, upTo))}.</li>`).join('');
  return stranka(`dovednost-${key}`, skill.label, `
    <aside class="tabulka">
      <div class="podobizna je-dovednost">${ikonaDovednosti(key)}</div>
      ${radky([['Druh', esc(SKILL_GROUPS.find((group) => group.key === skill.group).label)], ['Učí', skill.teachers.map(({ npc }) => odkazPostava(npc)).join(', ') || 'zatím nikdo']])}
    </aside>
    <p class="drobek">${odkaz('dovednosti', 'Dovednosti')}</p>
    <h1>${esc(skill.label)}</h1>
    <p class="uvod">${esc(skill.lore)}</p>
    ${oddil('Dobré vědět', tips && tips.length ? seznam(tips) : '')}
    ${oddil('Stupně', levels.map((level) => `<div class="stupen"><h3>${esc(skillStageName(key, level))}</h3>${level ? `<small>${level > reach ? 'zatím ho nikdo neučí' : esc(cenaStupne(skillCosts(key)[level - 1]))}</small>` : ''}${seznam(hra.sceneSkills.default.skillStageLines(key, level))}</div>`).join(''))}
    ${oddil('Kdo učí', teachers ? `<ul>${teachers}</ul>` : '<p>Zatím nikdo.</p>')}
    ${oddil('Zbraně, kterých se týká', weapons.length ? veci(weapons.map((item) => [item])) : '')}`);
}

function strankaDovednostiVse() {
  const { PLAYER_ATTRIBUTES, PLAYER_LEVELS, xpForNextLevel } = hra.player;
  const { PLAYER_STAT_INFO } = hra.statInfo;
  const EFEKTY = { damage: ['rána', ' %'], carry: ['nosnost', ' kg'], attack: ['útok', ''], defense: ['obrana', ''], health: ['zdraví', ''], stamina: ['energie', ''], magicResist: ['magické odolnosti', ' %'], spellPower: ['síla kouzel', ' %'], spellTime: ['trvání kouzel', ' %'] };
  const efekt = ([key, value]) => {
    if (!EFEKTY[key]) varovani.push(`vlastnost dává neznámý efekt ${key}`);
    return `${(EFEKTY[key] || [key])[0]} +${value}${(EFEKTY[key] || [])[1] || ''}`;
  };
  const steps = skillKeys.flatMap((key) => skillCosts(key).slice(0, nejvyssiStupen(key)));
  const points = steps.reduce((sum, cost) => sum + cost.points, 0);
  const gold = steps.reduce((sum, cost) => sum + cost.gold, 0);
  const levels = Math.ceil(points / SKILL_PROGRESS.pointsPerLevel);
  let need = 0;
  const table = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => `<tr><th>${level + 1}</th><td>${xpForNextLevel(level)}</td><td>${need += xpForNextLevel(level)}</td></tr>`).join('');
  return stranka('dovednosti', 'Dovednosti', `
    <h1>Dovednosti</h1>
    <p class="uvod">Za každou úroveň dostaneš ${krat(SKILL_PROGRESS.pointsPerLevel, 'bod', 'body', 'bodů')} učení. Utratíš je u lidí, kteří mají co naučit.</p>
    ${SKILL_GROUPS.map((group) => oddil(group.label, `<div class="mista">${skillKeys.filter((key) => SKILLS[key].group === group.key).map((key) => `<a class="karta-mista" href="#dovednost-${key}">${ikonaDovednosti(key)}<span><b>${esc(SKILLS[key].label)}</b>${SKILLS[key].teachers.length ? `Učí ${SKILLS[key].teachers.map(({ npc }) => esc(CREATURE_TYPES[npcOfDialogue[npc]].label)).join(', ')}.` : 'Zatím ji nikdo neučí.'}</span></a>`).join('')}</div>`)).join('')}
    ${oddil('Kolik to stojí', `<ul>${SKILL_COSTS.map((cost, index) => `<li>${esc(SKILL_STAGE_NAMES[index + 1])}: ${esc(cenaStupne(cost))}</li>`).join('')}${skillKeys.filter((key) => SKILLS[key].costs).map((key) => `<li>${odkaz(`dovednost-${key}`, SKILLS[key].label)}: ${skillCosts(key).map((cost, index) => `${esc(skillStageName(key, index + 1))} ${esc(cenaStupne(cost))}`).join(', ')}</li>`).join('')}</ul><p>Na všechno, co se dnes dá naučit, potřebuješ ${krat(points, 'bod', 'body', 'bodů')} a ${gold} zlaťáků. Body na to máš po ${levels} postupech, tedy na úrovni ${levels + 1}.</p>`)}
    ${oddil('Vlastnosti', `<p>Kromě bodů učení dostaneš za úroveň i ${krat(PLAYER_LEVELS.pointsPerLevel, 'bod', 'body', 'bodů')} do vlastností. Ty rozdělíš sám v knize postavy (C), učitele na ně nepotřebuješ.</p><div class="posuvne"><table class="srovnani"><thead><tr><th>Vlastnost</th><th>Každý bod přidá</th><th>K čemu je</th></tr></thead><tbody>${PLAYER_ATTRIBUTES.list.map(({ key, effects }) => `<tr><th>${esc(PLAYER_STAT_INFO[key].label)}</th><td>${esc(Object.entries(effects).map(efekt).join(', '))}</td><td>${esc(PLAYER_STAT_INFO[key].text)}</td></tr>`).join('')}</tbody></table></div><p>Vlastnosti přidávají natrvalo i vzácné rostliny: ${predmetKeys.filter((key) => ITEM_TYPES[key].food?.attribute).map((key) => odkaz(`predmet-${key}`, ITEM_TYPES[key].displayName)).join(', ')}.</p>`)}
    ${oddil('Úrovně', `<div class="posuvne"><table><thead><tr><th>Úroveň</th><th>Zkušeností na postup</th><th>Celkem</th></tr></thead><tbody>${table}</tbody></table></div><p class="tlumene">Dál stojí každá úroveň o ${PLAYER_LEVELS.extraXpPerLevel} zkušeností víc než předchozí.</p>`)}`, 'class="je-siroke"');
}

const hlavni = Object.keys(QUESTS).filter((key) => QUESTS[key].kind === 'main');
const vedlejsi = Object.keys(QUESTS).filter((key) => QUESTS[key].kind !== 'main');
const samy = vedlejsi.filter((key) => !QUESTS[key].giver);
const zadavatele = npcKeys.filter((key) => ukolyOd(CREATURE_TYPES[key].npc.dialogue).length);

const stranky = [
  stranka('uvod', 'Úvod', `
    <div class="titul"><img src="${obrazek('assets/ui/logo.png')}" alt="Project Greenfire"></div>
    <p class="uvod">Průvodce ostrovem, ze kterého zatím žádná loď neodplula. Najdeš tu lidi, které potkáš, práci, kterou pro tebe mají, a všechno, co tě mezitím bude chtít sníst.</p>
    <p class="tlumene">Konce úkolů a tajemství postav jsou schované pod rozbalovacími řádky, takže tu můžeš číst bez obav.</p>
    <section><h2>Kde začít</h2><div class="cesta">${hlavni.map((key) => `<a href="#ukol-${key}"><small>${esc(druhUkolu(QUESTS[key]))}</small><b>${esc(QUESTS[key].title)}</b><p>${esc(QUESTS[key].text)}</p></a>`).join('')}<a href="#mapa" class="je-mapa"><b>Mapa ostrova</b><p>Místa, postavy a kde žijí tvorové.</p></a></div></section>
    <section><h2>${odkaz('postavy', 'Postavy')}</h2><div class="dlazdice-rada">${npcKeys.map(dlazdicePostavy).join('')}</div></section>
    <section><h2>${odkaz('tvorove', 'Tvorové')}</h2><div class="dlazdice-rada">${tvorKeys.map(dlazdiceTvora).join('')}</div></section>
    <section><h2>Místa</h2><div class="cesta"><a href="#mista"><b>Místa</b><p>Srub, přístav, bažina a všechno mezi tím.</p></a><a href="#jeskyne"><b>Jeskyně</b><p>Co je pod ostrovem a kudy se tam dostaneš.</p></a></div></section>
    <section><h2>Co se dá naučit</h2><div class="cesta"><a href="#dovednosti"><b>Dovednosti</b><p>Kdo co učí, kolik to stojí a co přidají úrovně.</p></a><a href="#rybareni"><b>Rybaření</b><p>Jak chytat, co kde bere a jak na Starou Bábu.</p></a></div></section>
    <section><h2>Předměty a recepty</h2><div class="cesta"><a href="#predmety"><b>Předměty</b><p>Co věci umí, kde je vzít a kdo je vykoupí.</p></a><a href="#recepty"><b>Recepty</b><p>Z čeho se co vyrábí a u které dílny.</p></a></div></section>`, 'class="je-siroke"'),
  stranka('postavy', 'Postavy', `<h1>Postavy</h1><p class="uvod">Na ostrově žije pár pirátů, lovkyně, lovci z osady a jedna čarodějnice. Nikdo z nich ti neublíží.</p><div class="dlazdice-rada">${npcKeys.map(dlazdicePostavy).join('')}</div>`, 'class="je-siroke"'),
  stranka('ukoly', 'Úkoly', `<h1>Úkoly</h1><p class="uvod">Hlavní příběh tě vede po stopách kapitána E. B. Vedlejší úkoly dostaneš od lidí, když se s nimi dáš do řeči.</p>
    ${oddil('Hlavní příběh', hlavni.map(kartaUkolu).join(''))}
    ${oddil('Objeví se samy', samy.map(kartaUkolu).join(''))}
    ${zadavatele.map((key) => `<section class="od-postavy"><a class="od-postavy-obraz" href="#postava-${key}"><img src="${portret(key)}" alt=""></a><div><h2>${odkaz(`postava-${key}`, CREATURE_TYPES[key].label)}</h2>${ukolyOd(CREATURE_TYPES[key].npc.dialogue).map(kartaUkolu).join('')}</div></section>`).join('')}`),
  stranka('tvorove', 'Tvorové', `<h1>Tvorové</h1><p class="uvod">Každý má něco, co na něj platí, a něco, co ho jen rozzlobí.</p>
    <div class="dlazdice-rada">${tvorKeys.map(dlazdiceTvora).join('')}</div>
    ${oddil('Srovnání', `<div class="posuvne"><table class="srovnani"><thead><tr><th>Tvor</th><th>Životy</th><th>Poškození</th><th>Zkušenosti</th><th>Slabina</th></tr></thead><tbody>${tvorKeys.map((key) => {
      const type = CREATURE_TYPES[key];
      const tiers = Object.values(type.tiers);
      const span = (read) => {
        const values = tiers.map(read).filter(Number.isFinite);
        const low = Math.min(...values);
        const high = Math.max(...values);
        return low === high ? low : `${low}–${high}`;
      };
      const values = creatureResistances(type, null);
      const weak = DAMAGE_TYPE_KEYS.filter((kind) => values[kind] < 0).map((kind) => DAMAGE_TYPES[kind].short.toLocaleLowerCase('cs')).join(', ');
      return `<tr><th>${odkaz(`tvor-${key}`, type.label)}</th><td>${span((tier) => tier.health)}</td><td>${span((tier) => Math.max(tier.bite ?? 0, type.ranged ? tier.shot ?? type.ranged.damage : 0))}</td><td>${span((tier) => tier.xp)}</td><td>${weak || '—'}</td></tr>`;
    }).join('')}</tbody></table></div>`)}`, 'class="je-siroke"'),
  strankaMapy(),
  stranka('mista', 'Místa', `<h1>Místa</h1><p class="uvod">Kam na ostrově dojdeš, co tam najdeš a kdo tě tam bude čekat.</p><div class="mista">${mista.map(kartaMista).join('')}</div>`, 'class="je-siroke"'),
  stranka('jeskyne', 'Jeskyně', `<h1>Jeskyně</h1><p class="uvod">Některé mají víc vchodů, jiné žádný, který by byl vidět zvenku.</p><div class="mista">${seznamJeskyni.map(kartaJeskyne).join('')}</div>`, 'class="je-siroke"'),
  ...mista.map(strankaMista),
  ...seznamJeskyni.map(strankaJeskyne),
  ...npcKeys.map(strankaPostavy),
  ...Object.keys(QUESTS).map(strankaUkolu),
  ...tvorKeys.map(strankaTvora),
  strankaPredmetu(),
  strankaReceptu(),
  strankaRybareni(),
  strankaDovednostiVse(),
  ...skillKeys.map(strankaDovednosti),
  ...predmetKeys.map(strankaVeci),
];

const skupina = (id, label, items, className = '') => `<div class="skupina ${className}"><a class="skupina-nazev" href="#${id}">${label}</a>${items.map(([href, name]) => `<a href="#${href}">${esc(name)}</a>`).join('')}</div>`;
const datum = new Date().toLocaleString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const html = `<!DOCTYPE html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Greenfire wiki</title><link rel="icon" href="${obrazek('assets/ui/favicon.png')}">
<link href="https://fonts.googleapis.com/css2?family=Marcellus+SC&family=Nunito+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styl.css"></head><body>
<header><a class="znak" href="#uvod">Greenfire wiki</a><button type="button" class="obsah-tlacitko" aria-expanded="false">Obsah</button>
<nav class="obsah"><input type="search" placeholder="Hledat na ostrově" aria-label="Hledat"><p class="nic" hidden>Nic takového tu není.</p>
<div class="skupina"><a class="skupina-nazev" href="#mapa">Mapa ostrova</a></div>
${skupina('mista', 'Místa', mista.map((site) => [`misto-${site.id}`, site.label]), 'je-sbalena')}
${skupina('jeskyne', 'Jeskyně', seznamJeskyni.map((name) => [idJeskyne(name), name]), 'je-sbalena')}
${skupina('postavy', 'Postavy', npcKeys.map((key) => [`postava-${key}`, CREATURE_TYPES[key].label]))}
${skupina('ukoly', 'Úkoly', [...hlavni, ...vedlejsi].map((key) => [`ukol-${key}`, QUESTS[key].title]))}
${skupina('tvorove', 'Tvorové', tvorKeys.map((key) => [`tvor-${key}`, CREATURE_TYPES[key].label]))}
${skupina('dovednosti', 'Dovednosti', skillKeys.map((key) => [`dovednost-${key}`, SKILLS[key].label]), 'je-sbalena')}
<div class="skupina"><a class="skupina-nazev" href="#rybareni">Rybaření</a></div>
<div class="skupina"><a class="skupina-nazev" href="#recepty">Recepty</a></div>
<div class="skupina"><a class="skupina-nazev" href="#predmety">Předměty</a></div>
${DRUHY.map(([id, label]) => skupina(`predmety-${id}`, label, predmetKeys.filter((key) => druhPredmetu(key) === id).map((key) => [`predmet-${key}`, ITEM_TYPES[key].displayName]), 'je-sbalena')).join('\n')}
<label class="vse"><input type="checkbox" id="prozradit-vse"> Rozbalit všechna prozrazení</label>
<p class="datum">Hodnoty ze hry: ${datum}</p></nav></header>
<main>${stranky.join('\n')}</main><script src="ovladani.js"></script></body></html>`;

const obrazky = new Set([...html.matchAll(/src="(\.\.\/[^"]+)"/g)].map((match) => match[1]));
for (const path of obrazky) if (!existsSync(zde(path))) varovani.push(`chybí obrázek ${path}`);
const cile = new Set([...html.matchAll(/<article data-id="([^"]+)"/g)].map((match) => match[1]));
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) if (!cile.has(id)) varovani.push(`odkaz nikam: ${id}`);

writeFileSync(zde('index.html'), html);
console.log(`Wiki hotová: ${cile.size} stránek, ${obrazky.size} obrázků.`);
for (const item of new Set(varovani)) console.log(`Pozor: ${item}`);
