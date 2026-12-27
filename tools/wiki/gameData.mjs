// Načte data hry (katalogy ze src/data/catalogs) tak, jak jsou, aby z nich šla vytvořit wiki. Jen čte, nic nemění.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@babylonjs/') && !specifier.endsWith('.js')) return next(`${specifier}.js`, context);
    return next(specifier, context);
  },
});

const src = (path) => import(new URL(`../../src/${path}`, import.meta.url));
const from = (name) => src(`data/catalogs/${name}`);

export const creatures = await from('creatures/index.js');
export const quests = await from('quests.js');
export const questFoes = await from('questFoes.js');
export const items = await from('items.js');
export const dialogues = await from('dialogues.js');
export const merchants = await from('merchants.js');
export const chapters = await from('chapters.js');
export const readings = await from('readings.js');
export const damage = await from('damage.js');
export const maps = await from('maps.js');
export const buildings = await from('buildings.js');
export const runes = await from('runes.js');
export const skills = await from('skills.js');
export const decorations = await from('decorations.js');
export const lootTables = await from('lootTables.js');
export const fishing = await from('fishing.js');
export const fish = await from('fish.js');
export const loot = await src('utils/lootContents.js');
export const caveNames = await src('data/maps/caveNames.js');
export const player = await from('player.js');
export const statInfo = await from('statInfo.js');
export const sceneSkills = await src('scenes/sceneSkills.js');
export const skillIcons = await src('ui/skillIcons.js');
export const itemStats = await src('ui/itemStats.js');
