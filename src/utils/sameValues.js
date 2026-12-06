// Porovná dvě řady čísel (třeba polohy kusů trávy nebo kamenů), aby se při přestavbě mapy
// nechal beze změny kus, který vyšel stejně.
export function sameValues(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
