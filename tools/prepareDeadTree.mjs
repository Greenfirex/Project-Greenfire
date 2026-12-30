// Vyrobí suchou akácii na duny: vezme kmen a větve živé akácie a kůru vybělí na slunci vyšisované dřevo.
// Spuštění z rootu: node tools/prepareDeadTree.mjs
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const FOLDER = 'public/assets/nature/plants/';
const MEAN_LIGHT = 138;
const CONTRAST = 1.5;
const WOOD = [1.1, 1, 0.85];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const document = await io.read(`${FOLDER}acacia.glb`);
for (const material of document.getRoot().listMaterials()) {
  const texture = material.getBaseColorTexture();
  const { data, info } = await sharp(texture.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const light = (i) => data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
  let sum = 0;
  for (let i = 0; i < data.length; i += 3) sum += light(i);
  const mean = sum / (data.length / 3);
  for (let i = 0; i < data.length; i += 3) {
    const value = MEAN_LIGHT + (light(i) - mean) * CONTRAST;
    for (let c = 0; c < 3; c += 1) data[i + c] = Math.max(0, Math.min(255, value * WOOD[c]));
  }
  texture.setImage(await sharp(data, { raw: info }).webp({ quality: 88 }).toBuffer()).setMimeType('image/webp');
  console.log('původní jas kůry', Math.round(mean));
}
await io.write(`${FOLDER}acacia_dead.glb`, document);
