# Đánh đổi và nhịp: thiết kế

Ngày 2026-12-27. Trạng thái: **chủ dự án duyệt 2026-12-27**. Các luật này nay đã có trong game web (`khu-1-web`), chủ dự án đã chơi thử và nói “khá ổn rồi” (2026-12-27). Số ghi “bản dựng thử” đo trên bản nháp trước khi dựng; số boss ở mục 4 và 8 đo trên engine cuối.

## 1. Phản hồi và thay đổi

| Phản hồi của chủ dự án | Thay đổi |
|---|---|
| Ghép phép cần có lựa chọn và đánh đổi | Mỗi hình thái (Đạn, Tia, Sóng) chỉ mang một nguyên tố; nguyên tố được lặp |
| Đổi phép lúc nào cũng được thì đánh đổi vô nghĩa | Chỉ khắc lại ở bàn khắc: đầu đoạn và mốc |
| Nhiều người đi và thao tác chậm; timer gây ức chế | Băng không tan dưới chân và lâu hơn; Trễ không đếm giờ; địch chậm hơn, báo trước khi đánh, đóng băng lâu hơn. Không có mức độ khó |
| Cái khó phải nằm ở suy luận | Bố cục phòng và lời giải giữ nguyên ý; chỉ bớt áp lực thời gian |

## 2. Quyết định của chủ dự án

1. Mỗi hình thái một nguyên tố tại một thời điểm; nguyên tố được lặp.
2. Khắc lại chỉ ở bàn khắc, đặt đầu đoạn và tại mốc.
3. Băng do phép không tan khi người chơi đang đứng trên, và trụ hơn 4 giây.
4. Trễ không có đồng hồ; bấm lần nữa thì nổ.
5. Boss và lính chậm hơn cho mọi người, báo đòn rõ hơn, đóng băng lâu hơn. Khó nằm ở suy luận.
6. Kế hoạch phần mở đầu (`2026-12-27-mo-dau`) tạm gác, chưa duyệt. GDD cập nhật sau cùng. (Sau đó, cùng ngày, chủ dự án yêu cầu ghi cả hai kế hoạch vào GDD trước khi dựng; đã ghi, dạng “Đề xuất”.)

## 3. Luật

### 3.1 Ô phép và bàn khắc

- **Ô gắn với hình thái** (Đề xuất của Claude): phím 1 là Đạn, 2 là Tia, 3 là Sóng. Bảng khắc có ba hàng; mỗi hàng chọn một nguyên tố hoặc để trống, và công tắc Trễ khi đã nhặt chữ. Bỏ bước “gán vào ô”. Đánh đổi đọc được ngay: ba hàng, ba chỗ.
- Engine: gán một hình thái đang nằm ở ô khác thì ô kia bị xóa, nên cấu hình thử theo thứ tự ô bất kỳ vẫn hợp lệ. `debugFillSlots` theo cùng luật (bảng debug vẫn bỏ qua bàn khắc).
- **Bàn khắc** (Đề xuất của Claude): dữ liệu phòng `craftSpots: [{ id, x, y }]`, tầm 80 px, đi tới được từ chỗ vào. E chỉ mở bảng khi trong tầm; ngoài tầm hiện “Lại bàn khắc để khắc lại”. Bàn đặt ở chỗ vào phòng và chỗ hồi sinh của mốc, nên R luôn trả người chơi về cạnh một bàn. Quay lại bàn khi đường còn thông là miễn phí.

### 3.2 Băng

- **Nhóm theo lần thi triển** (Đề xuất của Claude): khi người chơi đứng trên một ô băng, mọi ô do **cùng lần thi triển đó** ngừng đếm; ô của lần khác vẫn đếm. Ô dưới chân không bao giờ tan vì hết giờ. Lửa vẫn làm tan như cũ (kể cả dưới chân).
- Đá và lính đứng trên băng **không** làm băng ngừng đếm, nên vẫn dìm được lính và chìm được đá.
- Bắn băng lại vào ô đang đóng vẫn không làm mới đồng hồ.
- Băng trụ **7 giây** (từ 4), cảnh báo 1,5 giây cuối. Hồi chiêu Đạn Băng **1,8 giây** (từ 1,0).

Đã so với phương án “cả mảng băng liền nhau cùng ngừng”: đứng ở một đầu rồi bắn Đạn Băng nối đuôi thì giữ được **9/9 ô**, tức mở đúng lối lách ở kênh phòng 3, 4 và hành lang phòng 6. **Loại.**

Số ô Đạn Băng giữ được cùng lúc (đo với người chơi đứng lên băng):

| Băng / hồi chiêu | 4 / 1,0 (nay) | 5 / 1,0 | 6 / 1,0 | 6 / 1,6 | **7 / 1,8** | 8 / 2,0 |
|---|---|---|---|---|---|---|
| Số ô | 5 | 6 | 7 | 5 | **5** | 5 |

Hành lang phòng 6 dài 6 ô và kênh phòng 3, 4 dài 7 ô, nên trần phải là 5.

Trần 5 ô chỉ đúng với Đạn Băng. Với Sóng Băng, người chơi đứng giữa kênh giữ được cả 7 ô suốt 7,0 giây (luật hiện tại: 2,2 giây, nên khả năng này đã có từ trước, nay lâu hơn). Đã thử bằng bot bấm ngẫu nhiên không mang Tia Băng, mỗi lượt 180 giây, cả luật cũ và mới: phòng 4 (5 cấu hình × 100 hạt giống) và phòng 6 (5 cấu hình × 100 hạt giống) không trận nào thắng. Ở phòng 4 (thêm 40 hạt giống mỗi cấu hình) đá không lần nào tới đĩa; cổng chỉ mở vài giây sau khi lính đã chết, khi trên đĩa không có đá lẫn lính. Phòng 3: đá chặn miệng kênh, nên người chơi không lên kênh trước được. **Giới hạn:** bot ngẫu nhiên yếu (ngay với cấu hình hợp luật có Tia Băng, nó chỉ thắng 1/100 ở luật cũ và 0/100 ở luật mới), nên đây mới chỉ là dấu hiệu; phép dò có chủ đích nằm ở Task B1.

Vì sao 7 chứ không phải 5 hoặc 6: ở lối “đá ở phòng 5, đi bộ về”, khoảng nghỉ đều mỗi thao tác làm gãy lời giải là 1,0 giây (băng 5), 1,5 giây (băng 6), 2,0 giây (băng 7). Mục tiêu là chịu được 1,5 giây.

### 3.3 Trễ

- Thi triển lại ô đang có phép chờ (chọn ô bằng phím 1/2/3 nếu chưa chọn, rồi bấm chuột trái) thì phép nổ từ chỗ và hướng đã lưu. Riêng phím 1/2/3 chỉ chọn ô, không bắn. Không hết hạn. Reset hoặc đổi phòng thì bỏ. Mở bảng thì đứng yên như cũ. Cổng đóng đè điểm neo thì phép tắt.
- Khắc lại ô đó ở bàn không xóa phép đang chờ.
- **Lối của đòn boss tính theo trạng thái boss** (Đề xuất của Claude): qua gương; nếu không, boss đang băng thì là “đóng băng”; nếu không thì “Trễ”. Lý do ở mục 7.
- **Chống bấm đúp** (Đề xuất của Claude): giữ chuột không tạo thêm lần bắn (`mousedown` chỉ chạy một lần mỗi lần bấm, nên không cần lọc thêm; vẫn kiểm trên trình duyệt); lúc nổ, ô nhận hồi chiêu của phép (đã dựng). Trên bản dựng thử, với hồi chiêu lúc nổ, các bot boss chính không đổi quá 1 trận trên 20 (100% tốc độ / 80% / chậm nhìn 0,8 s): gương + Trễ 18/18/17; gương + đóng băng 13/11/16; Trễ + đóng băng, bot thứ nhất, 5/18/16. Bot Trễ + đóng băng thứ hai tụt từ 13 xuống 7 (100% tốc độ) và từ 5 xuống 1 (chậm nhìn), nên cặp này vẫn đo còn yếu.
- Dấu trên sàn (vòng, hướng, “Bắn lại để nổ”) và dấu trên ô phép, thay cho đồng hồ đếm ngược.

### 3.4 Địch

| Số | Nay | Mới |
|---|---|---|
| Lính Đá Rêu (px/s) | 120 | **90** |
| Lính Mang Cửa | 80 | **55** |
| Boss theo số vết | 100 / 120 / 140 | **80 / 90 / 100** |
| Thời gian đóng băng địch (giây) | 3 | **5** |
| Báo đòn trước khi mất tim (giây) | 0 | **0,5** |

Báo đòn (Đề xuất của Claude): khi chạm người chơi, địch đứng lại và hiện “!”; sau 0,5 giây mới trừ tim; bước ra khỏi tầm (bán kính cộng 6 px) thì hủy; choáng hoặc đóng băng cũng hủy.

Lính Mang Cửa 55, không phải 50: ở 50 lối “đóng băng sườn” của phòng 6 chịu được 1,6 giây, nhưng **mở lối lách: chạy ra cổng trước khi lính rời đĩa, không cần gương** (test chạy đua thất bại). Ở 55, 60, 65, 80 test chạy đua đều đạt. Ở 55 lối đó chỉ chịu được 1,4 giây, hụt mục tiêu 0,1 giây.

## 4. Bảng phòng

Ký hiệu: Đ = Đạn, T = Tia, S = Sóng. “Dư” là số giây được phép chần chừ thêm ở **bước gắt nhất**, mọi bước khác hoàn hảo. Cột “trước” đo trên luật cũ (bộ lời giải cũ); cột “sau” đo trên bản dựng thử, chưa đo lại trên engine cuối.

| Đoạn | Lời giải còn lại (cấu hình) | Khắc lại ở | Dư trước | Dư sau |
|---|---|---|---|---|
| 1 | Lửa ở hình thái nào cũng được | đầu | không gắt | không gắt |
| 2 | (a) T Đẩy + Băng Đ/S qua suối; (b) băng ô nước rồi đẩy sát đá, 5 cấu hình | đầu; mốc | 2,0 (suối), 1,7 (đạn đẩy) | 4,4; 2,0 |
| 3 | (a) T Băng + Đ/S Đẩy; (b) Lửa T/S đốt rào + Băng | đầu | 3,9; 2,7 (cột đạn) | 6,8; 6,8 |
| 4 | 6 lối đều còn, T Băng bắt buộc: nấp; hai lần cầu; đốt cầu (S Lửa, Đ Đẩy); đẩy lùi (Đ và S Đẩy); gai (Đ, S Đẩy); đốt lính | đầu | 0,2 (đốt lính), 0,8 (đẩy lùi) | 2,2; 1,6 |
| 5 | Bài gương: (Đ Lửa + T Đẩy) hoặc (T Lửa + Đ Đẩy). Rồi tại mốc: cửa gỗ (T Lửa + S Băng) hoặc đá (T Băng + Đ Đẩy) | đầu, mốc | 0,9 (đi bộ về), 1,3 (cửa) | 3,8; 5,6 |
| 6 | Cổng: (a) T Băng, băng tan nhốt lính; (b) T Băng rồi đóng băng sườn (Đ hoặc lại T). Bến: Đẩy chìm đá, T Lửa đốt rễ, **quay lại bàn**, T Băng qua hồ | đầu, mốc 2 lần | 1,0 (lối b), 2,7 (lối a) | 3,2; 5,2 |
| 7 | (a) T hoặc S Đẩy Trễ + đĩa; (b) Băng + Lửa Trễ, 4 cấu hình | đầu | 1,2; 1,6 | >8; 4,0 |
| 8 | A: S Lửa Trễ + T Băng + Đ Đẩy. B (đá giữ cửa chớp): S Lửa Trễ + (Đ Băng, T Đẩy) hoặc (T Băng, Đ Đẩy) | đầu | 1,0; 1,7 | 6,4; 6,2 |
| 9 | Gương + Trễ (S Lửa Trễ, T Lửa); gương + đóng băng (T Lửa, Đ Băng); Trễ + đóng băng (cần điều kiện, mục 8) | đầu | xem dưới | xem dưới |

Khoảng nghỉ đều trước **mọi** thao tác, cấu hình tốt nhất: mọi lời giải đạt “80% tốc độ + 0,5 giây” và mọi lời giải trừ một đạt 1,5 giây. **Chưa đạt: phòng 6 lối b (1,4 giây).** Đẩy lùi ở phòng 4 gãy ở 1,0 giây trong phép thử tăng dần nhưng vẫn qua ở 1,5 (nhịp hồi chiêu). Đoạn 2 lối (b) có một lần gãy ở 0,3 giây do trùng nhịp hồi chiêu; thất bại kiểu này chỉ cần bắn lại.

Không phòng nào mất hết lời giải; phòng có nhiều lời giải vẫn còn ít nhất hai. **Mất đi:** phòng 8 cách A dùng Sóng Băng (Sóng đã mang Lửa); phòng 3, 4, 5 mất các cặp hai phép cùng là Tia (ví dụ Tia Băng + Tia Đẩy), thay bằng Đạn hoặc Sóng Đẩy; boss mất cặp Sóng Lửa Trễ + Sóng Băng Trễ.

**Boss, số trận thắng trên 20** trên engine cuối (bot có hiểu biết; “chậm nhìn” là thấy boss trễ chừng ấy):

| Bot | 100% tốc độ | 80% tốc độ | Chậm nhìn 0,8 s | Luật cũ: 80% / 0,8 s |
|---|---|---|---|---|
| Gương + Trễ | 18 | 17 | 17 | 3 / 13 |
| Gương + đóng băng | 13 | 11 | 16 | 3 / 3 |
| Trễ + đóng băng | 18 | 17 | 0 | 1 / 19 |

Đo ở boss 80/90/100. Mục tiêu 15/20: **gương + đóng băng ở 80% tốc độ chỉ 11/20, chưa đạt.** Số của Trễ + đóng băng yếu: ở cột chậm nhìn mọi trận thua đều do hết giờ vì băng không bao giờ trúng; một bot biến thể được 20 ở đó nhưng chỉ 11 ở tốc độ thường.

Boss bắn mò, bộ đầy đủ 413 nhịp: **27 nhịp vượt trần**, cao nhất 8/20 (“gương đặt lại, đạn nhắm gương, cách 0,5 giây, tia đều”). Nguyên nhân: Đạn Lửa Trễ + Băng Trễ + tia bắn đều tự đổi lối qua lại. Trong bộ test còn hỏng một nhịp: “gương để lại: tia nhắm gương, cách 0 giây, tia đều”, 3/20, trần 2.

## 5. Đã thử

- Mỗi phòng 1–8 đi từ chỗ xuất phát bằng bot, thử **mọi** cấu hình hợp luật, khắc lại chỉ khi đứng trong tầm bàn.
- Khoảng nghỉ 0,1–3,0 giây trước mọi thao tác; 80% tốc độ + 0,5 giây; dư của từng bước.
- Toàn bộ test lúc đó trên bản dựng thử (trừ bộ bắn mò, bộ bot hiểu biết và test build): 551 test, **130 hỏng**. Trả mọi luật và số về cũ thì các file đó đạt hết, nên không có lỗi do cách dựng. Bật riêng từng thay đổi: một hình thái 70, băng 23, Trễ 43, địch 26 (có test hỏng ở nhiều nhóm). Phần lớn là test ghi số cũ hoặc dùng hai phép cùng hình thái. Ba chỗ là thay đổi thật: chạy đua ở phòng 6 (đã đóng bằng Lính Mang Cửa 55); phòng 4 kiểu làm ẩu (đóng băng, đẩy một phát) để lính chết nhiều hơn, còn sống 24/32 = 75% thay vì ít nhất 80%; phòng 4 người đứng yên trên bờ không còn bị lính chạm trong khoảng test chờ.
- Các quét “lời giải bị cấm” và test khe của phòng 3–8, chạy lại với phép chờ tự nổ sau 2 giây (để quét được phép Trễ): **đều rỗng**, kể cả quét gương phòng 8. Một test dò của bộ harness hỏng vì dùng Tia Đẩy + Tia Lửa. Kiểm trần số ô băng (kênh phòng 3, 4; hành lang phòng 6) đạt khi băng 7 giây đi với hồi chiêu 1,8.

## 6. Chưa thử

- Chưa có người chơi thật. Bot đi đúng đường, ngắm chuẩn, không chần chừ giữa đường, nên dư thật sẽ thấp hơn.
- Bảng ba hàng, bàn khắc, Trễ, báo đòn và băng đã dựng và đã kiểm trên Chrome headless (không lỗi trang); chưa ai đánh giá bằng mắt người chơi.
- Trên engine cuối: các quét lời giải bị cấm đều rỗng, và không có gương thì không thắng được cuộc chạy đua ở phòng 6.
- Chưa quét lối cấm mới do nổ Trễ từ xa sau khi thế giới đã đổi (đá đã dời, gương đã đổi chỗ). Các quét cũ chạy với phép chờ tự nổ sau 2 giây.
- Bến phòng 6 chỉ thử lối đốt rễ từ ô đá chìm; hai lối dùng gương ở đó chưa thử với luật mới.
- Phòng 7 lối B chỉ đi hết phòng bằng bộ bot mới; chưa thử riêng từng điểm đặt lửa 780 và 825.

## 7. Lối lách tìm thấy

| Lối lách | Cách đóng |
|---|---|
| Băng “cả mảng cùng ngừng” giữ được 9/9 ô bằng Đạn Băng | Nhóm theo lần thi triển |
| Băng lâu hơn với hồi chiêu cũ: 6 giây giữ 7 ô | Hồi chiêu Đạn Băng 1,8 |
| Lính Mang Cửa 50: chạy thắng nó ra cổng, không cần gương | Lính Mang Cửa 55 |
| Trễ bấm hai lần liền tính là lối “Trễ”: đóng băng boss rồi bấm đúp là có hai “lối” từ một kỹ thuật (đã tái hiện: máu 3 → 2) | Boss đang băng thì đòn tính là “đóng băng” (chạy lại: máu giữ 3) |
| Nổ phép chờ rồi bắn ngay phép mới cùng ô (đẩy hai nhịp một lúc) | Lúc nổ, ô nhận hồi chiêu (đã dựng thử với bot boss; trường hợp bấm lần thứ ba còn phải test ở Task C1) |

Trễ không hết hạn còn cho phép đẩy đá hoặc bắc cầu từ xa vào bất cứ lúc nào. Đây là ý của luật mới (“ở hai nơi”), và trước đây đã làm được trong 2 giây; chỉ có khoảng cách là rộng ra.

## 8. Điểm còn mở

1. **Gương + đóng băng 11/20 ở 80%.** Chọn: chấp nhận (đây là lối khó nhất), hoặc hạ boss thêm và đo lại.
2. **Trễ + đóng băng được 0/20 khi chậm nhìn 0,8 s**, và số của bot này yếu (mục 4). Băng không còn nằm ở Sóng được khi Lửa Trễ đã chiếm Sóng. Cần người thật thử.
3. **Bến phòng 6 bắt đi bàn khắc hai lần** (Đẩy → Lửa → Băng), chỉ T Lửa + T Băng qua được. Có thể thêm một mỏm đá hoặc bàn thứ hai ngay ở bến; chưa làm.
4. **Phòng 8 cách A chỉ còn một cấu hình.**
5. Băng 7 giây làm “lính chìm khi tan” chậm hơn: đứng chờ lâu hơn 3 giây.
6. **Boss bắn mò vượt trần ở 27/413 nhịp.** Cần chọn: nâng trần, hoặc siết boss (ví dụ khoảng cách tối thiểu khi nổ Trễ) và đo lại.
7. Phòng 4 dễ hơn với người làm ẩu: đóng băng kênh, đẩy một phát, đi vòng xuống phía nam thì lính đứng chờ trên băng và chết đuối; lính chỉ còn sống 24/32 = 75%.
8. **2 test còn hỏng, chờ chủ dự án quyết:** “phòng 4, đóng băng rồi đẩy một phát, lính còn sống ít nhất 80% trong 32 lượt” (75%) và nhịp boss bắn mò “gương để lại” ở mục 4 (3/20, trần 2).

## 9. Ảnh hưởng tới phần mở đầu đang gác

Lúc viết, kế hoạch đó chưa sửa; những điểm cần xem (nay đã ghi vào mục “Khớp với luật đánh đổi và nhịp” của thiết kế phần mở đầu):

- **Ô mở cùng hình thái.** “P1 một ô, P2 hai ô, P3 ba ô” thành: P1 hàng Đạn (đũa cho Đạn Lửa), P2 thêm hàng Tia, P3 thêm hàng Sóng. Vì ô = hình thái nên không có chuyện chọn ô.
- Lời nhắc “Ngươi thử ghép Tia với Lửa” và phím E: chỉ đúng khi đứng ở bàn. Phòng P2 trở đi cần `craftSpots`.
- “Khắc đè” và “Ba ô phép đầy cả rồi, ngươi khắc phép mới đè lên một ô cũ nhé” cần viết lại theo nghĩa “đổi nguyên tố của một hình thái”; ý “muốn chữ mới phải bỏ chữ cũ” vẫn đúng và còn rõ hơn.
- Đoạn 1 làm lại (Băng rồi Đẩy): khắc lại giữa chừng phải ở bàn, tức ở chỗ vào và ở mốc (520,360). Suối, “qua trước khi tan” và các quét của đoạn này phải đo lại với băng 7 giây và băng dừng dưới chân.
- P4 (một lần thi triển thắp hết đèn) không bị luật một hình thái ảnh hưởng, vì ba hàng đều được mang Lửa.
