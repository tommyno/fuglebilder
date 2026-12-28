// Builds data/maps.json: range maps from Wikimedia Commons, found through Wikidata.
//   pnpm build:maps          new maps only, the rest is cached
//   pnpm build:maps fresh    read everything again
// Files listed in data/maps-blocked.json (as `p` below) are never picked.
//
// Format: { "<taxonId>": { p: "a/ab/Name.svg", w, h, by, lic, legend?: [["#ff6600", "Hekker"]] } }
// `p` is the path on upload.wikimedia.org/wikipedia/commons/.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { hasPage } from '../src/lib/lists.ts';
import { mapUrl } from '../src/lib/commons.ts';

const API = 'https://commons.wikimedia.org/w/api.php';
const UA = { 'User-Agent': 'fuglebilder-map-bot/1.0 (https://fuglebilder.net)' };
const DATA = new URL('../data/', import.meta.url);
const CACHE_DIR = new URL('../node_modules/.cache/', import.meta.url);
const CACHE = new URL('maps.json', CACHE_DIR);
const DELAY_MS = 1000;
const MAX_TRIES = 6;
const OPEN = /^(public domain|no restrictions|pd|cc0|cc by)/i;

// Legend texts on Commons, lower case and without "range" or "area". One unknown text drops the map's whole legend.
const MEANINGS = {
  Hekker: ['breeding', 'summer', 'breeding summer', 'summer breeding', 'breeding visitor', 'summer visitor', 'breeding summer visitor', 'breeding only'],
  'Hele året': ['year-round', 'year round', 'resident', 'all year', 'all-year', 'permanent resident', 'breeding and wintering', 'resident year-round', 'resident all year', 'resident breeder', 'breeding resident', 'yearound'],
  // not "Vinter": some, like seabirds, don't breed in summer
  'Utenom hekketiden': ['nonbreeding', 'non-breeding', 'non breeding'],
  Vinter: ['winter', 'wintering', 'winter visitor', 'nonbreeding winter visitor', 'overwintering'],
  'På trekk': ['migration', 'passage', 'migrating', 'on migration', 'passage migrant', 'migratory'],
};
const MEANING = new Map(Object.entries(MEANINGS).flatMap(([no, en]) => en.map((t) => [t, no])));
const LEGEND = /background(?:-color)?:\s*(#[0-9a-f]{6})\b[^>]*>[^<]*<\/div>([^<]*)/gi;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = async (url, fallback) => JSON.parse(await readFile(url, 'utf8').catch(() => fallback));

const cache = process.argv.includes('fresh') ? {} : await readJson(CACHE, '{}');
cache.files ??= {}; // Commons file name → what we need of it, or null when missing
cache.colors ??= {}; // `p` → whether every legend colour is in the picture
await mkdir(CACHE_DIR, { recursive: true });
const saveCache = () => writeFile(CACHE, JSON.stringify(cache));

let last = 0;
/** One request at a time, waiting when the server asks for it. null for a missing file. */
async function get(url, options = {}) {
  for (let attempt = 1; ; attempt++) {
    await sleep(Math.max(0, last + DELAY_MS - Date.now()));
    let wait = 10 * attempt;
    let problem;
    try {
      const res = await fetch(url, { ...options, headers: { ...UA, ...options.headers }, signal: AbortSignal.timeout(90_000) });
      last = Date.now();
      if (res.status === 404) return null;
      wait = Math.max(wait, Number(res.headers.get('retry-after')) || 0);
      const body = Buffer.from(await res.arrayBuffer());
      const lagging = url === API && res.ok && JSON.parse(body).error?.code;
      if (res.ok && !lagging) return body;
      problem = lagging || `HTTP ${res.status}`;
    } catch (err) {
      last = Date.now();
      problem = err.message;
    }
    if (attempt === MAX_TRIES) throw new Error(`${url} keeps failing (${problem}). Run again later to continue.`);
    console.log(`  ${problem}, waiting ${wait} s`);
    await sleep(wait * 1000);
  }
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
const plain = (html) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:#(\d+)|(\w+));/g, (all, code, name) => (code ? String.fromCodePoint(code) : (ENTITIES[name] ?? all)))
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:)])/g, '$1')
    .trim();

// Some list every source they used; the credit links to the file, where the rest is
const MAX_BY = 90;
const artist = (html) => {
  const by = plain(html)
    .replace(/ ?\( ?talk ?\)/g, '')
    .replace(/^No machine-readable author provided\. (.+?) assumed.*/, '$1')
    .replace(/^The original uploader was (.+?) at .*/, '$1')
    .replace(/^(unknown( author)?|see below|own work)\.?$/i, '');
  return by.length > MAX_BY ? `${by.slice(0, by.lastIndexOf(' ', MAX_BY))} …` : by;
};

/** [[colour, text on Commons]], from Commons' {{legend}} template */
const legendTexts = (description) =>
  [...description.matchAll(LEGEND)].map(([, color, text]) => [color.toLowerCase(), plain(text).toLowerCase().replace(/\b(range|area)\b/, '').replace(/\.$/, '').trim()]);

// ---- Which map belongs to which bird, from Wikidata
const query = `SELECT ?sci ?inat ?map WHERE {
  ?item wdt:P181 ?map; wdt:P225 ?sci; wdt:P171* wd:Q5113.
  OPTIONAL { ?item wdt:P3151 ?inat }
}`;
const rows = JSON.parse(
  await get('https://query.wikidata.org/sparql', {
    method: 'POST',
    headers: { Accept: 'application/sparql-results+json' },
    body: new URLSearchParams({ query }),
  }),
).results.bindings;

const byInat = new Map();
const bySci = new Map();
const add = (map, key, file) => map.set(key, [...(map.get(key) ?? []), file]);
for (const { sci, inat, map } of rows) {
  const file = decodeURIComponent(map.value.split('/Special:FilePath/')[1]).replaceAll('_', ' ');
  if (inat) add(byInat, Number(inat.value), file);
  add(bySci, sci.value, file);
}

const species = JSON.parse(await readFile(new URL('species.json', DATA), 'utf8'))
  .map(([id, sci, obs, photo]) => ({ id, sci, obs, photo }))
  .filter(hasPage);
const files = new Map(species.map((s) => [s.id, [...new Set(byInat.get(s.id) ?? bySci.get(s.sci) ?? [])].sort()]));
console.log(`${[...files.values()].filter((f) => f.length).length} of ${species.length} species have a map on Wikidata`);

// ---- Size, artist, license and legend, from Commons
const need = [...new Set([...files.values()].flat())].filter((f) => !(f in cache.files));
for (let i = 0; i < need.length; i += 50) {
  const batch = need.slice(i, i + 50);
  const body = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', maxlag: '5', redirects: '1', prop: 'imageinfo',
    iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'LicenseShortName|Artist|ImageDescription',
    titles: batch.map((f) => `File:${f}`).join('|'),
  });
  const { query: q } = JSON.parse(await get(API, { method: 'POST', body }));
  const moved = new Map([...(q.normalized ?? []), ...(q.redirects ?? [])].map((r) => [r.from, r.to]));
  const pages = new Map(q.pages.map((p) => [p.title, p.imageinfo?.[0]]));
  for (const f of batch) {
    let title = `File:${f}`;
    for (let n = 0; n < 3 && moved.has(title); n++) title = moved.get(title);
    const info = pages.get(title);
    const meta = info?.extmetadata ?? {};
    cache.files[f] = info
      ? {
          p: decodeURIComponent(new URL(info.url).pathname.split('/commons/')[1]),
          w: info.width,
          h: info.height,
          by: artist(meta.Artist?.value ?? ''),
          lic: meta.LicenseShortName?.value ?? '',
          legend: legendTexts(meta.ImageDescription?.value ?? ''),
        }
      : null;
  }
  await saveCache();
  if (i % 500 === 0) console.log(`files ${Math.min(i + 50, need.length)}/${need.length}`);
}

// ---- Pick one map per bird, best explained first
const blocked = new Set(await readJson(new URL('maps-blocked.json', DATA), '[]'));
const unknown = new Map();
const legendOf = (file) => {
  const legend = file.legend.map(([color, text]) => [color, MEANING.get(text)]);
  file.legend.forEach(([, text]) => MEANING.has(text) || unknown.set(text, (unknown.get(text) ?? 0) + 1));
  const distinct = new Set(legend.map(([color]) => color)).size === legend.length;
  if (!legend.length || !distinct || !legend.every(([, meaning]) => meaning)) return null;
  const order = Object.keys(MEANINGS);
  return legend.sort((a, b) => order.indexOf(a[1]) - order.indexOf(b[1]));
};

const maps = {};
let closed = 0;
for (const { id } of species) {
  const usable = files.get(id).map((f) => cache.files[f]).filter((f) => f && !blocked.has(f.p) && (OPEN.test(f.lic) || !++closed));
  const picks = usable.map((f) => ({ ...f, legend: legendOf(f) })).sort((a, b) => !!b.legend - !!a.legend);
  if (picks.length) maps[id] = picks[0];
}

// ---- A legend is only shown when each of its colours really is in the picture
const NEAR = 12; // per channel
async function hasColors(map) {
  const image = await get(mapUrl(map, 500));
  if (!image) return false;
  const { data, info } = await sharp(image).flatten({ background: '#fff' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  return map.legend.every(([hex]) => {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    let hits = 0;
    for (let i = 0; i < data.length; i += info.channels) if (rgb.every((c, k) => Math.abs(c - data[i + k]) <= NEAR)) hits++;
    return hits >= 3;
  });
}

const explained = Object.values(maps).filter((m) => m.legend);
for (const [i, map] of explained.entries()) {
  const key = `${map.p} ${map.legend.map(([c]) => c).sort().join()}`;
  if (!(key in cache.colors)) {
    cache.colors[key] = await hasColors(map);
    await saveCache();
  }
  if (!cache.colors[key]) map.legend = null;
  if (i % 50 === 0) console.log(`legends ${i + 1}/${explained.length}`);
}

for (const map of Object.values(maps)) if (!map.legend) delete map.legend;
await writeFile(new URL('maps.json', DATA), JSON.stringify(maps));

const count = Object.values(maps).filter((m) => m.legend).length;
console.log(`Saved maps for ${Object.keys(maps).length} species to data/maps.json, ${count} with a legend (${explained.length - count} dropped: colour not in the picture); left out ${closed} without a clear open license.`);
const top = [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 30);
console.log(`Unknown legend texts: ${top.map(([t, n]) => `${t || '(empty)'} ×${n}`).join(', ')}`);
