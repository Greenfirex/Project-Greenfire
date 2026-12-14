# TODO

Krátký seznam aktuálních úkolů. Hotové položky se odsud mažou; historie patří do gitu.

### Vzácné rostliny na vlastnosti

Býčí květ (síla), Větrná orchidej (obratnost), Železný lotos (výdrž), Měsíční květ (inteligence): snězení dá natrvalo +1 a nedorůstají. 2–3 kusy od každé na mapě.
- [ ] Modely a ikony jsou ve hře (`tools/prepareFlowers.mjs`): projít velikost, záři květů a světlo na zem, úchop při jídle.
- [ ] Rozmístit štětcem Květiny (Býčí květ u goblinů a kanců, orchidej na římsách u vodopádů, lotos v bažině, květ v jeskyních a ruinách).
- [ ] Ve hře vyzkoušet sebrání, snězení, přírůstek v knize postavy a že po uložení a načtení nedorostou.

### Počasí

Střídá se jasno, oblačno, mlha, déšť a bouřka (`data/catalogs/weather.js`, Shift+N přepne). Jasno a oblačno asi 60–70 % času, déšť jen pár minut.
- [ ] Projít ve hře vzhled všech pěti druhů ve dne i v noci a plynulý přechod mezi nimi (trvá dvě herní hodiny).
- [ ] Déšť (hotový jako pokus): projít ve hře kapky u staveb, pod korunami, v jeskyni a v noci, mokrou a lesklou zem a její schnutí, kroužky kapek na moři, jezerech a řekách. Později mokrou trávu.
- [ ] Mlha v bažině (hotová jako pokus): projít ve hře hustotu mlhy a oparu v bažině za jasna, za mlhy a v noci a přechod při odchodu z bažiny.
- [ ] Zvuky počasí (hotové jako pokus): projít ve hře hlasitost deště, větru a hromů vůči lesu a moři, bubnování na střechu ve srubu a hospodě, ztišení v jeskyni.
- [ ] Blesky (hotové jako pokus): projít ve hře sílu záblesku ve dne a v noci, jak často se blýská a zpoždění hromu (`WEATHER_LIGHTNING`, `flashLight` ve `WEATHER_LOOK`). Zvážit záblesk i na vodě.
- [ ] Táborák v dešti (hotový jako pokus): projít ve hře páru a přikrčení plamene, syčení, uhašení bouřkou a text v okně vaření.
- [ ] Výdrž pochodně (hotová jako pokus): projít ve hře ubývání v ruce, zrychlení v dešti, slábnutí plamene, dohoření a pruh na liště i v batohu. Zapíchnuté pochodně v bouřce ztlumené.
- [ ] Později: opotřebení nástrojů (sekera, krumpáč, zbraně) jako společný systém předmětů s výdrží; pochodeň do něj převést. Souvisí s obchodem a vyhazováním z batohu (načatá pochodeň jde vždy poslední).
- [ ] **Promoknutí (další na řadě, schválený návrh):** postava venku v dešti (ne pod střechou, ne v jeskyni) a v mělčině postupně moká, v lijáku a ve vodě rychleji. Dva stupně v liště efektů (`scenes/sceneSurvival.js`, `updateTimedEffects`): **Vlhký** = odolnost proti blesku −25 %, proti ohni +25 %; **Mokrý** = −50 % / +50 %. Mezi stupni ukazatel, jak moc. Schne samo pomalu, pod střechou rychleji, u hořícího táboráku nejrychleji. Odolnosti hráče jsou v `playerStatsSystem.js` (dnes nulové); ohnivě útočí goblinský šaman, bleskem zatím nic. Mokrost se ukládá (u vlastníka stavu, stará data = suchý). Nejdřív ověřit, jak se pozná, že postava stojí v mělčině. Vidět na postavě: oblečení a kůže ztmavnou a víc se lesknou (vlhký slabě, mokrý výrazně; nejdřív ověřit materiály postavy) a občas z ní odkápnou kapky, které řídnou, jak schne. Pára při sušení u ohně ne.
- [ ] Později k promoknutí: v bouřce občas blesk udeří do mokré postavy venku (vzácně, ne smrtelně).
- [ ] Další vliv počasí na hraní: dešťová voda do nádoby (až půjde z batohu vyndávat věci), zvířata se schovají.
- [ ] Hudbu vybírat i podle počasí (viz Hudba ve hře níže).

### Severní bažina a osada domorodců

Navázat u prvního bodu. Od jezera pod třemi vodopády vede na sever úzká řeka. Kolem rozvětvené delty zachovat skalní stupně i průchody mezi nimi. Po každé etapě počkat na kontrolu ve hře.

Osada leží na severozápadě mezi rameny řeky (−82, 168). Většinu mokřadů ponechat divokou, bez lávek, s mělčinami, hustým porostem a skrytými místy pro vzácné suroviny.

- [ ] Projít strážní strom u vstupu (−78, 157): dutina, točité schody, nástupiště a skrývání stromu. Potom lanový most z nástupiště k táboru.
- [ ] V editoru vyzkoušet Pařez s kořeny v Mrtvém dřevě.
- [ ] Projít soutěsku (−72, 140), obejít skalní podstavec a vystoupat od moře přes nádvoří (−69, 170) do Chrámu zatopeného slunce (−69, 164). V osadě od jižní brány (−78, 160) zkontrolovat ostrůvky, schody, vybavení a odkrývání sedmi chýší i posezení u ohniště.
- [ ] Večer zkontrolovat pochodně a světlušky, ve dne vodu, lekníny, okřehek a padlé kmeny. Porovnat výkon. V editoru vyzkoušet volbu Z kulatin u nových lávek i schodů.
- [ ] Po kontrole přidat modely obyvatel a jejich denní činnosti. Dva strážci na nádvoří mají zastavit hráče před schody do chrámu. Později krokodýly, žáby, vzdálené bubny, sběr rákosu, jílu a bylin, obchod a úkoly.
- [ ] Až budou připravené modely z Meshy, vyzkoušet nízkou bažinnou trávu, zelený rákos, orobinec a suchý rákos s latami.

### Rybářský kemp (−38, 49)

- [ ] **Přístřešek dodělat (dnes nefunguje dobře):** model z Meshy (`tools/prepareShelter.mjs`, `buildingLeanTo.js`) je pořád moc velký; postava i věci se do podlahy pořád propadají (zapuštění podlahy do země nepomohlo, příčinu nejdřív najít v kódu a ověřit ve hře); kapradiny visí ve vzduchu místo na střeše (tvar střechy `leanTo.shape` v katalogu asi nesedí na model, nebo je špatně výška či otočení).
- [ ] V editoru nahradit dvě postele slamníky (`furniture_mattress`) a ve hře projít, jestli na nich piráti leží ve správné výšce.
- [ ] Vlastní ikona kempu na mapu (dnes chatka): kresba z Gemini, prompt je v konverzaci ze 14. 12. 2026.

### Výkon

- [ ] Změřit, jestli spojení drobných částí terénu do větších celků zrychlí výběr viditelných objektů. Ověřit i výhled na okraji obrazovky a odkrývání jeskyní.
- [ ] Prověřit ryby (v původním měření asi 3 % času procesoru).

### Luk a šípy
- [ ] Vyzkoušet ve hře (nová hra: luk a 30 šípů jsou v batohu, pak luk vybavit a X): výstřel, zásah, sbírání zapíchnutých šípů, šípy v kořisti, schování pochodně. Doladit čísla (`bow` v `TOOL_TYPES`: rychlost, rozptyl, poškození, `keep`). Až to sedí, vrátit `startItems` v `catalogs/player.js`.
- [ ] Předměty do nových políček výbavy (políčka už v knize jsou: vlevo Hlava, Záda, Tělo, Nohy, vpravo Ruce, Prsten, Boty, Doplněk, dole Zbraň a Druhá ruka; ikony prázdných políček jsou provizorní kresby):
  - **Druhá ruka**: štít (z krunýře, už v seznamu výbavy). Chrání jen při volné levé ruce: s pochodní nebo lukem se pověsí na záda a nechrání; popisek to řekne.
  - **Doplněk**: jedna věc, mezi kterými se vybírá. První je toulec. Nápady na později: lucerna u pasu (světlo bez pochodně), váček na byliny (rychlejší léky), goblinský talisman (odolnost proti jedu), pouzdro na vrhací nože, pirátský kompas (poklady na mapě).
  - **Záda**: plášť. **Prsten**: zatím bez nápadu.
- [ ] Toulec vyzkoušet ve hře (nová hra: je v batohu, nasadit do políčka Doplněk): šípy v toulci ubývají se zásobou (nejvýš 6), kratší pauza luku (`bowReload` u předmětu), popisky, recept u ponku. Ověřit, jestli ho převezme dvojník v knize. Toulec visí na zádech křížem s lukem a drží ho provaz kolem hrudníku, který se při nasazení přimkne k tělu postavy. Poloha a provaz jsou `wear.back` u předmětu (ateliér: `--wear quiver --arrows 2 --view back`).
- [ ] Doladit držení luku v ruce v ladičce luku (`tools/capture/bow.html` na běžícím dev serveru): pěst má luk opravdu obejmout a nošení při stání, chůzi a běhu má vypadat přirozeně; ověřit i výstřel. Výsledek z ladičky přenést do `grip` a `carry` u luku v `TOOL_TYPES`.
- [ ] **Ruční míření** – odstranit automatický výběr a sledování tvora. Až do vypuštění šípu sledovat kurzor. Doladit střelbu těsně u postavy, na malé tvory a přes výškové rozdíly.
- [ ] **Dráha šípu** – výseč nahradit jemnou průsvitnou stopou skutečné dráhy až k překážce, terénu nebo hranici 22 m. Šířkou naznačit rozptyl. V klidu se míření postupně ustálí, chůze přesnost zhorší.
- [ ] **Ovládání** – krátké levé kliknutí vystřelí rychle, držení místo opakované střelby zahájí míření, puštění vystřelí. Pravé kliknutí při míření, běh nebo úskok přípravu zruší bez ztráty šípu. Pravé tažení dál otáčí kamerou. Bez nové klávesy.
- [ ] **Pohyb a animace** – propojit vytažení šípu, stání (`bowAim`), pomalou chůzi (`bowWalk`), couvání (`bowBack`) a vypuštění (`bowShot`) bez opakovaného sahání do toulce. Ověřit úkroky a soulad tětivy s rukou.
- [ ] **Zásah** – když šíp zasáhne tvora, bojové statistiky určí poškození. I nejhorší hod znamená slabý zásah místo „Minul“.
- [ ] **Postoje luku** – místo naučeného Mířeného výstřelu vyzkoušet Soustředěný postoj. Pravým kliknutím mimo míření přepínat mezi základním a naučeným postojem. Aktivní postoj ukázat u lišty a pamatovat si ho po uložení hry. Doladit vyšší poškození a přesnost výměnou za pomalejší pohyb a střelbu a vyšší spotřebu energie.

### Bestiář
- [ ] Bestiář: projít ve hře záložku Bestiář v deníku, texty tvorů a prahy odemčení (1, 3, 5, 8 zabití).
- [ ] Odolnosti tvorů (jedna silná, jedna slabá) vyzkoušet v boji a doladit. Zbroj má zatím jen kajmanka; pozor, odečítá se od každé rány a hráč dnes dává 1–7.

### Až později
- [ ] Vrátit ležení na začátku hry: `START_LYING` v `playerSystem.js` na `true`.
- [ ] Goblinský kemp: kůly s lebkami.
- [ ] Lék na otravu (otrava ze šipky goblinky už ve hře je).
- [ ] Velké ladění čísel v boji (všichni tvorové včetně goblinů).

## Postava

- [ ] Nová postava s oddělenými prsty: vygenerovat znovu v Meshy (obrázky zepředu, z boku a zezadu kvůli textuře zad; přirozený postoj a normálně silná zápěstí; prsty od sebe), kostru udělat v Meshy. Zkouška z 9. 12. 2026 (zahozená) ověřila postup: v Blenderu přejmenovat kosti na jména trosečníka, doplnit `head_end`, `headfront` a kost pusy, srovnat klidovou pózu na trosečníka (i natočení dlaní) a pohyby z knihovny přenést přes klidovou pózu. V kódu je potřeba ohýbat prsty napříč dlaní (od ukazováčku k malíčku), ne podle osy kosti ruky, a láhev držet z boku osou pěsti. Tělo na díly pro zbroje rozřezat v Blenderu (Tripo kvůli tomu není potřeba); každý kus zbroje řekne, které díly těla schová.
- [ ] Úchopy předmětů spolehlivěji (až s novou postavou; dnes prsty kolem pochodně a luku nesedí a násada nejde dlaní):
  - Hotové pózy úchopu z Blenderu (pěst na tyč, luk, láhev…) se skutečně ohnutými klouby místo dnešního ohnutí všech kloubů o stejný úhel; hra vybere pózu a jen ji dotáhne.
  - Modely držených věcí připravit s počátkem uprostřed madla a osou podél madla (skript v Blenderu), aby nová věc „zacvakla“ do ruky bez ladění čísel u předmětu.
  - Pomocný uzel na dlani pro zbraň už hra má (hand slot). Ohýbání se zachováním objemu (Preserve Volume) se do hry nepřenese; ověřit, jestli ho Babylon neumí.
- [ ] Zvážit zmenšení 2K textur nebo celého GLB, pokud bude start hry pomalý.
- [ ] Update animací hráče: knihovna Meshy má spoustu nových animací, které hráč nemá. Projít je a vybrat nové nebo lepší (až po prvním NPC, pirátovi).

## Voda

- [ ] Doladit po novém vlnění: sytost barvy podle hloubky, síla nábřežní pěny a lesk slunce.

### Etapa 3 — kořist

- [ ] Doladit množství kořisti podle stáří tvora a rozhodnout, jestli má část padat na zem.

### Etapa 4 — doladění boje

- [ ] Výbava: brnění na sloty zvedá obranu o procento ze základu se stropem, zbraně útok.
- [ ] Úrovně a vlastnosti: vyzkoušet ve hře proužek zkušeností, novou úroveň a tlačítka +; doladit zkušenosti za tvory, kolik jich chce úroveň, 3 body za úroveň a co dává bod. Zvážit vliv obratnosti na rychlost.
- [ ] Záblesk obrysu při zásahu (zvuk zásahu už mají oba tvorové).
- [ ] Zvážit ztrátu batohu při smrti hráče.

### Goblini a jejich kemp (−43…−37, −10…−3, hliněná prohlubeň mezi skalami)

Tlupa 5 goblinů a šaman jako vůdce. Goblini jsou chytřejší než zvířata: drží zbraně a žijí v kempu. Šaman umí jedno jednoduché kouzlo.

1. **Nabíjení foukačky.** Animace nabíjení mezi výstřely goblinky; v Meshy nebude, udělat kódem.

### Zvuky, které ve hře chybí

- [ ] Další várka zvuků z ElevenLabs (prompty zatím nenapsané):
  - Výroba: smyčka práce rukama (pletení, škrábání kamenem) a u ponku (ťukání, škrábání dřeva), vlastní zvuk hotového kusu pro ruční výrobu i ponk; syčení u ohně pustit už na začátku pečení, ne jen u hotového kusu.
  - Úkoly: nový úkol (svitek), posun (jemný cinkot), splněno (menší fanfára); nový nález v deníku (šustění pergamenu). Dnes hrají jen obecné `notice` (zvuk otevření okna).
  - Nová úroveň: výraznější vzestupná fanfára místo dnešních `level_up_1–2`.
  - Pirát: mumlání při každé replice rozhovoru, pozdrav a rozloučení, chrápání ve spánku.
  - Postava: kručení v břiše (hlad), suché polknutí (žízeň), tlukot srdce při málo zdraví, zakašlání při otravě, zavrzání při sednutí a vstání, ulehnutí do postele.
  - Plný batoh: vlastní zvuk místo obecného `denied`.

- [ ] Hudba ve hře: vymyslet systém výběru (den/noc, klid versus souboj) místo dnešního náhodného střídání skladeb; nové skladby z ElevenLabs Music (menu, přístav a hospoda už mají vlastní, ve hře přibyla jedna).
- [ ] Přístav a hospoda: projít ve hře přepínání hudby (dosah přístavu 8 buněk), smyčky přístavu (den a noc) a hospody a její občasné zvuky (korbel, kostky, mince, smích). Chybí říhnutí.
- [ ] Postupně nahradit zvuky ze stažených balíčků vlastními z ElevenLabs (seznam podle `public/assets/audio/CREDITS.txt`): kroky na hlíně, dřevě, kameni a ve vodě, sekání, těžba, pochodeň a oheň (TomMusic); příboj, jeskyně, řeka a vodopád (smyčky TomMusic); písečný běs a trhání trávy (Darkworld; po nahrazení odpadá kontrola jeho licence); švihnutí při minutí (`miss_1–6`, stažené bez licenčních údajů).

## Džungle

- [ ] Zarostlé ruiny (−67…−59, 14…23) jsou návrh z kvádrů; později nahradit kusy 3D modely (zdi, oblouky, sloupy, dlažba).

### Výroba a vaření (chybějící obrázky a modely)
- [ ] Nové okno výroby (recepty vlevo, detail vpravo, filtry, nástroje, ponk, víc kusů naráz): vyzkoušet ve hře u ponku, u ohně i klávesou V. Nové recepty: klacky (dřevo → 3, ostrý kámen), pochodeň, prkna (u ponku, sekera), kokosová miska už nespotřebuje ostrý kámen.
- [ ] Kamenný krumpáč (u ponku, těží velké balvany) a opečené houby (u ohně): hotové jako pokus. Doladit úchop krumpáče v ruce i na boku (`grip`, `sheath` u `stone_pick`, zatím převzaté od sekery) a úchop hub při jídle (`hold` u `roast_mushroom`, ladička úchopu). Vyzkoušet těžení balvanů.
- [ ] Práce postavy při výrobě (ruční vestoje, u ponku, v podřepu u ohně): vyzkoušet ve hře, hlavně jestli postava stojí u ponku a ohně na správném místě (`near` v `playerCraft.js`) a jestli smyčka práce necuká.
- [ ] Pečené vejce v ruce má nový model: doladit úchop v dlani (`scale`, `turn`, `at`, `thumbward` u `cooked_egg`).
- [ ] Palec při jídle: neřídí se (u masa leží ze strany dlaně přes spodek masa); ostatní prsty se zavírají po povrch jídla.
- [ ] Ostrý kámen a kamenná sekera: vyzkoušet ve hře recepty, kácení tasenou sekerou a doladit úchop sekery v ruce i na boku (`grip`, `sheath` u `stone_axe`). Ostré i obyčejné kameny na mapě rozhazuje `tools/scatter/stones.mjs`.
- [ ] Kameny ke sběru: projít ve hře velikost obyčejného kamene (`loose_stone`, zmenšený `rock_small`), hromádku kamínků za 5 kusů a kolik jich na mapě leží.
- [ ] Léky (hotové jako pokus): kokosová miska, bylinková pasta (20 zdraví) a léčivá kaše od táboráku (45). Vyzkoušet recepty a doladit úchop v dlani (`hold` u `herb_paste` a `herb_mash`); obě zatím hrají zvuk jedení vejce.
- [ ] Prkna: na zemi jsou modely z Meshy (dva tvary, čtyři velikosti), sbírají se jako předmět Prkno; šest jich leží u vraku. Projít ve hře velikosti. Nový obrázek prken z pěti modelů (`planks_meshy.jpg`) projít na srubu, vraku, mostě, nábytku a dřevěné cestě; jas a rozptyl se ladí v `tools/plankAtlas.mjs`. Lana mostu a vraku mají obrázek z rovného lana (`rope_meshy.jpg`): projít barvu (`ropeTint` mostu, `rope.color` vraku) a hustotu pramenů (`ROPE_TEXTURE_TILE`). Kulatiny (srub, vrak, lavičky) a kmínky chýší mají kresbu z modelů (`tools/logTexture.mjs`); projít jas a barvu. Skutečné modely kmínků v zábradlí a schodech srubu zkoušeny 3. 12. 2026 a vráceny: tmavá kůra a pahýly k srubu nesedí, z dálky je vidět jen barva a silueta. Dřevo ke sběru (`tools/scatter/wood.mjs`): 47 suchých kmínků s kůrou (`props/wood_pole`) v hustém porostu (štětec Dřevo ke sběru) a 24 kusů vybledlého vyplaveného dřeva (`props/wood_log`) na pláži (štětec Vyplavené dřevo ke sběru); trám ve štětci Naplavené dřevo. Projít velikosti a kolik dřeva dávají. Modely kmínků se hodí i na goblinský kemp (sušák, kůly s lebkami). Dál: drobnosti z prken kolem srubu, modely drobností na stůl, kotvy, loďky a děl. Dál: model dřeva (dělá uživatel), nakonec oprava lanového mostu (−55…−51, 3) prkny a lany.
- [ ] Modely z Meshy (obrázek v Gemini na purpurovém pozadí → Image to 3D; trojúhelníky, ~2 000, textura 1024, GLB do `_sources/`; do hry přes `tools/prepareItems.mjs`, ikona z modelu přes `tools/bl_icon.py`). Prompty jsou v konverzaci z 26. 11. 2026.
  - Hotové modely v `public/assets/props/` (zatím nepoužité): bylina, krunýř.
  - Na vyhazování z inventáře: kabát, kalhoty a boty (u oblečení přiložit ikonu jako předlohu barev). Kámen na zemi = dekorace `loose_stone`.
  - Výbava (až na ni dojde): nůž, štít z krunýře, palmový klobouk. Vesta z listů až po domluvě (napasování na postavu v Blenderu).
- [ ] Vyzkoušet ve hře okno Vaření (klik na hořící táborák) a doladit léčení: maso 20 zdraví po 2 za sekundu, vejce 12 po 1,5.

- [ ] Dekorace: léčivé byliny mohou být špatně umístěné ve skále (na strmých/útesových buňkách) — přeskočit nebo odsunout od stěny; dořešit s novým (objemovým) terénem.
- [ ] Pirátský srub u útesu (−20…−18, 11…14): pravidla v `DEV.md`, sekce „Stavby". Přízemí, patro s pavlačí, schody, střecha a porůstání jsou hotové jako pokus; chůze dovnitř, dveře, nábytek a knihovna na páku hotové. V editoru hotový pohled do staveb, volné pokládání dekorací i na podlahy srubu a štětec Přesun (Shift + klik). Později zvuk odsouvání knihovny a vybavení z Meshy (chodba −21,12 se dá v editoru prodloužit). Okenice ne (piráti na tropickém ostrově je neřešili).
  - [ ] Nábytek srubu jako dekorace. Volně stojící kusy a drobnosti jsou hotové. Pracovní místa jsou hotová jako pokus (ponk ve štětci Výroba spolu s táborákem, lucerna v Drobnostech, `DEV.md`, „Pracovní místa“); vyzkoušet ve hře a v editoru. Další etapa:
    4. Ve srubu zatím zůstává knihovna s pákou (tajné dveře), houpací síť, police, sítě a vlajka — vyřeší stavění po dílech v editoru (rozhodnuto: podlaha po buňkách, stěny po hranách, otvory, patro; zábradlí, schody a střechu dopočítá stavba, nábytek jako volně položené dekorace).
  - [ ] Stavby, otevřené otázky: stěny srubu vrhají stín a zastaví dohled (`metadata.volume`); tvor u zavřených dveří (dnes je zmatený a vzdá to — obléhání nebo vyražení?); zvednutá podlaha (dnes jen pár cm, výš chce výšku chůze ze stavby a schod u dveří); tráva a dekorace pod podlahou se neschovávají; veranda.
  - [ ] Doplňky volného pokládání: jemnější otáčení než po 45°, drobnosti přenášet spolu se stolem, na kterém leží. Vyzkoušet kokosy a listy u volně položené palmy a vejce v hnízdě.
- [ ] Pirátský přístav (−107…−75, 73…87): budovy mají jako pokus plné stěny s okny a střechy z prken; hospoda je dvoupatrová (výklenek s cedulí „U Rezavé kotvy“, menší patro s pavlačí, venkovní schody), uvnitř kulaté stoly, výčepní pult se stoličkami a police; sklad je vyšší s mezipatrem a žebříkem. Projít ve hře. Uživatel doplní palmy a porost. Štětec Dřevěné lávky vyzkoušet v editoru, i nové nástroje Schody (klik na okraj lávky) a Kůly a slévání dotýkajících se lávek do jedné stavby.
- [ ] Světla v přístavu: lucerny ve stavbách svítí i z dálky jen do své místnosti — vyzkoušet, jestli zdí nic neprosvítá.
- [ ] Rozhodnout o šířce plynulého okraje pláže.
- [ ] Světla znovu od základu: vymyslet praktičtější systém, ve kterém může svítit víc luceren, táboráků a pochodní najednou a světlo neprojde zdí. Dnes jsou jen dvě přidělovaná světla ohně (jedno se stínem pro nejbližší lucernu či táborák, jedno bez stínu pro pochodeň), takže druhá rozsvícená lucerna do okolí nesvítí. Druhé světlo se stínem zkoušeno 26. 11. 2026: materiály země pak mají 17 textur z 16 možných a nábytek, lucerny a tvorové (max 4 světla) by přišli o slunce. Podklady v `DEV.md`, „Světla ohně“.
