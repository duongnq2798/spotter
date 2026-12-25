# How AI was used to build Spotter

A factual record of how AI coding tools built Spotter, how their work was checked, and what they got wrong. Every
prompt given to the agent in JetBrains Air is kept word for word, with the review of what it built, in
[docs/air/PROMPTS.md](docs/air/PROMPTS.md). Every playtest is in [docs/PLAYTEST.md](docs/PLAYTEST.md), with only
what actually happened.

## Tools

| Tool | What it did |
|---|---|
| Claude Code (Claude Opus model) in the Claude desktop app | The design, the five plans, every task not given to Air, the review of every Air commit, each plan's fix pass, the deploys (each on the owner's word), the README and docs, the demo video pipeline, this file |
| Claude Agent in JetBrains Air, inside PyCharm 2026.3 | 6 prompts, 13 commits: geometry, arenas, the world simulation and pings (Plan 1); the Runner and Spotter pages (Plan 1); relay address and status, QR code, phone polish (Plan 2); spoken callouts and the end-of-round replay (Plan 3); sound effects and the gamepad (Plan 4). Each of these commit messages says "Made with Claude Agent in JetBrains Air (PyCharm)." |
| A fresh Claude reviewer (subagent started by Claude Code, Opus) | One whole-branch review at the end of each of Plans 1–4, with no memory of how the code was written |
| PyCharm | The project files under `.idea/` (added by the agent in Air in its first session) and four shared run configurations in `.run/` |
| ElevenLabs (voice Eric, model eleven_v3; Eleven Music) and Remotion | The demo video only: the voice-over read from `video/narration.json`, the music bed, and the render. Claude Code wrote the `video/` pipeline; Playwright recorded the live site |

## The product contains no language model

Spotter's bots are plain rules in `src/sim/`: the bot Spotter finds a path on a grid and pings along it; the bot
Runner goes towards what its light circle shows and the newest "go" ping. The spoken callouts are fixed words
("Left", "Wait!", "Go") read by the browser's own speech. Nothing calls a model at run time, and the simulation is
deterministic: the same seed and the same inputs give the same round, which is how the end-of-round replay works.

## The loop

The owner set the goal (a third entry, for Category 3, Event Mini Game) and the rules (no third-party art or music,
no GRID data, no personal data, never claim what did not happen, no push or deploy without their word). The work
then ran in a fixed loop, once per plan:

1. **Design.** Claude Code wrote the design ([docs/superpowers/specs](docs/superpowers/specs/2026-12-14-spotter-design.md))
   with the owner's answers: an asymmetric game for two people, one at the big screen, one on a phone.
2. **Plan.** Claude Code wrote a task-by-task plan with the exact interfaces, the tests each task needs, and a
   "Review Focus" list of the inputs most likely to break the game that no task's tests cover. Each plan split the
   tasks between Claude Code and Air.
3. **Prompt.** For Air's tasks Claude Code wrote one prompt: which tasks, which files not to touch, "write the
   failing test first and watch it fail", the commit rules, and what the summary must say. The owner pasted it
   into Air and said when it was done.
4. **Review outside the IDE.** Claude Code read every Air commit, ran `npm test` and `npm run build`
   (and `npm run e2e` from Plan 2 on), and wrote down the result with the numbers it saw, and what it could not check (a real gamepad,
   how the sounds sound to a person).
5. **Final review and one fix pass.** A fresh reviewer read the whole branch. Claude Code graded each finding by
   what a player would get if it shipped, fixed the Critical and Important ones, the faults in the game's code with
   a test it watched fail first, and wrote the rest down as deferred.
6. **Deploy and play.** On the owner's word, Claude Code deployed to Cloudflare (from Plan 2 on) and checked the live
   site. The owner played the builds of Plans 1 to 3, and only what they reported went into the playtest log. No play
   by a person is recorded on the Plan 4 build.

## What the agent in Air built

| Prompt | Commits |
|---|---|
| 1 (Plan 1) | Geometry: movement against walls and line of sight; arenas: three layouts and a seeded round setup |
| 2 (Plan 1) | World: movement, sentries, cores, lives, timer; pings: go and danger, three live, fade after three seconds |
| 3 (Plan 1) | Runner page: lobby, countdown, fog of war, results; Spotter page: full map, taps, connection states |
| 4 (Plan 2) | Same-origin relay address, keepalive and "can't reach" message; QR code on the lobby; phone wake lock, landscape hint, no page scroll |
| 5 (Plan 3) | Spoken callouts for the bot Spotter; the end-of-round replay |
| 6 (Plan 4) | Sound effects synthesised in code; the gamepad |

Claude Code built the rest: the project scaffold, the relay (Node and the Cloudflare Durable Object), the round
flow, the navigation grid and both bots, solo mode, attract mode, one-computer mode, the leaderboard and arcade
initials, the theme file with contrast tests, captions, the hosted build and its deploys.

## Mistakes found by verification

Found by Claude Code's review of Air's work:
- **Wrong IDE in two commit messages.** The first prompt said Rider; the agent ran in PyCharm. With the owner's
  approval the two messages were reworded; the code was not changed.

Found by the fresh reviewer at the end of a plan, and fixed. Faults in the game's code got a test that failed first;
the missing test was added, and the README was corrected:
- **Plan 1:** the relay did not notice a phone that locked or lost Wi-Fi (it now does within 10 s), and no test
  re-opened the Spotter mid-round.
- **Plan 2:** idle hosted rooms were kept awake by an alarm; reconnects had no backoff; a Runner whose link blipped
  switched to a new room code, stranding the phone; and the README described things the game did not do.
- **Plan 3:** one-computer mode stalled the Runner, because the Spotter's window took the keyboard. The fix's first
  version linked to a LAN address the popup could not reach, and read a setting after the page had rewritten its
  own URL; the end-to-end test caught both. Also, B started a solo round while a phone was connected.
- **Plan 4:** with both leaderboard lists full, the lobby pushed the top of the QR code off a 16:9 screen (measured
  at −40 px at 1920×1080); mashing Space past the replay saved "AAA" onto the public board; and the README claimed a
  gamepad press turns sound on, which nobody had checked.

Found by running the browser tests again on 2026-12-25:
- **The fix for "AAA" was too weak, and so was its test.** The first fix ignored Space for half a second after the
  initials appeared. The test pressed Space four times at once, which that covers. A player who kept pressing at a
  normal pace, eight times a second or four, still saved "AAA". On a busy machine the test failed once, and that showed
  it. An early press now starts the half second again, and the test presses for two seconds.

Found by the owner playing:
- On café Wi-Fi the phone could not reach the laptop: Windows had the network set to Public. The README now has
  the firewall rule and how to remove it.
- On mobile data the phone said "Waiting for the next round", which read like a problem. It now says it is
  connected and waiting for the Runner to press Space.

## What was not left to the AI

- Every decision about scope, the category, deploying, and what counts as done was the owner's.
- Playing: the owner played on their own phone, over café Wi-Fi and over mobile data, and their words are quoted in
  the playtest log. No one but the owner is recorded as having played it, and it has not been run at a real event.
- The rounds in the demo video are played by the game's own bots, and the video says so.

## How results were verified

- `npm test`: 206 unit tests (Vitest), including whole 90-second rounds played by the bots in the simulation, which
  fail if the Runner does as well without listening to the Spotter.
- `npm run e2e`: 52 browser tests (Playwright), against the local relay and the Cloudflare build: pairing, pings,
  reconnects, solo, replay, attract mode, the leaderboard, the lobby layout at three screen sizes, the gamepad.
- The first two deploys were checked by two headless pages pairing and pinging on the live site, the later ones by
  comparing the live files with the build byte for byte.
- Not verified by any test: how the game feels to two people who are not its author, a real gamepad, and how the
  sounds and the voice sound.
