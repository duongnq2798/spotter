# Handoff: Spotter, getting ready for a playtest (2026-12-25)

**Waiting for the owner:** a playtest with two or three pairs, filmed. No pair has played yet.

## Third session, 2026-12-25: ready for the playtest

| Part | Where | State |
|---|---|---|
| Playtest kit for the owner, in Vietnamese | `docs/PLAYTEST_KIT_VI.md` | Done |
| First minute, played by scripts as a new pair and solo | `docs/PLAYTEST.md`, section 11 | Done |
| Three fixes from it | `index.html`, `spotter.html`, both `main.ts` | Tested and pushed, **not deployed** |
| Video segment with real players | `docs/VIDEO_PLAN.md`, `video/human.json`, `video/src/Human.tsx` | Planned; built with placeholders and switched off |
| What to change after the playtest | `docs/AFTER_PLAYTEST.md` | Checklist, nothing filled in |

The fixes: the lobby names the goal and what costs a life; the waiting phone tells the Spotter their job; both screens say when a sentry saw the Runner.

**When the footage and notes arrive:** they are in `video/public/human/` (git-ignored; never commit pictures of people) and in the chat. Follow `docs/AFTER_PLAYTEST.md` from the top.

**For the owner to decide:**

1. Deploy the three fixes before the playtest? Then the pairs play the version the entry will show. Until then the live site is behind the repository.
2. Switchback: a Runner who stands still is seen after 4.3 s. Give the first seconds of a round some safety?
3. A life can go at the moment the freeze ends, if the sentry is still looking (11% of lost lives with bots). Add a moment of safety?
4. "Press Space to play again" needs a second Space in the lobby. Start the next round at once?

Points 2 to 4 change how the game feels, so the playtest should come first.

**Published text is behind on one number.** There are 58 browser tests; the Devpost page, `docs/DEVPOST.md`, the judge guide PDF and the video say 52. The places are in `docs/AFTER_PLAYTEST.md`, section 3.

## Second session, 2026-12-25

**A bug, fixed and deployed.** Pressing Space again and again after a round saved "AAA" on the
leaderboard. The first fix (`63e33a2`) only covered presses in the first half second. Measured in a browser before the new
fix: a press every 120, 160 or 250 ms saved "AAA" each time. Now an early press starts the half second again
(`src/client/flow.ts`, `early-confirm`). Deployed with the owner's approval as version `a6f659e2` from
`8084bcf`, and checked on the live site (`docs/PLAYTEST.md`, section 10).

**Text that said too much**, found by an independent check against the code, Git and the logs. Corrected in the repository,
and the judge guide PDF was rebuilt. Copied to the Devpost page on 2026-12-25 with the owner's approval, and read back:

| Field | What changed |
|---|---|
| Story, picture caption | The rounds were shortened to 45 seconds |
| Story, "Accomplishments" | No claim that the scan was tried on café Wi-Fi: there the link was opened from a message |
| Story, "Honest limits", and Methodology | No play by a person is recorded on the current version |
| Technology requirement | Browser tests were part of the reviews from prompt 4 on, not from prompt 1 |
| "Upload a File" | The rebuilt `Spotter-judge-guide.pdf` |

The contribution text says the owner chose "the idea and the rules". The design file records that the owner approved the
design Claude Code wrote. Only the owner can say if the sentence is right; it was left alone.

## State after the first session, updated

- Branch `plan-5-submit`; `main` is fast-forwarded to it.
- `0e1538d`: README with diagrams, four guides, Devpost text, pictures, judge guide PDF. `cc4c34c`: a list in the story where Devpost cannot draw a table, PDF rebuilt.
- The live site is `a6f659e2`. The three fixes of the third session are not on it. The published video is unchanged.

## Devpost (submission `1346703-spotter`, <https://devpost.com/software/spotter-9ae5xi>)

Saved, then read back on the page. Status SUBMITTED, 5/5 steps.

| Part | State |
|---|---|
| Thumbnail | New cover, saved |
| Story | Saved, 9,083 characters, "Start here" links on top, no broken image on the public page |
| Gallery | 8 pictures with captions. The 4 old ones were deleted on 2026-12-25 at the owner's request, and the public page was read back: 8 pictures and the video; the originals are in `video/out/gallery/` (git-ignored, on the owner's computer) |
| Additional info | Saved: existed-before, testing, technology, methodology, AI tools, `Spotter-judge-guide.pdf` |
| "Describe your contribution" (public) | Saved; written in the owner's voice, the owner has not confirmed the wording yet |
| Name, tagline, tags, links, video, category, eligibility, other choices | Left as they were |

Not saved or not verified: nothing known.

## Where things are

- All Devpost text: `docs/DEVPOST.md`. Keep it the same as the page.
- Thumbnail, gallery, PDF: `docs/submission/devpost/`, built by `build_images.py` and `build_guide.py` there. The PDF script needs `pip install markdown playwright`.
- Diagrams: `docs/diagrams/`. README pictures: `docs/images/`.
- Game stills: `video/out/stills/` (git-ignored, on the owner's computer), remade with `node video/scripts/stills.mjs`.
- Nothing needed is left in a scratchpad.

## What is left

1. The playtest, then `docs/AFTER_PLAYTEST.md`.
2. If the owner wants the contribution text changed, edit it on the public page and in `docs/DEVPOST.md`.
3. Entries can be edited until 2027-01-13 02:00 GMT+7.

## Tests, as run on 2026-12-25

- `npm test` 206/206, `npm run build` passed, browser tests 24/24 (`lan`) and 28/28 (`hosted`), the two projects run separately. They ran on the files of `0e1538d` or just before it. `cc4c34c` and this file change documents only, and the tests were not run again for them.
- Second session, on the files with the fix: `npm test` 206/206, `npm run build` passed, `npm run e2e` 52/52. The run before the fix had 1 failure in 52, `leaderboard.spec.ts:49`, which is how the bug was found.
- Third session, on the files with the three fixes: `npm test` 206/206, `npm run build` passed, `npm run e2e` 58/58 (9 minutes, on a busy CPU). The video still renders its placeholder segment (one frame checked, no video rendered).
- An earlier `hosted` run had 2 timeouts (`leaderboard.spec.ts:30`, `round.spec.ts:12`) with the CPU at 100%. The rerun passed.
- Live site: a solo round started with B. Links checked: all opened.

## Limits from the brief

- Invent nothing: no tool, test, playtest or number that did not happen. It has not been played at a real event, and only the owner has played it.
- Do not write "Made with Claude Agent in JetBrains Air (PyCharm)" on commits that were not.
- No Riot, Cloud9 or other third-party art, music, characters or logos, and no esports match data.
- Keep the video. Ask before deploying. No force push, no deleting data, no spending, no search for or use of API keys.
- Devpost: only this submission. Do not withdraw or resubmit, accept terms, change the category or answer eligibility questions.
- If Cloudflare asks to verify you are human, do not click it: ask the owner.
- Work on the branch, run `npm test`, `npm run build` and `npm run e2e`, then fast-forward `main`.

## Good to know about Devpost

Stories do not draw Markdown tables. Captions hold 140 characters. New gallery pictures land last; save first, then drag to set the order.
