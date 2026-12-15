// Rozhovory s postavami: kdo mluví, čím rozhovor začne (první začátek, jehož podmínka platí) a uzly s větami postavy a odpověďmi hráče.
// Odpověď vede do uzlu `next`, nebo rozhovor ukončí (`end`). `when` (`has` / `not` zapamatovaná věc) skryje začátek či odpověď,
// `when: { quest, stage }` hlídá stav úkolu (new, active, report = čeká na návrat, done), `at` navíc cíl právě běžícího kroku; `give` dá úkol, `report` v uzlu splní krok „vrať se“ a `handOver` (klíč úkolu) při tom hráči vezme věci, které úkol chtěl nasbírat.
// `gives` (předmět → počet) dá hráči věci z ruky postavy, třeba příběhový klíč, který se nemá ukázat předem jako odměna úkolu.
// `set` si po vstupu do uzlu nebo po odpovědi něco zapamatuje. `voice` v uzlu přehraje zvuk postavy (klíč z jejích `sounds`, třeba smích). Klíče uzlů a zapamatovaných věcí jsou v savu.
// `teach: true` v uzlu nabídne dovednosti, které postava učí (kdo co učí, je v katalogu dovedností u `teachers`).
// `trade: true` v odpovědi otevře obchod s postavou (co prodává a vykupuje, je v katalogu obchodníků pod klíčem rozhovoru).
const HERMIT_TOPICS = [
  { text: 'Kdo vlastně jsi?', next: 'who' },
  { text: 'Co je tohle za ostrov?', next: 'island' },
  { text: 'Ten srub je tvůj?', next: 'cabin' },
  { text: 'Dá se odsud nějak dostat?', next: 'leave', when: { has: 'hermit_island' } },
  { text: 'Co víš o tom kapitánovi?', next: 'captain', when: { quest: 'captain_log', stage: 'active', at: 'pirate_harbor' } },
  { text: 'Můžeš mě něco naučit?', next: 'teach' },
  { text: 'Potřebuješ s něčím pomoct?', next: 'wood', when: { quest: 'hermit_firewood', stage: 'new' } },
  { text: 'Ještě k tomu dřevu…', next: 'wood_wait', when: { quest: 'hermit_firewood', stage: 'active' } },
  { text: 'Potřebuješ s něčím pomoct?', next: 'rats', when: { has: 'hermit_warm', quest: 'hermit_rats', stage: 'new' } },
  { text: 'Ještě k těm krysám…', next: 'rats_wait', when: { quest: 'hermit_rats', stage: 'active' } },
];

const HERMIT_BACK = [...HERMIT_TOPICS, { text: 'Měj se.', end: true }];
const HERMIT_GREETING = [
  'Ha! Živá duše. Viděl jsi můj kouř, co? Tak to tě moře nechtělo, kamaráde.',
  'Neboj, nekoušu. Tady na ostrově koušou jiní.',
];
const HERMIT_KEY = [
  'Hledáš, kde složit hlavu? Srub tady vedle patřil kapitánovi. Na, tady máš klíč.',
  'Porozhlédni se tam, jestli chceš. Já na jeho věci nesahám.',
];

const COOK_TOPICS = [{ text: 'Co tu děláte?', next: 'camp' }, { text: 'Ukaž, co máš na prodej.', trade: true }];

export const DIALOGUES = {
  hermit: {
    speaker: 'Starý pirát',
    starts: [
      { when: { not: 'hermit_met', quest: 'castaway', stage: 'report' }, node: 'first_key' },
      { when: { not: 'hermit_met' }, node: 'first' },
      { when: { quest: 'castaway', stage: 'report' }, node: 'key' },
      { when: { quest: 'hermit_firewood', stage: 'report' }, node: 'wood_done' },
      { when: { quest: 'hermit_rats', stage: 'report' }, node: 'rats_done' },
      { node: 'again' },
    ],
    nodes: {
      first_key: {
        text: [...HERMIT_GREETING, ...HERMIT_KEY],
        set: 'hermit_met',
        report: true,
        gives: { cabin_key: 1 },
        choices: [...HERMIT_TOPICS, { text: 'Musím jít.', end: true }],
      },
      first: {
        text: HERMIT_GREETING,
        set: 'hermit_met',
        choices: [...HERMIT_TOPICS, { text: 'Musím jít.', end: true }],
      },
      key: {
        text: HERMIT_KEY,
        report: true,
        gives: { cabin_key: 1 },
        choices: HERMIT_BACK,
      },
      wood: {
        text: [
          'Pomoct? Jo, dřevo. Došlo mi a oheň mi bez něj dlouho nevydrží.',
          'Přines mi trochu suchýho, najdeš ho v houští a na pláži. A jestli si chceš něco vyrobit, kapitán měl ve srubu ponk.',
        ],
        choices: [
          { text: 'Přinesu ti ho.', next: 'more', give: 'hermit_firewood' },
          { text: 'Teď na to nemám čas.', next: 'more' },
        ],
      },
      again: {
        text: ['Zase ty? Sedni si, oheň hřeje pro oba.'],
        choices: HERMIT_BACK,
      },
      more: {
        text: ['Ještě něco? Rum ti nedám, na to zapomeň.'],
        choices: HERMIT_BACK,
      },
      who: {
        text: [
          'Kdo jsem? Ten, kdo tu zbyl. Jméno jsem dávno propil a nikdo se po něm neshání.',
          'Plul jsem pod černou vlajkou, dokud nás moře nevyplivlo tady. Od tý doby hlídám oheň.',
        ],
        choices: [{ text: 'A ostatní z posádky?', next: 'crew' }, { text: 'Rozumím.', next: 'more' }],
      },
      crew: {
        text: [
          'Ostatní…',
          'Některý vzalo moře, některý džungle. A pár jich odešlo hledat cestu domů. Žádnej se nevrátil.',
        ],
        choices: [{ text: 'To je mi líto.', next: 'more' }],
      },
      island: {
        text: [
          'Prokletej kus skály, to je. Moře tě sem pustí, ale ven už ne.',
          'V džungli žijou goblini, v písku něco číhá a v noci… v noci radši seď u ohně.',
        ],
        set: 'hermit_island',
        choices: [{ text: 'Budu si dávat pozor.', next: 'more' }],
      },
      cabin: {
        text: [
          'Srub patřil kapitánovi. Já tam jen spím, když prší, a na jeho věci nesahám.',
          'Ty bys taky neměl… ale stejně sáhneš, že jo? Všichni sáhnou.',
        ],
        choices: [{ text: 'Uvidíme.', next: 'more' }],
      },
      leave: {
        text: [
          'Dostat se pryč? Hehe. Kapitán to zkoušel. Opravoval loď, pálil ohně na útesu…',
          'Najdi jeho zápisky, jestli chceš vědět, jak to dopadlo. Já ti to říkat nebudu.',
        ],
        choices: [{ text: 'Tak je najdu.', next: 'more' }],
      },
      teach: {
        text: [
          'Naučit? Hehe. Dvacet let jsem sekal šavlí a rval se po hospodách od Tortugy po tenhle šutr.',
          'Něco ti ukážu. Ale zadarmo nic, kamaráde. Jen co pochopíš, to tvoje hlava unese.',
        ],
        teach: true,
        choices: [{ text: 'Možná jindy.', next: 'more' }],
      },
      rats: {
        text: [
          'Pomoct? Hehe… no, když už se ptáš.',
          'Kolem srubu se rozlezly hryzokrysy. Rozkousaly mi sušený maso a v noci mi lezou až k ohni.',
          'Moje kolena už na honičky nejsou. Ale ty jsi mladej. Pět jich zaklepni a zbytek snad pochopí.',
        ],
        choices: [
          { text: 'Postarám se o ně.', next: 'rats_yes', give: 'hermit_rats' },
          { text: 'Teď na to nemám čas.', next: 'more' },
        ],
      },
      rats_yes: {
        text: [
          'Tak to jo! Hryžou, ale chytrý nejsou. Hlavně se nenech obklíčit, chodí ve smečkách.',
          'Až budeš hotovej, přijď. Něco dobrýho pro tebe najdu.',
        ],
        choices: [{ text: 'Jdu na to.', end: true }],
      },
      captain: {
        text: [
          'E. B.? Ten vždycky věděl, co dělá. Aspoň to tak vypadalo.',
          'Když Volavce praskl kýl, vzal tesaře Hobbse a šli do přístavu. Kolem rybářskýho kempu a pak dál na severozápad.',
          'Piráti, co tam sedí, už dávno nevěřej, že se odsud dostanou. Zeptej se v hospodě U Rezavé kotvy, kapitán tam určitě nechal stopu. A drž si ruku na měšci.',
        ],
        choices: [{ text: 'Díky, podívám se tam.', next: 'more' }],
      },
      wood_wait: {
        text: [
          'Bez ohně tu v noci dlouho nevydržím. Suchý dřevo najdeš v houští a na pláži.',
          'A jestli si chceš něco vyrobit, zkus kapitánův ponk ve srubu.',
        ],
        choices: HERMIT_BACK,
      },
      wood_done: {
        text: [
          'No konečně! Pořádný suchý dřevo.',
          'Dík, kamaráde. Teď už si oheň pohlídám sám.',
        ],
        set: 'hermit_warm',
        report: true,
        handOver: 'hermit_firewood',
        choices: [{ text: 'Rádo se stalo.', next: 'more' }, { text: 'Měj se.', end: true }],
      },
      rats_wait: {
        text: ['Pořád je slyším, jak šmejdí kolem srubu. Pět, říkal jsem. Pět!'],
        choices: HERMIT_BACK,
      },
      rats_done: {
        text: [
          'Je ticho. Slyšíš to? Žádný škrábání pod podlahou.',
          'Dobrá práce, kamaráde. Tady, vem si kus pečeně. Upekl jsem ji dřív, než ji ty bestie stihly sežrat.',
        ],
        report: true,
        choices: [{ text: 'Díky.', next: 'more' }, { text: 'Měj se.', end: true }],
      },
    },
  },
  cook: {
    speaker: 'Pirát Bručoun',
    starts: [
      { when: { not: 'cook_met' }, node: 'first' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Hrmph. Další hladovej krk. Ryby nejsou na rozdávání, jestli ti jde o tohle.',
          'Sedni si, když už jsi tady. Ale nešahej mi na rožeň.',
        ],
        set: 'cook_met',
        choices: [...COOK_TOPICS, { text: 'Nechám tě vařit.', end: true }],
      },
      again: {
        text: ['Zase ty. Ryby ještě nejsou hotový.'],
        choices: [...COOK_TOPICS, { text: 'Měj se.', end: true }],
      },
      camp: {
        voice: 'laugh',
        text: [
          'Chytáme ryby a pečeme ryby. Do přístavu je to kousek, ale tam se člověk nevyspí.',
          'A ten mladej tamhle ti ukecá uši, jestli ho necháš. Já tě varoval.',
          'Jestli chceš rybu, plať. Zadarmo jen rady.',
        ],
        choices: [{ text: 'Ukaž, co máš na prodej.', trade: true }, { text: 'Měj se.', end: true }],
      },
    },
  },
  deckhand: {
    speaker: 'Pirát Ukecanec',
    starts: [
      { when: { not: 'deckhand_met' }, node: 'first' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Oh, nazdar! Konečně nová tvář! Ten bručoun tamhle za celý den řekne tak tři slova.',
          'Vidíš tu vodu? Žije v ní ryba velká jako člun. Fakt! Jednou ji chytím.',
        ],
        set: 'deckhand_met',
        choices: [{ text: 'Velká jako člun?', next: 'fish' }, { text: 'Hodně štěstí.', end: true }],
      },
      again: {
        text: ['Nazdar! Ještě pořád nic. Ale dneska to cítím, dneska zabere!'],
        choices: [{ text: 'Ta velká ryba?', next: 'fish' }, { text: 'Měj se.', end: true }],
      },
      fish: {
        voice: 'laugh',
        text: [
          'No, možná jako půl člunu. Ale utrhla mi tři háčky, to je pravda!',
          'Kdybys našel lepší vlasec nebo pořádnou návnadu, víš, kde mě hledat.',
        ],
        choices: [{ text: 'Budu mít oči otevřené.', end: true }],
      },
    },
  },
};

export function getDialogue(key) {
  return DIALOGUES[key] || null;
}
