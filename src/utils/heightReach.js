// Vzdálenost, která počítá i s výškou: rozdíl výšek váží víc než vzdálenost po rovině,
// protože hrana útesu odděluje místo nahoře od místa dole (zvuk vody, prolínání džungle).
const HEIGHT_SLACK = 1;
const HEIGHT_WEIGHT = 2.5;

export function reachDistance(across, fromY, toY) {
  if (!Number.isFinite(fromY) || !Number.isFinite(toY)) return across;
  const rise = Math.max(0, Math.abs(fromY - toY) - HEIGHT_SLACK) * HEIGHT_WEIGHT;
  return Math.hypot(across, rise);
}
