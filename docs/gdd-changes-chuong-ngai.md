# Sửa GDD: chướng ngại đoạn 2, 6 và mốc (đã duyệt, đã ghi lên Google 2026-12-24)

Chủ dự án đã duyệt; mọi dòng đã ghi lên Google và đồng bộ về `docs/gdd/` ngày 2026-12-24. Dòng "Mốc" không nằm ở hàng 40 thẻ Vật thể (đó là bảng công cụ gương, cột khác) mà được chèn thành hàng 14 mới, ngay dưới "Đèn", trong bảng "Vật thể × nguyên tố" (B14:G14). Vì vậy mọi hàng từ 14 trở xuống của thẻ đó lùi một hàng (ví dụ "Băng tan" nay là C24, không phải C23). Không ô nào dưới đây là công thức. Trạng thái của đoạn 6 giữ "Cần test".

| Thẻ | Ô | Đổi thành | Lý do |
|---|---|---|---|
| Phòng | D6 | Đá và đĩa trong buồng sau vùng nước, cổng đồng. Suối hẹp 2 ô chắn ngang sảnh sau cổng, mốc ở bờ suối. | Chướng ngại mới đoạn 2 |
| Phòng | E6 | (a) Tia Xung Lực qua nước. (b) Đóng băng nước rồi đẩy đá trước khi băng tan. Rồi đóng băng suối (Tia, Sóng hoặc Đạn Băng) và bước qua trước khi tan. | Như trên |
| Phòng | F6 | Cổng mở để ra khi đá chưa nằm trên đĩa. Ra được lối ra mà không dùng băng. | Như trên |
| Phòng | D10 | Lính Mang Cửa, gương, dòng nước 6 ô, đĩa, cổng đồng. Đá chỉ có ở sảnh sau cổng. Bến Đá sau cổng: hồ 4×9 ô, một khối đá, rễ chắn lối ra, mốc sau cổng. | Chướng ngại mới đoạn 6 |
| Phòng | E10 | Đóng băng cả dòng, đứng phía tây cho Lính Mang Cửa đi qua băng lên đĩa, rồi giữ nó ở đó: (a) gương chặn lối ra duy nhất; (b) gương đặt dưới lối ra, Băng đi vòng qua gương vào sườn nó, chạy qua cổng trước khi nó hết đóng băng. Bến Đá: đẩy đá chìm làm chỗ đứng rồi (a) đứng trên đá bắn Tia Lửa vào rễ, hoặc (b) đặt gương lên đá, bắn Tia Lửa từ bờ; sau đó đóng băng hồ mà qua. | Như trên |
| Phòng | F10 | Giải mà không cần gương, hoặc chỉ bằng phép Đạn Thần. Mở được cổng khi Lính Mang Cửa đã chết. Phòng không có gai. Đốt được rễ khi chưa có đá chìm (trừ Trễ khi chơi lại). | Như trên |
| Cách chơi | C29 | Rơi nước: về mốc nếu đã qua mốc của đoạn, không thì reset đoạn. | Có mốc giữa đoạn |
| Cách chơi | C30 | Đá (kể cả đá đã chìm), gỗ, nước, đèn, địch, máu về như lúc vào phòng. Phép đang chờ bị hủy, gương về trạng thái lúc vào phòng. R và hết máu luôn làm lại cả đoạn. Về mốc thì đá, rễ, cổng, địch, gương như lúc qua mốc; băng và phép đang chờ mất. | Như trên |
| Vật thể | B6 | Gỗ (rào), vẽ thành rễ cây (chỉ hình, luật không đổi) | Hình mới |
| Vật thể | F7 | Người chơi vào nước thì về mốc hoặc reset đoạn. Nước lỏng chặn địch và Đạn Thần, không chặn đá (đá chìm). | Có mốc |
| Vật thể | C23 | Sau iceDuration giây, cảnh báo trước iceWarning giây. Tan dưới chân người chơi thì về mốc hoặc reset đoạn. | Có mốc |
| Vật thể | B14 (dòng mới) | Mốc | Vật mới |
| Vật thể | C14, D14 | Không đổi. | Vật mới |
| Vật thể | E14 | Không dịch. | Vật mới |
| Vật thể | F14 | Vạch đá trên sàn, sáng khi đã ghi. | Vật mới |
| Vật thể | G14 | Cần test | Vật mới |
