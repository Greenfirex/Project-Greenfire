# TODO

Krátký seznam aktuálních úkolů. Hotové položky se odsud mažou; historie patří do gitu.

### Bestiář
- [ ] Bestiář: projít ve hře nové okno (kniha), texty tvorů a prahy odemčení (1, 3, 5, 8 zabití).
- [ ] Odolnosti tvorů (jedna silná, jedna slabá) vyzkoušet v boji a doladit. Zbroj má zatím jen kajmanka; pozor, odečítá se od každé rány a hráč dnes dává 1–7.

### Editor
- [ ] Ověřit, jestli se předměty hýbou s buňkou při změně výšky (tak nejspíš zapadly léčivé byliny).
- [ ] Liana u nově vykopaného vchodu: objeví se hned, nebo až po znovunačtení?
- [ ] Slabý obrys povrchu při kopání do prázdného patra, pokud bude chybět.
- [ ] Rychlejší Aplikovat a větší ostrov (plán ~3× větší ostrov do tvaru U). Měřeno 27. 11. 2026 ve skrytém prohlížeči bez grafické karty, po opravě kreslení během přepočtu:

  | | dnešní mapa (12 700 buněk) | zkušební U (50 000 buněk, 8 100 dekorací) |
  |---|---|---|
  | načtení | 16 s | 50 s |
  | Aplikovat celkem | 9 s | 35 s |
  | – terén | 5,7 s | 27 s |
  | – dekorace | 2,8 s | 7 s |
  | – voda | — | 6,8 s |
  | paměť v klidu / špička | 0,7 / 1,1 GB | 2,0 / 2,8 GB (strop Opery ~4 GB) |

  Postup po krocích, každý změřit zvlášť:
  1. **Zrychlit výpočet tvaru terénu** (menší úprava). Hotovo: `src/utils/terrainField.js` hledá výšky a hrany útesů v mřížce čísel místo textových klíčů (dřív přes třetinu času přepočtu). Zbývá `infoAt` a `weightsFor` v `createSurface` (`terrainSystem.js`): `weightsFor` počítá obrázek míchání povrchů přes celý obdélník mapy pro každý druh povrchu, u tvaru U je obdélník z velké části prázdné moře.
  2. **Dekorace jen pro změněné buňky** (střední úprava). Dnes `rebuildDecorations` (`sceneWorld.js`) zavolá `decoSystem.beginStages`, smaže všechny kusy a postaví je znovu po etapách. Místo toho porovnat starý a nový seznam dekorací a jen přidat a odebrat rozdíly; potom znovu napojit sběr, táboráky, stanice, kořist a trávu (`finishRebuild`), ideálně i ty jen pro dotčené místo.
  3. **Terén jen kolem změny** (velká úprava, víc sezení). Povrch už je rozdělený na čtverce (`SURFACE_CHUNK`, `surfaceChunks` v `terrainSystem.js`), ale skalní stěny (krok `mass`), mřížka a místa pro klik (krok `grid`), voda (`renderWater`), jeskyně, skalní ozdoby, liány a rámy vchodů (`refreshCaveLighting`) dnes počítají s celým ostrovem. Hlídat švy mezi přestavěným a starým kusem. Do kroku 3 jít až podle čísel po krocích 1–2.
  - Další stopy z profilu načítání: `_markAllSubMeshesAsDirty` (7,5 %, knihovna Babylon; někdo opakovaně mění materiály během stavby) a `paintMap` v `src/ui/mapPainter.js` (5 %, kreslení mapy ostrova).
  - Nevysvětleno: první měření mapy U viselo přes 10 minut, opakované už doběhlo. Nejspíš to způsobovalo kreslení celého světa mezi každými 30 dekoracemi (opraveno), jistota ale není; po krocích 1–2 pustit měření znovu.
  - Měřicí skripty z `tools/_temp/bigmap/` se ztratily; porovnává se zatím podle Aplikovat v editoru.

### Úklid a dokumentace
- [ ] Prověřit zbytky starého schovávání střechy (`roofMeshes` v `terrainSystem.js` a `GameScene.js`, dnes se ještě používají); smazat jen po souhlasu.
- [ ] Zapsat patra, chodby a rám vchodu do `src/editor/README.md` (v `DEV.md` už jsou).

### Až později
- [ ] Vrátit ležení na začátku hry: `START_LYING` v `playerSystem.js` na `true`.

## Postava

- [ ] Zvážit zmenšení 2K textur nebo celého GLB, pokud bude start hry pomalý.

## Tráva

- [ ] Projít novou trávu v dev serveru: měřítko trsů, barvu, hustotu a skvrny.
- [ ] Koberec krátkých stébel: doladit hustotu (dnes 250 kusů po čtyřech stéblech) a výšku (28 cm).
- [ ] Zem ze tří textur: doladit jas (`gain` v katalogu trávy), velikost skvrn a poměr textur.
- [ ] Zvážit zmenšení 2K textur trávy — Meshy menší rozlišení neumí, jde to jen zmenšením při importu.

## Editor

## Voda

- [ ] Doladit po novém vlnění: sytost barvy podle hloubky, síla nábřežní pěny a lesk slunce.

## Tvorové a boj

### Zbraně a mířené rány (pravidla v `DEV.md`, sekce „Boj")

- [ ] Etapa 3: vyzkoušet ve hře rozdělení rány mezi víc tvorů a sekundární ránu na pravé tlačítko, doladit čísla a animaci úderu klackem.
- [ ] Šavli a kopí z truhly u spawnu po testu odebrat nebo přesunout (dnes jsou ve všech truhlách).

### Etapa 3 — kořist

- [ ] Doladit množství kořisti podle stáří tvora a rozhodnout, jestli má část padat na zem.
- [ ] Koa'tiki: u jednoho ze tří tvorů se nepovedla kalibrace čelisti (v konzoli „dolů o -0,187") — čelist se mu neotevře. Zjistit proč a opravit výpočet.

### Etapa 4 — doladění boje

- [ ] Výbava: brnění na sloty zvedá obranu o procento ze základu se stropem, zbraně útok.
- [ ] Úrovně a vlastnosti: vyzkoušet ve hře proužek zkušeností, novou úroveň a tlačítka +; doladit zkušenosti za tvory, kolik jich chce úroveň, 3 body za úroveň a co dává bod. Zvážit vliv obratnosti na rychlost.
- [ ] Načítání: po kontrole smazat dočasné měření kroků terénu (`[terén]` v `terrainStep` v `sceneWorld.js`); případně dál zrychlit povrch hlavního patra, vodu a objem skal.
- [ ] Po testu odebrat zkušenosti zdarma při startu (`this.gainXp(350)` v `prepareGame` v `GameScene.js`).
- [ ] Zkušenosti za úkoly, až budou úkoly (scéna má na to `gainXp`).
- [ ] Záblesk obrysu při zásahu (zvuk zásahu už mají oba tvorové).
- [ ] Zvážit ztrátu batohu při smrti hráče.

### Etapa 5 — dotažení potvor

- [ ] Hryzokrysa: projít ve hře chůzi a běh (kloužou tlapky?), sednutí, útok a smrt; ověřit, jestli není v jeskyni moc tmavá.
- [ ] Hryzokrysa: z modelu vyhodit nepoužité animace (`cat_idle2`, `wolf_idle1`, `fox_mon_xiaohuli_01_xiuwen`, `wolf_jump_*`, `wolf_walk_fight_forward`), pokud se nebudou hodit.
- [ ] Smečka (volba v editoru): vyzkoušet ve hře, že zavolaní přiběhnou k vůdci a zaútočí s ním; doladit dosah zavolání (10 m), jak dlouho vůdce čeká na ostatní (3 s) a jak dlouho zůstanou rozzuření (8 s).

- [ ] Koa'tiki: běh v honičce (předklon, natažený krk, rovný ocas), tápání jako rychlé rozhlížení bez zobání.
- [ ] Ověřit licenční podmínky balíčku Darkworld (License Agreement.pdf) a případně upravit CREDITS.

### Goblini a jejich kemp (−43…−37, −10…−3, hliněná prohlubeň mezi skalami)

Tlupa 5 goblinů a šaman jako vůdce. Goblini jsou chytřejší než zvířata: drží zbraně, žijí v kempu, zranění utíkají. Šaman umí jedno jednoduché kouzlo.

1. **Kemp bez goblinů.** Hotové jako pokus: tři chýše a šamanova chýše s totemem (modely z Meshy, `buildingHut.js`), táborák a tři lavičky. Projít velikost, usazení na zemi, průchod vchodem a zmizení vršku. **Dočasně** tvorové přehlížejí hráče (`CREATURES_IGNORE_PLAYER` v `sceneCombat.js`), po prohlídce kempu vrátit na `false`. Pak doplnit sušák, kůly s lebkami a odměnu (košík nebo truhla u šamana).
2. **Modely z Meshy (dělá uživatel).** Goblin válečník, goblinka a šaman, všichni humanoidi se stejnou kostrou z Meshy (stejné animace pak sedí na oba). Zbraň ne jako součást modelu: kyj nebo kopí se dá do ruky zvlášť, aby mohl padnout na zem. Animace: klid, rozhlížení, chůze, běh, úder jednou rukou, zásah, smrt, sezení na zemi, spánek vleže, výkřik (varování) a u šamana seslání kouzla. GLB do `_sources/`.
3. **Goblin jako tvor.** Goblinka lovkyně (`goblinHuntress.js`) je hotová jako pokus: foukačka na zádech / v ruce / u úst, míření a výstřel kódem, ustupování, máchnutí foukačkou zblízka, sražení kritickou ranou (`knockdown`), portrét v bestiáři. **Test:** start hráče je dočasně na −45, 43 a goblinka na −45, 53 (`map.json`); po testu vrátit start na −63, 5 a goblinku přesunout do kempu. Goblin válečník (`goblinWarrior.js`, kopí, 50 životů, honí až 30 m od domova, takže se dá odlákat od tlupy) je hotový jako pokus; společný kód obou v `goblinRig.js`; vsedě jedí kokos. Test: válečník na −49, 53. Oba mají vlastní zvuky, goblinka uskakuje saltem. Zbývá: stopy, kořist, šaman, celá tlupa jako smečka v kempu.
4. **Život v kempu.** Hotový je spánek (`sleeps`: goblinka spí 21:00–5:30 doma, „Zz“, probudí ji hráč na 2,5 m, rána nebo poplach) a hlídání vzdálenosti od domova (`leashRadius` 15 m, `loseRange` 12 m). Zbývá: Kemp dá goblinům místa: sedátka u ohně, pelechy v chýších, hlídka u vchodu. Ve dne sedí u ohně, chodí mezi chýšemi, jeden hlídá; v noci spí v chýších (hlídka zůstane). Spícího jde překvapit, hluk boje probudí ostatní. Obecně v systému tvorů, ne jen pro gobliny.
5. **Útěk zraněných.** Pod určitým zdravím goblin uteče (do chýše nebo od hráče), chvíli se schovává a pak se vrátí. Obecná volba tvora (`fleeBelow`), šaman neutíká, dokud žije někdo z tlupy.
6. **Útok na dálku (společný) — šaman a goblinka.** Obecný útok na dálku v systému tvorů (`ranged`, šipka `src/effects/dartShot.js`) je hotový. Zbývá: otrava ze šipky (nový stav hráče: ubírá zdraví po kouscích, ikona v HUD, uloží se; dnes šipka jen zraní), nabíjení šipky mezi výstřely, aby goblinka držela odstup za válečníky. Šaman se drží za tlupou a zdálky sesílá kouzlo: viditelné napřažení (hůl se rozhoří), pak ohnivý šíp z částic s ohnivou stopou, kterému se dá uhnout (efekt střely v `src/effects/`). Na blízko jen slabá rána holí.
7. **Zvuky a bestiář.** Skřeky, výkřik varování, smích, zvuk kouzla (ElevenLabs), portréty do bestiáře, ladění čísel v boji.

Rozhodnuto: kouzlo je ohnivý šíp z částic (zraní, může zapálit); tlupa se obnovuje déle než ostatní tvorové (návrh 10 dní, ostatní mají 3–6); odměna je proutěný košík (model z Meshy) nebo truhla v šamanově chýši.

### Zvuky, které ve hře chybí

- [ ] Hudba: vymyslet systém výběru (den/noc, klid versus souboj) místo dnešního náhodného střídání tří skladeb.

- [ ] Tón smrti (`death_sting`) — vygenerovat a zapojit.
- [ ] Nová úroveň postavy: krátká znělka (dnes jen zpráva v logu).
- [ ] Kritický zásah tvora: těžký úder navíc přes zvuk zbraně (`hit_crit_1–2`, prompt hotový).
- [ ] Kopí: vlastní bodnutí (`hit_spear_1–3`); dnes hraje jen maso (`fleshCut`).
- [ ] Kroky tvorů (aspoň tiché našlapování, dnes dělají jen stopy).
- [ ] Švihnutí zbraně do prázdna (mine/chop bez zásahu).
- [ ] Vstup do vody (šplouchnutí, ne jen kroky ve vodě).
- [ ] Vaření: prskání masa na ohni při Upéct (dnes hraje obecný zvuk výroby `craft`).
- [ ] Jídlo: kousnutí a žvýkání při jedení (dnes je jedení úplně tiché, platí pro houbu i pečené jídlo).

## Džungle

- [ ] Stromy: vysoké (kapok, akácie) a prostřední patro (fíkovník, palma v trsu; štětec Stromy džungle) — projít ve hře velikost, barvy listí a kůry, hustotu korun a zasadit je do džungle. Houština (štětec Houština, zatím neprůchodná jako strom): projít vzhled ve hře, pak rozhodnout, jestli má zakrývat výhled a schovat hráče před tvory, liány z korun, padlé kmeny, stín a zvuky džungle. Pak použitelná flóra (co jde sbírat) a fauna.
- [ ] Kapok: u dvou ze tří obrázků listí ověřit, že šikmá stopka míří ke kmeni (`leafStems`); kdyby byla obráceně, otočit znaménko u toho okna.
- [ ] Zarostlé ruiny (−67…−59, 14…23) jsou návrh z kvádrů; později nahradit kusy 3D modely (zdi, oblouky, sloupy, dlažba).

## Rozhraní

- [ ] Deník: vymyslet obsah (zápisky, úkoly…); okno a tlačítko jsou zatím prázdné.
- [ ] Projít novou dolní lištu (nápověda myši, ukazatele nad lištou, malá tlačítka oken) a doladit velikosti.

## Výroba a svět

### Výroba a vaření (chybějící obrázky a modely)
- [ ] Pečené vejce v ruce má nový model: doladit úchop v dlani (`scale`, `turn`, `at`, `thumbward` u `cooked_egg`).
- [ ] Palec při jídle: neřídí se (u masa leží ze strany dlaně přes spodek masa); ostatní prsty se zavírají po povrch jídla.
- [ ] Ostrý kámen a kamenná sekera: vyzkoušet ve hře recepty, kácení tasenou sekerou a doladit úchop sekery v ruce i na boku (`grip`, `sheath` u `stone_axe`). Ostré i obyčejné kameny na mapě rozhazuje `tools/scatter/stones.mjs`.
- [ ] Kameny ke sběru: projít ve hře velikost obyčejného kamene (`loose_stone`, zmenšený `rock_small`), hromádku kamínků za 5 kusů a kolik jich na mapě leží.
- [ ] Léky (hotové jako pokus): kokosová miska, bylinková pasta (20 zdraví) a léčivá kaše od táboráku (45). Vyzkoušet recepty a doladit úchop v dlani (`hold` u `herb_paste` a `herb_mash`); obě zatím hrají zvuk jedení vejce.
- [ ] Prkna: na zemi jsou modely z Meshy (dva tvary, čtyři velikosti), sbírají se jako předmět Prkno; šest jich leží u vraku. Projít ve hře velikosti. Nový obrázek prken z pěti modelů (`planks_meshy.jpg`) projít na srubu, vraku, mostě, nábytku a dřevěné cestě; jas a rozptyl se ladí v `tools/plankAtlas.mjs`. Lana mostu a vraku mají obrázek z rovného lana (`rope_meshy.jpg`): projít barvu (`ropeTint` mostu, `rope.color` vraku) a hustotu pramenů (`ROPE_TEXTURE_TILE`). Kulatiny (srub, vrak, lavičky) a kmínky chýší mají kresbu z modelů (`tools/logTexture.mjs`); projít jas a barvu. Skutečné modely kmínků v zábradlí a schodech srubu zkoušeny 3. 12. 2026 a vráceny: tmavá kůra a pahýly k srubu nesedí, z dálky je vidět jen barva a silueta. Dřevo ke sběru (`tools/scatter/wood.mjs`): 47 suchých kmínků s kůrou (`props/wood_pole`) v hustém porostu (štětec Dřevo ke sběru) a 24 kusů vybledlého vyplaveného dřeva (`props/wood_log`) na pláži (štětec Vyplavené dřevo ke sběru); trám ve štětci Naplavené dřevo. Projít velikosti a kolik dřeva dávají. Modely kmínků se hodí i na goblinský kemp (sušák, kůly s lebkami). Dál: drobnosti z prken kolem srubu, modely drobností na stůl, kotvy, loďky a děl. Dál: model dřeva (dělá uživatel), přestavba okna Výroby s potřebným nástrojem (co se spotřebuje a co ne), pak recepty dřevo → 3 klacky a u ponku dřevo → 2 prkna se sekerou, nakonec oprava lanového mostu (−55…−51, 3) prkny a lany.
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
  - [ ] Doplňky volného pokládání: jemnější otáčení než po 45°, drobnosti přenášet spolu se stolem, na kterém leží, kokosy a listy kolem palem a vejce v hnízdě i při volném pokládání.
- [ ] Rozhodnout o šířce plynulého okraje pláže.
- [ ] Světla znovu od základu: vymyslet praktičtější systém, ve kterém může svítit víc luceren, táboráků a pochodní najednou a světlo neprojde zdí. Dnes jsou jen dvě přidělovaná světla ohně (jedno se stínem pro nejbližší lucernu či táborák, jedno bez stínu pro pochodeň), takže druhá rozsvícená lucerna do okolí nesvítí. Druhé světlo se stínem zkoušeno 26. 11. 2026: materiály země pak mají 17 textur z 16 možných a nábytek, lucerny a tvorové (max 4 světla) by přišli o slunce. Podklady v `DEV.md`, „Světla ohně“.
