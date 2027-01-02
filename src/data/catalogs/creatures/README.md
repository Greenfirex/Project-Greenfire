# Tvorové — jak postavit novou potvoru

Manuál k jedné věci: co všechno musí nový tvor mít, aby ho hra vzala za svůj.
Obecné věci (spawn, stavy, ikony, obrysy, ukládání) drží systém tvorů a o kostech
nic neví. Vzhled, animace a čísla chování patří do souboru tvora.

```
src/data/catalogs/creatures/
  index.js            registr: které tvory hra zná + pomocné funkce
  sandDevil.js        písečný běs — vzor (zahrabání, útok nohama, reakce na ránu)
  snappingTurtle.js   kajmanka — vzor pro model bez použitelných jmen kostí
  koaTiki.js          Koa'tiki — vzor pro dvounohého tvora s otevíratelnou čelistí
  gnawRat.js          hryzokrysa (gnaw_rat) — vzor pro tvora s hotovými animacemi z Meshy smíchanými s pohybem z kódu
  wildBoar.js         divoké prase (wild_boar) — totéž bez úprav nohou z kódu; dva útoky z animací, výška zvlášť pro každý okamžik animace (`lift`)
  poisonToad.js       Kvakoun (poison_toad) — skok z animace podle ušlé cesty, plivání kapky jedu, tlama s kostí `jaw` rozříznutá v Blenderu
  goblinRig.js        společný rig goblinů a nemrtvých (pohyb, klid, varování, sražení, spánek, zbraň a jídlo vsedě) a GOBLIN_BASE
  goblinHuntress.js   goblinka lovkyně — foukačka, střelba na dálku, ustupování
  goblinWarrior.js    goblin válečník — kopí, bodnutí z animace, odvážný (daleko od domova)
  goblinShaman.js     goblin šaman — hůl, ohnivý šíp z animace kouzla, pomalý (dlouhé vstávání)
  undeadRig.js        společné věci nemrtvých: UNDEAD_BASE a úchop obouručního meče a kuše
  bonePieces.js       na jaké kusy se kostlivec při smrti rozdělí: kosti nebo dvě půlky (čte hra i tools/prepareCreatures.mjs)
  boneRubble.js       smrt strážce: pád a dopad jednotlivých kostí
  bodySplit.js        smrt střelce: trup sklouzne z pasu, nohy se složí až po něm
  skeletonWarrior.js  Kostlivec strážce (skeleton_warrior) — obouruční meč na zádech, dva údery shora, nedá se srazit
  skeletonCrossbowman.js  Kostlivec střelec (skeleton_crossbowman) — kuše, po každé ráně ji nabíjí; zblízka nebije, při smrti se rozpůlí
  lich.js             Lich (lich) — mrazivý šíp, Ledový hrob, Magická zbroj, zblízka dráp
  caveSpider.js       Jeskynní pavouk (cave_spider) — osm nohou z kódu, kousnutí s jedem, útok předníma nohama, dvě náhodné smrti
  spiderLegs.js       krok pavouka: došlap přibitý ke světu, střídání nohou, ohnutí nohy k došlapu
  spiderDeath.js      obě smrti pavouka (převrácení přes hlavu na záda, podlomené nohy)
src/systems/creatures/creatureSystem.js   obecné: spawn, stavy, ikony, obrysy, ukládání
src/utils/creatureMarker.js     vykřičník a otazníky nad hlavou (společné všem)
src/utils/proceduralRig.js      společné pomocníky pro rigy (kosti, osy, otáčení)
public/assets/creatures/<kind>/ model + CREDITS.txt
```

## Checklist nové potvory

1. Model do `public/assets/creatures/<kind>/` + `CREDITS.txt` (odkud model je a jaká licence).
2. Soubor `src/data/catalogs/creatures/<jménoTvora>.js` (jméno souboru je ve tvaru `snappingTurtle.js`, `kind` v datech `snapping_turtle`): hlavička (1–3 řádky), import `ASSET_DIRS`,
   rig (nebo `rig: null`) a data podle tabulky níž.
3. Řádek do `index.js` (import + položka v `CREATURE_TYPES`).
4. Zvuky: soubory do `public/assets/audio/creatures/<druh>/`, záznam do seznamu klipů a do `CREDITS.txt`.
5. Zapsat tvora do mapy (mapa určuje, kdo ve hře existuje; hra tvory nedoplňuje).
6. Portrét do bestiáře: `node tools/capture.cjs <kind> idle --portrait 1` (běžící dev server).

Spawn, ikony, obrysy, tooltip, stopy i ukládání pak fungují samy.

## Data tvora

Povinné je to, co systém čte bez náhrady. „Když chybí" říká, co se stane, když pole vynecháš.

| Pole | Co dělá | Když chybí |
|---|---|---|
| `label` | jméno do konzole a do jmen uzlů | povinné |
| `model` | cesta ke GLB | povinné |
| `rig` | trojice `build` / `pose` / `summary` (a nepovinné `busy`), nebo `null` | `null` = model bez animace |
| `sounds` | klíče zvuků (`alert`, `charge`, `bite`) | tvor je němý |
| `length` | délka těla ve světových jednotkách (buňka = 2); model se na ni normalizuje | 1 |
| `scale` | dodatečné měřítko nad `length` (1 = beze změny) | 1 |
| `yawOffset` | pootočení modelu, který nekouká na +Z | 0 |
| `outlineSkip` | jména materiálů modelu, které nedostanou obrys zvýraznění (vnitřek tlamy by jinak prosvítal červenými tečkami) | žádné |
| `groundOffset` | výška nejnižšího bodu modelu nad zemí (v jednotkách modelu) | 0 |
| `walkSpeed` | rychlost chůze ve světových jednotkách za sekundu | povinné |
| `chaseBoost` | násobek rychlosti v boji (honička) | 1 |
| `stalk` | `{ range, speed }`: po kousnutí se do vzdálenosti `range` plíží rychlostí `speed`, dokud nemůže kousnout znovu | nic |
| `turnRate` | jak rychle se otáčí (radiány za sekundu) | povinné |
| `aggroRange` | od jaké dálky si tě všimne | povinné |
| `chargeRange` | od jaké dálky rovnou útočí; dál jde nejdřív varování | povinné |
| `alertSeconds` | rozsah `[min, max]`, jak dlouho varuje; v půlce zaskřečí podruhé | `[5, 6]` |
| `noWarning` | `true` = žádné varování, rovnou boj | `false` |
| `damageType` | typ poškození (`piercing`, `slashing`, …) proti resistitám hráče | žádný |
| `biteRange` | na jakou dálku dosáhne; `0` = zblízka nikdy nebije | povinné |
| `biteArc` | úhel výseče kousnutí ve stupních; hráč mimo ni uhne | 90 |
| `regenPerSecond` | kolik životů za sekundu se doplňuje v klidu. Během boje a hledání cíle se divocí tvorové nehojí. Návrat do revíru, spánek hráče a léčení postav při lovu mají vlastní pravidla | 0 |
| `biteLunge` | o kolik metrů tvor na konci nápřahu vyrazí vpřed | 0 |
| `lungeGap` | o kolik metrů dřív se výpad zastaví před hráčem (tvor se zbraní nemá lézt až k němu) | 0 |
| `biteWindup` | jak dlouho se napřahuje, než rána padne | povinné |
| `biteCooldown` | pauza mezi útoky | povinné |
| `biteRecover` | jak dlouho se po ráně zotavuje | povinné |
| `confusedSeconds` | jak dlouho tápe, když tě ztratí | 1,4 |
| `searchShare` | jakou část cesty k místu, kde tě viděl naposledy, při hledání ujde (pomalí tvorové méně) | 0,5, při úplné ztrátě 1 |
| `roamRadius` | jak daleko od domova se toulá | 0 = stojí na místě |
| `slopeTilt` | jak moc se tělo nakloní podle svahu (1 = celý sklon pod hlavou a zadkem, max. asi 34°; 0 = vždy vodorovně, hodí se pro dvounohé) | 1 |
| `footprint` | stopy v písku (viz níž) | jedna šmouha bez detailů |
| `respawnDays` | po kolika herních dnech se obnoví; neplatí pro tvory, kteří mají v mapě `once` nebo `quest` (úkoloví) | povinné |
| `idleSeconds` | rozsah `[min, max]`, jak dlouho postává | povinné |
| `idleCallSeconds` | rozsah `[min, max]`, jak často v klidu zavolá (zvuk `idle`) | v klidu mlčí |
| `defaultTier` | který tier platí, když mapa nic neřekne | povinné |
| `loot` | co z něj vypadne: `{ id_předmětu: počet }`, nebo `{ id: { count, chance } }` (`count` číslo nebo rozsah `[min, max]`, `chance` 0–1); losuje se jednou, když tvor zemře; obsah se ukáže až při prohledání (prázdnou mrtvolu jde prohledat, log napíše, že nic nemá). Stejný záznam u jednotlivé úrovně v `tiers` platí místo tohoto, takže staří tvorové můžou dávat víc; bestiář ukáže souhrn všech úrovní | nic |
| `resistances` | odolnosti v procentech (`{ blunt: 25, piercing: -25 }`); záporné = slabina | všude 0 |
| `bestiary` | texty do bestiáře: `summary` (popis), `habitat` (kde žije), `notes` (poznámky lovce) | v bestiáři prázdno |
| `tiers` | úrovně (viz níž) | povinné |
| `buried` | `true` = začíná zahrabaný a vylézá na hráče | `false` |
| `emergeRange` | z jaké dálky vyleze ze země | `aggroRange` |
| `emergeSeconds` | jak dlouho vylézá (a stejně dlouho se i zahrabává) | 1 |
| `emergeJump` | jak vysoko při vylézání poskočí | 0 = nevyskočí |
| `buriedDepth` | jak hluboko je zapadlý (světové jednotky) | 0,85 |
| `deathRoll` | o kolik se při smrti převalí; `Math.PI` = na záda, opačné znaménko = na druhou stranu | lehne si na bok |
| `deathSeconds` | jak dlouho padání trvá | 0,5 |
| `held` | věci, které tvor nosí (`{ jméno: cesta ke GLB }`); systém je načte a předá rigu, rig je přichytí ke kostem | nic |
| `ranged` | střelba na dálku (viz níž) | jen útok zblízka |
| `rush` | rozběh přes hráče (viz níž) | nerozbíhá se |
| `meleeAttacks` | víc útoků zblízka; systém při každém napřažení jeden náhodně vybere a pošle rigu jeho pořadí (`attackIndex`). Každý smí mít vlastní `windup`, `recover`, `lunge` (výpad v m), `lungeSeconds` (jak dlouho výpad trvá, skok), `arc` (šíře výseče) a `damage` (násobek rány); `venom: true` při zásahu otráví podle `poison` tvora | jeden útok podle `bite…` |
| `poison` | `{ damage, seconds }`: jed útoků zblízka s `venom`; platí pro něj stejná pravidla jako pro jed střely (`poisonDamage` stupně, poloviční dávka při škrábnutí) | nemá jed |
| `loseRange` | v boji tě ztratí, když jsi dál (m) | 1,8× dohled |
| `leashRadius` | nejdál od domova, kam tě v boji pronásleduje nebo ustoupí (m); dál to vzdá, vrátí se, cestou si tě nevšímá, rány neoplácí a rychle se léčí (aby se nedal odlákat a beztrestně mlátit). Odhození po kritické ráně (`knockdown.push`) se k hranici přičítá, jinak by ho rána u hranice vyhodila z boje |  bez omezení |
| `sleeps` | `{ from, to, wakeRange, wakeSeconds, spread }`: v tuhle denní dobu (0–1, přes půlnoc smí být `from > to`) spí na pelechu v chýši (s `camp`), jinak doma; každý kus si posune začátek i konec spánku o náhodnou část dne až do `spread` (aby nezalehli všichni naráz); probudí ho hráč, který je `wakeSeconds` sekund blíž než `wakeRange` (tak jde spáče překvapit; rána do spícího je vždy kritická), rána, poplach smečky nebo hluk boje do 12 m (varování, útok nebo smrt jiného tvora; vzbuzený jde zjistit, co se děje) | nespí |
| `npc.hail` | Seznam `{ reach, when }`: postava sama otevře rozhovor, když je hráč do `reach` metrů a platí podmínka `when` (stejná jako v rozhovorech; aby neoslovovala pořád dokola, musí ji rozhovor sám ukončit, třeba nastavit příznak nebo splnit krok úkolu); ne ve spánku, v boji ani když hráč leží. Hráč zůstane stát, dokud nepustí klávesy pohybu, a rozhovor skončí až o kus dál, než kde začal | oslovíš ji jen kliknutím |
| `npc.bark` | Místo `dialogue`: klíč hlášek v `catalogs/barks.js`. Postava nemá rozhovor ani portrét, po kliknutí jen prohodí větu v bublině a občas něco utrousí sama (`scenes/sceneBarks.js`) | má rozhovor `dialogue` |
| `placeholder` | `true`: postava má půjčený model. Při vývoji nad ní visí cedulka „Chybí model“ (Shift+F3 ji schová); po výměně modelu pole smaž | vlastní model |
| `npc.stand` | Sedící postava při začátku rozhovoru vstane a otočí se k hráči | mluví vsedě |
| `npc.errand` | `{ quest, pace, empty }`: dokud úkol neskončí krokem `talk`, postava se přestěhuje k místu jeho kroku `reach` (cestou spěchá rychlostí `pace` m/s, tam se toulá a čeká; v noci jde spát domů a ráno se vrátí, jen při lovu zůstane). S `lead: { stop, go, lost }` vede hráče: cestou se zastaví a čeká, když hráč zaostane víc než `stop` m (a ne víc než `lost` m), a pokračuje, až je blíž než `go` m. Loví i bez hráče; úlovky se počítají, i když hráč k místu kroku `reach` nedošel (krok má `skippable`). `via: [cx, cz]` je políčko, přes které jde k místu kroku `reach`. `emptyMark` si rozhovory zapamatují, když lov skončí větou `empty` bez jediného úlovku; během kroku `kill` loví jeho cíl (viz `fight`). Když kořist nenajde, řekne větu `empty` a krok `kill` se splní. Pak se vrátí domů | žije jen doma |
| `fight` | Postava umí lovit: `{ reach, range, pace, damage, cooldown, attacks, settle, wait, hitSound }` — bodá na `reach` m tvory do `range` m od stanoviště, běží k nim `pace` m/s, rána `damage` každých `cooldown` s; po `wait` s bez kořisti lov vzdá. `attacks` jsou úseky animací rigu `{ clip, from, strike, to, share, call }` (sekundy od, zásah, do; `share` je váha náhodného výběru; `call: { sound, at }` zahraje klíč ze `sounds` v sekundě `at` animace, Kaimo tak vydechne při bodnutí a křikne při otočce; tasení hraje `draw`, každá rána `hit`), útok se `sweep` zasáhne všechnu kořist v dosahu a postava ho volí vždy, když je v dosahu víc kusů. Po konci úseku se za `settle` s vrátí do postoje. Kopí v ruce míří kód jako u hráče: při nošení a v postoji šikmo nahoru dopředu, při nápřahu ho nechá volně v ruce a od podílu `along: [od, plně]` (sekundy animace) ho srovná vodorovně podél paže, tak ho podrží a s návratem těla ho zase zvedne; při máchnutí (`sweep`) se točí s rameny skoro vodorovně. Na výpravě (`errand`) nese zbraň v ruce celou cestu. Rig (`npcRig`) potřebuje `weapon: { back, hand }` (jména dvou kopií zbraně v modelu, ukazuje se vždy jedna) a animace `draw` (sáhne pro zbraň za záda a končí uchopením, pak se ruka se zbraní prolne do postoje; schování je totéž pozpátku), `stance` (postoj se zbraní; hraje se na místě, protože bojové animace hráče posouvají pánev do strany), útoky, `flinch` (škubnutí při zásahu; během útoku se nepřehraje, aby ho nepřerušilo) a `kneel` (klek). Kořist úkolu (cíl kroku `kill`) se na postavu se zbraní vrhne bez varování po celou výpravu, i když hráč není poblíž (jiní tvorové si jí nevšímají); brání se i loví sama a jde po ní, dokud má zbraň venku a hráč není o kus blíž; místo smrti si na celou animaci `kneel` klekne, mezitím ji nic nezraní, a vstane s podílem zdraví `rally`, větu `downText` ukáže deník. Hojí se `regenPerSecond` | nebojuje |
| `looseParts` | Jména částí modelu, které se nepočítají do jeho rozměrů (třeba zbraň v ruce, která se jen občas ukáže) | počítá se celý model |
| `groundBed` | Postava (`npcRig`) bez postele si doma lehne na zem celým pohybem lehání (`lieFloor`, `riseFloor`), ne jen prolnutím do spánku | bez postele se jen prolne do spánku |
| `camp` | `{ reach, seat, visit, seatSeconds }`: život v kempu. Místa, která jsou do `reach` metrů od jeho buňky v mapě: sedátka kolem ohně s `seats` (katalog dekorací), pelechy v chýších a místa před jejich vchody. Když ho přestane bavit stát, s šancí `seat` si sedne k ohni (čelem k ohni, na `seatSeconds`; po vstání se jde vždy projít, jinak by si hned sedl zpátky a vypadalo to jako škubnutí), s šancí `visit` dojde ke vchodu některé chýše, jinak se toulá jako dřív. Každé místo zabere jen jeden tvor; nedosažitelné místo chvíli vynechává. Postava s `keepFire: { reach, fuel, below, stand, hit }` (NPC) si přednostně dojde k ohni do `reach` metrů od svého domova, když nehoří a neleje nebo má méně než `below` hodin paliva: postaví se `stand` m od středu ze strany, odkud jde, přehraje animaci `light` či `feed` (jména v `clips` rigu) a v její části `hit` (0–1 pro každou) oheň zapálí či přiloží `fuel` S `counter` (šance) a `counterSeconds` (rozsah) si NPC stoupne za pult domu (`shack.counter.keeper` v katalogu staveb) a rig s `lean` ho opře rukama o desku, i při rozhovoru přes pult. S `work` má postava denní práci (bušení do vraku, nošení beden): pole a vzory jsou v `pirateSalvager.js` a `pirateLookout.js`, rig k ní potřebuje `hands: true` | žije bez kempu |
| `ward` | `{ spell, windup, recover, fightPause, calmPause }`: ochranné kouzlo na sebe (`spell` = klíč v `catalogs/spells.js`, odtud zbroj, doba, jméno a zvuky kouzla). Zvuk tvora `wardCast` zazní při samostatném vyvolání. V boji ho vyvolá při varování (za `windup` s) nebo jako samostatné kouzlo (mód `ward`: `windup` + `recover`, zbroj naskočí po `windup`), znovu za `fightPause` s po zhasnutí. Mimo boj ho obnoví za `calmPause` s po zhasnutí, kdykoli nesedí (v klidu, na procházce i při hledání; klidovou akci přeruší, sezení ne, to rig hlásí funkcí `sitting`). Kritická rána kouzlo přeruší, obyčejná ne. Stav se neukládá. Vzhled je `effects/arcaneWard.js` | nemá |
| `knockdown` | `{ seconds, push, cooldown }`: po vstání je `cooldown` sekund chráněný před dalším sražením. Kritická rána ho srazí (přeruší útok, odhodí o `push` m dozadu, `seconds` leží a vstává; délka musí sedět s animací v rigu) | kritická rána ho nesrazí |

## Střelba na dálku (`ranged`)

| Pole | Co dělá |
|---|---|
| `range` | odkud střílí (m) |
| `minRange` | blíž už nestřílí, bojuje zblízka (`bite…`); `0` = střílí na jakoukoli dálku (kostlivec střelec) |
| `keepAway` | pod tuhle vzdálenost ustupuje; když nemá kam, je chvíli zahnaný do kouta a útočí zblízka. Bez něj se nebojí: pod `minRange` jde hráči naproti a bije se (lich) |
| `holdShare` | při čekání na další výstřel stojí, dokud je hráč blíž než `range × holdShare` |
| `windup` / `recover` / `cooldown` | míření, zotavení po výstřelu, pauza mezi výstřely (s) |
| `speed`, `spread` | rychlost střely (m/s) a náhodný rozptyl směru (radiány) |
| `gravity`, `aimHeight` | tíže střely (m/s², výchozí 1,2 = skoro rovný let) a výška nad nohama hráče, kam míří (výchozí 1,1 m = hrudník); plivanec Kvakouna má 9 a 0,3, takže letí obloukem k nohám |
| `projectile` | vzhled střely: `dart` (šipka, výchozí), `bolt` (šipka z kuše), `fireBolt` (ohnivý šíp) nebo `spit` (kapka jedu, po dopadu i po zásahu hráče bublající louže na zemi); seznam je v systému tvorů |
| `look` | vzhled kouzla v letu (`fireBolt`), klíč ze `SPELL_LOOKS` v `src/effects/spellLooks.js`; lich má `ice` |
| `chill` | zásah hráče zpomalí na `seconds` sekund; o kolik, určuje účinek `chilled` v `effects.js`. Štít a úhyb ho zastaví |
| `closeShare` | šance, že zblízka místo rány vystřelí (střelba zblízka ignoruje `minRange`) |
| `heightLimit` | na hráče výš nebo níž než tolik metrů nestřílí |
| `damage`, `damageType` | pevné poškození střely (stupeň ho může změnit hodnotou `shot`) a jeho typ |
| `reloadAway` | po výstřelu nabíjí (`cooldown`) a mezitím si drží aspoň tuhle vzdálenost (m) a nepřibližuje se, dokud je hráč na dostřel |
| `poison` | `{ damage, seconds }`: zásah otráví hráče, ubere ještě `damage` zdraví za `seconds` sekund; stupeň může změnit dávku přes `poisonDamage`. Škrábnutí přidá polovinu dávky. Další střela přidává jed jen do limitu `maxPoisonDamage` |
| `groundMark` | `true`: při míření slabě pulzuje kroužek pod hráčem, po výstřelu jasný kroužek tam, kam střela doletí, a vnější kruh se k němu stahuje do chvíle dopadu |

Střela letí do místa, kde hráč stál při výstřelu, takže se jí dá uhnout. Trefí ho, když proletí jeho
válcem (poloměr těla, výška 1,75 m); o zeď nebo zem se zapíchne a chvíli trčí. Odkud vyletí, řekne rig
funkcí `muzzle` (jinak z výšky hlavy). Zvuky: `shoot` při výstřelu, `shotHit` při zásahu hráče, `shotLand` při dopadu na zem nebo o zeď (oba zní z místa dopadu, ne od tvora).

Střelec, který ustupuje, je k hráči zády, a hráč ho dožene jen těsně. Útok zblízka proto spustí,
jakmile má hráče na dosah rány (`biteRange` + tělo hráče), ne až v `biteRange` od středu jako ostatní.

Salto dozadu (`flip`, stejný objekt dostane i rig): když je hráč blíž než `range`, tvor odskočí
o `distance` metrů, nejvýš jednou za `cooldown` sekund a jen tam, kde za ním není překážka ani hranice
domova. Dokud má salto připravené, při přiblížení hráče neustupuje, ale stojí k němu čelem (a střílí), aby skočil rovnou dozadu bez otáčení. Animace se přehraje od `from` do `to` za `seconds`; posun dozadu běží v čase animace
`air` (od odrazu po dopad, plynule se rozjede a dobrzdí). Mezitím ho nic nepřeruší, kromě sražení a smrti. Zvuk `flip` zazní při odrazu.

## Rozběh (`rush`)

Tvor (divoké prase) stojí, hrabe a míří; na zemi se od něj plní červený pruh přes celou dráhu nájezdu
(`rushView`, kreslí ho `effects/biteMarks.js` jako varování před kousnutím, jen rovný). Pak vyrazí rovně po pruhu. Když má hráče v pruhu,
zastaví se kly u něj a udeří; když hráč uskočí, proběhne, zabrzdí a chvíli stojí. Kód je v
`systems/creatures/creatureRush.js` (část systému tvorů).

| Pole | Co dělá |
|---|---|
| `minRange`, `range` | rozbíhá se jen na hráče v téhle vzdálenosti (m); blíž bojuje zblízka, dál se nejdřív přiblíží |
| `windup` | jak dlouho hrabe a míří (s); pruh se za tu dobu naplní |
| `aimLock` | kolik sekund před koncem míření zamkne směr |
| `speed` | rychlost nájezdu (m/s), násobí ji `speed` tieru |
| `overshoot` | o kolik metrů za hráče pruh vede; když tam překáží terén, zkrátí se na polovinu nebo na nulu, jinak se nerozběhne |
| `width` | šířka pruhu (m); zasáhne hráče, jehož tělo pruh zasahuje |
| `brake`, `stun` | po minutí: jak dlouho brzdí a jak dlouho pak stojí (s) |
| `recover` | jak dlouho se po zásahu zotavuje (s) |
| `cooldown` | rozsah `[min, max]` sekund do dalšího rozběhu |
| `damage` | násobek rány (`bite` tieru) |

Rána při rozběhu tvora nepřeruší. Zvuky: `rush` při vyražení, `ram` při zásahu; minutí hlásí hra jako uhnutí.

## Tiery

Tier je stáří tvora. Klíč tieru se ukládá do savu, takže přejmenování zvedá verzi savu.

| Pole | Co dělá | Když chybí |
|---|---|---|
| `label` | jméno stáří do konzole | — |
| `scale` | měřítko proti základu | 1 |
| `tint` | `[r, g, b]` nádech barvy | `[1, 1, 1]` |
| `health` | životy | povinné |
| `xp` | zkušenosti pro hráče za zabití | 0 |
| `bite` | pevné poškození rány před násobky a obranou | povinné |
| `damageType` | přebije typ poškození z druhu tvora | typ tvora |
| `bleed` | `{ chance, share, seconds }`: rána zblízka může způsobit krvácení; `share` je podíl rány za sekundu | nekrvácí |
| `attack` | síla útoku proti obraně hráče | povinné |
| `defense` | obrana proti útoku hráče | povinné |
| `speed` | násobek rychlosti | 1 |
| `aggroRange` | přebíjí základní dohled | základ z dat tvora |

## Rozhraní rigu

```js
rig.build(mesh, skeleton, animace, věci) // -> stav kostry, nebo null, když se rig nepovedl
                                        //    (animace = hotové animace z modelu, smí se ignorovat;
                                        //     věci = uzly modelů z `held` podle jména)
rig.pose(stav, dt, info)           // -> { bob }  (jen svislé zhoupnutí); nepovinně i { trailNode, swinging }:
                                   //    zbraň, za kterou se při rychlé ráně kreslí vítr (jako u hráče)
rig.summary(stav)                  // -> řetězec do konzole („6 nohou, 2 chapadla“)
rig.busy(stav)                     // nepovinné: true, dokud rig dodělává klidovou akci;
                                   //    tvor do té doby neodejde na procházku
rig.sitting(stav)                  // nepovinné: true, dokud sedí (i na zemi); tvor pak nekouzlí
rig.muzzle(stav)                   // nepovinné: { x, y, z } ve světě, odkud vyletí střela
rig.meshes(stav)                   // nepovinné: modely, které rig přidal (kapka v tlamě); patří k tělu tvora,
                                   //    takže je rentgen v jeskyni ukáže a schová spolu s ním
                                   // pose smí vrátit i { turn }: o kolik radiánů má systém tvora pootočit (otáčení dokola)
```

`pose` se volá každý snímek s reálným `dt` (ne v tiku simulace). Dostává:

| Vstup | Význam |
|---|---|
| `mode` | v jakém stavu tvor je — viz seznam níž |
| `unseen` | hra skryla celý model. Čas animace, zvuky a otáčení běží dál. Výpočet poloh kostí může `pose` vrátit jako funkci `applyBones`, pokud na něm nezávisí chování tvora. Před zobrazením se provede jen poslední takto odložený výpočet. |
| `moving` | `true`, jen když se v tomto tiku opravdu pohnul |
| `moved` | kolik metrů v tomto snímku ušel (0, když stojí) |
| `x`, `z`, `facing` | vykreslená poloha a otočení tvora ve světě; pavouk podle nich drží došlapy na místě |
| `turning` | `true`, když se právě otáčí (i na místě) |
| `engaged` | `true`, když je v boji (honička, útok) |
| `leaving` | `true`, když tvoru vypršel čas stání; rig už nemá začínat novou klidovou akci |
| `sit` | `true`, dokud sedí na sedátku v kempu; rig si sedne a vstane, až přejde na `false` (do té doby vrací `busy`) |
| `hit` | `true` v jediném snímku, kdy dostal ránu |
| `attack` | jaký útok právě dělá: `'bite'` (zblízka), `'shot'` (na dálku), nebo `null` |
| `buried` | `true`, dokud je zarytý v zemi |
| `emergeProgress` | 0 = úplně v zemi, 1 = venku; dorazí o snímek starší |

Módy, které rig musí snést: `buried`, `emerging`, `burying`, `windup`, `recover`,
`alert`, `confused`, `chase`, `roam`, `idle`, `rushWindup`, `rush`, `rushBrake` (jen s `rush`; po zásahu rozběhem přijde `recover` rovnou z `rush`), `ward` (vyvolává Magickou zbroj, jen s `ward`; goblin hraje animaci křiku), `knocked` (sražený, jen s `knockdown`), `sleep` (jen se `sleeps`; „Zz“ nad hlavou se ukáže, až si lehne: rig to řekne funkcí `dozing`) a `dead`. Mrtvola se animuje taky —
`pose` dostane `mode: 'dead'` a podle toho tělo složí.

Rig nikdy nehýbe s pozicí ani otočením těla; to patří systému. Rig sahá jen na kosti
a vrací jedno číslo — jak moc se má tělo zvednout.

## Hotové animace z modelu (hryzokrysa)

Model z Meshy může mít v sobě animace. Rig je nepouští sám od sebe (systém je při
stavbě zastaví), ale čte je po snímcích přes `src/utils/clipSampler.js` a sám rozhoduje,
kterou animaci v jaké síle smíchá: `extractClips` vytáhne vybrané animace podle jména,
`blendPose` z nich složí polohu kostí a rig k ní pak přidá pohyby z kódu (otočení hlavy,
ucuknutí, sednutí). Kosti, které rig ovládá z kódu, berou smíchanou polohu jako svůj základ.

- **Chůze a běh podle ušlé cesty.** Fáze se posouvá o `ušlo / délka cyklu`; délku
  cyklu (kolik tělo ujde za jedno opakování animace) je potřeba změřit z animace
  (posun chodidla po zemi). Tak tlapky neklouzají při žádné rychlosti a chůze se
  plynule mění v běh. V boji místo chůze nastoupí vlčí krok v bojovém postoji (`fight`,
  delší cyklus `FIGHT_CYCLE`); hra ho ukáže, když se krysa po kousnutí plíží blíž (`stalk`).
- **Na místě (`inPlace`).** Animace, které tělo posouvají (skok leoparda, smrt), se
  pouštějí bez vodorovného posunu kořenové kosti; dopředu tvora posouvá hra.
- **Nadzvednutí (`raise`).** Animace dělané pro jiné zvíře mívají tělo níž, než model
  stojí; tlapky pak zajíždějí do země. Malé zvednutí kořene to srovná — každé animaci zvlášť.
- **Útok z dlouhé animace.** Napřažení a zotavení se mapuje na vybraný úsek (`ATTACK_CLIP`):
  okamžik rány je v animaci nejlepší chvíle (vrchol skoku), konec úseku se utne před tím,
  než animace začne dělat něco nechtěného (otočka), a zbytek se dolní vahou.
- **Ocas psí animace utlumit.** Animace pro psy nesou ocas vysoko; krysa ho má táhnout,
  proto se vliv animací na ocas bere jen zčásti.
- **Klid hlavně z kódu.** Animace lišky nebo vlka stojí na špičkách; krysa šlape celou
  tlapkou, takže ve stoji visí na drápech. Rozhlížení má hryzokrysa v kódu, čenichání
  v klidu je liščí animace (`sniff`); vsedě k tomu kód přidá švihání ocasem. Při rozhlížení
  a zmatení čuchá krátkými sériemi drobných cuknutí hlavou (`SNIFF`) s pauzami. Sednutí je psí animace upravená pro krysu: tělo klesne jen o část (`dropShare`
  — pes má delší nohy), přední nohy se po dobu sezení drží v jednom okamžiku animace
  (`only` = vrstva jen pro vybrané kosti) a dorovnají se k zemi, hřbet se shrbí a ocas
  z animace se nahradí vlastním položeným ocasem.
- **Stoj.** Základní póza modelu z Meshy stojí na rovných nohách jako na chůdách. Hryzokrysa
  proto pod všemi animacemi drží slabě přimíchané přikrčení z varovné animace (`STAND`).
  Sednutí se uprostřed na pár vteřin zastaví (`clipTime`) a kód mezitím hýbe
  hlavou a čumákem, takže trvá déle, než je dlouhá samotná animace.
- Při přípravě modelu (`tools/prepareCreatures.mjs`) se z animací vyhodí měřítko a posuny
  kostí kromě kořene — nic nemění a zabírají místo.

## Dvounožec z Meshy s věcí v ruce (goblini)

- **Společný rig** (`goblinRig.js`): goblin pošle `createGoblinRig` své animace, délky kroku,
  časy křiku a zásahu, klidové akce a zbraň; společná data (otočení, sražení, spánek, obnova)
  jsou v `GOBLIN_BASE`. Nový goblin = model + nastavení, kód se nepíše znovu.
- **Kopí** se klade do dlaně každý snímek: při nošení špičkou dopředu a mírně nahoru, při útoku
  vodorovně dopředu, se zdviženou rukou (křik) podle předloktí. Napevno v ruce by při chůzi
  mířilo do země (ruka visí). Útoky jsou úseky animace `Thrust_Slash` (`attacks`: od, rána, do);
  útok vybírá systém (`meleeAttacks`, stejný seznam jako `attacks` rigu). Kopí se drží podle útoku:
  bodnutí vodorovně, švih (`Axe_Spin_Attack`) oběma rukama (osa mezi dlaněmi), skok (`Basic_Jump`) nad
  hlavou za konec ratiště a při dopadu šikmo do země před sebe (ruku drží kód nad zemí, úchop se
  dopočítá, aby hrot skončil v zemi). Sek z `Thrust_Slash` je dělaný pro meč a s kopím působil jako loutka. Výpad dopředu dělá hra (`biteLunge`). Vítr za kopím kreslí `swingTrail.js` jako u hráče,
  jen s nižším prahem rychlosti.
- **Úchop v dlani:** ruka se natočí tak, aby kopí procházelo sevřenou dlaní (osa prostředník–malíček
  podél kopí, válečník nemá kost ukazováčku). Kokos drží obě dlaně z boků (dlaň se natočí ke středu
  kokosu a ruka se dvakrát dorovná). Strana dlaně se pozná z ohnutí prstů v klidové póze.
- **Odložení zbraně** (vsedě a ve spánku) i zvednutí je plynulé, ne skokem: kopí zapíchne do země
  vedle sebe, foukačku položí. Pomocník `turnNodeToward` v `proceduralRig.js` snese i otočení o 180°.
- **Jídlo vsedě:** animace sezení se škrábe na hlavě a ruka zajíždí do hlavy, proto ruce vsedě
  přebírá kód: drží kokos (`snack` v `held`) v klíně a občas ho zvednou k puse. Zbraň vsedě leží vedle.
- **Výška spánku** (`sleepRaise`): animace spánku z Meshy nesedí na zem (válečník leží na „posteli“
  o 24 cm výš, goblinka zajíždí); dorovnává se posunem pánve, u válečníka až během lehání (`sleepRaiseRamp`).

- **Hůl a kouzlo (šaman):** hůl (`prop.name: 'staff'`) se klade do dlaně každý snímek jako kopí, při nošení
  svisle; při nápřahu zůstává rovně a těsně před ranou (`lead`) se srovná hlavicí na hráče (tvor je k němu
  natočený). Při smrti a sražení hůl vypadne a lehne si vedle těla; jinak by trčela pod zem a mrtvola,
  kterou systém staví nejnižším bodem na zem, by visela ve vzduchu. Krystal hoří (`prop.flame`,
  `effects/staffFlame.js`) a při vyvolávání kouzla se rozhoří.
  Krystal svítí díky svítící vrstvě, kterou `tools/prepareItems.mjs` (`glow`) vyrobí z oranžových míst textury. Kouzlo je úsek
  animace (`cast`: od, výstřel, do) natažený na `ranged.windup` a `ranged.recover`; střela vyletí
  z hlavice (`prop.muzzleAt` = místo na holi od spodku, 0–1).
- **Nemrtví** používají stejný rig, jen nespí a netáboří. Obě zbraně se drží oběma rukama, proto je každý snímek
  pokládá `prop.hold` z `undeadRig.js`: nejdřív umístí zbraň, pak k ní dorovná obě ruce a dlaně. V klidu má strážce meč
  na zádech (`stow`, rychlost tasení v `draw`), v boji ho drží před sebou a při ráně čepel sleduje spojnici rukou z animace,
  jen nesmí pod zem (`aboveGround`). Strážce nemá sražení: vypadlý meč se mu při vstávání vracel do ruky jako kouzlem.
  `prop.fist` je ohnutí tří článků prstů, `prop.aims` míří zbraní na hráče, `prop.drops` ji při smrti a sražení pustí na zem.
- **Sebrání zbraně ze země** (`prop.pickup`): ještě při vstávání ji po `at` sekundách chytí ruka (natahuje se k ní `reach` sekund) a za `lift` sekund ji zvedne do postoje.
  Místo, kam zbraň spadne (`mounts.ground`), musí být v dosahu ruky, kterou se tvor v animaci opírá o zem. `standUp.linger` animaci v nejnižším místě zpomalí; stejné `standUp` musí dostat i `goblinKnockdown`.
- **Nabíjení kuše** (`prop.loads`): běží od výstřelu podle časů `RELOAD` v `undeadRig.js` a musí se vejít do `ranged.cooldown`.
  Druhá ruka drží pažbu zespodu, takže kuše musí být kus před tělem (`CROSSBOW.load`); blíž u pasu jí předloktí projde páteří.
  Když o hráči neví, nese kuši jen v pravé ruce (`CROSSBOW.calm`) a levá volně visí.
- **Dlouhý nápřah a rychlý švih:** útok s `raised` (místo v animaci, kde je zbraň nejvýš) a `swing` (délka švihu v s) se
  zvedá plynule, nahoře chvíli drží a pak rychle dopadne. Bez nich běží nápřah celý stejnou rychlostí.
  Čepel i ruce při švihu vede kód (`cut`), protože vypůjčená animace je před dopadem stáčela do strany: čepel jde od úhlu `from` po `to`
  (radiány od vodorovné dopředu, přes vršek až dozadu) v jedné rovině skloněné o `tilt` (kladný sklon = nápřah nad pravým ramenem), aby konec seku odpovídal nápřahu.
  `arms` je směr paží při dopadu; vyrovnává i náklon trupu z animace.
  S `lift` (s) zůstane po dopadu zbraň dole a zvedne se až v posledních `lift` sekundách z `recover`; `to` pak není potřeba.
- **Dopad na zem:** útok s `impact` (velikost) přitlačí na konci švihu čepel k zemi a rig v tu chvíli pošle `impact` (místo, směr čepele, velikost);
  prach, kamínky a rýhu kreslí `effects/groundStrike.js`, ve vodě jen šplouchne. Místo hlásí úchop přes `rig.bladeTip`.
- **Rozžhavené oči** (`eyeGlow`, barvy ze `SPELL_LOOKS`): model s `eyes` při nápřahu zblízka rozsvítí oči, po ráně zhasnou.
- **Obouruční tasení** (`prop.twoHanded`): při `draw.reach` sáhnou obě ruce přes ramena na jílec, při `draw.settle` meč projde obloukem nad hlavou
  do postoje; uklízení běží stejně pozpátku. Varovný pohyb je ztlumený (`shout.amount`), jinak se tělo kroutí tak, že druhá ruka na jílec nedosáhne.
- **Pevný postoj nohou** (`legs: { front }`, `plantedLegs.js`): vypůjčené animace nechávaly chodidla ve vzduchu, proto je vestoje staví na zem výpočet.
  Útok si řekne o přikrčení (`squat`, díl výšky) a narovnání zad při dopadu (`straighten`, radiány). Při chůzi vede nohy animace.
- **Nemrtví jen kráčejí:** nemají animaci běhu. Její krok je dvakrát delší než krok chůze, takže při jejich rychlosti (1,5–2,1 m/s) nohy
  klouzaly po zemi. `walkCycle` je změřená délka dvou kroků modelu v metrech.
- **Úchop mimo dosah paže** poskakuje mezi dvěma polohami. Levá ruka střelce proto klouže po pažbě jen tam, kam dosáhne (`slideWithinReach`).
- **Rozpad těla** (`crumble`): model s `shards` má druhou, skrytou verzi rozdělenou na pevné kusy. Chvíli po smrti (`after`)
  ji rig ukáže místo celého těla, oči zhasnou a zbraň spadne. Kusy se hýbou přes vlastní kosti; obyčejný model by se mezi nimi natahoval.
  Jak se kusy hýbou, určuje dvojice `start` a `move`: `boneRubble.js` (strážce) nebo `bodySplit.js` (střelec).
- **Nehybný klid** (`still`): klidová animace běží jen zlomkem rychlosti (`rate`) a tělo se hrbí (`slump`), dokud si tvor hráče nevšimne.
  Strážci s mečem na zádech při tom volně visí paže (`hangArm`), protože klidová animace měla zlomená zápěstí.
- **Pevný postoj** (`poiseSeconds` v datech tvora): po zaražení nebo omráčení ho tolik sekund nic dalšího nepřeruší.
- **Kouzlo z rukou (lich)** používá `handFlame` bez `prop`. Při vyvolávání zesílí plameny v dlaních.
  Ledový hrob (`grave`) zamkne polohu hráče na začátku kouzlení. Po dobu `windup` hráč vidí kruh o poloměru `radius`.
  Ze zásahu se dá uhnout, štít ho nezastaví. Přimrazení (`freeze`) i čas do dalšího seslání (`cooldown`) jsou dočasné bojové stavy a neukládají se.
- **Svítící oči:** `eyes` v `tools/prepareCreatures.mjs` přidá modelu dvě malé svítící koule (`eyes`); rig je po smrti zhasne.
- **Osa dlaně** (`palmAcross`) si musí před měřením přepočítat oba klouby. Se starou polohou jednoho z nich ruka zbraň míjela.
- **Vstávání je u každého goblina jiné** (`standUp`): délka použitelné části animace, odkud začíná vsedě
  (`fromSit`) a rychlost po sražení a po probuzení. Délka sražení se z toho počítá (`goblinKnockdown`).
  Šaman má delší `Stand_Up3`, která začíná vleže, a zvedá se pomaleji.
- **Otáčení dokola při hledání** (`lookSpin`): animace, která skončí otočená (šamanova
  `Alert_Quick_Turn_Right`, čtvrt kola), se opakuje a na konci každého kola rig vrátí z `pose` pole `turn`
  (o kolik se tělo v animaci otočilo, změřené podle kyčlí). Systém o tolik otočí tvora, takže začátek
  dalšího kola navazuje a tvor se postupně otočí celý dokola. Šaman to udělá čtyřikrát a pak to vzdá.
- **Model bez kosti `headfront`** (šaman): bod obličeje pro jídlo se dopočítá od kosti hlavy (`face`).
  Výška modelu se zadává `modelHeight`, když není 1,7 (šaman má 1,9 i s kloboukem).

- **Model z Meshy hra převrací.** Spawn nastaví kořenu modelu kladné měřítko a tím zruší zrcadlení
  z načítání, proto mají všichni tvorové `yawOffset: Math.PI` a pravá ruka je ve hře vlevo.
  Polohy, ke kterým se věc přichytí, se proto počítají až v `build` ze skutečných kostí ve hře
  (směr dopředu z otočení celé postavy, kostra se předtím vrátí do výchozí pózy), ne z čísel
  naměřených v jiném prohlížeči. Ve hře má kostra při stavbě už pózu z animace.
- **`length` u dvounožce** je hloubka těla zepředu dozadu; výška se nastaví přes poměr
  `výška × hloubka modelu / výška modelu`.
- **Kde věc drží** (na zádech, v ruce): poloha a otočení se spočítají jednou při stavbě vůči kosti
  a pak se jen přepíná rodič. **U úst** se foukačka klade každý snímek znovu, vodorovně ke rtům:
  klidová animace má skloněnou hlavu a přichycená k hlavě by mířila do země.
- **Ruce na foukačku** natahuje `reachLimb` (`proceduralRig.js`): dvoukloubová ruka ke dvěma bodům
  na trubce, loket míří dolů a ven. Počítá se po smíchání animací, takže na nich nezávisí.
- **Sražení z animace, která letí.** `Knock_Down` vyskočí půl metru a dělá přemet: hraje se
  na místě, výskok je stlačený (`riseShare` v `clipSampler`) a letová část zrychlená, takže
  působí jako tvrdý pád na záda. Navazuje vstávání (`Stand_Up9`), které začíná vsedě.
- Délky kroku chůze a běhu jsou změřené z animace (posun chodidla vůči pánvi): chůze 1,44,
  běh 1,55 výšky modelu za cyklus.

## Jak najít kosti v modelu

Dvě cesty, obě použitelné:

- **Podle klidové polohy** (želva): kosti nemají použitelná jména, tak se hledá podle
  toho, kde v klidu leží (nejvíc vepředu = hlava, mimo tělo a nízko = noha). Funguje
  i po novém exportu modelu, ale je to odhad.
- **Podle jmen kostí** (běs): když export jména má (`Bone_035`), dá se rovnou říct,
  která kost je která noha. Je to přesnější, ale jména generuje Meshy — po novém
  exportu se změní a tabulka v souboru tvora se musí přepsat.

Ať tak nebo tak, první krok je vždycky **vypsat, co v modelu je**:

```js
// node -e "...", jen ke čtení; vypíše jména kostí a jejich děti
const fs = require('fs');
const b = fs.readFileSync('public/assets/creatures/<kind>/<model>.glb');
const len = b.readUInt32LE(12);
const json = JSON.parse(b.slice(20, 20 + len).toString('utf8'));
json.nodes.forEach((node, index) => console.log(index, node.name, node.children || ''));
```

Z toho se poznají řetězy kostí (která kost je kořen nohy, která prostředek a která
špička). Klidové polohy se počítají průchodem hierarchie (translaci a otočení rodičů)
a vynásobením měřítkem modelu — z toho vyjde tabulka chodidel pro stopy a osy otáčení.


## Osvědčené vzory

- **Nic nepřepínej skokem.** Každá poloha (prohnutí, otevření, zvednutí) má cílovou
  hodnotu a k ní se plynule dojíždí; rychlost dojíždění je samostatná konstanta.
  Skokové přepnutí je vidět jako cuknutí.
- **Nohy, které nekloužou.** Písečný běs kývá nohama podle ušlé cesty. Pavouk má došlapy uložené ve světě:
  noha stojí, dokud se od ní tělo nevzdálí, a pak překročí tam, kam tělo míří. Sedí i při otáčení na místě.
- **Úder jako impuls.** Systém nemá mód „udeřil jsem“. Pozná se to podle přechodu
  `windup` → `recover`; v ten snímek si rig nastaví impuls a ten postupně odezní.
  Animace tak sedí na okamžik, kdy hra opravdu ubere zdraví.
- **Reakce na ránu přes `hit`.** Systém pošle puls v jednom snímku; rig si drží
  vlastní časovač (jak dlouho cuknutí trvá) a sílu reakce.
- **Fázi kroku posouvej podle ušlé vzdálenosti, ne podle času.**
  `phase += moved / STRIDE` (želva) sedí na každou rychlost — i na zrychlení v boji
  a na mladší tiery. Časová fáze se s tlapkami rozejde, jakmile se tempo změní.
- **Krok drž ve svislé rovině.** Všechny nohy se otáčejí kolem vodorovné osy napříč tělem,
  takže krok je vidět z boku jako krok. Otáčení kolem svislé osy nohu přelévá do strany
  (u roztažených nohou to vypadá jako plavání prsama, ne jako chůze).
- **Dráhu chodidla na zemi srovnej s ušlou cestou, jinak tlapky kloužou.** Za dobu, kdy
  tlapka stojí na zemi, ujde tělo `STRIDE × podíl stání`; přesně tolik musí chodidlo
  popojet dozadu. Rig si při stavbě přečte skutečné měřítko modelu (světovou matici), takže
  to sedí i na mladší a starší tiery. Kratší noha dostane větší úhel.
- **Směr kroku si spočítej.** Na zemi jde chodidlo dozadu, vzduchem dopředu. Kterým
  znaménkem úhlu to je, plyne z polohy chodidla pod kloubem (vektorový součin osy
  a ramene), ne z odhadu.
- **Řetěz nohy hledej podle rodičů kostí, ne podle vzdálenosti od středu.** Kořen nohy je
  kost, jejíž rodič do nohy nepatří, koleno je jeho dítě. Řazení podle vzdálenosti
  od těla vybere jako „koleno“ špičku prstu a noha se pak nekrčí. Ocas je řetěz kostí
  s jediným dítětem od špičky až k pánvi.
- **Noha kývaná kolem svislé osy potřebuje znaménko strany i pro krok.** Stejný úhel
  posune chodidlo vpravo dozadu a vlevo dopředu, takže bez znaménka polovina nohou
  couvá (běs). Znaménko ber z klidové polohy kosti v prostoru modelu (`bindPosition`),
  ne ze světa: model může být při načtení zrcadlený.
- **Klid nemá být socha.** Rozvrh krátkých akcí (rozhlédnutí, cvaknutí, škubnutí, poklep)
  se střídá dokola a každý kus začíná jinde, aby nebyli všichni sladění (běs, Koa'tiki).
  Mezi chůzí a klidem míchej přes váhu, která plynule dojíždí, ne přepínáním.
- **Úder se švihem.** Výpad se rozjede za pár setin sekundy a dojede se zhoupnutím
  přes klid; okamžitý skok na plnou sílu je vidět jako cuknutí.
- **Ptačí noha: pata vyrovnává koleno.** U dvounožce s kolenem, patou a prsty
  (Koa'tiki) vyrovná pata při kroku polovinu pohybu kyčle a kolena a zbytek
  vyrovná chodidlo, takže nárt se kývá s nohou a prsty leží naplocho. Ve vzduchu
  se vyrovnávání povolí a prsty se přikrčí. Délku kroku rig počítá z toho, kam se
  pod kyčlí posune chodidlo. Ušlou cestu vyhlazuje, protože chodí po nepravidelných
  kouscích a bez vyhlazení noha cuká.
- **Váha přes stojnou nohu.** Tělo se při chůzi naklání nad nohu na zemi a pánev se
  pootáčí; kyčle se otočí zpátky, aby chodidla nepopojela, a krk vyrovná hlavu.
  V klidu stojí chodidla pevně a pohupuje se jen tělo.
- **Ocas jako vlna.** Každý článek ocasu se pohne o kousek později než ten před ním
  (kajmanka, Koa'tiki); při chůzi se ocas kývá v rytmu kroku proti pánvi.
- **Víc druhů útoku.** Systém zná jen napřažení a zotavení; rig si při začátku
  napřažení sám vybere, kterou animaci zahraje (Koa'tiki: klovnutí, nebo výskok
  se škrábnutím levou a pak pravou nohou). Každá animace je tabulka klíčových poloh v čase, kde 0 je
  okamžik rány; mezi klíči se plynule dojíždí. Skok se vrací přes `bob`.
  Ocas čte stejnou tabulku o kousek později, takže dozní švihem.
- **Klid jako sled náhodných akcí.** Místo pevného rozvrhu si tvor po každé akci
  vylosuje další (stání, rozhlédnutí, zobání) a zobání si pokaždé sestaví znovu
  (kolik klovnutí, pauzy, jestli předtím hrabe nohou, na kterou stranu nakloní
  hlavu). Kusy tak nejsou sladěné. Po boji začíná vždy stáním, aby hned nezobal.
- **Mrtvola dozní.** Po smrti se nohy postupně stáhnou a pár sekund slábnoucími
  záškuby doznívají (`deadTime` v rigu běsa).
- **Zrcadlové nohy potřebují znaménko strany.** Stejný úhel na levou a pravou nohu
  neudělá souměrný pohyb; znaménko se bere z klidové polohy kosti.
- **Osy otáčení převáděj do prostoru rodiče** a normalizuj, jinak se do rotace
  zamíchá měřítko modelu.
- **Bázi kosti si ulož při stavbě** a každý snímek počítej z ní; nikdy neakumuluj
  rotaci na živé kosti.
- **Znaménka rotací ověř, neodhaduj.** Babylon počítá kvaterniony jinak než matice;
  co vypadá „logicky“, může být obráceně. Nejrychlejší kontrola je krátký výpočet
  v Node: otočit vektor kolem osy a podívat se, kterým směrem vyšel.
- **Ladění patří k tvorovi** — rozsahy, prahy i rychlosti jsou v jeho souboru
  jako pojmenované konstanty nahoře, ne rozeseté v kódu.

## Stopy

```js
footprint: {
  kind: 'sanddevil',         // který obrázek stopy a jak je velká
  scale: 1,                  // násobek velikosti stopy
}
```

- Kde a kdy stopa vznikne, určují skutečné nohy: rig vrátí z `build` pole `feet`
  s uzly kostí chodidel (špičky nebo prsty). Systém tvorů je sleduje a stopu
  otiskne tam, kde chodidlo při chůzi stálo nejklidněji na zemi.
- Noha, která se nese ve vzduchu spolu s tělem (zvednutá klepeta), stopu nedělá,
  protože se vůči zemi hýbe stejně rychle jako tvor.
- Rig bez `feet` stopy nedělá.
- Obrázek stopy, který rozlišuje levou a pravou nohu (`human`), se u nohou z `feetMirror` (stejné pořadí jako `feet`, `true` = zrcadlit) převrátí. Goblini mají zrcadlenou kost `RightToeBase`, protože model je ve hře převrácený.
- Stopy vznikají jen na písku.

## Zvuky

Data tvora mají `sounds` s klíči, které systém volá: `alert` (varování před útokem),
`charge` (naštvání), `bite` (rána), `hit` (dostal ránu), `death` (zahynul)
a `dig` (vylézá nebo se zahrabává). Nepovinné: `wake` (první výkřik, když ho hráč vzbudí;
bez něj `alert`), `knock` (kritická rána ho srazí; hraje místo `hit`), `search` (ztratil
hráče z očí), `giveUp` (vzdal hledání nebo honičku a jde domů), `launch` (hraje spolu se `shoot` při výstřelu: šaman má zvlášť hlas a zvlášť šum ohnivého šípu). Goblinský rig navíc
ohlásí `snore` (vleže ve spánku), `eat` (kousnutí do svačiny), `fall` (tělo dopadne na zem při smrti nebo sražení; i u mrtvého) a zvuk útoku podle jeho
`call: { sound, at }` (v čase `at` animace během nápřahu; válečník tak křikne při odrazu). Klidové zvuky: `idle` zazní v klidu nebo při
procházce jednou za náhodnou dobu z `idleCallSeconds` (bez tohoto čísla tvor v klidu
mlčí) a `peck` ohlásí sám rig, když v `pose` vrátí `sound: 'peck'` (Koa'tiki tak klapne
zobákem pokaždé, když při zobání ťukne do země). Tvor s víc druhy útoku nemá `bite`,
protože systém neví, který útok rig vybral; zvuk rány ohlásí rig ve chvíli dopadu
(Koa'tiki: `beak` při klovnutí, `claws` při každém seknutí drápy ve výskoku). Klíč se hledá v seznamu klipů v audio systému,
hlasitost se počítá podle vzdálenosti od hráče: každý zvuk má v audio systému vlastní
dosah `hearing` v metrech (bez něj 22 m) a hlasitost k okraji dosahu klesá se čtvercem
vzdálenosti, takže zvuk na půli dosahu hraje na čtvrtinu. Drobné zvuky (klapnutí zobáku)
mají dosah malý, varovný skřek velký. Když tvor nějaký klíč nemá, prostě
v tu chvíli mlčí.

Postavy, se kterými se mluví (rig `npcRig.js`): `greet` při oslovení, `bye` při rozloučení, uzel rozhovoru
s `voice` (třeba `laugh`) přehraje ten klíč; ve spánku `snore` a `cough` (s animací kašle), v klidu `idle`.

Nový zvuk = tři kroky: soubor do správné složky v `public/assets/audio/` (kroky do `steps/`,
sběr a těžba do `gather/`, souboj do `combat/`, smyčky do `ambient/` nebo `fire/`, zvuky
tvora do `creatures/<druh>/`), záznam do seznamu klipů a hlasitostí (jméno i se složkou)
a řádek do `CREDITS.txt` (odkud a jaká licence). Bez CREDITS zvuk v projektu nemá co dělat.

Názvy složek nesmí obsahovat tečku — podle tečky v názvu klipu se pozná, jestli se má
doplnit `.ogg`.

Formát je OGG (Vorbis) — malý a čte ho každý prohlížeč. Stažené balíčky ale často
chodí jako WAV; převod dělá ffmpeg:

```
ffmpeg -i vstup.wav -ar 44100 -ac 1 -c:a libvorbis -q:a 4 vystup.ogg
```

`-ar 44100 -ac 1` srovná vzorkování i počet kanálů (zdrojové balíčky mívají 96 kHz),
`-q:a 4` je kvalita, na krátké ruchy bohatě stačí.

## Nástrahy

- **`kind` je v savu.** Přejmenování u existujícího tvora zahodí stará data.
- **`tier` je v savu.** Přejmenování tieru zvedá verzi savu.
- **Stav živý/mrtvý není v mapě** — mapa drží druh, stáří a buňku; čas smrti a zdraví
  patří do uložené hry.
- **Načtení musí snést stará data** (chybějící tvory, neznámé tiery) a nesmí spadnout.
- **Kam dojde hráč, tam dojde i tvor.** Schod mají všichni tvorové stejný jako hráč
  (`walkStepLimit` předá scéna); plánovač cest kontroluje svah po 0,3 m stejně jako chůze.
  Výšku, do které tvor kousne, drží jedno číslo `ATTACK_HEIGHT` v systému tvorů.
- **Kam dohlédne hráč, tam i tvor — jen blíž.** Tvor si tě všimne, jen když jsi v jeho
  dohledu (`aggroRange`) a mezi vámi nestojí skála (stejný paprsek, jakým hráč vidí tvory,
  `seesSpot` ve scéně). Ztratí tě, když zmizíš za skálou nebo dál než 1,8× dohled (`loseRange`).
- **Po útoku zpátky do boje.** Po zotavení z rány se tvor vrací do honičky, ne do klidu; jinak
  by tě po ztrátě nehledal (žádné otazníky) a při dalším setkání by útočil bez varování.
- **Paměť:** když tě ztratí, dojde na místo, kde tě viděl naposledy, rozhlédne se tam
  (`confusedSeconds`, otazníky nad hlavou) a teprve pak jde domů. Stejně tápe, když mu
  utečeš během varování.
- **Kvalita zásahu** závisí na rozdílu `attack` a `defense`. Po kontaktu nastane škrábnutí,
  běžný nebo kritický zásah. Uhnout lze pohybem nebo úskokem.
- **Kopírování modelu:** `LoadAssetContainerAsync` + `instantiateModelsToScene`;
  ruční `clone()` skinned meshe rozbije kostru.
- **`pose` dostane `emergeProgress` o snímek starší** — nevadí to, ale nepočítej s ním
  jako s aktuální hodnotou.
- **Mrtvý kód:** když tvor ocas nemá, rig ho nesmí mít „pro jistotu“.
- **Bez kostí** (sochy, barely): `rig: null` a systém to snese.

## Co která potvora umí

Aby se vědělo, kde je vzor a kde mezera. Úkoly z toho plynoucí patří do `TODO.md`.

| Vlastnost | Písečný běs | Kajmanka | Koa'tiki | Hryzokrysa | Goblini | Divoké prase |
|---|---|---|---|---|---|---|
| reakce na ránu (`hit`) | ano | ano | ano | ano | ano (animace) | ano (ucuknutí v kódu) |
| nohy našlapou i při otáčení (`turning`) | ano | ano | ano | ano | ano | ano (animace) |
| prohýbání kolen při chůzi | ano | ano | ano | ano | ano (animace) | ano (animace) |
| zrychlení v boji (`chaseBoost`) | ano (1,2) | ano (1,2) | ano (1,6) | ano (2,3; chůze plynule přejde v běh) | ano (1,6; chůze přejde v běh) | ano (2,4; chůze přejde v běh) |
| zahrabání a vylézání | ano | ne (žije u vody) | ne | ne | ne | ne |
| víc druhů útoku | ne | ne | ano (klovnutí, výskok se škrábnutím každou nohou) | ne (skok na kořist z animace) | goblinka ano (šipka, máchnutí foukačkou); válečník ano (bodnutí, švih oběma rukama, skok s bodnutím do země) | ano (náraz hlavou, nadhození kly, rozběh) |
| útok na dálku (`ranged`) | ne | ne | ne | ne | goblinka (ustupuje, drží odstup, uskakuje saltem); šaman (ohnivý šíp) | ne |
| sražení kritickou ranou (`knockdown`) | ne | ne | ne | ne | ano | ne |
| otevíratelná čelist | ne (kusadla) | ne | ano (kost čelisti + tmavá vložka) | ne (model nemá kost čelisti) | ne | ne |
| převrácení na záda při smrti (`deathRoll`) | ano | ne (padá na bok) | ne (padá na bok) | ne (`deathRoll: 0`, pád dělá animace) | ne (`deathRoll: 0`, pád dělá animace) | ne (`deathRoll: 0`, pád dělá animace) |
| stopy z reálných chodidel | ano (4 nohy; přední pár nese jako ruce) | odhad (4 nohy stejně) | chybí (jedna šmouha) | ano (4 tlapky) | ano (2 chodidla, stopa `human` zmenšená) | ano (4 kopyta, stopa `hoof`) |
| varování před útokem (`noWarning`) | ne — rovnou útok | ano | ano | ano (přikrčí se, animace) | ano (křik, animace) | ano (hrabe kopytem, animace) |
| vlastní doložené zvuky | ano (Darkworld Audio) | ano, ale zdroj chybí v CREDITS | ano (ElevenLabs; zvlášť klovnutí, drápy, volání a zobání) | ano (ElevenLabs; varování, útok, kousnutí, rána, smrt, čenichání v klidu) | ano (ElevenLabs; každý goblin vlastní hlas, i spánek, jídlo a hledání) | ano (ElevenLabs; i hrabání, rozběh, chrápání a probuzení) |
