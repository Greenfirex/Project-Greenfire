# Project Greenfire

3D survival hra o přežití na tropickém ostrově, hratelná ve webu
(Vite + Babylon.js). Hráč se probere na pláži, sbírá dřevo a kámen, staví si
táborák a učí se, co ostrov dovolí — přes den svítí slunce, v noci přichází tma
a s ní i tvorové, kteří si svůj revír hlídají.

## Spuštění

```bash
npm install
npm run dev      # http://localhost:5174
```

Hra začíná hlavním menu: **Pokračovat** (nejnovější uložení), **Nová hra**
a **Načíst hru…**. Po volbě běží přes obrazovku načítání reálné počítadlo dokončených dílů
(dlaždice mapy, stromy a kameny, modely tvorů, postava, její animace, nástroje,
příprava ukládání). Mapa se začne vykreslovat dřív, než doběhnou všechny modely;
vstup je zamčený, dokud obrazovka nezmizí.

## Ovládání

| Vstup | Akce |
|---|---|
| **W A S D / šipky** | Pohyb postavy (vzhledem ke kameře), Shift = běh. Na žebříku W leze nahoru a S dolů. V editoru posouvají pohled po mapě, Shift zrychlí |
| **Tažení pravým tlačítkem** | Rotace kamery (i v editoru); v editoru pravé kliknutí bez tažení odebírá buňku |
| **Kolečko** | Zoom (v editoru jde oddálit víc než ve hře) |
| **1–9, 0** | Výběr předmětu v ruce z lišty dole, jídlo na liště sní; na lištu se věci přetahují z batohu, nebo na věc v batohu najeď myší a stiskni číslo políčka; pravé tlačítko je z ní sundá |
| **Pravý klik nebo dvojklik v batohu** | Chytré použití: výbavu nasadí (místo ní vrátí do batohu to, co bylo nasazené), nástroj dá na lištu dole, nebo z ní sundá, jídlo sní; na nasazené věci ji sundá do batohu. Po najetí na věc vyskočí popisek, u zbraní a oblečení s porovnáním s tím, co máš na sobě |
| **I / C / B / J / K / V** | Kniha postavy na záložce Výbava (I), Postava (C) nebo Dovednosti (K) / bestiář / deník / výroba — velká okna uprostřed obrazovky, jde s nimi tahat (také malými tlačítky vpravo od lišty); deník drží hlavní příběh, úkoly a přečtené nálezy, bestiář je jeho druhá záložka (B otevře deník rovnou na ní; blikající tečka = novinka); kam úkol vede, ukazuje zlatý kosočtverec v kompasu a kroužek na mapě; tvorové, které k úkolu potřebuješ, mají kosočtverec nad hlavou a postup vidíš vpravo pod hodinami (tlačítkem **Úkoly** ho schováš). Velké sloty vlevo a vpravo od lišty ukazují obě ruce: vlevo zbraň (X ji tasí a schová, s cenou energie a odpočtem do další rány), vpravo druhou ruku (červená, když ji zamkne tasená obouruční zbraň); techniku na pravé tlačítko, prostřední tlačítko a klávesy ukazuje panel vpravo dole |
| **M** | Mapa — ukazuje jen místa, kde už jsi byl. Kolečkem přiblížíš, tažením posuneš, pravým tlačítkem dáš nebo sebereš vlastní křížek. Nahoře uprostřed je kompas, který se točí s kamerou |
| **Levé tlačítko u houby / kokosu / klacku** | Sebrání (podržet = opakovat) |
| **Levé tlačítko u truhly / kostry / táboráku** | Otevřít / prohledat / zapálit (stačí stát u nich) |
| **Mezerník** | Úskok směrem, kterým jdeš (bez pohybu dozadu od kurzoru); stojí energii a na chvilku tě nic nezraní. Před kousnutím vyjede od tvora po zemi červený oblouk k hranici dosahu; těsně před ranou blikne a dá se před ní utéct i uskočit |
| **X** | Tasit / zandat zbraň z políčka Zbraň v okně postavy. Bez zbraně zaujmeš postoj s pěstmi. Zbraň se sama zandá při prohledávání truhly nebo těla. Při tasení luku nebo krumpáče se pochodeň schová. Po zandání zbraně se vrátí do levé ruky. Kyj i pochodeň můžeš držet současně už jako Neučený. |
| **Levé tlačítko u tvora** | Útok (podržet = opakovat); nasazenou zbraň rovnou tasí, bez zbraně bije pěstí |
| **Série jednoruční zbraní** | Klikej nebo drž levé tlačítko. Neučený má dvě rány, s kopím spodní a horní bodnutí. Učeň zvládne sérii tří ran a Bojovník čtyř. Od stupně Učeň má poslední rána série útok +3. S kyjem od stupně Učeň sérii automaticky zakončíš Drtivou ranou o čtvrtinu silnější. S kopím ji zakončí Průbod: dlouhý výpad, který je o čtvrtinu silnější, dosáhne o půl metru dál a častěji způsobí krvácení. Po delší pauze, úskoku, schování nebo výměně zbraně začínáš znovu. |
| **Série pěstmi** | Bez zbraně: levá, pravá a Kop. Učit se je nemusíš. Kop je o polovinu silnější, dosáhne o kousek dál, přeruší soupeři útok a srazí goblina. S pochodní nebo štítem v levé ruce bije jen pravá. |
| **Levé tlačítko v bojovém postoji** | Běžné útoky fungují i bez energie. Těžba energii spotřebovává dál. Rána míří ke kurzoru a zasáhne i tvora kousek vedle něj. Plnou ránu dostane tvor, na kterého míříš, další jen část: šavle zasáhne až tři (40 a 20 %), sekera dva (30 %) a kyj dva (40 %). Krumpáč trefí shora jednoho, šikmo dva a vodorovně až tři. Kopí bodá rovně a zasáhne prvního v cestě, pěst jednoho. Šavle má vyšší šanci na kritický zásah, sekera dává o čtvrtinu víc tvorům pod třetinou života, kyj může cíl na chvíli omráčit a kopí mu způsobit krvácení. Kroužky pod nohama ukazují, koho zasáhneš. V Možnostech na záložce Boj můžeš zapnout i oblouk dosahu. Pokud rána dosáhne na cíl, vždy ho zasáhne. Útok a obrana rozhodují o škrábnutí (polovina rány), běžném zásahu nebo kritickém zásahu (o polovinu víc). U luku ukazuje přerušovaná čára, kam šíp doletí. Od učně můžeš při střelbě chodit. Jako bojovník podrž levé tlačítko pro silnější ránu a pusť ho, až chceš vystřelit. |
| **Dovednosti** | Učí tě je postavy ve světě za body učení (2 za každou úroveň) a zlaťáky. Přehled najdeš v Dovednostech (K). |
| **Prostřední kliknutí na tvora** | Připne panel se statistikami tvora (zavře ho křížek, Esc nebo prostřední kliknutí jinam); tažení prostředním otáčí kamerou. V boji se panel ukáže sám: u tvora, kterého jsi naposledy zasáhl, jinak u nejbližšího útočícího, a pár sekund po boji zmizí |
| **Zahodit věc** | V batohu přetáhni věc ven z okna do světa nebo na tlačítko se šipkou dolů vpravo na řádku s filtry batohu; případně na tlačítko klikni a pak vyber věc (pravé tlačítko výběr zruší). U více kusů se zeptá posuvníkem, kolik zahodit; se Shiftem zahodíš celý stoh bez ptaní. Věc leží v uzlíku u nohou, kliknutím ho prohledáš |
| **E** | V otevřené truhle nebo uzlíku vzít vše |
| **G** | Zobrazit / skrýt mřížku |
| **N** | Posun času o 4 hodiny (i v editoru) |
| **Shift+N** | Další druh počasí (i v editoru) |
| **Esc / ☰ Menu** | Menu a pauza (ztmaví obrazovku, zastaví celou hru): pokračovat, uložit, načíst, možnosti, ovládání, editor mapy a návrat do hlavního menu. Esc nejdřív zavře otevřené okno, až pak otevře pauzu |
| **P** | Pauza / pokračovat jako Esc — v editoru jen zastaví hru |
| **F1** | Nápověda a ovládání (rozbalit / sbalit) — také tlačítkem Ovládání v pauze |
| **F2** | Editor mapy (zóny, výška, herní plocha, tvorové) — také tlačítkem Editor mapy v pauze |
| **O** | Možnosti otevřeš i v pauze. Kdyby se něco kreslilo špatně, přepni na záložce Obraz a výkon způsob vykreslování na WebGL. Na záložce Boj si nastavíš míření, varování před útokem, záblesky zásahů, zdraví tvorů a podrobnosti v logu. |
| **F5 / F9** | Rychlé uložení / rychlé načtení (načtení se ptá na potvrzení) |
| **Uložit / Načíst v pauze** | Okno s pěti pojmenovanými pozicemi, rychlým a automatickým uložením (hra se sama ukládá každých 5 minut) |
| **F6** | Filmový režim: schová celé rozhraní, kurzor, obrysy a šeď za dohledem postavy; stejnou klávesou nebo Esc se vrátí |
| **Ctrl+Alt+I** | Ladicí okno Babylona (jen při vývoji; jde i přes adresu `?inspector`) |

Hra se ukládá do prohlížeče, takže si ji můžeš rozehrát na pokračování.

## Co ve hře jde dělat

**Pohyb a svět.** Kamera je izometrická (nadhled, mírně zešikma), otáčí se
pravým tlačítkem a přibližuje kolečkem. Na ostrově běží denní cyklus se stíny
a sluncem na obloze; ráno a večer se barvy krajiny mění, v noci je tma a
pochodeň nebo táborák je jediné světlo.

**Sběr.** Rukou se sbírají houby, kokosy, klacky a mušle na pláži; klikneš na věc
pod kurzorem, držené tlačítko akci opakuje. Do ruky si bereš věci z lišty dole
(klávesy 1–9 a 0). V nové hře máš v batohu tři pochodně.
Stromy kácej sekerou a skálu těž krumpáčem. Nasbírané věci se ukládají
do batohu (I), kde si je můžeš přeskládat, a vlastnosti a boj má postava na vedlejší záložce (C).

**Obrana a zbroj.** V panelu tvora vidíš, jak často ho svou zbraní jen škrábneš nebo zasáhneš kriticky. Spícího tvora zasáhneš vždy kriticky. Po započtení slabin a odolností zbroj pohltí část fyzické rány. V knize postavy (C) klikni na Zbroj pro přesné procento. Kouzla zbroj obcházejí. Divocí tvorové se během boje a hledání protivníka nehojí. Když se vracejí do svého revíru, začnou se znovu léčit.

**Otrava.** Čím starší kvakoun, tím silnější jed. Škrábnutí otrávenou střelou způsobí poloviční otravu. Další střely mohou zvýšit zbývající poškození jedem nejvýš na 120. Bylinná pasta i kaše otravu zastaví.

**Krvácení.** Starý kanec a stará kajmanka tě mohou zranit tak, že chvíli krvácíš. Další rána krvácení jen obnoví, nesčítá se. Zastaví ho bylinná pasta i kaše. Na proužku zdraví světlá ryska ukazuje, kam tě otrava a krvácení ještě stáhnou. Jestli má tvor jed, krvácení nebo jinou zvláštní schopnost, vidíš vpravo dole, když na něj najedeš myší.

**Obouruční zbraně.** Krumpáč nosíš na zádech. Jakmile ho tasíš, pochodeň se schová
a přestane hořet. Po schování krumpáče se sama vrátí. Pochodeň můžeš přetáhnout z batohu
do volné druhé ruky. Skála tě naučí bojovat krumpáčem. Učeň spojí dvě rány, Bojovník tři.
Třetí rána Bojovníka může srazit goblina k zemi. Krumpáč při zásahu obejde 30 % zbroje.

**Lektvary.** Prodává je Morgana v domě ve skále. Malý léčivý má hned, další vytáhne, když jí splníš úkoly. Léčivé doplní zdraví
okamžitě, Vítr v patách tě na minutu zrychlí, Protijed vyléčí otravu a tři minuty před ní chrání a Lektvar zuřivosti
na minutu zesílí rány. Platí vedle jídla a pití, ale jen jeden lektvar s účinkem najednou.

**Oheň.** Táborák se zapálí kliknutím u připraveného místa, svítí do okolí a v noci
zahřívá. Pochodeň v ruce svítí, kam jdeš.

**Svitky.** Svitky Magické zbroje, Světla a Šestého smyslu se čtou chvíli v klidu a po dočtení se spotřebují. Magická zbroj tlumí
rány, Světlo vyvolá zářivou kouli místo pochodně a Šestý smysl na chvíli ukáže věci
k sebrání a tvory v okolí, i ty schované. S útočnými svitky se nečte, hned se míří:
levým kliknutím kouzlo sešleš, pravým tlačítkem nebo Esc míření zrušíš a svitek ti zůstane. Každé seslání stojí
60 energie. Ohnivý šíp tvora na chvíli zapálí, Ledový šíp ho zpomalí. Řetězový blesk udeří okamžitě a přeskočí až na dva další tvory poblíž. Každý tvor
snáší oheň, led a blesk jinak: mokrým ublíží nejvíc blesk, písečnému běsovi led.

**Energie.** Po úskoku nebo sprintu se v klidu začne vracet za 1,2 sekundy rychlostí 14 bodů za sekundu.
V boji počkáš 2 sekundy a získáš jen 5 bodů za sekundu. To platí po dobu pronásledování a 5 sekund
od tvého útoku nebo přijaté rány. Když porazíš posledního útočníka, hned se vrátí běžná pravidla.
Samotné tasení zbraně obnovu nezpomalí.

**Hlad a žízeň.** Pod proužky zdraví a energie jsou sytost a voda. Pomalu ubývají,
při běhu rychleji. Najíst se dá jídlem z batohu nebo z lišty, napít kliknutím na
jezero nebo řeku (postava dojde na břeh, klekne si a pije z dlaní, dokud nemá dost; pohybem přestane) nebo
vypitím kokosu. Prázdnou láhev naplníš, když na ni u vody klikneš na liště (v batohu pravým tlačítkem), a máš pití s sebou;
po vypití ti prázdná láhev zůstane. Prodává ji Bručoun a bývá v truhlách. Mořská voda se pít nedá. Syrové jídlo
zasytí jen trochu, vařené mnohem víc. Sytost jde posledním soustem i nad 100: když jsi zraněný a 8 sekund tě nic
netrefilo, zásoba navíc se mění na zdraví. Do stovky jídlo neléčí. Nad lištou jsou ikonky efektů:
hladový nebo žíznivý jsi slabší a rychleji se unavíš, a když
sytost nebo voda dojde úplně, začne ubývat zdraví. Najetí myší na ikonku, proužek nebo hodiny ukáže,
co se právě děje: jak rychle se hojíš, kdy přijde hlad nebo kdy zapadne slunce.

**Vaření.** Bručoun prodává papíry s recepty: špíz, šťávu, čaj, kokos s bobulemi a krysí ocásky hned, zbylých šest jídel až mu
uvaříš guláš. Papír přečteš v batohu pravým tlačítkem a recept umíš natrvalo. Vaří se u hořícího ohně, šťávu a kokos
připravíš v okně Výroby. Každé lepší jídlo i nápoj dává na pár minut malou výhodu a jídlo s nápojem se sčítají.

**Luk.** Střílet tě naučí lovkyně Poštolka, která bydlí ve srubu v rokli severovýchodně od přístavu.
Prodá ti i šípy a vykoupí kůže a trofeje.

**Rybaření.** Naučí tě ho Pirát Ukecanec v rybářském kempu, ráno a navečer ho najdeš na mole.
Prut nasaď jako zbraň a vytáhni ho (X), nebo ho měj na liště. Pak si stoupni k vodě a hledej na hladině kruhy: tam je hejno a jen tam jde nahodit, nejdál na 9 metrů.
Brání se s ním špatně a na rybaření potřebuješ obě ruce, takže štít i pochodeň jdou stranou.
Když splávek jen ťuká, čekej. Jakmile zmizí celý, rychle klikni. Pak drž levé tlačítko
a jeď myší po směru šipek, proti tahu ryby, tím ji unavíš a přitáhneš. Povol, když vyskočí nebo než
oblouk u ryby zčervená. Moc volný vlasec rybu pustí. Zelená linka ukazuje, kolik jí zbývá sil.
Hejno se po čtyřech úlovcích na pár minut rozplaší. Návnada záběr urychlí, některé ryby berou jen v noci nebo za deště.
Co jsi chytil, ukazuje deník v záložce Úlovky. Pohybem nebo klávesou Esc skončíš.

**Voda.** Mělká voda u břehu tě zpomalí, do hluboké se nedá vejít. Hladina má
vlny, pěnu, odlesky a u břehů příboj, který je slyšet; pod hladinou se honí
hejna ryb.

**Tvorové.** Potkáš kajmanku, písečného běsa a Koa'tikiho. Toulají se po svém
území, varují tě vykřičníkem a pak útočí; když utečeš, vrátí se domů. Dají se
zabít, zůstane po nich tělo s kořistí a po pár herních dnech se na stejném místě
objeví jiný.

**Nosnost.** Každá věc něco váží a kolik uneseš, ukazuje batoh. Nad nosnost jdeš pomaleji a běh víc
unavuje, nad 125 % už nejde běžet a nad 150 % se nepohneš z místa, dokud něco nezahodíš.
Nosnost zvyšuje síla.

**Skrýš.** V patře srubu stojí truhla. Nejdřív v ní najdeš tabák a věci po kapitánovi (stránka z deníku se po vyzvednutí uloží do zápisků) a pak ti slouží jako skrýš na to, co nechceš nosit. Má 60 políček a váha v ní nevadí.
Dvojklikem přesuneš celý stoh, přetažením si vybereš počet. Úkolové věci do ní nejdou a výroba bere suroviny jen z batohu.

**Runový kámen.** V truhle v patře srubu najdeš s kapitánovou stránkou i kámen s vyrytým znakem. K čemu je, na to kapitán nepřišel. Až to zjistíš ty, přečteš si u kamene v batohu, jak se používá.

**Spánek.** V houpací síti v patře srubu se můžeš vyspat, 1 až 12 hodin nebo rovnou do rána (hodiny nastavíš tažením měsíce nebo slunce po obloze, kolečkem nebo šipkami). Za 8 hodin se úplně vyléčíš,
hlad a žízeň ubývají ve spánku pomaleji. Od 4 hodin spánku se ti chvíli rychleji vrací energie, od 8 hodin ještě víc a běh tolik neunavuje. Neusneš, když po tobě někdo jde, jsi otrávený, vyhladovělý nebo dehydrovaný.
Po probuzení se hra sama uloží. Vyspat se můžeš i na volných postelích a slamnících po ostrově. Kde někdo bydlí, tam ti postava řekne, proč si tam nelehne.

**Únava.** Po 30 hodinách vzhůru jsi unavený a energie se vrací pomaleji. Po 48 hodinách jsi vyčerpaný a víc tě unavuje i běh. Pomůže jen spánek: hodina smaže 6 hodin vzhůru.
Jak dlouho jsi vzhůru, ukáže najetí na ikonu únavy.

**Úrovně.** Za zabité tvory dostáváš zkušenosti (modrý proužek pod lištou nástrojů). Každá nová úroveň dá 3 body, které v okně postavy (C) rozdělíš tlačítkem + do síly, obratnosti, výdrže nebo inteligence.

**Zdraví a energie.** Sprint, úskok a těžba ubírají energii.
Po chvíli se začne doplňovat i během série běžných útoků.
Když dojde zdraví, zemřeš a hra nabídne načtení uložené hry.

**Editor mapy.** Ve hře jde otevřít editor (F2) a malovat mapu — zóny, povrchy,
výšky, pláž, útesy, vodu, tvory a start hráče. Při spuštění přes `npm run dev`
se uloží přímo do souboru mapy, takže si můžeš ostrov předělat k obrazu svému.

## Závislosti a zdroje

- `@babylonjs/core`, `@babylonjs/loaders`, `@babylonjs/materials` (8.56.2) — jádro
  hry, načítání modelů a obloha.
- `@babylonjs/inspector` (8.56.2) — jen vývojová závislost (ladicí okno
  Ctrl+Alt+I); do produkčního buildu se nebalí.
- Zvuky: Free Fantasy SFX Pack od TomMusic (tommusic.itch.io).
- Hudba: tři skladby z Pixabay Music (licence Pixabay Content License).
- Modely postav, tvorů, ryb, mušlí, hvězdic, rostlin a kamenů: Meshy a KayKit
  (podrobnosti u jednotlivých souborů).
- Licence všech assetů a jejich původ jsou zapsané v `CREDITS.txt` ve složkách
  `public/assets/`.

## Kde hledat dál

- [DEV.md](DEV.md) — jak se hra skládá, kde co v kódu je, co je hotové a kudy
  se projekt bude ubírat.
- [TODO.md](TODO.md) — aktuální úkoly a známé chyby.
- [Manuál pro tvory](src/data/catalogs/creatures/README.md) — jak postavit
  nového tvora.
- [Dokumentace editoru](src/editor/README.md) — jak funguje editor mapy.

Pravidla práce na projektu jsou v [.clinerules](.clinerules).

