// Poznámky postavy — co si hráčova postava sama řekne v bublině nad hlavou, když se kolem něco stane.
// `text` je věta postavy, `tip` rada k ovládání pro začátečníky (dvojice [klávesa, co dělá]; ukáže se jen se zapnutými radami).
// Bez `again` zazní poznámka jednou za celou hru; `again` je, za kolik vteřin hry smí zaznít znovu. `urgent` nečeká na pauzu mezi poznámkami.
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
