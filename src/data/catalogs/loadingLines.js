// Vtipné nápisy na obrazovce načítání — ke každému kroku několik variant, při každém načtení se vybere náhodně jedna.
export const LOADING_LINES = {
  assets: [
    'Šourám modely ze sklepa',
    'Vytahuji modely z truhly',
    'Oprašuji modely od písku',
    'Počítám, jestli mi nějaký model neutekl',
  ],
  assetsDone: [
    'Modely jsou venku',
    'Modely jsou na place',
    'Všechny modely přítomny, nikdo nechybí',
  ],
  map: [
    'Rozvíjím mapu',
    'Rozkládám mapu na stole',
    'Hledám, kde je na mapě sever',
  ],
  terrain: [
    'Chystám ostrov',
    'Vytahuji ostrov z moře',
  ],
  field: [
    'Měřím, kde je kopec a kde důlek',
    'Hrnu kopce na hromádky',
    'Vyrovnávám terén pravítkem',
  ],
  caveSurface: [
    'Hloubím jeskyně',
    'Vyháním netopýry z jeskyní',
    'Kopu díry do ostrova',
  ],
  surface: [
    'Kladu trávu a písek',
    'Sypu písek na pláže',
    'Pokládám drn kousek po kousku',
  ],
  mass: [
    'Podkládám ostrov skálou',
    'Podpírám ostrov, ať se nepotopí',
    'Lepím útesy dohromady',
  ],
  grid: [
    'Kreslím čtverečky do mapy',
    'Počítám políčka na mapě',
  ],
  water: [
    'Napouštím moře a řeky',
    'Solím moře',
    'Pouštím vodopády',
    'Napouštím bažinu, fuj',
  ],
  floor: [
    'Rovnám podlahu, ať si nezvrtneš kotník',
    'Zametám podlahy',
    'Přibíjím prkna',
  ],
  path: [
    'Ušlapávám cestičky',
    'Vyšlapávám pěšinky',
  ],
  ground: [
    'Rozhazuji kvítí a keře',
    'Rozhazuji houby a mušle',
    'Schovávám kokosy po ostrově',
    'Hážu klacky, ať máš co sbírat',
  ],
  tree: [
    'Sázím stromy, jen ať mi neutečou',
    'Zalévám palmy',
    'Věším kokosy na palmy',
    'Kroutím mangrovníkům kořeny',
  ],
  prop: [
    'Stavím tábor, táta kuchtí',
    'Skládám dříví k ohništím',
  ],
  rock: [
    'Kulím balvany',
    'Leštím kameny',
    'Rozhazuji šutry',
  ],
  bush: [
    'Zastřihávám křoví',
    'Sázím keře, ať se máš kde schovat',
    'Hledám v křoví vzácné byliny',
  ],
  furniture: [
    'Stavím pirátům lavice',
    'Utírám stoly v hospodě',
    'Kutálím sudy s rumem',
    'Natřásám slamníky',
  ],
  container: [
    'Plním truhly',
    'Schovávám poklady',
    'Zamykám truhly a ztrácím klíče',
  ],
  world: [
    'Stavím svět',
    'Ladím poslední drobnosti',
  ],
  player: [
    'Budím postavu',
    'Třesu trosečníkem, ať se probere',
    'Vyklepávám písek z bot',
  ],
  creatures: [
    'Balím výbavu a vypouštím zvěř',
    'Brousím šavli, kajmanky už čekají',
    'Vypouštím zvěř',
    'Učím kajmanky kousat',
    'Počítám písečným běsům nohy',
    'Budím piráty z kocoviny',
    'Krmím krysy',
    'Vysvětluji prasatům, kdo je tu pán',
  ],
  grass: [
    'Seju trávu',
    'Češu trávu po větru',
    'Vytrhávám plevel',
  ],
  shadows: [
    'Nastavuji stíny',
    'Rozsvěcuji slunce',
    'Vrhám stíny',
  ],
  finish: [
    'Kreslím mapu ostrova',
    'Rozhlížím se po okolí',
    'Dávám ostrovu poslední nátěr',
  ],
};

export function loadingLine(key, fallback = 'world') {
  const list = LOADING_LINES[key] || LOADING_LINES[fallback];
  return list[Math.floor(Math.random() * list.length)];
}
