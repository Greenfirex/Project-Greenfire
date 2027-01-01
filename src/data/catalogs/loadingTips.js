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
  'Sytost nad 100 léčí a nejvíc zasytí vařené jídlo. Hladový nebo žíznivý jsi slabší.',
  'F1 ukáže celé ovládání.',
  'Spícího tvora zasáhneš vždycky naplno. Našlapuj potichu.',
  'Silný déšť uhasí táborák, který nehoří pod střechou. Za deště taky rychleji spotřebuje palivo.',
  'Promoklé šaty uschnou samy, pod střechou rychleji a u ohně nejrychleji.',
  'Mokrého tě oheň pálí méně, ale blesk víc.',
  'Divoké prase se před útokem rozběhne. Uskoč mu z cesty.',
  'Když neseš víc, než uneseš, zpomalíš. S půldruhým nákladem už neuděláš ani krok.',
  'V houpací síti v patře srubu se vyspíš a vyléčíš. Hra se po probuzení sama uloží.',
  'Po ostrově najdeš i volné postele a slamníky. Vyspíš se v nich stejně dobře jako v síti.',
  'Vzácné rostliny ti natrvalo zvednou některou vlastnost.',
  'Techniky zbraní tě naučí postavy ve světě za body učení a zlaťáky.',
];
