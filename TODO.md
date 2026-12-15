# TODO

Krátký seznam aktuálních úkolů. Hotové položky se odsud mažou; historie patří do gitu.

### Vzácné rostliny na vlastnosti

Býčí květ (síla), Větrná orchidej (obratnost), Železný lotos (výdrž), Měsíční květ (inteligence): snězení dá natrvalo +1 a nedorůstají. 2–3 kusy od každé na mapě.
- [ ] Modely a ikony jsou ve hře (`tools/prepareFlowers.mjs`): projít velikost, záři květů a světlo na zem, úchop při jídle.
- [ ] Rozmístit štětcem Květiny (Býčí květ u goblinů a kanců, orchidej na římsách u vodopádů, lotos v bažině, květ v jeskyních a ruinách).
- [ ] Ve hře vyzkoušet sebrání, snězení, přírůstek v knize postavy a že po uložení a načtení nedorostou.

### Počasí

Střídá se jasno, oblačno, mlha, déšť a bouřka (`data/catalogs/weather.js`, Shift+N přepne). Jasno a oblačno asi 60–70 % času, déšť jen pár minut.
- [ ] Později k dešti: mokrá tráva.
- [ ] Zvážit záblesk blesku i na vodě.
- [ ] Později: opotřebení nástrojů (sekera, krumpáč, zbraně) jako společný systém předmětů s výdrží; pochodeň do něj převést. Souvisí s obchodem a vyhazováním z batohu (načatá pochodeň jde vždy poslední).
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
- [ ] **Ovládání** – krátké levé kliknutí vystřelí rychle, držení místo opakované střelby zahájí míření, puštění vystřelí. Pravé kliknutí při míření, běh nebo úskok přípravu zruší bez ztráty šípu. Pravé tažení dál otáčí kamerou. Bez nové klávesy.
- [ ] **Pohyb a animace** – propojit vytažení šípu, stání (`bowAim`), pomalou chůzi (`bowWalk`), couvání (`bowBack`) a vypuštění (`bowShot`) bez opakovaného sahání do toulce. Ověřit úkroky a soulad tětivy s rukou.
- [ ] **Zásah** – když šíp zasáhne tvora, bojové statistiky určí poškození. I nejhorší hod znamená slabý zásah místo „Minul“.
- [ ] **Postoje luku** – místo naučeného Mířeného výstřelu vyzkoušet Soustředěný postoj. Pravým kliknutím mimo míření přepínat mezi základním a naučeným postojem. Aktivní postoj ukázat u lišty a pamatovat si ho po uložení hry. Doladit vyšší poškození a přesnost výměnou za pomalejší pohyb a střelbu a vyšší spotřebu energie.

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

### Bojové animace a viditelný pokrok postavy

**Navázat prvním zbývajícím bodem.** Po každé ucelené změně uvést, co ve hře zkusit, a počkat na potvrzení hráče. Při předání sem zapsat rozpracovanou část a co zbývá ověřit. Schválené body mazat, čísla ostatních ponechat.

Cíl je poznat dovednost z běžného pohledu ve hře i se zavřenou knihou. Začátečník působí nezkušeně, ale ovládání reaguje hned. Stupeň určuje učitel, druh pohybu zbraň. Zachovat body učení, zlaťáky a odemčení techniky. Při ladění vzhledu držet stejný dosah, četnost ran, poškození i spotřebu energie pro daný stupeň. Každý útok vyhodnotit jen jednou.

**První souboj — kyj proti goblinímu válečníkovi**

Podklady pro kroky 2 a 3 z ateliéru bez cíle. Časy od začátku rány porovnávají průchod kyje před tělem s vypočteným okamžikem zásahu.
  - `slash` — široký švih 0,67–0,70 s, hra 0,686 s. Ponechat pro Neučeného a jako první úder Učně.
  - `double1` — schválené zápěstí, kyj míří vpřed kolem 0,53–0,58 s, hra 0,543 s. Čas ponechat.
  - `triple3` — zpětný švih 0,47–0,50 s, hra 0,477 s. V ateliéru zmizela stopa při nápřahu. Čeká na kontrolu proti goblinovi a nízkému cíli, protože kyj prochází ve výšce hlavy.
  - `smash` — Drtivá rána 0,93–0,97 s, hra 0,945 s. Ponechat od Učně. Zrychlení v 1,15 s patří návratu, dopad neposouvat.
  - Pro krok 3 dohledat odlišné postoje a návraty do krytu, opačný švih pro případ náhrady `double1`, úspornou sérii, zakončení a variantu Drtivé rány pro Mistra.
  - Předvýběr Meshy pro krok 3 (dočasná galerie `tools/_temp/meshy-boj/index.html`). Nejdřív projít celé uložené kombinace 92 a 105 včetně dosud nevyužitých úderů. Pak podle potřeby vyzkoušet 97 (sek se štítem), 241 (série), 242 a 221 (silné seky). Čtyři postoje zkusit odvodit z 89. Náhled 85 ukazuje zvedání zbraně ze země. Úchop a návaznost na trosečníkovi zatím neověřeny.
  - Celé kombinace 92 a 105 už prohlédnuty na trosečníkovi s kyjem (dočasně `tools/_temp/kyj-cele.html`). Časy v původních animacích při rychlosti 1, bez cíle. U 92 zkusit navázat kolem 1,0 s švihem vzhůru (1,2–1,4 s). U 105 zkusit rozdělení kolem 1,0 a 1,9 s, po 2,7 s návrat. Každou část spouštět zvlášť, ověřit zastavení po každé ráně a zachovat interval mezi útoky.
**Navázat kontrolou čtyř postojů jednoručních zbraní.** V ateliéru `--combat 1 --skill 0` až `--skill 3`, srovnání v `tools/_temp/postoje-srovnani.png`. Po schválení pokračovat výběrem úderů od kroku 4. Výšku zpětného švihu zatím ponechat.

- [ ] 2. Při zkoušce kombinací proti goblinovi ověřit soulad zvuku, stopy, poškození a reakce, minutí, více cílů, techniku i těžbu.
- [ ] 3. Poustevník učí jednoruční zbraně jen po Bojovníka. Nové pohyby z Meshy zkoušet podle potřeby po vyhodnocení stávajících kombinací.
- [ ] 4. Neučený a Učeň. První má svěšený kyj, jeden široký švih a po minutí srovná rovnováhu. Druhý má pevnější postoj, dva střídavé údery a Drtivou ránu. Rozdíl musí být vidět už při tasení a první ráně.
- [ ] 5. Bojovník propojí tři údery s návratem do krytu. Mistr má úsporný postoj, více návazností, vlastní zakončení a Drtivou ránu. Každé stisknutí ovládá jednu ránu. Prověřit přerušení série po každém úderu, pauzu, změnu cíle i výměnu zbraně.
- [ ] 6. Doladit přenos váhy, práci ramen a pánve, úkroky, couvání a přechod do kotoulu. Při změně směru nesmí nohy klouzat ani postava poskočit. Porovnat všechny stupně ze stejné kamery.

**Praxe mezi stupni — až po schválení rozdílů na kyji**

- [ ] 7. Na jednoručních zbraních navrhnout tempo praxe za skutečný boj. Vyřešit minutí, více cílů jednou ranou, přechod k učiteli a strop u Mistra. Máchání do prázdna nic nepřidá. Praxe sama neodemkne vyšší stupeň.
- [ ] 8. Propojit praxi s pohybem a přehledem v Dovednostech. Porovnat 0, 25, 50, 75 a 100 % od nejistého provedení přes postoj, návrat a návaznost až po zvládnutí. Po výuce se postava nesmí pohybově zhoršit. Ověřit uložení a návrat podle pravidel ukládání v DEV.md a .clinerules.

**Rozšíření — vždy jedna zbraň nebo dovednost na kontrolu**

- [ ] 9. Společná dovednost jednoručních zbraní, vlastní pohyb pro každou. Po kyji šavle s plynulými seky, potom sekera a krumpáč s důrazným dopadem. Při výměně zachovat praxi a rozlišit boj od práce.
- [ ] 10. Kopí od nejistého bodnutí po přesné výpady a otočku. Rvačka od divokých úderů po kombinace pěstí a kopů. Hráč už začíná jako Učeň Rvačky. Luk propojit s bodem Pohyb a animace výše, od nejistého založení po stabilní míření v pohybu.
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
- [ ] Zvážit ztrátu batohu při smrti hráče.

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
