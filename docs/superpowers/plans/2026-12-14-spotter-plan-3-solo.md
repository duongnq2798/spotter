# Spotter Plan 3: Bot Spotter, Solo Mode, Replay and Attract Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** By 2026-12-28 a judge alone at a computer can play a full round guided by a bot Spotter that pings and speaks. Every round ends with a 10-second reveal replay of the whole map. A big screen nobody is using loops a demo round under the QR code.

**Architecture:**
- The bot Spotter is pure game logic in `src/sim/`. It reads the whole `World`, plans a path on a grid that avoids walls and sentry cones, and returns taps and callouts. Its taps go through the same `addPing` as a person's.
- A second pure bot, the bot Runner, sees only what the Runner's screen shows (its own position, the light circle, the pings). It plays the attract demo and the headless "does listening matter" test.
- Each round records its inputs and taps per tick. Because the simulation is deterministic, the replay re-runs the round from its seed at about 9× speed, instead of storing frames.
- Speech uses the browser's built-in `speechSynthesis`, and only on the Runner page.
- The relay and the protocol do not change.

**Tech Stack:** As Plans 1 and 2. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-14-spotter-design.md`: "How a round plays" (replay, idle mode), Goal 4 (solo mode, speech callouts, attract demo, one-device mode), Anti-goal 2 (the Runner must not win without the Spotter), "Done looks like" 3. Inputs:
- `docs/PLAYTEST.md` §2: in the bot rounds, a path-planning Spotter that pings every ~0.45 s and leads with waypoints up to 200 units ahead got 13–14 cores against 0–4 with no pings; every round still lost all lives.
- `docs/PLAYTEST.md` §4: the owner played on the hosted build.

**Not in this plan:**
- Gameplay tuning (sentry speed, lives, light radius). It still waits for a human two-player fun check.
- Leaderboard and initials, sound effects, gamepad, theme file, accessibility pass, booth notes (Plan 4).
- Video, Devpost and the AI write-up (Plan 5).

## Global Constraints

- Everything in Plans 1 and 2's Global Constraints still holds: round 90 s, 3 lives, ≤ 3 pings fading after 3 s, tap on a sentry = "danger", elsewhere = "go", 60 Hz, ~20 snapshots/s, room code alphabet, original art only, no GRID data, no false claims, Co-Authored-By line, `npm test` + `npm run build` + `npm run e2e` before done, no deploy or push without the owner.
- `src/sim/` stays free of DOM, timers and network: bots and replay are pure functions of the world, and use no `Math.random`.
- The bot Spotter obeys the same rules as a person: taps only through `addPing`, so at most 3 pings live, kind decided by `classifyTap`.
- The bot Spotter needs no phone, no relay and no network: solo mode must work with the relay unreachable.
- The attract demo sends nothing to the relay (no `round`, no `snap`): a big screen left idle all day must not use the Workers Free request quota.
- Speech: English words from a fixed list, browser voice, never a recording. Missing `speechSynthesis` or a blocked voice means silence, never an error. The attract demo is always silent.
- The phone page and the relay protocol stay unchanged. During a solo round or the demo, phones see the protocol `phase` the Runner page sends: `lobby` during the demo, the real phase during solo.

## Review Focus

1. **Bot points into a wall, through a sentry's cone, or at a spot the Runner cannot reach.** Every "go" ping must sit on an open cell with a wall-free straight line from the Runner. When no cone-free path exists, the bot falls back to the shortest wall-free path and calls "wait". (Task 2 tests.)
2. **No speech available.** Firefox on some systems, no voices loaded yet, a page with no user gesture, or the tab muted: the round plays silently, with no console errors and no stalled frame. (Task 6 tests with a fake `speechSynthesis` and with none.)
3. **A phone joins while a solo round or the demo is running.**
   - Demo: it stops at once and the lobby shows "Spotter connected — press Space".
   - Solo round: the round finishes with the bot. Phone taps are ignored and the phone sees the round's phase. After results the room is a normal duo lobby.
   (Task 5 and Task 8 e2e.)
4. **Replay must match the round that was played.** This covers a round that ended early (lives), taps arriving between ticks, and a frame that hit the 0.25 s catch-up cap while the tab was hidden. Re-simulating the recorded inputs must give the same score, lives, path and pings. (Task 4 test against a live loop with taps.)
5. **A booth screen left in attract mode for hours.** Each demo round starts from fresh state with no growing arrays. Space, B or a Spotter joining always leaves the demo. (Task 8 unit test of the attract state machine; Task 8 e2e with a short `attractAfter`.)

---

### Task 0: Open the Plan 3 branch (Claude Code)

- [ ] Create branch `plan-3-solo` from `main`. Change the `AGENTS.md` branch line to name it.
- [ ] Commit: `Plan 3 branch`.

### Task 1: Navigation grid and path search (Claude Code)

**Files:** Create `src/sim/nav.ts`. Test `tests/sim/nav.test.ts`.

**Interfaces:**
- Consumes: `ArenaLayout` (`src/sim/arenas.ts`), `circleHitsRect`, `Vec`, `Rect` (`src/sim/geometry.ts`), `ARENA_W`, `ARENA_H`, `RUNNER_RADIUS`.
- Produces:
  ```ts
  export const NAV_CELL = 20;
  export interface Nav { cols: number; rows: number; open: Uint8Array }   // 1 = a Runner-sized circle (+5 margin) fits
  export function buildNav(layout: ArenaLayout): Nav;
  export function cellCenter(nav: Nav, i: number): Vec;
  export function cellOf(nav: Nav, p: Vec): number;                       // clamped into the grid
  /** Breadth-first, 8-way, no corner cutting; `blocked(i)` closes extra cells. Path excludes the start cell, ends at the first goal reached; null if none. */
  export function findPath(nav: Nav, from: Vec, goals: readonly Vec[], blocked?: (i: number) => boolean): Vec[] | null;
  ```
- [ ] **Failing tests:**
  - Every `LAYOUTS` spawn and core spot is open.
  - For each layout, a path exists from spawn to every core spot.
  - No consecutive pair of path points has a wall between them (`hasLineOfSight`).
  - A path never steps diagonally between two closed cells.
  - `blocked` that closes a doorway makes the path go round, or return null.
  - `findPath` with the start already on a goal returns `[]`.
- [ ] Run `npx vitest run tests/sim/nav.test.ts`. Expected: fails, module missing.
- [ ] Implement, using the BFS from the bot playtest as the reference shape. Run again; expected PASS. Commit.

### Task 2: Bot Spotter (Claude Code)

**Files:** Create `src/sim/spotterBot.ts`. Test `tests/sim/spotterBot.test.ts`.

**Interfaces:**
- Consumes: `World`, `Ping` (`src/sim/world.ts`); `Nav`, `findPath`, `buildNav` (Task 1); `addPing` is not called here: the caller applies taps.
- Produces:
  ```ts
  export type Callout = 'left' | 'right' | 'up' | 'down' | 'wait' | 'go';
  export type BotAction = { type: 'tap'; at: Vec } | { type: 'callout'; word: Callout };
  export interface SpotterBot { nav: Nav; thinkIn: number; lastCallout: Callout | null; calloutIn: number }
  export const BOT_THINK_SECONDS = 0.45;   // one decision per this many seconds of round time
  export const BOT_LOOKAHEAD = 200;        // farthest "go" waypoint from the Runner
  export const BOT_THREAT_RANGE = 260;     // a sentry this close to the Runner gets a "danger" ping first
  export const CALLOUT_MIN_GAP = 1.5;      // seconds between two spoken callouts
  export function createSpotterBot(layout: ArenaLayout): SpotterBot;
  export function spotterBotStep(bot: SpotterBot, w: World, dt: number): BotAction[];
  ```
- Rules, in order, once every `BOT_THINK_SECONDS`, and never while the round is over or the Runner is frozen:
  1. If a sentry is within `BOT_THREAT_RANGE` and no "danger" ping younger than 1.8 s sits within 50 of it: tap on the sentry. Call out `wait` if the Runner is inside that sentry's cone plus a 30-unit margin.
  2. Otherwise plan a path to the nearest core. Cells inside any cone (+30 margin, and every cell within 45 of a sentry) are blocked. If there is no such path, use the wall-only path and call out `wait`.
  3. Tap the farthest path point within `BOT_LOOKAHEAD` that has a straight wall-free line from the Runner, unless a "go" ping younger than 1.5 s already sits within 70 of it, or the point is within 30 of the Runner.
  4. With a "go" tap, call out the direction of that point from the Runner: the dominant axis gives `left`, `right`, `up` or `down` (screen directions, y grows down). Call out `go` when the direction is the same as the last callout.
  5. Callouts respect `CALLOUT_MIN_GAP`; a callout that would come too early is dropped, not queued.
- [ ] **Failing tests:** use hand-built worlds from `createWorld(buildRound(seed))` with sentries, runner and cores moved into place.
  - Sentry 100 from the Runner → one tap whose `classifyTap` is `danger`.
  - No threat → a "go" tap on an open cell within 200, with line of sight from the Runner, closer to the core along the path.
  - Two calls 0.2 s apart → at most one decision.
  - A fresh "go" ping already on the waypoint → no tap.
  - A frozen Runner, or an over world → no actions.
  - Callouts never closer than 1.5 s.
  - Same world, same steps → same actions (no randomness).
  - Runner fully inside a cone → a `wait` callout.
- [ ] Run, see it fail, implement, see it pass. Commit.

### Task 3: Bot Runner and the "listening matters" check (Claude Code)

**Files:** Create `src/sim/runnerBot.ts`. Test `tests/sim/runnerBot.test.ts`, `tests/sim/listening.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export interface RunnerBot { wander: Vec | null; wanderFor: number }
  export function createRunnerBot(): RunnerBot;
  /** Uses only what the Runner's screen shows: own position, pings, and walls, cores and sentries within LIGHT_RADIUS. */
  export function runnerBotInput(bot: RunnerBot, w: World, dt: number): RunnerInput;
  ```
- Behaviour:
  - Head for the newest live "go" ping.
  - Steer away from any "danger" ping within 160 and from any sentry inside the light.
  - Pick up a core inside the light.
  - With no ping, keep the last heading (the first heading points at the arena centre). After 0.5 s without moving 10 units, turn the heading 90° clockwise. `wander` holds the heading and `wanderFor` the time stuck; no randomness.
- [ ] **Failing tests (`runnerBot.test.ts`):**
  - With a "go" ping to the right and nothing else, the input points right.
  - With a "danger" ping 100 ahead, the input has a component away from it.
  - Moving a sentry from 500 away to 100 away changes the input only once it is inside `LIGHT_RADIUS`, which proves the bot does not see the whole map.
- [ ] **Failing test (`listening.test.ts`, Anti-goal 2):**
  - Run seeds 1–12 headless for the full 90 s at `TICK`, bot Runner plus bot Spotter (taps applied with `addPing` before each step), against the same seeds with no Spotter.
  - Expected: the mean score with the Spotter is at least 2× the mean without, and at least 4 cores higher.
  - Keep the test under 10 s; lower the seed count if needed and record that as a ruling.
  - Print both means in the test name or log. They go into `docs/PLAYTEST.md` as bot results, labelled as bots.
- [ ] Run, see them fail, implement, see them pass. Commit.

### Task 4: Round log and deterministic replay (Claude Code)

**Files:** Create `src/sim/replay.ts`. Test `tests/sim/replay.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export interface RoundLog { seed: number; roundSeconds: number; inputs: RunnerInput[]; taps: { tick: number; at: Vec }[] }
  export function createLog(seed: number, roundSeconds: number): RoundLog;
  export function logTap(log: RoundLog, at: Vec): void;            // tick = inputs.length (applies before the next step)
  export function logStep(log: RoundLog, input: RunnerInput): void;
  export interface Replay { world: World; tick: number; trail: Vec[] }  // trail: Runner position every 6 ticks
  export function startReplay(log: RoundLog): Replay;
  export function advanceReplay(r: Replay, log: RoundLog, ticks: number): void;  // stops at the end of the log
  export const REPLAY_SECONDS = 10;
  export function replayTicksPerFrame(log: RoundLog, frameDt: number): number;  // so the whole log fits REPLAY_SECONDS
  ```
- [ ] **Failing tests:**
  - A live loop over seed 7: scripted inputs, taps inserted between some ticks, `logTap`/`logStep` alongside `addPing`/`stepWorld`. Replayed to the end, it gives the same `score`, `lives`, `over`, `timeLeft`, Runner position and ping list, deep-equal.
  - The same holds for a round that ended on lives.
  - Trail has one point per 6 ticks.
  - `advanceReplay` past the end leaves the world at the final state.
  - `replayTicksPerFrame` for a 90 s log at 1/60 s frames is 9.
- [ ] Run, see them fail, implement, see them pass. Commit.

### Task 5: Solo mode on the Runner page (Claude Code)

**Files:** Modify `src/client/flow.ts`, `src/client/runner/main.ts`, `index.html`. Test `tests/client/flow.test.ts`, `e2e/solo.spec.ts` (runs in both Playwright projects).

**Interfaces:**
- Produces:
  - `FlowState.mode: 'duo' | 'solo'`.
  - `FlowEvent { type: 'start-solo' }`: allowed from `lobby` whether or not a Spotter is connected; sets `mode: 'solo'` and enters `countdown`.
  - `start` sets `mode: 'duo'`. Entering `lobby` resets `mode` to `duo`.
  - A Spotter disconnecting during a solo round does not set `spotterLost`.
- Runner page:
  - Key `B` sends `start-solo`.
  - Lobby text under the status: "No phone? Press B to play with a bot Spotter".
  - In solo `playing`, each tick runs `spotterBotStep`; taps go through `addPing` and `logTap`. Callouts go to Task 6's `speak` (no-op until Task 6 lands).
  - Phone taps are ignored in solo.
  - Every round, duo and solo, logs inputs and taps for Task 7. Debug hook adds `log: () => log`. Task 7 adds `replay: () => replay` and Task 8 adds `demo: () => attract.demo`.
- [ ] **Failing tests:**
  - flow: `start-solo` from lobby without a Spotter → countdown with mode solo; `start-solo` mid-round is ignored; lobby resets mode; spotter loss in solo does not set `spotterLost`.
  - e2e `solo.spec.ts`: open the Runner with the relay route aborted (no relay at all), press B, and wait for `playing`. Within 3 s, `__spotter.world().pings` holds a ping, and the round reaches results with `?roundSeconds=8`.
  - e2e, in the same file: a phone that joins during a solo round sees the `playing` status, and its taps add no ping.
- [ ] Run, see them fail, implement, see them pass. Commit.

### Task 6: Spoken callouts (Air)

**Files:** Create `src/client/speech.ts`. Modify `src/client/runner/main.ts`, `index.html`. Test `tests/client/speech.test.ts`.

**Interfaces:**
- Consumes: `Callout` (Task 2).
- Produces:
  ```ts
  export const CALLOUT_TEXT: Record<Callout, string>;  // 'left'→'Left', 'wait'→'Wait!', 'go'→'Go', …
  export interface Speaker { say(c: Callout): void; setMuted(m: boolean): void; muted(): boolean }
  export function createSpeaker(synth: Pick<SpeechSynthesis, 'speak' | 'cancel'> | undefined, make?: (text: string) => SpeechSynthesisUtterance): Speaker;
  ```
- Behaviour:
  - `say` cancels any line still speaking, then speaks the new one at rate 1.2.
  - With `synth` undefined, or when `speak` throws, `say` does nothing.
  - Key `M` toggles mute, and the HUD shows "🔇" while muted.
  - The Runner page calls `say` only in solo `playing`, never in the demo.
- [ ] **Failing tests:**
  - A fake synth records text.
  - Muted → nothing.
  - Undefined synth → no throw.
  - A throwing `speak` → no throw.
  - Two `say` calls → `cancel` before the second.
- [ ] Run, see them fail, implement, see them pass. Commit, with the prompt saved first in `docs/air/PROMPTS.md`.

### Task 7: End-of-round reveal replay (Air)

**Files:** Create `src/client/runner/replayRender.ts`. Modify `src/client/flow.ts` (results length), `src/client/runner/main.ts`, `index.html`. Test `tests/client/flow.test.ts`, `e2e/round.spec.ts`.

**Interfaces:**
- Consumes: `RoundLog`, `startReplay`, `advanceReplay`, `replayTicksPerFrame`, `REPLAY_SECONDS` (Task 4); `draw.ts` helpers.
- Produces:
  - `results` now lasts `REPLAY_SECONDS + RESULTS_SECONDS` (10 + 8).
  - For the first 10 s the canvas shows the whole map, fully lit, as the Spotter saw it: sentries with cones, cores, the Runner, the trail as a line, and pings as they were placed. The heading reads "Replay — what your Spotter saw".
  - Then the score panel as today.
  - Space during the replay skips to the score panel; Space on the score panel goes to the lobby.
  - `renderReplay(canvas, replay, time): void`.
- [ ] **Failing tests:**
  - flow: `results` lasts 18 s. `start` during `results` with `phaseTime < REPLAY_SECONDS` sets `phaseTime` to `REPLAY_SECONDS` (skip to the score panel). `start` after that goes to the lobby, as today.
  - e2e (duo round, `?roundSeconds=6&debug=1`): after the round, the heading is visible. `__spotter.replay().tick` grows, then the score panel shows the same score as the HUD did.
- [ ] Run, see them fail, implement, see them pass. Commit, with the prompt saved first.

### Task 8: Attract mode (Claude Code)

**Files:** Create `src/client/attract.ts`. Modify `src/client/runner/main.ts`, `index.html`. Test `tests/client/attract.test.ts`, `e2e/attract.spec.ts`.

**Interfaces:**
- Produces:
  ```ts
  export const ATTRACT_AFTER_SECONDS = 20;
  export type AttractState = { idle: number; demo: boolean; demoSeed: number };
  export type AttractEvent = { type: 'tick'; dt: number; lobby: boolean; spotter: boolean } | { type: 'input' } | { type: 'demo-over' };
  export function attractEvent(s: AttractState, e: AttractEvent, after?: number): AttractState;
  ```
- Behaviour:
  - Lobby with no Spotter, no key for `ATTRACT_AFTER_SECONDS` (URL `?attractAfter=` overrides for tests) → `demo: true`.
  - The page builds a fresh world from `demoSeed`, the bot Runner and the bot Spotter. It renders the Runner's dark view with pings under a dimmed lobby panel that keeps the QR, the code and "Scan to be the Spotter". A small "DEMO" tag sits in the corner.
  - Demo world over → `demoSeed + 1`, then a fresh world.
  - Any key, or a Spotter joining → demo off, idle 0, world dropped.
  - The demo sends nothing to the relay. Silent.
- [ ] **Failing tests:**
  - attract unit: the 20 s threshold; spotter present blocks it; `input` resets; `demo-over` bumps the seed.
  - e2e `?attractAfter=2&debug=1`: after 3 s `__spotter.demo()` is true and a world is running. The lobby code and QR are still visible. No WebSocket frame other than `join` and `ping` is sent (check with `page.on('websocket')`). A phone joining → demo false and "Spotter connected — press Space".
- [ ] Run, see them fail, implement, see them pass. Commit.

### Task 9: One-device link, docs and Air log (Claude Code)

- [ ] Lobby link "Two players, one computer? Open the Spotter view in a new window" (`target="_blank"`, the Spotter link). e2e: the link `href` equals the Spotter link.
- [ ] README: solo mode (B), mute (M), the replay, attract mode, one-device play.
- [ ] `docs/PLAYTEST.md`: the Task 3 bot means, labelled as bots, not people. AGENTS layout row for the new `src/sim/` files.
- [ ] `docs/air/PROMPTS.md`: the Plan 3 prompt marked sent, what happened, and Claude's review.
- [ ] `npm test`, `npm run build`, `npm run e2e` all pass. Commit.

### Task 10 (owner, with Claude): Solo check and final review — milestone, 2026-12-28

- [ ] Final whole-branch review: review package, a fresh reviewer on the most capable model, one fix pass, rulings and deferred minors in the ledger.
- [ ] Ask the owner to merge `plan-3-solo` into local `main`, and separately whether to redeploy. No push.
- [ ] The owner plays one solo round on the computer, with speech on, and says whether the bot's pings and voice helped. Record only what they say in `docs/PLAYTEST.md`.

## Who does what

| Task | Who | Why |
|---|---|---|
| 0–5, 8–9 | Claude Code | Simulation logic, the determinism proof, flow changes and the relay-quota rule need the context of Plans 1–2 |
| 6, 7 | Claude Agent in JetBrains Air (one prompt, after Task 5 lands) | Self-contained client work behind fixed interfaces, each with its own failing test |
| 10 | Owner + Claude Code | Merge, deploy and the solo check are the owner's calls |
