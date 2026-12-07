import type { APIRoute } from 'astro';
import { XENO_CANTO_KEY } from 'astro:env/server';
import { getSpecies } from '../../../lib/species.server';
import { json, notFound } from '../../../lib/http.server';
import { pickSounds } from '../../../lib/xeno-canto';
import type { Sounds } from '../../../lib/shared';
import saved from '../../../../data/sounds.json';

export const prerender = false;

// GET /api/sounds/12716.json — the two best songs and calls of a species from xeno-canto,
// fetched only when someone taps "Lytt", then cached like the photos.
// Most are picked ahead of time (scripts/build-sounds.mjs).

const picks = saved as Record<string, Sounds>;

export const GET: APIRoute = async ({ params }) => {
  const species = getSpecies(Number(params.taxon));
  if (!species) return notFound();
  const known = picks[species.id];
  if (known) return json(known);
  if (!XENO_CANTO_KEY) return json({ error: 'XENO_CANTO_KEY is not set' }, { status: 503 });

  try {
    return json(await pickSounds(species.sci, XENO_CANTO_KEY));
  } catch (err) {
    console.error(err);
    return json({ error: 'Could not reach xeno-canto' }, { status: 502 });
  }
};
