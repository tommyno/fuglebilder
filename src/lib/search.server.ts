// Server only: the search. Finds species and families by Norwegian and Latin names.

import { allFamilies, coverSpecies, familyPath } from './families.server';
import { foldAccents, type Taxon } from './shared';
import { allSpecies, type Species } from './species.server';

export interface SearchResult extends Taxon {
  /** another Norwegian name that matched, when it isn't the preferred one */
  alias: string | null;
  photo: string | null;
  /** the family page's path; only families have it */
  family?: string;
}

// ---------------------------------------------------------------- normalizing

const SEPARATORS = /[\s\-‐–'’`´.,()/]+/g;

/** foldAccents (so "kjottmeis" finds "kjøttmeis"), then collapse separators. */
const fold = (s: string): string => foldAccents(s).replace(SEPARATORS, ' ').trim();

/** Without the separators: "svart trost" and "svarttrost" both → "svarttrost" */
const compactName = (s: string): string => fold(s).replaceAll(' ', '');

// ---------------------------------------------------------------- search index

/** A species or family, which has one entry per name. */
interface Target {
  result: Omit<SearchResult, 'alias'>;
  popularity: number;
}

interface Entry {
  t: Target;
  name: string;
  latin: boolean;
  /** " word word" — leading space makes word-prefix checks a single includes() */
  spaced: string;
  /** see compactName() */
  compact: string;
  /** set for families */
  family?: FamilyForms;
}

interface FamilyForms {
  /**
   * The name without "familien", so "mil" doesn't find every family: "meise". Null for other
   * names: "ugler" would be found inside "kråkefugler".
   */
  stem: string | null;
  /** what people call the family: "meisefamilien", "meise", "meis", "meiser" */
  exact: string[];
}

/** `birds` are the compact names of the family's species. */
function familyForms(compact: string, birds: string[]): FamilyForms {
  if (!compact.endsWith('familien')) return { stem: null, exact: [compact] };
  const stem = compact.slice(0, -'familien'.length);
  const short = stem.replace(/e$/, '');
  // Many families have no plural name on iNat ("pingviner", "ugler"), so make one
  const exact = [compact, stem, `${short}er`];
  // "meis" is a word (a bird is called "kjøttmeis"), "tran" is just a half-typed "trane"
  if (birds.some((b) => b.endsWith(short))) exact.push(short);
  return { stem, exact };
}

/** Worldwide popularity, plus a boost for birds seen in Norway ("meis" → blåmeis before amerikameis). */
const popularity = (s: Species) =>
  6 * Math.log10(s.obs + 1) + (s.norway ? 12 + 5 * Math.log10(s.norway + 1) : 0);

const entries: Entry[] = [];

function addEntries(t: Target, names: string[], forms?: (compact: string) => FamilyForms) {
  const add = (name: string, latin: boolean) => {
    const compact = compactName(name);
    if (compact) entries.push({ t, name, latin, spaced: ' ' + fold(name), compact, family: forms?.(compact) });
  };
  add(t.result.sci, true);
  for (const n of names) add(n, false);
}

for (const s of allSpecies()) {
  const { id, sci, name, photo } = s;
  addEntries({ result: { id, sci, name, photo }, popularity: popularity(s) }, s.names);
}

for (const f of allFamilies()) {
  const { id, sci, name } = f;
  const { photo } = coverSpecies(f, f.norwegian.length > 0);
  const members = [...f.species, ...f.extinct];
  const birds = members.flatMap((s) => s.names.map(compactName));
  // As popular as its most popular species, so it ranks next to it
  const top = Math.max(...members.map(popularity));
  addEntries({ result: { id, sci, name, photo, family: familyPath(f) }, popularity: top }, f.names, (c) =>
    familyForms(c, birds),
  );
}

/** Edit distance between q and the best-matching prefix of `target` (bounded). */
function prefixDistance(q: string, target: string, max: number): number {
  const n = q.length;
  const m = Math.min(target.length, n + max);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= m; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (q[i - 1] === target[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  let best = max + 1;
  for (let j = Math.max(0, n - max); j <= m; j++) best = Math.min(best, prev[j]);
  return best;
}

// ---------------------------------------------------------------- search

/** How well the query matches a species name, 0 = not at all. */
function speciesTier(e: Entry, qc: string, qWords: string[]): number {
  if (e.compact === qc) return 120;
  // Norwegian compounds name the kind of bird last: "kjøttmeis", "snøugle"
  if (qc.length >= 3 && e.compact.endsWith(qc)) return 88;
  if (e.compact.startsWith(qc)) return 85;
  if (qWords.length > 1 && qWords.every((w) => e.spaced.includes(' ' + w))) return 70;
  if (e.spaced.includes(' ' + qc)) return 65;
  if (qc.length >= 3 && e.compact.includes(qc)) return 45; // "meis" in "blåmeisunge"
  return 0;
}

/**
 * The same for a family name. A family the query names ("meis", "meiser") comes before its
 * birds, but usually after a bird with exactly that name ("trane"). Half-typed names score
 * lower than for birds, so families don't crowd them out.
 */
function familyTier(e: Entry, { stem, exact }: FamilyForms, qc: string): number {
  if (exact.includes(qc)) return 110;
  if (e.compact.startsWith(qc)) return 60;
  if (qc.length >= 3 && stem?.includes(qc)) return 40; // "meis" in "stjertmeisfamilien"
  return 0;
}

export function search(query: string, limit = 12): SearchResult[] {
  const qf = fold(query);
  const qc = compactName(query);
  if (qc.length < 2) return [];
  const qWords = qf.split(' ');

  const best = new Map<Target, { score: number; e: Entry }>();
  const consider = (e: Entry, tier: number) => {
    const score = tier + e.t.popularity + (e.latin || e.family ? 0 : 4);
    const cur = best.get(e.t);
    if (!cur || score > cur.score) best.set(e.t, { score, e });
  };

  for (const e of entries) {
    const tier = e.family ? familyTier(e, e.family, qc) : speciesTier(e, qc, qWords);
    if (tier) consider(e, tier);
  }

  // Typos ("svartrost", "kjøtmeis") only when exact-ish matching found little.
  if (best.size < limit && qc.length >= 4) {
    const max = qc.length >= 8 ? 2 : 1;
    for (const e of entries) {
      if (best.has(e.t) || e.compact[0] !== qc[0]) continue;
      const d = prefixDistance(qc, e.compact, max);
      if (d <= max) consider(e, 35 - d * 8);
    }
  }

  return [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ e }) => ({
      ...e.t.result,
      alias: !e.latin && e.name !== e.t.result.name ? e.name : null,
    }));
}
