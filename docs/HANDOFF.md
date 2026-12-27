# Bàn giao: đang làm đến đâu

Đọc file này đầu tiên khi mở phiên mới. Cập nhật lại sau mỗi bước hoàn tất.

**Cập nhật lần cuối:** 2026-12-27. Chủ dự án đã chơi phần mở đầu và phản hồi; bản sửa theo phản hồi đã làm xong trên `khu-1-web` (commit `2c960fa`). **Bước tiếp là chủ dự án chơi bản mới; chưa người mới nào chơi.**

**Sửa sau khi chủ dự án chơi phần mở đầu (2026-12-27):**

- Lời Vọng thành hộp thoại ở dải dưới màn, không che phòng. Game dừng tới khi bấm tiếp (chuột trái, Space hoặc Enter; 250 ms đầu bỏ qua). Menu Esc và phím M vẫn dùng được.
- Nhặt được chữ mà chưa gắn thì vệt sáng và mục tiêu dẫn tới bàn khắc; trong bảng khắc có mũi tên chỉ nút cần bấm rồi nút đóng. Băng được chỉ vào Tia, sau đó Đẩy vào Đạn, Lửa giữ ở Sóng.
- Vào đoạn chính (không tính làm lại) có lớp đen mờ ghi tên đoạn và dòng khắc, 3,5-6 giây, bỏ qua được. Dòng khắc cạnh bia nay là một dòng mảnh dưới phòng.
- Thêm lời `p3.craft`, `p4.keys` (phím 1-3), `p4.craft`, `d1.craft`, `s7.craft`; sửa bốn câu cho dễ hiểu. Mọi thứ trên chỉ có khi bật tinh linh dẫn đường.
- **Máy chơi thử:** một lượt liền bằng bot từ lúc tỉnh dậy đến hết đoạn 10, mang trạng thái qua từng phòng, chỉ khắc ở bàn, bật tinh linh: xong, 0 lần làm lại, boss gục sau 17 giây còn 5 tim (chạy với seed khác ra y hệt nên chỉ tính một lượt). Claude viết phần mở đầu đến đoạn 5 và đoạn 9-10, Antigravity (Helium) viết đoạn 6-8. Phần mở đầu và Đoạn 1 còn được chơi trên Chrome headless bằng chuột và phím thật theo mũi tên: không lỗi trang, không rơi. Antigravity cũng đọc lời như người mới, từ đó mà có bốn câu sửa và câu phím 1-3. **Đây chưa phải thử với người.**
- **Test:** 677/677 đạt.
- **Tài liệu:** GDD (thẻ Cốt truyện, Cách chơi) và Doc one-sheet đã cập nhật theo.

**Chủ dự án chơi thử cơ chế (2026-12-27):** nói “T thấy khá ổn rồi” và bảo làm tiếp phần còn lại. Kết luận rút ra từ đó: game giữ nguyên như đang có; test chơi ẩu ở phòng 4 nay đòi 75% (đo được 24/32); một nhịp bắn mò ở boss được phép thắng 3/20. 27 trong 413 nhịp bắn mò vẫn vượt trần cũ của kế hoạch, tạm chấp nhận.

- **Đánh đổi và nhịp** (commit `98a4710` đến `cdf4d42`): mỗi hình thái một nguyên tố, khắc lại ở bàn khắc; băng trụ 7 giây và không tan khi đang đứng trên; Trễ nổ khi bắn lại; địch chậm hơn và báo trước khi đánh.
- **Phần mở đầu** (commit `d86be61` đến `84fe90c`): làm một mạch cả các task theo yêu cầu của chủ dự án, không dừng ở mốc sau Task 7. Phòng 10-13 (P1-P4), Đoạn 1 mới (chỉ số 0, khóa `d1`), `web/guide.js` (mở khóa, vật nhặt, lời Vọng, mục tiêu, vệt sáng), HUD gọn, menu Esc, ghi lúc đi, bắn, khắc lần đầu.
- **Đã kiểm:** cả 6 cách chia Băng, Đẩy, Lửa cho ba hình thái đều qua được Đoạn 1. Thêm bức tường chắn `w_lane_screen` (560,440,24,120) vì khi suối đã đóng băng, Đẩy từ bờ tây làm đá nhúc nhích. Ở P4, bot bắn mò chỉ Sóng thắng 5/20. Đã chơi bằng phím và chuột thật trên Chrome headless từ lúc tỉnh dậy đến Đoạn 2, không phải reset, không lỗi trang.
- **Tài liệu:** thiết kế và kế hoạch `2026-12-27-danh-doi-va-nhip*`, `2026-12-27-mo-dau*` trong `docs/superpowers/`.

## Đang ở đâu

Giai đoạn 1 của Khu 1: dựng 10 phòng bằng hình khối trên web. Nhánh **`khu-1-web`** (tách từ `main`), đã push lên GitHub và merge vào `main` (commit merge `b1aaa1c`, commit GDD `2e60c83`, 598/598 test đạt trước khi push) ngày 2026-12-24 theo yêu cầu của chủ dự án. `main` nay có bản 10 đoạn. Đoạn 5 mới được đẩy và merge vào `main` ngày 2026-12-24 theo yêu cầu của chủ dự án (608/608 test đạt).

| Bước trong kế hoạch | Trạng thái | Commit |
|---|---|---|
| 1. Test cho phòng 1–4, tách code thành `web/*.js` | Xong | `f872639` |
| 2. Luật đĩa và cổng | Xong | `d46c566` |
| 3. Cầm, đặt, xoay gương | Xong | `a2053cb`, `d710897` |
| 4. Gương bẻ hướng phép | Xong | `b4cde95` |
| 5. Glyph Trễ, giải mã | Xong | `5c2d2a5` |
| 6. Sổ tay, dòng khắc | Xong | `fd16b1d` |
| 7. Luật khiên, Lính khiên | Xong | `af2da1f` |
| 8. Phòng 5 và 6 | Xong | `e4eb3e9`, `1d91b80` |
| 8b. Bịt lối tắt phòng 6 | Xong, đã kiểm tra | `51c8936` |
| 9. Phòng 7 và 8 | Xong, đã kiểm tra | `cfc6c8e`, `57b11fe` |
| 10. Boss, phòng cuối, màn tổng kết | Xong, đã kiểm tra; boss sau đó đổi luật (bảng dưới) | `7cda890` và commit "Fix boss sticking" |
| 11. Gợi ý (H) và nhật ký playtest | Xong, chỉ có người làm tự kiểm tra | `24d059b` |
| 11b. Hiệu ứng | Phần lớn đã làm cùng đợt làm lại giao diện (mục "Hiệu ứng") | `6fef7d6` |
| Làm lại giao diện web | Xong, chủ dự án chưa đánh giá; phần vẽ nay ở `web/render-pixi.js` | `6fef7d6` |
| Rà soát toàn nhánh bằng một reviewer riêng | Xong 2026-12-23: không có lỗi nặng; năm lỗi nhỏ đã sửa | `eb93f83` |

Test: `node --test tests/web/`; vài phút. Số của bản code cuối ghi ở đầu file.

### Hai kế hoạch 2026-12-27

| Kế hoạch | Trạng thái | Commit |
|---|---|---|
| `2026-12-27-danh-doi-va-nhip` | Xong; chủ dự án đã chơi (“khá ổn rồi”) | `98a4710`…`cdf4d42` |
| `2026-12-27-mo-dau` | Xong; chủ dự án đã chơi và phản hồi, **chưa người mới nào chơi** | `d86be61`…`84fe90c` |

### Kế hoạch phối nhiều phép (`docs/superpowers/plans/2026-12-23-khu-1-phoi-phep.md`)

| Task | Trạng thái | Commit |
|---|---|---|
| 1. Bảng gỡ lỗi (phím `` ` ``) | Xong, đã kiểm tra trên Chrome headless; chủ dự án chưa dùng thử | `4b89055` |
| 2. Hàm test `searchPushes`, `dryWoodShots` (`tests/web/harness.cjs`) | Xong | `498a13b` |
| 3. Luật nước W1–W6 (`web/water.js`): băng tan sau 4 giây, đá trượt và chìm, lính chết đuối, hồi chiêu Băng theo phép, đá đẩy 4 hướng | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án chưa chơi thử; sau rà soát đã bịt 2 kẽ hở (Đạn Hỏa bắn từ trên băng luôn làm tan ô dưới chân; phép Băng Trễ không tính hồi chiêu vào ô đã khắc lại phép khác) | `aa20c81`, `2c98e57` |
| 4. Phòng dạy 1 và 2 dưới luật băng tan | Xong, đã kiểm tra bằng test; chủ dự án đã chơi ("phòng 1-4 vẫn ổn") | `d4526c4` |
| 5. Phòng 3 mới: kênh đá 7 ô (Tia Băng + đẩy) hoặc rào gỗ sau hồ (Tia/Sóng Lửa + băng); khối đá hộp cát phòng 1 dời cạnh vũng nước | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án đã chơi ("phòng 1-4 vẫn ổn") | `a108072`, `d7c761f` |
| 6. Phòng 4 mới, "cây cầu băng": một rãnh 7 ô vừa chở đá tới đĩa vừa là lối ra duy nhất của Lính gác; đứng phía tường chắn thì lính kẹt trên băng và chìm, đứng ở đầu đẩy đá thì nó đi ra. Khác công thức trong kế hoạch (không còn ao) | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án đã chơi ("phòng 1-4 vẫn ổn"). Điểm yếu đã chấp nhận: đóng băng mà không đẩy thì lính chìm; đẩy liên tục cũng dìm nó; nửa "lính" dễ hơn nửa "đá"; còn một chỗ đốt lười ở góc đông nam | `3998933` |
| 7. Phòng 5 mới, "gương cho đẩy một vật về phía mình": đĩa gần, đá xa, đẩy thẳng thì đá chỉ nhích ra xa (chữ "ĐÁ BỊ CHẶN!"); gương vào hốc sau lưng đá thì đẩy được về. Lối kia: đặt gương vào hốc trước hồ từ trên băng, về chỗ khô bắn Tia Lửa vào rào gỗ (bắn từ trên băng thì rơi, chữ "LỬA NỔ KHI BẠN CÒN ĐỨNG ĐÓ!") | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án chưa chơi thử. Điểm yếu đã biết: gương đã đúng hốc thì tuyến lửa chỉ còn một phát; người đoán mò ở hai hốc vẫn qua trong 60 giây 8/20 lần; đạn Xung Lực qua khe là phát hẹp nhất (khoảng 9 px khi áp sát, 25 px khi lùi lại); khi chơi lại có Trễ, lửa neo trên hồ đốt được rào không cần gương; gương trao ở hướng `\` nên vào phòng 6 có thể phải nhấn Q | `f512c66`, `b4b196d` |
| 8. Phòng 6 mới, "Sức nặng": cổng chỉ cần đĩa bị đè, phòng không có đá, **Lính khiên là vật nặng, không phải hạ nó** (chủ dự án quyết 2026-12-23). Đóng băng dòng 6 ô, dụ lính lên đĩa, rồi giữ nó: gương chặn lối ra duy nhất, hoặc đặt gương dưới lối ra và bắn Băng vòng vào sườn nó. Thêm luật chung: hết vật đè được đĩa thì báo "Không còn gì giữ được đĩa / R: làm lại phòng" | Xong, đã kiểm tra bằng test và Chrome headless; chưa ai chơi thử. Điểm yếu đã biết: đứng lệch (nhất là ngay dưới gương hay phía đông nam) thì lính đi chậm và chết đuối; đường gương chặn phải đợi băng tan (khoảng 2–3,5 giây) rồi mới đi; chơi lại có Trễ thì Tia Băng Trễ từ dưới lối ra thắng được không cần gương | `6036234`, `efac2a0` |
| 9. Phòng 7 mới: "Trễ cho mình ở hai nơi cùng một lúc". Lối bắc: để Đẩy Trễ (Tia hoặc Sóng) trước ngách rồi lên đĩa giữ cổng nhỏ; hòn đá kẹt bằng 4 chốt chặn Đạn, hòn sau lên đĩa. Lối đông nam: đóng băng hồ cụt, neo Lửa Trễ trên băng rồi lên bờ, rào gỗ cao cháy, đóng băng tiếp mà đi qua | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án đã duyệt bản mẫu 1 (2026-12-23), chưa chơi bản dựng. Điểm yếu đã biết: chưa biết người thật có tìm ra lối đông nam không (bot ngây thơ không tìm ra); lối bắc vẫn nhanh hơn (khoảng 9 s so với 12–16 s); neo Đẩy từ x ≤ 314 thì dư chưa tới 1 s (tệ nhất khoảng 0,7 s); neo lửa phải ở hàng dưới của hồ (y ≥ 502), đứng hàng trên thì tia vướng tường | "Rebuild room 7 around being in two places" |
| 10. Phòng 8 mới, "Đèn chung lời": vật mới là **đèn** (`web/lamps.js`): đèn cùng dây phải bén lửa trong cùng một lần thi triển. Ba đèn ba hướng nên chỉ Sóng Lửa với tới; chỗ đó là hồ, nên phải neo Sóng Trễ trên băng rồi đi giữ đĩa mở cửa chớp trước đèn Bắc (cách A: thân, dư 1,0 s; cách B: đá, dư 1,7 s). Cặp đèn ở lối vào dạy luật. Phép Sóng Trễ đang chờ có vòng mờ cho thấy tầm (mọi phòng) | Xong, đã kiểm tra bằng test và Chrome headless; chưa ai chơi bản dựng. Điểm yếu đã biết: hai cách gần như chỉ khác ở ai giữ cửa; "để lửa trên băng rồi đi" lặp phòng 7; sau khi thấy "2/3" thì đổi sang Sóng gần như là loại trừ; không dùng gương. Đá lỡ chìm xuống hồ không báo "hết vật đè đĩa" (cửa chớp đánh dấu `byHand`) | `84ca903`, `adda897`, `c90270c` |
| 11. Boss (phòng 9): **mỗi vết thương một lối khác lần trước** (phép chờ Trễ, bẻ qua gương, hoặc đánh lén lúc đóng băng). Lặp lại lối vừa dùng thì không mất máu; bắn thẳng vào khiên làm nó miễn băng 5 giây | Xong, đã kiểm tra; chưa ai chơi. Số đo lệch kế hoạch: xem "Chờ chủ dự án" | `358a360`, `35faadc` |
| 12. Cổng chơi thử giữa chừng | Bỏ qua theo lời chủ dự án (làm hết rồi mới nói ý tưởng) | |
| 13. Vẽ bằng PixiJS 8.24.0 (`web/render-pixi.js`, `web/vendor/pixi.min.js`), thay `web/render.js` | Xong, đã so ảnh trên Chrome headless | `66fb967`, `27b5ea7`, `10fc6b4`, `4d7c5fe` |
| 14. Bản một file: `node tools/build.cjs` → `dist/glyph-foundry.html`, lúc đó không có bảng gỡ lỗi (nay đã có, `a37767d`); `dist/` không vào git | Xong, chạy thử trên Chrome headless khi tắt mạng | `aa8cd3b` |
| 15. Danh sách sửa GDD (`docs/gdd-changes-khu-1.md`) | Xong: chủ dự án duyệt, đã ghi lên Google và đồng bộ 2026-12-23 | `3b155c6` |

Bảng gỡ lỗi nằm trong `web/debug.js` và `web/debug-ui.js`: vào phòng bất kỳ kèm đúng trang bị, gương/chữ Trễ, 3 ô phép, bất tử, không hồi chiêu, tốc độ ×0,25–×4, tiến từng khung, lớp phủ, chép trạng thái JSON, thời gian vẽ, nút "QUA MÀN ▶ [P]". Bản một file cũng có bảng này (từ `a37767d`).

## Việc tiếp theo

**Hiện tại (2026-12-27), làm theo thứ tự:**

1. **Chủ dự án chơi bản mới** (mở `index.html`, hoặc `dist/glyph-foundry.html` sau `node tools/build.cjs`). Xem nhịp hộp thoại: P1 có khoảng 7 câu, bấm nhiều quá không? Duyệt từng câu lời Vọng.
2. **3-5 người mới chơi.** Xem: thao tác đầu tiên, bắn lần đầu dưới 45 giây, phần mở đầu 3-5 phút, ít nhất 3 người tự qua. Lấy nhật ký bằng nút "Sao chép nhật ký" (menu Esc hoặc màn tổng kết).
3. Chỉnh số và trạng thái trong GDD theo nhật ký đó. Lưu ý P4 có thể đoán mò: chỉ bắn Sóng thắng 5/20.
4. Merge `khu-1-web` vào `main` chỉ khi chủ dự án yêu cầu (push cũng vậy; repo đang công khai).
5. Sau đó sang Giai đoạn 2: chuyển sang Unity 6.

Phần dưới đây là ghi chép của 2026-12-24, giữ để tra cứu.

**Trạng thái (2026-12-24, đã qua):** đoạn 2 (suối hẹp, `0eca9ef`) và đoạn 6 (Bến Đá, `92a4940`) đã dựng; chủ dự án duyệt "Dựng cả hai" 2026-12-24. Cả hai có mốc. Đoạn 5 "rễ giữ khối đá" cũng đã dựng theo lời chủ dự án, có mốc sau cổng mới.

- **Khác thẻ:** suối đoạn 2 mỗi cột là một mảnh cao hết sảnh, vì chia khúc vẫn làm rơi người chơi. Đã sửa hai lỗi do người kiểm tra độc lập tìm ra: trở về mốc trúng ô đặt gương thì gương về tay; đá Bến Đá bị đẩy ngược về phòng đầu thì vẫn được tính là vật đè đĩa.
- **Điểm yếu đã biết:** gương để lại trong sảnh mà không quay lại được thì chỉ R lấy lại được; đẩy đá ở Bến Đá có thể quá dễ, chỉ Tia Lửa dùng được; chưa người nào chơi hai đoạn mới.
- **Bước tiếp (đã được thay bằng mục “Hiện tại”; luật đoạn 2, 5, 6 nay theo đánh đổi và nhịp):** chủ dự án chơi thử đoạn 2, 5 và 6 (`node tools/build.cjs`, mở `dist/glyph-foundry.html`, nút QUA MÀN để tới đoạn); `docs/gdd-changes-chuong-ngai.md` đã duyệt, ghi lên Google và đồng bộ 2026-12-24. Rà soát cuối (Task 9) đã làm 2026-12-24: không lỗi nặng, một lỗi nhỏ đã sửa.
- Vẫn chờ quyết: boss gây áp lực hơn không.
- **Đã dựng:** đoạn 5 "rễ giữ khối đá" (`web/rooms.js`), mục tiêu và gợi ý mới, mốc sau cổng mới; 9 test mới ở `tests/web/mirror-lesson.test.cjs`, kịch bản đi trọn trong `boss.test.cjs` đã cập nhật. Chưa người nào chơi.
  - Ý: thêm cổng đồng chặn hành lang; đẩy đá trong làn kín lên đĩa ép, rễ giữ đá; rễ chỉ cháy bằng lửa bẻ qua gương đặt trong hốc không ai vào được.
  - Đã sửa lỗi của bản thử: phòng có hai khối đá nên đá chính chìm không còn báo "KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA"; khối đá đầu nay có `noPlateFrom: 0`, có test.
  - Đã chơi bằng phím và chuột thật trên Chrome headless với `dist/glyph-foundry.html` dựng lại: trọn chướng ngại mới, rơi xuống hồ thì về mốc, bảng gợi ý; console không lỗi.
  - Điểm yếu: gương chỉ có một chỗ đặt; Sóng Lửa không đốt được rễ; Sóng Đẩy chỉ đẩy đá một bước; đẩy bằng Đạn sát (khoảng 4°); rễ trông như ván.
  - GDD đã sửa theo `docs/gdd-changes-doan-5.md` (đã duyệt, ghi lên Google và đồng bộ 2026-12-24). File `dist/thu-doan-5.html` đã lỗi thời.
- Kế hoạch: `docs/superpowers/plans/2026-12-23-mot-file-va-chuong-ngai.md` (đã duyệt 2026-12-23). Bản đánh giá: `docs/superpowers/specs/2026-12-23-nhieu-chuong-ngai-design.md`.
- **Đã quyết:** giữ cách làm cũ (`index.html` + `web/*.js`, gom bằng `tools/build.cjs`), không dồn nguồn về một file. Bản HTML cuối có nút debug.
- **Commit:** chỉ đứng tên chủ dự án, không nhắc tới công cụ.

**Commit trên `khu-1-web` (đã push và merge 2026-12-24):**

| Commit | Nội dung |
|---|---|
| `666af20` | Lính bị thương dễ nhận ra, tường lớn dịu lại |
| `a37767d` | Bản HTML cuối có bảng debug và nút QUA MÀN |
| `96b0ebb` | Cảnh sinh động: cá, lá, gợn nước; rào gỗ thành rễ; hơi nước khi lửa gặp băng; đom đóm, bụi |
| `64b6a46` | Mốc giữa đoạn (rơi nước về mốc, R làm lại cả đoạn). Đoạn 2 và 6 dùng |
| `0eca9ef` | Suối hẹp đoạn 2 |
| "Add the stone landing to segment 6" | Bến Đá đoạn 6 |
| "Add the roots and the stone to segment 5" | Đoạn 5 rễ giữ khối đá, test, gợi ý, mục tiêu |

Worktree cũ và nhánh của nó đã xóa (nội dung đã nằm trong nhánh).

**Đã kiểm tra:** 608/608 test đạt ở bản code cuối; `dist/glyph-foundry.html` đã dựng lại có đoạn 5 mới (không vào git). Nút debug, phím P và `` ` `` đã thử trên bản dựng từ `44c5fac` (trước đoạn 5 mới) bằng Chrome headless, tắt mạng; đi đủ 10 đoạn bằng nút QUA MÀN, không lỗi. Phần hình lính/tường và phần cảnh đều đã qua một lượt rà soát độc lập: không lỗi nặng. Còn một lỗi nhỏ: tốc độ debug ×4 khi dưới khoảng 27 khung/giây có thể hiện hơi nước lúc băng chỉ hết giờ.

**Chưa kiểm tra:** Firefox, mở bằng nhấp đúp, âm thanh, giảm chuyển động khi đánh thật. Edge headless đã đạt 2026-12-24: đủ 10 đoạn, cảnh báo băng tan, rơi về mốc, giảm chuyển động ở đoạn 3.

**Thử bốn chướng ngại** (kết quả chỉ từ bot, chưa người nào chơi). Thẻ, ảnh và bản nháp chỉ có trên máy này, không vào git: `.superpowers/sdd/2026-12-23-mot-file-va-chuong-ngai/` (`doan-N-design.md`, `doan-N.png`, `proto-N/`, ảnh ghép trong `anh/`).

| Đoạn | Kết quả |
|---|---|
| 2, suối hẹp | **ĐẠT.** Rộng 2 ô, cả ba dạng băng qua được, không có băng thì không qua. Rơi nước mất ít nhất 13,4 s làm lại, nên dùng mốc |
| 5, khúc quanh | **BỎ.** Rễ chặn đường thì người chơi phải chạm được rễ, mà chạm được thì bắn thẳng được, không cần gương. Thay bằng rễ giữ khối đá thay vì chặn đường: **đã dựng** (xem "Việc tiếp theo") |
| 6, Bến Đá | **ĐẠT có điều kiện.** Hai lối giải chạy trọn. Phải sửa `noteNoWeight()`. Ngờ: đẩy đá quá dễ, chỉ Tia Lửa dùng được; khi đóng băng gần cả hồ thì chưa chứng minh được đá không bao giờ kẹt |
| 9, mảng đá rơi | **BỎ.** Người chơi chạy 180, boss tối đa 140, nên chạy vòng vẫn không mất tim dù có đá; hai mảng đá còn nhốt được boss. Muốn boss gây áp lực thì phải xem lại tốc độ hoặc đòn đánh |

**Cốt truyện mới (2026-12-23), đã duyệt:** game là chuyến khám phá để biết vì sao thế giới có phép; câu trả lời là "thế giới từng là một". Thiết kế: `docs/superpowers/specs/2026-12-23-cot-truyen-khu-1-design.md`. GDD và one-sheet trên Google đã theo truyện mới. Chữ trong game: `b4ea158` (10 dòng khắc của chủ dự án, tên khu, đoạn, lính, boss). Hình lính, boss, phù điêu, cảnh đổ nát: `2126138`.

1. *(Đã qua: chủ dự án chơi bản luật mới và nói “khá ổn rồi”, 2026-12-27.)* **Chủ dự án chơi từ phòng 1** (mở `index.html`, hoặc nhảy phòng bằng phím `` ` ``) rồi nói ý tưởng tiếp. Cần xem ở boss: có hiểu "đã quen lối đó" không, có tìm được lối thứ hai không, boss có đủ gây áp lực không. Cần xem ở phòng 8: cặp đèn lối vào có đủ dạy luật "một lần" không; thấy "2/3" rồi có nghĩ ra ai giữ cửa không; vòng mờ có giúp đoán tầm Sóng không. Cần xem ở phòng 7: có nhận ra hòn đá kẹt không; có nghĩ tới để phép lại rồi đi chỗ khác không; có tìm ra rào gỗ cuối hồ không. Cần xem ở phòng 6: có nhận ra lính chính là vật nặng không; khi lính chết đuối có hiểu vì sao không; có tự nghĩ ra một trong hai cách giữ nó không. Cần xem ở phòng 4: lần thử đầu có thấy lính đi đúng lớp băng của mình không; có nhận ra bức tường chắn giữ nó trên băng không; đứng cạnh đá ở trần hốc, lính đôi khi tựa vào góc tường cho tới khi bạn bước đi. Cần xem ở phòng 3: có tự nghĩ ra được mỗi cách không; ngắm Tia Băng dọc rãnh có khó chịu không (đã nới rãnh: lệch quá khoảng 4–5° thì ô xa không đóng băng); đứng cách khối đá quá xa (x < 300) thì tia không tới ô cuối. Vùng Băng không còn là một cách qua rãnh (từ sau khối đá chỉ đóng được 3/7 ô).
## Boss

Luật hiện tại là mục 5 của thiết kế 2026-12-23: 3 vết thương, mỗi vết phải đến bằng một lối khác lối vừa dùng; chạm gương thì boss hất gương về tay. Bot chỉ thả Vùng + Hỏa + Trễ không còn thắng được. Số đo ở `task-11-report.md` là của bot, không phải người.

## Tài liệu

| Cần gì | Mở |
|---|---|
| Thiết kế Khu 1 đã duyệt | `docs/superpowers/specs/2026-12-22-khu-1-design.md` |
| Thiết kế phối nhiều phép (đã duyệt 2026-12-23) | `docs/superpowers/specs/2026-12-23-khu-1-phoi-phep-design.md` |
| Kế hoạch phối nhiều phép (đã duyệt 2026-12-23) | `docs/superpowers/plans/2026-12-23-khu-1-phoi-phep.md` |
| Kế hoạch 11 bước | `docs/superpowers/plans/2026-12-22-khu-1-web.md` |
| GDD (bản gốc trên Google, xem CLAUDE.md) | `docs/gdd/Tổng quan.tsv`; đợt sửa 2026-12-23: `docs/gdd-changes-khu-1.md`; đợt 2026-12-24: `docs/gdd-changes-chuong-ngai.md`; đoạn 5: `docs/gdd-changes-doan-5.md` |
| Sổ tiến độ chi tiết, quyết định R1–R24, báo cáo từng bước | `.superpowers/sdd/2026-12-22-khu-1-web/` (chỉ có trên máy này, không vào git) |
| Sổ tiến độ, phiếu thiết kế phòng, báo cáo của kế hoạch phối nhiều phép | `.superpowers/sdd/2026-12-23-khu-1-phoi-phep/` (chỉ có trên máy này) |
| Skill của dự án: `glyph-plan` (lập kế hoạch), `glyph-design` (thiết kế và đánh giá phòng, boss, độ khó, gợi ý, nhật ký chơi), `glyph-review` (rà soát, chỉ đọc), `glyph-dream` (rút kinh nghiệm từ các phiên; ghi chú riêng nằm trong `.claude/memory/local/`, không vào git) | `.claude/skills/` |

Cách làm đang dùng: skill `superpowers:subagent-driven-development`. Mỗi bước một subagent Sonnet làm, một subagent Sonnet khác kiểm tra, rồi mới sang bước sau.

Từ 2026-12-27, theo yêu cầu của chủ dự án, Antigravity làm cùng với model Helium (`gemini-helium-medium` để viết, `-high` để rà soát), gọi qua runner của skill `trio-orchestrator` trong một git worktree riêng; nó đã viết code cho A3, A4, C1, C2, D1, D3.

## Quyết định và phản hồi của chủ dự án

- Mục tiêu: phát hành Khu 1 trên itch.io, có thể đưa vào CV. Web trước, Unity 6 sau.
- Niềm vui chính: tự giải mã phòng chơi. Cuối khu phải có thử thách rất khó.
- Đã chơi phòng 5 và 6: không lỗi, "vẫn khá dễ". Họ hạ Lính khiên bằng cách để gương trong hốc rồi bắn qua khe phía tây, nên lối đó đã bị bịt.
- Phòng 8 và boss phải khó vì **suy luận**, không vì phản xạ hay ngắm từng pixel.
- 2026-12-23: duyệt phòng 8 bản ba ngọn đèn (V0 trong `room-8-design.md`) và **bỏ** yêu cầu cũ "phòng 8 không qua được nếu thiếu gương". Muốn có một phòng bắt buộc Sóng Chấn Động: phòng 8.
- Pixel art làm bằng LumaSprite Studio, sau khi các phòng đã chốt.

### Phản hồi 2026-12-23

- Chỉ dùng Đạn Thần là qua được mọi phòng (đã xác nhận cho phòng 1–8 bằng cách chạy engine).
- Phòng nhặt gương không có thử thách. Nước hầu như không được dùng.
- Muốn mỗi phòng, kể cả boss, có vài cách qua, mỗi cách phải phối nhiều phép. Đã chọn thêm luật mới cho nước.
- "từ giờ dùng pixiJS để code". Bản phát hành là một file HTML. Cần một bảng debug.
- "phòng 1-4 vẫn ổn" (không nêu chi tiết).
- Phòng 6 đi theo hướng "không cần thắng Lính khiên, chỉ cần nó đứng đúng chỗ" (hướng C); hợp đồng cũ "Lính khiên phải bị hạ" bỏ.
- 2026-12-23: "tôi muốn làm xong tất cả task rồi mới nói ý tưởng tiếp".

### Chơi thử phòng 7 (2026-12-23)

- Nguyên văn: "tôi k tìm ra cách dùng hồ và cửa gỗ". Đã thử: "Bắn lửa rồi bị rơi" (sau đó được giải thích lời giải). Họ tìm ra chỗ đứng trên băng và cửa gỗ, nhưng vẫn đứng đó khi lửa nổ, rồi bỏ cuộc.
- Đã sửa: chữ báo khi lửa của mình làm tan băng dưới chân giờ chỉ vào thời điểm và chỗ đứng (mọi phòng), và gợi ý 2 của phòng 7 nối với lúc đó. Chưa có người chơi lại để kiểm tra. Phòng 8 dạy cùng bước này bằng cùng chữ báo ở lần rơi đầu.

## Hiệu ứng

Đã làm (commit `6fef7d6`, chủ dự án chưa đánh giá):

- Màu nguyên tố khi vẽ và trên HUD theo thiết kế (Fire `#EA580C`, Ice `#0284C7`, Push `#7C3AED`), mỗi nguyên tố có hình riêng.
- Rung nhẹ khi trúng đòn (tắt khi máy đặt giảm chuyển động).
- Tia hết tầm giữa khoảng trống có dấu hiệu.
- Cửa phòng 10 không còn bị tường vẽ đè.

Còn lại:

- `web/config.js` vẫn giữ màu nguyên tố cũ (`#ff7722`, `#3cd7ff`, `#c060ff`); `render-pixi.js` và CSS dùng màu riêng.
- Âm thanh khiên chặn đã có, vẫn chưa ai nghe thử.
- Bảng gợi ý vẫn có thể che phần trên của phòng cho đến khi đóng.
- Chưa có ai chơi thử bản giao diện mới; cảm giác rung chưa được xem khi chuyển động.

## Chờ chủ dự án

- Chơi bản sửa phần mở đầu; duyệt lời Vọng.
- Phòng 8 cách A chỉ còn một cấu hình.
- Boss dưới luật mới: 27/413 nhịp bắn mò vượt trần cũ (tạm chấp nhận 2026-12-27); số bot thắng ở cặp Trễ + đóng băng còn yếu.
- Các mục dưới đây ghi trước 2026-12-27; số đo boss và cảm nhận theo luật cũ.
- Hai chỗ trong GDD còn cũ, ngoài danh sách đã duyệt: `Vật thể!F8` và `Kiểm thử!F36:F38` (đều là công thức).
- **Boss lệch kế hoạch:** bot Trễ + đóng băng thắng 87/100 (kế hoạch 90); chơi mù qua gương thắng 2/20 đến 4/20 (kế hoạch tối đa 1/20; test ghi đúng các số này, chạy đủ mọi nhịp bằng `BOSS_BLIND=all`). Phương án trong `task-11-report.md`, chưa làm: phép Trễ luôn tính là lối Trễ, kể cả khi đã qua gương.
- Boss gây ít áp lực (bot chơi đúng gần như không mất tim).
- Gợi ý phòng 8 viết khác phiếu thiết kế (gợi ý 1 không nêu luật).
- Đánh giá giao diện mới.
- Câu chữ 27 gợi ý (`hints` trong `web/rooms.js`), chưa ai chơi theo gợi ý để kiểm tra.
- Cảm nhận về phòng 3–8 và boss.
- Đọc lại câu chữ do agent viết: mô tả sáu glyph và gương trong sổ tay, các dòng khắc.
- Thẻ "Bảng Điều phối…" trong Google Sheet đã hỏng: tạo lại bằng Gemini hoặc xóa.
- GF-01 đến GF-07 trong thẻ Lộ trình vẫn ghi "Not Yet"; chỉ chủ dự án đổi trạng thái.

## Giới hạn đã biết

- Máy không có tăng tốc GPU: khoảng 23 khung/giây (đo bằng Chrome dựng hình phần mềm); có GPU thì như cũ.
- Chưa thử trên Firefox, chưa thử mở bằng nhấp đúp thật, chưa thử trên itch.io.
- Âm thanh chưa ai nghe thử.
