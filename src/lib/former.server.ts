// Server only: old addresses of renamed birds and families, so they redirect to the new ones.
// data/former-names.json is kept by scripts/build-index.mjs.

import former from '../../data/former-names.json';
import { slugify } from './slug';

/**
 * Old slug → taxon, for each former name: plain, and with the Latin name appended as a clash had it.
 * Slugs that are some taxon's address now are left out.
 */
export function formerSlugs<T extends { sci: string }>(
  kind: 'species' | 'families',
  get: (id: number) => T | undefined,
  isCurrent: (slug: string) => boolean,
): Map<string, T> {
  const map = new Map<string, T>();
  for (const [id, list] of Object.entries(former[kind] as Record<string, string[]>)) {
    const t = get(Number(id));
    if (!t) continue;
    for (const name of list) {
      for (const slug of [slugify(name), `${slugify(name)}-${slugify(t.sci)}`]) {
        if (!isCurrent(slug) && !map.has(slug)) map.set(slug, t);
      }
    }
  }
  return map;
}
