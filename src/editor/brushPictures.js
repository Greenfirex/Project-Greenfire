// Který obrázek patří ke kterému štětci, druhu nebo věci v editoru.
// Věci se fotí z jejich modelu až ve chvíli, kdy jsou na obrazovce; tvorové mají portrét z bestiáře a povrchy svou texturu.
import { BRUSHES } from '../data/catalogs/brushes.js';
import { ASSET_DIRS } from '../data/catalogs/assetPaths.js';
import { CREATURE_TYPES } from '../data/catalogs/creatures/index.js';
import { GRASS_ORDER } from '../data/catalogs/grass.js';
import { WATER_PLANTS, WATER_PLANT_KEYS } from '../data/catalogs/waterPlants.js';

let photographer = null;
const wanted = new WeakMap();
let watcher = null;

export function usePhotographer(photos) {
  photographer = photos;
}

function pictureOf({ brushKey, style, species }) {
  const brush = BRUSHES[brushKey];
  if (!brush) return null;
  const chosen = style || brush.style;
  if (brush.creature) return CREATURE_TYPES[brush.creatureKind].bestiary ? { url: `${ASSET_DIRS.bestiary}${brush.creatureKind}.png` } : null;
  if (brush.texture) return { url: brush.texture[chosen] };
  if (brush.deco) return { kind: 'deco', key: species || (brush.poolByStyle ? brush.poolByStyle[chosen] : brush.pool)[0] };
  if (brush.fish) return { kind: 'fish', key: chosen };
  if (brush.animals) return { kind: 'animal', key: brush.animals };
  if (brush.waterPlant) return WATER_PLANTS[chosen] ? { kind: 'water', key: style ? chosen : WATER_PLANT_KEYS[1] } : null;
  if (brush.flora) return { kind: 'grass', key: GRASS_ORDER[0] };
  return null;
}

function show(box, url) {
  if (url) box.style.backgroundImage = `url("${url}")`;
}

function watch(box, picture) {
  if (!watcher) {
    watcher = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        watcher.unobserve(target);
        const { kind, key } = wanted.get(target);
        photographer.photo(kind, key).then((url) => show(target, url));
      }
    });
  }
  wanted.set(box, picture);
  watcher.observe(box);
}

export function addPicture(button, choice) {
  const picture = pictureOf(choice);
  if (!picture) return;
  const box = document.createElement('i');
  box.className = 'editor-picture';
  if (picture.url) show(box, picture.url);
  else watch(box, picture);
  button.prepend(box);
  button.classList.add('has-picture');
}
