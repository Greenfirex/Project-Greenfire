// Změří plynulost hry na stejných místech mapy v samostatném prohlížeči.
// Výsledky i volitelné snímky uloží do tools/_temp/.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { CELL_SIZE } from '../src/utils/gridMath.js';

const url = process.env.GREENFIRE_URL || 'http://localhost:5174/';
const viewport = { width: 1440, height: 900 };
const rounds = 3;
const sampleMs = 3000;
const warmupMs = 5000;
const playZoom = 18;
const scenes = [
  { name: 'Srub', cx: -14, cz: 9 },
  { name: 'Džungle', cx: -22, cz: 30 },
  { name: 'Gobliní tábor', cx: -41, cz: -7 },
  { name: 'Pobřeží', cx: 36, cz: 7 },
  { name: 'Kostlivcova sluj', cx: -9, cz: -10, level: -1 },
  { name: 'Noční táborák', cx: -14, cz: 9, fire: true },
  { name: 'Editor', cx: -14, cz: 9, editor: true, warmupMs: 15000 },
];

function browserPath() {
  const paths = [process.env.GREENFIRE_BROWSER];
  for (const dir of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]) {
    if (!dir) continue;
    paths.push(join(dir, 'Google/Chrome/Application/chrome.exe'), join(dir, 'Microsoft/Edge/Application/msedge.exe'));
  }
  const found = paths.find(path => path && existsSync(path));
  if (!found) throw new Error('Nastav GREENFIRE_BROWSER na cestu ke Chromu nebo Edge.');
  return found;
}

function prepare(place, size, zoom) {
  const { game } = window.greenfire;
  const camera = game.cameraSystem;
  const level = place.level ?? 0;
  const x = place.cx * size;
  const z = place.cz * size;
  const y = game.standHeightAt(x, z, level);
  if (!game.editorMovePlayer({ x, y, z }, level)) throw new Error(`Neprůchozí místo ${place.name}`);
  game.playerStats.protect(60);
  game.dayNightSystem.setTime((place.fire ? 22 : 9) / 24);
  if (place.fire) {
    const fire = game.campfireSystem.fires.find(item => item.cx === -14 && item.cz === 11 && item.level === 0);
    if (!fire) throw new Error('U srubu chybí táborák.');
    if (!fire.lit) game.campfireSystem.light(fire);
  }
  if (place.editor) game.toggleEditorMode();
  camera.setZoom(place.editor ? camera.maxZoom : zoom);
  game.refreshShadowDepth();
  camera.snapTo(x, z, y);
  return camera.zoom;
}

function measure(place, size, duration, zoom) {
  const { game, scene, engine } = window.greenfire;
  const camera = game.cameraSystem;
  const player = game.playerSystem;
  const valid = () => !game.isLoading && !game.dying && player.level === (place.level ?? 0)
    && Boolean(game.editor.active) === Boolean(place.editor)
    && camera.zoom === zoom && (!place.editor || camera.zoom === camera.maxZoom)
    && Math.hypot(player.root.position.x - place.cx * size, player.root.position.z - place.cz * size) < size;
  return new Promise((resolve, reject) => {
    const intervals = [];
    let active = 0;
    let last;
    let start;
    let draws;
    const observer = scene.onAfterRenderObservable.add(() => {
      const now = performance.now();
      if (!valid()) {
        observer.remove();
        reject(new Error(`Změna polohy nebo režimu během měření – ${place.name}`));
        return;
      }
      if (last === undefined) {
        start = last = now;
        draws = engine._drawCalls.current;
        return;
      }
      intervals.push(now - last);
      last = now;
      active += scene.getActiveMeshes().length;
      if (now - start < duration) return;
      observer.remove();
      const frames = intervals.length;
      intervals.sort((a, b) => a - b);
      resolve({
        frames, fps: frames * 1000 / (now - start),
        p95: intervals[Math.ceil(frames * 0.95) - 1],
        active: active / frames, draws: (engine._drawCalls.current - draws) / frames,
      });
    });
  });
}

async function benchmark() {
  const browser = await puppeteer.launch({ executablePath: browserPath(), headless: true, windowsHide: true, defaultViewport: viewport });
  try {
    const page = await browser.newPage();
    const errors = new Set();
    page.on('pageerror', error => errors.add(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.add(msg.text()); });
    console.log(`Načítám novou hru na ${url}`);
    await page.goto(url, { timeout: 60000 });
    await page.waitForSelector('.main-menu [data-action="new"]', { visible: true, timeout: 60000 });
    await page.click('.main-menu [data-action="new"]');
    await page.waitForFunction(() => window.greenfire?.game.loaded && !window.greenfire.game.isLoading, { timeout: 240000, polling: 500 });
    const info = await page.evaluate(() => {
      const { engine, game } = window.greenfire;
      return { renderer: engine.getGlInfo().renderer, map: game.mapKey, options: game.options };
    });
    if (info.map !== 'glade') throw new Error('Benchmark je připravený pro mapu glade.');
    const date = new Date().toISOString();
    const folder = join('tools', '_temp', 'benchmark-' + date.replace(/[:.]/g, '-'));
    await mkdir(folder, { recursive: true });
    const report = { date, ...info, browser: await browser.version(), viewport, rounds, warmupMs, sampleMs, results: [] };
    try {
      report.commit = execFileSync('git', ['log', '-1', '--format=%h'], { encoding: 'utf8', windowsHide: true }).trim();
    } catch { report.commit = null; }
    console.log(info.renderer, folder);
    for (const place of scenes) {
      const zoom = await page.evaluate(prepare, place, CELL_SIZE, playZoom);
      await new Promise(resolve => setTimeout(resolve, place.warmupMs ?? warmupMs));
      const samples = [];
      for (let i = 0; i < rounds; i++) samples.push(await page.evaluate(measure, place, CELL_SIZE, sampleMs, zoom));
      const median = key => samples.map(sample => sample[key]).sort((a, b) => a - b)[Math.floor(rounds / 2)];
      const row = { scéna: place.name, FPS: +median('fps').toFixed(1), 'p95 ms': +median('p95').toFixed(1),
        aktivní: Math.round(median('active')), vykreslení: Math.round(median('draws')) };
      console.log(place.name, samples.map(s => s.fps.toFixed(1)).join(' / '), 'FPS');
      report.results.push({ place, zoom, row, samples });
      if (process.argv.includes('--screenshots')) await page.screenshot({ path: join(folder, report.results.length + '.jpg'), quality: 85 });
      await writeFile(join(folder, 'results.json'), JSON.stringify({ ...report, errors: [...errors] }, null, 2));
    }
    console.table(report.results.map(result => result.row));
    if (errors.size) throw new Error([...errors].join('\n'));
  } finally {
    await browser.close();
  }
}

benchmark().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
