// Which species get a page, and which are on the Sett i Norge list.
// No imports, so scripts/build-sounds.mjs can import it too.

// Seen in Norway at least 3 times (research grade). The minimum leaves out
// one-off strays and escapes (a turkey, a black swan…). About 280 species.
const NORWAY_MIN = 3;

/** Has a page: an open-licensed photo or a sighting on iNat. The rest (about 300) could only ever be empty. */
export const hasPage = (s: { photo: string | null; obs: number }) => !!s.photo || s.obs > 0;

/** On the Sett i Norge list: seen in Norway at least 3 times, with a photo and a Norwegian name. */
export const isNorwegian = (s: { photo: string | null; name: string | null; norway: number }) =>
  !!(s.photo && s.name && s.norway >= NORWAY_MIN);
