// Úkoly v deníku — hlavní příběhová linka (main) a vedlejší úkoly (side): kroky, zápisky a odměny. Úkol hlavní linky má `chapter` (klíč z chapters.js).
// Krok má type (kill, have, craft, visit, reach, read, try, talk, drink, eat, catch, shoot, attune), target (klíč tvora, předmětu, receptu, místa na mapě, nálezu z readings.js, rozhovoru nebo u attune místa z runes.js; u catch vždy fish, tedy jakákoli ryba na prut; u shoot terč, do kterého se má hráč z dálky trefit), count, text a note.
// Úkol s `feedsFire` při předání věcí naplní nejbližší oheň palivem.
// Úkol i krok smí mít `renamed: { when, … }`: texty, které platí místo původních, jakmile platí `when` (hráč už zná jméno postavy).
// Krok smí mít `set` (co si rozhovory zapamatují, když se splní) a `place` (kus na mapě, ke kterému vede značka) a talk `node` (uzel rozhovoru, který krok splní; bere si ho zkouška příběhu).
// `tip` je rada pod právě běžícím krokem v deníku (třeba volitelný rozhovor); po splnění kroku zmizí. `say` řekne postava v bublině, když hráč krok splní (ne když ho přeskočí). Krok se `skippable`
// se přeskočí, když hráč rovnou splní některý další (k pirátovi se dostal jinudy, nebo hledané věci už nese). Přeskočený krok deník ukáže bez zápisu, protože ho hráč nezažil. Krok try splní marný pokus o dveře na závoru (`bar.quest` v katalogu staveb). Krok reach je místo bez stavby: target je jen jeho jméno, `at` buňka [cx, cz] na povrchu a `reach`, na kolik buněk k ní stačí dojít.
// Úkol s after se objeví, až jsou hotové všechny úkoly v seznamu; úkol s giver dá hráči jen postava v rozhovoru (giver = klíč rozhovoru);
// krok eat se splní snědením jídla (food), drink napitím z řeky nebo snědením věci, která hasí žízeň (water).
// Úkol s trigger se objeví až v pravou chvíli: food a water při sebrání takové věci nebo při hladu či žízni pod polovinou, rune_stone při přečtení kapitánovy stránky ve srubu (`trigger` v readings.js), a kdo ji četl dřív, dostane ho s kamenem z truhly.
// Krok have s `anyOf` splní dohromady kterékoli věci ze seznamu (při předání se berou v tomhle pořadí) a `label` je jejich společné jméno v ukazateli.
// Krok have s `worn` počítá i věc nasazenou na postavě. Krok have s `instead` splní i jiná věc `item` (v batohu nebo na sobě), jakmile platí její `when` (hráč už ví, že ji postava chce); `advice` je rada, která v deníku nahradí `tip`, jakmile platí její `when` (jako v rozhovorech).
// Krok kill s `foe` počítá jen tvory, kteří mají v mapě `quest` s klíčem úkolu (i zabité před přijetím), ne celý druh: `name` je jejich jméno, `tint` odstín těla a `keepsake` věc, kterou má u sebe tvor daného stáří (`tier`). Krok have s `keeper` pak vede k němu. Takoví tvorové se po smrti nevracejí.
// Krok kill s `helped` si zapamatuje tuhle věc pro rozhovory, když hráč během kroku (nebo dřív, dokud ho dělí jen kroky se `skippable`) sám zasáhne tvora toho druhu (postava pak ví, jestli pomohl).
export const QUESTS = {
  castaway: {
    kind: 'main',
    chapter: 'prologue',
    title: 'Vyplavený',
    text: 'Moře mě vyplivlo na pláž s prázdnýma rukama. Na severu nad útesem stoupá tenký sloupec kouře. Někde tam hoří oheň, a kde je oheň, bývá člověk.',
    steps: [
      {
        type: 'visit',
        target: 'wayside_ruins',
        skippable: true,
        text: 'Najdi cestu do vnitrozemí',
        note: 'Útes nad pláží je moc strmý, tudy nahoru nevylezu. Mezi stromy stojí zbytky staré kamenné stavby. Kdo je postavil, tu byl dávno před piráty. Za nimi se dá jít dál na západ.',
      },
      {
        type: 'reach',
        target: 'inland_valley',
        skippable: true,
        at: [-25, -4],
        reach: 3,
        text: 'Pokračuj do vnitrozemí',
        note: 'Na rozcestí pod skalami se cesty rozbíhají. Ze západu se ozývá podivné pokřikování a jinde to taky nevypadá bezpečně. Nejlíp bude držet se na sever a vystoupat údolím nahoru, odkud stoupá kouř.',
      },
      {
        type: 'talk',
        target: 'hermit',
        text: 'Vystoupej údolím ke kouři',
        node: 'volavka',
        set: 'hermit_met',
        note: 'U ohně na útesu sedí starý pirát s červeným šátkem. Prý odsud brzy popluje loď Volavka. Hostinský v přístavu o ní ví, ale nejdřív chce něco za to: tabák ze srubu vedle ohně.',
      },
    ],
    reward: { xp: 30 },
  },
  way_home: {
    kind: 'main',
    after: ['castaway'],
    chapter: 'chapter1',
    title: 'Cesta domů',
    text: 'Doma na mě čeká rodina. V přístavu na severozápadě má kotvit Volavka a shání posledního chlapa do posádky. Hostinský o ní prý ví, jen zadarmo nic neřekne.',
    steps: [
      {
        type: 'have',
        target: 'cabin_key',
        count: 1,
        place: 'furniture_key_cabin',
        text: 'Vezmi klíč z kamene u ohně',
        note: 'Klíč ležel na kameni u ohně, přesně jak pirát říkal. Sám se pro něj ani nenatáhl.',
        set: 'cabin_key_taken',
      },
      {
        type: 'have',
        target: 'tobacco',
        count: 1,
        place: 'furniture_stash',
        text: 'Najdi ve srubu tabák pro hostinského',
        tip: 'Srub stojí hned vedle ohně. Tabák je v truhle v patře.',
        note: 'V truhle ležela plechovka pravého tabáku z pevniny. Do víčka jsou vyrytá písmena E. B.',
      },
      {
        type: 'talk',
        target: 'innkeeper',
        node: 'volavka_crew',
        set: ['innkeeper_met', 'innkeeper_tobacco'],
        text: 'Dones tabák hostinskému v přístavu',
        tip: 'Přístav je na severozápadě. Hospoda Rezavá kotva stojí hned za můstkem.',
        note: 'Volavka nikam nepluje. Sedm let leží rozbitá na pláži. Každou jinou loď ale moře vrátilo do hodiny a její lucernu viděli na obzoru hluboko do noci. Něco na ní muselo být jinak.',
      },
      {
        type: 'read',
        target: 'ship_log',
        text: 'Prohledej vrak Volavky',
        tip: 'Vrak leží na jižní pláži, kus na západ od místa, kde mě vyplavilo moře. V písku kolem číhají běsi.',
        say: 'Zelené světlo z majáku…',
        note: 'Volavka už měla pevninu na dohled, než ji moře vzalo zpátky. Tesař Hobbs se utopil a z ostatních nezbyl nikdo. Celou cestu za nimi zeleně svítil maják, ve kterém roky nikdo není. Kdo deník psal, šel zjistit, kdo tam je.',
        set: ['wreck_cleared', 'ship_log_read'],
      },
      {
        type: 'try',
        target: 'lighthouse_door',
        text: 'Dojdi k majáku na útesu',
        tip: 'Maják stojí na útesu na východním pobřeží. Od srubu se dej na východ. Jižně pod majákem mají tábor goblini.',
        say: 'Závora. Zevnitř. A škvírou vidím v podlaze poklop. Ten musí někam vést.',
        note: 'Z majáku zbyla jen půlka, vršek leží dole v moři. Dveře drží zevnitř závora. Škvírou mezi prkny je vidět poklop v podlaze, musí někam vést.',
        skippable: true,
      },
      {
        type: 'reach',
        target: 'lighthouse_cave',
        at: [28, 43],
        reach: 1.5,
        text: 'Najdi jinou cestu do majáku',
        tip: 'Pod majákem je pláž. Zkus se porozhlédnout pod útesem.',
        say: 'Jeskyně. A táhne z ní studený vzduch. Tudy by se dalo dostat pod maják.',
        note: 'Pod útesem je ve skále vchod do jeskyně a táhne z něj studený vzduch. Poklop v majáku by mohl vést právě sem.',
        skippable: true,
      },
      {
        type: 'read',
        target: 'lighthouse_page',
        text: 'Dostaň se jeskyní do majáku',
        note: 'V majáku nemohlo svítit nic. Olej tu není, saze taky ne. U postele sedí kostra s vybledlým červeným šátkem. Zavřela se na závoru před někým, kdo měl být mrtvý.',
      },
      {
        type: 'read',
        target: 'crew_drawing',
        place: 'loot_captain_box',
        set: 'captain_box_open',
        text: 'Prohledej malou truhličku vedle kostry',
        tip: 'Na víčku je E. B., stejně jako na klíči z vraku.',
        say: 'To je přece… Ale ta kostra…',
        note: 'V truhličce byla kresba posádky. Uprostřed stojí kapitán a na krku má červený šátek. Je to ten starý pirát od ohně.',
      },
      {
        type: 'talk',
        target: 'hermit',
        node: 'vow_both',
        set: 'captain_known',
        text: 'Ukaž kresbu starému pirátovi',
        note: 'Starý pirát se jmenuje Elias Blackwood a byl kapitánem Volavky. Je sedm let mrtvý. Vzal kámen, který mu nepatřil, a od té doby moře nikoho nepustí. Kámen leží pod jeho ohněm a on ho nezvedne.',
      },
      {
        type: 'have',
        target: 'sea_stone',
        count: 1,
        place: 'furniture_fire_stone',
        text: 'Vyhrab kámen zpod ohně',
        say: 'To je to světlo…',
        set: 'stone_dug',
      },
      {
        type: 'talk',
        target: 'hermit',
        node: 'calm',
        text: 'Promluv si s kapitánem Blackwoodem',
        note: 'Když jsem kámen zvedl, celý oheň zezelenal. Ostrov už o mně ví. Kapitán ten kámen vzal v noci lidem z bažin, přímo z jejich chrámu. Osadu mají v bažině na severu. Na jihu v rozvalinách u cesty sedává jeden jejich lovec, začnu u něj. Až moře pustí mě, třeba pustí i kapitána.',
      },
    ],
    reward: { xp: 120 },
  },
  find_water: {
    kind: 'side',
    trigger: 'water',
    title: 'Žízeň',
    text: 'Po slané vodě mám v puse sucho. Mořská voda se pít nedá. Musím se napít z řeky, nebo sníst něco šťavnatého.',
    steps: [
      {
        type: 'drink',
        target: 'water',
        text: 'Uhas žízeň',
        note: 'Konečně. Kdybych měl do čeho nabrat vodu, vzal bych si ji s sebou.',
      },
    ],
    reward: { xp: 5 },
  },
  first_meal: {
    kind: 'side',
    trigger: 'food',
    title: 'Hlad',
    text: 'Kručí mi v břiše. Od ztroskotání jsem nic nejedl.',
    steps: [
      {
        type: 'eat',
        target: 'food',
        text: 'Najez se',
        tip: 'Syrové maso je lepší upéct u ohně.',
        note: 'Hned je mi líp. Na prázdný žaludek bych tu dlouho nevydržel.',
      },
    ],
    reward: { xp: 5 },
  },
  rune_sign: {
    kind: 'side',
    trigger: 'rune_stone',
    title: 'Znamení v kameni',
    text: 'Kapitán nechal ve srubu hladký kámen s vyrytým znakem. Stejný znak je prý na zřícenině na skále hned za srubem. On na nic nepřišel. Třeba budu mít víc štěstí.',
    steps: [
      {
        type: 'have',
        target: 'rune_stone',
        count: 1,
        text: 'Seber kámen z truhly',
        tip: 'Leží v truhle v patře srubu, kde byl i kapitánův vzkaz.',
        note: 'Kámen je hladký, těžký a znak v něm je vyrytý až moc přesně. Tohle nikdo neudělal nožem.',
      },
      {
        type: 'attune',
        target: 'cabin',
        text: 'Najdi za srubem zříceninu se stejným znakem',
        tip: 'Kámen měj u sebe a dotkni se jím znaku.',
        say: 'Rozsvítilo se to!',
        note: 'Znak na zřícenině se rozsvítil a ten na mém kameni taky. Když teď kámen držím, vidím to místo před sebou, i když zavřu oči. Mám pocit, že by mě tam dokázal vrátit odkudkoli. Jestli je takových kamenů na ostrově víc, stojí za to je najít.',
      },
    ],
    reward: { xp: 20 },
  },
  hermit_firewood: {
    kind: 'side',
    giver: 'hermit',
    feedsFire: true,
    title: 'Oheň pro starého piráta',
    text: 'Starému pirátovi došlo dřevo na oheň. Prý si pro ně sám dojít nemůže. Slíbil jsem, že nějaké přinesu.',
    renamed: {
      when: { has: 'captain_known' },
      title: 'Oheň pro kapitána Blackwooda',
      text: 'Kapitánu Blackwoodovi došlo dřevo na oheň. Sám si pro ně dojít nemůže. Slíbil jsem, že nějaké přinesu.',
    },
    steps: [
      { type: 'have', target: 'wood', count: 5, keep: true, text: 'Nasbírej suché dřevo' },
      {
        type: 'talk',
        target: 'hermit',
        text: 'Odnes dřevo starému pirátovi',
        note: 'Dřevo jsem do ohně naskládal já. Pirát se jen díval, jak chytá, a dlouho nic neříkal.',
        renamed: {
          when: { has: 'captain_known' },
          text: 'Odnes dřevo kapitánu Blackwoodovi',
          note: 'Dřevo jsem do ohně naskládal já. Kapitán se jen díval, jak chytá, a dlouho nic neříkal.',
        },
      },
    ],
    reward: { xp: 30, items: { gold: 15 } },
  },
  cook_stew: {
    kind: 'side',
    giver: 'cook',
    title: 'Něco jinýho než ryby',
    text: 'Bručoun už ryby nemůže ani cítit. Chce uvařit pořádný guláš a potřebuje na něj hodně masa, bylinky, houby a vejce Koa\'tiki, těch přerostlých ptáků. Svá hnízda prý hlídají a návštěvy nemají rádi.',
    steps: [
      { type: 'have', target: 'meat', count: 8, keep: true, text: 'Sežeň syrové maso' },
      { type: 'have', target: 'herb', count: 2, keep: true, text: 'Natrhej léčivé byliny' },
      { type: 'have', target: 'mushroom_tan', count: 2, keep: true, text: 'Nasbírej hnědé houby' },
      { type: 'have', target: 'koa_egg', count: 4, keep: true, text: 'Ukradni vejce z hnízd Koa\'tiki' },
      {
        type: 'talk',
        target: 'cook',
        text: 'Odnes suroviny Bručounovi',
        note: 'Bručoun všechno hodil do kotlíku a poprvé za celou dobu se usmál. Ukázal mi, jak se guláš dělá: v kokosové misce u ohně.',
      },
    ],
    reward: { xp: 60, recipes: ['meat_stew'] },
  },
  hermit_rats: {
    kind: 'side',
    giver: 'hermit',
    title: 'Krysy u srubu',
    text: 'Starý pirát u ohně si stěžuje na hryzokrysy. V noci si sedají kolem ohniště a jenom na něj koukají. Slíbil jsem, že je trochu prořídím.',
    renamed: {
      when: { has: 'captain_known' },
      text: 'Kapitán Blackwood si stěžuje na hryzokrysy. V noci si sedají kolem ohniště a jenom na něj koukají. Slíbil jsem, že je trochu prořídím.',
    },
    steps: [
      { type: 'kill', target: 'gnaw_rat', foe: { name: 'Otravná hryzokrysa', tint: [1, 0.66, 0.5] }, count: 5, text: 'Zabij otravné hryzokrysy', tip: 'Potulují se kolem srubu nad útesem. Obyčejné hryzokrysy odjinud se nepočítají.' },
      {
        type: 'talk',
        target: 'hermit',
        text: 'Vrať se za starým pirátem',
        note: 'Kolem ohně je klid. Pirát mě poslal pro pár zlatých, které měl schované v povaleném sudu.',
        renamed: {
          when: { has: 'captain_known' },
          text: 'Vrať se za kapitánem Blackwoodem',
          note: 'Kolem ohně je klid. Kapitán mě poslal pro pár zlatých, které měl schované v povaleném sudu.',
        },
      },
    ],
    reward: { xp: 40, items: { gold: 50 } },
  },
  kaimo_hunt: {
    kind: 'side',
    giver: 'kaimo',
    title: 'Lov s Kaimem',
    text: 'Kaimo, lovec z rozvalin u cesty, jde lovit Koa\'tiki k jejich hnízdům na skalách. Prý to zvládne sám, ale druhý pár očí se hodí. Půjdu s ním a budu mu krýt záda, jen nemám mezi ptáky vbíhat bezhlavě. Když opravdu pomůžu, Kaimo to ocení.',
    steps: [
      { type: 'reach', target: 'koa_nests', at: [-12, -13], reach: 3, skippable: true, text: 'Dojdi za Kaimem k hnízdům Koa\'tiki' },
      { type: 'kill', target: 'koa_tiki', count: 3, helped: 'kaimo_hunt_helped', text: 'Ulovte Koa\'tiki' },
      {
        type: 'talk',
        target: 'kaimo',
        text: 'Vrať se za Kaimem k ohni v rozvalinách',
        note: 'Kaimo šel na Koa\'tiki první a bojoval, jako by tančil. Nabídl, že mě naučí pořádně zacházet se zbraní.',
      },
    ],
    reward: { xp: 25 },
  },
  deckhand_furs: {
    kind: 'side',
    giver: 'deckhand',
    title: 'Zima na lehátku',
    text: 'Ukecanec spí v kempu venku na lehátku a v noci se klepe zimou. Jedinou deku si zabral Bručoun. Chce pár kůží, aby si ušil pořádnou přikrývku.',
    steps: [
      { type: 'have', target: 'leather', count: 3, keep: true, text: 'Sežeň kůže', tip: 'Kůži mívají divoká prasata v lesích. Občas se prý válí i v truhlách.' },
      {
        type: 'talk',
        target: 'deckhand',
        text: 'Odnes kůže Ukecancovi',
        note: 'Ukecanec si kůže hned přehodil přes ramena a celý večer mluvil o tom, jak teď konečně vyspí. Bručoun prý chrápe dál.',
      },
    ],
    reward: { xp: 45, items: { gold: 20, cooked_fish: 2 } },
  },
  deckhand_rod: {
    kind: 'side',
    giver: 'deckhand',
    title: 'První zásek',
    text: 'Ukecanec mi ukázal, jak ze dvou klacků, provázku a mušle udělat rybářský prut. Prý na tom chytal už jeho děda, a ten měl jen jednu ruku a půl trpělivosti.',
    steps: [
      { type: 'have', target: 'fishing_rod', count: 1, worn: true, text: 'Vyrob si rybářský prut', tip: 'Recept je ve výrobě (V). Mušle leží na plážích, provázek se plete z palmových listů.' },
      {
        type: 'catch',
        target: 'fish',
        count: 3,
        text: 'Nachytej ryby',
        tip: 'Vezmi prut do ruky a hledej na hladině kruhy, tam je hejno. Klikni na ně, a až splávek zmizí celý, klikni znovu. Pak drž tlačítko a jeď myší po směru šipek. Když vlasec zčervená, povol.',
        note: 'Prut drží pohromadě. Nahodit z mola u kempu by šlo i poslepu, ryby tam plavou skoro pod nohama.',
      },
      {
        type: 'talk',
        target: 'deckhand',
        text: 'Pochlub se Ukecancovi',
        note: 'Ukecanec měl větší radost než já. Prozradil mi, z čeho dělá návnadu. Bručounovi jsem ale slíbil, že nebudu chodit pro maso k němu.',
      },
    ],
    reward: { xp: 60, recipes: ['fishing_bait'], items: { fishing_bait: 6 } },
  },
  deckhand_giant: {
    kind: 'side',
    giver: 'deckhand',
    title: 'Ryba velká jako člun',
    text: 'V jezeře u rybářského kempu prý žije obryně, které Ukecanec říká Stará Bába. Utrhla mu tři háčky a jednou i kalhoty. Bere jen na návnadu, a jen když není ostré denní světlo.',
    steps: [
      { type: 'have', target: 'giant_fish', count: 1, keep: true, text: 'Chyť Starou Bábu v jezeře u kempu', tip: 'Měj u sebe návnadu a nahazuj za svítání, za soumraku, v noci nebo za deště. Tahá hodně, povoluj včas.' },
      {
        type: 'talk',
        target: 'deckhand',
        text: 'Ukaž rybu Ukecancovi',
        note: 'Ukecanec na ni chvíli koukal a ani nemluvil. To se mu prý stalo poprvé v životě. Pak ji pustil zpátky. Obryně má u jezera klid a on konečně pravdu.',
      },
    ],
    reward: { xp: 160, items: { gold: 60, black_pearl: 1 } },
  },
  lounger_rum: {
    kind: 'side',
    giver: 'lounger',
    title: 'Žízeň na hlídce',
    text: 'Povaleč u zátoky za přístavem prý drží hlídku a vyhlíží plachtu. Na hlídce má ale hroznou žízeň. Do hospody ho nepustí a na dluh mu už nikdo nenalije. Poslal mě za Bručounem do rybářského kempu.',
    steps: [
      { type: 'talk', target: 'cook', skippable: true, text: 'Zeptej se Bručouna na rum', tip: 'Rybářský kemp je po pláži na jihovýchod od Povalečovy zátoky.' },
      { type: 'have', target: 'rum', count: 3, keep: true, text: 'Sežeň tři láhve rumu', tip: 'Bručoun ráno doplní jen dvě láhve. Rum se občas válí i v truhlách.' },
      {
        type: 'talk',
        target: 'lounger',
        text: 'Odnes rum Povalečovi',
        note: 'Povaleč jednu láhev otevřel hned a zbytek zahrabal do písku „na horší časy“. Od té doby se mnou mluví jako s kamarádem.',
      },
    ],
    reward: { xp: 40 },
  },
  harbor_toll: {
    kind: 'side',
    giver: 'guard',
    title: 'Cesta do přístavu',
    text: 'U můstku před přístavem stojí Skála a vybírá clo. Dvě stě zlatých, a ne o měďák míň. Hostinský prý nechce v přístavu žebráky.',
    steps: [
      {
        type: 'have', target: 'gold', count: 200, keep: true, instead: { item: 'shell_amulet', when: { has: 'guard_secret' } }, text: 'Sežeň, co po tobě Skála chce',
        tip: 'Zlato bývá v truhlách, dostaneš ho za pomoc lidem na ostrově a něco vynese i prodej věcí. A někdo v okolí možná Skálu zná líp.',
        advice: { when: { has: 'guard_secret' }, text: 'Povaleč radí amulet z mušlí. Skála je pověrčivý a vezme ho místo zlata.' },
      },
      {
        type: 'talk',
        target: 'guard',
        text: 'Vyřiď to se Skálou u můstku',
        note: 'Skála mě pustil přes můstek. Podruhé už po mně nic chtít nebude.',
      },
    ],
    reward: { xp: 40 },
  },
  hunter_target: {
    kind: 'side',
    giver: 'hunter',
    title: 'První zásah',
    text: 'Poštolka tvrdí, že dupu jako kanec. Dokud netrefím její slaměné terče, nepustí mě na nic, co má nohy.',
    steps: [
      { type: 'have', target: 'bow', count: 1, worn: true, text: 'Sežeň si luk', tip: 'Jeden ti prodá Poštolka. Vyrobíš ho i sám u ponku z klacků a provazu.' },
      {
        type: 'shoot',
        target: 'furniture_archery_target',
        place: 'furniture_archery_target',
        count: 5,
        text: 'Tref slaměné terče',
        tip: 'Stoupni si aspoň osm metrů od terče a namiř přímo na něj. Šípy se dají vytáhnout a použít znovu.',
      },
      {
        type: 'talk',
        target: 'hunter',
        text: 'Vrať se k Poštolce',
        note: 'Pětkrát jsem trefil slámu. Poštolka uznala, že sláma je mrtvá. Od ní je to skoro poklona.',
      },
    ],
    reward: { xp: 50, items: { arrow: 20 } },
  },
  hunter_boar: {
    kind: 'side',
    giver: 'hunter',
    title: 'Po stopách kance',
    text: 'Z rokle na louku chodí kanec, kterému Poštolka říká Párač. Přeryl jí dráhu k terčům a jednou i postel. Mám ho najít po stopách.',
    steps: [
      { type: 'reach', target: 'boar_track_gorge', skippable: true, at: [-50, 93], reach: 2, text: 'Najdi stopy za roklí', say: 'Tady prošel. Míří na jih, dolů ke stráni.', tip: 'Z dráhy k terčům se dej na jih.' },
      { type: 'reach', target: 'boar_track_slope', skippable: true, at: [-52, 84], reach: 2, text: 'Sleduj stopy po stráni', say: 'Zem je ještě vlhká. Musí být blízko louky.' },
      { type: 'reach', target: 'boar_track_meadow', skippable: true, at: [-58, 77], reach: 2, text: 'Sleduj stopy na louku', say: 'Tady se otočil. Stopy vedou zpátky ke stráni a nahoru na skálu nad loukou.' },
      { type: 'kill', target: 'wild_boar', foe: { name: 'Párač', tint: [0.6, 0.5, 0.46] }, count: 1, text: 'Ulov Párače', tip: 'Drží se nahoře na zarostlé skále, na východ od posledních stop. Vylezeš tam od severu, ze stráně. Vydrží hodně, tak střílej z dálky a jeho výpadu uhni do strany.' },
      {
        type: 'talk',
        target: 'hunter',
        text: 'Řekni Poštolce, že je po Páračovi',
        note: 'Poštolka chvíli mlčela a pak řekla, že tu bude ticho. Neznělo to úplně vesele. Zdá se, že jí ten kanec bude trochu chybět.',
      },
    ],
    reward: { xp: 90, items: { gold: 45, leather: 2 } },
  },
  hunter_quiver: {
    kind: 'side',
    giver: 'hunter',
    title: 'Ztracený toulec',
    text: 'Poštolka nechala v jeskyni pod skálou u jezera svůj starý toulec. Prý se tam pro něj nevrátí. Prý ne proto, že by se bála.',
    steps: [
      { type: 'have', target: 'lost_quiver', count: 1, keep: true, place: 'furniture_lost_quiver', text: 'Najdi toulec v jeskyni u jezera', tip: 'Zarostlý vchod je ve skále na severním břehu jezera. Vezmi si pochodeň, uvnitř je tma.' },
      {
        type: 'talk',
        target: 'hunter',
        text: 'Vrať toulec Poštolce',
        note: 'Poštolka toulec dlouho otáčela v ruce. Dostala ho od otce. Mně dala za odměnu jiný, úplně nový.',
      },
    ],
    reward: { xp: 60, items: { quiver: 1, gold: 20 } },
  },
  wreck_devils: {
    kind: 'side',
    giver: 'salvager',
    title: 'Pláž plná kusadel',
    text: 'Tesař Tříska chce z vraku na pláži prkna. Jenže v písku kolem lodi žijí běsi a ten nejstarší mu spolkl kladivo. Slíbil jsem, že pláž trochu pročistím a kladivo z něj dostanu.',
    steps: [
      { type: 'kill', target: 'sand_devil', foe: { name: 'Vrakový běs', tint: [0.52, 0.8, 0.68], keepsake: { tier: 'elder', item: 'carpenter_hammer' } }, count: 5, text: 'Zabij vrakové běsy', tip: 'Drží se zahrabaní v písku na pláži pod táborem a kolem vraku. Vylezou, až když jsi skoro u nich. Ostří na ně platí líp než kyj. Kladivo má v sobě ten nejstarší.' },
      { type: 'have', target: 'carpenter_hammer', keeper: true, keep: true, text: 'Najdi kladivo ve starém vrakovém běsovi', say: 'Našel jsem kladivo. Uvnitř běsa. Tohle nikomu vyprávět nebudu.', tip: 'Starého vrakového běsa zabij a prohledej. Kdyby jeho tělo zmizelo, zbude po něm na pláži uzlík.' },
      {
        type: 'talk',
        target: 'salvager',
        text: 'Vrať kladivo Třískovi',
        note: 'Tříska si kladivo vzal dvěma prsty a dal mi za něj prkna, lano a pár zlatých. Prý se teď bude bát už jenom v noci.',
      },
    ],
    reward: { xp: 70, items: { gold: 35, plank: 4, rope: 2 } },
  },
  lookout_meals: {
    kind: 'side',
    giver: 'lookout',
    title: 'Drobkův velký hlad',
    text: 'Pirátům v táboře u vraku prý běsi sežrali všechny zásoby. Drobkovi kručí v břiše tak, že to musí slyšet i na pláži. Slíbil jsem mu tři teplá jídla.',
    steps: [
      { type: 'have', target: 'cooked_meat', anyOf: ['roast_mushroom', 'cooked_egg', 'cooked_fish', 'cooked_meat', 'meat_stew', 'pirate_skewer', 'scrambled_eggs', 'fish_soup', 'berry_meat', 'berry_pie', 'rat_tail_skewer', 'glow_soup'], label: 'Teplé jídlo', count: 3, keep: true, text: 'Sežeň tři teplá jídla', tip: 'Drobek sní cokoli upečeného nebo uvařeného: maso, rybu, vejce, houby i guláš. Klidně každé jiné.' },
      {
        type: 'talk',
        target: 'lookout',
        text: 'Odnes jídlo Drobkovi',
        note: 'Drobek snědl všechno na posezení a pak se s plnou pusou přiznal, že zásoby nesežrali běsi, ale on. Tříska o tom neví.',
      },
    ],
    reward: { xp: 45, items: { gold: 20 } },
  },
  morgana_brew: {
    kind: 'side',
    giver: 'morgana',
    title: 'Přísady do kotle',
    text: 'Čarodějnici ve skále došly přísady a kotel prý nemá rád, když vaří naprázdno. Chce byliny, svítící houby a želví krunýř. Na co to bude, mi říct nechtěla.',
    steps: [
      { type: 'have', target: 'herb', count: 4, keep: true, text: 'Natrhej léčivé byliny' },
      { type: 'have', target: 'mushroom_glow', count: 5, keep: true, text: 'Nasbírej svítivé houby', tip: 'Nejlíp jsou vidět v noci.' },
      { type: 'have', target: 'turtle_shell', count: 1, keep: true, text: 'Sežeň želví krunýř', tip: 'Kajmanky žijí u vody severně od domu ve skále. Koušou.' },
      {
        type: 'talk',
        target: 'morgana',
        text: 'Odnes přísady do domu ve skále',
        note: 'Morgana hodila do kotle všechno najednou, i s krunýřem. Kotel zabublal a ona pokývala, jako by jí odpověděl.',
      },
    ],
    reward: { xp: 45, items: { scroll_sixth_sense: 1, gold: 25 } },
  },
  morgana_toads: {
    kind: 'side',
    giver: 'morgana',
    title: 'Kvákání pod okny',
    text: 'Morgana si stěžuje na Kvakouny. Stahují se čím dál blíž k jejímu domu, plivou jed a v noci kvákají, že neslyší vlastní kotel. Mám jich pár zabít.',
    steps: [
      { type: 'kill', target: 'poison_toad', foe: { name: 'Ukvákaný Kvakoun', tint: [1, 0.7, 0.42] }, count: 3, text: 'Zabij ukvákané Kvakouny', tip: 'Drží se severně od domu ve skále. Uhýbej jejich plivancům, jed pálí i na zemi.' },
      {
        type: 'talk',
        target: 'morgana',
        text: 'Vrať se do domu ve skále',
        note: 'Kvakouni podle Morgany před něčím utíkali. Kosti jí třikrát po sobě ukázaly to samé: prázdné místo, kde má něco ležet. Víc mi neřekla.',
      },
    ],
    reward: { xp: 50, items: { scroll_fire_arrow: 1, gold: 30 } },
  },
};

export const QUEST_KEYS = Object.keys(QUESTS);

export function questStepTarget(key, step) {
  return step.foe ? key : step.target;
}

export function questStepItems(step) {
  return step.anyOf || [step.target];
}

export function questStepNeed(step) {
  return Number.isFinite(step && step.count) && step.count > 0 ? Math.floor(step.count) : 1;
}
