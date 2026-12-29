// Nálezy ke čtení — stránky kapitánova deníku, nápisy a prohledaná místa. Kus nábytku s use.kind 'read' ukáže text podle use.reading, předmět s `reading` se přečte, když ho hráč vezme z truhly.
// gives při prvním přečtení přidá předměty; trigger spustí úkoly se stejným `trigger`; image ukáže nad textem kresbu.
// Krok úkolu typu read je splněný, jakmile hráč nález jednou přečte; přečtený text zůstane v deníku mezi nálezy.
import { ASSET_DIRS } from './assetPaths.js';

export const READINGS = {
  cabin_page: {
    title: 'Stránka s ohořelým okrajem',
    text: [
      'Den dvacátý třetí na tomhle prokletém kusu skály.',
      'Srub stojí, střecha drží a chlapi se konečně vyspali v suchu. Hobbs přibil poslední prkno a prohlásil, že tohle nás přežije všechny.',
      'Nelíbí se mi moře. Od té noci ve svatyni se chová divně. Proudy se točí dokola, ryby odplavaly a vítr se mění, jako by nás někdo pozoroval.',
      'Při kopání základů našli chlapi hladký kámen s vyrytým znakem. Ten samý znak je na staré zřícenině na skále hned za srubem. To nemůže být náhoda. Zkoušel jsem všechno, co mě napadlo, a nic. Nechávám ho tady, třeba bude mít někdo víc rozumu než já.',
      'Jestli tohle čte někdo jiný než já: neber si nic, co ti nepatří.',
      '— E. B.',
    ],
    trigger: 'rune_stone',
  },
  ship_log: {
    title: 'Lodní deník Volavky',
    text: [
      'Už jsme viděli světla pevniny. Pak nás moře vzalo zpátky.',
      'Hobbse vyplavilo ráno. Zavřel jsem mu oči. Z ostatních nezbyl nikdo.',
      'Celou cestu za námi svítil maják na východním útesu. Zeleně. Hobbs přísahal, že tam už roky nikdo není.',
      'Dnes v noci svítí zase.',
      'Jdu se podívat, kdo tam je.',
    ],
    gives: { captain_box_key: 1 },
  },
  lighthouse_page: {
    title: 'Stránka u kostry v majáku',
    text: [
      'Tohle není možné. Z majáku stojí půlka. Vršek leží dole v moři, obrostlý mušlemi. Musí tam být už roky.',
      'Tady nemohlo svítit nic.',
      'Hledal jsem všude. Žádný olej, žádné saze, žádné stopy. Jen moje.',
      'Viděli jsme to všichni. Všichni jsme to viděli.',
      'Dole na pláži někdo stojí. Kouká sem nahoru.',
      'Má Hobbsův kabát.',
      'Hobbs je mrtvý. Sám jsem mu zavřel oči.',
      'Už tam není. Dal jsem závoru.',
      'Klepe to. Ne na dveře. Zespodu.',
      'Volá mě jménem.',
    ],
  },
  crew_drawing: {
    title: 'Kresba posádky',
    image: `${ASSET_DIRS.readings}crew_drawing.webp`,
    text: [
      'Posádka Volavky, kapitán uprostřed.',
      '— kreslil Hobbs',
    ],
  },
  islet_note: {
    title: 'Vzkaz z ostrůvku',
    text: [
      'Vlna mě vzala z paluby, když se otočil vítr. Moře mě vyplivlo sem. O Volavce nevím nic.',
      'Volal jsem, dokud mi stačil hlas. Nikdo neslyší.',
      'V noci je na jihu vidět zelené světlo. Někdo tam být musí.',
      'Dneska zase. Stál jsem na břehu a mával.',
      'Zablikalo.',
    ],
  },
};
