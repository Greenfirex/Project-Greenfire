Společná pravidla projektu (platí pro Codex, Claude Code i Cline) jsou v `.clinerules`:

@.clinerules

Navíc jen pro Claude Code:
- Smíš si mezi sezeními pamatovat, co ti uživatel řekl o sobě a o způsobu práce.
- Git příkazy, které něco mění, jsou zamčené v `.claude/settings.json`.
- Průzkumníky (Explore) spouštěj s modelem `haiku` (parametr model) a jen když
  hledání opravdu vede přes mnoho souborů. Na 1–3 soubory je nespouštěj,
  přečti je sám. Nikdy je neposílej „velmi důkladně“ přes celý projekt bez
  dohody s uživatelem.
