# TODO

Krátký seznam aktuálních úkolů. Hotové položky se odsud mažou; historie patří do gitu.

### WebGPU

WebGPU je výchozí, WebGL zůstává jako volba v Možnostech.

- [ ] Opravit přesun hráče v `tools/benchmark.mjs` pro aktuální `editorMovePlayer` a rozpoznat skutečně spuštěný grafický režim.
- [ ] Zmenšit paměť hry, teď skoro 3 GB z asi 4,4 GB. Hlavní části: body modelů 0,7–0,8 GB, 28 400 objektů a 40 400 pomocných uzlů nejvýš 0,7 GB (kreslí se jich asi 6 000), mapy přechodů terénu 0,35 GB, které po nahrání potřebuje jen editor a obnova po výpadku grafiky.
- [ ] Hraním ověřit ve WebGPU písek, vodu, trávu, obrysy zvířat a noční stíny.

### Před vydáním

- [ ] Pořádný playtest příběhu první kapitoly (základní průchod je ověřený). Od nové hry: tabák, hostinský, vrak, maják, kresba, kámen pod ohněm; i v opačném pořadí, nejdřív přístav a potom starý pirát. Tábor u vraku (−51, −7): spaní a sezení pirátů, vrakoví běsi, kladivo, Drobkova tři jídla, přiznání, hádka a život po úkolu i po načtení. Krysy u srubu a ukvákané Kvakouny: značky, ukazatel pod hodinami, zabití před přijetím úkolu.
- [ ] Po vyzkoušení páčení smazat zkušební klávesu F4 (`previewLockpick`, `relock`).
- [ ] Ověřit, že ve vydané verzi je testovací přepínání bojových dovedností (F8 a Shift+F8) vypnuté. Obě zkratky jsou teď omezené na vývojovou verzi.
- [ ] Velké ladění čísel v boji (všichni tvorové včetně goblinů).
- [ ] Rozhodnout, jestli má část kořisti z tvorů padat na zem.
- [ ] Výroba z nové kořisti: chrániče nebo hrudní plát z krunýřů písečného běsa (chce i model na postavu), pera na šípy, žláza na otrávené šípy.

### Čeká na Meshy

Sem patří všechno, co potřebuje model nebo animaci z Meshy. Postavy vždy v A-póze (paže šikmo dolů), jinak nesednou pohyby převzaté od ostatních.

- [ ] **Třískovo kladivo** do ruky na bušení do lodi (dnes složené v kódu, `buildHammer` v `sceneCampLife.js`) a z něj ikona předmětu (dnes jen znak 🔨).
  - Prompt: `Old carpenter claw hammer, dark forged iron head with worn edges, straight wooden handle polished by use, full length, standing vertically, head at the top, stylized realistic, 3D game asset, isolated single object on a plain white background, no scenery, no environment`
- [ ] **Animace nošení bedny** pro Drobka, jen kdyby chůze s pažemi upravenými kódem vypadala špatně.
  - Prompt: `Walking slowly forward in place while carrying a heavy wooden crate in front of the belly with both arms, elbows bent, back leaning slightly backward, short heavy steps, seamless loop`
- [ ] **Lovec z osady**, stráž u západní lávky (dnes Kaimo s jiným odstínem). Co ve hře vyměnit, je napsané nahoře v `nativeSentry.js`; potom nový portrét `native_sentry.webp`.
  - Prompt: `Stern tribal swamp warrior, muscular adult man, shaved sides with short black topknot, dark green and white face paint, reed and leather shoulder guard, bone necklace, woven reed loincloth with leather belt, wrapped forearms, bare feet, empty hands, A-pose with straight arms angled down 45 degrees away from the body, stylized realistic game character, 3D game asset, isolated single character on a plain white background, no weapon, no base, no scenery, no environment`
- [ ] **Opilec** z hospody (dnes Povaleč s jiným odstínem). Co ve hře vyměnit, je napsané nahoře v `pirateDrunkard.js`; portrét nepotřebuje.
  - Prompt: `Cheerful drunken old pirate, skinny man with a small round belly, flushed red nose and cheeks, half-closed eyes, messy grey hair, patchy stubble, stained open linen shirt, loose striped trousers held by a rope, one boot missing, empty hands, A-pose with straight arms angled down 45 degrees away from the body, stylized realistic game character, 3D game asset, isolated single character on a plain white background, no weapon, no base, no scenery, no environment`
- [ ] **Nosič** z přístavu (dnes Ukecanec s jiným odstínem). Co ve hře vyměnit, je napsané nahoře v `pirateDockhand.js`; portrét nepotřebuje.
  - Prompt: `Grumpy pirate dock worker, broad-shouldered strong man in his forties, thick arms, short dark beard, frowning face, faded blue headscarf, sleeveless canvas shirt, leather shoulder pad, wide leather back belt, rolled up trousers, worn sandals, empty hands, A-pose with straight arms angled down 45 degrees away from the body, stylized realistic game character, 3D game asset, isolated single character on a plain white background, no weapon, no base, no scenery, no environment`
- [ ] **Kostlivec s obouručním mečem**, nový nepřítel. Návrh: strážce hrobky v kryptě u Pobořené svatyně a v zavalené chodbě za ní. Meč je zvlášť, aby šel dát do ruky.
  - Prompt: `Undead skeleton tomb guard, human skeleton with sturdy slightly thickened aged yellow-brown bones, cracked skull with deep dark eye sockets and missing teeth, ribcage filled with dark rotten cloth, tarnished bronze collar, one dented bronze shoulder plate, bronze bracer on one forearm, torn grey burial cloth wrapped around the hips, bare bony legs clearly separated, empty hands, A-pose with straight arms angled down 45 degrees away from the body, legs slightly apart, stylized realistic game character, 3D game asset, isolated single character on a plain white background, no weapon, no base, no scenery, no environment`
  - Obouruční meč (pomalé rány s velkým rozmachem, údery zkusit převzít od hráče): `Ancient two-handed greatsword, long broad straight double-edged blade with chipped edges, dark tarnished bronze with green patina, faint worn engravings near the hilt, wide simple crossguard, long two-handed grip wrapped in rotten leather, heavy round pommel, full length, standing vertically, blade at the top, stylized realistic, 3D game asset, isolated single object on a plain white background, no scenery, no environment`
- [ ] **Kostlivec s kuší**, střílí z dálky. Kuše je zvlášť; šipku udělat z šípu.
  - Prompt: `Undead skeleton crossbowman, human skeleton with sturdy slightly thickened pale grey bones, skull under a ragged dark brown leather hood, deep dark eye sockets, ribcage filled with dark rotten cloth, torn studded leather vest, leather strap across the chest, bolt quiver on the right hip, worn leather gloves, torn short trousers ending above the knees, bare bony legs clearly separated, empty hands, A-pose with straight arms angled down 45 degrees away from the body, legs slightly apart, stylized realistic game character, 3D game asset, isolated single character on a plain white background, no weapon, no base, no scenery, no environment`
  - Kuše: `Ancient wooden crossbow, dark weathered wood stock, tarnished bronze bow arms, taut thick string, simple bronze trigger, worn leather wrapping, no bolt loaded, lying horizontally, full length, stylized realistic, 3D game asset, isolated single object on a plain white background, no scenery, no environment`
- [ ] **Lich**, návrh: boss v zavalené chodbě za hrobkou. Hůl je zvlášť.
  - Prompt: `Ancient undead lich, tall gaunt skeletal sorcerer, sturdy dark ivory bones with remnants of dried skin, long narrow skull, deep dark eye sockets, tall broken bronze crown, wide tarnished bronze collar with a green gemstone, tattered dark purple burial robe split open at the front from the waist down, ragged hem above the ankles, fitted torn sleeves, bronze rings on long bony fingers, both legs clearly visible and separated, empty hands, A-pose with straight arms angled down 45 degrees away from the body, legs slightly apart, stylized realistic game character, 3D game asset, isolated single character on a plain white background, no weapon, no base, no scenery, no environment`
  - Hůl: `Ancient lich staff, long straight shaft of dark petrified wood, tarnished bronze bands, top shaped as bronze claws holding a rough green crystal, full length, standing vertically, crystal at the top, stylized realistic, 3D game asset, isolated single object on a plain white background, no scenery, no environment`
- [ ] **Kamenný strážce** do Zapomenuté síně v Ďáblově propasti (−57…−49, −12…−8, patro −2). Dnes ji hlídají jen hryzokrysy.
  - Prompt: `Ancient stone guardian golem, heavy humanoid body built from weathered carved ruin blocks, moss and small ferns growing in the cracks, broken column drum shoulders, worn blank stone face, massive fists, empty hands, A-pose with straight arms angled down 45 degrees away from the body, stylized realistic game character, 3D game asset, isolated single character on a plain white background, no weapon, no base, no scenery, no environment`
- [ ] Popsané ve svých oddílech níž: železná sekera a krumpáč (Železo), bažinné trávy a obyvatelé osady (Severní bažina), hrudní plát z krunýřů (Před vydáním), obyvatelé přístavu (Výroba a vaření), oltář (Džungle).

- [ ] **Lepší modely jídel** (dnes vlastní z Blenderu, `tools/bl_food.py`). Nejslabší jsou míchaná vejce a krysí ocásky, ostatní jen kdyby se nelíbily. Po výměně znovu změřit držení v `items.js`.
  - Míchaná vejce: `Rustic half coconut shell bowl filled with fluffy creamy scrambled eggs and sliced brown mushrooms, a few chopped green herbs, stylized realistic, 3D game asset, isolated single object on a plain white background, no spoon, no scenery, no environment`
  - Krysí ocásky: `Three roasted rat tails wrapped around a thin sharpened wooden stick, crispy browned skin, bare lower half of the stick, standing vertically, stylized realistic, 3D game asset, isolated single object on a plain white background, no plate, no scenery, no environment`

### Kapitola 1

- [ ] Druhá kapitola (odloženo, podrobný návrh je na konci `tools/_temp/kapitola1.html`): vrátit kámen lidem z bažin.
  - Strážci drží osadu i nádvoří chrámu zavřené do konce první kapitoly. S kamenem hráče pustí, i když přijde sám.
  - Kaima kámen zaujme: možná je to to, co se kdysi z chrámu ztratilo, ale byl moc mladý. Doprovodí hráče do osady. Cestou přepadení gobliny a zelená voda, Kaimo nemůže umřít.
  - Úkoly pro osadu (návrh): goblini ve strážní věži, prázdná loďka rybáře, noční hlídka u brány s hlasem za vraty.
  - Konec: kámen v chrámu, voda klesne, odkryje schody a zespodu něco zaklepe. Potřebuje modely strážců, starší a obyvatel.

### Maják

- [ ] Vybrat strážce do přízemí.

### Krypta u Pobořené svatyně

- [ ] Rozhodnout, kam povede zavalená chodba z hrobky.

### Tábor u vraku

- [ ] Vlastní zvuk kladiva do dřeva z ElevenLabs (dnes půjčený zvuk sekání sekerou).
- [ ] Hlasy obou pirátů (zatím mlčí).

### Runový kámen

- [ ] Po vyzkoušení přidat další místa: vrak, maják, kruh totemů.

### Rybaření

- [ ] Projít ve hře: odevzdat Starou Bábu, prodej ryb Bručounovi, výroba prutu a návnady, oprava prutu.

### Železo

- [ ] Rozmístit štětcem Ložisko železa ložiska po mapě (útesy, jeskyně).
- [ ] Projít ve hře a v editoru: pokládání ložisek na útes a do jeskyně, klik na horní část ložiska, těžbu a že z vytěženého zůstane jen kámen i po načtení; tavení v peci (plamen, kleknutí); železné kopí v ruce a na zádech.
- [ ] Barva ložiska na hliněném útesu: kámen ložiska dnes vždy přebírá kamennou stěnu, i když stojí u hliněné.
- [ ] Rozhodnout, jestli se vytěžená ložiska po čase obnoví (dnes ne).
- [ ] Modely železné sekery a krumpáče z Meshy (dnes vypadají jako kamenné). Jako předlohu přiložit obrázek kamenné verze, po vložení zkontrolovat úchop.
  - Sekera: `Hand-forged iron axe, simple single-bladed dark iron head with visible hammer marks and a brighter sharpened edge, straight wooden handle, head bound with rope and leather strips, primitive survival castaway craft, full length, standing vertically, head at the top, stylized realistic game asset, single object`
  - Krumpáč: `Hand-forged iron pickaxe, slightly curved double-pointed dark iron head with visible hammer marks and worn brighter tips, straight wooden handle, head bound with rope and leather strips, primitive survival castaway craft, full length, standing vertically, head at the top, stylized realistic game asset, single object`
- [ ] Projít kovárnu u srubu: vzhled, plamen nad výhní, postoj u kovadliny, recepty železné sekery, krumpáče a kopí.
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

### Západ ostrova

Holý tvar je v mapě: pohoří (−139, 87), propast (−145, 50), Písečná propast (−142, 117) a bažina až k dunám (−115, 160). Hory padají rovnou do moře, pod nimi se dá projít jen mělčinou. Na plošinu Zlomeného kruhu (−134, 7) se chodí jen po hřebeni.

- [ ] Projít ve hře nový terén a doladit výšky v editoru.
- [ ] Projít ve hře: tři úkoly lovkyně Poštolky (terče, Párač, toulec v Jezerní sluji) a porost v horách, na dunách (kosti, suché akácie) a v bažině.
- [ ] Úkol Král dun od Poštolky, až ve druhé kapitole (západ je do té doby zavřený).
- [ ] Doladit Zlomený kruh (−134, 4…30): rozmístění, nepřátelé na nádvoří, truhla a runový kámen na podstavec, účel kruhu.
- [ ] Postavit pohřbenou loď na vyznačeném půdorysu (−148, 143). Ploché kameny potom smazat.
- [ ] Potom železo, jeskyně ve svahu a tvorové.

### Severní bažina a osada domorodců

Navázat u prvního bodu. Od jezera pod třemi vodopády vede na sever úzká řeka. Kolem rozvětvené delty zachovat skalní stupně i průchody mezi nimi. Po každé etapě počkat na kontrolu ve hře.

Osada leží na severozápadě mezi rameny řeky (−82, 168). Většinu mokřadů ponechat divokou, bez lávek, s mělčinami, hustým porostem a skrytými místy pro vzácné suroviny.

- [ ] Projít strážní strom u vstupu (−78, 157): dutina, točité schody, nástupiště a skrývání stromu. Potom lanový most z nástupiště k táboru.
- [ ] V editoru vyzkoušet Pařez s kořeny v Mrtvém dřevě.
- [ ] Projít soutěsku (−72, 140), obejít skalní podstavec a vystoupat od moře přes nádvoří (−69, 170) do Chrámu zatopeného slunce (−69, 164). V osadě od jižní brány (−78, 160) zkontrolovat ostrůvky, schody, vybavení a odkrývání sedmi chýší i posezení u ohniště.
- [ ] Večer zkontrolovat pochodně a světlušky, ve dne vodu, lekníny, okřehek a padlé kmeny. Porovnat výkon. V editoru vyzkoušet volbu Z kulatin u nových lávek i schodů.
- [ ] Po kontrole přidat modely obyvatel a jejich denní činnosti. Dva strážci na nádvoří mají zastavit hráče před schody do chrámu. Později krokodýly, žáby, vzdálené bubny, sběr rákosu, jílu a bylin, obchod a úkoly.
- [ ] Až budou připravené modely z Meshy, vyzkoušet nízkou bažinnou trávu, zelený rákos, orobinec a suchý rákos s latami.

### Výbava postavy

- [ ] Předměty do nových políček výbavy (políčka už v knize jsou: vlevo Hlava, Amulet, Tělo, Nohy, vpravo Ruce, Prsten, Boty, Doplněk, dole Zbraň a Druhá ruka; ikony prázdných políček jsou provizorní kresby):
  - **Druhá ruka**: želví štít je hotový. Ve hře ověřit chůzi, běh, údery, jídlo a sbírání s ním v ruce.
- [ ] **Štít na zádech** – ověřit usazení na zádech spolu s toulcem (překrytí, šípy, provaz toulce) a animace kolem něj: sahání do toulce, výměna pochodně (štít teď skočí na záda bez pohybu ruky), chůze, běh a kotoul.
  - **Doplněk**: jedna věc, mezi kterými se vybírá. První je toulec. Nápady na později: lucerna u pasu (světlo bez pochodně), váček na byliny (rychlejší léky), goblinský talisman (odolnost proti jedu), pouzdro na vrhací nože, pirátský kompas (poklady na mapě).
  - **Prsten**: zatím bez nápadu.

## Voda

- [ ] Doladit po novém vlnění: sytost barvy podle hloubky, síla nábřežní pěny a lesk slunce.

### Boj, energie a viditelný pokrok postavy

Po ověření ve hře mazat schválené body a ponechat číslování ostatních.

**Nejdřív ověřit vyvážení boje**

- [ ] Porovnat skutečné souboje s výpočty pro začátečníka, Učně a Bojovníka. Zkusit dospělou kajmanku se šavlí, kyjem a krumpáčem, starého kance, vrakové běsy a gobliní tábor. Měřit čas boje a ztrátu zdraví i při boji se skupinou. Ověřit tempo postupu ke srubu, do přístavu a k majáku.

**Potom vyzkoušet boj bez výsečí hráče**

- [ ] Ze stejné kamery porovnat kyj, šavli a kopí s výsečí i bez ní. Zkusit goblina, dvojici vedle sebe, krysu a kajmanku na hranici dosahu. Zapsat, kdy zbraň viditelně projde cílem bez zásahu nebo zasáhne naprázdno.
- [ ] Podle výsledku vyzkoušet na kyji zásah podle dráhy konce zbraně během úderu. V pevném herním kroku pokrýt dráhu mezi polohami, přidat malou toleranci pro nízké cíle a započítat každého tvora jen jednou za švih. Ověřit i při pomalém vykreslování. Další zbraně převádět až po porovnání s původním bojem.
- [ ] Zvlášť porovnat plné, decentní a vypnuté varování nepřátel. Ověřit čas na úskok i beze zvuku. U rozběhu kance, jedovatého plivance a plošných útoků zachovat čitelné nebezpečné místo. Doplnit samostatné volby pro dráhu šípu, čísla poškození a zdraví tvorů.

**Rozpracované úpravy boje**

- [ ] 5b. Proti goblinovi ověřit trojici ran Učně (zprava, zpětný švih, úder shora) a čtyři rány Bojovníka se závěrečným sekem 242. Zkontrolovat úchop, načasování a návrat do postoje s pochodní i bez ní.
- [ ] 5c. Porovnat čas porážky goblina podle stupně. Ověřit jeden zásah na cíl, podíly pro další cíle a přerušení nápřahu goblina včetně ochrany před opakováním.
- [ ] 5d. Zkusit, zda se vyplatí připravovat závěr série mácháním do prázdna.
- [ ] 5e. Ve hře vyladit účinky druhů zbraní: ostrou čepel šavle (kritická rána sráží gobliny častěji), dorážení sekerou, omráčení kyjem a krvácení kopím. Omráčeným tvorům chybí vlastní pohyb, zatím jen stojí a mají hvězdičky.

**Tři styly boje zblízka — porovnat před laděním praxe**

- [ ] 5f. U kyje doladit přenos váhy, krátké přibrzdění při dopadu a těžký zvuk. Ověřit, že sek 242 působí těžce i bez zvuku.
- [ ] 5g. Sečné (šavle, sekera) — ostří plynule projde širším obloukem do dalšího nápřahu. Ověřit podíly pro druhý a třetí cíl. Šavle rychle mění směr, sekera má delší nápřah a důraznější dopad.
- [ ] 5h. U přímého bodnutí kopím ověřit dva tvory za sebou i vedle sebe a toleranci míření. U krumpáče úder shora na jediný cíl a průraz zbroje při přesném zakončení.
- [ ] 5i. Kyj, šavli a kopí porovnat ze stejné kamery proti jednomu goblinovi, dvojici vedle sebe a cíli ve zbroji. Ověřit volbu podle situace, čitelnost beze zvuku a soulad dosahu se zásahem. Zachovat slabiny tvorů (želva, divočák). Nové účinky vázat na konkrétní útok zblízka, aby je nezdědily šípy, kousnutí ani těžba.

**Zbývá ověřit ve hře s kyjem**

- [ ] 2. U Neučeného ověřit všechny čtyři švihy kyjem v pravé ruce, práci nohou, předklon a návrat do krytu. Pochodeň má zůstat v levé ruce při tasení, útoku, schování kyje i změně stupně přes F8.
- [ ] 3. Porovnat dráhu kyje proti goblinovi i nízkému cíli. Ověřit návaznost na závěr série, zvuk, stopu zbraně a reakci při zásahu i minutí. Zkontrolovat také těžbu.
- [ ] 4. Porovnat klikání a držení, puštění po každé ráně, změnu cíle, schování a výměnu zbraně. Zkontrolovat rovnováhu Neučeného po minutí. Další návaznosti Bojovníka zvažovat až po zkoušce celé série.
- [ ] 6. Vyzkoušet opakované úskoky, sprint a obnovu energie v delším boji.

**Praxe mezi stupni — až po schválení rozdílů na kyji**

- [ ] 7. Na jednoručních zbraních navrhnout tempo praxe za skutečný boj. Vyřešit minutí, více cílů jednou ranou, přechod k učiteli a strop u Bojovníka. Máchání do prázdna nic nepřidá. Praxe sama neodemkne vyšší stupeň.
- [ ] 8. Propojit praxi s pohybem a přehledem v Dovednostech. Porovnat 0, 25, 50, 75 a 100 % od nejistého provedení přes postoj, návrat a návaznost až po zvládnutí. Po výuce se postava nesmí pohybově zhoršit. Ověřit uložení a návrat podle pravidel ukládání v DEV.md a .clinerules.

**Rozšíření — vždy jedna zbraň nebo dovednost na kontrolu**

- [ ] U zbraní na blízko odlišit stupně už při tasení a v postoji. Neučený zkouší jednotlivé pohyby bez pevné série, Učeň zvládá základní kombinaci s obměnami, Bojovník střídá návazné kombinace se silným závěrem.

- [ ] 9. Po kyji šavle s plynulými seky, potom sekera a krumpáč s důrazným dopadem. Při výměně zachovat praxi a rozlišit boj od práce.
- [ ] 11. Mrštnost promítnout do úskoku a návratu do postoje, Houževnatost do zavrávorání a Dlouhý dech do zadýchání po boji. Zachovat délku ochrany při úskoku a čitelnost zásahu.
- [ ] 12. Reakce hráče a nepřátel podle směru a síly zásahu. Během vlastního útoku zkusit jen pohyb trupu bez zrušení rány. U nepřátel sladit nápřah s varováním na zemi a ukázat odkrytí po minutí. Ověřit na goblinovi, pak po druzích.
- [ ] 13. Samostatně vyzkoušet krátké přibrzdění pohybu při silné ráně a jemné zachvění kamery při kritické. Ověřit, že se nerozchází obraz s bojem. Nakonec odlišit tasení, schování, ostražitost po boji, mistrovské protočení šavle a ukázku pohybu při výuce.

**Po doladění animací — revize zvuků boje**

- [ ] 14. Poslechnout si stejný souboj s různými zbraněmi, jednotlivé rány i delší sérii. Porovnat švih do prázdna, minutí, škrábnutí, běžný a kritický zásah. Šavle a sekera dnes sdílejí zvuk dopadu, stejně jako kopí a krumpáč. Zapsat, co ponechat, co přeladit a které nahrávky chybějí.
- [ ] 15. Nejdřív vyzkoušet na kyji souhru švihu, dopadu, hlasu a reakce protivníka. Podle poslechu doplnit varianty pro další zbraně, pěsti, kop a luk. Ověřit, že i bez obrazu jde poznat výsledek útoku a že při zásahu více tvorů zvuky nepřehluší varování před dalším útokem.

### Etapa 4 — doladění boje

- [ ] Podle výsledků doladit výcvik, výbavu a odměny. Vyzkoušet vylepšené zbraně se stávajícími modely. Projít hlavní trasu od pláže po maják a umístit staré tvory hlavně k volitelným odměnám. Sílu tvorů ponechat nezávislou na úrovni hráče.
- [ ] Po odladění obtížnosti Dobrodruh odvodit Příběh a Trosečníka. Zvážit vlastní posuvníky. Volbu ukazatelů ponechat nezávislou na obtížnosti.

- [ ] Úrovně a vlastnosti: vyzkoušet ve hře proužek zkušeností, novou úroveň a tlačítka +; doladit zkušenosti za tvory, kolik jich chce úroveň, 3 body za úroveň a co dává bod. Zvážit vliv obratnosti na rychlost.

### Goblini a jejich kemp (−43…−37, −10…−3, hliněná prohlubeň mezi skalami)

1. **Nabíjení foukačky.** Animace nabíjení mezi výstřely goblinky; v Meshy nebude, udělat kódem.

### Revize zvuků (odloženo, zatím nedělat)

Nové zvuky jen z ElevenLabs: nejdřív poslech a výběr, zapojit až potom. Zvuky boje mají vlastní body 5f, 14 a 15 výše.

**Vypůjčené zvuky — hraje něco, co k ději nepatří**

- [ ] Kamenné víko sarkofágu (dnes dveře): `heavy stone sarcophagus lid slowly grinding open, deep scrape, dull thud at the end, dry, close, three seconds`
- [ ] Poklop a žebřík v majáku (dnes dveře a kroky na dřevě).
- [ ] Kamenná deska v tajném průchodu do ruin (dnes dřevěné dveře): `heavy ancient stone slab slowly sinking into the ground, deep grinding scrape, small pebbles falling, low final thud, dry, close, three seconds`
- [ ] Tajné a posuvné dveře, odsunutí závory (dnes obyčejné dveře).
- [ ] Runový kámen (dnes kouzla Světlo, Magická zbroj a Šestý smysl): rozsvícení znaku, otevření výběru místa, soustředění, přenesení.
- [ ] Ledový šíp (dnes Světlo, hod ohně a rána do Magické zbroje):
  - Vyvolání: `ice crystal rapidly growing in a hand, crisp crackling frost, soft magical shimmer, close, dry`
  - Hod: `sharp ice shard thrown fast through the air, cold airy whoosh, short, dry`
  - Zásah: `ice shard shattering on impact, bright brittle crack, small falling fragments, close, dry`
  - Roztátí: `small ice crystal melting away, faint fizz and few water drips, quiet, close`
- [ ] Řetězový blesk (dnes Magická zbroj a oheň):
  - Vyvolání: `electric energy ball charging up in a hand, crackling sparks, rising hum, short, close`
  - Zásah s přeskokem: `lightning strike hitting a target and arcing to others, loud electric crack, short sizzling tail, dry`
  - Zhasnutí: `electric sparks dying out, weak sputter, quiet, close`
- [ ] Rybaření (dnes luk, minutí a voda):
  - Nahození: `thin wooden fishing rod whipped through the air, light line whoosh, short, dry, close`
  - Dopad splávku: `tiny cork float dropping into calm lake water, single small plop, close, dry`
  - Záběr: `fishing float suddenly pulled under water, quick gulp and small splash, close`
  - Napnutý vlasec (smyčka): `taut natural fiber line creaking under strain, wooden rod bending, quiet, seamless loop`
  - Prasknutí vlasce: `thin twine snapping under tension, single sharp snap, dry`
  - Ryba na břehu: `small fish flapping on wooden planks, wet slaps, two seconds, close`
- [ ] Kladivo na kovadlině (dnes úder krumpáče).
- [ ] Tavení v peci (dnes syčení jídla na ohni).
- [ ] Nabírání vody do láhve (dnes krok ve vodě).
- [ ] Léky a lektvary (dnes zvuk jedení).
- [ ] Plný batoh (dnes obecné odmítnutí `denied`, které zní u všeho, co nejde).

**Chybějící zvuky**

- [ ] Ďáblova propast: láva (smyčka) `thick lava slowly churning deep in a cave, low rumble, occasional heavy bubbles, distant, seamless loop` a bublina `single thick lava bubble swelling and bursting, deep wet pop, close, dry`
- [ ] Páčení zámků (dnes potichu, čeká na kredity ElevenLabs):
  - Zámek se zadrhne: `rusty padlock mechanism jamming, short strained metallic creak, close, dry`
  - Škrábání paklíče: `thin metal lockpick scraping inside an old brass lock, quiet, close, dry, one second`
  - Zlomení paklíče: `thin iron lockpick snapping, single sharp metallic snap, tiny piece falling, close, dry`
  - Otevření zámku: `old rusty padlock popping open, solid metallic clunk, shackle springing up, close, dry`
- [ ] Morgana: bublání kotle (smyčka, asi 80 kreditů): `thick potion slowly bubbling in an iron cauldron, close, quiet, seamless loop`
- [ ] Morgana: cinkání lahviček a kostí ve větru (asi 50 kreditů): `small glass bottles and bones gently clinking in a light breeze, sparse, dry`
- [ ] Morgana: hlas – pozdrav, smích, rozloučení, chrápání (bez promptů).
- [ ] Výroba (bez promptů): smyčka práce rukama (pletení, škrábání kamenem) a u ponku (ťukání, škrábání dřeva), vlastní zvuk hotového kusu u ponku.
- [ ] Úkoly (bez promptů): posun (jemný cinkot), nový nález v deníku (šustění pergamenu).
- [ ] Piráti (bez promptu): mumlání při každé replice rozhovoru.
- [ ] Postava (bez promptů): suché polknutí (žízeň), zavrzání při sednutí a vstání, ulehnutí do postele.
- [ ] Hospoda (bez promptu): říhnutí.

**Ze stažených balíčků — postupně nahradit vlastními**

- [ ] TomMusic: kroky na hlíně, dřevě, kameni a ve vodě, sekání, těžba, zapálení, pochodeň; smyčky příboje, jeskyně, řeky a vodopádu.
- [ ] Darkworld: písečný běs a trhání trávy (po nahrazení odpadá kontrola licence balíčku).
- [ ] Švihnutí při minutí (`miss_1–6`), stažené bez licenčních údajů.
- [ ] Rozhodnout, jestli nechat pět skladeb z Pixabay (`island_bamboo`, `island_drift`, `island_journey`, `island_ceremony`, `island_story`).

**Bez zapsaného původu v `public/assets/audio/CREDITS.txt` — dohledat a zapsat, jinak nahradit**

- [ ] Boj: `hurt_1–3`, `hurt_crit_1–2`, `blade_edge_1–4`, `flesh_cut_1–2`, `shield_block`, `weapon_draw_1–2`, `weapon_sheathe_1–2`.
- [ ] Kotoul `dodge_roll_1–3`.
- [ ] Všechny zvuky krysy (`creatures/rat/`).
- [ ] Les ve dne a v noci (`forest_day`, `forest_night`), možná z balíčku TomMusic.

### Hudba a přístav

- [ ] Hudba ve hře: vymyslet systém výběru (den/noc, klid versus souboj) místo dnešního náhodného střídání skladeb; nové skladby z ElevenLabs Music (menu, přístav a hospoda už mají vlastní, ve hře přibyla jedna).
- [ ] Přístav a hospoda: projít ve hře přepínání hudby (dosah přístavu 8 buněk), smyčky přístavu (den a noc) a hospody a její občasné zvuky (korbel, kostky, mince, smích).

## Džungle

### Výroba a vaření (chybějící obrázky a modely)
- [ ] Palec při jídle: neřídí se (u masa leží ze strany dlaně přes spodek masa); ostatní prsty se zavírají po povrch jídla.
  - Výbava (až na ni dojde): nůž, palmový klobouk. Vesta z listů až po domluvě (napasování na postavu v Blenderu).
  - [ ] Přístav bude živý: přidat další obyvatele s hláškami (hráč kostek, někdo u sítí). Hostinský, opilec a nosič už tam jsou. Opilec a nosič nemají hlas, stačilo by krátké zabručení.

