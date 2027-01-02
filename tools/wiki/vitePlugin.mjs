// Připojí wiki ke hře na adresu wiki/index.html: při vývoji ji posílá dev server, při sestavení se přibalí k hotové hře.
// Cesty k obrázkům přepíše ze složky public na místo, kde je má spuštěná hra.
import { readFileSync } from 'node:fs';

const TYPES = {
  'index.html': 'text/html; charset=utf-8',
  'styl.css': 'text/css; charset=utf-8',
  'ovladani.js': 'text/javascript; charset=utf-8',
  'ostrov.webp': 'image/webp',
};

function wikiFile(name) {
  const data = readFileSync(new URL(name, import.meta.url));
  return TYPES[name].startsWith('text/') ? data.toString('utf8').replaceAll('../../public/', '../') : data;
}

export default function wiki() {
  return {
    name: 'greenfire-wiki',
    configureServer(server) {
      server.middlewares.use('/wiki', (req, res, next) => {
        const name = String(req.url || '').split('?')[0].replace(/^\/+/, '') || 'index.html';
        if (!Object.hasOwn(TYPES, name)) {
          next();
          return;
        }
        res.setHeader('Content-Type', TYPES[name]);
        res.setHeader('Cache-Control', 'no-store');
        res.end(wikiFile(name));
      });
    },
    generateBundle() {
      for (const name of Object.keys(TYPES)) this.emitFile({ type: 'asset', fileName: `wiki/${name}`, source: wikiFile(name) });
    },
  };
}
