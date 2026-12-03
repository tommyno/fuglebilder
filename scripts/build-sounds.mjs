// Builds data/sounds.json: sound picks from xeno-canto, so "Lytt" needn't wait for its search.
// Species missing from the file are looked up live.
//   pnpm build:sounds          the Norway list
//   pnpm build:sounds all      every species, most observed first (hours; run it in parts)
//   pnpm build:sounds fresh    start over instead of keeping the picks already saved
// Saves as it goes and skips saved species, so a stopped run continues where it left off.
//
// Format: { "<taxonId>": { sang?: Sound[], lokkelyd?: Sound[] } }, as /api/sounds returns it.
// {} means xeno-canto has nothing usable.

import { readFile, writeFile } from 'node:fs/promises';
import { pickSounds } from '../src/lib/xeno-canto.ts';

const KEY = process.env.XENO_CANTO_KEY;
if (!KEY) throw new Error('XENO_CANTO_KEY is not set (put it in .env)');

const FILE = new URL('../data/sounds.json', import.meta.url);
const DELAY_MS = 1000;
const SAVE_EVERY = 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);

const records = JSON.parse(await readFile(new URL('../data/species.json', import.meta.url), 'utf8'));
// Same rules as isNorwegian and the species list in src/lib/species.server.ts
const isNorwegian = ([, , , photo, names, norway = 0]) => photo && names.length && norway >= 3;
const targets = args.includes('all')
  ? records.filter(([, , obs, photo]) => photo || obs > 0).toSorted((a, b) => isNorwegian(b) - isNorwegian(a) || b[2] - a[2])
  : records.filter(isNorwegian);

const saved = args.includes('fresh') ? {} : JSON.parse(await readFile(FILE, 'utf8').catch(() => '{}'));
const todo = targets.filter(([id]) => !(id in saved));
console.log(`${targets.length - todo.length} of ${targets.length} already saved, ${todo.length} to go.`);

const save = () => writeFile(FILE, JSON.stringify(saved));
// Ctrl-C (or a kill) keeps what's done
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await save();
    console.log(`\nStopped. Saved ${Object.keys(saved).length} species; run again to continue.`);
    process.exit(130);
  });
}

let failed = 0;
for (const [i, [id, sci]] of todo.entries()) {
  for (let attempt = 1; ; attempt++) {
    try {
      saved[id] = await pickSounds(sci, KEY);
      break;
    } catch (err) {
      if (attempt >= 4) {
        console.warn(`  gave up on ${sci}: ${err.message}`);
        failed++;
        break;
      }
      await sleep(5000 * attempt);
    }
  }
  const s = saved[id];
  console.log(`${i + 1}/${todo.length} ${sci}: ${s ? `${s.sang?.length ?? 0} songs, ${s.lokkelyd?.length ?? 0} calls` : 'failed'}`);
  if ((i + 1) % SAVE_EVERY === 0) await save();
  await sleep(DELAY_MS);
}

await save();
console.log(`Saved ${Object.keys(saved).length} species${failed ? `; ${failed} failed, run again to retry them` : ''}.`);
