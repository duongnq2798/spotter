# After the playtest: what to change

A checklist. No result is written here or anywhere else before it has happened. The kit for the playtest is [PLAYTEST_KIT_VI](PLAYTEST_KIT_VI.md) (in Vietnamese).

## 1. First: write down what happened

- [ ] `docs/PLAYTEST.md`, a new section "13. Two people play": the date, the place in general words, the live version, the devices, how many pairs, whether they knew each other or the game.
- [ ] One table: pair, round, who ran, score, how it ended, whether they talked.
- [ ] Exact words, in Vietnamese with a translation. People are "A1", "B1", never by name.
- [ ] Where they got stuck, for how long, and what help they were given.
- [ ] Whether they asked to play again without being invited. Write it down if they did not.
- [ ] What was not seen or not noted, as "not recorded".
- [ ] What changed in the game because of it, if anything.
- [ ] The last line of section 10, "No person has played this version yet", stays. It was true then.

## 2. Then: sentences that may no longer be true

Change each one only as far as the notes support it. A few pairs of invited people are not an event, and not "strangers" if they know the owner.

| Where | Sentence now |
|---|---|
| `README.md`, Limits | "Only the owner is recorded as having played it." |
| `README.md`, Limits | "Not checked by a person: a real gamepad, and how the sounds and the voice sound." |
| `AI_SHOWCASE.md`, near line 99 | "No one but the owner is recorded as having played it" |
| `docs/BOOTH.md`, first paragraph | "from the design and from the owner playing it" |
| `docs/DEVPOST.md`, "Does listening pay off?" | "It does not say the game is fun: that needs people." |
| `docs/DEVPOST.md`, "What I learned" | "Whether crowds enjoy that is still untested." |
| `docs/DEVPOST.md`, "Honest limits" | "So far only I have played it … no play by a person is recorded since …" |
| `docs/DEVPOST.md`, "What's next" | "Play it at an event with strangers, and tune the difficulty from what they do." |
| `docs/DEVPOST.md`, Methodology, "WHAT IS NOT KNOWN YET" | "so far only I have played it … Whether two strangers have fun is the next thing to find out." |
| `docs/DEMO_SCRIPT.md`, "Who plays" and Notes | "The video shows no person playing" (if a new video is made) |

"It has not been played at a real event" stays true after a playtest with invited pairs. Keep it.

Consider adding one short part to the Devpost story, "What happened when people played it", with what went wrong as well as what went right.

## 3. Test counts

There are now 58 browser tests; there were 52. `README.md`, `AI_SHOWCASE.md` and `docs/DEVELOPMENT.md` are up to date. Still at 52, because they must match what is published:

- [ ] `docs/DEVPOST.md`: "Accomplishments", Testing instructions ("Checks"), Methodology ("HOW THE IDEA WAS CHECKED").
- [ ] The same three places on the Devpost page.
- [ ] `docs/submission/devpost/Spotter-judge-guide.pdf`: rebuild it with `python docs/submission/devpost/build_guide.py`, then upload it.
- [ ] The video: one card and the voice in the scene `built` (`video/src/Demo.tsx`, `video/narration.json`, `docs/DEMO_SCRIPT.md`). It was the count on the day of recording.

## 4. If there is a new video

Plan: [VIDEO_PLAN](VIDEO_PLAN.md). A new upload has a new link and perhaps a new length. Both are in:

- [ ] `README.md`, `docs/HOW_TO_PLAY.md`, `docs/DEMO_SCRIPT.md`
- [ ] `docs/DEVPOST.md`: the field table, "Start here", Testing instructions
- [ ] `docs/submission/devpost/build_guide.py`, then rebuild the PDF
- [ ] The Devpost page: the video field, the story, the testing instructions, the PDF
- [ ] The old video stays online until the page has been read back with the new link.

## 5. Ask the owner before

Deploying, rendering the final video, spending ElevenLabs credits, uploading a video, and changing the Devpost page. The entry can be edited until 2027-01-13 02:00 GMT+7.
