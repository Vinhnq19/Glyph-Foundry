# Khu 1: phối nhiều phép (bổ sung cho thiết kế 2026-12-22)

Trạng thái: chờ chủ dự án duyệt. **[CDA]** = chủ dự án đã chọn. Luật và phòng dưới đây là **Đề xuất**, mọi con số **Cần test**. Chỗ nào khác với `2026-12-22-khu-1-design.md` thì theo file này.

## 1. Vấn đề và quyết định

- **[CDA]** Chỉ khắc Đạn Thần là qua được các phòng (đã chạy engine xác nhận với phòng 1–8), phòng nhặt gương không có thử thách, nước gần như không được dùng.
- **[CDA]** Mỗi phòng, kể cả boss, có nhiều cách qua; mỗi cách phải phối nhiều phép.
- **[CDA]** Bố trí lại phòng **và** thêm luật nước. Không giới hạn số ô phép hay glyph theo phòng.
- **[CDA]** Chỉ dùng PixiJS (không Three.js). Bản phát hành là **một file HTML** chơi offline; mã nguồn vẫn tách file. Có bảng debug để thử nhanh.
- **[CDA]** Khó vì suy luận, không vì phản xạ hay ngắm từng pixel.

## 2. Luật nước (chung cho mọi phòng)

| Mã | Luật |
|---|---|
| W1 | Băng tan sau **4 giây** (`ICE_DURATION`), cảnh báo trong **1,5 giây** cuối. Tan dưới chân thì reset phòng như khi bị làm tan. Bắn băng lại vào ô đang đóng băng không làm mới đồng hồ. |
| W2 | Đá bị đẩy lên băng thì **trượt ngay lập tức** theo hướng đẩy tới khi gặp vật cứng hoặc hết băng. Hết băng mà ô kế là sàn khô thì dừng ở ô khô đầu tiên; là nước lỏng thì chìm (W3). |
| W3 | Đá vào ô nước lỏng, hoặc đang trên băng lúc băng tan, thì **chìm**: đá mất, ô đó thành sàn vĩnh viễn. |
| W4 | Lính đang ở trên ô băng lúc nó tan (tự tan hoặc bị lửa) thì **chết đuối**, tính là đã hạ. Boss không áp dụng; phòng boss không có nước. |
| W5 | Riêng **phép Băng**: hồi chiêu **đi theo phép** (hình thái + nguyên tố), dùng chung cho mọi ô, và **tính từ lúc phép thực sự nổ**. Phép Băng Trễ đang chờ khóa luôn phép cùng loại ở ô khác. |
| W6 | Tia Lửa xuất phát từ trên băng luôn làm tan chính ô đó, như Đạn Thần và Sóng Chấn Động hiện nay. |

Kèm theo (đề xuất mới): đá chỉ bị đẩy theo **4 hướng thẳng** (trục chiếm ưu thế, hòa thì ngang, giống gương), để đá không lệch ô và không phải ngắm từng pixel.

**Vì sao W5 thay cho "không khắc một phép vào hai ô":** hồi chiêu hiện nằm theo ô, nên khắc lại Băng Tiễn sang ô khác là bắn được ngay (đã chạy engine xác nhận). Cấm trùng ô không chặn được mẹo này. Nếu hồi chiêu vẫn tính từ lúc bấm, một phép Băng Trễ và một phép Băng thường cùng loại có thể nổ cùng lúc. W5 bịt cả hai, và chỉ áp cho Băng vì chỉ tốc độ đóng băng quyết định độ dài kênh; Lửa và Đẩy giữ nguyên. **Cần chủ dự án xác nhận.**

**Vì sao W6:** tia chỉ trúng vật có tâm nằm phía trước, nên đứng ở nửa trước của một ô băng rồi bắn Tia Lửa sẽ không làm tan ô dưới chân và không bị reset.

## 3. Hai cái khóa mà Đạn Thần không mở được

**Khóa A: kênh đá 7 ô.** Đạn Băng đóng một ô mỗi phát. Hai lần nổ cách nhau ít nhất 1,0 s (hồi chiêu, W5); đường bay dài nhất 480/500 = 0,96 s. Tại một thời điểm, các ô còn đóng băng đến từ những phát nổ trong khoảng 4 + 0,96 = 4,96 s, tức **tối đa 5 ô**. Ô thứ 6 chỉ cách giới hạn 0,04 s nên quá sát; chọn **7 ô (280 px)**, dư khoảng 1 s. Đá cần cả 7 ô đóng cùng lúc.
- Tia Băng (400 px) đóng cả 7 ô từ đầu kênh (đã thử: phủ tới 10 ô).
- Vùng Băng (bán kính 140) phủ 4 ô từ đầu kênh; bắn lần hai từ ô thứ 4 sau 1,8 s thì đủ 7 (đã thử).
- Người chơi **vẫn qua được nước** bằng Đạn Băng (đóng phía trước rồi bước lên). Nước không chặn người; nó chặn đá.

**Khóa B: gỗ sau hồ.** Đạn Lửa luôn đụng ô nước, kể cả đã đóng băng (làm tan rồi mất). Phát sau gặp nước lỏng và bị chặn. Vậy **Đạn Lửa không bao giờ qua được nước**, không phụ thuộc thời gian. Tia Lửa và Vùng Lửa thì qua.

## 4. Các phòng

Số phòng = chỉ số mảng + 1. Từ phòng 3: ít nhất hai cách **khác tương tác**, mỗi cách dùng ít nhất hai phép (hoặc một phép và gương), và **không thắng được chỉ bằng phép Đạn Thần**. Khu 1 vẫn không qua được nếu không khắc phép, không có gương hoặc không có Trễ. Phòng 3–8 có hai lối ra ở tường ngăn phía đông khi cần: **cổng đồng** (đĩa) và **cửa gỗ sau hồ** (khóa B).

| Phòng | Cách A | Cách B | Phải thất bại | Độ tin (suy luận) |
|---|---|---|---|---|
| 1 | Đốt rào (giữ nguyên) | | Không khắc phép | Cao |
| 2 | Tia Đẩy qua nước (giữ) | Đóng băng rồi đẩy trong 4 s | Đá chưa lên đĩa mà cổng mở | Cao |
| 3 | Tia/Vùng Băng đóng kênh, đẩy một phát cho đá trượt lên đĩa | Tia/Vùng Lửa đốt cửa gỗ qua hồ, đóng băng hồ để đi qua | Chỉ Đạn Thần | Cao |
| 4 | Một cầu cho cả hai: đóng băng rãnh 7 ô, đẩy đá lên đĩa, đứng sau tường chắn cho Lính gác kẹt trên cầu rồi chìm | Để lính qua rồi hạ (đốt, đẩy vào gai, đẩy xuống nước), hoặc dùng hai lớp băng: đá giữ lính trên cầu trước, lớp sau chở đá | Chỉ Đạn Thần; cổng mở khi lính còn sống | Khá |
| 5 | Gương trong hốc sau lưng đá: đóng băng rãnh, đẩy qua gương cho đá về đĩa (cổng đồng) | Từ trên băng đặt gương vào hốc trước hồ, về chỗ khô bắn Tia Lửa vào rào gỗ, đóng băng lại rồi qua | Không đặt gương; chỉ Đạn Thần | Trung bình |
| 6 | "Sức nặng": đóng băng cả dòng 6 ô, gương làm bức tường còn thiếu ở lối ra duy nhất, đứng phía tây cho Lính khiên đi lên đĩa | Gương dưới lối ra: dụ Lính khiên lên đĩa rồi bắn Băng ngang vào gương cho đi vào sườn nó, chạy qua cổng trong 3 giây | Không gương; chỉ Đạn Thần; lính chết (không còn gì giữ đĩa) | Trung bình |
| 7 | "Ở hai nơi cùng một lúc": để **Đẩy Trễ** (Tia/Sóng) trước ngách, lên đĩa giữ cổng nhỏ; đá kẹt chặn Đạn, đá sau lên đĩa mở cổng đồng | Đóng băng hồ cụt, **neo Tia/Sóng Lửa Trễ trên băng** rồi lên bờ; rào gỗ cao cháy (đứng trên sàn khô không thấy), đóng băng tiếp mà qua | Không Trễ; chỉ Đạn Thần | Trung bình |
| 8 | "Đèn chung lời": neo Sóng Lửa + Trễ trên băng giữa ba đèn, chính mình chạy lên đĩa giữ cửa chớp | Đẩy đá lên đĩa trước, neo Sóng Lửa + Trễ giữa hồ rồi lùi lên bờ | Không Sóng; không Trễ; chỉ Đạn Thần; thắp lần lượt (không còn bắt buộc gương) |

Cập nhật 2026-12-23: hàng 4, 5, 6, 7 ghi theo bản đã dựng. Chủ dự án đã duyệt hướng phòng 6 (Lính khiên là vật nặng, không phải hạ); sẽ đánh giá phòng 4 và 5 sau (đã có phản hồi ngắn "phòng 1-4 vẫn ổn", không nêu chi tiết).

**Phòng 9** (boss): xem mục 5. **Phòng 10** không có thử thách.

**Phòng 8 (chủ dự án duyệt bản V0, 2026-12-23):** thay "Đồng hồ câm"; bỏ yêu cầu phòng 8 phải cần gương. Điểm yếu đã biết: hai cách gần như chỉ khác ở ai giữ cửa; "để lửa trên băng rồi đi" lặp phòng 7.

**Luật đèn:** các đèn cùng một cổng nối bằng dây; chỉ Lửa thắp; cả bộ chỉ sáng hẳn khi **một lần thi triển** chạm đủ mọi đèn, nếu không đèn bùng 0,8 giây rồi tắt và báo số đèn đã tới. Đèn là vật đặc; Đạn dừng ở đèn đầu tiên, Tia và Sóng đi qua.

**Câu chữ mới** (mục tiêu và ba mức gợi ý) nằm trong từng bước của kế hoạch.

## 5. Boss (phòng 9)

**[CDA]** Boss phải có nhiều cách thắng, và bấm phép luân phiên một cách mù quáng phải thua.

### 5.1. Luật (Đề xuất, số Cần test)
- Mỗi vết thương có **một cách**, xét theo đường phép tới: `mirror` nếu đã bẻ qua gương; nếu không thì `delay` nếu là phép Trễ; nếu không thì `freeze` (bắn thẳng, chỉ lọt được khi boss đang đóng băng và người bắn đứng ngoài cung khiên đã đứng yên). Lửa Trễ trúng boss đang đóng băng tính là `delay`.
- Boss **không bị thương hai lần liên tiếp bằng cùng một cách**. Đòn lặp không đổi gì (máu, choáng, đóng băng, cách cuối) và có chữ nổi, dòng nhật ký, âm thanh riêng. Thứ tự xét: đang choáng, rồi lặp, rồi mới bị thương. Cách cuối (`lastWound`) xóa khi reset phòng.
- Phép **bắn thẳng bị khiên chặn** làm boss miễn băng 5 giây (`freezeImmunity`), có chữ nổi và nhật ký để người chơi nối được hai việc.

Vậy có ba cặp thắng được: Trễ + đóng băng, Trễ + gương, gương + đóng băng. Mỗi cặp phải phối ít nhất hai phép hoặc một phép và gương.

### 5.2. Số đo (bot trên bản sao bỏ đi, 100 hạt giống, chưa phải người chơi)
| Trường hợp | Thắng |
|---|---|
| Luật hiện tại, chạy vòng thả Sóng Lửa Trễ | 100/100 |
| Chỉ cấm lặp, coi mọi đòn lên boss đóng băng là `freeze`: luân phiên mù lửa và băng Trễ | tới 85, thêm spam tia thì 93 |
| Luật trên, luân phiên mù (chưa tính miễn băng khi bị chặn, thứ chỉ làm chơi mù khó hơn) | 0 |
| Như trên, spam tia đều / spam tia thưa | 0–1 / tới 13 |
| Chơi hiểu luật: Trễ + đóng băng | 100/100, trung bình 28 s |
| Trễ + gương (giới hạn 300 s) | 93/100, 69 s |
| Gương + đóng băng (giới hạn 300 s, bot vụng, chết 7 lần) | 68/100, 139 s |

Chưa đo: chơi mù có để gương đứng sẵn, chơi mù bằng tia hoặc đạn Trễ, người thật. **Số đo làm trước W5:** W5 làm phép Băng Trễ hồi chậm hơn (khoảng 3,8 s thay vì 2 s), nên phải đo lại.

### 5.3. Còn mở
Boss gần như không nguy hiểm (chạy vòng mất chưa tới 1 tim trên 5). "Tăng áp lực boss" là quyết định của chủ dự án sau playtest, không nằm trong kế hoạch này.

## 6. Bảng debug, PixiJS, bản một file

- **Debug** (phím `` ` ``): nhảy tới phòng bất kỳ với đồ thường có ở đó, cho/lấy gương và Trễ, nạp ba ô phép, bất tử, bỏ hồi chiêu, tốc độ 0,25×–4×, chạy từng khung, hiện hitbox, tầm, đồng hồ băng, trạng thái boss, chép snapshot. Không ảnh hưởng chơi thường và không có trong bản phát hành.
- **PixiJS:** thay phần vẽ sau khi phòng đã được playtest, đọc cùng `state`. Chưa đo được chỗ nào chậm, nên đo thời gian khung trước và sau. Lý do đổi là hiệu ứng về sau, không phải tốc độ.
- **Một file:** script Node không phụ thuộc nhúng CSS, mã và PixiJS vào `dist/glyph-foundry.html`.

## 7. Rủi ro

- Phòng 3, 5 dùng cùng cặp khóa A/B, người chơi có thể thấy lặp. Cần playtest.
- Bốn giây có thể gắt với người chậm ở phòng 7–8. Chỉnh `ICE_DURATION` thì phải tính lại độ dài kênh: số ô ≥ (ICE_DURATION + 0,96) / hồi chiêu Đạn Băng + 2.
- Phòng 8: chạy lên đĩa sau khi neo chỉ dư khoảng 1 giây.
- Mọi lời giải cấm ở mục 4 là suy luận trên code, trừ chỗ ghi "đã thử". Test trong kế hoạch mới quyết định.
