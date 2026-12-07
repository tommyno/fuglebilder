// Server only: the sound picks saved by scripts/build-sounds.mjs.

import saved from '../../data/sounds.json';
import type { Sounds } from './shared';

const picks = saved as Record<string, Sounds>;

/** The saved picks, or undefined when the species isn't saved yet and must be looked up live */
export const savedSounds = (id: number): Sounds | undefined => picks[id];

/** False only when xeno-canto is known to have nothing usable, so "Lytt" would lead nowhere */
export function mayHaveSounds(id: number): boolean {
  const s = picks[id];
  return !s || !!(s.sang || s.lokkelyd);
}
