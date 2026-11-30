// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import preact from '@astrojs/preact';

// https://astro.build/config
export default defineConfig({
  // Absolute URLs for canonical and og:url / og:image.
  site: 'https://fuglebilder.net',
  // One address per page: Vercel redirects /om/ to /om
  trailingSlash: 'never',
  // Pages are static unless they say `export const prerender = false`.
  // Those are rendered on the first request, then cached by Vercel (ISR) for a day.
  adapter: vercel({ isr: { expiration: 60 * 60 * 24 } }),
  integrations: [preact()],
  redirects: {
    // Bird pages were at /fugl/<name> first; keeps shared and indexed links working
    '/fugl/[slug]': '/fugler/[slug]',
    // The front page is the bird list. Temporary, so /fugler can become a page later
    '/fugler': { status: 302, destination: '/' },
  },
});
