import type { APIRoute } from 'astro';
import { allFamilies, familyPath } from '../lib/families.server';
import { birdPath } from '../lib/shared';
import { norwegianBirds } from '../lib/species.server';

// GET /sitemap.xml: the main pages, every family and the birds seen in Norway. Static.
// Not all 11 000+ birds: a crawler that opens a bird page also loads its photos, which asks
// iNaturalist when they aren't cached. Mine fugler is left out, it's only the visitor's own.
export const GET: APIRoute = ({ site }) => {
  const paths = ['/', '/familier', '/om', ...allFamilies().map(familyPath), ...norwegianBirds().map(birdPath)];
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
