// Popisky statů postavy pro pravý panel; čísla a výpočty zůstávají v systémech.
export const PLAYER_STAT_INFO = {
  strength: {
    label: 'Síla',
    text: 'Silnější rány a víc uneseš.',
  },
  agility: {
    label: 'Obratnost',
    text: 'Častěji zasadíš kritickou ránu a protivník tě častěji jen škrábne.',
  },
  endurance: {
    label: 'Výdrž',
    text: 'Víc zdraví a víc energie na běh a boj.',
  },
  intelligence: {
    label: 'Inteligence',
    text: 'Silnější a delší kouzla ze svitků a ochrana před ohněm, ledem a bleskem.',
  },
  carry: {
    label: 'Nosnost',
    unit: ' kg',
  },
  spellPower: {
    label: 'Síla kouzel',
    unit: ' %',
  },
  spellTime: {
    label: 'Trvání kouzel',
    unit: ' %',
  },
  magicResist: {
    label: 'Magické odolnosti',
    unit: ' %',
  },
  xp: {
    label: 'Zkušenosti',
    text: 'Dostáváš je za zabité tvory, později i za úkoly. Každá nová úroveň dá body, které rozdělíš do vlastností tlačítkem +.',
  },
  health: {
    label: 'Zdraví',
    text: 'Kolik ran vydržíš, než se probudíš na startu. Samo se nedoplňuje. Hojí ho léky a také sytost a odpočinek vsedě, ty ale až chvíli po posledním zásahu.',
  },
  stamina: {
    label: 'Energie',
    text: 'Energii stojí sprint, úskok a těžba. Při běžných útocích se dál obnovuje.',
  },
  hunger: {
    label: 'Sytost',
    text: 'Pomalu ubývá, při běhu rychleji. Když jsi sytý, pomalu se hojíš; hlad tě oslabí a hladovění bere zdraví. Doplní ji jídlo. Najíst se jde, dokud nejsi úplně sytý, ale poslední sousto přetáhne sytost přes plnou hodnotu a ta zásoba vydrží déle. Léky jdou sníst vždy.',
  },
  thirst: {
    label: 'Voda',
    text: 'Ubývá rychleji než sytost. Žízeň tě rychleji unaví a bez vody ztrácíš zdraví. Napij se z jezera nebo řeky, nebo vypij kokos.',
  },
  attack: {
    label: 'Útok',
    text: 'Čím víc tvůj útok převyšuje obranu cíle, tím častěji zasáhneš kriticky a méně často jen škrábneš.',
  },
  defense: {
    label: 'Obrana',
    text: 'Zvyšuje šanci, že tě nepřítel jen škrábne. Snižuje riziko kritického zásahu.',
  },
  armor: {
    label: 'Zbroj',
    text: 'Odečte se od každé fyzické rány, vždy ale projde aspoň pětina. Proti kouzlům nepomáhá.',
  },
  damage: {
    label: 'Rána',
    unit: ' %',
    text: 'Poškození před odolnostmi a zbrojí cíle. Škrábnutí ubere polovinu, kritický zásah přidá polovinu.',
  },
  fireRegen: {
    label: 'Hojení u ohně',
    unit: ' / s',
  },
  nightGlow: {
    label: 'Záře ve tmě',
    unit: ' m',
  },
  poisonGuard: {
    label: 'Ochrana proti jedu',
    unit: ' %',
  },
  killHeal: {
    label: 'Zdraví za zabití',
  },
};

export function bonusValue(stat, value) {
  const amount = value.toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
  return `${value < 0 ? '' : '+'}${amount}${(PLAYER_STAT_INFO[stat] || {}).unit || ''}`;
}

export function bonusText(bonus) {
  return Object.entries(bonus || {}).map(([stat, value]) => `${PLAYER_STAT_INFO[stat].label} ${bonusValue(stat, value)}`).join(' · ');
}
