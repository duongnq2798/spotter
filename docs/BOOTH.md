# Running Spotter at a booth

Short notes for putting Spotter on a big screen at an event. Spotter has not been run at a real event yet: these notes come from the design and from the owner playing it on café Wi-Fi and on the hosted site (see `PLAYTEST.md`). Treat them as a starting checklist, not as tested booth practice.

## Bring

- A laptop (it runs the game and the relay) and a big screen in front of it, with sound.
- Optional: a gamepad (stick or d-pad to move, A to start, B for a solo round).
- A network the visitors' phones can join: the venue Wi-Fi, or the laptop's own hotspot.

## Set up

1. Start it with one command: `npm run dev` (see [the README](../README.md#phones-on-your-own-network) for the right address, the Windows firewall rule and the hotspot fallback). If the venue has internet, the hosted link (https://spotter.maatonbase.workers.dev) needs none of that.
2. Open the big screen page and press **F11** for full screen. Press any key once, so the browser allows sound.
3. Leave it. With nobody playing, the lobby shows the QR code and the leaderboard, and after 20 seconds it plays a silent demo round under them.

## Between pairs

Nothing to do. After each round the screen plays a 10-second replay, asks for 3-letter initials if the score made the board (it skips after 20 seconds), shows the board for 8 seconds, then returns to the lobby. The leaderboard keeps initials and scores only, on this laptop's browser, with pairs and solo rounds listed apart.

## Staff

- **Clear the leaderboard** (for example at the start of a day): open the big screen with `?resetLeaderboard=1` added to the address and confirm.
- **Mute** with **M** (or the pad's Back/Select).

## The 10-second pitch

"You can't see. They can. Talk." One person runs at the big screen and sees only a small circle of light; the other scans the QR code and sees everything, and can only shout and tap pings.

## Not covered

Keeping the phone screen awake over plain HTTP on a local network, and a staff console. Both are out of scope in the design.
