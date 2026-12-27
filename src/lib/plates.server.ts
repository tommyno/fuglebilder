// Server only: the old bird plates saved by scripts/build-plates.mjs.

import saved from '../../data/plates.json';
import type { Photo } from './shared';

interface SavedPlates {
  books: Record<string, { title: string; by: string; years: string }>;
  plates: Record<string, { p: string; w: number; h: number; b: string; lic: string }[]>;
}

const { books, plates } = saved as SavedPlates;

/** The species' plates, best books first. Empty for most species. */
export const platesOf = (id: number): Photo[] =>
  (plates[id] ?? []).map(({ b, ...file }) => {
    const { by, title, years } = books[b];
    return { ...file, by, plate: { title, years } };
  });
