// Co je hráč zač — výchozí čísla postavy, její vlastnosti (síla, obratnost, výdrž, inteligence) a úrovně na jednom místě.
// Čísla postavy platí pro průměrné vlastnosti; každý bod nad průměrem přidá, pod ním ubere.
import { zeroResistances } from './damage.js';

export const PLAYER_ATTRIBUTES = {
  average: 10,
  list: [
    { key: 'strength', start: 10, effects: { damage: 4, carry: 3 } },
    { key: 'agility', start: 10, effects: { attack: 1, defense: 1 } },
    { key: 'endurance', start: 10, effects: { health: 20, stamina: 5 } },
    { key: 'intelligence', start: 10, effects: { magicResist: 2, spellPower: 5, spellTime: 3 } },
  ],
};

export const ATTRIBUTE_KEYS = PLAYER_ATTRIBUTES.list.map((entry) => entry.key);

export const PLAYER_LEVELS = {
  firstLevelXp: 100,
  extraXpPerLevel: 50,
  pointsPerLevel: 3,
};

export function xpForNextLevel(level) {
  const current = Number.isFinite(level) && level >= 1 ? Math.floor(level) : 1;
  return PLAYER_LEVELS.firstLevelXp + (current - 1) * PLAYER_LEVELS.extraXpPerLevel;
}

export function startAttributes() {
  return Object.fromEntries(PLAYER_ATTRIBUTES.list.map((entry) => [entry.key, entry.start]));
}

export function attributeBonus(attributes) {
  const total = {};
  for (const entry of PLAYER_ATTRIBUTES.list) {
    const value = attributes && Number.isFinite(attributes[entry.key]) ? attributes[entry.key] : entry.start;
    const points = value - PLAYER_ATTRIBUTES.average;
    for (const [effect, perPoint] of Object.entries(entry.effects)) {
      total[effect] = (total[effect] || 0) + points * perPoint;
    }
  }
  return total;
}

export const PLAYER_BASE = {
  startItems: { gold: 25, torch: 3, rusty_saber: 1, stone_axe: 1, rum: 5, stone_pick: 1, roast_mushroom: 5, scroll_magic_armor: 5, scroll_magic_light: 5, scroll_sixth_sense: 5, scroll_fire_arrow: 5, scroll_ice_arrow: 5, scroll_chain_lightning: 5, bow: 1, arrow: 30, quiver: 1, leather: 3, spear: 1, turtle_shield: 1, ...(import.meta.env?.DEV ? { sand_bracer: 1, sand_helmet: 1, sand_greave: 1, sand_chest: 1, sand_belt: 1, shell_amulet: 1, water_bottle_empty: 1 } : {}) },
  maxHealth: 500,
  attack: 12,
  defense: 10,
  armor: 0,
  carryWeight: 60,
  resistances: zeroResistances(),
  soak: { rainSeconds: 90, waterSeconds: 15, waterDepth: 0.1, drySeconds: 240, roofSeconds: 120, fireSeconds: 35, fireReach: 3.5, dampAt: 0.15, soakedAt: 0.6 },
  regenPauseAfterHitSeconds: 8,
  maxPoisonDamage: 120,
  sleep: { maxHours: 12, fullHealHours: 8, needsPace: 0.5, dangerReach: 20, clearsAwakeHours: 6 },
  handReach: {
    distance: 2.6,
    heightLimit: 1,
    pickup: 0.8,
    harvest: 1.4,
    standGap: 0.45,
  },
  punch: {
    damage: 20,
    attack: 1,
    damageType: 'blunt',
    hitSound: 'hitPunch',
    heightLimit: 0.9,
    primary: { reach: 1.4, arc: 50, cooldown: 0.9, anim: ['punchLeft', 'punch', 'kick'] },
    finisher: { label: 'Kop', damage: 1.5, reach: 0.25, interrupt: true, knockdown: true },
  },
  dodge: {
    distance: 3.0,
    seconds: 0.75,
    cooldown: 0.4,
    cost: 20,
    immunity: 0.5,
  },
  stamina: {
    max: 100,
    sprintPerSecond: 18,
    attackCost: 0,
    gatherCost: 6,
    regenDelaySeconds: 1.2,
    regenPerSecond: 14,
    combatRegenPerSecond: 5,
    combatRegenDelaySeconds: 2,
    combatLingerSeconds: 5,
    sprintResumeShare: 0.2,
  },
  survival: {
    max: 100,
    hungerOverfill: 150,
    hungerPerSecond: 0.11,
    thirstPerSecond: 0.17,
    sprintFactor: 1.5,
  },
  drink: {
    thirst: 35,
  },
};
