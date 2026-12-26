// Připraví malovaný výhled pro obrazovku spánku: noc, svítání a den zmenší pro hru a z verze s purpurovou
// oblohou udělá masku krajiny, za kterou zapadá měsíc a slunce. Měsíci a slunci na černém pozadí udělá z černé průhlednou. Zdroje z Gemini leží v _sources/, výsledek v public/assets/ui/sleep/.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, '_sources');
const TARGET = path.join(ROOT, 'public', 'assets', 'ui', 'sleep');
const VIEWS = {
  'night.jpg': 'Gemini_Generated_Image_7bc8308b51ba27c4.jpeg',
  'dawn.jpg': 'Gemini_Generated_Image_7ae3fad29f8e8ec3.jpeg',
  'day.jpg': 'Gemini_Generated_Image_a29192270e77ed06.jpeg',
};
const SKY_KEY = 'Gemini_Generated_Image_42d1d72af9795a7f.jpeg';
const BODIES = {
  'moon.webp': { source: 'Gemini_Generated_Image_b5cd773e66b053a0.jpeg', disc: 270, half: 400, size: 320 },
  'sun.webp': { source: 'Gemini_Generated_Image_87438dc723db9060.jpeg', disc: 98, half: 500, size: 640 },
};
const EDGE = 6;
const BLACK = 3;
const KEY_FROM = 40;
const KEY_TO = 150;

async function landMask() {
  const { data, info } = await sharp(path.join(SOURCE, SKY_KEY)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const spill = Math.max(0, Math.min(data[i], data[i + 2]) - data[i + 1]);
    const sky = Math.min(1, Math.max(0, (spill - KEY_FROM) / (KEY_TO - KEY_FROM)));
    data[i] = 0;
    data[i + 1] = 0;
    data[i + 2] = 0;
    data[i + 3] = Math.round(255 * (1 - sky));
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(path.join(TARGET, 'land.png'));
}

async function skyBody(name, { source, disc, half, size }) {
  const { data, info } = await sharp(path.join(SOURCE, source)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const middle = info.width / 2;
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const i = (y * info.width + x) * 4;
      const inside = Math.min(1, Math.max(0, (disc - Math.hypot(x - middle, y - middle)) / EDGE));
      const light = Math.max(data[i], data[i + 1], data[i + 2]);
      const glow = Math.max(0, light - BLACK) / (255 - BLACK);
      const alpha = Math.max(inside, glow);
      for (let c = 0; c < 3; c += 1) data[i + c] = alpha > 0 ? Math.min(255, Math.round(data[i + c] / alpha)) : 0;
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: middle - half, top: middle - half, width: half * 2, height: half * 2 })
    .resize(size)
    .webp({ quality: 90, alphaQuality: 95 })
    .toFile(path.join(TARGET, name));
}

(async () => {
  fs.mkdirSync(TARGET, { recursive: true });
  for (const [name, source] of Object.entries(VIEWS)) {
    await sharp(path.join(SOURCE, source)).jpeg({ quality: 88 }).toFile(path.join(TARGET, name));
  }
  await landMask();
  for (const [name, body] of Object.entries(BODIES)) await skyBody(name, body);
  for (const name of fs.readdirSync(TARGET)) console.log(name, Math.round(fs.statSync(path.join(TARGET, name)).size / 1024), 'kB');
})();
