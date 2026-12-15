// Připraví obrázek stébla bambusu z obrázku z Gemini: levý a pravý okraj prolne s prostředkem, takže dokola stébla nevznikne šev.
// Po délce navazovat nemusí, každý článek mezi kolénky začíná obrázek znovu. node tools/bambooTexture.mjs
import sharp from 'sharp';

const SOURCE = '_sources/bambootexture.jpeg';
const TARGET = 'public/assets/nature/textures/bamboo_stalk.jpg';
const SIZE = 512;
const FADE = 0.22;

const { data, info } = await sharp(SOURCE).removeAlpha().resize(SIZE, SIZE).raw().toBuffer({ resolveWithObject: true });
const out = Buffer.alloc(data.length);
const half = SIZE / 2;
for (let x = 0; x < SIZE; x += 1) {
  const edge = Math.min(x, SIZE - 1 - x) / SIZE;
  const t = Math.min(1, edge / FADE);
  const keep = t * t * (3 - 2 * t);
  const other = (x + half) % SIZE;
  for (let y = 0; y < SIZE; y += 1) {
    for (let c = 0; c < info.channels; c += 1) {
      const a = data[(y * SIZE + x) * info.channels + c];
      const b = data[(y * SIZE + other) * info.channels + c];
      out[(y * SIZE + x) * info.channels + c] = Math.round(a * keep + b * (1 - keep));
    }
  }
}
await sharp(out, { raw: { width: SIZE, height: SIZE, channels: info.channels } }).jpeg({ quality: 88 }).toFile(TARGET);
console.log(`hotovo: ${TARGET}`);
