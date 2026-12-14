// Ikona předmětu pro inventář, log a výrobu — bere se z katalogu předmětů.
import { ITEM_TYPES } from '../data/catalogs/items.js';

export function itemIcon(key) {
  const def = ITEM_TYPES[key];
  return (def && def.icon) || '•';
}

export function itemImage(key, amount = 1) {
  const def = ITEM_TYPES[key];
  const stacked = def && def.stackImages && def.stackImages.findLast(([from]) => amount >= from);
  return (stacked && stacked[1]) || (def && def.image) || null;
}

export function fillItemIcon(el, key, amount) {
  return fillIcon(el, itemImage(key, amount), itemIcon(key));
}

export function fillIcon(el, src, fallback) {
  el.replaceChildren();
  if (!src) {
    el.textContent = fallback;
    return el;
  }
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.draggable = false;
  img.addEventListener('error', () => {
    img.remove();
    el.textContent = fallback;
  });
  el.appendChild(img);
  return el;
}

export function itemIconElement(key, className = '', amount) {
  const el = document.createElement('span');
  if (className) el.className = className;
  return fillItemIcon(el, key, amount);
}
