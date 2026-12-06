// Picks the two best songs and calls of a species on xeno-canto.
// Type imports only, so scripts/build-sounds.mjs can import it too.
// Matched on the Latin name: xeno-canto follows the IOC list, iNat its own, so some species miss.

import type { Sound, SoundKind } from './shared';

export type Sounds = Partial<Record<SoundKind, Sound[]>>;

const API = 'https://xeno-canto.org/api/3/recordings';
const UA = { 'User-Agent': 'fuglebilder (https://fuglebilder.net)' };

interface XcRecording {
  id: string;
  rec: string;
  type: string;
  q: string;
  length: string;
  file: string;
  'file-name': string;
  sono: { med?: string };
  lic: string;
  also: string[];
}

const seconds = (len: string) => len.split(':').reduce((s, part) => s * 60 + Number(part), 0);

// Lower is better: mp3 first (wav files can be 30 MB), then the quality grade,
// no other birds in the background, and a length worth listening to.
function score(r: XcRecording): number {
  const len = seconds(r.length);
  return (
    (/\.mp3$/i.test(r['file-name']) ? 0 : 100) +
    (r.q && 'ABCDE'.includes(r.q) ? 'ABCDE'.indexOf(r.q) : 5) * 10 + // '' is "not rated"
    (r.also.filter(Boolean).length ? 3 : 0) +
    (len < 8 || len > 90 ? 2 : 0)
  );
}

// The static file, which browsers can seek in; /<id>/download can't be asked for byte ranges.
// It's in the recordist's folder, the same one the sonograms are in: .../spectrograms/<dir>/<id>/...
function fileUrl(r: XcRecording): string {
  const dir = (r.sono.med ?? '').match(/\/spectrograms\/([A-Z]+)\//)?.[1];
  return dir ? `https://xeno-canto.org/sounds/uploaded/${dir}/${encodeURIComponent(r['file-name'])}` : https(r.file);
}

const https = (url: string) => (url.startsWith('//') ? `https:${url}` : url);

// "https://creativecommons.org/licenses/by-nc-sa/4.0/" → "CC BY-NC-SA"
function toSound(r: XcRecording): Sound {
  const code = r.lic.match(/licenses\/([a-z-]+)\//)?.[1] ?? '';
  return {
    id: Number(r.id),
    file: fileUrl(r),
    by: r.rec,
    lic: code ? `CC ${code.toUpperCase()}` : 'CC',
    licUrl: https(r.lic),
  };
}

// iNat name → xeno-canto's, for birds on the Norway list that otherwise get no sounds
const XC_NAMES: Record<string, string> = {
  'Nannus troglodytes': 'Troglodytes troglodytes',
  'Schoeniclus schoeniclus': 'Emberiza schoeniclus',
  'Schoeniclus pusillus': 'Emberiza pusilla',
  'Astur gentilis': 'Accipiter gentilis',
  'Eudromias morinellus': 'Charadrius morinellus',
  'Thinornis dubius': 'Charadrius dubius',
  'Ardea ibis': 'Bubulcus ibis',
};

async function recordings(sci: string, key: string, quality?: string): Promise<XcRecording[]> {
  const [gen, sp] = (XC_NAMES[sci] ?? sci).split(' ');
  const query = `gen:${gen} sp:${sp}` + (quality ? ` q:${quality}` : '');
  const res = await fetch(`${API}?query=${encodeURIComponent(query)}&key=${key}`, { headers: UA });
  if (!res.ok) {
    const body = (await res.text()).replace(/\s+/g, ' ').slice(0, 200);
    const wait = res.headers.get('Retry-After');
    const err = new Error(`xeno-canto responded ${res.status} for ${sci}${wait ? ` (wait ${wait})` : ''}: ${body}`);
    throw Object.assign(err, { status: res.status });
  }
  // Restricted species (trapped for the cage-bird trade) come without a file.
  return ((await res.json()) as { recordings: XcRecording[] }).recordings.filter((r) => r['file-name']);
}

const kindOf = (r: XcRecording): SoundKind | null =>
  /song/i.test(r.type) ? 'sang' : /call/i.test(r.type) ? 'lokkelyd' : null;

// The best of each kind, then the best by someone else: a recordist's uploads often come in
// batches from one morning, with the same score. Ties keep xeno-canto's order (newest first).
function best(list: XcRecording[]): Partial<Record<SoundKind, XcRecording[]>> {
  const sorted = list.toSorted((a, b) => score(a) - score(b));
  const out: Partial<Record<SoundKind, XcRecording[]>> = {};
  for (const kind of ['sang', 'lokkelyd'] as const) {
    const [first, ...rest] = sorted.filter((r) => kindOf(r) === kind);
    if (!first) continue;
    const second = rest.find((r) => r.rec !== first.rec) ?? rest[0];
    out[kind] = second ? [first, second] : [first];
  }
  return out;
}

/** Up to two songs and two calls; {} when xeno-canto has none. Throws when it can't be reached. */
export async function pickSounds(sci: string, key: string): Promise<Sounds> {
  let found = best(await recordings(sci, key, 'A'));
  // Many species have no A-grade song or call; fill the gaps from the rest.
  if (!found.sang || !found.lokkelyd) found = { ...best(await recordings(sci, key)), ...found };
  const sounds: Sounds = {};
  for (const kind of ['sang', 'lokkelyd'] as const) {
    const list = found[kind];
    if (list) sounds[kind] = list.map(toSound);
  }
  return sounds;
}
