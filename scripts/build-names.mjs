// Writes data/nnkf.json: Norsk navnekomité for fugl's official Norwegian names, by Latin name.
// build-index uses them for species and families iNat has no Norwegian name for.
// Run when NNKF publishes a new list (update LIST_URL): `pnpm build:names`, then `pnpm build:index`.
//
// Format: { species: { "<Latin name>": "<name>" }, families: { "<Latin name>": "<name>" } }

import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LIST_URL = 'https://www.birdlife.no/fuglekunnskap/navn/filer/AviList2025NNKFkomplett.xlsx';

const res = await fetch(LIST_URL);
if (!res.ok) throw new Error(`HTTP ${res.status} for ${LIST_URL}`);
const dir = await mkdtemp(join(tmpdir(), 'nnkf-'));
const file = join(dir, 'list.xlsx');
await writeFile(file, Buffer.from(await res.arrayBuffer()));
// An .xlsx is a zip of XML files
const read = (part) => execFileSync('unzip', ['-p', file, part], { maxBuffer: 1 << 28 }).toString('utf8');
const sharedXml = read('xl/sharedStrings.xml');
const sheetXml = read('xl/worksheets/sheet1.xml');
await rm(dir, { recursive: true });

const unescape = (s) =>
  s.replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e]);
const texts = (xml) => [...xml.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => unescape(m[1])).join('');
const shared = [...sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));

// Rows as { "A": value, "B": value … }
const rows = [...sheetXml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((row) => {
  const cells = {};
  for (const [, ref, attrs, body] of row[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const v = body?.match(/<v>([^<]*)<\/v>/)?.[1];
    if (/t="s"/.test(attrs)) cells[ref] = shared[Number(v)];
    else if (/t="inlineStr"/.test(attrs)) cells[ref] = texts(body);
    else if (v !== undefined) cells[ref] = unescape(v);
  }
  return cells;
});

// Find the columns by their headings, in case a new edition moves them
const header = Object.entries(rows.shift());
const column = (name) => header.find(([, v]) => v === name)?.[0] ?? (() => { throw new Error(`No column "${name}"`); })();
const [sci, name, family, familyName] = ['Scientific_name', 'norskAviListv1', 'Family', 'familierelasjon::familie_norsknavn'].map(column);

const species = {};
const families = {};
for (const r of rows) {
  if (r[sci] && r[name]) species[r[sci].trim()] = r[name].trim();
  if (r[family] && r[familyName]) families[r[family].trim()] = r[familyName].trim();
}
await writeFile(new URL('../data/nnkf.json', import.meta.url), JSON.stringify({ species, families }));
console.log(`Wrote ${Object.keys(species).length} species and ${Object.keys(families).length} families.`);
