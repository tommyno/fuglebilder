// Server only: the species index, random birds and the Norwegian list.
// data/species.json is built by scripts/build-index.mjs.

import raw from '../../data/species.json';
import { birdSlug, byName, type GridBird } from './shared';

type Rec = [id: number, sci: string, obs: number, photo: string | null, names: string[], norway?: number, status?: string, flags?: number];

/** Red-list category code: RE/CR/EN/VU/NT/LC/DD on Norway's list, EX/EW/CR/EN/VU/NT/LC/DD on IUCN's. */
export interface RedList {
  /** Norway's red list (Artsdatabanken), null when iNat has none */
  norway: string | null;
  /** IUCN, worldwide, null when iNat has none */
  world: string | null;
}

export interface Species {
  id: number;
  sci: string;
  obs: number;
  photo: string | null;
  /** Norwegian names, preferred first */
  names: string[];
  /** preferred Norwegian name */
  name: string | null;
  /** research-grade observations in Norway (0 = never seen there) */
  norway: number;
  redList: RedList;
  /** iNat lists the species as introduced in Norway (kanadagås, fasan …) */
  introduced: boolean;
  /** extinct by iNat's flag: also birds gone before 1500 (the moas), which IUCN doesn't list */
  extinct: boolean;
}

// sorted by observation count, most observed first
// A few iNat names are lowercase ("knoppand")
export const capitalize = (n: string) => n.charAt(0).toLocaleUpperCase('nb') + n.slice(1);

// Left out: species with no open-licensed photo and no sightings on iNat (about 300).
// Their photo page could only ever be empty, so they get no page and no search hit.
const species: Species[] = (raw as Rec[])
  .filter(([, , obs, photo]) => photo || obs > 0)
  .map(([id, sci, obs, photo, rawNames, norway = 0, status = '/', flags = 0]) => {
    const names = rawNames.map(capitalize);
    const [no, world] = status.split('/');
    const redList = { norway: no || null, world: world || null };
    return { id, sci, obs, photo, names, name: names[0] ?? null, norway, redList, introduced: (flags & 1) > 0, extinct: (flags & 2) > 0 };
  });
const byId = new Map(species.map((s) => [s.id, s]));
const bySlug = new Map(species.map((s) => [birdSlug(s), s]));

/** Every species with a page, most observed first. */
export const allSpecies = () => species;

export const getSpecies = (id: number) => byId.get(id);

/** The species at /fugler/<slug>. */
export const getSpeciesBySlug = (slug: string) => bySlug.get(slug);

// ---------------------------------------------------------------- random birds

// Every species with a photo, a Norwegian name and at least 50 sightings worldwide
// (about 7,600). The minimum leaves out species whose photo page would be nearly
// empty. Picked uniformly at random: no weighting towards Norway or popularity.
const RANDOM_MIN_OBS = 50;
const RANDOM_COUNT = 24;
const pool = species.filter((s) => s.photo && s.name && s.obs >= RANDOM_MIN_OBS);

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A species as a grid tile. Only called for species that have a photo. */
export const toBird = (s: Species): GridBird => ({ id: s.id, sci: s.sci, name: s.name, photo: s.photo! });

/** `count` items picked uniformly without repeats (the first steps of a Fisher–Yates shuffle). */
function pick<T>(list: T[], count: number, rand: () => number): T[] {
  const out = [...list];
  const n = Math.min(count, out.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rand() * (out.length - i));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, n);
}

/** 24 random birds, deterministic per seed so it can be cached. */
export function randomBirds(seed: number): GridBird[] {
  return pick(pool, RANDOM_COUNT, mulberry32(seed)).map(toBird);
}

// ---------------------------------------------------------------- Norwegian birds

// Species seen in Norway at least 3 times (research grade). The minimum leaves out
// one-off strays and escapes (a turkey, a black swan…). About 280 species.
const NORWAY_MIN = 3;

/** On the Sett i Norge list: seen in Norway at least 3 times, with a photo and a Norwegian name. */
export const isNorwegian = (s: Species) => !!(s.photo && s.name && s.norway >= NORWAY_MIN);

/** Birds seen in Norway with a photo and a Norwegian name, sorted A–Å (Norwegian order). */
export function norwegianBirds(): GridBird[] {
  return species.filter(isNorwegian).sort(byName).map(toBird);
}
