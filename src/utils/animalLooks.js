// Vybírá zvířeti barevnou podobu podle jeho vlastního čísla, takže má stejné zvíře pokaždé stejnou barvu.
// Podoby a jejich četnost jsou v katalogu každého zvířete (`colors.looks`).
export function lookLimits(looks) {
  const total = looks.reduce((sum, look) => sum + look.share, 0);
  let reached = 0;
  return looks.map((look) => {
    reached += look.share / total;
    return reached;
  });
}

export function lookOf({ looks }, seed) {
  const pick = seed - Math.floor(seed);
  const index = lookLimits(looks).findIndex((limit) => pick < limit);
  return looks[index < 0 ? looks.length - 1 : index];
}
