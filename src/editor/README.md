# Editor mapy

Editor se otevírá klávesou **F2** nebo tlačítkem v liště. Hra při otevření
**běží dál** — tvorové se hýbou a denní doba plyne — takže je vidět, jak mapa
vypadá živá. Hráč přitom stojí na místě a nereaguje na klávesy (ty patří kameře).
Kdo chce při úpravách klid, zmáčkne v editoru **P** nebo tlačítko **Pauza**.

Při prvním otevření po načtení stránky editor připraví celý ostrov, aby se pak jízda mapou nezasekávala.
Trvá to zhruba minutu, obraz při tom jede trhaně a nahoře běží procenta. Zavřením editoru se příprava přeruší
a při dalším otevření pokračuje. Tlačítko **Přeskočit** ji vypne až do dalšího načtení stránky.

Editor mění jen **mapu**. Uložená hra, zdraví, inventář ani stav tvorů se ho
netýkají; ty patří do ukládání hry, ne do souboru mapy.

## Co editor ukládá

Mapa je hotový seznam dlaždic, cest, dekorací, ryb, tvorů a mostů v souboru
`src/data/maps/<mapa>/map.json`. Žádná část se při startu nedopočítává z receptu:
co v souboru chybí, ve hře neexistuje.

Aktuální formát mapy je **verze 10**. Hra při startu čte právě tenhle soubor;
jiná mapa v kódu není.

Tlačítko **Uložit mapu** zapíše změny přímo do souboru. Pomáhá s tím vývojový
server přes `vite.mapSaver.js`. Když server neběží nebo jde o zabalenou hru,
mapa se místo toho stáhne jako `<mapa>-map.json`, musí se přejmenovat na `map.json`
a položit do projektu ručně. Uložit jde i zkratkou **Ctrl+S**.
Po uložení je potřeba mapu znovu načíst; vývojový server obvykle stránku obnoví sám.

## Ovládání

- **Levé tlačítko a tažení** vybere obdélník buněk. Vracením myši se obdélník zmenšuje.
- **Klik bez tažení** vybere jednu buňku.
- **Pravé tlačítko bez tažení** odebere buňku z návrhu nebo z označené plochy.
  U jezera sníží hladinu, u řeky ji smaže, u mostu a spojnice zruší rozdělaný výběr.
- **Pravé tažení** otáčí kameru.
- **WASD / šipky** posouvají pohled, Shift zrychluje.
- **Kolečko** zoomuje; v editoru jde oddálit víc než ve hře. Při velkém oddálení se kvůli
  plynulosti samo zapne úsporné zobrazení: zmizí odraz vody, stíny slunce, tráva, liány
  a obklad útesů a zastaví se tvorové, krabi a ryby. Po přiblížení se vše vrátí.
- **Minimapa** vlevo nahoře ukazuje celý ostrov (bez mlhy), světlý rámeček je výřez kamery a červená
  tečka hráč. Klik do ní přenese pohled, tažením se po ostrově jede. Okénko jde přesunout za nadpis;
  po každém Aplikovat se překreslí. Zavírá a otevírá se klávesou **M** nebo tlačítkem **Minimapa** v horní liště.
- **Enter** potvrdí rozpracovanou zónu, návrh výšek nebo označenou plochu.
- **Esc** zahodí rozepsaný návrh, návrh výšek nebo označenou plochu; další Esc
  odvybere štětec.
- **Z** vrací poslední krok, **X** zapíná a vypíná mazání.
- **H** přepíná režim výšek, **Q** výšku sníží, **E** zvýší a číslice 1–9 ladí výšku.
- **R** pootočí náhled sázeného objektu o 45°, **Shift+R** zpět (u palem určuje směr prohnutí).
- **F** skočí do políčka Hledat, **Enter** v něm vezme první nález, **Esc** hledání zruší.
- **Shift+1–7** přepíná záložky Terén, Voda, Povrch, Jeskyně, Rostliny, Předměty a Tvorové.
- **N** posune denní dobu.
- **B** přepíná pohled do staveb (Celé, Přízemí, Patro), stejně jako **Stavby** v horní liště.
- **K** schová nebo ukáže koruny všech stromů (tlačítko **Koruny** v horní liště); zůstanou spodky kmenů.
- **G** zapíná a vypíná zvýraznění (tlačítko **Zvýraznit** v horní liště): dokud je vybraný štětec předmětů,
  rostlin, ryb nebo drobných zvířat, svítí růžově vše, co už z něj v mapě v tomhle patře je, i za stromy a kopci.
  U štětců s více druhy se označí jen druhy, které štětec právě pokládá.
- **Klik na dekoraci bez vybraného štětce** vybere štětec, kterým se ta dekorace pokládá,
  i s jejím druhem (u palem i tvarem). Když je na buňce víc věcí, bere tu nejbližší k myši.
- **Štětce dekorací pokládají volně pod myší** (zaškrtnutím **Do buněk** se vrátí vyplňování buněk tažením,
  hodí se na plochy jako les nebo kamení): náhled stojí přesně pod kurzorem a klik přidá jeden kus
  do návrhu (zelený hologram), aniž by smazal, co už na buňce je. **R** natáčí po 45°. S mazáním (**X**)
  klik dá do návrhu ke smazání nejbližší věc (červený hologram). Pravé tlačítko odebere kus z návrhu,
  **Esc** návrh zahodí, **Enter** nebo **Aplikovat** ho zapíše do mapy najednou.
- **Ložisko železa** se samo přichytí k nejbližší stěně útesu nebo jeskyně (aspoň 1,2 m vysoké) a natočí se rudou ven;
  **R** ho neotáčí. Dál od stěny se náhled neukáže a položit nejde. Stejně se chová **Pavučina na stěnu**.
- Nástroj **Vybrat** (klávesa **V**, první mezi společnými tlačítky) nic nekreslí a myš reaguje jako ve hře, i když hráč stojí
  jinde: najetí na rozcestník ukáže nápis, klik na truhlu, koš nebo kostlivce otevře okno s obsahem podle mapy (u náhodných
  truhel jeden možný los, další klik losuje znovu), klik na dveře je otevře a klik na čitelnou věc ji ukáže. Nic se nevezme
  ani neuloží a dveře se po odložení nástroje vrátí. **Esc** nebo pravé tlačítko zavře okno. Obsah se upravuje štětcem Obsah kontejnerů.
- Štětec **Přesun** (mezi společnými štětci): klik na věc ji zvedne, věc visí pod myší, **R** ji natáčí po 45°
  a další klik ji položí jinam; původní místo ukazuje červený hologram. **Esc** nebo pravé tlačítko nesení
  zruší. Panel vypisuje, co neseš a co je přesunuté; **Aplikovat** (Enter) přesuny zapíše, **Zpět** je vrátí.
  Stejně jde přenést goblinská a šamanova chýše (klik do jejího středu): jde za myší volně, ne po buňkách,
  **R** ji natáčí po 45° a klik ji rovnou položí do mapy (bez Aplikovat). Pak stačí mapu uložit.
  **Shift + klik** na věc s jakýmkoli štětcem rovnou přepne na Přesun a věc zvedne. U stavby se věc položí na podlahu, kterou je vidět: v pohledu **Přízemí**
  do přízemí, v pohledu **Patro** do patra nebo na pavlač.
- Průhled ke kameře v editoru sleduje myš: co stojí mezi kamerou a bodem pod kurzorem, se vyřízne.
- **F2** editor zavře, **P** pozastaví nebo pustí hru (stejně jako tlačítko **Pauza**).

Hra pod editorem běží dál. Když ji v editoru pozastavíš, po zavření editoru
zůstane pozastavená a vrátí se pauzovací nabídka. Tvorové si hráče v editoru
nevšímají, takže tě nemůžou napadnout, když zrovna kreslíš.

Panel vpravo dole vypisuje, co na buňce leží, jaká je její výška a co se tam
chystá položit. Panel editoru hlásí stav: mimo plochu, neuložené změny, aplikováno.

## Rozložení

Nahoře uprostřed je lišta **Zobrazení**, kterou jde přetáhnout jinam: patro, pohled do staveb, koruny, minimapa a pod **?** seznam kláves.
Vpravo je jediné okno se štětci. Nastavení štětce nebo nástroje se otevře přímo pod jeho tlačítkem
(`dock` v `editorHud.js`); další klik na vybrané tlačítko ho zavře a štětec odloží. Zvlášť zůstává jen
minimapa a okénko obsahu kontejneru, protože patří ke kusu v mapě. Dole v okně je hlášení, upozornění
na neuložené změny, Pauza a Uložit mapu.

## Záložky

Hlavní panel má dvě řady záložek. Horní je krajina — **Terén**, **Voda**, **Povrch**
a **Jeskyně** — spodní to, co v ní je — **Rostliny**, **Předměty** a **Tvorové**.
Záložka ukáže jen svoje tlačítka, rozdělená do menších skupin, a společná tlačítka jsou
pod nimi. Které tlačítko leží ve které záložce, určuje jen `hudTabs.js`;
štětec, který tam chybí, se objeví dole mezi společnými tlačítky.

- **Terén** — nástroje **Výška** a **Herní plocha** (přerušovaný okraj; další klik
  vrátí štětce), Kopec, Prohlubeň, Útes, Pláž, Spojnice a Most,
- **Voda** — hladina moře, Jezero, Řeka a Lekníny (hladina jezer a řek),
- **Povrch** — Povrch, Cesta a Dřevěné lávky,
- **Jeskyně** — ukáže seznam pater a nástroje na kopání,
- **Rostliny** — stromy a podrost,
- **Předměty** — les a skály, pláž a moře, tábor a poklady,
- **Tvorové** — přátelské postavy (tvorové s `npc` v katalogu), potvory (i hnízdo Koa'tiki) a drobná zvířata (krabi a ryby).

**Vybrat**, **Přesun**, **Start hráče**, **Přesunout hráče**, **Obsah kontejnerů** a **Guma** jsou dole pod záložkami,
protože nepatří k jedné; zvláštní štětce (všechny kromě gumy) mají modravá tlačítka.
Vybrat a Přesunout hráče mapu nemění. U druhého klik přenese hráče ve hře na místo pod
myší (i do zobrazeného patra jeskyně), bez Aplikovat a bez ukládání mapy.
V horní liště je přepínač patra (Povrch a jednotlivá patra jeskyní); u záložky Jeskyně
ho nahrazuje seznam pater přímo v záložce. Přepnutím záložky se odvybere štětec z jiné záložky.

### Hledání a naposledy použité

Pod záložkami je políčko **Hledat**. Najde štětec, jeho druh, jednotlivou věc i nástroj podle
části názvu, bez ohledu na háčky; nakonec zkusí i popis štětce. Klik na nález otevře správnou
záložku, vezme štětec a nastaví druh. U jednotlivé věci tím vypne náhodné střídání.

Pod ním je pět **naposledy použitých** štětců i s druhem. Štětec se tam zapíše až prvním tahem
v mapě, ne pouhým výběrem. Společná tlačítka se nezapisují, protože jsou vidět pořád. Seznam si
pamatuje prohlížeč, do mapy nepatří.

### Obrázky na tlačítkách

Rostliny, předměty, ryby a krabi mají na tlačítku fotku svého modelu, většina tvorů portrét z bestiáře
a povrch svou texturu. Nic se nepřipravuje ručně: nový kus v katalogu dostane obrázek sám.
Fotí se postupně až ve chvíli, kdy je tlačítko vidět, a obrázek platí do zavření hry. Fotka má vlastní
světlo, takže nezávisí na denní době. Štětec s více druhy ukazuje první z nich.

### Štětce

Podobné věci jsou v jednom štětci a druh se vybírá v jeho nastavení: **Lesní stromy**, **Tropické stromy**,
**Houby** a **Ke sběru** (klacky, kameny, pazourky, dřevo, prkna, palmové listy).

Kreslí rostliny, objekty, cesty, pláž, útes, most a tvory. U štětců s více druhy
se v panelu vybírá konkrétní druh; pod kurzorem se ukazuje průsvitný náhled
přesně v té podobě, v jaké se položí. Nastavení štětce se zavírá dalším klikem na jeho tlačítko nebo
tlačítkem Zrušit — tím se štětec odvybere a náhled pod kurzorem zmizí.

Keře mají navíc hustotu, kolísání počtu a volbu střídání druhů podle polohy.
Monstery, sloní uši a kapradiny mají každé vlastní štětec: osází zhruba polovinu buněk, na buňku jednu nebo dvě.
Každý keř, monstera, sloní ucho i kapradina na buňce má vlastní natočení a velikost.
Plocha je razítko: nové buňky vzniknou, existující se přepíšou i s objekty,
mazání udělá v mapě skutečnou díru.

Tráva má tři volby: **Květiny mezi stébly**, **Směs** (které druhy na ploše
vyrostou — Automaticky se řídí polohou, jinak Pobřežní, Louka nebo Kapradiny)
a **Vrstva** (Obojí / Jen trsy / Jen koberec). Směs i Vrstva se ukládají
k buňce, takže vedle sebe může být holý trs bez koberce a koberec bez trsů.

**Lekníny** rostou v bažině a u břehů jezer samy. Štětec na buňku zapíše, co tam má být
místo toho (lekníny, kvetoucí leknín, okřehek); mazání tam růst zakáže a **Automaticky**
ruční změnu zruší. Do mapy se ukládají jen tyhle změny (`waterPlants`).

**Tvorové** se plní z katalogu tvorů. Každý tvor má vlastní tlačítko a v panelu
se volí stáří. Na jedné buňce zůstane vždy jen jeden tvor; nový starý nahradí.
V režimu Mazat se tvor odebere.

Zaškrtávátko **Smečka** udělá z tvora člena smečky: když si všimne hráče, svolá
ostatní tvory se smečkou do 10 m (i jiného druhu). Ti k němu přiběhnou a zaútočí
spolu s ním. Sám přijde, když zavolá jiný.
Zaškrtávátko **Hlídka** udělá z tvora hlídku: nespí, nechodí k ohni ani do chýší
a vrací se na buňku, kam ho dáš, čelem od nejbližšího ohně s místy k sezení (vchod kempu).
Zaškrtávátko **Nevrací se** znamená, že tvor po zabití zůstane mrtvý napořád (jedinečný tvor).
**Úkolový** přiřadí tvora k úkolu: dostane jeho jméno a odstín, počítá se do něj a po zabití se nevrací.
Volba je jen u druhů, které nějaký úkol chce. Když je označených méně, než úkol potřebuje, editor
to po použití štětce i v popisku pod myší připomene (POZOR).
Štětec **Nastavit tvory** mění tahle nastavení tvorům, kteří už na mapě stojí: tahem
(začít jde kdekoli) označíš obdélník, vyberou se jen buňky s tvorem, a Enterem
nebo Aplikovat potvrdíš. Co necháš na **Neměnit**, zůstane tvorům, jak bylo; pravé tlačítko všechno vypne.
Tvor ve smečce má fialovou značku a fialové spojnice vedou ke členům smečky,
na které dovolá. Popisek pod myší u něj ukazuje „smečka“, případně „hlídka“.

Štětec **Obsah kontejnerů** (dole pod záložkami) označí štítkem každou
truhlu, goblinský koš a kostlivce v zobrazeném patře; zlatý štítek má výchozí obsah,
tyrkysový se značkou ✎ vlastní. Klik na kus otevře okénko s obsahem: **−/+** mění počet,
**×** předmět odebere, nabídka **Přidat předmět…** přidá další. Úprava platí hned (jde
vrátit klávesou Z) a ukládá se u kusu v mapě (`loot`); **Výchozí obsah** ji zahodí
a kus zase bere obsah svého druhu z katalogu dekorací.

Štětec **Dřevěné lávky** (záložka Povrch) kreslí prkenné plošiny na kůlech volně, ne po buňkách.
Tah myší natáhne novou plošinu; rohy skáčou po půl metru, výška je kousek nad terénem pod prvním
kliknutím, a když tah začne na jiné lávce, nová naváže v její výšce. Klik lávku vybere (modrá),
tah za okraj vybrané ji roztáhne, tah zevnitř posune. **Q/E** mění výšku po 5 cm (se Shiftem po
25 cm), **T** zapne a vypne zábradlí, **Delete** smaže, **Esc** nebo pravé tlačítko zruší výběr;
s mazáním (**X**) klik lávku smaže (lávka pod myší zčervená). Změna platí hned (bez Aplikovat)
a jde vrátit klávesou Z. Nastavení štětce má nápovědu, tlačítka výšky, zábradlí, smazání, **Výška
jako soused** (srovná vybranou s nejbližší výškou dotýkající se lávky) a volbu, zda nové lávky
dostanou zábradlí.
Nastavení přepíná tři nástroje: **Lávky** (všechno výše), **Schody** a **Kůly**. Se Schody stačí
najet na okraj lávky: zeleně se ukáže, kudy povedou, a klik je postaví. Když je naproti jiná
lávka (do 10 m), vedou k ní; je-li mezera krátká, schody sejdou na nižší lávku nebo začnou na
této. Jinak vedou na zem. Široké jsou 1,6 m a zábradlí dostanou podle volby pro nové lávky.
Kůly se postaví klikem na lávku nebo do 3 m od ní. Mazání (**X**) maže, co patří k vybranému
nástroji.
Zábradlí (jen nad hloubkou), kůly pod plošinami, trámy a spoje mezi dotýkajícími se plošinami
dopočítá stavba. Plošiny, schody a kůly se ukládají u stavby lávek v mapě (`buildings`, pole
`decks`, `stairs`, `bollards`); lávka, která se žádné nedotýká, založí novou stavbu `boardwalk`.
Když se lávky dvou staveb dotknou nebo je spojí schody, slijí se do jedné (přednost má
pojmenovaná, třeba přístav), aby spoj byl bez zábradlí.

V podzemním patře jsou zašedlé štětce, které umí zapisovat jen na povrch
(`brushAboveGroundOnly` v katalogu štětců): Tráva, Cesta, Kopec, Prohlubeň, Pláž,
Útes, Spojnice, Most, Ryby a Start hráče. Po přepnutí do podzemí se takový štětec
sám odvybere. Ryby půjdou povolit, až budou i jiné vodní plochy než moře; Tráva
a Cesta, až je hra bude umět vykreslit v jeskyni.

### Guma

Guma maže podle druhu věci, takže se nemusí vybírat štětec, který ji původně
položil. Vybereš, co se má mazat, tažením označíš buňky a Enterem smažeš:

- **Rostliny** — stromy, keře, houby, květiny, trávu i lekníny,
- **Předměty** — kameny, dřevo, suť, mušle, korály a táborák,
- **Cesta** — jen vrstvu cesty,
- **Terén** — srovná zem na nulu, zruší označení útesu a smaže most,
- **Tvorové** — tvora nebo hejno ryb,
- **Všechno** — dekorace, trávu, cestu, tvora, rybu i lekníny; dlaždici nechá.

Kurzor má u gumy červenou barvu, aby bylo vidět, že se maže.

**Start hráče** určí buňku, na které hráč začíná. Klikneš na jednu buňku a potvrdíš
(Enter). Aktuální start je v editoru vidět jako žlutý čtvereček. Změna se projeví
až při startu hry nebo načtení uložené pozice.

Když je vybraný štětec tvora, editor označí všechna spawní místa v mapě:

- **plný tyrkysový čtvereček** znamená živého tvora,
- **obrysový a ztlumený čtvereček** znamená mrtvého tvora, který čeká na obnovu,
- **zlatá značka** znamená úkolového tvora,
- **neutrální značka** znamená nové místo, které ještě není potvrzené.

Kruh kolem značky ukazuje poloměr toulání. U tvorů, kteří zůstávají na místě
(písečný běs), ukazuje oranžový kruh vzdálenost, na kterou si všimne hráče. Od
živého čtverečku vede tenká spojnice k místu, kde tvor skutečně stojí — jakmile
se zatoulá nebo vyrazí za hráčem, je to vidět. Stojí-li přímo na spawním místě,
spojnice se nekreslí. Tooltip u buňky vypíše druh, stáří, poloměr nebo vzdálenost
pozornosti a stav — živý, nebo přibližně kolik dní zbývá do obnovy. Prázdná mapa
znamená žádná spawní místa; editor žádné tvory nedoplňuje sám.

### Výška

Režim Výška nejdřív kreslí návrh a po potvrzení mění dlaždice. Výšky jdou od
**−15 do +24 m**, krok je **0,25 m**. Předvolby jsou −15, −10, −5, 0, 5, 10, 15, 20
a 24 m (klávesy 1–9); **Q** výšku o krok sníží, **E** zvýší.
Označená plocha se zvýrazní obrysem a průsvitnou hmotou změny (`heightHologram.js`):
zelený blok ukazuje, co přibude, červený, co se odebere, a jeho dno je nový povrch.
Hmota svítí i přes terén, takže je vidět i výkop. Na označených buňkách stojí jejich
nová výška — zeleně nahoru, červeně dolů, v závorce ta současná. U kurzoru je vidět
výška buňky pod myší.

- **Kopec** a **Prohlubeň** měří od země pod tahem: Kopec dá rovný vrchol o zvolenou
  výšku nad nejvyšší místo, Prohlubeň rovné dno o zvolenou hloubku (0,5–8 m) pod
  nejnižší místo. Svah si staví samy po 0,25 m, dokud nenarazí na okolní terén.
  Mazat dál vrací jejich buňky na výšku 0.
- **Strmý svah** spadne o 0,5 m na řadu.
- **Nepravidelný svah** část buněk vynechá, takže obrys není kruh.
- **Útes** drží svislou stěnu a na hranici se výška nedopočítává. Hrany vyšší
  než 2,0 m se jako útes označí automaticky.
- **Spojnice** srovná dvě místa na stejnou výšku.
- **Most** položí mostovku přes vodu nebo propadlinu.

Označený pás se srovná na jednu výšku, takže po něm jde přejít. Z vrací krok.

Volba **Výška buněk → Podle sousedů** dá každé označené buňce průměr výšek okolních
neoznačených buněk (zaokrouhlený na 0,25 m). Hodí se na srovnání díry nebo hrbolu
s okolím, třeba pod cestou: stačí přejet celou cestu a dát Aplikovat. Přepočítává se
při každém tahu, takže na buňkách je vidět výsledná výška ještě před potvrzením.

### Herní plocha

Razítko pro zakládání a přepisování země. Vybírá se podklad a výška; počítadlo
předem ukáže, kolik buněk se přepíše a kolik už v mapě je. Levá buňka přidává,
pravá odebírá, mazání se zapíná v panelu.

### Patra

Novou jeskyni začneš na povrchu kliknutím na stěnu útesu, pak táhneš výběr do skály
a dáš Aplikovat. Volba **Kopat do** v záložce Jeskyně určí, do kterého patra se jeskyně
zapíše: **Automaticky** vezme první patro, které je u toho útesu volné, jinak jde
vybrat konkrétní patro nebo **Nové patro**. Když už ve vybraném patře u útesu
jeskyně je, značka vchodu zoranžoví a nápověda upozorní, že se nová jeskyně s tou
starou spojí. V podzemním patře se dál kope, zasypává a táhnou chodby.

Záložka **Jeskyně** má nahoře seznam pater s rozsahem výšek podlahy.
Klik na řádek přepne patro, **✎** ho přejmenuje, **×** smaže patro, jen když je prázdné,
a **Nové patro** přidá další. Číslo patra je jen jmenovka: pořadí pod sebou určují výšky
podlah a víc jeskyní, které pod sebou neleží, smí sdílet jedno patro.

V podzemním patře jsou vidět čáry břehu ostrova a útesů na povrchu: plné ve skutečné
výšce povrchu, se svislými nožičkami na rozích a co čtyři políčka, a slabší kopie ve výšce
kopání, která ukazuje, nad kterými buňkami čára leží. Barva říká, jak vysoko je povrch nad výškou kopání (u útesu jeho pata): zelená do
0,6 m (tady může vzniknout vchod ven), oranžová pod 3 m skály nebo nad povrchem
(hrozí prokopnutí), modrošedá dost skály, tmavá přes 8 m. Přesné výšky ukáže nápověda
u kurzoru, když stojí u čáry. Fialově jsou jeskyně ostatních pater, každá s popiskem
patra a výšky podlahy; podle nich se dá napojit chodba na jeskyni nad nebo pod sebou.

V podzemním patře má okno tyto nástroje:

- **Vykopat** a **Zasypat** — tažením označíš obdélník, další tažení výběr rozšiřuje,
  pravé tlačítko buňku odebere. Pod nimi se volí povrch podlahy, výška podlahy
  (**−/+**, nebo **Q/E**) a světlá výška stropu (nejméně 3 m), vše po 0,25 m.
- **Chodba** — táhni od začátku ke konci. Chodba naváže na podlahu, u které začíná,
  a plynule klesne nebo stoupne k nastavené výšce podlahy. Mezi sousedními buňkami
  smí být rozdíl nejvýš 1 m, jinak ji okno hlásí jako příliš strmou.
- **Pojmenovat** — klik na jeskyni a jméno. Patří celé souvislé jeskyni v patře
  a hráč ho uvidí na mapě a v oznámení Objeveno. Prázdné jméno ho smaže.

Průchody nikde nekreslíš, vzniknou samy: vchod ven tam, kde podlaha navazuje na zem
vedle (rozdíl do 0,6 m), a průchod do jiného patra tam, kde se podlahy dvou pater
potkají stejně blízko. Okno pod nástroji vypisuje, co výběr udělá a co je v patře špatně,
a stejnou barvou to označí v mapě: zeleně vchod, oranžově prokopnutí ven, červeně nízký
strop, příliš strmou chodbu a strop, který prorazil povrch. Upozorní i na jeskyni bez
vchodu. Při nízkém stropu se objeví tlačítko **Zvednout nízký strop**.

Když je mezi zemí venku a podlahou vchodu výškový rozdíl, bývá u prahu vidět škvíra
do prázdna. Pomůže srovnat výšku buněk kolem vchodu.

Klik na **existující vchod** (na povrchu) přepíná jeho kamenný rám: Podle útesu →
Kamenný → Hliněný. Nápověda u kurzoru ukáže, jaký rám je teď a na jaký se přepne.
Volba se ukládá s mapou a jde vrátit klávesou Z.

## Voda

Voda je jedna hladina pro celou mapu, uložená jako nepovinné číslo `waterLevel`.
V editoru se zapíná tlačítkem **Voda** a hladina se ladí po **0,25 m**.
Skrytí vody je jen vizuální; data se nemění.

Jezera mají vlastní hladinu a ukládají se jako seznam `lakes` (buňka a výška hladiny).
Štětec **Jezero** (skupina Terén): klik do prohlubně ji naplní až po okraj, klik na
jezero zvedne hladinu o 0,25 m, pravé tlačítko ji o 0,25 m sníží a v režimu Mazat
jezero zmizí. Když by voda vytekla z mapy, jezero nevznikne. Tlačítko Voda skrývá
i jezera a řeky.

Štětec **Řeka** (skupina Terén): táhni myší od pramene k ústí — vznikne zvýrazněný návrh,
z jeho posledního políčka jde táhnout dál. Šipky ukazují směr proudu, kroužek pramen;
slabší modré šipky patří řekám, které už v mapě jsou. **Aplikovat** (Enter) řeku postaví, Esc návrh
zahodí. Řeka si vyhloubí koryto a teče ve směru tahu; do kopce nepoteče, hladina se drží pod
nejnižším břehem. V panelu se volí šířka (1 nebo 3 buňky) a hloubka (mělká se dá
přebrodit, hluboká ne). U zvolené hloubky jsou posuvníky od–do: stejné hodnoty dají
jednu hloubku, rozdílné se podél toku plynule střídají (mělčiny a tůně). Pravé tlačítko nebo režim Mazat řeku smaže a koryto zasype
(starší řeky, které si nepamatují původní zem, ho zasypou odhadem těsně nad bývalou
hladinu). Tah přes existující řeku
zakreslený úsek nahradí novou řekou s novou hloubkou. Zpět vrátí řeku i s korytem. Řeky se ukládají jako
seznam `rivers`. Vede-li trasa přes útes (spád aspoň 2 m mezi sousedními buňkami),
vznikne tam sám vodopád; jejich počet editor napíše po postavení řeky.

## Cesty

Cesta je samostatná vrstva `path`, ne dlaždice. Záznam má pozici a styl
(`dirt` / `stone` / `wood`), žádný `key`. Výšku terénu nemění, jen převezme
výšku buňky, na kterou se nakreslí. Vykresluje ji `src/systems/world/pathSystem.js`
podle sousedů:

- dva protilehlí sousedé = rovinka,
- dva sousedé do pravého úhlu = zatáčka,
- tři nebo čtyři sousedé = křížení nebo rozcestí T.

Šířka cesty je deterministická funkce světových souřadnic, takže se plynule vlní,
ale sousední segmenty na sebe navazují.

## Přestavba světa

Editor neposílá scéně pokyn „postav celou mapu znovu". Každý štětec v katalogu
štětců říká, co svou změnou rozhýbe, a scéna přestaví jen ty části:

- **terén** — země, voda a útesy (výšky, útes, pláž, most, spojnice, herní plocha, hladina vody),
- **dekorace** — stromy, keře, kameny, cesty, ohniště, květiny,
- **tvorové** — spawní místa tvorů,
- **ryby** — hejna ve vodě.

Položení tvora tedy nepřestaví vegetaci ani terén a ostatní tvorové zůstanou
stát tam, kde jsou, se stejným zdravím. Start hráče nepřestavuje nic — mění se
jen údaj v mapě. Štětec, který v katalogu žádný údaj nemá, spustí přestavbu
celou — nic se tak nerozbije tiše.

Dokud přestavba běží, svítí nahoře uprostřed proužek s tím, co se právě počítá.
Klikání neblokuje: další tah se jen zařadí za běžící práci.

Se štětci, které mění terén (`brushShapesTerrain` v katalogu štětců: Kopec, Prohlubeň,
Útes, Pláž, Spojnice, Most, Jezero, Řeka, Guma s volbou Terén), v nástrojích **Výška**
a **Herní plocha** a v záložce **Jeskyně** (kopání a zasypávání) se schovají všechny předměty
a tráva a hra stojí. Přepočítává se jen terén a voda; předměty se postaví znovu
jednou, až přepneš na jiný štětec nebo záložku nebo editor zavřeš.

Výška políčka má v editoru dvě jediná místa. Výšku zapsanou v mapě vrací
`EditorMode.cellHeightValue` (stejné pravidlo jako terén). Výšku, na kterou se kreslí
značky, obrys štětce a hologram, vrací scéna (`GameScene.cellSurfaceAt`). Když jsou předměty
schované, bere jen terén, protože výšky předmětů se do té doby nepřepočítávají.

## Kde editor bydlí

- `mapEditor.js` — spojuje režim, panely a scénu (otevření, zavření, panely, štětec, plocha, Zpět);
  jeho části: `mapInput.js` (klávesy a myš), `mapOverlays.js` (značky, hologram a popisky výšek,
  kruhy tvorů), `mapReadouts.js` (popisky pod myší), `mapFloors.js` (patra a jeskyně),
  `mapSave.js` (neuložené změny a uložení), `mapWater.js` (hladina moře), `mapLakes.js`
  a `mapRivers.js` (jezera a řeky), `mapLoot.js` (štítky a okénko obsahu kontejnerů),
- `editorMode.js` — stav editoru (režim, štětec, návrh); zápis do mapy dělají jeho části:
  `editorBrushApply.js` (použití štětce), `editorLayoutEdits.js` (úpravy buněk),
  `editorHeights.js` (výšky), `editorArea.js` (herní plocha), `editorFloors.js` (patra),
  `editorJoinBridge.js` (spojnice a mosty), `editorHistory.js` (Zpět),
  `editorQuery.js` (co je v buňce, otisk mapy), `editorLoot.js` (obsah kontejnerů),
- `editorSettings.js` — čísla a pomocné výpočty společné pro víc částí,
- `editorHud.js` — hlavní panel editoru a horní lišta, `hudTabs.js` — co leží ve které jeho záložce
  (editor se otevírá F2 nebo tlačítkem Editor mapy v pauze),
- `modelPhotos.js` — focení modelů, `brushPictures.js` — který obrázek patří ke kterému tlačítku,
- `brushFinder.js` — políčko Hledat a naposledy použité, `brushIndex.js` — co jde najít a v jakém pořadí,
- `brushPanel.js`, `areaPanel.js`, `heightPanel.js`, `floorPanel.js`, `walkPanel.js` — nastavení vkládaná pod tlačítka, `lootPanel.js` — samostatné okénko obsahu,
- `heightHologram.js`, `heightLabels.js`, `heightRamp.js` — náhled změny výšek a barvy výšek,
- `brushMarks.js` — zvýraznění věcí z vybraného štětce,
- `creatureOverlay.js` — značky spawních míst a náhledy tvorů,
- `src/data/catalogs/brushes.js` — definice štětců,
- `src/data/catalogs/mapFile.js` — formát souboru mapy,
- `vite.mapSaver.js` — zápis mapy do souboru při vývoji.

Technický průvodce projektem je v [DEV.md](../../DEV.md), hráčský popis hry
v [README.md](../../README.md). Aktuální úkoly a známé chyby jsou v
[TODO.md](../../TODO.md).
