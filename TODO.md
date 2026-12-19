# TODO

Krátký seznam aktuálních úkolů. Hotové položky se odsud mažou; historie patří do gitu.

### Před vydáním

- [ ] Ověřit, že ve vydané verzi je testovací přepínání bojových dovedností (F8 a Shift+F8) vypnuté. Obě zkratky jsou teď omezené na vývojovou verzi.

### Lovec Kaimo (rozvaliny u cesty)

- [ ] Hlas Kaima z ElevenLabs (pozdrav, rozloučení, chrápání).

### Železo

- [ ] Rozmístit štětcem Ložisko železa ložiska po mapě (útesy, jeskyně).
- [ ] Projít ve hře a v editoru: pokládání ložisek na útes a do jeskyně, klik na horní část ložiska, těžbu a že z vytěženého zůstane jen kámen i po načtení; tavení v peci (plamen, kleknutí); železné kopí v ruce a na zádech.
- [ ] Model hliněné pece z Meshy místo pece složené v kódu (`furniture_furnace`). Komín musí být nahoře uprostřed otevřený, plamen přidává hra.
- [ ] Model ložiska z Meshy místo tvaru z kódu (`ore_iron_a`). Nejdřív jen první tvar, vyzkoušet na něm barvu i vytěženou verzi, teprve potom druhý. Vybrat variantu s čistě šedým kamenem a rudou v oddělených kusech.
  - Prompt: `Iron ore deposit protruding from a cliff wall, cluster of rough rock boulders with chunky iron ore nodules and thick ore veins embedded in the front side, wider than tall, flat back side, flat bottom, plain neutral mid-grey rock with no brown or yellow tint, strongly saturated rusty orange ore, sharp clean color boundary between ore and rock, no rust stains on the grey rock, flat even lighting, no baked shadows, stylized realistic game asset, single object, no ground, no plants, no moss`
- [ ] Barva ložiska podle útesu: šedý kámen modelu přebarvit texturou okolní stěny (kamenná i hliněná) jako u kamenů obkladu (`cliffStonePlugin.js`), oranžové rudě nechat barvu z modelu. Rozlišení rudy od kamene se musí dodělat.
- [ ] Vytěžené ložisko u modelu z Meshy: po posledním úderu vyměnit za vytěženou verzi (tvar z kódu už jen schová rudu a kámen nechá). Musí mít stejný tvar jako plné, proto ji udělat v Blenderu z téhož modelu (rudu zatlačit dovnitř, díry ztmavit, nechat trochu rzi), ne zvlášť v Meshy. Rozhodnout, jestli se ložiska po čase obnoví (dnes ne).
- [ ] Druhý tvar ložiska z Meshy (`ore_iron_b`), až se osvědčí první.
  - Prompt: `Tall narrow iron ore outcrop leaning against a cliff wall, stacked cracked rocks split by one wide diagonal iron ore vein, smaller ore lumps at the base, flat back side, flat bottom, plain neutral mid-grey rock with no brown or yellow tint, strongly saturated rusty orange ore, sharp clean color boundary between ore and rock, no rust stains on the grey rock, flat even lighting, no baked shadows, stylized realistic game asset, single object, no ground, no plants, no moss`
- [ ] Modely železné sekery a krumpáče z Meshy (dnes vypadají jako kamenné). Jako předlohu přiložit obrázek kamenné verze, po vložení zkontrolovat úchop.
  - Sekera: `Hand-forged iron axe, simple single-bladed dark iron head with visible hammer marks and a brighter sharpened edge, straight wooden handle, head bound with rope and leather strips, primitive survival castaway craft, full length, standing vertically, head at the top, stylized realistic game asset, single object`
  - Krumpáč: `Hand-forged iron pickaxe, slightly curved double-pointed dark iron head with visible hammer marks and worn brighter tips, straight wooden handle, head bound with rope and leather strips, primitive survival castaway craft, full length, standing vertically, head at the top, stylized realistic game asset, single object`
- [ ] Projít kovárnu u srubu: vzhled, plamen nad výhní, postoj u kovadliny, recepty železné sekery, krumpáče a kopí.
- [ ] Model kovárny z Meshy (dnes složená v kódu, `furniture_forge`) a zvuk kladiva na kovadlině (dnes zní úder krumpáče).
- [ ] Rozhodnout, jestli kovárnu přesunout do přístavu, kde by kovat naučil některý z pirátů (železné nástroje jako odměna za cestu).
- [ ] Ikony: železná ruda, ingot, železná sekera, krumpáč a kopí.
- [ ] Další recepty ze železa: železné šípy (luk dnes zná jen jeden druh střeliva), šavle.

### Vzácné rostliny na vlastnosti

- [ ] Rozmístit štětcem Květiny (Býčí květ u goblinů a kanců, orchidej na římsách u vodopádů, lotos v bažině, květ v jeskyních a ruinách).

### Počasí

Střídá se jasno, oblačno, mlha, déšť a bouřka (`data/catalogs/weather.js`, Shift+N přepne). Jasno a oblačno asi 60–70 % času, déšť jen pár minut.
- [ ] Později k dešti: mokrá tráva.
- [ ] Zvážit záblesk blesku i na vodě.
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

### Výkon

- [ ] Změřit, jestli spojení drobných částí terénu do větších celků zrychlí výběr viditelných objektů. Ověřit i výhled na okraji obrazovky a odkrývání jeskyní.
- [ ] Prověřit ryby (v původním měření asi 3 % času procesoru).

### Luk a šípy
- [ ] Vrátit `startItems` v `catalogs/player.js` (dnes dávají zkušební výbavu).
- [ ] Předměty do nových políček výbavy (políčka už v knize jsou: vlevo Hlava, Záda, Tělo, Nohy, vpravo Ruce, Prsten, Boty, Doplněk, dole Zbraň a Druhá ruka; ikony prázdných políček jsou provizorní kresby):
  - **Druhá ruka**: štít (z krunýře, už v seznamu výbavy). Chrání jen při volné levé ruce: s pochodní nebo lukem se pověsí na záda a nechrání; popisek to řekne.
  - **Doplněk**: jedna věc, mezi kterými se vybírá. První je toulec. Nápady na později: lucerna u pasu (světlo bez pochodně), váček na byliny (rychlejší léky), goblinský talisman (odolnost proti jedu), pouzdro na vrhací nože, pirátský kompas (poklady na mapě).
  - **Záda**: plášť. **Prsten**: zatím bez nápadu.
- [ ] **Ruční míření** – odstranit automatický výběr a sledování tvora. Až do vypuštění šípu sledovat kurzor. Doladit střelbu těsně u postavy, na malé tvory a přes výškové rozdíly.
- [ ] **Dráha šípu** – výseč nahradit jemnou průsvitnou stopou skutečné dráhy až k překážce, terénu nebo hranici 22 m. Šířkou naznačit rozptyl. V klidu se míření postupně ustálí, chůze přesnost zhorší.
- [ ] **Ovládání** – krátké levé kliknutí vystřelí rychle, držení zahájí míření, puštění vystřelí. Běh nebo úskok přípravu zruší bez ztráty šípu. Vyřešit zrušení vestoje. Pravé tažení jen otáčí kamerou.
- [ ] **Pohyb a animace** – propojit vytažení šípu, stání (`bowAim`), pomalou chůzi (`bowWalk`), couvání (`bowBack`) a vypuštění (`bowShot`) bez opakovaného sahání do toulce. Ověřit úkroky a soulad tětivy s rukou.
- [ ] **Zásah** – když šíp zasáhne tvora, bojové statistiky určí poškození. I nejhorší hod znamená slabý zásah místo „Minul“.
- [ ] **Výuka luku** – zkusit naučené soustředění při delším držení levého tlačítka. Ukázat připravenost, porovnat přesnost, sílu a pomalejší pohyb. Základní výstřel stojí jen šíp. Případnou cenu soustředění řešit až po zkoušce.

### Až později
- [ ] Vrátit ležení na začátku hry: `START_LYING` v `playerSystem.js` na `true`.
- [ ] Goblinský kemp: kůly s lebkami.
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

### Boj, energie a viditelný pokrok postavy

**Energie a série s kyjem čekají na ověření proti goblinímu válečníkovi.** Z bodu 5c je připravený bonus, zavrávorání zatím chybí. Po každé ucelené změně uvést, co ve hře zkusit, a počkat na potvrzení hráče. Schválené body mazat, čísla ostatních ponechat.

- [ ] 1. Běžné útoky všemi zbraněmi i pěstmi zdarma. Ověřit útok při nulové energii a obnovu energie i během série. Zachovat spotřebu šípů, cenu sprintu, úskoku a těžby. U bezplatných ran skrýt cenu i varování o nedostatku energie.
- [ ] 5a. Na kyji přesunout Drtivou ránu z pravého tlačítka na konec série bez dalšího kliknutí a bez ceny energie. Levé kliknutí provede jednu ránu, držení řetězí stejné rány. Pravé tažení vždy otáčí kamerou. Při přechodu zachovat ovládání dosud neupravených zbraní.
- [ ] 5b. Neučený útočí obouruč bez pevné série. Učeň třetí ránu zakončí silovým úderem shora, Bojovník čtvrtou technickým sekem 242. Obojí zkusit jednoručně i s pochodní. F8 přepíná stupeň, Shift+F8 vrací naučené dovednosti.
- [ ] 5b. Učeň s kyjem – ověřit proti goblinovi švih zprava, zpětný švih a Drtivou ránu shora. Zkontrolovat úchop, okamžiky zásahů, přechody mezi ranami i návrat do postoje po puštění tlačítka, s pochodní i bez ní.
- [ ] 5c. Zkusit pro závěr série o čtvrtinu vyšší poškození. Porovnat čas porážky goblina na jednotlivých stupních. Pokud úder není dost výrazný, zkusit krátké zavrávorání bez trvalého ochromení nepřítele. Ověřit jediný zásah na cíl a rozdělení poškození mezi více cílů.
- [ ] 5d. Po delší pauze, úskoku, schování nebo výměně zbraně začít od první rány. Zkusit, zda se nevyplatí připravovat závěr série mácháním do prázdna. Po zásahu umožnit úskok i během návratu do krytu. Před dopadem nejdřív zachovat dosavadní omezení.
- [ ] 5e. S každou zbraní upravit výuku, popisky dovedností, ceny, ukazatele u lišty a README.md. Zachovat naučené stupně. Po převodu všech zbraní odstranit samostatný útok pravým tlačítkem a slevy na něj. Zachovat pravé kliknutí v oknech, na mapě a v editoru.

**Tři styly boje zblízka — porovnat před laděním praxe**

- [ ] 5f. Drtivé (kyj) — přenést váhu do rány, při dopadu krátce přibrzdit zbraň, těžký zvuk a viditelné zavrávorání po silném zakončení. Zkusit přerušení nápřahu běžného nepřítele. Omezit opakované přerušování. U seku 242 ověřit, že kyj působí těžce i bez zvuku.
- [ ] 5g. Sečné (šavle, sekera) — ostří plynule projde širším obloukem do dalšího nápřahu. Vyzkoušet menší ztrátu poškození při zásahu dvou sousedních cílů. Omezit celkovou škodu proti davu. Šavle rychle mění směr, sekera má delší nápřah a důraznější dopad.
- [ ] 5h. Bodné (kopí, krumpáč) — soustředit zásah na jediný cíl v úzkém směru, který odpovídá dráze hrotu. Kopí využije odstup a rychlé stažení po výpadu, krumpáč krátký oblouk shora a vytažení hrotu. Zkusit částečné proniknutí zbrojí při přesném zakončení.
- [ ] 5i. Kyj, šavli a kopí porovnat ze stejné kamery proti jednomu goblinovi, dvojici vedle sebe a cíli ve zbroji. Ověřit volbu podle situace, čitelnost beze zvuku a soulad dosahu se zásahem. Zachovat slabiny tvorů (želva, divočák). Nové účinky vázat na konkrétní útok zblízka, aby je nezdědily šípy, kousnutí ani těžba.

**Zbývá ověřit ve hře s kyjem**

- [ ] 2. Neučený s kyjem střídá čtyři samostatné švihy. Při delším držení zkontrolovat práci nohou, předklon, obě ruce na násadě a návrat do krytu. S pochodní vyzkoušet tasení i schování kyje, opačné pořadí a F8. Pochodeň se má schovat, přestat ubývat a po schování kyje se vrátit. Od Učně lze držet obojí.
- [ ] 3. Porovnat dráhu kyje proti goblinovi i nízkému cíli. Ověřit návaznost na závěr série, zvuk, stopu zbraně a reakci při zásahu i minutí. Zkontrolovat také těžbu.
- [ ] 4. Porovnat klikání a držení, puštění po každé ráně, změnu cíle, schování a výměnu zbraně. Zkontrolovat rovnováhu Neučeného po minutí. Další návaznosti Bojovníka zvažovat až po zkoušce celé série.
- [ ] 6. Doladit stávající úskok na mezerníku hned po kyji. Porovnat odraz, kotoul, dopad a návrat do postoje ze stání, úkroku, couvání a po ráně. Bez směru uskočit od kurzoru. Zkontrolovat klouzání, poskočení, otočení těla, průchod zbraně zemí a zastavení u překážky. Nejdřív zachovat 3 m za 0,75 s, ochranu 0,5 s a základní cenu 20 energie. Potom samostatně vyzkoušet opakované úskoky, sprint a obnovu energie v delším boji.

**Praxe mezi stupni — až po schválení rozdílů na kyji**

- [ ] 7. Na jednoručních zbraních navrhnout tempo praxe za skutečný boj. Vyřešit minutí, více cílů jednou ranou, přechod k učiteli a strop u Bojovníka. Máchání do prázdna nic nepřidá. Praxe sama neodemkne vyšší stupeň.
- [ ] 8. Propojit praxi s pohybem a přehledem v Dovednostech. Porovnat 0, 25, 50, 75 a 100 % od nejistého provedení přes postoj, návrat a návaznost až po zvládnutí. Po výuce se postava nesmí pohybově zhoršit. Ověřit uložení a návrat podle pravidel ukládání v DEV.md a .clinerules.

**Rozšíření — vždy jedna zbraň nebo dovednost na kontrolu**

- [ ] U všech zbraní odlišit stupně už při tasení a v postoji. Neučený zkouší jednotlivé pohyby bez pevné série, Učeň zvládá základní kombinaci s obměnami, Bojovník střídá návazné kombinace se silným závěrem. U luku rozdíl vyjádřit při zakládání, míření a pohybu.

- [ ] 9. Společná dovednost jednoručních zbraní, vlastní pohyb pro každou. Po kyji šavle s plynulými seky, potom sekera a krumpáč s důrazným dopadem. Při výměně zachovat praxi a rozlišit boj od práce.
- [ ] 10. U kopí zkusit jako zakončení série přesný dlouhý výpad, u pěstí kop. Hráč už začíná jako Učeň Rvačky. Luk vyřešit samostatně podle délky držení levého tlačítka v části výše.
- [ ] 11. Mrštnost promítnout do úskoku a návratu do postoje, Houževnatost do zavrávorání a Dlouhý dech do zadýchání po boji. Zachovat délku ochrany při úskoku a čitelnost zásahu.
- [ ] 12. Reakce hráče a nepřátel podle směru a síly zásahu. Během vlastního útoku zkusit jen pohyb trupu bez zrušení rány. U nepřátel sladit nápřah s varováním na zemi a ukázat odkrytí po minutí. Ověřit na goblinovi, pak po druzích.
- [ ] 13. Samostatně vyzkoušet krátké přibrzdění pohybu při silné ráně a jemné zachvění kamery při kritické. Ověřit, že se nerozchází obraz s bojem. Nakonec odlišit tasení, schování, ostražitost po boji, mistrovské protočení šavle a ukázku pohybu při výuce.

**Po doladění animací — revize zvuků boje**

- [ ] 14. Poslechnout si stejný souboj s různými zbraněmi, jednotlivé rány i delší sérii. Porovnat švih do prázdna, minutí, škrábnutí, běžný a kritický zásah. Šavle a sekera dnes sdílejí zvuk dopadu, stejně jako kopí a krumpáč. Zapsat, co ponechat, co přeladit a které nahrávky chybějí.
- [ ] 15. Nejdřív vyzkoušet na kyji souhru švihu, dopadu, hlasu a reakce protivníka. Podle poslechu doplnit varianty pro další zbraně, pěsti, kop a luk. Ověřit, že i bez obrazu jde poznat výsledek útoku a že při zásahu více tvorů zvuky nepřehluší varování před dalším útokem.

### Etapa 4 — doladění boje

- [ ] Výbava: brnění na sloty zvedá obranu o procento ze základu se stropem, zbraně útok.
- [ ] Úrovně a vlastnosti: vyzkoušet ve hře proužek zkušeností, novou úroveň a tlačítka +; doladit zkušenosti za tvory, kolik jich chce úroveň, 3 body za úroveň a co dává bod. Zvážit vliv obratnosti na rychlost.
- [ ] Záblesk obrysu při zásahu (zvuk zásahu už mají oba tvorové).

### Goblini a jejich kemp (−43…−37, −10…−3, hliněná prohlubeň mezi skalami)

Tlupa 5 goblinů a šaman jako vůdce. Goblini jsou chytřejší než zvířata: drží zbraně a žijí v kempu. Šaman umí jedno jednoduché kouzlo.

1. **Nabíjení foukačky.** Animace nabíjení mezi výstřely goblinky; v Meshy nebude, udělat kódem.

### Zvuky, které ve hře chybí

- [ ] Další várka zvuků z ElevenLabs (prompty zatím nenapsané):
  - Výroba: smyčka práce rukama (pletení, škrábání kamenem) a u ponku (ťukání, škrábání dřeva), vlastní zvuk hotového kusu u ponku.
  - Úkoly: posun (jemný cinkot), nový nález v deníku (šustění pergamenu).
  - Nová úroveň: výraznější vzestupná fanfára místo dnešních `level_up_1–2`.
  - Pirát: mumlání při každé replice rozhovoru, pozdrav a rozloučení, chrápání ve spánku.
  - Postava: suché polknutí (žízeň), zavrzání při sednutí a vstání, ulehnutí do postele.
  - Plný batoh: vlastní zvuk místo obecného `denied`.

- [ ] Hudba ve hře: vymyslet systém výběru (den/noc, klid versus souboj) místo dnešního náhodného střídání skladeb; nové skladby z ElevenLabs Music (menu, přístav a hospoda už mají vlastní, ve hře přibyla jedna).
- [ ] Přístav a hospoda: projít ve hře přepínání hudby (dosah přístavu 8 buněk), smyčky přístavu (den a noc) a hospody a její občasné zvuky (korbel, kostky, mince, smích). Chybí říhnutí.
- [ ] Postupně nahradit zvuky ze stažených balíčků vlastními z ElevenLabs (seznam podle `public/assets/audio/CREDITS.txt`): kroky na hlíně, dřevě, kameni a ve vodě, sekání, těžba, pochodeň a oheň (TomMusic); příboj, jeskyně, řeka a vodopád (smyčky TomMusic); písečný běs a trhání trávy (Darkworld; po nahrazení odpadá kontrola jeho licence); švihnutí při minutí (`miss_1–6`, stažené bez licenčních údajů).

## Džungle

- [ ] Zarostlé ruiny (−67…−59, 14…23) jsou návrh z kvádrů; později nahradit kusy 3D modely (zdi, oblouky, sloupy, dlažba).

### Výroba a vaření (chybějící obrázky a modely)
- [ ] Palec při jídle: neřídí se (u masa leží ze strany dlaně přes spodek masa); ostatní prsty se zavírají po povrch jídla.
- [ ] Kameny ke sběru: projít ve hře velikost obyčejného kamene (`loose_stone`, zmenšený `rock_small`), hromádku kamínků za 5 kusů a kolik jich na mapě leží.
- [ ] Prkna: na zemi jsou modely z Meshy (dva tvary, čtyři velikosti), sbírají se jako předmět Prkno; šest jich leží u vraku. Projít ve hře velikosti. Nový obrázek prken z pěti modelů (`planks_meshy.jpg`) projít na srubu, vraku, mostě, nábytku a dřevěné cestě; jas a rozptyl se ladí v `tools/plankAtlas.mjs`. Lana mostu a vraku mají obrázek z rovného lana (`rope_meshy.jpg`): projít barvu (`ropeTint` mostu, `rope.color` vraku) a hustotu pramenů (`ROPE_TEXTURE_TILE`). Kulatiny (srub, vrak, lavičky) a kmínky chýší mají kresbu z modelů (`tools/logTexture.mjs`); projít jas a barvu. Skutečné modely kmínků v zábradlí a schodech srubu zkoušeny 3. 12. 2026 a vráceny: tmavá kůra a pahýly k srubu nesedí, z dálky je vidět jen barva a silueta. Dřevo ke sběru (`tools/scatter/wood.mjs`): 47 suchých kmínků s kůrou (`props/wood_pole`) v hustém porostu (štětec Dřevo ke sběru) a 24 kusů vybledlého vyplaveného dřeva (`props/wood_log`) na pláži (štětec Vyplavené dřevo ke sběru); trám ve štětci Naplavené dřevo. Projít velikosti a kolik dřeva dávají. Modely kmínků se hodí i na goblinský kemp (sušák, kůly s lebkami). Dál: drobnosti z prken kolem srubu, modely drobností na stůl, kotvy, loďky a děl. Dál: model dřeva (dělá uživatel), nakonec oprava lanového mostu (−55…−51, 3) prkny a lany.
- [ ] Modely z Meshy (obrázek v Gemini na purpurovém pozadí → Image to 3D; trojúhelníky, ~2 000, textura 1024, GLB do `_sources/`; do hry přes `tools/prepareItems.mjs`, ikona z modelu přes `tools/bl_icon.py`). Prompty jsou v konverzaci z 26. 11. 2026.
  - Hotové modely v `public/assets/props/` (zatím nepoužité): bylina, krunýř.
  - Na vyhazování z inventáře: kabát, kalhoty a boty (u oblečení přiložit ikonu jako předlohu barev). Kámen na zemi = dekorace `loose_stone`.
  - Výbava (až na ni dojde): nůž, štít z krunýře, palmový klobouk. Vesta z listů až po domluvě (napasování na postavu v Blenderu).

- [ ] Dekorace: léčivé byliny mohou být špatně umístěné ve skále (na strmých/útesových buňkách) — přeskočit nebo odsunout od stěny; dořešit s novým (objemovým) terénem.
- [ ] Pirátský srub u útesu (−20…−18, 11…14): pravidla v `DEV.md`, sekce „Stavby". Přízemí, patro s pavlačí, schody, střecha a porůstání jsou hotové jako pokus; chůze dovnitř, dveře, nábytek a knihovna na páku hotové. V editoru hotový pohled do staveb, volné pokládání dekorací i na podlahy srubu a štětec Přesun (Shift + klik). Později zvuk odsouvání knihovny a vybavení z Meshy (chodba −21,12 se dá v editoru prodloužit). Okenice ne (piráti na tropickém ostrově je neřešili).
  - [ ] Nábytek srubu jako dekorace. Volně stojící kusy a drobnosti jsou hotové. Pracovní místa jsou hotová jako pokus (ponk ve štětci Výroba spolu s táborákem, lucerna v Drobnostech, `DEV.md`, „Pracovní místa“); vyzkoušet ve hře a v editoru. Další etapa:
    4. Ve srubu zatím zůstává knihovna s pákou (tajné dveře), houpací síť, police, sítě a vlajka — vyřeší stavění po dílech v editoru (rozhodnuto: podlaha po buňkách, stěny po hranách, otvory, patro; zábradlí, schody a střechu dopočítá stavba, nábytek jako volně položené dekorace).
  - [ ] Stavby, otevřené otázky: stěny srubu vrhají stín a zastaví dohled (`metadata.volume`); tvor u zavřených dveří (dnes je zmatený a vzdá to — obléhání nebo vyražení?); zvednutá podlaha (dnes jen pár cm, výš chce výšku chůze ze stavby a schod u dveří); tráva a dekorace pod podlahou se neschovávají; veranda.
  - [ ] Doplňky volného pokládání: jemnější otáčení než po 45°, drobnosti přenášet spolu se stolem, na kterém leží. Vyzkoušet kokosy a listy u volně položené palmy a vejce v hnízdě.
- [ ] Pirátský přístav (−107…−75, 73…87): budovy mají jako pokus plné stěny s okny a střechy z prken; hospoda je dvoupatrová (výklenek s cedulí „U Rezavé kotvy“, menší patro s pavlačí, venkovní schody), uvnitř kulaté stoly, výčepní pult se stoličkami a police; sklad je vyšší s mezipatrem a žebříkem. Projít ve hře. Uživatel doplní palmy a porost. Štětec Dřevěné lávky vyzkoušet v editoru, i nové nástroje Schody (klik na okraj lávky) a Kůly a slévání dotýkajících se lávek do jedné stavby.
  - [ ] Přístav bude živý: až budou modely pirátů, přidat hostinského a další obyvatele. Hostinský si pamatuje kapitána E. B. (prodal mu trám na kýl) a krok kapitoly 1 v hospodě („Hledej kapitánovu stopu“) může vést přes rozhovor s ním místo stránky na stole.
- [ ] Světla v přístavu: lucerny ve stavbách svítí i z dálky jen do své místnosti — vyzkoušet, jestli zdí nic neprosvítá.
- [ ] Rozhodnout o šířce plynulého okraje pláže.
- [ ] Světla znovu od základu: vymyslet praktičtější systém, ve kterém může svítit víc luceren, táboráků a pochodní najednou a světlo neprojde zdí. Dnes jsou jen dvě přidělovaná světla ohně (jedno se stínem pro nejbližší lucernu či táborák, jedno bez stínu pro pochodeň), takže druhá rozsvícená lucerna do okolí nesvítí. Druhé světlo se stínem zkoušeno 26. 11. 2026: materiály země pak mají 17 textur z 16 možných a nábytek, lucerny a tvorové (max 4 světla) by přišli o slunce. Podklady v `DEV.md`, „Světla ohně“.
