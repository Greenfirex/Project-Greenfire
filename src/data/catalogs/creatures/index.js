// Registr tvorů — jediné místo, které ví, jací tvorové ve hře existují.
// Každý tvor má vlastní soubor; tady se jen poskládají do mapy a přidají pomocné funkce.
import { SNAPPING_TURTLE } from './snappingTurtle.js';
import { SAND_DEVIL } from './sandDevil.js';
import { KOA_TIKI } from './koaTiki.js';
import { GNAW_RAT } from './gnawRat.js';
import { WILD_BOAR } from './wildBoar.js';
import { POISON_TOAD } from './poisonToad.js';
import { GOBLIN_HUNTRESS } from './goblinHuntress.js';
import { GOBLIN_WARRIOR } from './goblinWarrior.js';
import { GOBLIN_SHAMAN } from './goblinShaman.js';
import { SKELETON_WARRIOR } from './skeletonWarrior.js';
import { SKELETON_CROSSBOWMAN } from './skeletonCrossbowman.js';
import { LICH } from './lich.js';
import { CAVE_SPIDER } from './caveSpider.js';
import { PIRATE_HERMIT } from './pirateHermit.js';
import { PIRATE_COOK } from './pirateCook.js';
import { PIRATE_DECKHAND } from './pirateDeckhand.js';
import { PIRATE_LOUNGER } from './pirateLounger.js';
import { PIRATE_GUARD } from './pirateGuard.js';
import { PIRATE_SALVAGER } from './pirateSalvager.js';
import { PIRATE_LOOKOUT } from './pirateLookout.js';
import { PIRATE_INNKEEPER } from './pirateInnkeeper.js';
import { PIRATE_DRUNKARD } from './pirateDrunkard.js';
import { PIRATE_DOCKHAND } from './pirateDockhand.js';
import { NATIVE_HUNTER } from './nativeHunter.js';
import { NATIVE_SENTRY } from './nativeSentry.js';
import { MORGANA } from './morgana.js';
import { OLD_HUNTER } from './oldHunter.js';
import { zeroResistances } from '../damage.js';

export const CREATURE_TYPES = {
  snapping_turtle: SNAPPING_TURTLE,
  sand_devil: SAND_DEVIL,
  koa_tiki: KOA_TIKI,
  gnaw_rat: GNAW_RAT,
  wild_boar: WILD_BOAR,
  poison_toad: POISON_TOAD,
  goblin_huntress: GOBLIN_HUNTRESS,
  goblin_warrior: GOBLIN_WARRIOR,
  goblin_shaman: GOBLIN_SHAMAN,
  skeleton_warrior: SKELETON_WARRIOR,
  skeleton_crossbowman: SKELETON_CROSSBOWMAN,
  lich: LICH,
  cave_spider: CAVE_SPIDER,
  pirate_hermit: PIRATE_HERMIT,
  pirate_cook: PIRATE_COOK,
  pirate_deckhand: PIRATE_DECKHAND,
  pirate_lounger: PIRATE_LOUNGER,
  pirate_guard: PIRATE_GUARD,
  pirate_salvager: PIRATE_SALVAGER,
  pirate_lookout: PIRATE_LOOKOUT,
  pirate_innkeeper: PIRATE_INNKEEPER,
  pirate_drunkard: PIRATE_DRUNKARD,
  pirate_dockhand: PIRATE_DOCKHAND,
  native_hunter: NATIVE_HUNTER,
  native_sentry: NATIVE_SENTRY,
  morgana: MORGANA,
  old_hunter: OLD_HUNTER,
};

export const CREATURE_KEYS = Object.keys(CREATURE_TYPES);

export const PACK_CALL_RANGE = 10;

export const CREATURE_FLAGS = ['pack', 'guard', 'once'];

export function lootRules(type, tier) {
  return Object.entries((tier && tier.loot) || (type && type.loot) || {}).map(([itemKey, rule]) => {
    const plain = Number.isFinite(rule);
    const count = plain ? rule : rule && rule.count !== undefined ? rule.count : 1;
    const [min, max] = Array.isArray(count) ? count : [count, count];
    const chance = !plain && rule && Number.isFinite(rule.chance) ? rule.chance : 1;
    return { itemKey, min, max, chance };
  }).filter((rule) => rule.max > 0 && rule.chance > 0);
}

export function lootOverview(type) {
  const tiers = Object.values((type && type.tiers) || {});
  const found = new Map();
  for (const tier of tiers) {
    for (const rule of lootRules(type, tier)) {
      const known = found.get(rule.itemKey) || { ...rule, chance: 0 };
      found.set(rule.itemKey, {
        itemKey: rule.itemKey,
        min: Math.min(known.min, rule.min),
        max: Math.max(known.max, rule.max),
        chance: known.chance + rule.chance / tiers.length,
      });
    }
  }
  return [...found.values()].map((rule) => ({ ...rule, always: rule.chance > 0.999 }));
}

export function rollLoot(type, tier) {
  const out = {};
  for (const { itemKey, min, max, chance } of lootRules(type, tier)) {
    if (Math.random() >= chance) continue;
    const amount = min + Math.floor(Math.random() * (max - min + 1));
    if (amount > 0) out[itemKey] = amount;
  }
  return out;
}

export function getCreatureType(key) {
  return CREATURE_TYPES[key] || null;
}

export function getCreatureTier(type, key) {
  if (!type || !type.tiers) return null;
  return type.tiers[key] || type.tiers[type.defaultTier] || Object.values(type.tiers)[0];
}

export function creatureResistances(type, tier) {
  const merged = zeroResistances();
  for (const source of [type && type.resistances, tier && tier.resistances]) {
    for (const [key, value] of Object.entries(source || {})) {
      if (Object.hasOwn(merged, key) && Number.isFinite(value)) merged[key] = value;
    }
  }
  return merged;
}

export function creatureLength(type) {
  return Number.isFinite(type && type.length) ? type.length : 1;
}

export function creatureBounds(type, root) {
  const loose = (type && type.looseParts) || [];
  if (!loose.length) return root.getHierarchyBoundingVectors(true);
  const fixed = (mesh) => {
    for (let node = mesh; node; node = node.parent) if (loose.includes(node.name)) return false;
    return true;
  };
  return root.getHierarchyBoundingVectors(true, fixed);
}

export function creatureStat(type, tier, key) {
  const tierValue = tier ? tier[key] : undefined;
  if (Number.isFinite(tierValue)) return tierValue;
  const baseValue = type ? type[key] : undefined;
  return Number.isFinite(baseValue) ? baseValue : 0;
}

export function creaturePoison(type, tier) {
  const poison = type && (type.poison || (type.ranged && type.ranged.poison));
  return poison ? { ...poison, damage: (tier && tier.poisonDamage) ?? poison.damage } : null;
}

export function tierTint(tier) {
  const tint = tier && Array.isArray(tier.tint) ? tier.tint : [1, 1, 1];
  return { r: tint[0], g: tint[1], b: tint[2] };
}

export function creatureScale(type, tier) {
  const base = type && Number.isFinite(type.scale) ? type.scale : 1;
  const tierScale = tier && Number.isFinite(tier.scale) ? tier.scale : 1;
  return base * tierScale;
}
