# Nástroje

Vývojářské nástroje mimo běh hry. Pouští se ručně z rootu projektu (Node, ESM).

- `_temp/` — dočasné soubory, náhledy, logy a scratch skripty. Nekomituje se.

## Wiki ke hře

`wiki/index.html` se otevírá rovnou z disku i odkazem v hlavním menu hry. K hotové hře ji přibalí
`wiki/vitePlugin.mjs`; nový soubor wiki je potřeba zapsat i tam. Po změně hry ji obnov příkazem
`node tools/wiki/build.mjs` a vyřiď řádky „Pozor“. Čísla bere ze `src/`, ručně psané
texty jsou v `wiki/popisy.mjs`. Soubor `index.html` neupravuj, sestavení ho přepíše.
Obraz ostrova (`ostrov.webp`, `ostrov.json`) se sám neobnoví, po přestavbě terénu ho
vyrob ve hře přes `paintMap` ze `src/ui/mapPainter.js`.

## Obrázky útočných kouzel

`node tools/spellTextures.mjs` znovu vyrobí obrázky blesku, ledu, jinovatky a ožehnutí
v `public/assets/effects/`. Tvar a hustota se mění čísly přímo ve skriptu.

`node tools/spellSigns.mjs` vyrobí znak každého kouzla (`spell_sign_<kouzlo>.png`), kouzelný kruh (`spell_circle.png`)
a ikonky ledu a blesku v ruce; potřebuje hotové obrázky ze `spellTextures.mjs`. Kresbu znaku a run sdílí
se svitky v `tools/spellArt.mjs`.

## Kontrola hry přes Chrome DevTools MCP

Otevři kořen Greenfire ve VS Code. Po `npm install` a spuštění `npm run dev`
mohou Codex (`.codex/config.toml`) a Claude Code (`.mcp.json`) použít
`greenfire-chrome`. V Claude Code při prvním použití potvrď projektový server.
Po změně konfigurace otevři novou relaci asistenta.

Oba klienti spouštějí `tools/devtools.mjs`. Každý má vlastní skrytý Chrome
s dočasným profilem. Statistiky MCP i dotazy na CrUX jsou vypnuté.
Pro opakované kontroly nejdřív vypiš otevřené stránky a použij existující
kartu hry. Jinak otevři adresu vypsanou Vite (obvykle `http://localhost:5174/`).
Po volbě Nová hra vyčkej na `window.greenfire?.game.loaded` a zmizení
načítací obrazovky. Pro měření výkonu zaznamenej scénu, kameru a rozlišení.
Výkon skrytého Chromu se může lišit od hry v běžném okně.

## Měření výkonu Greenfire

Při běžícím `npm run dev` spusť ve druhém terminálu `npm run benchmark`.
Pro kontrolní snímek každého místa použij `npm run benchmark -- --screenshots`.
Nástroj využívá Puppeteer a vlastní dočasný profil Chromu nebo Edge. V něm
otevře novou hru na mapě glade. Vlastní adresu Vite lze zadat přes
`GREENFIRE_URL`, cestu k prohlížeči přes `GREENFIRE_BROWSER`.

V jedné hře projde srub, džungli, gobliní tábor, pobřeží, Kostlivcovu sluj,
noční táborák a editor při maximálním oddálení. Hráč má během testu ochranu
před zraněním. Simulace běží, takže pohyb tvorů a efekty se mezi běhy liší.
Po přesunu počká 5 sekund (v editoru 15) a měří třikrát po 3 sekundách. Snímky pořídí
až po vzorkování. Při měření neupravuj projekt, Vite by mohl stránku obnovit.

Tabulka uvádí prostřední hodnotu ze tří měření každé veličiny.

- **FPS** udává počet vykreslených snímků za sekundu.
- **p95 ms** je čas, do kterého se vešlo 95 % intervalů mezi snímky.
  Nižší hodnota znamená plynulejší průběh. Při 60 FPS trvá snímek asi 16,7 ms.
- **aktivní** udává průměrný počet objektů vybraných kamerou na snímek.
- **vykreslení** udává průměrný počet vykreslovacích příkazů na snímek.

V `tools/_temp/benchmark-…/results.json` najdeš jednotlivá měření, grafickou
kartu, verzi prohlížeče, nastavení hry a poslední commit. Benchmark měří
aktuální soubory včetně necommitnutých změn. Pro srovnání použij stejný
počítač, prohlížeč, nastavení a podobné zatížení počítače.

### Diagnostika jednotlivých funkcí

Spusť `npm run benchmark -- --diagnose`. Přepínač `--screenshots` funguje
i zde. Změny platí jen v dočasné hře. Čas dne zůstává pro každý záběr stejný,
postavy se dál pohybují. Prohlížeč dostane pokyn vypnout synchronizaci
s monitorem i omezení snímků. Výkon může dál omezovat systém nebo ovladač.

V každé scéně se nejdřív měří bez limitu hry. Každá další varianta mění
jednu funkci vůči tomuto základu. Na konci se základ zopakuje. Každý řádek
shrnuje tři vzorky po 1,8 sekundy. Po přepnutí se čeká 2,5 sekundy.
V souboru výsledků jsou skutečné parametry každého testu v poli `settings`.

| Místo | Samostatné varianty |
|---|---|
| Srub | Původní limit hry, vypnuté sluneční stíny |
| Džungle | Bez trávy, bez slunečních stínů |
| Gobliní tábor | Zastavená simulace, poloviční šířka i výška obrazu |
| Pobřeží | Bez odrazů vody, poloviční šířka i výška |
| Kostlivcova sluj | Poloviční šířka i výška |
| Noční táborák | Bez místního osvětlení ohně a lamp včetně jeho stínů |
| Editor | Poloviční šířka i výška, bez slunečních stínů, bez odrazů vody |

Zastavení simulace pozastaví herní kroky včetně rozhodování tvorů.
Animace a vykreslování pokračují. Zmenšení obou rozměrů zachová záběr
a sníží počet pixelů na čtvrtinu. Velké zrychlení naznačuje vysokou cenu
vykreslování pixelů. Samo o sobě neurčí vytížení grafické karty.
Pokud se obě základní měření výrazně liší, malé rozdíly mezi variantami
ber jako neprůkazné a test zopakuj.

## soundLevels.mjs — hlasitost zvuků

Změří každý zvuk z `audioSystem.js` (nejhlasitějších 0,3 s souboru, započítá `volume` z `VOICES`)
a vypíše ho po skupinách (seznam `GROUPS` v nástroji) se středem skupiny, rozdílem mezi variantami
a navrženou hlasitostí. Potřebuje `_sources/ffmpeg/ffmpeg.exe`.

```
node tools/soundLevels.mjs                       # jen změří
node tools/soundLevels.mjs --variants            # srovná varianty jednoho zvuku v souborech
node tools/soundLevels.mjs --boost=boneRattle:3  # zesílí soubory zvuku, kterému nestačí volume 1
```

Nový zvuk patří do některé skupiny v `GROUPS`, jinak ho nástroj vypíše jako „Bez skupiny“.

## capture.cjs a capture/ — fotoateliér tvorů a postavy

Vyfotí jednoho tvora v prázdné scéně s rovnou zemí (`capture/stage.html`), bez zbytku
hry, takže mu nepřekáží výhled hráče, mlha ani světlo dne. Tvora hýbe stejný rig jako
ve hře. Běží nad dev serverem v neviditelném prohlížeči.

```
node tools/capture.cjs koa_tiki peck --view side
node tools/capture.cjs koa_tiki attack --attack jump --frames 10 --view diag
node tools/capture.cjs sand_devil walk --tier young --zoom 2.5
```

Scény: `idle`, `walk`, `carry` (tvor se zbraní na zádech ji při varování vytáhne a od 4. sekundy zase uklidí), `knock` (sražení, vstávání a sebrání zbraně), `reload` (výstřel a nabíjení), `attack` (`--attack peck|jump` vynutí druh útoku), `hit`, `death`,
`sit` (goblin si sedne na zem a jí; do konzole vypíše pro každou ruku rychlost, kolik procent snímků
dlaň obrací směr a jestli kosti paže kmitají už z animace, nebo až po úpravách kódem; `--from 3` počítá až
po usednutí),
`peck` (zobání Koa'tiki, snímky kolem každého ťuknutí), `tracks` (tvor jde po písku a dělá
stopy stejně jako ve hře; nejlépe s `--view top`, v popisku počet stop a nohou; umí i `player`,
s `--run 1` běží). Pohledy: `side`, `side2` (z druhé strany), `front`, `back`
(s červenou čarou země), `diag`, `top`. Dál `--frames`, `--seconds`, `--tier`, `--zoom`
(výška záběru v metrech). `--attack shot` vyfotí střelbu na dálku, `--index 2` vybere útok ze seznamu `meleeAttacks` (ve scéně `death` druh smrti, když jich tvor má víc), `--mode knocked` (nebo jiný
stav tvora) podrží tvora v tom stavu. `bed` (jen postavy z `npcRig`, např. `pirate_hermit`) postaví
k tvorovi postel (`--bed` klíč nábytku, výchozí `furniture_cot`) a nechá ho lehnout, spát (`--sleep` s) a vstát;
v popisku snímku je, o kolik cm se která část těla boří do postele. `--from` začne snímky až od daného času. `hunt` (jen postavy s `fight`, např. `native_hunter`) tasí zbraň, `--stance` s stojí v postoji a pak udělá útok `--index` ze seznamu `fight.attacks` na kořist před sebou; do konzole vypíše polohu hrotu, ruky a směr kopí u každého snímku a nejprudší otočení kopí. Věci z `held` (foukačka) se načtou stejně jako ve hře.

Výstup: mřížka snímků `tools/_temp/snimky-<tvor>-<scéna>-<pohled>.png` a do konzole
ke každému snímku výška nejnižšího bodu těla a přední čtvrtiny (hlava) nad zemí;
záporné číslo znamená, že ta část zajíždí pod zem. Měří se ze skutečného tvaru
pokrčeného modelu, ne odhadem.

Portrét do bestiáře: `node tools/capture.cjs gnaw_rat idle --portrait 1` vyfotí tvora
ze tří čtvrtin na průhledném pozadí bez země, ořízne ho na čtverec 384 px a uloží rovnou
do `public/assets/ui/bestiary/<tvor>.png`. Když tvor v klidovém postoji stojí bokem, `--turn 60` pootočí kameru o stupně (šaman: 60).
Tvora se zbraní na zádech vyfotí v bojovém postoji `--mode chase --from 2` (`--from` je čas v sekundách, kdy už má tasené).

Umístění modelu (měřítko podle `length` a tieru, posun na zem) opakuje
`creatureSystem.spawn`; když se tam změní, je potřeba ho změnit i v `capture/stage.js`.

Ateliér posouvá čas animace každý snímek a herní logiku nemá. Ve hře se ale stav
z logiky (útok, tasení, klek…) mění jen 10× za sekundu. Pohyb hladký v ateliéru proto
může být ve hře trhaný, když rig bere čas přímo z logiky. Čas pro kreslení musí dostat
přičtený zbytek od posledního kroku (`creatureSystem.sinceTick`, jako `strike` a `draw` v `creatureSystem.update`).
Trhání ve hře, které v ateliéru není, hledej nejdřív tady.

### Postava

Místo tvora se zadá `player`. Postavu staví skutečný `PlayerSystem` ze hry
(`capture/stagePlayer.js`), takže animace i úchop nástroje jsou stejné jako ve hře.

```
node tools/capture.cjs player idle --tool club --view side2
node tools/capture.cjs player strike --tool club --view side2 --frames 8
node tools/capture.cjs player idle --tool torch --view side2 --focus hand --zoom 0.7
node tools/capture.cjs player strike --tool greatsword --combat 1 --skill 2 --combo 4 --lead 0.8 --from 0.5 --seconds 4.567 --frames 123 --view diag --turn 99 --zoom 3.8 --motion webp
```

`--focus tool` sleduje střed drženého modelu. Obouruční meč `greatsword` má vlastní postoje
a útoky pro `--skill 0` až `2` (náhodné jednotlivé rány, série tří a čtyř ran). U pevného úchopu
se měří vzdálenost středu levé pěsti od druhého bodu na rukojeti.
`--motion webp` uloží alespoň dva snímky jako opakovanou animaci v `tools/_temp/`.
Počet snímků určuje `--frames`, časový rozsah `--from` a `--seconds`. Pro plynulý pohyb
počítej přibližně s 30 snímky na sekundu.

Scény: `idle`, `walk`, `run`, `strike` (úder první animací primární rány zbraně, jinak `--anim` s klíčem
animace, např. `axeChop` nebo `saberDown`), `dodge` (kotoul dopředu),
`pickup`, `read` (čtení svitku magické zbroje v levé ruce; `--item recipe_fish_soup` vybere jiný svitek nebo papír), `craft` (práce rukama při výrobě: `--craft hand|bench|fire`, `--loops 1.5` kolikrát se zopakuje smyčka práce), `eat` (jedení; `--food cooked_meat` vybere jídlo z katalogu, jinak houba; `--food rum` lok z láhve), `sit` (sednutí, chvíle sezení a vstání, bez nábytku), `evade` (úhyb trupem, když tvor mine), `talk` (gesto v rozhovoru; `--talk B` druhé), `draw` a `sheath` (tasení z boku a zandání, potřebují `--sheath club`;
u `sheath` i `--tool club`), `grab` a `putaway` (vytažení pochodně do levé ruky
s `--grab torch`, schování s `--offhand torch`). `--tool` je klíč z `TOOL_TYPES`, `--sheath` dá zbraň na bok. `--combat 1` postaví postavu do bojového
postoje s tasenou zbraní, `--skill 0` až `--skill 2` vybere stupeň dovednosti pro tento postoj.
U `strike` přidá `--combo 4` čtyři po sobě jdoucí rány jako při držení tlačítka. Například
`node tools/capture.cjs player strike --tool club --combat 1 --skill 2 --combo 4 --lead 0.4 --frames 40 --view side2`.
Pro bodnutí do tvora použij `node tools/capture.cjs player strike --tool spear --combat 1 --skill 1 --target gnaw_rat --distance 1.8 --lead 0.4 --from 0.86 --frames 1 --view side2`.
Tvor stojí v klidu a hráč při zásahu zarazí zbraň. `--tier` vybírá velikost tvora, `--from` začátek focení v sekundách. Jediný snímek s cílem se uloží bez popisku. S `--anim` se přehraje samotný pohyb bez zaměření.
`--anim` má přednost a přehraje jen jeden pohyb.
`--lead 0.3` počká před úderem nebo sbíráním (vidět je pak i přechod tam a zpět),
`--grip '{"fist":-1}'` zkusmo přepíše úchop nástroje, `--axis '[0,0,1]'` nastaví směr nástroje
podle osy ruky (obojí jen v ateliéru), `--glance 1` vynutí brzké rozhlédnutí ve stoji, scéna `loot` přehraje prohledání
truhly nebo mrtvoly (přikrčení, přehrabování a vstání; `--kneel 4` nechá postavu přehrabovat 4 s, jinak 2,5 s). Nástroj drží pravá ruka, ta je vidět
z pohledu `side2`. `--offhand torch` dá nástroj do levé ruky (pochodeň se ve hře drží vždy v levé). `--bow hand` dá luk do levé ruky (s `--anim bowShot` je vidět natažení tětivy a šíp), `--bow back` na záda. `--wear quiver` pověsí toulec na záda, `--arrows 2` nechá v něm dva šípy (jinak plný). `--focus hand|left|head` míří záběr na ruku nebo hlavu, menší `--zoom` je blíž (hodí se se
`--zoom 0.6`–`1`). U každé ruky se měří ohyb zápěstí od přímky předloktí ke kloubu prostředníku
a ohnutí čtyř prstů od ukazováku po malíček v mm (kladné hodnoty míří do dlaně). Do konzole
se ke každému snímku vypíše směr osy nástroje (y kladné = nahoru), výška jeho spodku
a vršku, odstup úchopu od kosti ruky a natočení hlavy: proti směru útoku, proti hrudi (nad 70° vypadá krk zlomeně),
sklon a naklonění k rameni. U čepelí při švihu přibude `ostří mimo směr` (0 = ostří jde napřed, 90 naplocho, 180 hřbetem). S `--offhand` přibude vzdálenost věci v levé ruce (s plamenem) od hlavy, pravé paže a zbraně. Výstup `tools/_temp/snimky-postava-<nástroj>-<scéna>-<pohled>.png`.
Snímek se fotí z posledního kroku, žádné vykreslení navíc, takže animace nepředbíhá ostatní výpočty
a časování odpovídá hře při jakémkoli `--frames` (do 16. 11. 2026 animace s počtem snímků předbíhala).

### Ladička úchopu (`capture/grip.html`)
Při běžícím dev serveru otevři `http://localhost:5174/tools/capture/grip.html`. Postava drží vybrané jídlo
nebo láhev z katalogu předmětů; posuvníky mění položku `food.hold` (poloha, natočení, zápěstí ve třech směrech, sevření prstů,
u lahví i místo ruky před pusou), časový posuvník zastaví pohyb v libovolné chvíli a kamerou jde volně
otáčet. Výsledek dole se zkopíruje a přenese do `src/data/catalogs/items.js`. Do katalogu sama nezapisuje.

### Ladička luku (`capture/bow.html`)
Při běžícím dev serveru otevři `http://localhost:5174/tools/capture/bow.html`. Postava drží luk v ruce
a stojí, jde, běží nebo střílí; posuvníky mění `grip` a `carry` u luku v `TOOL_TYPES` (kde je ruka, loket,
náklon luku, sevření prstů, posun a pootočení luku v pěsti). Výsledek dole se zkopíruje do `src/data/catalogs/items.js`.

## glb_measure.mjs

Změří GLB modely (rozměry, pivot, rozložení geometrie po dlaždici) a vypíše ASCII
heatmapu plus souhrn vertexů po stranách N/S/E/W. Slouží k odvození orientace
dlaždic — kde má dlaždice rameno cesty, stěnu cliffu nebo volný okraj.

```
node tools/glb_measure.mjs "public/assets/nature/paths" --pattern "^ground_path"
node tools/glb_measure.mjs "public/assets/nature/paths/ground_pathCorner.glb"
node tools/glb_measure.mjs "public/assets/nature/cliffs" --pattern "^cliff_" --json
```

Adresáře assetů ve hře drží `src/data/catalogs/assetPaths.js`.

## make_cliff_catalog.py

Vykreslí izometrický náhledový katalog cliff modelů do jednoho PNG — každý model
na čtverci půdorysu buňky, s kompasem (červená šipka = `+Z` = jih). Slouží k tomu,
aby se „co je co" nemuselo hádat: je vidět, vyplňuje-li model celou buňku, nebo
je to jen lem nalepený na hranu, a na které straně.

```
python tools/make_cliff_catalog.py
python tools/make_cliff_catalog.py --filter "^(block|top|half|cornerTop)$"
```

Výstup: `tools/_temp/cliff_catalog.png`.

## leafAtlas.mjs

Složí atlas listí pro koruny stromů z obrázků z Gemini se třemi trsy pod sebou na fialovém
pozadí. Vyřízne pozadí i jeho nádech na okrajích, najde tři trsy a každý vycentruje do vlastního
okna (trsy hledá jako samostatné ostrůvky, takže se smí v řádcích překrývat). Každý obrázek je jeden
sloupec atlasu; počet sloupců odpovídá `leafColumnsUv` v katalogu stromů.
Směr stopek (`leafStems`) se pak opíše z obrázků: okna jdou po sloupcích zdola nahoru.

```
node tools/leafAtlas.mjs public/assets/nature/textures/fig_leaf.png "_sources/fikovnik list 1.jpg" "_sources/fikovnik list 2.jpg"
```

## cutout_leaves.py

Vyřízne jednolité pozadí z fotografií listí a uloží PNG s průhledností. Slouží
pro sprity, které generátor obrázků umí jen s pozadím (typicky purpurovým):
barvu pozadí si vezme z rohů, udělá měkkou masku, potlačí barevný lem na okrajích
listů a ořízne prázdné okraje.

```
python tools/cutout_leaves.py tools/_temp/bush_*.jpg
python tools/cutout_leaves.py tools/_temp/*.jpg --out public/assets/nature/textures --size 768
```

Výstup: stejné názvy s příponou `.png` v cílové složce (výchozí
`public/assets/nature/textures`). Vstupní soubory patří do `tools/_temp/`.

## scatter/ — sázení drobností do mapy

Samostatné nástroje se společným základem (`scatter/base.mjs`). Každý
načte soubor mapy, spočítá terén stejným kódem jako hra
(`src/utils/terrainField.js`), takže všechno sedí na skutečný povrch, a nahradí
**jen svoje vlastní** věci. Ostatní dekorace na mapě nechá být a vyhýbá se
buňkám, kde už je výsledek jiného nástroje.

- `scatter/shells.mjs` — lastury kolem hladiny (dva tvary: vějířová a točená).
  Sází se tam, kde je buňka suchá nebo těsně pod hladinou a sousedí s vodou;
  nikdy ne na sousední buňky, aby nevznikaly hromady. Počet roste s délkou
  břehu, takže se nemusí nastavovat.
- `scatter/starfish.mjs` — hvězdice na dno v hloubce 0,5–4 m. Nikdy se nesází
  na suchou buňku; rozprostírají se po dně daleko od sebe.
- `scatter/corals.mjs` — korály na dno (aspoň 2 m hloubky). Počet shluků se
  počítá z velikosti mapy (jeden shluk na ~450 vodních buněk), každý shluk má
  4 buňky a na každé 8–14 kusů s náhodným posunem a měřítkem. Shluky se
  vybírají tak, aby byly co nejdál od sebe — rozprostřou se po celém dně.
- `scatter/fish.mjs` — hejna ryb po pásech hloubky (od 0,3 m u břehu po
  hloubku). Počet hejn se počítá z velikosti mapy (jedno hejno na ~170 vodních
  buněk) a poměr barev i hloubek zůstává. Část hejn krouží, část se toulá.
  Hejna se sázejí jen tam, kde je v okolí dost vody, aby ryby nevplavaly na souš.
- `scatter/flowers.mjs` — květiny na travnaté buňky (čtyři barvy, jedna až dvě
  na buňku, ve shlucích podle šumu).
- `scatter/stones.mjs` — kameny ke sběru rukou: obyčejné kameny náhodně po celé souši
  (`anywhere`), ostré kameny (pazourky) vedle kamenů a balvanů (jen na stejnou výšku, ne pod útes)
  a oba po dně jeskyní (patra −1 a −2). Nikdy do moře, jezer, řek, na obsazené buňky ani do
  4 buněk kolem staveb. Kolik čeho, je v `KINDS` nahoře v souboru. Výšku bere z podlahy buňky
  v mapě, terén nepočítá.
- `scatter/jungle.mjs` — věci ke sběru a podrost v džungli: klacky a houby po půdě džungle (houby
  častěji na buňce se stromem), spadané palmové listy kolem palem, kapradiny (víc vedle stromů),
  sleziníky u paty stromů a skupinky sloních uší (víc do tří buněk od vody). Podrost jde jen na
  volné buňky. Nahradí jen tyhle svoje věci **na půdě džungle**, jinde na ostrově je nechá. Jezera počítá jako hra
  (`fillLake`), takže jezero, které přeteče, nic neblokuje. Kolik čeho, je nahoře v souboru.
  Svítivé houby nesází; po ručních úpravách džungle by jeho nový běh přeházel i to, co bylo ručně upravené.
- `scatter/glowMushrooms.mjs` — svítivé houby jen na volnou půdu džungle (buňky se stromem smí). Rostou v koloniích,
  které vybírá šum, u stromů v kolonii hustěji, mimo kolonie jen vzácně. Jeden až dva shluky na buňku s posunem,
  natočením a velikostí. Stejná zakázaná místa jako `jungle.mjs` (`blockedGround` v `base.mjs`). Nahradí jen svoje houby.
- `scatter/wood.mjs` — dřevo ke sběru. Suché kmínky s kůrou (rovný a zlomený, dvě velikosti) do hustě zarostlých
  míst: buňky, kde je v okolí 5 × 5 buněk aspoň `DENSE` keřů, houštin a stromů. Vybledlé vyplavené dřevo (model
  zvětralé kulatiny, tři velikosti) jen na suchý písek pláže, řidčeji (`BEACH_CHANCE`, `BEACH_GAP`). Ne na buňku
  se stromem, houštinou, kamenem ani do 4 buněk kolem staveb. Nahradí jen svoje kusy na povrchu.
- `scatter/forage.mjs` — klacky, kameny, léčivé byliny, lesní a svítivé houby rovnoměrně po celém ostrově. Jako jediný nic
  nenahrazuje: jen dosadí, kde je v okolí míň, než na daný druh půdy patří (`GROUPS`, kusů na 1000 buněk), takže se smí
  pouštět opakovaně, třeba po přidání nové části ostrova. Houby jen k porostu, svítivé jen do džungle. Vynechá vodu,
  srázy, malé nedostupné plošinky a okolí staveb. `stones.mjs`, `jungle.mjs` a `glowMushrooms.mjs` by jeho kusy
  přeházely, po nich ho pusť znovu.
- `scatter/deadwood.mjs` — pařezy, padlé kmeny a velké větve ke stromům, zhruba jeden kus na `TREES_PER_PIECE` stromů
  v okolí. Také jen dosazuje, kde chybí. Druh vybírá podle půdy (`POOLS`), padlou palmu jen k palmám. Kolem každého kusu
  nechá volná sousední políčka, takže nezavře cestu, a kmen nepoloží na věc ke sběru.

```
node tools/scatter/corals.mjs --dry         # jen spočítá a vypíše, soubor nezmění
node tools/scatter/corals.mjs               # zapíše do src/data/maps/glade/map.json
node tools/scatter/fish.mjs cesta/map.json  # jiná mapa
```

Po zvětšení mapy se pouští v pořadí **shells → corals → fish** (každý další se
vyhne buňkám předchozího). Květiny a keře se pouští zvlášť, jen když je chceš
přesypat.

Budoucí úpravy břehu se dělají štětcem **Pobřeží** v editoru mapy, tyhle
nástroje jsou na první naplnění mapy nebo na přesypání po zvětšení.

## island.mjs — tvar velkého ostrova

Přeskupí velký ostrov do tří vrstev podle vzdálenosti od moře (pobřeží → nízká →
střední → plochý vrchol), na okrajích vrstev udělá skalní stěny a nasází na ně
stromy, kameny, houby a trávu podle pásma. Malý ostrov vedle nechává být.

Nástroj si sám najde velký ostrov: buňky u vody „ohryže", zbytek rozdělí na
souvislé kusy a každou pobřežní buňku přiřadí k nejbližšímu kusu. Nízká šíje mezi
ostrovy se tím rozdělí na půl a oba ostrovy zůstanou oddělené.

Kroky se pouštějí popořadě, každý zvlášť:

```
node tools/island.mjs --shape --dry    # jen vypíše, co by udělal
node tools/island.mjs --shape          # terasy (výšky po buňkách)
node tools/island.mjs --cliffs         # skalní stěny na okrajích teras
node tools/island.mjs --plants         # stromy, kameny, houby, tráva
```

Před prvním zápisem si drží zálohu v `tools/_temp/map-before-island.json`
(druhý běh ji nepřepíše). Cesta a okolí spawnu se netvarují, aby zůstaly
průchozí. Po každém kroku je potřeba **obnovit stránku** — editor mapy drží
mapu v paměti a přepsal by změny při uložení.

Kolik se čeho nasadilo, se počítá z výšky a vzdálenosti od moře; čísla
(hustoty, výšky vrstev, podíl skalních okrajů) jsou nahoře v souboru.


## Cliff assety — co je co

Zdroj: `public/assets/nature/cliffs/cliff_*_rock.glb`.
Buňka je široká 1.0 v X i Z (střed buňky = 0,0, hrana buňky = ±0.5). Ve hře se
modely zvětšují `scale: 2.0` (1 jednotka modelu = 2 jednotky světa).

### Bloky — samostatná hmota, vyplňují CELOU buňku (X −0.5..0.5, Z −0.5..0.5)

| asset | Y (výška) | význam |
| --- | --- | --- |
| `cliff_block` | 0..1.0 | plná kostka |
| `cliff_blockHalf` | 0..0.5 | půlblok |
| `cliff_blockQuarter` | 0..0.25 | čtvrtblok |
| `cliff_blockCave` | 0..1.0 | kostka s jeskyní |
| `cliff_blockDiagonal` | 0..1.0 | kostka s diagonálním lícem |
| `cliff_blockSlope` | 0..1.0 | rampa (přesah X −0.6..0.6) |
| `cliff_blockSlopeWalls` | 0..1.0 | rampa s bočnicemi |
| `cliff_blockSlopeHalfWalls` | 0..0.5 | půlrampa s bočnicemi |
| `cliff_steps` | 0..1.0 | schody (přesah Z −0.55..0.5) |
| `cliff_stepsCorner` | 0..1.0 | rohové schody |

### Lemy — deska nalepená na hranu `z+`, NENÍ to blok

Rozhodující: lemy mají Z jen `0.08`–`0.33 .. 0.50`, tedy leží u hrany buňky
`z = +0.5`, ale X mají přes celou buňku `−0.5..0.5`. **Lemy se proto umisťují do
středu buňky bez offsetu** — jejich geometrie už je vůči hraně buňky. Rotací se
natočí na požadovanou světovou stranu.

| asset | X | Z | Y | význam |
| --- | --- | --- | --- | --- |
| `cliff_top` | −0.5..0.5 | 0.23..0.50 | 0..1.0 | boční lem plné výšky (s trávou) |
| `cliff_half` | −0.5..0.5 | 0.08..0.50 | 0..0.5 | boční lem půl výšky |
| `cliff_large` | −0.5..0.5 | 0.08..0.50 | 0..1.0 | boční lem plné výšky, silnější |
| `cliff_cave` | −0.5..0.5 | 0.33..0.50 | 0..1.0 | lem s jeskyní |
| `cliff_waterfall` | −0.5..0.5 | 0.33..0.50 | 0..1.0 | lem s vodopádem |
| `cliff_waterfallTop` | −0.5..0.5 | 0.23..0.50 | 0..1.0 | lem s vodopádem nahoře |
| `cliff_rock` | −0.5..0.5 | 0.33..0.50 | 0..1.0 | lem (základní) |

### Rohové lemy — úzké v X i Z, sedí v rohu buňky

| asset | X | Z | Y | význam |
| --- | --- | --- | --- | --- |
| `cliff_corner` | −0.50..−0.33 | 0.33..0.50 | 0..1.0 | rohový lem (úzký) |
| `cliff_cornerTop` | −0.50..−0.23 | 0.23..0.50 | 0..1.0 | rohový lem s trávou |
| `cliff_cornerLarge` | −0.50..−0.08 | 0.08..0.50 | 0..1.0 | velký rohový lem |
| `cliff_halfCorner` | −0.50..−0.08 | 0.08..0.50 | 0..0.5 | rohový lem půl výšky |

Rohové lemy mají geometrii v rohu `(−X, +Z)`, tedy v **jihozápadním (JZ)** rohu buňky
(`−X` = západ, `+Z` = jih). Při `rotation.y = π/2 · r` se roh posune takto:

| rotace | roh buňky, kde lem stojí |
| --- | --- |
| 0 | JZ (`−X, +Z`) |
| 1 | JV (`+X, +Z`) |
| 2 | SV (`+X, −Z`) |
| 3 | SZ (`−X, −Z`) |

Rohový lem stojí **na buňce diagonálně od valu** (nízká/prázdná buňka v diagonále),
a míří do toho **rohu buňky, který je nejblíž valu** — doplňuje tak bočnici valu
v jeho vnějším rohu. Rohy staví `buildRidgeCorners` (běží po `buildRidgeFlanks`):

1. Projde buňky valu (`ridgeLevels`), výška **≥ 1** (i metrové valy mají rohy).
2. Pro každou projde `DIAG_SIDES` — hledá diagonálního souseda **nižšího** než buňka
   (`neighbour < height`), s rozdílem **≤ 2**.
3. Buňka rohu se přeskočí, když je v `rampCells` nebo když už na ní stojí lem
   (`flankCells`) — roh a lem na jedné buňce se nikdy nepřekrývají.
4. `flankStack(neighbour, height)` určí vrstvy jako u lemů; `cliff_top` se mapuje
   na `cliff_cornerTop`, `cliff_half` na `cliff_cornerHalf` (`cornerKey`).
5. Buňka valu se 3 diagonálními valy dostane 3 rohy (roh valu má 3 hrany) —
   to je správně, ne chyba.

### Klíčová tabulka: směr diagonály → rotace rohu

Rozhodující je, že hmota rohu musí ležet na té straně buňky, kde je val.
Pro buňku `C` a val na diagonále `C + (dx, dz)` platí:

| směr valu od buňky | `(dx, dz)` | `DIAG_SIDES.dir` | roh buňky, kam jde hmota |
| --- | --- | --- | --- |
| JZ | `(−1, +1)` | 2 | SV (`+X, −Z`) |
| JV | `(+1, +1)` | 3 | SZ (`−X, −Z`) |
| SV | `(+1, −1)` | 0 | JZ (`−X, +Z`) |
| SZ | `(−1, −1)` | 1 | JV (`+X, +Z`) |

Pozor: `dir` je **otočený o 180°** proti směru valu — hmota rohu leží na hraně
přivrácené k valu, proto `JZ` val → `SV` roh atd. Když se `dir` nastaví ve směru
valu (0,1,2,3), rohy sedí na opačné straně buňky a objeví se jich dvakrát tolik
(dva na každý roh valu) — což je přesně chyba, která se tímhle pořadím opravila.

Ověřeno na testovacím bloku 2×2 (`(5,−5)`, `(6,−5)`, `(5,−6)`, `(6,−6)`,
výška 1): vzniknou **přesně 4 rohy** `cliff_cornerHalf` na buňkách
`(4,−4)` rot 2, `(7,−4)` rot 3, `(4,−7)` rot 1, `(7,−7)` rot 0 — každý hmotou
ke svému rohu valu. Na celé mapě 86 rohů, všechny hmotou nad vyšším sousedem,
0 rohů ve vzduchu a 0 rohů na buňce lemu.

`cliff_cornerHalf` = `cliff_halfCorner_rock.glb` (výška 1) v katalogu dekorací,
`cliff_cornerTop` = `cliff_cornerTop_rock.glb` (výška 2). Rohy jsou stejně jako
lemy **neblokovací** (`blocks = false`) a jejich buňky se rezervují v `occupied`.

Rohy v `buildBorderCliffs` **nejsou** — dřív se stavěl `cliff_cornerTop` přímo na
rohovou buňku valu, ale ta je vyplněná `blockStack`em, takže roh skončil zanořený
uvnitř plného bloku a nebyl vidět. `buildBorderCliffs` proto staví jen `blockStack`
a rohy řeší `buildRidgeCorners` na diagonálních buňkách valu.

### Maximální rozdíl výšky 2

Bočnice i rohy se staví **jen když je rozdíl výšek ≤ 2** (`height - neighbour > 2`
se přeskakuje). Bez toho vznikaly na prudkých stupních, kde soused chybí úplně
(`neighbour = 0`, val 4), dva kusy `flankStack` visící ve vzduchu. Rozdíl 2
odpovídá jednomu dvousloupcovému `cliff_top` — víc už se nedá poskládat.

### Díra (prohlubeň) kolem cesty

Val se nestaví v pásu `PATH_GAP` (4) buněk kolem cesty — vznikne průchod, ne
soutěska. Dvě věci dělá `PATH_GAP`:

1. **Vyhloubení** — `surfaceHeight(cx, cz, limit, carve, pathCells)` odečte od
   výšky `carve - distance`, kde `distance` je Chebyshevova vzdálenost buňky od
   nejbližší buňky cesty. Těsně u cesty (`distance = 0`) je výška o `carve` nižší,
   o `carve` buněk dál už beze změny → dlaždice k cestě **plynule klesají**,
   nevzniká stěna.
2. **Přeskočení** — `buildBorderCliffs` v pásu `inGap` buňky vůbec nestaví
   (`PATH_GAP` buněk od cesty a blíž) a `hillCells` tam taky nesází.

`pathDistance(cx, cz, pathCells, maxDist)` počítá Chebyshevovu vzdálenost
(8 sousedů, `max(|dx|, |dz|)`), takže díra je čtvercová, ne kosočtvercová.
Stejné `carve`/`pathCells` dostává i `rampPlan`, aby schody seděly na snížené
dlaždice, a `ridgeLevels` je čte z postavených dlaždic — lemy i rohy valu se
proto samy přizpůsobí novým výškám.

`PATH_GAP = 4` je zvolený proto, že **na krajní hraně mapy** (kde val začíná
hned u okraje) je díra o buňku užší než uvnitř — s hodnotou 3 zůstával na kraji
val výšky 2 hned vedle cesty, se 4 je odstup 3 buňky a svah pozvolnější.
Na krajní hraně zůstává díra **jen v buňkách cesty** (`cx = 1` na severu) —
okrajový val je jinde neporušený, takže hráč nevidí „do prázdna".

### Cesta

`buildPath` vede cestu od severního okraje (`cz = −limit`) lomem k mýtině:

- `bendCx = clearingCenter.cx − 2`, `bendCz` uprostřed trasy (clampnutý, aby
  lom zůstal aspoň 2 buňky od obou konců),
- `endCz = clearingCenter.cz − PATH_CAMP_GAP` (3) — cesta končí **3 buňky před
  kempem**, ne na okraji mýtiny (`clearingRadius = 8`), takže dojde až k táboru.

### Vodopád a jezírko

`buildWaterfall` (běží jako poslední v `buildGladeLayout`, po lese a detailech)
přidá jeden vodopád s jezírkem a odtokovou řekou. Místo hledá `waterfallSite`:
buňka valu s výškou **≥ 3**, jejíž soused **směrem dovnitř mapy** (`|nx| ≤ |cx|`
a `|nz| ≤ |cz|`, aspoň jedna ostrá) má výšku **0** a ještě o buňku dál je taky
nula. Kandidáti se seřadí (nejvyšší val, pak podle `cz`, `cx`, `dir`) a bere se
**první** — deterministicky.

Katalogové klíče (`cliff_waterfall`, `cliff_waterfallTop`, `river_*`) jsou
v `decorations.js`:

1. **Stěna valu.** Buňka valu (`site.cx,cz`) zůstává — je to hmota, ze které
   vodopád padá. Na sousední buňku (`site.nx,nz`) se nasype `blockStack(height)`
   (plný val, `blocks = true`), takže vodopád **není lem ve vzduchu** — má pod
   sebou i za sebou pevný blok. `blockStack` **nesmí** nahradit buňku valu,
   jinak vodopád zůstane viset (to byla první chyba).
2. **Vodopádový líc.** Na tutéž buňku se posadí `cliff_waterfall` pro každý metr
   stěny (`liftY = 0..height−1`) a **koruna** `cliff_waterfallTop` na
   `liftY = height`. Lemy mají stejnou geometrii jako `cliff_top` — jsou to
   bočnice valu s vodopádovým lícem, jen `blocks = false`.
3. **Jezírko.** Pod pádem je obdélník 3 × 3 buněk (`river_*` dlaždice,
   `liftY = 0.01`). Buňky na valu a na cestě se vynechají. Na hladině se
   náhodně objeví **lekníny** (`lily_large`/`lily_small`, ~35 % buněk).
4. **Řeka.** Z jezírka vede tok 3–4 buňky dál od valu (`sz += 1`), dokud nenarazí
   na val, cestu nebo okraj mapy; poslední buňka dostane `river_end`
   (uzavřený konec). Tok se přeruší, neohne.
5. **Tvary.** `riverShapeAt` vybere dlaždici podle ortogonálních sousedů: 0 =
   `river_tile`, 1 = `river_side`, 2 naproti sobě = `river_straight`, 2 vedle
   sebe = `river_corner`, 3+ = `river_cross`. Rotace je index souseda v `ORTHO`
   (`S, V, J, Z`). Buňka stěny valu se do `waterKeys` počítá taky, aby horní
   dlaždice věděla, že od ní voda přitéká.
6. **Mech.** Přes hranu valu nad vodopádem visí `hanging_moss` (rotace otočená
   dovnitř, `liftY = height − 0.5`).
7. **Blokace.** Buňky jezírka a řeky se přidají do `blocked` (radius 0.85),
   buňka stěny valu (radius 1.2) taky — hráč nestojí ve vodě ani na vodopádu.

Katalog nabízí i další vodní dlaždice (`river_open` — hladina bez břehů,
`river_bank` — zatáčka s břehem, `river_rocks` — kamenitá hladina), které
`buildWaterfall` zatím nepoužívá; jsou připravené pro ruční rozvržení v editoru.

Vodopád i jezírko potřebují **volný prostor** — jinak by je zakryl strom nebo
kámen. Proto `buildWaterfall` vrací i `remove` (množina buněk: stěna valu,
jezírko, řeka) a `buildGladeLayout` z ní vyfiltruje `decorations` i `blocked`,
než vodopád a vodu přidá.

Vodopádové lemy **nejsou** v `ridgeLevels` — proto je validační kontrola
„lem nevisí" musí vynechat (`cliff_waterfall*` záměrně visí na stěně valu,
koruna sedí na vršku).

### Jak se staví bočnice valu

### Diagonály a přechody — přesahují buňku

`cliff_diagonal` (X −0.50..0.67, Z −0.67..0.5), `cliff_topDiagonal` (X −0.50..0.77, Z −0.77..0.5).

### Rotace

Engine staví dekorace přes `anchor.rotation.y = (Math.PI / 2) * rotation`.
Naměřená konvence (Babylon `Matrix.RotationY`) — kam míří hrana `+Z` modelu:

| rotation | hrana `+Z` míří na | světová strana |
| --- | --- | --- |
| 0 | +Z | jih |
| 1 | +X | východ |
| 2 | −Z | sever |
| 3 | −X | západ |

Protože lem má geometrii na hraně `+Z`, platí: **lem s rotací `r` kryje stranu,
na kterou při rotaci `r` míří `+Z`.** Mapování světová strana → rotace:
**jih → 0, východ → 1, sever → 2, západ → 3.**

### Jak se staví bočnice valu

Buňka je 2×2 světa (`CELL_SIZE = 2`), anchor stojí ve středu buňky. Blok vyplňuje
celou buňku (`x` i `z` ±1 od středu). Lem má hmotu i líc **uvnitř** své buňky
(jeho `z` rozsah `0.23..0.50` nikdy nepřeleze hranu buňky `z = +0.5`).

Z toho plyne jediné správné umístění:

1. **Lem stojí na buňce SOUSEDA**, ne na buňce valu. Kdyby stál na buňce valu,
   jeho hmota by byla uvnitř bloku a nebyl by vidět.
2. **Rotace = `side.dir`** (směr od valu k sousedovi). Tím líc lemu míří **zpět
   k valu** a hmota lemu je v prázdné buňce za hranou valu — tedy vidět.
3. **Lem kryje jen schod mezi výškou souseda a výškou valu** (`flankStack`):
   `lift` začíná na výšce souseda, ne na 0. Dvousloupcový `cliff_top` (výška 2),
   zbytek `cliff_half` (výška 1) — dokud se nedosáhne výšky valu.

Když by lem začínal na `lift 0` na buňce valu, byl by zanořený v bloku a nebyl by
vidět — to byla původní chyba.

**Výšky se čtou ze skutečných `cliff_level*` dekorací, ne z `solidCells`.**
Valy vznikají na dvou místech (`buildBorderCliffs` a `hillCells`) a obě používají
stejné klíče (`cliff_levelHigh` = 2, `cliff_levelMid` = 1). Proto si
`buildRidgeFlanks` projde už hotové `decorations` a sestaví si výškovou mapu sám
(`liftY + 2` pro `cliff_levelHigh`, jinak `liftY + 1`). Díky tomu sedí i lemy na
vnitřních vyvýšeninách valu a nikde nezůstane plně zanořený lem.

**Kopce (`hillCells`) mají jen dvě vrstvy** — `open <= 1` (vnitřek a jeden
soused) je `cliff_levelHigh` (2 m), `open >= 2` (okraj) je `cliff_levelMid`
(1 m). Dřív měly okrajové buňky `cliff_levelLow` (`cliff_blockQuarter`, 0,5 m),
což dělalo půlmetrové dlaždice na úpatí kopců; tenhle klíč je zrušený a
v katalogu už není.

Lemy se generují **všude, kde je odhalená stěna** (žádný náhodný filtr).
Chráněné jsou jen buňky s rampou/schody (`rampCells`), aby lem neprorazil schod,
a buňky s rohovým lemem, aby se dva lemy nepřekrývaly. Duplicity se řeší přes
`placed` (klíč `cx,cz,dir,lift`).

**Lemy NEJSOU blokovací — jsou jen vizuální.** Do `layout.blocked` se nepřidávají
(blokují jen valy a dekorace). Aby ale hráč nenarazil do neviditelné stěny,
`buildRidgeFlanks` si buňky lemů **zarezervuje v `occupied`** — tím zabrání tomu,
aby na stejnou buňku postavil `buildRimProps` / `buildForest` / `buildGroundDetails`
kus dekorace, který blokuje (radius 0.9). Bez té rezervace stálo 202 lemů na
blokované buňce bez valu, což v hře vypadalo jako neviditelná kolize u bočnice.




## prepareAnimations.mjs, prepareBasket.mjs, prepareCrab.mjs, prepareCreatures.mjs, prepareHut.mjs, prepareShelter.mjs, prepareMeat.mjs, prepareRocks.mjs, prepareRoof.mjs, bl_rocks.py, bl_decimate.py, bl_hut.py — příprava modelů z Meshy

Převedou stažené modely z `_sources/` do podoby pro hru. Kameny a zjednodušení potřebují Blender
(cesta je nahoře v `prepareRocks.mjs`).

```
node tools/prepareBasket.mjs    # goblinský koš s víkem do public/assets/props/goblin_camp (koš a víko jsou dva soubory z Meshy, zjednodušené remeshem v Meshy; víko zploští a posadí na okraj jako samostatný kus basket_lid)
node tools/prepareCrab.mjs      # krab do public/assets/nature/crab
node tools/prepareAnimations.mjs [téma]   # knihovna animací lidských postav do public/assets/animations/humanoid (témata a seznam animací nahoře v nástroji, zdroje v _sources/castaway; s tématem, např. `craft`, sestaví jen to; chybí-li zdroj v _sources, vezme pohyby z hotového souboru tématu ve hře a kostru z modelu ve hře, takže nová animace se dá přidat i bez původních stažených souborů; u zdroje jiné postavy z Meshy { retarget: true } převede pohyby přes klidovou pózu) a model trosečníka bez animací
node tools/prepareCreatures.mjs [druh]  # potvory z Meshy (hryzokrysa, goblinka, válečník) do public/assets/creatures/<druh> (kostra a animace zůstanou, textura 1024 px WebP, z animací pryč měřítko a posuny kostí mimo kořen; nepoužité animace vyřadí `dropAnimations` u druhu)
node tools/prepareMeat.mjs      # syrové a pečené maso do public/assets/props/meat (stlačené na tloušťku steaku, kostí dolů, délka 1)
node tools/prepareRocks.mjs     # kameny do public/assets/nature/rocks
node tools/prepareRoof.mjs      # došková střecha srubu do public/assets/props/cabin_roof
node tools/prepareHut.mjs       # goblinské chýše do public/assets/props/goblin_hut (bl_hut.py smaže podlahu, změří tvar stěny do src/data/catalogs/hutWalls.json, rozřízne na spodek a vršek ve výšce hut.model.cut a zjednoduší; šířka, protažení a zezelenání z katalogu staveb)
node tools/prepareShelter.mjs   # rybářský přístřešek do public/assets/props/fishing_shelter (bl_hut.py rozřízne na spodek a střechu ve výšce leanTo.model.cut, podlahu nechá; otočí otevřenou stranu k +X, zvětší na délku z katalogu, výšku protáhne o stretch, a vypíše tvar podlahy, střechy a stěn, který se opíše do leanTo.shape)
node tools/prepareVines.mjs     # popínavky srubu (vine_wall, vine_hang) do public/assets/nature/plants
node tools/prepareFlowers.mjs [jméno]  # drobné rostliny (heliconia, bromeliad, fern_meshy, fern_nest, elephant_ear_a, elephant_ear_b, tree_liana, flowers_daisy, flowers_meadow) do public/assets/nature/plants, zjednodušené na počet trojúhelníků ze seznamu nahoře; se jménem jen ta jedna
node tools/prepareTrees.mjs     # stromy džungle (fig, palm_cluster, thicket_a, thicket_b) do public/assets/nature/plants: bez ulétlých kousíčků větviček, zjednodušené, jen textura barvy
node tools/prepareItems.mjs     # předměty z inventáře (vejce, provázek, lano, bylina, krunýř, ostrý kámen, sekera, misky, prkna…) do public/assets/props/<předmět>
node tools/prepareItems.mjs plank_a plank_b   # jen vyjmenované předměty
```

`prepareItems.mjs` má nahoře seznam předmětů: zdroj, velikost v metrech (delší vodorovný rozměr)
a `turn` (`side` položí model na bok, `flat` naplocho). Model postaví na zem se středem v nule.
`folder` dá víc předmětů do jedné složky (oba tvary prkna do `props/plank/`), CREDITS v ní pak drží řádek za každý.
S `hold` ho postaví vestoje jako zbraně do ruky: rukojeť dole na ose, délka 1.
Provázek a lano berou ze `_sources/` kopie `…_opraveno.glb` s ručně dobarvenou texturou.

Ikona předmětu z hotového modelu: `bl_icon.py` vyrenderuje šikmý pohled na průhledném pozadí,
pak se ořízne na 256 × 256 a uloží do `public/assets/ui/items/`:
`blender --background --factory-startup --python tools/bl_icon.py -- '{"src": ..., "out": ..., "size": 512}'`
(volitelně `yaw` a `pitch` ve stupních).
Léčivé lektvary: `bl_potion.py` vyrobí celý model i s obrázkem (tvar a barvy ve skriptu, žádná předloha).
Velikosti `small`, `medium`, `large` jsou soubory `potion_red_small.glb`, `potion_red.glb`, `potion_red_large.glb`; cesty zadávej celé:
`blender --background --factory-startup --python tools/bl_potion.py -- '{"out": "C:/.../public/assets/props/potion/potion_red_small.glb", "size": "small"}'`
Lektvary od Morgany: `"color": "blue"` s velikostí `medium`, `"green"` s `cone` a `"violet"` s `shoulder` (tvary podle lahviček na její poličce).
Láhev na vodu: stejný skript se `"size": "bottle"` a `"fill": "water"` nebo `"empty"`, soubory `water_bottle.glb` a `water_bottle_empty.glb` v `public/assets/props/water_bottle/`. Nápoje v téže láhvi: `"juice"`, `"tea"` a `"grog"`.
Vařená jídla (guláš, polévky, smaženice, špíz, koláč…): `bl_food.py` postaví modely i s texturou, misku bere z `coconut_bowl.glb`. S `only` jen vyjmenovaná, s `out` do jiné složky:
`blender --background --factory-startup --python tools/bl_food.py -- '{"props": "C:/.../public/assets/props", "only": ["meat_stew"]}'`
Kořist z tvorů, runový kámen, kapitánova stránka, prsteny a pojmenované amulety: `bl_loot_icons.py` postaví a vyfotí jen ikony (model do světa nemají), za cestou jde vypsat jen některé klíče:
`blender --background --factory-startup --python tools/bl_loot_icons.py -- "C:/.../public/assets/ui/items" toad_gland sand_shell`
Šátek starého piráta a kostra v majáku se stejným šátkem: `bl_scarf.py` vyrobí obojí, šátek mu na krk připevní `prepareCreatures.mjs`
(`blender --background --factory-startup --python tools/bl_scarf.py -- <kořen projektu>`).

Rybaření: `bl_fishing_rod.py` vyrobí modely prutu a splávku
(vše vlastní tvary ve skriptu). Držení prutu vyfotí `node tools/capture.cjs player fish --motion idle` (také `cast`, `fight` a další z `ROD_MOTIONS`).
Zlaťáky: `bl_coins.py` z jednoho modelu mince poskládá samostatnou minci a tři hromádky (`gold_one`, `gold_small`, `gold_medium`, `gold_large`)
do zadané složky, rovnou 256 × 256:
`blender --background --factory-startup --python tools/bl_coins.py -- '{"src": ..., "out": "public/assets/ui/items"}'`
Od kolika kusů se která ukazuje, je v katalogu předmětů (`stackImages`).
Svitky kouzel: `node tools/scrollIcons.mjs` vyfotí prázdný svitek (model z `read.hold` předmětu) a do listu
nakreslí prstenec run a znak v barvě inkoustu kouzla (`ink` ve `spells.js`); udělá ikonu každému předmětu s `kind: 'scroll'`.
Nový svitek tak potřebuje jen záznam v katalogu a `image` s názvem předmětu. Blender bere z proměnné `BLENDER`.

Obrázek prken (`public/assets/nature/textures/planks_meshy.jpg`, podlahy, paluby, most, nábytek, dřevěné cesty)
se skládá z modelů prken z Meshy: `bl_topview.py` vyfotí každý model přesně shora jen s barvou do
`tools/_temp/planks/p1–p5.png` (`'{"src": ..., "out": ..., "pxPerMeter": 2500}'`), pak `node tools/plankAtlas.mjs`
z nich složí 12 prken vedle sebe, navazujících nahoře i dole. Které prkno je odkud, je v `COLUMNS`; `TONE`,
`KEEP_TONE` a `MAX_SPREAD` drží prkna v jednom tónu, aby nevznikla šachovnice.
Obrázek lana (`rope_meshy.jpg`, lana mostu a vraku) stejně: `bl_topview.py` vyfotí rovné lano do
`tools/_temp/rope/rope.png` (`pxPerMeter` 3000), `node tools/ropeTexture.mjs` z prostředního pruhu složí čtverec,
který navazuje po délce i dokola (prameny pokračují po šikmině). `STRAND` je rozestup pramenů na fotce v pixelech,
`START` místo na fotce mezi ovázanými konci. Velikost obrázku na laně ve hře je `ROPE_TEXTURE_TILE` v `assetPaths.js`.
Kulatiny (`log_meshy`, stěny srubu, vrak, lavičky) a kmínky goblinských chýší (`pole_meshy`): `bl_topview.py`
do `tools/_temp/logs/log.png` a `pole.png`, pak `node tools/logTexture.mjs`. Dokola skládá pruhy z náhodných míst
po délce (vlákna běží dál), přidá obrázek nerovností (`_normal`) spočítaný z jasu. V `LOGS` je pro každý zdroj
`span` (čistá část bez konců), `grow` (kolikrát zvětšit kresbu) a `tile` (kolik metrů kulatiny je jeden obrázek,
má sedět s `tile` ve stavbě); `GLARE` ztlumí světlé pahýly větviček.

Ještěrka, motýl, vážka, žába (sedící i ve skoku), netopýr (visící i letící), papoušek a racek (sedící i letící) nemají předlohu, `bl_wildlife.py` je celé postaví, zapeče barvy a vyfotí.
Tvar i barvy jsou ve skriptu. Hotové soubory zkopíruj do `public/assets/nature/lizard/`, `public/assets/nature/butterfly/`, `public/assets/nature/dragonfly/`, `public/assets/nature/frog/`, `public/assets/nature/bat/`, `public/assets/nature/parrot/` a `public/assets/nature/gull/`:
`blender --background --factory-startup --python tools/bl_wildlife.py -- tools/_temp/wildlife lizard butterfly dragonfly frog bat parrot gull`

Luční květiny (kopretina, žlutý trs, ibišek, korálové zvonky) staví celé `bl_flowers.py`. Barvy jsou v bodech modelu, obrázek nemají.
Hotové `flower_*.glb` zkopíruj do `public/assets/nature/plants/`:
`blender --background --factory-startup --python tools/bl_flowers.py -- tools/_temp/flowers`

Kvakoun (`poison_toad`) má z Meshy srostlou tlamu. `bl_toad_jaw.py` ji rozřízne podél rýhy mezi pysky (čára řezu
je změřená na tomto modelu, `FRONT_*` a `CORNER_*` nahoře), kolem tlamy zjemní trojúhelníky, okraj pysků vyhladí,
spodní čelisti přidá kost `jaw` a dovnitř tmavou výplň a uloží `_sources/poison_toad_jaw.glb` bez animací:
`blender --background --factory-startup --python tools/bl_toad_jaw.py -- '{"src": "_sources/Meshy_AI_Remeshed_Horned_Toad_10k_20261220_animate (1).glb", "out": "_sources/poison_toad_jaw.glb"}'`
(s `"preview": "tools/_temp/jaw_", "target": [0, -0.38, 0.85], "view": [0.8, -1, 0.12], "scale": 0.55, "angles": [["open", 25]]`
k tomu vyfotí tlamu otevřenou o zadané stupně). Animace a klidovou polohu kostí mu pak vrátí `prepareCreatures.mjs`
z původního souboru (`rigFrom`): Blender při uložení posune kostru i tvar o výšku kořene, nástroj to srovná.

`prepareRoof.mjs` bere rozměr střechy z katalogu staveb (`roof.length`, `roof.width`) a ztmaví došky
(`COLOR` nahoře v souboru).

`prepareRocks.mjs` pouští Blender se skriptem `bl_rocks.py`, který sady kamenů rozřeže
a poskládá. Rozměry kamenů, které dřív stavěl recept, bere z `rock_recipes.json`.
Mezivýsledky ukládá do `tools/_temp/rocks_raw` a při každém běhu je přepíše.
`bl_decimate.py` zjednoduší model v Blenderu (použito na hnízdo):
`blender --background --factory-startup --python tools/bl_decimate.py -- '{"src": ..., "out": ..., "ratio": 0.15}'`.
`simplifyModel.mjs` zjednoduší model bez Blenderu a zjednodušuje i přes švy textury
(liány na útesech: podíl 0,25, odchylka 0,02; po `prepareVines.mjs` pustit znovu):
`node tools/simplifyModel.mjs <vstup.glb> <výstup.glb> 0.25 0.02`.

## checkConsole.cjs

Otevře hru na běžícím dev serveru ve skrytém prohlížeči, přesune hráče do jeskyně
a vypíše chyby a varování z konzole i materiály s příliš malým balíkem hodnot.

```
node tools/checkConsole.cjs
```
