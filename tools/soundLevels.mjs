// Změří, jak hlasitě opravdu zní každý zvuk ve hře, a porovná varianty i skupiny podobných zvuků.
// --variants srovná varianty v souborech, --boost=klic:dB,... zesílí soubory příliš tichého zvuku.
// Používá ffmpeg z _sources/ffmpeg; mění jen zvukové soubory, kód hry ne.
import { readFileSync, existsSync, renameSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const FFMPEG = '_sources/ffmpeg/ffmpeg.exe';
const AUDIO = 'public/assets/audio/';
const RATE = 24000;
const WINDOW = 0.3;
const HOP = 0.05;
const PEAK_LIMIT = -1;
const VARIANT_TOLERANCE = 1;

export const GROUPS = {
  kroky: ['stepGrass', 'stepWood', 'stepStone', 'stepSand', 'stepWater', 'waterEnter', 'plankCreak'],
  sber: ['grassRip', 'pickShell', 'pickCoconut', 'pickStick', 'pickStone', 'chestOpen', 'chestClose', 'rummage', 'boneRattle',
    'corpseSearch', 'bundleDrop', 'bundleSearch', 'eatMushroom', 'eatCoconut', 'eatMeat', 'eatEgg', 'drinkGulp', 'corkPop','ignite', 'doorOpen', 'doorClose',
    'weaponDraw', 'weaponSheathe', 'basketOpen', 'basketClose', 'cookSizzle'],
  nastroje: ['chop', 'mine', 'bare', 'fall'],
  boj: ['miss', 'hurt', 'hurtCrit', 'hitPunch', 'hitClub', 'hitBlade', 'fleshCut', 'hitCrit', 'hitSpear', 'bowRelease', 'hitArrow', 'arrowGround'],
  postava: ['grunt', 'playerHurt', 'playerDeath', 'outOfBreath', 'wakeUp', 'dodgeRoll', 'deathSting'],
  okna: ['windowOpen', 'windowClose', 'itemGrab', 'itemDrop', 'tabSwitch', 'confirm', 'tradeCoins', 'equipCloth', 'craft', 'notice', 'denied', 'levelUp',
    'recipeLearn', 'areaDiscover', 'chapterStart'],
  prostredi: ['birdDay', 'cicadaDay', 'cricketNight', 'frogNight', 'caveDrip', 'cavePebble', 'toucan', 'insectFlyby',
    'palmRustle', 'owlNight', 'nightBird', 'treeFrog', 'surfRocks', 'jungleBird', 'parrot', 'gull', 'parrotWings', 'branchCrack',
    'jungleNightBird', 'undergrowth', 'timberCreak', 'tavernTankard', 'tavernDice', 'tavernCoins', 'tavernLaugh'],
  tvorVolani: ['turtleAlert', 'turtleCharge', 'turtleHit', 'turtlePain', 'turtleDeath', 'devilHit', 'devilDeath',
    'devilGrowl', 'koaAlert', 'koaGrowl', 'koaHit', 'koaDeath', 'ratAlert', 'ratCharge', 'ratHit', 'ratDeath',
    'boarAlert', 'boarCharge', 'boarHit', 'boarDeath', 'boarRush', 'boarWake', 'toadAlert', 'toadHit', 'toadCharge', 'toadDeath',
    'goblinWarriorAlert', 'goblinWarriorCharge', 'goblinWarriorHit', 'goblinWarriorKnock', 'goblinWarriorDeath',
    'goblinWarriorWake', 'goblinHuntressAlert', 'goblinHuntressCharge', 'goblinHuntressHit', 'goblinHuntressKnock',
    'goblinHuntressDeath', 'goblinHuntressWake', 'goblinShamanAlert', 'goblinShamanCharge', 'goblinShamanHit',
    'goblinShamanKnock', 'goblinShamanDeath', 'goblinShamanWake', 'goblinShamanWardCast', 'pirateCookGreet', 'pirateCookLaugh', 'pirateCookBye',
    'pirateDeckhandGreet', 'pirateDeckhandLaugh', 'pirateDeckhandBye', 'kaimoGreet', 'kaimoBye', 'kaimoLaugh', 'kaimoHit'],
  kouzla: ['magicArmorUp', 'magicArmorHit', 'magicArmorFade', 'fireSummon', 'fireThrow', 'fireImpact', 'fireFizzle',
    'magicLightUp', 'magicLightFade', 'sixthSenseUp', 'sixthSenseFade', 'scrollRead'],
  tvorTichy: ['turtleIdle', 'ratIdle', 'boarIdle', 'boarSearch', 'boarGiveup', 'boarSnore', 'toadIdle', 'toadSearch', 'toadGiveup', 'koaChirp', 'koaPeck', 'goblinWarriorIdle', 'goblinWarriorSearch',
    'goblinWarriorGiveup', 'goblinWarriorSnore', 'goblinWarriorEat', 'goblinHuntressIdle', 'goblinHuntressSearch',
    'goblinHuntressGiveup', 'goblinHuntressSnore', 'goblinHuntressEat', 'goblinShamanIdle', 'goblinShamanSearch',
    'goblinShamanGiveup', 'goblinShamanSnore', 'goblinShamanEat', 'pirateCookHum', 'pirateCookCough', 'pirateCookSnore',
    'pirateDeckhandWhistle', 'pirateDeckhandSnore', 'kaimoIdle', 'kaimoSnore'],
  tvorUtok: ['turtleBite', 'turtleSnapHiss', 'devilDig', 'devilBite', 'koaBeak', 'koaClaws', 'ratBite', 'boarBite', 'boarBodyfall', 'boarRam', 'boarPaw',
    'goblinWarriorStrike', 'goblinWarriorLeap', 'goblinHuntressStrike', 'goblinHuntressShoot', 'goblinHuntressDartHit',
    'goblinShamanStrike', 'goblinShamanShoot', 'goblinShamanLaunch', 'goblinShamanFireHit', 'goblinBodyfall', 'toadShoot', 'toadShotHit', 'toadBodyfall',
    'kaimoThrust', 'kaimoSpin', 'kaimoDraw'],
};

function readCatalog() {
  const source = readFileSync('src/systems/atmosphere/audioSystem.js', 'utf8');
  const clips = {};
  for (const m of source.matchAll(/^ {2}(\w+): \[([^\]]*)\],?$/gm)) {
    clips[m[1]] = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  }
  const volumes = {};
  for (const m of source.matchAll(/^ {2}(\w+): \{ volume: ([\d.]+)/gm)) volumes[m[1]] = Number(m[2]);
  return { clips, volumes };
}

function fileOf(clip) {
  const base = AUDIO + clip;
  if (/\.\w+$/.test(clip)) return base;
  return ['.ogg', '.mp3', '.wav'].map((ext) => base + ext).find(existsSync) || base;
}

function decibels(value) {
  return value > 0 ? 20 * Math.log10(value) : -120;
}

export function measure(file) {
  const run = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'],
    { windowsHide: true, maxBuffer: 1 << 28 });
  const data = new Float32Array(run.stdout.buffer, run.stdout.byteOffset, Math.floor(run.stdout.length / 4));
  const size = Math.min(data.length, Math.round(WINDOW * RATE));
  const hop = Math.round(HOP * RATE);
  let best = 0;
  let peak = 0;
  for (const sample of data) peak = Math.max(peak, Math.abs(sample));
  for (let start = 0; start + size <= data.length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + size; i += 1) sum += data[i] * data[i];
    best = Math.max(best, sum / size);
  }
  return { loud: decibels(Math.sqrt(best)), peak: decibels(peak), seconds: data.length / RATE };
}

function encodeWithGain(file, gain, peak) {
  const limit = peak + gain > PEAK_LIMIT ? `,alimiter=limit=${10 ** (PEAK_LIMIT / 20)}:attack=1:release=30:level=disabled` : '';
  const temp = file.replace(/\.ogg$/, '.tmp.ogg');
  const run = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-af', `volume=${gain.toFixed(2)}dB${limit}`,
    '-c:a', 'libvorbis', '-q:a', '4', temp], { windowsHide: true });
  if (run.status !== 0) throw new Error(`ffmpeg selhal u ${file}: ${run.stderr}`);
  unlinkSync(file);
  renameSync(temp, file);
  return Boolean(limit);
}

function levelsOf(clips, volumes) {
  const keys = {};
  for (const [key, list] of Object.entries(clips)) {
    if (!(key in volumes)) continue;
    keys[key] = list.map((clip) => ({ clip, file: fileOf(clip), ...measure(fileOf(clip)) }));
  }
  return keys;
}

function average(values) {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function equalizeVariants(keys, only) {
  const shared = new Map();
  for (const [key, files] of Object.entries(keys)) for (const f of files) shared.set(f.file, [...(shared.get(f.file) || []), key]);
  for (const [key, files] of Object.entries(keys)) {
    if (files.length < 2 || (only && !only.includes(key))) continue;
    const target = average(files.map((f) => f.loud));
    for (const f of files) {
      const gain = target - f.loud;
      if (Math.abs(gain) < VARIANT_TOLERANCE) continue;
      if (shared.get(f.file).length > 1) {
        console.log(`PRESKOCENO ${f.clip}: soubor sdílí ${shared.get(f.file).join(', ')}`);
        continue;
      }
      const limited = encodeWithGain(f.file, gain, f.peak);
      console.log(`${key.padEnd(22)} ${f.clip.padEnd(48)} ${gain >= 0 ? '+' : ''}${gain.toFixed(1)} dB${limited ? ' (omezené špičky)' : ''}`);
    }
  }
}

function boostFiles(keys, list) {
  for (const item of list.split(',')) {
    const [key, amount] = item.split(':');
    const gain = Number(amount);
    if (!keys[key] || !Number.isFinite(gain)) {
      console.log(`NEZNAMY ${item}`);
      continue;
    }
    for (const f of keys[key]) {
      const limited = encodeWithGain(f.file, gain, f.peak);
      console.log(`${key.padEnd(22)} ${f.clip.padEnd(48)} +${gain.toFixed(1)} dB${limited ? ' (omezené špičky)' : ''}`);
    }
  }
}

function report(keys, volumes) {
  const heardOf = (key) => average(keys[key].map((f) => f.loud)) + decibels(volumes[key]);
  const grouped = new Set(Object.values(GROUPS).flat());
  for (const [group, members] of Object.entries(GROUPS)) {
    const present = members.filter((key) => keys[key]);
    const target = median(present.map(heardOf));
    console.log(`\n== ${group}: střed skupiny ${target.toFixed(1)} dB`);
    for (const key of present) {
      const louds = keys[key].map((f) => f.loud);
      const heard = heardOf(key);
      const suggest = volumes[key] * 10 ** ((target - heard) / 20);
      console.log([key.padEnd(22), heard.toFixed(1).padStart(6), `rozptyl ${(Math.max(...louds) - Math.min(...louds)).toFixed(1).padStart(4)}`,
        `volume ${String(volumes[key]).padStart(5)} -> ${suggest.toFixed(2)}`].join('  '));
    }
  }
  const loose = Object.keys(keys).filter((key) => !grouped.has(key));
  if (loose.length) console.log(`\nBez skupiny: ${loose.join(', ')}`);
}

const { clips, volumes } = readCatalog();
const missing = Object.values(clips).flat().map(fileOf).filter((file) => !existsSync(file));
if (missing.length) console.log(`Chybí soubory: ${missing.join(', ')}`);
const only = process.argv.find((arg) => arg.startsWith('--only='));
if (process.argv.includes('--variants')) equalizeVariants(levelsOf(clips, volumes), only ? only.slice('--only='.length).split(',') : null);
const boost = process.argv.find((arg) => arg.startsWith('--boost='));
if (boost) boostFiles(levelsOf(clips, volumes), boost.slice('--boost='.length));
report(levelsOf(clips, volumes), volumes);
