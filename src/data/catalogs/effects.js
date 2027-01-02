// Efekty na postavě (výhody a postihy) — jméno, popis, kdy platí a co mění; ikony kreslí src/ui/effectIcons.js.
// Úpravy: obnova zdraví (body za sekundu), rána (v procentech) a útok se přičítají; obnovu zdraví a energie a spotřebu energie během pak násobí.
// Samo se zdraví neobnovuje, jen ze sytosti nad plnou hodnotou (čísla jsou v PLAYER_BASE.survival) nebo při odpočinku. Sytost, hojení, odpočinek, otrava, krvácení a prochladnutí nemají práh: ukazují se, dokud běží.
// Únava (`need: 'awake'`) počítá hodiny vzhůru; čísla spánku jsou v PLAYER_BASE.sleep.
// Náklad (`load`) platí, když hráč nese víc než tento násobek nosnosti; vždy jen nejtěžší stupeň. `moveSpeed` násobí rychlost pohybu, `run: 0` zakáže běh.
// Efekty jídla, pití, lektvarů a spánku (meal: 'food' / 'drink' / 'potion' / 'sleep') platí na `seconds`; v každé skupině jen jeden, nový nahradí starý ze stejné skupiny.
// Které jídlo dá který efekt, je u jídla v katalogu předmětů; spánek dá ten s nejvyšším splněným `sleepHours`.
const EFFECT_MODS = {
  regen: 'add',
  healthRegen: 'multiply',
  staminaRegen: 'multiply',
  sprintCost: 'multiply',
  moveSpeed: 'multiply',
  run: 'multiply',
  damage: 'add',
  attack: 'add',
  defense: 'add',
  fireResist: 'add',
  lightningResist: 'add',
  glow: 'add',
  poisonGuard: 'add',
};

const signed = (value, unit = '') => `${value > 0 ? '+' : '−'}${Math.abs(value)}${unit}`;
const percentOf = (factor) => Math.round((factor - 1) * 100);
const MOD_TEXT = {
  regen: (value) => `hojení ${signed(value)} / s`,
  staminaRegen: (value) => `obnova energie ${signed(percentOf(value), ' %')}`,
  sprintCost: (value) => `energie při běhu ${signed(percentOf(value), ' %')}`,
  moveSpeed: (value) => (value > 0 ? `pohyb ${signed(percentOf(value), ' %')}` : 'neuděláš ani krok'),
  run: () => 'nemůžeš běžet',
  damage: (value) => `rána ${signed(value, ' %')}`,
  attack: (value) => `útok ${signed(value)}`,
  defense: (value) => `obrana ${signed(value)}`,
  fireResist: (value) => `odolnost proti ohni ${signed(value, ' %')}`,
  poisonGuard: (value) => (value >= 100 ? 'jed tě nechytne' : `odolnost proti jedu ${signed(value, ' %')}`),
  glow: (value) => `ve tmě svítíš na ${value} m kolem sebe`,
  lightningResist: (value) => `odolnost proti blesku ${signed(value, ' %')}`,
};

export const EFFECTS = {
  well_fed: {
    label: 'Sytý',
    kind: 'buff',
    text: 'Najedl ses do zásoby. Když jsi zraněný, sytost nad 100 se mění na zdraví (ne hned po zásahu).',
  },
  resting: {
    label: 'Odpočinek',
    kind: 'buff',
    text: 'Vsedě si postava odpočine a zdraví se obnovuje rychleji (ne hned po zásahu).',
    mods: { regen: 3 },
  },
  fireside: {
    label: 'U ohně',
    kind: 'buff',
    text: 'Talisman hřeje. Dokud sedíš nebo stojíš u hořícího ohně, zdraví se obnovuje (ne hned po zásahu).',
  },
  hungry: {
    label: 'Hladový',
    kind: 'debuff',
    text: 'Kručí ti v břiše. Energie se obnovuje pomaleji a rány jsou slabší.',
    need: 'hunger',
    below: 30,
    mods: { staminaRegen: 0.75, damage: -10 },
  },
  starving: {
    label: 'Vyhladovělý',
    kind: 'debuff',
    text: 'Tělo už nemá z čeho brát. Zdraví ubývá, dokud se nenajíš.',
    need: 'hunger',
    below: 0,
    replaces: 'hungry',
    mods: { staminaRegen: 0.5, damage: -25, healthRegen: 0 },
    drainPerSecond: 1.5,
  },
  thirsty: {
    label: 'Žíznivý',
    kind: 'debuff',
    text: 'Sucho v puse. Energie se obnovuje pomaleji a běh víc unavuje.',
    need: 'thirst',
    below: 30,
    mods: { staminaRegen: 0.75, sprintCost: 1.25 },
  },
  dehydrated: {
    label: 'Dehydratovaný',
    kind: 'debuff',
    text: 'Bez vody to dlouho nepůjde. Zdraví ubývá, dokud se nenapiješ.',
    need: 'thirst',
    below: 0,
    replaces: 'thirsty',
    mods: { staminaRegen: 0.5, sprintCost: 1.5, healthRegen: 0 },
    drainPerSecond: 2.5,
  },
  tired: {
    label: 'Unavený',
    kind: 'debuff',
    text: 'Jsi dlouho vzhůru a tělo zpomaluje. Pomůže jen spánek.',
    need: 'awake',
    above: 30,
    mods: { staminaRegen: 0.85 },
  },
  worn_out: {
    label: 'Vyčerpaný',
    kind: 'debuff',
    text: 'Sotva se držíš na nohou. Pomůže jen spánek.',
    need: 'awake',
    above: 48,
    replaces: 'tired',
    mods: { staminaRegen: 0.7, sprintCost: 1.2 },
  },
  damp: {
    label: 'Vlhký',
    kind: 'debuff',
    text: 'Šaty začínají vlhnout. Oheň ublíží méně, blesk víc. Uschneš sám, pod střechou rychleji, u ohně nejrychleji.',
    mods: { fireResist: 25, lightningResist: -25 },
  },
  soaked: {
    label: 'Mokrý',
    kind: 'debuff',
    text: 'Promočený na kůži. Oheň ublíží mnohem méně, blesk mnohem víc. Uschneš sám, pod střechou rychleji, u ohně nejrychleji.',
    mods: { fireResist: 50, lightningResist: -50 },
  },
  burdened: {
    label: 'Přetížený',
    kind: 'debuff',
    text: 'Neseš víc, než je zdrávo. Jdeš pomaleji a běh víc unavuje.',
    load: 1,
    mods: { moveSpeed: 0.85, sprintCost: 1.5 },
  },
  overburdened: {
    label: 'Těžce přetížený',
    kind: 'debuff',
    text: 'Pod takovou váhou se sotva vlečeš. Běžet nejde vůbec.',
    load: 1.25,
    mods: { moveSpeed: 0.6, run: 0 },
  },
  pinned: {
    label: 'Neuneseš to',
    kind: 'debuff',
    text: 'Náklad tě drží na místě. Něco zahoď nebo spotřebuj.',
    load: 1.5,
    mods: { moveSpeed: 0 },
  },
  healing: {
    label: 'Hojení',
    kind: 'buff',
    text: 'Přiložený lék postupně doplňuje zdraví.',
  },
  poisoned: {
    label: 'Otrávený',
    kind: 'debuff',
    text: 'Otrávit tě může kvakoun, goblinka i jedovatá houba. Zdraví ubývá po kouscích a sytost ani odpočinek ho nedoplní. Bylinná pasta nebo kaše jed zastaví.',
    mods: { healthRegen: 0 },
  },
  bleeding: {
    label: 'Krvácíš',
    kind: 'debuff',
    text: 'Rána od klů nebo čelistí krvácí a zdraví ubývá po kouscích. Bylinková pasta nebo léčivá kaše krvácení zastaví, jinak přestane samo.',
  },
  frozen: {
    label: 'Přimrazený',
    kind: 'debuff',
    text: 'Led ti svírá nohy. Dokud nepovolí, nemůžeš se pohnout ani udělat kotoul.',
    mods: { moveSpeed: 0, run: 0 },
  },
  chilled: {
    label: 'Prochladlý',
    kind: 'debuff',
    text: 'Mráz ti zalezl do kostí a nohy neposlouchají. Za chvíli to přejde samo.',
    mods: { moveSpeed: 0.6 },
  },
  meal_strength: {
    label: 'Posilněný',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Pořádný kus masa. Rány jsou silnější.',
    mods: { damage: 10 },
  },
  meal_vigor: {
    label: 'Svěží',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Vajíčko dodalo sílu do kroku. Energie se vrací rychleji.',
    mods: { staminaRegen: 1.2 },
  },
  meal_mending: {
    label: 'Prohřátý',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Teplé jídlo zahřeje. Zdraví se hojí rychleji (ne hned po zásahu).',
    mods: { regen: 1 },
  },
  drink_courage: {
    label: 'Kuráž',
    kind: 'buff',
    meal: 'drink',
    seconds: 300,
    text: 'Rum dodá odvahy. Trefuješ se líp, ale sám se míň kryješ.',
    mods: { attack: 2, defense: -2 },
  },
  meal_fight: {
    label: 'Bojovný',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Poctivý pirátský špíz. Ruka je jistější a trefuješ se líp.',
    mods: { attack: 2 },
  },
  meal_guard: {
    label: 'Ostražitý',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Smaženice zahnala ospalost. Líp se kryješ.',
    mods: { defense: 2 },
  },
  meal_endurance: {
    label: 'Vytrvalý',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Horká polévka jde do nohou. Běh tě tolik neunaví.',
    mods: { sprintCost: 0.8 },
  },
  meal_feast: {
    label: 'Nabitý silou',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Maso na sladko postaví na nohy každého. Rány jsou mnohem silnější.',
    mods: { damage: 15 },
  },
  meal_sweet: {
    label: 'Plný energie',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Sladké dělá divy. Energie se vrací mnohem rychleji.',
    mods: { staminaRegen: 1.3 },
  },
  meal_glow: {
    label: 'Svítíš',
    kind: 'buff',
    meal: 'food',
    seconds: 300,
    text: 'Polévka ze svítících hub dělá přesně to, co se povídá.',
    mods: { glow: 7 },
  },
  drink_fresh: {
    label: 'Osvěžený',
    kind: 'buff',
    meal: 'drink',
    seconds: 300,
    text: 'Studená šťáva vzpruží. Energie se vrací rychleji.',
    mods: { staminaRegen: 1.15 },
  },
  drink_tea: {
    label: 'Zahřátý',
    kind: 'buff',
    meal: 'drink',
    seconds: 300,
    text: 'Teplý čaj hojí zevnitř. Zdraví se obnovuje (ne hned po zásahu).',
    mods: { regen: 1 },
  },
  drink_grog: {
    label: 'Námořnická kuráž',
    kind: 'buff',
    meal: 'drink',
    seconds: 300,
    text: 'Ředěný rum dodá odvahu a hlava zůstane čistá. Trefuješ se líp.',
    mods: { attack: 2 },
  },
  drink_coconut: {
    label: 'Lehký krok',
    kind: 'buff',
    meal: 'drink',
    seconds: 300,
    text: 'Kokosové mléko osvěží. Běh tě méně unaví.',
    mods: { sprintCost: 0.85 },
  },
  potion_swift: {
    label: 'Vítr v patách',
    kind: 'buff',
    meal: 'potion',
    seconds: 60,
    text: 'Morganin modrý lektvar. Chodíš i běháš rychleji.',
    look: 'wind',
    mods: { moveSpeed: 1.2 },
  },
  potion_antidote: {
    label: 'Protijed',
    kind: 'buff',
    meal: 'potion',
    seconds: 180,
    text: 'Morganin zelený lektvar. Jed na tebe teď nepůsobí.',
    look: 'guard',
    mods: { poisonGuard: 100 },
  },
  potion_rage: {
    label: 'Zuřivost',
    kind: 'buff',
    meal: 'potion',
    seconds: 60,
    text: 'Morganin fialový lektvar. Rány jsou o hodně silnější.',
    look: 'rage',
    mods: { damage: 25 },
  },
  nap: {
    label: 'Zdřímnutý',
    kind: 'buff',
    meal: 'sleep',
    sleepHours: 4,
    seconds: 300,
    text: 'Pár hodin spánku pomohlo. Energie se vrací o něco rychleji.',
    mods: { staminaRegen: 1.1 },
  },
  well_rested: {
    label: 'Vyspalý',
    kind: 'buff',
    meal: 'sleep',
    sleepHours: 8,
    seconds: 600,
    text: 'Pořádně ses vyspal. Energie se vrací rychleji a běh tolik neunavuje.',
    mods: { staminaRegen: 1.2, sprintCost: 0.9 },
  },
};

const SLEEP_EFFECTS = Object.keys(EFFECTS)
  .filter((key) => EFFECTS[key].sleepHours)
  .sort((a, b) => EFFECTS[a].sleepHours - EFFECTS[b].sleepHours);

export const FIRST_SLEEP_EFFECT = SLEEP_EFFECTS[0];

export function sleepEffect(hours) {
  return SLEEP_EFFECTS.filter((key) => hours >= EFFECTS[key].sleepHours).pop() || null;
}

export function effectSummary(key) {
  const def = EFFECTS[key];
  if (!def || !def.mods) return '';
  return Object.entries(def.mods)
    .filter(([mod, value]) => MOD_TEXT[mod] && Number.isFinite(value))
    .map(([mod, value]) => MOD_TEXT[mod](value))
    .join(', ');
}

export function loadEffect(weight, capacity) {
  let heaviest = null;
  for (const [key, def] of Object.entries(EFFECTS)) {
    if (!(weight > def.load * capacity)) continue;
    if (!heaviest || def.load > EFFECTS[heaviest].load) heaviest = key;
  }
  return heaviest;
}

export function needEffects(needs) {
  const active = Object.keys(EFFECTS).filter((key) => {
    const def = EFFECTS[key];
    const value = needs ? needs[def.need] : undefined;
    if (!Number.isFinite(value)) return false;
    return Number.isFinite(def.above) ? value >= def.above : value <= def.below;
  });
  const replaced = new Set(active.map((key) => EFFECTS[key].replaces).filter(Boolean));
  return active.filter((key) => !replaced.has(key));
}

export function combineEffects(keys) {
  const total = Object.fromEntries(Object.entries(EFFECT_MODS).map(([mod, how]) => [mod, how === 'multiply' ? 1 : 0]));
  let drainPerSecond = 0;
  for (const key of keys) {
    const def = EFFECTS[key];
    if (!def) continue;
    for (const [mod, value] of Object.entries(def.mods || {})) {
      if (!Number.isFinite(value) || !(mod in total)) continue;
      if (EFFECT_MODS[mod] === 'multiply') total[mod] *= value;
      else total[mod] += value;
    }
    if (Number.isFinite(def.drainPerSecond)) drainPerSecond += def.drainPerSecond;
  }
  return { ...total, drainPerSecond };
}
