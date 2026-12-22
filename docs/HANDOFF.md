# Bàn giao: đang làm đến đâu

Đọc file này đầu tiên khi mở phiên mới. Cập nhật lại sau mỗi bước hoàn tất.

**Cập nhật lần cuối:** 2026-12-22, sau commit `51c8936`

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
| 10. Boss, phòng cuối, màn tổng kết | **Đang làm** (chưa có commit thì làm lại từ đầu) | |
| 11. Gợi ý, nhật ký playtest, hiệu ứng | Chưa bắt đầu | |
| Rà soát toàn nhánh, chơi thử 10 phòng | Chưa bắt đầu | |

Test: `node --test tests/web/`, 222/222 đạt, khoảng 45 giây.

## Việc tiếp theo

1. Xem `git log` và `git status`: bước 10 đã commit chưa, đã qua kiểm tra chưa.
2. Làm xong bước 10, rồi bước 11, theo kế hoạch.
3. Rà soát cả nhánh so với thiết kế, chơi thử đủ 10 phòng trong trình duyệt.
4. Hỏi chủ dự án trước khi merge vào `main` hoặc push. Repo GitHub đang **công khai**.
5. Chủ dự án cho 3–5 người mới chơi thử. Ít nhất 3 người xong mà không cần giúp thì mới lập kế hoạch giai đoạn 2 (Unity).

## Tài liệu

| Cần gì | Mở |
|---|---|
| Thiết kế Khu 1 đã duyệt | `docs/superpowers/specs/2026-12-22-khu-1-design.md` |
| Kế hoạch 11 bước | `docs/superpowers/plans/2026-12-22-khu-1-web.md` |
| GDD (bản gốc trên Google, xem CLAUDE.md) | `docs/gdd/Tổng quan.tsv` |
| Sổ tiến độ chi tiết, quyết định R1–R24, báo cáo từng bước | `.superpowers/sdd/2026-12-22-khu-1-web/` (chỉ có trên máy này, không vào git) |

Cách làm đang dùng: skill `superpowers:subagent-driven-development`. Mỗi bước một subagent Sonnet làm, một subagent Sonnet khác kiểm tra, rồi mới sang bước sau.

## Quyết định và phản hồi của chủ dự án

- Mục tiêu: phát hành Khu 1 trên itch.io, có thể đưa vào CV. Web trước, Unity 6 sau.
- Niềm vui chính: tự giải mã phòng chơi. Cuối khu phải có thử thách rất khó.
- Đã chơi phòng 5 và 6: không lỗi, "vẫn khá dễ". Họ hạ Lính khiên bằng cách để gương trong hốc rồi bắn qua khe phía tây, nên lối đó đã bị bịt.
- Phòng 6 bản mới: nếu chủ dự án vẫn thấy dễ, rút ngắn tường `w5_guard_wall` để thêm áp lực thời gian.
- Phòng 8 và boss phải khó vì **suy luận**, không vì phản xạ hay ngắm từng pixel.
- Pixel art làm bằng LumaSprite Studio, sau khi các phòng đã chốt.

## Ghi chú cho bước 10

- `CONFIG.ENEMIES.boss` có `speeds` thay cho `speed`; `web/enemies.js` chưa đọc nó, nên đặt boss lúc này sẽ ra vị trí NaN.
- Điều kiện cổng `'enemy'` phải nhận cả trạng thái boss quỳ (`isDefeated`), không chỉ `isDead`.
- Phòng cuối cùng đang có là nơi kết thúc game; chuyển chỗ kết thúc sang phòng 10.
- Dòng khắc của phòng 9 và 10 đã có sẵn trong `INSCRIPTIONS` (`web/rooms.js`).
- Màn thắng vẫn nhắc tới lính gác; viết lại cho hợp với boss và cánh cửa.
- Phím R vẫn reset phòng khi bảng ghép phép đang mở, còn nút trên màn hình thì không. Cần thống nhất.

- Phòng 8: làm tường ở khe dày thêm để không đặt được gương xuyên khe (hiện chỉ được ở một vùng 9×5 px, trông như ngẫu nhiên). Giữ luật đặt gương qua khe vì phòng 6 cần.
- Phòng 8: thêm test cho lời giải thứ hai với gương ở ô (560,120) hoặc (640,120).
- Phòng 7: bịt khe thừa 26 px giữa `w6_entry_bottom` và `w6_screen`.

## Ghi chú cho bước 11

- Tia hết tầm giữa khoảng trống cần có dấu hiệu nhìn thấy được, để người chơi biết là thiếu tầm.
- Màu nguyên tố trong code (`#ff7722`, `#3cd7ff`, `#c060ff`) khác thiết kế và GDD (Fire `#EA580C`, Ice `#0284C7`, Push `#7C3AED`). Đổi theo thiết kế, kiểm tra độ rõ trên nền tối.
- Chưa có rung nhẹ khi trúng đòn (thiết kế mục 6).

## Chờ chủ dự án

- Cảm nhận về phòng 6 bản mới, phòng 7 và phòng 8.
- Đọc lại câu chữ do agent viết: mô tả sáu glyph và gương trong sổ tay, các dòng khắc.
- Thẻ "Bảng Điều phối…" trong Google Sheet đã hỏng: tạo lại bằng Gemini hoặc xóa.
- GF-01 đến GF-07 trong thẻ Lộ trình vẫn ghi "Not Yet"; chỉ chủ dự án đổi trạng thái.
