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
    text: 'Kolik toho uneseš. S větším nákladem jdeš pomaleji a běh víc unavuje, s ještě těžším neuděláš ani krok.',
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
    text: 'Dostáváš je za zabité tvory, úkoly, objevená místa a ulovené ryby. Každá nová úroveň dá body vlastností a body učení.',
  },
  health: {
    label: 'Zdraví',
    text: 'Kolik ran vydržíš, než zemřeš. Samo se nedoplňuje. Hojí ho léky a také sytost nad 100 a odpočinek vsedě, ty ale až chvíli po posledním zásahu.',
  },
  stamina: {
    label: 'Energie',
    text: 'Energii stojí sprint, úskok a těžba. Při běžných útocích se dál obnovuje.',
  },
  hunger: {
    label: 'Sytost',
    text: 'Vařené jídlo zasytí mnohem víc než syrové. Co je nad 100, léčí zranění.',
  },
  thirst: {
    label: 'Voda',
    text: 'Napij se z jezera, řeky nebo láhve, nebo vypij kokos. Mořská voda se pít nedá.',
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
