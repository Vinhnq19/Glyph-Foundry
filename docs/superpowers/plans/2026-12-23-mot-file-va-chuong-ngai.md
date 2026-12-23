# Nhiều chướng ngại vật và bản HTML có debug: kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Thêm chướng ngại thứ hai cho đoạn 2, 5, 6, 9 và làm cảnh sinh động hơn. Bản HTML cuối (`dist/glyph-foundry.html`) có luôn bảng debug và nút QUA MÀN.

**Architecture:** Giữ như cũ: sửa trong `index.html` và `web/*.js`, `node tools/build.cjs` gom thành một file. Chủ dự án đã bỏ ý gom hẳn nguồn về một file (2026-12-23).

**Tech Stack:** HTML, CSS, JavaScript không module, PixiJS 8.24.0 nhúng sẵn, `node --test`.

**Trạng thái (2026-12-24):** Task 6 xong cho đoạn 2 và 6 (đoạn 5 bỏ, Task 7 bỏ). Task 9 chưa làm; danh sách ô GDD đã có ở `docs/gdd-changes-chuong-ngai.md`, chờ duyệt.

**Spec:** `docs/superpowers/specs/2026-12-23-nhieu-chuong-ngai-design.md`

**Trạng thái:** chủ dự án duyệt 2026-12-23; Task 1, 2, 3, 4, 5, 8 xong; Task 7 bỏ; Task 6 chờ chủ dự án chọn đoạn; Task 9 còn lại.

## Global Constraints

- `index.html` mở bằng nhấp đúp, `file://`, không mạng, không cần build.
- Khối engine không chạm DOM, canvas hay PixiJS. Hình ảnh viết bằng PixiJS.
- Tên khai báo ở cột 0 là duy nhất giữa mọi file trong `web/`.
- Chữ cho người chơi bằng tiếng Việt; 10 dòng khắc của chủ dự án giữ nguyên từng chữ.
- Khó vì suy luận, không vì phản xạ hay ngắm từng pixel. Mỗi đoạn có hơn một cách qua.
- Luật và bố cục của câu đố đang có không đổi, trừ phần nêu trong task.
- Hai agent không sửa cùng một file cùng lúc.
- Repo công khai. Không push khi chưa được bảo.

## Review Focus

- Bản gom có debug nhưng phím debug đụng phím chơi, hoặc debug bật sẵn làm người chơi bối rối.
- Mốc giữa đoạn để lọt trạng thái: phép chờ, hồi chiêu Băng, gương, `castHits`, lính đã chết.
- Chướng ngại mới bị qua bằng cách lười, hoặc bắn xuyên từ câu đố đầu sang sảnh.
- Boss kẹt vào mảng đá; vật trang trí trông giống vật chơi.

## File Structure

Không đổi. Mới: `tests/web/checkpoint.test.cjs`, `tests/web/second-obstacles.test.cjs`. Dọn: worktree cũ `.claude/worktrees/agent-ab756eac010f6cc8e` sau Task 1.

---

### Task 1: Khép lại phần hình đang dở

**Files:** Modify `web/render-pixi.js`. Nguồn: thay đổi chưa commit trong `.claude/worktrees/agent-ab756eac010f6cc8e` (79 dòng thêm, 25 dòng bớt).

**Interfaces:** không đổi.

- [x] Hoàn tất: lính bị thương nhận ra được mà không cần đọc số máu; mảng tường lớn ở đoạn 4 và 6 dịu lại; kiểm tra phù điêu ở (640, 390).
- [x] Kiểm tra độc lập toàn bộ phần hình (`2126138` và phần này): thứ tự vẽ, chữ ký `paintOnce`, rò rỉ khi đổi đoạn, khôi phục WebGL, dễ đọc ở cỡ thật.
- [x] `node --check web/render-pixi.js`; `node --test tests/web/` đạt hết (hiện 566). Chrome: 10 đoạn, mọi trạng thái lính và boss, console sạch.
- [x] Commit: `Make hurt guards readable and calm the big walls`.

**Ngoài phạm vi:** cảnh động (Task 8).

### Task 2: Bản HTML cuối có debug

**Files:** Modify `tools/build.cjs`, `tests/web/build.test.cjs`, `CLAUDE.md` (hai chỗ ghi "no debug panel" và "left out of the release").

**Interfaces:** `build(rootDir) -> string` nhúng cả `web/debug.js`, `web/debug-ui.js` và `window.glyphDebug`.

- [x] Test trước: đổi test "the release is one file with nothing to fetch and no debug panel" thành có debug: chứa `debugJumpToRoom`, nút QUA MÀN, mọi thẻ script của `index.html` đều được nhúng đúng thứ tự. Vẫn không tải gì từ ngoài.
- [x] `node --test tests/web/build.test.cjs` trượt; bỏ `DEBUG_SCRIPTS` và `DEBUG_HOOK`; test đạt.
- [x] Chrome, `file://`, chép riêng file, tắt mạng: nút QUA MÀN, phím P và phím `` ` `` chạy; console sạch.
- [x] Commit: `Keep the debug panel in the one-file build`.

### Task 3: Dọn worktree cũ

- [x] Sau khi Task 1 đã lấy hết phần sửa dở: xem lại `git status` và `git diff` trong worktree, rồi xóa nó và nhánh của nó.

### Task 4: Thử bốn chướng ngại, chưa dựng

**Files:** chỉ scratchpad và `.superpowers/sdd/2026-12-23-mot-file-va-chuong-ngai/doan-{2,5,6,9}-design.md`.

- [x] Mỗi đoạn một agent, chạy song song trên bản sao: dựng nháp, viết thẻ thiết kế theo `glyph-design`, thử phá bằng cách lười (20 hạt giống, tối đa 180 giây chơi mỗi bot), và một bot cho mỗi lối giải từ chỗ xuất phát.
- [x] Đoạn 2: tỉ lệ người chơi ngây thơ qua suối; đo thời gian đi trên băng.
- [x] Đoạn 5: quét mọi chỗ đứng với Tia, Đạn, Sóng: **không** đốt được rễ khi chưa đặt gương. Ít nhất hai chỗ đặt gương dùng được, mỗi chỗ có dung sai ngắm từ 5° trở lên.
- [x] Đoạn 6: `searchPushes` tìm mọi vị trí đá; vị trí nào hỏng thì phải báo ngay. Quét: không đốt được rễ từ bờ khi chưa có đá chìm. Hai lối giải chạy trọn, kể cả khi gương đã bỏ lại phía sau.
- [x] Đoạn 9: bot chạy vòng mất nhiều tim hơn bây giờ; boss không kẹt; ba cách đánh giữ tỉ lệ thắng trong khoảng ±10 điểm so với 93, 87, 68 trên 100.
- [x] Đoạn nào không đạt sau hai lần thử thì bỏ, chỉ làm đẹp.
- [x] **DỪNG:** gửi chủ dự án ảnh nháp và thẻ của bốn đoạn. Chỉ dựng đoạn được duyệt.

### Task 5: Mốc giữa đoạn

**Files:** Modify `web/engine.js`, `web/water.js`, `web/debug.js`, `web/render-pixi.js`. Create `tests/web/checkpoint.test.cjs`.

**Interfaces, produces:** dữ liệu đoạn `checkpoint: { x, y, width, height, spawn: { x, y } }`; `reachCheckpoint(state)` gọi trong `updateGame`; `state.checkpoint = { roomIndex, room, mirror } | null`; `resetCurrentRoom(state, reason, { full = false } = {})`: rơi nước thì về mốc nếu có, phím R và nút Đặt lại luôn `full: true`.

- [x] Test trước: qua vạch rồi rơi thì đá, rễ, gương, cổng, lính như lúc qua vạch; băng, đạn, phép chờ, hồi chiêu, `castHits` đã xóa; `roomRevision` tăng; R về đầu đoạn; sang đoạn khác hoặc chơi lại thì hết mốc; đoạn không có mốc giữ hành vi cũ; `id` không trùng.
- [x] `node --test tests/web/checkpoint.test.cjs` trượt, rồi viết cho đạt.
- [x] Hình: vạch đá trên sàn, sáng lên khi đã ghi. Chrome: rơi trước và sau vạch.
- [x] Commit: `Fall back to a mark inside the segment`.

**Ngoài phạm vi:** lưu tiến độ khi đóng trình duyệt.

### Task 6: Dựng đoạn 2, 5, 6

**Files:** Modify `web/rooms.js`. Modify `tests/web/rooms-1-4.test.cjs`, `room-5.test.cjs`, `room-6.test.cjs`. Create `tests/web/second-obstacles.test.cjs`.

Sau khi thử (Task 4): đoạn 5 bỏ; đoạn 2 và 6 đạt nháp, chờ duyệt; đoạn 6 phải sửa `noteNoWeight()` để không đếm đá ở sảnh sau cổng; đoạn 2 phải thêm bước đóng băng vào 3 bot phòng 2 trong `rooms-1-4.test.cjs`.

- [x] Mỗi đoạn một commit, theo thứ tự 2, 5, 6. Test trước: mọi lối giải trong thẻ đã duyệt, các bài quét cấm ở Task 4, và lối giải **trọn đoạn** từ chỗ xuất phát tới lối ra.
- [x] Mọi bài quét cũ của đoạn đó vẫn rỗng; `one run from room 1 to the summary` vẫn đạt.
- [x] Cập nhật mục tiêu và ba mức gợi ý theo `glyph-design`; không khóa lối nào trước mức 3.
- [x] Chrome: chơi thật từng đoạn bằng phím và chuột.
- [x] Commit: `Add a narrow stream to segment 2`, `Add a blind corner to segment 5`, `Add the stone landing to segment 6`.

### Task 7: Mảng đá rơi ở boss

**Bỏ** sau khi thử, xem thẻ đoạn 9.

**Files:** Modify `web/enemies.js`, `web/render-pixi.js`. Modify `tests/web/boss.test.cjs`, `boss-players.cjs`.

**Interfaces, produces:** `dropSlab(state, boss)` gọi trong `hurtBoss()` sau vết 1 và 2, thêm khối đá `slab_1`, `slab_2` vào `room.crates` ở ô trống gần nhất, không đè người chơi, gương hay cửa.

- [ ] Test trước: đúng hai mảng, `id` riêng, không rơi lên người chơi, gương, cổng; hết chỗ thì không rơi; reset thì mất.
- [ ] Bot boss đạt ngưỡng của Task 4. Boss không đứng yên quá 2 giây khi người chơi còn di chuyển.
- [ ] Hình mảng đá khớp với phần vừa mất trên thân boss.
- [ ] Commit: `Leave the keeper's fallen slabs in the hall`.

### Task 8: Cảnh sinh động

**Files:** Modify `web/render-pixi.js`.

- [x] Nước lăn tăn, lá và bóng cá; cá đứng yên khi đóng băng. Rào gỗ vẽ thành rễ. Hơi nước khi lửa gặp băng. Đom đóm và bụi theo từng nhóm đoạn (mục 5 của spec).
- [x] Không ghi vào `state`, không va chạm. Không gần giống gai, đĩa, đạn hay vòng phép chờ.
- [x] Đo khung hình trên GPU thật ở đoạn 3, 6, 9: tăng không quá 0,5 ms so với trước. Số vật vẽ không tăng sau 50 lần đổi đoạn. Giảm chuyển động thì đứng yên.
- [x] Ảnh 10 đoạn trước và sau. Commit: `Bring the ruins to life`.

### Task 9: Kiểm tra cuối và GDD

- [ ] Rà soát độc lập toàn bộ thay đổi; một đợt sửa; `node --test tests/web/` đạt hết; Chrome chạy trọn 10 đoạn.
- [ ] Lập danh sách ô GDD cần sửa (Phòng: Lời giải, Thử thách, Phải chặn; Kẻ địch: mảng đá; Vật thể: mốc; Hình và tiếng: cảnh động) cho chủ dự án duyệt, rồi mới ghi lên Google.
- [ ] Cập nhật `docs/HANDOFF.md`.

## Tự kiểm tra

- "File html sau cùng cũng có nút debug": Task 2. Gom nguồn về một file: đã bỏ theo lời chủ dự án.
- "Nhiều hơn 1 chướng ngại vật": spec mục 2, 3; Task 4–7. "Sinh động": Task 8. "Các khu vực đầu thêm cho đẹp": đoạn 1, 3, 4 chỉ làm đẹp, đoạn 2 thêm nhẹ.
- `Chưa kiểm tra`: chướng ngại mới có giải được đúng như dự định; boss đi quanh mảng đá có ổn không (`findWay` đã tính khối đá là vật cản).
