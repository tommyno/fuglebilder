# Fuglebilder — notes for coding agents

Norwegian bird-photo site. Astro + Preact islands, TypeScript, deployed on Vercel with ISR. Photos come from iNaturalist, old bird plates and range maps from Wikimedia Commons; Norwegian names from NNKF's official list, then iNaturalist. README.md is for people and stays non-technical.

Keep this file short: only what you'd get wrong without it and can't see in the code. Reasons for a piece of code go in a comment next to it. After a change, fix what's now wrong here; don't log the change.

## Commands

```bash
pnpm dev          # http://localhost:4321 (launch config "fuglebilder")
pnpm check        # type check, run after changes
pnpm build        # production build (Vercel output in .vercel/output)
pnpm build:index  # refresh data/ from iNaturalist (~4 min, ~1 req/s)
pnpm build:names  # NNKF's official Norwegian names to data/nnkf.json; build:index puts them before iNat's
pnpm build:sounds # save xeno-canto sound picks in data/sounds.json; resumable, `all` for every species
pnpm build:plates # save old bird plates from Wikimedia Commons in data/plates.json; resumable, about an hour
pnpm build:maps   # save range maps from Wikimedia Commons in data/maps.json; resumable
pnpm build:icons  # re-render PNG app icons and public/og-image.png from public/favicon.svg
```

Use pnpm, never npm or yarn. Every push to `main` goes live on Vercel; PRs get preview deploys.

## Layout

| Path | What |
|---|---|
| `src/pages/index.astro` | Front page, static: birds seen in Norway, or 24 random ones (`#verden`) |
| `src/pages/fugler/[slug].astro` | Species photo grid, on demand + ISR (30 days, new cache every deploy) |
| `src/pages/familier/` | All families, and one family's species. Static |
| `src/pages/mine-fugler.astro` | Favorites, rendered on the client from localStorage |
| `src/pages/api/` | Search, photos, sounds and random birds |
| `src/components/BrowseNav.astro` | Area and Familier switches; its comments explain how the Norge/Verden views work |
| `src/components/Button.module.css`, `Segmented.module.css` | Shared buttons and choice pills. Don't restyle them locally |
| `src/pages/styleguide.astro` | `/styleguide`, dev only: the design rules and every UI part, measured live |
| `src/lib/species.server.ts`, `families.server.ts` | Load `data/`; random pool, Norwegian list |
| `src/lib/search.server.ts` | Search and its ranking, species and families |
| `src/lib/lightbox.ts` | PhotoSwipe full view |
| `scripts/plate-books.mjs` | The approved books for the Plansjer choice on bird pages, best first |
| `scripts/build-index.mjs` | Writes `data/`; its comments have the record format and iNat's red-list quirks |

## Rules and why

- **Server values go in the URL path, never `?query`.** Vercel ISR ignores query strings, so `?x=` values would be cached as one page. Client-only state (`?vis=`, `?photo=`) may use the query.
- **The area is `#verden`, not a path.** It must work without JS, and `/verden/…` would double every family URL.
- **Renamed birds keep their old address:** `data/former-names.json` is only ever added to, never reset.
- **Norwegian only** (bokmål), UI and search. Search also matches Latin names, and species without a Norwegian name are shown by their Latin one.
- **`data/` is committed** so builds never depend on iNat. `species.json` is server only; never ship it to the browser.
- **"Over 11 000 fuglearter"** is plain text (footer, /om, titles), not computed.
- **Licenses:** the site is non-commercial for good, so every CC license is allowed, NC and ND included. The full view must credit the photographer and license, linking to the observation.
- **Photos are hotlinked** from iNat's open-data bucket (`medium` in the grid, `large` in full view and for the big first photo on bird pages). No Vercel image optimization.
- **Plates (Plansjer) only come from approved books**, hotlinked from Commons in its standard widths; it refuses others. Unwanted ones go in `data/plates-blocked.json`.
- **Range maps (Kart) are Commons' own drawings**, hotlinked and never recoloured. The colour legend is only shown when `build:maps` could read and check it; never guess one. Unwanted maps go in `data/maps-blocked.json`.
- **No dead birds:** the photo API filters them out, and age/sex filters require "Alive" (see its comments). Extinct species are mostly skeletons, so they're listed apart, last.
- **Sounds come from xeno-canto**, fetched only after a tap on "Lytt" (most visitors never listen). The API needs `XENO_CANTO_KEY`: in `.env` locally, in Vercel's environment variables live.
- **Red-list status** is only on the species page, never on grid tiles (too noisy). LC is shown too, so Norway can be compared with the world.
- **Plain HTML grids aren't islands.** Hydrating them put the whole list in the page twice.
- **Favorites are plain localStorage.** No store library: one list doesn't need it.
- **Follow `/styleguide`** for sizes, type, colours, corners, hover and links, and add new UI parts to it. Its seven rules are what keep the site looking designed.
- **Look:** like a field guide. Photo first, light theme only, big touch targets for tablets. Alegreya for headings, bird names and Latin names, Alegreya Sans for the rest and for names on grid tiles and in search results (easier to read when small), at light weights: headings stand out by size, not weight.
- **CSS:** CSS Modules / Astro scoped styles + custom properties in `src/styles/variables.css`. Colours are named by look (`--color-green`) and used directly, except composites (`--scrim`, shadows) and IUCN's standard colours (`--redlist-*`). No Tailwind.
- **Link previews:** every page needs its own og:image tag (Facebook wants it). `Base.astro` handles it.
- **No database, no login.** Fits the free Vercel plan.

## Not done yet

Other languages, dark mode, location/date per photo, and Wikipedia facts.
