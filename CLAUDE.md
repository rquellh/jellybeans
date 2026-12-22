# How many jellybeans

A browser game in strict TypeScript and Vite, with no runtime dependencies. Pour a target number of jellybeans by eye
against a clock, then watch them be counted: three jars, 300 points. `DEVELOPING.md` covers running, checking and
tuning, and `README.md` is for players.

## Files

- `index.html`: the page's markup and styles
- `src/main.ts`: the entry point. `src/app.ts`: `startApp` connects the controls and runs the frame loop (tests pass a
  fake sound and seeded chance)
- `src/tuning.ts`: every setting, the bean colors and the jar shapes
- `src/rules.ts`: targets, scores, wording and the pace of the count. `src/jar.ts`: a jar's outline and size
- `src/physics.ts`: the beans, as circles in typed arrays. `src/round.ts`: one jar's pour, clock and filling up.
  `src/reveal.ts`: the count and the outlines of missing beans. None of these touch the page
- `src/game.ts`: ties a game of three rounds together. `src/page.ts`: the words and buttons. `src/draw.ts` and
  `src/sprites.ts`: the canvas. `src/sound.ts`: Web Audio. `src/storage.ts`: the best total and
  the last daily.
  `src/card.ts`: the picture of a finished game.
  `src/share.ts`: its text, and the share sheet or copying
- `src/daily.ts`: which daily it is, its jars, and the days in a row. `src/statistics.ts`: the running counts of the daily and of practice
- `src/worker.ts`: the service worker, which saves the game to play offline. `src/offline.ts` starts it, in a build only.
  `vite.config.ts` fills in its list of files and its version
- `public/manifest.webmanifest`, `public/icon*`: the name, colors and icon of the installed game. The PNGs are made from
  `icon.svg`
- `src/fonts`: the font, kept here so that it works offline
- `public/share.jpg`: the picture a link to the game shows on social media, 1200x630
- `src/report.ts`: `window.jellybeansReport()`, read-only, for the browser tests
- `src/math.ts`, `src/must.ts`: small helpers

## The game

- The player judges by eye alone: no reference dish or picture to compare with, and no live count while pouring.
- There is always a timer. It starts with the first bean, not when the jar appears. Every target can be reached with 2
  seconds to spare at the slowest flow.
- The game opens on the daily: the same three jars for everyone, one try at each, new at the player's own midnight. The day's
  number decides everything about its jars, so never change what an existing number deals (a test pins some).
- A daily's jar is saved when its count starts. Its total stays until midnight, and the switch brings it back. Practice
  is any number of random games, and has its own statistics. It is open before the daily too.
- The daily shares text only: a picture of its jars would show others how full to pour. Practice shares the picture too.
- Few words and few buttons: the switch between the daily and practice, statistics and sound at the top, and Share and
  Practice or Play again on the total. While beans pour or are counted, the switch
  stays in view but does nothing, and statistics are hidden. "Hold to pour" is the only instruction while pouring.
- The count starts by itself, when the time is up or the jar is full and the beans are at rest. The target stays visible.
- A press anywhere, or Space, pours and goes on from a result. The press that deals the next jar never pours into it, and
  presses in the first half second of a result are ignored. The total appears by itself, and a press on it, after the same half second, starts a game of practice.
- Never use yellow, amber, gold, orange or peach, in the beans or anywhere else.
- Reduced motion gets a short, even count with no shaking or bouncing.
- The game works offline once visited, so it loads nothing from other sites. Nothing in the game asks to install it.
- The best total in practice stays under the localStorage key `how-many-jellybeans-best`. The daily is under `jellybeans-daily`, and
  practice under `jellybeans-practice`. Store counts, never a list of games, so that it stays small.

## Rules

- Everything is TypeScript: no JavaScript files. `npm run lint`, `npm run format:check`, `npm run typecheck` and
  `npm run build` must be clean, without suppressions or weaker rules. Where a list lookup cannot miss, use
  `must(list[i])`, not `list[i]!`.
- The physics was tuned over many pours. Keep the order of its sums and its constants, and allocate nothing per frame.
- Chance comes from the `random` function handed to `startApp`, never from `Math.random` inside a module. Keep the order
  of the calls, so that a seed still plays the same game.

## Tests

Unit tests for what needs no page, integration tests for what a player sees, and few browser tests. Browser tests wait on
the report or the page, never for a fixed time: GitHub's machines are slow and have no GPU.

## Hosting

GitHub Pages at https://jellybeans.ryanquellhorst.com/, published by `.github/workflows/publish.yml` on every push to `main`. Pull requests run lint, format, Vitest,
Playwright and Semgrep. Pin every action in a workflow to a full commit, with its version in a comment: Semgrep fails on tags.
