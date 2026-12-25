# Demo video

The source of the Spotter demo video: rounds recorded on the live site, an ElevenLabs voice and music, composed with
Remotion. The script it follows is [`docs/DEMO_SCRIPT.md`](../docs/DEMO_SCRIPT.md); the narration as read is
`narration.json`. The pipeline is adapted from the one that made the demos of the owner's other entries (Sightline
and Burnlist).

**Who plays in the footage.** Nobody: the game's own bots, through the game's own input code. `scripts/capture.mjs`
opens the live site in Edge as a big screen (1920x1080) and a landscape phone (844x390). The bot Runner from
`src/sim/runnerBot.ts` moves the stick of a scripted gamepad on the big screen (arrow keys would round its
direction to eight ways, which costs it most of its score); the bot Spotter from `src/sim/spotterBot.ts`
decides where to ping, and the script taps there on the phone page, so the taps go through the live relay like a
person's. Initials are typed as "BOT". The video says so on screen.

The captures, audio and render are git-ignored (`public/captures/`, `public/audio/`, `out/`); a fresh clone rebuilds
them with the steps below.

## Real players

Not filmed yet. [`docs/VIDEO_PLAN.md`](../docs/VIDEO_PLAN.md) plans an 18-second segment with real players in place of the
scene `ramp`. It is built and switched off: `human.json` holds its cuts, `src/Human.tsx` draws them, and the footage goes
in `public/human/`, which is git-ignored because the repository is public.

## Steps

Run from this folder. The voice and music need an ElevenLabs key file outside the repository with the lines
`ELEVEN_VOICE_KEYS=` (one key, or several separated by commas) and `ELEVEN_MUSIC_KEY=`; the keys are never printed.

```powershell
npm ci
npm run capture                                   # about 4 minutes: two rounds, results, solo, the demo
python scripts/tts.py <key file>                  # one clip per scene, with word timings
node scripts/timeline.mjs                         # scene lengths and caption timings from the clips
python scripts/music.py <key file> <seconds>      # the instrumental bed, as long as the video
npm run check                                     # TypeScript
npm run render                                    # out/spotter-demo.mp4
```

`SPOTTER_URL` points the capture at another copy of the game (for example `http://127.0.0.1:5173/`);
`SPOTTER_SEED` picks the arena and patrols (default 9); `SPOTTER_ROUND=30` makes short rounds for a dry run.

## Files

| Path | What |
|---|---|
| `scripts/capture.mjs` | Records the big screen and the phone with the DevTools screencast and encodes them with ffmpeg; writes `public/captures/manifest.json` with event times and the runner's track |
| `scripts/stills.mjs` | Still pictures of the big screen, the phone, the replay, the initials and the board for the README and Devpost, played by the same bots on the live site; writes `out/stills/` |
| `scripts/bots.ts` | The game's bots and the phone's tap mapping, bundled by esbuild into the recorded pages |
| `scripts/tts.py` | Voice Eric, model eleven_v3; `say` is the spelling sent to the voice where the written form reads wrongly |
| `scripts/music.py` | The instrumental bed, from Eleven Music, and the prompt it came from |
| `scripts/timeline.mjs` | Builds `src/timeline.json`: each scene follows its clip, each caption word its spoken time |
| `src/Demo.tsx` | The eleven scenes |
| `src/components.tsx`, `src/lib.ts`, `src/theme.ts` | Screens, the phone frame, the camera that follows the runner, labels, captions; the game's colours |
