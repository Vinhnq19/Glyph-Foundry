---
name: glyph-design
description: For the Glyph Foundry project only. Use when designing or changing a room, puzzle, enemy, boss, spell or tool rule, difficulty or hint text, when judging whether a room is too easy, too hard or can be cheesed, or when reading a playtest log. Trigger on "thiết kế phòng", "thiet ke phong", "độ khó", "do kho", "quá dễ", "gợi ý cho phòng", "boss", "cân bằng", "nhật ký chơi", "playtest", "game design".
---

# Glyph Foundry game design

A room is good when the player works out something new and feels clever. Difficulty comes from what they must understand, not from more steps, faster hands, pixel aiming or a rule nobody taught them.

Report in Vietnamese. This skill proposes and tests; it does not change the GDD or the game. Once the owner approves a design, use `glyph-plan` to build it.

## 1. Collect the constraints first

Read, in this order:

1. `docs/HANDOFF.md`: owner feedback and decisions.
2. The newest file in `docs/superpowers/specs/`. Where specs disagree, the newest approved one wins. Its plan in `docs/superpowers/plans/` holds the room recipes.
3. `docs/gdd/Phòng.tsv`: the rows for this room and its neighbours, and the room rules.

Then settle what you are designing against:

- `docs/HANDOFF.md` records what is approved, even if a spec's own header still says it is waiting.
- If an approved design already covers this room or enemy but is not built, start from it: say so first, then propose only what it still lacks.
- Design for the approved rules, built or not. For unbuilt rules, patch them into the scratchpad copy and say they were simulated.
- If a GDD row contradicts a newer approved spec, follow the spec and list the row as a GDD edit for the owner.

List every decision that binds this design, with its source. Then design inside that list. If a draft breaks one, change the draft. If nothing that fits works, show the owner the best design that fits and the one that breaks the decision side by side, and name the decision.

## 2. Design card

Fill in every field. An empty field means the design is not ready to show.

| Field | Content |
|---|---|
| Ràng buộc | The binding decisions from step 1 |
| Đã biết | What the player knows on entry, and the room that taught each item |
| Hiểu lầm | What the player will believe or try first, and what in the room shows them it is wrong |
| Aha | The one new understanding, as a sentence the player could say |
| Chuỗi suy luận | Each deduction, and the visible clue that supports it |
| Các lời giải | Every accepted route, and how each differs in idea, not only in spell |
| Cách lách | The laziest ways to win, and the result of trying each (step 3) |
| So với phòng bên | Deductions needed here against the rooms before and after |
| Sai thì sao | What a wrong attempt costs, and what it teaches |

Two checks on the card:

- A deduction with no visible clue, or resting on something missing from "Đã biết", is an untaught rule. Teach it earlier, add a clue, or remove it.
- If the "Aha" only says "use A, then B, then C", the room is a checklist. Find the relationship between A and B that surprises.

## 3. Try to break it

Before showing a design, try to win it the dull way in the headless engine (`makeBot`, `sweepShots` in `tests/web/harness.cjs`; boss bots in `tests/web/boss-players.cjs`). Prototype in a copy in the scratchpad.

- Repeat one spell without looking at the target.
- Alternate two spells blindly.
- Run in circles, or stand in the safest spot and wait.
- Skip the tool or glyph the room is about.
- For a changed rule: aim the best attack on the old rule at the new one.

Budget: 20 seeds and 180 game seconds per bot, and sweeps limited to the cells and angles that matter. State both in the report. `sweepShots` keeps the player where they cast, so a "cast with Trễ, then run" route needs its own bot (`makeBot` with `cast`, `go`, `wait`; `walkToPlate` for the distance). The boss bots carry one spell each, so a combined route needs a new bot.

Then run every accepted route from the spawn, one bot per route.

Read the results this way:

| Result | What it shows |
|---|---|
| A blind bot wins | The room can be cheesed |
| Blind bots lose | Only that those tricks fail; not that the room is hard for a person |
| A route bot wins | The route exists; not that a player will find it |
| A person plays | Whether it is hard, clear or fun |

## 4. Hints

Three tiers, and each one leaves the next step to the player:

1. **Nhắc chú ý:** where to look, or an odd thing to notice. No rule, spell or tool named.
2. **Nhắc luật:** one rule the player has already met, without applying it here.
3. **Gần hết lời giải:** the key combination, leaving the last step (place, timing or order) open.

Example, for a guard whose shield follows the player:

1. "Để ý xem Lính Khiên nhìn về đâu mỗi khi bạn bước đi."
2. "Khiên chỉ che phía trước mặt nó."
3. "Phép có Trễ nổ sau khi bạn đã rời đi. Lúc đó nó đang nhìn đâu?"

A room with several routes gets hints that do not close any of them until tier 3.

## 5. Playtest log

1. Check the log is complete, and compare each room with its neighbours (and its target time in `Phòng.tsv`, if one is set).
2. Keep three things apart: **Quan sát** (numbers, the player's words), **Suy đoán** (at least two possible causes for each stuck room) and **Cần hỏi** (one question per stuck room that tells those causes apart, such as "Lúc kẹt, bạn nghĩ mình phải làm gì?").
3. Long, with many resets, is not bad by itself: stuck and curious is the goal, stuck and lost is the fault. What the player said decides.
4. One player gives questions. Propose a layout or number change once a second player shows the same problem, or when the log shows a bug or a cheese.
5. Give the rows for the log table in `docs/gdd/Kiểm thử.tsv`, for the owner to approve before they go into the Google Sheet.

## 6. Report

In this order: the proposal in two or three sentences; the design card; hints; what was tested and what was not; the decisions the owner must make, each with a recommendation. Keep each card field to one line or two.

For a quick question ("phòng này dễ quá, làm sao?"), test only the current room, give the direction and the card rows that change, and mark every untested idea **chưa thử**. The full card and step 3 are due before the owner approves the design.

"Vui" and "đủ khó" are the verdicts of the owner and the players. State what would answer them: who should play, what to watch for, and what result would send the design back.

---

Teaching order, "aha" and hint ideas are informed by `puzzle-design` in omer-metin/skills-for-antigravity (Apache-2.0); the text here is original.
