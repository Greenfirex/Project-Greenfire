// Rozhovory s postavami: kdo mluví, čím rozhovor začne (první začátek, jehož podmínka platí) a uzly s větami postavy a odpověďmi hráče.
// Odpověď vede do uzlu `next`, nebo rozhovor ukončí (`end`). `when` (`has` / `not` zapamatovaná věc) skryje začátek či odpověď,
// `when: { quest, stage }` hlídá stav úkolu (new, active, report = čeká na návrat, done), `at` navíc cíl právě běžícího kroku, `slain` (true / false) hlídá, jestli je už dost úkolových tvorů toho úkolu mrtvých, `carries` (klíč úkolu) platí, když hráč nese všechno, co úkol chce nasbírat, `owns` / `wears` (předmět), když ho má v batohu nebo na sobě / jen na sobě, `lacks` (předmět), když ho nemá; `give` dá úkol, `report` v uzlu splní krok „vrať se“ (klíč úkolu splní jen ten jeden, `true` všechny, které vedou k postavě) a `handOver` (klíč úkolu) při tom hráči vezme věci, které úkol chtěl nasbírat.
// `gives` (předmět → počet) dá hráči věci z ruky postavy, třeba příběhový klíč, který se nemá ukázat předem jako odměna úkolu; `takes` (seznam předmětů) hráči věci vezme, i z těla, `recipes` ho naučí recepty; `xp` dá zkušenosti navíc k odměně úkolu (třeba za pomoc).
// `banter` (klíč z BANTERS) spustí po konci rozhovoru výměnu vět v bublinách mezi postavami, které hráč poslouchá.
// Odstavec v závorce není řeč, ale co se děje (gesto, ticho); okno ho odliší a do záznamu řeči nejde.
// `set` si po vstupu do uzlu nebo po odpovědi něco zapamatuje. `voice` v uzlu přehraje zvuk postavy (klíč z jejích `sounds`, třeba smích). Klíče uzlů a zapamatovaných věcí jsou v savu.
// `teach: true` v uzlu nabídne dovednosti, které postava učí (kdo co učí, je v katalogu dovedností u `teachers`); `teachBroke` řekne místo `text`, když hráč vybere tu, na kterou nemá.
// `stranger: { name, until }` ukáže místo jména postavy `name`, dokud si hráč nezapamatuje `until` (postava se ještě nepředstavila).
// `questions: true` má uzel se seznamem otázek na povídání (aby nezaplnily hlavní nabídku), `back` je návrat z něj a `bye` rozloučení, po kterém postava ještě něco řekne.
// `trade: true` v odpovědi otevře obchod s postavou (co prodává a vykupuje, je v katalogu obchodníků pod klíčem rozhovoru).
const ASK = { text: 'Můžu se tě na něco zeptat?', next: 'ask' };
const ASK_BACK = { text: 'Zpátky', next: 'more', back: true };

const HERMIT_QUESTIONS = [
  { text: 'Kdo vlastně jsi?', next: 'who', when: { not: 'captain_known' } },
  { text: 'Takže ty jsi byl kapitán Volavky.', next: 'who_captain', when: { has: 'captain_known' } },
  { text: 'Co je tohle za ostrov?', next: 'island' },
  { text: 'Ten srub je tvůj?', next: 'cabin', when: { not: 'captain_known' } },
  { text: 'Dá se odsud nějak dostat?', next: 'leave', when: { has: ['hermit_island', 'volavka_known'], not: 'volavka_told' } },
  ASK_BACK,
];
const HERMIT_TOPICS = [
  ASK,
  { text: 'Co mám vzít tomu hostinskému?', next: 'errand', when: { quest: 'way_home', stage: 'active', at: 'cabin_key' } },
  { text: 'Co mám vzít tomu hostinskému?', next: 'errand', when: { quest: 'way_home', stage: 'active', at: 'tobacco' } },
  { text: 'Volavka je sedm let vrak. Poslal jsi mě za lodí, která neexistuje!', next: 'wreck', when: { has: 'volavka_told', not: ['wreck_blamed', 'captain_known'] } },
  { text: 'Ty jsi na Volavce sloužil?', next: 'served', when: { has: 'wreck_blamed', not: 'captain_known' } },
  { text: 'Našel jsem kapitánův deník. Šel na maják.', next: 'log', when: { has: 'ship_log_read', not: 'captain_known' } },
  { text: 'Můžeš mě něco naučit?', next: 'teach' },
  { text: 'Ten oheň ti nějak skomírá.', next: 'wood', when: { quest: 'hermit_firewood', stage: 'new' } },
  { text: 'Ještě k tomu dřevu…', next: 'wood_wait', when: { quest: 'hermit_firewood', stage: 'active' } },
  { text: 'Vypadáš, že jsi moc nespal.', next: 'rats', when: { has: 'hermit_warm', quest: 'hermit_rats', stage: 'new' } },
  { text: 'Ještě k těm krysám…', next: 'rats_wait', when: { quest: 'hermit_rats', stage: 'active' } },
];

const HERMIT_BACK = [...HERMIT_TOPICS, { text: 'Měj se.', end: true }];
const HERMIT_HOME = [
  { text: 'Víš, kde to jsme? Musím se odsud dostat. Je tu nějaký přístav?', next: 'where', when: { not: 'innkeeper_met' } },
  { text: 'Víš, kde to jsme? Musím se odsud dostat.', next: 'where_known', when: { has: 'innkeeper_met' } },
  { text: 'Musím jít.', end: true },
];
const HERMIT_SCARF = ['(Sáhne si na červený šátek na krku.)', '…Na mě taky doma čekali. Ten šátek je od ženy.'];
const HERMIT_VOWS = [
  { text: 'Vrátím ho. I za tebe.', next: 'vow_both' },
  { text: 'Dělám to kvůli nim. Ne kvůli tobě.', next: 'vow_family' },
  { text: 'Tví lidé jsou mrtví kvůli tobě.', next: 'vow_blame' },
];
const HERMIT_DIG = [{ text: 'Vyhrabu ho.', end: true }];

const INNKEEPER_QUESTIONS = [
  { text: 'Chci se dostat na pevninu.', next: 'mainland' },
  { text: 'Co je to tu za hospodu?', next: 'tavern' },
  { text: 'Proč u můstku stojí Skála?', next: 'toll' },
  ASK_BACK,
];
const INNKEEPER_TOPICS = [
  ASK,
  { text: 'Hledám Volavku. Prý shání posádku.', next: 'refuse', when: { has: 'volavka_known', not: 'innkeeper_tobacco', lacks: 'tobacco' } },
  { text: 'Něco ti nesu. Tabák z pevniny.', next: 'tobacco', when: { not: 'innkeeper_tobacco', owns: 'tobacco' } },
  { text: 'Hledám Volavku. Prý shání posádku.', next: 'volavka', when: { has: 'innkeeper_tobacco', not: 'volavka_told' } },
  { text: 'Posádka viděla na majáku zelené světlo.', next: 'light', when: { has: 'ship_log_read' } },
  { text: 'Měj se.', end: true },
];

const COOK_TOPICS = [
  { text: 'Co tu děláte?', next: 'camp' },
  { text: 'Co to vaříš? Voní to… zajímavě.', next: 'stew', when: { quest: 'cook_stew', stage: 'new' } },
  { text: 'Ještě k tomu guláši…', next: 'stew_wait', when: { quest: 'cook_stew', stage: 'active' } },
  { text: 'Ukaž, co máš na prodej.', trade: true },
];

const DECKHAND_TOPICS = [
  { text: 'Vypadáš, že ti něco chybí.', next: 'furs', when: { quest: 'deckhand_furs', stage: 'new' } },
  { text: 'Ještě k těm kůžím…', next: 'furs_wait', when: { quest: 'deckhand_furs', stage: 'active' } },
  { text: 'Naučíš mě rybařit?', next: 'rod', when: { quest: 'deckhand_rod', stage: 'new' } },
  { text: 'Jak se to s tím prutem dělá?', next: 'rod_wait', when: { quest: 'deckhand_rod', stage: 'active' } },
  { text: 'Pojďme chytit tu obří rybu.', next: 'giant', when: { has: 'deckhand_angler', quest: 'deckhand_giant', stage: 'new' } },
  { text: 'Ještě k té obří rybě…', next: 'giant_wait', when: { quest: 'deckhand_giant', stage: 'active' } },
];

const LOUNGER_QUESTIONS = [
  { text: 'Jakou hlídku?', next: 'watch' },
  { text: 'Proč nebydlíš v přístavu?', next: 'harbor' },
  { text: 'Už jsi nějakou loď viděl?', next: 'ships' },
  ASK_BACK,
];
const LOUNGER_TOPICS = [
  ASK,
  { text: 'Nevíš, jak přes Skálu?', next: 'guard_tip', when: { has: ['lounger_trust', 'guard_met'], not: ['guard_secret', 'guard_paid'] } },
  { text: 'Skála ze mě vytáhl dvě stě.', next: 'guard_tip_late', when: { has: ['lounger_trust', 'guard_paid'], not: 'guard_secret' } },
  { text: 'Nemáš nějak sucho v krku?', next: 'rum', when: { quest: 'lounger_rum', stage: 'new' } },
  { text: 'Ještě k tomu rumu…', next: 'rum_wait', when: { quest: 'lounger_rum', stage: 'active' } },
  { text: 'Ještě k tomu rumu…', next: 'rum_wait', when: { quest: 'lounger_rum', stage: 'report', at: 'cook' } },
  { text: 'Nesu ti ty tři láhve rumu.', next: 'rum_done', when: { quest: 'lounger_rum', stage: 'report', at: 'lounger' } },
];
const LOUNGER_BACK = [...LOUNGER_TOPICS, { text: 'Nechám tě hlídat.', next: 'bye', bye: true }];

const SALVAGER_QUESTIONS = [
  { text: 'Co tu děláte?', next: 'camp' },
  { text: 'Čí je ten vrak?', next: 'wreck' },
  { text: 'Proč nejste v přístavu?', next: 'harbor' },
  ASK_BACK,
];
const SALVAGER_TOPICS = [
  ASK,
  { text: 'Proč pořád koukáš na tu pláž?', next: 'devils', when: { quest: 'wreck_devils', stage: 'new' } },
  { text: 'Ještě k tomu kladivu…', next: 'devils_wait', when: { quest: 'wreck_devils', stage: 'active' } },
  { text: 'Nesu ti něco. Radši se neptej, kde to bylo.', next: 'devils_done', when: { quest: 'wreck_devils', stage: 'report' } },
  { text: 'Víš, kdo vám doopravdy snědl zásoby?', next: 'told', when: { has: 'lookout_confessed', not: 'lookout_told' } },
  { text: 'Je něco, čeho se nebojíš?', next: 'locks', when: { quest: 'wreck_devils', stage: 'done', not: 'salvager_locks' } },
  { text: 'Naučíš mě páčit zámky?', next: 'teach', when: { has: 'salvager_locks' } },
  { text: 'Máš ještě paklíče?', trade: true, when: { has: 'salvager_locks' } },
  { text: 'Měj se.', end: true },
];

const LOOKOUT_TOPICS = [
  { text: 'Proč ti říkají Drobek?', next: 'nickname' },
  { text: 'To kručelo tobě v břiše?', next: 'meals', when: { quest: 'lookout_meals', stage: 'new' } },
  { text: 'Ještě k tomu jídlu…', next: 'meals_wait', when: { quest: 'lookout_meals', stage: 'active' } },
  { text: 'Nesu ti něco teplého.', next: 'meals_done', when: { quest: 'lookout_meals', stage: 'report' } },
  { text: 'Jak se běsům ubránit?', next: 'advice', when: { quest: 'wreck_devils', stage: 'active' } },
  { text: 'Byl jsi ve vraku?', next: 'wreck' },
  { text: 'Měj se.', end: true },
];

export const BANTERS = {
  meal_quarrel: [
    ['salvager', 'Drobku! Ten uzenej bok!'],
    ['lookout', 'Jakej bok? …Jo, TEN bok. To běsi!'],
    ['salvager', 'A běsi si k němu otevřeli hořčici?'],
    ['lookout', 'Byli to… vychovaný běsi.'],
    ['salvager', 'Dneska spíš za dveřma!'],
    ['lookout', 'Třísko, my tu žádný dveře nemáme.'],
  ],
};

const SENTRY_TOPICS = [
  { text: 'Proč tam nesmím?', next: 'why' },
  { text: 'Znám Kaima.', next: 'kaimo', when: { has: 'kaimo_name' } },
  { text: 'Dobře, už jdu.', end: true },
];
const GUARD_PAY = { text: 'Tady máš dvě stě.', next: 'paid', when: { quest: 'harbor_toll', stage: 'report', carries: 'harbor_toll' } };
const HUNTER_QUESTIONS = [
  { text: 'Žiješ tu sama?', next: 'alone' },
  { text: 'Co si myslíš o pirátech?', next: 'pirates' },
  { text: 'Kde se tu dobře loví?', next: 'grounds' },
  { text: 'Je tu v okolí něco zajímavého?', next: 'around' },
  ASK_BACK,
];
const HUNTER_TOPICS = [
  ASK,
  { text: 'Vezmeš mě na lov?', next: 'target', when: { quest: 'hunter_target', stage: 'new' } },
  { text: 'Ještě k těm terčům…', next: 'target_wait', when: { quest: 'hunter_target', stage: 'active' } },
  { text: 'Pět zásahů. Z dálky.', next: 'target_done', when: { quest: 'hunter_target', stage: 'report' } },
  { text: 'Co teď? Terče už mám za sebou.', next: 'boar', when: { quest: 'hunter_boar', stage: 'new', has: 'hunter_trusts' } },
  { text: 'Kde mám toho kance hledat?', next: 'boar_wait', when: { quest: 'hunter_boar', stage: 'active' } },
  { text: 'Párač už ti postel nepřeryje.', next: 'boar_done', when: { quest: 'hunter_boar', stage: 'report' } },
  { text: 'Nechybí ti něco?', next: 'quiver', when: { quest: 'hunter_quiver', stage: 'new' } },
  { text: 'Kde přesně ten toulec je?', next: 'quiver_wait', when: { quest: 'hunter_quiver', stage: 'active' } },
  { text: 'Mám tvůj toulec.', next: 'quiver_done', when: { quest: 'hunter_quiver', stage: 'report' } },
  { text: 'Naučíš mě střílet z luku?', next: 'teach' },
  { text: 'Ukaž, co máš.', trade: true },
  { text: 'Půjdu.', end: true },
];
const GUARD_TEACH = { text: 'Naučíš mě bojovat?', next: 'teach', when: { has: 'guard_paid' } };
const GUARD_TOPICS = [
  GUARD_PAY,
  { text: 'Něco pro tebe mám. Amulet z mušlí.', next: 'amulet', when: { has: 'guard_secret', quest: 'harbor_toll', stage: 'report', owns: 'shell_amulet' } },
  { text: 'Něco pro tebe mám. Amulet z mušlí.', next: 'amulet_gift', when: { has: 'guard_secret', quest: 'harbor_toll', stage: 'done', owns: 'shell_amulet', not: 'guard_amulet' } },
  GUARD_TEACH,
];

const KAIMO_QUESTIONS = [
  { text: 'Kdo jsi?', next: 'who' },
  { text: 'Co je tohle za místo?', next: 'ruins' },
  { text: 'Co si myslíš o pirátech?', next: 'pirates', when: { has: 'kaimo_way' } },
  { text: 'Co si myslíš o pirátech?', next: 'pirates', when: { has: 'hermit_met', not: 'kaimo_way' } },
  ASK_BACK,
];
const KAIMO_TOPICS = [
  ASK,
  { text: 'Znáš toho starého piráta u ohně?', next: 'old_man', when: { has: 'ship_log_read', not: 'captain_known' } },
  { text: 'Kam mám jít?', next: 'way', when: { quest: 'castaway', stage: 'active' } },
  { text: 'Ještě platí ten lov?', next: 'hunt_again', when: { has: 'kaimo_hunt_asked', quest: 'kaimo_hunt', stage: 'new' } },
  { text: 'Ještě k tomu lovu…', next: 'hunt_wait', when: { quest: 'kaimo_hunt', stage: 'active' } },
  { text: 'Naučíš mě bojovat?', next: 'teach', when: { quest: 'kaimo_hunt', stage: 'done' } },
];

const KAIMO_BYE = (text) => [
  { text, next: 'hunt', bye: true, when: { not: 'kaimo_hunt_asked' } },
  { text, end: true, when: { has: 'kaimo_hunt_asked' } },
];
const KAIMO_BACK = [...KAIMO_TOPICS, ...KAIMO_BYE('Sbohem.')];
const KAIMO_HUNT_CHOICES = [
  { text: 'Půjdu s tebou.', next: 'hunt_yes', give: 'kaimo_hunt' },
  { text: 'Teď ne.', next: 'hunt_no' },
];

const MORGANA_QUESTIONS = [
  { text: 'Kdo jsi?', next: 'who' },
  { text: 'Co to vaříš?', next: 'brew' },
  { text: 'Ten dům je kus lodi?', next: 'house' },
  { text: 'Proč se odsud nedá odplout?', next: 'island' },
  ASK_BACK,
];
const MORGANA_TOPICS = [
  ASK,
  { text: 'Ten kotel je nějak prázdný.', next: 'brew_ask', when: { quest: 'morgana_brew', stage: 'new' } },
  { text: 'Ještě k těm přísadám…', next: 'brew_wait', when: { quest: 'morgana_brew', stage: 'active' } },
  { text: 'Co je to venku za rámus?', next: 'toads', when: { has: 'morgana_brewed', quest: 'morgana_toads', stage: 'new' } },
  { text: 'Ještě k těm Kvakounům…', next: 'toads_wait', when: { quest: 'morgana_toads', stage: 'active' } },
  { text: 'Ukaž, co máš na prodej.', trade: true },
  { text: 'Už půjdu.', end: true },
];

export const DIALOGUES = {
  morgana: {
    speaker: 'Morgana',
    stranger: { name: 'Stará žena', until: 'morgana_name' },
    starts: [
      { when: { not: 'morgana_met' }, node: 'first' },
      { when: { quest: 'morgana_brew', stage: 'report' }, node: 'brew_done' },
      { when: { quest: 'morgana_toads', stage: 'report' }, node: 'toads_done' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'No konečně. Kotel tě hlásil už ráno. Prý přijde někdo mokrej a ztracenej.',
          'Pojď dál, nekoušu. Jen mi nesahej na tu lebku. Nemá ráda cizí.',
        ],
        set: 'morgana_met',
        choices: MORGANA_TOPICS,
      },
      again: {
        text: ['Zase ty. Kotel tě tentokrát ani nestihl ohlásit.'],
        choices: MORGANA_TOPICS,
      },
      more: {
        text: ['Tak co ještě?'],
        choices: MORGANA_TOPICS,
      },
      ask: {
        text: ['Ptej se. Na co nechci odpovědět, to přeslechnu.'],
        questions: true,
        choices: MORGANA_QUESTIONS,
      },
      who: {
        text: [
          'Morgana. Kdysi jsem se plavila s piráty. Léčila jsem jim horečky a před každou plavbou házela kosti.',
          'Jenže pak se jim přestalo líbit, co ty kosti říkají. Tak bydlím tady. Skála mi do toho nemluví.',
        ],
        set: 'morgana_name',
        choices: MORGANA_QUESTIONS,
      },
      brew: {
        text: [
          'Trochu bylin, trochu svítících hub a pak něco, co radši nechtěj vědět.',
          'Na klouby. A na sny. Ale neochutnávej, tobě by se zdály ty moje.',
        ],
        choices: MORGANA_QUESTIONS,
      },
      house: {
        text: [
          'Kus zádi. Moře ji rozlámalo a vyplivlo pod skálu, zbytek jsem přibila sama. Proto to nikde nelícuje.',
          'Ale neteče sem. Skoro.',
        ],
        choices: MORGANA_QUESTIONS,
      },
      brew_ask: {
        text: [
          'Všiml sis. Hladoví, chudák. A já už mám na skály špatný kolena.',
          'Přines mi čtyři byliny, pět svítících hub a jeden želví krunýř. Celej, prasklej kazí chuť.',
          'A neptej se, na co to bude. Kotel nemá rád zvědavý.',
        ],
        choices: [
          { text: 'Seženu ti to.', next: 'brew_yes', give: 'morgana_brew' },
          { text: 'Teď ne.', next: 'more' },
        ],
      },
      brew_yes: {
        text: ['Hodnej. Houby hledej ve tmě, tam se samy přihlásí. A na želvu pozor, ta se svýho krunýře nevzdá ráda.'],
        choices: [{ text: 'Uvidíme se.', end: true }],
      },
      brew_wait: {
        text: ['Čtyři byliny, pět svítících hub a krunýř. Kotel zatím bublá naprázdno a mračí se na mě.'],
        choices: MORGANA_TOPICS,
      },
      brew_done: {
        text: [
          'Ukaž. Byliny, houby, krunýř… no vida, a ani prasklinka.',
          'Slyšíš? Zabublal. To znamená, že tě má rád. Nebo že má hlad. U kotle se to těžko pozná.',
          'Na, tohle si vem. Až ho přečteš, uvidíš i to, co se před tebou schovává. A říkej mi Morgana.',
          'A ty lahvičky na polici už ti prodám. Modrá je do nohou, zelená na jed. Nepleť si to.',
        ],
        report: true,
        handOver: 'morgana_brew',
        set: ['morgana_brewed', 'morgana_name'],
        choices: [{ text: 'Díky, Morgano.', next: 'more' }],
      },
      toads: {
        text: [
          'Slyšíš je taky? Kvakouni. Dřív seděli u vody a dali pokoj. Teď lezou čím dál blíž.',
          'Plivou jed a v noci kvákají, že neslyším vlastní kotel. Zabij jich pár. Tři stačí, ostatní to pochopí.',
        ],
        choices: [
          { text: 'Zařídím ti klid.', next: 'toads_yes', give: 'morgana_toads', when: { quest: 'morgana_toads', stage: 'new', slain: false } },
          { text: 'Ty Kvakouny? Ty už jsem povraždil.', next: 'toads_done', give: 'morgana_toads', when: { quest: 'morgana_toads', stage: 'new', slain: true } },
          { text: 'Teď ne.', next: 'more' },
        ],
      },
      toads_yes: {
        text: ['Hledej je na severu. A nestůj na místě, když nafouknou tváře. To, co letí potom, z košile nevypereš.'],
        choices: [{ text: 'Budu si dávat pozor.', end: true }],
      },
      toads_wait: {
        text: ['Pořád je slyším. A ten největší kváká falešně.'],
        choices: MORGANA_TOPICS,
      },
      toads_done: {
        text: [
          'Ticho. Konečně. Skoro mi to bude chybět.',
          'Zasloužíš si podívat se i na tu fialovou. Po jednom loku budeš silnej jak vůl. Po dvou i stejně chytrej.',
          'Ale řeknu ti jednu věc. Oni sem nelezli za mnou. Oni před něčím utíkali.',
          'Házela jsem na to kosti. Třikrát a třikrát stejně: prázdný místo, kde má něco ležet. Ostrov to hledá a nedá pokoj, dokud to nenajde.',
        ],
        report: true,
        choices: [{ text: 'Co tam má ležet?', next: 'toads_omen' }, { text: 'Díky, Morgano.', next: 'more' }],
      },
      toads_omen: {
        text: [
          'Kdybych to věděla, spím líp. Něco starýho. Starší než piráti.',
          'Až to budeš vědět dřív než já, přijď mi to říct. A do tý doby nic cizího ze země nezvedej.',
        ],
        choices: MORGANA_TOPICS,
      },
      island: {
        text: [
          'Odplout můžeš. Jen tě moře zase vrátí. Zkoušeli to lepší, než jsi ty.',
          'Kosti mi na to říkají pořád to samý. Ostrov na něco čeká. Na co, to si nechám pro sebe, dokud to nebudu vědět jistě.',
        ],
        choices: MORGANA_QUESTIONS,
      },
    },
  },
  kaimo: {
    speaker: 'Kaimo',
    stranger: { name: 'Domorodec', until: 'kaimo_name' },
    starts: [
      { when: { not: 'kaimo_met' }, node: 'first' },
      { when: { quest: 'kaimo_hunt', stage: 'report', has: 'kaimo_hunt_helped' }, node: 'hunt_done' },
      { when: { quest: 'kaimo_hunt', stage: 'report', has: 'kaimo_hunt_empty' }, node: 'hunt_empty' },
      { when: { quest: 'kaimo_hunt', stage: 'report' }, node: 'hunt_watched' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Stůj. Ruce vidět.',
          'Hm. Ty ne pirát. Ty mokrý, ty prázdný ruce. Moře tě plivnout, jo?',
          'Tady můj oheň. Sedni, když chceš. Nekrást, nebude zle.',
        ],
        set: 'kaimo_met',
        choices: [...KAIMO_TOPICS, ...KAIMO_BYE('Už půjdu.')],
      },
      again: {
        text: ['Ty zase. Oheň hoří, sedni.'],
        choices: KAIMO_BACK,
      },
      more: {
        text: ['Ještě co?'],
        choices: KAIMO_BACK,
      },
      ask: {
        text: ['Ptej se. Kaimo odpovědět, když vědět.'],
        questions: true,
        choices: KAIMO_QUESTIONS,
      },
      who: {
        text: [
          'Já Kaimo. Lovec. Z osady na kůlech, v bažině.',
          'Starší vyprávět o předcích, ale každý jinak. Kaimo chtít vědět, jak bylo doopravdy. Tak vzít oštěp a jít sám hledat.',
        ],
        set: 'kaimo_name',
        choices: [{ text: 'A něco jsi našel?', next: 'who_found' }, { text: 'Rozumím.', next: 'ask' }],
      },
      who_found: {
        text: [
          'Tyhle kameny. Znaky na nich, slunce a voda. Stejné jako na velký chrám v bažině.',
          'Kaimo číst pomalu. Kameny mluvit ještě pomaleji. Ale mluvit.',
        ],
        choices: KAIMO_QUESTIONS,
      },
      ruins: {
        text: [
          'Kameny staré. Staví předkové, dávno. Ještě než první loď.',
          'Tady oni modlit se ke slunci. Teď tady jen já a kapradí.',
        ],
        choices: [{ text: 'A co se s nimi stalo?', next: 'ruins_fate' }, { text: 'Zajímavé.', next: 'ask' }],
      },
      ruins_fate: {
        text: [
          'Odejít do bažiny, k velký chrám. Proč, to nikdo neví. To já hledat.',
          'Ostrov pamatuje. Jen musíš umět poslouchat.',
        ],
        choices: KAIMO_QUESTIONS,
      },
      way: {
        text: [
          'Na sever, kde kouř. Kaimo nahoru nechodit, to pirátské místo. Ale kde kouř, tam oheň. Kde oheň, tam člověk.',
          'Na západ nechoď. Zelení malí lidé, goblini. Ty bez zbraň, oni tě sníst.',
        ],
        set: 'kaimo_way',
        voice: 'laugh',
        choices: KAIMO_BACK,
      },
      old_man: {
        text: ['Jaký starý?'],
        choices: [{ text: 'Tam nahoře, u srubu. Jak je ten kouř.', next: 'old_man_smoke' }],
      },
      old_man_smoke: {
        text: ['Kouř Kaimo vidět, každý den. Starého nikdy.'],
        choices: KAIMO_BACK,
      },
      pirates: {
        text: [
          'Piráti… pfff. Přijít s lodí, brát, co se jim líbí. Smrdět rumem, řvát, plivat do posvátné vody.',
          'Ty se jim vyhni. V přístavu, u moře. Usmívat se, a ruka u nože.',
        ],
        choices: KAIMO_QUESTIONS,
      },
      hunt: {
        text: [
          'Počkej, než půjdeš. Já Kaimo. Ty chceš jít se mnou na lov?',
          'Koa\'tiki, velký ptáci, hnízdo nahoře na skále, tam. Kaimo zvládne sám, ale vzadu oči nemá. Ty krýt Kaimovi záda, Kaimo rád.',
          'Jen neběžet tam jako divoké prase. Koa\'tiki zobák jako sekera, kdo vběhnout mezi ně bez hlavy, ten domů nedojít. Kaimo jde první, ty se dívat, kde pták, pak bodnout.',
        ],
        set: ['kaimo_hunt_asked', 'kaimo_name'],
        choices: KAIMO_HUNT_CHOICES,
      },
      hunt_again: {
        text: ['Platí. Koa\'tiki pořád na skále. Kaimo jde první, ty kryješ záda. A hlava studená, ne horká.'],
        choices: KAIMO_HUNT_CHOICES,
      },
      hunt_yes: {
        text: ['Dobře. Pojď za mnou. U hnízda budeš potichu, ať je nevyplašíme.'],
        choices: [{ text: 'Jdu za tebou.', end: true }],
      },
      hunt_no: {
        text: ['Jak chceš. Kdyby sis to rozmyslel, Kaimo tady u ohně.'],
        choices: [{ text: 'Sbohem.', end: true }],
      },
      hunt_wait: {
        text: ['Koa\'tiki nečekat věčně. Kaimo taky ne. Nahoru, k hnízdům.'],
        choices: KAIMO_BACK,
      },
      hunt_done: {
        text: [
          'Dobrý lov. Ty krýt záda, ty neběžet jako blázen, ty neutéct. To málo cizinců umí. Kaimo rád, že jít s tebou.',
          'Maso z ptáků vezmi, co uneseš, ty si ho zasloužit. A jestli chceš, Kaimo ukáže, jak se drží oštěp. Pořádně, ne jako pirát.',
        ],
        report: true,
        xp: 35,
        voice: 'laugh',
        choices: [{ text: 'Ukaž mi to.', next: 'teach' }, { text: 'Díky, Kaimo.', next: 'more' }],
      },
      hunt_empty: {
        text: [
          'Koa\'tiki dnes nebýt. Lov prázdný, ale ty přijít, ty stát se mnou. To dobré.',
          'Jindy budou zpátky a my taky. A jestli chceš, Kaimo ukáže, jak se drží oštěp.',
        ],
        report: true,
        xp: 25,
        choices: [{ text: 'Ukaž mi to.', next: 'teach' }, { text: 'Díky, Kaimo.', next: 'more' }],
      },
      hunt_watched: {
        text: [
          'Hm. Kaimo bojovat, ty dívat. Zbraň v ruce, ale ruka spát.',
          'Příště ty bojovat taky, ne jen stát. Kaimo může ukázat, jak se drží oštěp. Ty to potřebovat.',
        ],
        report: true,
        choices: [{ text: 'Ukaž mi to.', next: 'teach' }, { text: 'Díky, Kaimo.', next: 'more' }],
      },
      teach: {
        text: [
          'Ruka pevná, ale ne tvrdá. Zbraň je pokračování ruky, ne kámen v ruce.',
          'Kaimo ukáže. Ty dáš něco za to, tak je to správně.',
        ],
        teachBroke: [
          'Hm. Ty ještě ne připravený. Ruka neví, hlava neví.',
          'Jdi, bojuj, uč se. Až budeš zkušenější, přijď. Kaimo tady u ohně.',
        ],
        teach: true,
        choices: [{ text: 'Možná jindy.', next: 'more' }],
      },
    },
  },

  hermit: {
    speaker: 'Kapitán Blackwood',
    stranger: { name: 'Starý pirát', until: 'captain_known' },
    starts: [
      { when: { not: 'hermit_met' }, node: 'first' },
      { when: { not: 'volavka_known' }, node: 'waiting' },
      { when: { quest: 'way_home', stage: 'report', at: 'hermit', has: 'stone_dug' }, node: 'green' },
      { when: { quest: 'way_home', stage: 'report', at: 'hermit' }, node: 'drawing' },
      { when: { quest: 'way_home', stage: 'active', at: 'sea_stone' }, node: 'dig' },
      { when: { quest: 'hermit_firewood', stage: 'report' }, node: 'wood_done' },
      { when: { quest: 'hermit_rats', stage: 'report' }, node: 'rats_done' },
      { when: { quest: 'way_home', stage: 'done', wears: 'captain_ring', not: 'ring_seen' }, node: 'ring' },
      { when: { quest: 'way_home', stage: 'done' }, node: 'after' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Ha! Živá duše. Viděl jsi můj kouř, co? Tak to tě moře nechtělo, kamaráde.',
          'Neboj, nekoušu. Tady na ostrově koušou jiní.',
        ],
        set: 'hermit_met',
        choices: HERMIT_HOME,
      },
      waiting: {
        text: ['Tak přece ses vrátil. Sedni si k ohni a povídej, co tě trápí.'],
        choices: HERMIT_HOME,
      },
      where: {
        text: [
          'Na ostrově, odkud se jen tak neodplouvá.',
          'Přístav tu je, na severozápadě. Kam tak spěcháš?',
        ],
        choices: [{ text: 'Musím domů. Čeká tam na mě rodina.', next: 'home' }],
      },
      where_known: {
        text: ['Na ostrově, odkud se jen tak neodplouvá. Kam tak spěcháš?'],
        choices: [{ text: 'Musím domů. Čeká tam na mě rodina.', next: 'home_known' }],
      },
      home: {
        text: [
          ...HERMIT_SCARF,
          'Ale máš štěstí. V přístavu kotví Volavka. Shánějí posledního chlapa do posádky a pak plujou na pevninu.',
        ],
        choices: [{ text: 'Kdy?', next: 'volavka' }],
      },
      volavka: {
        text: [
          'Brzo. Bejt tebou, moc bych se u ohně nerozseděl.',
          'Ptej se hostinskýho. Ale zadarmo ti neřekne ani dobrej den.',
          'Nahoře ve srubu je v truhle tabák. Pravej, z pevniny. Vem mu ho. Klíč leží támhle na kameni.',
        ],
        set: 'volavka_known',
        report: 'castaway',
        choices: [{ text: 'A ty ho nechceš?', next: 'smell' }, { text: 'Jdu na to.', end: true }],
      },
      home_known: {
        text: HERMIT_SCARF,
        choices: [{ text: 'V přístavu už jsem byl. Prý odsud nikdo nepluje.', next: 'stranger' }],
      },
      stranger: {
        text: ['To říkají každýmu cizímu. A ptal ses na Volavku?'],
        choices: [{ text: 'Na jakou Volavku?', next: 'volavka_secret' }],
      },
      volavka_secret: {
        text: [
          'No vidíš. O tý se nahlas nemluví.',
          'Vem hostinskýmu tabák ze srubu a řekni mu to jméno. Uvidíš, jak se zatváří. Klíč leží támhle na kameni.',
        ],
        set: 'volavka_known',
        report: 'castaway',
        choices: [{ text: 'A ty ho nechceš?', next: 'smell' }, { text: 'Jdu na to.', end: true }],
      },
      smell: {
        text: ['Já už ho necejtím, kamaráde.'],
        choices: HERMIT_BACK,
      },
      errand: {
        text: ['Tabák. V truhle nahoře ve srubu. Klíč leží támhle na kameni, já se pro něj natahovat nebudu.'],
        choices: HERMIT_BACK,
      },
      again: {
        text: ['Zase ty? Sedni si k ohni. Ať aspoň někoho zahřeje.'],
        choices: HERMIT_BACK,
      },
      ring: {
        text: ['(Zadívá se ti na ruku.)', 'Ten prsten je taky od ženy.', 'Nech si ho. Mně už z prstu spadl.'],
        set: 'ring_seen',
        choices: HERMIT_BACK,
      },
      after: {
        text: ['Ten lovec v rozvalinách na jihu, kamaráde. Začni u něj. Já počkám. V tom už mám praxi.'],
        choices: HERMIT_BACK,
      },
      more: {
        text: ['Ještě něco? Já nikam nespěchám.'],
        choices: HERMIT_BACK,
      },
      ask: {
        text: ['Ptej se. Času mám víc než dost.'],
        questions: true,
        choices: HERMIT_QUESTIONS,
      },
      who: {
        text: [
          'Kdo jsem? Ten, kdo tu zbyl. Jméno už po mně dlouho nikdo nechtěl.',
          'Plul jsem pod černou vlajkou, dokud nás moře nevyplivlo tady. Od tý doby sedím u ohně.',
        ],
        choices: [{ text: 'A ostatní z posádky?', next: 'crew' }, { text: 'Rozumím.', next: 'ask' }],
      },
      crew: {
        text: [
          'Ostatní…',
          '(Dlouho se dívá do plamenů.)',
          'Ty už nepřijdou.',
        ],
        choices: [{ text: 'To je mi líto.', next: 'ask' }],
      },
      who_captain: {
        text: [
          'Byl jsem. Kapitán bez lodi a bez chlapů. Teď jen sedím u ohně, na kterej si sám nepřiložím.',
          'Říkej mi dál, jak chceš. Ty jsi první, kdo se vůbec zeptal.',
        ],
        choices: HERMIT_QUESTIONS,
      },
      island: {
        text: [
          'Prokletej kus skály, to je. Moře tě sem pustí, ale ven už se mu nechce.',
          'V džungli žijou goblini, v písku něco číhá a v noci… v noci radši seď u ohně.',
        ],
        set: 'hermit_island',
        choices: HERMIT_QUESTIONS,
      },
      cabin: {
        text: [
          'Patřil kapitánovi. Tomu už vadit nebudeš. V patře visí síť, klidně se tam vyspi.',
          'Já dovnitř nechodím. Mně stačí oheň.',
        ],
        choices: HERMIT_QUESTIONS,
      },
      leave: {
        text: ['Volavka. Hostinskej. Tabák. Víc ti k tomu neřeknu, nebo se toho lekneš.'],
        choices: HERMIT_QUESTIONS,
      },
      wreck: {
        text: ['Sedm let? …To to letí. Tady je každej den stejnej, kamaráde. Jeden přestane počítat.'],
        set: 'wreck_blamed',
        choices: [{ text: 'Říkal jsi, že shánějí posádku.', next: 'wreck_crew' }],
      },
      wreck_crew: {
        text: ['Sháněli. Pamatuju si to jak dneska. A byl ses na ni aspoň podívat?'],
        choices: HERMIT_BACK,
      },
      served: {
        text: ['…Přilož, prosím tě. Nějak to skomírá.'],
        choices: HERMIT_BACK,
      },
      log: {
        text: ['Na maják… Tam bych nechodil. Je tam zima. A smutno.'],
        choices: HERMIT_BACK,
      },
      drawing: {
        text: [
          '(Beze slova mu ukážeš kresbu.)',
          '…To kreslil Hobbs. Nos mi vždycky udělal moc velkej.',
        ],
        choices: [{ text: 'Takže kapitán. Jak se vlastně jmenuješ?', next: 'name' }],
      },
      name: {
        text: ['Elias Blackwood. Sedm let to jméno nikdo neřek.'],
        set: 'captain_known',
        choices: [{ text: 'V majáku sedí kostra.', next: 'bones' }],
      },
      bones: {
        text: ['Já vím. Nerad tam chodím.'],
        choices: [{ text: 'Co se ti tam stalo?', next: 'fate' }],
      },
      fate: {
        text: ['Otevřel jsem mu. Byl to přece Hobbs.', '(Ticho. Jen oheň praská.)'],
        choices: [{ text: 'Poslal jsi mě za lodí, která neexistuje.', next: 'lie' }],
      },
      lie: {
        text: ['A šel bys, kdybych řek: jsem mrtvej, pomoz mi?'],
        choices: [{ text: 'S čím pomoct?', next: 'stone' }],
      },
      stone: {
        text: [
          '(Natáhne ruku k ohništi. Projde kamením i plamenem.)',
          'S tímhle. Vzal jsem kámen, kterej mi nepatřil. Hobbs mě prosil, ať ho nechám ležet. Od tý doby moře nikoho nepustí.',
          'Leží tady pod ohněm a já ho sedm let nezvednu.',
        ],
        choices: HERMIT_VOWS,
      },
      vow_both: {
        text: ['…Tohle mi nikdo neřek ani zaživa.'],
        set: 'vow_both',
        report: 'way_home',
        choices: HERMIT_DIG,
      },
      vow_family: {
        text: ['To je lepší důvod, než jsem kdy měl já.'],
        set: 'vow_family',
        report: 'way_home',
        choices: HERMIT_DIG,
      },
      vow_blame: {
        text: ['Já vím. Každý ráno si říkám jejich jména.'],
        set: 'vow_blame',
        report: 'way_home',
        choices: HERMIT_DIG,
      },
      dig: {
        text: ['Tady. Pod popelem, na kraji ohniště. Já ti ukážu kam, ale víc nesvedu.'],
        choices: HERMIT_DIG,
      },
      green: {
        text: ['(Zelené plameny se mu odrážejí v očích.)', 'Tak už o tobě ví.'],
        set: 'green_seen',
        choices: [{ text: 'Kdo o mně ví?', next: 'calm' }],
      },
      calm: {
        text: [
          '(Oheň se zachvěje a znovu zežloutne.)',
          'Ten kámen jsem vzal lidem z bažin. Z jejich chrámu, v noci, když spali.',
        ],
        set: 'fire_calm',
        report: 'way_home',
        choices: [{ text: 'Takže ho mám donést jim.', next: 'give_back' }],
      },
      give_back: {
        text: [
          'Mně by ho z ruky nevzali. Ani kdybych nějakou měl.',
          'Osadu mají v bažině na severu, ale cizí tam rádi nevidí. Dole na jihu v rozvalinách sedává jeden jejich lovec. Vídám jeho oheň. Začni u něj.',
          'A kamaráde… až moře pustí tebe, třeba pustí i mě.',
        ],
        choices: [
          { text: 'Toho znám. Kaimo.', end: true, when: { has: 'kaimo_name' } },
          { text: 'Najdu ho.', end: true, when: { not: 'kaimo_name' } },
        ],
      },
      teach: {
        text: [
          'Naučit? Hehe. Šavli už dneska nezvednu, na to si najdi někoho mladšího.',
          'Ale rány jsem schytal víc, než kolik jsi ty viděl. Jak nepadnout po první, to ti poradit můžu.',
        ],
        teachBroke: [
          'Hehe, ne tak zhurta. Teď by tě první pořádná rána poslala k zemi a já bych tě nezvedl.',
          'Běž, něco zažij, nech si trochu natlouct. Až budeš zkušenější, přijď.',
        ],
        teach: true,
        choices: [{ text: 'Možná jindy.', next: 'more' }],
      },
      wood: {
        text: [
          'Skomírá, co? Dřevo došlo a já si pro další nedojdu.',
          'Najdeš suchý v houští a na pláži. A jestli si chceš něco vyrobit, ve srubu stojí kapitánův ponk.',
        ],
        choices: [
          { text: 'Přinesu ti ho.', next: 'more', give: 'hermit_firewood' },
          { text: 'Teď na to nemám čas.', next: 'more' },
        ],
      },
      wood_wait: {
        text: ['Suchý dřevo najdeš v houští a na pláži. Pět kusů stačí. Oheň zatím nějak vydrží, vždycky nějak vydrží.'],
        choices: HERMIT_BACK,
      },
      wood_done: {
        text: [
          'Pořádný suchý dřevo! Přilož tam ty, buď tak hodnej. Já se radši budu dívat.',
          '(Naskládáš dřevo do ohně. Plameny vyskočí.)',
          'Slyšíš, jak praská? To jsem dlouho neslyšel. Tamhle pod lavicí leží pár zlatých. Vem si je, mně jsou k ničemu.',
        ],
        set: 'hermit_warm',
        report: 'hermit_firewood',
        handOver: 'hermit_firewood',
        choices: [{ text: 'Rádo se stalo.', next: 'more' }, { text: 'Měj se.', end: true }],
      },
      rats: {
        text: [
          'Já? Já nespím.',
          'Ale víš, co mi vadí? Hryzokrysy. V noci se slezou kolem ohně a jenom na mě koukaj. Nehryžou. Koukaj.',
          'Já za nima nemůžu. Ale ty jsi mladej. Pět jich zaklepni a zbytek snad pochopí.',
        ],
        choices: [
          { text: 'Pět krys? To půjde.', next: 'rats_yes', give: 'hermit_rats', when: { quest: 'hermit_rats', stage: 'new', slain: false } },
          { text: 'Ty krysy? Ty už jsem povraždil.', next: 'rats_done', give: 'hermit_rats', when: { quest: 'hermit_rats', stage: 'new', slain: true } },
          { text: 'Teď na to nemám čas.', next: 'more' },
        ],
      },
      rats_yes: {
        text: [
          'Tak to jo! Na tebe hryzat budou. Hlavně se nenech obklíčit, chodí ve smečkách.',
          'Až budeš hotovej, přijď. O něčem dobrým vím.',
        ],
        choices: [{ text: 'Jdu na to.', end: true }],
      },
      rats_wait: {
        text: ['Pořád šmejdí kolem srubu. Pět, říkal jsem. Pět!'],
        choices: HERMIT_BACK,
      },
      rats_done: {
        text: [
          'Je ticho. Slyšíš to? Žádný oči ve tmě.',
          'Dobrá práce, kamaráde. Tamhle v tom povaleným sudu jsou schovaný zlatý. Vem si je, já je neutratím.',
        ],
        report: 'hermit_rats',
        choices: [{ text: 'Díky.', next: 'more' }, { text: 'Měj se.', end: true }],
      },
    },
  },
  innkeeper: {
    speaker: 'Hostinský',
    starts: [
      { when: { not: 'innkeeper_met' }, node: 'first' },
      { when: { has: 'innkeeper_tobacco', not: 'volavka_told' }, node: 'waiting' },
      { when: { has: 'volavka_told' }, node: 'friend' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Zavírej, táhne sem. Skála tě pustil, tak asi nejsi žebrák.',
          'Vítej v Rezavý kotvě. Jestli hledáš loď, tak žádná odsud nepluje. A jestli hledáš rum, stojíš u něj.',
        ],
        set: 'innkeeper_met',
        choices: INNKEEPER_TOPICS,
      },
      again: {
        text: ['Co zas? Dobrej den je za příplatek.'],
        choices: INNKEEPER_TOPICS,
      },
      waiting: {
        text: ['(Drží plechovku oběma rukama a čichá k ní.)', 'Ještě tu jsi. Tak co jsi to vlastně chtěl?'],
        choices: INNKEEPER_TOPICS,
      },
      friend: {
        text: ['(Bafne z fajfky a zavře oči.)', 'Sedni si. Tobě nic nepočítám. Dneska.'],
        choices: INNKEEPER_TOPICS,
      },
      more: {
        text: ['Ještě něco? Sklenice se samy neumejou.'],
        choices: INNKEEPER_TOPICS,
      },
      ask: {
        text: ['Ptát se můžeš. Odpověď slíbenou nemáš.'],
        questions: true,
        choices: INNKEEPER_QUESTIONS,
      },
      mainland: {
        text: [
          'To chce každej, kdo tu sedí. Vyplujou ráno a do hodiny jsou zpátky, ať kormidlujou, jak chtěj. Moře je prostě otočí.',
          'Pár jich to zkusilo tolikrát, že jim shnila loď. Tak teď pijou. Aspoň mám komu nalejvat.',
        ],
        choices: INNKEEPER_QUESTIONS,
      },
      tavern: {
        text: ['Jediná na ostrově, takže nejlepší. Půlku jsem postavil z lodí, co už nikam nedoplujou. Dřeva je tu dost, jen zákazníci stárnou.'],
        choices: INNKEEPER_QUESTIONS,
      },
      toll: {
        text: ['Protože bez něj by sem chodil každej a nikdo by neplatil. Dvě stě, a mám klid. On taky.'],
        choices: INNKEEPER_QUESTIONS,
      },
      refuse: {
        text: [
          'Vím, že se na ni nemám ptát. A ty taky ne.',
          '(Odplivne si.)',
          'Fuj. Sedm let kouřím seno.',
        ],
        choices: INNKEEPER_TOPICS,
      },
      tobacco: {
        text: ['To je… to je pravej. Kdes to vzal?'],
        choices: [{ text: 'Ve srubu na útesu.', next: 'letters' }],
      },
      letters: {
        text: [
          '(Otočí plechovku a uvidí písmena.)',
          'E. B. Kapitánův. Že to tam ještě někdo nevybral…',
        ],
        set: 'innkeeper_tobacco',
        takes: ['tobacco'],
        choices: [{ text: 'Hledám Volavku. Prý shání posádku.', next: 'volavka' }],
      },
      volavka: {
        text: [
          'Sedni si. Volavka leží sedm let rozbitá na pláži.',
          'Ale řeknu ti, že to byla zvláštní loď. Každou jinou moře vrátilo do hodiny. Její lucernu jsme viděli na obzoru hluboko do noci.',
        ],
        choices: [{ text: 'Čím to?', next: 'volavka_why' }],
      },
      volavka_why: {
        text: ['Kdybych to věděl, nenalejvám tu rum. Loď jak každá jiná, chlapi taky. Něco ale mít museli.'],
        choices: [{ text: 'A nikdo se tam nešel podívat?', next: 'volavka_crew' }],
      },
      volavka_crew: {
        text: ['Pár jich šlo. Na tý pláži lezou z písku běsi, tak se rychle vrátili. A pak už se o tom přestalo mluvit.'],
        set: 'volavka_told',
        report: 'way_home',
        choices: [{ text: 'Něco mít museli. Jestli to tam ještě je, chci to vidět.', end: true }],
      },
      light: {
        text: ['Na majáku nikdo není.', '(Rozhlédne se po lokále.)', 'A ty jsi nic neviděl.'],
        choices: INNKEEPER_TOPICS,
      },
    },
  },
  cook: {
    speaker: 'Pirát Bručoun',
    starts: [
      { when: { quest: 'lounger_rum', stage: 'report', at: 'cook' }, node: 'lounger_rum' },
      { when: { not: 'cook_met' }, node: 'first' },
      { when: { quest: 'cook_stew', stage: 'report' }, node: 'stew_done' },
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
      lounger_rum: {
        text: [
          'Rum? Pro toho povaleče od zátoky, co? Hrmph. Ten mi dluží za pět lahví a tváří se, že si nevzpomíná.',
          'Ale ty platíš, tak ti prodám. Víc než dvě denně nemám, rum se tu nerodí na stromech.',
        ],
        set: 'cook_met',
        report: true,
        choices: [{ text: 'Ukaž, co máš na prodej.', trade: true }, { text: 'Měj se.', end: true }],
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
      stew: {
        text: [
          'Hrmph. Nevoní, smrdí. Rybou. Víš, co je nejhorší na rybářským kempu? Ryby. Ráno ryba, večer ryba, ve snu ryba.',
          'Chci uvařit pořádnej guláš. Do kotlíku pro celej kemp. Potřebuju hromadu masa, pár bylinek, hnědý houby a vejce od Koa\'tiki, těch přerostlejch slepic. Vejce dělaj omáčku hustou, to ti řeknu.',
          'Jenže ty potvory hlídaj hnízda jak čerti. Já na to nemám nohy. Ty jo.',
        ],
        choices: [
          { text: 'Seženu ti to.', next: 'stew_yes', give: 'cook_stew' },
          { text: 'Na Koa\'tiki teď nemám čas.', next: 'again' },
        ],
      },
      stew_yes: {
        voice: 'laugh',
        text: ['Tak jo. A neutíkej s tím vejcem moc rychle, ať ho nerozbiješ.'],
        choices: [{ text: 'Uvidíme se.', end: true }],
      },
      stew_wait: {
        text: ['Maso, bylinky, houby a vejce. Kotlík už mám vydrhnutej, tak nezdržuj.'],
        choices: [...COOK_TOPICS, { text: 'Měj se.', end: true }],
      },
      stew_done: {
        voice: 'laugh',
        text: [
          'No to se podívejme! Maso, bylinky, houby… a vejce všechny celý!',
          'Sedni si a počkej. Tohle bude první jídlo po měsících, který nesmrdí mořem.',
          'A koukej, jak to dělám. Kokosová miska, maso, houba, bylinky, vejce a pomalu u ohně. Až budeš mít hlad, uvař si sám.',
          'A víš co? Mám sepsaný i lepší kousky. Ty jen tak někomu neukazuju. Ale zadarmo nejsou.',
        ],
        report: true,
        handOver: 'cook_stew',
        choices: [{ text: 'Ukaž ty recepty.', trade: true }, { text: 'Dobrou chuť.', end: true }],
      },
    },
  },
  deckhand: {
    speaker: 'Pirát Ukecanec',
    starts: [
      { when: { not: 'deckhand_met' }, node: 'first' },
      { when: { quest: 'deckhand_furs', stage: 'report' }, node: 'furs_done' },
      { when: { quest: 'deckhand_giant', stage: 'report' }, node: 'giant_done' },
      { when: { quest: 'deckhand_rod', stage: 'report' }, node: 'rod_done' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Oh, nazdar! Konečně nová tvář! Ten bručoun tamhle za celý den řekne tak tři slova.',
          'Vidíš tu vodu? Žije v ní ryba velká jako člun. Fakt! Jednou ji chytím.',
        ],
        set: 'deckhand_met',
        choices: [{ text: 'Velká jako člun?', next: 'fish' }, ...DECKHAND_TOPICS, { text: 'Hodně štěstí.', end: true }],
      },
      again: {
        text: ['Nazdar! Dneska to cítím, dneska zabere!'],
        choices: [{ text: 'Ta velká ryba?', next: 'fish' }, ...DECKHAND_TOPICS, { text: 'Měj se.', end: true }],
      },
      furs: {
        text: [
          'Chybí? Deka mi chybí! Víš, jaká je tu v noci zima? Ve dne pečeš, v noci mrzneš. To je celej ostrov.',
          'Bručoun spí u ohně pod jedinou dekou, co v kempu je. A já? Já mám lehátko a vítr od moře. Drkotám zubama tak, že mi utíkaj ryby i ve snu.',
          'Kdybys mi sehnal pár kůží, ušil bych si pořádnou přikrývku. Tři by stačily. Kanci v lese jich maj dost, ale mně se k nim moc nechce.',
        ],
        choices: [
          { text: 'Seženu ti je.', next: 'furs_yes', give: 'deckhand_furs' },
          { text: 'Teď na to nemám čas.', next: 'again' },
        ],
      },
      furs_yes: {
        voice: 'laugh',
        text: ['Fakt? Ty jsi kamarád! Hlavně kance nedráždi, když hrabe nohou. To pak běž. Rychle.'],
        choices: [{ text: 'Budu si dávat pozor.', end: true }],
      },
      furs_wait: {
        text: ['Tři kůže, víc nechci. Dneska v noci jsem se zase klepal jak rybí ocas.'],
        choices: [{ text: 'Ta velká ryba?', next: 'fish' }, { text: 'Měj se.', end: true }],
      },
      furs_done: {
        voice: 'laugh',
        text: [
          'Kůže! Tři! A jak hřejou, to je jak ležet v teplým písku!',
          'Dneska konečně vyspím. Bručoun ať si tu svoji deku nechá. Na, tady něco máš, ryby jsem pekl já, ne on.',
        ],
        report: true,
        handOver: 'deckhand_furs',
        choices: [{ text: 'Ať se ti dobře spí.', end: true }],
      },
      fish: {
        voice: 'laugh',
        text: [
          'No, možná jako půl člunu. Ale utrhla mi tři háčky, to je pravda!',
          'Říkám jí Stará Bába. Žije tady v jezeře a bere, jen když se šeří. Nebo když leje. Nebo když se nedívám.',
        ],
        choices: [{ text: 'Budu mít oči otevřené.', end: true }],
      },
      rod: {
        voice: 'laugh',
        text: [
          'Jestli tě naučím rybařit? Sedm let čekám, až se mě na to někdo zeptá! Bručoun rybu jen kouše.',
          'Dva klacky, provázek a kousek mušle na háček. Mušli vybrus, ať má hranu. A splávek z kůry, ten ti přidám do postupu zadarmo.',
          'Nahodíš, čekáš. Když splávek jen ťuká, ani se nehni. Zmizí celej? Zasekni! Pak ji táhni na druhou stranu, než chce ona. A když vlasec zpívá, povol. Kdo nepovolí, ten plete novej.',
        ],
        recipes: ['fishing_rod'],
        choices: [
          { text: 'Vyrobím si ho a něco chytím.', next: 'rod_yes', give: 'deckhand_rod' },
          { text: 'Teď na to nemám čas.', next: 'again' },
        ],
      },
      rod_yes: {
        text: ['Tři ryby! To je zkouška. Klidně tady z mola, místa je dost. Jen mi nelez do vlasce.'],
        choices: [{ text: 'Jdu na to.', end: true }],
      },
      rod_wait: {
        text: [
          'Vezmi prut do ruky a koukej na hladinu. Kde se dělají kruhy, tam je hejno, a jinde ani neházej. Po pár rybách se rozplaší, tak ho nech chvíli být.',
          'Počkej, až splávek zmizí celej. Táhne doleva? Ty doprava. Skočí? Povol. Jako když se hádáš s Bručounem.',
        ],
        choices: [{ text: 'Ta velká ryba?', next: 'fish' }, { text: 'Měj se.', end: true }],
      },
      rod_done: {
        voice: 'laugh',
        text: [
          'Tři! A máš všechny prsty! To je lepší začátek, než měl můj děda.',
          'Teď tajemství: návnada. Kus masa nakrájíš, necháš chvíli na sluníčku a ryby se o to poperou. Na, tady máš první várku.',
          'Ryby ti Bručoun vykoupí. Tváří se, že nechce, ale chce.',
        ],
        report: true,
        set: 'deckhand_angler',
        choices: [
          { text: 'A ta obří ryba?', next: 'giant' },
          { text: 'Díky za naučení.', end: true },
        ],
      },
      giant: {
        text: [
          'Stará Bába. Já věděl, že se zeptáš. Je tady, v našem jezeře. Tři háčky, jedny kalhoty. To všechno mi vzala.',
          'Bez návnady se ani nepodívá. A přes den se směje u dna. Musíš za šera, v noci, nebo když prší.',
          'Já už na ni nemám ruce. Ty jo. Chytíš ji?',
        ],
        choices: [
          { text: 'Chytím ji.', next: 'giant_yes', give: 'deckhand_giant' },
          { text: 'To zní jako práce na jindy.', next: 'again' },
        ],
      },
      giant_yes: {
        voice: 'laugh',
        text: ['To je řeč! A hlavně povoluj. Kdo ji táhne silou, ten jde na druhej konec vlasce.'],
        choices: [{ text: 'Budu si to pamatovat.', end: true }],
      },
      giant_wait: {
        text: ['Návnada, šero a trpělivost. A nahazuj tady do jezera u kempu, jinde ji nenajdeš. Slyšel jsem ji v noci plácnout.'],
        choices: [{ text: 'Zkusím to znovu.', end: true }],
      },
      giant_done: {
        text: [
          '…',
          'To je ona. To je fakt ona! Bručoune! Pojď sem! Říkal jsem to! ŘÍKAL JSEM TO!',
          'Víš co? Pustíme ji. Co bych pak celej den vyprávěl? Tohle měla v puse, vem si to. Moje háčky si nechám.',
        ],
        report: true,
        handOver: 'deckhand_giant',
        choices: [{ text: 'Ať se jí daří.', end: true }],
      },
    },
  },
  lounger: {
    speaker: 'Pirát Povaleč',
    starts: [
      { when: { not: 'lounger_met' }, node: 'first' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Pst. Nešlapej mi do výhledu.',
          '…No jo, už jsem vzhůru. Nespím, držím hlídku. To je rozdíl, i když zvenku vypadá stejně.',
        ],
        set: 'lounger_met',
        choices: LOUNGER_BACK,
      },
      again: {
        text: ['Zase ty? Nic na obzoru. Sedni si, jestli chceš, písek je zadarmo.'],
        choices: LOUNGER_BACK,
      },
      more: {
        text: ['Ještě něco? Mluv, ale potichu. Racci poslouchaj.'],
        choices: LOUNGER_BACK,
      },
      ask: {
        text: ['Klidně. Hlídám očima, ne pusou.'],
        questions: true,
        choices: LOUNGER_QUESTIONS,
      },
      bye: {
        text: ['Jen jdi. Kdyby něco plulo, zakřičím. Možná.'],
        choices: [{ text: 'Měj se.', end: true }],
      },
      watch: {
        text: [
          'Vyhlížím plachtu. Sedm let. Jednou nějaká přijde, a já ji uvidím první.',
          'Ostatní v přístavu to vzdali. Já ne. Mám dalekohled, písek a čas. Hlavně čas.',
        ],
        choices: LOUNGER_QUESTIONS,
      },
      harbor: {
        text: [
          'V hospodě je hluk a hostinský má dlouhou paměť. Dlužím mu pár lahví… nebo pár desítek.',
          'Tady mi nikdo nepočítá, kolik jsem vypil. Jen racci, a ti to nikomu neřeknou.',
        ],
        choices: LOUNGER_QUESTIONS,
      },
      ships: {
        text: [
          'Viděl. Víckrát, než bys čekal.',
          'Vždycky stejně. Plachta na obzoru, já vyskočím… a ona se otočí. Jako by narazila do zdi, kterou nikdo nevidí.',
          'Ostatní říkají, že je to slunce a rum. Možná. Ale rum nemá plachty.',
        ],
        choices: LOUNGER_QUESTIONS,
      },
      rum: {
        text: [
          'Víš, co je na hlídce nejhorší? Žízeň.',
          'Nejlepší rum má hostinský v Rezavé kotvě… jenže u můstku stojí Skála a ten tě bez dvou stovek nepustí. Mě už nepustí vůbec.',
          'Zkus Bručouna v rybářským kempu. Jdi po pláži na jihovýchod, kouř uvidíš z dálky. Tři láhve a budeme kamarádi. Na dluh ti nic nedá, to ti říkám rovnou.',
        ],
        choices: [
          { text: 'Tři láhve mám zrovna u sebe. Tady jsou.', next: 'rum_done', give: 'lounger_rum', when: { carries: 'lounger_rum' } },
          { text: 'Přinesu ti je.', next: 'rum_yes', give: 'lounger_rum' },
          { text: 'Teď na to nemám čas.', next: 'more' },
        ],
      },
      guard_tip: {
        text: [
          'Skála? Velkej jak vrata, ale bojí se moře. Prej si ho jednou zavolá. Bez amuletu by se u vody ani nevyspal… a ten svůj ztratil.',
          'Hrst mušlí, dvě pestrý pera z Koa\'tiki a kus provázku. Dívej se, jak se to váže. Dones mu ho a na zlato si ani nevzpomene.',
        ],
        set: 'guard_secret',
        recipes: ['shell_amulet'],
        choices: [{ text: 'To zkusím.', next: 'more' }, { text: 'Měj se.', end: true }],
      },
      guard_tip_late: {
        text: [
          'Dvě stě? Cha! Stačil by mu amulet z mušlí. Je pověrčivej jak stará bába a ten svůj ztratil.',
          'Pojď, ukážu ti, jak se váže. Hrst mušlí, dvě pestrý pera z Koa\'tiki a kus provázku. Ať z toho máš aspoň něco.',
        ],
        set: 'guard_secret',
        recipes: ['shell_amulet'],
        choices: [{ text: 'Díky.', next: 'more' }, { text: 'Měj se.', end: true }],
      },
      rum_yes: {
        text: ['To je řeč. Já tu zatím pohlídám obzor. Za tebe i za sebe.'],
        choices: [{ text: 'Uvidíme se.', end: true }],
      },
      rum_wait: {
        text: ['Tři láhve. Bručoun je má, jen se tváří, že ne. Hrdlo mám jak písek.'],
        choices: LOUNGER_BACK,
      },
      rum_done: {
        text: [
          'Tři! Ty jsi poklad.',
          'Jednu otevřu hned, ať zjistím, jestli to není mořská voda. …Není. Zbytek zahrabu na horší časy.',
          'Víš co? Ty jsi první, kdo mi tu za sedm let něco přinesl. Kdybys někdy něco potřeboval, přijď. Na tomhle ostrově se vyznám líp, než vypadám.',
        ],
        set: 'lounger_trust',
        report: true,
        handOver: 'lounger_rum',
        choices: [{ text: 'Na zdraví.', next: 'more' }, { text: 'Měj se.', end: true }],
      },
    },
  },
  salvager: {
    speaker: 'Pirát Tříska',
    starts: [
      { when: { not: 'salvager_met' }, node: 'first' },
      { when: { quest: 'wreck_devils', stage: 'done' }, node: 'calm' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Nedupej! …Aha, máš jen dvě nohy. Uf. Ti v písku jich mají víc.',
          'Říkají mi Tříska. Tamhleten, co se na tebe kouká, jestli nemáš něco k jídlu, je Drobek.',
        ],
        set: 'salvager_met',
        choices: SALVAGER_TOPICS,
      },
      again: {
        text: ['Á, ty. Pojď k ohni. Běsi oheň nemají rádi. Teda doufám.'],
        choices: SALVAGER_TOPICS,
      },
      calm: {
        text: ['Kladivo pořád trochu smrdí, ale buší jako nový. Jen se vyhýbám písku, kterej se hejbe.'],
        choices: SALVAGER_TOPICS,
      },
      more: {
        text: ['Ještě něco?'],
        choices: SALVAGER_TOPICS,
      },
      ask: {
        text: ['Ptej se. Hlavně ne moc nahlas.'],
        questions: true,
        choices: SALVAGER_QUESTIONS,
      },
      camp: {
        text: [
          'Koukáme na vrak. Už pátý den.',
          'Jsem tesař. Vidím tam dole dubový prkna, kování a trámy, a bojím se k nim sejít. To bolí víc než zub.',
        ],
        choices: SALVAGER_QUESTIONS,
      },
      wreck: {
        text: [
          'To nevím. Ležel tu dřív, než jsme přišli, a nikdo se k němu nehlásí.',
          'Ale stavěl ho někdo, kdo to uměl. Takovou loď moře samo jen tak nezlomí.',
        ],
        choices: SALVAGER_QUESTIONS,
      },
      harbor: {
        text: [
          'V přístavu chce každý opravit střechu a nikdo nechce zaplatit. Prý až zítra.',
          'S dobrým dřevem se tam vrátím jako pán. Bez něj jako ten, co dluží za večeři.',
        ],
        choices: SALVAGER_QUESTIONS,
      },
      devils: {
        text: [
          'Protože ona kouká na mě. Šel jsem k vraku pro pár prken. Sotva jsem se napřáhl, písek se zvedl a vylezl běs starej jak ta loď sama.',
          'Hodil jsem po něm kladivo. A on ho spolkl! Celý, i s násadou. Pak se podíval, jestli mám ještě jedno.',
          'Zabij jich pět, ať se tam dá chodit. A toho starýho prosím tě prohledej. Tesař bez kladiva je jenom chlap, co se bojí u moře.',
        ],
        choices: [
          { text: 'Vyřeším to. I s kladivem.', next: 'devils_yes', give: 'wreck_devils', when: { quest: 'wreck_devils', stage: 'new', slain: false } },
          { text: 'Myslíš tohle kladivo? Ty běsy už jsem povraždil.', next: 'devils_done', give: 'wreck_devils', when: { quest: 'wreck_devils', stage: 'new', slain: true, owns: 'carpenter_hammer' } },
          { text: 'Ty běsy? Ty už jsem povraždil.', next: 'devils_slain', give: 'wreck_devils', when: { quest: 'wreck_devils', stage: 'new', slain: true, lacks: 'carpenter_hammer' } },
          { text: 'Teď ne.', next: 'more' },
        ],
      },
      devils_yes: {
        text: [
          'Drží se v písku pod táborem a kolem vraku. Ten starej je největší a kouká, jako by věděl, kde bydlíš.',
          'Budu ti fandit. Odsud. Zpoza Drobka.',
        ],
        choices: [{ text: 'To mě uklidňuje.', end: true }],
      },
      devils_slain: {
        text: ['Povraždil? A to říkáš jen tak? …A co ten starej? Má v sobě moje kladivo. Najdi ho a prohledej, prosím tě. Já tam nejdu.'],
        choices: [{ text: 'Podívám se.', end: true }],
      },
      devils_wait: {
        text: ['Nemáš ho, viď? Takže je pořád… uvnitř. Pět běsů a z toho starýho moje kladivo. Já počkám. V čekání jsem dobrej.'],
        choices: SALVAGER_TOPICS,
      },
      devils_done: {
        text: [
          'Moje kladivo! Ukaž. …Proč je teplý? A proč lepí?',
          'Opláchl jsi ho aspoň? Ne? Tak já si ho vezmu takhle. Dvěma prstama.',
          'Tady máš prkna, lano a pár zlatejch. A díky. Teď už se budu bát jenom v noci.',
        ],
        report: true,
        handOver: 'wreck_devils',
        choices: [{ text: 'Není zač. A opláchni ho.', end: true }],
      },
      locks: {
        text: [
          'Zámků! Ty nekoušou a nikdy nevylezly z písku.',
          'Kapitáni ztrácej klíče a pak volaj tesaře. Já se bojím moře, ne zámků. Otevřel jsem jich tolik, že je poznám po hlase.',
          'Za to kladivo tě to naučím. Teda… za kladivo a pár zlatejch. A paklíče ti taky prodám.',
        ],
        set: 'salvager_locks',
        choices: [{ text: 'Ukaž mi to.', next: 'teach' }, { text: 'Možná jindy.', next: 'more' }],
      },
      teach: {
        text: [
          'Zámek nepřepereš. Zkoušej paklíčem místo po místě. Čím dál se pootočí, tím seš blíž.',
          'Když se zadrhne, hned pusť. Kdo tlačí na sílu, ten kupuje novej paklíč.',
        ],
        teachBroke: ['Na tohle ještě nemáš. Buď v hlavě, nebo v kapse. Zámek počká, ten nikam neuteče.'],
        teach: true,
        choices: [{ text: 'Možná jindy.', next: 'more' }],
      },
      told: {
        text: [
          'Běsi přece. Drobek to viděl na vlastní oči. …Počkej. Proč se na mě tak koukáš?',
          'Ten uzenej bok jsem si šetřil na neděli!',
        ],
        set: 'lookout_told',
        banter: 'meal_quarrel',
        choices: [{ text: 'Já nic neřekl.', end: true }],
      },
    },
  },
  lookout: {
    speaker: 'Pirát Drobek',
    starts: [
      { when: { not: 'lookout_met' }, node: 'first' },
      { when: { has: 'lookout_told' }, node: 'sulk' },
      { when: { quest: 'lookout_meals', stage: 'done' }, node: 'full' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: ['Nemáš u sebe něco k jídlu? Ne? Tak aspoň dobrej den. Já jsem Drobek.'],
        set: 'lookout_met',
        choices: LOOKOUT_TOPICS,
      },
      again: {
        text: ['Slyšel jsi to? To byl můj žaludek. Už se mnou mluví víc než Tříska.'],
        choices: LOOKOUT_TOPICS,
      },
      full: {
        text: ['Nazdar! Dneska jsem ještě nic nesnědl. Teda nic, o čem bys měl vědět.'],
        choices: LOOKOUT_TOPICS,
      },
      sulk: {
        text: ['S tebou nemluvím, práskači. …Nemáš něco k jídlu? Ne? Tak s tebou teda fakt nemluvím.'],
        choices: LOOKOUT_TOPICS,
      },
      more: {
        text: ['A jídlo žádný? Jen se ptám.'],
        choices: LOOKOUT_TOPICS,
      },
      nickname: {
        text: ['Protože po mně žádnej nezbyde.'],
        choices: LOOKOUT_TOPICS,
      },
      advice: {
        text: ['Krunýř kyj odrazí, ale ostří mezi pláty projde. Prý jako u kraba. Ach jo, krab… s máslem…'],
        choices: LOOKOUT_TOPICS,
      },
      wreck: {
        text: ['Jednou. Hledal jsem kuchyň. Našel jsem jenom bednu sucharů, a ty byly mokrý. Teda byly. Už nejsou.'],
        choices: LOOKOUT_TOPICS,
      },
      meals: {
        text: [
          'Tys to slyšel? Tři dny jsme pořádně nejedli. Běsi nám sežrali zásoby. Všechny! Uzenej bok, sejra i sušený švestky.',
          'Kdybys sehnal tři teplý jídla… Maso, rybu, vejce, houby, já nejsem vybíravej. Jenom ať to hřeje.',
        ],
        choices: [
          { text: 'Něco vám upeču.', next: 'meals_yes', give: 'lookout_meals' },
          { text: 'Zrovna něco teplého mám. Dej si.', next: 'meals_done', give: 'lookout_meals', when: { carries: 'lookout_meals' } },
          { text: 'Teď ne.', next: 'more' },
        ],
      },
      meals_yes: {
        text: ['Zlatej člověk! Já zatím budu… šetřit síly. Vsedě.'],
        choices: [{ text: 'Hlavně se nepřepni.', end: true }],
      },
      meals_wait: {
        text: ['Tři teplý jídla. Klidně cestou ochutnej, ale já to poznám.'],
        choices: LOOKOUT_TOPICS,
      },
      meals_done: {
        text: [
          'Mmm. Mhm. Mmmf! …Jo, vlastně, Tříska. Tomu řeknu, že to bylo dobrý.',
          'Hele, když už mám plnou pusu, něco ti povím. Běsi nám ty zásoby nesežrali. Oni ani nevylezou do kopce.',
          'To já. V noci. Ten uzenej bok na mě koukal! Třískovi to neříkej, jo? On si ho šetřil.',
        ],
        set: 'lookout_confessed',
        report: true,
        handOver: 'lookout_meals',
        choices: [
          { text: 'Nikomu ani slovo.', next: 'meals_secret' },
          { text: 'To si ještě rozmyslím.', end: true },
        ],
      },
      meals_secret: {
        text: ['Já věděl, že jsi kamarád. Na, tady máš. Schovával jsem to před Třískou. …To mu taky neříkej.'],
        gives: { rum: 1 },
        choices: [{ text: 'Díky, Drobku.', end: true }],
      },
    },
  },
  hunter: {
    speaker: 'Lovkyně Poštolka',
    stranger: { name: 'Lovkyně', until: 'hunter_met' },
    starts: [
      { when: { not: 'hunter_met' }, node: 'first' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Slyšela jsem tě už od vodopádu. Dupeš jako kanec, jenže kanec aspoň ví, kam jde.',
          'Říkají mi Poštolka. Teda říkali, když tu ještě bylo komu. Sedni si, ale do dráhy k terčům mi nelez.',
        ],
        set: 'hunter_met',
        choices: HUNTER_TOPICS,
      },
      again: {
        text: ['Tentokrát jsem tě slyšela až na louce. Lepšíš se.'],
        choices: HUNTER_TOPICS,
      },
      more: {
        text: ['Co dál?'],
        choices: HUNTER_TOPICS,
      },
      ask: {
        text: ['Ptej se. Potichu, ať nevyplašíš večeři.'],
        questions: true,
        choices: HUNTER_QUESTIONS,
      },
      alone: {
        text: ['Sama? Mám vodopád, oheň a tři terče. Terče neodmlouvají a oheň si stěžuje, jen když má hlad.'],
        choices: HUNTER_QUESTIONS,
      },
      pirates: {
        text: [
          'Střílejí z děla po rackovi a pak se diví, že nemají co jíst.',
          'Kdo smrdí rumem na sto kroků, ten nikdy nic neuloví. Proto bydlím tady a ne u nich.',
        ],
        choices: HUNTER_QUESTIONS,
      },
      grounds: {
        text: [
          'Na louce u jezera, kousek na jih. Kanci tam chodí pít.',
          'Drž si odstup a dívej se jim na nohy. Když kanec hrabe, je čas uhnout. Ne přemýšlet, uhnout.',
        ],
        choices: HUNTER_QUESTIONS,
      },
      around: {
        text: [
          'Pod skálou na severním břehu jezera je jeskyně. Vchod je zarostlý, většina lidí projde kolem.',
          'Já dovnitř nelezu. Šíp za roh neletí.',
        ],
        choices: HUNTER_QUESTIONS,
      },
      target: {
        text: [
          'Na lov? S tebou? To můžu rovnou vzít buben.',
          'Támhle stojí terče. Pět zásahů, a ne z kroku. Aspoň z osmi metrů. Pak se budeme bavit.',
        ],
        choices: [
          { text: 'Dobře. Pět zásahů.', next: 'target_yes', give: 'hunter_target' },
          { text: 'Teď ne.', next: 'more' },
        ],
      },
      target_yes: {
        text: ['Tady máš pár šípů. Jsou spočítané. Když nemáš luk, jeden ti prodám.'],
        gives: { arrow: 10 },
        choices: [
          { text: 'Ukaž, co máš.', trade: true },
          { text: 'Jdu na to.', end: true },
        ],
      },
      target_wait: {
        text: ['Stoupni si dál, namiř na střed a nespěchej. Terč ti neuteče. Zatím neutekl nikomu.'],
        choices: HUNTER_TOPICS,
      },
      target_done: {
        text: [
          'Počítala jsem to. Pět. Teda pět do slámy, o tom zbytku pomlčíme.',
          'Vezmi si šípy. A příště zkus něco, co se hýbe.',
        ],
        report: true,
        set: 'hunter_trusts',
        choices: HUNTER_TOPICS,
      },
      boar: {
        text: [
          'Teď Párač. Starý kanec, chodí z rokle na louku a co mu stojí v cestě, to přeryje. Naposled moji postel. Byla jsem v ní.',
          'Najdi jeho stopy za dráhou s terči a jdi po nich. Na louku se chodí pást, ale spát leze na skálu nad ní. Poznáš ho. Je větší než ostatní a nemá rád nikoho.',
        ],
        choices: [
          { text: 'Najdu ho.', next: 'boar_yes', give: 'hunter_boar', when: { quest: 'hunter_boar', stage: 'new', slain: false } },
          { text: 'Velký tmavý kanec? Toho už jsem dostal.', next: 'boar_done', give: 'hunter_boar', when: { quest: 'hunter_boar', stage: 'new', slain: true } },
          { text: 'Teď ne.', next: 'more' },
        ],
      },
      boar_yes: {
        text: ['Drž se od něj dál. Když začne hrabat, uhni do strany. Já uhnula dozadu a od té doby mám nové dveře.'],
        choices: [{ text: 'Budu si to pamatovat.', end: true }],
      },
      boar_wait: {
        text: ['Z dráhy s terči na jih, po stráni dolů a na louku. Když tam nebude, vylez ze stráně na skálu nad ní. Dívej se pod nohy. Kanec neumí chodit potichu ani po špičkách.'],
        choices: HUNTER_TOPICS,
      },
      boar_done: {
        text: [
          '(Poštolka chvíli kouká k louce.)',
          'Roky jsme se hádali o jednu rokli. Teď tu bude ticho.',
          'Na, tohle je tvoje. A kdyby se někdo ptal, tu postel mi rozbil medvěd.',
        ],
        report: true,
        choices: HUNTER_TOPICS,
      },
      quiver: {
        text: [
          'Chybí. Toulec. Po otci.',
          'Zalezla jsem s ním do jeskyně u jezera, zhasla mi pochodeň a něco tam dýchalo. Možná já. Nečekala jsem, až se to vysvětlí.',
          'Od té doby říkám, že šíp za roh neletí. Zní to líp.',
        ],
        choices: [
          { text: 'Přinesu ti ho.', next: 'quiver_yes', give: 'hunter_quiver', when: { quest: 'hunter_quiver', stage: 'new', lacks: 'lost_quiver' } },
          { text: 'Myslíš tenhle toulec?', next: 'quiver_done', give: 'hunter_quiver', when: { quest: 'hunter_quiver', stage: 'new', owns: 'lost_quiver' } },
          { text: 'Teď ne.', next: 'more' },
        ],
      },
      quiver_yes: {
        text: ['Vezmi si pochodeň. Radši dvě. A nikomu nic neříkej, hlavně ne těm od rumu.'],
        choices: [{ text: 'Platí.', end: true }],
      },
      quiver_wait: {
        text: ['Skála na severním břehu jezera, vchod je zarostlý. Toulec bude hned v první síni. Dál jsem totiž neběžela. Teda nešla.'],
        choices: HUNTER_TOPICS,
      },
      quiver_done: {
        text: [
          '(Poštolka přejede palcem po vypáleném dravci.)',
          'Řemen drží. Otec by řekl, že drží líp než já.',
          'Upletla jsem si mezitím nový. Ten je tvůj, mně by se dva pletly.',
        ],
        report: true,
        handOver: 'hunter_quiver',
        choices: HUNTER_TOPICS,
      },
      teach: {
        text: [
          'Luk není o síle. Nadechni se, počkej a pusť, až když přestaneš myslet na ruku.',
          'Ukážu ti to. Ale můj čas něco stojí.',
        ],
        teachBroke: [
          'Na tohle ještě nemáš. Buď zkušenosti, nebo zlaťáky. Terče počkají.',
        ],
        teach: true,
        choices: [{ text: 'Možná jindy.', next: 'more' }],
      },
    },
  },
  sentry: {
    speaker: 'Lovec z osady',
    starts: [
      { when: { quest: 'way_home', stage: 'done', not: 'sentry_open' }, node: 'stone' },
      { when: { has: 'sentry_open' }, node: 'open' },
      { when: { not: 'sentry_met' }, node: 'first' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Stát. Ani krok.',
          'Za námi naše osada. Cizí tam nechodit. Ani ve dne, ani v noci.',
        ],
        set: 'sentry_met',
        choices: SENTRY_TOPICS,
      },
      again: {
        text: ['Ty zase. My pořád tady. Cesta pořád naše.'],
        choices: SENTRY_TOPICS,
      },
      why: {
        text: ['Cizí přijít, cizí vzít, cizí odejít. Starší říct dost. Tak my stát a nikoho nepustit.'],
        choices: SENTRY_TOPICS,
      },
      kaimo: {
        text: [
          'Kaimo? Ten, co hledat pravdu v kamenech? Pořád živý. Hm. Dobře.',
          'Kaimo smět dál. Ty ne Kaimo.',
        ],
        choices: SENTRY_TOPICS,
      },
      stone: {
        text: [
          'Stát. …Ne. Počkat. Voda ztichnout, když ty přijít.',
          'Ty něco nést. Něco našeho. My to cítit.',
        ],
        set: ['sentry_met', 'sentry_open'],
        choices: [{ text: 'Nesu to zpátky.', next: 'open' }],
      },
      open: {
        text: ['Cesta pro tebe volná. Jít pomalu. Ruce vidět.'],
        choices: [{ text: 'Díky.', end: true }],
      },
    },
  },
  guard: {
    speaker: 'Pirát Skála',
    starts: [
      { when: { not: 'guard_met' }, node: 'first' },
      { when: { wears: 'shell_amulet', has: 'guard_secret', not: 'guard_amulet' }, node: 'notices' },
      { when: { quest: 'harbor_toll', stage: 'done' }, node: 'passed' },
      { node: 'again' },
    ],
    nodes: {
      first: {
        text: [
          'Stůj. Dál ani krok.',
          'Za můstkem je přístav. Kdo chce přes, platí. Dvě stě zlatých, a ne o měďák míň.',
        ],
        set: 'guard_met',
        give: 'harbor_toll',
        choices: [
          ...GUARD_TOPICS,
          { text: 'Dvě stě? To je loupež.', next: 'toll' },
          { text: 'Kdo vůbec jsi?', next: 'who' },
          { text: 'Nechám si to projít hlavou.', end: true },
        ],
      },
      again: {
        text: ['Clo je dvě stě. Buď je máš, nebo víš, kde je cesta zpátky.'],
        give: 'harbor_toll',
        choices: [
          ...GUARD_TOPICS,
          { text: 'Proč tolik?', next: 'toll' },
          { text: 'Kdo vůbec jsi?', next: 'who' },
          { text: 'Jdu.', end: true },
        ],
      },
      toll: {
        text: [
          'Loupež je, když ti to vezmu. Tohle je clo. Rozdíl je v tom, že ti za to nic neudělám.',
          'Hostinský nechce v přístavu žebráky. Kdo má dvě stě, není žebrák. Jednoduchý.',
        ],
        choices: [{ text: 'Hm.', next: 'again' }],
      },
      who: {
        text: [
          'Říkaj mi Skála. Protože kolem mě nikdo neprojde.',
          'Stojím tu ve dne i v noci. Spát můžu, až tu nebude nikdo jako ty.',
        ],
        choices: [
          { text: 'Rozumím.', next: 'again', when: { not: 'guard_paid' } },
          { text: 'Rozumím.', next: 'passed', when: { has: 'guard_paid' } },
        ],
      },
      notices: {
        text: ['Stůj. …Co to máš na krku? Ukaž.'],
        give: 'harbor_toll',
        choices: [
          { text: 'Amulet z mušlí. Chceš ho?', next: 'amulet', when: { quest: 'harbor_toll', stage: 'report', owns: 'shell_amulet' } },
          { text: 'Amulet z mušlí. Chceš ho?', next: 'amulet_gift', when: { quest: 'harbor_toll', stage: 'done', owns: 'shell_amulet' } },
          GUARD_PAY,
          { text: 'Nic. Jen ozdoba.', end: true },
        ],
      },
      amulet: {
        text: [
          'Mušle proti moři… Takovej jsem míval. Dej to sem.',
          'Můžeš přes můstek. Kdykoli. A nikomu ani slovo, nebo tě tam hodím sám.',
        ],
        set: ['guard_paid', 'guard_amulet'],
        report: true,
        takes: ['shell_amulet'],
        choices: [GUARD_TEACH, { text: 'Ani slovo.', end: true }],
      },
      amulet_gift: {
        text: [
          'Mušle proti moři… Takovej jsem míval. To je jako pro mě?',
          'Hm. To sis moh ušetřit dvě stě. Zpátky je nedostaneš.',
        ],
        set: 'guard_amulet',
        takes: ['shell_amulet'],
        xp: 15,
        choices: [GUARD_TEACH, { text: 'Není zač.', end: true }],
      },
      paid: {
        text: [
          'Sto… sto padesát… dvě stě. Sedí.',
          'Můžeš přes můstek. Podruhý platit nemusíš, ksichty si pamatuju. A nedělej tam potíže.',
        ],
        set: 'guard_paid',
        report: true,
        handOver: 'harbor_toll',
        choices: [GUARD_TEACH, { text: 'Díky.', end: true }],
      },
      teach: {
        text: [
          'Koukáš na šavli? Ta je na parádu. Když má někdo zůstat ležet, vezmi něco do obou rukou.',
          'Nohy od sebe, váhu do rány. Zadarmo to nebude.',
        ],
        teachBroke: [
          'S tímhle na mě nechoď. Přetáhl by ses a praštil sám sebe.',
          'Běž, něco zažij, něco vydělej. Já se odsud nehnu.',
        ],
        teach: true,
        choices: [{ text: 'Možná jindy.', next: 'passed' }],
      },
      passed: {
        text: ['Tebe už znám. Jdi.'],
        choices: [
          ...GUARD_TOPICS,
          { text: 'Kdo vůbec jsi?', next: 'who' },
          { text: 'Měj se.', end: true },
        ],
      },
    },
  },
};

export function getDialogue(key) {
  return DIALOGUES[key] || null;
}
