---
name: glyph-plan
description: Write an implementation plan for Glyph Foundry before coding work that touches 3 or more files, adds a mechanic or room, or refactors, then stop for the owner's approval. Not for one-line fixes. Use when the user says "lên kế hoạch", "len ke hoach", "plan".
---

# Glyph Foundry planning

Reply to the user in Vietnamese. Write no game code until the owner approves the plan. The rules live in `CLAUDE.md`; follow them there rather than from memory.

## 1. Read

1. `docs/HANDOFF.md`: current step, next step, owner feedback.
2. `CLAUDE.md`: architecture, room design rule, things that are easy to break.
3. The relevant spec in `docs/superpowers/specs/`.
4. Only the `docs/gdd` tabs the work needs (`Tổng quan.tsv` maps them).
5. Existing plans in `docs/superpowers/plans/`. If an unfinished plan already covers the work, extend it; do not start a second one.

## 2. Check before designing

- Search `web/`, `tests/web/` (especially `harness.cjs`) and `git log` for something to reuse.
- Ask at most 3 multiple-choice questions, and only when the answer changes the plan. If the owner asks to be interviewed, this limit does not apply: ask in rounds until the requirements are clear, then plan.
- If the design itself is undecided, use `superpowers:brainstorming` first when it is available.

## 3. Write the plan

Save to `docs/superpowers/plans/YYYY-MM-DD-<slug>.md`, in the same shape as `docs/superpowers/plans/2026-12-22-khu-1-web.md`:

- Header with **Goal**, **Architecture**, **Tech Stack**, **Spec**.
- **Global Constraints** and **Review Focus** (the cases most likely to go wrong).
- **File Structure**, then small tasks with `- [ ]` steps.

Each task states:

- the exact files to create, modify and test, plus the interfaces it produces;
- the test to write first;
- the command to run and the expected result, for example `node --test tests/web/`, plus a browser check for `web/main.js`, `web/render-pixi.js` or `web/debug-ui.js` (tests do not load them);
- what is out of scope.

Rules for the content:

- Mark every fact you have not verified in the code or sheet as `Chưa kiểm tra`.
- For a room, layout or range change, plan the forbidden-solution sweeps, the slit tests and the range checks.
- The GDD wins over the web game. Tunable numbers come from the sheet.
- Never plan edits to the generated mirrors (`docs/gdd/*.tsv`, `docs/one-sheet.md`); changes go to the Google originals, then `python docs/sync_gdocs.py`.
- The repository is public: no secrets or licensed material in the plan.

## 4. Self-check, then stop

- Every requirement has a task.
- No placeholders (`TBD`, "handle edge cases", "similar to above").
- File, function and field names are consistent between tasks.

Then summarise the plan in Vietnamese (goal, tasks, risks, open points), give its path, and **STOP** until the owner approves.

## 5. After approval

- Update `docs/HANDOFF.md`: the approved plan, the next step and the date.
- Implement the way HANDOFF describes under "Cách làm đang dùng".
