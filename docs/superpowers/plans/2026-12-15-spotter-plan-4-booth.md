# Spotter Plan 4: Leaderboard, Sound, Gamepad, Theme, Accessibility and Booth Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** By 2027-01-04 the round loop the spec describes is complete:

> join → play → replay → initials → leaderboard → back to attract mode

There is no staff action between pairs. The game also has sound made in code, plays with a gamepad as well as a keyboard, takes its colours and event name from one theme file, passes an accessibility check, and comes with short notes for running it at a booth.

**Architecture:**
- **Leaderboard and initials.** These are pure modules in `src/client/` with no DOM. The leaderboard sits behind a small storage adapter (`localStorage`, falling back to memory), and both modules are tested without a browser.
- **Results phase.** It gains stages (`replay` → `initials` → `score`) inside the existing `results` phase, so the protocol `Phase` does not change.
- **Sound.** Sound effects come from Web Audio oscillators. Each sound is a small recipe table. The cues come from the `WorldEvent`s that `stepWorld` already returns, plus pings and flow changes. One mute (key `M`) covers voice and effects.
- **Gamepad.** Gamepad input is a pure reader over a plain `{ axes, buttons }` snapshot. Button presses go through the Runner page's existing `pressKey(code)` path, so a pad does exactly what the keys do.
- **Theme.** One theme file feeds both the canvas palette and the CSS variables. A contrast test checks every shipped colour pair.
- **Unchanged.** The relay, the protocol and `src/sim/` do not change.

**Tech Stack:** As Plans 1–3. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-14-spotter-design.md`. The parts this plan implements:
- "How a round plays": initials and the leaderboard after the replay; the leaderboard in idle mode.
- Goal 1: no staff action between pairs.
- Goals 5–7: pair leaderboard; original sound synthesised in code; gamepad.
- "Decided shape": a per-device leaderboard with a staff reset; the theme file; accessibility.
- Anti-goal 4: nothing may break between pairs.
- "Done looks like" 2 and 5: booth build; README on how to run at a booth.

**Inputs:**
- `docs/PLAYTEST.md` §8: the owner played the Plan 3 build on the live site and reported that it runs fine. No details were given.
- The Plan 3 ledger defers these minors. This plan picks up the ones its tasks touch:
  - **M5** (B and M matched by `e.code`, so they fall on the wrong keys on AZERTY): Task 6 maps keys by `e.key` for letters.
  - **M6** (a callout keeps playing into results): Task 5 cancels speech on entering results.

**Not in this plan:**
- Gameplay tuning: sentry speed, lives, light radius, how often the bot pings "danger".
- A global or online leaderboard. The leaderboard is per device, per the spec.
- Phone-side sound or vibration. The phone page changes only its colours, which come from the theme.
- Booth hardening: hotspot scripts, wake lock over plain HTTP, a staff console. The spec rules these out.
- Video, Devpost and the AI write-up (Plan 5).

## Global Constraints

- Everything in Plans 1–3's Global Constraints still holds:
  - Round 90 s; 3 lives; at most 3 pings, each fading after 3 s; tap on a sentry = "danger", elsewhere = "go"; 60 Hz simulation; about 20 snapshots per second; the room code alphabet.
  - Original art only; no GRID data; no false claims.
  - The Co-Authored-By line on every commit.
  - `npm test`, `npm run build` and `npm run e2e` all pass before work is called done.
  - No deploy or push without the owner.
  - `src/sim/` stays pure.
  - The attract demo sends nothing to the relay and makes no sound.
- **Leaderboard data:** stores only 3 letters A–Z, a score, the mode (`duo` or `solo`) and a time stamp, and nothing else. It lives in the big screen's `localStorage` under the key `spotter.leaderboard.v1`. It is never sent to the relay or anywhere else.
- **Which rounds count:** solo rounds (with the bot Spotter) are listed apart from pairs and never mixed into the pairs list. Demo rounds are never recorded.
- **No staff action between pairs:** every stage of results ends on its own:
  - replay: 10 s;
  - initials: at most 20 s, then it is skipped without saving;
  - score board: 8 s;
  - then the lobby, which goes on into attract mode as before.
- **Staff reset** is the only reset: opening the big screen with `?resetLeaderboard=1` asks the browser's `confirm()` and, on yes, clears the board. Nothing in the lobby offers it.
- **Sound:** synthesised in code (oscillators and envelopes), never a sample file or recording. A missing or blocked `AudioContext` means silence, never an error. It starts only after a key or pad press. `M` (and the pad's Back/Select button) mutes voice and effects together. The demo is silent.
- **Theme:** `src/client/theme.ts` is the only place colours and the event name are set. The shipped theme has `eventName: null` and carries no third-party name or logo.
- **Accessibility floor:**
  - Text colours reach a WCAG contrast of at least 4.5:1 against the background.
  - Game marks (go, danger, core, sentry, runner) reach at least 3:1 against the floor.
  - Pings and sentries keep their distinct shapes.
  - Every spoken callout is also shown as text.
  - `prefers-reduced-motion: reduce` stops the core pulse.

## Review Focus

1. **A broken or unavailable `localStorage`:** private browsing, a full quota, a `SecurityError`, or corrupt JSON under the key. The game must still run, the board must work in memory for the session, and nothing may throw. (Task 1 tests a throwing storage and corrupt JSON.)
2. **Nobody at the keyboard when a pair qualifies.** The pair walked off, or a solo judge closed the laptop lid and came back. Initials must time out after 20 s, the score board must show, and the lobby must come back with no key pressed. A Space press during the replay must still skip only the replay, never save initials. (Task 3 flow tests and e2e.)
3. **Offensive initials on a public booth screen.** Three letters can spell slurs. A short blocklist turns a blocked entry into `???` on save. (Task 2 test with one listed entry.)
4. **Sound that piles up or never stops.** Many cores or pings in one tick, a tab hidden mid-round, or `M` pressed while a cue plays. Each cue is short (under 0.6 s), at most one cue of each kind starts per tick, and muting stops new cues. (Task 5 tests with a fake `AudioContext`.)
5. **A gamepad that connects or disconnects mid-round, or several pads at once.** The pad must never be the only way to stop the Runner: keyboard input wins when non-zero. A pad unplugged while a direction is held must not leave the Runner walking. Only the first connected pad is read. (Task 6 tests on the pure reader; e2e with a stubbed `navigator.getGamepads`.)

---

### Task 0: Open the Plan 4 branch (Claude Code)

- [ ] Create branch `plan-4-booth` from `plan-3-solo`, which is `main` plus this plan document. Add "Plan 4: `plan-4-booth`" to the branch line in `AGENTS.md`.
- [ ] Commit: `Plan 4 branch`.

### Task 1: Leaderboard store (Claude Code)

**Files:** Create `src/client/leaderboard.ts`. Test `tests/client/leaderboard.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export type BoardMode = 'duo' | 'solo';
  export interface BoardEntry { initials: string; score: number; mode: BoardMode; at: number }
  export const BOARD_KEY = 'spotter.leaderboard.v1';
  export const BOARD_KEEP = 10;   // entries kept per mode
  export const BOARD_SHOW = 5;    // rows shown per mode
  export interface BoardStorage { get(): string | null; set(v: string): void; clear(): void }
  export function localBoardStorage(ls: Storage | undefined): BoardStorage;  // falls back to memory on any error
  export interface Board { entries(mode: BoardMode): BoardEntry[]; qualifies(mode: BoardMode, score: number): boolean;
    add(e: BoardEntry): number /* 0-based rank in its mode */; reset(): void }
  export function createBoard(storage: BoardStorage): Board;
  ```
- **Rules:**
  - Each mode's list is sorted by score, highest first.
  - On equal scores the earlier `at` ranks higher.
  - Each list is trimmed to `BOARD_KEEP`.
  - `qualifies` is true when `score ≥ 1` and the score would make the trimmed list.
  - Malformed entries in stored JSON are dropped. Corrupt JSON reads as an empty board.

- [ ] **Failing tests:**
  - Sorting and the tie rule.
  - Trimming to 10 per mode.
  - Duo and solo kept apart.
  - `qualifies` for 0, for a score below the 10th, and for one above it.
  - `add` returns the rank.
  - A round trip through a fake storage gives the same board.
  - Corrupt JSON reads as an empty board.
  - An entry with initials `"ab1"` or a negative score is dropped on load.
  - A storage whose `get` and `set` throw works in memory and never throws.
  - `reset` empties the board and the storage.
- [ ] Run, see them fail, implement, see them pass. Commit: `Leaderboard store: per device, pairs and solo apart, survives broken storage`.

### Task 2: Initials entry model (Claude Code)

**Files:** Create `src/client/initials.ts`. Test `tests/client/initials.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export interface InitialsState { letters: [number, number, number]; pos: 0 | 1 | 2; done: boolean }  // letters: 0–25
  export type InitialsInput = 'up' | 'down' | 'left' | 'right' | 'confirm';
  export function initialInitials(): InitialsState;            // "AAA", pos 0
  export function initialsEvent(s: InitialsState, i: InitialsInput): InitialsState;
  export function initialsText(s: InitialsState): string;      // "ABC"
  export function safeInitials(text: string): string;          // blocked → "???"
  ```
- **Rules:**
  - `up` and `down` cycle the letter at `pos`, wrapping: `up` goes A→B; `down` goes A→Z.
  - `left` and `right` move `pos` and clamp at the ends.
  - `confirm` moves to the next letter. On the last letter it sets `done`.
  - Once `done`, nothing changes the state.
  - Arcade style on purpose: the same five inputs work on a keyboard and a pad, and typed letters are not read, because W/A/S/D are also the move keys.
  - `safeInitials` checks a short `BLOCKED_INITIALS` list kept in the module, matched without regard to case.

- [ ] **Failing tests:**
  - Wrapping on `up` and `down`.
  - Clamping on `left` and `right`.
  - Three `confirm`s set `done` with `"AAA"`.
  - Inputs after `done` change nothing.
  - `initialsText` gives the letters.
  - `safeInitials` turns one listed entry into `???` and passes `"ABC"` through.
- [ ] Run, see them fail, implement, see them pass. Commit: `Initials entry: arcade-style, works the same on keys and pad`.

### Task 3: Results stages, initials and leaderboard on the big screen (Claude Code)

**Files:**
- Modify `src/client/flow.ts`, `src/client/runner/main.ts`, `index.html`.
- Tests: `tests/client/flow.test.ts` and `e2e/leaderboard.spec.ts` (new; add it to both Playwright projects in `playwright.config.ts`).

**Interfaces:**
- Consumes Tasks 1 and 2.
- Produces, in `flow.ts`:
  ```ts
  export const INITIALS_SECONDS = 20;
  export type ResultsStage = 'replay' | 'initials' | 'score';
  // FlowState gains: stage: ResultsStage | null (null outside results); stageTime: number; qualifies: boolean
  // FlowEvent changes: { type: 'world-over'; qualifies: boolean }; adds { type: 'initials-done' }
  ```

**Flow rules (the results phase only; all other phases unchanged):**
- Entering results sets `stage` to `replay`.
- `replay` ends at `REPLAY_SECONDS`, or on `start`. It then goes to `initials` if `qualifies`, else to `score`.
- `initials` ends on `initials-done` or at `INITIALS_SECONDS`, and goes to `score`. `start` is ignored by the flow in this stage, because Space confirms a letter.
- `score` ends at `RESULTS_SECONDS`, or on `start`, and goes to the lobby.
- A round that does not qualify therefore still lasts 18 s.

**Runner page:**
- **Board and save rules:**
  - It holds a `Board` built on `localBoardStorage(window.localStorage)`.
  - On `world-over` it passes `qualifies = board.qualifies(flow.mode, world.score)`. A demo world never reaches the flow, so a demo round can never be recorded.
  - On `initials-done` it saves `safeInitials(text)` with the round's score and mode.
- **Keys during `initials`:** these are handled inside the page's `pressKey(code, repeat)`, which Task 6 reuses for the pad. Enter and Escape are added to `RUNNER_KEYS` in `keyRelay.ts`, so a one-computer Spotter window passes them on.
  - Up/W → `up`; Down/S → `down`; Left/A → `left`; Right/D → `right`; Space or Enter → `confirm`.
  - Escape skips to `score` without saving.
- **The initials panel** (`data-testid="initials"`): "New high score!", the three letters with the current one marked, and "↑↓ letter · ←→ move · Space next".
- **The score panel** shows the reason and score as now, plus the mode's top 5 (`data-testid="board-duo"` or `"board-solo"`):
  - The new row is highlighted (`data-testid="board-new"`).
  - When that row ranks 6–10 it is shown below the top 5.
- **The lobby** shows both lists, headed "Pairs" and "Solo with bot", each top 5. An empty list says "No scores yet".
- **Staff reset:** `?resetLeaderboard=1` calls `confirm('Clear the leaderboard on this screen?')`. On yes it calls `board.reset()`. In both cases it removes the parameter with `history.replaceState`.

- [ ] **Failing flow tests (rewrite the existing results tests to the stages):**
  - Not qualifying: replay 10 s, then score 8 s, then lobby (18 s).
  - Qualifying: replay, then initials. `start` in initials changes nothing. `initials-done` goes to score.
  - The initials timeout at 20 s goes to score.
  - `start` during replay skips only the replay, into initials when qualifying.
  - `start` in score goes to the lobby.
  - Outside results, `stage` is null.
- [ ] **Failing e2e** (solo rounds with `?roundSeconds=4&seed=…`, using the debug hook):
  - A round with a score ≥ 1 shows the initials panel. Up, Space ×3 gives "BAA" in the board with the new row highlighted. After a reload the lobby lists it under "Solo with bot".
  - A qualifying round with no key pressed returns to the lobby within 10 + 20 + 8 s plus a margin, and saves nothing.
  - `?resetLeaderboard=1` with the dialog accepted leaves "No scores yet" under both headings.
  - To get a score ≥ 1, place the Runner on a core through the debug hook (`__spotter.world()`), as `solo.spec` already does for taps. Record this in the ledger as a test aid.
- [ ] Run, see them fail, implement, see them pass, run `npm test` and the e2e file. Commit: `After the replay: initials, then the leaderboard; the lobby shows pairs and solo`.

### Task 4: Theme file and accessibility pass (Claude Code)

**Files:**
- Create `src/client/theme.ts`.
- Modify `src/client/draw.ts`, `src/client/runner/main.ts`, `src/client/spotter/main.ts`, `index.html`, `spotter.html`.
- Tests: `tests/client/theme.test.ts` and an addition to `e2e/solo.spec.ts`.

**Interfaces:**
```ts
export interface Theme { eventName: string | null; colors: Record<'bg' | 'floor' | 'grid' | 'wall' | 'wallEdge' | 'runner' |
  'runnerRing' | 'frozen' | 'sentry' | 'sentryEye' | 'core' | 'go' | 'danger' | 'text' | 'dim', string> }  // '#rrggbb'
export const THEME: Theme;   // today's PALETTE values, eventName null
export function contrastRatio(a: string, b: string): number;   // WCAG 2 relative luminance
export function applyTheme(root: HTMLElement, t: Theme): void; // sets --bg, --text, --dim, --go, --core, --danger …
```

**Behaviour:**
- **Palette:** `PALETTE` in `draw.ts` is built from `THEME.colors`. The `cone` colour is `sentry` at alpha 0.22. Both pages call `applyTheme(document.documentElement, THEME)` at start.
- **Event name:** when `eventName` is set, it shows above the lobby heading (`data-testid="event-name"`) and in `document.title`.
- **Callout captions:** in solo `playing`, the bot's callout is shown as large text in the HUD (`data-testid="callout"`) for 1.2 s. This happens even when muted, because a loud booth or a deaf player needs the words on screen.
- **Reduced motion:** `prefers-reduced-motion: reduce` draws cores without the pulse.
- **Screen readers:** the lobby status and the results reason get `aria-live="polite"`.

- [ ] **Failing tests:**
  - `contrastRatio('#000000', '#ffffff')` is 21 (within 0.01).
  - Equal colours give 1.
  - Every `THEME.colors` value matches `#rrggbb`.
  - `text` and `dim` are at least 4.5 against `bg`.
  - `go`, `danger`, `core`, `sentry` and `runner` are at least 3 against `floor`.
  - e2e: in a solo round the callout caption appears with one of the callout words.
  - If a shipped colour fails a contrast test, the colour is changed, not the test. Record the change and its ratios in the ledger.
- [ ] Run, see them fail, implement, see them pass. Commit: `Theme file, contrast checks, spoken callouts shown as text`.

### Task 5: Sound effects synthesised in code (Air)

**Files:** Create `src/client/sfx.ts`. Modify `src/client/runner/main.ts`, `index.html`. Test `tests/client/sfx.test.ts`.

**Interfaces:**
```ts
export type Cue = 'count' | 'go' | 'core' | 'spotted' | 'ping-go' | 'ping-danger' | 'end';
export interface Note { freq: number; type: OscillatorType; start: number; dur: number; gain: number }  // seconds, 0–1
export const CUE_NOTES: Record<Cue, Note[]>;   // every cue ends within 0.6 s
export interface Sfx { play(c: Cue): void; unlock(): void; setMuted(m: boolean): void; muted(): boolean }
export function createSfx(make: (() => AudioContext) | undefined): Sfx;
```

**Behaviour:**
- **Unlocking audio:** `unlock()` makes the `AudioContext` on the first key or pad press and resumes it. Before that, `play` does nothing.
- **Never throws:** every Web Audio call is in try/catch.
- **One cue per tick:** `play` starts at most one cue of a kind per 50 ms.
- **Master volume:** one gain node at 0.3.
- **Muting:** `M` mutes both voice and effects. The lobby line says "M mutes sound".
- **Speech and results:** entering results cancels any line still being spoken (Plan 3 minor M6).
- **Cues on the Runner page:**
  - `count` on each countdown second.
  - `go` on entering `playing`.
  - `core` and `spotted` from the `WorldEvent`s `stepWorld` returns.
  - `ping-go` or `ping-danger` on each ping that `tapAt` adds.
  - `end` on entering results.
- **Never in the demo:** the demo world's events are not played.

- [ ] **Failing tests** (fake `AudioContext` that records oscillators):
  - Before `unlock`, nothing plays.
  - After it, `core` makes the notes in `CUE_NOTES.core`.
  - Muted, nothing plays.
  - Two `core` cues 10 ms apart start once.
  - `make` undefined, or a throwing `make`, `resume` or `createOscillator`: no throw.
  - Every cue's notes end by 0.6 s.
- [ ] Run, see them fail, implement, see them pass. Commit, with the prompt saved first in `docs/air/PROMPTS.md`.

### Task 6: Gamepad (Air)

**Files:** Create `src/client/gamepad.ts`. Modify `src/client/runner/main.ts`, `index.html`. Tests: `tests/client/gamepad.test.ts`, and `e2e/gamepad.spec.ts` (new; add it to both Playwright projects).

**Interfaces:**
```ts
export interface PadSnapshot { axes: readonly number[]; buttons: readonly boolean[] }   // standard mapping
export const PAD_DEADZONE = 0.25;
export function firstPad(pads: readonly (Gamepad | null)[]): PadSnapshot | null;
export function readPad(p: PadSnapshot | null): RunnerInput;   // left stick past the deadzone, d-pad (12–15) wins; length ≤ 1
export type PadPress = 'Space' | 'KeyB' | 'KeyM' | 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Escape';
export function padPresses(prev: PadSnapshot | null, now: PadSnapshot | null): PadPress[];  // rising edges only
```

**Button map (standard layout):**
- 0 (south: A or ✕) and 9 (Start) → `Space`.
- 1 (east: B or ○) → `KeyB`. On an Xbox-style pad this is the button labelled B, matching "Press B".
- 8 (Back/Select) → `KeyM`.
- D-pad 12–15, or the stick crossing 0.6 → arrows. These are used for initials.
- 3 (north) → `Escape`.

**Runner page:**
- **Polling:** each tick it reads `firstPad(navigator.getGamepads?.() ?? [])`.
- **Movement:** keyboard input when it is non-zero, else `readPad`.
- **Presses:** each `padPresses` entry goes through the existing `pressKey(code, false)`, so a pad press also ends the attract demo and unlocks sound.
- **Unplugged pad:** a pad that disappears gives `null`, so the Runner stops.
- **Key letters:** `B` and `M` are matched by `e.key` (any case) and passed to `pressKey` as `KeyB` and `KeyM`, so they follow the label on the key on any keyboard layout (Plan 3 minor M5). Movement stays on `e.code`.
- **Lobby help line:** "Gamepad: stick or d-pad to move · A to start · B for solo".

- [ ] **Failing tests:**
  - Deadzone: 0.2 reads as 0.
  - The d-pad wins over the stick.
  - Diagonal length is at most 1.
  - `firstPad` skips nulls and disconnected pads.
  - Rising edges only.
  - Button 1 gives `KeyB`, button 8 gives `KeyM`.
  - `null` gives no presses and zero input.
  - e2e with `page.addInitScript` stubbing `navigator.getGamepads`:
    - button 1 starts a solo round;
    - the stick moves the Runner;
    - removing the pad mid-move stops it.
- [ ] Run, see them fail, implement, see them pass. Commit, with the prompt saved first in `docs/air/PROMPTS.md`.

### Task 7: Booth notes and docs (Claude Code)

**Files:** Create `docs/BOOTH.md`. Modify `README.md`, `AGENTS.md`, `docs/air/PROMPTS.md`, `docs/PLAYTEST.md`.

- [ ] **`docs/BOOTH.md`**, at most one screen. It is a thin, documented deliverable per the spec, and it claims no booth run that did not happen:
  - what to bring: a laptop, a big screen, an optional gamepad, and Wi-Fi or the laptop's hotspot;
  - the one command (`npm run dev`), the firewall rule, and the hotspot fallback, pointing to the README rather than repeating it;
  - full screen with F11;
  - what the lobby and attract mode do on their own;
  - the staff reset URL;
  - the 10-second pitch: "You can't see. They can. Talk.";
  - what is not covered: wake lock over plain HTTP, a staff console.
- [ ] **README:** describe the leaderboard (per screen, initials only), sound and `M`, the gamepad, the theme file, and add a link to `docs/BOOTH.md`. **AGENTS.md:** update the layout row for the new `src/client` files if needed.
- [ ] **Air log:** add the sixth prompt's "What happened" note and Claude Code's review. **PLAYTEST:** nothing new unless a person played. If the owner plays before this task, record only what they report.
- [ ] Run the full suite. Commit: `Booth notes; docs for the leaderboard, sound, gamepad and theme`.

### Task 8: Final review and the owner's check (Claude Code and owner)

- [ ] Run the whole-branch review: review-package, then a fresh reviewer on the most capable model with this plan's Review Focus, then one fix pass.
- [ ] Ask the owner, separately:
  - whether to merge `plan-4-booth` into `main`;
  - whether to redeploy.
  No push.
- [ ] **Owner check:** with sound on, play one solo round, enter initials, and see the lobby list it. If a gamepad is at hand, play one round with it. Record only what the owner reports.

## Self-review notes

- **Spec coverage:**
  - Initials and leaderboard (Tasks 1–3); attract mode showing the leaderboard (Task 3 lobby lists, under the existing demo); no staff action (Task 3 timeouts).
  - Sound (Task 5); gamepad (Task 6); theme (Task 4); accessibility (Task 4); booth notes (Task 7).
  - "Sentries get faster and more numerous" already exists in `world.ts` (`SENTRY_SPEED_END`, `JOIN_AT`), so no task.
- **Air split:** Tasks 5 and 6 go to Air. They touch `runner/main.ts` after Claude Code's Tasks 3 and 4, so the work is sequential and there are no two writers on one file.
