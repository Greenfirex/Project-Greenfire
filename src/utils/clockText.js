// Herní čas (0 až 1 za celý den) napsaný jako hodiny, třeba 06:30.
export function clockText(time) {
  const minutes = Math.floor((((time % 1) + 1) % 1) * 24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
