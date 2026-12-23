# Một file HTML và nhiều chướng ngại vật: kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Gom toàn bộ game, kể cả PixiJS và bảng debug, vào một `index.html` duy nhất và chỉ làm trên file đó. Sau đó thêm chướng ngại thứ hai cho đoạn 2, 5, 6, 9 và làm cảnh sinh động hơn.

**Architecture:** `index.html` giữ nhiều khối `<script data-file="...">`, mỗi khối là một file `web/*.js` cũ, giữ nguyên thứ tự và ranh giới. Test đọc từng khối từ file này. PixiJS nằm ở khối cuối để phần code game ở đầu file dễ đọc; game khởi động ở `DOMContentLoaded`.

**Tech Stack:** HTML, CSS, JavaScript không module, PixiJS 8.24.0 nhúng sẵn, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-23-nhieu-chuong-ngai-design.md`

**Trạng thái:** chờ chủ dự án duyệt.

## Global Constraints

- Mở bằng nhấp đúp, `file://`, không mạng, không bước build.
- Khối engine không chạm DOM, canvas hay PixiJS. Hình ảnh viết bằng PixiJS.
- Tên khai báo ở cột 0 là duy nhất trong cả file.
- Không khối nào chứa `</script` hoặc `<!--`.
- Chữ cho người chơi bằng tiếng Việt; 10 dòng khắc của chủ dự án giữ nguyên từng chữ.
- Khó vì suy luận, không vì phản xạ hay ngắm từng pixel. Mỗi đoạn có hơn một cách qua.
- Luật và bố cục của câu đố đang có không đổi, trừ phần nêu trong task.
- Hai agent không sửa `index.html` cùng lúc. Vì chỉ còn một file, các task chạy **lần lượt**; thử nghiệm bố cục ở scratchpad thì song song được.
- Repo công khai. Không push khi chưa được bảo.

## Review Focus

- Gom file làm hỏng thứ tự nạp, `"use strict"` của từng khối, ký tự tiếng Việt hoặc nội dung PixiJS.
- Test vẫn đạt nhưng thật ra không nạp code mới.
- Mốc giữa đoạn để lọt trạng thái: phép chờ, hồi chiêu Băng, gương, `castHits`, lính đã chết.
- Chướng ngại mới bị qua bằng cách lười, hoặc bắn xuyên từ câu đố đầu sang sảnh.
- Boss kẹt vào mảng đá; vật trang trí trông giống vật chơi.

## File Structure

| Đường dẫn | Sau khi dọn |
|---|---|
| `index.html` | Toàn bộ game và debug (khoảng 1,2 MB, trong đó PixiJS 0,92 MB) |
| `tests/web/` | Giữ, để kiểm tra lời giải. Không cần khi chơi |
| `docs/`, `CLAUDE.md`, `.claude/skills/` | Giữ, sửa đường dẫn |
| `Assets/`, `Packages/`, `ProjectSettings/` | Giữ cho giai đoạn Unity |
| `web/`, `tools/`, `dist/`, `tests/web/build.test.cjs` | **Xóa** (lấy lại được từ git, trừ `dist/` vốn là file sinh ra) |
| `docs/gdd-changes-khu-1.md` | **Xóa**, đã ghi hết lên Google; còn trong git |
| `.claude/worktrees/agent-ab756eac010f6cc8e` | **Xóa** sau khi Task 1 lấy phần sửa dở |
| `.superpowers/` | Giữ: 3,6 MB ghi chép, không vào git nên xóa là mất hẳn |

---

### Task 1: Khép lại phần hình đang dở

**Files:** Modify `web/render-pixi.js`. Nguồn: thay đổi chưa commit trong `.claude/worktrees/agent-ab756eac010f6cc8e` (79 dòng thêm, 25 dòng bớt).

**Interfaces:** không đổi.

- [ ] Hoàn tất: lính bị thương nhận ra được mà không cần đọc số máu; mảng tường lớn ở đoạn 4 và 6 dịu lại; kiểm tra phù điêu ở (640, 390).
- [ ] Kiểm tra độc lập toàn bộ phần hình (`2126138` và phần này): thứ tự vẽ, chữ ký `paintOnce`, rò rỉ khi đổi đoạn, khôi phục WebGL, dễ đọc ở cỡ thật.
- [ ] `node --check web/render-pixi.js`; `node --test tests/web/` đạt hết (hiện 566). Chrome: 10 đoạn, mọi trạng thái lính và boss, console sạch.
- [ ] Commit: `Make hurt guards readable and calm the big walls`.

**Ngoài phạm vi:** cảnh động (Task 8).

### Task 2: Gom về một `index.html`

**Files:** Modify `index.html`, `tests/web/harness.cjs`, `tests/web/harness.test.cjs`. Create `tests/web/single-file.test.cjs`. Delete `web/`, `tools/`, `tests/web/build.test.cjs`.

**Interfaces, produces:**
- Khối: `<script data-file="config.js">` … theo thứ tự `config, rooms, geometry, water, lamps, tools, spells, enemies, engine, debug, render-pixi, main, debug-ui, pixi.min`. Khối cuối có giấy phép PixiJS trong chú thích.
- `readBlocks(html) -> [{ name, code, line }]` trong `harness.cjs`; `UI_BLOCKS = ['pixi.min.js', 'render-pixi.js', 'main.js', 'debug-ui.js']`. `loadEngine()` giữ nguyên chữ ký; lỗi báo `index.html#engine.js` và đúng số dòng của `index.html`.
- `const DEBUG_PANEL = true;` ở đầu khối `debug.js`. Đặt `false` thì không có nút QUA MÀN, phím `` ` `` hay P.

- [ ] **Test trước**, `single-file.test.cjs`:

```js
test('the game is one file with nothing to fetch', () => {
  assert.equal(/<script[^>]+\bsrc=/i.test(html), false);
  assert.equal(/<link[^>]+href=["'](?!data:)/i.test(html), false);
  assert.equal(html.match(/<\/script>/gi).length, readBlocks(html).length);
});
test('the blocks keep their order and PixiJS is untouched', () => {
  assert.deepEqual(readBlocks(html).map(b => b.name), ORDER);
  assert.equal(sha256(pixiSource(html)), 'f049bd1ae2a586a7eb5c66ade02636149e02215f8c524d7863cdbbc5a17efbe1');
});
test('no two blocks declare the same top-level name', () => {
  const names = readBlocks(html).filter(b => b.name !== 'pixi.min.js')
    .flatMap(b => [...b.code.matchAll(/^(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});
```

- [ ] Chạy `node --test tests/web/single-file.test.cjs`: trượt.
- [ ] Viết script gom một lần trong scratchpad (không đưa vào repo). `.gitattributes`: `index.html text eol=lf`, để mã PixiJS không bị đổi ký tự xuống dòng. Đổi lời gọi cuối khối `main.js` thành chờ `DOMContentLoaded`, vì PixiJS nằm sau. `render-pixi.js` chỉ dùng `PIXI` trong thân hàm (đã xem).
- [ ] Lưu tên và số test trước khi gom; sau khi gom phải còn đủ, trừ 6 test của `build.test.cjs`, cộng test mới.
- [ ] Chrome qua `file://`, chép riêng `index.html` ra thư mục trống, tắt mạng: qua đoạn 1 bằng phím và chuột, nhảy đủ 10 đoạn bằng P, mở bảng debug, chơi lại; chỉ một yêu cầu tới file; console sạch. `DEBUG_PANEL = false`: P và `` ` `` không làm gì. So ảnh 10 đoạn trước và sau: giống nhau.
- [ ] Commit: `Put the whole game in one HTML file`.

**Ngoài phạm vi:** nén code, đổi luật.

### Task 3: Dọn dẹp và sửa tài liệu

**Files:** Delete `docs/gdd-changes-khu-1.md`, `dist/`, worktree cũ và nhánh của nó. Modify `.gitignore`, `CLAUDE.md`, `README.md`, `docs/HANDOFF.md`, `.claude/skills/glyph-design/SKILL.md`, `.claude/skills/glyph-plan/SKILL.md`, `.claude/skills/glyph-review/SKILL.md`. Create `tests/web/BROWSER.md`.

- [ ] `CLAUDE.md`: bảng kiến trúc theo tên khối; cách kiểm tra cú pháp từng khối; "chỉ sửa `index.html`"; không đọc khối PixiJS.
- [ ] Hướng dẫn kiểm tra bằng Chrome chuyển từ `.superpowers/` sang `tests/web/BROWSER.md`, để không phụ thuộc file ngoài git.
- [ ] Trước khi xóa mỗi thứ: `git status`, `git log --all -- <đường dẫn>`, xem có gì chưa lưu. Gặp thứ không nằm trong bảng trên thì dừng và hỏi.
- [ ] `grep -rn "web/\|tools/build\|render.js" CLAUDE.md README.md docs/HANDOFF.md .claude/skills` chỉ còn các chỗ nói tới `tests/web/`.
- [ ] Commit: `Clean up after the move to one file`.

### Task 4: Thử bốn chướng ngại, chưa dựng

**Files:** chỉ scratchpad và `.superpowers/sdd/2026-12-23-mot-file-va-chuong-ngai/doan-{2,5,6,9}-design.md`.

- [ ] Mỗi đoạn một agent, chạy song song trên bản sao: dựng nháp, viết thẻ thiết kế theo `glyph-design`, thử phá bằng cách lười (20 hạt giống, tối đa 180 giây chơi mỗi bot), và một bot cho mỗi lối giải từ chỗ xuất phát.
- [ ] Đoạn 2: tỉ lệ người chơi ngây thơ qua suối; đo thời gian đi trên băng.
- [ ] Đoạn 5: quét mọi chỗ đứng với Tia, Đạn, Sóng: **không** đốt được rễ khi chưa đặt gương. Ít nhất hai chỗ đặt gương dùng được, mỗi chỗ có dung sai ngắm từ 5° trở lên.
- [ ] Đoạn 6: `searchPushes` tìm mọi vị trí đá; vị trí nào hỏng thì phải báo ngay. Quét: không đốt được rễ từ bờ khi chưa có đá chìm. Hai lối giải chạy trọn, kể cả khi gương đã bỏ lại phía sau.
- [ ] Đoạn 9: bot chạy vòng mất nhiều tim hơn bây giờ; boss không kẹt; ba cách đánh giữ tỉ lệ thắng trong khoảng ±10 điểm so với 93, 87, 68 trên 100.
- [ ] Đoạn nào không đạt sau hai lần thử thì bỏ, chỉ làm đẹp.
- [ ] **DỪNG:** gửi chủ dự án ảnh nháp và thẻ của bốn đoạn. Chỉ dựng đoạn được duyệt.

### Task 5: Mốc giữa đoạn

**Files:** Modify `index.html` (khối `engine.js`, `water.js`, `debug.js`, `render-pixi.js`). Create `tests/web/checkpoint.test.cjs`.

**Interfaces, produces:** dữ liệu đoạn `checkpoint: { x, y, width, height, spawn: { x, y } }`; `reachCheckpoint(state)` gọi trong `updateGame`; `state.checkpoint = { roomIndex, room, mirror } | null`; `resetCurrentRoom(state, reason, { full = false } = {})`: rơi nước thì về mốc nếu có, phím R và nút Đặt lại luôn `full: true`.

- [ ] Test trước: qua vạch rồi rơi thì đá, rễ, gương, cổng, lính như lúc qua vạch; băng, đạn, phép chờ, hồi chiêu, `castHits` đã xóa; `roomRevision` tăng; R về đầu đoạn; sang đoạn khác hoặc chơi lại thì hết mốc; đoạn không có mốc giữ hành vi cũ; `id` không trùng.
- [ ] `node --test tests/web/checkpoint.test.cjs` trượt, rồi viết cho đạt.
- [ ] Hình: vạch đá trên sàn, sáng lên khi đã ghi. Chrome: rơi trước và sau vạch.
- [ ] Commit: `Fall back to a mark inside the segment`.

**Ngoài phạm vi:** lưu tiến độ khi đóng trình duyệt.

### Task 6: Dựng đoạn 2, 5, 6

**Files:** Modify `index.html` (khối `rooms.js`). Modify `tests/web/rooms-1-4.test.cjs`, `room-5.test.cjs`, `room-6.test.cjs`. Create `tests/web/second-obstacles.test.cjs`.

- [ ] Mỗi đoạn một commit, theo thứ tự 2, 5, 6. Test trước: mọi lối giải trong thẻ đã duyệt, các bài quét cấm ở Task 4, và lối giải **trọn đoạn** từ chỗ xuất phát tới lối ra.
- [ ] Mọi bài quét cũ của đoạn đó vẫn rỗng; `one run from room 1 to the summary` vẫn đạt.
- [ ] Cập nhật mục tiêu và ba mức gợi ý theo `glyph-design`; không khóa lối nào trước mức 3.
- [ ] Chrome: chơi thật từng đoạn bằng phím và chuột.
- [ ] Commit: `Add a narrow stream to segment 2`, `Add a blind corner to segment 5`, `Add the stone landing to segment 6`.

### Task 7: Mảng đá rơi ở boss

**Files:** Modify `index.html` (khối `enemies.js`, `render-pixi.js`). Modify `tests/web/boss.test.cjs`, `boss-players.cjs`.

**Interfaces, produces:** `dropSlab(state, boss)` gọi trong `hurtBoss()` sau vết 1 và 2, thêm khối đá `slab_1`, `slab_2` vào `room.crates` ở ô trống gần nhất, không đè người chơi, gương hay cửa.

- [ ] Test trước: đúng hai mảng, `id` riêng, không rơi lên người chơi, gương, cổng; hết chỗ thì không rơi; reset thì mất.
- [ ] Bot boss đạt ngưỡng của Task 4. Boss không đứng yên quá 2 giây khi người chơi còn di chuyển.
- [ ] Hình mảng đá khớp với phần vừa mất trên thân boss.
- [ ] Commit: `Leave the keeper's fallen slabs in the hall`.

### Task 8: Cảnh sinh động

**Files:** Modify `index.html` (khối `render-pixi.js`).

- [ ] Nước lăn tăn, lá và bóng cá; cá đứng yên khi đóng băng. Rào gỗ vẽ thành rễ. Hơi nước khi lửa gặp băng. Đom đóm và bụi theo từng nhóm đoạn (mục 5 của spec).
- [ ] Không ghi vào `state`, không va chạm. Không gần giống gai, đĩa, đạn hay vòng phép chờ.
- [ ] Đo khung hình trên GPU thật ở đoạn 3, 6, 9: tăng không quá 0,5 ms so với trước. Số vật vẽ không tăng sau 50 lần đổi đoạn. Giảm chuyển động thì đứng yên.
- [ ] Ảnh 10 đoạn trước và sau. Commit: `Bring the ruins to life`.

### Task 9: Kiểm tra cuối và GDD

- [ ] Rà soát độc lập toàn bộ thay đổi; một đợt sửa; `node --test tests/web/` đạt hết; Chrome chạy trọn 10 đoạn.
- [ ] Lập danh sách ô GDD cần sửa (Phòng: Lời giải, Thử thách, Phải chặn; Kẻ địch: mảng đá; Vật thể: mốc; Hình và tiếng: cảnh động) cho chủ dự án duyệt, rồi mới ghi lên Google.
- [ ] Cập nhật `docs/HANDOFF.md`.

## Tự kiểm tra

- "Chừa lại 1 file html và chỉ làm trên đó": Task 2, 3. "Đưa debug qua luôn": Task 2.
- "Nhiều hơn 1 chướng ngại vật": spec mục 2, 3; Task 4–7. "Sinh động": Task 8. "Các khu vực đầu thêm cho đẹp": đoạn 1, 3, 4 chỉ làm đẹp, đoạn 2 thêm nhẹ.
- `Chưa kiểm tra`: chướng ngại mới có giải được đúng như dự định; boss đi quanh mảng đá có ổn không (`findWay` đã tính khối đá là vật cản); tốc độ mở `index.html` 1,2 MB trên máy yếu.
