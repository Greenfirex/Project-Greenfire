// Společné nastavení pro kontrolu hry v dočasném profilu Chromu.
import { readFileSync } from 'node:fs';

const root = new URL('../node_modules/chrome-devtools-mcp/', import.meta.url);
const { bin } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
process.argv.push('--isolated', '--headless', '--viewport=1440x900',
  '--no-usage-statistics', '--no-performance-crux');
await import(new URL(bin['chrome-devtools-mcp'], root));
