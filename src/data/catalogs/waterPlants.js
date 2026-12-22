// Katalog rostlin na hladině jezer a řek — kolik má trs listů a jak často kvete.
// V mapě je u buňky jen ruční změna proti samovolnému růstu; WATER_PLANT_CLEARED říká, že tam nemá růst nic.
export const WATER_PLANTS = {
  lily: { label: 'Lekníny', pads: true, leaves: 6, flowerChance: 0.55 },
  lily_flower: { label: 'Kvetoucí leknín', pads: true, leaves: 6, flowerChance: 1 },
  duckweed: { label: 'Okřehek', pads: false, leaves: 32, flowerChance: 0 },
};

export const WATER_PLANT_KEYS = Object.keys(WATER_PLANTS);
export const WATER_PLANT_CLEARED = 'none';
export const WATER_PLANT_AUTO = 'auto';
