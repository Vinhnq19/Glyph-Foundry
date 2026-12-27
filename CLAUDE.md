# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Start here

Read `docs/HANDOFF.md` first (Vietnamese): current step, next step and owner feedback. After every finished step, update it: state, commit, next step and date.

## Working with files

Whenever files need to be read or edited, delegate it to a Sonnet 5.6 subagent: call the Agent tool with `model: "sonnet"`. This is the user's standing request to use subagents here. Give each one the exact paths, the relevant rules from this file and what to report back. Never have two subagents edit the same file at once. If you are the subagent, do the work directly and do not delegate again.

## What is here

Glyph Foundry is a top-down 2D spell-crafting puzzle/action game. It is a git repository (origin https://github.com/Vinhnq19/Glyph-Foundry). Current work is on branch `khu-1-web`. **The repository is public:** never commit secrets, and do not push unless the user asks. **Commits carry only the owner's name:** never add a `Co-Authored-By` line or any other mention of Claude to a commit message, even if the tool's default asks for it.

- The playable web game for Iteration 1 is `index.html` (CSS, HTML, 1280×720 canvas) plus classic scripts in `web/`, drawn with a vendored PixiJS 8.24.0; playing from the sources needs no install or build step, and `node tools/build.cjs` makes the one-file release. **A four-room prologue and all 10 rooms are playable, with a spirit guide, hints and a playtest log; effects polish is deferred. The owner has played the prologue and given feedback; no new player has.**
- `tests/web/`: headless Node tests of the engine.
- `Assets/`, `Packages/`, `ProjectSettings/`: a fresh Unity 6000.7.1f1 URP template project with no game code yet.
- `docs/`: handoff, Khu 1 spec and plan, and a local mirror of the live design documents (see below).

Per the GDD, Iteration 1 is built and playtested on the web, and Iteration 2 ports the playtested rules to Unity 6 (C#). Where the web game disagrees with the GDD, the GDD wins.

## Design documents (Google is the source of truth)

| Local, read this | Google original, edit this |
|---|---|
| `docs/gdd/<Tab>.tsv`, one file per sheet tab | Sheet `1mFWqDy--MxksoIG4B_GxxL5z0N75Hy61AoCVVt6FUI0` |
| `docs/one-sheet.md` | Doc `19UxtJCzEyX3kPsQpRq9g8RZxrKbfcYmn41Pm8OgrQPE` |

- Read only the tab you need, starting with `docs/gdd/Tổng quan.tsv`, which has a map of the tabs. Rows start with their real sheet row number and the header line holds the column letters, so `#5`, column `D` is cell `D5`.
- Each fact has one home: tunable numbers in `Thông số`, spell damage and cooldown in `Phép`, one row per room in `Phòng`. Other tabs refer to it instead of repeating it.
- The status column uses Đã chốt / Đề xuất / Cần test / Để sau.
- Khu 1 has an approved design in `docs/superpowers/specs/2026-12-22-khu-1-design.md` and a plan in `docs/superpowers/plans/2026-12-22-khu-1-web.md`, partly carried out. The later several-spell design and plan are the `2026-12-23-khu-1-phoi-phep` files beside them (see `docs/HANDOFF.md`). The newest rules and the prologue are the two `2026-12-27` design and plan pairs (`danh-doi-va-nhip`, `mo-dau`).
- A leading `=` marks a formula result. Never overwrite those cells; change their inputs instead.
- Never edit the mirror: the sync overwrites it. Edit the originals with the Google Sheets and Google Docs connectors, then run `python docs/sync_gdocs.py`. Send numbers as numbers, because the sheet uses decimal commas.
- The Windows scheduled task `GlyphFoundry-SyncGDocs` runs the sync every 5 minutes while the user is signed in. Run the script yourself when you need the latest version immediately.
- If `docs/SYNC_ERROR.txt` exists, the mirror may be stale. The usual cause is that link sharing (viewer) was turned off on one of the files.
- The sheet's chart-only dashboard tab, cell comments and images in the doc are not mirrored.

## Commands

Run the game by opening `index.html` in a browser. There is no linter.

```powershell
node --test tests/web/                                   # all tests, several minutes
node --test --test-name-pattern="room 6" tests/web/      # tests whose name matches
node --check web/main.js                                 # syntax; tests skip main.js, render-pixi.js, debug-ui.js, vendor
node tools/build.cjs                                     # dist/glyph-foundry.html: one offline file, debug panel included
```

Headless example (room index 1, push beam cast to the right from the spawn, one second; the crate is out of beam range and stays put):

```powershell
node -e 'const {loadEngine,makeBot}=require("./tests/web/harness.cjs"); const bot=makeBot(loadEngine(),1,"beam-push"); bot.cast(0,1000,360); bot.wait(1); console.log(bot.st.reactionLogs.map(l=>l.text), bot.room().crates[0])'
```

**Browser checks:** the in-app browser pane cannot load the relative `web/*.js` files. Use headless Chrome or Edge (over CDP) on the `file:///D:/Unity/Glyph%20Foundry/index.html` URL; `.superpowers/sdd/2026-12-22-khu-1-web/task-1-report.md` (local only) records how it was done. In the console, `glyphDebug.snapshot()` returns a copy of the main state.

## Prototype architecture

Classic scripts with shared top-level names, no modules, so the game opens from `file://`. The script tags at the end of `index.html` set the load order. A duplicate top-level name breaks loading.

| File | Holds |
|---|---|
| `web/config.js` | `CONFIG`, `FORMS`, `EFFECTS`, `MODIFIERS`, spell descriptions, blueprint validation |
| `web/rooms.js` | `INSCRIPTIONS` and `createRooms()`, fresh room data |
| `web/geometry.js` | collision, rays, mirror reflection, `tracePath`, obstacle lists |
| `web/water.js` | ice time and thaw, drowning, stone pushing, sliding and sinking |
| `web/lamps.js` | lamps that one cast must light together |
| `web/tools.js` | the bronze mirror: place, pick up, rotate, prompt |
| `web/enemies.js` | enemy specs, shield rule, chasing and striking |
| `web/spells.js` | casting, delayed spells, `fireSpell`, hit rules |
| `web/engine.js` | game state, rooms and reset, gates and plates, glyphs, crafting tables, notebook, projectiles, `updateGame` |
| `web/guide.js` | unlocks, pickups, prologue start and skip, the spirit's lines, goals and light trail |
| `web/debug.js`, `web/debug-ui.js` | debug panel (backquote key): room jump, loadout, cheats; in the release too |
| `web/render-pixi.js`, `web/vendor/` | PixiJS drawing, which only reads `state`; the library and its licence |
| `tools/build.cjs` | the one-file release build |
| `web/main.js` | input, sound, modals, HUD (`syncDOM()`), the frame loop |

**Drawing uses PixiJS (owner's decision, 2026-12-23):** write new visuals and effects in `web/render-pixi.js` with the vendored library, not with the canvas 2D API.

Engine files (all but `render-pixi.js`, `main.js`, `debug-ui.js` and the vendor file) take a `state` object and must not touch DOM or canvas. The engine pushes sound names to `state.events` and Main plays them.

A spell is `{ version: 2, form, effect, modifier: null | 'delay' }` (version 1, without `modifier`, is still accepted): 3 forms (projectile, beam, area) × 3 effects (fire, ice, push). All forms converge on `applySpellEffect()`, which holds the effect × target-type rules. Beams and areas hit once, when fired; projectiles are swept every frame.

- **Slots and cooldowns:** a slot is a form: the panel's three rows are projectile, beam, area (keys 1-3), and a form holds one element (`assignSpellSlot()` takes it out of any other slot); elements may repeat. Each slot has its own timer from `CONFIG.SPELL_COOLDOWNS`. Re-crafting keeps the remaining time; entering or resetting a room clears it. Ice also cools down by spell (`state.spellCooldowns`) and stays locked while the same ice spell is pending.
- **Crafting tables:** the panel (E) opens only within `CRAFT_RANGE` (80) of a `room.craftSpots` entry, through `openCrafting()`; `assignSpellSlot()` itself does not ask. With the guide on, `state.guide.toTry` holds glyphs gained and not yet slotted: `getCraftTask()`, `getGuideTrail()` and `getGuideGoal()` lead to the nearest table not behind liquid water (not in P4), and `getCraftArrow()` marks the button to press, then the close button.
- **Unlocks:** `state.unlocks = { casting, forms, effects, slots }` limits casting, assigning and selecting; `canCraft()` (more than one form-element pair) gates E. A room's `pickups` add to it through their `grant`, and the exit stays shut while one is untaken. `createGameState()` has everything unlocked and the guide off; `main.js` calls `startPrologue()`, and the menu's skip (`skipPrologue()`) gives fire on all three forms plus ice and enters room 1.
- **Rooms are data.** Indices 0-9 are rooms 1-10 (index = number − 1); 10-13 are the prologue P1-P4 (keys `p1`-`p4`, `PROLOGUE_ROOM` = 10), and P4 leads to index 0 (key `d1`). `initRoom()` replaces the room with a fresh copy. The exit's `targetRoom: null` (room 10) ends the run.
- **Gates** open when every condition in `requires` holds (default `['plate']`): `'plate'` (all linked plates pressed), `'enemy'` (no living enemy, or the boss on its knees), `'tool'` (mirror owned) or `'lamps'` (all linked lamps lit). A gate does not shut while the player, a living enemy or a stone is in its frame. Plates are pressed by the same three. Once a visit the game says when no stone or enemy is left for a shut plate gate, except gates marked `byHand`.
- **Water and ice** (`water.js`): spell ice lasts `ICE_DURATION` (7 s) and warns first. While the player stands on spell ice, every tile of that cast waits (`getHeldIce()`, grouped by `castId`, never by connected patch). Projectile ice (cooldown 1.8 s) must never hold more than 5 tiles. Fire or a checkpoint restore can still melt it; melting underfoot resets the room. A stone moves along the four straight axes, slides on over ice and sinks into liquid water, which becomes floor. A guard or shield guard drowns when ice melts under its box; the boss does not.
- **Lamps** (`lamps.js`, room 8): only fire lights them, and they stay lit only if one cast reaches every lamp of the gate; otherwise they go out after `LAMP_FLARE`.
- **Mirror:** `state.mirror = { owned, held, x, y, facing, identified }`, rules in `tools.js` (F place or pick up, Q rotate), one 40 px cell, solid to bodies. Once owned it survives reset and room change; a reset restores the entry `facing`. In a room with `hasRack` (room 7) it is not carried.
- **Shot paths:** `tracePath()` returns the straight segments of a beam; projectiles bend in `advanceProjectile()`. Both leave the mirror's centre on an exact axis; Area ignores the mirror. A segment's end is **not** origin + direction × length for off-centre shots: draw with `getPathPoints()`.
- **`fireSpell()`** is where immediate and delayed spells both become beams, projectiles or areas. `direct` is true only for an immediate cast, and turns false after a mirror bend.
- **Delay:** the spell waits in `state.pending` with its cast position and aim, one per slot, with no timer: casting that slot again releases it (`releasePending()`); the cooldown started at the cast starts over then. Gates, mirror and targets are judged at release. It fizzles if its anchor is then inside a closed gate. Reset or room change drops it.
- **Glyphs:** `state.glyphs.delay = { owned, known }`. `owned` when picked up (`room.glyphPickup`, room 7); `known` after a pending spell has been released. Until then its name shows as `???`.
- **Shield** (`shield` and `boss` enemies): the enemy turns to the player at once. While it is not frozen, every `direct` hit is blocked. Otherwise a hit is blocked if its origin (`fromX, fromY`; the mirror after a bend) is in the front 120° arc. Freezing fixes the facing. A blocked hit does nothing, except that a `direct` one on the boss also makes it immune to ice for 5 s. `isShielded()` also turns an unfrozen enemy.
- **Boss** (room 9): 3 wounds by fire, each by a different method from the last: `mirror` if the spell bent, else `freeze` if the boss is frozen, else `delay` (`hurtBoss()`; a straight immediate hit on an unfrozen boss is blocked). A repeat changes nothing; a wound stuns for 1 s. Touching the mirror sends it back to the player's hand.
- **Enemies:** speeds in `CONFIG.ENEMIES` (guard 90, shield 55, boss 80/90/100). In contact an enemy stands and warns for `STRIKE_WINDUP` (0.5 s) before the blow. Ice freezes it for 5 s.
- **Guide** (`guide.js`): `GUIDE_LINES` and `GUIDE_STEPS`. A line shows in `#guide-dialogue` over the footer strip (never over the canvas) and stops the game (`updateGame` returns; casting, crafting and the notebook refuse) until `continueGuide()`: left click in `#app-container`, Space or Enter, ignored for the first 250 ms; Esc and M still work. A step is said once when its `when` holds; only a step later in the array replaces the goal or the trail, so order matters. The engine reports events with `noteGuide()` (`fall`, `waterShot`, `shortShot`, `lampOut`). Vọng's lines are copied from the prologue spec (section 6), which the owner has not approved.
- **Room intro:** with the guide on, entering a main room (not a reset) sets `state.intro`: a 0.72 black layer with the room title and inscription, 3.5-6 s, game stopped, skippable; it counts as read in the notebook. The inscription near its stone is a thin line under the room.
- **HUD and menu:** the HUD keeps spell slots, hearts when there is danger, and a goal that fades (the crafting goal stays until the glyph is slotted). Everything else is in the Esc menu (`state.isMenuOpen`, which pauses the game and refuses casts).
- **Notebook** (N) pauses the game: `getNotebook()` lists glyphs, tools and `state.readInscriptions`. The mirror's description shows once a shot has met it. Notebook, crafting panel and menu are exclusive.
- **Run state:** `state.stats` holds time, resets and casts. `restartGame(state, keepSlots)` starts over; with `keepSlots` it keeps spells, mirror, glyphs, inscriptions and unlocks and starts at room 1, otherwise at `startRoom` (the prologue, locked again).

**Room design rule:** the player cannot win without crafting, and Khu 1 must not be winnable without the mirror or the delay (spec section 1); the owner has since dropped "room 8 needs the mirror" (2026-12-23). Rooms are laid out around exact ranges (area radius 140, beam 400, projectile 480) and on ice time, so after changing a range, a timing or a room, recheck the solutions.

**Tests** (`tests/web/harness.cjs`; its bot reads guide lines and room intros at once; the dialogue and craft guidance are covered in `guide-flow.test.cjs`): `loadEngine()` loads the engine scripts in tag order (it only sees top-level declarations that start at column 0). `makeBot(engine, roomIndex, ...spells)` plays a room; a spell is `"form-effect"` or `"form-effect-delay"`; it fills slots 0, 1, 2 in order and throws if two of them share a form. `bot.release(slot)` sets off a waiting spell. `makeBot` starts room 5 past its first obstacle; set `startOptions.mirrorLessonSolved = false` to start at the spawn as a player does. `reachablePoints`, `sweepShots`, `directHits` and `dryWoodShots` try shots from all over a room, `searchPushes` searches stone pushes, `linesThroughSlit` tries to shoot through a slit, `lampReach` counts lamps per cast. **A layout change in rooms 3-8 must keep the forbidden-solution sweeps empty and the slit tests passing.** The sweeps sample a grid, so they are evidence, not proof.

1 cell is 40 px in the prototype and 32 px in Unity.

Things that are easy to break:

- `applySpellEffect()` can reset the room (melting ice under the player), which replaces the room objects. Callers compare `state.roomRevision` before and after, and stop if it changed. New callers must do the same.
- `state.castHits[castId]` limits each cast to one hit per target `id`, so every object in a room needs a unique `id`.
- Top-level names must be unique across engine and renderer files: a later script silently replaces an earlier function.
- The renderer caches: nodes are keyed by room objects and repainted only when their `paintOnce` signature changes, so put every state that changes a look into it.
- Walls, crates, water, wood, plates, gates, spikes, exit, pedestal and rack use top-left `x, y`; the player, dummy and enemy use centre `x, y` with `radius`.
- Unfrozen water blocks enemies; a stone pushed into it sinks; the player can enter it and the room resets.
- Liquid water stops every projectile; frozen water stops only fire ones. Beams and areas pass over water and wood; only walls and closed gates block them (`getShotBlockers`).
- Push moves a crate 40 px (1 cell) per step, further on ice. It moves an unshielded or flanked enemy 100 px (boss 40) in 5 segments, checking for spikes after each one.
- A boss on its knees is `isDefeated`, not `isDead`: test enemies with `isOut()`. Its speed comes from `speeds`, by wounds taken.
- A slot index means a form in the panel, but `makeBot` and the debug loadout may put any form in any slot.
- A new room with a `pickups` entry must be able to give it: an untaken pickup keeps the exit shut.
- A new effect or form also needs updating in `validateBlueprint()`, `getSpellDescription()`, `CONFIG.SPELL_COOLDOWNS`, `FORMS`/`EFFECTS`, `GLYPH_MEANINGS` and the crafting modal's HTML buttons.

All player-facing text is Vietnamese.
