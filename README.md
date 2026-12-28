# Fuglebilder

Fuglebilder is a Norwegian website for exploring the world's birds in photos. Search more than 11,000 species or browse them by family, then pick a bird to see page after page of photos of just that species.

## Try it at [fuglebilder.net](https://fuglebilder.net)

![Fuglebilder on an iPad, showing birds seen in Norway, and on an iPhone, showing random birds from around the world](docs/mockup.webp)

## Features

- **Find any bird in the world** by typing its Norwegian or Latin name.
- **See the best photos first.** Photos are taken by people on [iNaturalist](https://www.inaturalist.org) and sorted by their votes. 
- **Filter** photos by adult birds, young birds, males or females.
- **See old bird plates.** Tap "Plansjer" on a bird's page to see how it was drawn in books from the 1700s to the early 1900s.
- **See where it lives.** Tap "Kart" on a bird's page for a world map. About half of the birds have one.
- **Hear the bird.** Tap "Lytt" on a bird's page to play its song or call, recorded by people on [xeno-canto](https://xeno-canto.org).
- **Swipe through photos full screen,** and pinch to zoom.
- **Save favorites** under "Mine fugler". They stay in your browser, with no account needed.
- **Browse** every bird seen in Norway, A–Å, or a random set of birds from around the world.
- **Group birds by family,** such as owls, woodpeckers or ducks.

## Running it on your computer

You need [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).

```bash
pnpm install
```

```bash
pnpm dev
```

Then open http://localhost:4321.

For bird sounds, get a free API key from your [xeno-canto account](https://xeno-canto.org/account) and put it in a file named `.env` in the project folder:

```
XENO_CANTO_KEY=your-key
```

On Vercel, add the same line under the project's Environment Variables.

## Updating the bird list

The list of birds and their Norwegian names is stored in the `data` folder, so the site works even if iNaturalist is down. Refresh it now and then to pick up new names and sightings. It takes about four minutes:

```bash
pnpm build:index
```

When Norsk navnekomité for fugl publishes a new list of Norwegian names, put its address at the top of `scripts/build-names.mjs` and run this before the command above:

```bash
pnpm build:names
```

To refresh the old bird plates, run this. It continues where it left off if you stop it, and takes about an hour the first time:

```bash
pnpm build:plates
```

To add maps for more birds, run this. It takes a while the first time:

```bash
pnpm build:maps
```

## Credits

### iNaturalist

The photos come from [iNaturalist](https://www.inaturalist.org), where people all over the world have shared more than 40 million bird photos. Every photo belongs to the user who took it and is shared under the Creative Commons license shown with the photo. The full-screen view names the photographer and links to the original sighting.

### Wikimedia Commons

The old bird plates come from [Wikimedia Commons](https://commons.wikimedia.org). Most are in the public domain, and the rest have an open license. The full-screen view names the artist, the book and its years, and links to the plate on Commons.

The maps come from Commons too, drawn by its users. The line under each map names who drew it and links to it there.

### Norsk navnekomité for fugl

The Norwegian bird names follow [Norske navn på verdens fugler](https://www.birdlife.no/fuglekunnskap/navn/), the official list from BirdLife Norge's name committee. Where it has no name, the site uses the one on iNaturalist, and older names still work in search.

### xeno-canto

The bird sounds come from [xeno-canto](https://xeno-canto.org), a shared collection of bird recordings. Every sound belongs to the user who recorded it and is shared under the Creative Commons license shown below the player, next to the recordist's name, which links to the recording.
