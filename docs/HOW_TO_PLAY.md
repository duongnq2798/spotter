# How to play Spotter

**One player runs blind. One player sees everything. Talk.**

[Play it now](https://spotter.maatonbase.workers.dev) · [Watch the demo (2:36)](https://youtu.be/2cW0z90VSvQ)

## The two jobs

<img src="images/two-views.png" width="100%" alt="The same moment on both screens. Left, the big screen: darkness, a small circle of light, two go rings and a danger triangle. Right, the phone: the whole arena with walls, two sentries and three cores.">

<sub>From a round shortened to 45 seconds, played by the game's own bots on the live site.</sub>

| | The Runner | The Spotter |
|---|---|---|
| Where | At the big screen | On a phone |
| Sees | A small circle of light, and the Spotter's pings | The whole arena: walls, sentries, what each sentry sees, cores, the Runner |
| Does | Moves | Talks, and taps the map to drop pings |
| Cannot | See what is coming | Move anything |

The goal is shared: collect as many cores (yellow diamonds) as you can in 90 seconds.

## Pings

| Tap | Ping on the big screen | Meaning |
|---|---|---|
| A sentry | Orange triangle | Danger |
| Anywhere else | Blue ring | Go here |

At most three pings show at once and each fades after three seconds. A fourth replaces the oldest. Pings are drawn on top of the darkness, so the Runner sees them wherever they are.

## The round

<img src="diagrams/round-timeline.svg" width="100%" alt="A round over 90 seconds: two sentries from the start, a third at 30 seconds, a fourth at 60 seconds, and sentry speed rising from 90 to 135 units a second.">

- **Seen by a sentry:** you lose one of three lives and freeze for 1.5 seconds, and both screens say so. Walls block a sentry's sight. So does being behind it.
- **It gets harder:** a third sentry joins at 30 seconds, a fourth at 60, and all of them speed up.
- **It ends** when time or lives run out. Then comes a 10-second replay of the whole map, so the Runner and the crowd see what the Spotter saw.
- **The leaderboard:** a score that makes the top ten asks for three letters. Pairs and solo rounds have separate lists.

There are three arenas: Foundry, Switchback and Atrium. The game picks one at random for each round.

## Ways to play

### Two players, a computer and a phone

1. Open <https://spotter.maatonbase.workers.dev> on the computer.
2. Scan the QR code with the phone. Or open the link under the room code.
3. When the big screen says "Spotter connected", press **Space**.

Turn the phone sideways for a bigger map.

### On your own

With no phone connected, press **B** in the lobby. A bot Spotter drops pings by the same rules as a person and calls "Left", "Right", "Up", "Down", "Wait!" and "Go" with the browser's voice. Each call also appears as text. This works even when the relay cannot be reached. A phone that joins during a solo round can watch, but its taps do nothing.

### Two players, one computer

Click **Open the Spotter view in a new window** in the lobby and put the two windows side by side or on two screens. One player uses the mouse in the Spotter window, the other the keyboard. The Runner's keys work whichever of the two windows is in front.

## Controls

| | Keyboard | Gamepad |
|---|---|---|
| Move | WASD or arrow keys | Left stick or d-pad |
| Start, skip the replay, next | Space | A or Start |
| Solo round | B | B |
| Mute sound and voice | M | Back / Select |
| Initials | ↑↓ letter, ←→ position, Space next, Esc skip | D-pad or stick, A next, Y skip |

The browser allows sound only after a key press or a click. The gamepad has been tested with a simulated pad, not yet with a real one.

## If something goes wrong

| What you see | What it means |
|---|---|
| Phone: "Room full: another phone is the Spotter" | One phone per room. Close the page on the other phone; yours keeps trying by itself. |
| Phone: "No game with this code" | The big screen was closed or has a new code. Scan the QR code again. |
| "Can't reach the game server — retrying…" | The network blocks the connection, or the relay is not running. Both pages keep retrying. Solo rounds still work. |
| Big screen: "Spotter disconnected — open the link again" | The phone locked or lost its connection. The round goes on. The phone page rejoins by itself when it is back. |
| No sound | Click the page or press a key once, then check **M**. |
| On your own network, the phone cannot open the link | See [the firewall and hotspot notes](../README.md#phones-on-your-own-network). |
