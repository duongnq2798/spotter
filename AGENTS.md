# Rules for coding agents in this repository

Spotter is a two-player "comms" mini game for an esports booth: the Runner on the big screen sees only a circle of light, the Spotter on a phone sees the whole arena and calls or pings. These rules apply to any agent (JetBrains Air, Junie, Claude Agent, Claude Code, Codex) and to people.

## Never

- Use Riot, Cloud9 or any other third-party art, music, characters or logos, or copy the look or levels of a known game. Art is drawn in code; sound is synthesised in code.
- Use GRID or any other esports match data.
- Claim a tool, test, playtest or result that did not happen, in code comments, docs, commit messages or the AI write-ups.
- Push to GitHub, create hosting accounts or deploy unless the owner asked for it.
- Store personal data. The leaderboard keeps 3-letter initials and scores only.

## Always

- Write the failing test first, watch it fail, then make it pass.
- Before calling work done: `npm test`, `npm run build` and (once it exists) `npm run e2e` pass.
- Save every JetBrains Air prompt word for word in `docs/air/PROMPTS.md`.
- Keep game rules in `src/sim/` free of DOM and network code, so they stay deterministic and testable.
- Work on the branch the current plan names (Plan 1: `plan-1-prototype`; Plan 2: `plan-2-hosted`; Plan 3: `plan-3-solo`; Plan 4: `plan-4-booth`; Plan 5: `plan-5-submit`), never directly on `main`.

## Fixed numbers (from the design)

Round 90 s; 3 lives; at most 3 live pings, each fades after 3 s; tap on a sentry = "danger", elsewhere = "go"; simulation 60 Hz; snapshots about 20 per second; room code 4 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.

## Layout

| Path | What |
|---|---|
| `src/sim/` | deterministic game rules: random, geometry, arenas, world, pings; navigation grid, bot Spotter, bot Runner, round log and replay |
| `src/net/` | message protocol, validation, snapshots, room codes |
| `src/client/` | browser pages: Runner (big screen) and Spotter (phone); flow, attract mode, leaderboard, initials, speech, sound, gamepad, theme |
| `docs/BOOTH.md` | short notes for running it at a booth |
| `docs/HOW_TO_PLAY.md`, `docs/ARCHITECTURE.md`, `docs/PROTOCOL.md`, `docs/DEVELOPMENT.md` | guides; keep them in step with the code |
| `docs/diagrams/` | the README diagrams and the script that draws them |
| `docs/submission/devpost/` | thumbnail, gallery, judge guide and field texts for Devpost |
| `server/` | relay: transport-free relay core and room logic, and the Node WebSocket host |
| `worker/` | hosted relay: Cloudflare Worker (serves the build, routes `/ws`) and the room Durable Object |
| `tests/` | Vitest unit tests; `e2e/` Playwright tests |
| `docs/superpowers/` | design and plans |
| `docs/air/PROMPTS.md` | every Air prompt, word for word |
