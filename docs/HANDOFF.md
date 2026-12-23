# Bàn giao: đang làm đến đâu

Đọc file này đầu tiên khi mở phiên mới. Cập nhật lại sau mỗi bước hoàn tất.

**Cập nhật lần cuối:** 2026-12-23. Cả 10 phòng chơi được. Giao diện web đã làm lại (commit `6fef7d6`, **chủ dự án chưa đánh giá**). Kế hoạch phối nhiều phép **đã duyệt**, đang làm: xong Task 1–10. Chủ dự án bảo **làm tiếp, sẽ đánh giá sau**. Bước tiếp theo: boss (Task 11).

## Đang ở đâu

Giai đoạn 1 của Khu 1: dựng 10 phòng bằng hình khối trên web. Nhánh **`khu-1-web`** (tách từ `main`), **chưa push**. `main` giữ bản 4 phòng cũ.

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
| 9. Phòng 7 và 8 | Xong, đã kiểm tra | `600da97` |
| 10. Boss, phòng cuối, màn tổng kết | Xong, đã kiểm tra; lỗi boss kẹt ở góc cột đã sửa | `7cda890` và commit "Fix boss sticking" |
| 11. Gợi ý (H) và nhật ký playtest | Xong, chỉ có người làm tự kiểm tra | `24d059b` |
| 11b. Hiệu ứng | Phần lớn đã làm cùng đợt làm lại giao diện (mục "Hiệu ứng") | `6fef7d6` |
| Làm lại giao diện web (`index.html`, `web/render.js`, `web/main.js`) | Xong, chủ dự án chưa đánh giá | `6fef7d6` |
| Rà soát toàn nhánh bằng một reviewer riêng | Bỏ qua để tiết kiệm hạn mức; mới chỉ chạy hết test | |

Test: `node --test tests/web/`, 509/509 đạt (2026-12-23), khoảng 3 phút 10 giây với `--test-concurrency=8`.

### Kế hoạch phối nhiều phép (`docs/superpowers/plans/2026-12-23-khu-1-phoi-phep.md`)

| Task | Trạng thái | Commit |
|---|---|---|
| 1. Bảng gỡ lỗi (phím `` ` ``) | Xong, đã kiểm tra trên Chrome headless; chủ dự án chưa dùng thử | "Add a debug panel" |
| 2. Hàm test `searchPushes`, `dryWoodShots` (`tests/web/harness.cjs`) | Xong | "Add stone search and wood sweep helpers" |
| 3. Luật nước W1–W6 (`web/water.js`): băng tan sau 4 giây, đá trượt và chìm, lính chết đuối, hồi chiêu Băng theo phép, đá đẩy 4 hướng | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án chưa chơi thử; sau rà soát đã bịt 2 kẽ hở (Đạn Hỏa bắn từ trên băng luôn làm tan ô dưới chân; phép Băng Trễ không tính hồi chiêu vào ô đã khắc lại phép khác) | "Make ice thaw and stones slide and sink" và "Close two gaps in the ice rules" |
| 4. Phòng dạy 1 và 2 dưới luật băng tan | Xong, đã kiểm tra bằng test; chủ dự án chưa chơi thử | "Check the teaching rooms under thawing ice" |
| 5. Phòng 3 mới: kênh đá 7 ô (Tia Băng + đẩy) hoặc rào gỗ sau hồ (Tia/Sóng Lửa + băng); khối đá hộp cát phòng 1 dời cạnh vũng nước | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án chưa chơi thử | "Rebuild room 3 around the canal and the burning door" |
| 6. Phòng 4 mới, "cây cầu băng": một rãnh 7 ô vừa chở đá tới đĩa vừa là lối ra duy nhất của Lính gác; đứng phía tường chắn thì lính kẹt trên băng và chìm, đứng ở đầu đẩy đá thì nó đi ra. Khác công thức trong kế hoạch (không còn ao) | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án chưa chơi thử. Điểm yếu đã chấp nhận: đóng băng mà không đẩy thì lính chìm; đẩy liên tục cũng dìm nó; nửa "lính" dễ hơn nửa "đá"; còn một chỗ đốt lười ở góc đông nam | "Rebuild room 4 around the ice bridge" |
| 7. Phòng 5 mới, "gương cho đẩy một vật về phía mình": đĩa gần, đá xa, đẩy thẳng thì đá chỉ nhích ra xa (chữ "ĐÁ BỊ CHẶN!"); gương vào hốc sau lưng đá thì đẩy được về. Lối kia: đặt gương vào hốc trước hồ từ trên băng, về chỗ khô bắn Tia Lửa vào rào gỗ (bắn từ trên băng thì rơi, chữ "LỬA NỔ KHI BẠN CÒN ĐỨNG ĐÓ!") | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án chưa chơi thử. Điểm yếu đã biết: gương đã đúng hốc thì tuyến lửa chỉ còn một phát; người đoán mò ở hai hốc vẫn qua trong 60 giây 8/20 lần; đạn Xung Lực qua khe là phát hẹp nhất (khoảng 9 px khi áp sát, 25 px khi lùi lại); khi chơi lại có Trễ, lửa neo trên hồ đốt được rào không cần gương; gương trao ở hướng `\` nên vào phòng 6 có thể phải nhấn Q | "Make room 5 ask for a placed mirror" |
| 8. Phòng 6 mới, "Sức nặng": cổng chỉ cần đĩa bị đè, phòng không có đá, **Lính khiên là vật nặng, không phải hạ nó** (chủ dự án quyết 2026-12-23). Đóng băng dòng 6 ô, dụ lính lên đĩa, rồi giữ nó: gương chặn lối ra duy nhất, hoặc đặt gương dưới lối ra và bắn Băng vòng vào sườn nó. Thêm luật chung: hết vật đè được đĩa thì báo "Không còn gì giữ được đĩa / R: làm lại phòng" | Xong, đã kiểm tra bằng test và Chrome headless; chưa ai chơi thử. Điểm yếu đã biết: đứng lệch (nhất là ngay dưới gương hay phía đông nam) thì lính đi chậm và chết đuối; đường gương chặn phải đợi băng tan (khoảng 2–3,5 giây) rồi mới đi; chơi lại có Trễ thì Tia Băng Trễ từ dưới lối ra thắng được không cần gương | "Say when nothing is left to hold a plate" và "Make the shield guard the weight in room 6" |
| 9. Phòng 7 mới: "Trễ cho mình ở hai nơi cùng một lúc". Lối bắc: để Đẩy Trễ (Tia hoặc Sóng) trước ngách rồi lên đĩa giữ cổng nhỏ; hòn đá kẹt bằng 4 chốt chặn Đạn, hòn sau lên đĩa. Lối đông nam: đóng băng hồ cụt, neo Lửa Trễ trên băng rồi lên bờ, rào gỗ cao cháy, đóng băng tiếp mà đi qua | Xong, đã kiểm tra bằng test và Chrome headless; chủ dự án đã duyệt bản mẫu 1 (2026-12-23), chưa chơi bản dựng. Điểm yếu đã biết: chưa biết người thật có tìm ra lối đông nam không (bot ngây thơ không tìm ra); lối bắc vẫn nhanh hơn (khoảng 9 s so với 12–16 s); neo Đẩy từ x ≤ 314 thì dư chưa tới 1 s (tệ nhất khoảng 0,7 s); neo lửa phải ở hàng dưới của hồ (y ≥ 502), đứng hàng trên thì tia vướng tường | "Rebuild room 7 around being in two places" |
| 10. Phòng 8 mới, "Đèn chung lời": vật mới là **đèn** (`web/lamps.js`): đèn cùng dây phải bén lửa trong cùng một lần thi triển. Ba đèn ba hướng nên chỉ Sóng Lửa với tới; chỗ đó là hồ, nên phải neo Sóng Trễ trên băng rồi đi giữ đĩa mở cửa chớp trước đèn Bắc (cách A: thân, dư 1,0 s; cách B: đá, dư 1,7 s). Cặp đèn ở lối vào dạy luật. Phép Sóng Trễ đang chờ có vòng mờ cho thấy tầm (mọi phòng) | Xong, đã kiểm tra bằng test và Chrome headless; chưa ai chơi bản dựng. Điểm yếu đã biết: hai cách gần như chỉ khác ở ai giữ cửa; "để lửa trên băng rồi đi" lặp phòng 7; sau khi thấy "2/3" thì đổi sang Sóng gần như là loại trừ; không dùng gương. Đá lỡ chìm xuống hồ không báo "hết vật đè đĩa" (cửa chớp đánh dấu `byHand`) | "Rebuild room 8 around three lamps" |

Bảng gỡ lỗi nằm trong `web/debug.js` và `web/debug-ui.js`: vào phòng bất kỳ kèm đúng trang bị, gương/chữ Trễ, 3 ô phép, bất tử, không hồi chiêu, tốc độ ×0,25–×4, tiến từng khung, lớp phủ, chép trạng thái JSON, thời gian vẽ. Bản phát hành bỏ hai file này (và thẻ `script` của chúng), game vẫn chạy.

## Việc tiếp theo

1. **Làm boss (Task 11 của kế hoạch phối nhiều phép).** Song song, khi rảnh chủ dự án chơi phòng 4–8 (mở `index.html`, hoặc nhảy phòng bằng phím `` ` ``) và đánh giá. Cần xem ở phòng 8: cặp đèn lối vào có đủ dạy luật "một lần" không; thấy "2/3" rồi có nghĩ ra ai giữ cửa không; vòng mờ có giúp đoán tầm Sóng không. Cần xem ở phòng 7: có nhận ra hòn đá kẹt không; có nghĩ tới để phép lại rồi đi chỗ khác không; có tìm ra rào gỗ cuối hồ không. Cần xem ở phòng 6: có nhận ra lính chính là vật nặng không; khi lính chết đuối có hiểu vì sao không; có tự nghĩ ra một trong hai cách giữ nó không. Cần xem ở phòng 4: lần thử đầu có thấy lính đi đúng lớp băng của mình không; có nhận ra bức tường chắn giữ nó trên băng không; đứng cạnh đá ở trần hốc, lính đôi khi tựa vào góc tường cho tới khi bạn bước đi. Cần xem ở phòng 3: có tự nghĩ ra được mỗi cách không; ngắm Tia Băng dọc rãnh có khó chịu không (đã nới rãnh: lệch quá khoảng 4–5° thì ô xa không đóng băng); đứng cách khối đá quá xa (x < 300) thì tia không tới ô cuối. Vùng Băng không còn là một cách qua rãnh (từ sau khối đá chỉ đóng được 3/7 ô).
2. Chủ dự án chơi thử và đánh giá giao diện mới (đã commit ở `6fef7d6`).
3. Cho 3–5 người mới chơi, dùng nút "Sao chép nhật ký" ở màn tổng kết, dán vào thẻ Kiểm thử của GDD. Ít nhất 3 người xong mà không cần giúp thì mới lập kế hoạch giai đoạn 2 (Unity).
4. Hỏi chủ dự án trước khi merge vào `main` hoặc push. Repo GitHub đang **công khai**.

## Boss

Mục "Boss: cần chủ dự án quyết định" (ba hướng cũ) đã được **thay bằng mục 5 của thiết kế 2026-12-23** (đã duyệt, số cần test). Hiện trạng trong code chưa đổi: bot chỉ chạy quanh cột và thả Vùng + Hỏa + Trễ thắng 100/100 lần.

## Tài liệu

| Cần gì | Mở |
|---|---|
| Thiết kế Khu 1 đã duyệt | `docs/superpowers/specs/2026-12-22-khu-1-design.md` |
| Thiết kế phối nhiều phép (đã duyệt 2026-12-23) | `docs/superpowers/specs/2026-12-23-khu-1-phoi-phep-design.md` |
| Kế hoạch phối nhiều phép (đã duyệt 2026-12-23) | `docs/superpowers/plans/2026-12-23-khu-1-phoi-phep.md` |
| Kế hoạch 11 bước | `docs/superpowers/plans/2026-12-22-khu-1-web.md` |
| GDD (bản gốc trên Google, xem CLAUDE.md) | `docs/gdd/Tổng quan.tsv` |
| Sổ tiến độ chi tiết, quyết định R1–R24, báo cáo từng bước | `.superpowers/sdd/2026-12-22-khu-1-web/` (chỉ có trên máy này, không vào git) |
| Skill của dự án: `glyph-plan` (lập kế hoạch), `glyph-design` (thiết kế và đánh giá phòng, boss, độ khó, gợi ý, nhật ký chơi), `glyph-review` (rà soát, chỉ đọc), `glyph-dream` (rút kinh nghiệm từ các phiên; ghi chú riêng nằm trong `.claude/memory/local/`, không vào git) | `.claude/skills/` |

Cách làm đang dùng: skill `superpowers:subagent-driven-development`. Mỗi bước một subagent Sonnet làm, một subagent Sonnet khác kiểm tra, rồi mới sang bước sau.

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
- Chỉ dùng PixiJS. Bản phát hành là một file HTML. Cần một bảng debug.
- "phòng 1-4 vẫn ổn" (không nêu chi tiết).
- Phòng 6 đi theo hướng "không cần thắng Lính khiên, chỉ cần nó đứng đúng chỗ" (hướng C); hợp đồng cũ "Lính khiên phải bị hạ" bỏ.

### Chơi thử phòng 7 (2026-12-23)

- Nguyên văn: "tôi k tìm ra cách dùng hồ và cửa gỗ". Đã thử: "Bắn lửa rồi bị rơi" (sau đó được giải thích lời giải). Họ tìm ra chỗ đứng trên băng và cửa gỗ, nhưng vẫn đứng đó khi lửa nổ, rồi bỏ cuộc.
- Đã sửa: chữ báo khi lửa của mình làm tan băng dưới chân giờ chỉ vào thời điểm và chỗ đứng (mọi phòng), và gợi ý 2 của phòng 7 nối với lúc đó. Chưa có người chơi lại để kiểm tra. Phòng 8 cần cùng bước này và được dạy bằng cùng chữ báo ở lần rơi đầu.

## Hiệu ứng

Đã làm (commit `6fef7d6`, chủ dự án chưa đánh giá):

- Màu nguyên tố khi vẽ và trên HUD theo thiết kế (Fire `#EA580C`, Ice `#0284C7`, Push `#7C3AED`), mỗi nguyên tố có hình riêng.
- Rung nhẹ khi trúng đòn (tắt khi máy đặt giảm chuyển động).
- Tia hết tầm giữa khoảng trống có dấu hiệu.
- Cửa phòng 10 không còn bị tường vẽ đè.

Còn lại:

- `web/config.js` vẫn giữ màu nguyên tố cũ (`#ff7722`, `#3cd7ff`, `#c060ff`); `render.js` và CSS dùng màu riêng.
- Âm thanh khiên chặn đã có, vẫn chưa ai nghe thử.
- Bảng gợi ý vẫn có thể che phần trên của phòng cho đến khi đóng.
- Chưa có ai chơi thử bản giao diện mới; cảm giác rung chưa được xem khi chuyển động.

## Chờ chủ dự án

- Đánh giá giao diện mới.
- Câu chữ 27 gợi ý (`hints` trong `web/rooms.js`), chưa ai chơi theo gợi ý để kiểm tra.
- Cảm nhận về phòng 5, phòng 6 bản "Sức nặng", phòng 7 và phòng 8.
- Đọc lại câu chữ do agent viết: mô tả sáu glyph và gương trong sổ tay, các dòng khắc.
- Thẻ "Bảng Điều phối…" trong Google Sheet đã hỏng: tạo lại bằng Gemini hoặc xóa.
- GF-01 đến GF-07 trong thẻ Lộ trình vẫn ghi "Not Yet"; chỉ chủ dự án đổi trạng thái.
