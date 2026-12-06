// Pomocník vývojového serveru — editor mapy přes něj ukládá výsledek rovnou do souboru v projektu.
// Funguje jen při vývoji; přijme hotovou mapu a přepíše soubor mapy, nic jiného na disku nemění.
// Mapa změněná mimo hru obnoví stránku; vlastní uložení z editoru ne.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isMapFile } from './src/data/catalogs/mapFile.js';

const MAP_DIR = fileURLToPath(new URL('./src/data/maps/', import.meta.url));
const ENDPOINT = '/_map';
const BODY_LIMIT = 8 * 1024 * 1024;
const MAP_FILE = /\/src\/data\/maps\/[^/]+\/map\.json$/;

function slashes(file) {
  return file.split('\\').join('/').toLowerCase();
}

export default function mapSaver() {
  const written = new Map();
  return {
    name: 'greenfire-map-saver',
    apply: 'serve',
    async hotUpdate({ file, read, server }) {
      const path = slashes(file);
      if (!MAP_FILE.test(path)) return undefined;
      const saved = written.get(path);
      const text = await read();
      if (saved !== undefined && saved.startsWith(text)) return [];
      server.ws.send({ type: 'full-reload' });
      return [];
    },
    configureServer(server) {
      server.middlewares.use(ENDPOINT, (req, res) => {
        const mapKey = String(req.url || '').replace(/^\/+/, '');
        if (req.method === 'POST' && req.headers['x-map-read'] === '1') {
          readMap(res, mapKey);
          return;
        }
        if (req.method !== 'POST') {
          send(res, 405, { error: 'metoda není povolená' });
          return;
        }
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
          size += chunk.length;
          if (size > BODY_LIMIT) {
            send(res, 413, { error: 'mapa je příliš velká' });
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });
        req.on('end', async () => {
          const problem = checkMapKey(mapKey);
          if (problem) {
            send(res, 400, { error: problem });
            return;
          }
          let body;
          try {
            body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch {
            send(res, 400, { error: 'tělo není platná mapa' });
            return;
          }
          if (!isSavedMap(body)) {
            send(res, 400, { error: 'tělo nevypadá jako mapa' });
            return;
          }
          const target = `${MAP_DIR}${mapKey}/map.json`;
          const text = JSON.stringify(body);
          try {
            written.set(slashes(target), text);
            await writeFile(target, text, 'utf8');
          } catch {
            send(res, 500, { error: 'zápis do souboru selhal' });
            return;
          }
          send(res, 200, { ok: true });
        });
      });
    },
  };
}

function checkMapKey(mapKey) {
  if (!mapKey) return 'chybí název mapy';
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(mapKey)) return 'neplatný název mapy';
  return null;
}

function isSavedMap(body) {
  return isMapFile(body) && typeof body.mapKey === 'string' && !checkMapKey(body.mapKey);
}

function readMap(res, mapKey) {
  const problem = checkMapKey(mapKey);
  if (problem) {
    send(res, 400, { error: problem });
    return;
  }
  readFile(`${MAP_DIR}${mapKey}/map.json`, 'utf8')
    .then((text) => {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(text);
    })
    .catch(() => send(res, 404, { error: 'soubor mapy chybí' }));
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
