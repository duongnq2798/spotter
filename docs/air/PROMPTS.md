# Prompts for the Air agent

The prompts for the Claude Agent in JetBrains Air (inside Rider), word for word. Each entry says whether it has been sent. What happened in each session, and the review of each Air commit by Claude Code, is recorded below the prompt once it has run.

Plan 1 (`docs/superpowers/plans/2026-12-14-spotter-plan-1-prototype.md`) splits the work: Claude Code in the Claude desktop app did Task 1 (commit `ce4b7e8`) and does Tasks 6, 7 and 10; Air does Tasks 2–5, 8 and 9.

---

## Tasks 2 and 3: geometry, arenas and round setup (first prompt, prepared 2026-12-14, not yet sent)

```
Read AGENTS.md first, then Tasks 2 and 3 in
docs/superpowers/plans/2026-12-14-spotter-plan-1-prototype.md (and the Global Constraints at the top).
The design they come from is docs/superpowers/specs/2026-12-14-spotter-design.md.
Task 1 is done: the project skeleton and src/sim/rng.ts exist, and npm test passes.

Work on the branch plan-1-prototype (it is already checked out). Do Task 2, then Task 3,
committing after each.

For each task, follow its steps in order:
- Write the test exactly as the plan gives it first, run it, and check it fails for the
  expected reason (missing module or function), before writing any implementation.
- Then implement with the exact names, signatures and constant values the plan gives.
- For tests the plan only describes in a comment, write the full test yourself from that
  description.

Task 3 needs three arena layouts. Make them original: rooms, corridors and pillars of your own
design, drawn as axis-aligned rectangles in a 1600 x 900 arena. Do not copy any real place or
any map from an existing game.

Commit rules for every commit:
- Run npm test and npm run build first. Both must pass.
- Stage only the files you created or changed, by name, plus any files Rider created under .idea/
  (never .idea/workspace.xml). Never git add -A. Never stage node_modules/, dist/ or .superpowers/.
- Commit message: the subject line the plan gives for that task, a short body, and the line
  "Made with Claude Agent in JetBrains Air (Rider)." before any trailers.

Finish with a short summary: the two commit hashes with one line each, the test count, and
anything you could not verify or had to decide yourself. Do not push.
```
