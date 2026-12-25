# Devpost entry

What is on Spotter's Devpost entry, field by field: <https://devpost.com/software/spotter-9ae5xi>. Change the text here and on Devpost together. Devpost does not draw Markdown tables, so the story uses lists.

Submitted on 2026-12-15 on the owner's word. It can be edited until the deadline.

| Field | Value |
|---|---|
| Name | Spotter |
| Tagline | A two-player comms game for an esports booth: the Runner on the big screen sees only a circle of light, the Spotter on a phone sees the whole arena and can only call and ping. |
| Category | Category 3 (Event Mini Game) |
| Links | <https://spotter.maatonbase.workers.dev>, <https://github.com/duongnq2798/spotter> |
| Video | <https://youtu.be/2cW0z90VSvQ> |
| Thumbnail | [cover.png](submission/devpost/cover.png) |
| Built with | TypeScript, Vite, Canvas 2D, Web Audio, Web Speech, Node.js, WebSocket, Cloudflare Workers, Durable Objects, Vitest, Playwright, JetBrains PyCharm, JetBrains Air, Claude Agent, Claude Code |
| File upload | [Spotter-judge-guide.pdf](submission/devpost/Spotter-judge-guide.pdf) |
| Bonus prize | Yes, with [AI_SHOWCASE.md](../AI_SHOWCASE.md) |

## Gallery

| Picture | Caption |
|---|---|
| [1](submission/devpost/gallery/1-two-views.png) | The same moment on both screens. The Runner sees a circle of light, the Spotter sees the arena. Played by the game's bots on the live site. |
| [2](submission/devpost/gallery/2-replay.png) | After each round the big screen replays it fully lit, so everyone sees what the Spotter saw. |
| [3](submission/devpost/gallery/3-solo.png) | No partner? Press B. A bot Spotter drops pings and calls the way, spoken and on screen. |
| [4](submission/devpost/gallery/4-score.png) | A good score gets three letters. The board keeps initials and scores in this browser only. |
| [5](submission/devpost/gallery/5-round.png) | How a 90-second round gets harder. |
| [6](submission/devpost/gallery/6-user-flow.png) | From the lobby to the leaderboard and back, with nothing to reset between pairs. |
| [7](submission/devpost/gallery/7-architecture.png) | The big screen runs the game. The relay only passes messages. |
| [8](submission/devpost/gallery/8-data-flow.png) | One tap on its way to the big screen, and the picture on its way back. |

The four pictures from the first version of the entry (split view, solo, danger ping, initials) are still there, after these eight.

## Story

<!-- story -->
## Start here

- ▶️ **Play it now:** [spotter.maatonbase.workers.dev](https://spotter.maatonbase.workers.dev) on a computer, then scan the QR code with a phone. **Alone? Press B.**
- 🎬 **Demo video (2:36):** [youtu.be/2cW0z90VSvQ](https://youtu.be/2cW0z90VSvQ)
- 💻 **Source code (MIT):** [github.com/duongnq2798/spotter](https://github.com/duongnq2798/spotter)
- 🛠️ **Run it on your machine:** [a few commands, no account](https://github.com/duongnq2798/spotter#run-it-yourself)
- 📘 **Docs:** [how to play](https://github.com/duongnq2798/spotter/blob/main/docs/HOW_TO_PLAY.md) · [architecture](https://github.com/duongnq2798/spotter/blob/main/docs/ARCHITECTURE.md) · [relay protocol](https://github.com/duongnq2798/spotter/blob/main/docs/PROTOCOL.md) · [running it at a booth](https://github.com/duongnq2798/spotter/blob/main/docs/BOOTH.md)
- 🤖 **AI workflow story (bonus):** [AI_SHOWCASE.md](https://github.com/duongnq2798/spotter/blob/main/AI_SHOWCASE.md) · [every Air prompt, word for word](https://github.com/duongnq2798/spotter/blob/main/docs/air/PROMPTS.md)

![Spotter: one runs blind, one sees everything, talk](https://raw.githubusercontent.com/duongnq2798/spotter/main/docs/diagrams/png/hero.png)

**In one paragraph.** Spotter is a 90-second game for two people at an esports booth. The Runner stands at the big screen and sees only a small circle of light. The Spotter scans a QR code and sees the whole arena on their phone, but cannot move anything. They can only talk, and tap the map to drop pings. Together they collect as many cores as they can before the sentries or the clock stop them.

## Inspiration

At an esports event most people watch. What decides rounds on stage is comms: one player sees something, says it in two words, and a teammate acts on it. I wanted a booth game about exactly that, for two people who may have just met: one scan to join, ninety seconds to play.

## What it does

![The same moment on both screens: the Runner's circle of light and the Spotter's full map](https://raw.githubusercontent.com/duongnq2798/spotter/main/docs/images/two-views.png)

*The same moment on both screens. The rounds in these pictures are played by the game's own bots on the live site, shortened to 45 seconds.*

- **Two players, two screens.** The Runner moves with the keyboard or a gamepad. The Spotter's phone shows every wall, sentry, vision cone and core. It is a web page: no app, no account.
- **Pings, but not many.** A tap on a sentry puts a danger ping on the big screen, a tap anywhere else a go ping. Three at most, each gone after three seconds, so talking still matters.
- **A round that gets harder.** Two sentries become three, then four, and they speed up. Get seen and you lose one of three lives and freeze for 1.5 seconds.
- **A moment for the crowd.** The people watching see as little as the Runner. After the round the big screen replays it fully lit, and everyone sees what the Spotter saw.
- **A leaderboard without personal data.** Three letters and a score, kept in that browser only.
- **No partner?** Press B. A bot Spotter drops the pings and calls "Left", "Wait!", "Go" out loud, with every call also on screen.

![How a round gets harder over 90 seconds](https://raw.githubusercontent.com/duongnq2798/spotter/main/docs/diagrams/png/round-timeline.png)

## Made for a booth

- **It runs itself.** Replay, initials, board, lobby: every screen after a round moves on by itself. A lobby left alone for 20 seconds plays a silent demo.
- **It survives visitors' phones.** When a phone locks or drops off the Wi-Fi, the round goes on. When it comes back, it gets the same map again.
- **It works with or without the internet.** Use the hosted link, or run everything on one laptop with one command. Two people can also share one computer.
- **It takes the event's look.** Colours and event name sit in one file, and tests check the contrast.

![User flow: from the lobby through a round to the leaderboard, and back](https://raw.githubusercontent.com/duongnq2798/spotter/main/docs/diagrams/png/user-flow.png)

## How I built it

TypeScript and Canvas 2D, with no game engine. All art is drawn in code and all sound is made from simple tones in code.

![System architecture: big screen, relay and phone](https://raw.githubusercontent.com/duongnq2798/spotter/main/docs/diagrams/png/system-architecture.png)

- **The big screen runs the game.** The Runner's moves never wait for the network. The phone sends taps and gets about 20 snapshots a second.
- **The relay knows nothing about the game.** It pairs one screen with one phone, checks each message and passes it on. The same relay code runs in Node on a laptop and in a Cloudflare Durable Object, one per room.
- **The rules are deterministic.** The same seed and inputs always give the same round. So the replay is simply the round simulated again, and a phone that rejoins needs only the seed to rebuild the map.
- **The bots play by a person's limits.** The bot Runner uses only what the Runner's screen shows. The bot Spotter drops pings by the same rules as a person. They are plain rules, with no language model.

![Data flow: a tap becomes a ping, and a snapshot goes back](https://raw.githubusercontent.com/duongnq2798/spotter/main/docs/diagrams/png/data-flow.png)

More diagrams (sequence, components, deployment) are in the [architecture guide](https://github.com/duongnq2798/spotter/blob/main/docs/ARCHITECTURE.md).

## Does listening pay off?

The game only works if the Runner is better off with a Spotter. A test plays whole rounds without a screen to check that. Over the same twelve seeds, the bot Runner averaged **8.83 cores with the bot Spotter and 1.50 alone**. If a change ever makes listening useless, the test fails.

This says the rules work. It does not say the game is fun: that needs people.

## JetBrains tools and what each did

**JetBrains Air, running Claude Agent inside PyCharm,** built a large part of the game: 13 commits from 6 prompts.

1. Movement against walls, line of sight, the three arenas
2. The simulation: sentries, cores, lives, timer, pings
3. The big screen page and the phone page
4. The relay address and status, the QR code, phone polish
5. The bot's spoken callouts and the replay
6. Sound effects and the gamepad

The rest of the work:

- **PyCharm** holds the project and four shared run configurations: dev, test, e2e and build.
- **Claude Code** wrote the design and plans, built the rest (relay, round flow, bots, solo and demo modes, leaderboard) and reviewed every Air commit outside the IDE, running the tests again.

Each prompt asked for a failing test first. The mistakes this process caught, including the AI's own, are listed in [AI_SHOWCASE.md](https://github.com/duongnq2798/spotter/blob/main/AI_SHOWCASE.md).

## Challenges I ran into

- **Phones leave.** They lock, reload and lose Wi-Fi in the middle of a round. The relay now frees a silent phone's place, the phone rejoins by itself, and the big screen keeps its room code through a short drop, so the link stays valid.
- **The first phone test failed for a boring reason.** The laptop's firewall treated the café Wi-Fi as public. The README now has the exact rule, and how to remove it.
- **Two players on one computer.** When the Spotter's window took the keyboard, the Runner stopped. That window now passes the Runner's keys back. The test for it caught two mistakes in the first version.
- **Success broke the lobby.** With both leaderboards full, the QR code slid off the top of the screen. A review found it, a test reproduced it, and it is fixed.

## Accomplishments that I'm proud of

- One scan and you are in. On my own phone over mobile data it ran smoothly and the pings came fast.
- 206 unit tests and 52 browser tests. In the browser tests a real big screen page and a real phone page play each other, on both relays.
- Nothing in the game is anyone else's: arenas, art and sound are all made in code.

## What I learned

- **Hiding information is the design.** The crowd knows as little as the Runner, so the replay is when everyone finally understands the round. Whether crowds enjoy that is still untested.
- **A deterministic simulation pays for itself.** It made replays, bot rounds and whole-round tests cheap.
- **Small prompts and an outside review work together.** An agent in the IDE did best with one clear task, a failing test first, and every commit checked before the next prompt.

## Honest limits

- It has not been played at a real event. So far only I have played it, on café Wi-Fi and on mobile data, and no play by a person is recorded since the leaderboard, sound effects and gamepad were added.
- A real gamepad, and how the sounds feel to a person, have not been checked.
- One phone per room, and the leaderboard is local, not an online ranking.

## What's next for Spotter

- Play it at an event with strangers, and tune the difficulty from what they do.
- More arenas, and a "pro" mode with fewer pings.
- A spectator view on a second screen that shows both sides.

*Spotter is an original game. It uses no Riot, Cloud9 or other third-party art, music, characters or logos, and no esports match data.*
<!-- /story -->

## Contribution

```text contribution
Solo entry. I chose the category, the idea and the rules, decided the scope of each plan, and ran the six Claude Agent sessions in JetBrains Air inside PyCharm. I played the game on my own phone over café Wi-Fi and mobile data, and what I reported led to fixes. I approved every deploy and the demo video. AI tools wrote the code; how that was split and checked is in AI_SHOWCASE.md in the repository.
```

## Additional info

### If it existed before

```text existed
Not applicable: the project is new. It was built during the submission period; the repository's first commit is dated 2026-12-14. The full history is public.
```

### Testing instructions

```text testing
QUICK LINKS
- Play: https://spotter.maatonbase.workers.dev
- Demo video (2:36): https://youtu.be/2cW0z90VSvQ
- How to play, with fixes for common problems: https://github.com/duongnq2798/spotter/blob/main/docs/HOW_TO_PLAY.md

No account, credentials, install or API key. You need a computer with a keyboard and a current browser. A phone is optional.

A. ALONE, ABOUT 2 MINUTES
1. Open the game on a computer. You see a QR code, a 4-character room code and two leaderboards.
2. Without connecting a phone, press B. After a 3-second countdown the screen goes dark except for a circle of light around you.
3. Move with WASD or the arrow keys. The bot Spotter drops pings: go to the blue rings, keep away from the orange triangles. It also calls "Left", "Right", "Wait!" and so on, spoken and in large text. M mutes it.
4. Collect the yellow diamonds. If a sentry sees you, you freeze for 1.5 seconds and lose one of three lives.
5. The round ends after 90 seconds or three lives. You see a 10-second replay of the whole map, then three-letter initials if you scored, then the board.

B. COMPUTER AND PHONE, TWO PEOPLE
1. Open the game on the computer and scan the QR code with a phone. Any network works: mobile data is fine. Turn the phone sideways.
2. The big screen says "Spotter connected". Press Space.
3. The phone shows the whole arena. Tap a sentry: an orange triangle appears on the big screen. Tap anywhere else: a blue ring. Talk to each other.
4. To see it recover, lock the phone in the middle of the round and unlock it. The round goes on, and the phone gets the map back.

C. ONE COMPUTER, TWO WINDOWS
1. In the lobby click "Open the Spotter view in a new window" and put the windows side by side.
2. Press Space. One person clicks the map in the Spotter window, the other moves with the keyboard. The Runner's keys work whichever window is in front.

D. WITH NOBODY PLAYING
Leave the lobby alone for 20 seconds with no phone connected. Two bots play a silent demo round. Any key stops it.

SHORTER ROUND
Add ?roundSeconds=30 to the address: https://spotter.maatonbase.workers.dev/?roundSeconds=30

RUN IT YOURSELF (Git, and Node.js 22.19 or newer)
git clone https://github.com/duongnq2798/spotter.git
cd spotter
npm ci
npm run dev
Then open http://localhost:5173. The phone must be on the same Wi-Fi.
Checks: npm test (206 unit tests), npm run build, and npm run e2e (52 browser tests; run "npx playwright install chromium" once before).

IF SOMETHING GOES WRONG
- "Can't reach the game server": the network blocks WebSockets. Try another network, or play alone with B, which works without the server.
- "Room full" on the phone: another phone or window is the Spotter. Close that page.
- No sound: click the page once. Browsers allow sound only after a click or a key press.
- On your own network the phone cannot open the page: see "Phones on your own network" in the README.
```

### Technology requirement

```text technology
JETBRAINS AIR, running Claude Agent inside PyCharm, built a large part of the game: 13 commits from 6 prompts. Each commit message says "Made with Claude Agent in JetBrains Air (PyCharm)", so they are easy to find in the Git history.
- Prompt 1: movement against walls, line of sight, the three arenas.
- Prompt 2: the simulation with sentries, cores, lives and timer, and the pings.
- Prompt 3: the big screen page and the phone page.
- Prompt 4: the relay address and connection status, the QR code, phone polish (screen stays on, landscape hint).
- Prompt 5: the bot Spotter's spoken callouts and the end-of-round replay.
- Prompt 6: the sound effects, made in code, and the gamepad.
Every prompt asked for the failing test first. After each one, the commits were read outside the IDE and the unit tests and the build were run again, and from prompt 4 on the browser tests too. All six prompts are in the repository word for word, each with its review: https://github.com/duongnq2798/spotter/blob/main/docs/air/PROMPTS.md

PYCHARM holds the project and four shared run configurations in .run/: "Spotter: dev", "test", "e2e" and "build". Open the folder in PyCharm and they are in the Run menu. Air ran inside it.

WHAT WAS NOT BUILT IN A JETBRAINS TOOL: Claude Code, in the Claude desktop app, wrote the design and the plans, built the relay and its Cloudflare version, the round flow, both bots, the solo, demo and one-computer modes, the leaderboard and the theme, and reviewed every Air commit. That is why the Air question above is answered "Partially". Junie was not used.

The whole story, with the mistakes that were caught: https://github.com/duongnq2798/spotter/blob/main/AI_SHOWCASE.md
```

### Methodology

```text methodology
THE PROBLEM
Category 3 asks for a mini game for the event floor. Most people at an esports event watch. What decides rounds on stage is comms: one player sees something, says it in two words, and a teammate acts on it. Spotter turns that into something two visitors can try in 90 seconds, even if they have just met.

THE IDEA
Split what a player knows from what a player can do. The Runner at the big screen can move but sees only a circle of light. The Spotter on a phone sees everything but can only talk and tap pings. Neither can do it alone.

HOW IT FITS A BOOTH
1. Fast to join: scan a QR code. No app, no account.
2. Short: 90 seconds and three lives. Sentries go from two to four and speed up, so rounds end with tension.
3. Good to watch: the crowd sees as little as the Runner, then a 10-second replay shows the whole map.
4. Runs itself: every screen after a round moves on, and an idle lobby plays a silent demo. Nobody has to reset anything between pairs.
5. Copes with real phones: if one locks or loses its connection, the round goes on and the phone rejoins with the same map.
6. Works for one person too: a bot Spotter calls the way.
7. Keeps no personal data: three letters and a score, in that browser only.
8. Runs from a link, or on one laptop with one command if the venue has no internet.

HOW IT WORKS
The rules are a deterministic simulation in TypeScript, 60 steps a second, with no screen or network code. The big screen runs it, so the Runner's moves never wait for the network. The phone sends taps and gets about 20 snapshots a second through a small relay, which checks and passes on messages and knows nothing about the game. The same relay code runs in Node on a laptop and in a Cloudflare Durable Object per room. Because the same seed and inputs give the same round, the replay is the round simulated again.

HOW THE IDEA WAS CHECKED
A test plays whole rounds with two bots. The bot Runner uses only what the Runner's screen shows. Over the same twelve seeds it averaged 8.83 cores with the bot Spotter and 1.50 alone. If listening ever stops paying off, the test fails. In total there are 206 unit tests and 52 browser tests, in which a big screen page and a phone page play each other.

WHAT IS NOT KNOWN YET
It has not been played at a real event, and so far only I have played it, over café Wi-Fi and mobile data. No play by a person is recorded since the leaderboard, sound effects and gamepad were added. The bot test shows that the rules reward listening. Whether two strangers have fun is the next thing to find out.

Architecture and diagrams: https://github.com/duongnq2798/spotter/blob/main/docs/ARCHITECTURE.md
Playtest log: https://github.com/duongnq2798/spotter/blob/main/docs/PLAYTEST.md
```

### AI tools

```text aitools
- Claude Agent in JetBrains Air, inside PyCharm: 6 prompts and 13 commits, from the simulation and both pages to the replay, the sound effects and the gamepad.
- Claude Code (Anthropic, Claude Opus models) in the Claude desktop app: the design, the five plans, every task not given to Air, the review of every Air commit, the fixes after each review, the deploys (each on my word), the README, docs and diagrams, the demo video pipeline, and this text.
- A fresh Claude reviewer, started by Claude Code with no memory of how the code was written: one review of the whole branch at the end of each of Plans 1 to 4.
- ElevenLabs (voice Eric, model eleven_v3, and Eleven Music): the demo video's voice and music only.
The game itself contains no language model and no generated art or sound. The bots follow plain rules.
```
