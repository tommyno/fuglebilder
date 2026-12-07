// Builds data/sounds.json: sound picks from xeno-canto, so "Lytt" needn't wait for its search.
// Species missing from the file are looked up live.
//   pnpm build:sounds          the Norway list
//   pnpm build:sounds all      every species, most observed first (hours; run it in parts)
//   pnpm build:sounds fresh    start over instead of keeping the picks already saved
//   pnpm build:sounds empty    try again for species saved without sounds
//   pnpm build:sounds speed    time xeno-canto now (5 birds and an audio file), saves nothing
// When a name gets nothing, iNat's other Latin names for the species are tried: xeno-canto
// follows the IOC list, which often keeps an older name.
// Saves as it goes and skips saved species, so a stopped run continues where it left off.
// Stops with a notification on xeno-canto's warning signs: a refused key, "too many requests",
// or 5 birds failing in a row.
//
// Format: { "<taxonId>": { sang?: Sound[], lokkelyd?: Sound[] } }, as /api/sounds returns it.
// {} means xeno-canto has nothing usable.

import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { hasPage, isNorwegian } from '../src/lib/lists.ts';
import { pickSounds } from '../src/lib/xeno-canto.ts';

const KEY = process.env.XENO_CANTO_KEY;
if (!KEY) throw new Error('XENO_CANTO_KEY is not set (put it in .env)');

const FILE = new URL('../data/sounds.json', import.meta.url);
const DELAY_MS = 1000;
const INAT_DELAY_MS = 1000; // iNat asks for ~1 req/s
const SAVE_EVERY = 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);

const records = JSON.parse(await readFile(new URL('../data/species.json', import.meta.url), 'utf8'));
const everyone = records
  .map(([id, sci, obs, photo, names, norway = 0]) => ({ id, sci, obs, photo, name: names[0] ?? null, norway }))
  .filter(hasPage)
  .toSorted((a, b) => isNorwegian(b) - isNorwegian(a) || b.obs - a.obs);
const targets = args.includes('all') ? everyone : everyone.filter(isNorwegian);

const saved = args.includes('fresh') ? {} : JSON.parse(await readFile(FILE, 'utf8').catch(() => '{}'));
const hasSounds = (s) => !!(s.sang || s.lokkelyd);
const todo = args.includes('empty')
  ? everyone.filter(({ id }) => saved[id] && !hasSounds(saved[id]))
  : targets.filter(({ id }) => !(id in saved));

const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const duration = (ms) => (ms < 3600e3 ? `${Math.ceil(ms / 60e3)} min` : `${(ms / 3600e3).toFixed(1)} h`);

if (args.includes('speed')) {
  const sample = targets.toSorted(() => Math.random() - 0.5).slice(0, 5);
  let total = 0;
  for (const { sci } of sample) {
    const start = performance.now();
    await pickSounds(sci, KEY).catch((err) => console.warn(`  ${sci}: ${err.message}`));
    const ms = performance.now() - start;
    total += ms;
    console.log(`search ${sci}: ${secs(ms)}`);
  }
  const audio = Object.values(saved).find((s) => s.sang)?.sang[0].file;
  if (audio) {
    const start = performance.now();
    const res = await fetch(audio, { headers: { Range: 'bytes=0-1023' } });
    await res.arrayBuffer();
    console.log(`audio starts after: ${secs(performance.now() - start)}`);
  }
  const avg = total / sample.length;
  const left = everyone.filter(({ id }) => !(id in saved)).length;
  console.log(`\n${new Date().toLocaleTimeString('nb')}: ${secs(avg)} per bird; the ${left} species not saved would take ~${duration(left * (avg + DELAY_MS))}.`);
  process.exit(0);
}

console.log(
  args.includes('empty')
    ? `${todo.length} species saved without sounds to try again.`
    : `${targets.length - todo.length} of ${targets.length} already saved, ${todo.length} to go.`,
);

const save = () => writeFile(FILE, JSON.stringify(saved));
// A macOS notification, so a long run can be left alone
const notify = (text) =>
  new Promise((done) => execFile('osascript', ['-e', `display notification ${JSON.stringify(text)} with title "build:sounds"`], () => done()));

// Ctrl-C (or a kill) keeps what's done
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await save();
    console.log(`\nStopped. Saved ${Object.keys(saved).length} species; run again to continue.`);
    process.exit(130);
  });
}

// xeno-canto may revoke keys that are overused, so its warning signs end the run instead of retrying
const WARNINGS = { 401: 'the API key was refused', 403: 'access was refused', 429: 'too many requests' };
const MAX_FAILS_IN_A_ROW = 5;
async function stop(reason) {
  await save();
  console.log(`\nSTOPPED: ${reason}\nSaved ${Object.keys(saved).length} species. Check xeno-canto and your email before running again.`);
  await notify(`Stopped: ${reason}`);
  process.exit(1);
}

// Server trouble or a dropped connection is worth a retry; another 4xx won't change
async function withRetry(request) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (err) {
      if (WARNINGS[err.status]) await stop(`${WARNINGS[err.status]} (${err.message})`);
      if ((err.status && err.status < 500) || attempt >= 4) throw err;
      await sleep(5000 * attempt);
    }
  }
}

async function otherNames(id, sci) {
  const res = await fetch(`https://api.inaturalist.org/v1/taxa/${id}?all_names=true`, {
    headers: { 'User-Agent': 'fuglebilder sound picker (https://fuglebilder.net)' },
  });
  if (!res.ok) throw Object.assign(new Error(`iNaturalist responded ${res.status} for ${sci}`), { status: res.status });
  const names = (await res.json()).results?.[0]?.names ?? [];
  await sleep(INAT_DELAY_MS);
  const latin = names.filter((n) => n.lexicon === 'scientific-names' && n.name !== sci && n.name.split(' ').length === 2);
  return [...new Set(latin.map((n) => n.name))];
}

/** The picks, and the other name they were found under, if any */
async function soundsFor(id, sci) {
  const sounds = await withRetry(() => pickSounds(sci, KEY));
  if (hasSounds(sounds)) return [sounds];
  for (const name of await withRetry(() => otherNames(id, sci))) {
    const found = await withRetry(() => pickSounds(name, KEY));
    if (hasSounds(found)) return [found, name];
  }
  return [sounds];
}

let failed = 0;
let failsInARow = 0;
let spent = 0;
for (const [i, { id, sci }] of todo.entries()) {
  const start = performance.now();
  let alias;
  try {
    [saved[id], alias] = await soundsFor(id, sci);
    failsInARow = 0;
  } catch (err) {
    console.warn(`  gave up on ${sci}: ${err.message}`);
    failed++;
    if (++failsInARow >= MAX_FAILS_IN_A_ROW) await stop(`${failsInARow} birds in a row failed (last: ${err.message})`);
  }
  const ms = performance.now() - start;
  spent += ms;
  const avg = spent / (i + 1);
  const s = saved[id];
  const found = s ? `${s.sang?.length ?? 0} songs, ${s.lokkelyd?.length ?? 0} calls${alias ? ` as ${alias}` : ''}` : 'failed';
  console.log(`${i + 1}/${todo.length} ${sci}: ${found} (${secs(ms)}, avg ${secs(avg)}, ~${duration((todo.length - i - 1) * (avg + DELAY_MS))} left)`);
  if ((i + 1) % SAVE_EVERY === 0) await save();
  await sleep(DELAY_MS);
}

await save();
const done = `Saved ${Object.keys(saved).length} species${failed ? `; ${failed} failed, run again to retry them` : ''}.`;
console.log(done);
await notify(done);
