# Demo video script (2:36)

What the rules ask of the video: under 3 minutes, public on YouTube, English, the project shown working, and no
third-party music or trademarks used without permission.

**Who plays.** The rounds in the video are played by the game's own bots, through the game's own input code, on the live
site (https://spotter.maatonbase.workers.dev, version `984bff0c`): the bot Runner moves the stick of a scripted gamepad
on the big screen (the game's own gamepad code reads it) and the bot Spotter's pings are tapped on a phone-sized
page, going through the live relay. A tag on screen
says so during all gameplay, and the narration says it once. Initials are typed as "BOT". In the capture of
2026-12-15 (seed 9), the two-player round ended on lives with 19 cores after 74 seconds (120 taps sent from the
phone), and the solo round with 13. How it is recorded:
[`video/README.md`](../video/README.md).

**Narration:** 366 words in 2:36, read by an ElevenLabs voice (Eric, eleven_v3) from `video/narration.json`, with
captions from its word timings. **Music:** an instrumental generated with Eleven Music for this video
(`video/scripts/music.py` holds the prompt). No other audio.

Every fact in the narration is in the repository on 2026-12-15: `npm test` 206 and `npm run e2e` 52; six Air
prompts and 13 Air commits (`docs/air/PROMPTS.md`, `git log --grep "Made with Claude Agent in JetBrains Air"`); the owner's phone test on
mobile data, "chạy mượt, ping nhanh" ("runs smoothly, pings are fast"), in `docs/PLAYTEST.md` section 4.

## Script

| Time | On screen | Narration |
|---|---|---|
| 0:00–0:11 | The big screen mid-round, zoomed on the runner's light circle, dimmed under the title "SPOTTER" and "A two-player comms game for the event floor". | At an esports event, most people in the hall are watching, not playing. Spotter is a two-player game about the skill that wins rounds on stage: comms. |
| 0:11–0:23 | Big screen and phone side by side: the lobby with its QR code and room code; the phone page opens the link and joins; "Spotter connected"; the countdown starts. | One player takes the big screen as the Runner. The other scans the code and becomes the Spotter. No app and no account: the phone opens a web page and joins the room. |
| 0:23–0:37 | The round, the same moment on both: the big screen (camera following the light circle) and the phone's whole map with sentries, cones and cores. | The Runner sees only a circle of light. The Spotter's phone shows the whole arena: every sentry, every vision cone, every core. The Spotter can't move anything. They can only talk, and tap. |
| 0:37–0:57 | The round continues; taps on the phone and pings on the big screen. Side note: "Tap a sentry = danger", "Tap the floor = go", "3 pings at most · each fades after 3 s". | Tap a sentry, and the Runner sees a danger ping. Tap the floor, and it's a go ping. Three at most, each gone after three seconds. Get seen, and you freeze and lose a life. Three lives, 90 seconds, as many cores as you can grab. |
| 0:57–1:15 | The last seconds of the round, on both screens; the bot tag stands out. | The rounds in this video are played by the game's own bots on the live site: a scripted gamepad on the big screen, scripted taps on the phone. The arena gets harder as the clock runs down: sentries speed up, and two more patrols join in. |
| 1:15–1:27 | The replay from above ("Replay — what your Spotter saw"), then the initials being typed (BOT) and the score panel. | When the round ends, the big screen replays it from above, so the crowd sees what the Spotter saw. A score that makes the board gets arcade initials: three letters, and nothing else is stored. |
| 1:27–1:37 | A solo round: the bot Spotter's callouts as large captions ("Left", "Wait!", "Go"). | No partner? Press B, and a bot Spotter takes the phone's job, calling directions out loud, with a caption for every call. |
| 1:37–1:42 | The lobby's silent demo round. | And when nobody is playing, the screen runs a silent demo round, to pull the next pair in. |
| 1:42–1:58 | The lobby with both leaderboards; cards: "Keyboard or gamepad", "Sound made in code", "One theme file", "Smooth, pings are fast" (the owner's phone on mobile data). | It's made for a booth: keyboard or gamepad, sound effects synthesised in code, and the event's colours in one theme file. I played it on my phone over mobile data: smooth, and the pings arrive fast. |
| 1:58–2:24 | The replay, dimmed, under cards: "Deterministic rules, 60 Hz", "One Durable Object per room", "206 unit tests · 52 browser tests", "Claude Code + Claude Agent in JetBrains Air", "6 Air prompts · 13 Air commits · every one reviewed outside the IDE". | Under the hood, the rules are a deterministic simulation in TypeScript, 60 steps a second, and a Cloudflare Durable Object relays each room. 206 unit tests and 52 browser tests. I built it with Claude Code and the Claude Agent in JetBrains Air: six prompts, thirteen commits, each one reviewed outside the IDE. |
| 2:24–2:36 | "SPOTTER", "One sees everything. One runs it.", the URL, and the credits: original game, art and sound made in code; rounds played by the game's bots; voice ElevenLabs; music generated with Eleven Music for this video. | Spotter. One sees everything. One runs it. Play it now, on any big screen and any phone. |

## Notes

- The owner watched the render (`video/out/spotter-demo.mp4`, 2:36) on 2026-12-15 and approved it: "Video ổn". Published on YouTube the same day: https://youtu.be/2cW0z90VSvQ (public; uploaded from
  `video/out/yt-crf30.mp4`, a CRF 30 re-encode of the render, the same 2:36).
- "I played it on my phone over mobile data" is the owner's own test (PLAYTEST section 4). The video shows no
  person playing and does not suggest one.
- No Cloud9, Riot or other third-party name, logo, art or music appears. The hackathon is not named in the video.
- If the game changes, record again: the footage must come from the live version the Devpost entry links to.
