// Dovednosti, které hráče učí postavy ve světě: zacházení se zbraněmi, tělo a řemeslo.
// Kromě Neučeného má každá dva stupně k naučení (Učeň, Bojovník); stupeň říká, co dává celkem (ne navíc k předchozímu). Cena stupně je v bodech učení a zlaťácích.
// Dovednost smí mít vlastní názvy stupňů (`stageNames`), ceny (`costs`) a věci, které s nimi učitel dá do ruky (`gifts`).
// Kdo učí, je u dovednosti (klíč rozhovoru postavy a nejvyšší stupeň, který naučí).

export const COMBO_END_ATTACK = 3;

export const SKILL_PROGRESS = {
  pointsPerLevel: 2,
};

export const SKILL_STAGE_NAMES = ['Neučený', 'Učeň', 'Bojovník'];

export const SKILL_COSTS = [
  { points: 1, gold: 0 },
  { points: 3, gold: 150 },
];

export const SKILL_GROUPS = [
  { key: 'weapon', label: 'Zbraně' },
  { key: 'body', label: 'Tělo' },
  { key: 'craft', label: 'Řemeslo' },
];

export const SKILL_EFFECT_TEXT = {
  attack: (value) => `útok +${value}`,
  damage: (value) => `rána +${value} %`,
  speed: (value) => `rychlost +${value} %`,
  health: (value) => `zdraví +${value}`,
  stamina: (value) => `energie +${value}`,
  staminaRegen: (value) => `energie se doplňuje o ${value} % rychleji`,
  sprintCost: (value) => `běh stojí o ${value} % méně energie`,
  dodgeCost: (value) => `úskok o ${-value} energie levnější`,
  carry: (value) => `nosnost +${value} kg`,
  lockLevel: (value) => (value > 1 ? 'odemkneš i těžké zámky' : 'odemkneš obyčejné zámky'),
  pickMistakes: (value) => `paklíč vydrží ${value} ohnutí`,
  pickEase: (value) => `správné místo najdeš o ${value} % snáz`,
};

const BOW_WALK_PACE = 0.45;

export const SKILLS = {
  blade: {
    group: 'weapon',
    label: 'Jednoruční zbraně',
    lore: 'Šavle, sekery, kyje a kopí. Podrž levé tlačítko a seky na sebe naváží.',
    stages: [
      { attack: 2, damage: 8, speed: 10 },
      { attack: 4, damage: 18, speed: 25 },
    ],
    teachers: [{ npc: 'kaimo', upTo: 2 }],
  },
  twoHanded: {
    group: 'weapon',
    label: 'Obouruční zbraně',
    lore: 'Těžké a pomalé rány. Podrž levé tlačítko a údery na sebe naváží.',
    stages: [
      { attack: 2, damage: 8, speed: 12 },
      { attack: 4, damage: 18, speed: 22 },
    ],
    teachers: [{ npc: 'guard', upTo: 2 }],
  },
  bow: {
    group: 'weapon',
    label: 'Luk',
    lore: 'Šíp nedělá hluk, dokud nenajde cíl.',
    stages: [
      { attack: 2, damage: 10, range: 3, bowWalkPace: BOW_WALK_PACE, bowWalkCost: 10 },
      { attack: 4, damage: 22, range: 6, bowWalkPace: BOW_WALK_PACE, bowWalkCost: 5, bowCharge: { seconds: 0.8, bonus: 50 } },
    ],
    teachers: [{ npc: 'hunter', upTo: 2 }],
  },
  tough: {
    group: 'body',
    label: 'Houževnatost',
    lore: 'Na ostrově přežije ten, kdo vydrží víc ran, než stačí rozdat.',
    stages: [
      { health: 50 },
      { health: 140 },
    ],
    teachers: [{ npc: 'hermit', upTo: 1 }],
  },
  breath: {
    group: 'body',
    label: 'Dlouhý dech',
    lore: 'Kdo umí dýchat, ten doběhne i to, co ho honí.',
    stages: [
      { stamina: 10 },
      { stamina: 30, staminaRegen: 20, sprintCost: 25 },
    ],
    teachers: [],
  },
  agile: {
    group: 'body',
    label: 'Mrštnost',
    lore: 'Nejlepší rána je ta, která tě mine.',
    stages: [
      { dodgeCost: -3 },
      { dodgeCost: -6 },
    ],
    teachers: [],
  },
  mule: {
    group: 'body',
    label: 'Mezek',
    lore: 'Silná záda unesou víc kořisti. A víc rumu.',
    stages: [
      { carry: 10 },
      { carry: 35 },
    ],
    teachers: [],
  },
  lockpicking: {
    group: 'craft',
    label: 'Páčení zámků',
    lore: 'Kapitáni ztrácejí klíče. Ty na ně nečekáš.',
    stageNames: ['Neučený', 'Učeň', 'Mistr'],
    costs: [{ points: 1, gold: 100 }, SKILL_COSTS[1]],
    gifts: [{ lockpick: 3 }],
    stages: [
      { lockLevel: 1, pickMistakes: 2 },
      { lockLevel: 2, pickMistakes: 3, pickEase: 35 },
    ],
    teachers: [{ npc: 'salvager', upTo: 2 }],
  },
};

export const SKILL_KEYS = Object.keys(SKILLS);

export const SKILL_MAX_LEVEL = SKILL_COSTS.length;

export function skillStageName(key, level) {
  return (SKILLS[key].stageNames || SKILL_STAGE_NAMES)[level];
}

export function skillCosts(key) {
  return SKILLS[key].costs || SKILL_COSTS;
}

export function skillStage(key, level) {
  const skill = SKILLS[key];
  if (!skill || !(level >= 1)) return {};
  return skill.stages[Math.min(level, skill.stages.length) - 1] || {};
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
