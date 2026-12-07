// Code shared by the server and the browser.

import clashes from '../../data/slug-clashes.json';
import { foldAccents, slugify } from './slug';

export { foldAccents, slugify };

/** Species whose Norwegian name slug is taken by a more observed one; see slugClashes(). */
const CLASHES = new Set<number>(clashes);

export interface Taxon {
  id: number;
  sci: string;
  /** Norwegian name, null when the species has none */
  name: string | null;
}

/** A bird on a grid tile: enough to name it, link to it and show its photo. */
export interface GridBird extends Taxon {
  photo: string;
}

/** A photo as returned by /api/photos and stored in favorites. */
export interface Photo {
  /** "<photoId>.<ext>" on the iNaturalist open-data bucket */
  p: string;
  w: number;
  h: number;
  /** photographer */
  by: string;
  /** license code, e.g. "cc-by-nc" */
  lic: string;
  /** iNaturalist observation id (missing for iNat's curated species photos) */
  obs?: number;
}

/** A recording as returned by /api/sounds, from xeno-canto. */
export interface Sound {
  /** xeno-canto catalogue number: the page is xeno-canto.org/<id> */
  id: number;
  file: string;
  /** recordist */
  by: string;
  /** "CC BY-NC-SA" */
  lic: string;
  licUrl: string;
}

export type SoundKind = 'sang' | 'lokkelyd';

/** Up to two songs and two calls, as /api/sounds returns them. */
export type Sounds = Partial<Record<SoundKind, Sound[]>>;

/**
 * Photo filters on the bird page, as they appear in ?vis= and the API path.
 * Each one is an iNaturalist annotation (Life Stage = 1, Sex = 9). iNat can only
 * filter on one annotation per query, so the filters can't be combined.
 */
export const PHOTO_FILTERS = {
  voksen: { label: 'Voksen', kind: 'alder', term: 1, value: 2 },
  ungfugl: { label: 'Ungfugl', kind: 'alder', term: 1, value: 8 },
  hann: { label: 'Hann', kind: 'kjønn', term: 9, value: 11 },
  hunn: { label: 'Hunn', kind: 'kjønn', term: 9, value: 10 },
} as const;

export type PhotoFilter = keyof typeof PHOTO_FILTERS;

export const isPhotoFilter = (v: string | null | undefined): v is PhotoFilter =>
  !!v && Object.hasOwn(PHOTO_FILTERS, v);

export type PhotoSize = 'square' | 'small' | 'medium' | 'large' | 'original';

const PHOTO_BASE = 'https://inaturalist-open-data.s3.amazonaws.com/photos';

export function photoUrl(photo: string, size: PhotoSize): string {
  const dot = photo.lastIndexOf('.');
  return `${PHOTO_BASE}/${photo.slice(0, dot)}/${size}.${photo.slice(dot + 1)}`;
}

/** The Norwegian name, or the Latin one when there is none. The Latin name is shown under it either way. */
export const displayName = (t: Pick<Taxon, 'sci' | 'name'>) => t.name ?? t.sci;

/** Lower case mid-sentence ("Bilder av dompap"); Latin names keep their capital. */
export const inText = (t: Pick<Taxon, 'sci' | 'name'>) => t.name?.toLocaleLowerCase('nb') ?? t.sci;

const collator = new Intl.Collator('nb');
/** A–Å by display name, in Norwegian order. */
export const byName = (a: Pick<Taxon, 'sci' | 'name'>, b: Pick<Taxon, 'sci' | 'name'>) =>
  collator.compare(displayName(a), displayName(b));

/** "1 art", "25 arter" */
export const speciesCount = (n: number) => (n === 1 ? '1 art' : `${n} arter`);

/** Slug from the display name, with the Latin name appended for ids in `clashes` (see slugClashes()). */
export function taxonSlug(t: Taxon, clashes: Set<number>): string {
  const slug = slugify(displayName(t));
  return clashes.has(t.id) ? `${slug}-${slugify(t.sci)}` : slug;
}

/** "svarttrost"; Latin name when there is no Norwegian one, or appended when the Norwegian one is taken. */
export const birdSlug = (t: Taxon) => taxonSlug(t, CLASHES);

/** /fugler/svarttrost */
export const birdPath = (t: Taxon) => `/fugler/${birdSlug(t)}`;

/** Fetch JSON from our own API; rejects on HTTP errors. */
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<T>;
}

/** Where the credit links to: the sighting, or the photo's own page on iNaturalist. */
export const sourceUrl = (photo: Photo) =>
  photo.obs
    ? `https://www.inaturalist.org/observations/${photo.obs}`
    : `https://www.inaturalist.org/photos/${photo.p.slice(0, photo.p.lastIndexOf('.'))}`;

/** Store norske leksikon article: Norwegian name lowercased, spaces as "_", accents kept (snl.no/svarthvit_fluesnapper). */
export const snlUrl = (name: string) => `https://snl.no/${encodeURIComponent(name.toLowerCase().replace(/ /g, '_'))}`;

export function licenseLabel(lic: string): string {
  // "cc-by-nc" → "CC BY-NC"
  return lic === 'cc0' ? 'CC0' : lic.toUpperCase().replace(/^CC-/, 'CC ');
}

export function licenseUrl(lic: string): string {
  if (lic === 'cc0') return 'https://creativecommons.org/publicdomain/zero/1.0/deed.no';
  return `https://creativecommons.org/licenses/${lic.replace(/^cc-/, '')}/4.0/deed.no`;
}

/** Number of distinct cached random-bird sets. Each is cheap to compute, so cache misses are fine. */
export const RANDOM_SEEDS = 100_000;
