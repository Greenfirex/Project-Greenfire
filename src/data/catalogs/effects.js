// Efekty na postavě (výhody a postihy) — jméno, popis, kdy platí a co mění; ikony kreslí src/ui/effectIcons.js.
// Úpravy: obnova zdraví (body za sekundu), rána (v procentech) a útok se přičítají; obnovu zdraví a energie a spotřebu energie během pak násobí.
// Samo se zdraví neobnovuje, jen se sytostí nebo při odpočinku. Hojení, odpočinek a otrava nemají práh: ukazují se, dokud běží.
const EFFECT_MODS = {
  regen: 'add',
  healthRegen: 'multiply',
  staminaRegen: 'multiply',
  sprintCost: 'multiply',
  damage: 'add',
  attack: 'add',
};

export const EFFECTS = {
  well_fed: {
    label: 'Sytý',
    kind: 'buff',
    text: 'Plné břicho. Zdraví se pomalu obnovuje (ne hned po zásahu).',
    need: 'hunger',
    above: 80,
    mods: { regen: 1 },
  },
  resting: {
    label: 'Odpočinek',
    kind: 'buff',
    text: 'Vsedě si postava odpočine a zdraví se obnovuje rychleji (ne hned po zásahu).',
    mods: { regen: 3 },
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
  healing: {
    label: 'Hojení',
    kind: 'buff',
    text: 'Jídlo se tráví a postupně doplňuje zdraví.',
  },
  poisoned: {
    label: 'Otrávený',
    kind: 'debuff',
    text: 'Jed v těle (goblinská šipka nebo jedovatá houba). Zdraví ubývá po kouscích a sytost ani odpočinek ho nedoplní; jídlo léčí dál.',
    mods: { healthRegen: 0 },
  },
};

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
