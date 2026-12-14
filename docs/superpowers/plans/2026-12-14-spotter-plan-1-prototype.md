# Spotter Plan 1: One-Machine Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable prototype by 2026-12-21: a Runner page and a Spotter page, joined through a local relay by room code, playing a full 90-second round (move, sentries, cores, lives, pings, results), so the owner can decide whether the core is fun before more is built.

**Architecture:** The Runner page (big screen) runs an authoritative, deterministic simulation at a fixed 60 Hz tick from a seed. The Spotter page rebuilds the same arena from the seed, receives compact snapshots about 20 times a second, and sends taps; the Runner turns taps into pings. A tiny Node WebSocket relay pairs the two pages by a 4-character room code and only forwards messages; its room logic is transport-free so Plan 2 can reuse it in a hosted relay.

**Tech Stack:** TypeScript (strict), Vite (multi-page), HTML Canvas 2D, Node 24, `ws`, `tsx`, Vitest, Playwright. Edited in JetBrains Rider.

**Spec:** `docs/superpowers/specs/2026-12-14-spotter-design.md`

## Roadmap (later plans, written after this one lands and the fun check is done)

| Plan | Due | Scope |
|---|---|---|
| 1 (this) | 2026-12-21 | One-machine prototype, LAN play, fun check |
| 2 | 2026-12-28 | QR join, hosted relay (Cloudflare Worker + Durable Object reusing `RoomRegistry`), phone polish (portrait, wake, reconnect) |
| 3 | 2026-12-28 | Bot Spotter: solo mode with pings and speech callouts; attract-mode demo loop; end-of-round replay |
| 4 | 2027-01-04 | Leaderboard (3-letter initials), synthesised sound, gamepad, theme file, accessibility pass, one-command booth mode serving the build |
| 5 | 2027-01-10 | README, AI_SHOWCASE.md, Air log, video script, Devpost draft |

## Global Constraints

- Round length 90 seconds; 3 lives; at most 3 live pings, each fades after 3 seconds; tap on a sentry = "danger", tap elsewhere = "go".
- Snapshots about 20 per second; simulation fixed 60 Hz tick; seeded random so a round is reproducible.
- Room code: 4 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- Target: a ping visible on the Runner screen within 150 ms on the same Wi-Fi.
- Original look and sound only: no Riot, Cloud9 or other third-party art, music, characters or logos; no copied look of a known game.
- No GRID or other match data anywhere.
- Leaderboard (later plan) stores only 3-letter initials and scores.
- Never claim a test, playtest or tool that did not happen, in code comments, docs or commit messages.
- Push to GitHub and create hosting accounts only when the owner says so.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` when Claude wrote it; Air commits follow the owner's Air prompt.
- Before calling work done: `npm test`, `npm run build` and `npm run e2e` pass.

## Review Focus

1. Spotter page closed or phone locked mid-round: the round keeps running, the Runner screen shows "Spotter disconnected", and opening the Spotter link again rejoins the same room. (Task 7 rejoin test, Task 8 flow test, Task 10 e2e.)
2. A second phone opens the same room link: it gets a clear "room full" message and the first Spotter is not kicked. (Task 7.)
3. Runner tab hidden or throttled, then shown again: the simulation does not jump a whole second at once; frame time is clamped to 0.25 s. (Task 8 fixed-step test.)
4. Malformed, oversized or non-JSON message sent to the relay: dropped with an error reply, relay and other rooms keep working. (Task 6 parse tests, Task 7 relay test.)
5. Phone in portrait vs landscape, any size: the whole arena fits on screen and a tap lands where the finger was; taps outside the arena are ignored. (Task 9 transform tests.)

---

### Task 0 (owner): Install Rider

- [ ] Install JetBrains Rider through JetBrains Toolbox (the All Products Pack licence covers it) and sign in with the JetBrains account. Nothing to commit. Claude Code can do Task 1 before this is done; Air tasks need it.

### Task 1: Project skeleton and seeded random

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `.gitignore`, `.gitattributes`, `index.html`, `spotter.html`, `AGENTS.md`, `README.md`, `LICENSE` (MIT, Claude's call)
- Create: `src/sim/rng.ts`
- Test: `tests/sim/rng.test.ts`

**Interfaces:**
- Produces: `createRng(seed: number): Rng` where `type Rng = () => number` returns floats in `[0, 1)` (mulberry32). `pick<T>(rng: Rng, items: readonly T[]): T`.
- Produces: npm scripts `test` (`vitest run`), `build` (`tsc --noEmit && vite build`), `dev` (Task 10), `e2e` (Task 10).

- [ ] **Step 1:** Create the skeleton. `package.json` with `"type": "module"`, devDependencies `typescript`, `vite`, `vitest`, `tsx`, `ws`, `@types/ws`, `@types/node`, `@playwright/test`. `tsconfig.json` strict, `"module": "ESNext"`, `"moduleResolution": "Bundler"`, includes `src`, `server`, `tests`, `scripts`. `vite.config.ts` multi-page input `index.html` and `spotter.html`, `server.host: true` (LAN). `.gitignore`: `node_modules/`, `dist/`, `test-results/`, `playwright-report/`, `.env*`, `.idea/workspace.xml`, `.idea/usage.statistics.xml`, `.idea/shelf/`. `.gitattributes`: `* text=auto eol=lf`. `AGENTS.md`: the Global Constraints above as rules, plus "save every Air prompt word for word in `docs/air/PROMPTS.md`". `README.md`: one paragraph on the game and `npm install` / `npm run dev`.
- [ ] **Step 2: Write the failing test**

```ts
import { createRng, pick } from '../../src/sim/rng';
test('same seed gives the same sequence', () => {
  const a = createRng(42), b = createRng(42);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});
test('values are in [0, 1) and seeds differ', () => {
  const r = createRng(1);
  for (let i = 0; i < 1000; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  expect(createRng(1)()).not.toEqual(createRng(2)());
});
test('pick returns an element of the list', () => {
  expect(['a', 'b', 'c']).toContain(pick(createRng(3), ['a', 'b', 'c']));
});
```

- [ ] **Step 3:** `npm install`, then `npx vitest run tests/sim/rng.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 4:** Implement `createRng` and `pick` in `src/sim/rng.ts`.
- [ ] **Step 5:** `npm test` and `npm run build`. Expected: PASS, build succeeds (pages may be empty).
- [ ] **Step 6:** Commit all files from this task (not `node_modules`), message `Skeleton: Vite + TypeScript + Vitest, seeded random`.

### Task 2: Geometry

**Files:**
- Create: `src/sim/geometry.ts`
- Test: `tests/sim/geometry.test.ts`

**Interfaces:**
- Produces: `type Vec = { x: number; y: number }`, `type Rect = { x: number; y: number; w: number; h: number }` (x, y = top-left).
- Produces: `dist(a: Vec, b: Vec): number`, `circleHitsRect(c: Vec, r: number, rect: Rect): boolean`, `moveCircle(pos: Vec, radius: number, delta: Vec, walls: readonly Rect[]): Vec` (moves x then y, resolving each axis; sub-steps when `|delta| > radius / 2` so nothing tunnels), `segmentHitsRect(a: Vec, b: Vec, rect: Rect): boolean`, `hasLineOfSight(a: Vec, b: Vec, walls: readonly Rect[]): boolean`, `angleDiff(a: number, b: number): number` (smallest absolute difference in radians, in `[0, π]`).

- [ ] **Step 1: Write the failing tests**

```ts
const wall = { x: 100, y: 0, w: 20, h: 200 };
test('moveCircle stops at a wall and keeps sliding along it', () => {
  const p = moveCircle({ x: 80, y: 50 }, 12, { x: 30, y: 10 }, [wall]);
  expect(p.x).toBeLessThanOrEqual(100 - 12);
  expect(p.y).toBeCloseTo(60);
});
test('moveCircle does not tunnel through a thin wall on a large delta', () => {
  const p = moveCircle({ x: 80, y: 50 }, 12, { x: 200, y: 0 }, [wall]);
  expect(p.x).toBeLessThanOrEqual(88);
});
test('line of sight is blocked by a wall and clear around it', () => {
  expect(hasLineOfSight({ x: 50, y: 100 }, { x: 200, y: 100 }, [wall])).toBe(false);
  expect(hasLineOfSight({ x: 50, y: 250 }, { x: 200, y: 250 }, [wall])).toBe(true);
});
test('angleDiff wraps around', () => {
  expect(angleDiff(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(0.2);
});
```

- [ ] **Step 2:** `npx vitest run tests/sim/geometry.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the functions in `src/sim/geometry.ts` (segment vs rect: Liang–Barsky clip).
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `Geometry: movement against walls and line of sight`.

### Task 3: Arenas and round setup

**Files:**
- Create: `src/sim/arenas.ts`, `src/sim/round.ts`
- Test: `tests/sim/arenas.test.ts`, `tests/helpers/reach.ts`

**Interfaces:**
- Consumes: `Vec`, `Rect`, `circleHitsRect`, `hasLineOfSight` (Task 2); `createRng`, `pick` (Task 1).
- Produces: `ARENA_W = 1600`, `ARENA_H = 900`, `RUNNER_RADIUS = 12` (in `src/sim/constants.ts`, created here; later tasks add to it).
- Produces: `interface ArenaLayout { name: string; walls: Rect[]; spawn: Vec; sentryRoutes: Vec[][]; coreSpots: Vec[] }` and `LAYOUTS: readonly ArenaLayout[]` with exactly 3 original layouts. Each has border walls, at least 4 sentry routes (closed loops of waypoints), and at least 12 core spots.
- Produces: `interface RoundSetup { seed: number; layoutIndex: number; layout: ArenaLayout }` and `buildRound(seed: number): RoundSetup` (layout chosen by `createRng(seed)`; `layout` is a deep copy, so a round or a test may change it without touching `LAYOUTS`).

- [ ] **Step 1: Write the failing tests.** `tests/helpers/reach.ts` exports `reachable(layout, from: Vec, to: Vec): boolean`: flood fill on a 10-unit grid where a cell is open if a circle of `RUNNER_RADIUS` at its centre hits no wall.

```ts
test.each(LAYOUTS.map((l, i) => [i, l] as const))('layout %i is sound', (_i, l) => {
  expect(l.walls.some(w => circleHitsRect(l.spawn, RUNNER_RADIUS, w))).toBe(false);
  for (const c of l.coreSpots) expect(reachable(l, l.spawn, c)).toBe(true);
  expect(l.sentryRoutes.length).toBeGreaterThanOrEqual(4);
  expect(l.coreSpots.length).toBeGreaterThanOrEqual(12);
  for (const route of l.sentryRoutes)
    route.forEach((p, k) => expect(hasLineOfSight(p, route[(k + 1) % route.length], l.walls)).toBe(true));
});
test('buildRound is deterministic and uses more than one layout', () => {
  expect(buildRound(7)).toEqual(buildRound(7));
  expect(new Set([...Array(20).keys()].map(s => buildRound(s).layoutIndex)).size).toBeGreaterThan(1);
});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Write the 3 layouts in `src/sim/arenas.ts` (original shapes: rooms, corridors, pillars; no real-world or game map), `buildRound` in `src/sim/round.ts`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `Arenas: three layouts and seeded round setup`.

### Task 4: World simulation

**Files:**
- Create: `src/sim/world.ts`
- Modify: `src/sim/constants.ts`
- Test: `tests/sim/world.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces constants: `ROUND_SECONDS = 90`, `LIVES = 3`, `TICK = 1 / 60`, `RUNNER_SPEED = 220`, `LIGHT_RADIUS = 140`, `CORE_RADIUS = 24`, `CORES_LIVE = 3`, `CORE_MIN_RESPAWN_DIST = 300`, `FREEZE_SECONDS = 1.5` (Claude's call for "freezes briefly"), `SENTRY_SPEED = 90`, `SENTRY_RANGE = 220`, `SENTRY_CONE = (70 * Math.PI) / 180`, `SENTRY_SPEED_END = 1.5`.
- Produces: `interface RunnerInput { x: number; y: number }` (each in `[-1, 1]`).
- Produces: `interface Sentry { pos: Vec; facing: number; route: number; next: number }`, `interface World { setup: RoundSetup; roundSeconds: number; timeLeft: number; lives: number; score: number; runner: { pos: Vec; frozenFor: number }; sentries: Sentry[]; cores: Vec[]; pings: Ping[]; over: null | 'time' | 'lives'; rng: Rng }`, and the ping types used by Task 5: `type PingKind = 'go' | 'danger'`, `interface Ping { pos: Vec; kind: PingKind; age: number }` (pings start empty).
- Produces: `type WorldEvent = { type: 'core'; at: Vec } | { type: 'spotted'; by: number } | { type: 'over'; reason: 'time' | 'lives' }`.
- Produces: `createWorld(setup: RoundSetup, opts?: { roundSeconds?: number }): World` and `stepWorld(w: World, input: RunnerInput, dt: number): WorldEvent[]` (mutates `w`).

Rules: sentries 1 and 2 (routes 0, 1) from the start; route 2 joins when `timeLeft <= 60`, route 3 when `timeLeft <= 30` (scaled to `roundSeconds` by the same fractions 2/3 and 1/3). Sentry speed scales linearly from 1.0 to `SENTRY_SPEED_END` over the round; facing is the direction of travel. A sentry sees the runner when distance ≤ `SENTRY_RANGE`, `angleDiff(facing, angle to runner) ≤ SENTRY_CONE / 2` and line of sight is clear. Seen while not frozen: lose a life, freeze for `FREEZE_SECONDS` (input ignored, cannot be seen again while frozen). A collected core is replaced by a random core spot at least `CORE_MIN_RESPAWN_DIST` from the runner and not already live. After `over` is set, `stepWorld` returns `[]` and changes nothing.

- [ ] **Step 1: Write the failing tests** (tests place the runner and sentries by writing `w.runner.pos` and `w.sentries[i]` directly):

```ts
test('collecting a core scores and keeps 3 cores, the new one far away', () => {
  const w = createWorld(buildRound(1)); w.runner.pos = { ...w.cores[0] };
  const ev = stepWorld(w, { x: 0, y: 0 }, TICK);
  expect(w.score).toBe(1); expect(ev[0].type).toBe('core'); expect(w.cores).toHaveLength(3);
  expect(dist(w.cores[2], w.runner.pos)).toBeGreaterThanOrEqual(300);
});
test('a sentry facing the runner in range and sight costs one life and freezes', () => { /* lives 3 -> 2, frozenFor 1.5, 'spotted' event; second step: no new event */ });
test('a wall between sentry and runner blocks sight', () => { /* lives stay 3 */ });
test('a runner behind the sentry is not seen', () => { /* outside cone, lives stay 3 */ });
test('a frozen runner ignores input', () => { /* position unchanged after a step with input {x:1,y:0} */ });
test('time running out ends the round once', () => {
  const w = createWorld(buildRound(2), { roundSeconds: 1 });
  const events = [...Array(61)].flatMap(() => stepWorld(w, { x: 0, y: 0 }, TICK));
  expect(w.over).toBe('time'); expect(events.filter(e => e.type === 'over')).toHaveLength(1);
  expect(stepWorld(w, { x: 1, y: 0 }, TICK)).toEqual([]);
});
test('losing the last life ends the round with reason lives', () => { /* lives 1, get spotted -> over 'lives' */ });
test('sentries join at two thirds and one third of the time', () => {
  const w = createWorld(buildRound(3), { roundSeconds: 9 });
  expect(w.sentries).toHaveLength(2);
  for (let i = 0; i < 3 * 60 + 1; i++) stepWorld(w, { x: 0, y: 0 }, TICK); expect(w.sentries).toHaveLength(3);
  for (let i = 0; i < 3 * 60; i++) stepWorld(w, { x: 0, y: 0 }, TICK); expect(w.sentries).toHaveLength(4);
});
```

For the sight tests, hold a sentry still by pushing a one-point route onto `w.setup.layout.sentryRoutes` and pointing the sentry at it. Clear `w.setup.layout.walls` first and add only the walls a test needs, so no test depends on a layout's exact geometry.

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `createWorld` and `stepWorld`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `World: movement, sentries, cores, lives, timer`.

### Task 5: Pings

**Files:**
- Create: `src/sim/pings.ts`
- Modify: `src/sim/world.ts` (call `agePings` inside `stepWorld`, also while frozen), `src/sim/constants.ts`
- Test: `tests/sim/pings.test.ts`

**Interfaces:**
- Produces constants: `PING_MAX = 3`, `PING_LIFETIME = 3`, `PING_DANGER_RADIUS = 40`.
- Consumes: `World`, `Ping`, `PingKind` (Task 4).
- Produces: `classifyTap(w: World, at: Vec): PingKind`, `addPing(w: World, at: Vec): Ping` (clamps `at` into the arena; drops the oldest when `PING_MAX` are live), `agePings(w: World, dt: number): void` (removes pings with `age >= PING_LIFETIME`).

- [ ] **Step 1: Write the failing tests**

```ts
test('tap near a sentry is danger, elsewhere go', () => {
  const w = createWorld(buildRound(4)); const s = w.sentries[0].pos;
  expect(classifyTap(w, { x: s.x + 30, y: s.y })).toBe('danger');
  expect(classifyTap(w, { x: s.x + 200, y: s.y + 200 })).toBe('go');
});
test('at most 3 pings; the oldest goes first', () => {
  const w = createWorld(buildRound(4));
  [1, 2, 3, 4].forEach(i => addPing(w, { x: 100 * i, y: 450 }));
  expect(w.pings.map(p => p.pos.x)).toEqual([200, 300, 400]);
});
test('pings fade after 3 seconds, also while the round runs', () => {
  const w = createWorld(buildRound(4)); addPing(w, { x: 800, y: 450 });
  for (let i = 0; i < 179; i++) stepWorld(w, { x: 0, y: 0 }, TICK); expect(w.pings).toHaveLength(1);
  stepWorld(w, { x: 0, y: 0 }, TICK); stepWorld(w, { x: 0, y: 0 }, TICK); expect(w.pings).toHaveLength(0);
});
test('a tap outside the arena is clamped inside', () => {
  const w = createWorld(buildRound(4)); const p = addPing(w, { x: -50, y: 2000 });
  expect(p.pos).toEqual({ x: 0, y: 900 });
});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run all tests. Expected: PASS.
- [ ] **Step 5:** Commit `Pings: go and danger, three live, fade after three seconds`.

### Task 6: Message protocol and snapshots

**Files:**
- Create: `src/net/protocol.ts`, `src/net/snapshot.ts`, `src/net/roomCode.ts`
- Test: `tests/net/protocol.test.ts`

**Interfaces:**
- Produces: `ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'`, `makeRoomCode(rng: Rng): string`, `isRoomCode(s: string): boolean`.
- Produces: `MAX_MESSAGE_BYTES = 4096`, `type Role = 'host' | 'spotter'`, `type Phase = 'lobby' | 'countdown' | 'playing' | 'results'`.
- Produces message types:
  `JoinMsg = { type: 'join'; room: string; role: Role }`;
  `RelayMsg = { type: 'joined'; role: Role } | { type: 'error'; reason: 'room-taken' | 'room-full' | 'no-host' | 'bad-message' } | { type: 'peer'; role: Role; connected: boolean }`;
  `HostMsg = { type: 'round'; seed: number; phase: Phase; roundSeconds: number } | { type: 'snap'; s: Snapshot }`;
  `SpotterMsg = { type: 'tap'; x: number; y: number }`;
  `AnyMsg = JoinMsg | RelayMsg | HostMsg | SpotterMsg`.
- Produces: `parseMessage(raw: string): AnyMsg | null` (null for non-JSON, over `MAX_MESSAGE_BYTES`, unknown `type`, missing or non-finite numbers, bad room code, bad role or phase).
- Produces: `interface Snapshot { t: number; lives: number; score: number; r: [number, number]; f: 0 | 1; sn: [number, number, number][]; c: [number, number][]; p: [number, number, 0 | 1, number][] }` (time left in tenths of a second; runner position; frozen flag; sentries x, y, facing in centi-radians; cores; pings x, y, kind 0 = go 1 = danger, age in tenths). All values integers. `toSnapshot(w: World): Snapshot`.

- [ ] **Step 1: Write the failing tests**

```ts
test('room codes use only the alphabet and are 4 long', () => {
  const r = createRng(9);
  for (let i = 0; i < 100; i++) expect(isRoomCode(makeRoomCode(r))).toBe(true);
  expect(isRoomCode('AB1O')).toBe(false);
});
test('parseMessage accepts valid messages', () => {
  expect(parseMessage('{"type":"join","room":"ABCD","role":"spotter"}')).toEqual({ type: 'join', room: 'ABCD', role: 'spotter' });
  expect(parseMessage('{"type":"tap","x":10,"y":20}')).toEqual({ type: 'tap', x: 10, y: 20 });
});
test.each([
  'not json', '{"type":"nope"}', '{"type":"tap","x":"1","y":2}', '{"type":"tap","x":1e999,"y":2}',
  '{"type":"join","room":"abcd","role":"host"}', '{"type":"join","room":"ABCD","role":"admin"}',
  JSON.stringify({ type: 'tap', x: 1, y: 2, pad: 'x'.repeat(5000) }),
])('parseMessage rejects %s', raw => expect(parseMessage(raw)).toBeNull());
test('a full snapshot is small and integer-only', () => {
  const w = createWorld(buildRound(5), { roundSeconds: 9 });
  for (let i = 0; i < 7 * 60; i++) stepWorld(w, { x: 1, y: 0.3 }, TICK);
  [1, 2, 3].forEach(i => addPing(w, { x: 300 * i, y: 300 }));
  const s = toSnapshot(w); const json = JSON.stringify({ type: 'snap', s });
  expect(json.length).toBeLessThan(1500);
  expect(json).not.toMatch(/\d\.\d/);
  expect(parseMessage(json)).not.toBeNull();
});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement (hand-written validation, no schema library).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `Protocol: messages, validation, compact snapshots`.

### Task 7: Relay

**Files:**
- Create: `server/rooms.ts`, `server/nodeRelay.ts`, `server/main.ts`
- Test: `tests/server/rooms.test.ts`, `tests/server/nodeRelay.test.ts`

**Interfaces:**
- Consumes: `parseMessage`, `JoinMsg`, `RelayMsg`, `Role` (Task 6).
- Produces (transport-free, reused by Plan 2's hosted relay): `type ConnId = string`, `type Outbox = Array<{ to: ConnId; msg: RelayMsg }>`, `class RoomRegistry { join(conn: ConnId, msg: JoinMsg): Outbox; leave(conn: ConnId): Outbox; peerOf(conn: ConnId): ConnId | undefined }`.
- Produces: `startRelay(opts: { port: number }): Promise<{ port: number; close(): Promise<void> }>` (port 0 picks a free port). The first message on a socket must be `join`; after that, any message that passes `parseMessage` is forwarded verbatim to the peer if there is one; anything that fails gets `{ type: 'error', reason: 'bad-message' }` and the socket stays open. A second `join` on a joined socket is a bad message.
- Produces: `server/main.ts` starts the relay on `process.env.PORT ?? 8787` and logs the port.

Rules: host joins a free code → `joined`; host joins a code that has a host → `room-taken`. Spotter joins a code with no host → `no-host`; with a host and no spotter → `joined` to spotter, `peer {role: 'spotter', connected: true}` to host, `peer {role: 'host', connected: true}` to spotter; with a spotter already → `room-full`, the existing spotter keeps its place. Spotter leaves → host gets `peer {role: 'spotter', connected: false}` and the slot is free for a new spotter. Host leaves → spotter gets `peer {role: 'host', connected: false}`; the room is deleted, so the code is free.

- [ ] **Step 1: Write the failing tests.** `rooms.test.ts` covers every rule above against `RoomRegistry` alone, one test per rule, asserting the exact `Outbox`. `nodeRelay.test.ts` uses real `ws` clients against `startRelay({ port: 0 })`:

```ts
test('host and spotter pair, and messages are forwarded verbatim both ways', async () => { /* host gets peer spotter connected; host sends '{"type":"round",...}', spotter receives the same string; spotter sends tap, host receives it */ });
test('a malformed message gets bad-message and the socket stays usable', async () => { /* send 'garbage'; expect error; then a valid tap is still forwarded */ });
test('a second spotter gets room-full and the first keeps working', async () => {});
test('a spotter that reconnects to the same code joins again', async () => { /* close spotter; host gets peer connected:false; new spotter joins; host gets connected:true */ });
test('one bad room does not affect another room', async () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `RoomRegistry`, then `startRelay` on top of it (connection ids from a counter).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `Relay: rooms by code, forwarding, rejoin`.

### Task 8: Runner page

**Files:**
- Create: `src/client/loop.ts`, `src/client/flow.ts`, `src/client/net.ts`, `src/client/input.ts`, `src/client/draw.ts` (shared shapes: sentry, cone, core, ping glyphs, colour palette), `src/client/runner/main.ts`, `src/client/runner/render.ts`
- Modify: `index.html`
- Test: `tests/client/loop.test.ts`, `tests/client/flow.test.ts`, `tests/client/input.test.ts`

**Interfaces:**
- Consumes: Tasks 3–6.
- Produces: `createFixedStep(step: number, maxFrame: number): { advance(frameSeconds: number): number }` (returns how many ticks to run; carries the remainder).
- Produces: `interface FlowState { phase: Phase; phaseTime: number; spotterConnected: boolean; spotterLost: boolean }`, `type FlowEvent = { type: 'tick'; dt: number } | { type: 'start' } | { type: 'spotter'; connected: boolean } | { type: 'world-over' }`, `initialFlow(): FlowState`, `flowEvent(s: FlowState, e: FlowEvent): FlowState` (pure). Constants `COUNTDOWN_SECONDS = 3`, `RESULTS_SECONDS = 8`.
- Produces: `connectRelay(url: string, join: JoinMsg, on: (m: AnyMsg) => void): { send(m: HostMsg | SpotterMsg): void; close(): void }` (retries every 1 s after a drop and sends the same `join` again; used by both pages).
- Produces: `readKeyboard(keys: ReadonlySet<string>): RunnerInput` (WASD and arrows; diagonal normalised to length 1).
- Produces: `relayUrl(loc: Location): string` = `import.meta.env.VITE_RELAY_URL` or `ws://${loc.hostname}:8787`.

Flow rules: `start` in lobby only works when `spotterConnected`; countdown → playing after `COUNTDOWN_SECONDS`; `world-over` in playing → results; results → lobby after `RESULTS_SECONDS` or on `start`. `spotter connected:false` during playing keeps playing and sets `spotterLost: true`; `connected:true` clears it. In lobby, losing the spotter just clears `spotterConnected`.

Page behaviour: on load, make a room code (`makeRoomCode(createRng(Date.now()))`), join as host (on `room-taken`, make another). Lobby shows the code large (`data-testid="room-code"`) and the Spotter link `${origin}/spotter.html?room=CODE`, plus "Spotter connected — press Space" once paired. On entering countdown, create the world from `?seed=` or a random seed, with `?roundSeconds=` if given, and send `round`. While playing: fixed step with `createFixedStep(TICK, 0.25)`, keyboard input, apply `tap` messages with `addPing`, send `snap` every 3rd tick (20 Hz), draw. Render: arena and objects, then a darkness layer with a soft hole of `LIGHT_RADIUS` around the runner; pings drawn above the darkness (ring = go, triangle = danger); HUD text reads `Cores N`, lives as hearts, and time left. Results: score and reason. `spotterLost` shows a banner `data-testid="spotter-lost"` with "Spotter disconnected — open the link again". With `?debug=1`, expose `window.__spotter = { world: () => World | null, flow: () => FlowState }` for the e2e test.

- [ ] **Step 1: Write the failing tests**

```ts
test('fixed step clamps a long frame to 0.25 s', () => {
  const s = createFixedStep(1 / 60, 0.25);
  expect(s.advance(1.0)).toBe(15);
  expect(s.advance(1 / 120)).toBe(0); expect(s.advance(1 / 120)).toBe(1);
});
test('start needs a spotter, then countdown, playing, results, lobby', () => {
  let s = initialFlow();
  s = flowEvent(s, { type: 'start' }); expect(s.phase).toBe('lobby');
  s = flowEvent(s, { type: 'spotter', connected: true }); s = flowEvent(s, { type: 'start' }); expect(s.phase).toBe('countdown');
  s = flowEvent(s, { type: 'tick', dt: 3 }); expect(s.phase).toBe('playing');
  s = flowEvent(s, { type: 'world-over' }); expect(s.phase).toBe('results');
  s = flowEvent(s, { type: 'tick', dt: 8 }); expect(s.phase).toBe('lobby');
});
test('losing the spotter mid-round keeps the round and flags it', () => {
  /* reach playing; spotter connected:false -> phase playing, spotterLost true; connected:true -> spotterLost false */
});
test('diagonal keyboard input has length 1', () => {
  const v = readKeyboard(new Set(['KeyW', 'KeyD'])); expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
  expect(readKeyboard(new Set(['ArrowLeft']))).toEqual({ x: -1, y: 0 });
});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the tested modules, then the page.
- [ ] **Step 4:** Run tests and `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `Runner page: lobby, countdown, fog of war, results`.

### Task 9: Spotter page

**Files:**
- Create: `src/client/fit.ts`, `src/client/spotter/main.ts`, `src/client/spotter/render.ts`
- Modify: `spotter.html`
- Test: `tests/client/fit.test.ts`

**Interfaces:**
- Consumes: `connectRelay`, `relayUrl`, `draw.ts` (Task 8); `buildRound` (Task 3); message types (Task 6).
- Produces: `interface Fit { scale: number; ox: number; oy: number }`, `fitArena(screenW: number, screenH: number, padding: number): Fit` (fits `ARENA_W × ARENA_H`, centred), `screenToWorld(f: Fit, p: Vec): Vec | null` (null outside the arena), `worldToScreen(f: Fit, p: Vec): Vec`.

Page behaviour: room code from `?room=`; if missing or invalid, a 4-letter input box. Join as spotter. States: "Connecting…", "Room full" on `room-full`, "No game with this code" on `no-host`, "Waiting for the next round" until a `round` message, then the full map (rebuilt with `buildRound(seed)`) with walls, sentries and their vision cones, cores, runner, live pings and the timer drawn from the latest `snap`. A tap (pointer down) inside the arena sends `tap` in world coordinates and shows a short local ring at once. On `peer host connected:false`: "Game screen disconnected". Canvas resizes with the window (portrait and landscape). `data-testid="spotter-map"` on the canvas, `data-testid="spotter-status"` on the status line.

- [ ] **Step 1: Write the failing tests**

```ts
test('portrait phone: the arena fits the width', () => {
  const f = fitArena(390, 844, 8);
  expect(1600 * f.scale).toBeCloseTo(390 - 16); expect(900 * f.scale).toBeLessThanOrEqual(844 - 16);
});
test('landscape screen: the arena fits the height', () => {
  const f = fitArena(2000, 600, 0); expect(900 * f.scale).toBeCloseTo(600);
});
test('screenToWorld inverts worldToScreen, and outside taps are null', () => {
  const f = fitArena(390, 844, 8); const w = { x: 1234, y: 321 };
  const back = screenToWorld(f, worldToScreen(f, w))!; expect(back.x).toBeCloseTo(1234); expect(back.y).toBeCloseTo(321);
  expect(screenToWorld(f, { x: 195, y: 5 })).toBeNull();
});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `fit.ts`, then the page.
- [ ] **Step 4:** Run tests and `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `Spotter page: full map, taps, connection states`.

### Task 10: Dev command, end-to-end test, IDE run configurations

**Files:**
- Create: `scripts/dev.mjs`, `playwright.config.ts`, `e2e/round.spec.ts`, `.run/dev.run.xml`, `.run/test.run.xml`, `.run/e2e.run.xml`, `.run/build.run.xml`
- Modify: `package.json` (scripts `dev`: `node scripts/dev.mjs`; `e2e`: `playwright test`), `README.md` (how to play on one machine and on a phone over the same Wi-Fi)

**Interfaces:**
- Consumes: everything above.
- Produces: `npm run dev` starts Vite (port 5173, LAN-visible) and the relay (port 8787) together, prints both URLs including the LAN address, and stops both on Ctrl+C.

- [ ] **Step 1: Write the failing e2e test** (Playwright `webServer` runs `npm run dev`; Chromium only):

```ts
test('a full short round with a spotter, a ping and a dropped spotter', async ({ browser }) => {
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/?seed=7&roundSeconds=6&debug=1');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const spotter = await (await browser.newContext()).newPage();
  await spotter.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  await runner.keyboard.press('Space');
  await expect(spotter.getByTestId('spotter-map')).toBeVisible();
  await runner.waitForFunction(() => (window as any).__spotter.flow().phase === 'playing');
  await spotter.getByTestId('spotter-map').click({ position: { x: 50, y: 50 } });
  await runner.waitForFunction(() => (window as any).__spotter.world().pings.length === 1, null, { timeout: 1000 });
  await spotter.close();
  await expect(runner.getByTestId('spotter-lost')).toBeVisible();
  await expect(runner.getByText(/cores/i)).toBeVisible();
  await runner.waitForFunction(() => (window as any).__spotter.flow().phase === 'results', null, { timeout: 10000 });
});
test('a second spotter on the same code sees room full', async ({ browser }) => { /* two spotter pages; second shows 'Room full' in spotter-status */ });
```

- [ ] **Step 2:** `npx playwright install chromium`, then `npm run e2e`. Expected: FAIL (no dev script yet).
- [ ] **Step 3:** Implement `scripts/dev.mjs` and the run configurations (npm-type configurations for `dev`, `test`, `e2e`, `build`, so Rider shows them in the Run menu).
- [ ] **Step 4:** `npm test`, `npm run build`, `npm run e2e`. Expected: all PASS.
- [ ] **Step 5:** Commit `Dev command, end-to-end round test, Rider run configurations`.

### Task 11 (owner + Claude): Fun check — milestone gate, 2026-12-21

- [ ] Owner runs `npm run dev` in Rider, opens the Runner page on the computer and the Spotter link on their phone over the same Wi-Fi, and plays at least 3 rounds (with someone else as Runner or Spotter if possible).
- [ ] Claude writes `docs/PLAYTEST.md` from what the owner reports: who played, how many rounds, what was fun, what was not, measured feel of ping delay. Only what actually happened.
- [ ] Owner and Claude decide tuning changes or a change of direction before Plans 2–4 are written. Commit `docs/PLAYTEST.md`.
