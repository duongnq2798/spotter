# Spotter: a two-player "comms" mini game for an esports booth

Design, 2026-12-14. Name "Spotter" and this design approved by the owner on 2026-12-14 (an unrelated single-player game called "The Spotter:
Dig or Die" exists; the owner kept the name).

## Intent

Third entry for the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026, **Category 3: Event Mini Game**
("a mini game playable at a Cloud9 booth or event, built with a JetBrains tool, Rider recommended; any data may be
used"). The owner's other entries are Sightline (Category 1, VALORANT scouting report) and Burnlist (Category 2,
LoL Fearless draft board). Spotter must be "unique and substantially different" from both: it is a real-time
party game, no scouting, no GRID data, new code.

The owner's goal is to win the category (first place). Judging stage 2 has five equally weighted criteria:
Technological Implementation, Design, Potential Impact, Quality of the Idea, Presentation; ties break in that
order. So the game must be memorable in one sentence, feel like esports, be fun to watch, and be playable by a
judge from a link with no install.

**The idea in one sentence:** one player runs blind, one player sees everything, and the only thing that wins
the round is how well they talk to each other.

Pro teams win on comms: one player calls what they see, another acts on it. Spotter turns that into a
90-second booth game.

## How a round plays (what people see)

- **The Runner** stands at the big screen (keyboard or gamepad). They move a small character through a dark,
  top-down arena and see only a circle of light around themselves.
- **The Spotter** scans a QR code on the big screen with their own phone (no app, no account). The phone shows
  the whole arena: the Runner, patrolling sentries with their vision cones, the cores to collect, and hazards.
  The Spotter cannot move anything. They can only shout, and tap the map to drop a ping that appears in the
  Runner's view (tap empty ground = "go here", tap a sentry = "danger"; at most 3 pings live, each fades after
  3 seconds). Pings make the game work at a loud booth and help players who do not share a language.
- **The goal:** collect as many cores as possible in 90 seconds. A sentry that sees the Runner costs a life
  (3 lives) and freezes them briefly. Sentries get faster and more numerous as the clock runs down.
- **After the round:** a 10-second replay shows the whole map with the Runner's path and every ping, so the
  crowd finally sees what the Spotter saw. Then the pair enters 3-letter initials for the leaderboard.
- **Idle (attract) mode:** the big screen loops a demo round with "Scan to be the Spotter" and the leaderboard.

```
[Big screen: Runner + crowd]            [Phone: Spotter]
   ░░░░░░░░░░░░░░                         ┌────────────────┐
   ░░░░  (●)  ░░░░  ← light radius only    │  ▲ ×   ●    ◆  │  ← whole map
   ░░░░░░░░░░░░░░                         │     ×       ▲  │
   ◆ 7   ♥♥♡   0:42                        │ tap = ping     │
                                          └────────────────┘
```

Understood in seconds: "You can't see. They can. Talk."

## Goals

1. A complete 90-second round loop for two players: join by QR, play, replay, initials, leaderboard, back to
   attract mode, with no staff action needed between pairs.
2. Real-time link between the big screen and a phone with low enough lag that pings feel instant
   (target: ping visible on the big screen within 150 ms on the same Wi-Fi).
3. Works in two setups: **hosted** (a public link; judges open it on a computer and join with a phone) and
   **booth / offline** (one laptop runs game and relay with one command; phones on the same LAN join it).
   The owner has no real event before the deadline (confirmed 2026-12-14), so booth mode is a thin, documented
   deliverable shown in the README and video, not hardened on specific booth hardware; hotspot setup, wake lock
   over plain HTTP and a staff console are out of scope. The saved time goes to the hosted path and the judge's
   experience.
4. A **solo mode with a bot Spotter**, because a judge most likely tests alone: the bot watches the whole map
   and drops pings (and short spoken callouts through the browser's built-in speech synthesis, "left", "wait",
   "go"), so a single player still feels "I can't see; someone who can is guiding me". The same bot plays the
   looping attract-mode demo. Two people without a second device can still open the Spotter view in a second
   browser window (one-device mode), as a fallback.
5. Fun to watch: big readable visuals, the end-of-round reveal replay, a pair leaderboard.
6. Original look and sound: geometric art made for this game, sound effects synthesised in code, no music by
   anyone else.
7. Gamepad support (booths usually have controllers) and keyboard support.
8. Built in a JetBrains IDE with JetBrains Air (Claude Agent) as the AI workflow, every Air prompt saved word for
   word in the repo. Planned as Rider; on 2026-12-14 the owner chose PyCharm 2026.3 (already installed, covered by
   the All Products Pack licence) instead of installing Rider. The approach below does not depend on the IDE.

## Non-goals

- GRID data or any esports match data. (Reasons: the licence forbids putting data or anything derived from it in
  a public build, so judges could not play it; drawing real maps would use Riot's IP; it would overlap Sightline.)
- Online matchmaking, accounts, chat, voice chat (players talk out loud), monetisation.
- More than two active players per round. Spectators watch; they do not play.
- Native mobile apps or a desktop installer.

## Anti-goals (failure even if it works)

- A newcomer needs more than about 10 seconds of explanation.
- The Runner can win without listening to the Spotter (then it is just a maze game).
- Any Riot, Cloud9 or other third-party art, music, characters, logos, or a look copied from a known game.
- The game breaks or needs a restart between pairs at a booth.
- A claim in the docs, video or Devpost about a test, playtest or tool that did not happen.

## Constraints

- Due 2027-01-12 11:00 PT (2027-01-13 02:00 GMT+7): playable hosted build, public GitHub repo, demo video under
  3 minutes on YouTube with no third-party music, Devpost submission made by the owner.
- Solo developer, in parallel with finishing Burnlist.
- Must be playable by a judge from a link with no install.
- Leaderboard stores only 3-letter initials and scores: no personal data.
- Push to GitHub, create hosting accounts, and edit Devpost only when the owner says so.

## Approaches considered (how to build it)

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | **Browser game in TypeScript, built in Rider.** Big screen and phone are both web pages. A tiny relay server pairs them by room code. | Judges play from a link; the phone needs a web page anyway, so one language end to end. Rider handles TypeScript/Node, so the category's recommended tool is used. Needs a small hosted relay. |
| B | Godot (C#) in Rider for the big screen, separate web page for the phone. | Closest to "Rider + game engine", but needs .NET and Godot installed (neither is on this machine), judges download a build, and the phone side is still a web page, so two codebases. |
| C | Unity in Rider. | Heaviest install and build pipeline for a 4-week solo project; same two-codebase problem. |

The owner asked for the strongest option and handed the choice to Claude; A is Claude's call.

## Decided shape of the build (Claude's calls, owner to confirm)

- **Language / tooling:** TypeScript, Vite, HTML Canvas 2D rendering (no game framework needed for top-down
  shapes; keeps the bundle small and the code easy to show). Vitest for unit tests, Playwright for a two-client
  browser test.
- **Authority:** the big-screen page runs the game simulation (fixed 60 Hz tick, seeded random for arenas and
  sentry routes so a round is reproducible and testable). The phone sends pings; the big screen sends the
  phone a compact world state about 20 times a second.
- **Relay:** a minimal message relay keyed by a 4-character room code. One shared relay protocol with two
  hosts: (1) a hosted relay for the public link (Cloudflare Workers + a Durable Object per room is the default
  pick, free tier; the owner creates the account when the time comes), (2) a local Node relay started by one
  command for booth / offline use, which also serves the game files. The relay only forwards messages; it holds
  no game logic.
- **Arenas:** a handful of hand-designed original layouts plus seeded variation in core and sentry placement.
- **Leaderboard:** kept on the big-screen device (local storage) per event, with a reset for staff. Not global.
- **Branding:** a small theme file (colours, event name) so an event could reskin it; the shipped theme is
  original and carries no third-party logo.
- **Accessibility:** colour-blind-safe palette; pings and sentries differ by shape as well as colour; text large
  enough to read from a few metres.

## How the work is split between AI tools

Same honest mixed workflow as Sightline: Claude Code (desktop app) writes the design, the plan, the project
skeleton and reviews; well-scoped tasks are handed to Claude Agent in JetBrains Air inside PyCharm as prompts the
owner runs, each saved word for word in `docs/air/PROMPTS.md` and logged with its commits. Every commit made in
Air is reviewed afterwards by Claude Code. The write-up (`AI_SHOWCASE.md`) names which tool did what; nothing is
credited to a tool that did not do it.

## Done looks like

1. Hosted build at a public URL: open on a computer, scan the QR with a phone, play a full round.
2. Booth build: one command on a laptop runs game + relay; phones join without internet.
3. Solo mode with the bot Spotter works, and one-device mode works.
4. Tests pass (simulation, relay protocol, two-client browser test); type-check and production build pass.
5. Public repo with README (how to play, how to run at a booth), `.idea` committed, Air prompts in
   `docs/air/PROMPTS.md`, an AI workflow write-up.
6. Demo video under 3 minutes, original or no music, uploaded to YouTube by the owner.
7. Devpost text drafted in the repo; the owner submits.
8. If the owner can get friends or family to play before the deadline, an informal playtest recorded honestly
   in the repo. Not planned around; never claimed if it did not happen.

## Rough schedule

- By 2026-12-21: one-machine prototype (Runner page + Spotter page in two windows, local relay), core loop
  playable. Decide here if the core is fun; adjust before building more.
- By 2026-12-28: phone join by QR, hosted relay (the owner creates the hosting account by about 2026-12-26),
  sentries and difficulty ramp, scoring, replay, bot Spotter for solo mode.
- By 2027-01-04: attract mode, leaderboard, sound, gamepad, polish, playtests.
- By 2027-01-10: video, docs, Air log, Devpost draft. 2027-01-11 and 12 are buffer.

## Left to the builder

Exact arena layouts, sentry behaviour tuning, visual style details within "original geometric", sound design,
state-sync message format, and the choice between Durable Objects and a plain WebSocket host if the free tier
or account setup gets in the way.
