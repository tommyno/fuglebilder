// Files on Wikimedia Commons. No imports, so scripts/build-maps.mjs can import it too.

const COMMONS_BASE = 'https://upload.wikimedia.org/wikipedia/commons';

/** `width` must be one of Commons' standard widths; it refuses others: mediawiki.org/wiki/Common_thumbnail_sizes */
export function commonsUrl(p: string, w: number, width: number): string {
  const path = p.split('/').map(encodeURIComponent).join('/');
  const name = path.slice(path.lastIndexOf('/') + 1);
  if (/\.svg$/i.test(p)) return `${COMMONS_BASE}/thumb/${path}/${width}px-${name}.png`;
  if (w <= width) return `${COMMONS_BASE}/${path}`; // Commons doesn't enlarge
  return `${COMMONS_BASE}/thumb/${path}/${width}px-${name}`;
}

export const commonsPage = (p: string) =>
  `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.slice(p.lastIndexOf('/') + 1))}`;

/** A range map, from data/maps.json */
export interface RangeMap {
  /** its path on Wikimedia Commons */
  p: string;
  w: number;
  h: number;
  /** who drew it; empty when Commons doesn't say */
  by: string;
  lic: string;
  /** [colour, meaning], only for the maps where Commons gives both exactly */
  legend?: [string, string][];
}

export const mapUrl = (map: Pick<RangeMap, 'p' | 'w'>, width: 500 | 1280) => commonsUrl(map.p, map.w, width);
