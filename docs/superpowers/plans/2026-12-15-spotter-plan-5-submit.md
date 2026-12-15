# Spotter Plan 5: submission (video, AI write-up, Devpost text)

**Goal:** everything the Devpost entry needs that is not the game: a demo video under 3 minutes, `AI_SHOWCASE.md`,
the Devpost text, and a repository ready to be made public.

**Branch:** `plan-5-submit`, from `main` at `cca5652` (Plan 4, deployed as version `984bff0c`).

**Owner's call (2026-12-15):** "Quay video dùng playwright nha, nói chung xem các project khác làm video sao thì
làm theo" — record with Playwright and follow the pipeline of the owner's other entries (Sightline, Burnlist):
captures driven by a script, an ElevenLabs voice and music, composed with Remotion, in a `video/` folder of its own.

## Global constraints

- Video under 3:00, English, public on YouTube (the owner uploads it). No third-party music, art, logos or footage.
- Nothing claimed that did not happen. The footage is played by the game's own bots through the real controls on
  the live site; the video says so on screen and in the narration. No person is shown or implied as playing.
- Every number in the narration is read from the repository or the running game on the day of the capture.
- The ElevenLabs keys are read from a file outside the repository and never printed or written anywhere else.
- No push, no Devpost edits: the owner does both, and clicks submit themself.
- `npm test`, `npm run build` and `npm run e2e` pass before the work is called done; the game itself is not
  changed by this plan.

## Tasks

1. `video/`: Remotion project pinned to the versions the other entries used; `npm run check` passes.
2. `video/scripts/capture.mjs`: Edge (headless) on the live site, a 1920×1080 big screen and a phone-sized page;
   the bot Runner (`src/sim/runnerBot.ts`) presses the arrow keys, the bot Spotter (`src/sim/spotterBot.ts`) decides
   pings that are tapped on the phone page as touches. Records a two-player round with results and initials, a
   solo round, and the attract demo, as screencast clips plus a manifest of event times.
3. Narration (`video/narration.json`, `docs/DEMO_SCRIPT.md`), voice and music (`video/scripts/tts.py`,
   `music.py`), timings (`timeline.mjs`), scenes (`video/src/`), render to `video/out/spotter-demo.mp4`; check its
   length and look at frames from every scene.
4. `AI_SHOWCASE.md` and `docs/DEVPOST.md`, from the git history, `docs/air/PROMPTS.md`, the ledgers and
   `docs/PLAYTEST.md`.
5. README: video and AI write-up links; repository check before it goes public (no secrets, licence, `.idea`).
