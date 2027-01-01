// Hlášky postav bez rozhovoru (`npc.bark` v katalogu tvorů): místo okna jen prohodí jednu větu v bublině nad hlavou.
// `lines` řekne po oslovení, `asides` sama pro sebe, když jde hráč kolem, `pester` postupně při otravování a `done`, když jí dojde trpělivost.
// `situations` mají přednost, dokud je hráč neslyšel: `rain`, `night`, `armed` (tasená zbraň) a `when` (stejná podmínka jako v rozhovorech).
const BARKS = {
  drunkard: {
    lines: [
      'Hele, ty! Tebe znám. Nebo… ne. Ale ahoj!',
      'Sedni si. Ta druhá židle se točí míň.',
      'Já nejsem opilý. To se houpe hospoda.',
      'Jednou jsem měl loď. Nebo kozu. Něco, co páchlo.',
      'Hostinský říká, že mám dluh. Já říkám, že mám žízeň.',
      'Láhev je nejlepší přítel. Nikdy ti neskočí do řeči.',
    ],
    asides: [
      'Ještě jednu! Poslední. Před tou další.',
      'Kdo mi zase vypil to, co jsem vypil?',
      'Hej, vy dva! Nestrkejte se!',
      'Pšš. Ten sud mě sleduje.',
    ],
    situations: [
      { armed: true, lines: ['Schovej to. Vidím to dvakrát a ani jedno se mi nelíbí.'] },
      { rain: true, lines: ['Venku leje? Konečně nejsem mokrý jenom já.'] },
      { night: true, lines: ['Už je noc? Výborně. Ráno mi nikdy nesedělo.'] },
      { when: { has: 'guard_paid' }, lines: ['Skála tě pustil? Tak to jsi buď bohatý, nebo pověrčivý.'] },
    ],
    pester: ['Ty jsi tu zase? Nebo pořád?', 'Pomalu, pomalu. Slyším tě dvakrát.', 'Už dost. Bolí mě z tebe jazyk.'],
    done: ['Hik.'],
  },
  porter: {
    lines: [
      'Co je? Nevidíš, že dělám?',
      'Jestli nejsi bedna, nemám na tebe čas.',
      'Uhni, nebo tě odnesu do skladu taky.',
      'Chceš si povídat? Běž za Ukecancem.',
      'Slíbili mi podíl. Zatím mám podíl na bolavých zádech.',
      'Neptej se, co je v bednách. Já se taky neptám.',
    ],
    asides: [
      'Z mola do skladu. Život na moři, říkali.',
      'Kdo to balil? A proč tam dal kotvu?',
      'Pozor, záda! …Moje, ne tvoje.',
    ],
    situations: [
      { armed: true, lines: ['S tím tu nemávej. Krev se z prken drhne týden.'] },
      { rain: true, lines: ['Prší. Skvělé. Mokrá bedna váží dvakrát tolik.'] },
      { night: true, lines: ['Noc je na spaní. Nebo na krádeže. Co z toho děláš ty?'] },
      { when: { quest: 'wreck_devils', stage: 'done' }, lines: ['To ty jsi vyhnal běsy od vraku? Hm. Aspoň někdo tu pracuje.'] },
    ],
    pester: ['Ty jsi ještě tady?', 'Mám plné ruce. A uši taky.', 'Naposledy. Běž otravovat hostinského.'],
    done: ['Hmpf.'],
  },
};

export function getBarks(key) {
  return BARKS[key] || null;
}
