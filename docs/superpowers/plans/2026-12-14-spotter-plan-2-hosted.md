# Spotter Plan 2: Hosted Play, QR Join and Phone Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** By 2026-12-28 a judge can open a public link on a computer, scan a QR code with any phone on any network, and play a round; LAN play with `npm run dev` keeps working.

**Architecture:** One Cloudflare Worker serves the built pages as static assets and routes `/ws` to a Durable Object per room code. The relay rules (join first, role checks, forwarding, size and rate limits, keepalive) move into a transport-free `relayCore` that both the Node relay and the Durable Object call, so the two hosts cannot drift apart. Clients connect to the same origin (`wss://<host>/ws`) in the hosted build and to port 8787 on LAN. Game rules in `src/sim/` do not change in this plan.

**Tech Stack:** As Plan 1, plus Cloudflare Workers with static assets and a SQLite-backed Durable Object using the WebSocket Hibernation API, `wrangler` 4 (local `wrangler dev` needs no account), `@cloudflare/workers-types`, and `uqr` (MIT, no dependencies) for the QR code.

**Spec:** `docs/superpowers/specs/2026-12-14-spotter-design.md` (Goals 2 and 3, "Done looks like" 1). Inputs: Plan 1's final-review rulings (relay hardening, "relay not reachable", byte counting, oversized and binary frame tests, portrait map) and `docs/PLAYTEST.md` (phones blocked by the laptop's firewall on public Wi-Fi: the hosted path removes that).

**Not in this plan:** gameplay tuning. The bot rounds in `docs/PLAYTEST.md` lost every life, but the human two-player fun check has not happened yet; tuning waits for it (Plan 3 or a small tuning task once it happens).

## Global Constraints

- Everything in Plan 1's Global Constraints still holds (round 90 s, 3 lives, ≤ 3 pings fading after 3 s, 60 Hz, ~20 snapshots/s, room code alphabet, 150 ms ping target, original art only, no GRID data, no false claims, Co-Authored-By line, `npm test` + `npm run build` + `npm run e2e` before done).
- No Cloudflare account, `wrangler login`, `wrangler deploy`, GitHub push or DNS change without the owner saying so in chat. Local `wrangler dev` is fine.
- Durable Object class must be SQLite-backed (`new_sqlite_classes`): the Workers Free plan allows only that. Free limits to stay well inside: 100,000 requests/day, 13,000 GB-s/day; incoming WebSocket messages count 20:1.
- The relay keeps no game state and no personal data; it only pairs and forwards.
- Text protocol unchanged except one addition: the literal text frame `ping` is answered with the literal text frame `pong` by both relays, outside the JSON protocol.
- `MAX_MESSAGE_BYTES` (4096) is measured in UTF-8 bytes.
- Spotter map stays in the same orientation as the Runner's screen (no rotation): "go left" must mean the same thing on both screens.

## Review Focus

1. Durable Object hibernates while a lobby sits idle, then the Spotter joins or the host sends: in-memory state was reset, the room must be rebuilt from socket attachments and pairing still works. (Task 4 `restoreRoom` test; Task 4 e2e waits 20 s idle before joining, which checks the keepalive does not close live sockets.)
2. A phone drops off without closing on the hosted relay: no protocol pings from the server exist there, so the keepalive must catch it within about 15 s and free the slot. (Task 4 `isStale` test; Task 1 `ping`/`pong`; Task 3 client keepalive.)
3. One client floods messages (or sends binary, or 5 KB frames): it gets `bad-message` or its excess is dropped; the other side and other rooms keep working. (Task 1 and Task 2 tests.)
4. A page served over `https` must use `wss` on the same host; a LAN page served over `http` must keep using port 8787. (Task 3 `relayUrl` tests; Task 4 e2e runs against `wrangler dev`.)
5. The relay is down or unreachable: both pages say so in words and keep retrying, instead of a silent "Connecting…". (Task 3 test of the status text; Task 3 e2e.)

---

### Task 0 (owner): Close Plan 1 and open the Plan 2 branch

- [ ] Owner decides whether `plan-1-prototype` is merged into local `main` (no push). Claude uses superpowers:finishing-a-development-branch for this and asks first.
- [ ] Create branch `plan-2-hosted` from `main` if merged, otherwise from `plan-1-prototype`. Update `AGENTS.md` "Work on the branch the current plan names" line to name Plan 2's branch.

### Task 1: Transport-free relay core (Claude Code)

**Files:**
- Create: `server/relayCore.ts`
- Modify: `server/nodeRelay.ts` (becomes a thin `ws` adapter), `src/net/protocol.ts` (byte counting)
- Test: `tests/server/relayCore.test.ts`; existing `tests/server/nodeRelay.test.ts` and `tests/net/protocol.test.ts` stay green

**Interfaces:**
- Consumes: `RoomRegistry`, `ConnId`, `Outbox` (`server/rooms.ts`); `parseMessage`, `MAX_MESSAGE_BYTES` (`src/net/protocol.ts`).
- Produces:
  ```ts
  export interface RelayIO { send(to: ConnId, text: string): void; close(id: ConnId): void }
  export interface RelayCore {
    message(from: ConnId, data: string | ArrayBuffer | Uint8Array, now: number): void;
    closed(id: ConnId): void;
    registry: RoomRegistry;
  }
  export function createRelayCore(io: RelayIO, limits?: Partial<RelayLimits>): RelayCore;
  export interface RelayLimits { tapsPerSecond: number; snapsPerSecond: number }  // defaults Task 2
  ```
  `utf8Length(text: string): number` exported from `src/net/protocol.ts` and used by `parseMessage`.

- [ ] **Step 1: Write the failing tests** in `tests/server/relayCore.test.ts` with a fake `RelayIO` that records sends and closes:
  - `'ping' is answered with 'pong' to the sender only, before any join`
  - `the first message must be a join; anything else gets bad-message`
  - `a host may send round and snap, a spotter only tap; others get bad-message` (same cases as nodeRelay today)
  - `a binary frame gets bad-message and nothing is forwarded`
  - `a 4097-byte text frame gets bad-message; a 4096-byte one is parsed` (build the string with multi-byte characters, e.g. `'é'.repeat(…)`, so char count ≠ byte count)
  - `after room-full the first spotter still receives the host's snapshots` (Plan 1 deferred minor 1)
  - `closed(id) tells the peer it left`
  And in `tests/net/protocol.test.ts`: `utf8Length counts bytes, not UTF-16 units` (`utf8Length('é') === 2`, `utf8Length('😀') === 4`).
- [ ] **Step 2: Run** `npx vitest run tests/server/relayCore.test.ts tests/net/protocol.test.ts`. Expected: FAIL, module `server/relayCore` not found / `utf8Length` not exported.
- [ ] **Step 3: Implement** `createRelayCore` by moving the routing out of `nodeRelay.ts` (role table, join-first, forward raw text to peer via `registry.peerOf`). `parseMessage` rejects by `utf8Length`. `nodeRelay.ts` keeps the socket map, heartbeat (`ws.ping`) and `maxPayload`, and forwards every `message`/`close` to the core; binary frames reach the core as `Uint8Array`.
- [ ] **Step 4: Run** `npm test`. Expected: all pass, including the unchanged `nodeRelay` tests.
- [ ] **Step 5: Commit** `Relay core shared by every host; byte-accurate size limit; ping/pong`.

### Task 2: Relay limits for the open internet (Claude Code)

**Files:** Modify `server/relayCore.ts`; Test `tests/server/relayCore.test.ts`

**Interfaces:** Produces `DEFAULT_LIMITS: RelayLimits = { tapsPerSecond: 8, snapsPerSecond: 40 }`; `round` messages share the snap budget.

- [ ] **Step 1: Failing tests:**
  - `a spotter tapping 50 times within one second has only 8 forwarded, and none is answered with an error` (taps over budget are dropped silently: a person mashing the screen is not an error)
  - `the budget refills: 8 more taps one second later are forwarded` (pass `now` explicitly)
  - `a host over 40 snapshots in a second has the excess dropped; a second room's traffic is unaffected`
- [ ] **Step 2: Run**, Expected: FAIL (all 50 forwarded).
- [ ] **Step 3: Implement** a per-connection token bucket in the core, keyed by `ConnId`, capacity = rate, refilled by `now`. Removed on `closed`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `Relay rate limits per connection`.

### Task 3: Client relay address, keepalive and "can't reach the relay" (Air)

**Files:**
- Modify: `src/client/net.ts`, `src/client/runner/main.ts`, `src/client/spotter/main.ts`, `index.html` (banner text), `package.json` (`build:hosted` script)
- Test: `tests/client/net.test.ts` (new), `e2e/round.spec.ts`

**Interfaces:**
- Produces: `relayUrl(loc: { protocol: string; host: string; hostname: string }, fromEnv?: string): string`
  - `fromEnv` starting with `/` → same host, `wss:` when `loc.protocol === 'https:'`, else `ws:`, plus that path.
  - `fromEnv` starting with `ws://` or `wss://` → used as is.
  - otherwise → `ws://<hostname>:8787` (LAN, as today).
- Produces: `connectRelay(url, join, onMessage, onStatus?: (s: 'connecting' | 'open' | 'unreachable') => void)`. `'unreachable'` after 3 failed attempts in a row; back to `'open'` on the next success. Sends the text `ping` every 4 s while open and ignores `pong` (but `pong` counts as a received message for `lastMessageAt` on the Spotter page).
- Produces: `connectRelay` opens `<relayUrl>?room=<code>` (code from the join message); the Node relay ignores the query, the Worker routes on it (Task 4).
- Produces: file `.env.hosted` containing `VITE_RELAY_URL=/ws`, and npm script `build:hosted` = `tsc --noEmit && vite build --mode hosted`.

- [ ] **Step 1: Failing tests** in `tests/client/net.test.ts`:
  - `an https page with /ws uses wss on the same host` → `relayUrl({protocol:'https:', host:'spotter.example.workers.dev', hostname:'spotter.example.workers.dev'}, '/ws') === 'wss://spotter.example.workers.dev/ws'`
  - `an http page with /ws uses ws on the same host and port` (`host: '127.0.0.1:8788'` → `ws://127.0.0.1:8788/ws`)
  - `no setting keeps the LAN relay on port 8787`
  - `an absolute ws URL is used as is`
- [ ] **Step 2: Run** `npx vitest run tests/client/net.test.ts`. Expected: FAIL (signature).
- [ ] **Step 3: Implement** `relayUrl`, the status callback and the 4 s `ping`. Runner lobby and banner show "Can't reach the game server — retrying…" while `'unreachable'`; the Spotter status line shows the same text.
- [ ] **Step 4: e2e** in `e2e/round.spec.ts`: `the Spotter page says it cannot reach the server when the relay is down`: open `/spotter.html?room=ABCD` with the page's WebSocket blocked (`page.routeWebSocket(/:8787/, ws => ws.close())`), expect status text `/can't reach the game server/i` within 6 s.
- [ ] **Step 5: Run** `npm test`, `npm run build`, `npm run e2e`. Expected: all pass.
- [ ] **Step 6: Commit** (Air commit line as in Plan 1).

### Task 4: Cloudflare Worker and room Durable Object (Claude Code)

**Files:**
- Create: `worker/index.ts`, `worker/roomObject.ts`, `worker/liveness.ts`, `worker/tsconfig.json` (types `@cloudflare/workers-types`), `wrangler.jsonc`
- Modify: `package.json` (devDependencies `wrangler`, `@cloudflare/workers-types`; scripts `hosted` = `npm run build:hosted && wrangler dev --port 8788`; `build` also runs `tsc -p worker --noEmit`), `playwright.config.ts` (second project `hosted` with its own `webServer` on 8788), `tsconfig.json` (exclude `worker/`, which has its own config because Workers types clash with DOM types). `worker/liveness.ts` must not import `cloudflare:workers`, so Vitest can load it.
- Test: `tests/worker/liveness.test.ts`, `e2e/hosted.spec.ts`

**Interfaces:**
- `wrangler.jsonc`: `main: "worker/index.ts"`, `compatibility_date` = the date the task is done, `assets: { directory: "./dist", binding: "ASSETS", not_found_handling: "404-page", run_worker_first: ["/ws"] }`, `durable_objects.bindings: [{ name: "ROOMS", class_name: "RoomObject" }]`, `migrations: [{ tag: "v1", new_sqlite_classes: ["RoomObject"] }]`. If `"/ws"` does not route to the Worker in `wrangler dev`, use `"/ws*"` and record a Ruling.
- `worker/index.ts` `fetch`: path `/ws` with `?room=<code>`: reject unless `Upgrade: websocket` (426), unless `isRoomCode(code)` (400), unless the `Origin` header's host equals the request's host (403). Then `env.ROOMS.getByName(code).fetch(request)`. Everything else: `env.ASSETS.fetch(request)`.
- `worker/roomObject.ts` `RoomObject extends DurableObject`: `fetch` makes a `WebSocketPair`, `ctx.acceptWebSocket(server)`, `server.serializeAttachment({ id, connectedAt })`, returns 101. Constructor: `ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))`, then rebuilds the core with `restoreRoom`. `webSocketMessage` → `core.message`; after a successful `join`, store `{ id, connectedAt, join }` in the attachment. `webSocketClose`/`webSocketError` → `core.closed`. `alarm` every 5 s while sockets exist: close sockets where `isStale` is true.
- `worker/liveness.ts` (pure, testable in Vitest):
  ```ts
  export const STALE_MS = 15_000;
  export function isStale(now: number, connectedAt: number, lastPongAt: number | null): boolean;
  export function restoreRoom(core: RelayCore, sockets: { id: ConnId; join?: JoinMsg }[]): void; // replays joins, host first, discards their outboxes
  ```
- [ ] **Step 1: Failing tests** `tests/worker/liveness.test.ts`:
  - `a socket that never answered and is older than 15 s is stale; a younger one is not`
  - `a socket whose last pong was 16 s ago is stale; 3 s ago is not`
  - `restoreRoom rebuilds host and spotter so a tap from the spotter is forwarded to the host, and sends nothing while restoring`
- [ ] **Step 2: Run** `npx vitest run tests/worker`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `worker/liveness.ts`, then the Worker, the Durable Object and `wrangler.jsonc`.
- [ ] **Step 4: Failing e2e** `e2e/hosted.spec.ts` (project `hosted`, baseURL `http://127.0.0.1:8788`): copy of the full-round test from `e2e/round.spec.ts` (pairing, tap → ping, drop and rejoin, results), plus `pairing still works after the lobby sits idle for 20 s` (the keepalive alarm must not close live sockets; local `wrangler dev` may not hibernate, so hibernation itself is covered by the `restoreRoom` unit test), plus `a WebSocket from another origin is refused` (Node `ws` client with `{ origin: 'http://evil.example' }` gets `unexpected-response` with status 403). Run `npx playwright test --project hosted` before Step 3's Worker exists: Expected FAIL (server not starting).
- [ ] **Step 5: Run** `npm test`, `npm run build`, `npm run e2e` (both projects). Expected: all pass. Check ports 5173, 8787 and 8788 are free afterwards.
- [ ] **Step 6: Commit** `Hosted relay: Worker + room Durable Object, local wrangler dev e2e`.

### Task 5: QR code on the Runner lobby (Air)

**Files:** Create `src/client/qr.ts`; Modify `index.html`, `src/client/runner/main.ts`, `package.json` (dependency `uqr`); Test `tests/client/qr.test.ts`, `e2e/round.spec.ts`

**Interfaces:** `qrSvg(text: string): string` wraps `uqr`'s `renderSVG`: dark modules (`#05070c`) on a white background with a quiet zone of at least 2 modules, because phone scanners expect dark on light even on a dark page.

- [ ] **Step 1: Failing tests:** `qrSvg returns an <svg> with a viewBox and at least one path or rect`, `the same text gives the same SVG`, `different text gives different SVG`.
- [ ] **Step 2: Run**, Expected: FAIL.
- [ ] **Step 3: Implement**; the lobby shows the QR (at least 30 % of the screen height, `data-testid="spotter-qr"`) beside the room code and the link, with "Scan to be the Spotter".
- [ ] **Step 4: e2e** `the lobby shows a QR code for the Spotter link`: `spotter-qr` visible and its SVG is not empty. (Decoding is checked by the owner with a real phone in Task 7.)
- [ ] **Step 5: Run** `npm test`, `npm run build`, `npm run e2e`. Commit.

### Task 6: Phone polish (Air)

**Files:** Create `src/client/wake.ts`, `src/client/orientation.ts`; Modify `src/client/spotter/main.ts`, `spotter.html`; Test `tests/client/wake.test.ts`, `tests/client/orientation.test.ts`

**Interfaces:**
- `keepAwake(nav: { wakeLock?: { request(type: 'screen'): Promise<{ released: boolean; release(): Promise<void> }> } }, doc: Pick<Document, 'visibilityState' | 'addEventListener'>): () => void` — requests a screen wake lock while a round is on, re-requests when the page becomes visible again, does nothing (no throw) when `wakeLock` is missing (plain-HTTP LAN pages), returns a stop function.
- `landscapeHint(width: number, height: number): boolean` — true when the screen is portrait (height > width), so the page shows "Turn your phone sideways for a bigger map" over the top bar. The map is not rotated (Global Constraints).
- [ ] **Step 1: Failing tests:** `keepAwake requests a screen lock and requests again after the page is hidden and shown`, `keepAwake without wakeLock does nothing and does not throw`, `landscapeHint is true for 390×844 and false for 844×390`.
- [ ] **Step 2: Run**, Expected: FAIL.
- [ ] **Step 3: Implement**; also in `spotter.html` set `touch-action: none` and `overscroll-behavior: none` on the map so a drag never scrolls or zooms the page, and `-webkit-user-select: none` so a long press does not select text.
- [ ] **Step 4: Run** `npm test`, `npm run build`, `npm run e2e`. Commit.

### Task 7 (owner, with Claude): Deploy and phone check — milestone, 2026-12-28

- [ ] Owner, when ready, creates a free Cloudflare account and runs `npx wrangler login` themself (Claude does not handle the sign-in).
- [ ] With the owner's go-ahead in chat, run `npm run build:hosted && npx wrangler deploy`. Record the `*.workers.dev` URL in `README.md`.
- [ ] Owner opens the URL on the laptop, scans the QR with the phone **on mobile data** (a different network from the laptop), plays a round. Then a second round with the phone on the same Wi-Fi.
- [ ] Claude adds what happened to `docs/PLAYTEST.md` (only what happened), including whether pings felt instant. Any problem found becomes a task before Plan 3.

### Task 8: Docs and Air log (Claude Code)

- [ ] `README.md`: "Play it online" (URL, scan, play), "Run your own hosted copy" (`npm run hosted` locally; deploy steps for someone with their own account), LAN section kept with the firewall note.
- [ ] `docs/air/PROMPTS.md`: every Air prompt for Tasks 3, 5, 6 word for word, what happened, Claude Code's review.
- [ ] Final whole-branch review per superpowers:executing-plans, then finishing-a-development-branch (no push without the owner).

## Who does what

Claude Code: Tasks 1, 2, 4, 8 and every review. Air (prompts written by Claude Code, run by the owner in PyCharm): Tasks 3, 5, 6. Task 3 must land before Task 4's e2e (the client needs the same-origin `relayUrl`); Tasks 5 and 6 are independent of 4.
