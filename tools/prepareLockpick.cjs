// Připraví obrázky pro páčení zámku: visací zámky a paklíč zbaví purpurového pozadí, z mosazného středu udělá kotouč,
// který se ve hře otáčí, dřevo truhly prodlouží dolů, z oka na truhle vyřízne levou půlku (kreslí se před obloukem zámku, aby jím procházel) a z paklíče vyrobí i ikonu do batohu. Zdroje z Gemini leží v _sources/, výsledek v public/assets/ui/lockpick/.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, '_sources');
const TARGET = path.join(ROOT, 'public', 'assets', 'ui', 'lockpick');
const ICON = path.join(ROOT, 'public', 'assets', 'ui', 'items', 'lockpick.png');
const LOCKS = {
  'simple.webp': 'Gemini_Generated_Image_ade07456a3b6f657.jpeg',
  'simple_open.webp': 'Gemini_Generated_Image_fecf2ccc28568e79.jpeg',
  'heavy.webp': 'Gemini_Generated_Image_f0f2ad6ef1b842ba.jpeg',
  'heavy_open.webp': 'Gemini_Generated_Image_1fa0adfba1bba919.jpeg',
};
const PICK = 'Gemini_Generated_Image_e6804d5ca1506d52.jpeg';
const CHEST = 'Gemini_Generated_Image_5a924559a98a37ac.jpeg';
const DISC = { x: 512, y: 664, radius: 118 };
const HOOK = 62;
const CHEST_CROP = { left: 106, top: 106, width: 812, height: 812 };
const CHEST_PLANK = { top: 638, bottom: 986, extra: 60 };
const RING = { x: 406, y: 535, outer: 58, inner: 35 };
const LOCK_SIZE = 900;
const ICON_SIZE = 256;
const KEY_FROM = 30;
const KEY_TO = 150;
const WEBP = { quality: 88, alphaQuality: 95 };

async function keyed(source) {
  const { data, info } = await sharp(path.join(SOURCE, source)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const spill = Math.max(0, Math.min(data[i], data[i + 2]) - data[i + 1]);
    const cover = 1 - Math.min(1, Math.max(0, (spill - KEY_FROM) / (KEY_TO - KEY_FROM)));
    data[i] -= spill;
    data[i + 2] -= spill;
    data[i + 3] = Math.round(255 * cover);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

async function disc(source) {
  const { x, y, radius } = DISC;
  const size = radius * 2;
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${radius}" cy="${radius}" r="${radius - 1}"/></svg>`);
  await sharp(path.join(SOURCE, source)).extract({ left: x - radius, top: y - radius, width: size, height: size }).ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }]).webp(WEBP).toFile(path.join(TARGET, 'disc.webp'));
}

async function ring(wood) {
  const { x, y, outer, inner } = RING;
  const band = outer - inner;
  const fade = '<linearGradient id="side"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>'
    + '<linearGradient id="down" x2="0" y2="1"><stop offset=".22" stop-color="#000"/><stop offset=".32" stop-color="#000" stop-opacity="0"/></linearGradient>';
  const mask = Buffer.from(`<svg width="${outer}" height="${outer * 2}"><defs>${fade}<mask id="soft"><rect width="100%" height="100%" fill="url(#side)"/><rect width="100%" height="100%" fill="url(#down)"/></mask></defs><circle mask="url(#soft)" cx="${outer}" cy="${outer}" r="${inner + band / 2}" fill="none" stroke="#000" stroke-width="${band - 1}"/></svg>`);
  await sharp(wood).extract({ left: x - outer, top: y - outer, width: outer, height: outer * 2 }).ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }]).webp(WEBP).toFile(path.join(TARGET, 'ring.webp'));
}

async function main() {
  fs.mkdirSync(TARGET, { recursive: true });
  for (const [name, source] of Object.entries(LOCKS)) {
    await sharp(await keyed(source)).resize(LOCK_SIZE, LOCK_SIZE).webp(WEBP).toFile(path.join(TARGET, name));
  }
  await disc(LOCKS['simple.webp']);
  const pick = await sharp(await keyed(PICK)).trim({ threshold: 20 }).png().toBuffer();
  const { width, height } = await sharp(pick).metadata();
  await sharp(pick).extract({ left: HOOK, top: 0, width: width - HOOK, height }).webp(WEBP).toFile(path.join(TARGET, 'pick.webp'));
  await sharp(await sharp(pick).rotate(-45, { background: '#0000' }).png().toBuffer()).trim()
    .resize(ICON_SIZE - 16, ICON_SIZE - 16, { fit: 'contain', background: '#0000' }).extend({ top: 8, bottom: 8, left: 8, right: 8, background: '#0000' })
    .png({ compressionLevel: 9 }).toFile(ICON);
  const wood = await sharp(path.join(SOURCE, CHEST)).extract(CHEST_CROP).toBuffer();
  const { top, bottom, extra } = CHEST_PLANK;
  const plank = await sharp(wood).extract({ left: 0, top, width: CHEST_CROP.width, height: extra }).flop().toBuffer();
  await sharp(await sharp(wood).extend({ bottom: bottom + extra - CHEST_CROP.height, extendWith: 'mirror' }).toBuffer())
    .composite([{ input: plank, left: 0, top: bottom }]).webp({ quality: 84 }).toFile(path.join(TARGET, 'chest.webp'));
  await ring(wood);
  for (const name of fs.readdirSync(TARGET)) {
    const size = await sharp(path.join(TARGET, name)).metadata().catch(() => null);
    if (size) console.log(name, size.width, size.height, `${Math.round(fs.statSync(path.join(TARGET, name)).size / 1024)} kB`);
  }
}

main();
