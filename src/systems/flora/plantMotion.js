// Tlumený návrat porostu po průchodu a místo nejbližšího dotyku během kroku.
export function plantSpring(dt, frequency) {
  const damping = frequency * 0.6;
  const decay = Math.exp(-damping * dt);
  const cosine = decay * Math.cos(frequency * dt);
  const sine = decay * Math.sin(frequency * dt) / frequency;
  return {
    position: cosine + damping * sine,
    drift: sine,
    pull: -(frequency * frequency + damping * damping) * sine,
    velocity: cosine - damping * sine,
  };
}

export function closestStep(contact, x, z) {
  const projection = (contact.x - x) * contact.dx + (contact.z - z) * contact.dz;
  return Math.max(0, Math.min(1, projection * contact.inverse));
}
