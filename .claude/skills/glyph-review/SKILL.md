---
name: glyph-review
description: Read-only review of Glyph Foundry changes (uncommitted work, a branch, named files) for real defects, with evidence from syntax checks and tests. Use when the user says "review", "rà soát", "ra soat", "kiểm tra code", "kiem tra code", "check diff".
---

# Glyph Foundry review

Read-only: do not edit, commit or push. Report to the user in Vietnamese. `CLAUDE.md` holds the rules; reread the relevant sections before judging.

## 1. Scope

Take the first that applies, and state it in the report:

1. What the user named.
2. Uncommitted changes, including untracked files (`git status --short`, `git diff HEAD`).
3. The branch against `main` (`git diff main...HEAD`).

Split a large diff (such as a whole branch) by area (engine, rooms, UI, tests) instead of skimming it.

## 2. Independent reviewer

- If this session wrote the code, start a fresh subagent (Agent tool, `model: "sonnet"`, per `CLAUDE.md`). Give it the scope, the spec or plan section and the checklist below, without your reasoning. Then confirm each finding in the code yourself before reporting it.
- Use Antigravity or Codex only if the user asks, through the `trio-orchestrator` skill.
- If you are already a subagent, review directly.

## 3. Checklist

- **Room reset:** callers of anything that can reset the room (`applySpellEffect()`) compare `state.roomRevision` before and after, and stop if it changed.
- **Ids:** `state.castHits` needs a unique `id` on every object in a room.
- **Engine purity:** only `web/render-pixi.js`, `web/main.js` and `web/debug-ui.js` touch DOM, canvas or audio; sounds go through `state.events`.
- **Loading:** no duplicate top-level names; script order at the end of `index.html`; `tests/web/harness.cjs` only sees declarations starting at column 0.
- **Coordinates:** top-left `x, y` for tiles and objects, centre `x, y` with `radius` for player, dummy and enemy; draw bent or off-centre shots with `getPathPoints()`.
- **Design:** rooms cannot be won without crafting, Khu 1 not without the mirror or delay; after a range or layout change the sweeps and slit tests still hold.
- **New effect or form:** `validateBlueprint()`, `getSpellDescription()`, `CONFIG.SPELL_COOLDOWNS`, `FORMS`/`EFFECTS`, `GLYPH_MEANINGS`, crafting modal buttons in `index.html`.
- **Text and numbers:** player text is Vietnamese with full diacritics; numbers match the GDD.
- **Repo:** no hand edits to `docs/gdd/*.tsv` or `docs/one-sheet.md`; no secrets or licensed material (the repository is public).
- **Unity:** once C# game code exists, also use the `unity-code-review` skill when available.

## 4. Evidence

- `node --check <file>` on each changed web JS file.
- `node --test tests/web/` (files already run in parallel). Report the real pass and fail counts.
- Tests do not load `web/main.js`, `web/render-pixi.js` or `web/debug-ui.js`. Check changes there in a browser as `CLAUDE.md` describes under "Browser checks", or list them as not verified.

## 5. Report

Findings only, most severe first, one per line:

`[Nặng|Vừa|Nhẹ] path:line — vấn đề — hậu quả — cách sửa`

Each needs a concrete failure case (input or sequence, and the wrong result). Then two short lists, `Đã verify` and `Chưa verify`. If there are no findings, say so plainly without padding. End by asking which findings to fix.
