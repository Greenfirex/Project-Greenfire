// Ručně psané texty wiki: popisy postav, rady k úkolům, tipy na tvory a místa. Čísla sem nepatří, ta se berou ze hry.
// Kde je v textu potřeba hodnota ze hry, je místo ní ${…} z parametru `h` (hodnoty připravuje build.mjs).
export const postavy = (h) => ({
  pirate_hermit: {
    role: 'Muž u ohně nad útesem',
    kde: 'U ohniště vedle opuštěného pirátského srubu, na útesu nad pláží, kde hra začíná.',
    o: [
      'První člověk, který tě na ostrově uvítá. Kouř z jeho ohně je vidět už z pláže. Plul pod černou vlajkou, dokud ho moře nevyplivlo tady. Jméno po něm už dlouho nikdo nechtěl.',
      'Řekne ti o lodi Volavka a pošle tě s tabákem za hostinským. Od ohně se nehne a do srubu nechodí.',
    ],
    tipy: ['Klíč od srubu leží na plochém kameni u jeho ohně.', 'Během kapitoly se za ním vracej. Na to, co najdeš, má vždycky odpověď.', 'O krysách se rozpovídá, až mu přineseš dřevo na oheň.'],
    tajemstvi: ['Je to Elias Blackwood, kapitán Volavky, a je sedm let mrtvý. Jeho kostra sedí v majáku.', 'Kámen, který vzal lidem z bažin z chrámu, leží pod jeho ohněm. Sám ho nezvedne.'],
  },
  pirate_innkeeper: {
    role: 'Pán hospody Rezavá kotva',
    kde: 'Za pultem hospody v pirátském přístavu, ve dne i v noci.',
    o: [
      'Zadarmo neřekne ani dobrý den. Ví o každé lodi, která se kdy pokusila odplout, a o každém dluhu ve své hospodě.',
      'Sedm let kouří seno, protože tabák na ostrově neroste.',
    ],
    tipy: ['Bez dárku ti o Volavce nic neřekne. Přines mu tabák ze srubu.', 'Do přístavu tě nejdřív musí pustit Skála.'],
    tajemstvi: ['Volavka nikam nepluje. Sedm let leží rozbitá na pláži, ale jako jediná loď se dostala dál než za obzor.'],
  },
  old_hunter: {
    role: 'Samotářská lovkyně a učitelka střelby z luku',
    kde: 'Rokle severovýchodně od přístavu. Přes den je u ohně, v noci spí ve svém srubu.',
    o: [
      'Slyší tě dřív, než ji uvidíš. Žije sama, střílí na slaměné terče a o hosty zrovna nestojí.',
      'Naučí tě střílet z luku, prodá ti šípy a vykoupí kůže, peří a trofeje z lovu.',
    ],
    tipy: ['Nech si od ní poradit, kde se dobře loví. Ví i o jeskyni u jezera.', 'Kůže a trofeje u ní prodáš líp než jinde.'],
  },
  pirate_cook: {
    role: 'Kuchař a obchodník v rybářském kempu',
    kde: 'Rybářský kemp u jezera, severozápadně od srubu.',
    o: [
      'Mručivý kuchař, kterému ryby lezou krkem. Ráno ryba, večer ryba, ve snu ryba. Rady rozdává zadarmo, jídlo ne.',
      'Prodává jídlo, návnadu a drobnosti do výpravy. Zásoby i zlaťáky se mu doplní každé ráno.',
    ],
    tipy: ['Ryby, maso, kokosy, byliny, vejce a hnědé houby vykupuje dráž než ostatní věci.', 'Rumu mívá na den jen pár lahví, na Povalečův úkol proto nejspíš nestačí jedna návštěva.'],
    tajemstvi: ['Za suroviny na guláš tě naučí jeho recept.'],
  },
  pirate_deckhand: {
    role: 'Rybář, který se nikdy neodmlčí',
    kde: 'Rybářský kemp u jezera. Ráno a odpoledne sedává s prutem na břehu, v noci spí na lehátku.',
    o: [
      'Bručounův mladší společník a jeho pravý opak. Mluví o rybách, o počasí a hlavně o Staré Bábě, obryni, která mu utrhla tři háčky a jedny kalhoty.',
      'Od něj se naučíš rybařit. Nikdo jiný recept na prut nemá.',
    ],
    tipy: ['Začni u něj brzy. Prut znamená jídlo i stálý příjem, protože ryby vykupuje Bručoun.'],
    tajemstvi: ['Když mu Starou Bábu opravdu přineseš, pustí ji zpátky do vody. Neměl by pak o čem vyprávět.'],
  },
  pirate_lounger: {
    role: 'Věčná hlídka, která vyhlíží plachtu',
    kde: 'Písečná zátoka jihovýchodně od pirátského přístavu.',
    o: [
      'Sedm let sedí v písku a čeká na loď. Do hospody ho nepustí, protože tam dluží pár lahví. Nebo pár desítek.',
      'Zná každého v okolí a ví víc, než na kolik vypadá.',
    ],
    tipy: ['Než zaplatíš Skálovi u můstku, zastav se nejdřív tady. Může se to vyplatit.'],
    tajemstvi: [
      'Lodě prý na obzoru vídá. Pokaždé se otočí, jako by narazily do zdi, kterou nikdo nevidí.',
      'Když mu doneseš rum a už ses potkal se Skálou, prozradí ti, na co je Skála slabý, a naučí tě vyrobit amulet z mušlí.',
    ],
  },
  pirate_guard: {
    role: 'Výběrčí cla u můstku do přístavu',
    kde: 'Můstek na východní straně pirátského přístavu. Stojí tam ve dne i v noci.',
    o: [
      'Velký jako vrata a řečí šetří. Hostinský prý v přístavu nechce žebráky, takže kdo chce projít, platí.',
      'Jakmile tě jednou pustí, má v paměti tvůj obličej a podruhé už nic nechce. Pak tě za úplatu naučí zacházet s obouručními zbraněmi.',
    ],
    tipy: ['Po můstku kolem něj neproklouzneš, zastoupí ti cestu.', 'Zaplatit zlatem není jediná možnost. Zeptej se v okolí.'],
    tajemstvi: [
      'Je pověrčivý a bojí se moře. Svůj ochranný amulet ztratil a nový z mušlí vezme místo zlata.',
      `Když mu amulet dáš až po zaplacení, zlato ti nevrátí, ale získáš ${h.amuletXp} zkušeností.`,
    ],
  },
  pirate_salvager: {
    role: 'Bojácný tesař z tábora u vraku',
    kde: 'Tábor u vraku, nad pláží na jihozápadním pobřeží.',
    o: [
      'Vidí dole na pláži dubová prkna, kování a trámy, a bojí se k nim sejít. V písku kolem vraku totiž žijí píseční běsi a ten nejstarší mu spolkl kladivo.',
      'Do přístavu se chce vrátit jako pán s dobrým dřevem, ne jako ten, kdo dluží za večeři.',
    ],
    tipy: ['Po splnění úkolu ho ve dne najdeš přímo u vraku. Buší do trupu a mumlá si pro sebe.'],
    tajemstvi: ['Zásoby v táboře mu nesežrali běsi. Když mu řekneš, co ti prozradil Drobek, strhne se hádka, kterou si můžeš poslechnout.'],
  },
  pirate_lookout: {
    role: 'Třískův věčně hladový parťák',
    kde: 'Tábor u vraku, hned vedle Třísky.',
    o: [
      'Říkají mu Drobek, protože po něm žádný nezbude. Myslí na jídlo ve dne i v noci a z každé řeči k němu nakonec dojde.',
      'Ve vraku už byl. Hledal kuchyň a našel mokré suchary.',
    ],
    tipy: [`Když je pláž čistá, nosí ve dne bedny od vraku do tábora. Vejde se jich tam ${h.beden} a každé ráno pár ubude.`, 'O písečných běsech ví, co na ně platí.'],
    tajemstvi: [
      'Zásoby snědl on, v noci a sám. Přizná se s plnou pusou, až mu přineseš teplé jídlo.',
      'Slíbíš-li mu mlčení, dá ti láhev rumu. Když to přesto řekneš Třískovi, bude na tebe uražený.',
    ],
  },
  native_hunter: {
    role: 'Lovec z osady na kůlech',
    kde: 'Rozvaliny u cesty, kousek od pláže, na které jsi ztroskotal.',
    o: [
      'Odešel ze své osady v bažině, protože starší vyprávějí o předcích každý jinak a on chce vědět, jak to bylo doopravdy. Hledá odpovědi ve znacích na starých kamenech.',
      'Mluví lámaně, ale jasně. Pirátům nevěří, s výjimkou starého piráta u ohně, který mu dal sůl a nic za to nechtěl.',
    ],
    tipy: ['Na lov tě pozve ve chvíli, kdy se s ním loučíš.', 'Po společném lovu tě naučí zacházet s jednoručními zbraněmi. Je to nejbližší učitel boje.'],
    tajemstvi: ['Na kamenech v rozvalinách je slunce a voda, stejné znaky jako na velkém chrámu v bažině. Předkové tam kdysi odešli a nikdo neví proč.'],
  },
  native_sentry: {
    role: 'Stráž u lávek do osady na kůlech',
    kde: 'Dvě lávky přes vodu kolem osady v severní bažině: západní a jihovýchodní.',
    o: ['U každé lávky stojí ve dne i v noci dva lovci a cizí do osady nepouštějí. Kdo to zkusí, dívá se na hroty oštěpů.'],
    tipy: ['Násilím ani po zlém neprojdeš. Nejdřív dokonči Cestu domů.'],
  },
  morgana: {
    role: 'Čarodějnice z domu ve skále',
    kde: 'Dům čarodějnice ve skále, na západní straně ostrova.',
    o: [
      'Kdysi se plavila s piráty, léčila jim horečky a před každou plavbou házela kosti. Pak se jim přestalo líbit, co kosti říkají.',
      'Dům si postavila z kusu lodní zádi. Radí se s kotlem a prodává svitky a léčivé masti.',
    ],
    tipy: ['Svitky u ní koupíš i bez úkolů.', 'Byliny, houby, krunýře, žlázy a růžky kvakounů, vejce a popsané kosti vykupuje nejlíp na ostrově.', 'O Kvakounech promluví, až jí naplníš kotel.'],
    tajemstvi: ['Kosti jí třikrát po sobě ukázaly prázdné místo, kde má něco ležet. Ostrov to prý hledá a nedá pokoj, dokud to nenajde.'],
  },
});

export const ukoly = (h) => ({
  castaway: { jak: 'Začne sám hned po ztroskotání.', rady: ['První dva kroky jsou jen ukazatele. Když dojdeš ke kouři jinudy, přeskočí se.', 'V rozvalinách u cesty potkáš Kaima. Zeptej se ho na cestu, poradí ti a varuje před gobliny na západě.'] },
  way_home: {
    jak: 'Naváže na úkol Vyplavený.',
    rady: ['Klíč od srubu leží na plochém kameni u ohně, tabák v truhle v patře srubu.', 'Do přístavu tě přes můstek nepustí Skála, dokud se s ním nevyrovnáš (viz Cesta do přístavu).', 'Ve vraku prohledej hromadu prken v podpalubí. Dřív než po rozhovoru s hostinským v ní nic nenajdeš.', 'Dveře majáku zvenku neotevřeš. Hledej jeskyni pod útesem.'],
    prozrazeni: ['Poklop v majáku povolí, až když si přečteš lodní deník Volavky.', 'Kostra v majáku je starý pirát od ohně. Ukaž mu kresbu z truhličky a vyhrab kámen zpod jeho ohniště.'],
    cteni: ['ship_log', 'lighthouse_page', 'crew_drawing'],
  },
  find_water: { jak: 'Objeví se, když dostaneš žízeň nebo sebereš něco šťavnatého.', rady: ['Napij se z řeky. Mořská voda se pít nedá.'] },
  first_meal: { jak: 'Objeví se, když dostaneš hlad nebo sebereš něco k jídlu.', rady: ['Počítá se jakékoli jídlo, i to nasbírané cestou.'] },
  rune_sign: { jak: 'Přečti si kapitánovu stránku ve srubu.', rady: ['Zřícenina s runou stojí na skále hned za srubem.', 'Po splnění se můžeš kamenem přenášet zpátky k rozsvíceným znamením.'], cteni: ['cabin_page'] },
  hermit_firewood: { jak: 'Řekni starému pirátovi, že mu skomírá oheň.', rady: ['Suché dřevo leží v houští a na pláži, sekeru na něj nepotřebuješ.', 'Otevře ti cestu k úkolu Krysy u srubu.'] },
  hermit_rats: { jak: 'Nejdřív přines dřevo na oheň, pak se zeptej, jestli spal.', rady: ['Úkolové krysy poznáš podle zlaté značky, jména a zrzavějšího odstínu.', 'Počítají se i ty, které jsi zabil dřív, než jsi úkol dostal.'] },
  cook_stew: { jak: 'Zeptej se Bručouna, co to vaří.', rady: ['Vejce jsou v hnízdech Koa\'tiki. Ptáci je brání a pronásledují zloděje daleko.', 'Maso padá z prasat, ptáků i krys.', 'Odměnou je recept na guláš.'] },
  kaimo_hunt: {
    jak: 'Potkej Kaima v rozvalinách u cesty a rozluč se s ním. Na lov tě pozve sám.',
    rady: ['Nech Kaima jít první a mezi ptáky nevbíhej.', 'Kopí na Koa\'tiki platí líp než klacek.'],
    prozrazeni: [`Záleží na tom, jestli ses do boje zapojil. Za pomoc získáš ${h.lovPomoc} zkušeností navíc, za prázdná hnízda ${h.lovPrazdny} a za pouhé dívání nic.`, 'Učit tě Kaimo začne ve všech případech.'],
  },
  deckhand_furs: { jak: 'Řekni Ukecancovi, že vypadá, že mu něco chybí.', rady: ['Kůže padají z divokých prasat, ze starých kanců nejjistěji.', 'Když prase hrabe nohou, chystá se vyrazit. Uskoč do strany.'] },
  deckhand_rod: { jak: 'Požádej Ukecance, ať tě naučí rybařit.', rady: ['Recept na prut dostaneš už při rozhovoru.', 'Nahazuj jen do kruhů na hladině, jinde ryby nejsou.', 'Naučíš se i výrobu návnady.'] },
  deckhand_giant: { jak: 'Nejdřív splň První zásek, pak se zeptej na obří rybu.', rady: ['Musíš mít návnadu a nahazovat v jezeře u kempu.', 'Bere za svítání, za soumraku, v noci nebo za deště.', 'Vlasec povoluj včas, silou ji nepřetáhneš.'], prozrazeni: ['Ukecanec ji nakonec pustí zpátky.'] },
  lounger_rum: { jak: 'Zeptej se Povaleče, jestli nemá sucho v krku.', rady: ['Rum prodává Bručoun v rybářském kempu, ale denně ho má jen pár lahví.', 'Jednu láhev můžeš dostat i od Drobka v táboře u vraku.', 'Máš-li rum už u sebe, předáš ho hned.'], prozrazeni: ['Povaleč ti za to poradí, jak přejít přes Skálu bez placení.'] },
  harbor_toll: {
    jak: 'Oslov Skálu u můstku před přístavem.',
    rady: ['Zlato získáš z úkolů, z truhel a prodejem.', 'Za můstkem je hospoda Rezavá kotva, kam vede hlavní příběh.'],
    prozrazeni: ['Druhá cesta: potkej Skálu, splň Povalečovi Žízeň na hlídce a zeptej se ho, jak přes Skálu. Naučí tě amulet z mušlí a Skála ho vezme místo zlata.'],
  },
  hunter_target: { jak: 'Zeptej se Poštolky, jestli tě vezme na lov.', rady: ['Deset šípů dostaneš hned, luk si musíš koupit nebo vyrobit.', 'Zásah se počítá jen z osmi metrů a dál.', 'Šípy zabodnuté v terči sebereš, když k němu dojdeš.'] },
  hunter_boar: { jak: 'Nejdřív splň První zásah, pak se Poštolky zeptej, co dál.', rady: ['Stopy vedou z rokle na jih, po stráni a na louku. Párač je ale na zarostlé skále nad ní, vylezeš tam ze stráně.', 'Párač má zdraví a sílu starého kance. Sežeň si dost šípů.', 'Kdo ho uloví dřív, než úkol dostane, má splněno.'] },
  hunter_quiver: { jak: 'Zeptej se Poštolky, jestli jí něco nechybí.', rady: ['Jezerní sluj má zarostlý vchod na severním břehu jezera u lovecké louky.', 'Když toulec najdeš dřív, předáš ho rovnou.'], prozrazeni: ['Toulec leží v první síni kousek od staré kostry.'] },
  wreck_devils: {
    jak: 'Zeptej se Třísky, proč pořád kouká na pláž.',
    rady: ['Vrakoví běsi jsou zahrabaní v písku a vylezou, až když jsi skoro u nich.', 'Ostří na ně platí líp než kyj.', 'Jeden z nich je starý a mnohem silnější. Nech si ho nakonec.', 'Zabití běsi se už nevrátí.'],
    prozrazeni: ['Kladivo má v sobě ten starý. Kdyby jeho tělo zmizelo, zbude po něm na pláži uzlík.', 'Po splnění Tříska buší do vraku a Drobek nosí bedny do tábora.'],
  },
  lookout_meals: { jak: 'Zeptej se Drobka, jestli mu kručí v břiše.', rady: ['Každé jídlo může být jiné. Stačí i opečené houby.', 'Máš-li tři teplá jídla u sebe, předáš je rovnou.'], prozrazeni: ['Drobek přizná, že zásoby snědl sám. Slib mu mlčení a dá ti láhev rumu.', 'Prozradit to Třískovi můžeš i potom.'] },
  morgana_brew: { jak: 'Zeptej se Morgany na prázdný kotel.', rady: ['Svítivé houby hledej v noci, jsou vidět zdálky.', 'Krunýř padá z Kajmanek, ze starých nejčastěji. Vezmi si na ně tupou zbraň.', 'Otevře ti cestu k úkolu Kvákání pod okny.'] },
  morgana_toads: { jak: 'Nejdřív splň Přísady do kotle, pak se zeptej na rámus venku.', rady: ['Nestůj na místě, když Kvakoun zvedne hlavu. Jed pálí i na zemi.', 'Seky jim ublíží víc než tupé rány.'], prozrazeni: ['Kvakouni nelezli za Morganou. Před něčím utíkali.'] },
});

export const tvorove = {
  snapping_turtle: ['Vezmi si kyj nebo jinou tupou zbraň, po krunýři čepel sklouzne.', 'Je pomalá. Po kousnutí se chvíli vzpamatovává a to je tvoje okno.'],
  sand_devil: ['Na pláži sleduj písek. Běs vyleze, až když jsi skoro u něj, a předem nevaruje.', 'Použij šavli nebo sekeru. Klacek jeho krunýř utlumí.'],
  koa_tiki: ['Zaútoč kopím.', 'Vejce ber, až když jsou ptáci mrtví nebo daleko.'],
  gnaw_rat: ['Stačí klacek. Nenech se obklíčit, chodí ve skupinách.'],
  wild_boar: ['Hrabání nohou je varování. Když hned ustoupíš, většinou tě nechá být.', 'Výpadu se vyhni úskokem do strany. Po něm je kanec chvíli otřesený.', 'V noci spí a rána do spícího je vždy kritická.'],
  poison_toad: ['Uhýbej do strany a zkracuj vzdálenost, zblízka je mnohem méně nebezpečný.', 'Nestoupej do zelených loužiček.'],
  goblin_huntress: ['Šipkám uhýbej do strany a přibliž se, když nabíjí.', 'Šipky jsou otrávené, takže škodí i po zásahu.'],
  goblin_warrior: ['Odlákej ho od tábora. Pronásleduje daleko, ostatní za ním nepoběží tak dlouho.', 'Před skokem se výrazně napřáhne.'],
  goblin_shaman: ['Začni u něj, dokud jeho Magická zbroj nesvítí.', 'Sraz ho silnou ranou. Zvedá se dlouho.'],
};

export const mista = {
  pirate_cabin: {
    uvod: 'Kapitánův srub na útesu. Je celý tvůj, starý pirát dovnitř nechodí.',
    o: ['Postavila ho posádka Volavky, když se jí loď rozbila o pobřeží. Střecha drží, uvnitř je postel a venku dílna, takže je to první místo, kterému se dá říkat domov.', 'V patře stojí kapitánova truhla s tabákem, stránkou jeho deníku a runovým kamenem. Klíč leží na plochém kameni u ohně.'],
    tipy: ['Na jednom místě tu máš oheň, pracovní stůl, pec i kovárnu.', 'Zřícenina s runou je hned za srubem.'],
    ukoly: ['castaway', 'way_home', 'hermit_firewood', 'hermit_rats'],
    jeskyne: ['Pašerácká skrýš'],
    tajemstvi: ['Knihovna v přízemí se dá odsunout. Vede za ní chodba do Pašerácké skrýše.'],
  },
  wayside_ruins: {
    uvod: 'Zbytky staré kamenné stavby u pláže. Tábor tu má Kaimo.',
    o: ['Stavba tu stála dávno před piráty. Na kamenech je slunce a voda, stejné znaky jako na velkém chrámu v bažině.'],
    tipy: ['Dojdeš sem hned z pláže, na které hra začíná.', 'V okolí hnízdí Koa\'tiki. Dokud nemáš zbraň, hnízdům se vyhni.'],
    ukoly: ['castaway', 'kaimo_hunt'],
    jeskyne: ['Kostlivcova sluj', 'Hryzokrysí doupě'],
  },
  rune_ruin: {
    uvod: 'Zřícenina na skále za srubem se znakem, který odpovídá runovému kameni.',
    o: ['Stejný znak našli kapitánovi chlapi na hladkém kameni, když kopali základy srubu. Kapitán na to nikdy nepřišel.'],
    tipy: ['Přijď sem s runovým kamenem a dotkni se znaku. Od té chvíle se sem můžeš přenášet.', 'Druhý runový kámen stojí u cesty k přístavu.'],
    ukoly: ['rune_sign'],
  },
  shipwreck: {
    uvod: 'Volavka, loď kapitána E. B., rozlomená na jihozápadní pláži.',
    o: ['Doplula dál než kterákoli jiná loď z ostrova a pak ji moře stejně vrátilo. Dovnitř se vchází dírou v boku.', 'V podpalubí leží hromada vyplavených prken, na dělové palubě truhla.'],
    tipy: ['V písku kolem lodi číhají vrakoví běsi. Vylezou, až když jsi skoro u nich.'],
    ukoly: ['way_home', 'wreck_devils'],
  },
  salvage_shelter: {
    uvod: 'Tábor Třísky a Drobka nad pláží s vrakem.',
    o: ['Dva piráti, jeden oheň a věčný spor o to, kam zmizely zásoby.'],
    tipy: ['Když vyčistíš pláž, začne se z tábora pracovat: Tříska buší do vraku a Drobek nosí bedny.'],
    ukoly: ['wreck_devils', 'lookout_meals'],
  },
  goblin_camp: {
    nazev: 'Goblinský tábor na západě',
    uvod: 'Tábor na západ od srubu. Podivné pokřikování je slyšet až na rozcestí.',
    o: ['Šamanova chýše a tři menší kolem ohně. Kaimo před ním varuje každého, kdo nemá zbraň.'],
    tipy: ['Bez zbraně sem nechoď. Odlákej gobliny po jednom.', 'Koše v chýších můžeš vybrat.'],
    ukoly: [],
  },
  goblin_camp_2: {
    nazev: 'Goblinský tábor pod majákem',
    uvod: 'Druhý tábor leží jižně od útesu s majákem.',
    o: ['Je hlídaný líp než ten na západě a gobliny střídají na okolních plážích píseční běsi.'],
    tipy: ['Hlídky nespí ani v noci.'],
    ukoly: [],
  },
  lighthouse: {
    uvod: 'Půlka majáku na útesu. Dveře drží zevnitř závora.',
    o: ['Zbytek věže se zřítil z útesu už před lety a leží dole v moři. Přesto prý odsud v noci bývalo vidět zelené světlo.', 'Nahoře stojí malá okovaná truhlička. Klíček od ní leží ve vraku.'],
    tipy: ['Dveřmi se zvenku nedostaneš. Porozhlédni se pod útesem.'],
    ukoly: ['way_home'],
    jeskyne: ['Ozvěnová jeskyně'],
    tajemstvi: ['Kostra s červeným šátkem je kapitán Elias Blackwood.', 'V truhličce je kresba posádky, kapitánův prsten a 40 zlatých. S prstenem na ruce si promluv s pirátem u ohně.', 'Jeskyní pod útesem vyjdeš k žebříku a poklopu v podlaze majáku. Zevnitř pak závoru odsuneš a dveře už zůstanou v provozu.'],
  },
  fishing_camp: {
    uvod: 'Bručoun, Ukecanec a jezero, ve kterém žije Stará Bába.',
    o: ['Dva přístřešky, molo a kotlík, ve kterém je vždycky ryba. Nejbližší místo, kde se dá nakoupit jídlo.'],
    tipy: ['Zásoby i zlaťáky se Bručounovi doplní každé ráno.', 'Od mola se dobře nahazuje. Hledej kruhy na hladině.'],
    ukoly: ['cook_stew', 'deckhand_furs', 'deckhand_rod', 'deckhand_giant'],
  },
  jungle_ruins: {
    uvod: 'Kamenné nádvoří na dvou terasách, které si bere zpátky džungle.',
    o: ['Dole dlažba, nahoře oltář a mezi nimi schody. Uvnitř nikdo nežije.'],
    tipy: ['V okolí rostou svítivé houby. V noci je uvidíš zdálky a Morgana je potřebuje do kotle.'],
    ukoly: ['morgana_brew'],
  },
  pirate_harbor: {
    uvod: 'Lodě, které neodplouvají, hospoda a hřbitov. Přes můstek pouští Skála.',
    o: ['Každý se odsud pokoušel odplout a každého moře vrátilo. Lodě hnijí u mola a piráti si zvykli.', 'Uvnitř najdeš hospodu Rezavá kotva, sklad, dva domky a nad nimi hřbitov. Za pultem hospody stojí hostinský, který ví o Volavce.'],
    tipy: ['Než zaplatíš clo, zastav se u Povaleče v zátoce na jihovýchod odsud.', 'U cesty k přístavu stojí runový kámen. Dotkni se ho a příště sem nemusíš pěšky.'],
    ukoly: ['way_home', 'harbor_toll', 'lounger_rum'],
  },
  voodoo_shack: {
    uvod: 'Morganin dům z lodní zádi, zasazený do skály vedle vodopádu.',
    o: ['Zadní stěnu mu dělá sám útes. Z kotle jde zelená záře a kolem visí amulety a lebky.'],
    tipy: ['Morgana vykupuje byliny a houby nejlíp na ostrově a prodává svitky.', 'U domu roste měsíční květ.'],
    ukoly: ['morgana_brew', 'morgana_toads'],
  },
  gravel_ruins: {
    uvod: 'Ruiny bez střechy v husté mlze. Vedle stojí stará krypta se sarkofágem.',
    o: ['Mlha tu leží pořád a nic živého se tu nezdržuje. Tedy nic, co by bylo vidět.'],
    tipy: ['Prohlédni si sarkofág v kryptě pořádně.'],
    ukoly: [],
    jeskyne: ['Hrobka pod svatyní', 'Měsíční sluj'],
    tajemstvi: ['Víko sarkofágu se dá odsunout. Pod ním jsou schody do hrobky.'],
  },
  meadow_shrine: {
    uvod: 'Malá kaple na severní louce, ze které zbylo pár zdí a oltář.',
    o: ['Stojí stranou všech cest, takže sem málokdo zabloudí.'],
    tipy: ['Hned u ní roste měsíční květ.'],
    ukoly: [],
  },
  hunter_cabin: {
    uvod: 'Srub samotářské lovkyně v rokli mezi skalami.',
    o: ['U ohně se peče maso, na stojanech schnou kůže a dráha s terči vede podél skály.'],
    tipy: ['Poštolka tě tu naučí střílet z luku a prodá ti šípy.', 'Jižně odsud je lovecká louka s obřím stromem. Pasou se na ní divoká prasata.'],
    ukoly: ['hunter_target', 'hunter_boar', 'hunter_quiver'],
    jeskyne: ['Jezerní sluj'],
  },
  sawmill_shelter: {
    uvod: 'Opuštěná pila na lesní mýtině severně od přístavu, kde někdo opracovával lodní stěžeň.',
    o: ['Stěžeň zůstal ležet a sekera ve špalku. Dřevař po sobě nechal i pracovní stůl a truhlu.'],
    tipy: ['Pracovní stůl můžeš používat. Jiný než tady a u srubu na ostrově není.', 'V lese kolem žijí divoká prasata i starý kanec.'],
    ukoly: [],
  },
  swamp_lookout: {
    uvod: 'Rozbitá strážní věž na kopci nad bažinou. Teď ji drží goblini.',
    o: ['Stojí na jih od osady i chrámu. Hlídka tu nespí ve dne ani v noci.'],
    tipy: ['Hlídka je malá, ale stojí u ní nejcennější druh truhly.'],
    ukoly: [],
  },
  swamp_village: {
    uvod: 'Osada na kůlech v severní bažině, odkud pochází Kaimo.',
    o: ['Chýše stojí na ostrůvcích a mezi nimi vedou lávky z kulatin. U vstupu roste strážní strom s dutinou a točitými schody až na nástupiště.', 'Pochodně hoří, ale obyvatele zatím nepotkáš.'],
    tipy: ['Ze strážního stromu si prohlédneš celou osadu.'],
    ukoly: [],
  },
  swamp_pyramid: {
    uvod: 'Velký chrám uprostřed bažiny se znaky slunce a vody.',
    o: ['Kaimovi předkové sem kdysi odešli z rozvalin u cesty a nikdo neví proč.'],
    tipy: ['K chrámu se dostaneš z nádvoří na severní straně nebo z osady hned vedle.'],
    ukoly: [],
  },
  totem_circle: {
    uvod: 'Kamenný kruh s oltářem a třemi totemy, který si hlídají goblini.',
    o: ['Goblini u nich v noci zpívají.'],
    tipy: ['Hlídku vede šaman. Začni u něj, dokud jeho Magická zbroj nesvítí.'],
    ukoly: [],
    tajemstvi: ['Uprostřed oltáře je prázdné lůžko. Něco tam chybí.'],
  },
  captain_shelter: {
    uvod: 'Přístřešek na malém ostrůvku u severovýchodního pobřeží.',
    o: ['Lehátko, knihy, kompas, dalekohled a loďka s vesly. Někdo tu žil sám a nečekal návštěvu.'],
    tipy: ['Je tu střežená truhla, ale žádná stráž.'],
    ukoly: [],
    tajemstvi: ['Kostra patří námořníkovi z Volavky, kterého vzala vlna. Leží u ní jeho vzkaz.'],
  },
};

export const jeskyne = {
  'Kostlivcova sluj': { uvod: 'Suchá jeskyně u rozvalin s ohništěm a kostrou piráta.', tipy: ['Nejbližší úkryt od začátku hry. Žije tu jen mladá hryzokrysa.', 'Železná mříž vzadu nejde odemknout, žádný klíč k ní není.'] },
  'Hryzokrysí doupě': { uvod: 'Krysí hnízdo pod útesem se srubem. Zadní část zavírá mříž.', tipy: ['Hryzokrysy tu žijí pohromadě, nenech se obklíčit.', 'Klíč od mříže je v Pašerácké skrýši.'], tajemstvi: ['Za mříží vede jedna cesta nahoru do Pašerácké skrýše a druhá dolů do Ďáblovy propasti.'] },
  'Pašerácká skrýš': { uvod: 'Sklad pašeráků ve skále pod srubem. Bedny, sudy, stůl s mapou a pořád svítící lucerny.', tipy: ['V jedné z truhel leží klíč od krysí mříže.', 'Dveře se závorou otevřeš jen z druhé strany.', 'Mříž u východu ven je zamčená natrvalo.'], tajemstvi: ['Vejdeš sem ze srubu, když odsuneš knihovnu.', 'K závoře se dostaneš oklikou: s klíčem přes Hryzokrysí doupě a chodbou nahoru. Potom máš průchod oběma směry.'] },
  'Ďáblova propast': { uvod: 'Největší jeskyně ostrova. Úzké cesty vedou kolem hluboké propasti pod skálou mezi srubem a gobliním táborem.', tipy: ['Nikdo tu nežije, nebezpečná je jen výška.', 'Vezmi si louč. Něco světla dávají svítivé houby.'], tajemstvi: ['Vchod z povrchu nemá. Dostaneš se sem zadní částí Hryzokrysího doupěte.'] },
  'Strmý komín': { uvod: 'Úzký průchod skálou, který prudce stoupá a má tři východy.', tipy: ['Hlídají ho dvě dospělé hryzokrysy a není v něm kam uhnout.'] },
  'Mechová sluj': { uvod: 'Malá prázdná jeskyně kousek od začátku hry.', tipy: ['Poslouží jako úkryt před deštěm.'] },
  'Mělká skrýš': { uvod: 'Spíš výklenek než jeskyně.', tipy: ['Poslouží jako úkryt před deštěm.'] },
  'Ozvěnová jeskyně': { uvod: 'Jeskyně pod majákem, ze které táhne studený vzduch. Někdo tu před časem přespával.', tipy: ['Je ve dvou výškách. Z té horní vede žebřík.', 'Roste tu měsíční květ.'], tajemstvi: ['Žebřík končí u poklopu v podlaze majáku.'] },
  'Hrobka pod svatyní': { uvod: 'Sloupová síň s rakvemi pod starou kryptou. Pochodně v ní hoří, i když tu nikdo není.', tipy: ['Rostou tu dva měsíční květy.', 'Chodba na západ je zavalená a zatím nikam nevede.'], tajemstvi: ['Vchází se po schodech pod sarkofágem.'] },
  'Měsíční sluj': { uvod: 'Vlhká chodba vedle svatyně, kde ve tmě svítí houby.', tipy: ['Roste tu měsíční květ.'] },
  'Zarostlá skrýš': { uvod: 'Nízká díra ve svahu mezi svatyní a kaplí.', tipy: ['Goblini si tu nechali koš.'] },
  'Jezerní sluj': { uvod: 'Jeskyně ve skále na břehu jezera, jižně od srubu lovkyně.', tipy: ['Vezmi si louč, svítivé houby dají jen trochu světla.', 'V zadní odbočce stojí střežená truhla.'] },
  'Kořenová sluj': { uvod: 'Tři kroky dlouhá jeskyně mezi kořeny na severu ostrova.', tipy: ['Stojí za zastávku, je v ní truhla.'] },
};

export const predmety = {
  wood: ['Klacky a kmínky na zemi posbíráš holýma rukama, na stromy potřebuješ sekeru.'],
  stick: ['Poslouží i jako první zbraň. Tupé rány platí na Kajmanky a hryzokrysy.'],
  palm_leaf: ['Sbírej je pořád. Plete se z nich provázek a z něj skoro všechno ostatní.'],
  mushroom_red: ['Je jedovatá. K jídlu se nehodí, ale Morgana ji vykoupí.'],
  mushroom_glow: ['V noci svítí, takže ji najdeš zdálky.'],
  koa_egg: ['Leží v hnízdech a ptáci si je hlídají.'],
  iron_ore: ['K vytěžení potřebuješ krumpáč, k tavení pec.'],
  herb_paste: ['Zastaví otravu. Měj ji u sebe, když jdeš na Kvakouny nebo gobliny.'],
  water_bottle_empty: ['Naplníš ji u řeky, jezera nebo kaluže v jeskyni. V moři ne.'],
  rum: ['Povaleč za tři lahve poradí víc, než by jeden čekal.'],
  torch: ['Nosí se v druhé ruce, takže s obouruční zbraní ji neudržíš.'],
  fishing_bait: ['Bez ní Stará Bába ani nepřipluje.'],
  bull_root: ['Přidá sílu natrvalo a už nedoroste.'],
  wind_orchid: ['Přidá obratnost natrvalo a už nedoroste.'],
  iron_lotus: ['Přidá výdrž natrvalo a už nedoroste.'],
  moon_flower: ['Přidá inteligenci natrvalo a už nedoroste.'],
  shell_amulet: ['Nenos ho jen na krku. Jeden člověk na ostrově o takový stojí víc než o zlato.'],
};

export const rybareni = {
  postup: [
    ['Najdi hejno', 'Vezmi prut do ruky, stoupni si k vodě a sleduj hladinu. Kruhy na ní prozradí hejno. Jinde nahodit nejde.'],
    ['Nahoď', 'Klikni na kruhy. Když jsou moc daleko, přejdi blíž.'],
    ['Nech ji ťukat', 'Když se splávek jen pohupuje, nedělej nic. Kdo škubne při ťuknutí, rybu vyplaší a čeká znovu.'],
    ['Zasekni', 'Jakmile splávek zmizí celý, rychle klikni.'],
    ['Zdolej ji', 'Drž levé tlačítko a jeď myší po směru šipek, tedy proti tahu ryby. Tím se unaví a jde přitáhnout.'],
    ['Povol včas', 'Pusť tlačítko, když ryba vyskočí nebo když oblouk u ní červená. Nenech ale vlasec volný moc dlouho, vyvlékla by se.'],
  ],
  rady: [
    'Zelená linka u ryby ukazuje, kolik jí zbývá sil.',
    'S prutem v ruce ryby před tebou neutíkají.',
    'Prut potřebuje obě ruce, takže štít i pochodeň jdou stranou.',
    'Rybařit nejde během boje a v jeskyních.',
    'Pohybem nebo klávesou Esc rybaření ukončíš. Co jsi chytil, najdeš v deníku na záložce Úlovky.',
  ],
  ryby: {
    green: 'Klidný soupeř, který často odpočívá. Na učení ideální.',
    spark: 'Kmitá ze strany na stranu, ale skoro nemá sílu.',
    gold: 'Počkej si na ni za svítání nebo za soumraku, to bere nejčastěji.',
    red: 'Nemá žádný zvláštní trik. Stačí hlídat šipky.',
    silver: 'Nejčastější mořská ryba. Tahá rovnoměrně a občas si odpočine.',
    striped: 'Neodpočívá a směr mění rychle. Sleduj šipky a nespěchej.',
    midnight: 'Táhne dlouho jedním směrem. Drž proti ní, ale vlasec povoluj včas.',
    storm: 'Vyskakuje nad hladinu. V tu chvíli hned povol.',
    giant: 'Během boje mění povahu: nejdřív táhne jako Půlnoční kapr, pak kličkuje jako Páskovec a nakonec vyskakuje jako Bouřňák.',
  },
};

export const dovednosti = {
  blade: ['Nejbližší učitel boje. Kaimo tě začne učit po společném lovu.', 'Šavle častěji zasáhne kriticky, sekera doráží zraněné, kyj omračuje a kopí způsobí krvácení.', 'Od Učně má série zvláštní poslední ránu. Rozsek častěji zasáhne kriticky, Rozštípnutí dorazí i méně zraněného soupeře, Drtivá rána častěji omráčí a Průbod dosáhne dál a častěji způsobí krvácení.', 'Vyplatí se sérii dokončit. Když se na chvíli zastavíš, začíná znovu od první rány.', 'Platí pro šavli, sekery, kopí i kyje.'],
  twoHanded: ['Skála tě začne učit, až tě pustí do přístavu.', 'Vyplatí se, když nosíš krumpáč i jako zbraň. Rána projde zbrojí líp než ostří.'],
  bow: ['Luk má dovednost připravenou, ale nikdo na ostrově ji zatím neučí.'],
  tough: ['Starý pirát učí jen první stupeň.', 'První stupeň stojí jediný bod, takže se vyplatí hned na začátku.'],
  breath: [],
  agile: [],
  mule: [],
};
