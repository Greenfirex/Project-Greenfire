// Dovednosti, které hráče učí postavy ve světě: zacházení se zbraněmi (s technikou na pravé tlačítko) a tělo.
// Každá má tři stupně; stupeň říká, co dává celkem (ne navíc k předchozímu). Cena stupně je v bodech učení a zlaťácích.
// Kdo učí, je u dovednosti (klíč rozhovoru postavy a nejvyšší stupeň, který naučí).

export const SKILL_PROGRESS = {
  pointsPerLevel: 2,
  start: { brawl: 1 },
};

export const SKILL_STAGE_NAMES = ['Neučený', 'Učeň', 'Bojovník', 'Mistr'];

export const SKILL_COSTS = [
  { points: 1, gold: 0 },
  { points: 2, gold: 50 },
  { points: 3, gold: 150 },
];

export const SKILL_GROUPS = [
  { key: 'weapon', label: 'Zbraně' },
  { key: 'body', label: 'Tělo' },
];

export const SKILL_EFFECT_TEXT = {
  attack: (value) => `útok +${value}`,
  damage: (value) => `rána +${value} %`,
  techniqueCost: (value) => `technika o ${-value} energie levnější`,
  health: (value) => `zdraví +${value}`,
  stamina: (value) => `energie +${value}`,
  staminaRegen: (value) => `energie se doplňuje o ${value} % rychleji`,
  sprintCost: (value) => `běh stojí o ${value} % méně energie`,
  dodgeCost: (value) => `úskok o ${-value} energie levnější`,
  carry: (value) => `nosnost +${value} kg`,
};

export const SKILLS = {
  blade: {
    group: 'weapon',
    label: 'Jednoruční zbraně',
    lore: 'Šavle, sekery, kyje i krumpáč. Kdo se nenaučí držet čepel, toho čepel naučí krvácet.',
    technique: { label: 'Drtivá rána', text: 'Silný úder přes kryt nepřítele.', damage: 1.5, cost: 22 },
    stages: [
      { attack: 2, damage: 10 },
      { attack: 4, damage: 20, techniqueCost: -6 },
      { attack: 6, damage: 30, techniqueCost: -10 },
    ],
    teachers: [{ npc: 'hermit', upTo: 2 }],
  },
  spear: {
    group: 'weapon',
    label: 'Kopí',
    lore: 'Dlouhá zbraň drží zubaté tlamy dál od tvého hrdla.',
    technique: { label: 'Otočka s výpadem', text: 'Úder kolem dokola, zasáhne všechny kolem.', damage: 1.5, cost: 30 },
    stages: [
      { attack: 2, damage: 10 },
      { attack: 4, damage: 20, techniqueCost: -8 },
      { attack: 6, damage: 30, techniqueCost: -12 },
    ],
    teachers: [{ npc: 'hermit', upTo: 1 }],
  },
  bow: {
    group: 'weapon',
    label: 'Luk',
    lore: 'Šíp nedělá hluk, dokud nenajde cíl.',
    technique: { label: 'Mířený výstřel', text: 'Pomalejší, ale silnější výstřel.', damage: 1.5, cost: 22 },
    stages: [
      { attack: 2, damage: 10 },
      { attack: 4, damage: 20, techniqueCost: -6 },
      { attack: 6, damage: 30, techniqueCost: -10 },
    ],
    teachers: [{ npc: 'hermit', upTo: 1 }],
  },
  brawl: {
    group: 'weapon',
    label: 'Rvačka',
    lore: 'Když není po ruce šavle, poslouží pěst a podrážka.',
    technique: { label: 'Kop', text: 'Prudký kop, který odstrčí i větší tvory.', damage: 1.5, cost: 16 },
    stages: [
      { attack: 1, damage: 10 },
      { attack: 2, damage: 25, techniqueCost: -4 },
      { attack: 4, damage: 40, techniqueCost: -6 },
    ],
    teachers: [{ npc: 'hermit', upTo: 3 }],
  },
  tough: {
    group: 'body',
    label: 'Houževnatost',
    lore: 'Na ostrově přežije ten, kdo vydrží víc ran, než stačí rozdat.',
    stages: [
      { health: 50 },
      { health: 120 },
      { health: 200 },
    ],
    teachers: [{ npc: 'hermit', upTo: 2 }],
  },
  breath: {
    group: 'body',
    label: 'Dlouhý dech',
    lore: 'Kdo umí dýchat, ten doběhne i to, co ho honí.',
    stages: [
      { stamina: 10 },
      { stamina: 20, staminaRegen: 20 },
      { stamina: 30, staminaRegen: 20, sprintCost: 25 },
    ],
    teachers: [{ npc: 'hermit', upTo: 2 }],
  },
  agile: {
    group: 'body',
    label: 'Mrštnost',
    lore: 'Nejlepší rána je ta, která tě mine.',
    stages: [
      { dodgeCost: -4 },
      { dodgeCost: -7 },
      { dodgeCost: -10 },
    ],
    teachers: [{ npc: 'hermit', upTo: 1 }],
  },
  mule: {
    group: 'body',
    label: 'Mezek',
    lore: 'Silná záda unesou víc kořisti. A víc rumu.',
    stages: [
      { carry: 10 },
      { carry: 20 },
      { carry: 35 },
    ],
    teachers: [{ npc: 'hermit', upTo: 3 }],
  },
};

export const SKILL_KEYS = Object.keys(SKILLS);

export const SKILL_MAX_LEVEL = SKILL_COSTS.length;

export function skillStage(key, level) {
  const skill = SKILLS[key];
  if (!skill || !(level >= 1)) return {};
  return skill.stages[Math.min(level, skill.stages.length) - 1] || {};
}

export function skillTechnique(key, level) {
  const skill = SKILLS[key];
  if (!skill || !skill.technique || !(level >= 1)) return null;
  const stage = skillStage(key, level);
  return { ...skill.technique, cost: Math.max(0, skill.technique.cost + (stage.techniqueCost || 0)) };
}

export function skillEffectText(effects) {
  return Object.entries(effects || {})
    .filter(([key, value]) => SKILL_EFFECT_TEXT[key] && Number.isFinite(value) && value !== 0)
    .map(([key, value]) => SKILL_EFFECT_TEXT[key](value));
}

export function skillTeacherLimit(key, npc) {
  const skill = SKILLS[key];
  const teacher = skill ? skill.teachers.find((entry) => entry.npc === npc) : null;
  return teacher ? teacher.upTo : 0;
}
