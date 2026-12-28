// Server only: the range maps saved by scripts/build-maps.mjs.

import saved from '../../data/maps.json';
import type { RangeMap } from './commons';

const maps = saved as unknown as Record<string, RangeMap>;

/** Where the species lives; about half have a map. */
export const mapOf = (id: number): RangeMap | undefined => maps[id];
