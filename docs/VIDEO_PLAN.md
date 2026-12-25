# Video plan: real players in the demo

Status: a plan. No footage exists yet, and nothing here has happened. Text in `[BRACKETS]` is filled in only from what was filmed and written down at the playtest. The current video (2:36) stays online until the owner approves a new one.

## Where the segment goes

Right after the rules, at 0:57. By then a viewer knows what the two players see and what a ping is, so they can read what the pair is doing. It takes the place of the scene `ramp`.

| Time | Now | With real players |
|---|---|---|
| 0:00–0:57 | `hook`, `join`, `split`, `pings` | the same |
| 0:57–1:15 | `ramp`, 18.1 s: bots play the end of a round | **`human`, 18 s** |
| 1:15–2:36 | `results`, `solo`, `attract`, `booth`, `built`, `outro` | the same |
| Total | 2:36 | **2:36** |

`ramp` is the right scene to cut. Its first sentence, "The rounds in this video are played by the game's own bots", would no longer be true. Its second, that the arena gets harder, is also in the rules the viewer has just heard and in the Devpost story. The segment can grow to about 28 s and the video still ends before 2:50, but the music bed is 156 s long, so anything over 18 s needs a longer bed.

## The 18 seconds

| Cut | Seconds | Picture | Text on screen |
|---|---|---|---|
| 1 | 5 | A pair scans the code and takes their places | `[HOW MANY pairs, WHERE, WHEN]` |
| 2 | 8 | The same pair calling and moving: their faces (round 1) with the screen recording of the same moment as an inset, or both players and the laptop from behind (round 2) | `[EXACT WORDS]` and `[TRANSLATION]` |
| 3 | 5 | Their faces while the replay shows what the Spotter saw | `[EXACT WORDS]` and `[TRANSLATION]` |

Choosing the clips:

- Take cut 2 from one unbroken stretch. Do not put a reaction from one moment after a play from another.
- If the best moment is a mistake or a complaint, it can still be the right one. Do not show only wins if most rounds were losses.
- The video is in English, so Vietnamese speech gets an English translation, with the original words under it.
- Use only people who said yes on camera, and only what they agreed to (face, or hands and voice).
- No logos, team shirts, music, names or other people's faces in the picture.

## Narration

**Version A, no new voice (recommended).** The players' own voices are the sound of the segment, and the music drops under them. Every other line stays as recorded, so no ElevenLabs credits are used. What changes is text on screen: a tag "Real players, shown with their permission" on the segment, and the closing credit, which says that bots played every other round. The bot tag stays on the bots' gameplay.

**Version B, a few new lines.** This uses ElevenLabs credits, so the owner decides first. It lengthens the video by about 8 s and needs a longer music bed.

| Scene | Line |
|---|---|
| `human`, over cut 1 | "These are `[HOW MANY]` people who had never played it." (only if that is what the note sheets say) |
| `ramp`, shortened, after `human` | "The other rounds here are played by the game's own bots. As the clock runs down, the sentries speed up, and two more join in." |
| `built` | the same line with the current test counts |

In version A the voice and one card in `built` still say 52 browser tests, the count on the day it was recorded. The card can be changed for free; the voice cannot.

## Steps, once the footage is here

The segment is already built and switched off: settings in [`video/human.json`](../video/human.json), picture in `video/src/Human.tsx`.

1. Put the files in `video/public/human/`. It is git-ignored: this repository is public.
2. Check each person's permission against the note sheet.
3. If the game was deployed since 2026-12-15, record the bots again: `npm run capture` (about 4 minutes, free). The footage must show the live version, and the lobby and phone pages changed on 2026-12-25.
4. In `video/human.json`, fill the three cuts and set `"enabled": true`. Find where a cut starts by the clap in both recordings.
5. `node scripts/timeline.mjs`. It warns while a cut has no file or still has `[BRACKETS]`, and such a cut shows "PLACEHOLDER" on screen.
6. `npm run check`, then `npx remotion still Demo out/human.png --frame=1900` for a look at one frame.
7. Ask the owner before the final render. After it, the owner watches it. Everyone shown can see it before it is public.
8. The owner approves the upload. YouTube cannot swap the file of a video, so a new upload has a new link: see [AFTER_PLAYTEST](AFTER_PLAYTEST.md).
