# Handoff: Spotter submission polish (2026-12-25)

The polish task is finished. Nothing is half done. One optional decision is open (step 1 below).

## State

- Branch `plan-5-submit`. `main` is at `cc4c34c`; this file is one commit later, on the branch only.
- `0e1538d`: README with diagrams, four guides, Devpost text, pictures, judge guide PDF. `cc4c34c`: a list in the story where Devpost cannot draw a table, PDF rebuilt.
- No game code changed since `cf68f3e`. Nothing was deployed. The video is unchanged.

## Devpost (submission `1346703-spotter`, <https://devpost.com/software/spotter-9ae5xi>)

Saved, then read back on the page. Status SUBMITTED, 5/5 steps.

| Part | State |
|---|---|
| Thumbnail | New cover, saved |
| Story | Saved, 9,083 characters, "Start here" links on top, no broken image on the public page |
| Gallery | 8 new pictures first, with captions; the 4 old ones kept after them |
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

1. The owner was asked whether to delete the 4 old gallery pictures. No answer yet. Delete them only on a yes, then update the note under the gallery table in `docs/DEVPOST.md`.
2. If the owner wants the contribution text changed, edit it on the public page and in `docs/DEVPOST.md`.
3. Entries can be edited until 2027-01-13 02:00 GMT+7.

## Tests, as run on 2026-12-25

- `npm test` 206/206, `npm run build` passed, browser tests 24/24 (`lan`) and 28/28 (`hosted`), the two projects run separately. They ran on the files of `0e1538d` or just before it. `cc4c34c` and this file change documents only, and the tests were not run again for them.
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
