import type { APIRoute } from 'astro';
import { XENO_CANTO_KEY } from 'astro:env/server';
import { getSpecies } from '../../../lib/species.server';
import { json, notFound } from '../../../lib/http.server';
import type { Sound, SoundKind } from '../../../lib/shared';

export const prerender = false;

// GET /api/sounds/12716.json — the two best songs and calls of a species from xeno-canto,
// fetched only when someone taps "Lytt", then cached like the photos.
// Matched on the Latin name: xeno-canto follows the IOC list, iNat its own, so a few species miss.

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

async function recordings(sci: string, quality?: string): Promise<XcRecording[]> {
  const [gen, sp] = sci.split(' ');
  const query = `gen:${gen} sp:${sp}` + (quality ? ` q:${quality}` : '');
  const res = await fetch(`${API}?query=${encodeURIComponent(query)}&key=${XENO_CANTO_KEY}`, { headers: UA });
  if (!res.ok) throw new Error(`xeno-canto responded ${res.status} for ${sci}`);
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

export const GET: APIRoute = async ({ params }) => {
  const species = getSpecies(Number(params.taxon));
  if (!species) return notFound();
  if (!XENO_CANTO_KEY) return json({ error: 'XENO_CANTO_KEY is not set' }, { status: 503 });

  try {
    let found = best(await recordings(species.sci, 'A'));
    // Many species have no A-grade song or call; fill the gaps from the rest.
    if (!found.sang || !found.lokkelyd) found = { ...best(await recordings(species.sci)), ...found };
    const sounds: Partial<Record<SoundKind, Sound[]>> = {};
    for (const kind of ['sang', 'lokkelyd'] as const) {
      const list = found[kind];
      if (list) sounds[kind] = list.map(toSound);
    }
    return json(sounds);
  } catch (err) {
    console.error(err);
    return json({ error: 'Could not reach xeno-canto' }, { status: 502 });
  }
};
