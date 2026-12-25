# Development

## Set up

You need Git and Node.js. Node 24 is what the project is developed on; the tools need at least 22.19.

```bash
git clone https://github.com/duongnq2798/spotter.git
cd spotter
npm ci
npx playwright install chromium    # once, for the browser tests
npm run dev                        # http://localhost:5173
```

In PyCharm, or any JetBrains IDE with Node.js support, the shared run configurations `Spotter: dev`, `Spotter: test`, `Spotter: e2e` and `Spotter: build` do the same.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Pages on port 5173 and the relay on port 8787, in one process |
| `npm test` | 206 unit tests (Vitest) |
| `npm run build` | Type-checks everything, then builds the pages into `dist/` |
| `npm run e2e` | 58 browser tests (Playwright). Starts both setups itself, so ports 5173, 8787 and 8788 must be free |
| `npm run hosted` | The Cloudflare version on this computer, at http://127.0.0.1:8788. No account needed |

## Tests

| Where | What it covers |
|---|---|
| `tests/sim/` | The rules, the bots, the replay, and whole 90-second rounds played by the bots |
| `tests/net/`, `tests/server/`, `tests/worker/` | The protocol, the relay's rules, real sockets on Node, the Durable Object's timing rules |
| `tests/client/` | Round flow, leaderboard, initials, gamepad, sound, speech, theme contrast, reconnecting |
| `e2e/` | Two browsers play short rounds, on the Node relay and on the Cloudflare build |

The browser tests play in real time. On a computer that is already busy, they can run out of time.

## Options for testing by hand

Add these to the big screen's address:

| Option | Effect |
|---|---|
| `?seed=9` | The same arena and cores every round |
| `?roundSeconds=20` | A shorter round |
| `?attractAfter=3` | Start the idle demo after 3 seconds |
| `?debug=1` | `window.__spotter` in the console, with the world, the phase and the log |
| `?resetLeaderboard=1` | Clear the leaderboard, after a question |

`SPOTTER_HOST` sets the address in the phone's link when `npm run dev` picks the wrong network adapter.

## Common changes

- **Colours and event name:** `src/client/theme.ts`. `tests/client/theme.test.ts` fails when a colour is too hard to read. It also checks that the shipped theme names no event, so update that line when you set your own event name.
- **An arena:** add a layout to `src/sim/arenas.ts`. The tests check that every core can be reached, that no wall cuts a sentry's route, and that no sentry sees the Runner at the start. A new layout changes which arena each seed picks, so tests with a fixed seed may need another look.
- **Difficulty:** `src/sim/constants.ts`. `tests/sim/listening.test.ts` fails if the Runner starts doing well without the Spotter.
- **A message:** `src/net/protocol.ts`, then who may send it in `server/relayCore.ts`, then [PROTOCOL.md](PROTOCOL.md).

## Diagrams and pictures

The diagrams are drawn by a script, so they can change with the code:

```bash
cd docs/diagrams && npm ci && cd ../..      # once: the open fonts
pip install fonttools brotli playwright     # once
python docs/diagrams/build_diagrams.py --png
```

The build stops if a label overlaps something or leaves its box. The game pictures are rounds played by the game's bots on the live site, not by people. `node video/scripts/stills.mjs` takes them (run `npm ci` in `video/` once). `docs/submission/devpost/build_images.py` turns them into `docs/images/`, the Devpost thumbnail and the gallery, and `build_guide.py` next to it builds the judge guide PDF.

## Deploy your own copy

You need your own Cloudflare account. It runs on the Workers Free plan.

```bash
npx wrangler login
npm run build:hosted
npx wrangler deploy
```

## Rules of the repository

[AGENTS.md](../AGENTS.md) has them, for people and coding agents alike. The main ones: write the failing test first; keep `src/sim/` free of page and network code; no third-party art, music or logos; never write down a test or a playtest that did not happen.
