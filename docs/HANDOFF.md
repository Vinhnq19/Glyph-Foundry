# Bàn giao: đang làm đến đâu

Đọc file này đầu tiên khi mở phiên mới. Cập nhật lại sau mỗi bước hoàn tất.

**Cập nhật lần cuối:** 2026-12-22, cuối ngày. Cả 10 phòng chơi được từ đầu đến hết Khu 1.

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
| 11b. Hiệu ứng | **Hoãn theo yêu cầu chủ dự án** | |
| Rà soát toàn nhánh bằng một reviewer riêng | Bỏ qua để tiết kiệm hạn mức; mới chỉ chạy hết test | |

Test: `node --test tests/web/`, 246/246 đạt, khoảng 1 phút.

## Việc tiếp theo

1. Chủ dự án chơi đủ 10 phòng, quyết định độ khó của boss (mục dưới).
2. Sửa theo phản hồi. Nếu đổi luật boss, sửa cả thiết kế mục 3.5 và GDD (thẻ Kẻ địch, Phòng, Thông số).
3. Cho 3–5 người mới chơi, dùng nút "Sao chép nhật ký" ở màn tổng kết, dán vào thẻ Kiểm thử của GDD. Ít nhất 3 người xong mà không cần giúp thì mới lập kế hoạch giai đoạn 2 (Unity).
4. Làm phần hiệu ứng (mục "Hoãn lại").
5. Hỏi chủ dự án trước khi merge vào `main` hoặc push. Repo GitHub đang **công khai**.

## Boss: cần chủ dự án quyết định

Boss chưa đạt mức "rất khó". Bot chỉ chạy vòng quanh bốn cột và thả Vùng + Hỏa + Trễ liên tục, không cần nhìn boss, thắng 100/100 lần, trung bình 13 giây, không mất tim. Bắn thẳng thì không bao giờ thắng. Ba hướng, đều giữ luật khiên, chưa làm:

1. **Không thể làm boss bị thương hai lần liên tiếp bằng cùng một cách** (Trễ, gương, đóng băng rồi đánh). Ít tốn công, buộc phải nghĩ ít nhất hai cách. Đổi điều kiện "thắng được chỉ với Trễ / chỉ với gương" trong thiết kế. **Đây là hướng được khuyên.**
2. Sau đòn đầu, boss đi vòng tránh vòng Trễ đang chờ. Tốn công vừa phải, có thể thành quá khó.
3. Boss giẫm tắt vòng Trễ nó đi qua. Rất ít tác dụng nếu dùng riêng.

## Tài liệu

| Cần gì | Mở |
|---|---|
| Thiết kế Khu 1 đã duyệt | `docs/superpowers/specs/2026-12-22-khu-1-design.md` |
| Kế hoạch 11 bước | `docs/superpowers/plans/2026-12-22-khu-1-web.md` |
| GDD (bản gốc trên Google, xem CLAUDE.md) | `docs/gdd/Tổng quan.tsv` |
| Sổ tiến độ chi tiết, quyết định R1–R24, báo cáo từng bước | `.superpowers/sdd/2026-12-22-khu-1-web/` (chỉ có trên máy này, không vào git) |
| Skill của dự án: `glyph-plan` (lập kế hoạch), `glyph-review` (rà soát, chỉ đọc), `glyph-dream` (rút kinh nghiệm từ các phiên; ghi chú riêng nằm trong `.claude/memory/local/`, không vào git) | `.claude/skills/` |

Cách làm đang dùng: skill `superpowers:subagent-driven-development`. Mỗi bước một subagent Sonnet làm, một subagent Sonnet khác kiểm tra, rồi mới sang bước sau.

## Quyết định và phản hồi của chủ dự án

- Mục tiêu: phát hành Khu 1 trên itch.io, có thể đưa vào CV. Web trước, Unity 6 sau.
- Niềm vui chính: tự giải mã phòng chơi. Cuối khu phải có thử thách rất khó.
- Đã chơi phòng 5 và 6: không lỗi, "vẫn khá dễ". Họ hạ Lính khiên bằng cách để gương trong hốc rồi bắn qua khe phía tây, nên lối đó đã bị bịt.
- Phòng 6 bản mới: nếu chủ dự án vẫn thấy dễ, rút ngắn tường `w5_guard_wall` để thêm áp lực thời gian.
- Phòng 8 và boss phải khó vì **suy luận**, không vì phản xạ hay ngắm từng pixel.
- Pixel art làm bằng LumaSprite Studio, sau khi các phòng đã chốt.

## Hoãn lại: hiệu ứng

- Màu nguyên tố trong code (`#ff7722`, `#3cd7ff`, `#c060ff`) khác thiết kế và GDD (Fire `#EA580C`, Ice `#0284C7`, Push `#7C3AED`).
- Rung nhẹ khi trúng đòn; hình riêng cho từng nguyên tố; âm thanh khiên chặn khác tiếng trúng đòn (đã có âm, chưa ai nghe thử).
- Tia hết tầm giữa khoảng trống cần có dấu hiệu, để người chơi biết là thiếu tầm.
- Cánh cửa phòng 10 đang bị tường vẽ đè một phần.
- Bảng gợi ý có thể che địch ở nửa màn hình đối diện (phòng 6) cho đến khi đóng.

## Chờ chủ dự án

- Độ khó của boss: xem mục riêng ở trên.
- Câu chữ 27 gợi ý (`hints` trong `web/rooms.js`), chưa ai chơi theo gợi ý để kiểm tra.
- Cảm nhận về phòng 6 bản mới, phòng 7 và phòng 8.
- Đọc lại câu chữ do agent viết: mô tả sáu glyph và gương trong sổ tay, các dòng khắc.
- Thẻ "Bảng Điều phối…" trong Google Sheet đã hỏng: tạo lại bằng Gemini hoặc xóa.
- GF-01 đến GF-07 trong thẻ Lộ trình vẫn ghi "Not Yet"; chỉ chủ dự án đổi trạng thái.
