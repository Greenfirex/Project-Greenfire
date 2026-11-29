Společná pravidla projektu (platí pro Cline i Claude Code) jsou v `.clinerules`:

@.clinerules

Navíc jen pro Claude Code:
- Smíš si mezi sezeními pamatovat, co ti uživatel řekl o sobě a o způsobu práce.
- Dočasné soubory, které mají zůstat u projektu, patří do `tools/_temp/`.
- Co ti při práci opravdu pomůže si ověřit a jde to bez komplikací, zkontroluj sám
  a bez ptaní: snímky ze hry (`node tools/capture.cjs` nebo vlastní skript
  v `tools/_temp/`, skrytý prohlížeč) nad běžícím dev serverem, čtení konzole,
  vykreslení modelu. Platí to i mimo hledání chyb a má to přednost před větou
  o kontrole ve `.clinerules`. Co takhle spolehlivě ověřit nejde (plynulost,
  sekání, zvuk, pocit z ovládání, výkon), nech na uživateli a řekni mu, na co
  se má podívat. Dev server nespouštěj; když neběží, řekni to uživateli.
- Modely a obrázky z `_sources/` a `public/assets/` si smíš bez ptaní prohlížet,
  rozebírat a vykreslovat na obrázky (vlastní pomocné skripty do `tools/_temp/`,
  okna skrytá). Herní kód se tím nemění.
- Git příkazy, které něco mění, jsou zamčené v `.claude/settings.json`.
- Průzkumníky (Explore) spouštěj s modelem `haiku` (parametr model) a jen když
  hledání opravdu vede přes mnoho souborů. Na 1–3 soubory je nespouštěj,
  přečti je sám. Nikdy je neposílej „velmi důkladně“ přes celý projekt bez
  dohody s uživatelem.
- `DEV.md` drž krátké (kolem 400 řádků): jen proč a pasti, ne převyprávěný kód,
  historii ani hotové etapy plánů (ty patří do gitu a TODO). Smíš ho přečíst celý.
