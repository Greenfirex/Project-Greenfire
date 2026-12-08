// Úkoly v deníku — hlavní příběhová linka (main) a vedlejší úkoly (side): kroky, zápisky a odměny.
// Krok má type (kill, have, craft, visit, read, talk), target (klíč tvora, předmětu, receptu, místa na mapě, nálezu z readings.js nebo rozhovoru), count, text a note.
// Úkol s after se objeví, až jsou hotové všechny úkoly v seznamu; úkol s giver dá hráči jen postava v rozhovoru (giver = klíč rozhovoru).
export const QUESTS = {
  castaway: {
    kind: 'main',
    chapter: 'Prolog',
    title: 'Vyplavený',
    text: 'Moře mě vyplivlo na pláž s prázdnýma rukama. Z lodi nezbylo nic, co bych poznal. Než se pustím dál, potřebuju aspoň provázek.',
    steps: [
      { type: 'have', target: 'palm_leaf', count: 4, text: 'Nasbírej palmové listy' },
      { type: 'craft', target: 'twine', text: 'Spleť provázek (okno Výroba, V)' },
      {
        type: 'visit',
        target: 'pirate_cabin',
        text: 'Najdi, kdo tu žil přede mnou',
        note: 'Nad útesem stojí srub. Dveře visí na jednom pantu a uvnitř je všechno pokryté prachem. Kdo tu žil, odešel ve spěchu, a nevypadá to, že by se dostal z ostrova.',
      },
    ],
    reward: { xp: 30 },
  },
  captain_log: {
    kind: 'main',
    after: ['castaway'],
    chapter: 'Kapitola 1',
    title: 'Kapitánův deník',
    text: 'Srub patřil někomu, kdo se z ostrova pokoušel dostat. Jestli po sobě nechal nějaké zápisky, chci je najít. Třeba zjistím, proč se mu to nepovedlo.',
    steps: [
      {
        type: 'read',
        target: 'log_cabin',
        text: 'Prohledej srub a najdi kapitánovy zápisky',
        note: 'Kapitán se podepisuje E. B. Jeho muži chtěli opravit loď jménem Volavka a odplout. Vrak na pobřeží by mohl být ona.',
      },
      { type: 'visit', target: 'shipwreck', text: 'Najdi vrak lodi na pobřeží' },
      {
        type: 'read',
        target: 'log_wreck',
        text: 'Prohledej vrak',
        note: 'Volavku vítr vrátil zpátky na pláž a půlka posádky se utopila. Kapitán pak chtěl rozsvítit maják na útesu. Pod stránkou ležel jeho klíč.',
      },
      { type: 'visit', target: 'lighthouse', text: 'Dojdi k majáku na útesu' },
      {
        type: 'read',
        target: 'log_lighthouse',
        text: 'Odemkni kapitánovu truhlu u majáku',
        note: 'Kapitán svítil čtyřicet nocí a žádná loď nepřistála. Piráti ukradli něco ze svatyně a od té doby je ostrov nepustí. Musím najít tu svatyni a zjistit, co v ní chybí.',
      },
    ],
    reward: { xp: 60 },
  },
  first_meal: {
    kind: 'side',
    after: ['castaway'],
    title: 'Hlad',
    text: 'Kručí mi v břiše. Syrové maso by mi neudělalo dobře, musím ho upéct u ohně.',
    steps: [
      { type: 'have', target: 'meat', text: 'Ulov zvíře a vezmi si maso' },
      { type: 'craft', target: 'cooked_meat', text: 'Upeč maso u hořícího táboráku' },
    ],
    reward: { xp: 25 },
  },
  hunter: {
    kind: 'side',
    after: ['first_meal'],
    title: 'Lovec',
    text: 'Písečné běsy číhají v písku a útočí bez varování. Když se je naučím lovit, budu na pláži v bezpečí.',
    steps: [
      { type: 'kill', target: 'sand_devil', count: 3, text: 'Ulov písečné běsy' },
    ],
    reward: { xp: 40, items: { herb: 2 } },
  },
  hermit_rats: {
    kind: 'side',
    giver: 'hermit',
    title: 'Krysy u srubu',
    text: 'Starý pirát u ohně si stěžuje na hryzokrysy. Rozkousaly mu zásoby a v noci mu lezou až k ohništi. Slíbil jsem, že je trochu prořídím.',
    steps: [
      { type: 'kill', target: 'gnaw_rat', count: 5, text: 'Zabij hryzokrysy' },
      {
        type: 'talk',
        target: 'hermit',
        text: 'Vrať se za starým pirátem',
        note: 'Pirát byl spokojený. Prý teď konečně vyspí celou noc, a dal mi kus pečeně ze svých zásob.',
      },
    ],
    reward: { xp: 40, items: { cooked_meat: 2, gold: 40 } },
  },
};

export const QUEST_KEYS = Object.keys(QUESTS);

export function questStepNeed(step) {
  return Number.isFinite(step && step.count) && step.count > 0 ? Math.floor(step.count) : 1;
}
