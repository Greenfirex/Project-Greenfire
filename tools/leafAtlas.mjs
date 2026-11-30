// Složí atlas listí pro koruny stromů z obrázků z Gemini (tři trsy pod sebou na fialovém nebo levandulovém pozadí):
// vyřízne fialové pozadí, stín i nádech na okrajích, najde tři trsy a každý vycentruje do vlastního okna.
// Každý obrázek je jeden sloupec atlasu, okna jdou po sloupcích zdola nahoru (jako `leafUv` v katalogu stromů).
//   node tools/leafAtlas.mjs public/assets/nature/textures/fig_leaf.png "_sources/fikovnik list 1.jpg" "_sources/fikovnik list 2.jpg"
import sharp from 'sharp';

const CELL_WIDTH = 512;
const CELL_HEIGHT = 358;
const MARGIN = 6;
const KEY_SOFT = 0.06;
const KEY_HARD = 0.16;
const SPRAYS = 3;
const SEARCHES = [[4, 3], [4, 1], [2, 1], [2, 0]];

function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

async function cutOut(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const spill = Math.max(0, b - g);
    out[j] = r - Math.max(0, Math.min(r, b) - g);
    out[j + 1] = g;
    out[j + 2] = b - spill;
    out[j + 3] = Math.round(255 * (1 - smoothstep(KEY_SOFT, KEY_HARD, spill / Math.max(1, r, g, b))));
  }
  return { data: out, width: info.width, height: info.height };
}

function sprays(image) {
  for (const [grid, reach] of SEARCHES) {
    const found = spraysWith(image, grid, reach);
    if (found) return found;
  }
  throw new Error(`Nenašel jsem ${SPRAYS} oddělené trsy ani s nejjemnějším hledáním.`);
}

function spraysWith(image, GRID, REACH) {
  const columns = Math.ceil(image.width / GRID);
  const rows = Math.ceil(image.height / GRID);
  const solid = new Uint8Array(columns * rows);
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] > 128) solid[Math.floor(y / GRID) * columns + Math.floor(x / GRID)] = 1;
    }
  }
  const grown = new Uint8Array(solid.length);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      if (!solid[y * columns + x]) continue;
      for (let dy = -REACH; dy <= REACH; dy += 1) {
        for (let dx = -REACH; dx <= REACH; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < columns && ny < rows) grown[ny * columns + nx] = 1;
        }
      }
    }
  }
  const label = new Int32Array(solid.length).fill(-1);
  const groups = [];
  for (let start = 0; start < grown.length; start += 1) {
    if (!grown[start] || label[start] >= 0) continue;
    const group = { id: groups.length, cells: 0, left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const stack = [start];
    label[start] = group.id;
    while (stack.length) {
      const cell = stack.pop();
      const x = cell % columns;
      const y = Math.floor(cell / columns);
      group.cells += solid[cell];
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
        const next = ny * columns + nx;
        if (!grown[next] || label[next] >= 0) continue;
        label[next] = group.id;
        stack.push(next);
      }
    }
    groups.push(group);
  }
  const big = groups.sort((a, b) => b.cells - a.cells).slice(0, SPRAYS);
  if (big.length !== SPRAYS || big[SPRAYS - 1].cells < big[0].cells * 0.2) return null;
  const keep = new Set(big.map((group) => group.id));
  const byId = new Map(big.map((group) => [group.id, group]));
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const at = (y * image.width + x) * 4;
      const owner = label[Math.floor(y / GRID) * columns + Math.floor(x / GRID)];
      if (!keep.has(owner)) {
        image.data[at + 3] = 0;
        continue;
      }
      if (image.data[at + 3] === 0) continue;
      const group = byId.get(owner);
      group.left = Math.min(group.left, x);
      group.top = Math.min(group.top, y);
      group.right = Math.max(group.right, x + 1);
      group.bottom = Math.max(group.bottom, y + 1);
    }
  }
  return big.sort((a, b) => a.top + a.bottom - b.top - b.bottom).map((group) => ({ id: group.id, label, columns, grid: GRID, box: {
    left: group.left, top: group.top, width: group.right - group.left, height: group.bottom - group.top,
  } }));
}

function only(image, spray) {
  const data = Buffer.from(image.data);
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (spray.label[Math.floor(y / spray.grid) * spray.columns + Math.floor(x / spray.grid)] !== spray.id) data[(y * image.width + x) * 4 + 3] = 0;
    }
  }
  return sharp(data, { raw: { width: image.width, height: image.height, channels: 4 } });
}

const [target, ...sources] = process.argv.slice(2);
if (!target || !sources.length) throw new Error('Použití: node tools/leafAtlas.mjs cíl.png obrázek1 [obrázek2 …]');
const pieces = [];
for (const [column, file] of sources.entries()) {
  const image = await cutOut(file);
  for (const [index, spray] of sprays(image).entries()) {
    const picture = await only(image, spray).extract(spray.box).resize({
      width: CELL_WIDTH - MARGIN * 2, height: CELL_HEIGHT - MARGIN * 2, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 },
    }).png().toBuffer();
    pieces.push({ input: picture, left: column * CELL_WIDTH + MARGIN, top: index * CELL_HEIGHT + MARGIN });
  }
}
await sharp({ create: { width: CELL_WIDTH * sources.length, height: CELL_HEIGHT * SPRAYS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(pieces).png({ palette: true, quality: 95, effort: 10 }).toFile(target);
console.log(`hotovo: ${target} | ${sources.length} × ${SPRAYS} trsy | ${CELL_WIDTH * sources.length} × ${CELL_HEIGHT * SPRAYS} px`);
