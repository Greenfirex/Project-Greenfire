// Na jaké kusy se rozpadne kostlivec při smrti: od které kosti kus začíná (patří k němu i další kosti za ní, dokud nezačne jiný kus),
// kam míří (`tip`), kde má střed (`center`, podíl cesty ke špičce) a jak vysoko jeho střed leží na zemi (`lies`, podíl výšky těla).
// `BODY_HALVES` je dělení v pase na nohy a trup (bodySplit.js). Čte to hra i nástroj tools/prepareCreatures.mjs, který podle toho model rozdělí. Rodič musí být v seznamu před potomkem.
export const BODY_HALVES = [{ root: 'Hips' }, { root: 'Spine02' }];

export const BONE_PIECES = [
  { root: 'Hips', tip: ['LeftLeg', 'RightLeg'], center: 0.2, lies: 0.065, scatter: 0.03, flat: true },
  { root: 'Spine02', tip: ['neck'], center: 0.6, lies: 0.07, scatter: 0.12, flat: true, late: 0.03 },
  { root: 'neck', tip: ['Head'], center: 1.9, lies: 0.055, scatter: 0.3, rolls: true, late: 0.08 },
  ...['Left', 'Right'].flatMap((side) => [
    { root: `${side}Arm`, tip: [`${side}ForeArm`], center: 0.5, lies: 0.035, scatter: 0.16, late: 0.05 },
    { root: `${side}ForeArm`, tip: [`${side}Hand`], center: 0.5, lies: 0.025, scatter: 0.2, late: 0.03 },
    { root: `${side}Hand`, tip: [`${side}HandMiddle1`], center: 1, lies: 0.03, scatter: 0.24 },
    { root: `${side}UpLeg`, tip: [`${side}Leg`], center: 0.5, lies: 0.05, scatter: 0.14 },
    { root: `${side}Leg`, tip: [`${side}Foot`], center: 0.5, lies: 0.025, scatter: 0.18 },
    { root: `${side}Foot`, tip: [`${side}ToeBase`], center: 0.5, lies: 0.035, scatter: 0.1 },
  ]),
];
