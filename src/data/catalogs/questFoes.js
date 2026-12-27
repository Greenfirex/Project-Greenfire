// Úkoloví tvorové — obyčejný druh s vlastním jménem a odstínem, který v mapě patří k jednomu úkolu (`quest` u tvora v mapě).
// Jméno, odstín a potřebný počet jsou u kroku úkolu (`foe` v quests.js); tady se z nich a z katalogu tvorů složí hotový druh.
import { QUESTS, questStepNeed } from './quests.js';
import { CREATURE_TYPES, getCreatureType } from './creatures/index.js';

function foeType(step) {
  const type = CREATURE_TYPES[step.target];
  const tiers = Object.fromEntries(Object.entries(type.tiers).map(([key, tier]) => [key, { ...tier, tint: step.foe.tint }]));
  return { ...type, label: step.foe.name, tiers };
}

const QUEST_FOES = Object.fromEntries(Object.entries(QUESTS).flatMap(([quest, { title, steps }]) => {
  const step = steps.find((item) => item.foe);
  return step ? [[quest, { quest, title, kind: step.target, need: questStepNeed(step), type: foeType(step), keepsake: step.foe.keepsake || null }]] : [];
}));

export function questFoe(quest) {
  return QUEST_FOES[quest] || null;
}

export function questFoes(kind = null) {
  return Object.values(QUEST_FOES).filter((foe) => !kind || foe.kind === kind);
}

export function questFoeOf(entry) {
  const foe = entry ? questFoe(entry.quest) : null;
  return foe && foe.kind === entry.kind ? foe : null;
}

export function creatureTypeOf(entry) {
  const foe = questFoeOf(entry);
  return foe ? foe.type : getCreatureType(entry.kind);
}

export function neverReturns(entry) {
  return Boolean(entry.once || questFoeOf(entry));
}
