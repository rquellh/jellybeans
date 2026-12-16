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
npm run test:e2e      # real Chrome, desktop and phone, on its own server at port 8025: about 2 minutes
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

Reports and traces of the browser tests go to `tests/out/`.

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
