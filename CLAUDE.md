Společná pravidla projektu (platí pro Cline i Claude Code) jsou v `.clinerules`:

@.clinerules

Navíc jen pro Claude Code:
- Smíš si mezi sezeními pamatovat, co ti uživatel řekl o sobě a o způsobu práce.
- Dočasné soubory, které mají zůstat u projektu, patří do `tools/_temp/`.
- Vizuálně ověřuje hlavně uživatel. Snímky ze hry ani vlastní skripty se skrytým
  prohlížečem nedělej (trvají moc dlouho): proveď změnu, řekni, co se změnilo,
  a napiš uživateli, kde a na co se má ve hře podívat. Výjimka: ateliér
  (`node tools/capture.cjs`, viz `tools/README.md`) si smíš pustit bez ptaní,
  kdykoli uznáš za vhodné ověřit pohyb nebo vzhled postavy či tvora. Bez snímků smíš dál:
  `node --check`, `npm run build`, `node tools/checkConsole.cjs` (podle
  `.clinerules`) a výpočty čísel přímo z kódu nebo dat. Dev server nespouštěj.
- Modely a obrázky z `_sources/` a `public/assets/` si smíš bez ptaní prohlížet
  a rozebírat (vlastní pomocné skripty do `tools/_temp/`, okna skrytá), když
  potřebuješ zjistit rozměry nebo stavbu zdroje. Herní kód se tím nemění.
- Git příkazy, které něco mění, jsou zamčené v `.claude/settings.json`.
- Průzkumníky (Explore) spouštěj s modelem `haiku` (parametr model) a jen když
  hledání opravdu vede přes mnoho souborů. Na 1–3 soubory je nespouštěj,
  přečti je sám. Nikdy je neposílej „velmi důkladně“ přes celý projekt bez
  dohody s uživatelem.
- `DEV.md` drž krátké (kolem 400 řádků): jen proč a pasti, ne převyprávěný kód,
  historii ani hotové etapy plánů (ty patří do gitu a TODO). Smíš ho přečíst celý.
