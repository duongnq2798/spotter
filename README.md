# Spotter

**One player runs blind. One player sees everything. Talk.**

**Play it now:** https://spotter.maatonbase.workers.dev — open it on a computer, scan the QR code with a phone.

Spotter is a 90-second, two-player mini game made for an esports booth. The Runner stands at the big screen and sees only a small circle of light around their character. The Spotter opens a link (or types a 4-character room code) on their own phone and sees the whole arena: the patrolling sentries with their lines of sight, and the cores to collect. The Spotter cannot move anything. They can only shout, and tap the map to drop pings on the Runner's screen.

Entry for the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026, Category 3 (Event Mini Game). Two people can play it on one network or online, and the phone joins by scanning a QR code; one person can play alone with a bot Spotter. It has sound effects made in code, gamepad support and a leaderboard on the big screen. Not yet played at a real event.

**Demo video:** [youtu.be/2cW0z90VSvQ](https://youtu.be/2cW0z90VSvQ) (2:36). See [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md) for the script and [`video/`](video/) for how it is made. **How AI built it, and how that was checked:** [`AI_SHOWCASE.md`](AI_SHOWCASE.md).

## Play it on one computer and a phone

```
npm install
npm run dev
```

1. Open http://localhost:5173 on the computer: this is the big screen. It shows a room code and a Spotter link.
2. On a phone connected to the **same Wi-Fi**, open the Spotter link (or type the code on the Spotter page). If the link starts with the wrong address, stop and start again with the right one: in PowerShell `$env:SPOTTER_HOST='192.168.x.y'; npm run dev` (in PyCharm, add `SPOTTER_HOST` to the environment of the `Spotter: dev` run configuration). Phones cannot join until the computer lets them in:
   - On Windows, if the Wi-Fi is marked "Public" (cafés, events), the firewall blocks the phone. In PowerShell **run as administrator**: `New-NetFirewallRule -DisplayName 'Spotter dev' -Direction Inbound -Protocol TCP -LocalPort 5173,8787 -RemoteAddress LocalSubnet -Action Allow`. Remove it afterwards with `Remove-NetFirewallRule -DisplayName 'Spotter dev'`.
   - Some public Wi-Fi networks stop devices from reaching each other at all. Then turn on the computer's Mobile hotspot, join it from the phone, and start with `$env:SPOTTER_HOST='192.168.137.1'; npm run dev` (Windows' usual hotspot address).
3. When the big screen says "Spotter connected", the Runner presses **Space**. Move with **WASD** or the **arrow keys**.
4. The Spotter shouts and taps the map: tap a sentry for "danger", the floor for "go".

## No second player, or no phone

- **Solo:** in the lobby, with no phone connected, press **B** to play with a bot Spotter. It sees the whole map, drops pings by the same rules as a person (at most 3, each fading after 3 s) and calls out "Left", "Right", "Up", "Down", "Wait!" and "Go" with the browser's built-in voice; the words also show on screen. **M** mutes the voice and the sound effects. Solo works even when the relay cannot be reached. A phone that joins during a solo round only watches.
- **Two players, one computer:** click "Open the Spotter view in a new window" in the lobby and put that window on a second screen (or side by side). Clicking the map moves the keyboard to that window, so it passes the Runner's keys (WASD, arrows, Space) back to the big screen: the Runner keeps moving while the Spotter pings.

## After the round, and when nobody is playing

- **Replay:** every round ends with a 10-second replay of the whole map, fully lit: the Runner's path, the sentries and every ping, so everyone sees what the Spotter saw. **Space** skips it.
- **Leaderboard:** if the score makes the board, the Runner enters 3-letter initials arcade style (↑↓ change the letter, ←→ move, Space next, Esc skips; it skips by itself after 20 seconds). The board is kept in this big screen's browser only, with initials and scores and nothing else, and lists pairs and solo rounds apart. Add `?resetLeaderboard=1` to the address to clear it.
- **Attract mode:** a lobby left alone for 20 seconds with no Spotter plays a silent demo round by itself (both players are bots) under the QR code. Any key or a phone joining stops it. The demo sends nothing over the network.

## Keyboard, gamepad, sound and theme

- **Keyboard:** WASD or arrows move, Space starts, B starts a solo round, M mutes.
- **Gamepad:** stick or d-pad moves, A (or Start) starts, B starts a solo round, Back/Select mutes. The keyboard wins if both are used.
- **Sound:** every sound is made in code from simple tones; there are no recordings and no music. Browsers allow sound only after someone has pressed a key or clicked the page; whether a gamepad press alone is enough has not been checked, so at a booth press a key once.
- **Theme:** `src/client/theme.ts` holds the colours and an optional event name. The shipped colours come from a colour-blind-safe set, and a test checks their contrast. Pings and sentries also differ by shape.
- **Running it at a booth:** see [docs/BOOTH.md](docs/BOOTH.md).

Debug options for the big screen: `?seed=N` fixes the arena, `?roundSeconds=N` shortens the round, `?attractAfter=N` starts the demo after N seconds, `?debug=1` exposes `window.__spotter`.

## The hosted version (Cloudflare)

The same game can run as one Cloudflare Worker: it serves the pages, and each room code gets its own Durable Object that pairs the big screen with the phone. Phones then join from any network by scanning the QR code, with no firewall or Wi-Fi setup.

Run it locally (no Cloudflare account needed):

```
npm run hosted   # builds with the relay on the same host, then runs wrangler dev on http://127.0.0.1:8788
```

To put your own copy online you need your own Cloudflare account: `npx wrangler login`, then `npm run build:hosted && npx wrangler deploy`. It runs on the Workers Free plan; a quiet lobby uses no timer, so pages left open cost little, but the free daily limits have not been measured under real booth traffic.

## Checks

```
npm test        # unit tests (Vitest)
npm run build   # type-check and production build
npm run e2e     # two browsers play short rounds on the LAN setup and on the local hosted setup (Playwright; first run: npx playwright install chromium)
```

In PyCharm the same commands are the shared run configurations `Spotter: dev`, `Spotter: test`, `Spotter: e2e` and `Spotter: build`.

## Licence

MIT. All art is drawn and all sound is synthesised in code for this project; there are no images, recordings or music in the game. The demo video's voice and music were generated with ElevenLabs for it (see [`video/`](video/)).
