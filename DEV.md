# Vývoj projektu Greenfire

Technický průvodce: jak se hra skládá, kde co v kódu je a hlavně **proč** je něco udělané
nezvykle. Jak to přesně funguje, říká kód; sem patří jen to, co z kódu vyčíst nejde.
Hra a ovládání: [README.md](README.md). Úkoly: [TODO.md](TODO.md). Editor:
[src/editor/README.md](src/editor/README.md). Tvorové:
[src/data/catalogs/creatures/README.md](src/data/catalogs/creatures/README.md).

## Architektura

Hra běžně používá WebGPU, WebGL je záložní volba v Možnostech (`renderer`). Engine vzniká dřív než scéna,
proto si volbu čte už `main.js` a změna potřebuje nové načtení stránky. Pro porovnání stačí otevřít adresu
s `?webgl`. Když hra běží na WebGL, je to v titulku karty. Když WebGPU nejde spustit, hra vytvoří nové plátno pro WebGL. Překladače grafických
programů se načítají z místních souborů Babylonu jen pro WebGPU. Materiály, stíny a obrysy
s vlastní pózou používají GLSL kvůli společným doplňkům pro oba režimy.
Babylon 8 na WebGPU generuje zmenšeniny pole textur jen pro vrstvu 0. Zbytek doplňuje
`terrainMaterials.js` přes interní rozhraní enginu. Po aktualizaci Babylonu ověř hlavně písek na pobřeží.

WebGPU engine hry (`webgpuEngine.js`) překládá a sestavuje grafické programy stranou, protože Babylon
to dělá uprostřed kreslení a obraz stál i několik sekund. Na co si dát pozor:
- Objekt s nehotovým programem se na chvíli vynechá. Krátké programy (`SHORT_PROGRAM`) se sestaví hned,
  jinak by chyběly závěrečné úpravy obrazu. Obrys proto čeká na tělo (`outlineOnlyFinished`), sám by
  byl vidět jako jednobarevná silueta.
- Mapy kreslené jen jednou (stíny ohňů, dohled, `rainCover`) se po vynechání objektu kreslí znovu.
- Modelům s body v celých číslech Babylon program při kreslení přeloží znovu. Po tu dobu (`renewing`)
  se nesmí použít starý překlad, grafická karta by ho odmítla.
- Babylon si hotový program pamatuje podle uspořádání bodů modelu, ale vynechá, kde v datech leží
  souřadnice textury. Modely z různých nástrojů si pak program půjčovaly a sudy měly rozházené obrázky.
  `tellLayoutsApart` proto do klíče přidá i polohu dat.
- Hotové překlady si prohlížeč pamatuje (databáze `greenfire-webgpu`, klíč obsahuje verzi Babylonu).
- Vše stojí na vnitřních metodách Babylonu `_preparePipelineContextAsync`, `_cacheRenderPipeline` a `_draw`.
  Po jeho aktualizaci projdi ve WebGPU gobliní tábor a zkontroluj konzoli.

Prohlížeč po odchodu ze stránky nechá hru uspanou kvůli tlačítku Zpět. Jedna hra má v paměti skoro 3 GB
a dvě se nevejdou do limitu, nová se pak načítala přes dvě minuty a každou vteřinu se zasekla. Nově
otevřená hra proto pošle zprávu (`greenfire-open` v `main.js`) a prohlížeč uspanou stránku zahodí.

```
src/
  main.js          engine, plátno, render loop
  scenes/          GameScene.js (zná celou scénu, propojuje systémy) a její části scene*.js
  systems/         core, terrain, water, flora, creatures, player, gathering, world,
                   atmosphere, materials (pluginy materiálů)
  editor/          editor mapy (editorMode + části editor*.js, mapEditor + části map*.js)
  data/catalogs/   předměty, dekorace, štětce, tvorové, stavby, uložený stav…
  data/maps/       tvar oblasti, výšky, soubor mapy (glade/map.json)
  effects/         oheň, značky míření a útoků na zemi, vítr za zbraní
  ui/              DOM HUD nad plátnem
  utils/           mřížka, šum, načítání modelů, sdílené výpočty
  styles/          global.css (barvy, písma), hud.css (jen pořadí), hud/ (styl po panelech), editor.css
```

- Systém je třída, dostane scénu (`this.s`). Velké soubory jsou rozdělené na **části**
  přes `Object.assign` (pravidla v `.clinerules`). VS Code části nevidí a hlásí
  „Property … may not exist" — to není chyba.
- Simulace běží v pevném ticku (10×/s), mechaniky se hlásí přes `simSystem.subscribe`.
- **Ukládání:** vlastník stavu se registruje přes `saveSystem.register` (`serialize`, `apply`,
  `defaultState`). Načtení během hry (`sceneReload.js`) svět nestaví znovu: vrátí ho do stavu
  z mapy (uhasí ohně, obnoví posbírané, postaví tvory znovu) a nanese uložení. **Každý nový
  trvalý stav musí umět i tenhle návrat**, jinak po načtení zůstane ze hry před ním.
  Pozice uložení v `SAVE_SLOTS` (`saveSchema.js`); autosave jen v klidu (ne boj, okno, editor).
- Start: hlavní menu, svět se staví až po volbě. „Do hlavního menu" obnoví stránku.
- Mezi kousky stavby světa se čeká přes `releaseFrame` (`assetLoader.js`). V kartě na pozadí
  přes `MessageChannel`, protože časovače tam prohlížeč brzdí na 1 s.
- Během načítání **i přestavby světa** se kreslí jen 2× za sekundu (`shouldDrawFrame`,
  `SPARSE_DRAW_MS`). Dřív se při Aplikovat kreslil celý svět mezi každou dávkou dekorací
  a na velké mapě to rostlo „na druhou".
- Skrytým tvorům se nepočítají kosti (`applyBones`, README tvorů), časy a zvuky běží dál. Goblini a postavy je počítají i skrytí,
  když na nich něco závisí: útok, otáčení při hledání, prut, kladivo, bedna nebo zbraň v ruce.
- Hejna ryb mimo záběr se počítají jen 4× za sekundu delším krokem (`FAR_STEP` ve `fishSystem.js`), drahá je hlavně výška dna pod každou rybou.
- Částice s `staysInPlace` v `metadata` (ohniště, lampy, vodopády) se mimo záběr a na jiném podlaží pozastaví (`scenes/sceneParticles.js`).
  Rezerva 16 m je kvůli kouři, který stoupá 10 m nad oheň. Zmrazit jde až po 18 s běhu, dřív by kouř po příchodu teprve rostl.
- Tvorové se od sebe odstrkují každý s každým (`keepApart`): nejdřív levná vzdálenost, výška země až u blízkých.
  Obráceně to po startu bralo 30 ms ze snímku, protože tvor, který se ještě nepohnul, nemá výšku uloženou.
- Od volby v menu do konce stavby je zapnuté `blockMaterialDirtyMechanism` (`beginGame`, `prepareGame`): každá změna
  materiálu by jinak prošla všechny objekty ve scéně. Vypnutí označí všechny materiály najednou, proto musí přijít
  před přípravou pohledu (`waitForWorld`), jinak se programy sestaví až ve hře.
- Vzhled oken: barvy, písma a rám jsou proměnné v `global.css`; rám přes `border-image`,
  drahokam zvlášť. Zdroje z Gemini v `_sources/`, převod `tools/prepareUiFrames.cjs`.
- Video v menu (`menu-loop.mp4`) má šev smyčky zapečený ve videu. Při novém videu kódovat
  s rezervou snímků a konec odříznout, komprese jinak zhorší poslední snímky.

### Dvě otázky na výšku

- **Výška země** (`terrainSystem.heightAt`, `heightAtCell`): kde je terén. Dekorace, voda, tráva.
- **Co je pode mnou** (`terrainSystem.walkHeightAt`, ve scéně `standHeightAt`): na čem se dá
  stát, i most a podlaha stavby. Hráč, tvorové, kurzor, kamera.

Žádný systém si výšku nepočítá z dat mapy sám, dostane ji od scény. Chybějící propojení
se ozve do konzole (`utils/missingWiring.js`) — nula je platná výška a chyba by se schovala.

## Klíčová rozhodnutí (nevrátit omylem)

- Výšky v metrech, krok 0,25 m, rozsah −15 až +24 m (`layoutStore.js`). Schod postavy
  i tvora 0,55 m (`STEP_LIMIT`), hranice útesu 2,0 m (`AUTO_CLIFF_STEP`) — tři oddělená čísla.
  Přes hranu útesu se svah nepřelévá; když přestane být cesta průchozí, je to tohle číslo.
- Mapa verze 10 (`MAP_VERSION` v `mapFile.js`). Nepovinné části (hladina, jezera, stavby)
  verzi nemění.
- Hráčova výška se dopočítá z terénu; sav drží x, z, natočení, patro a výšku (`y`, kvůli podlahám).
- `Effect.PersistentMode = true` (`main.js`): bez toho po přepočtu v editoru konzole hlásila
  `glGetProgramiv: Program object expected` (smazaný program, který materiál ještě používal).
- Materiály s vlastním programem (voda, tráva) se mažou **bez obrázků** (`dispose(false, false)`):
  drží sdílené mapy rentgenu a dohledu a jejich smazání by vodu i trávu tiše vypnulo všem.
- Kopie modelů, tvorové a trsy trávy zahazují vlastní seznam bodů pro klikání
  (`pointCopy.js`): Babylon ho dělá každé kopii zvlášť, u stovek keřů to bylo přes 1 GB paměti
  a editor padal. Vzniká při klonu, ale i při každém měření rozměru podle kostry nebo instancí,
  proto tvorové stejného tvaru sdílejí jeden změřený seznam (`measurePosed`).
- Klíčové polohy animací (`clipSampler.js`) mají všichni tvorové stejného modelu společné; rig je smí jen číst.
- Kopie tvorů přes `LoadAssetContainerAsync` + `instantiateModelsToScene`; ruční `clone()`
  rozbije kostru. Loader v kontejneru sám pustí první animaci a klon měří svůj rozměr podle
  kostry vzoru v tu chvíli, takže `loadContainer` animace hned zastaví (jinak měl tvor
  položený později jinou velikost; u goblinů, které se měří hloubkou těla, byl vidět).
- Kopie s thin instances (krabi, skalní obklad) potřebují vlastní geometrii
  (`makeGeometryUnique`): buffery instancí leží v geometrii a sdílená by se přepsala.
- Označená buňka je plošina: rovná výška, kde je soused níž, stojí stěna. Kopce a stupně
  se staví výškami, ne skalními bloky. Hranice povrchů jsou rovné.
- Pláž je štětec, ne razítko: mění jen existující buňky. Novou zem z prázdna umí jen
  Herní plocha. Kopec a Prohlubeň měří od země pod tahem, Pláž od hladiny moře.
- Editor ukládá stav otevřené stránky. Když se mapa změní mimo hru, obnovit stránku (F5),
  jinak ji uložení vrátí (tak jednou zmizel vchod). Dev server stránku obnoví sám, jen když
  se soubor mapy liší od toho, co naposledy zapsal editor (`hotUpdate` ve `vite.mapSaver.js`).
  Windows hlásí změnu i uprostřed zápisu (mapa má ~1,7 MB), takže napůl zapsaný soubor, který je
  začátkem uloženého textu, se bere jako vlastní zápis; jinak uložení občas vyhodilo do menu.

## Kde co je

- Výšky a předvolby: `data/maps/layoutStore.js`. Výškový model: `utils/terrainField.js`.
- Terén: `systems/terrain/terrainSystem.js` (+ části), hmota `terrainMass.js`, `runVolume.js`,
  pruhy skály `utils/terrainRuns.js`, most `utils/bridgeShape.js`, lanový most `utils/ropeBridgeShape.js`
  (pochozí pás je jen 0,8 m široký, z boků drží postavu výškový schod, ne zábradlí).
- Chůze a patra: `systems/core/navigationSystem.js`. Hledání cesty tvorů: `utils/gridPath.js`.
- Voda: `systems/water/` (`waterSystem`, `waterBodies`, `waterFalls`, shadery), vlny `utils/waterWaves.js`.
- Světlo a zvuk: `systems/atmosphere/` (`skySystem`, `lightingSystem`, `fireLightSystem`, `audioSystem`).
  Varianty jednoho zvuku jsou srovnané v souborech, skupiny podobných zvuků (sběr, boj, hlasy tvorů…)
  přes `volume` ve `VOICES`. Nový zvuk změřit `node tools/soundLevels.mjs` a srovnat se skupinou;
  špička sama nestačí, rozhoduje nejhlasitější úsek. Pád stromu, smrt postavy, upozornění a vrzání
  prken jsou záměrně nad svou skupinou.
  Hudba má sady skladeb (menu, hra) a prolínání řídí vlastní smyčkou snímků, protože v hlavním
  menu herní smyčka ještě neběží. Prohlížeč pustí hudbu až po prvním kliknutí nebo klávese.
  Hlavní téma hraje i během načítání; na herní hudbu se přepne až po skrytí načítací obrazovky.
  Místo se zvukem (`sound: { place }` u stavby nebo u `MAP_SITES` s `reach` v buňkách) přepne herní
  sadu na sadu stejného jména; stavba vyhrává nad okolím. Hospoda má i vrstvu `tavern` a `LIFE_CALLS`
  s `place`; přístav vrstvy `harbor_day/night` místo lesa a džungle, slyšet i z hospody
  (`PLACE_SURROUNDINGS`). Sada menu místo nepřebije, takže v menu hraje vždy téma.
- Editor: `src/editor/`, rozpis v `src/editor/README.md`. Štětce: `data/catalogs/brushes.js`.
- Mapa: `src/data/maps/glade/map.json`.

## Terén

Terén má **skutečnou hmotu**: buňka drží plné pruhy skály po 0,25 m, mezi nimi vzduch
(`utils/terrainRuns.js`). Viditelný vršek je hladká plocha, hmota k ní dodá boky, stěny
jeskyní a stropy (`terrainMass.js`, `runVolume.js`). Stavba je rozdělená na kroky
(`createSteps`: pole, povrch každého patra, hmota, mřížka a výběr myší); vykresluje
se po kusech 32 m (`MESH_CHUNK`), protože každý kus stojí grafickou kartu i procesor zvlášť.
Povrch se ale připravuje po čtvercích 8 m (`SURFACE_CHUNK`) a spojí se až hotové čtverce se stejným
materiálem. **Past:** zvětšit `SURFACE_CHUNK` nejde, sousedi přechodu se vybírají pro každý čtverec
zvlášť a změnily by se přechody mezi povrchy. Při přestavbě si kameny na útesech
a tráva nechají čtverec, který vyšel stejně (`sameValues`). Sítě hmoty (`volumePool`) to poznají
podle kontrolního součtu (`valuesMark`), kopie bodů by stála přes 130 MB a editor je blízko stropu paměti.
Výška země (`terrainField.js`) má u každé buňky poznamenáno, jestli je kolem rovina nebo aspoň
žádný útes (`calmGrid`), a hledání útesů tam přeskočí; ptá se na ni voda a tráva milionkrát. **Past:** `resetSurfaces()`
sítě z `volumePool` nezahazují, zahodí je až `createVolumeMass`; nová cesta stavby bez hmoty je musí
pustit sama (`dropVolumePool`). Čáry mřížky (G) se stavějí jen zapnuté.
**Paměť:** body terénu jdou do sítí jako `Float32Array`/`Uint32Array` (obyčejné pole čísel bere
dvojnásobek). Funkce, které po stavbě zůstávají (`surfaceEdge`, plány mostů), se tvoří mimo
`createSurface` (`surfaceLookups`): funkce vzniklá uvnitř by v paměti držela všechna pomocná
data stavby povrchu (seznamy bodů, mapy přechodů) přes celý ostrov.

**Přestavba jen kolem změny** (`terrainChange.js`): po stavbě si terén pamatuje jen značky políček
(otisk záznamů v mapě, mřížku výšek a útesů z `terrainField`, mokrá políčka), žádné body. Další stavba
je porovná s novými, změněná políčka rozšíří o 3 (`CHANGE_REACH`: dosah vyhlazení výšky, svaření útesů
a průměrování normál) a postaví znovu jen povrch a skálu dotčených kusů 32 m (`surfacePieces`, `volumePool`),
váhy přechodů přepíše jen v dotčeném výřezu (`blendStore`). Body útesů (`surfaceStore`) se opraví na místě.
Voda se nepřepočítá, když je změna aspoň 2 políčka od moře a jezer (`waterKeeps`), stavby, když nečetly
výšku změněného políčka (`untouchedBy`), tráva a liány jen tam, kde se něco pohnulo.
Celý ostrov se přestaví, když se změní jeskyně, jiné patro, most, krystal nebo přechod mezi patry, když
je změna do 3 políček od přechodu (dveře míchají výšku obou pater), nebo když zasáhne víc než třetinu kusů.
**Past:** cokoli nového, co povrch nebo skála čte z mapy, musí být ve značkách (`cellMarks`), jinak se
změna nepozná. Kontrola: po přestavbě kolem změny musí otisky sítí, vah a vody sedět s `track = null`
(plná stavba).

- **Přechody povrchů** (`weightsFor` v `createSurface`): váhy až tří sousedů v jednom obrázku
  (`packWeights`, R/G/B), přes práh vchodu se míchá i s podlahou v jiném patře (`thresholdKeys`).
  Jeskynní materiál s přechodem má v klíči patro (`Cave-1|…`), jinak by si patra přepisovala váhy.
  Míchání zastaví jen skutečná stěna (`wallBetween`), ne výškový rozdíl: na svahu pod hranicí útesu
  by jinak zůstala ostrá hrana po okraji buňky.
  Váhy se počítají jen na buňkách povrchu a jejich sousedech a obrázek je oříznutý na oblast, kde se
  kombinace povrchů používá. **Past:** materiál je sdílený podle povrchu a sousedů a dostane naposledy
  přiřazený obrázek, proto má každá kombinace jediný obrázek pro všechny své čtverce, střechy i mosty.
- **Barva písku** (`tone` u `floor_sand`): obrázek písku je olivově šedý a `color` se na slunci neprojeví
  (světlo je na stropě), proto `tone` násobí přímo obrázek.
- **Reliéf** (`terrainReliefPlugin.js`): normálové mapy ve formátu GL (zelená = +V), všechny
  ve vrstveném obrázku 1024 × 1024 (`RELIEF_SIZE`), jedna textura místo čtyř. Natočení vrstvy
  (`angle`) se musí otočit i ve sklonech, jinak stín nesedí. `cavity` ztmaví boky nerovností
  v barvě, aby byly vidět i při slunci shora.
- **Limit 16 textur na materiál:** materiály země ušetřily pět textur sloučením váh a reliéfu.
  Se třemi stíny ohně má nejhorší materiál země 13 textur. Každé nové světlo se stínem stojí jednu.
- **Boky:** nahoře pás v materiálu buňky, pod ním skála; rozřezané po 0,25 m s vlastním výřezem
  textury (jinak se obrázek táhne a jsou švy). Horní hrana boku bere výšku jako okraj plochy
  (`edgeHeightAt`), jinak se rozcházejí o centimetry.
- **Obrys útesu se vlní** do ±0,16 m, jediný zdroj je `cliffShifts` (bere ho povrch i bok).
- Okraj mapy končí 2 m pod povrchem (`EDGE_DEPTH`).
- **Skalní obklad útesů** (`cliffDressSystem.js`): stěna se nemění, jen se obalí kameny
  (recepty `cliff_stone_*`, hroudy `cliff_clod_*`). Pod kusy zůstává celá stěna, takže
  nejsou díry. U volného konce se kusy zúží, na vnějším rohu je menší kus (jinak převisy).
  Kameny rámů vchodů jsou modely `boulder_*` s texturou a reliéfem stěny (`cliffStonePlugin.js`).
  Přes ně jdou velké balvany (`cliff_stone_crag_*`, `cliff_clod_crag_*`); drobné kameny schované
  za nimi se nestaví, jinak trojúhelníků přibude o polovinu. U paty leží suť. Barva každého kusu
  (`tones`) tmavne k patě, nahoře je světlá a po skvrnách přechází z teplé do studené.
  Na šedé skále stojí i bloky přes celou výšku (`TOWER`), které přečnívají hranu a mají kolem sebe
  tmavé spáry; vodorovné vrstvy kreslí `cliffStonePlugin.js`. Mech se míchá až po obarvení, jinak
  na světlých kamenech svítí. Rozdíly barev mezi sousedními kusy drž malé a bloky i vrstvy jen
  místy (šum po ostrově), jinak je skála flekatá. Mokrý pás u hladiny (bez řas, ty působily jako fleky) kreslí
  `cliffShorePlugin.js`. Musí být na všech materiálech útesu (drobné kameny, balvany, hroudy i stěna
  za nimi), jinak je mokrý jen každý druhý kámen. Výšku vody nese každý kámen a bod stěny jako vlastní
  číslo (`SHORE_ATTRIBUTE`, stěně ho dává `wetWalls`). Kameny nemají kolize: u lávek a staveb nic nepřečnívá (`calm`)
  a u žil rudy velké kameny nejsou vůbec (`bare`), zakryly by je.
- **Obklad jeskyní nesmí prolézt ven** (`pullInside`): kde jeskyně sousedí rovnou s volným terénem,
  vnitřní kameny trčely z útesu jako černé kusy. Kámen se posune a zploští, jinak se vynechá.
  Rohy mapových polí je potřeba zkoušet i šikmo.
- **Převislá tráva na hraně** (`addFringe` ve `floraSystem.js`, čísla v `GRASS_FRINGE`): zakrývá
  hnědý pás nad kameny. Roste jen na trávě a v džungli, ne pod hladinou (jinak visí ve vodopádech).
  Jde po skutečném obrysu hrany (`rim` u kotev), ne po mřížce.
- **Liany** (`cliffVineSystem.js`): z hran útesů, poliček, nad vchody a ze stěn staveb.
  Svislé, vodorovné (`drape`) a do U (`swag`, jen listové); vodorovná a U jen kde hrana
  pokračuje (`edgeContinues`), jinak by visely do vzduchu.
- Ladění: `?solid` ukáže pruhy jako kostky, `?corners` obarví rohy útesů.

**Zkoušeno a zamítnuto** (nezkoušet bez nového nápadu): reliéf stěn posunem bodů (díry
u hrany a paty), zaoblení rohů (nedá se sladit s vyhlazením země), nahnutí normál na horní
hraně (tmavý pruh), procedurální kůže útesů s římsami.

## Jeskyně a patra

Skutečná patra v jedné mapě. Samostatná mapa (`catalogs/maps.js`) zůstává pro jiné vnitřky.

- Buňka může mít víc pochozích ploch nad sebou, každá s výškou a případně stropem (`ceilY`).
- Číslo patra (0, −1 …) je **jmenovka, ne pořadí** a nikdy se nepřečíslovává (rozbilo by
  mapy, spoje i savy). Pořadí se počítá z výšek. Víc jeskyní, které pod sebou neleží, smí sdílet patro.
- Mezi plochami se chodí **jen po spoji** (`connectors`); spoj = díra ve stropě/podlaze
  a vynechaná stěna. V buňkách spoje neplatí stěnová kolize útesu.
- Světlá výška aspoň 3 m (postava 2,0 m; `MIN_CLEARANCE` v `editorFloors.js`).
- Jeskynní a venkovní buňka ve stejné výšce (do 0,6 m) dají průchod samy. Podlaha se na prahu
  přimkne k zemi venku (`setDoorBlends`), úprava závisí jen na poloze, takže nevzniká škvíra.
  **Švy u vchodu** (pás, kterým je vidět prázdno) vznikají, když zem venku a podlaha nejsou
  ve stejné výšce; lék je srovnat buňky kolem vchodu v mapě.
- Otvor vchodu zúží kameny rámu (`caveFrameSystem.js`, `DOOR_OPEN_HALF`, `DOOR_OPEN_HEIGHT`);
  chůze to hlídá stejně (`navigationSystem.inDoorFrame`), jinak by postava procházela kameny.
  Styl rámu (hlína/kámen) se ukládá jako `frameStyle` u buňky za vchodem.
- Jména jeskyní (`caveNames`) patří souvislé jeskyni, ne patru; ukládá se jméno a jedna buňka. Záznam s `part` (obdélník buněk) pojmenuje jen část
  a objevuje se zvlášť. Díky části Schody pod ruinami se tajný vchod ukáže na mapě až po dojití ke schodům, ne hned v propasti.
- **Jméno místa pod časem** (`placeNameAt` v `sceneMap.js`): vyhrává to nejpřesnější, tedy jeskyně nebo její část, pak stavba do dvou buněk,
  pak oblast ostrova. Nové jméno se ukáže až po vteřině, aby na hranici neblikalo. Místo beze jména nechá svítit poslední.
  Názvy oblastí jsou v `catalogs/regions.js`, hranice v mapě (`regions`, úseky po řádcích) a kreslí se štětcem Oblast.
  Klíč oblasti neměň, mapa na něj odkazuje; přejmenovat stačí `displayName`.
- **Láva v Ďáblově propasti** (`terrain/lavaPool.js`, jiskry `effects/lavaEmbers.js`) vznikne sama na buňkách s `chasm`. Hladina je
  5 m nad dnem z mapy: kamera se dívá šikmo a na hlubší dno přes okraj nevidí. Není to skutečné světlo, záři na skálu
  počítá `DeepCavePlugin`. Na lávu se nedá vstoupit, proto nezraňuje. Hlubinné materiály pod úrovní očí se v dohledu posuzují
  z výšky očí (`overChasmEdge`), jinak by propast zakryl okraj, na kterém hráč stojí.
- Hlubinná skála se v řezu kreslí jen po nejvyšší strop v okolí 6 buněk (`DEEP_CUT_REACH`), protože cesta od propasti stoupá až k povrchu.
  Výška z celé jeskyně by postavila vysoké stěny i kolem lávy.
- Čtvereček pod myší leží v patře editoru přímo na podlaze a skála ho zakrývá; za ní zůstane slabý obrys (`hoverBehind`). Kreslený přes všechno vypadal, že leží na povrchu.
- Pohled do patra v editoru řeže každé políčko podle jeho vlastního stropu (`floorViewMap`, značka `REVEAL_EDITOR_MARK`). Jeden společný
  řez by u jeskyně, která stoupá k povrchu, ukázal i řeky, rudu a kameny nad ní.
- Chodba široká jedno políčko je v ohybu neprůchozí, skála z ní ubere z obou stran. Ohyby kopej aspoň dvě políčka široké a bez `caveRock`.
- Jeskyně nemá vlastní světlo. Slunce a obloha se v materiálech tlumí podle mapy vchodů
  (`revealPlugin.js`). **Past:** Babylon v kódu vkládaném regulárním výrazem doplní každé
  `$1`, `$2` … jen jednou, proto má vzor tolik závorek, kolikrát se číslo světla použije.
- Skála se do stínů a dohledu kreslí z obou stran (`utils/bothSidesMaterial.js`) a do stínu
  slunce bez posunu podél normály (`keepRockWhole`), jinak hranami prosvítá čára světla.
- Do slunečních stínů jdou jen věci, jejichž stín dopadne do obrazu. `measureCascade` promítne viditelný
  kvádr každé kaskády po směru slunce a `inShadowCascade` s ním porovná kouli kolem objektu. Objekt mimo obraz
  proto může dál vrhat stín. Kaskády se v přechodu překrývají, kvádr druhé je o to delší.
  U kostry a instancí nemusí meze jednoho modelu stačit, kreslí se vždy.
- Schod ve stropě má stěnku jen pro stíny (`SHADOW_ONLY_LAYER`), jinak škvírou svítí slunce.
- Stěny jeskyně se kreslí oboustranně. Ve hře mají stěna, obklad a horní řez společný
  průhled kolem postavy, pilíř užší. V editoru se dál schovává celá bližší strana.

### Rentgen, dohled a průhled

- **Rentgen** (`revealSystem`): pod stropem se schová strop nad jeskyní a terén výš než
  podlaha hráče. Materiálům se připojuje přes `utils/newMaterials.js` před každým výběrem
  modelů. **Na `onNewMaterialAddedObservable` spoléhat nejde**: Babylon ho hlásí se zpožděním,
  materiál se mezitím nakreslí bez rentgenu a karta hlásí „Two textures of different types
  use the same sampler location".
- **Dohled postavy** (`sightSystem.js`, `utils/revealGlsl.js`): krychlová mapa vzdáleností
  z očí, stín vrhá jen skála (`metadata.volume`). Pod zemí ztmaví, co zakryje skála nebo je
  dál než 14 m; venku od ~15 m opar. Zem se testuje o 0,6 m výš (za nízkým schodem není tma),
  modely podle paty (`vRevealBase`), aby koruny nezahalil. Vypnout nejde, bez něj je vidět skrz skálu.
- **Průhled ke kameře** (`revealPeekAt`, čísla v `PEEK`): trubka od kamery k postavě rozptýleně
  vyřízne, co je před ní. Stejný výpočet v JS používá myš (`seesThrough`). Pod řezem se kreslí
  kamenné dno (`revealSystem.updateCap`), protože terén je jen slupka.
  V editoru míří průhled pod myš: při zobrazení „Celé“ na zem, při zvoleném přízemí nebo patře na jeho podlahu (jinak by ji vyřízl).
- **Průhled korun** (`revealCanopyAt`, čísla v `CANOPY`): jen materiály s `markCanopy` (stromy
  z `treeFactory` i z modelů). Bod listí se po paprsku od kamery promítne do výšky postavy a měří se
  jeho vzdálenost od ní, takže mizí jen to, co na obrazovce zakrývá okolí; listí nad hlavou za postavou
  zůstane. Stín koruny zůstává, stínová mapa se kreslí bez rentgenu. V editoru je vypnutý;
  místo něj tam klávesa K schová koruny všech stromů (`revealCanopyAll`).
- **Denní jas** (`atmosphere/daylightGradeSystem.js`, čísla v `dayNight.grade` mapy): hotový obraz se ve dne
  zesvětlí a oteplí až po vykreslení. Silnější slunce nepomůže: materiály ořezávají světlo na 1 a písek už
  na stropě je. `ImageProcessing` z Babylonu přepne materiály do lineárních barev a rozbije vlastní programy
  trávy a vody. V noci a v jeskyni je síla nulová. `nightLight` a `flashLight` jsou násobky `hemiIntensity`,
  takže při její změně se musí přepočítat, jinak se změní noc a blesky.
- **Šero pod korunami** (`sceneCanopy.js`): míra šera = podíl půdy s `canopyShade` (katalog dekorací)
  kolem postavy. Ztlumí oblohu a slunce v `dayNightSystem.applyShade`; tráva má vlastní program
  bez světel scény, proto dostává šero zvlášť (`canopyShade` v `grassShader.js`). Paprsky slunce
  (`sunShaftSystem.js`) svítí přes `emissiveColor`: při `disableLighting` se barva materiálu nekreslí.
  Paprsek je jeden pruh natáčený kolem své osy ke kameře: zkřížené pruhy byly z boku placka
  a kužel byl při pohledu podél osy dutý. Při pohledu podél paprsku pruh zhasne.
  Stejná míra šera řídí zvuk: les se prolne do džungle (`setJungle` v `audioSystem.js`). Džungle má
  od dne i noci dvě 30s smyčky naráz, druhá posunutá o půl délky, a jejich poměr se pomalu přelévá,
  takže opakování není slyšet. Blízká voda džungli tlumí jen mírně (`LAYER_WATER_DUCK`): v džungli
  je skoro všude potok nebo jezero a s ostatním lesním tlumením byla smyčka na třetině.
  Vzdálenost k vodě i k půdě džungle počítá s výškou (`utils/heightReach.js`): výškový rozdíl
  váží 2,5×, takže moře pod útesem je slyšet slaběji a pláž dole neředí džungli nahoře.
  Opar (`groundMistSystem.js`) jsou vodorovné plošky nasvícené světly scény; na svahu se nesází,
  protože by se zařízly do kopce.
- **Prstenec skály při řezu** (`ringWall`/`ringCap` v `runVolume.js`): jen při otevřeném řezu,
  nevrhá stín a neblokuje dohled.

## Světla ohně

`atmosphere/fireLightSystem.js`. Pochodeň, táboráky a lucerny jsou jen **zdroje** (poloha,
barva, síla, dosah, `shadow` none/prefer/need, patro). Skutečná světla jsou **čtyři** a dostanou
je nejbližší hořící zdroje kolem postavy: tři se stínem (krychlová mapa 512), čtvrté bez stínu.

- Svítící rostliny (`light` u dekorace, `plantLightSystem.js`) jsou jen levná světla (`farOnly`), aby nebrala
  místo pochodni a táborákům; dělí se o 16 míst s lucernami.
- Světla existují pořád a zdroje jen mění sílu: přidat nebo ubrat světlo by přepočítalo
  všechny materiály (bliknutí).
- `lightingSystem.fitMaterials` zvedne materiálům strop světel; obloha a slunce mají přednost
  (`renderPriority`), takže o slunce materiál nepřijde.
- Babylon dá stín světla do programu jen, když má mapa stínu při sestavení nějaké meshe;
  proto je v ní vždy vypnutý zástupce (`fireShadowStub`).
- Lucerna i táborák mají `darkness` 0, jinak světlo prosvítá zdí.
- Vlastní programy (tráva, voda, vodopády) dostávají světla přes `utils/fireGlsl.js`
  (`FIRE_UNIFORM_NAMES`); počty světel se stínem jsou jen tam.
- Víc luceren se stínem najednou nejde (limit 16 textur, viz Terén). Proto lucerny venku (`far`)
  svítí i levným světlem bez stínu: až 16 nejbližších (`LAMP_LIGHTS`), běžným materiálům je přidá
  `materials/lampLightPlugin.js` (hned za smyčku světel Babylonu, výpočet jako jeho bodové světlo),
  vlastním programům `fireLightAt`. Lucerna se světlem se stínem má levné světlo slabší o jeho podíl,
  takže předání není vidět. Zdroj s `farOnly`
  (ohnivá střela šamana) dostane jen levné světlo, aby nebral světlo pochodni v ruce.
- Záře kolem plamene (`atmosphere/fireHaloSystem.js`, `halo` u stylu ve `furniture.js`) jsou sprity
  posunuté o kus ke kameře: kamera je kolmá, takže se na obrazovce nepohnou a sud pod nimi je neuřízne.
  Síla = světlo zdroje / jeho noční síla, proto ve dne skoro zmizí. Jen u zdrojů `far`.
- Lucerna ve stavbě má levné světlo oříznuté na kvádr své místnosti (`buildingSystem.roomBox`,
  `lampLightRoom`/`lampLightSpan`): vnitřní strana zdí je uvnitř, vnější venku, takže zdí neprosvítí
  a okny je i z dálky vidět nasvícená místnost. Kvádr je obdélník kolem obrysu, u stavby do L by
  světlo sáhlo i do vnějšího rohu. Plošky v oknech se zkoušely a vypadaly hůř.
- **Palivo táboráku** je v herních hodinách: co hoří, říká `burnHours` u předmětu, kolik se vejde,
  `burnMaxHours` u táboráku. Zbývající palivo drží `campfireSystem` u sebe, ne na položce mapy,
  jinak by se uložením mapy v editoru zapsalo do `map.json`. Stará uložená hra bez paliva dá
  hořícím ohňům plnou zásobu, proto se kvůli palivu nezvyšovala verze uložení.
- **Déšť a táborák** (čísla ve `WEATHER_FIRE`): bere celkovou sílu deště, ne déšť kolem postavy,
  protože oheň hoří i bez hráče. Střechu nad ohněm hlásí `buildingSystem.shelterAt`, oheň v jeskyni
  je vždy suchý. Liják (jen bouřka, `douseFrom`) oheň uhasí a nedá ho zapálit.
- **Výdrž pochodně** (`durability.hours`, `scenes/sceneTorch.js`): ubývá jen, když plamen hoří v ruce,
  hodiny drží opotřebení předmětů (níže). Déšť bere u postavy (déšť venku, střecha), ne celkový jako
  táborák. Zapíchnuté pochodně (lampy ve `stationSystem`) palivo nemají, v bouřce venku jen ztlumí
  plamen a světlo (`stormDim`).
- **Opotřebení předmětů** (`durability` u předmětu, `player/durabilitySystem.js`, `scenes/sceneDurability.js`):
  batoh drží jen počty, proto je od každého druhu načatý nejvýš jeden kus a používá se první;
  rozbité kusy jsou jen počet a leží vždy v batohu. Po každé změně batohu `fit` srovná čísla
  s tím, co hráč má, takže prodej či spotřeba bere nejdřív nové kusy, pak načatý, rozbité poslední.
  Úder do stromu či skály, rána, která zasáhne tvora (jednou za švih), a výstřel z luku ubírají 1.
  Ubrání se jen zařadí (`queue`) a vyúčtuje se až po aktualizaci útoku (`updateItemWear`): rozbití
  sundá zbraň, a kdyby se to stalo uprostřed švihu, zbytek rány by počítal s pěstmi. Co má `repair`,
  zůstane rozbité a opraví se u ponku (řádky „Oprava: …“ v okně výroby, klíč `repair:…`);
  co ho nemá (klacek, pochodeň), zmizí. Uložení starší hry bez opotřebení dá všem věcem plnou
  výdrž, proto se kvůli tomu nezvyšovala verze uložení.
- **Kouzelné světlo** (`effects/lightOrb.js`) je zdroj s `lead`: jediné světlo bez stínu dostane
  před pochodní, jinak by se o ně podle vzdálenosti přetahovaly a blikaly. Stín nemá, protože
  seznam věcí vrhajících stín se počítá jen při přidělení světla a koule se pořád hýbe.
  Šestý smysl dává viditelným věcem tenký obrys a navíc měkkou záři (`effects/senseMarks.js`), sprity
  ve vrstvě 1, ta se kreslí přes všechno. Velké kruhy byly moc rušivé, samotné tečky málo vidět.
- **Obrysy a sdílené materiály** (`rebindAfterOutlines` v `utils/outlineStyle.js`): obrys Babylonu si
  nastaví vlastní textury (kosti), ale nezruší paměť posledního materiálu. Další model se stejným
  materiálem (třeba druhé mládě téhož tvora) pak textury znovu nenastaví a místo barvy kreslí data
  kostí jako barevný šum. Proto se po každém obrysu paměť materiálu zruší.
- **Zářící efekty s obrázkem** (např. `effects/arcaneWard.js`): obrázek je světlý vzor na černé
  a kreslí se sčítáním (`ALPHA_ADD`), takže černá zmizí. Pozor na tři věci:
  - Obrázek patří do `emissiveTexture` s černou `emissiveColor`. Standardní materiál barvu
    a obrázek sčítá, ne násobí; `diffuseTexture` bez světel zase zčerná.
  - Název materiálu musí být v `OVERLAY_MATERIALS` (`revealSystem.js`). Jinak mu rentgen
    přebarví černou na barvu mlhy mimo dohled a kolem obrázku je vidět světlý čtverec.
  - Efekt nesmí být potomkem kořene hráče. Portrét v okně postavy kopíruje celý kořen,
    a kopie částic pak zkusí načíst svou kreslenou texturu jako soubor (chyba „Textura se
    nenačetla“). Efekt se k nositeli jen připojuje přes vlastní uzel, který ho sleduje.
- Plamen se staví do bodu `flame.x/z` v souřadnicích modelu, ne do středu obrysu: u táboráku obrys
  posouvají klacky ležící za kruhem kamenů.

## Počasí

`atmosphere/weatherSystem.js` vybírá a prolíná počasí (druhy v `data/catalogs/weather.js`),
rozdává ho `scenes/sceneWeather.js`. Systém hlásí jen čísla (oblačnost, déšť, vítr, mlha);
vzhled si dělá každý příjemce sám, světla dál mění jen `dayNightSystem`.

- Čas počasí běží v herních hodinách, takže zrychlení času zrychlí i počasí. Přechod trvá
  `WEATHER_BLEND_HOURS` a nejkratší počasí trvá aspoň tolik, takže se přechody nepřekrývají.
- Mapa nemá mlhu scény (`fog` v mapě chybí) a zapnout ji nejde snadno: kamera je pravoúhlá, takže
  by mlha brala vzdálenost od kamery, ne od postavy, a tráva i voda mají vlastní programy bez mlhy.
  Mlha počasí proto zkracuje dohled postavy (`sightSystem.setHaze`): za dohledem se svět zešedí
  do barvy pozadí (`clearColor`), kterou počasí zesvětlí do šeda.
- `plantWind.js` posouvá vítr jednou za snímek i při vypnuté trávě. Počasí mění sílu a rychlost
  poryvů. Fáze se sčítá po krocích, aby rostliny při změně počasí neposkočily. Tráva, keře
  a koruny používají stejnou vlnu ve světových souřadnicích s různým zpožděním. Květiny
  počítají stejnou vlnu v `decoSystem.updateWind`. Směr a rychlost se nepravidelně mění.
  Strom a keř vzorkují poryv u paty, aby se přes korunu nepřelévala optická deformace.
  `plantParts.js` spojí při načtení švy modelu a `foliageMotion.js` uloží do `leafBend` směr
  ohybu, pružnost a fázi listu či skupiny listů. U palem hledá korunu pro každý kmen zvlášť.
  Pandány mají v `trees.js` středy růžic v původních souřadnicích modelu (`rosettes`).
  Celá část zasahující do spodních 38 % výšky patří u obou modelů ke kmeni nebo kořenům.
  U listů nese celá část čtvrté složky `leafBend` číslo růžice a desetinná část fázi listu.
- Za oblačna slábne slunce, ale světlo oblohy mírně sílí (`skyLift`), jinak bouřka vypadala jako noc.
- **Déšť** (`rainSystem.js`): jeden model s 9000 pruhy, pohyb počítá grafická karta. Kapky se
  opakují ve čtverci kolem kamery, jsou ale pevně ve světě, takže s kamerou neplavou. Kde kapka
  končí, říká malá mapa výšek kreslená shora (`rainCover`): terén, stavby a voda vlastním
  jednoduchým materiálem, jen kusy blízko kamery (celý terén má přes 10 000 kusů). Rostliny do ní
  nepatří: pod korunami by nepršelo vůbec, proto déšť jen řídne podle šera pod korunami.
  V jeskyni a v editoru neprší. Kapky jsou vyřazené z odrazu vody (`noReflection`).
  Ve stavbě s postavou se schová střecha, ale kapky by dál padaly na její místo přes výhled do
  místnosti. Déšť proto dostane obdélník střechy a patra té stavby (`roofRectAt`, z obrysů jejich
  modelů) a nekreslí kapky, jejichž paprsek ke kameře protne ten obdélník ve výšce podlahy nebo
  horní hrany zdí. Schovat jen kapky nad půdorysem nestačilo: kamera kouká šikmo, takže vnitřek
  zakrývají hlavně kapky padající před stavbou. Stavbu hledat podle polohy, ne podle `key`: víc
  staveb sdílí stejný klíč (chýše, lávky).
- **Kroužky na vodě** počítá program vody (`rainRings` ve `waterShader.js`): tři pootočené mřížky
  buněk, v každé nejvýš jeden kroužek, takže stačí počítat jen vlastní buňku. Kroužek se i se svým
  rozmazaným okrajem musí vejít do buňky (jinak jsou vidět čtverečky) a každý cyklus dostane nové
  místo (jinak naskakuje pořád na stejném bodě a mřížka je znát).
  Kroužek jen naklání hladinu a trochu ji zesvětlí odrazem, takže v noci je slabší, stejně jako vlny.
- **Bažina** je oblast, ne jednotlivá půda (`swampField` v `sceneCanopy.js`): jednou z mapy se
  spočítá, kolik půdy se `swampMist` (bahno) je v okolí 8 políček, a z toho plynulá míra bažiny.
  Měřit to jen v malém okruhu kolem postavy nešlo: bažina střídá bahno s trávou a hlínou a mlha
  při chůzi blikala. Bažina přidá mlhu aspoň `swampFog` a opar po celé oblasti, i za jasna.
  Opar se tam klade nad hladinu mělké vody, ne nad dno. Oblast se přepočítá, jen když se změní
  počet políček půdy v mapě.
  Mlha počasí zhoustne opar všude, kde se opar sází (koruny, bažina a mlžné ruiny).
  Stejnou mlhu má kolem sebe stavba s `mist` v katalogu (Pobořená svatyně a krypta), jen hustší (`amount` nad 1). Do `swampAt` nepatří,
  ten řídí i barvu vody a vodní rostliny.
- **Mokrá země**: mokrost drží počasí a ukládá se. Platí naráz pro všechnu zem (`setRainWet`
  v `terrainWetPlugin.js`), ztmaví ji stejně jako pruh u vody a zvedne lesk. Jeskyně mají vlastní
  materiály bez tohoto pluginu, takže zůstanou suché. Lesk se mění změnou `specularColor`
  materiálu, ne programem, takže se nic nepřekládá.
- **Promoknutí postavy** (`survivalSystem.js`, čísla v `PLAYER_BASE.soak`) je něco jiného než mokrá
  země: postava moká, jen když je sama na dešti (pod korunami pomaleji) nebo stojí ve vodě aspoň
  `waterDepth`, aby ji nesmáčel každý dotek příboje. Vzhled mění jen barvu a drsnost materiálu těla
  a oblečení, takže se nic nepřekládá; klobouk a batoh zůstávají, sdílejí materiál s věcmi na zemi.
- **Zvuky počasí** (`WEATHER_LOOPS` v `audioSystem.js`): slabý a silný déšť se prolínají podle síly
  deště, vítr hraje až nad větrem jasna (za jasna by šuměl pořád). Smyčky jdou přes venkovní filtr,
  takže ve stavbě zní tlumeně; bubnování na střechu jde mimo něj a hraje jen ve stavbě. Každá smyčka
  má dvě verze a hra vybere jednu na celou hru. V dešti les ztichne a zvířata se ozývají méně.
- **Blesky** (`lightningSystem.js`, čísla ve `WEATHER_LIGHTNING`): jak často, říká `lightning`
  u druhu počasí. Záblesk je pár rychle hasnoucích pulzů; zesílí světlo oblohy (`flashLight`),
  rozsvítí nebe a trávu (tráva má vlastní program, proto jí scéna na chvíli zvedne `dayness`).
  Pozadí za dohledem se zesvětlí jen málo (`flashHaze`), jinak okraje obrazovky zbělaly víc
  než krajina. Hrom nehraje sám od sebe, jen po blesku: blízký hned, vzdálený se zpožděním.
  Voda a kapky deště se zábleskem nemění.

## Voda

Jedna hladina moře (nepovinné číslo v mapě), jezera a řeky jsou vodní plochy.

- Vlastní program pro ortografickou kameru — Babylon WaterMaterial na ní dělá bílé pruhy.
- Vlny u břehu sledují obrys ostrova, dál volné vlnění; fáze se láme po celých periodách. Rychlost příboje, pěny, vody na písku i cákanců určuje jediné číslo `SURF_PERIOD`
  ve `waterWaves.js`; `WAVE_TIME_WRAP` jím musí jít dělit beze zbytku, jinak moře jednou za hodinu poskočí.
  Útes vs. pláž podle sklonu (1,2 m), u útesu se vlna rozbije a pěna se vypne.
- Kamera shora bez perspektivy výšku vlny neukáže, tvar proto dělá světlý hřeben a stín (`relief` ve `waterShader.js`).
- **Jazyky vody na písku** kreslí terén (`terrainWetPlugin.js`), je to jen vzhled. Musí běžet podle stejné vlny jako moře
  (`surfPhaseGlsl`, `surfWobbleGlsl`); kdy kam vlna dorazí, počítá `markShoreArrival` do průhlednosti mapy suchých jam.
  **Past:** vzdálenost od břehu u čáry vody skáče z několika metrů na nulu, proto se bere hodnota z vody, ne průměr.
- **Skalní jehly v moři** (`addNeedles` v `cliffDressSystem.js`): bez kolizí, proto jen v hloubce od 1,2 m,
  kam postava nevejde. Pěnu dostávají stejně jako balvany níže.
- **Kameny na mělčině** (`addShallowRocks` tamtéž): taky bez kolizí, proto musí být po celém obvodu hlouběji, než kam
  postava dojde (`WADE_DEPTH`, 0,6 m). Kdybys brodění prohloubil, zvedni i `SHALLOWS.step`.
- **Balvany s pěnou u paty útesů** (`refreshBoulders`, `createBoulders` ve `cliffDressSystem.js`): skládají se samy, jen u moře
  a kde je hloubka aspoň 0,7 m, aby jimi postava neprocházela. Vynechávají se vodopády, vchody a stavby. Pěna je
  vlastní síť (`waterBoulders.js`), protože mapa hloubek má u velké mapy skoro dvoumetrová políčka a prstenec by neudržela. Pěna se řídí
  stejnou fází vlny jako příboj (`surfPhaseGlsl`): s nárazem vyskočí a do další vlny skoro zmizí, stálý lem působil jako límec.
  Rozstřik (`waveSpraySystem.js`) bere okamžik i sílu nárazu ze stejných funkcí (`hitPhaseAt`, `hitForceAt` ve `waterWaves.js`; pěna má jejich
  dvojče pro grafickou kartu), proto s pěnou sedí. Všechna místa sdílejí dva emitory, takže jejich počet hru nebrzdí.
- Hloubka, mokrý pruh a „suché jámy" jsou v obrázcích pro terén (`limitToOcean`, kanály
  mapy suchých jam). Moře je jen to, co je spojené s otevřeným mořem.
- **Jezero** (`lakes`): voda se rozlije od buňky do sousedních níž než hladina
  (`utils/lakeFill.js`); doteče-li na kraj mapy, nekreslí se.
- **Řeka** (`rivers`, pořadí buněk = směr proudu, `utils/riverPlan.js`): hladina po proudu
  nestoupá, drží se 0,25 m pod nejnižším břehem (buňky pod útesem se nepočítají) a nikdy
  neklesne pod moře ani pod vodu, do které ústí. `ground` je výška země před korytem, aby šlo
  koryto zasypat. Šířka jde jen lichá; řeka na dvě políčka je druhá krátká řeka šířky 1 podél hlavní.
  Buňky řek jsou pro jezero zeď; změní-li se pak hladina jezera, vznikne schod.
- Kde voda je, určuje maska v mapě hloubky; mimo své buňky smí voda nejvýš 0,75 m (`SHORE_SPILL`).
  Okraj kolem řeky bere proud jen z buněk ve své výšce a nevzniká na buňkách o útes níž:
  když konec řeky pod vodopádem spadne do moře, vypadne z řeky a okraj by jinak visel
  ve výšce hrany nad mořem jako plachta vody.
- **Ústí řeky a jezera** (`waterBodies.js`): jsou to dvě sítě, které se překrývají (`joinShare`: jedna zesílí tam, kde druhá
  slábne, jinak by se průhlednosti sečetly do tmavého pruhu) a kreslená hloubka se kolem spoje rozmaže (`blendJoinDepth`).
  **Past:** sousední voda s podobnou hladinou (`sameWater`) není útes, i když má dno o 2 m níž; bez té výjimky zůstane
  mezi hladinami pruh bez vody.
- **Vzhled jezer a řek** (`LAKE_COLORS`, větev `clearLake` ve `waterShader.js`): barva a průhlednost jdou podle hloubky,
  jezera jsou schválně tmavší a zelenější než moře. Bažina (průhlednost mapy hloubky) si drží starý vzhled.
  **Past:** vlnky ze sinusovek dělají na velké hladině proužky a mřížku, proto jsou ze šumu (`lakeRelief`) a sílí jen místy.
  Proužky po proudu (`flowLines`) průměrují šum podél směru toku. **Past:** natočené souřadnice by se v zatáčkách trhaly
  a rozestup vzorků rovný velikosti buňky šumu dělá pravidelné korálky.
- **Břeh jezer a řek** (`bankWet` v `terrainWetPlugin.js`): úzký tmavý proužek u čáry vody. **Past:** hladina řeky je v mapě
  suchých jam po schodech za buňky, proto ji `bankLevelAt` (`terrainCausticPlugin.js`) vyhlazuje; jinak jsou na trávě hranaté stíny.
- **Kruhy pod vodopádem** kreslí hladina sama (`plungeRings` ve `waterShader.js`), místa dopadu jí předá `setPlungeSpots`,
  nejvýš `PLUNGE_SPOTS` na jednu vodní plochu. Rychlost kruhů musí dát za `FLOW_TIME_WRAP` celý počet vln, jinak by poskočily.
- **Vodopád** vznikne sám při poklesu hladiny o hranici útesu (`riverFalls`). Stěny útesu
  u vodopádu mají jen ploché mokré kameny, jinak by prolézaly clonou.
  Řeka může mít v mapě `stream` (0–1): její vodopád je pak užší, klidnější a tišší (pramen u domu čarodějnice).
- **Ryby** a **drobná zvířata** (krabi, ještěrky, papoušci, rackové, motýli, vážky, žáby, netopýři) jsou thin instances jedné šablony, pohyb ocasu a nohou je v shaderu
  (`FishWigglePlugin`, `CrabLegsPlugin`, `LizardBodyPlugin`, `BirdPosePlugin`, `ButterflyWingsPlugin`, `DragonflyWingsPlugin`, `FrogBodyPlugin`). Oblasti nohou a těla jsou vyměřené pro tyto modely;
  nový model je potřeba vyměřit znovu. Kreslení, sklon a obrys mají společné ve `SmallAnimals`, chování má každý druh
  vlastní a se scénou je spojuje `sceneSmallAnimals.js`. Do uložené hry se neukládají.
  Ještěrka má domov u keře, kapradiny nebo kamene (`covers` v `lizards.js`). Místo se hledá, až když je poblízku kamera,
  protože při stavbě mapy ještě nestojí stavby ani dekorace. Pokácený keř jako úkryt neplatí (`coverStands`).
  Papoušek má v jednom modelu sedící i letící tvar, shader kreslí jen jeden (pozná je podle poloviny textury).
  Motýl sedá na květiny a ibišky (`blooms` v `butterflies.js`). Myš si ho nevšímá (`ignoresPointer`), jinak by překážel
  při sbírání a sekání rostlin, nad kterými poletuje.
  Vážky a žáby žijí na buňkách břehu jezer a řek (`shorePlaces`). Žáby jsou hlavně v bažině a před hráčem skáčou do nejbližší dost hluboké vody.
  Hrdlo nafukují všechny, ale nahlas kváká vždy jen jedna poblízku a pak je chvíli pauza, jinak by u jezera zněly všechny naráz.
  Netopýři mají dvě skupiny: `NightBatSystem` krouží v noci u vchodů do jeskyní po předem
  spočítané hladké smyčce, `CaveBatSystem` visí uvnitř a přelétá jen po ověřené křivce na jiné volné místo.
  Místo k zavěšení se hledá paprskem na skutečném povrchu skály (`caveRockGap`), protože obklad stěny je nerovný; od kraje buňky by netopýr visel ve vzduchu.
  Skála mezi kamerou a hráčem se zprůhlední, proto má jeskynní netopýr v `RevealPlugin` stejný výřez a mizí s ní. Náhodné zatáčení za letu vypadalo rušivě.
  Uvnitř visí jen na stěnách, které pevná kamera vidí (`WALLS_IN_VIEW`); na oříznuté stěně by levitovali. Jeskynní kopie se musí hlásit
  přes `caveAnimalMeshes`, jinak je odkrývání jeskyní schová. Štětec nemají, objeví se v každé jeskyni samy.
  Papoušci a rackové mají společný základ `BirdFlocks` (posedávání, let, vyplašení); druh si určuje jen místa a dosah vyplašení.
  Racek navíc krouží nad mořem (místo `sky`), sedá hlavně na kameny trčící z moře (`perchesOn`, rovné plošky modelu), méně na hrany útesů (`isSeaCliff`) a mola (`pierSpot`). Oba modely musí mít ramena, krk a nohy ve stejné výšce,
  protože je hýbe stejný shader.
  Barevné podoby jsou v katalogu zvířete (`colors`): `zones` říká, který odstín textury patří ke které části, `looks` jejich barvy
  a četnost. Podobu určuje `seed` zvířete, stejně v shaderu (`AnimalColorsPlugin`) i v `lookOf` (barva peří). Po výměně modelu změř odstíny znovu.
  Obrys pod myší kreslí Babylon vlastním programem bez pluginů, pózu zvířete mu proto předává `posedOutline.js`.
  Hejno sedí na zemi, kamenech nebo v koruně. Koruny se kolem hráče do 11 m rozplývají (`CANOPY` v `revealGlsl.js`),
  proto ze stromu vzlétá už na `SCARE_TREE`; kdyby se okruh rozplývání zvětšil, musí se zvětšit i to.
  Místa v koruně hledají paprsky na skutečný tvar stromu (`perchPoints`), je to drahé, a proto se výsledek pamatuje.
  Ryby se kreslí jen v záběru (do bufferu jdou jen viditelné, `thinInstanceCount`).
- **Výkon vody:** mořská hladina je jedna síť přes celou mapu, proto se odraz nesmí řídit jejím
  rozměrem. Kreslí se, jen když je v záběru čtverec se skutečnou vodou (`wetTiles`), a pod
  pevninou dál než `DRY_KEEP` od vody hladina nemá trojúhelníky.
  Odraz přes `getCustomRenderList` vybírá jen z prvních `count` aktivních objektů.
  Po nastavení zrcadleného pohledu v `beginReflection` ořezává statické objekty
  podle jeho záběru a vyřadí ty, jejichž odraz nepadne na viditelnou vodu (`landsOnWater`). Počítá se jen část
  nad hladinou a s rezervou na zvlnění (`REFLECTION_RIPPLE`). Viditelnost ve scéně se nemění. Vlastní seznam potřebuje
  `forceLayerMaskCheck`, aby Babylon dál respektoval masku vrstev kamery.
- **Výběr terénu kamerou.** Po přestavbě terénu `indexTerrain` seskupí části s pevnou polohou
  podle `CHUNK_WORLD`. Oblast musí obsáhnout celé ohraničující koule svých částí, včetně
  přesahů do sousedních oblastí. Kamera zachovává pořadí scény a u blízkých částí dál
  kontroluje každou zvlášť. Při změně rozměrů terénu je třeba obnovit i toto rozdělení.
- **Pevná poloha objektů.** Kamera i odrazy používají u objektů s `freezeWorldMatrix`
  poslední spočítané hranice ještě před vykreslením. Po pohybu rodiče je proto potřeba
  polohu znovu spočítat, jako v `previewMove` u staveb a `reseatHeights` u dekorací.
  Dveře, posuvná knihovna, stromy a květiny se hýbou samostatně.
- **Tráva a ořez záběrem:** tráva má v matici trsu schované zastínění (`[3]`) a suchost (`[7]`), Babylon z toho
  počítá nesmyslný rozměr. Proto si rozměr kousku trávy počítá `partBounds` sama.

## Kouzla

- Kouzla jsou v `data/catalogs/spells.js`; po přečtení svitku (`scenes/sceneSpells.js`) přijde gesto a kouzlo
  naskočí v jeho vrcholu, i když se gesto přeruší (svitek už je spotřebovaný).
- Útočná kouzla (`scenes/sceneBolt.js`, `player/boltSystem.js`): nečtou se, svitek zapne míření (`heldBolt`). Svitek
  i energie (`energy`) se odečtou až ve vrcholu hodu, takže zrušení ani přerušení nic nestojí. Brzdou je energie, ne pauza:
  hráč volí mezi kouzlem a úskokem. Míření, hoření i zpomalení tvorů se schválně neukládají. Magické poškození nesnižuje zbroj, jen odolnost.
- Každý živel má svou roli: oheň nejvíc zraní jednoho, led zpomalí, blesk zasáhne skupinu. Nové útočné kouzlo = záznam
  s `bolt` v katalogu a vzhled ve `effects/spellLooks.js` (sdílí ho i šamanův šíp).
- Blesk (`strike`) neletí, udeří hned; kreslí ho `effects/lightningArc.js`, ledové hroty `effects/iceShards.js`. Snímky blesku,
  povrch ledu a skvrny na zemi vyrábí `tools/spellTextures.mjs`. **Past:** zářící model ve vzduchu dohled postavy
  zešedí, proto musí být jeho materiál v `OVERLAY_MATERIALS` (`revealSystem.js`).
- Znak nad hlavou, kruh pod nohama (`effects/spellCircle.js`) a svitky vycházejí z `ink` kouzla. Po změně `ink` nebo přidání
  kouzla spusť `tools/spellSigns.mjs` a `tools/scrollIcons.mjs`, jinak znaku chybí obrázek.
- Zpomalení je `creature.pace`: násobí tvorovi čas v myšlení i v animaci, aby úder pořád seděl s pohybem. Nastavuje a vrací ho jen `boltSystem`.
- Inteligence zesiluje a prodlužuje hráčova kouzla (`empowerSpell`); seslané kouzlo si sílu nechá. Po načtení
  se spočítá znovu z vlastností, do uložení se kvůli tomu nic nepřidává. Tvorů se to netýká.

### Runový kámen (cestování)

- `scenes/sceneRunes.js`, `player/runeSystem.js`, místa, znak a čísla v `data/catalogs/runes.js`. Nové místo = záznam v `RUNE_PLACES`,
  kus nábytku se stejným `use.place` ve `furniture.js` a položit ho v editoru; dopředu (kde je znak) musí mít volno, tam hráč dorazí.
- Nedávat místa blízko tvorů: po příchodu by hráče hned napadli a kámen u nepřítele použít nejde.
- Výběr cíle (`ui/runeWindow.js`) si půjčuje malbu z okna mapy (`islandPicture` v `sceneMap.js`), proto ukazuje jen prozkoumaná místa. Runové kameny, které
  hráč ještě neprobudil, v něm nesmí být ani naznačené.
- Co kámen umí, se hráč dozví až po probuzení prvního znaku (`runeAwake` v `sceneCharacter.js`): do té doby to nesmí prozradit popisek, lišta, úkol ani README.
- Průchod: kruh a sloup světla `effects/runePassage.js`, průlet přes obrazovku `ui/runeVeil.js`, časování ve `sceneRunes.js`. Postava se protahuje
  měřítkem kořene, `endRuneTrip` ho proto musí vždy vrátit. Svět se na novém místě dokresluje schovaný za průletem, kratší `flightSeconds` by škubnutí ukázal.
- Odpočinek kamene běží v čase simulace, proto ubíhá i ve spánku. Přerušené soustředění ho nespotřebuje.
- Kámen leží s kapitánovou stránkou v truhle v patře srubu. Úkol začne přečtením stránky (`trigger` v `readings.js`); kdo ji četl ve starší
  hře, dostane ho, když si kámen vezme. Není to věc ukradená z chrámu v bažině, tou je `sea_stone` pod ohněm starého piráta.

## Postava

Model `characters/castaway/castaway.glb` je bez animací. Pohyby jsou v knihovně
`animations/humanoid/` po tématech (`HUMANOID_ANIMS` v `modelCatalog.js`, hráč načítá `PLAYER_ANIMS`):
jen kostra a stopy, žádné tělo. Skládá ji `tools/prepareAnimations.mjs` ze zdrojů v `_sources/castaway/`
(seznam animací a témat je nahoře v nástroji). Nástroj dá kostem jména kostry trosečníka; export
s jinými jmény (Meshy občas pojmenuje kosti „mixamorig:…") přejmenuje **podle pořadí kostí**, hra pak
páruje jen podle jména. Jméno animace smí být v knihovně jen jednou.

**Rány kyjem, kopím, šavlí a sekerou jsou výřezy z hotových animací Meshy** (`PLAYER_ANIM_RANGES`) s vlastním tempem. Série drží pohromadě
tím, že další výřez začíná v póze, kde předchozí skončil. Když jsou pózy daleko od sebe, prolnutí uprostřed přeskočí na druhou
stranu a ruka cukne. Bodnutí Neučeného kopím (`spearLow`, `spearHigh`, `spearStep`) jsou stejné výřezy, horní vychází z úderu pěstí.
V sérii kopí stáhne zpět `PLAYER_ANIM_RETURNS`: konec výřezu se přehraje pozpátku, jinak by se ruka vracela kolem krku. U seku sekerou shora (`axeChop`) tím vznikne vytažení nahoru, na které navazuje `axeSide`.
Výpad Průbodu (`spearLunge`) je jen v animaci (`PLAYER_ANIM_TRAVEL` = podíl posunu pánve), hráč se ve světě neposune. Hrot drží na cíli `path`,
bez něj při nápřahu klesne k zemi. Animace určené pro obě ruce patří do `PLAYER_ANIM_ONE_HANDED`, levá paže pak zůstane v postoji.
Dráhu kyje vede `PLAYER_ANIM_SWING_ALONG` (u `clubSlant` po bodech v `path`); zápěstí mezi ranami plynule převádí `carryWrist`.
U šavle a sekery má rána `ownWrist`: zápěstí jede podle animace. Bez toho ho `holdSwingWrist` drží v klidové poloze a čepel dopadá
hřbetem nebo naplocho. Dvojice čísel (`axeChop`, `axeCleave`) znamená, že zápěstí přejde z postoje do animace postupně mezi těmito časy.
Po změně změř ve fotoateliéru natočení zbraně po jednotlivých snímcích: skok nad 50° mimo samotný švih je vidět jako trhnutí.
U ostří hlídej `ostří mimo směr`, při úderu má být do 30°. Sek zprava z `chargedSlash` vede čepel naplocho, proto je `saberRight` ze `swordSlash`.
Výřez z otočky by nechal postavu koukat od soupeře, proto `keepEyesOnTarget` při sériích jednoruční zbraní drží pohled
u cíle, krk nepřetočí přes `NECK_TWIST` a hlavu nenakloní přes `HEAD_TILT`. Změř i hlavu, ateliér ji vypisuje.
Úder levou pěstí (`punchLeft`) vznikl z pravého: `MIRRORED` v `prepareAnimations.mjs` zrcadlí jen horní půlku těla, nohy zůstanou v postoji.
S plnou levou rukou ho `PLAYER_ANIM_LEFT_HAND` nahradí pravým. Stejný výřez dvakrát po sobě se musí nejdřív zastavit, Babylon běžící
animaci znovu nespustí. Holé ruce svírá `clenchFists`; ohyb nad 1,1 protáhne prsty hřbetem ruky.
Levou ruku s pochodní při ráně drží stranou `holdAside` (`offHand.strike` v `TOOL_TYPES`: od ramene ven, nahoru, dopředu).
Počítá se od hrudi, ne od směru postavy, jinak by se při otočce pochodeň dostala před tělo a do dráhy zbraně.

**Animace jiných postav z Meshy (pirát…) hráči jdou použít.** Kosti se jmenují stejně a postavy v klidu
stojí stejně (směry kostí mezi klouby sedí na pár stupňů), liší se jen natočení os uvnitř kostí, takže
přímá kopie stop nefunguje, ale převod přes klidovou pózu ano (otočení kosti vůči klidu ve světě se
přenese na klid hráče; v `prepareAnimations.mjs` zdroj s `{ retarget: true }`, tak je vzaté téma `talk`). Neplatí jen pro postavu, která v klidu stojí jinak (ruce do T místo šikmo dolů).
Stejně dostávají pohyby i jiné postavy: v `prepareCreatures.mjs` pole `borrow` vloží převedené pohyby rovnou do modelu
(piráti z rybářského kempu mají z Meshy jen chůzi, zbytek je od starého piráta; převod je v `tools/retarget.mjs`). Zdroj pohybů `Lie_on_the_ground` a `Standing_up` v `_sources/` chybí, berou se
  z hotového `pirate_deckhand.glb`; ten se proto nesmí smazat před přegenerováním.
Kost navíc (čelenka, prsty na nohou) zůstane vůči rodiči v klidu; chybějící díl páteře (Bručoun) nevadí, protože se
převádí otočení ve světě. Jiná postava těla (břicho) se ale převodem nespraví, to se kontroluje ve hře.
Meshy někdy stejnou postavu vrátí s kostmi pojmenovanými po Mixamu (`mixamorig:Spine2` místo `Spine` atd.; tak je
soubor Bručouna s přikládáním do ohně). Klouby jsou tytéž, jen jména jiná: zdroj se přejmenuje podle `MESHY_FROM_MIXAMO`
(pole `bones` u zdroje v obou nástrojích), ne kopíruje podle pořadí kostí, protože jejich počet se liší.
Modely z Meshy jsou ve hře zrcadlově (kost `Left…` je na pravé straně postavy): stranu při dotahování rukou zjišťuj z polohy ramen, ne ze jména (`leanOver` v `npcRig.js`), a portrét do rozhovoru překlop.
Pohled za hráčem rozděluje `followPlayer` mezi hrudník, krk a hlavu. U některých modelů hýbe většinou obličeje krk.
V hotovém `pirate_cook.glb` jsou vousy přivázané k hlavě s přechodem u tváří. Nový export z původního zdroje tuto úpravu přepíše.
Kontrolovat se má směr kostí ve světě, ne lokální natočení: ta se liší až o 180° i u stejně stojících postav. Ladí se ve fotoateliéru: `node tools/capture.cjs player …`.

- Staty, úrovně a vlastnosti: `playerStatsSystem.js`, čísla v `catalogs/player.js`
  (`PLAYER_BASE`, `PLAYER_ATTRIBUTES`, `PLAYER_LEVELS`). Hlad a žízeň `survivalSystem.js`,
  efekty `catalogs/effects.js`. Výbava `equipmentSystem.js` + `sceneEquipment.js`;
  bonusy z výbavy se neukládají, přepočítají se.
- Batoh má pevná políčka (`INVENTORY_SLOTS`), lišta drží jen nástroje a jídlo (`barItem`).
- Oblečení s `wear.fitted` je napasované na kostru v Blenderu; **nová postava = oblečení
  napasovat znovu**. Rukavice nejsou (rovné prsty z Meshy nesedí na pokrčenou ruku).
- Modely věcí, které hráč má, se připravují předem (`warmOwnedItems`, `forceCompilationAsync`),
  jinak první nasazení nebo jídlo zasekne hru nebo se nevykreslí.
- Pochodeň je vždy v levé ruce, pravá zůstává pro zbraň. Její světlo existuje od startu.
- **Ruce kódem** (`playerGestures.js`): jídlo k puse, pití (ruce na hladinu), použití věcí,
  sáhnutí k boku. Úchop zbraně (`gripAxis`, `holdInFist`, `guard`, `sheath`) se ladí jen
  v bojovém postoji. Kopí při ráně drží zápěstí z krytu (`guardWrist`). Jednoruční zbraně
  mají postoje podle dovednosti (`guards`), při švihu vycházejí ze stejné klidové polohy
  zápěstí, aby výška krytu neměnila dráhu úderu.
- Model je **zrcadlený**: kost `RightHand` je z pohledu `front` vpravo, prsty pravé ruky se
  ohýbají opačně (`RIGHT_CURL_SIGN` = −1), dopředu boků je `Cross(side, up)`.

### Rybaření
- Pravidla minihry (`systems/player/fishingSystem.js`) neznají postavu ani vodu; propojuje je `scenes/sceneFishing.js`.
  Druhy ryb, praxe a všechna čísla jsou v `data/catalogs/fishing.js`.
- Zdolávání: ryba táhne do strany (`pull`) a hráč vede myš proti ní. Scéna z myši spočítá `lead` (−1 až 1) podle místa ryby na
  obrazovce, takže sedí i po otočení kamery. Vedení proti tahu rybu unavuje a šetří vlasec, šipky u ryby ukazují kam.
  Výskok, přetažení a volný vlasec jsou tři způsoby, jak chybovat.
- Obtížnost: síla ryby (`power`) naráz zrychluje napínání, brzdí únavu i přitahování. Účinky se
  násobí, takže malé zvýšení ve `FIGHT` udělá silné ryby nechytitelné. Míra: malá ryba asi 5 s, silná 15 s, Stará Bába 20–30 s.
- Prut se nasazuje jako obouruční zbraň (`TOOL_TYPES.fishing_rod`) a nahodit jde jen s tasenou. Při rybaření se model
  z ruky schová a nahradí ho ohebný prut s vlascem: pravá pěst drží patu, levá násadu, směr udává `ROD_MOTIONS` ve stejném čase jako pohyb
  z balíku KayKit. Nový pohyb proto potřebuje i vlastní řadu směrů. Hráče drží `playerFishing.js`, postavy `utils/rodHold.js`
  (kostry jsou zrcadlené, strana dlaně je proto opačná než u skutečné ruky).
- Tasení prutu ze zad (`sheath.oneHand`, `carryAroundSide`): ruka ho nejdřív vytočí za zády ven a teprve bokem
  přenese dopředu. Přímý přesun ze zad do ruky vede dlouhý předmět skrz trup. Zandání jde stejnou dráhou zpět.
- Prut s vlascem a splávkem (`effects/fishingTackle.js`) je jeden pro hráče i pro postavy. Tenčí vlasec se při běžném
  přiblížení rozpadá na tečky.
- Ukecanec rybaří na místě `camp.fishing.at` v `pirateDeckhand.js` (souřadnice ve světě). Při posunutí mola v editoru
  je potřeba posunout i je. Průběh řídí `scenes/sceneAngler.js`, při rozhovoru vlasec jen stáhne a prut drží dál.
- Záložka Úlovky dává jen náznak, dokud hráč nezná recept na prut nebo nic nechytil (`fishingKnown`), a nechycené druhy ani další
  stupně praxe neprozrazuje. Drž to tak i u nových ryb.
- Stará Bába bere jen v jezeře u kempu, s úkolem, na návnadu a za šera, v noci nebo za deště.
- Nahodit jde jen k hejnu, které prozradí kruhy na hladině. Po `schoolCatches` úlovcích se na `schoolRest` sekund rozplaší;
  je to dočasný stav hejna a neukládá se. S prutem v ruce hejna před hráčem neutíkají, jinak by se držela mimo dohoz.
- Ukazatele jsou přímo u ryby a bez textů. Nápověda nad lištou se ukazuje jen do `LEARNING_FISH` chycených ryb.
- Hejna si pamatují svou vodu: hladinu berou z jezera, ne z moře, a z jezera neodplavou.

### Láhev s vodou
- Plná a prázdná láhev jsou dva předměty, protože batoh drží jen počty. Spojuje je `food.leaves` (co zbude po vypití) a `fillsTo`
  (na co se naplní). Výměna jde vždy přes `swapContainer`, aby láhev zůstala na svém místě v batohu i na liště.
- Pití z vody a plnění láhve jsou schválně dva oddělené pohyby. Zkoušelo se obojí naráz (jedna ruka láhev, druhá k puse) a působilo to křečovitě.
- Z vody se pije dokola, dokud není žízeň plná: `sipWater` po každém doušku vrátí, jestli pít dál, a `scoopAgain` naváže pohyb od začátku.
  Na konci hráč vstane s krokem dozadu (`drinkRise`). Pohyby v `PLAYER_ANIM_STEPS` posouvají postavu opravdu, jinak by po vstání poskočila.
- Místo pro plnění láhve vybírá `nearestFill`: nejbližší břeh, kde láhev neprojde kamenem (`FILL_PATH` je změřená dráha láhve;
  po změně pohybu v `playerFill.js` ji změř znovu). Kameny břehu nemají kolize, proto se na ně ptá `cliffDressSystem.stoneAt`.
- Plnění (`playerFill.js`) stojí na klidném dřepu od truhel (`lootDown`, `lootUp`), kód vede jen levou ruku s láhví a mírný předklon podle skutečné
  mezery k hladině. Naplní se všechny prázdné naráz ve chvíli, kdy se v ruce vymění model za plný; přerušení předtím nenaplní nic.

### Úchopy předmětů

1. **Vyber podobný předmět podle způsobu držení.** V `src/data/catalogs/items.js`
   najdi odpovídající příklad níže. Přebírej způsob držení, rozměry změř z nového modelu.
2. **Změř model v herní velikosti.** V Blenderu nebo z exportovaného modelu ověř
   orientaci, počátek, rozměry, střed místa sevření a bod použití (sousto, okraj hrdla).
   Zkontroluj i výsledek po načtení. U dekorace se její měřítko násobí měřítkem v ruce.
   Před úpravou sdíleného modelu ověř i jeho další použití ve světě.
3. **Zapiš údaje jednou do katalogu.** Použij stávající nastavení podle tabulky.
   Nový tvar, který se do žádného příkladu nevejde, nejdřív popiš tvarem a místem kontaktu.
   Do pohybu postavy nepřidávej výjimku podle názvu předmětu.

| Způsob držení | Příklad | Jak určit polohu |
|---|---|---|
| V dlani | `coconut`, `cooked_egg` | `food.hold.palm: true`. Velikost vychází z rozměrů modelu. `at` vede od zápěstí (0) ke kloubu prostředníku (1), `thumbward` posouvá k palci v metrech. |
| V pěsti za tenkou část | `cooked_meat` | U `food.hold` vede osa Y od spodku k soustu. `grip` je výška středu sevření od spodku dělená celkovou výškou. `thickness` je poloměr držené části v metrech. |
| Ze strany | `cooked_fish`, `roast_mushroom`, `pirate_skewer` | Pro jídlo na delším klacku, které by při držení k ústům prošlo tváří. Klacek leží vodorovně před ústy: `sideBite` je výška sousta ve stejném poměru jako `grip`, `biteDepth` poloměr jídla v metrech. |
| Za hrdlo | `rum` | Stejně jako v pěsti, navíc `food.swig` a `hold.neck` pro začátek hrdla ve stejném poměru jako `grip`. Ověř zvlášť hrdlo u rtů a prsty kolem něj. |
| Nástroj v pěsti | `TOOL_TYPES` s `grip.fist` | U nového modelu veď osu Y podél násady a počátek dej do středu sevření. Pak je `grip.hold` nulový. Jinak je to souřadnice Y v modelu před změnou měřítka. |
| Na předloktí | `turtle_shield` | Osa Y modelu vede od lokte k prstům, vnější strana je +Z. `shield.hold.grip` je bod poutka v modelu (v metrech), sedí ve středu pěsti. Směr ven se bere od hrudníku k předloktí, ne podle dlaně (dlaň v klidu míří k tělu nespolehlivě). Prsty se zavírají kolem čáry kloubů (`joints`). `shield.back` je poloha na zádech. |
| Zvláštní držení | Pochodeň, luk, svitek | Pochodeň používá `grip.upright` a v boji jí `turnFistTo` natočí předloktí a zápěstí, aby rukojeť šla přes dlaň, luk má vlastní `bow.grip` a `bow.carry`, svitek používá `playerScroll.js`. Jejich orientaci řeší příslušný kód. |

**Pořadí oprav.** Nejprve ověř měřítko a osu, pak polohu předmětu v otevřené dlani,
potom pohyb zápěstí a nakonec prsty. Směr dlaně odvozuj z pevných kloubů.
Při sevření se předmět nesmí posouvat podle konečků prstů. U jídla začni s automatickým
sevřením. Hra odhaduje povrch pomocí elipsoidu nebo válců. Ruční `fingers` obchází
kontrolu dotyku i `spread`. Použij ho jen po ověření, kde odhad selhává, a důvod
uveď při předání. Pokud stejnou chybu vykazují různé modely, prověř společný výpočet
dřív, než upravíš hodnoty u více předmětů.

**Směr prstů (opakovaná chyba).** Kladný `curl` vždy znamená ohyb do dlaně, u obou rukou,
s `joints` i bez. Když jdou prsty ke hřbetu, neotáčej znaménko v katalogu, hledej chybu ve
výpočtu (`closeFist` v `playerSystem.js`, u postav `rodHold.js`). Ruce jsou zrcadlené, takže
co sedí na pravé, nemusí sedět na levé. Směr do dlaně = `Cross(malík→ukazovák, zápěstí→prostředník)`,
u levé ruky s opačným znaménkem. Pro každou ruku ověř, že konečky prstů leží od kořenů tímto
směrem (kladný skalární součin). Pak se podívej zblízka ze dvou stran: předmět prochází pěstí
a prsty ho objímají proti palci. Obrácené prsty zdálky vypadají jako pěst a posun předmětu
(`palm`) je umí zamaskovat, proto po opravě směru zkontroluj i polohu předmětu.

**Kontrola před dokončením.** V ateliéru podle `tools/README.md` zkontroluj zepředu
a z boku začátek, použití i návrat ruky. Například pro jídlo spusť
`node tools/capture.cjs player eat --food cooked_egg --focus left --view side --frames 8`
a zopakuj s `--view front`. U nošených věcí přidej stání, chůzi a běh.
Zkontroluj, že předmět neplave, viditelně neprochází dlaní, prsty se nelámou,
sousto či hrdlo dosáhne ke rtům a při návratu ruka neposkočí. Po změně společného
výpočtu ověř i zástupce každého dotčeného způsobu držení. Neověřené případy výslovně uveď.

### Animace — pasti
- Logika běží 10× za sekundu. Čas animace převzatý z logiky (útok a tasení u NPC) se kreslí
  s přičtením `creatureSystem.sinceTick`, jinak se animace hraje po desetinách sekundy. Ateliér tohle
  neodhalí, protože logiku nemá (viz `tools/README.md`).
- Každá animace začíná s pánví v klidu (`settleRoot`), jinak postava sklouzne;
  `PLAYER_ANIM_ROOTLESS` mají pánev přišpendlenou úplně.
- Údery se hrají jednou, ne ve smyčce. Kdy je zásah: `STRIKE_IMPACT_SHARE` (nejrychlejší pohyb ruky).
- `restoreBones` na začátku snímku vrátí kosti, které animace nepřepsala, jinak `aimBone`
  měří minulé natočení a paže kmitají.
- Časovač `pickupTimer` sdílí sbírání, pití z vody (`drink`) a lok z láhve (`swig`), rozliší je
  `pickupKey`. Ohnutí k zemi (`reachDown`) a vstávání po sebrání patří jen ke `pickup`, jinak
  se postava při pití shrbí.
- Sezení (`playerSeat.js`, `sceneSeats.js`): hráč se postaví před sedátko o tolik, o kolik animace sednutí
  posune pánev dozadu, a kořen postavy stojí pořád tam. Sezení a vstávání (`PLAYER_ANIM_SEATED`) mají pánev
  posunutou o stejný kus, jinak by postava při přechodu poskočila. Místo, kde hráč sedí nebo kam jde, scéna
  vyřadí z míst pro NPC (`campSpots`); obsazené NPC hlídá `creatureSystem.spotTaken`.
- Lok z láhve (`food.swig`): tělo a hlavu hraje animace, levou ruku k puse vede kód (`swigLift`),
  protože animace drží láhev za dno vysoko nad hlavou. Ladička `tools/capture/grip.html`
  umožňuje zastavit pohyb a porovnat automatické a ruční sevření.
- Otočka na místě (`playerTurns.js`, `PLAYER_TURNS`): když se stojící postava má natočit o víc než ~70°,
  hraje animace otočky. Otočení a posun pánve se z animace při načtení vyjme (`takeRootMotion`) a dělá je
  kořen postavy, otočení přeškálované na skutečný úhel; jinak by nohy klouzaly. V boji a v dřepu ne.
  Otočky v chůzi a běhu (`Walk_Turn_*`, `Run_Sharp_Turn_*`) a přechod z běhu do chůze byly zkoušené
  a vyřazené: zdržují ovládání a vypadají divně, hráč musí reagovat hned.
- Výpad kopím (`PLAYER_ANIM_PLANTED`) přenese jen část otočení pánve do páteře: celé zalomí
  trup, žádné nechá kopí bodat do strany.
- Zkoušené a vyřazené: `Charged_Axe_Chop` (úder jediný snímek), `Axe_Spin_Attack` jako
  primární (chaos), `Thrust_Slash` celý (skončí bokem), `Roll_Dodge_1` (šipka místo kotoulu),
  `Heavy_Hammer_Swing` a `Left_Slash` jako sekundární.

**Portrét v okně postavy** (`portraitSystem`): dvojník hráče ve vrstvě `PORTRAIT_LAYER`,
druhá kamera kreslí do výřezu a výsledek se kopíruje do `<canvas>` v okně. Po vykreslení
se `scene.activeCamera` vrací na hlavní, jinak klikání a voda počítají s portrétní. Mlha se
přepíná jen na dvojníkovi — na celé scéně by dvakrát za snímek přepočítala všechny materiály.

**Modely z Meshy:** zmenšují se před vložením (WebP 1024, nekovové). Nahraný model ztratí
posun dílů, proto pohyblivé díly (víko truhly) mají osu spočítanou ve hře. Hustý keř vyšel
uvnitř černý, proto je ibišek procedurální. Volné kameny (modely v `nature/rocks`) mají barvu i texturu útesu
(`utils/looseRockMaterial.js`), textura z balíčku se nepoužívá; jinak na ostrově leží tři různé skály. Jsou jedna sada rozřezaná
`tools/prepareRocks.mjs` + `bl_rocks.py`. Zjednodušovat přes Blender (`tools/bl_decimate.py`):
meshoptimizer se na samostatných kouscích zastaví. Před zjednodušením slepit body, jinak se
model roztrhá, a hlídat, že větší plošky nezmění vzhled (monstera dostala černé okraje
od `modelRim`, řešeno slabším `modelRim`).
Stromy s drobným listím: Meshy z husté koruny dělá černou hroudu, proto je z Meshy jen kmen a větve
(kapok, ulétlé kousky větviček se mažou) a korunu skládají karty listí na nejvzdálenějších bodech větví
(`crown` v receptu, `modelCrownMesh`). Karty musí mít stejný vítr jako model (`WIND_STRENGTH`),
jinak se listí ve větru odtrhává od větví. Kůře z Meshy se dolaďuje jen jas a sytost
(`barkColorPlugin`, `bark` v receptu); kreslené rýhy a skvrny přes kůru působily jako fleky a jsou pryč.
Karta listí má u každého okna atlasu směr stopky (`leafStems`), stopka míří ke kmeni a začíná na větvi.
Fíkovník a houština mají atlas z více obrázků vedle sebe (`leafColumnsUv`, 3 okna na obrázek, skládá
`tools/leafAtlas.mjs`); kmeny čistí a zjednodušuje `tools/prepareTrees.mjs` (bez Blenderu).
Houština je strom s korunou od země (`crown.from` skoro 0, karty víc do stran), keř se nekácí.
Útes s pískem nahoře (`dryTopAt` ve scéně) zůstává bez lián, kytek, trávy a mechu, aby duny nevypadaly jako džungle.
Bahno do dun nedávat: přitahuje bažinnou mlhu. Suchá akácie má vlastní soubor modelu, protože stromy ze
stejného souboru sdílejí i barvu kůry. Kosti staví `tools/bl_bones.py`. Suchý kmen, padlou palmu a velkou větev staví
`tools/bl_deadwood.py`; barvy bere z pařezů a kůry živých palem, aby k nim seděly.
Rozcestník staví `tools/bl_signpost.py` z dílů `post` a `board_a`–`board_c`. Každá směrovka má střed v ose kůlu a míří
k +X. Natočí je `world/signpostSystem.js` podle `catalogs/signposts.js`; kus na mapě má jen polohu a pole `signpost`.
Směr (`toward`) je ruční, protože má ukazovat po cestě, ne vzdušnou čarou přes útes: po přesunu rozcestníku ho zkontroluj.
Kusy Zlomeného kruhu (`props/sun_shrine/`) dělá `tools/bl_sun_shrine.py` z návrhů v `_sources/ruin_study` a `_sources/relic_study`,
prstenec a jeho spadlý kus staví sám; svítí jen části
s materiálem `glow`, sílu ve dne a v noci má `glow` u kusu v `furniture.js`.
Na šipky nepatří nic, co má prozradit až příběh (chrám, osada, jeskyně).

Liány u kapoku (`lianas` v receptu) jsou součást šablony stromu, takže všechny kapoky mají stejné; visí
z okraje koruny skoro k zemi. Jsou označené jako koruna, takže kolem postavy mizí s ní (jinak zakrývají
hráče); v editoru se schovanými korunami zbude jen kousek nad zemí. Stonek přebarvuje `barkColorPlugin` se `skipLeaves` (listí nechá na `floraColor`).
Kůl z modelu Meshy vyřezává `prepareFlowers.mjs` podle barvy textury (`cutWood`).

## Klikání ve světě

Levé tlačítko rozhoduje podle toho, co je **pod kurzorem** — žádné „vezmi nejbližší".
`interactionSystem.js` podle priority operací (registrace v `GameScene.registerInteractions`):
tvor 100, mrtvola 90, těžená věc 50, truhla/kostlivec 45, táborák 40, dveře a stanice.
Operace dodá `pick(context)` a `act(target)`; nápověda i klik používají stejné rozhodnutí.
Na jedné buňce může stát víc věcí (přesné umístění): výběr i obrys berou tu nejbližší k bodu pod
kurzorem a truhla/kostlivec se pamatuje podle buňky, patra i posunu, ne jen podle buňky.

- Dosah rukou `handReach` v katalogu postavy (2,6 m, ±1 m výšky), přes útes se nic nedělá.
- Bez nástroje jde sbírat jen `byHand`. Nástroj na sběr: tasená zbraň, jinak věc z lišty.
- Sebrané věci po pár dnech dorostou, kromě dekorací s `once` (vzácné rostliny na vlastnosti): jejich
  záznam zůstává v uložené hře navždy.
- **Pavučiny a hnízda** (`catalogs/webs.js`, `utils/webFactory.js`): vlákna jsou jeden obrázek nakreslený v kódu, kusy z něj berou
  čtvrtiny. Visící vlákna a závěs se ke scéně přičítají, jinak by proti světlu byly černé. Vajíčka mají
  `usePhysicalLightFalloff = false`, s výchozím útlumem je pochodeň skoro neosvítila.
  Stěnu od kamenného obkladu uvolní jen dekorace s `clearsWall` (železo), samotné `onWall` ne.
- **Ložisko železa** (`onWall` u dekorace): editor ho sám přichytí k patě stěny (`utils/wallSpot.js`). Kotva leží
  v buňce pod útesem, jinak by na něj hráč nedosáhl. Klik na stěnu ale vrací buňku nahoře, proto hra nejdřív
  zkouší paprskem samotné ložisko (`wallPieceOnRay`). Má `once`, takže vytěžené už nedoroste;
  `pickedPart` je jméno části modelu (dílu nebo materiálu), která sebráním zmizí. Z ložiska tak zmizí jen ruda
  (`Iron ore`) a kámen zůstane, z bobulového keře jen bobule (`Fruit`); ty po pár dnech dorostou.
- Na buňce smí ležet víc věcí ke sběru; sebrané se evidují i podle posunu v buňce
  (`harvestSystem`), jinak by se vejce v hnízdě pletla.
- Tvora pod kurzorem vybere myš jen, když na něj paprsek narazí dřív než do země nebo skály.

## Tvorové

Každý tvor má vlastní soubor v `data/catalogs/creatures/` a řádek v `index.js`; obecné věci
řeší `creatureSystem.js` a o kostech nic neví. Návod a všechna pole:
[manuál pro tvory](src/data/catalogs/creatures/README.md).

- Tvor v mapě je zároveň spawní místo (`respawnDays`; s `once` nebo `quest` se po smrti nevrátí). Živý/mrtvý patří do savu.
  **`kind` a `tier` jsou v savu** — nepřejmenovávat, jinak zvednout `SAVE_VERSION`.
- Chodí a vidí podle stejných pravidel jako hráč. **Kudy se vejde tělo** je jedno pravidlo pro
  oba (`navigationSystem.bodyFree`); dřív měl každý svoje a tvorové se zasekávali ve vchodech.
- Odstup od útesů a převýšení kolem těla ověřuje `terrainFree` při kroku i při plánování. Kontrolují se až vybrané úseky a zkratky.
  Neprůchodný úsek se pro další pokusy o stejnou cestu vyřadí. Poblíž cíle umí `localPath` hledat i po půl metrech, a když
  dvoumetrová síť selže, hledá tvor v klidu do 10 m jemně s větším limitem (u vchodů staveb po čtvrt metru, i při honičce).
  Na mapě mezi (−28, −30) a (−26, −30) je nízká hrana, kterou lze obejít přes (−28, −32) a (−26, −32).
- Do chýše a z ní se chodí přes dva body ve vchodu (`exit` stavby: `inside`, `outside`). Obrys „uvnitř“ sahá i před vchod, proto
  rozhoduje i `wall`: kdo stojí dál než stěna, je venku a dovnitř se neposílá. Venkovní bod se posune blíž ke stěně, když na něm
  něco stojí (oheň u chýše).
- Průhlednost materiálu (`material.alpha`) neměň každý snímek přes hodnotu 1: Babylon pak pokaždé označí všechny sítě scény
  k přepočtu. Deset spících goblinů kvůli tomu srazilo hru na 9 snímků za sekundu.
- Výška pod tvorem je jedna funkce (`sceneCombat.creatureGroundAt`), i podlahy staveb.
- Přes stěnu, zavřené dveře ani podlahu stavby tvor hráče nevidí (`buildingSystem.hidesView`; okno se počítá jako stěna, kusy užší než
  `VIEW_BLOCK_MIN` ne). Kdo už hráče honí, pamatuje si ho ještě `CHASE_MEMORY` sekund, jinak by se vzdal na každém rohu.
- Do jiného patra jen s `entersCaves`; míří nejdřív na vchod (`floorWaypoint`), protože
  hledání cesty vchody nezná a má omezený počet kroků.
- Rovnou k cíli (bez hledání cesty) jde tvor, jen když mu v přímce nestojí zeď, terén ani předmět
  (`directReach`). Bez předmětů do nich narážel a kličkoval na místě. Vyjít z předmětu (postel)
  a vejít do něj na konci smí.
- Smečka (`pack`), hnízda (`utils/nestGuard.js`, jedno pravidlo pro hru i editor), bestiář
  (`bestiarySystem.js`: popis podle celkových zabití `LORE_UNLOCKS`, statistiky podle zabití
  dané úrovně `STAT_UNLOCKS`, aby mladá neodkryla starou). Bestiář je záložka deníku (`ui/bestiaryPages.js`);
  označení tvora kliknutím (`spotted`) ho zapíše bez zabití. Tečka novinky = `levelOf` vyšší než
  uložené `seen`; save bez `spotted` bere vše jako viděné.
- Kemp (`camp` u tvora): místa k sezení u ohně, pelechy a vchody chýší skládá scéna (`campSpots`)
  z ohňů a staveb při každém výběru, neukládají se. Zabrané místo tvor pustí, jakmile přejde do jiného
  stavu než klid, procházka a spánek. Hlídka (`guard` v mapě) nespí a vrací se na svou buňku;
  `facing` u záznamu v mapě (úhel v radiánech, editor ho zatím nenastavuje) určí, kam se na hlídce dívá.
- Denní práce v táboře (`camp.work`, průběh v `scenes/sceneCampLife.js`): po úkolu s vrakovými běsy buší Tříska
  kladivem do vraku a Drobek nosí bedny do tábora. Ukládá se jen počet beden (`campLife`), rozdělaná práce ne.
  Za svítání jich pár ubude (`usedPerNight`), aby měl Drobek pořád co nosit; svítání hlídá `tickNewDay` spolu s obchodníky.
  - Ruce vede kód (`utils/workHold.js`, zapíná `hands: true` u rigu), ne animace: `Working_Workbench` rukou skoro nehýbe.
    Nový model proto vlastní pohyb bušení nepotřebuje.
  - Násada kladiva nesmí mířit podél předloktí, jinak se zápěstí láme. Zápěstí jde za předloktím a většinu zkrutu
    přebírá předloktí (`shareTwist`). Po změně `HAMMER_AT` zkontroluj nápřah zblízka.
  - Tříska se zastaví 6–8 cm před místem z `places`. Zbytek dorovná ruka (`reach` ze `shortOfSpot`), dál než asi 12 cm
    ale nedosáhne. Po posunu vraku nebo míst ověř, že kladivo dopadne na trup.
  - Mezi táborem a pláží se chodí po bodech `CAMP_ROAD` v `pirateBase.js`. Samotné hledání cesty se zasekávalo
    o sudy, přístřešek a lavici. Při přestavbě tábora v editoru je potřeba upravit i body, místa u trupu a hromádku.
  - Hromádka beden není v mapě, překáží přes `campPileGap`. Její počet je proto součástí `objectsVersion`,
    jinak by si tvorové pamatovali starou průchodnost.
- Rozestupy: od hráče se odtlačí jen tvor, hráč projde vždy, aby ho smečka neuvěznila.
- Ladicí čísla patří do souboru tvora, ne do systému.

## Boj

- Zbraň je v políčku Zbraň (`weapon`), lišta je pro nástroje. Zbraň se tasí (útok ji tasí
  sám) a zandává klávesou X; co je v které ruce, rozhoduje jen `refreshHands`.
- Bojuje se jen levým tlačítkem, pravé v boji jen otáčí kamerou. Zvláštní účinky proto patří do běžných ran.
- Rána míří ke kurzoru. Koho zasáhne, určuje jen `struckAll`, ze kterého berou i kroužky pod cíli.
  Pole `shares` u zbraně (u krumpáče u každého švihu) říká, kolik tvorů rána zasáhne a jakou část dostanou.
  Bez něj zasáhne jednoho. První je tvor pod kurzorem, další podle odchylky od směru míření.
  Kopí má místo úhlu `lane` (tolerance do stran v metrech) a bere prvního v cestě.
  Další pohyb krumpáče se losuje předem (`planVariant`), aby kroužky odpovídaly švihu, který opravdu přijde.
- Vlastnosti a účinky patří druhu zbraně (`WEAPON_TYPES` ve `weapons.js`), ne předmětu: `keen`, `execute`, `stun`, `bleed`.
  Nová šavle či sekera je `makeWeapon(druh, stupeň)` a vzhled. Stupeň je vnitřní, vybírá jen číslo z `damage`. V popiscích
  zbraně je jen to, co umí sama. Co přidává výcvik, patří do Dovedností.
- Omráčení a krvácení se losuje jen u hlavního cíle a nikdy při škrábnutí. Po omráčení je tvor
  `STUN_PAUSE_SECONDS` odolný, aby ho nešlo držet donekonečna. Krvácení (`bleedSystem.js`) se nesčítá, jen obnoví,
  obchází zbroj a neukládá se.
- Krvácení hráče způsobí tvor, jehož stupeň má `bleed`, nikdy škrábnutím. Počítá se z rány po odečtení zbroje.
  Otrava i krvácení jsou `ailments` v `playerStatsSystem.js`; otrava se sčítá do stropu, krvácení se jen obnoví. Kapky krve kreslí `footprintSystem.js`.
- Zvláštní schopnosti tvora skládá z jeho dat `creatureAbilities` v `sceneCombat.js` pro panel vpravo dole, kartu tvora i bestiář. Názvy jsou vidět hned, čísla až po třech zabitích.
- `speed` u stupně dovednosti zkracuje prodlevu a stejným poměrem (`pace`) zrychlí i animaci rány,
  jinak by kratší prodleva usekla švih dřív, než doběhne.
- Pořadí běžných ran určují `SABER_COMBOS`, `AXE_COMBOS`, `CLUB_COMBOS` a `SPEAR_COMBOS` ve `weapons.js` podle stupně dovednosti.
  Rány kyje mají tempo v `PLAYER_ANIM_BEATS` (nápřah, úder, zaražení při zásahu, dotažení, návrat):
  `to` je místo v animaci v sekundách od začátku jejího rozsahu, `seconds` skutečná délka. Stejně se u nich
  počítá `from`/`full` v `PLAYER_ANIM_SWING_ALONG`. Neučený se po ráně vrací do postoje, u Učně konec
  rány navazuje na nápřah další, proto má celá rána trvat skoro stejně jako prodleva zbraně.
  Pěsti (`PLAYER_BASE.punch`) nemají dovednost, sérii mají rovnou navázanou (`linksBlows`).
  Každý druh zbraně i pěsti mají `finisher`. U zbraní od Učně upraví poslední ránu série (síla, dosah, šance na účinek nebo kritický zásah, hranice dorážení), další sérii
  nezmění. Počítá ho `finishing`, ze kterého berou dosah i kroužky pod tvory.
  Sérii posune jen přijatá rána. `COMBO_GRACE` běží po skončení prodlevy zbraně. Při obnově
  výbavy porovnávat `tool.weapon`, protože `getTool` při každém volání vrací nový obal.
  Rozpracovaná série je dočasná stejně jako prodleva a při načtení se zahodí.
- Po kontaktu rozhodne rozdíl útoku a obrany o škrábnutí, běžné či kritické ráně (`combatRoll.js`).
  Základ je pevné číslo. Po násobku zásahu a podílu dalšího cíle se uplatní odolnost
  a pak se od fyzické rány zbroj přímo odečte, vždy ale projde aspoň pětina (`damageBreakdown` v `damage.js`).
  Stejný výpočet platí pro tvory, proto mají krunýře malá čísla: zbraně dávají jen 40–95. Průraz zbroj před odečtením zmenší.
  Záporná odolnost je slabina. Oblečení dává jen `armor`, obrana (škrábnutí) patří obratnosti. Orientačně: pirátská sada 25, z písečného běsa 50.
- Obnova energie se řídí pronásledováním hráče na stejném patře a krátkou lhůtou od útoku nebo zásahu
  (`PLAYER_BASE.stamina`). Kontrola dosahu `isPlayerInCombat` by po jediném úskoku dovolila rychlou obnovu.
- Tvorové bijí stejným systémem: výseč (na zemi jako vyjíždějící oblouk) s nápřahem, směr zamknou až `BITE_AIM_LOCK` před
  dopadem (jinak chůze dokola nešlo nikdy trefit), v posledních 0,15 s vyrazí vpřed. Uhnout
  jde sprintem nebo úskokem (kotoul, `PLAYER_BASE.dodge`).
- V Možnostech na záložce Boj se zvlášť zapíná srpek dosahu, dráha střely a kroužky pod cíli (`aimMarks.js`).
  Decentní varování zkracuje jen zobrazení běžného nápřahu. Rozběh a dopad střely potřebuje hráč vidět od začátku.
  Záblesk po přímé ráně používá překryv na těle tvora, aby se nezměnil materiál sdílený s ostatními. Kroužky
  vybírá stejná funkce jako skutečnou ránu (`struckAll`), aby nikdy neslibovaly něco jiného.
  Značky míření i varování před útokem tvora (`biteMarks.js`) stojí na `groundMarks.js`, který je pokládá po terénu;
  u luku čára končí tam, kam šíp doletí: počítá ji `arrowSystem.predict` stejnou fyzikou jako let (bez rozptylu).
- Výseče a značky na zemi patří v rentgenu mezi vlastní modely (`aimMarkMeshes`); zařazení mezi překryvy
  vyvolalo chybu „same sampler location".
- **Luk** (`tool.bow` v katalogu, `playerBow.js`, `arrowSystem.js`, `sceneArchery.js`): drží ho levá ruka, nejde přes
  `heldToolKey` (pravá ruka) ani bok, proto ho `refreshHands` řídí zvlášť (`setBow`: ruka / záda) a pochodeň s taseným lukem
  schová. `SHOULDER_PATH` vychází ze zrcadlené dráhy zápěstí v `bowDrawBack2` měřené v Blenderu
  od ramene (ven, nahoru, dopředu). Původní klip sahá opačnou rukou a obsahuje i střelbu.
  `bowTravel` běží v pevném kroku oběma směry. Při jídle čeká `beginBite` na uložení luku,
  výstřel čeká na dokončení tasení. Uložená hra si pamatuje jen výsledný postoj.
  Animace z Meshy střílí bokem: luk míří do strany od směru postavy. Ten úhel (`bowYaw`) se odhadne z ramen
  a při každém puštění tětivy změří na levé paži; natočit postavu ke kurzoru jde jen přes `aimBowAt`, ne `faceTo`.
  Toulec při sáhnutí skryje poslední viditelný šíp. Zásoba se mění až při vypuštění.
  `blow.reach` určuje délku čáry míření i vodorovný dolet od místa vypuštění. Na hranici šíp klesne k zemi.
  Bez cíle míří šíp do země pod kurzorem (ne do výšky hrudníku), aby čára míření končila u kurzoru.
  Po zásahu si tvor pamatuje místo výstřelu a použije stejnou dobu pronásledování jako při zapojení do smečky.
  Šíp vyletí v `STRIKE_IMPACT_SHARE.bowShot` (animace končí v plném natažení, puštění v ní není). První střet s tvorem
  zastaví šíp. Kvalitu zásahu řeší `strikeCreature` s hodnotami z okamžiku výstřelu. Část šípů zůstane v tvorovi (`keep`,
  `creatureSystem.lodge` → kořist mrtvoly). Zapíchnuté šípy se neukládají. Dráha šípu začíná v těle ve výšce pěsti:
  natažená paže sahá až do tvora těsně u postavy a šíp z pěsti ho míjel. Modely luku a šípu z Meshy se nenatáčí ručně,
  úchop, konce ramen a hrot se změří z bodů modelu (`utils/modelPoints.js`); tětivu kreslí kód.
- Počet rukou určuje `weapon.hands` (výchozí jedna), druh poškození `damageType`, výběr pohybů
  patří útoku. Krumpáče používají `swings` i pro těžbu. `grip.support` a `slideTo` jsou
  polohy druhé ruky podél násady před změnou měřítka. `sheath.onBack` vede tasení oběma rukama
  za hlavou. Krumpáč visí hlavicí dolů a pochodeň se vrátí až po uvolnění obou rukou.
  Druhá ruka v panelu zobrazuje přiřazení z `heldItemSystem`. Při tasení zůstává přiřazení
  uložené, zámek odvozuje `offHandBlocked` a zhasnutá pochodeň nespotřebovává životnost.
  Štít je výbava v políčku `offhand` (`equipmentSystem`). Obouruční zbraň (i luk) ho při nasazení
  sundá do batohu (`freeHandForTwoHanded`) a dokud je nasazená, štít nasadit nejde. Pochodeň z lišty má
  přednost: s ní štít visí na zádech (`shieldOnBack`) a jeho bonus se nepočítá. Bonusy výbavy proto vždy
  brát z `activeGear`, ne ze všech slotů; přepočítávají se v `refreshHands`.
  Starší úroveň kopí se při načtení sloučí s jednoručními zbraněmi na vyšší z obou stupňů.

- Amulet (`playerAmulet.js`, políčko `amulet`): provázek se při nasazení změří podle povrchu těla a vpředu i oblečení
  (`bodySurface`), proto se po výměně kabátu staví znovu. Visí na kosti pod krkem, ne na `quiverChest`, ta je v modelu
  postavy až dole na páteři. Nový amulet = záznam s `wear.neck`, kód se nemění.

## Dovednosti

Katalog `catalogs/skills.js`, stav `player/skillSystem.js`, napojení `scenes/sceneSkills.js`, záložka knihy postavy `ui/skillsPages.js` (K).

- Stupeň dovednosti udává, co dává **celkem**, ne přírůstek. Zbraňové přidávají útok a % rány jen zbraním
  své dovednosti (`playerAttackSystem.skillOf`), tělesné sčítá `bodyEffects` do zdraví, energie, nosnosti a úskoku.
- Body učení jsou oddělené od bodů vlastností. Učí se jen v rozhovoru: uzel s `teach: true` nabídne,
  co postava učí podle `teachers` u dovednosti (`upTo` = nejvyšší stupeň, který naučí). Platí se zlaťáky (`MONEY_ITEM`).
- Ukládá se před staty postavy (pořadí 7), jinak by načtení oříznulo zdraví na maximum bez Houževnatosti.
- Názvy a ceny stupňů ber přes `skillStageName` a `skillCosts`: Páčení zámků má vlastní (Mistr, 100 zlaťáků za Učně).

### Páčení zámků

Zámky a věty postavy `catalogs/locks.js`, pravidla `player/lockpickSystem.js`, napojení `scenes/sceneLockpick.js`, okno `ui/lockpickPanel.js`.

- `keyLock` u druhu truhly (kapitánova truhlička) je pevný zámek na klíč: páčit nejde a klíč se otevřením spotřebuje.
- Zámek má kus v mapě (`lock`, nastavuje editor v okénku obsahu), jen u druhu s `lockable`. Odemčení se zvlášť neukládá:
  povolený zámek truhlu rovnou otevře a otevřená truhla (`opened`) už zamčená není. Truhla otevřená ve starším savu proto zůstane otevřená.
- Zamykej jen truhly bez klíčů a příběhových věcí, jinak hráč bez dovednosti uvázne. Dveře a mříže s klíčem páčit nejdou schválně.
- Hra při páčení běží. Končí pohybem, zásahem, Esc i tím, že postava přestane klečet (`pickupTimer`).
- Ohnutí paklíče přežije odchod od zámku a ukládá se, jinak by šlo před poslední chybou odejít a začít s rovným.
- Paklíče mají mizet: ohýbá je každý nepovedený pokus, i hned puštěný. Kdyby bylo rychlé puštění zadarmo, našlo by se správné místo
  bez rizika. Obtížnost laď hlavně přes `range` a `tolerance`; počítej zhruba jeden paklíč na zámek.
- Obrázky zámků připravuje `tools/prepareLockpick.cjs`. Zavřený i otevřený zámek musí mít střed klíčové dírky na stejném místě,
  jinak otočný mosazný střed a paklíč v okně nesedí. Nový druh zámku = záznam v `LOCKS` a obrázky `klíč.webp` a `klíč_open.webp`.
- Oblouk zámku prochází okem jen díky pořadí obrázků: `ring.webp` je levá půlka oka z `chest.webp` nakreslená před zámkem.
  Když se posune truhla nebo zámek v okně, posuň i ji.

## Obchod

Katalog `catalogs/merchants.js`, zásoby `world/tradeSystem.js`, napojení `scenes/sceneTrade.js`, okno `ui/tradeWindow.js`.

- **Nový obchodník = záznam v `MERCHANTS` pod klíčem jeho rozhovoru** a odpověď s `trade: true` v tom rozhovoru.
  Nic dalšího se nepíše. Jméno v okně je jméno z rozhovoru (`speaker`, před představením `stranger`).
- Cena předmětu je jen v `ITEM_PRICES` (katalog předmětů); obchodník za ni prodává a vykupuje za `buyShare`,
  věci z `wants` za `wantShare`. Předmět bez ceny, peníze a úkolové věci se nevykupují vůbec.
- Obchod je pokračování rozhovoru: drží se v `this.talk.trade`, takže odchod od postavy, Esc i usnutí ho zavřou
  stejně jako rozhovor.
- Obchodník má omezenou pokladnu (`gold` v katalogu): nákupem u něj roste, prodejem mu klesá a nad ni nevykoupí.
- Zásoby i pokladna se doplní na stav z katalogu, když čas dne přejde přes `dawnTime` (i přeskočením času). Co hráč
  obchodníkovi prodal, může si do rána koupit zpátky, ráno to zmizí. Ukládá se jen stav zásob a pokladny.
- Batoh hlídá políčka (`hasRoomFor`): plný batoh nákup nové věci nepustí. Váhu jen ukáže jako varování;
  ani sběr ji nehlídá, přetížení řeší až efekty (`load` v `catalogs/effects.js`). Nad 150 % se postava nehne, ale zahodit věci,
  jíst, bránit se a otevřít věc na dosah musí jít vždy, jinak by hráč uvízl.

## Kořist v kontejnerech

- Druh kontejneru má buď pevný obsah (`loot: { předmět: počet }`), nebo náhodnou tabulku (`loot: { table }`
  v `catalogs/lootTables.js`). Tabulka drží seznam možných věcí s počty a kvality (obyčejná, střežená, poklad).
- Vzácnost je vlastnost předmětu (`rarity` v katalogu předmětů, bez ní běžná), ne tabulky: nový předmět
  v tabulce se tak sám zařadí. Kvalita určuje počet losů, šance na vzácnosti a zlaťáky navrch (truhla nikdy
  není prázdná). Jeden předmět padne v truhle nejvýš jednou.
- Kvalitu kusu nastavuje editor (`grade` u kusu v mapě), výchozí se do mapy nezapisuje. Ručně nastavený
  obsah (`loot` u kusu) má přednost a kvalita se pak nepoužije.
- Losuje se až při prvním otevření a výsledek se uloží jako zbytek obsahu, takže načtení hry ho nepřelosuje.
- Zahozené věci leží v uzlíku (`world/bundleSystem.js`, `scenes/sceneDrop.js`) a berou se stejným oknem jako z truhly.
  Zahození blízko jiného uzlíku přidá věc do něj, prázdný zmizí; uzlíky nemizí časem. Uzlík nese i opotřebení
  (`durability.part` při zahození, `mend` při sebrání), jinak by zahození a sebrání opravilo načatý nebo rozbitý kus.
  Od druhu je načatý nejvýš jeden kus, takže při sebrání druhého načatého zůstane ten opotřebenější.
- **Skrýš** (`scenes/sceneStash.js`, `ui/stashWindow.js`, nábytek s `use: { kind: 'stash' }`): je to druhý `InventorySystem` a druhý
  `DurabilitySystem`, opotřebení se předává stejně jako u uzlíku. Obsah je jeden společný pro všechny takové truhly, takže další truhla
  na mapě ukáže tytéž věci. Úkoly, výroba ani nosnost skrýš nevidí. Tabák a věci po kapitánovi (`STASH_FINDS`)
  se do ní doplní při otevření, dokud je hráč nemá nebo nepřečetl. Věc, kterou hráč odevzdal, drží stranou `spentFlag` předmětu. Předmět s `reading` jde místo batohu do zápisků.
- **Spánek** (`scenes/sceneSleep.js`, `ui/sleepWindow.js`, `ui/sleepScreen.js`, společný výpočet oblohy `utils/skyClock.js`, čísla v `PLAYER_BASE.sleep`): běžná simulace stojí (`setHalted`) a `passSleepTime`
  posouvá čas po malých krocích, aby počasí, ohně a obchodníci nepřeskočili změnu. Nový systém, který stárne s herním časem, se musí
  přidat i tam. Tvorové se během spánku nehýbou, jen se léčí a vracejí; proto nemůžou spícího napadnout. Spánku brání jen tvor,
  který útočí nebo pronásleduje. Při výběru hodin hra stojí (`holdGame`, pauza bez pauzového okna). Místo ke spaní
  hlásí stavba (`deck.hammocks`), ne `hutSpots`, jinak by si do sítě lehl i pirát. Postel z nábytku (`bedding`) je volná, když u ní nikdo nebydlí.
- **Čí je postel** (`bedOwners` v `creatureSystem.js`): majitel se nikam nezapisuje. Každá spící postava dostane nejbližší postel ve svém dosahu (`camp.reach`),
  takže nová postava si postel vedle sebe sama zabere a po jejím odebrání se uvolní. Pozor při přidávání postav k volným postelím. Věty hráče o cizí posteli jsou
  v `BED_REMARKS` (`remarks.js`) podle klíče rozhovoru; postava bez vlastních vět použije obecné. Slamník, na kterém se spát nedá, má `bedding.spoiled`.
  K posteli hledá hráč krátkou cestu (`wayToBed`); místo ke stání vedle postele (u slamníku na jeho konci) proto musí být volné, jinak se v ní vyspat nedá.
- **Výhled při spánku** (`public/assets/ui/sleep/`, převod `tools/prepareSleepScene.cjs`): tři obrazy téhož místa se prolínají, krajina je přes masku
  ještě jednou nahoře, aby za ni měsíc a slunce zapadly. Nový obraz musí mít stejnou kompozici. Měsíc, slunce i hvězdy obíhají jeden střed pod obzorem (`SKY` v `sleepScreen.js`);
  dráha začíná vlevo nad mořem, kde je namalovaný odlesk.
- **Bonus za spánek** (`nap`, `well_rested` v `effects.js`): sdílí mechanismus jídla (`meal: 'sleep'`). Slabší nepřepíše silnější, který ještě běží.
- **Únava** (`tired`, `worn_out` v `effects.js`): `survivalSystem.js` počítá hodiny vzhůru (`awake`) v herním čase, takže se hranice posunou s délkou dne.
  Počítání končí na hranici vyčerpání, aby osm hodin spánku (`clearsAwakeHours`) vždy stačilo. Starší uložené hry začínají odpočaté, verze se proto nezvedla.
- **Ulehnutí** (`playerBed.js`, čísla `PLAYER_BED`): pirátovy pohyby se při načtení přepočítají tak, aby kořen postavy stál celou dobu vedle sítě
  a hýbala se jen pánev. Do výšky matrace (`top`) ji zvedá až `raiseToBed` za běhu. Postel nižší než `LOW_BED_TOP` je slamník a má vlastní pohyby (`floorDown`, `floorUp`),
  protože při sedání na okraj by nohy propadly zemí. Čísla pohybů jsou v `PLAYER_BED_MOTIONS`.

## Stavby

První stavba je opuštěný pirátský srub (−20…−18, 11…14). Stavba se **skládá z dílů v kódu**,
ne z jednoho modelu: model z Meshy je jen na pohled zvenku (vnitřek bez tloušťky), z dílů jde
chůze dovnitř, dveře i pohled dovnitř. Stěny z jednotlivých klád v kódu, protože samostatné
modely na sebe nenavazují. Opuštěná stavba — nic podle pravítka, žádné rámy oken ani okenice.

- **Data:** `catalogs/buildings.js` (rozměr, podlaha, obrys a otvory stěn, patro, schody,
  střecha, zabudovaný nábytek). Strany a otvory platí pro neotočenou stavbu, otočí se celek.
  V mapě `buildings` (`key`, `cx`, `cz` = roh, `rotation`). Staví `world/buildingSystem.js`
  a části `building*.js`.
- **Chůze:** podlahy jsou obdélníky s výškou (`walkHeightAt`), vystoupit jde do 0,7 m.
  Zdi jsou úsečky s výškovým pásmem (`plan.blocks`, `wallGapAt`), takže v patře nezastaví
  stěny přízemí. Zavřené dveře jsou zeď, hledání cesty o nich ví samo.
- **Tvorové ve stavbě:** uzel cesty má i vrstvu a výšku, u stavby se hrana počítá chůzí po čáře
  (schod po schodu). Stěny neleží na hranách buněk (`shift`), proto se začátek a cíl cesty
  berou jen z dosažitelných buněk. Na podlaze stavby se nehlídá blízkost útesu.
- **Vrstvy:** přízemí, patro, střecha; uvnitř se plynule schová, co je nad postavou, a horní
  půlky stěn mezi kamerou a postavou. Prkna mizí až po kládách (`fadeLate`), jinak prosvítají trámy.
- **Zvuk uvnitř:** venkovní zvuky jdou přes společnou propust, v úkrytu se ztlumí.
- Na stěnách útesu, které míří do stavby, není skalní obklad (lezl by dovnitř). Na střechu se
  tráva nedává: dohled zahaluje oparem vše výrazně výš než postava.
- **Nábytek a drobnosti jsou dekorace v mapě** (`catalogs/furniture.js`, `utils/furnitureFactory.js`),
  kladou se volně i na podlahy (`deck`). Věc pod podlahou nebo nad hlavou nevadí (`missesBody`).
- **Pracovní místa** (`world/stationSystem.js`): dekorace s `use` — ponk (okno výroby) a lucerna
  (zdroj světla ohně se stínem povinným). Použít jen ze stejné místnosti (`roomAt`).
  Rozsvícení se ukládá (`stations`). Výjimka: lucerny a pochodně u místa s `lamplighter`
  (`MAP_SITES`, zatím přístav) řídí lampář podle `dayness`, každá má práh podle polohy;
  hráčův klik platí jen do dalšího přechodu a neukládá se. Plameny pracovních míst sdílejí jeden
  obrázek částic, proto `dispose(false)`, jinak jedna přestavěná lucerna zhasne všechny plameny.
- **Výroba** (`scenes/sceneCrafting.js`, `ui/craftingWindow.js`): recept (`RECIPES`) má `cost`
  (spotřebuje se), `tools` (nespotřebují se; stačí je vlastnit, i nasazené na sobě), `station`
  (`workbench` = ponk v dosahu, `furnace` = pec v dosahu, `forge` = kovárna v dosahu, `fire` = hořící oheň) a `amount` (kolik kusů dá). Dávka víc kusů
  běží kus po kuse a každý kus odebere suroviny až na konci, takže přerušení nic nespolkne.
  Recept se objeví, až hráč někdy měl každou z jeho surovin (dřív stačila jedna a první klacek odkryl sedm receptů).
  Recept s `taught` se neodkryje surovinami. Naučí ho postava, nebo papír s receptem: předmět `recipe_<jídlo>` vzniká sám
  z `RECIPE_NOTES` (`teaches` = co naučí) a po přečtení zmizí. Nové jídlo k Bručounovi = předmět, recept, řádek v `RECIPE_NOTES`
  a položka v `merchants.js`; `after` u zboží znamená, že se objeví až po úkolu. Papír, který hráč má nebo už umí,
  obchod neukáže (`merchantOffers`), aby se nedal koupit podruhé. `returns` u receptu vrátí obal (prázdnou láhev z polévky).
  Lektvary s účinkem na čas mají v `EFFECTS` vlastní skupinu `meal: 'potion'`, aby nepřepsaly jídlo ani pití.
  `look` u efektu říká, co je z lektvaru vidět na postavě (`scenePotions.js`, `effects/potionEffects.js`). Jiskry zuřivosti
  jsou protáhlé schválně, kulaté červené tečky vypadaly jako krvácení.
  Rychlost postavy nezvyšuj nad 1,2×: animace běhu sedí na 5,4 m/s (proto se v `playStride` nezrychluje, chůze ano)
  a výš už stojná noha klouže.
  Recepty, které se odemykají spolu, patří do sady (`RECIPE_SETS`): jedno oznámení, jeden řádek v okně, jeden kus v počtu
  na ikoně Výroby. Vaření se do počtu na ikoně nepočítá,
  protože v okně Výroby není vidět. `replaces` u předmětu =
  zastoupí v `tools` jiný nástroj. `harvest.power` = kolik úderů vydá jeden. Pec topí dřevem z receptu; pec i výheň hoří jen při práci.
  Kovárna je jeden kus: `lamp.at` říká, kde v něm hoří výheň, `use.at`, ke které jeho části si postava stoupne (kovadlina).
  Postava při tom pracuje (`player/playerCraft.js`): u ponku a ohně nejdřív dojde na dosah rukou
  (`near`), práce je smyčka vystřižená z animace Meshy (`craftWork`, `benchWork`, `cookWork` v
  `PLAYER_ANIM_RANGES`, místa smyčky hledána podle nejpodobnější pózy). Rozejití výrobu přeruší.
  Okno jsou dva panely vedle pruhu životů v obalu přes celou plochu; `#hud-layer > *` dává všem
  oknům chytání myši, obal ho proto musí vracet na `none`, jinak zablokuje klikání do hry.
  Lucerna je model z Meshy (sklo je s rámem jeden kus, nesvítí); výšku plamínku a světla dává `lamp`
  v katalogu, protože ji z modelu nejde vyčíst. Nábytek s `model` staví `tools/prepareItems.mjs`.
  Dvě shodné dekorace mají stejné id a druhá první rozbije; editor kopie maže při Aplikovat
  u volného pokládání a při uložení (`dropDecorationTwins`). Odkud se vzaly, se nezjistilo.
- **Tajná chodba** před vchodem do patra −3. Posuvnou knihovnu ovládá samostatná červená kniha
  `Volavka` v `captain/library.glb`. Její posun patří do modelu knihy, posun celé knihovny do dveří.
  Z jeskyně se stále ovládá práh. Modely stolu, ponku a truhly určuje `furniture.models` jen na podlaze srubu.
  Původní označení dveří zůstává kvůli uloženým hrám,
  rám vchodu uvnitř stavby je zasunutý hlouběji (`SUNK_DEPTH`).
- **Zarostlé ruiny** (`world/buildingRuins.js`, `ruins` v katalogu, −67…−62, 14…23): zdi, sloupy, oblouky, dlažba, stupně, bočnice, oltáře a suť
  sdílejí stavebnici `props/ruin_walls/ruins.glb`. `buildingRuinWalls.js` spojí díly stavby do jednoho objektu
  a přebírá `sideOrientation` z modelu, jinak jsou díly vidět zevnitř. Oba díly oblouku mají počátek ve středu mezi pilíři.
  Překážky zdí používají původní horní hrany (`ruinWalls.json`). Při výměně sady zachovej profily i názvy dílů.
  Hlavní ruiny stojí na dvou terasách srovnaných v mapě (7,5 m a 6 m). Zdi stojí na terénu
  a chodí se po terénu, jen schody a podesta jsou obdélníky. Opěrná zeď mezi terasami měří výšku od horní
  terasy (`base: 'upper'`), jinak by na svahu vyšla nízko a dalo se přes ni přejít; má i nejnižší výšku
  (`min`), protože zeď, kterou postava nepřekročí, musí být i vidět.
- **Zlomený kruh** (`broken_circle`, −147…−121, 3…30): nádvoří v 10 m a horní terasa v 15 m jsou srovnané v mapě, zdi, sloupy, dlažbu a obě schodiště
  staví `buildingRuins.js`, prstenec, oltář a mísy jsou dekorace. Nahoru vedou jen dvě schodiště: buňky řad 10–17 musí zůstat v 10 m, jinak jde útes obejít.
  Svahy kolem jsou terasy s džunglí (schody po víc než 2 m, vyšší než hranice útesu). Rampy vedou jen na dvě spodní patra, výš nesmí, jinak by se dalo obejít schodiště.
  Břeh pod nimi je bez pláže schválně: kraj je 1,25 m nad nulou a moře hned vedle −3,75 m, takže vznikne skalní hrana. Mělčina by vrátila písek.
  `split` dělí velkou stavbu na díly po metrech, každý s počátkem na svém místě; dohled soudí model podle počátku, vcelku by celá stavba zešedla.
- **Krypta u Pobořené svatyně** (`gravel_crypt`, `world/buildingCrypt.js`, −20…−10, 79…87): nádvoří staví `buildingRuins.js`, hrobku se sarkofágem
  vlastní soubor. Schody nejsou nic zvláštního: v mapě je pod sarkofágem jáma (−15, 85…86, výška 6,5 m) a na jejím konci obyčejný vchod
  do jeskyně (−15, 87, patro −2). Hráč jámou sejde po stupních stavby a patro se přepne samo. Jáma musí zůstat celá pod kryptou
  a buňky kolem vchodu ve své výšce, jinak se průchod zavře. Délku sarkofágu určují
  schody: postava musí pod jeho zadní stěnou projít hlavou. Víko je posuvné dveře s `once` (otevřou se navždy, ukládá se s dveřmi)
  a `tip` (na konci se opře o zem). `keepClear` drží trávu z hran jámy mimo kryptu.
  Rampa v podzemí smí klesat nejvýš o 1 m na buňku, větší rozdíl dostane skalní stěnu (`LEDGE_MIN`).
  Hrobka (−17…−10, 76…85) nesmí sousedit s Měsíční slují (−23…−19, 83…88). Chodba na západ (−19…−18, 80…81) je zavalená
  a čeká na pokračování. V `props/crypt/krypta.glb` je počátek na čele portálu. Díl `viko` musí zůstat samostatný kvůli otevírání.
  Vybavení hrobky z `props/crypt/` je v katalogu nábytku. Sloupy musí zůstat nižší než řez stropu (3 m).
- **Tajný průchod do Zarostlých ruin** (`jungle_passage`, `world/buildingSecretPassage.js`, −68, 18): oblouk s kamennou deskou před vchodem do jeskyně (−69, 18, patro −2).
  Deska jsou posuvné dveře s `sinks` (zajede do země, překážka zmizí hned při otevření), `once` a závorou bez modelu (`bar` bez `node`): zvenku drží,
  zevnitř ji první kliknutí rovnou otevře a průchod zůstane volný. `secret` dovoluje ovládání z jeskyně a drží u zavřených dveří pohled uvnitř.
- **Zapomenutá síň a Schody pod ruinami** (−59…−48, −13…−7, patro −2, potom schody k −66, 7): jen dekorace, voda v jeskyních zatím neexistuje.
  Kusy `furniture_ruin_…` staví `utils/ruinPieces.js` ze stejného modelu jako Zarostlé ruiny; díly slévá společný `utils/ruinKit.js`. Všechny jsou nižší než řez stropu (3 m).
  Oblouk jsou dvě dekorace (`arch_long` a `arch_short`, 2,12 m od sebe), aby měl každý pilíř vlastní překážku a dalo se projít.
  Schody jsou jen na pohled, chodí se po svahu. Dekorace v jeskyni potřebuje `liftY` podle své buňky, jinak visí ve výšce nula. Podlaha pod dlažbou je srovnaná na −10,25 m.
- **Kvakouní zahrada** (houbový háj, −43…−34, 0…8, patro −2) a **Modré srdce** (krystalová dutina, −43…−34, −22…−16): slepé odbočky za mostem, háj teplý a živý, dutina studená a tichá.
  Velké houby a krystaly patří ke stěnám vlevo a vpravo nahoře, stěny blíž ke kameře se řežou a zakryly by je.
  Krystal s `wall: [dx, dz]` a `lift` roste ze stěny. Skálu přibarví jen prvních 20 krystalů na mapě (`LIGHTS` v `deepCave.js`), teď jich je 19.
  `mushroom_giant` má `ownLook` (vlastní materiál), jinak by sdílela žlutou záři s malou svítivou houbou.
- **Kruh totemů** (`goblin_totems` v katalogu, plošina −38…−34, 154…158): kameny a oltář staví `buildingRuins.js`, totemy
  společná část `buildingTotems.js` (`totems` u stavby, i u šamanovy chýše). Prázdné lůžko na oltáři (`socket`) zatím
  čeká na pozdější příběh, kapitánův kámen sem nepatří; totemy se natáčejí přes pomocný uzel, vlastní otočení modelu se nesmí přepsat.
- **Goblinská chýše** (`world/buildingHut.js`, `hut` v katalogu, kempy −43…−37, −10…−3 a pod majákem 24…32, 14…24): duté modely z Meshy
  (`hut.model`, vchod k +Z). **Past:** `instantiateModel` zvětší každý model `MODEL_SCALE` = 2× (jednotka modelu je políčko),
  takže `model.width` 2,4 je ve hře 4,8 m; všechno, co se měří na souboru modelu, se musí násobit `MODEL_SCALE`. `tools/bl_hut.py`
  smaže vodorovnou podlahu modelu (zapuštění nestačí, na svahu vyčnívá) a rozřízne model ve výšce `cut`:
  spodek je ve vrstvě přízemí, vršek ve vrstvě střechy, takže uvnitř zůstanou nízké stěny. Stěna
  není kružnice odhadem: `prepareHut` změří v každém směru (48 výsečí), kde listí začíná zevnitř (spodek, nad 10 cm kvůli
  zbytkům podlahy) a kde nejdál sahá zvenku (celý model do výšky postavy), a zapíše to do `hutWalls.json`. Úsečka stojí
  uprostřed listí a je tak tlustá, že tělo zastaví zvenku na vnějším a zevnitř na vnitřním okraji (`INSIDE_GIVE` záporné drží
  postavu kus od listí, aby uvnitř hlava nečouhala ze snížených stěn). Úsečky jsou do L s rohem vždy ven (roh dovnitř dělal neviditelné zdi);
  Vchod je rovný průchod šířky `doorWidth` (metry ve hře) před +Z: otvor v listí z Meshy je užší než tělo a měření ho u dvou modelů ani nenajde. **F7** ve hře ukáže kolize staveb (`core/collisionView.js`): stěny červeně, obrys „uvnitř“ žlutě,
  dosah těla modře (postava se zastaví, když se modrý kruh dotkne červené).
  Obrys „uvnitř“ jde po vnitřním okraji listí a před vchodem má výstupek o `porch` za vnější okraj, aby vršek zmizel a postava se přikrčila ještě před vchodem.
  Chýše jdou v editoru přenést štětcem Přesun (`editorBuildingMove.js`); posun mimo buňky ukládá `offsetX/offsetZ`,
  který zná jen `buildingSpot` — obsazené buňky (`buildingCells`) a značky na mapě berou dál jen `cx/cz`.
  Od paty útesu musí stát aspoň políčko, jinak se střecha protne s kameny útesu (vystupují až 35 cm). Podlahu nemá, chodí se po terénu; kulatou stěnu
  drží schody z úseček podél kružnice (bloky umí jen směr X nebo Z). Výška vchodu se měří od nejvyššího
  bodu země pod chýší, takže na svahu je vchod z dolní strany vyšší. Otočení v mapě smí být necelé
  (vchod míří k ohni).
- **Strážní strom** (`world/buildingTreeHouse.js`, `treeHouse` v katalogu, u vstupu do osady v bažině): jediný model
  `swamp_watch_tree.glb` z Blenderu (horní kus `swamp_giant_01_top` na 17 m, koruna pootočená o 75°, aby nad nástupištěm
  nebyly větve, pata rozšířená, kořeny ze spodku `swamp_giant_01_base`). Model je v metrech ve hře, proto `scaling` 1
  místo `MODEL_SCALE`. Otvor vchodu je vyříznutý v modelu: `hollow.door` a `hollow.spring` v katalogu musí sedět s modelem,
  při změně se musí model udělat znovu. V modelu je i vnitřek dutiny (nepravidelná stěna s klenbou a ostění vchodu
  s texturou kmene), rozdělený na spodek do 0,6 m (přízemí) a zbytek (patro), aby zevnitř zůstal jen nízký okraj.
  Kořeny uvnitř kmene jsou z modelu vyřezané, jinak by po skrytí kmene prosvítaly jejich řezy. Podlaha a stupně jsou
  kulatiny jako jinde v osadě. `bark` je změřený největší poloměr kmene v dané výšce; řídí se jím vnitřní okraj
  točitých schodů i zarážky kmene. Schody jsou točité, chodí se po malých čtvercích (obdélníky neumí
  natočení) a vnější lano drží krátké úsečky; průchod musí zůstat širší než tělo (0,38 m na stranu). Kmen je vrstva
  patra a koruna střecha: obojí zmizí v dutině a i tehdy, když strom stojí mezi kamerou a postavou.
- **Lodní vrak** (`world/buildingHull.js`, `hull` v katalogu): trup se počítá z průřezu, který se mění
  po délce lodi (prkna, žebra i paluba z jednoho tvaru). Hlavní kus leží kýlem na zemi v místě,
  kde se příď začíná zvedat (`sink`), a k moři se sklání pevným `pitch`; nad srázem do moře
  může viset, protože ten konec je pod hladinou. Chodí se po podlaze podpalubí a po dělové palubě
  nad jeho zadní polovinou (schůdky mezi nimi jsou také obdélníky); obojí je poskládané z malých
  obdélníků, protože je nakloněné. Dělová paluba patří k vrstvě přízemí, ne k patru: patro se
  zevnitř skrývá, takže by z podpalubí zmizela i se schůdky. Její obdélníky mají `storey: 'upper'`
  jen kvůli dekoracím (`deck: 'lower'` zůstanou dole, `'upper'` jdou nahoru); vrstvu „patro“ skrývá
  `partsToHide` jen u staveb se skutečným patrem (`upperTop`), jinak by zmizela truhla na dělové palubě.
  Prostor pod dělovou palubou uzavírá přepážka až k palubě se dveřmi nad schůdky. Zarážky napříč
  lodí (`hullCrossBlock`) se počítají ve výšce, kde se chodí (`level`): loď je nakloněná na bok,
  takže stěna u stropu leží jinde než u podlahy a zarážka spočítaná nahoře zasahovala do dveří.
  Dveře musí být širší než tělo postavy (poloměr + okraj ≈ 0,38 m na stranu). Hlavní kus má
  zarážky i na obou koncích (špička přídě, zlom), jinak se dalo vejít dovnitř. Obdélníky podlahy
  nesou sklon (`plane`), takže dekorace na palubě stojí přesně na podlaze a nakloní se s ní. Stěny trupu jsou schody z úseček podél boku, které
  v díře v boku chybí. Zvenku drží vnější řada; uvnitř hlavního kusu jsou navíc řady u podlahy podpalubí
  a dělové paluby (podle šířky trupu těsně nad podlahou), protože se trup u dna zaobluje dovnitř
  a postava zastavená vnější řadou měla nohy v prknech. Horní část boků (nad `insideCut`) jsou samostatné části, takže zevnitř zmizí ten bok,
  který stojí mezi kamerou a postavou; spodek zůstane, aby byla vidět díra, kudy se vchází.
  Loď je ze dvou kusů se stejným tvarem průřezu, každý má vlastní usazení (náklon, otočení,
  posun): hlavní kus a odlomenou záď. Jen hlavní kus má podlahu k chůzi a obrys pro „uvnitř“;
  záď má jen stěny. Paluba, dělová paluba a stěžně jsou v `buildingHullDeck.js`, okna, střílny
  a trosky na pláži v `buildingHullTrim.js`, rozbitý nábytek kajuty v `buildingHullCabin.js`.
  Prkna boků jdou až ke špičce přídě (`STEM_MARKS` zhušťují body tam, kde se příď rychle zužuje). Vrak je v mapě natočený šikmo (`rotation` 1,468). Půdorys v buňkách
  bere otočení zaokrouhlené, proto roh `cx`/`cz` odpovídá otočení 1.
  Každá část vraku (prkna boku, žebra, paluba…) losuje z vlastní řady čísel (`part()` v `buildHull`),
  takže přidaná věc nepřehází zbytek lodi. Díra v boku je bez náhody: zubatost řad prken je pevná
  (`hullJag`) a žebra z ní počítají, kde skončit. Opotřebení (promáčknutí, porost, třísky)
  je v `buildingHullWear.js`. Závěje kolem lodi jsou zvednutý terén v mapě. Písek kreslený jako
  plocha u trupu se neosvědčil: postava chodí po terénu, ne po něm, takže v něm mizely nohy
  a jeho okraje trčely jako placky.
  Vnější plot trupu se řídí šířkou trupu jen do výšky pasu (`WAIST_HEIGHT`), protože bok se nahoře
  rozšiřuje a skrývá se, když je postava „uvnitř“. Příčné zarážky uvnitř (`hullCrossBlock`) se ořezávají
  na vnitřek trupu ve výšce chůze, jinak trčely ven na písek.
- **Vlny o vrak:** voda se staví dřív než stavby. Stavba proto po postavení předá vodě půdorys
  trupu na hladině (`waterRocks` → `setRocks`) a voda ho bere jako skálu: vlny se k němu stáčejí,
  tříští se o něj s pěnou a z okrajů v hluboké vodě stříká rozstřik. Body se drží i při přestavbě
  vody. Skála nesmí zmizet jako „malý ostrůvek“ (mapa hloubek má u velké mapy skoro metrová
  políčka), proto se do pevniny přidává až po jejich úklidu. Vnitřek kusu, po kterém se chodí, je
  navíc „suchý“ (modrá složka mapy hloubek 0), jinak by vlny prosvítaly podlahou podpalubí.
  Suchá je i kajuta pod zadní nástavbou: je pod hladinou a nábytek by propadlinou nebyl vidět.
- **Prkenný přístřešek** (`world/buildingLeanTo.js`, model z Meshy, společný popis `PLANK_SHELTER` v katalogu): `lean_to` je rybářský
  kemp pirátů (−38, 49), `captain_shelter` tábor na ostrůvku (1, 146), kde zůstal námořník z Volavky (vzkaz `islet_note`, bez úkolu). Podlaha leží na nejvyšším
  místě pod stavbou, otevřená strana proto patří do svahu. Odstín prken (`tint`) je společný pro všechny kusy, protože sdílejí
  materiál modelu; lišit se smí jen listí na střeše. Kostra a truhla se samy posouvají dozadu (`backToEdge`), u stěny s tím počítej.
- **Pila u stěžně** (`sawmill_shelter`, −103, 123, na mýtině araukáriového lesa nad přístavem): dřevařské kusy jsou nábytek druhu
  `timber` (`utils/sawmillPieces.js`), tvar vybírá `form`. Textura prken má kresbu svisle, dlouhé kusy ji proto otáčejí samy. **Past:** kolize
  hledá překážky jen dvě políčka daleko, takže devítimetrový `furniture_mast` musí mít střed ve středu políčka, jinak se jeho koncem projde.
- **Rozbořený maják** (`world/buildingTower.js`, trosky `buildingTowerWreck.js`, `LIGHTHOUSE_TOWER` v katalogu, útes 26–30, 36–40): zdi jsou
  jednotlivé kameny (`utils/masonry.js`). Úhly jsou ve stupních, 0 = východ, 90 = sever. Výšku ulámaného okraje dává `rim`; vysoká zeď musí
  zůstat na západě, jinak zakryje patro kameře. Patro je pod širým nebem, proto se nehlásí jako „uvnitř“ (jinak by tam nepršelo).
  Dveře drží závora (`door.bar` v katalogu): poprvé jdou otevřít jen zevnitř, pak už fungují jako obyčejné. Odsunutá závora se ukládá s dveřmi (`unbarred`).
  Louč u schodů má v mapě `lit` a `keepLit`: hoří od začátku a hráč ji nezhasne.
  Okraj patra drží neviditelná zarážka. Díra na schody (`opening`) začíná tam, kde by hlava narazila do trámů.
  Trosky padají na sever; `wreck.clear` drží volnou cestu ke vchodu do jeskyně (28, 42), od severu i od západu. Útes pod věží musí být rovný (10 m).
  Jeskyně pod ním je celá jedno patro (−1): horní část leží o 5 m výš a vede do ní svah (řady 34–35). Hrana mezi částmi dostává
  skalní stěnu sama (`LEDGE_MIN` v `terrainCaves.js`). Buňky 25–27, 36 nezastavuj, je to jediný průchod ze svahu nahoru.
  Poklop leží uprostřed věže, proto horní část jeskyně sahá až k buňce 28, 38: žebřík potřebuje podlahu pod patou i pod horním koncem.
  **Past:** pořadí náhodných čísel ve stavbě věže se nesmí změnit, jinak se přeskládají všechny kameny.
  Okolí (zapuštěné schody od jihu, trosky v trávě) jsou obyčejné dekorace v mapě, kusy staví `utils/lighthousePieces.js`. Stupně jsou natočené po spádu, proto má mít terén po stranách schodů (27 a 29, 30–33) skoro stejnou výšku;
  buňky pod schody se smí od sebe lišit nejvýš o 1,99 m, jinak z nich vznikne útes. Po změně výšky buňky dej stejný `liftY` i dekoracím v ní.
  Terén u 26–27, 33–34 nesnižuj, prokoukl by strop jeskyně.
  `rotation` dekorací v mapě jsou čtvrtotáčky, ne radiány. Ošlehané keře ohýbá recept (`sweep` v `bushes.js`)
  ke kladnému x, proto je nech skoro bez otočení.
- **Žebřík a poklop** (`world/ladderSystem.js`, `scenes/sceneLadder.js`, `player/playerClimb.js`): poklop je v katalogu u věže (`hatch`) a chová
  se jako dveře druhu `hatch`, takže se otevření ukládá s dveřmi. Shora zavřený poklop otevřít nejde. Žebřík se spočítá sám z polohy poklopu
  a podlahy jeskyně; příčky sedí na krok animace, proto se po výměně animace musí přeměřit `PLAYER_CLIMB` (`modelCatalog.js`, míry modelu).
  Animace přelezení se levou rukou drží tyče nad podlahou, která tu není. Ruku proto vede `braceClimb`: opře ji o západní rám poklopu, než se postava zvedne.
  Víko se kvůli tomu musí otevírat k jihu, na západě by leželo pod rukou.
  Dolů hrají tytéž animace pozpátku: skupina má prohozený začátek a konec a **kladnou** rychlost (záporná by je Babylon prohodil zpátky), tempo a použitý úsek určuje `PLAYER_CLIMB_DOWN`.
  Sportovní konec přelezení se dolů vynechává: postava se u okraje otočí, couvne (`climbStepBack`) a pomalu si nahmatá příčku (`climbLower`). **Past:** rychlost
  pozpátku hrané skupiny neměň za běhu, animace přeskočí; jiné tempo potřebuje vlastní úsek. Kopie skupin musí mít vlastní animace (`clone(…, null, true)`),
  jinak si s původní přepisují rychlost prolínání a postava od druhého lezení zamrzne v póze.
  Lezoucí postava a žebřík nablízku mají výjimku z rentgenu (`revealThrough`), jinak by je uřízl strop. Uložení během lezení vrátí hráče na začátek.
  Směr jde na příčkách kdykoli otočit (`steerClimb`), přehoupnutí přes okraj poklopu se vždy dokončí. Příčky jsou proto jediná skupina `climbLoop`,
  která jen mění znaménko rychlosti; `goToFrame` v pozpátku hrané kopii skočí na zrcadlový snímek.
- **Zřícená hláska** (`swamp_lookout`, −93, 144, kopec nad bažinou): podesta je terén zvednutý v mapě o 2 m, zdi (`base: 'upper'`) zakrývají
  její útes. Schody přes tvrdou hranu útesu potřebují zvednutý práh (`sill`): s podestou v úrovni země by hráče zastavila ochrana hran.
- **Dřevěné lávky a molo** (`world/buildingBoardwalk.js`, `boardwalk` v katalogu, pirátský přístav −107…−75, 73…87):
  plošiny, schody a pacholata jsou v **mapě** u záznamu stavby (`decks`, `stairs`, `bollards`), katalog drží jen vzhled,
  aby je šlo kreslit štětcem v editoru (`editorWalks.js`, `mapWalks.js`). Souřadnice jsou metry od středu buňky `cx/cz`,
  výška `y` je absolutní (kořen stavby leží v nule a neotáčí se). Zábradlí jen nad hloubkou `railDrop` a dotažené
  k místu dosednutí, pod okraj neviditelná zarážka. Hloubka se měří k zemi, nebo k nižší podlaze vedle okraje;
  podlaha vedle o méně než `JOIN_HEIGHT` níž nebo až o `WALL_JOIN` výš je spoj (bez zábradlí), aby schody sedící
  na nižší lávce neprořízlo zábradlí. Spoj vidí jen plošiny **téže** stavby, proto editor lávky dvou staveb, které
  se dotknou nebo je spojí schody, slije do jedné (`mergeWalks`, posune souřadnice na nový kořen).
  Lanový most (`ropes` v mapě, jen v souboru mapy, štětec ho nezná) bere tvar z `ropeBridgeShape.js` jako most v terénu;
  výšky konců zjistí z podlahy za koncem, i z jiné stavby (lávky se proto staví až po ostatních). Chodí se po řadě úzkých
  obdélníků podle průvěsu; zarážky jsou na lanech zábradlí, spodkem nad hlavou postavy na lávce pod mostem. Konec na
  podlaze nemá kůl ani prkna přes podlahu: zábradlí plošiny má v šířce mostu mezeru (`openings`) a lana se uvážou na
  její krajní sloupky. Prkna podlah, lávek a schodů přístavu mají barvu dřeva lanového mostu (`ROPE_BRIDGE_WOOD`
  v katalogu staveb, bere si ji i tvar mostu); střechy z prken mají vlastní šedší barvu, kulatiny jako srub.
  Obsazené buňky (`buildingCells`) jsou jen buňky pod plošinami, jinak by stavba vypnula skalní obklad útesů.
- **Dům čarodějnice ve skále** (`world/buildingShack.js`, `voodoo_shack` v katalogu, u schodů lávky −120, 49): půdorys je volný mnohoúhelník
  (`outline`) a stěny jsou jednotlivé hrany (`walls`), prkenné nebo z lodního trupu. Zadní stěna chybí schválně, tvoří ji útes na mapě
  (buňky z = 51 a výš), takže výška skály a poloha domu patří k sobě. Přístavek
  se opírá o buňku −122, 50 a vedle něj padá vodopád z −123, 50; potok a jezírko pod terasou jsou obyčejná řeka a jezero v mapě. Výška podlahy se bere jen z půdorysu 2 × 2 buňky, ten musí zůstat
  na rovné skalce; okolní vyšší buňky do něj nesmí zasáhnout. Podlaha (`floor.lift`) je schválně přesně v rovině s lávkou u vchodu. Oheň je obyčejný táborák v mapě
  (`raise`). Zelenou záři kotle a svíčky dělají dekorace s `light` v katalogu stejně jako vzácné rostliny, tedy levné světlo bez stínu,
  které prosvítá i stěnou. Okna jsou schválně jen otvory bez skla; svíčky na parapetech
  jsou dekorace v mapě a musí stát nad podlahou, těsně za její hranou propadnou pod dům. Střecha má dvě části s vlastním sklonem
  (`roofs.split`) a stěny si podle ní berou výšku. Plachty z kódu vypadaly špatně, proto tu nejsou.
- **Život kolem staveb:** stavba přes `addLife` (`world/buildingLife.js`) nahlásí místa (kotel, světlušky) a scéna je předá
  `PlaceLifeSystem`. Visící amulety jsou samostatné modely, aby se mohly houpat. Svíčky blikají podle `light.flicker` v katalogu.
  Lebky, amulety, lucerny a záhony kolem domu staví `utils/voodooCharms.js`.
- **Střecha bez patra:** stavba bez `upper` dostane střechu nad přízemím (`wallRoom` z obrysu stěn). Model střechy
  ze srubu se natahuje na místnost i s přesahem `over`; `slope` mění sklon (výška modelu se dopočítá), srub vychází 1 : 1.
  Přístav má střechy z prken (`roof.planks`, `plankRoof`) místo modelu.
- **Mezipatro** (`loft`, `buildingLoft.js`, sklad): je ve vrstvě patra a nastaví `upperTop`, takže zmizí, když je postava
  dole, a věci na něm mají `deck: 'upper'`. Nahoře se skrývají horní půlky stěn přízemí (`deck.loft` v `partsToHide`),
  jinak by vysoké stěny zakryly pohled. Žebřík jsou strmé schody z úzkých obdélníků, leze se po nich chůzí.
- Zbývá (v TODO): stavění po dílech v editoru, nábytek ze srubu převést na dekorace,
  stěny vrhající stín a blokující dohled.

## Editor mapy

F2, hra běží dál. Podrobnosti v [dokumentaci editoru](src/editor/README.md).

- Se štětcem, který mění terén, se schovají předměty i tráva a přestavba předmětů se odloží
  (`setDecorShaping`, `decorStale`) až na přepnutí štětce nebo zavření editoru. Data se ukládají hned.
- Oddálený editor kreslí úsporně (`scenes/sceneEditorView.js`). Stíny slunce se přitom nevypínají, v mapě stínů
  zůstane jediný objekt: prázdný seznam by přestavěl programy všech materiálů a obraz by se zasekl.
  Animace stojí přes `animationTimeScale = 0`, ne `animationsEnabled`: nově postavený tvor by zůstal v základní póze.
- Ve WebGL první otevření editoru po načtení stránky připraví programy grafické karty pro celý ostrov (`scenes/sceneEditorWarmup.js`),
  aby se obraz při jízdě nezasekával. První dvě sekundy lze přípravu přeskočit ještě před zadáním práce.
  Potom se čeká jen na malou skupinu rozpracovaných vzhledů, nejdřív v přímém pohledu a potom v odrazu.
  Přeskočit zastaví další zadávání a ihned vrátí běžné vykreslování. Ovladač už přijaté úlohy dokončí.
- Totéž ve WebGL běží po načtení hry potichu na pozadí (`scenes/sceneIslandWarmup.js`), od hráče dál a vždy jen jeden vzhled najednou.
  Tři najednou braly za hraní až polovinu snímků a první příchod na nové místo tím nebyl plynulejší, spíš naopak.
  Na WebGPU se obojí vynechá: programy se tam chystají stranou a nová věc se jen ukáže o chvilku později.
  Bez toho první příchod na nové místo nebo do boje zasekl hru i na víc než vteřinu. Na načítací obrazovku to nepatří,
  celý ostrov trvá několik minut. Co se vytváří až při použití, příprava nevidí: nový efekt musí mít materiál a síť už
  na jejím začátku (`prepare()`, jako `biteMarks.js` nebo `sunShaftSystem.js`), jinak se obraz při prvním ukázání zastaví.
  Původní modely stromů nemají ohyb listů a nikdy se nekreslí, `islandLooks` je proto vynechává.
- Změna vlastnosti materiálu v Babylonu prochází všechny objekty scény, u nás přes 28 000, a stála 4–9 ms.
  `utils/materialRefresh.js` ji omezuje jen na objekty s tím materiálem. Po aktualizaci Babylonu ověř,
  že `_markAllSubMeshesAsDirty` a `meshMap` pořád existují, jinak se úprava tiše přestane používat.
- Náhradní materiál pro stíny, dohled a krytí před deštěm přiděluj jen přes `setPassMaterial` (`utils/passMaterial.js`).
  Babylonovo `setMaterialForRendering` i se stejným materiálem zahodí připravené kreslení objektu a při chůzi se
  kvůli tomu chystal terén pořád znovu.
- Výběr kreslených věcí prochází jen zapnuté objekty (`utils/shownMeshes.js`), zapnutá je asi čtvrtina. Seznam se obnoví při zapnutí,
  vypnutí, přidání a odebrání. Po aktualizaci Babylonu ověř, že `Node._syncParentEnabledState` pořád existuje.
- Jestli skála brání ve výhledu, počítá `utils/triangleGrid.js` po metrových čtvercích, asi 30× rychleji než Babylon.
  Skála se připraví, až k ní paprsek doletí (celý ostrov by zabral přes 100 MB), a při přestavbě terénu se vše zahodí. Dveře
  se hýbou, proto jdou původní cestou.
- Výška země u útesů si pamatuje okolí každého políčka (`cliffWindow` v `terrainField.js`). Platí jen proto,
  že se mřížka po vytvoření nemění.
- Dosah stínů se při přiblížení mění jen přes `setMinMaxDistance`. `shadowMaxZ` zůstává na `camera.maxZ`: jeho změna
  obnoví materiály celého ostrova. Přibližování kamery v úvodu kvůli tomu běželo jen na 15 snímků za sekundu.
- Tráva, obklad skal a liány se kreslí po čtvercích (tráva 20 m, skály a liány 32 m). Brzdí počet kreslených věcí,
  ne počet bodů, proto se menší čtverce nevyplatí. Ohýbání trávy běží po čtvrtinách čtverce (`zones`), jinak by každý
  krok procházel tisíce trsů. Kousky trávy mimo záběr vznikají postupně (`growWaiting`).
  Slučovat jednotlivé stromy, keře a kameny se nevyplatí, v záběru jich je od jednoho druhu jen pár.
- `scene.pick` prochází všechny objekty ostrova, při pohybu myší i několikrát za snímek. `pickOnlyNearby`
  (`cameraSystem.js`) ho omezuje na zapnuté objekty v záběru z minulého snímku. Skryté objekty proto myš nenajde.
- Krok tvorů je rozložený do více snímků: kdo bojuje, rozhodne se hned, ostatní čekají v `thinkQueue`
  a dopočítají se po 1,5 ms za snímek, nejpozději před dalším krokem. Nespoléhej na to, že po `tick` už rozhodli všichni.
- Průchodnost mezi políčky si tvorové pamatují společně (`creaturePathCache.js`) a okolí hráče se počítá dopředu po 1 ms
  za snímek. Trasy se hledají po částech přímo ve hře se společným rozpočtem 2 ms na snímek.
  Samostatné vlákno se neosvědčilo: samo hledání je levné, drahé je měření průchodů, a to umí jen scéna.
  Tvorové s ním na cestu čekali déle. Po 200 ms čekání se rozpočet zvýší na 6 ms,
  aby složitá cesta při nízké snímkové frekvenci netrvala příliš dlouho. Tvorové se ve frontě střídají po jednotlivých krocích.
  Při změně překážek vyčisti i rozpracované cesty přes `clearPathCache()`. Ověření dostupnosti cíle
  při rozhodování tvorů zůstává synchronní.
- Nástroj Vybrat (`scenes/sceneInspect.js`) ukazuje obsah a dveře jen naoko: nesmí volat `lootSystem.open`, `toggleDoor`
  ani `readFind`, ty zapisují do uložené hry.
- Tvorové mimo záběr editoru jsou skrytí (`refreshCreatureSight`), jinak se animoval celý ostrov.
- Při úpravě dekorací se stavby a jejich vybavení dají zachovat, pokud sedí údaje staveb, hladina moře
  a stejný seznam polí terénu. Při každém sestavení terénu vzniká nový seznam, což také zneplatní uložené
  trsy trávy. U malované trávy záleží i na okolních stromech, překážkách, cestách a okrajích porostu.
- Historie si pro každé změněné políčko pamatuje jen dotčené vrstvy. Prázdný seznam vrací původně prázdnou
  buňku, chybějící vrstva zůstává beze změny. Zpět projde každou dotčenou vrstvu jednou za celý tah.
- Minimapa (`editorMinimap.js`) kreslí stejným malířem jako herní mapa (`mapPainter.js`), jen bez mlhy.
  Kreslí ale jen v potřebném rozlišení (5 vzorků na bod mapky, `SAMPLES_PER_PX`), ne v plném měřítku
  10 bodů na buňku: celý obrázek ostrova stál po každém Aplikovat skoro sekundu. Při 4 vzorcích už čáry útesů a řek tmavnou.
  Překresluje se po otevření editoru a po každé přestavbě; když se mřížka nezměnila, otisk (`mapGridKey`) ji přeskočí.

## Tráva a barvy rostlin

- Hráč, NPC a tvorové na povrchu rozhrnují porost v dosahu nohou. `GameScene.updatePlantContacts`
  vynechává mosty a podlahy budov. `FloraSystem` bere v úvahu výšku terénu i úsek od minulé polohy.
  Směr ohybu a míru sešlápnutí předává shaderu přes `grassBend` jen při změně. Po průchodu se
  trsy samy narovnají. Modely trávy mají v `uv2` společný směr ohybu pro celý list.
  Širokolisté trsy a polštářky (`wideLeaves`) tam místo směru mají polohu listu vůči středu trsu,
  aby průchod okrajem ohnul jen blízké listy. `plantMotion.js` řídí tlumený návrat podle druhu
  rostliny. `DecoSystem` při dotyku dočasně uvolní transformace průchozích keřů, kapradin
  a monster. Po dokmitání je znovu zafixuje. Efekt nemění kolize ani uložený stav světa.
- Tráva jsou čtyři modely a koberec krátkých stébel; stéblo bere barvu země pod sebou.
  Co roste na které půdě, určuje `GRASS_FLOORS` v `catalogs/grass.js`: směs pro Automaticky,
  jestli roste koberec (džungle ne, `cover: false`; dno pralesa je ve stínu) a občasnou kytku na buňce
  (louka kopretiny, džungle bromélie a heliconia). Kapradiny rostou na louce jen ve stínu u stromů a skal.
  Vedle písku, cesty a jiného povrchu roste `edge` půdy (výchozí pobřežní tráva), na poličkách útesů
  taky (výchozí polštářek); v džungli kapradina, světlé trávy tam svítily mezi tmavým podrostem.
  Tráva nepřijímá stíny scény. Zastínění podle půdy, stromů a překážek a suchost podle okolní vody a polohy
  se plynule míchají mezi čtyřmi sousedními buňkami. Program čte obě hodnoty z `world0.w` a `world1.w`
  a před výpočtem polohy je vynuluje. V nízkém porostu nese `uv.x` číslo stébla v trsu pro různé ohnutí špiček.
  Luční květiny (`flowers.js`, modely z `tools/bl_flowers.py`) štětec Tráva ani `tools/scatter/flowers.mjs` nesází na půdu
  s `meadowFlowers: false` (džungle).
  Okraj porostu řídne a přerůstá do sousedů (`GRASS_EDGE`), aby nekopíroval čtverce.
- **Divoká tráva** (`addWildGrass`, čísla v `GRASS_WILD`): na políčkách trávy, která nikdo nenamaloval, rostou samy
  řídké ostrůvky stébel, trsů a kvítí, jinak byly louky holé. V mapě uložené nejsou a štětcem se nesmažou; na namalovaných
  políčkách nerostou. `SLOT_CAP` platí jen pro namalovanou trávu; co se nevejde, tiše nevyroste.
- Barvy rostlin: `catalogs/floraColor.js` (`FLORA_GRADE` pro všechny, `MODEL_COLORS` srovná
  listí modelů z Meshy na společnou zelenou), provádí `FloraColorPlugin`. Cíl je listí monstery po
  korekci. Kmeny mají dvě společné barvy: palmy a pandány šedohnědou, ostatní stromy o něco tmavší hnědou (`barkTint` tady,
  `bark` v `trees.js`); u nového modelu změř průměr kůry a dorovnej ho. Bažina a banánovníky zůstávají vlastní.
  Model bez záznamu v `MODEL_COLORS` se nesrovná vůbec (vypadá vybledle), textury se při
  přípravě nepřebarvují. Rostliny sázené jako tráva (`grass.js`) plugin nemají; jejich `tint` drží
  stejný poměr barev ručně. Zářivě zelené trsy na okrajích útesů a břehů jsou `cushion`, ne kapradina.
  `variety` dá každé rostlině podle jejího místa teplejší nebo chladnější zelenou (`PLANT_VARIETY`, společné pro keře i trávu).
- Modely z Meshy (PBR) počítají světlo lineárně a v noci by „svítily" proti terénu;
  `nightLightPlugin.js` jim slabé světlo ztlumí (`NIGHT_CURVE`).

## Úkoly a příběh

Katalog `catalogs/quests.js` (hlavní linka `main`, vedlejší `side`, řetězy přes `after`), stav
`player/questSystem.js`, napojení na hru `scenes/sceneQuests.js`, okno `ui/journalWindow.js`.

- Kroky jdou po sobě. Zabití a výrobu systém počítá z událostí (`questEvent`), „měj u sebe“
  a „navštiv“ se ptá scény na skutečný stav (`questStepState`). Proto se navštívené místo nebo
  věc v batohu započítá, i když ji hráč měl dřív, než krok začal. „Dojdi na místo“ (`reach`) je
  naopak událost při změně buňky (`reachQuestSpots`): počítá se, jen když tam hráč dojde během kroku.
  Buňka je v katalogu úkolů, takže po přestavbě mapy v tom místě zkontroluj `at`.
- Zásah terče (`shoot`) hlásí `sceneArchery.js`, jen když hráč stál aspoň `SHOOTING_LINE` metrů daleko. Šíp se do terče zabodne vždy.
  Kliknutí poblíž terče na obrazovce míří na jeho střed, protože paprsek myši by jinak skončil na zemi za ním.
- Pořadí příběhu hlídá i zámek stavby (`lock` v katalogu staveb: klíč a hláška). Srub otevře až klíč z kamene u ohně,
  o kterém starý pirát řekne na konci úvodu. Postavy zamčenými dveřmi procházejí a dveře se za nimi samy zavřou, jinak by
  hráč vešel, kdyby jimi někdo z pirátů prošel. Zevnitř jdou dveře otevřít vždy (za knihovnou vede chodba do jeskyně).
- Stav se dorovnává (`settleQuests`) po každé změně batohu a objevení místa, **ne během načítání**
  (`loaded`, `reloadingSave`): batoh se nanáší dřív než úkoly a odměny by se vyplatily podruhé.
- Budoucí kroky deník neukazuje (příběh se neprozrazuje); `note` u kroku je zápis, který se po
  splnění objeví v deníku. Ze stejného důvodu deník neukazuje celkový postup úkolu (kolik kroků
  zbývá), kruh a proužek jen postup kroku s `count`.
- `note` smí říkat jen to, co hráč při splnění kroku opravdu zažil (objevení stavby se počítá už z několika buněk). Přeskočený
  krok (`skippable`) je v deníku bez zápisu (`skipped` v savu). Zamčené dveře majáku mají proto vlastní krok `try`.
- Krok může mít dvě cesty: `instead` je věc, která ho splní místo `target` (amulet místo zlata pro Skálu). Věci si
  bere uzel rozhovoru, ne úkol (krok s `anyOf` splní libovolná směs věcí ze seznamu): `handOver` vezme to, co chtěl krok, `takes` konkrétní věc, i když ji má hráč na sobě.
- Hlídaný průchod (`npc.toll` u Skály a u lovců na západní a jihovýchodní lávce do osady, `scenes/sceneToll.js`): hráče zastaví neviditelná stěna napříč můstkem, ne postava; ta za ním
  jen uhýbá. Stěna platí jen pro hráče a jen směrem dovnitř, takže uvnitř nikdo neuvízne. Po přestavbě mapy v okolí zkontroluj
  `gate` a `aside` a že se do přístavu nedá dostat jinudy než po můstku. Totéž platí pro lávku (−95, 159): stěna sedí na jejím západním konci a po stranách ji drží zábradlí.
  Druhá lávka (−76, 155) je jediný další vchod: osadu i chrám obtéká potok (řeky 27, 31 a 25 v mapě), který musí zůstat hlubší než 0,6 m (`WADE_DEPTH`), jinak ho hráč přebrodí.
  Na západ ostrova se po souši chodí jen přes osadu, takže se otevře až s ní, po konci první kapitoly.
- Klíče úkolů a čísla kroků jsou v savu: přejmenovaný úkol začne znovu, vložený krok posune rozpracované.
- Nálezy ke čtení: texty v `catalogs/readings.js`, ve světě je nese kus nábytku s `use: { kind: 'read',
  reading }` (stanice, `furniture.js`), okno `ui/readingWindow.js`. Přečtené drží `questSystem.read`
  (v savu jen klíče), krok `read` se ptá na ně. `gives` platí jen při prvním přečtení.
  Věc s `reading` v katalogu předmětů jde z kořisti rovnou do zápisků, v batohu se nikdy neobjeví.
  V deníku mají vlastní záložku Zápisky; novinky („nové“) se u nich počítají zvlášť od úkolů (klíče `read:…`).
- Místa příběhu (`scenes/sceneStory.js`): nábytek s `use.kind` `search` (jednou prohledat, s podmínkou `when` a větou `early`) nebo `look`
  (jen věta). `use.only` kus schová, dokud podmínka neplatí; proto lodní deník ani kámen v popelu nejde najít předčasně.
  Podmínky mají stejný zápis jako `when` v rozhovorech. Dva kusy na úplně stejném místě by měly stejnou značku, posuň je aspoň o 5 cm.
- Poklop majáku má v katalogu staveb `until` (klíč nálezu): drží, dokud hráč nepřečte lodní deník. Maják jinak zůstane
  nedostupný i přes jeskyni, jinak by hráč uviděl kostru s šátkem dřív, než potká její příběh.
- Jméno Elias Blackwood hráč zjistí až u kresby (`captain_known`). Do té doby se nesmí nikde objevit: jméno ber přes `speakerOf`,
  texty úkolů přes `questWords` (`renamed` v katalogu úkolů přepíše i starší zápisky).
- Přístav i kotlina s Morganou jsou po souši jeden uzavřený celek: dovnitř se jde jen kolem Skály, který vybírá clo. Hory na západě
  s nimi proto sousedí všude schodem přes 2 m. Když tam svah zmírníš, clo půjde obejít.
- Druhá kapitola: do osady v bažině se hráč před koncem první kapitoly nesmí dostat, ani od moře přes nádvoří chrámu. S kamenem ho strážci
  pustí i bez Kaima, úkol proto nesmí stát jen na rozhovoru s ním.
- Starý pirát je duch, ale hra to před závěrem nesmí prozradit, jen naznačit: nespí, nepije, na nic nesáhne a k ohni si sám nepřiloží
  (`undying` u jeho ohniště v mapě). Když přidáš novou činnost v kempu, jemu ji nedávej. Zelený oheň (`setHaunted`) se odvodí z příznaků rozhovorů, neukládá se.
- Úkolové předměty mají `kind: 'quest'`: nejdou sníst, nasadit ani zahodit (bez nich by se zasekl příběh).
- Karta kapitoly (`catalogs/chapters.js`, `ui/chapterCard.js`): když začne první úkol kapitoly, která má obrázek,
  ukáže se místo běžného oznámení. Když úkol začne uprostřed rozhovoru, karta počká na jeho konec. Po dobu karty stojí logika, hudba je ztlumená a oznámení čekají. Karta si nic
  neukládá: pozná se podle toho, že žádný jiný úkol té kapitoly ještě nezačal. Proto se v rozehrané hře neukáže
  znovu, ale ani dodatečně, když kapitola obrázek dostane později. Na začátku nové hry postava leží
  (`START_LYING`) a projde úvodem (`sceneIntro.js`), karta prologu je až na jeho konci.
- Dokud běží úvod (`this.intro`), hráč postavu neovládá a rozhraní je schované (třída `is-intro`, `styles/hud/intro.css`); nový prvek
  v `#hud-layer` se schová sám. Přeskakuje se podržením levého tlačítka (`ui/holdSkip.js`): první podržení vede na kartu, další ji zavře.
  Postava a kamera skočí na konec až pod zakrytou obrazovkou (`settleIntro`), aby skok nebyl vidět.
- **Zkušební výbava (F10, jen při vývoji):** doplní do batohu věci z `catalogs/testKit.js`, Shift+F10 všechny pojmenované předměty. Nová hra začíná s prázdným batohem.
- **Pojmenované předměty** (`named` v katalogu předmětů) jsou na ostrově po jednom, proto leží jen v pevném obsahu (`loot`) truhly v mapě, nikdy v náhodné tabulce.
  Truhla s takovým kusem jiskří, nález ohlásí oznámení a prodej se potvrzuje (`scenes/sceneNamedItems.js`). Účinek je číslo v `bonus`, popisek a jednotka v `statInfo.js`.
  Prsten se září nesvítí, když hoří pochodeň nebo kouzelné světlo: světlo bez stínu je ve hře jen jedno a prsten by jim ho vzal.
- **Zkoušení příběhu (F3, jen při vývoji):** `scenes/sceneStoryTest.js`, okno `ui/storyTestWindow.js`. Začne čistou hru u vybraného
  kroku hlavní linky. Kroky, zápisky, věci i zkušenosti se berou z úkolů, rozhovorů a nálezů, takže nový krok se objeví sám;
  ručně se přidává jen místo začátku do `catalogs/storyTest.js` (bez něj začne hráč rovnou u cíle). Vybírej suché místo dál od
  nepřátel a po přestavbě mapy ho zkontroluj. Od prvního použití se hra sama neukládá, aby zkouška nepřepsala automatické uložení;
  načtení uložené hry zkoušku ukončí. Když načteš uložení pořízené při zkoušce, automatické ukládání zase běží.
- Cíl úkolu (`questGoal`): přednost má hlavní příběh; `visit` míří na střed stavby, `read` na kus
  nábytku v mapě. Počítá se znovu jen po změně úkolů (`refreshJournal`) nebo mapy, ne každý snímek.
- **Úkoloví tvorové**: tvor v mapě má `quest` (klíč úkolu), krok úkolu má `foe` (jméno a odstín). `questFoes.js` z toho složí
  druh se jménem, takže popisky i log fungují samy; `kind` zůstává, proto bestiář a savy nic nepoznají. Odlišní jsou pořád, značku mají jen při úkolu.
  Nikdy se nevracejí, protože úkol počítá mrtvé přímo ze spawních míst. Díky tomu platí i ti zabití před přijetím (`slain` v rozhovorech).
  Tvor s `keepsake` má u sebe úkolovou věc (starý vrakový běs kladivo), krok s `keeper` k němu vede. Mrtvoly se neukládají,
  proto `recoverKeepsakes` věc nechá v uzlíku u jeho spawnu, když tělo zmizí neprohledané; jinak by se úkol zasekl.
  V mapě jich musí být označeno aspoň tolik, kolik úkol chce, jinak nejde splnit; editor na to upozorní.

## Rozhraní

- Velikost rozhraní (`uiScale`) přes CSS `zoom` celé vrstvy `#hud-layer`; `hudFit.js` ji na
  úzkém okně sníží. Věci umístěné podle bodu na obrazovce mají zoom vrácený, tažení oken ho přepočítá.
- Esc nejdřív zavře okna, teprve pak pauzuje. Možnosti z pauzy pauzu schovají a vrátí.
- Bublina nad postavou (`ui/speechBubble.js`, `scenes/sceneRemarks.js`, věty v `catalogs/remarks.js`) nahrazuje
  drobné úkoly a rady k ovládání (dřív úkol „Vyzbroj se“). Poznámky a rady jsou dvě volby v Možnostech; rada se
  ukáže i při vypnutých poznámkách, s větou, ke které patří. Co už postava řekla, je v savu (`remarks`), pauza
  mezi poznámkami ne. Během rozhovoru, karty kapitoly a smrti postava mlčí a poznámka se nespotřebuje.
- **Postava bez rozhovoru** (`npc.bark`, věty v `catalogs/barks.js`, průběh `scenes/sceneBarks.js`) po kliknutí jen prohodí větu v bublině a občas něco utrousí sama.
  Otrávení ani vyslechnuté věty se neukládají. Nic nutného pro příběh do hlášek nepatří, hráč je snadno mine.
- **Půjčený model** se u postavy značí `placeholder: true`: při vývoji nad ní visí růžová cedulka „Chybí model“ (Shift+F3 ji schová). Po výměně modelu pole smaž.
- Panely se postupně převádějí z kamenného rámu (`side-window`) na tmavý materiál okna výroby.
  Společné kousky mají třídy `pane-*` (nadpis, filtr, popisek oddílu, kroužky, velký obrázek,
  tlačítko) a `ui/progressRing.js`; materiál se přidává do výčtu u `.craft-pane::before` v `styles/hud/base.css`.
- Okno rozhovoru (`ui/dialogueWindow.js`, `talk.css`) má pevnou výšku, aby portrét neposkakoval. Počítá s nejvýš pěti
  odpověďmi pod sebou; otázky na povídání proto patří do uzlu s `questions: true` (konstanty `…_QUESTIONS`
  v `catalogs/dialogues.js`), v hlavní nabídce zůstává učení, obchod, úkoly a odchod. Přebytek se posouvá kolečkem.
- **Nová postava k rozhovoru potřebuje portrét** `assets/ui/portraits/<klíč tvora>.webp`: 400 × 692 bodů, průhledné pozadí,
  temeno u horního okraje, střed hlavy zhruba ve 46 % šířky. Snímek z fotoateliéru stojí stejně jako ve hře, nepřeklápí se. Bez něj zůstane levá strana okna prázdná.
- Styly rozhraní: každý panel má svůj soubor v `styles/hud/`, `hud.css` je jen načte. Na pořadí
  záleží (stejně silné pravidlo vyhraje pozdější), proto `base` a `panes` jsou první. Barvy patří
  do proměnných v `global.css`, průhledné varianty přes `rgba(var(--gold-rgb), 0.4)`. Hotové:
  výroba (dvě křídla kolem postavy), deník (kniha uprostřed), okno zápisku, mapa, tlačítko Menu, kniha postavy (záložky I výbava, C postava,
  K dovednosti; `characterPanel.js`, napojení `scenes/sceneCharacter.js`). Dvojník postavy se kreslí jen na
  záložce Výbava (portrét měří plátno každý snímek, skryté plátno má nulovou velikost). Body do vlastností
  se nejdřív jen rozdělí v `characterStats.js` a scéně se pošlou až po Potvrdit; zavření okna je zahodí.
  Popisek předmětu (`itemTooltip.js`, obsah `itemTipViews.js`) se staví do knihy, pozici dělí zoomem.
  Živé popisky proužků, hodin a rukou skládá `scenes/sceneHudTips.js` až ve chvíli, kdy na ně hráč míří (`titleTips.describe`).
  Obal proužků myš propouští; nový prvek s popiskem v něm musí mít `pointer-events: auto`.
- Mapa ostrova (`sceneMap.js`, `mapPainter.js`): sever je +Z. Kreslí se z mřížky jen při její
  změně; útes je jen tam, kde terén hranu nevyhlazuje (`hardEdgeAt`). Odkrytí drží
  `explorationSystem.js` (base64 bajty v savu).
- Místo k objevení je jen stavba s `mapIcon` nebo `mapSite`; lávky a drobné stavby bez nich
  hráč neobjevuje. Víc staveb jednoho místa spojí `mapSite` (`MAP_SITES` v `buildings.js`),
  i když stavba sama je obecná (přístřešek = rybářský kemp). Id místa je podle první stavby
  skupiny v mapě, takže přeskládání staveb v `map.json` může staré objevení zapomenout.

## Zveřejnění na GitHub Pages

Ručně spouštěný workflow `.github/workflows/pages.yml`. Hra se sestavuje s `base: './'`,
takže **cesty k souborům musí být relativní**. Mimo vývoj se mapa čte z přibaleného
`map.json`; ukládání mapy z editoru online nefunguje.
