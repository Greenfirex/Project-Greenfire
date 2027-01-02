// Poznámky postavy — co si hráčova postava sama řekne v bublině nad hlavou, když se kolem něco stane.
// `text` je věta postavy, `tip` rada k ovládání pro začátečníky (dvojice [klávesa, co dělá]; ukáže se jen se zapnutými radami).
// Bez `again` zazní poznámka jednou za celou hru; `again` je, za kolik vteřin hry smí zaznít znovu. `urgent` nečeká na pauzu mezi poznámkami.
// `BED_REMARKS` řekne postava, když chce hráč spát v cizí posteli: podle klíče rozhovoru majitele, `unknown` dokud hráč nezná jeho jméno
// (nebo majitel vlastní věty nemá), `full` když v posteli zrovna někdo leží, `spoiled` na zničeném slamníku.
export const REMARK_GAP_SECONDS = 60;

export const REMARKS = {
  bitten_unarmed: {
    text: 'Au! Holýma rukama tohle nepůjde. Musím najít něco do ruky.',
    urgent: true,
  },
  bitten_weapon_packed: {
    text: 'Vždyť mám v batohu zbraň!',
    tip: [['I', 'batoh'], ['pravý klik', 'nasadit zbraň']],
    urgent: true,
  },
  low_health: {
    text: 'Takhle dlouho nevydržím. Musím se z toho dostat.',
    again: 600,
    urgent: true,
  },
  tired: {
    text: 'Klíží se mi oči. Měl bych si najít postel.',
    again: 0,
    urgent: true,
  },
  worn_out: {
    text: 'Sotva stojím na nohou. Musím se vyspat.',
    again: 0,
    urgent: true,
  },
  first_rain: {
    text: 'Prší. Pod stromy bych tolik nezmokl.',
  },
  first_night: {
    text: 'Stmívá se. Ve tmě to tu bude ještě nebezpečnější.',
  },
  first_cave: {
    text: 'Je tu tma a ticho. Kdo ví, co tu dole žije.',
  },
};

export const BED_REMARKS = {
  cook: [
    'Jestli mě tu Bručoun najde, skončím v kotlíku.',
    'Bručoun nemá rád ani lidi. Natož lidi ve své posteli.',
  ],
  deckhand: [
    'Ukecanec by mi povídal i ze spaní.',
    'Tady spí Ukecanec. Ráno by o tom věděl celý ostrov.',
  ],
  kaimo: [
    'Kaimova kůže. Lovci se do postele neleze.',
    'Kaimo by mě vystopoval, i kdybych po sobě ustlal.',
  ],
  lounger: [
    'Ten z ní snad nikdy nevstane.',
    'Povalečův slamník. Je do něj vyležený celý Povaleč.',
  ],
  salvager: [
    'Třískův slamník. Samá tříska, jak jinak.',
    'Tady spí Tříska. Nechám mu ji vychladlou.',
  ],
  lookout: [
    'Drobkova postel. Samé drobky, navzdory jménu.',
    'Pod dekou je schovaná kost od šunky. Nic jsem neviděl.',
  ],
  hunter: [
    'Poštolčina postel. Ta by mě slyšela i dýchat.',
    'Lovkyni se do postele neleze. Má tu moc šípů.',
  ],
  morgana: [
    'Do postele čarodějnice? Ráno bych se probudil jako žába.',
    'Pod Morganinou postelí něco bublá. Najdu si jinou.',
  ],
  unknown: [
    'Tady někdo spí. Nechci vědět kdo.',
    'Cizí postel. Majitel by z toho radost neměl.',
    'Někdo si tu ustlal. Radši půjdu o dům dál.',
  ],
  full: [
    'Už je plno.',
    'Dva se sem nevejdou.',
  ],
  spoiled: [
    'Tady už spí jenom plíseň.',
    'Na tomhle bych si neustlal ani psovi.',
  ],
};
