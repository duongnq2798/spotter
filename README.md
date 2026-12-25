<p align="center">
  <a href="https://spotter.maatonbase.workers.dev"><img src="docs/diagrams/hero.svg" width="100%" alt="Spotter: one player runs blind, one player sees everything. Left, what the Runner sees on the big screen: a circle of light and two pings. Right, what the Spotter sees on the phone: the whole arena."></a>
</p>

<p align="center">
  <a href="https://spotter.maatonbase.workers.dev"><b>▶ Play it now</b></a> ·
  <a href="https://youtu.be/2cW0z90VSvQ"><b>Watch the demo (2:36)</b></a> ·
  <a href="#run-it-yourself"><b>Run it</b></a> ·
  <a href="docs/HOW_TO_PLAY.md">How to play</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/PROTOCOL.md">Protocol</a> ·
  <a href="AI_SHOWCASE.md">How AI built it</a> ·
  <a href="docs/air/PROMPTS.md">The prompts</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-56b4e9?labelColor=0f1522" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/TypeScript-no%20game%20engine-56b4e9?labelColor=0f1522" alt="TypeScript, no game engine">
  <img src="https://img.shields.io/badge/phone-no%20app%2C%20no%20account-f0e442?labelColor=0f1522" alt="On the phone: no app, no account">
  <img src="https://img.shields.io/badge/runs%20on-a%20laptop%20or%20Cloudflare-e69f00?labelColor=0f1522" alt="Runs on a laptop or Cloudflare">
</p>

**Spotter is a 90-second game for two people at an esports booth.** The Runner stands at the big screen and sees only a small circle of light. The Spotter scans a QR code and sees the whole arena on their phone, but cannot move anything. They can only talk, and tap the map to drop pings.

Made for the Cloud9 × JetBrains *Sky's The Limit* Hackathon 2026, Category 3 (Event Mini Game).

**No second player?** Open [the game](https://spotter.maatonbase.workers.dev) on a computer and press **B**: a bot Spotter calls the way.

## Why this game

At an esports event most people watch. What decides rounds on stage is comms: one player sees something, says it in two words, and a teammate acts on it. Spotter turns that into something two visitors can try, even if they have just met.

<img src="docs/images/two-views.png" width="100%" alt="The same moment on both screens. Left, the big screen: darkness, a small circle of light, two go rings and a danger triangle. Right, the phone: the whole arena with walls, two sentries and three cores.">

<sub>The same moment on both screens. The rounds in these pictures are played by the game's own bots on the live site, shortened to 45 seconds.</sub>

## What is in it

| | |
|---|---|
| **Join with one scan** | The phone opens a web page. No app, no account. |
| **Pings** | Tap a sentry for *danger*, anywhere else for *go*. Three at most, each gone after three seconds, so talking still matters. |
| **Rounds that get harder** | Two sentries become three, then four, and they speed up. Three lives. |
| **A replay for the crowd** | Ten seconds of the whole map, so everyone sees what the Spotter saw. |
| **A leaderboard** | Three letters, arcade style. Kept in this browser, with scores and nothing about a person. |
| **Solo rounds** | A bot Spotter pings and calls out loud, with every call also shown as text. |
| **A screen that runs itself** | Every screen after a round moves on by itself. A lobby left alone for 20 seconds plays a silent demo. |
| **Phones that drop out** | The round goes on, and the phone rejoins with the same map. |
| **Your event's look** | Colours and event name in one file, with contrast checked by tests. |

<table>
<tr>
<td width="50%"><img src="docs/images/replay.png" alt="The replay: the fully lit arena with the Runner's path in blue, four sentries with their cones, and the pings."><br><sub>The replay: the Runner's path, the sentries and the pings.</sub></td>
<td width="50%"><img src="docs/images/solo.png" alt="A solo round: the word Right in large letters above the Runner's circle of light, with go pings around it."><br><sub>Solo: the bot Spotter's call, shown and spoken.</sub></td>
</tr>
</table>

## User flow

<img src="docs/diagrams/user-flow.svg" width="100%" alt="User flow: the lobby waits, the phone scans to join, Space starts, 90 seconds of play, the replay, initials, the board, and back to the lobby. A lobby left alone for 20 seconds plays a demo round.">

The rules, the controls and every way to play are in [HOW_TO_PLAY](docs/HOW_TO_PLAY.md).

## How it works

The big screen runs the whole game. The phone sends taps and draws what it is told. A small relay passes messages between them and knows nothing about the game.

### System architecture

<img src="docs/diagrams/system-architecture.svg" width="100%" alt="System architecture: the big screen holds input, simulation, drawing, bots and leaderboard. The relay forwards snapshots to the phone and taps back. It runs on Node or as a Cloudflare Durable Object.">

### Data flow

One tap on its way to the big screen, and the picture on its way back.

<img src="docs/diagrams/data-flow.svg" width="100%" alt="Data flow: a tap is checked by the relay and becomes a ping; the simulation steps, the big screen draws, and every third step a snapshot goes to the phone.">

### Sequence

<img src="docs/diagrams/sequence-diagram.svg" width="100%" alt="Sequence: the big screen joins, the phone joins, the round starts, snapshots and taps flow, the phone drops, the round goes on, and the phone rejoins with the same seed.">

### Components

<img src="docs/diagrams/component-architecture.svg" width="100%" alt="Component architecture: the pages use the simulation and the protocol, the relay uses only the protocol, and the simulation depends on neither page nor relay.">

### Deployment

<img src="docs/diagrams/deployment.svg" width="100%" alt="Deployment: on one laptop, one Node process serves the pages and the relay. On Cloudflare, one Worker serves the pages and each room is a Durable Object.">

The reasons behind these choices are in [ARCHITECTURE](docs/ARCHITECTURE.md), and every message is in [PROTOCOL](docs/PROTOCOL.md).

## Run it yourself

**You need** Git and Node.js 22.19 or newer (24 was used here). No API keys, no account, no database.

```bash
git clone https://github.com/duongnq2798/spotter.git
cd spotter
npm ci
npm run dev
```

1. Open <http://localhost:5173> on the computer. This is the big screen.
2. Scan the QR code with a phone on the **same Wi-Fi**. If the phone cannot open the page, see [below](#phones-on-your-own-network).
3. When the big screen says "Spotter connected", press **Space**. Move with **WASD** or the **arrow keys**.

No phone at hand? Press **B** to play with the bot, or click **Open the Spotter view in a new window** to play with two people on one computer.

### Phones on your own network

- **The link shows the wrong address.** Stop, and start again with the right one. In PowerShell:

  ```powershell
  $env:SPOTTER_HOST='192.168.x.y'; npm run dev
  ```

- **Windows blocks the phone.** This happens when the Wi-Fi is marked "Public", as in cafés and at events. In PowerShell **run as administrator**:

  ```powershell
  New-NetFirewallRule -DisplayName 'Spotter dev' -Direction Inbound -Protocol TCP -LocalPort 5173,8787 -RemoteAddress LocalSubnet -Action Allow
  ```

  Remove the rule afterwards:

  ```powershell
  Remove-NetFirewallRule -DisplayName 'Spotter dev'
  ```

- **The Wi-Fi keeps devices apart.** Turn on the computer's mobile hotspot, join it from the phone, and start with the hotspot's address, usually `192.168.137.1` on Windows.

The [hosted game](https://spotter.maatonbase.workers.dev) needs none of this: the phone can be on any network.

### The hosted version

The same game runs as one Cloudflare Worker. Try it on your computer, without an account, at <http://127.0.0.1:8788>:

```bash
npm run hosted
```

Phones cannot join this local copy. Press B, or open the Spotter view in a new window.

Putting your own copy online takes a Cloudflare account and three commands: [DEVELOPMENT](docs/DEVELOPMENT.md#deploy-your-own-copy).

## Settings

Everything has a default.

| Setting | Where | What it does |
|---|---|---|
| `SPOTTER_HOST` | Environment, `npm run dev` | The address in the phone's link |
| `VITE_RELAY_URL` | Build, set in `.env.hosted` | Where the pages find the relay. Hosted: `/ws` on the same host |
| `src/client/theme.ts` | Source | Colours, and an event name for the lobby |
| `?resetLeaderboard=1` | Big screen address | Clears the leaderboard, after a question |
| `?seed=9` | Big screen address | The same arena and cores every round |
| `?roundSeconds=20` | Big screen address | A shorter round |

More options for testing are in [DEVELOPMENT](docs/DEVELOPMENT.md#options-for-testing-by-hand).

## Built with

| | Used for | Why this one |
|---|---|---|
| TypeScript | Everything | The same rules and message types run on the big screen, the phone and the relay |
| Canvas 2D | Drawing | A few shapes per frame need no game engine |
| Web Audio, Web Speech | Sounds, the bot's voice | Sounds are made from simple tones, so there are no recordings to load or license |
| Vite | The two pages | Fast start, small static build |
| Node.js, `ws` | The relay on a laptop | One command starts pages and relay together |
| Cloudflare Workers, Durable Objects | The hosted relay | One object per room holds both sockets |
| `uqr` | The QR code | Drawn in the page, with no outside service. The game's only runtime dependency |
| Vitest, Playwright | Tests | Whole rounds without a screen, and two real browsers playing each other |

**JetBrains tools.** Claude Agent in JetBrains Air, inside PyCharm, built a large part of the game in 13 commits from 6 prompts: the geometry, the arenas, the simulation, both pages, the QR code, the callouts, the replay, the sound and the gamepad. PyCharm holds the project and four shared run configurations. What each tool did, and the mistakes that were caught, are in [AI_SHOWCASE](AI_SHOWCASE.md).

## Project structure

```
src/sim/        the rules: world, sentries, pings, bots, replay (no page or network code)
src/net/        messages, checks, snapshots, room codes
src/client/     runner/ (big screen), spotter/ (phone), flow, leaderboard, sound, theme
server/         the relay's rules, and the Node host
worker/         the Cloudflare host: Worker and Durable Object
tests/  e2e/    unit tests, browser tests
docs/           guides, diagrams, playtests, the Air prompts, design and plans
video/          the source of the demo video
.run/           run configurations for PyCharm
```

## Tests

```bash
npm test          # 206 unit tests
npm run build     # type-check and production build
npm run e2e       # 58 browser tests, on the Node relay and the Cloudflare build
```

The browser tests need `npx playwright install chromium` once.

One test guards the idea of the game. A bot Runner plays twelve whole rounds with a bot Spotter and twelve without. With the Spotter it averaged 8.83 cores, alone 1.50. If listening ever stops paying off, the test fails.

## Limits

- **It has not been played at a real event.** Only the owner is recorded as having played it. What happened is in [PLAYTEST](docs/PLAYTEST.md).
- **Not checked by a person:** a real gamepad, and how the sounds and the voice sound. Tests cover both with simulated input.
- **Not measured:** Cloudflare's free-plan limits under real booth traffic.
- **One phone per room.** There is no spectator view.
- **The leaderboard belongs to one browser** and trusts it. It is not an online ranking.
- **The hosted ping depends on the network.** From one café Wi-Fi the median from tap to ping was about 230 ms, most of it the network's own delay to Cloudflare.
- **On a local network the phone may go to sleep,** because browsers keep the screen on only for secure pages.

## Documentation

| For | Read |
|---|---|
| Players | [How to play](docs/HOW_TO_PLAY.md) |
| Event staff | [Running it at a booth](docs/BOOTH.md) |
| Developers | [Architecture](docs/ARCHITECTURE.md) · [Protocol](docs/PROTOCOL.md) · [Development](docs/DEVELOPMENT.md) · [Rules for contributors and agents](AGENTS.md) |
| Judges | [How AI built it](AI_SHOWCASE.md) · [Every Air prompt, word for word](docs/air/PROMPTS.md) · [Playtests](docs/PLAYTEST.md) · [Design and plans](docs/superpowers/) · [How the video was made](video/README.md) |

## Licence and credits

[MIT](LICENSE). The game's art is drawn in code and its sounds are made in code: no image files, recordings or music. The demo video's voice and music were made with ElevenLabs. The diagrams use the open fonts Barlow Condensed, Inter and JetBrains Mono.

Spotter is an independent hackathon project. It is not endorsed by Riot Games, Cloud9 or JetBrains, and uses none of their artwork or characters and no esports match data.
