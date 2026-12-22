# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working with files

Whenever files need to be read or edited, delegate it to a Sonnet 5.6 subagent: call the Agent tool with `model: "sonnet"`. This is the user's standing request to use subagents here. Give each one the exact paths, the relevant rules from this file and what to report back. Never have two subagents edit the same file at once. If you are the subagent, do the work directly and do not delegate again.

## What is here

Glyph Foundry is a top-down 2D spell-crafting puzzle/action game. It is a git repository (origin https://github.com/Vinhnq19/Glyph-Foundry, branch `main`). **The repository is public:** never commit secrets, and do not push unless the user asks.

- `index.html`: the playable game for Iteration 1 (rooms 1-4 are playable, 5-10 are planned). One self-contained file (CSS, HTML, JS on a 1280×720 canvas), with no dependencies or build step.
- `Assets/`, `Packages/`, `ProjectSettings/`: a fresh Unity 6000.7.1f1 URP template project with no game code yet.
- `docs/`: local mirror of the live design documents (see below).

Per the GDD, Iteration 1 is built and playtested on the web in `index.html`, and Iteration 2 ports the playtested rules to Unity 6 (C#). Where `index.html` disagrees with the GDD, the GDD wins.

## Design documents (Google is the source of truth)

| Local, read this | Google original, edit this |
|---|---|
| `docs/gdd/<Tab>.tsv`, one file per sheet tab | Sheet `1mFWqDy--MxksoIG4B_GxxL5z0N75Hy61AoCVVt6FUI0` |
| `docs/one-sheet.md` | Doc `19UxtJCzEyX3kPsQpRq9g8RZxrKbfcYmn41Pm8OgrQPE` |

- Read only the tab you need, starting with `docs/gdd/Tổng quan.tsv`, which has a map of the tabs. Rows start with their real sheet row number and the header line holds the column letters, so `#5`, column `D` is cell `D5`.
- Each fact has one home: tunable numbers in `Thông số`, spell damage and cooldown in `Phép`, one row per room in `Phòng`. Other tabs refer to it instead of repeating it.
- The status column uses Đã chốt / Đề xuất / Cần test / Để sau.
- Khu 1 has an approved design in `docs/superpowers/specs/2026-12-22-khu-1-design.md` and a plan, not started, in `docs/superpowers/plans/2026-12-22-khu-1-web.md`.
- A leading `=` marks a formula result. Never overwrite those cells; change their inputs instead.
- Never edit the mirror: the sync overwrites it. Edit the originals with the Google Sheets and Google Docs connectors, then run `python docs/sync_gdocs.py`. Send numbers as numbers, because the sheet uses decimal commas.
- The Windows scheduled task `GlyphFoundry-SyncGDocs` runs the sync every 5 minutes while the user is signed in. Run the script yourself when you need the latest version immediately.
- If `docs/SYNC_ERROR.txt` exists, the mirror may be stale. The usual cause is that link sharing (viewer) was turned off on one of the files.
- The sheet's chart-only dashboard tab, cell comments and images in the doc are not mirrored.

## Commands

Run the game by opening `index.html` in a browser. There is no lint or test suite.

Check the script's syntax:

```powershell
node -e 'const s=require("fs").readFileSync("index.html","utf8").match(/<script>([\s\S]*)<\/script>/)[1]; new Function(s); console.log("syntax ok")'
```

The simulation code has no DOM dependency, so it can run headless in Node. Spell slots start empty, so this assigns a push beam to slot 1, casts it to the right from the spawn point of room index 1 and steps one second (the crate there is just out of beam range, so it stays put):

```powershell
node -e 'const s=require("fs").readFileSync("index.html","utf8"); const a=s.indexOf("// config.js"), b=s.indexOf("// render.js"); const g=new Function(s.slice(a,b)+"; return {createGameState,assignSpellSlot,castSpell,updateGame,getDebugSnapshot}")(); const st=g.createGameState(1); g.assignSpellSlot(st,0,{version:1,form:"beam",effect:"push"}); g.castSpell(st,0,1000,360); for(let i=0;i<60;i++) g.updateGame(st,1/60); console.log(st.reactionLogs, g.getDebugSnapshot(st))'
```

In the browser console, `glyphDebug.snapshot()` returns a read-only view of the current state. Game state is otherwise private to the script's IIFE.

## Prototype architecture

The script is several modules concatenated into one IIFE, marked by comments such as `// config.js`, `// rooms.js`, `// engine.js`, `// render.js` and `// main.js`. The separate source files are not in this folder, so edit `index.html` directly and keep the boundaries:

- **Config and rooms** are data. Tuning values live in `CONFIG`; `createRooms()` returns fresh room definitions.
- **Engine** functions take a `state` object and change it. Keep DOM and canvas access out of them so headless runs keep working.
- **Render** only reads `state`. **Main** owns input, sound, the crafting and victory modals, the `requestAnimationFrame` loop and `syncDOM()`.

A spell is a versioned blueprint, `{ version: 1, form, effect }`: 3 forms (projectile, beam, area) × 3 effects (fire, ice, push). All forms converge on `applySpellEffect()`, which holds the effect × target-type rules. Beams and areas apply their hits once, at cast time; projectiles are swept every frame in `updateGame()`.

- **Slots and cooldowns:** the three slots start as `null`. Each slot has its own timer in `state.slotCooldowns`, with the duration taken from `CONFIG.SPELL_COOLDOWNS` for the spell cast. Re-crafting a slot keeps the remaining time; entering or resetting a room clears it.
- **Run state:** `state.stats` holds time, resets and casts. The engine stays free of audio: it pushes sound names to `state.events`, and Main drains them. `restartGame(state, keepSlots)` starts over from the first room.

**Room design rule:** the player cannot win without crafting. Rooms are laid out around exact ranges (area radius 140, beam 400), so after changing a range or a room, recheck the room solutions.

1 cell is 40 px in the prototype and 32 px in Unity.

Things that are easy to break:

- `applySpellEffect()` can reset the room (melting ice under the player), which replaces the room objects. Callers compare `state.roomRevision` before and after, and stop if it changed. New callers must do the same.
- `state.castHits[castId]` limits each cast to one hit per target `id`, so every room object needs a unique `id`.
- Walls, crates and water use top-left `x, y, width, height`; the player, dummy and enemy use centre `x, y` with `radius`.
- Unfrozen water blocks crates and enemies, but the player can enter it and the room resets.
- Liquid water stops every projectile; frozen water stops only fire ones. Beams and areas pass over water and wood; only walls and closed gates block them.
- A gate with `requiresEnemyDead` stays shut while the enemy lives, even with its plate pressed.
- Push moves a crate 40 px (1 cell). It moves the enemy 100 px in 5 segments, checking for spikes after each one.
- A new effect or form also needs updating in `validateBlueprint()`, `getSpellDescription()`, `CONFIG.SPELL_COOLDOWNS`, `FORMS`/`EFFECTS` and the crafting modal's HTML buttons.

All player-facing text is Vietnamese.
