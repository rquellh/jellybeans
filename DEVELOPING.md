# Developing How many jellybeans

This is how to run, test, check, build and tune the game. The [README](README.md) says how to play it.

## Run it

You need Node 24 or newer and npm. Run this once:

```sh
npm install
```

Then:

```sh
npm start
```

and open http://localhost:8002.

## Test and check it

The browser tests need Google Chrome (they use the installed one; there is nothing to download).

```sh
npm test              # unit and integration tests: about 10 seconds
npm run test:watch    # the same, again on every change
npm run test:e2e      # real Chrome, desktop, phone and offline, on its own servers at ports 8025 and 8026: about 2 minutes
npm run test:all      # all of them
npm run typecheck     # tsc, strict
npm run lint          # oxlint, with Cloudflare's anti-slop rules
npm run format        # oxfmt; format:check only checks
npm run build         # type-check and build into dist/
```

`dist/` works from any folder (Vite's `base` is `./`). To look at the build, run `npx vite preview` and open
http://localhost:8002.

The tests are in `tests/`:

- `unit`: the rules, jar sizes, saving, and the real physics with seeded chance, in Node
- `integration`: the real page in jsdom, with only the sound, the drawing and the screen's clock replaced
- `e2e`: Playwright, holding with a real mouse or finger and reading `window.jellybeansReport()`
- `support`: what the unit and integration tests share

The `offline` browser tests use a real build, in `tests/out/site`, because only a build can be installed.

Reports and traces of the browser tests go to `tests/out/`.

## Installing and playing offline

A build includes `sw.js`, the service worker made from `src/worker.ts`. On the first visit it saves every file of the
game, and from then on the game starts from those saved files. `vite.config.ts` puts the list of files into it, with a
version made from their contents.

After a new version is published, the next visit still shows the old one while the new one is saved, and the visit after
that shows the new one. `npm start` never uses it, so your changes show at once. `npx vite preview` does, on the same
address: if `npm start` then shows an old build, unregister the worker in Chrome's DevTools, under Application.

`public/icon.svg` is the icon. The PNG icons are pictures of it, so make them again after changing it.

## Change how it feels

The settings are in `src/tuning.ts`. These are the ones to try first:

| Setting  | What it does                                                    |
| -------- | --------------------------------------------------------------- |
| `TIME`   | Seconds allowed for each jar                                    |
| `RANGES` | Lowest and highest target for each jar                          |
| `FLOW`   | Beans a second at full pour, varied by up to 20% each round     |
| `RAMP`   | Seconds of holding before the pour reaches full speed           |
| `TAP`    | A press shorter than this only drops its first 1 to 3 beans     |
| `FILL`   | How close to the rim beans must rest for the jar to become full |
| `RADII`  | The size of the beans in each round                             |
| `SHAPES` | The outlines of the three jars                                  |

After changing one, run `npm test`. It checks that every jar still holds its beans and that the highest targets can be
reached with 2 seconds to spare, even at the slowest flow.

### Keep the daily the same for everyone

The number of the day decides the daily's jars, in `src/daily.ts`, where `FIRST_DAY` is the date of Daily #1. A change to
`RANGES`, `SHAPES`, `FLOW` or the order in which the random numbers are used also changes the daily, and players who still
have the old version would get other jars on the same day. A test in `tests/unit/daily.test.ts` pins the shapes and targets of some days.
If it fails, let the change begin on a day to come.
