# Khu 1 "Phối nhiều phép" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add water rules, relayout rooms 3–8 and change the boss rule so that no room from 3 on is won with projectile spells alone or by blind casting, then move drawing to PixiJS and ship one offline HTML file.

**Architecture:** Classic scripts, no modules, the engine free of DOM and canvas. Water rules live in a new engine file `web/water.js`. Debug code is two files that the release build leaves out. Room layouts are data; each room's tests decide its final coordinates.

**Tech Stack:** Plain JavaScript, HTML5 Canvas, WebAudio, `node --test` (Node 26). From Task 13: PixiJS 8.24.0, vendored.

**Spec:** `docs/superpowers/specs/2026-12-23-khu-1-phoi-phep-design.md`

## Global Constraints

- 1 cell = 40 px. Player 180 px/s, radius 14. Beam 400, Projectile 480 at 500 px/s, Area radius 140.
- `CONFIG.ICE_DURATION = 4`, `CONFIG.ICE_WARNING = 1.5`. A stone canal is at least 7 tiles (280 px).
- Water rules W1–W6 and the boss rule are global. No per-room special cases in spell code.
- Player-facing text is Vietnamese with full diacritics.
- Engine files never touch DOM, canvas or audio. Sounds go through `pushEvent`.
- Any call that can reset the room compares `state.roomRevision` before and after.
- Every object id is unique within its room.
- `index.html` must work by double-clicking it.
- Coordinates in room recipes are proposals, **Chưa kiểm tra**. Change the layout, not the rules, until the tests pass.
- `index.html`, `web/render.js` and `web/main.js` are being restyled (visuals only). Start a task that edits them only after that work is committed, and keep the new look.
- Commit locally after each task, update `docs/HANDOFF.md` in the same commit, never push.
- Only edit the files a task names (plus `docs/HANDOFF.md`). Never edit `docs/gdd` or `docs/one-sheet.md`.

## Review Focus

1. Fire melts water while `applyAreaHits` or `applyBeamHits` is looping: melting can reset the room or remove a stone. Loops iterate over copies and stop on a new `roomRevision` (Task 3).
2. Recasting an ice spell from another slot, or a delayed and an immediate cast of it: neither may beat the shared cooldown (Task 3).
3. A shot fired while standing on ice: every form of fire melts the tile underfoot (Task 3).
4. A stone slides into a gate frame, a plate, a mirror or another stone: it stops there and never overlaps (Task 3).
5. A dry spot from which Beam or Area fire reaches a wood door that only a delayed spell or the mirror should reach (Tasks 7, 9, 10).
6. A repeated wound method on the boss changes nothing, not even its freeze (Task 11).
7. Debug flags must change nothing when `state.debug` is absent (Task 1).

## File Structure

| File | Responsibility |
|---|---|
| `web/water.js` (new, after `geometry.js`) | Freeze, thaw, melt, drowning, stone sliding and sinking |
| `web/debug.js` (new, after `engine.js`) | Pure debug functions on `state` |
| `web/debug-ui.js` (new, after `main.js`) | Debug panel DOM and overlay; listed in the harness `UI_SCRIPTS` |
| `web/render-pixi.js` (Task 13, replaces `web/render.js`) | Drawing with PixiJS |
| `web/vendor/pixi.min.js`, `web/vendor/pixi.LICENSE` | Vendored library |
| `tools/build.cjs` | Writes `dist/glyph-foundry.html` |
| `tests/web/harness.cjs` | Loader, bot, sweeps, stone search |
| `tests/web/boss-players.cjs` | Simulated boss players |
| `tests/web/*.test.cjs` | One file per topic; slow sweeps in their own files so `node --test` runs them in parallel |

---

### Task 1: Debug panel

**Files:** Create `web/debug.js`, `web/debug-ui.js`, `tests/web/debug.test.cjs`. Modify `web/engine.js`, `web/enemies.js`, `web/main.js`, `index.html`, `tests/web/harness.cjs` (`UI_SCRIPTS`).

**Interfaces, produces:**
- `debugJumpToRoom(state, number) -> boolean`: `initRoom` of room `number`, with the mirror owned from room 6 on and the delay glyph owned and known from room 8 on (the gear a player normally has on entering).
- `debugSetMirror(state, owned)`, `debugSetDelay(state, owned)`, `debugFillSlots(state, ["beam-ice", "beam-push", "area-fire-delay"])`.
- `debugApplyCheats(state)`: with `state.debug.noCooldown`, zeroes the cooldowns.
- `isInvulnerable(state) -> boolean` in `engine.js`: `Boolean(state.debug && state.debug.invulnerable)`. Checked where water resets the player and where an enemy strikes.
- `debug-ui.js`: `debugControl = { speed: 1, paused: false, step: false }`, `drawDebugOverlay(ctx, state)`. `main.js` uses both only when `typeof debugControl !== 'undefined'`, and runs speeds above 1 as several steps of at most 1/60 s.

- [x] **Step 1:** Write failing tests:

```js
test('jumping to a room gives the gear normally owned there', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  assert.equal(engine.debugJumpToRoom(st, 5), true);
  assert.equal(st.mirror.owned, false);
  engine.debugJumpToRoom(st, 8);
  assert.deepStrictEqual(plain([st.mirror.owned, st.glyphs.delay.owned]), [true, true]);
  assert.equal(engine.debugJumpToRoom(st, 11), false);
});
```
Also: an invulnerable player stands in water and beside the guard for 5 s with 5 hearts and no reset; without `state.debug` both behave as today; `noCooldown` allows two casts in a row.
- [x] **Step 2:** Run `node --test --test-name-pattern="invulnerable|jumping|noCooldown" tests/web/`. Expected: FAIL, `debugJumpToRoom is not a function`.
- [x] **Step 3:** Implement. Backquote (`e.code === 'Backquote'`) toggles the panel: room list, mirror and delay, three slot pickers, invulnerable, no cooldown, speed 0.25/0.5/1/2/4, step one frame, overlay (hitboxes, spell ranges, ice timers, boss hp, stun, immunity and last wound), copy `getDebugSnapshot` as JSON, and the mean and 95th percentile of the drawing time over the last 600 frames.
- [x] **Step 4:** `node --test tests/web/` passes; `node --check web/main.js web/debug-ui.js`. Browser: open by double-click, press `` ` ``, jump to room 8, try each control, console empty; close the panel and play room 1 normally.
- [x] **Step 5:** Commit: `Add a debug panel`.

**Affected tests:** none. **Out of scope:** saving debug settings, editing rooms.

### Task 2: Test helpers for forbidden solutions

**Files:** Modify `tests/web/harness.cjs`. Create `tests/web/harness.test.cjs`.

**Interfaces, produces:**
- `searchPushes(engine, roomIndex, { spells, maxFrozen, success, setup, maxPushes = 10 }) -> path | null`: for every set of `maxFrozen` of the room's water tiles (frozen and kept frozen), breadth-first search over stone positions. A move is one push shot from a reachable point, every 5 degrees, or one per point for Area. States are deduplicated by stone positions, mirror cell, burnt wood and enemy death. Freezing is granted for free, so an empty result is stronger than what a player can do.
- `dryWoodShots(engine, roomIndex, woodId, spells, setup) -> shots[]`: a wrapper of `sweepShots` whose success is "that wood is destroyed and the room did not reset".

- [x] **Step 1:** Failing tests on today's rooms: in room 2 (index 1) with `maxFrozen: 1` and `projectile-push` the search finds the stone on the plate; with `maxFrozen: 0` it returns `null`; `dryWoodShots` on room 1 `wood_exit` with `projectile-fire` is not empty.
- [x] **Step 2:** Run `node --test --test-name-pattern="search|dryWood" tests/web/`. Expected: FAIL, helpers not exported.
- [x] **Step 3:** Implement with `makeBot`, `reachablePoints` and `advanceProjectile`. Each search stays under 20 s.
- [x] **Step 4:** `node --test tests/web/` passes, about a minute. Commit: `Add stone search and wood sweep helpers`.

**Affected tests:** none. **Out of scope:** searching walking paths during a thaw.

### Task 3: Water rules

**Files:** Create `web/water.js`, `tests/web/water.test.cjs`. Modify `web/config.js`, `web/engine.js`, `web/spells.js`, `web/geometry.js`, `web/render.js`, `web/main.js` (slot shade), `index.html`, `tests/web/harness.cjs`, `tests/web/rooms-1-4.test.cjs`.

**Interfaces, produces:**
- Water tile: `isFrozen`, `thawLeft`. Room: `sunk: []` (rects of filled tiles, set by `initRoom`).
- `freezeWater(state, tile)`, `meltWater(state, tile)` (both thaw paths; resets when under the player, sinks a stone, drowns a non-boss enemy), `updateWater(state, dt)` (called from `updateGame` before the water check).
- `pushCrate(state, crate, dirX, dirY)`: the direction is reduced to the dominant axis (tie: horizontal); one 40 px step, then more while the stone's centre is on ice and nothing blocks; a centre over liquid water sinks it (tile moves to `room.sunk`).
- `state.spellCooldowns`: `{ 'form-ice': { left, total } }`, for ice spells only. An ice cast needs the slot timer and the spell timer at 0 and no pending spell of the same form and effect. A delayed ice spell restarts both timers when it fires. `initRoom` clears them. Fire and push are unchanged.
- W6 in `applyBeamHits`: a water tile containing the beam's origin counts as hit by fire.

- [x] **Step 1:** Write failing tests in `water.test.cjs`: ice is solid at 3.9 s and liquid at 4.0 s; thaw under the player resets with a new `roomRevision`; time stops behind panels; a push slides a stone over 7 frozen tiles to the first dry cell; a stone pushed into liquid water, or standing on ice at the thaw, disappears and leaves floor the player walks on; a wall, gate or second stone stops the slide; a guard on ice that thaws or burns is out, a boss is not; re-crafting Ice Bolt into another slot is refused for 1 s; delayed then immediate Ice Bolt fire at least one cooldown apart; standing in the far half of a tile, Beam fire resets the room.

```js
test('projectile ice never holds more than 5 tiles at once', () => {
  assert.equal(maxFrozenTiles(loadEngine(), { tiles: 8 }), 5);
});
```
`maxFrozenTiles` (add to `harness.cjs`): in an emptied copy of room 1 with a straight canal, fire the first bolt from 440 px away, walk up to the edge, then cast whenever allowed; also try one delayed plus one immediate slot; return the largest number of frozen tiles seen.
- [x] **Step 2:** Run `node --test --test-name-pattern="ice|stone|thaw" tests/web/`. Expected: FAIL.
- [x] **Step 3:** Implement. Render: a thawing tile blinks and shows cracks in the last 1.5 s; sunk tiles draw as stone floor. The slot shade shows the larger of the slot and spell timers.
- [x] **Step 4:** Old tests change only with the rule they encode:
  - `rooms-1-4.test` "room 2: freeze the water, cross, area-push solves it": the ice behind now thaws (W1); re-freeze before walking back if the run needs it.
  - `mirror-place` "a placed mirror blocks a pushed crate" (**Chưa kiểm tra**): changes only if it pushes diagonally (four-direction push).
  - Any other failure is a bug unless a rule above explains it. `delay.test` and `boss.test` use fire and push timings, which do not change.
- [x] **Step 5:** `node --test tests/web/` passes. Browser: room 2, freeze, watch the warning and the thaw, push the stone into water. Commit: `Make ice thaw and stones slide and sink`.

**Out of scope:** room layouts, a sliding animation.

### Task 4: Teaching rooms 1 and 2

**Files:** Modify `web/rooms.js`, `tests/web/rooms-1-4.test.cjs`.

Layouts unchanged. Room 2 hint 2 becomes: `'Nước chặn Đạn Thần, còn Tia Năng Lượng lướt qua được. Băng Hàn làm nước đóng thành lối đi, nhưng băng sẽ tan.'`

- [x] **Step 1:** Add tests: room 2 is solved by one Ice bolt and three push bolts inside 4 s; after a thaw with the player inside the cell, re-freezing lets them out; the room 1 sandbox stone sinks into the sandbox water and a reset brings both back.
- [x] **Step 2:** `node --test --test-name-pattern="room [12]" tests/web/` passes. Commit: `Check the teaching rooms under thawing ice`.

**Out of scope:** relayout.

### Task 5: Room 3, the canal and the burning door

**Files:** Modify `web/rooms.js`, `tests/web/boss.test.cjs`. Create `tests/web/room-3.test.cjs`.

**Recipe (Chưa kiểm tra):** partition at x 960 with two openings, both leading to the exit.
- Stone lane, 40 px high: walls `{360,136,400,24}` and `{360,200,400,24}`, stop `{760,136,24,88}`; stone `{400,160}`; 7 water tiles x 440…680 (ending at 720); plate `{720,160}` holding gate `{960,140,24,80}`, `requires: ['plate']`.
- Burning door: wood `{960,440,24,120}`; in front of it a pool of 3 columns x 840…960, y 440…560, corridor walls `{840,416,120,24}` and `{840,560,120,24}`. Every line to the wood crosses water.
- Projectile spells fail on the 7 tiles (stone) and the pool (fire).

`objectiveVi: 'Hai cánh cửa: một cổng đồng chờ khối đá, một rào gỗ sau hồ nước. Mở cửa nào cũng được.'`
Hints: `'Khối đá chỉ trượt xa khi cả dòng nước phía trước đã đóng băng. Lửa nào qua được hồ?'` · `'Đạn Thần đóng từng ô một, ô đầu tan trước khi ô cuối đóng. Đạn lửa không bao giờ qua được nước.'` · `'Đứng sau khối đá, bắn Tia Băng dọc rãnh rồi đẩy một phát. Hoặc bắn Tia Lửa qua hồ vào rào gỗ, đóng băng hồ rồi bước qua.'`

- [x] **Step 1:** Failing tests: solved with `beam-ice` + `projectile-push`; solved with `area-ice` + `beam-push` (second wave from on the ice; if no schedule works, drop this variant and say so); solved with `beam-fire` + `projectile-ice`; `searchPushes` with `maxFrozen: 5` and all three push forms never reaches the plate; `dryWoodShots(..., ['projectile-fire'])` is empty, also with every pool tile pre-frozen; the player cannot walk past the stone in the lane (`linesThroughSlit`).
- [x] **Step 2:** Run `node --test --test-name-pattern="room 3" tests/web/`. Expected: FAIL. Build the layout until all pass.
- [x] **Step 3:** Update the room 3 part of "one run from room 1 to the summary" (it walks the old corridors). Run all tests, play both ways in the browser. Commit: `Rebuild room 3 around the canal and the burning door`.

**Out of scope:** other rooms.

### Task 6: Room 4, the guard on the ice

**Built differently (2026-12-23):** the recipe and hints below were replaced by the "ice bridge" layout (one canal carries the stone and is the guard's only way out; no pond): see `createRooms()` in `web/rooms.js` and `tests/web/room-4.test.cjs`.

**Files:** Modify `web/rooms.js`, `tests/web/rooms-1-4.test.cjs`, `tests/web/gates.test.cjs`, `tests/web/boss.test.cjs`. Create `tests/web/room-4.test.cjs`.

**Recipe (Chưa kiểm tra):** the room 3 stone lane at the top (plate `{720,160}`); gate `{960,290,24,140}` with `requires: ['plate','enemy']`; hall below with the guard at `(760,440)`, a 2×2 pond at `{480,400}` (two tiles 40×80) and spikes `{740,560,80,60}`. No pool door.

`objectiveVi: 'Cổng cần khối đá trên đĩa VÀ Lính gác bị hạ.'`
Hints: `'Lính gác đi thẳng về phía bạn, kể cả lên mặt băng.'` · `'Băng rồi sẽ tan. Ai đang đứng trên đó sẽ chìm. Gai và lửa vẫn dùng được.'` · `'Đưa đá qua rãnh bằng Tia Băng và Xung Lực. Đóng băng ao, đứng bên kia cho lính bước lên, rồi bắn Sóng Lửa hoặc chờ băng tan.'`

- [x] **Step 1:** Failing tests: won by spikes; won by drowning at the thaw; won by drowning with a fire melt; won by fire damage; in each the stone goes by `beam-ice` + push. Forbidden: `searchPushes` with `maxFrozen: 5` never presses the plate; gate shut with the guard alive and the player on the plate; gate shut with the guard dead and the plate empty.
- [x] **Step 2:** Run `node --test --test-name-pattern="room 4" tests/web/`. Expected: FAIL. Build until pass.
- [x] **Step 3:** Rewrite the three old room 4 tests in `rooms-1-4` and the one in `gates` for the new positions (same rules), and room 4 in the full run. All tests pass; browser check. Commit: `Rebuild room 4 with the canal and the pond`.

**Out of scope:** guard pathfinding.

### Task 7: Room 5, the mirror that opens the way

**Files:** Modify `web/rooms.js`, `tests/web/rooms-5-6.test.cjs`, `tests/web/mirror-place.test.cjs`, `tests/web/boss.test.cjs`. Create `tests/web/room-5.test.cjs`, `tests/web/room-5-sweep.test.cjs`.

**Recipe (Chưa kiểm tra):** keep the entrance corridor, pedestal and dummy. No gate requires `'tool'` any more (the engine condition stays).
- Fire niche: an unenterable cell with a 24 px slit on its south side; from it a 3-tile pool runs east to a wood door in the partition. `/` turns a northward shot east. The pool is entered through a side gap over its westmost tile; walls beside the gap are deep enough that no dry spot sees the wood.
- Ice niche: an unenterable cell at the bottom of a closed north–south lane, slit on its west side; stone directly above it, then 7 water tiles, then the plate that holds the exit gate (`requires: ['plate']`). `/` turns an eastward shot north. The path from the slit through the mirror to the last tile stays within 400 px.

`objectiveVi: 'Nhặt gương, rồi tự tìm chỗ đặt nó để mở đường.'`
Hints: `'Có hai hốc bạn không bước vào được. Gương thì đặt vào được.'` · `'Gương trong hốc bẻ tia sang hướng bạn không đứng được. Tia Lửa qua được nước, Đạn Lửa thì không.'` · `'Đặt gương vào hốc dưới hồ rồi bắn Tia Lửa qua khe vào rào gỗ. Hoặc đặt ở cuối rãnh đá, bắn Tia Băng rồi Xung Lực qua khe.'`

- [x] **Step 1:** Failing tests: both ways solve it. Forbidden: without the mirror, `dryWoodShots` with all 9 spells is empty (also with pool tiles frozen) and `searchPushes` with every water tile frozen never presses the plate; with the mirror and projectile spells only, over every placeable mirror cell, the wood survives and `searchPushes` with `maxFrozen: 5` fails; neither niche can be entered.
- [x] **Step 2:** Run `node --test --test-name-pattern="room 5" tests/web/`. Expected: FAIL. Build until pass.
- [x] **Step 3:** Update the tests that encode the old room: "room 5 cannot be left without the mirror" (now by wood and plate, not ownership), "the rooms run 4 to 8…", pedestal cases in `mirror-place`, and room 5 in the full run. All pass; browser check. Commit: `Make room 5 ask for a placed mirror`.

**Out of scope:** changing the mirror rules.

**Built (2026-12-23), replacing the recipe, objective and hints above:** prototype 3 in `.superpowers/sdd/2026-12-23-khu-1-phoi-phep/room-5-design.md` (local only): stone canal with a pocket behind the stone, and a pocket before a pool that is loaded from the ice. See `web/rooms.js` and `tests/web/room-5*.test.cjs`.

### Task 8: Room 6, side hit or drowning

> 2026-12-23: replaced by "Sức nặng" (owner's decision: the shield guard is the weight on the plate and does not have to fall; `.superpowers/sdd/2026-12-23-khu-1-phoi-phep/room-6-design.md`, prototype 2). The recipe, texts and solution list below are no longer used.

**Files:** Modify `web/rooms.js`, `tests/web/rooms-5-6.test.cjs`, `tests/web/rooms-6-sweep*.test.cjs`, `tests/web/boss.test.cjs`. Create `tests/web/room-6-water.test.cjs`.

**Recipe (Chưa kiểm tra):** keep the niche, pen, porch and passage exactly (the owner's west-slit fix stays). Change only the stone channel: widen `w5_channel_top` to `{200,576,400,24}`, move the stop to x 600, stone `{232,608}`, 7 water tiles x 272…552 (40×56), plate at x 552. Add a 2×2 pond in the open just outside the passage gate, around `{800,300}`.

`objectiveVi: 'Rào gỗ khuất sau khe hẹp. Cổng đồng cần khối đá trên đĩa và Lính khiên đã thua.'`
Hint 3: `'Đặt gương vào hốc, đốt rào. Đánh sườn Lính khiên bằng gương, hoặc dụ nó lên ao băng rồi để tan. Sau cùng bắn Tia Băng qua khe cuối rãnh và đẩy đá.'`

- [x] **Step 1:** Failing tests: won by a mirror side hit; won by drowning; both move the stone with `beam-ice` + push. Forbidden: `searchPushes` with `maxFrozen: 5` never presses `plate_r6`; the existing niche and tool sweeps stay empty; the guard cannot be drowned before the fence burns; luring it onto the plate does not open the gate.
- [x] **Step 2:** Run `node --test --test-name-pattern="room 6" tests/web/`. Expected: FAIL. Build until pass.
- [x] **Step 3:** Update "a stone pushed the wrong way stops at the slit and comes back" for the canal, and room 6 in the full run. All pass; browser check. Commit: `Add the canal and the pond to room 6`.

**Out of scope:** shortening `w5_guard_wall` (waits for owner feedback).

### Task 9: Room 7, delay and thawing ice

> Built 2026-12-23 to the owner-approved "be in two places at once" design, which replaces the recipe, objective and hints below: see room 7 in the design spec and `web/rooms.js`.

**Files:** Modify `web/rooms.js`, `tests/web/rooms-7-8.test.cjs`, `tests/web/rooms-7-sweep.test.cjs`, `tests/web/mirror-place.test.cjs`, `tests/web/boss.test.cjs`. Create `tests/web/room-7.test.cjs`.

**Recipe (Chưa kiểm tra):** keep the entrance, glyph and rack.
- Lane 40 px high at y 340: walls `{360,316,344,24}` and `{360,380,344,24}`, stone `{400,340}`, 7 water tiles x 440…680, gate `{720,340,24,40}` held by plate P, stone plate `{744,340}` holding the exit gate, stop at x 784.
- P behind a wall, 6–8 cells of walking from the lane mouth, with no line into the lane.
- Burning door: a wood door in a dead-end pool corridor, entered through a side gap over the westmost pool tile; gap walls at least 80 px deep. No dry spot sees the wood, so fire must be anchored from on the ice and left to go off (W6 resets an immediate one).

`objectiveVi: 'Lời nói chậm lại cho bạn kịp ở chỗ khác.'`
Hints: `'Đá cần cả rãnh đóng băng VÀ cổng cuối rãnh mở. Còn rào gỗ kia chỉ thấy được khi đứng trên hồ.'` · `'Đốt lửa ngay khi đứng trên băng thì tự làm mình rơi. Chữ lạ cho bạn thời gian bước ra.'` · `'Bắn Tia Băng dọc rãnh, neo Xung Lực + Trễ, chạy tới đĩa. Hoặc đóng băng hồ, đứng trên đó neo Tia Lửa + Trễ rồi bước ra.'`

- [x] **Step 1:** Failing tests: way A (`beam-ice`, `beam-push-delay`) and way B (`projectile-ice`, `beam-fire-delay`). Forbidden: without the delay, neither way (sweep the gate and P on a fine grid; `dryWoodShots` for undelayed spells empty); with projectile spells including delayed ones, `searchPushes` with `maxFrozen: 5` fails and the wood survives; P-to-lane-mouth distance checked with `walkToPlate`; nobody can be both on P and in the gate frame.
- [x] **Step 2:** Run `node --test --test-name-pattern="room 7" tests/web/`. Expected: FAIL. Build until pass.
- [x] **Step 3:** Replace the old room 7 tests (the single-cell push no longer exists) and room 7 in the full run. All pass; browser check, timing the run to P by hand. Commit: `Rebuild room 7 around delay and thaw`.

**Out of scope:** new delay rules.

### Task 10: Room 8, delay, mirror and water

> **Thay thế (2026-12-23):** phòng 8 đã dựng theo `.superpowers/sdd/2026-12-23-khu-1-phoi-phep/room-8-design.md` bản V0 (ba ngọn đèn, không còn bắt buộc gương); công thức, lời gợi ý và điều kiện cấm dưới đây không còn hiệu lực.

**Files:** Modify `web/rooms.js`, `tests/web/rooms-7-8.test.cjs`, `tests/web/rooms-8-sweep*.test.cjs`, `tests/web/boss.test.cjs`. Create `tests/web/room-8.test.cjs`.

**Recipe (Chưa kiểm tra, the tightest one):** the lane as today with the slit moved to x 408–432; mirror cell `{400,120}` above it; stone `{440,120}`; 7 water tiles x 480…720; gate `{760,116,24,48}` held by P; stone plate `{788,120}`; stop at x 828. P about 5 cells from the spot below the slit, behind a wall, more than 11 cells from the lane's west end. The beam from below the slit to the last tile is about 394 of 400 px; if that is too tight, shorten the tiles to 36 px (still 7 tiles).

`objectiveVi: 'Khối đá chưa nằm đúng chỗ.'`
Hints: `'Cổng cuối rãnh chỉ mở khi có người trên đĩa, và từ đĩa không thấy rãnh.'` · `'Gương trên khe cho phép rẽ vào rãnh. Băng phải còn khi phép đẩy nổ.'` · `'Đặt gương trên khe, đứng dưới khe bắn Tia Băng lên, neo Xung Lực + Trễ rồi chạy tới đĩa.'`

- [x] **Step 1:** Failing tests: way A (mirror, `beam-ice` through the slit, `beam-push-delay`); way B (`beam-ice-delay` anchored in the west end, then the mirror, then `beam-push-delay` at the slit). Forbidden: no mirror; no delay (including shots from P with the mirror in every valid cell); projectile spells only (`searchPushes`, `maxFrozen: 5`); from P no immediate spell reaches the stone with a single bend.
- [x] **Step 2:** Run `node --test --test-name-pattern="room 8" tests/web/`. Expected: FAIL. Build until pass. If way B cannot be built, stop and tell the owner; do not weaken a forbidden test.
- [x] **Step 3:** Update the old room 8 tests and the full run. All pass; browser check. Commit: `Rebuild room 8 with water`.

**Out of scope:** an enemy in room 8.

### Task 11: Boss (room 9), a different method for each wound

**Files:** Modify `web/rooms.js`, `web/spells.js`, `web/engine.js`, `web/enemies.js`, `web/main.js` (tone), `tests/web/boss.test.cjs`, `tests/web/boss-players.cjs`. Create `tests/web/boss-rule.test.cjs`, `tests/web/boss-blind-1.test.cjs`, `tests/web/boss-blind-2.test.cjs`, `tests/web/boss-blind-3.test.cjs`.

**Interfaces, produces:**
- Boss object in `rooms.js`: `lastWound: null`; a reset clears it with the room.
- `updatePending` calls `fireSpell` with `delayed: true`. `fireSpell(state, {..., direct, delayed = false})` puts `delayed` on the projectile and in the beam and area origins. Beam origin adds `bent: seg.bent`; area origin `bent: false`; `advanceProjectile` origin adds `delayed: p.delayed, bent: p.bends > 0`.
- In `applySpellEffect`: `const method = origin.bent ? 'mirror' : origin.delayed ? 'delay' : 'freeze';` passed to `hurtBoss(state, boss, method)`.
- `hurtBoss` order: stunned (as today), then repeat (`method === boss.lastWound`: no change to hp, `stunTimer`, freeze or `lastWound`; floating `LẶP LẠI — VÔ HIỆU`, log `Người Gác Đền đã quen đòn này. Hãy đánh bằng cách khác.`, event `'repeat'`), then wound (set `lastWound`).
- In the shield branch: a boss hit with `origin.direct` also sets `immuneTimer` to `freezeImmunity` (5 s), with floating `NÓ CẢNH GIÁC BĂNG` and log `Đánh thẳng vào khiên: Người Gác Đền miễn băng 5 giây.`
- `TONES.repeat` in `main.js`, distinct from `block` and `hit`.

Room 9 `objectiveVi: 'Người Gác Đền không trúng cùng một đòn hai lần liền. Hãy đổi cách.'`
Hints: `'Khiên luôn quay về phía bạn, và bắn thẳng vào khiên khiến nó cảnh giác với băng.'` · `'Có ba cách làm nó bị thương: phép Trễ, phép bẻ qua gương, và đánh lén khi nó đóng băng. Không dùng một cách hai lần liền.'` · `'Thả Sóng Lửa + Trễ cho trúng. Rồi đóng băng nó bằng Sóng Băng + Trễ, vòng ra sau lưng bắn Tia Lửa. Sau đó lại dùng Sóng Lửa + Trễ.'`

**Simulated players** (port into `boss-players.cjs`; a throwaway copy exists outside the repository, so build from this description):
- Common: seeded mulberry32. See the boss 0.3 s late (18 frames) and extrapolate from the last 6 seen frames; aim error ±5°. Boss starts at x 700–900, y 120–600 (x 830 if within 70 px of a pillar), player at x 100–220, y 200–520, mirror owned and in hand. Movement: run the ring `[170,130] [500,130] [840,130] [840,360] [840,590] [500,590] [170,590] [170,360]` with `findWay`, next corner within 55 px, turn back (at most once a second) when the boss is nearer to the next corner. A run ends on the boss kneeling, a room reset, or the time limit.
- Blind: `area-fire-delay` and `area-ice-delay` cast in turn without looking at the boss, at least `gap` seconds apart, `gap` = 0, 0.5, 0.75, 1, 1.5, 2.5, or random in 0–3 redrawn after each cast; limit 90 s. Variant: a third slot `beam-fire` shot at the boss steadily (every frame it is ready) or sparsely (every 4, 6, 10 s).
- Blind, mirror standing (new): put the mirror down at a random free cell, never move it, cast the two spells (also `beam-*-delay` and `projectile-*-delay` versions) at it in turn at the same gaps.
- Delay + freeze: delayed fire when the boss is 60–200 px behind and the last method is not `delay`; otherwise delayed ice if it is not immune; while it is frozen, walk to a point 90–250 px behind its fixed facing and shoot `beam-fire` from outside 70°.
- Delay + mirror: delayed fire as above; when the last method is `delay`, use the mirror play of today's `mirrorPlayer` (`bentShot`, `pickSpot`, `dodge`) with `beam-fire`.
- Mirror + freeze: the mirror play with `beam-fire` or `beam-ice` (ice when the last method is `mirror`), then the behind-the-frozen-boss shot; limit 300 s.

**Measured before this plan** (100 seeds, without W5): today's rule, circling with delayed fire 100/100; final rule, blind alternation 0, with steady beam spam 0–1, with sparse beam spam up to 13; delay+freeze 100/100 (28 s), delay+mirror 93/100 (69 s), mirror+freeze 68/100 (139 s). W5 makes delayed ice recharge more slowly, so measure again.

- [ ] **Step 1:** Write failing tests in `boss-rule.test.cjs`: the method for a bent, delayed, bent-and-delayed (`mirror`) and frozen direct hit; delayed fire on a frozen boss is `delay`; a repeat leaves hp, `stunTimer`, `isFrozen`, `freezeTimer` and `lastWound` unchanged and pushes `repeat`; a stunned repeat says `ĐANG CHOÁNG`; a blocked direct cast sets `immuneTimer` to 5 and a blocked delayed one does not; a reset clears `lastWound`; delay+freeze, delay+mirror and mirror+freeze each wound three times and win in arranged positions.

```js
test('boss: the same method does not wound twice in a row', () => {
  const { st, boss } = arena({ spells: ['area-fire-delay'] });
  engine.hurtBoss(st, boss, 'delay');
  boss.stunTimer = 0;
  engine.hurtBoss(st, boss, 'delay');
  assert.equal(boss.hp, 2);
  assert.ok(st.events.includes('repeat'));
});
```
- [ ] **Step 2:** Run `node --test --test-name-pattern="boss" tests/web/`. Expected: FAIL.
- [ ] **Step 3:** Implement. `node --test tests/web/boss-rule.test.cjs` passes.
- [ ] **Step 4:** Change the old tests that encode "any method repeats": "a hit stuns it for a second, and it takes no other then" (second wound uses another method); "faster with each hit taken" (alternate methods); "on its knees it is out of the fight, and the gate opens" (same); "beaten with the delay alone" and "beaten with the mirror alone" (replaced by the three combination tests; assert instead that each alone stops at one wound); "one run from room 1 to the summary" (boss part uses two methods). If an existing test compares a whole hit origin with `deepStrictEqual`, add the new fields (**Chưa kiểm tra**).
- [ ] **Step 5:** Add the blind tests, 20 seeds per rhythm, spread over the three files so they run in parallel. Proposed limits (**Cần test**): no beam or steady beam, at most 1 win in 20 for every rhythm; sparse beam, at most 4 in 20; also for the mirror-standing and delayed beam/projectile players, which nobody has measured. Informed players: at least 18/20 for delay+freeze, 15/20 for delay+mirror, 10/20 for mirror+freeze. If a limit fails, report the numbers to the owner; do not change the limit or the rule yourself.
- [ ] **Step 6:** `node --test tests/web/` passes; note the new suite time. Browser: room 9, see the repeat and immunity texts and hear the sound. Commit: `Ask a different method for each boss wound`.

**Out of scope:** boss pressure (speed, attacks); it is an owner decision after the playtest.

### Task 12: Owner playtest gate

**Files:** Modify `docs/HANDOFF.md` only.

- [ ] **Step 1:** `node --test tests/web/` passes; record the count and time.
- [ ] **Step 2:** Ask the owner to play rooms 1–10 and paste the playtest log. Ask: any win by a route not in the spec; whether 4 s feels harsh in rooms 7–8; whether rooms 3, 5 and 7 feel repetitive; whether the player understood why the boss ignored a hit; whether to increase boss pressure (circling loses under 1 heart of 5).
- [ ] **Step 3:** STOP. Fix feedback as separate small tasks. Tasks 13–15 start only after the owner says the rooms are settled.

### Task 13: PixiJS renderer

Facts checked on 2026-12-23: `npm view pixi.js` gives version 8.24.0, licence MIT; the jsDelivr file list of that version has `dist/pixi.min.js`, 919,821 bytes, which declares a global `var PIXI` and contains no `</script` or `<!--`. Its code mentions `new Worker`, `createObjectURL` and `new Function`; the effect on `file://` and itch.io is **Chưa kiểm tra**. API names below follow version 8 and are **Chưa kiểm tra**; read its docs first.

**Files:** Create `web/vendor/pixi.min.js`, `web/vendor/pixi.LICENSE`, `web/render-pixi.js`. Delete `web/render.js`. Modify `web/main.js`, `web/debug-ui.js`, `index.html`, `tests/web/harness.cjs` (`UI_SCRIPTS`, skip `web/vendor/`).

**Interfaces, produces:** `await createRenderer(canvas) -> { render(state), destroy() }`, built from one draw function per object type (wall, water and ice, wood, crate, plate, gate, spikes, exit, door, rack, mirror, dummy, guard, shield, boss, player, projectile, beam, area, pending spell, floating text, inscription, prompt). It reads `state` and never writes it. `main.js` no longer takes a 2D context; pointer mapping keeps using the same canvas element.

- [ ] **Step 1:** The source of truth for the look is the restyled `web/render.js` as committed at that time; re-read it. Before changing anything, record frame time with the Task 1 meter in a normal Chrome window (rooms 6, 8 and 9 while casting; mean and 95th percentile) and take a screenshot of every room.
- [ ] **Step 2:** Ask the owner before downloading the library (file, source, size). Copy it and its licence.
- [ ] **Step 3:** Port the new look, one draw function per object type: cached `Graphics` for static geometry, pooled objects for moving things, `Text` reused and updated only on change, dashed lines drawn as segments, glow as layered translucent shapes or a filter, gradients as fill gradients or prepared textures.
- [ ] **Step 4:** `node --check web/render-pixi.js`, `node --test tests/web/`. Browser: every room against the screenshots, mirror preview, delay rings, thaw warning, banner, overlay; console empty.
- [ ] **Step 5:** Measure again in the same three rooms and report both sets of numbers. If slower, tell the owner before committing. Commit: `Draw with PixiJS`.

**Out of scope:** new effects, sprites, Three.js.

### Task 14: One-file build

**Files:** Create `tools/build.cjs`, `tests/web/build.test.cjs`. Modify `.gitignore` (add `dist/`).

**Interfaces, produces:** `build(rootDir) -> string`; `node tools/build.cjs` writes `dist/glyph-foundry.html`. It inlines CSS and replaces each `<script src>` with the file's text, in order, leaving out `web/debug.js` and `web/debug-ui.js`; escapes `</script` as `<\/script`; strips `sourceMappingURL` comments; keeps the Pixi licence in a comment. Use a function as the `replace` argument, so `$` in minified code is kept.

- [ ] **Step 1:** Failing test:

```js
test('the release is one file with nothing to fetch and no debug panel', () => {
  const html = build(ROOT);
  assert.equal(/<script[^>]+\bsrc=/i.test(html), false);
  assert.equal(/<link[^>]+href=["'](?!data:)/i.test(html), false);
  assert.equal(/debugJumpToRoom\s*\(|debugControl\s*=/.test(html), false);
  assert.equal(html.match(/<\/script>/gi).length, html.match(/<script>/gi).length);
});
```
- [ ] **Step 2:** `node --test --test-name-pattern="release" tests/web/` fails, then implement until it passes.
- [ ] **Step 3:** Open `dist/glyph-foundry.html` in headless Chrome over `file://` with the network off: room 1 can be cleared, no console errors, no requests besides the file, `` ` `` does nothing. Commit: `Build a single offline HTML file`.

**Out of scope:** minifying the game code, publishing to itch.io.

### Task 15: GDD updates

**Files:** none in the repository besides `docs/HANDOFF.md` and `CLAUDE.md` (notes for water, ice cooldowns, the boss rule, new files). Edit the Google originals only after the owner approves this list, then run `python docs/sync_gdocs.py`.

Cell addresses come from the mirror of 2026-12-23; re-read each cell first. Cells whose mirror text starts with `=` are formula results: never overwrite them, change their inputs or add a note.

| Tab | Cell | Old | New |
|---|---|---|---|
| Vật thể | D7 | Thành sàn đi được. | Thành sàn đi được, tan sau 4 giây. |
| Vật thể | F7 | Người chơi vào nước thì reset. Nước chưa đóng băng chặn đá và địch. | Người chơi vào nước thì reset. Nước lỏng chặn địch và Đạn Thần. Đá vào nước thì chìm, thành sàn. Địch đứng trên băng lúc tan thì chết đuối (trừ boss). |
| Vật thể | E8, F8 | công thức | không sửa; thêm luật trượt và 4 hướng vào một dòng mới cuối thẻ |
| Thông số | dòng 46 (mới) | | Vật thể, iceDuration, 4, giây, Băng tan sau thời gian này, Cần test |
| Thông số | dòng 47 (mới) | | Vật thể, iceWarning, 1.5, giây, Cảnh báo trước khi tan, Cần test |
| Thông số | dòng 48 (mới) | | Địch, ghi chú: bossHits tính mỗi đòn khác cách đòn trước; bắn thẳng vào khiên gây miễn băng bossFreezeImmune giây |
| Phép | C7 | 3 ô, trống lúc đầu. Mỗi ô hồi chiêu riêng, đổi phép không xóa hồi chiêu. | Như cũ, thêm: phép Băng cùng hình thái dùng chung một hồi chiêu ở mọi ô. |
| Phép | C19 | Nguyên tố duy nhất gây sát thương. Đốt gỗ, làm tan băng. | Nguyên tố duy nhất gây sát thương. Đốt gỗ, làm tan băng, kể cả ô đang đứng. |
| Phép | C28 | Hồi chiêu tính từ lúc bấm. Mỗi ô tối đa một phép đang chờ. Mở bảng ghép thì thời gian chờ cũng dừng. Reset hoặc qua phòng thì hủy. | Như cũ, thêm: riêng phép Băng Trễ tính hồi chiêu từ lúc nổ. |
| Kẻ địch | dòng mới (vị trí **Chưa kiểm tra**) | | Băng tan dưới chân: Lính gác và Lính khiên chết đuối; boss không. |
| Kẻ địch | E6 (công thức) | 3 đòn Fire trúng ngoài cung khiên. Thua thì quỳ xuống và mở cửa, không chết. | ghi chú: ba đòn, không đòn nào cùng cách với đòn liền trước |
| Kẻ địch | E10 (công thức) | Ngoài cung khiên thì mất một đòn và choáng 1 giây. Đang choáng không nhận sát thương, nhiều phép Trễ nổ cùng lúc chỉ tính một. | ghi chú: đòn lặp cách vô hiệu; cách gồm gương, Trễ, đóng băng |
| Kẻ địch | E11 (công thức) | Như Lính khiên, sau đó miễn nhiễm băng 5 giây. | ghi chú: bắn thẳng vào khiên cũng gây miễn băng 5 giây |
| Phòng | E7 | (a) Đóng băng nước để đi qua. (b) Đốt gỗ rồi đẩy đá khỏi hành lang. | (a) Đóng băng cả rãnh, đá trượt lên đĩa. (b) Đốt rào sau hồ bằng Tia hoặc Vùng Lửa rồi qua hồ. |
| Phòng | F7 | Qua phòng mà không dùng phép. | Qua phòng chỉ bằng Đạn Thần. |
| Phòng | E8 | Đá đè đĩa và hạ Lính gác: (a) bằng Fire, (b) đẩy vào gai. | Đá trượt qua rãnh băng lên đĩa và hạ Lính gác: (a) Fire, (b) gai, (c) chết đuối khi băng tan (GDD chưa ghi cách này). |
| Phòng | F8 | Cổng mở khi Lính gác còn sống. Đóng băng không thay được việc hạ. | Như cũ, thêm: qua phòng chỉ bằng Đạn Thần. |
| Phòng | C9 | Phát hiện gương bẻ phép. Nhặt gương thì thông đường bắn. | Phát hiện gương bẻ phép, rồi tự đặt nó vào chỗ mình không đứng được. |
| Phòng | D9 (**Chưa kiểm tra**: ô mirror cũ khác) | Gương trên bệ, rào gỗ thẳng sau gương, bù nhìn ở hốc bên. | Gương trên bệ, bù nhìn, rãnh 7 ô với đá ở đầu xa và đĩa ở đầu gần, hồ 3 × 2 ô, hai hốc chỉ gương vào được, rào gỗ, cổng đồng. |
| Phòng | E9 | Bắn thẳng bị bẻ sang hốc bên, bù nhìn bốc cháy. Nhặt gương rồi đốt rào. | (a) Gương vào hốc sau lưng đá, đóng băng rãnh, đẩy qua gương để đá về đĩa. (b) Đóng băng hồ, từ trên băng đặt gương vào hốc trước hồ, về chỗ khô bắn Tia Lửa vào rào, đóng băng lại rồi qua. |
| Phòng | F9 | Rời phòng khi chưa nhặt gương. Đi tắt bằng Area (phải dùng tường hoặc khoảng cách để chặn). | Qua phòng mà không đặt gương. Chỉ dùng Đạn Thần. |
| Phòng | C11 | Nhặt glyph Trễ và học hẹn giờ. | Nhặt glyph Trễ: để phép lại một chỗ còn mình đứng chỗ khác. |
| Phòng | D11 | Glyph, đĩa, cổng, giá treo gương. | Glyph, giá gương, đĩa người, ngách có cổng nhỏ và hai khối đá (hòn đầu bị 4 chốt kẹp), đĩa đá, hồ cụt, rào gỗ cao, cổng đồng. |
| Phòng | H9, I9 (**Chưa kiểm tra**) | (trống hoặc số cũ) | Thời gian mục tiêu chưa có người chơi; I9: Cần test |
| Phòng | C12 (phòng 8) | 8 · Đồng hồ câm | 8 · Đèn chung lời |
| Phòng | D12, E12 | đĩa, cổng, gương, đích sau cổng; tia Trễ qua cổng rồi bẻ góc | Ba đèn một dây, hồ giữa, đèn Bắc sau cửa chớp có đĩa, một hòn đá, cặp đèn dạy ở lối vào. Sóng Lửa + Trễ neo trên băng giữa hồ; người (A) hoặc đá (B) giữ đĩa. |
| Phòng | F12 | Giải mà thiếu gương hoặc Trễ. Phép tức thời từ đĩa tới đích. | Thắp bộ ba mà thiếu Sóng hoặc Trễ, hoặc thắp lần lượt. (Bỏ luật "phải cần gương", chủ dự án duyệt 2026-12-23.) |
| Vật thể | dòng mới | | Đèn: chậu 40 × 40, đặc. Chỉ Lửa thắp. Đèn cùng dây chỉ sáng hẳn khi một lần thi triển chạm đủ cả bộ, nếu không thì bùng rồi tắt. Đạn dừng ở đèn đầu tiên; Tia và Sóng đi qua. |
| Hình và tiếng | dòng mới | | Đèn tắt: chậu rỗng, sợi bấc. Bùng: lửa nhỏ, vòng đứt. Cả bộ sáng: lửa cao, bốn vạch hào quang. Tiếng: bùng, tắt, sáng cả bộ. Phép Sóng Trễ đang chờ: vòng mờ cho thấy tầm. |
| Thông số | dòng 49 (mới) | | Vật thể, lampFlare, 0,8, giây, Đèn lẻ bùng rồi tắt, Cần test |
| Phòng | B10 (**Chưa kiểm tra**) | 6 · Góc khuất | 6 · Sức nặng |
| Phòng | C10 (**Chưa kiểm tra**) | Học luật khiên, dùng gương đánh vào sườn. | Lính khiên là vật nặng: không cần thắng nó, chỉ cần nó đứng đúng chỗ. |
| Phòng | D10 (**Chưa kiểm tra**) | Rào gỗ sau góc tường, Lính khiên, gương, đá trong hốc ngang, đĩa, cổng. | Lính khiên, gương, hành lang có dòng nước 6 ô, đĩa, cổng đồng. Không có đá. |
| Phòng | E10 (**Chưa kiểm tra**) | Đốt rào để thả Lính khiên, dùng gương bẻ phép vào sườn nó, rồi đẩy đá ra đĩa. | (a) Đóng băng cả dòng, gương chặn lối ra, dụ lính lên đĩa. (b) Gương dưới lối ra, Băng đi qua gương vào sườn lính trên đĩa rồi chạy qua cổng. |
| Phòng | F10 (**Chưa kiểm tra**) | Giải mà không cần gương. Dụ Lính khiên lên đĩa để mở cổng (cổng còn đòi nó đã thua). Area đi tắt. Phòng không có gai. | Qua phòng không gương hoặc chỉ Đạn Thần. Lính chết mà cổng vẫn mở. |
| Kiểm thử | C20 (**Chưa kiểm tra**) | Thử giải không dùng gương; dụ Lính khiên lên đĩa; chạy vòng ra sau rồi bắn thẳng. | Thử giải không dùng gương; chỉ Đạn Thần; tự đè đĩa rồi chạy; dụ lính lên đĩa rồi đua tới cổng; hạ lính. |
| Kẻ địch | D6, D7 (**Chưa kiểm tra**; công thức, không ghi đè) | | thêm ghi chú: Lính khiên đè được đĩa đá; ở phòng 6 không cần hạ nó, hạ nó thì mất vật nặng |
| Phòng | E11 | Đặt phép Trễ rồi chạy tới đĩa để mở cổng cho phép bay qua. Gương nằm lại trên giá. | (a) Neo Tia hoặc Sóng Xung Lực + Trễ trước ngách rồi lên đĩa. (b) Đóng băng hồ, trên băng neo Tia hoặc Sóng Lửa + Trễ, lên bờ, rồi qua hồ. Gương nằm lại trên giá. |
| Phòng | F11 (công thức) | | không sửa |
| Phòng | E12 | Tia bắn trễ qua cổng rồi bẻ góc tới đích. Có ít nhất hai cách bố trí. | Đóng băng rãnh và đẩy Trễ qua gương; hai cách tạo băng. |
| Phòng | F12 | Giải mà thiếu gương hoặc Trễ. Phép tức thời từ đĩa tới đích chỉ với một lần bẻ (phải cần ít nhất hai). | Như cũ, thêm: chỉ dùng Đạn Thần. |
| Phòng | E13 | Đánh từ phía sau bằng Trễ hoặc gương. Thắng được chỉ với Trễ, và chỉ với gương. | Ba cách gây thương: Trễ, gương, đánh lén khi đóng băng; không lặp cách liền nhau, nên cần ít nhất hai cách. |
| Lộ trình | E40 | Thắng được chỉ với Trễ và chỉ với gương, không thắng được bằng bắn trực diện. | Thắng được bằng ba cặp cách; không thắng được bằng một cách, bắn trực diện hay luân phiên mù. |
| Kiểm thử | C23 | Chỉ bắn từ phía trước; nổ nhiều phép Trễ cùng lúc; đóng băng liên tục; thử ghim bằng gương. | Như cũ, thêm: lặp một cách hai lần; luân phiên lửa và băng không nhìn boss; để gương đứng sẵn rồi bắn mù. |
| Kiểm thử | F36:F38 (công thức: 2,4 / 3,6 / 4) | thời gian hạ boss | không ghi đè; thêm ghi chú: số này giả định bắn lặp một phép, không còn đúng |

Also: the one-sheet's room 2–4 bullets and its Water bullet need the same changes (quote old and new to the owner when editing). `Để sau` row 15 mentions timed ice bridges; ask whether to remove that part.

- [ ] **Step 1:** Show the owner the list with final numbers from the tests. STOP until approved.
- [ ] **Step 2:** Edit the originals, sync, check the mirror diff. Commit: `Sync the design documents with the water and boss rules`.
