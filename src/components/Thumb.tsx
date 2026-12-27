/**
 * A grid image that stays hidden until it has fully loaded and decoded, then fades in, so it
 * never paints top-to-bottom like a curtain. The tile's plain colour shows meanwhile. The fade is
 * src/lib/thumbs.ts, for every page: islands and plain HTML grids alike.
 * Callers key the tile per photo, so an <img> never gets a new src.
 */
export function Thumb({ src, alt, eager }: { src: string; alt: string; eager?: boolean }) {
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchpriority={eager ? 'high' : undefined}
      decoding="async"
      data-state="loading"
    />
  );
}
