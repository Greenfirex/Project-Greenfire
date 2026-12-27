// Nálezy ke čtení — stránky kapitánova deníku, nápisy a prohledaná místa. Kus nábytku s use.kind 'read' ukáže text podle use.reading, předmět s `reading` se přečte, když ho hráč vezme z truhly.
// needs: předmět, bez kterého nález nejde otevřít (locked je hláška); takes ho při prvním otevření odebere; gives přidá předměty; trigger spustí úkoly se stejným `trigger`.
// Krok úkolu typu read je splněný, jakmile hráč nález jednou přečte; přečtený text zůstane v deníku mezi nálezy.
export const READINGS = {
  log_cabin: {
    title: 'Kapitánův deník — stránka ze srubu',
    text: [
      'Den dvacátý třetí na tomhle prokletém kusu skály.',
      'Srub stojí, střecha drží a chlapi se konečně vyspali v suchu. Volavka leží na pobřeží s prasklým kýlem. Hobbs říká, že bez nového trámu ji nespraví.',
      'Na severozápadě je prý pirátský přístav. Zítra tam s Hobbsem vyrazím. Buď nás někdo vezme na palubu, nebo seženeme dřevo na kýl.',
      'Spěchat musíme tak jako tak. Od té noci ve svatyni se moře chová divně. Proudy se točí dokola, ryby odplavaly a vítr se mění, jako by nás někdo pozoroval.',
      'Při kopání základů našli chlapi hladký kámen s vyrytým znakem. Ten samý znak je na staré zřícenině na skále hned za srubem. To nemůže být náhoda. Zkoušel jsem všechno, co mě napadlo, a nic. Nechávám ho tady, třeba bude mít někdo víc rozumu než já.',
      'Jestli tohle čte někdo jiný než já: neber si nic, co ti nepatří.',
      '— E. B.',
    ],
    trigger: 'rune_stone',
  },
  log_tavern: {
    title: 'Kapitánův deník — stránka z hospody',
    text: [
      'Přístav tu opravdu je. Lodě taky. Jenže žádná nevyplouvá.',
      'Ptal jsem se v hospodě, kdo nás vezme na pevninu. Smáli se mi. Prý to tu zkoušel každý a každého moře vrátilo. Jejich lodě hnijí u mola a oni pijí, protože nic jiného jim nezbylo.',
      'Hostinský mi za poslední zlaťáky z lodní pokladny prodal dubový trám na kýl. Hobbs přísahá, že s ním Volavka vydrží cokoli.',
      'Vracíme se k ní. Já tomu ostrovu ale nevěřím.',
      '— E. B.',
    ],
  },
  log_wreck: {
    title: 'Kapitánův deník — stránka z vraku',
    text: [
      'Vypluli jsme za úsvitu. Moře bylo klidné jako rybník.',
      'Za mysem se zvedl vítr, který foukal ze všech stran naráz. Volavku to otočilo jako hračku a hodilo zpátky na pláž, kousek od místa, odkud jsme vyrazili. Hobbs se utopil. Dva další taky.',
      'Ostrov nás nepustí. Teď už tomu věřím.',
      'Zkusím to jinak. Na útesu stojí starý maják. Když ho rozsvítím, uvidí nás jiná loď. Klíč od své truhly nechávám tady pod stránkou, kdyby se mi cestou něco stalo.',
      '— E. B.',
    ],
    gives: { lighthouse_key: 1 },
  },
  log_lighthouse: {
    title: 'Kapitánův deník — stránka z truhly v majáku',
    needs: 'lighthouse_key',
    takes: true,
    locked: 'Okovaná truhla je zamčená. Na víku je vyrytý maják. Bez klíče ji neotevřu.',
    text: [
      'Svítil jsem čtyřicet nocí. Spálil jsem všechen olej a všechno dřevo, které jsem vynesl nahoru.',
      'Jedna loď opravdu připlula. Viděl jsem její světla na obzoru, jak se stáčí k nám. Pak ji spolkla mlha, která přišla odnikud, a už jsem ji nikdy neviděl.',
      'Goblini v noci zpívají u svých totemů. Mají na nich stejný znak, jaký je vytesaný na podstavci ve svatyni. Vědí, co jsme udělali.',
      'Tu věc, kterou jsme ze svatyně vynesli, schovám tam, kde ji nikdo nenajde. Možná pak ostrov přestane hlídat. Možná ne.',
      'Kdo přijde po mně: nesviť. Hledej svatyni.',
      '— E. B.',
    ],
  },
};
