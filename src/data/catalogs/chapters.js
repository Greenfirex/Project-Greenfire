// Kapitoly hlavního příběhu — popisek (Prolog, Kapitola 1), název a obrázek karty, která se ukáže, když začne první úkol kapitoly.
// Úkol se ke kapitole hlásí klíčem `chapter` v quests.js. Kapitola bez obrázku dostane jen běžné oznámení na pásce.
import { ASSET_DIRS } from './assetPaths.js';

export const CHAPTERS = {
  prologue: { label: 'Prolog', title: 'Ztroskotání', image: `${ASSET_DIRS.chapters}prologue.jpg` },
  chapter1: { label: 'Kapitola 1', title: 'Kapitánův deník', image: `${ASSET_DIRS.chapters}chapter1.jpg` },
};
