# Devpost submission text

Paste each section into the matching Devpost field. Numbers come from the repository on 2026-12-15: `npm test` (206),
`npm run e2e` (52), `docs/air/PROMPTS.md` and `git log` (Air prompts and commits), and `docs/PLAYTEST.md` (playtests).

**Project name:** Spotter

**Tagline:** A two-player comms game for an esports booth: the Runner on the big screen sees only a circle of light,
the Spotter on a phone sees the whole arena and can only call and ping.

**Category:** Category 3: Event Mini Game

**Play it:** https://spotter.maatonbase.workers.dev (a big screen with a keyboard, and any phone)

**Repository:** https://github.com/duongnq2798/spotter

**Video:** https://youtu.be/2cW0z90VSvQ

**Submitted:** 2026-12-15, on the owner's word in chat: https://devpost.com/software/spotter-9ae5xi (Category 3 (Event Mini
Game), bonus prize: yes, with `AI_SHOWCASE.md`). The submission can be edited until the deadline.

---

## Inspiration

At an esports event most of the hall is watching, not playing. What wins rounds on stage is comms: one player sees
something, says it in two words, and a teammate acts on it. I wanted a booth game about exactly that, for two
people who may have just met, that takes ten seconds to join and ninety seconds to play.

## What it does

- **Two players, two screens.** The Runner stands at the big screen and moves with the keyboard or a gamepad, but
  sees only a circle of light. The Spotter scans the QR code and plays on their phone: no app, no account. The phone
  shows the whole arena: every sentry, its vision cone, every core.
- **The Spotter cannot move anything.** They talk, and they tap: a tap on a sentry puts a danger ping on the big
  screen, a tap anywhere else a go ping. At most three pings, each fading after three seconds.
- **A 90-second round.** Grab as many cores as you can. Get seen and you freeze for 1.5 seconds and lose one of three
  lives. Sentries speed up as the clock runs down, and two more patrols join in.
- **Made for the crowd.** After the round the big screen replays it from above, so everyone sees what the Spotter
  saw. A score that makes the board gets arcade initials (three letters, nothing else stored). While nobody plays,
  the screen runs a silent demo round.
- **No partner?** Press B and a bot Spotter takes the phone's job, calling directions out loud with a caption for
  every call.
- **Made for a booth.** Keyboard or gamepad; sound effects synthesised in code; the event's colours and name in one
  theme file, contrast-checked by tests; two players on one computer if there is no phone; and the game survives a
  phone that locks or drops off the Wi-Fi mid-round.

## How I built it

- **TypeScript, Canvas 2D and Vite**, with no game engine. The rules live in `src/sim/`: a deterministic
  simulation at 60 steps a second, with no DOM or network code, so a round can be replayed from its inputs and
  tested headless.
- **A relay, not a game server.** The big screen runs the simulation; the phone sends taps and gets about 20
  snapshots a second. On the hosted version one Cloudflare Durable Object per room relays the two; locally a small
  Node relay does the same.
- **Bots from the same rules.** A bot Spotter that finds a path on a navigation grid and pings along it, and a bot
  Runner that only uses what the Runner's screen shows. A test plays whole rounds with both and fails if the Runner
  does as well without listening.
- **Art drawn and sound made in code.** No images, no recordings, no music in the game.
- **Tests first.** 206 unit tests (Vitest) and 52 browser tests (Playwright) against the local relay and the
  Cloudflare build.

## JetBrains tools and what each did

- **JetBrains Air, running the Claude Agent inside PyCharm,** built a large part of the game from six prompts in
  13 commits, each marked "Made with Claude Agent in JetBrains Air (PyCharm).": the geometry, the arenas, the world
  simulation and pings, the Runner and Spotter pages, the relay client and QR code, the phone polish, the spoken
  callouts, the end-of-round replay, the sound effects and the gamepad. Every prompt asked for the failing test
  first, and every commit was reviewed outside the IDE, with the test suites run again. All six prompts are in
  `docs/air/PROMPTS.md`, word for word, each with its review.
- **PyCharm** holds the project (`.idea/`) and four shared run configurations in `.run/` (`Spotter: dev`, `test`,
  `e2e`, `build`), the same commands as the README.
- **Claude Code** wrote the design and the plans, built the rest (the relay and Durable Object, the round flow, both
  bots, solo, attract and one-computer modes, the leaderboard, the theme) and reviewed every Air commit. How the AI
  work was split and checked is in `AI_SHOWCASE.md`.

## Challenges I ran into

- **Phones leave.** A phone locks, loses Wi-Fi or reloads mid-round. The relay drops a silent phone within 10
  seconds, the phone page reconnects by itself, and the big screen keeps its room code through a blip so the phone
  can find it again.
- **The first phone test failed for a boring reason:** the laptop's firewall treated the café Wi-Fi as public. The
  README now says how to allow it, and how to remove the rule.
- **One computer, two players.** When the Spotter's window takes the keyboard, the Runner's keys stopped. The fix
  passes the keys back over a same-origin channel; the test for it caught two mistakes in the first version.
- **A full leaderboard pushed the QR code off the screen,** and mashing Space past the replay saved "AAA". Both were
  found by a review, reproduced in a failing test, and fixed.

## Accomplishments that I'm proud of

- Joining takes one scan and no install, over café Wi-Fi or mobile data. On my phone over mobile data: smooth, and
  the pings arrive fast.
- The bot test proves the core idea in code: with the Spotter, the bot Runner averaged 8.83 cores over twelve
  rounds; without, 1.50.
- Nothing in the game is anyone else's: art, sound and arenas are all made in code.

## What I learned

- Hiding information is the whole game design: the crowd watching the big screen sees as little as the Runner, so
  the replay is the moment everyone finally sees what the Spotter saw. Whether crowds enjoy that is still untested.
- A deterministic simulation makes a lot cheap: replays, headless bot rounds, and tests that play a whole round.
- Splitting the work between an agent in the IDE and a reviewer outside it works when each prompt is small, asks for
  the failing test first, and every commit is checked before the next prompt.

## What's next for Spotter

- Play it at a real event with strangers, and tune the difficulty from what they do. So far only I have played it.
- More arenas, and a "pro" mode with fewer pings.
- A spectator view on a second screen that shows both sides.

## Built with

TypeScript, Vite, Canvas 2D, Web Audio, Web Speech, Node.js, WebSocket, Cloudflare Workers, Durable Objects,
Vitest, Playwright, JetBrains PyCharm, JetBrains Air, Claude Agent, Claude Code.

## Try it

Open https://spotter.maatonbase.workers.dev on a big screen, scan the QR code with a phone, and press Space. No
phone? Press B to play with the bot Spotter. To run it yourself: clone the repository, `npm install`,
`npm run dev`, and follow the README.

Spotter is an original game. No Riot, Cloud9 or other third-party art, music, characters or logos are used, and no
esports match data.
