// @ts-check
import { defineConfig, envField, fontProviders } from 'astro/config';
import vercel from '@astrojs/vercel';
import preact from '@astrojs/preact';

// https://astro.build/config
export default defineConfig({
  // Absolute URLs for canonical and og:url / og:image.
  site: 'https://fuglebilder.net',
  // One address per page: Vercel redirects /om/ to /om
  trailingSlash: 'never',
  // Pages are static unless they say `export const prerender = false`.
  // Those are rendered on the first request, then cached by Vercel (ISR) for 30 days.
  // Every deploy starts a new cache, and Vercel drops pages nobody has opened for 31 days.
  adapter: vercel({ isr: { expiration: 60 * 60 * 24 * 30 } }),
  integrations: [preact()],
  env: {
    schema: {
      // Bird sounds (/api/sounds). From xeno-canto.org/account; .env locally, Vercel's settings live.
      XENO_CANTO_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
  // Served from the site itself. The files come from npm packages, not a font service, so builds
  // don't depend on one. The latin files are enough: every bird name fits in them.
  fonts: [
    {
      name: 'Alegreya',
      cssVariable: '--font-alegreya',
      provider: fontProviders.local(),
      fallbacks: ['Georgia', 'serif'],
      options: {
        variants: [
          { weight: '400 900', style: 'normal', src: ['@fontsource-variable/alegreya/files/alegreya-latin-wght-normal.woff2'] },
          { weight: '400 900', style: 'italic', src: ['@fontsource-variable/alegreya/files/alegreya-latin-wght-italic.woff2'] },
        ],
      },
    },
    {
      name: 'Alegreya Sans',
      cssVariable: '--font-alegreya-sans',
      provider: fontProviders.local(),
      fallbacks: ['system-ui', 'sans-serif'],
      options: {
        variants: [
          { weight: 400, style: 'normal', src: ['@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff2'] },
          // Latin names on photo tiles
          { weight: 400, style: 'italic', src: ['@fontsource/alegreya-sans/files/alegreya-sans-latin-400-italic.woff2'] },
          { weight: 500, style: 'normal', src: ['@fontsource/alegreya-sans/files/alegreya-sans-latin-500-normal.woff2'] },
        ],
      },
    },
  ],
  redirects: {
    // Bird pages were at /fugl/<name> first; keeps shared and indexed links working
    '/fugl/[slug]': '/fugler/[slug]',
    // The front page is the bird list. Temporary, so /fugler can become a page later
    '/fugler': { status: 302, destination: '/' },
  },
});
