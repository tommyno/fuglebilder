// "My birds": favorite photos, saved on this device only (localStorage).
import { useEffect, useState } from 'preact/hooks';
import type { Photo, Taxon } from './shared';

/** The bird a photo shows, as it was named when saved. */
export type SlideTaxon = Taxon;

export interface Favorite extends Photo {
  taxon: SlideTaxon;
  added: number;
}

// The site was called BirdPic before. Carry saved favorites over from the old storage key once.
// Must run before anything below reads storage.
try {
  const old = localStorage.getItem('birdpic:favorites');
  if (old !== null) {
    if (localStorage.getItem('fuglebilder:favorites') === null) localStorage.setItem('fuglebilder:favorites', old);
    localStorage.removeItem('birdpic:favorites');
  }
} catch {}

const KEY = 'fuglebilder:favorites';

/** Fired on window when the list changes, so the hearts on the page update. */
export const FAVORITES_EVENT = 'favorites';

// Read the list again when back/forward restores a page from memory, or another tab changes it
if (typeof window !== 'undefined') {
  const reread = () => dispatchEvent(new Event(FAVORITES_EVENT));
  addEventListener('pageshow', (e) => e.persisted && reread());
  addEventListener('storage', (e) => (e.key === KEY || e.key === null) && reread());
}

/** Read fresh every time, so a change never overwrites newer favorites saved by another page. */
function getFavorites(): Favorite[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return []; // also on the server, where there is no localStorage
  }
}

function save(list: Favorite[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  dispatchEvent(new Event(FAVORITES_EVENT));
}

export function useFavorites(): Favorite[] {
  const [favorites, setFavorites] = useState(getFavorites);
  useEffect(() => {
    const update = () => setFavorites(getFavorites());
    addEventListener(FAVORITES_EVENT, update);
    return () => removeEventListener(FAVORITES_EVENT, update);
  }, []);
  return favorites;
}

export const isFavorite = (p: string) => getFavorites().some((f) => f.p === p);

export function toggleFavorite(photo: Photo, taxon: SlideTaxon): boolean {
  const list = getFavorites();
  if (list.some((f) => f.p === photo.p)) {
    save(list.filter((f) => f.p !== photo.p));
    return false;
  }
  const { p, w, h, by, lic, obs, plate } = photo;
  save([{ p, w, h, by, lic, obs, plate, taxon, added: Date.now() }, ...list]); // JSON drops undefined ones
  return true;
}
