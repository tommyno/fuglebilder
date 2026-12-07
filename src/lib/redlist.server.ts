// Server only: a species' status in words, for RedList.astro and the bird page's meta description.
import type { Species } from './species.server';

const WORDS: Record<string, string> = {
  EX: 'Utdødd',
  EW: 'Utdødd i det fri',
  RE: 'Utdødd',
  CR: 'Kritisk truet',
  EN: 'Sterkt truet',
  VU: 'Sårbar',
  NT: 'Nær truet',
  LC: 'Livskraftig',
  DD: 'Datamangel',
  IN: 'Innført',
};
// EX and EW already say where
const label = (code: string, where: string) => (code === 'EX' || code === 'EW' ? WORDS[code] : `${WORDS[code]} ${where}`);

interface StatusItem {
  code: string;
  text: string;
  source: string;
  list?: 'norway' | 'world';
}

/** Introduced in Norway, Norway's red list, then IUCN's worldwide one. */
export function statusItems({ redList, introduced, extinct }: Pick<Species, 'redList' | 'introduced' | 'extinct'>): StatusItem[] {
  const iucnExtinct = redList.world === 'EX' || redList.world === 'EW';
  return [
    introduced && { code: 'IN', text: 'Innført i Norge', source: 'Ikke naturlig hjemmehørende i Norge (iNaturalist)' },
    redList.norway && { code: redList.norway, text: label(redList.norway, 'i Norge'), source: 'Norsk rødliste for arter (Artsdatabanken)', list: 'norway' },
    redList.world && { code: redList.world, text: label(redList.world, 'i verden'), source: 'IUCNs rødliste', list: 'world' },
    extinct && !iucnExtinct && { code: 'EX', text: 'Utdødd', source: 'Utdødd (iNaturalist)' },
  ].filter((i): i is StatusItem => !!i && !!WORDS[i.code]);
}

/** "Nær truet i Norge, livskraftig i verden." / "Livskraftig i Norge og i verden." / "" */
export function statusSentence(s: Pick<Species, 'redList' | 'introduced' | 'extinct'>): string {
  // the same status on both lists in one go
  const same = !!s.redList.norway && s.redList.norway === s.redList.world;
  const texts = statusItems(s)
    .filter((i) => !(same && i.list === 'world'))
    .map((i) => (same && i.list === 'norway' ? `${i.text} og i verden` : i.text));
  if (!texts.length) return '';
  return texts.map((t, i) => (i ? t[0].toLocaleLowerCase('nb') + t.slice(1) : t)).join(', ') + '.';
}
