# Architecture

Spotter is two web pages and a relay. The big screen runs the whole game. The phone sends taps and draws what it is told. The relay passes messages between them and knows nothing about the game.

- [The parts](#the-parts)
- [What happens to a tap](#what-happens-to-a-tap)
- [A room, a round, a lost phone](#a-room-a-round-a-lost-phone)
- [Where it runs](#where-it-runs)
- [The modules](#the-modules)
- [Why it is built this way](#why-it-is-built-this-way)
- [Limits](#limits)

The messages themselves are in [PROTOCOL.md](PROTOCOL.md).

## The parts

<img src="diagrams/system-architecture.svg" width="100%" alt="System architecture: the big screen holds input, simulation, drawing, bots and leaderboard. The relay forwards snapshots to the phone and taps back. The relay runs on Node or as a Cloudflare Durable Object.">

| Part | Code | What it does |
|---|---|---|
| Simulation | `src/sim/` | The rules, in steps of 1/60 s. No page or network code, and no clock or random source of its own: everything comes from the seed and the inputs. |
| Big screen | `src/client/runner/` | Reads keys and gamepad, steps the simulation, draws the light circle, plays sound, sends snapshots. |
| Phone | `src/client/spotter/` | Joins a room, draws the full map from snapshots, sends taps. |
| Relay | `server/`, `worker/` | Pairs one big screen with one phone per room code, checks every message and forwards it. |
| Bots | `src/sim/spotterBot.ts`, `src/sim/runnerBot.ts` | Play solo rounds, the idle demo and the headless test rounds. Plain rules, no language model. |

## What happens to a tap

<img src="diagrams/data-flow.svg" width="100%" alt="Data flow: a tap goes through the relay to the big screen and becomes a ping; the simulation steps, the big screen draws, and every third step a snapshot goes back to the phone.">

Moving the Runner never waits for the network, because the keyboard and the simulation are on the same page. Only the Spotter's side has a delay, and people talking covers part of it.

## A room, a round, a lost phone

<img src="diagrams/sequence-diagram.svg" width="100%" alt="Sequence: the big screen joins as host, the phone joins as spotter, the round starts, snapshots and taps flow, the phone drops, the round goes on, and the phone rejoins with the same seed.">

A phone in a visitor's hand will lock, reload or lose Wi-Fi. Both sides expect it:

- **The phone** joins again if a round is on and nothing has arrived for 3 seconds. It waits longer after each failed try, up to about 15 seconds.
- **The big screen** plays on and shows a banner. If its own connection drops, it asks for the same room code again for 20 seconds, so the phone's link stays valid.
- **The relay** frees the place of a phone that went silent. On Node, a socket that misses a check is closed, within 10 seconds. On Cloudflare, sockets silent for 15 seconds are closed during play, and a new phone can take the place of one silent for 10.

A phone that joins mid-round gets the seed and builds the same arena, so nothing else has to be sent again.

### Phases

`src/client/flow.ts` is a pure state machine: lobby, countdown (3 s), playing, results. Results has three stages: replay (10 s), initials (only if the score made the board, 20 s at most) and score (8 s). Every stage moves on by itself, so an abandoned screen always gets back to the lobby. `src/client/attract.ts` starts the demo after 20 quiet seconds there.

<img src="diagrams/user-flow.svg" width="100%" alt="User flow: lobby, scan, Space, 90 seconds of play, replay, initials, board, back to the lobby; an idle lobby plays a demo round.">

## Where it runs

<img src="diagrams/deployment.svg" width="100%" alt="Deployment: on one laptop, one Node process serves the pages on port 5173 and the relay on port 8787. On Cloudflare, a Worker serves the pages and sends each room to its Durable Object.">

| | On one laptop | On Cloudflare |
|---|---|---|
| Start | `npm run dev` | `npm run hosted` (local) or your own deploy |
| Pages | Vite on port 5173 | Static files served by the Worker |
| Relay address | `ws://<laptop>:8787` | `/ws` on the same host |
| A room is | An entry in the relay's memory | A Durable Object named after the code |
| Silent phones | Checked every 5 s | Checked every 5 s while a round is on, and when a second phone wants the place |
| Phones need | The same network | Any network, once deployed. `npm run hosted` is for this computer only |

Both hosts run the same `server/relayCore.ts`. The hosts differ only in how they hold sockets. A quiet hosted lobby sets no timer, so Cloudflare can put its Durable Object to sleep. Whether it really does has not been measured.

## The modules

<img src="diagrams/component-architecture.svg" width="100%" alt="Component architecture: client modules use the simulation and the protocol; the relay uses only the protocol; the simulation imports nothing from the client or relay.">

### Bots

- **The bot Spotter** decides every 0.45 seconds. A sentry near the Runner gets a danger ping. Otherwise it looks for a path to the nearest core on a 20-unit grid, avoiding every cell a sentry can see, and pings the farthest visible point on it within 200 units.
- **The bot Runner** gets only what the Runner's screen shows: cores and sentries inside the light, and pings. It goes to a core it can see, or the newest go ping, and keeps away from danger.

`tests/sim/listening.test.ts` uses both to guard the idea of the game. Over seeds 1 to 12, the bot Runner averaged 8.83 cores with the bot Spotter and 1.50 without. The test fails if the first mean falls below twice the second, or less than 4 cores above it.

### Replay

The big screen logs the seed, every input and every tap. The replay runs the simulation again from that log, fast enough to fit in 10 seconds. No positions are recorded, and a test checks that a replayed round ends in the same state.

## Why it is built this way

| Decision | Why | What it costs |
|---|---|---|
| Two web pages, no app | A visitor joins with one scan | The phone's browser decides what is possible, such as keeping the screen on |
| The big screen is in charge | The Runner's moves are instant, and the relay stays simple | A changed page could claim any score. The board is local, so only that screen sees it |
| A deterministic simulation | Replays, bot rounds and tests of whole rounds come almost free | No `Math.random()` or clock inside `src/sim/` |
| Snapshots of the whole state | A lost message fixes itself with the next one, 50 ms later | More data than sending changes, though each is small: positions as whole numbers, no walls |
| One relay core, two hosts | Play from a link, or on one laptop at a venue | Two small adapters to keep working; the browser tests run on both |
| Canvas 2D, no engine | A few shapes per frame, no download to wait for | Drawing code written by hand |

## Limits

- One phone per room, and one screen. There is no spectator view.
- The leaderboard lives in one browser. Clearing the browser's data clears it.
- On a local network the page is plain HTTP, so the phone may go to sleep: browsers allow the wake lock only on secure pages.
- The relay checks who may send what. It does not check that a snapshot is true.
- Not measured: free-plan limits under real booth traffic, and ping delay on a real phone over Wi-Fi. What was measured is in [PLAYTEST.md](PLAYTEST.md).
