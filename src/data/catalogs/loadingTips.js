// Rady, které se střídají na obrazovce načítání — krátké věty o ovládání a o tom, jak na ostrově přežít.
import { AUTOSAVE_INTERVAL_S } from './saveSchema.js';

export const LOADING_TIP_INTERVAL_MS = 6000;

export const LOADING_TIPS = [
  'F5 hru rychle uloží, F9 ji zase rychle načte.',
  `Hra se sama ukládá každých ${Math.round(AUTOSAVE_INTERVAL_S / 60)} minut.`,
  'Mezerníkem uskočíš a na chvilku tě nic nezraní. Hodí se, když tvor ukáže červenou výseč.',
  'Klávesou X tasíš nebo zandáš zbraň.',
  'Prostředním kliknutím na tvora si připneš jeho statistiky.',
  'Napít se dá kliknutím na jezero nebo řeku. Mořská voda se pít nedá.',
  'Kokos se dá vypít, když není poblíž sladká voda.',
  'Do hluboké vody se vejít nedá a mělká tě zpomalí.',
  'Když tvorovi utečeš, vrátí se zpátky na své území.',
  'Táborák v noci svítí a zahřívá.',
  'Klávesa M otevře mapu. Pravým tlačítkem si na ni dáš vlastní křížek.',
  'Sytý se rychleji hojíš. Hladový nebo žíznivý jsi slabší.',
  'F1 ukáže celé ovládání.',
];
