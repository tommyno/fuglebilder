// Builds data/plates.json: old bird plates from Wikimedia Commons, from the books in plate-books.mjs.
//   pnpm build:plates           every book (about an hour; Commons limits quick requests)
//   pnpm build:plates wright    only these books, printed and not saved
//   pnpm build:plates fresh     read the books again instead of the cached lists
// Finished books and licenses are cached, so a stopped run continues where it left off.
// Files listed in data/plates-blocked.json (as `p` below) are never picked.
//
// Format: { books: { <key>: { title, by, years } },
//   plates: { "<taxonId>": [{ p: "a/ab/Name.jpg", w, h, b: <book key>, lic }] } }
// `p` is the path on upload.wikimedia.org/wikipedia/commons/.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { hasPage } from '../src/lib/lists.ts';
import { BOOKS } from './plate-books.mjs';

const API = 'https://commons.wikimedia.org/w/api.php';
const UA = { 'User-Agent': 'fuglebilder-plate-bot/1.0 (https://fuglebilder.net)' };
const DATA = new URL('../data/', import.meta.url);
const CACHE_DIR = new URL('../node_modules/.cache/', import.meta.url);
const CACHE = new URL('plates.json', CACHE_DIR);
const DELAY_MS = 3000;
const MAX_TRIES = 6;
const MAX_PLATES = 8;
const PER_BOOK = 2;
const MIN_LONG_EDGE = 700;
const CROWDED = 3; // plates with more species than this come last

const NOT_A_PLATE = /\b(eggs?|nests?|skulls?|skeletons?|anatomy|bones|feathers|maps?|title pages?|covers?|frontispiece|book ?plate|text|portraits?|sketch(es)?|stamps?)\b/i;
// Text pages and diagrams: page scans of the British Museum catalogue, and Commons categories like "Strigidae feet"
const PAGE_SCAN = /\/CBBM\d+_\d+/;
const DIAGRAM = / (feet|legs|wings|tails|beaks?|bones|anatomy)$/;
const LATIN = /^([A-Z][a-z]+ [a-z-]{3,})(?: [a-z-]{3,})?(?: \(illustrations\))?$/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = async (url, fallback) => JSON.parse(await readFile(url, 'utf8').catch(() => fallback));

const args = process.argv.slice(2);
const only = args.filter((a) => a !== 'fresh');
const unknown = only.filter((k) => !BOOKS[k]);
if (unknown.length) throw new Error(`Unknown books: ${unknown.join(', ')}`);

const cache = args.includes('fresh') ? {} : await readJson(CACHE, '{}');
cache.books ??= {};
cache.lic ??= {};
await mkdir(CACHE_DIR, { recursive: true });
const saveCache = () => writeFile(CACHE, JSON.stringify(cache));

let last = 0;
async function api(params) {
  const body = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', maxlag: '5', ...params });
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, last + DELAY_MS - Date.now()));
    let wait = 10 * attempt;
    let problem;
    try {
      const res = await fetch(API, { method: 'POST', headers: UA, body });
      last = Date.now();
      wait = Math.max(wait, Number(res.headers.get('retry-after')) || 0);
      if (res.ok) {
        const data = await res.json();
        if (!data.error) return data;
        problem = data.error.code;
      } else problem = `HTTP ${res.status}`;
    } catch (err) {
      last = Date.now();
      problem = err.message;
    }
    if (attempt === MAX_TRIES) throw new Error(`Commons keeps failing (${problem}). Run again later to continue.`);
    console.log(`  ${problem}, waiting ${wait} s`);
    await sleep(wait * 1000);
  }
}

/** Every page of a query's results, merged by title */
async function pages(params) {
  const out = new Map();
  let next = {};
  while (next) {
    const data = await api({ ...params, ...next });
    for (const p of data.query?.pages ?? []) {
      const old = out.get(p.title) ?? { title: p.title, categories: [] };
      out.set(p.title, { ...old, ...p, categories: [...old.categories, ...(p.categories ?? [])] });
    }
    next = data.continue;
  }
  return [...out.values()];
}

async function filesIn(category) {
  const found = await pages({
    generator: 'categorymembers', gcmtitle: `Category:${category}`, gcmtype: 'file', gcmlimit: '500',
    prop: 'categories|imageinfo', cllimit: '500', clshow: '!hidden', iiprop: 'url|size|mime',
  });
  return found.flatMap(({ title, categories, imageinfo }) => {
    const i = imageinfo?.[0];
    if (!i || !/^image\/(jpeg|png)$/.test(i.mime) || Math.max(i.width, i.height) < MIN_LONG_EDGE) return [];
    const cats = categories.map((c) => c.title.replace('Category:', ''));
    if (NOT_A_PLATE.test(title) || cats.some((c) => NOT_A_PLATE.test(c) && /^[A-Z][a-z]+ [a-z]+ /.test(c))) return [];
    const names = [...new Set(cats.map((c) => c.match(LATIN)?.[1]).filter(Boolean))];
    const p = decodeURIComponent(new URL(i.url).pathname.split('/commons/')[1]);
    return names.length ? [{ p, w: i.width, h: i.height, names }] : [];
  });
}

async function readBook({ cat, deep }) {
  const cats = [cat];
  if (deep) {
    const subs = await api({ list: 'categorymembers', cmtitle: `Category:${cat}`, cmtype: 'subcat', cmlimit: '500' });
    cats.push(...subs.query.categorymembers.map((c) => c.title.replace('Category:', '')));
  }
  const files = new Map();
  for (const c of cats) for (const f of await filesIn(c)) files.set(f.p, f);
  return [...files.values()];
}

const keys = only.length ? only : Object.keys(BOOKS);
for (const [i, key] of keys.entries()) {
  if (!cache.books[key]) {
    cache.books[key] = await readBook(BOOKS[key]);
    await saveCache();
  }
  console.log(`${i + 1}/${keys.length} ${BOOKS[key].title}: ${cache.books[key].length} plates with a species`);
}

const species = JSON.parse(await readFile(new URL('species.json', DATA), 'utf8'))
  .map(([id, sci, obs, photo, names]) => ({ id, sci, obs, photo, name: names[0] ?? null }))
  .filter(hasPage);
const idByName = new Map(species.map((s) => [s.sci, s.id]));
const blocked = new Set(await readJson(new URL('plates-blocked.json', DATA), '[]'));

const byTaxon = new Map();
const unmatched = new Set();
for (const key of keys) {
  for (const { names, ...file } of cache.books[key]) {
    if (blocked.has(file.p) || PAGE_SCAN.test(file.p) || names.some((n) => DIAGRAM.test(n))) continue;
    for (const name of names) {
      const id = idByName.get(name);
      if (!id) {
        unmatched.add(name);
        continue;
      }
      if (!byTaxon.has(id)) byTaxon.set(id, []);
      byTaxon.get(id).push({ ...file, b: key, crowded: names.length > CROWDED });
    }
  }
}

const plates = {};
for (const [id, files] of byTaxon) {
  const perBook = {};
  const picks = [];
  // files are in book order, so a stable sort keeps the best books first
  for (const { crowded, ...f } of files.toSorted((a, b) => a.crowded - b.crowded)) {
    if (picks.length === MAX_PLATES) break;
    if (picks.some((p) => p.p === f.p) || (perBook[f.b] ?? 0) >= PER_BOOK) continue;
    perBook[f.b] = (perBook[f.b] ?? 0) + 1;
    picks.push(f);
  }
  plates[id] = picks;
}

const count = Object.values(plates).reduce((n, p) => n + p.length, 0);
console.log(`\n${count} plates for ${Object.keys(plates).length} of ${species.length} species. ${unmatched.size} Latin names in the books aren't in species.json.`);

if (only.length) {
  const sciById = new Map(species.map((s) => [s.id, s.sci]));
  for (const [id, p] of Object.entries(plates).slice(0, 15)) console.log(`${sciById.get(Number(id))}: ${p.map((x) => x.p).join(' | ')}`);
  process.exit(0);
}

const need = [...new Set(Object.values(plates).flat().map((f) => f.p))].filter((p) => !cache.lic[p]);
for (let i = 0; i < need.length; i += 50) {
  const batch = new Map(need.slice(i, i + 50).map((p) => [`File:${p.slice(5).replaceAll('_', ' ')}`, p]));
  const data = await api({ titles: [...batch.keys()].join('|'), prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'LicenseShortName' });
  for (const page of data.query.pages) {
    const p = batch.get(page.title);
    if (p) cache.lic[p] = page.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value ?? 'ukjent';
  }
  await saveCache();
  console.log(`licenses ${Math.min(i + 50, need.length)}/${need.length}`);
}

const OPEN = /^(public domain|no restrictions|pd|cc0|cc by)/i;
let closed = 0;
for (const id of Object.keys(plates)) {
  plates[id] = plates[id].map((f) => ({ ...f, lic: cache.lic[f.p] })).filter((f) => OPEN.test(f.lic ?? '') || !++closed);
  if (!plates[id].length) delete plates[id];
}
const books = Object.fromEntries(Object.entries(BOOKS).map(([k, { title, by, years }]) => [k, { title, by, years }]));
await writeFile(new URL('plates.json', DATA), JSON.stringify({ books, plates }));
console.log(`Saved plates for ${Object.keys(plates).length} species to data/plates.json${closed ? `; left out ${closed} without a clear open license` : ''}.`);
